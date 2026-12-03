import { test, expect } from "@playwright/test";
import {
  demoClick,
  demoClickCell,
  findWordOnGrid,
  installDemoCursor,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  waitForGridReady,
  type EpisodeContext,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Play mode hides the configuration sidebar so you can focus on solving the puzzle against the clock.",
  firstWord:
    "To mark a word, click its first letter and then its last letter. Matching cells light up in emerald and cross off the list.",
  pauseResume:
    "Need a break? Pausing freezes the timer and covers the board with an anti-cheat overlay until you click Resume.",
  solveRest:
    "Let's sweep through the remaining hidden words across the grid to finish the puzzle.",
  victory:
    "Finding the final target stops the timer and launches a confetti celebration!",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "03-play-mode",
    title: "Episode 3 — Play Mode: Hunting Hidden Words",
    narrationLines: Object.values(NARRATION),
  });
});

test.beforeEach(({}, testInfo) => {
  ep?.demo.startSection(testInfo.title);
});

test.afterEach(async ({ page }, testInfo) => {
  const video = page.video();
  if (video) {
    rawVideoPath = await video.path();
  }
  passed = testInfo.status === "passed";
  ep?.demo.endSection(passed ? "passed" : "failed", testInfo.duration);
});

test.afterAll(async () => {
  await ep?.stopAll(passed, rawVideoPath);
});

test("Episode 3: Interactive Play mode, pause overlay, and victory", async ({ page }) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 3",
    title: "Play Mode: Hunting Hidden Words",
    subtitle:
      "Solve a seeded Markov wordsearch with live timer, anti-cheat pause, and confetti victory.",
    commands: ["Play Mode", "Select Words", "Pause / Resume", "Solved!"],
  });

  const startUrl =
    `${appUrl}?preset=ocean&seed=coral-7&w=10&h=10&wordcount=4` +
    `&reftexturl=./presets/ocean/reference.txt` +
    `&wordsurl=./presets/ocean/wordlist.txt`;
  await page.goto(startUrl);
  await waitForGridReady(page);

  await narrator.speakDuring(page, NARRATION.intro, async () => {
    await demoClick(page, page.locator('.mode-tab[data-mode="play"]'), paced, 450);
    await expect(page.locator("#panel-play")).toBeVisible();
    await expect(page.locator("#play-words li").first()).toBeVisible();
  });
  await demo.capture(
    page,
    "01-play-board",
    "Streamlined Play mode with live timer and target word pills.",
  );

  // Read the placed target words directly from the Play sidebar list
  const targetWords = await page.locator("#play-words li").allTextContents();
  expect(targetWords.length).toBeGreaterThanOrEqual(2);

  // Find the first target word
  const firstMatch = await findWordOnGrid(page, targetWords[0]);
  expect(firstMatch).not.toBeNull();

  await narrator.speakDuring(page, NARRATION.firstWord, async () => {
    await demoClickCell(page, firstMatch!.start.x, firstMatch!.start.y, paced, 400);
    await demoClickCell(page, firstMatch!.end.x, firstMatch!.end.y, paced, 500);
    await expect(page.locator("#play-words li.found")).toHaveCount(1);
  });
  await demo.capture(
    page,
    "02-first-word-found",
    `First target word (${targetWords[0]}) highlighted in green and crossed off.`,
  );

  // Demonstrate Pause overlay + Resume
  await narrator.speakDuring(page, NARRATION.pauseResume, async () => {
    await demoClick(page, page.locator("#btn-play-pause"), paced, 500);
    await expect(page.locator(".pause-overlay")).toBeVisible();
    await demo.capture(
      page,
      "03-pause-overlay",
      "Pausing obscures the board to prevent peeking while the timer is stopped.",
    );
    await demoClick(page, page.locator("#btn-play-pause"), paced, 450);
    await expect(page.locator(".pause-overlay")).toHaveCount(0);
  });

  // Solve the remaining words
  await narrator.speakDuring(page, NARRATION.solveRest, async () => {
    for (let i = 1; i < targetWords.length; i++) {
      const match = await findWordOnGrid(page, targetWords[i]);
      expect(match).not.toBeNull();
      await demoClickCell(page, match!.start.x, match!.start.y, paced, 320);
      await demoClickCell(page, match!.end.x, match!.end.y, paced, 420);
    }
    await expect(page.locator("#play-status")).toContainText("Solved in");
  });

  await narrator.say(page, NARRATION.victory);
  await demo.capture(
    page,
    "04-victory-confetti",
    "All target words solved with completion time and confetti celebration.",
  );

  await showOutroSplash(page, narrator);
});
