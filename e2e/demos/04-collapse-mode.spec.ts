import { test, expect } from "@playwright/test";
import {
  demoClick,
  demoClickCell,
  demoSelect,
  demoSetRange,
  findCollapseMatch,
  installDemoCursor,
  scrollSidebarTo,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  waitForGridReady,
  type EpisodeContext,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Collapse mode turns the Markov grid into an endless word-clearing arcade game. Before we jump in, let's tune the typography and allow real words in the filler.",
  enterCollapse:
    "Switch the Game Mode to Collapse and click Apply and Play. Now any real three-letter or longer dictionary word, or any letter run, can be cleared for points.",
  firstCollapse:
    "Click the first and last letter of a hidden word. Matched tiles flash, vanish, and gravity pulls the remaining letters down while the Markov model refills the top.",
  chainCollapses:
    "Every collapse reshapes the board and creates fresh opportunities. Let's clear a couple more words and watch the score climb.",
  closing:
    "That wraps up our tour of Predictive Markov Wordsearch — custom Markov camouflage, hexagonal lattices, themes, adaptive audio, Play, and Collapse all running locally in your browser.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "04-collapse-mode",
    title: "Episode 4 — Collapse Mode & Live Typography",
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

test("Episode 4: Typography controls and Collapse gravity mode", async ({ page }) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 4",
    title: "Collapse Mode & Live Typography",
    subtitle:
      "Customize grid fonts, then clear real words as tiles collapse and Markov filler refills from above.",
    commands: ["Typography", "Collapse", "Gravity Refill", "Score"],
  });

  const startUrl =
    `${appUrl}?preset=nature&seed=forest-21&w=12&h=12&wordcount=6&noavoidwords=1` +
    `&reftexturl=./presets/nature/reference.txt` +
    `&wordsurl=./presets/nature/wordlist.txt`;
  await page.goto(startUrl);
  await waitForGridReady(page);

  await narrator.speakDuring(page, NARRATION.intro, async () => {
    await demoClick(page, page.locator("#btn-config"), paced, 400);
    await expect(page.locator("#panel-config")).toBeVisible();
    await scrollSidebarTo(page, "#cfg-fontscale", paced);
    await demoSetRange(page, "#cfg-fontscale", 1.25, paced, 400);
    await demoSelect(
      page,
      page.locator("#cfg-fontfamily"),
      "'Space Grotesk', system-ui, sans-serif",
      paced,
      450,
    );
  });
  await demo.capture(
    page,
    "01-custom-typography",
    "Live font-scale and font-family adjustments applied directly to the grid.",
  );

  await narrator.speakDuring(page, NARRATION.enterCollapse, async () => {
    await scrollSidebarTo(page, "#cfg-mode", paced);
    await demoSelect(page, page.locator("#cfg-mode"), "collapse", paced, 400);
    await scrollSidebarTo(page, "#btn-apply-play", paced);
    await demoClick(page, page.locator("#btn-apply-play"), paced, 450);
    await expect(page.locator("#panel-collapse")).toBeVisible();
    await expect(page.locator("#collapse-score")).toHaveText("0");
  });
  await demo.capture(
    page,
    "02-collapse-ready",
    "Collapse mode initialized with score tracker, timer, and interactive board.",
  );

  const usedWords = new Set<string>();

  // First collapse
  const firstMatch = await findCollapseMatch(page, usedWords);
  expect(firstMatch).not.toBeNull();
  usedWords.add(firstMatch!.word);

  await narrator.speakDuring(page, NARRATION.firstCollapse, async () => {
    await demoClickCell(page, firstMatch!.start.x, firstMatch!.start.y, paced, 420);
    await demoClickCell(page, firstMatch!.end.x, firstMatch!.end.y, paced, 700);
    await expect(page.locator("#collapse-found li")).toHaveCount(1);
  });
  await demo.capture(
    page,
    "03-first-collapse",
    `Cleared "${firstMatch!.word.toUpperCase()}", dropping tiles downward and refilling from the top.`,
  );

  // Two more collapses to show score climbing and board evolving
  await narrator.speakDuring(page, NARRATION.chainCollapses, async () => {
    for (let round = 0; round < 2; round++) {
      await page.waitForTimeout(420);
      const match = await findCollapseMatch(page, usedWords);
      if (!match) break;
      usedWords.add(match.word);
      await demoClickCell(page, match.start.x, match.start.y, paced, 380);
      await demoClickCell(page, match.end.x, match.end.y, paced, 700);
    }
    const count = await page.locator("#collapse-found li").count();
    expect(count).toBeGreaterThanOrEqual(2);
  });
  await demo.capture(
    page,
    "04-collapse-score",
    "Multiple words cleared with updated score and refilled Markov columns.",
  );

  await narrator.say(page, NARRATION.closing);
  await showOutroSplash(page, narrator);
});
