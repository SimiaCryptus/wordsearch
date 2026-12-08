import { existsSync, readFileSync, statSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { test, expect, type Page } from '@playwright/test';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.tartlet': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function startServer(): Promise<{ url: string; stop: () => Promise<void> }> {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const rawUrl = req.url ?? '/';
      const pathname = decodeURIComponent(rawUrl.split('?')[0] || '/');
      const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const filePath = path.resolve(REPO_ROOT, rel);

      if (!filePath.startsWith(REPO_ROOT) || !existsSync(filePath) || statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';

      if (filePath === path.join(REPO_ROOT, 'style.css')) {
        const css = readFileSync(filePath, 'utf8').replace(
          /@import\s+url\([^)]*fonts\.googleapis\.com[^)]*\);\s*/g,
          ''
        );
        res.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'no-store' });
        res.end(css);
        return;
      }

      res.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'no-store' });
      res.end(readFileSync(filePath));
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        reject(new Error('Failed to bind server'));
        return;
      }
      resolve({
        url: `http://127.0.0.1:${addr.port}`,
        stop: () => new Promise<void>((r) => server.close(() => r())),
      });
    });
  });
}

function attachAudioErrorTrackers(page: Page) {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  const failedResponses: string[] = [];

  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('console', (msg) => {
    const text = msg.text();
    if (msg.type() === 'error') {
      consoleErrors.push(text);
    } else if (msg.type() === 'warning' && text.includes('Tartlet worker unavailable')) {
      consoleErrors.push(text);
    }
  });
  page.on('response', (res) => {
    // Ignore optional parent ../icon.png when serving the game directory standalone
    if (res.status() >= 400 && !res.url().endsWith('/icon.png')) {
      failedResponses.push(`${res.status()} ${res.url()}`);
    }
  });

  return { pageErrors, consoleErrors, failedResponses };
}

let server: { url: string; stop: () => Promise<void> };

test.beforeAll(async () => {
  server = await startServer();
});

test.afterAll(async () => {
  await server.stop();
});

test('Tartlet soundtrack loads cleanly, Synth drawer and Mute toggle work', async ({ page }) => {
  const { pageErrors, consoleErrors, failedResponses } = attachAudioErrorTrackers(page);
  await page.goto(server.url);

  // Wait for grid to render
  await expect(page.locator('#grid table td').first()).toBeVisible();

  // User gesture on grid unlocks Web Audio and starts soundtrack
  await page.locator('#grid table td').first().click();

  // Open Synth drawer and verify <tartlet-player>
  await page.locator('#btn-audio-drawer').click();
  await expect(page.locator('#audio-drawer')).toBeVisible();
  await expect(page.locator('#soundtrack-player')).toBeVisible();

  await page.waitForFunction(() => {
    const p = document.getElementById('soundtrack-player') as any;
    return p && typeof p.source === 'string' && p.source.includes('setcpm');
  });

  const diagErrors = await page.evaluate(() => {
    const p = document.getElementById('soundtrack-player') as any;
    return (p.diagnostics || []).filter((d: any) => d.severity === 'error');
  });
  expect(diagErrors).toEqual([]);

  // Toggle Mute off and back on
  await page.locator('#btn-mute').click();
  await expect(page.locator('#btn-mute')).toHaveText('Sound: Off');
  await expect(page.locator('#btn-mute')).toHaveAttribute('aria-pressed', 'true');

  await page.locator('#btn-mute').click();
  await expect(page.locator('#btn-mute')).toHaveText('Sound: On');
  await expect(page.locator('#btn-mute')).toHaveAttribute('aria-pressed', 'false');

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
  expect(failedResponses).toEqual([]);
});

test('AudioManager batches steady-state params and SfxEngine handles bursts cleanly', async ({
  page,
}) => {
  const { pageErrors, consoleErrors, failedResponses } = attachAudioErrorTrackers(page);
  await page.goto(server.url);

  await expect(page.locator('#grid table td').first()).toBeVisible();
  await page.locator('#grid table td').first().click();

  await page.waitForFunction(() => {
    const p = document.getElementById('soundtrack-player') as any;
    return p && p.playing;
  });

  const report = await page.evaluate(() => {
    const { audio } = (window as any).__game;
    const before = audio.paramFlushCount;
    for (let i = 0; i < 12; i++) {
      audio.update(0.016, { progress: 0, streak: 0, paused: false, configOpen: false, mode: 'play' });
    }
    const steadyFlushes = audio.paramFlushCount - before;

    // Escalate telemetry (high progress + streak) and verify params respond
    for (let i = 0; i < 8; i++) {
      audio.update(0.05, { progress: 0.85, streak: 6, paused: false, configOpen: false, mode: 'play' });
    }
    const highParams = audio.getLastParams();

    // Pause transition should subdue cutoff and expand space
    for (let i = 0; i < 8; i++) {
      audio.update(0.08, { progress: 0.85, streak: 6, paused: true, configOpen: false, mode: 'play' });
    }
    const pausedParams = audio.getLastParams();

    // Smoke-test rapid SFX burst (voice cap + cooldowns must not throw)
    for (let i = 0; i < 16; i++) {
      audio.sfx.playSelect({ xNorm: i / 15 });
      audio.sfx.playWordFound({ combo: i + 1, wordLength: 5, xNorm: i / 15 });
    }
    audio.sfx.playBonusWord();
    audio.sfx.playWrong();
    audio.sfx.playCollapseDrop(5);
    audio.sfx.playPause(true);
    audio.sfx.playVictory();

    return { steadyFlushes, highParams, pausedParams };
  });

  expect(report.steadyFlushes).toBeLessThanOrEqual(2);
  expect(report.highParams.cutoff).toBeGreaterThan(2200);
  expect(report.highParams.tension).toBeGreaterThan(0.5);
  expect(report.pausedParams.cutoff).toBeLessThan(1200);
  expect(report.pausedParams.space).toBeGreaterThan(0.55);

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
  expect(failedResponses).toEqual([]);
});
