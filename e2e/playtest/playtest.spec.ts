import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import {
  DEFAULT_CALIBRATION_TIERS,
  DemoNarrator,
  DemoReport,
  DemoTimeline,
  SKILL_PROFILES,
  buildPlaytestConfigUrl,
  createSeededRng,
  createStagnationWatchdog,
  getDifficultyMeta,
  installDemoCursor,
  startStaticServer,
  summarizePlaytestTrials,
  writePlaytestArtifacts,
  type PlaytestConfigSnapshot,
  type PlaytestLiveMetrics,
  type PlaytestTrialRecord,
  type SkillProfileName,
  type TrialOutcome,
} from "@cognotik/e2e-demo-kit";
import { DEMO_ROOT, harness, showIntroSplash, showOutroSplash } from "../fixtures/demoHarness.ts";

const PLAYTEST_DIR = path.join(DEMO_ROOT, "playtest");
const TRIALS_PER_TIER = Math.max(
  1,
  Number.parseInt(process.env.PLAYTEST_TRIALS ?? "3", 10) || 3,
);
const TIERS = (process.env.PLAYTEST_TIERS ?? DEFAULT_CALIBRATION_TIERS.join(","))
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const MAX_TRIAL_MS = Math.max(
  6_000,
  Number.parseInt(process.env.PLAYTEST_MAX_TRIAL_MS ?? "14000", 10) || 14_000,
);

const NARRATION = {
  intro:
    "Welcome to the Predictive Markov Wordsearch difficulty calibration report. A fair Playwright bot reads only the visible letter matrix and target word list, scanning cell by cell with human search latency.",
  grade3:
    "At Grade 3, an 8 by 8 unigram grid with 6 short forward words allows an average player to spot and click words swiftly.",
  normal:
    "At Grade 10 Normal, a 15 by 15 grid with order-3 Markov camouflage and diagonals creates realistic decoy prefixes.",
  insane:
    "At Insane difficulty, a 22 by 22 grid with order-5 argmax Markov decoys and backwards orientations sharply slows human visual scanning.",
  outro:
    "All trial statistics, difficulty curves, and clickable configuration links are captured in the companion HTML report.",
} as const;

interface WordsearchVisibleState {
  ready: boolean;
  width: number;
  height: number;
  grid: string[][];
  targetWords: Array<{ word: string; found: boolean }>;
  allowDiagonals: boolean;
  includeBackwards: boolean;
}

const ALL_DIRS: Array<[number, number]> = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
  [-1, 0],
  [0, -1],
  [-1, -1],
  [-1, 1],
];

/**
 * Fair visual scanner over the visible 2D letter grid:
 * Scans cells in reading/random-row order to locate an unfound target word,
 * counting false-start decoy prefix matches (which Markov camouflage increases!)
 * so scan latency reflects genuine human difficulty.
 */
function scanForTargetWord(
  state: WordsearchVisibleState,
  targetWord: string,
  rng: () => number,
): {
  start: { x: number; y: number };
  end: { x: number; y: number };
  cellsScanned: number;
  decoyPrefixes: number;
} | null {
  const { grid, width, height } = state;
  const needle = targetWord.trim().toLowerCase();
  if (!needle || width === 0 || height === 0) return null;

  const startRow = Math.floor(rng() * height);
  let cellsScanned = 0;
  let decoyPrefixes = 0;

  for (let rowOffset = 0; rowOffset < height; rowOffset += 1) {
    const y = (startRow + rowOffset) % height;
    for (let x = 0; x < width; x += 1) {
      cellsScanned += 1;
      if (grid[y][x] !== needle[0]) continue;
      for (const [dx, dy] of ALL_DIRS) {
        const endX = x + dx * (needle.length - 1);
        const endY = y + dy * (needle.length - 1);
        if (endX < 0 || endX >= width || endY < 0 || endY >= height) continue;
        let matched = 1;
        for (let i = 1; i < needle.length; i += 1) {
          if (grid[y + dy * i][x + dx * i] === needle[i]) {
            matched += 1;
          } else {
            break;
          }
        }
        if (matched === needle.length) {
          return {
            start: { x, y },
            end: { x: endX, y: endY },
            cellsScanned,
            decoyPrefixes,
          };
        }
        if (matched >= 2) {
          decoyPrefixes += 1;
        }
      }
    }
  }
  return null;
}

