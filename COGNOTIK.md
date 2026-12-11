# Wordsearch

**A letter-hunting puzzle where the background isn't random gibberish — every filler letter forms convincing fake word fragments that camouflage the real words in plain sight.**

## What is this?

You are looking at a grid of letters with hidden words tucked along straight lines — across, down, and diagonally. Click or tap the first letter of a word and then the last letter to highlight it and cross it off your list.

In most wordsearches, the empty spaces are filled with random letters like `QXZJKV`, so real words jump off the page almost immediately. Here, the background letters are chosen to look and feel like real language in every direction. You will constantly spot almost-words and familiar letter clusters that pull your eye away from the real targets, turning a casual word hunt into a genuinely tricky visual puzzle.

You can play in two modes:

- **Classic Wordsearch** — race the clock to find every target word on your list, while also collecting bonus points for any extra real dictionary words you happen to uncover along the way.
- **Collapse** — an endless, gravity-driven word-clearing mode. Highlight any real word of three or more letters (or a run of three identical or consecutive letters like `AAA` or `XYZ`) to clear those tiles. The letters above drop down, fresh letters pour in from the top, and new words form right in front of you.

## The idea in brief

Before building a puzzle, the game reads a short sample of writing — like a fantasy story, space glossary, or your own pasted text — and notices which letters tend to follow one another. In English, `u` almost always follows `q`, and `e` often follows `th`, while `q` almost never does.

Ordinary writing only flows left to right, but a wordsearch can be read along eight directions on a square grid (or six on a honeycomb grid). For every empty space, the board looks at the letters along each line passing through that spot and negotiates a single letter that looks natural in every direction at once — convincing enough to disguise the hidden words without accidentally scattering real words everywhere.

The result is a puzzle with a distinct personality depending on the sample text you pick: a fantasy preset fills the gaps with mythic-sounding syllables, while a science or kids preset shifts the entire feel of the board.

## Why it's interesting

- **Camouflage from every angle.** Every background letter is picked to blend in along rows, columns, and diagonals at the same time. You can even choose how those directions negotiate — from majority vote to strict agreement — to change the texture of the board.

- **Difficulty that feels smarter, not just bigger.** Instead of making you squint at a giant grid, you can dial up how many neighboring letters the board looks at when picking fillers. Higher settings create eerily word-like camouflage that makes even a compact puzzle a real test.

- **Two distinct ways to play.** Classic mode gives you a focused, timed hunt with bonus dictionary finds, while Collapse mode turns the same letter grid into a fast-moving, cascading score chase.

- **Square or honeycomb grids with custom themes.** Switch between a classic 8-direction square grid and a 6-direction hexagonal honeycomb, pick from eight built-in word themes (Fantasy, Space, Ocean, Nature, Science, Computers, Food, and Kids), or paste and upload your own text and word lists.

- **Live music and color palettes.** An adaptive soundtrack and crisp sound effects react as you find words and build streaks, and you can switch color themes at any time from the top bar.

## Who might enjoy this

- Word-puzzle fans who breeze through ordinary wordsearches and want a fresh visual challenge where real words truly blend in.
- Players who like relaxed, focused word hunts one minute and fast cascading tile-clearing runs the next.
- Teachers, puzzle makers, and friends who want to build custom themed wordsearches from their own text, share them with a link, or export them as plain text.
- Curious tinkerers who enjoy dialing puzzle rules up and down to see how the board's look and difficulty change.

## Playing a game

Click or tap the first letter and then the last letter of a word in a straight line to select it. Use **Pause** to hide the board and freeze the timer, or **New game** to deal a fresh grid. Open **⚙ Configure** in the sidebar to tailor the puzzle to your liking:

| Control                    | What it does                                                                                                                 |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Mode                       | Switch between Classic Wordsearch and endless Collapse mode.                                                                 |
| Grid size                  | Set board width and height (15 × 15 by default).                                                                             |
| Pattern depth              | Choose how many nearby letters the board considers (0–6); higher looks more like real words.                                 |
| Board shape                | Choose an 8-direction square grid or a 6-direction honeycomb grid, and toggle backwards words on or off.                     |
| Blending & choice style    | Tune how different directions agree on each filler letter and how predictable the picks are.                                 |
| Preset, custom text & seed | Pick a built-in theme, paste or upload your own words and text, export as plain text, or set a seed for a repeatable puzzle. |

Every setting lives right in the page URL, so you can bookmark a favorite setup or click **Share** to send the exact same puzzle to a friend. Everything runs directly in your browser with no installs and no accounts — just open and play.

## Have an idea? Make it real on GitHub

This game is open source on [GitHub](https://github.com/Simiacryptus/wordsearch). Whether you spotted a bug, want to share feedback, have an idea for a new twist or game mode, or want to fork the repository and bring your own version to life, you're warmly invited to jump in — opening an issue with a rough idea is just as welcome as a pull request, no coding required.
