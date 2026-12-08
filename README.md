# Predictive Markov Wordsearch

**A wordsearch where the filler letters aren't random noise — a character-level Markov model camouflages hidden words inside plausible fragments of real language.**

## What is this?

Most wordsearches hide their target words in a sea of random letters like `QXZJKV`, where real words pop out almost immediately to pattern-matching eyes. Predictive Markov Wordsearch flips that script: every empty cell is filled by a statistical language model trained on a reference text, so the background itself reads like natural language in every direction.

You can play in **Classic Wordsearch** mode — racing the clock to spot every hidden target word on your list, while also collecting bonus dictionary words you happen to uncover along the way. Or switch to **Collapse** mode, an endless gravity-driven variant where clearing any valid 3+ letter word (or a run of 3+ identical or consecutive letters like `AAA` or `XYZ`) removes those tiles, drops the letters above, and refills the board from the top.

An adaptive procedural soundtrack and responsive sound effects accompany your run, shifting dynamically with your progress, streaks, and cascades, and you can switch color palettes at any time with the built-in theme picker.

## The idea in brief

A character-level **Markov model** works simply by counting: feed it a passage of reference text, and it tallies which letters tend to follow each short sequence of preceding letters. After `th`, an `e` is very common and a `q` is almost unheard of; after `q`, a `u` is nearly guaranteed.

Ordinary writing flows in one direction, left to right, but a wordsearch is read across multiple axes simultaneously — eight directions on a square grid, or six on a hexagonal lattice. For every filler cell, the generator asks the model for a prediction along each reading direction and negotiates a single letter that looks plausible along every line passing through that cell. The goal is *plausible-but-not-real* texture: convincing enough to camouflage the hidden targets without leaking distracting full dictionary words everywhere.

## Why it's interesting

- **Multi-directional camouflage.** Each filler cell balances all reading directions at once using selectable combiners: **Vote** (each direction nominates a favourite and the majority wins), **Product** (strict agreement across directions), **Sum** (permissive average), or **Max** (single strongest vote).
- **Qualitative difficulty tuning.** Adjusting the **Markov order (N)**, combiner, and **sampling** mode (weighted vs. argmax) makes puzzles genuinely harder without needing a giant grid or an endless word list.
- **Two distinct play modes.** Classic mode tracks your solve time and rewards bonus dictionary words, while Collapse mode turns the camouflaged grid into an endless cascading word-clearing score attack.
- **Square and hexagonal lattices.** Switch between standard 8-direction square grids and 6-direction hexagonal honeycombs, paired with eight built-in themed presets (Fantasy, Space, Ocean, Nature, Science, Computers, Food, and Kids) or your own pasted, uploaded, or URL-loaded reference text.

## Who might enjoy this

- Wordsearch fans who have grown too fast at spotting words in random noise and want a fresh visual challenge.
- Puzzle makers and educators who want a finely tunable difficulty dial, custom word lists, and plain-text puzzle export.
- Curious players who enjoy seeing statistical language models, hexagonal lattices, and adaptive Web Audio come together in a clean browser puzzle.

## Playing a game

Click or tap the first letter and then the last letter of a word in a straight line to select it. Use **Pause** to hide the board and freeze the timer, or **New game** to deal a fresh seeded grid. Open **⚙ Configure** in the sidebar to customize your puzzle:

| Control | What it does |
| --- | --- |
| Mode | Switch between Classic Wordsearch and endless Collapse mode. |
| Grid size | Set board width and height (15 × 15 by default). |
| Markov order (N) | How many previous letters the model considers (0–6); higher looks more word-like. |
| Lattice | Choose 8-direction square or 6-direction hexagonal grids, with optional backwards-word toggle. |
| Combiner & Sampling | Control how directions negotiate each filler letter and whether choices are weighted or argmax. |
| Preset & Seed | Pick a themed text/word preset, load your own text, or set a seed for repeatable puzzles. |

Every setting lives directly in the URL, so you can bookmark or share any exact puzzle configuration with a single link. Everything runs locally in your browser with zero installs and works offline.