async function runWordsearchTrial(
  page: Page,
  appUrl: string,
  difficultyId: string,
  seed: string,
  skill: SkillProfileName,
  options?: { maxMs?: number; captureMid?: (label: string) => Promise<void> },
): Promise<PlaytestTrialRecord> {
  const profile = SKILL_PROFILES[skill];
  const rng = createSeededRng(`${difficultyId}:${seed}:${skill}`);
  const maxMs = options?.maxMs ?? MAX_TRIAL_MS;
  const queryUrl = buildPlaytestConfigUrl(appUrl, {
    difficultyId,
    seed,
    extraParams: { autostart: 1, lang: "words" },
  });

  await page.goto(queryUrl, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => {
    const pt = (window as any).__cognotikPlaytest;
    return Boolean(pt && pt.getPhase() === "playing" && pt.getVisibleState()?.ready);
  });
  await page.waitForTimeout(160);

  const watchdog = createStagnationWatchdog({
    maxStagnantMs: 8_000,
    maxTotalMs: maxMs,
  });

  let outcome: TrialOutcome = "timeout";
  let capturedMid = false;
  let mistakes = 0;

  while (true) {
    const snap = await page.evaluate(() => {
      const pt = (window as any).__cognotikPlaytest;
      if (!pt) return null;
      return {
        phase: pt.getPhase() as string,
        metrics: pt.getMetrics() as PlaytestLiveMetrics,
        visible: pt.getVisibleState() as WordsearchVisibleState,
      };
    });
    if (!snap) break;

    if (snap.phase === "won") {
      outcome = "won";
      break;
    }

    const remaining = snap.visible.targetWords.filter((w) => !w.found);
    if (remaining.length === 0) {
      outcome = "won";
      break;
    }

    // Pick next unfound word to scan for
    const target = remaining[Math.floor(rng() * Math.min(3, remaining.length))];
    const match = scanForTargetWord(snap.visible, target.word, rng);

    if (match) {
      // Human visual search delay proportional to grid area scanned & Markov decoy false-starts
      const scanMs = Math.min(
        1100,
        Math.round(
          profile.thinkMs * 0.6 +
            match.cellsScanned * 1.4 +
            match.decoyPrefixes * 45 +
            (snap.visible.includeBackwards ? 120 : 0),
        ),
      );
      await page.waitForTimeout(scanMs);

      // Occasional human misclick on an adjacent cell
      if (rng() < profile.mistakeRate) {
        const badX = Math.min(snap.visible.width - 1, match.end.x + 1);
        const startCell = page.locator(
          `#grid table.ws-grid-play td[data-x="${match.start.x}"][data-y="${match.start.y}"]`,
        );
        const badCell = page.locator(
          `#grid table.ws-grid-play td[data-x="${badX}"][data-y="${match.end.y}"]`,
        );
        await startCell.click().catch(() => {});
        await badCell.click().catch(() => {});
        mistakes += 1;
        await page.waitForTimeout(100);
      }

      const startCell = page.locator(
        `#grid table.ws-grid-play td[data-x="${match.start.x}"][data-y="${match.start.y}"]`,
      );
      const endCell = page.locator(
        `#grid table.ws-grid-play td[data-x="${match.end.x}"][data-y="${match.end.y}"]`,
      );
      await startCell.click();
      await page.waitForTimeout(60);
      await endCell.click();
      await page.waitForTimeout(90);
    } else {
      await page.waitForTimeout(150);
    }

    if (!capturedMid && options?.captureMid && watchdog.elapsedMs() >= Math.min(3500, maxMs * 0.45)) {
      capturedMid = true;
      await options.captureMid(`${difficultyId} (${seed})`);
    }

    const fp = `${snap.metrics.score}:${remaining.length}:${mistakes}`;
    const status = watchdog.tick(fp);
    if (status !== "ok") {
      outcome = status;
      break;
    }
  }

  const finalSnap = await page.evaluate(() => {
    const pt = (window as any).__cognotikPlaytest;
    return {
      cfg: pt.getConfig() as PlaytestConfigSnapshot,
      metrics: pt.getMetrics() as PlaytestLiveMetrics,
    };
  });

  return {
    gameId: "wordsearch",
    difficultyId,
    difficultyRank: getDifficultyMeta(difficultyId).rank,
    levelOrMode: finalSnap.cfg.levelOrMode ?? "play-words",
    seed,
    skillProfile: skill,
    outcome,
    score: finalSnap.metrics.score,
    elapsedMs: Math.max(finalSnap.metrics.elapsedMs, watchdog.elapsedMs()),
    moves: finalSnap.metrics.moves ?? 0,
    progress: finalSnap.metrics.progress ?? 0,
    mistakes,
    configUrl: buildPlaytestConfigUrl("../../index.html", {
      difficultyId,
      seed,
      extraParams: { lang: "words" },
    }),
    params: finalSnap.cfg.params,
    custom: finalSnap.metrics.custom,
    timestamp: new Date().toISOString(),
  };
}

