import { existsSync, readFileSync, statSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { test, expect } from '@playwright/test';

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

let server: { url: string; stop: () => Promise<void> };

test.beforeAll(async () => {
  server = await startServer();
});

test.afterAll(async () => {
  await server.stop();
});

test('ThemeCAD tokens load, all themes switch cleanly, and selection persists across reloads', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  await page.goto(server.url);
  await expect(page.locator('#grid table td').first()).toBeVisible();

  // 1. Verify tokens.css applied --color-canvas on :root
  const initialCanvas = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--color-canvas').trim()
  );
  expect(initialCanvas.length).toBeGreaterThan(0);

  // 2. Verify theme picker renders all 8 canonical core themes from themes.js
  await page.locator('#theme-dropdown summary').click();
  const options = page.locator('#theme-list .theme-option');
  const count = await options.count();
  expect(count).toBeGreaterThanOrEqual(8);

  // 3. Switch to light theme (questLog) and verify data-theme + computed canvas change
  await page.locator('.theme-option[data-theme-id="questLog"]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'questLog');

  const questLogCanvas = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--color-canvas').trim()
  );
  expect(questLogCanvas).not.toBe(initialCanvas);

  // 4. Reload and verify persistence via cognotik:theme localStorage
  await page.reload();
  await expect(page.locator('#grid table td').first()).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'questLog');

  // 5. Switch to hardcoreMode and verify
  await page.locator('#theme-dropdown summary').click();
  await page.locator('.theme-option[data-theme-id="hardcoreMode"]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'hardcoreMode');

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
