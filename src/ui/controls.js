// Read configuration from the controls form.
import { updateGridFont } from './render.js';
import { persistConfigToUrl } from './urlState.js';
import { makeRng } from '../util/rng.js';
import { getDifficultyConfig } from '../difficultyConfig.js';
import { DEFAULT_DIFFICULTY } from '../difficultySync.js';

/**
 * Collect config values from form elements.
 * @param {Document|HTMLElement} root
 */
export function readConfig(root = document) {
  const val = (id, def) => {
    const el = root.querySelector(`#${id}`);
    return el ? el.value : def;
  };
  const difficultyCfg = getDifficultyConfig(val('cfg-difficulty', DEFAULT_DIFFICULTY));
  const mode = val('cfg-mode', 'play') === 'collapse' ? 'collapse' : 'play';
  const language = val('cfg-language', 'words') === 'math' ? 'math' : 'words';
  const classicMode = !!(root.querySelector('#cfg-classic') || {}).checked;
  const width = Math.max(5, Math.min(40, parseInt(val('cfg-width', '15'), 10) || 15));
  const height = Math.max(5, Math.min(40, parseInt(val('cfg-height', '15'), 10) || 15));
  const orderRaw = parseInt(val('cfg-order', '3'), 10);
  const order = Number.isFinite(orderRaw) ? Math.max(0, Math.min(6, orderRaw)) : 3;
  const combiner = val('cfg-combiner', 'product');
  const sampling = val('cfg-sampling', 'weighted');
  const lattice = classicMode ? 'square' : val('cfg-lattice', 'square');
  const referenceText = val('cfg-reftext', '');
  // Optional text rendering controls. fontScale multiplies the auto-computed
  // font size (default 1.0 = 50% of cell). fontFamily is a CSS font stack.
  const fontScaleRaw = parseFloat(val('cfg-fontscale', '1'));
  const fontScale = Number.isFinite(fontScaleRaw) && fontScaleRaw > 0 ? fontScaleRaw : 1;
  const fontFamily = val('cfg-fontfamily', "'JetBrains Mono', monospace");
  const debug = !!(root.querySelector('#cfg-debug') || {}).checked;
  const includeBackwards = classicMode
    ? true
    : !(root.querySelector('#cfg-no-backwards') || {}).checked;
  const allowDiagonals = classicMode ? true : difficultyCfg.allowDiagonals;
  // Maximum number of other words a placed word may overlap/touch.
  // 0 disables intersection-seeking entirely. Range 0–5, default 1.
  const maxAdjacencyRaw = parseInt(val('cfg-max-adjacency', '1'), 10);
  const maxAdjacency =
    Number.isFinite(maxAdjacencyRaw) && maxAdjacencyRaw >= 0 ? Math.min(maxAdjacencyRaw, 5) : 1;
  // Optional cap on how many words to randomly select from the (possibly
  // large) target list. 0 / blank means "use all".
  const wordCountRaw = val('cfg-wordcount', '');
  const wordCount = parseInt(wordCountRaw, 10);
  // Optional random seed for deterministic, linkable games. Blank = random.
  const seed = val('cfg-seed', '').trim();
  // Whether to avoid accidentally forming real words while filling. This is
  // desirable for classic wordsearches but undesired for collapse mode where
  // the goal is to FIND words. Default on.
  const avoidWords = !(root.querySelector('#cfg-no-avoid-words') || {}).checked;

  const words = val('cfg-words', '')
    .split(/[\n,]+/)
    .map((w) => w.trim())
    .filter(Boolean);

  return {
    difficulty: difficultyCfg.id,
    mode,
    language,
    classicMode,
    width,
    height,
    order,
    combiner,
    sampling,
    lattice,
    referenceText,
    words,
    fontScale,
    fontFamily,
    debug,
    includeBackwards,
    allowDiagonals,
    minWordLength: difficultyCfg.minWordLength,
    maxWordLength: difficultyCfg.maxWordLength,
    maxAdjacency,
    wordCount: Number.isFinite(wordCount) && wordCount > 0 ? wordCount : 0,
    seed,
    rng: makeRng(seed),
    avoidWords,
  };
}

/**
 * Wire a file input to populate the reference text area.
 */
export function wireFileUpload(root = document) {
  const fileEl = root.querySelector('#cfg-reffile');
  const textEl = root.querySelector('#cfg-reftext');
  if (!fileEl || !textEl) return;
  fileEl.addEventListener('change', async () => {
    const file = fileEl.files && fileEl.files[0];
    if (!file) return;
    textEl.value = await file.text();
  });
}
/**
 * Wire the text-size (font scale) and font-family controls so they update
 * the rendered grid in realtime, without regenerating the puzzle.
 * @param {HTMLElement} container the #grid host element
 * @param {Document|HTMLElement} root the form root
 */
export function wireLiveFontControls(container, root = document) {
  const scaleEl = root.querySelector('#cfg-fontscale');
  const familyEl = root.querySelector('#cfg-fontfamily');
  const apply = () => {
    const scaleRaw = parseFloat(scaleEl ? scaleEl.value : '1');
    const fontScale = Number.isFinite(scaleRaw) && scaleRaw > 0 ? scaleRaw : 1;
    const fontFamily = familyEl ? familyEl.value : undefined;
    updateGridFont(container, { fontScale, fontFamily });
  };
  if (scaleEl) scaleEl.addEventListener('input', apply);
  if (familyEl) familyEl.addEventListener('change', apply);
}
/**
 * Wire every configuration control so that any change is persisted to the URL.
 * Optionally invokes a callback after persisting (e.g. to regenerate).
 * @param {Document|HTMLElement} root
 * @param {() => void} [onChange]
 */
export function wireConfigPersistence(root = document, onChange) {
  const ids = [
    'cfg-mode',
    'cfg-language',
    'cfg-classic',
    'cfg-preset',
    'cfg-width',
    'cfg-height',
    'cfg-order',
    'cfg-lattice',
    'cfg-combiner',
    'cfg-sampling',
    'cfg-reftext',
    'cfg-words',
    'cfg-reftext-url',
    'cfg-words-url',
    'cfg-wordlist-url',
    'cfg-wordcount',
    'cfg-max-adjacency',
    'cfg-fontscale',
    'cfg-fontfamily',
    'cfg-no-backwards',
    'cfg-debug',
    'cfg-seed',
    'cfg-no-avoid-words',
  ];
  for (const id of ids) {
    const el = root.querySelector(`#${id}`);
    if (!el) continue;
    const evt = el.tagName === 'SELECT' || el.type === 'checkbox' ? 'change' : 'input';
    el.addEventListener(evt, () => {
      persistConfigToUrl(root);
      if (typeof onChange === 'function') onChange(id);
    });
  }
}