test.describe("Wordsearch — Fair Playtest & Difficulty Calibration", () => {
  test("runs multi-seed difficulty benchmark and builds narrated HTML analysis report", async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const server = await (harness.config.startServer
      ? harness.config.startServer()
      : startStaticServer({
          rootDir: harness.config.repoRoot,
          ...(harness.config.server ?? {}),
        }));

    const timeline = new DemoTimeline({
      slug: "playtest",
      title: "Predictive Markov Wordsearch — Difficulty Playtest & Calibration",
    });
    const report = new DemoReport({
      demoDir: PLAYTEST_DIR,
      demoRoot: DEMO_ROOT,
      slug: "playtest",
      title: "Predictive Markov Wordsearch — Difficulty Playtest & Calibration Report",
      projectName: "Predictive Markov Wordsearch",
      tokensCssPath: harness.config.tokensCssPath,
      timeline,
    });
    const narrator = new DemoNarrator({
      demoDir: PLAYTEST_DIR,
      ...(harness.config.narrator ?? {}),
    });

    report.init();
    await installDemoCursor(page);
    await narrator.prerender(Object.values(NARRATION));
    narrator.start();

    const trials: PlaytestTrialRecord[] = [];

    try {
      await showIntroSplash(page, narrator, {
        badge: "Playtest Analysis",
        title: "Predictive Markov Wordsearch",
        subtitle: "Fair Simulated Player · Empirical Difficulty Calibration",
        commands: ["playtest:bench", "playtest:report"],
      });

      report.startSection("Empirical Benchmark Sweep");
      report.logNarration(NARRATION.intro);

      const showcaseTiers = new Set(["grade-3", "grade-10", "insane"]);
      for (const tier of TIERS) {
        for (let i = 0; i < TRIALS_PER_TIER; i += 1) {
          const seed = `cal-${String(i + 1).padStart(2, "0")}`;
          const isShowcase = i === 0 && showcaseTiers.has(tier);
          const rec = await runWordsearchTrial(page, server.url, tier, seed, "average", {
            captureMid: isShowcase
              ? async (label) => {
                  await report.capture(
                    page,
                    `mid-${tier}`,
                    `Live fair-bot word scanning at ${label}.`,
                  );
                }
              : undefined,
          });
          trials.push(rec);
        }
      }
      report.endSection("passed");

      report.startSection("Difficulty Contrast Showcase");
      for (const [tier, line] of [
        ["grade-3", NARRATION.grade3],
        ["grade-10", NARRATION.normal],
        ["insane", NARRATION.insane],
      ] as const) {
        report.logNarration(line);
        await narrator.speakDuring(page, line, async () => {
          await runWordsearchTrial(page, server.url, tier, "showcase-01", "average", {
            maxMs: narrator.enabled ? 7000 : 2500,
          });
        });
        await report.capture(
          page,
          `showcase-${tier}`,
          `End-of-clip state at ${getDifficultyMeta(tier).label}.`,
        );
      }
      report.endSection("passed");

      const summary = summarizePlaytestTrials(trials, {
        gameId: "wordsearch",
        gameTitle: "Predictive Markov Wordsearch",
        archetype: "Visual Word Search / Markov Camouflage",
        scoringMode: "endless-score",
        notes: [
          `Fair cell-scanning bot reading ONLY visible DOM letters & target word list (no hidden solution coordinates).`,
          `Average profile: ${SKILL_PROFILES.average.thinkMs}ms base think time + per-cell & decoy-prefix scan latency.`,
          `Tested ${TRIALS_PER_TIER} seeded trials across ${TIERS.length} difficulty tiers.`,
        ],
      });
      writePlaytestArtifacts(PLAYTEST_DIR, trials, summary);
      report.attachPlaytestSummary(summary);

      report.startSection("Calibration Summary");
      report.logNarration(NARRATION.outro);
      await narrator.say(page, NARRATION.outro);
      await showOutroSplash(page, narrator);
      report.endSection("passed");

      expect(trials.length).toBeGreaterThan(0);
    } finally {
      const video = page.video();
      await page.close().catch(() => {});
      const rawVideoPath = video ? await video.path().catch(() => undefined) : undefined;
      if (narrator.enabled && rawVideoPath) {
        const composed = narrator.composeVideo(rawVideoPath);
        if (composed) {
          report.setVideo(composed);
        }
      }
      report.write();
      await server.stop();
    }
  });
});
