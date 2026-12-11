# Contributing to Wordsearch

Thanks for your interest in contributing! Whether you are fixing a bug, adding a new word preset, improving Markov camouflage, or sharing a puzzle idea, you are welcome here.

Non-coders opening GitHub Issues with preset themes, gameplay ideas, or bug reports are just as welcome as pull requests.

## Quick Contributor Workflow

1. **Fork** this repository on GitHub.
2. **Clone** your fork locally:
   ```bash
   git clone https://github.com/<your-username>/wordsearch.git
   cd wordsearch
   ```
3. **Bootstrap dependencies:**
   ```bash
   ./setup
   ```
4. **Create a feature branch:**
   ```bash
   git checkout -b my-tweak
   ```
5. **Run the local dev server** and test your changes in the browser:
   ```bash
   ./serve
   ```
6. **Run the full quality gate** before committing:
   ```bash
   ./check
   ```
7. **Commit, push, and open a Pull Request** against `main`.

## Documentation Guidelines

- **`COGNOTIK.md`** is the player-facing arcade overview displayed on `games.cognotik.com`. When updating it for new features, keep the tone warm, plain-spoken, and completely free of developer jargon.
- **`README.md`** is for GitHub visitors and developers. Update the Project Map or Easy First Tweaks if you add new presets or core modules.

## Code Style & Testing

- Formatting is enforced with Prettier (`.prettierrc.json`) and linting with ESLint (`eslint.config.js`).
- Unit tests run with Node's built-in test runner (`./test`). Add or update tests under `tests/` when changing grid placement, Markov prediction, or URL state logic.
