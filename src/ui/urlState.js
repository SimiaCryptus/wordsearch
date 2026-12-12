// Persist and restore form configuration via URL query parameters.
// This enables navigable, shareable, linkable puzzle/game configurations.

import { DEFAULT_DIFFICULTY, normalizeDifficulty } from '../difficultySync.js';

// Map of form control ids <-> URL param keys.
const FIELDS = [
  { id: 'cfg-difficulty', key: 'difficulty', type: 'value', omitDefault: DEFAULT_DIFFICULTY },
  { id: 'cfg-mode', key: 'mode', type: 'value' },
  { id: 'cfg-language', key: 'lang', type: 'value', omitDefault: 'words' },
  { id: 'cfg-classic', key: 'classic', type: 'checked', omitFalse: true },
  { id: 'cfg-preset', key: 'preset', type: 'value' },
  { id: 'cfg-width', key: 'w', type: 'value' },
  { id: 'cfg-height', key: 'h', type: 'value' },
  { id: 'cfg-order', key: 'order', type: 'value' },
  { id: 'cfg-lattice', key: 'lattice', type: 'value' },
  { id: 'cfg-combiner', key: 'combiner', type: 'value' },
  { id: 'cfg-sampling', key: 'sampling', type: 'value' },
  { id: 'cfg-reftext', key: 'reftext', type: 'value', persist: false },
  { id: 'cfg-words', key: 'words', type: 'value', persist: false },
  { id: 'cfg-reftext-url', key: 'reftexturl', type: 'value' },
  { id: 'cfg-words-url', key: 'wordsurl', type: 'value' },
  { id: 'cfg-wordlist-url', key: 'wordlisturl', type: 'value' },
  { id: 'cfg-wordcount', key: 'wordcount', type: 'value' },
  { id: 'cfg-max-adjacency', key: 'maxadj', type: 'value' },
  { id: 'cfg-fontscale', key: 'fontscale', type: 'value' },
  { id: 'cfg-fontfamily', key: 'fontfamily', type: 'value' },
  { id: 'cfg-seed', key: 'seed', type: 'value' },
  { id: 'cfg-no-backwards', key: 'nobackwards', type: 'checked' },
  { id: 'cfg-debug', key: 'debug', type: 'checked' },
  { id: 'cfg-no-avoid-words', key: 'noavoidwords', type: 'checked' },
];

const KNOWN_KEYS = new Set([...FIELDS.map((f) => f.key), 'math', 'diff']);
const VALID_MODES = new Set(['play', 'collapse']);
const VALID_LANGUAGES = new Set(['words', 'math']);

/**
 * Read the canonical difficulty ID from the URL (?difficulty= or ?diff=), or null if absent.
 * @param {URLSearchParams} [params]
 * @returns {string|null}
 */
export function getDifficultyFromUrl(params = new URLSearchParams(window.location.search)) {
  const raw = params.get('difficulty') || params.get('diff');
  if (!raw) return null;
  return normalizeDifficulty(raw);
}

/**
 * Read the current language from the URL ('words' or 'math'), or null if absent.
 * Supports `?lang=math` and `?math=1` / `?math=true`.
 * @param {URLSearchParams} [params]
 * @returns {'words'|'math'|null}
 */
export function getLanguageFromUrl(params = new URLSearchParams(window.location.search)) {
  const mathFlag = params.get('math');
  if (mathFlag === '1' || mathFlag === 'true') return 'math';
  const raw = params.get('lang');
  if (VALID_LANGUAGES.has(raw)) return raw;
  return null;
}

/**
 * Read the current game mode from the URL, if valid.
 * @param {URLSearchParams} [params]
 * @returns {'play'|'collapse'|null}
 */
export function getModeFromUrl(params = new URLSearchParams(window.location.search)) {
  const m = params.get('mode');
  if (m === 'classic') return 'play';
  if (VALID_MODES.has(m)) return m;
  return null;
}

/**
 * Return true if the URL activates Classic Mode (?classic=1 or ?mode=classic).
 * @param {URLSearchParams} [params]
 */
export function isClassicFromUrl(params = new URLSearchParams(window.location.search)) {
  const raw = params.get('classic');
  if (raw === '1' || raw === 'true') return true;
  if (params.get('mode') === 'classic') return true;
  return false;
}

