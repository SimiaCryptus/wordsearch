import { existsSync, readFileSync, statSync } from "node:fs";
import http from "node:http";
import path from "node:path";
import type { Page } from "@playwright/test";
import { DemoReport } from "../demoReport";
import { DemoNarrator } from "../narrator";
import { createSplashHelpers } from "./splash";
import { demoClick, demoSelect, demoType, installDemoCursor } from "./uiMotion";

export { demoClick, demoSelect, demoType, installDemoCursor };

const PROJECT_NAME = "Predictive Markov Wordsearch";
const REPO_ROOT = path.resolve(import.meta.dirname, "..", "..");
export const DEMO_ROOT = path.join(REPO_ROOT, "demo");
export const SERIES_DIR = path.join(DEMO_ROOT, "series");
const TOKENS_CSS_PATH: string | undefined = undefined;

const splash = createSplashHelpers({
  brandLabel: "Predictive Markov Wordsearch",
  repoUrl: "https://games.cognotik.com/games/wordsearch/index.html",
  installCmd: "npm run serve",
  tokensCssPath: TOKENS_CSS_PATH,
});

export const { showIntroSplash, showOutroSplash } = splash;

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".tartlet": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

interface LocalServer {
  url: string;
  stop: () => Promise<void>;
}

async function startWordsearchServer(): Promise<LocalServer> {
  const server = http.createServer((req, res) => {
    const rawUrl = req.url ?? "/";
    const pathname = decodeURIComponent(rawUrl.split("?")[0] || "/");
    const rel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    const filePath = path.resolve(REPO_ROOT, rel);

    if (!filePath.startsWith(REPO_ROOT)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }

    if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] ?? "application/octet-stream";

    // Strip external Google Fonts @import so offline/sandboxed recording never stalls.
    if (filePath === path.join(REPO_ROOT, "style.css")) {
      const css = readFileSync(filePath, "utf8").replace(
        /@import\s+url\([^)]*fonts\.googleapis\.com[^)]*\);\s*/g,
        "",
      );
      res.writeHead(200, {
        "Content-Type": contentType,
        "Cache-Control": "no-store",
      });
      res.end(css);
      return;
    }

    res.writeHead(200, {
      "Content-Type": contentType,
      "Cache-Control": "no-store",
    });
    res.end(readFileSync(filePath));
  });

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const addr = server.address();
  if (!addr || typeof addr === "string") {
    throw new Error("Failed to bind local Wordsearch server");
  }
  const url = `http://127.0.0.1:${addr.port}/`;
  return {
    url,
    stop: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

export interface EpisodeContext {
  slug: string;
  title: string;
  appUrl: string;
  demo: DemoReport;
  narrator: DemoNarrator;
  stopAll: (passed: boolean, rawVideoPath?: string) => Promise<void>;
}

export async function setupEpisode(options: {
  slug: string;
  title: string;
  narrationLines: readonly string[];
}): Promise<EpisodeContext> {
  const episodeDir = path.join(SERIES_DIR, options.slug);
  const demo = new DemoReport({
    demoDir: episodeDir,
    demoRoot: DEMO_ROOT,
    title: options.title,
    projectName: PROJECT_NAME,
    tokensCssPath: TOKENS_CSS_PATH,
  });
  const narrator = new DemoNarrator();

  demo.init();
  await narrator.prerender(options.narrationLines);

  if (process.env.DEMO_THEME?.trim()) {
    demo.setTheme(process.env.DEMO_THEME.trim());
  } else {
    demo.setTheme("dark");
  }

  const server = await startWordsearchServer();

  return {
    slug: options.slug,
    title: options.title,
    appUrl: server.url,
    demo,
    narrator,
    stopAll: async (passed: boolean, rawVideoPath?: string) => {
      try {
        if (passed && narrator.enabled && rawVideoPath) {
          const composed = narrator.composeVideo(
            rawVideoPath,
            demo.demoDir,
            "video",
          );
          demo.setVideo({
            videoRelPath: path.basename(composed.videoPath),
            srtRelPath: path.basename(composed.srtPath),
            vttRelPath: path.basename(composed.vttPath),
            ttsProvider: composed.provider,
            durationSec: composed.durationSec,
            cueCount: composed.cueCount,
          });
        }
      } finally {
        narrator.cleanup();
        demo.write();
        await server.stop();
      }
    },
  };
}

/** Wait until the wordsearch table has rendered its cells and settled layout. */
export async function waitForGridReady(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const cells = document.querySelectorAll("#grid table.ws-grid td");
    return cells.length >= 25;
  });
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

/** Scroll a control inside the sidebar into view smoothly before clicking it. */
export async function scrollSidebarTo(
  page: Page,
  selector: string,
  paced: boolean,
): Promise<void> {
  await page.locator(selector).scrollIntoViewIfNeeded();
  if (paced) await page.waitForTimeout(250);
}

