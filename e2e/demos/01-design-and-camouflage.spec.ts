import { test, expect } from "@playwright/test";
import {
  demoClick,
  demoSelect,
  demoType,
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
    "Welcome to Predictive Markov Wordsearch. Instead of random noise, a character-level Markov model fills empty cells so the entire grid reads like plausible language.",
  reveal:
    "Let's toggle Highlight placed words to see where the hidden Fantasy targets actually sit inside the language-textured camouflage.",
  preset:
    "You can switch corpora anytime. Let's pick the Space preset and regenerate to give the filler a completely different linguistic texture.",
  tuning:
    "For finer difficulty control, adjust the Markov order and switch the multi-directional combiner from vote to product so all eight directions must agree.",
  seedAndExport:
    "Set a repeatable seed to share an exact puzzle link via the URL, or export the finished grid as plain text.",
  closing:
    "Next up, we will switch to a hexagonal lattice and explore color themes and the adaptive soundtrack.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "01-design-and-camouflage",
    title: "Episode 1 — Design Mode & Markov Camouflage",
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

test("Episode 1: Design mode, presets, and Markov camouflage", async ({ page }) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 1",
    title: "Design Mode & Markov Camouflage",
    subtitle:
      "Hide target words inside multi-directional Markov filler that reads like natural language.",
    commands: ["Design", "Highlight Targets", "Presets", "Combiners"],
  });

  const startUrl =
    `${appUrl}?preset=fantasy&seed=dragon-42` +
    `&reftexturl=./presets/fantasy/reference.txt` +
    `&wordsurl=./presets/fantasy/wordlist.txt`;
  await page.goto(startUrl);
  await waitForGridReady(page);

  await narrator.say(page, NARRATION.intro);
  await demo.capture(
    page,
    "01-fantasy-camouflage",
    "Initial 15x15 Fantasy wordsearch with Markov-predicted filler letters.",
  );

  await narrator.speakDuring(page, NARRATION.reveal, async () => {
    await demoClick(page, page.locator("#btn-config"), paced, 400);
    await expect(page.locator("#panel-config")).toBeVisible();
    await expect(page.locator("#status")).toContainText("Placed");
    await scrollSidebarTo(page, "#cfg-debug", paced);
    await demoClick(page, page.locator("#cfg-debug"), paced, 500);
    await expect(page.locator("#grid td.locked").first()).toBeVisible();
  });
  await demo.capture(
    page,
    "02-highlight-targets",
    "Highlighting placed target words reveals how well they blend into the Markov background.",
  );

  await narrator.speakDuring(page, NARRATION.preset, async () => {
    await scrollSidebarTo(page, "#cfg-preset", paced);
    await demoSelect(page, page.locator("#cfg-preset"), "space", paced, 450);
    await expect(page.locator("#cfg-reftext-url")).toHaveValue(/space\/reference\.txt/);
    await scrollSidebarTo(page, "#btn-regen", paced);
    await demoClick(page, page.locator("#btn-regen"), paced, 500);
    await waitForGridReady(page);
  });
  await demo.capture(
    page,
    "03-space-preset",
    "Switching to the Space preset retrains the Markov model on space-themed text.",
  );

  await narrator.speakDuring(page, NARRATION.tuning, async () => {
    await scrollSidebarTo(page, "#cfg-order", paced);
    await demoType(page, page.locator("#cfg-order"), "4", paced, 350);
    await demoSelect(page, page.locator("#cfg-combiner"), "product", paced, 450);
    await scrollSidebarTo(page, "#btn-regen", paced);
    await demoClick(page, page.locator("#btn-regen"), paced, 450);
    await waitForGridReady(page);
  });
  await demo.capture(
    page,
    "04-order-and-combiner",
    "Order 4 with the Product (AND) combiner demands plausible language across all eight directions.",
  );

  await narrator.speakDuring(page, NARRATION.seedAndExport, async () => {
    await scrollSidebarTo(page, "#cfg-seed", paced);
    await demoType(page, page.locator("#cfg-seed"), "nebula-99", paced, 400);
    await scrollSidebarTo(page, "#btn-regen", paced);
    await demoClick(page, page.locator("#btn-regen"), paced, 450);
    await waitForGridReady(page);
  });
  await expect(page).toHaveURL(/seed=nebula-99/);
  await demo.capture(
    page,
    "05-seeded-puzzle",
    "Seeded configuration persisted directly into the shareable URL.",
  );

  await narrator.say(page, NARRATION.closing);
  await showOutroSplash(page, narrator);
});
