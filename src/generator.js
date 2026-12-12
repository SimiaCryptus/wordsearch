// High-level orchestration: build a finished puzzle from inputs.

import { Grid } from './grid/Grid.js';
import { placeWords } from './grid/placement.js';
import { fillGrid } from './fill/filler.js';
import { MarkovModel } from './markov/MarkovModel.js';
import { selectWords } from './grid/wordlist.js';

/**
 * @param {object} opts
 * @param {string} opts.referenceText
 * @param {string[]} opts.words
 * @param {number} [opts.width]
 * @param {number} [opts.height]
 * @param {number} [opts.order]
 * @param {string} [opts.combiner]
 * @param {string} [opts.sampling]
 * @param {() => number} [opts.rng]
 * @param {MarkovModel} [opts.model] reuse a trained model
 */
export function generatePuzzle(opts) {
  const {
    referenceText = '',
    words = [],
    width = 15,
    height = 15,
    order = 3,
    combiner = 'product',
    sampling = 'weighted',
    rng = Math.random,
    lattice = 'square',
    includeBackwards = true,
    allowDiagonals = true,
    wordCount = 0,
    minWordLength = 0,
    maxWordLength = 0,
    avoidWords = true,
    classicMode = false,
    language = 'words',
    maxAdjacency,
    model: providedModel,
    reverseModel: providedReverseModel,
  } = opts;
  const effectiveLattice = classicMode ? 'square' : lattice;
  const effectiveIncludeBackwards = classicMode ? true : includeBackwards;
  const effectiveAllowDiagonals = classicMode ? true : allowDiagonals;
  // Sample down (potentially large) word lists to the configured count.
  const selectedWords = selectWords(words, wordCount, rng, {
    language,
    minWordLength,
    maxWordLength,
    maxGridDim: Math.max(width, height),
  });

  const model = classicMode
    ? null
    : providedModel || new MarkovModel(order).train(referenceText, order, { language });
  // Reverse model only matters when backward-oriented vectors participate.
  const reverseModel =
    !classicMode && effectiveIncludeBackwards
      ? providedReverseModel ||
        new MarkovModel(order).train(referenceText, order, { reverse: true, language })
      : null;

  const grid = new Grid(width, height);
  const placement = placeWords(grid, selectedWords, rng, {
    lattice: effectiveLattice,
    includeBackwards: effectiveIncludeBackwards,
    allowDiagonals: effectiveAllowDiagonals,
    language,
    ...(maxAdjacency !== undefined ? { maxAdjacency } : {}),
  });
  fillGrid(grid, model, {
    combiner,
    sampling,
    rng,
    lattice: effectiveLattice,
    includeBackwards: effectiveIncludeBackwards,
    reverseModel,
    words: selectedWords,
    avoidWords,
    uniformFill: classicMode,
    language,
  });
  grid.lattice = effectiveLattice;
  grid.language = language;

  return { grid, placement, model, reverseModel };
}
/**
 * Build the puzzle scaffold (grid + placed words + trained model) but
 * do NOT fill the empty cells. Used by the step-through / watch mode.
 * @param {object} opts same shape as generatePuzzle
 */
export function preparePuzzle(opts) {
  const {
    referenceText = '',
    words = [],
    width = 15,
    height = 15,
    order = 3,
    rng = Math.random,
    lattice = 'square',
    includeBackwards = true,
    allowDiagonals = true,
    wordCount = 0,
    minWordLength = 0,
    maxWordLength = 0,
    classicMode = false,
    language = 'words',
    maxAdjacency,
    model: providedModel,
    reverseModel: providedReverseModel,
  } = opts;
  const effectiveLattice = classicMode ? 'square' : lattice;
  const effectiveIncludeBackwards = classicMode ? true : includeBackwards;
  const effectiveAllowDiagonals = classicMode ? true : allowDiagonals;
  // Sample down (potentially large) word lists to the configured count.
  const selectedWords = selectWords(words, wordCount, rng, {
    language,
    minWordLength,
    maxWordLength,
    maxGridDim: Math.max(width, height),
  });
  const model = classicMode
    ? null
    : providedModel || new MarkovModel(order).train(referenceText, order, { language });
  const reverseModel =
    !classicMode && effectiveIncludeBackwards
      ? providedReverseModel ||
        new MarkovModel(order).train(referenceText, order, { reverse: true, language })
      : null;
  const grid = new Grid(width, height);
  const placement = placeWords(grid, selectedWords, rng, {
    lattice: effectiveLattice,
    includeBackwards: effectiveIncludeBackwards,
    allowDiagonals: effectiveAllowDiagonals,
    language,
    ...(maxAdjacency !== undefined ? { maxAdjacency } : {}),
  });
  grid.lattice = effectiveLattice;
  grid.language = language;
  return { grid, placement, model, reverseModel, selectedWords };
}
