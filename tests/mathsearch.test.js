import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  MATH_ALPHABET,
  normaliseMathText,
  evaluateExpression,
  isValidEquation,
  matchEquationSelection,
  generateEquations,
  generateEquationCorpus,
} from '../src/math/arithmeticLanguage.js';
import { generatePuzzle } from '../src/generator.js';
import { makeRng } from '../src/util/rng.js';
import { step } from '../src/grid/directions.js';
import {
  getLanguageFromUrl,
  applyConfigFromUrl,
  serializeConfigToParams,
} from '../src/ui/urlState.js';
import { getPresetLanguage, isMathPreset, pickRandomPreset } from '../src/ui/presets.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('arithmeticLanguage', () => {
  it('normalises ASCII math operators into canonical grid symbols', () => {
    assert.equal(normaliseMathText('3 * 4 = 12'), '3×4=12');
    assert.equal(normaliseMathText('18 / 3 = 6'), '18÷3=6');
    assert.equal(normaliseMathText('9 − 4 = 5'), '9-4=5');
    assert.equal(normaliseMathText('2+3=5  7*8=56', { keepSpaces: true }), '2+3=5 7×8=56');
    assert.equal(normaliseMathText('abc 12+5=17 xyz'), '12+5=17');
  });

  it('evaluates expressions with standard operator precedence and exact rationals', () => {
    assert.deepEqual(evaluateExpression('2+3×4'), { num: 14, den: 1 });
    assert.deepEqual(evaluateExpression('18÷3-2'), { num: 4, den: 1 });
    assert.deepEqual(evaluateExpression('1÷3×3'), { num: 1, den: 1 });
    assert.deepEqual(evaluateExpression('0+5'), { num: 5, den: 1 });
    // Invalid syntax, division by zero, leading zeros
    assert.equal(evaluateExpression('5÷0'), null);
    assert.equal(evaluateExpression('05+1'), null);
    assert.equal(evaluateExpression('+3+2'), null);
    assert.equal(evaluateExpression('3++2'), null);
    assert.equal(evaluateExpression('3+'), null);
  });

  it('validates true equations and rejects false or trivial ones', () => {
    assert.equal(isValidEquation('6×7=42'), true);
    assert.equal(isValidEquation('2+3×4=14'), true);
    assert.equal(isValidEquation('14=2+3×4'), true);
    assert.equal(isValidEquation('12-5=7'), true);
    assert.equal(isValidEquation('18÷3=6'), true);
    // False equations
    assert.equal(isValidEquation('6×7=43'), false);
    assert.equal(isValidEquation('2+2=5'), false);
    // Trivial identities (no operator)
    assert.equal(isValidEquation('5=5'), false);
    assert.equal(isValidEquation('12=12'), false);
    // Multiple equals or malformed
    assert.equal(isValidEquation('2+2=4=4'), false);
    assert.equal(isValidEquation('05+1=6'), false);
  });

  it('matches selections in either direction and prefers operator on LHS', () => {
    assert.deepEqual(matchEquationSelection('12-5=7'), { equation: '12-5=7', reversed: false });
    assert.deepEqual(matchEquationSelection('7=5-21'), { equation: '12-5=7', reversed: true });
    // Both "9=3+6" and "6+3=9" are valid; prefer operator on LHS ("6+3=9")
    assert.deepEqual(matchEquationSelection('9=3+6'), { equation: '6+3=9', reversed: true });
    assert.deepEqual(matchEquationSelection('6+3=9'), { equation: '6+3=9', reversed: false });
    assert.equal(matchEquationSelection('1+2=9'), null);
  });

  it('generates deterministic, unique, mathematically true equations and corpora', () => {
    for (const style of ['mixed', 'basic', 'times']) {
      const eqs = generateEquations({ style, count: 20, rng: makeRng(`seed-${style}`) });
      assert.equal(eqs.length, 20);
      assert.equal(new Set(eqs).size, 20);
      for (const eq of eqs) {
        assert.equal(isValidEquation(eq), true, `Expected valid equation: ${eq}`);
      }
      const corpus = generateEquationCorpus({ style, equations: 40, rng: makeRng(`c-${style}`) });
      const tokens = corpus.split(' ').filter(Boolean);
      assert.equal(tokens.length, 40);
      for (const t of tokens) {
        assert.equal(isValidEquation(t), true, `Expected valid corpus equation: ${t}`);
      }
    }
  });
});

