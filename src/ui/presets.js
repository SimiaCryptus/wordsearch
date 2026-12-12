// Selectable presets: reference text corpora and target word lists.
// Each preset supplies a reference text (to train the Markov model) and a
// list of target words to hide in the grid.
//
// Presets now live as packaged text files under ./presets/<name>/:
//   - reference.txt  (corpus used to train the Markov model)
//   - wordlist.txt   (newline-separated target words to hide)
//
// Rather than bundling the corpora into JS, we keep lightweight metadata
// here (key + human-readable label) and lazily fetch the text files when a
// preset is applied.

// Static metadata for each available preset. The order here determines the
// order options appear in the UI <select>.
export const PRESETS = {
  science: { label: 'Science', language: 'words' },
  fantasy: { label: 'Fantasy', language: 'words' },
  kids: { label: 'Kids', language: 'words' },
  computers: { label: 'Computers', language: 'words' },
  nature: { label: 'Nature', language: 'words' },
  space: { label: 'Space', language: 'words' },
  ocean: { label: 'Ocean', language: 'words' },
  food: { label: 'Food', language: 'words' },
  'math-mixed': { label: 'Math: Mixed Arithmetic', language: 'math' },
  'math-basic': { label: 'Math: Add & Subtract', language: 'math' },
  'math-times': { label: 'Math: Multiply & Divide', language: 'math' },
};

export const DEFAULT_PRESET = 'fantasy';
export const DEFAULT_MATH_PRESET = 'math-mixed';

export function getPresetLanguage(presetKey) {
  return (PRESETS[presetKey] && PRESETS[presetKey].language) || 'words';
}

export function isMathPreset(presetKey) {
  return getPresetLanguage(presetKey) === 'math';
}

/**
 * Return all preset keys, optionally filtered by language ('words' | 'math').
 * @param {'words'|'math'|null} [language]
 * @returns {string[]}
 */
export function getPresetsForLanguage(language = null) {
  const keys = Object.keys(PRESETS);
  if (!language) return keys;
  return keys.filter((k) => getPresetLanguage(k) === language);
}

/**
 * Pick a random preset key.
 * - When `language` is specified ('words' or 'math'), picks uniformly from
 *   presets in that language.
 * - When `language` is omitted/null, picks a random language first ('words'
 *   or 'math') and then picks a random preset within that language, so both
 *   the language and wordlist/dictionary are randomised by default.
 * @param {{ language?: 'words'|'math'|null, rng?: () => number }} [opts]
 * @returns {string}
 */
export function pickRandomPreset(opts = {}) {
  const { language = null, rng = Math.random } = opts;
  let targetLang = language;
  if (!targetLang) {
    const langs = [...new Set(Object.values(PRESETS).map((p) => p.language || 'words'))];
    targetLang = langs[Math.floor(rng() * langs.length)] || 'words';
  }
  const pool = getPresetsForLanguage(targetLang);
  if (!pool.length) return DEFAULT_PRESET;
  return pool[Math.floor(rng() * pool.length)];
}

// Relative URLs of the packaged reference + word-list text files for each
// preset. These are what get persisted to the URL (so links don't carry the
// entire corpus). The preset name is only used by the UI to resolve these
// pre-packaged files; nothing downstream depends on the preset key.
export function presetReferenceUrl(presetKey) {
  return `./presets/${presetKey}/reference.txt`;
}

export function presetWordsUrl(presetKey) {
  return `./presets/${presetKey}/wordlist.txt`;
}

/** Fetch the raw text contents of a packaged preset file. */
async function fetchText(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to load preset file: ${url} (${res.status})`);
  }
  return res.text();
}

/**
 * Load a preset's reference text and word list from the packaged text files.
 * Returns `{ referenceText, words }` or `null` if the preset is unknown.
 */
export async function loadPreset(presetKey) {
  if (!PRESETS[presetKey]) return null;
  const [referenceText, wordsRaw] = await Promise.all([
    fetchText(presetReferenceUrl(presetKey)),
    fetchText(presetWordsUrl(presetKey)),
  ]);
  const words = wordsRaw
    .split(/\r?\n/)
    .map((w) => w.trim())
    .filter(Boolean);
  return { referenceText, words };
}

/** Apply a preset's text + words to the relevant form controls. */
export async function applyPreset(root, presetKey) {
  const preset = await loadPreset(presetKey);
  if (!preset) return;
  const textEl = root.querySelector('#cfg-reftext');
  const wordsEl = root.querySelector('#cfg-words');
  if (textEl) textEl.value = preset.referenceText;
  if (wordsEl) wordsEl.value = preset.words.join('\n');
  // Point the URL fields at the packaged relative files so a shared link
  // references those resources rather than embedding the raw text.
  const refUrlEl = root.querySelector('#cfg-reftext-url');
  const wordsUrlEl = root.querySelector('#cfg-words-url');
  if (refUrlEl) refUrlEl.value = presetReferenceUrl(presetKey);
  if (wordsUrlEl) wordsUrlEl.value = presetWordsUrl(presetKey);
}

/** Populate a <select> element with preset options grouped by language. */
export function populatePresetSelect(selectEl) {
  if (!selectEl) return;
  selectEl.innerHTML = '';
  const wordGroup = document.createElement('optgroup');
  wordGroup.label = 'Wordsearch (English)';
  const mathGroup = document.createElement('optgroup');
  mathGroup.label = 'Mathsearch (Equations)';

  for (const [key, preset] of Object.entries(PRESETS)) {
    const opt = document.createElement('option');
    opt.value = key;
    opt.textContent = preset.label;
    if (key === DEFAULT_PRESET) opt.selected = true;
    if (preset.language === 'math') mathGroup.appendChild(opt);
    else wordGroup.appendChild(opt);
  }
  selectEl.appendChild(wordGroup);
  selectEl.appendChild(mathGroup);
}
