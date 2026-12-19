# Wordsearch

[![CI](https://github.com/Simiacryptus/wordsearch/actions/workflows/ci.yml/badge.svg)](https://github.com/Simiacryptus/wordsearch/actions/workflows/ci.yml)
[![Play on GitHub Pages](https://img.shields.io/badge/Play-GitHub%20Pages-brightgreen)](https://simiacryptus.github.io/wordsearch/)
[![Cognotik Games](https://img.shields.io/badge/Arcade-Cognotik%20Games-blue)](https://games.cognotik.com/games/wordsearch/)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)

> **A Markov-camouflaged wordsearch puzzle on square and honeycomb grids where every background letter forms convincing fake word fragments in every direction — plus an endless gravity-driven Collapse mode.**

![Wordsearch screenshot](demo/series/03-play-mode/screenshots/02-02-first-word-found.webp)

## Play Online

- **Play this repo (GitHub Pages):** https://simiacryptus.github.io/wordsearch/
- **Play in the arcade:** https://games.cognotik.com/games/wordsearch/
- **Player guide & game overview:** See [`COGNOTIK.md`](COGNOTIK.md).

## Quick Start (Local Development)

Requires **Node.js 20+** ([download here](https://nodejs.org/)).

```bash
git clone https://github.com/Simiacryptus/wordsearch.git
cd wordsearch
./setup
./serve
```

Open **http://localhost:8080** in your browser.
_(On Windows PowerShell/CMD, run `npm run setup` and `npm run serve`.)_

## Fork & Make It Yours

This repo is designed to be forked, customized, and self-hosted for free on GitHub Pages:

1. Click **Fork** at the top right of this repository.
2. In your fork, go to **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Push any change to `main` — your live playable version will automatically deploy to `https://<your-username>.github.io/wordsearch/`!

### Easy First Tweaks (5-Minute Experiments)

- **Change the colors:** Edit `theme.themecad.js` and run `npm run solve:theme`.
- **Add a custom themed preset:** Add a new folder under `presets/` with `reference.txt` and `wordlist.txt` to generate camouflage styled after your favorite book or topic.
- **Tweak Markov camouflage & directional voting:** Experiment with `src/fill/combiners.js`, `src/markov/MarkovModel.js`, and `src/generator.js`.
- **Customize the adaptive soundtrack:** Edit `audio/soundtrack.tartlet` and validate it with `npm run check:audio`.

## Project Map

```text
├── index.html          # Main entry page
├── style.css           # Layout & board styling
├── src/
│   ├── generator.js    # Puzzle generation pipeline
│   ├── grid/           # Square/hex/triangular lattices & word placement
│   ├── markov/         # Character n-gram Markov model for camouflage
│   ├── fill/           # Multi-direction letter combiners & fillers
│   ├── ui/             # Play mode, Collapse mode, URL state, sidebar controls
│   ├── audio/          # Tartlet adaptive soundtrack & SFX integration
│   └── color/          # Theme sync & palette helpers
├── presets/            # Built-in themed reference texts & word lists
├── audio/              # Tartlet soundtrack definition
├── tests/              # Fast Node unit tests (run with ./test)
├── e2e/                # Playwright browser tests & demo scripts
├── theme.themecad.js   # ThemeCAD color palette definitions
├── COGNOTIK.md         # Player-facing arcade description
├── setup / serve / build / test / check  # Standard lifecycle scripts
└── .github/workflows/  # CI validation & GitHub Pages auto-deploy
```

## Scripts

| Command   | Windows / npm         | What it does                                               |
| :-------- | :-------------------- | :--------------------------------------------------------- |
| `./setup` | `npm run setup`       | Checks Node version and installs dev dependencies          |
| `./serve` | `npm run serve`       | Starts local dev server at `http://localhost:8080`         |
| `./test`  | `npm test`            | Runs fast unit tests (`./test --coverage` for coverage)    |
| `./build` | `npm run build`       | Builds standalone static bundle in `dist/`                 |
| `./check` | `npm run check`       | Runs format, lint, theme, audio, tests, and build          |
| —         | `npm run solve:theme` | Validates ThemeCAD palettes and regenerates color tokens   |
| —         | `npm run check:audio` | Validates Tartlet soundtrack syntax and multi-cycle sanity |

## Contributing & License

Ideas, bug reports, custom presets, and pull requests are all welcome! See [`CONTRIBUTING.md`](CONTRIBUTING.md) for a beginner-friendly walkthrough.

Licensed under the [Apache License 2.0](LICENSE).
