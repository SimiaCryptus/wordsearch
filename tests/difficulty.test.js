import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  DIFFICULTY_LEVELS,
  DEFAULT_DIFFICULTY,
  normalizeDifficulty,
} from '../src/difficultySync.js';
import { getDifficultyConfig, applyDifficultyToControls } from '../src/difficultyConfig.js';
import { generatePuzzle } from '../src/generator.js';
import { makeRng } from '../src/util/rng.js';
import {
  getDifficultyFromUrl,
  applyConfigFromUrl,
  serializeConfigToParams,
} from '../src/ui/urlState.js';
import { bestBucketKey } from '../src/ui/bestScores.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function loadPresetFiles(name) {
  const referenceText = fs.readFileSync(path.join(ROOT, 'presets', name, 'reference.txt'), 'utf8');
  const words = fs
    .readFileSync(path.join(ROOT, 'presets', name, 'wordlist.txt'), 'utf8')
    .split(/\r?\n/)
    .map((w) => w.trim())
    .filter(Boolean);
  return { referenceText, words };
}

describe('difficulty calibration', () => {
  it('defines valid, non-NaN, monotonic parameters across all 11 canonical levels', () => {
    assert.equal(DIFFICULTY_LEVELS.length, 11);
    let prev = null;
    for (const lvl of DIFFICULTY_LEVELS) {
      const cfg = getDifficultyConfig(lvl.id);
      assert.equal(cfg.id, lvl.id);
      assert.equal(cfg.rank, lvl.rank);
      assert.ok(Number.isFinite(cfg.width) && cfg.width >= 5, `${lvl.id} width`);
      assert.ok(Number.isFinite(cfg.height) && cfg.height >= 5, `${lvl.id} height`);
      assert.ok(Number.isFinite(cfg.order) && cfg.order >= 0 && cfg.order <= 6, `${lvl.id} order`);
      assert.ok(Number.isFinite(cfg.wordCount) && cfg.wordCount >= 0, `${lvl.id} wordCount`);
      assert.ok(
        Number.isFinite(cfg.maxAdjacency) && cfg.maxAdjacency >= 0,
        `${lvl.id} maxAdjacency`
      );
      assert.ok(
        Number.isFinite(cfg.minWordLength) && cfg.minWordLength >= 3,
        `${lvl.id} minWordLength`
      );
      assert.ok(
        Number.isFinite(cfg.maxWordLength) && cfg.maxWordLength >= 0,
        `${lvl.id} maxWordLength`
      );
      assert.equal(typeof cfg.allowDiagonals, 'boolean');
      assert.equal(typeof cfg.includeBackwards, 'boolean');
      assert.ok(cfg.sampling === 'weighted' || cfg.sampling === 'argmax');

      if (prev) {
        assert.ok(cfg.width >= prev.width, `width monotonic: ${prev.id}->${cfg.id}`);
        assert.ok(cfg.height >= prev.height, `height monotonic: ${prev.id}->${cfg.id}`);
        assert.ok(cfg.order >= prev.order, `order monotonic: ${prev.id}->${cfg.id}`);
        assert.ok(
          cfg.maxAdjacency >= prev.maxAdjacency,
          `maxAdjacency monotonic: ${prev.id}->${cfg.id}`
        );
        assert.ok(
          cfg.minWordLength >= prev.minWordLength,
          `minWordLength monotonic: ${prev.id}->${cfg.id}`
        );
        const prevMaxLen = prev.maxWordLength === 0 ? Infinity : prev.maxWordLength;
        const currMaxLen = cfg.maxWordLength === 0 ? Infinity : cfg.maxWordLength;
        assert.ok(currMaxLen >= prevMaxLen, `maxWordLength monotonic: ${prev.id}->${cfg.id}`);
        const prevCount = prev.wordCount === 0 ? Infinity : prev.wordCount;
        const currCount = cfg.wordCount === 0 ? Infinity : cfg.wordCount;
        assert.ok(currCount >= prevCount, `wordCount monotonic: ${prev.id}->${cfg.id}`);
        assert.ok(
          Number(cfg.allowDiagonals) >= Number(prev.allowDiagonals),
          `allowDiagonals monotonic: ${prev.id}->${cfg.id}`
        );
        assert.ok(
          Number(cfg.includeBackwards) >= Number(prev.includeBackwards),
          `includeBackwards monotonic: ${prev.id}->${cfg.id}`
        );
      }
      prev = cfg;
    }
  });

  it('preserves the exact original Normal baseline at grade-10', () => {
    assert.equal(DEFAULT_DIFFICULTY, 'grade-10');
    const normal = getDifficultyConfig('grade-10');
    assert.equal(normal.width, 15);
    assert.equal(normal.height, 15);
    assert.equal(normal.order, 3);
    assert.equal(normal.wordCount, 0);
    assert.equal(normal.allowDiagonals, true);
    assert.equal(normal.includeBackwards, false);
    assert.equal(normal.maxAdjacency, 1);
    assert.equal(normal.maxWordLength, 0);
    assert.equal(normal.sampling, 'weighted');
    assert.equal(normalizeDifficulty('normal'), 'grade-10');
    assert.equal(normalizeDifficulty('medium'), 'grade-10');
  });

  it('generates solvable English and Mathsearch puzzles across all 11 levels', () => {
    const english = loadPresetFiles('fantasy');
    const math = loadPresetFiles('math-basic');

    for (const lvl of DIFFICULTY_LEVELS) {
      const cfg = getDifficultyConfig(lvl.id);

      const engPuzzle = generatePuzzle({
        referenceText: english.referenceText,
        words: english.words,
        width: cfg.width,
        height: cfg.height,
        order: cfg.order,
        sampling: cfg.sampling,
        includeBackwards: cfg.includeBackwards,
        allowDiagonals: cfg.allowDiagonals,
        wordCount: cfg.wordCount,
        minWordLength: cfg.minWordLength,
        maxWordLength: cfg.maxWordLength,
        maxAdjacency: cfg.maxAdjacency,
        avoidWords: false,
        language: 'words',
        rng: makeRng(`eng-${lvl.id}`),
      });
      assert.ok(
        engPuzzle.placement.placed.length >= 5,
        `English ${lvl.id} placed ${engPuzzle.placement.placed.length}`
      );
      if (!cfg.allowDiagonals) {
        for (const p of engPuzzle.placement.placed) {
          assert.ok(
            p.dir === 'E' || p.dir === 'S',
            `${lvl.id} should only use E/S directions, got ${p.dir}`
          );
        }
      }

      const mathPuzzle = generatePuzzle({
        referenceText: math.referenceText,
        words: math.words,
        width: cfg.width,
        height: cfg.height,
        order: cfg.order,
        sampling: cfg.sampling,
        includeBackwards: cfg.includeBackwards,
        allowDiagonals: cfg.allowDiagonals,
        wordCount: cfg.wordCount,
        minWordLength: cfg.minWordLength,
        maxWordLength: cfg.maxWordLength,
        maxAdjacency: cfg.maxAdjacency,
        avoidWords: false,
        language: 'math',
        rng: makeRng(`math-${lvl.id}`),
      });
      assert.ok(
        mathPuzzle.placement.placed.length >= 5,
        `Math ${lvl.id} placed ${mathPuzzle.placement.placed.length}`
      );
    }
  });

  it('round-trips ?difficulty= in urlState, omits grade-10, and supports ?diff= alias', () => {
    const els = new Map([
      ['#cfg-difficulty', { value: 'grade-10' }],
      ['#welcome-difficulty', { value: 'grade-10' }],
      ['#cfg-width', { value: '15' }],
      ['#cfg-height', { value: '15' }],
      ['#cfg-order', { value: '3' }],
      ['#cfg-no-backwards', { checked: true }],
      ['#cfg-wordcount', { value: '0' }],
      ['#cfg-max-adjacency', { value: '1' }],
      ['#cfg-sampling', { value: 'weighted' }],
      ['#cfg-mode', { value: 'play' }],
    ]);
    const root = { querySelector: (sel) => els.get(sel) || null };

    // Normal (grade-10) should be omitted from serialized URL params.
    const defaultParams = serializeConfigToParams(root);
    assert.equal(defaultParams.has('difficulty'), false);

    // Applying Grade 4 updates controls and serializes ?difficulty=grade-4.
    applyDifficultyToControls(root, 'grade-4');
    assert.equal(els.get('#cfg-width').value, '9');
    assert.equal(els.get('#cfg-order').value, '1');
    assert.equal(els.get('#cfg-wordcount').value, '8');
    const g4Params = serializeConfigToParams(root);
    assert.equal(g4Params.get('difficulty'), 'grade-4');

    // Alias ?diff=very-hard resolves properly.
    assert.equal(getDifficultyFromUrl(new URLSearchParams('diff=very-hard')), 'very-hard');
    applyConfigFromUrl(root, new URLSearchParams('diff=insane'));
    assert.equal(els.get('#cfg-difficulty').value, 'insane');
  });

  it('keeps grade-10 best score keys backward-compatible and isolates other difficulties', () => {
    assert.equal(bestBucketKey(false, 'play', 'words', 'grade-10'), 'signature:play');
    assert.equal(bestBucketKey(true, 'play', 'math', 'grade-10'), 'classic:math:play');
    assert.equal(bestBucketKey(false, 'play', 'words', 'grade-4'), 'signature:play:grade-4');
    assert.equal(bestBucketKey(false, 'collapse', 'words', 'insane'), 'signature:collapse:insane');
  });
});
