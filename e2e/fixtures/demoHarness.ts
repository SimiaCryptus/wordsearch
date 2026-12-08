import { existsSync, readFileSync, statSync } from "node:fs";
import http from "node:http";
import path from "node:path";
import type { Locator, Page } from "@playwright/test";
import {
  createDemoHarness,
  DEFAULT_MIME_TYPES,
  demoClick,
  demoClickCanvas,
  demoClickPoint,
  demoDragCanvas,
  demoHoverPoint,
  demoPressKey,
  demoSelect,
  demoSetRange as kitDemoSetRange,
  demoType,
  installDemoCursor,
  type EpisodeContext,
  type StaticServer,
} from "@cognotik/e2e-demo-kit";

export {
  demoClick,
  demoClickCanvas,
  demoClickPoint,
  demoDragCanvas,
  demoHoverPoint,
  demoPressKey,
  demoSelect,
  demoType,
  installDemoCursor,
  type EpisodeContext,
};

const E2E_ROOT = path.resolve(import.meta.dirname, "..");
const REPO_ROOT = path.resolve(E2E_ROOT, "..");

const MIME_TYPES: Record<string, string> = {
  ...DEFAULT_MIME_TYPES,
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".tartlet": "text/plain; charset=utf-8",
};

async function startWordsearchServer(): Promise<StaticServer> {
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
    port: addr.port,
    stop: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

export const harness = createDemoHarness({
  projectName: "Predictive Markov Wordsearch",
  brandLabel: "Predictive Markov Wordsearch",
  repoRoot: REPO_ROOT,
  repoUrl: "https://games.cognotik.com/games/wordsearch/index.html",
  installCmd: "npm run serve",
  tokensCssPath: path.join(REPO_ROOT, "tokens.css"),
  defaultTheme: "mainMenu",
  startServer: startWordsearchServer,
});

export const {
  DEMO_ROOT,
  SERIES_DIR,
  setupEpisode,
  defineEpisode,
  showIntroSplash,
  showOutroSplash,
  buildSeriesIndex,
} = harness;

// --- Game-specific helpers ---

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
  target: string | Locator,
  value: number | string,
  paced: boolean,
  postDelayMs = 450,
): Promise<void> {
  const loc = typeof target === "string" ? page.locator(target) : target;
  await kitDemoSetRange(page, loc, value, paced, postDelayMs);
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