/**
 * Persist the current mode to the URL (preserving other params).
 * @param {string} mode
 * @param {{ push?: boolean }} [opts]
 */
export function persistModeToUrl(mode, { push = false } = {}) {
  const safeMode = VALID_MODES.has(mode) ? mode : 'play';
  const params = new URLSearchParams(window.location.search);
  params.set('mode', safeMode);
  const qs = params.toString();
  const newUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (newUrl === currentUrl) return;
  if (push) window.history.pushState(null, '', newUrl);
  else window.history.replaceState(null, '', newUrl);
}

/**
 * Returns true if the current URL contains any of our known config params.
 * @param {URLSearchParams} [params]
 */
export function hasUrlConfig(params = new URLSearchParams(window.location.search)) {
  return FIELDS.some((f) => params.has(f.key));
}

/**
 * Apply config values from the URL onto the form controls.
 * Only fields present in the URL are applied; others keep their defaults.
 * @param {Document|HTMLElement} root
 * @param {URLSearchParams} [params]
 */
export function applyConfigFromUrl(
  root = document,
  params = new URLSearchParams(window.location.search)
) {
  for (const f of FIELDS) {
    if (!params.has(f.key)) continue;
    const el = root.querySelector(`#${f.id}`);
    if (!el) continue;
    const raw = params.get(f.key);
    if (f.type === 'checked') {
      el.checked = raw === '1' || raw === 'true';
    } else if (f.key === 'difficulty') {
      el.value = normalizeDifficulty(raw);
    } else if (f.key === 'mode') {
      el.value = VALID_MODES.has(raw) ? raw : 'play';
    } else if (f.key === 'lang') {
      el.value = VALID_LANGUAGES.has(raw) ? raw : 'words';
    } else {
      el.value = raw;
    }
  }
  // Support ?diff= alias alongside ?difficulty=
  if (!params.has('difficulty') && params.has('diff')) {
    const diffEl = root.querySelector('#cfg-difficulty');
    if (diffEl) diffEl.value = normalizeDifficulty(params.get('diff'));
  }
  // Support ?mode=classic alias alongside ?classic=1
  if (params.get('mode') === 'classic') {
    const classicEl = root.querySelector('#cfg-classic');
    if (classicEl) classicEl.checked = true;
  }
  // Support ?math=1 / ?math=true alias alongside ?lang=math
  const mathFlag = params.get('math');
  if (mathFlag === '1' || mathFlag === 'true') {
    const langEl = root.querySelector('#cfg-language');
    if (langEl) langEl.value = 'math';
  }
}

/**
 * Build a URLSearchParams object from the current form control values.
 * @param {Document|HTMLElement} root
 * @returns {URLSearchParams}
 */
export function serializeConfigToParams(root = document) {
  const params = new URLSearchParams();
  for (const f of FIELDS) {
    if (f.persist === false) continue;
    const el = root.querySelector(`#${f.id}`);
    if (!el) continue;
    if (f.type === 'checked') {
      if (f.omitFalse && !el.checked) continue;
      params.set(f.key, el.checked ? '1' : '0');
    } else {
      const v = el.value;
      if (f.omitDefault !== undefined && v === f.omitDefault) continue;
      if (v !== null && v !== undefined && v !== '') params.set(f.key, v);
    }
  }
  return params;
}

/**
 * Read current form control values and serialise them into the URL.
 * Pass `{ push: true }` to push a navigable browser history entry (e.g. when
 * starting a new game or applying a new configuration); defaults to
 * `replaceState` for incremental edits.
 * @param {Document|HTMLElement} root
 * @param {{ push?: boolean }} [opts]
 */
export function persistConfigToUrl(root = document, { push = false } = {}) {
  const existing = new URLSearchParams(window.location.search);
  const params = serializeConfigToParams(root);
  for (const [k, v] of existing.entries()) {
    if (!KNOWN_KEYS.has(k) && !params.has(k)) {
      params.set(k, v);
    }
  }
  const qs = params.toString();
  const newUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (newUrl === currentUrl) return;
  if (push) window.history.pushState(null, '', newUrl);
  else window.history.replaceState(null, '', newUrl);
}