/** Click a grid cell at (x, y) in interactive Play/Collapse mode. */
export async function demoClickCell(
  page: Page,
  x: number,
  y: number,
  paced: boolean,
  postDelayMs = 450,
): Promise<void> {
  const cell = page.locator(`#grid table.ws-grid-play td[data-x="${x}"][data-y="${y}"]`);
  await demoClick(page, cell, paced, postDelayMs);
}

/** Set a range input smoothly and dispatch `input` + `change` events. */
export async function demoSetRange(
  page: Page,
  selector: string,
  value: number,
  paced: boolean,
  postDelayMs = 450,
): Promise<void> {
  const loc = page.locator(selector);
  await loc.scrollIntoViewIfNeeded();
  const box = await loc.boundingBox();
  if (paced && box) {
    const cx = Math.round(box.x + box.width / 2);
    const cy = Math.round(box.y + box.height / 2);
    await page.evaluate(
      ([x, y]) => (window as any).__demoCursorMove?.(x, y),
      [cx, cy],
    );
    await page.waitForTimeout(260);
  }
  await loc.evaluate((el, v) => {
    const input = el as HTMLInputElement;
    input.value = String(v);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, value);
  if (paced) await page.waitForTimeout(postDelayMs);
}

export interface GridMatch {
  word: string;
  start: { x: number; y: number };
  end: { x: number; y: number };
}

/** Read the current rendered interactive grid as a 2D lowercase letter matrix. */
async function readInteractiveMatrix(page: Page): Promise<string[][]> {
  return page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll("#grid table.ws-grid-play tr"));
    return rows.map((tr) =>
      Array.from(tr.querySelectorAll("td")).map((td) =>
        (td.textContent ?? "").trim().toLowerCase(),
      ),
    );
  });
}

const SQUARE_DIRS: Array<[number, number]> = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
  [-1, 0],
  [0, -1],
  [-1, -1],
  [-1, 1],
];

/** Locate a specific target word on the square interactive grid. */
export async function findWordOnGrid(
  page: Page,
  targetWord: string,
): Promise<GridMatch | null> {
  const matrix = await readInteractiveMatrix(page);
  const h = matrix.length;
  const w = h > 0 ? matrix[0].length : 0;
  const needle = targetWord.trim().toLowerCase();
  if (!needle || h === 0 || w === 0) return null;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (matrix[y][x] !== needle[0]) continue;
      for (const [dx, dy] of SQUARE_DIRS) {
        const endX = x + dx * (needle.length - 1);
        const endY = y + dy * (needle.length - 1);
        if (endX < 0 || endX >= w || endY < 0 || endY >= h) continue;
        let ok = true;
        for (let i = 1; i < needle.length; i++) {
          if (matrix[y + dy * i][x + dx * i] !== needle[i]) {
            ok = false;
            break;
          }
        }
        if (ok) {
          return {
            word: needle,
            start: { x, y },
            end: { x: endX, y: endY },
          };
        }
      }
    }
  }
  return null;
}

let cachedDict: Set<string> | null = null;

/** Load the project root wordlist.txt once for Collapse mode scanning. */
function getDictionary(): Set<string> {
  if (cachedDict) return cachedDict;
  const raw = readFileSync(path.join(REPO_ROOT, "wordlist.txt"), "utf8");
  cachedDict = new Set(
    raw
      .split(/\r?\n/)
      .map((w) => w.trim().toLowerCase().replace(/[^a-z]/g, ""))
      .filter((w) => w.length >= 3),
  );
  return cachedDict;
}

/**
 * Scan the live Collapse grid for a valid dictionary word (preferring 4-7 letters
 * so collapses are visually clear and rewarding).
 */
export async function findCollapseMatch(
  page: Page,
  excludeWords: ReadonlySet<string> = new Set(),
): Promise<GridMatch | null> {
  const matrix = await readInteractiveMatrix(page);
  const h = matrix.length;
  const w = h > 0 ? matrix[0].length : 0;
  if (h === 0 || w === 0) return null;

  const dict = getDictionary();
  // Prefer forward directions first for readability on video
  const dirs: Array<[number, number]> = [
    [1, 0],
    [0, 1],
    [1, 1],
    [1, -1],
  ];

  let best: GridMatch | null = null;
  let bestScore = -1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      for (const [dx, dy] of dirs) {
        let str = "";
        for (let len = 1; len <= 7; len++) {
          const nx = x + dx * (len - 1);
          const ny = y + dy * (len - 1);
          if (nx < 0 || nx >= w || ny < 0 || ny >= h) break;
          str += matrix[ny][nx];
          if (len >= 3 && dict.has(str) && !excludeWords.has(str)) {
            // Prefer 4-6 letter words near the middle of the board for great gravity drops
            const score = len * 10 + (y >= 2 && y <= h - 3 ? 5 : 0);
            if (score > bestScore) {
              bestScore = score;
              best = {
                word: str,
                start: { x, y },
                end: { x: nx, y: ny },
              };
            }
          }
        }
      }
    }
  }

  return best;
}