describe('mathsearch puzzle generation', () => {
  const alphaSet = new Set(MATH_ALPHABET);

  it('generates a Markov-camouflaged mathsearch grid where every placed equation is readable', () => {
    const rng = makeRng('math-sig-1');
    const corpus = generateEquationCorpus({ style: 'mixed', equations: 180, rng });
    const words = generateEquations({ style: 'mixed', count: 14, maxLen: 8, rng });
    const { grid, placement, model } = generatePuzzle({
      referenceText: corpus,
      words,
      width: 15,
      height: 15,
      order: 3,
      language: 'math',
      lattice: 'square',
      includeBackwards: false,
      rng,
    });

    assert.equal(grid.language, 'math');
    assert.ok(placement.placed.length >= 10, `placed ${placement.placed.length} equations`);
    assert.ok(model && model.alphabet.size > 0);

    // Every cell must belong to the arithmetic alphabet
    for (let y = 0; y < grid.height; y++) {
      for (let x = 0; x < grid.width; x++) {
        const ch = grid.get(x, y);
        assert.ok(alphaSet.has(ch), `Unexpected char "${ch}" at (${x},${y})`);
      }
    }

    // Every placed equation must remain intact and readable
    for (const p of placement.placed) {
      let cx = p.x;
      let cy = p.y;
      let read = '';
      for (let i = 0; i < p.word.length; i++) {
        read += grid.get(cx, cy);
        const nxt = step('square', cx, cy, p.dir, 1);
        cx = nxt.x;
        cy = nxt.y;
      }
      assert.equal(read, p.word);
      assert.equal(isValidEquation(read), true);
    }
  });

  it('generates a Classic uniform-random mathsearch grid using only math symbols', () => {
    const rng = makeRng('math-classic-1');
    const words = generateEquations({ style: 'times', count: 12, maxLen: 8, rng });
    const { grid, placement, model } = generatePuzzle({
      referenceText: '',
      words,
      width: 14,
      height: 14,
      language: 'math',
      classicMode: true,
      rng,
    });

    assert.equal(model, null);
    assert.ok(placement.placed.length >= 8);
    for (let y = 0; y < grid.height; y++) {
      for (let x = 0; x < grid.width; x++) {
        assert.ok(alphaSet.has(grid.get(x, y)));
      }
    }
  });

  it('validates all packaged math presets have valid true equations', async () => {
    for (const presetKey of ['math-mixed', 'math-basic', 'math-times']) {
      assert.equal(getPresetLanguage(presetKey), 'math');
      assert.equal(isMathPreset(presetKey), true);
      const wlPath = path.join(ROOT, 'presets', presetKey, 'wordlist.txt');
      const refPath = path.join(ROOT, 'presets', presetKey, 'reference.txt');
      const wl = (await fs.readFile(wlPath, 'utf8'))
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      const ref = (await fs.readFile(refPath, 'utf8')).trim();
      assert.ok(wl.length >= 15, `${presetKey} should have >=15 target equations`);
      assert.ok(ref.length >= 500, `${presetKey} should have a rich reference corpus`);
      for (const eq of wl) {
        assert.equal(isValidEquation(eq), true, `${presetKey} invalid equation: ${eq}`);
      }
    }
    assert.equal(isMathPreset('fantasy'), false);
  });

  it('picks random presets across both languages by default and respects language filter', () => {
    const rng = makeRng('random-default-test');
    const seenLangs = new Set();
    const seenPresets = new Set();
    for (let i = 0; i < 40; i++) {
      const p = pickRandomPreset({ rng });
      seenPresets.add(p);
      seenLangs.add(getPresetLanguage(p));
    }
    assert.equal(seenLangs.has('words'), true);
    assert.equal(seenLangs.has('math'), true);
    assert.ok(seenPresets.size >= 4, `expected variety of presets, got ${seenPresets.size}`);

    for (let i = 0; i < 15; i++) {
      assert.equal(getPresetLanguage(pickRandomPreset({ language: 'math', rng })), 'math');
      assert.equal(getPresetLanguage(pickRandomPreset({ language: 'words', rng })), 'words');
    }
  });

  it('round-trips lang=math and supports ?math=1 alias in urlState', () => {
    assert.equal(getLanguageFromUrl(new URLSearchParams('lang=math')), 'math');
    assert.equal(getLanguageFromUrl(new URLSearchParams('math=1')), 'math');
    assert.equal(getLanguageFromUrl(new URLSearchParams('lang=words')), 'words');
    assert.equal(getLanguageFromUrl(new URLSearchParams('')), null);

    const els = new Map([
      ['#cfg-mode', { value: 'play' }],
      ['#cfg-language', { value: 'math' }],
      ['#cfg-preset', { value: 'math-mixed' }],
    ]);
    const root = { querySelector: (s) => els.get(s) || null };
    const params = serializeConfigToParams(root);
    assert.equal(params.get('lang'), 'math');
    assert.equal(params.get('preset'), 'math-mixed');

    // Default 'words' is omitted from URL for cleanliness
    els.get('#cfg-language').value = 'words';
    assert.equal(serializeConfigToParams(root).has('lang'), false);

    // ?math=1 sets #cfg-language to 'math'
    applyConfigFromUrl(root, new URLSearchParams('math=1'));
    assert.equal(els.get('#cfg-language').value, 'math');
  });
});
