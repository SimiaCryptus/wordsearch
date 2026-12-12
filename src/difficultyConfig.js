// Standardized 11-level difficulty calibration for Wordsearch & Mathsearch.
//
// Anchored at `grade-10` (Normal), which preserves the exact existing default
// gameplay balance (15x15 grid, Markov order 3, forward+diagonal directions,
// all preset words, maxAdjacency 1, weighted sampling).
//
// Calibrates downward to `grade-3` (US ages 8–9: compact 8x8 grid, 6 short
// words, horizontal + vertical forward only, unigram filler, no overlaps)
// and upward through `hard`, `very-hard`, and `insane` (larger grids,
// backwards directions enabled, higher Markov camouflage order, tighter
// interlocking, argmax decoys at Insane).

import { describeDifficulty, normalizeDifficulty } from './difficultySync.js';

/**
 * Calibration table for all 11 canonical Cognotik difficulty levels.
 * Every numeric knob scales monotonically from `grade-3` (rank 3) to `insane` (rank 13).
 */
export const DIFFICULTY_TABLE = Object.freeze({
  'grade-3': Object.freeze({
    width: 8,
    height: 8,
    wordCount: 6,
    order: 0, // Unigram filler — no multi-letter Markov decoys
    allowDiagonals: false, // Horizontal & vertical forward only
    includeBackwards: false,
    maxWordLength: 5, // Soft preference for 3–5 letter words
    minWordLength: 3,
    maxAdjacency: 1,
    sampling: 'weighted',
  }),
  'grade-4': Object.freeze({
    width: 9,
    height: 9,
    wordCount: 8,
    order: 1, // Light bigram filler
    allowDiagonals: false, // Horizontal & vertical forward only
    includeBackwards: false,
    maxWordLength: 6,
    minWordLength: 3,
    maxAdjacency: 1,
    sampling: 'weighted',
  }),
  'grade-5': Object.freeze({
    width: 10,
    height: 10,
    wordCount: 10,
    order: 1, // Mild letter-pair decoys
    allowDiagonals: true, // Introduces forward diagonals
    includeBackwards: false,
    maxWordLength: 7,
    minWordLength: 3,
    maxAdjacency: 1,
    sampling: 'weighted',
  }),
  'grade-6': Object.freeze({
    width: 11,
    height: 11,
    wordCount: 12,
    order: 2, // Moderate trigram Markov decoys
    allowDiagonals: true,
    includeBackwards: false,
    maxWordLength: 8,
    minWordLength: 3,
    maxAdjacency: 1,
    sampling: 'weighted',
  }),
  'grade-7': Object.freeze({
    width: 12,
    height: 12,
    wordCount: 14,
    order: 2,
    allowDiagonals: true,
    includeBackwards: false,
    maxWordLength: 9,
    minWordLength: 3,
    maxAdjacency: 1,
    sampling: 'weighted',
  }),
  'grade-8': Object.freeze({
    width: 13,
    height: 13,
    wordCount: 16,
    order: 2,
    allowDiagonals: true,
    includeBackwards: false,
    maxWordLength: 10,
    minWordLength: 3,
    maxAdjacency: 1,
    sampling: 'weighted',
  }),
  'grade-9': Object.freeze({
    width: 14,
    height: 14,
    wordCount: 18,
    order: 3, // Full 3-gram Markov camouflage
    allowDiagonals: true,
    includeBackwards: false,
    maxWordLength: 12,
    minWordLength: 3,
    maxAdjacency: 1,
    sampling: 'weighted',
  }),
  'grade-10': Object.freeze({
    // Normal baseline — preserves exact existing Wordsearch defaults.
    width: 15,
    height: 15,
    wordCount: 0, // 0 = use all preset words (~22–24)
    order: 3,
    allowDiagonals: true,
    includeBackwards: false,
    maxWordLength: 0, // 0 = unbounded
    minWordLength: 3,
    maxAdjacency: 1,
    sampling: 'weighted',
  }),
  hard: Object.freeze({
    width: 17,
    height: 17,
    wordCount: 0,
    order: 3,
    allowDiagonals: true,
    includeBackwards: true, // All 8 directions (square) / 6 (hex)
    maxWordLength: 0,
    minWordLength: 4,
    maxAdjacency: 2,
    sampling: 'weighted',
  }),
  'very-hard': Object.freeze({
    width: 19,
    height: 19,
    wordCount: 0,
    order: 4, // Deeper 4-gram Markov camouflage
    allowDiagonals: true,
    includeBackwards: true,
    maxWordLength: 0,
    minWordLength: 5,
    maxAdjacency: 2,
    sampling: 'weighted',
  }),
  insane: Object.freeze({
    width: 22,
    height: 22,
    wordCount: 0,
    order: 5, // Maximum 5-gram Markov camouflage
    allowDiagonals: true,
    includeBackwards: true,
    maxWordLength: 0,
    minWordLength: 5,
    maxAdjacency: 3,
    sampling: 'argmax', // Picks highest-probability decoy at every cell
  }),
});

/**
 * Return the full calibrated difficulty config for any canonical difficulty ID,
 * rank number, alias, or level descriptor object.
 * @param {string|number|object} [levelOrId]
 */
export function getDifficultyConfig(levelOrId) {
  const id = normalizeDifficulty(levelOrId);
  const meta = describeDifficulty(id);
  const tuning = DIFFICULTY_TABLE[id] || DIFFICULTY_TABLE['grade-10'];
  return {
    ...meta,
    ...tuning,
  };
}

/**
 * Apply a difficulty tier's calibrated defaults onto the game's form controls.
 * Individual controls can still be overridden afterwards (e.g., via URL params
 * or manual edits in the Configure panel).
 * @param {Document|HTMLElement} root
 * @param {string|number|object} levelOrId
 */
export function applyDifficultyToControls(root, levelOrId) {
  const cfg = getDifficultyConfig(levelOrId);
  if (!root || typeof root.querySelector !== 'function') return cfg;

  const setVal = (id, v) => {
    const el = root.querySelector(`#${id}`);
    if (el) el.value = String(v);
  };
  const setChk = (id, v) => {
    const el = root.querySelector(`#${id}`);
    if (el) el.checked = Boolean(v);
  };

  setVal('cfg-difficulty', cfg.id);
  setVal('welcome-difficulty', cfg.id);
  setVal('cfg-width', cfg.width);
  setVal('cfg-height', cfg.height);
  setVal('cfg-order', cfg.order);
  setChk('cfg-no-backwards', !cfg.includeBackwards);
  setVal('cfg-wordcount', cfg.wordCount);
  setVal('cfg-max-adjacency', cfg.maxAdjacency);
  setVal('cfg-sampling', cfg.sampling);

  return cfg;
}
