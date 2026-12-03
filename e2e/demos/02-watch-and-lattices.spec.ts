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
    "Watch mode lets you inspect how the Markov filler grows outward from the placed target words, one cell at a time.",
  stepping:
    "Each click on Step fills one empty cell and logs the directional contexts the model consulted before choosing a letter.",
  autoplay:
    "Set a brisk playback speed and hit Play to watch the wave of predicted letters ripple across the grid.",
  finish:
    "You can pause at any moment or click Finish to complete the remaining cells immediately.",
  hexLattice:
    "Markov Wordsearch also supports hexagonal lattices with six staggered directions. Let's switch to Hexagonal and watch a honeycomb puzzle fill in.",
  closing:
    "Whether on square or hexagonal grids, every filler letter negotiates with all of its neighbors.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "02-watch-and-lattices",
    title: "Episode 2 — Watch Mode & Hexagonal Lattices",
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

test("Episode 2: Watch mode step-by-step fill and hexagonal lattice", async ({ page }) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 2",
    title: "Watch Mode & Hexagonal Lattices",
    subtitle:
      "Observe directional Markov context prediction cell by cell on square and hexagonal grids.",
    commands: ["Watch", "Step", "Auto-Play", "Hexagonal Lattice"],
  });

  const startUrl =
    `${appUrl}?preset=science&seed=prism-12&w=11&h=11&wordcount=6` +
    `&reftexturl=./presets/science/reference.txt` +
    `&wordsurl=./presets/science/wordlist.txt`;
  await page.goto(startUrl);
  await waitForGridReady(page);

  await narrator.speakDuring(page, NARRATION.intro, async () => {
    await demoClick(page, page.locator('.mode-tab[data-mode="watch"]'), paced, 450);
    await expect(page.locator("#panel-watch")).toBeVisible();
    await expect(page.locator("#watch-status")).toContainText("Ready");
  });
  await demo.capture(
    page,
    "01-watch-initial",
    "Watch mode starts with only the locked target words placed on the board.",
  );

  await narrator.speakDuring(page, NARRATION.stepping, async () => {
    const stepBtn = page.locator("#btn-watch-step");
    await demoClick(page, stepBtn, paced, 420);
    await demoClick(page, stepBtn, paced, 420);
    await demoClick(page, stepBtn, paced, 420);
    await expect(page.locator("#watch-status")).toContainText("Step 3:");
  });
  await demo.capture(
    page,
    "02-watch-steps",
    "Single-stepping highlights the newest cell and displays the directional Markov contexts.",
  );

  await narrator.speakDuring(page, NARRATION.autoplay, async () => {
    await demoType(page, page.locator("#watch-speed"), "45", paced, 300);
    await demoClick(page, page.locator("#btn-watch-play"), paced, 400);
    await page.waitForTimeout(paced ? 2000 : 250);
    await demoClick(page, page.locator("#btn-watch-pause"), paced, 350);
  });
  await demo.capture(
    page,
    "03-watch-mid-fill",
    "Auto-play streaming predicted filler letters across the 11x11 grid.",
  );

  await narrator.speakDuring(page, NARRATION.finish, async () => {
    await demoClick(page, page.locator("#btn-watch-finish"), paced, 450);
    await expect(page.locator("#watch-status")).toContainText("Done");
  });
  await demo.capture(
    page,
    "04-watch-complete",
    "Completed square lattice fill with every cell populated.",
  );

  await narrator.speakDuring(page, NARRATION.hexLattice, async () => {
    await scrollSidebarTo(page, "#cfg-lattice", paced);
    await demoSelect(page, page.locator("#cfg-lattice"), "hex", paced, 450);
    await scrollSidebarTo(page, "#btn-watch-reset", paced);
    await demoClick(page, page.locator("#btn-watch-reset"), paced, 400);
    await expect(page.locator("#grid table.ws-lattice-hex")).toBeVisible();
    await demoClick(page, page.locator("#btn-watch-play"), paced, 400);
    await page.waitForTimeout(paced ? 2200 : 250);
    await demoClick(page, page.locator("#btn-watch-finish"), paced, 450);
    await expect(page.locator("#watch-status")).toContainText("Done");
  });
  await demo.capture(
    page,
    "05-hex-lattice-complete",
    "Hexagonal 6-direction lattice rendered with staggered circular cells.",
  );

  await narrator.say(page, NARRATION.closing);
  await showOutroSplash(page, narrator);
});
