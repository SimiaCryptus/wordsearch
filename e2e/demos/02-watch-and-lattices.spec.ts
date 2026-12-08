import { test, expect } from "@playwright/test";
import {
  demoClick,
  demoSelect,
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
    "Beyond classic square grids, Markov Wordsearch supports hexagonal honeycomb lattices, perceptual color themes, and an adaptive procedural soundtrack.",
  hexPreview:
    "Open Configure and switch the lattice from square to hexagonal. Six staggered directions give the puzzle a completely different visual rhythm.",
  applyHex:
    "Click Apply and Play to jump straight into the live hexagonal board, where words wind across honeycomb rows and diagonals.",
  themes:
    "The Theme menu switches between perceptual OKLCH palettes — from warm Terracotta light mode to High Contrast — and remembers your pick automatically.",
  synth:
    "Click Synth to inspect the Tartlet adaptive soundtrack, whose filter cutoff and tension morph live as you find words and build streaks.",
  closing:
    "Whether on square or hexagonal grids, every filler letter negotiates with all of its neighbors while the theme and soundtrack respond to your play.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "02-watch-and-lattices",
    title: "Episode 2 — Hexagonal Lattices, Themes & Adaptive Audio",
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

test("Episode 2: Hexagonal lattices, ThemeCAD palettes, and Tartlet adaptive audio", async ({
  page,
}) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 2",
    title: "Hexagonal Lattices, Themes & Audio",
    subtitle:
      "Explore 6-direction honeycomb grids, perceptual OKLCH color themes, and the Tartlet adaptive soundtrack.",
    commands: ["Hexagonal Lattice", "Apply & Play", "Theme Picker", "Synth Drawer"],
  });

  const startUrl =
    `${appUrl}?preset=science&seed=prism-12&w=11&h=11&wordcount=6` +
    `&reftexturl=./presets/science/reference.txt` +
    `&wordsurl=./presets/science/wordlist.txt`;
  await page.goto(startUrl);
  await waitForGridReady(page);

  await narrator.say(page, NARRATION.intro);
  await demo.capture(
    page,
    "01-square-baseline",
    "Initial 11x11 Science wordsearch on the default square 8-direction lattice.",
  );

  await narrator.speakDuring(page, NARRATION.hexPreview, async () => {
    await demoClick(page, page.locator("#btn-config"), paced, 400);
    await expect(page.locator("#panel-config")).toBeVisible();
    await scrollSidebarTo(page, "#cfg-lattice", paced);
    await demoSelect(page, page.locator("#cfg-lattice"), "hex", paced, 450);
    await scrollSidebarTo(page, "#cfg-debug", paced);
    await demoClick(page, page.locator("#cfg-debug"), paced, 350);
    await scrollSidebarTo(page, "#btn-regen", paced);
    await demoClick(page, page.locator("#btn-regen"), paced, 450);
    await expect(page.locator("#grid table.ws-lattice-hex")).toBeVisible();
  });
  await demo.capture(
    page,
    "02-hex-lattice-preview",
    "Hexagonal 6-direction lattice preview with highlighted placed target words.",
  );

  await narrator.speakDuring(page, NARRATION.applyHex, async () => {
    await scrollSidebarTo(page, "#cfg-debug", paced);
    await demoClick(page, page.locator("#cfg-debug"), paced, 300);
    await scrollSidebarTo(page, "#btn-apply-play", paced);
    await demoClick(page, page.locator("#btn-apply-play"), paced, 450);
    await expect(page.locator("#panel-play")).toBeVisible();
    await expect(page.locator("#grid table.ws-lattice-hex")).toBeVisible();
  });
  await demo.capture(
    page,
    "03-hex-play-ready",
    "Live hexagonal honeycomb board ready to play.",
  );

  await narrator.speakDuring(page, NARRATION.themes, async () => {
    await demoClick(page, page.locator("#theme-dropdown summary"), paced, 400);
    await demoClick(
      page,
      page.locator('.theme-option[data-theme-id="terracotta"]'),
      paced,
      550,
    );
    await expect(page.locator("html")).toHaveAttribute("data-theme", "terracotta");
  });
  await demo.capture(
    page,
    "04-terracotta-theme",
    "Terracotta light palette applied cleanly across sidebar controls and hexagonal tiles.",
  );

  await narrator.speakDuring(page, NARRATION.synth, async () => {
    await demoClick(page, page.locator("#btn-audio-drawer"), paced, 450);
    await expect(page.locator("#audio-drawer")).toBeVisible();
    await expect(page.locator("#soundtrack-player")).toBeVisible();
    await page.waitForFunction(() => {
      const p = document.getElementById("soundtrack-player") as any;
      return p && typeof p.source === "string" && p.source.includes("setcpm");
    });
  });
  await demo.capture(
    page,
    "05-tartlet-synth-drawer",
    "Tartlet adaptive soundtrack drawer open alongside the themed hexagonal puzzle.",
  );

  await narrator.say(page, NARRATION.closing);
  await showOutroSplash(page, narrator);
});
