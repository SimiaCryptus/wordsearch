// Helpers for handling (potentially large) target word lists.

import { normaliseText } from '../markov/textPipeline.js';
// Cache for the externally-loaded forbidden word list (wordlist.txt) so we
// only fetch/parse it once per session.
let externalWordsCache = null;
let externalWordsUrl = null;
/**
 * Fetch and cache the project-level `wordlist.txt` (located alongside
 * index.html, i.e. one level above the `src/` directory). The list is used
 * as an additional dictionary of "real" words we must avoid accidentally
 * forming while filling the grid. Returns a cleaned array of words.
 *
 * Safe to call in non-browser/test environments: if `fetch` is unavailable
 * or the request fails, it resolves to an empty list.
 * @param {string} [url]
 * @param {object} [opts]
 * @param {boolean} [opts.force] re-fetch even if a list is already cached
 * @returns {Promise<string[]>}
 */
export async function loadExternalWordList(url = 'wordlist.txt', opts = {}) {
  const { force = false } = opts;
  // Reuse the cache only when the URL hasn't changed and no reload is forced.
  if (externalWordsCache && !force && url === externalWordsUrl) return externalWordsCache;
  externalWordsUrl = url;
  if (typeof fetch !== 'function') {
    externalWordsCache = [];
    return externalWordsCache;
  }
  try {
    const resp = await fetch(url);
    if (!resp.ok) {
      console.warn(`[wordlist] fetch ${url} failed: ${resp.status}`);
      externalWordsCache = [];
      return externalWordsCache;
    }
    const text = await resp.text();
    externalWordsCache = cleanWordList(text.split(/\r?\n/));
    console.log(`[wordlist] loaded ${externalWordsCache.length} words from ${url}`);
  } catch {
    console.warn(`[wordlist] error loading ${url}`);
    externalWordsCache = [];
  }
  return externalWordsCache;
}

/** Override / preload the external word cache (handy for tests). */
export function setExternalWordList(words = []) {
  externalWordsCache = cleanWordList(words);
}

/** Synchronously read the currently-cached external word list. */
export function getExternalWordList() {
  return externalWordsCache || [];
}

/**
 * Clean a raw word list: normalise, drop empties, de-duplicate.
 * @param {string[]} words
 * @param {object} [opts]
 * @param {'words'|'math'} [opts.language]
 * @returns {string[]}
 */
export function cleanWordList(words = [], opts = {}) {
  const { language = 'words' } = opts;
  const seen = new Set();
  const out = [];
  for (const w of words) {
    const n = normaliseText(w, { language });
    if (n && !seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  }
  return out;
}

/**
 * Randomly select up to `count` words from the cleaned list. When count is
 * 0 / falsy or >= list length, the whole (cleaned) list is returned.
 * Supports optional soft length preferences (`minWordLength`, `maxWordLength`)
 * and grid-fit filtering (`maxGridDim`) so grade-level difficulty tiers prefer
 * age-appropriate word lengths without ever starving a preset.
 * Uses a partial Fisher–Yates shuffle so it scales to large lists.
 * @param {string[]} words
 * @param {number} count
 * @param {() => number} [rng]
 * @param {object} [opts]
 * @param {'words'|'math'} [opts.language]
 * @param {number} [opts.minWordLength]
 * @param {number} [opts.maxWordLength]
 * @param {number} [opts.maxGridDim]
 * @returns {string[]}
 */
export function selectWords(words = [], count = 0, rng = Math.random, opts = {}) {
  const { minWordLength = 0, maxWordLength = 0, maxGridDim = 0 } = opts;
  let clean = cleanWordList(words, opts);

  if (maxGridDim > 0) {
    const fitting = clean.filter((w) => w.length <= maxGridDim);
    if (fitting.length) clean = fitting;
  }

  const shuffleSample = (arr, limit) => {
    const copy = arr.slice();
    const take = limit > 0 && limit < copy.length ? limit : copy.length;
    for (let i = 0; i < take; i++) {
      const j = i + Math.floor(rng() * (copy.length - i));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy.slice(0, take);
  };

  const hasLengthPref = maxWordLength > 0 || minWordLength > 3;
  if (hasLengthPref && clean.length > 0) {
    const matchesPref = (w) =>
      (minWordLength <= 0 || w.length >= minWordLength) &&
      (maxWordLength <= 0 || w.length <= maxWordLength);
    const preferred = clean.filter(matchesPref);
    const fallback = clean.filter((w) => !matchesPref(w));

    if (count > 0) {
      const picked = shuffleSample(preferred, count);
      if (picked.length < count && fallback.length > 0) {
        // Sort fallback closest to preferred range (shortest first if capped, longest first if floored).
        fallback.sort((a, b) => (maxWordLength > 0 ? a.length - b.length : b.length - a.length));
        picked.push(...fallback.slice(0, count - picked.length));
      }
      return picked;
    }

    // When count === 0 (use all), apply minWordLength soft preference while
    // keeping a healthy puzzle size (at least 12 words if the list has them).
    const minKeep = Math.min(12, clean.length);
    if (preferred.length >= minKeep) {
      return preferred;
    }
    fallback.sort((a, b) => (maxWordLength > 0 ? a.length - b.length : b.length - a.length));
    return [...preferred, ...fallback.slice(0, Math.max(0, minKeep - preferred.length))];
  }

  if (!count || count >= clean.length) return clean;
  return shuffleSample(clean, count);
}

/**
 * Build a lookup structure for fast "would this complete a word?" checks
 * during grid filling. We store every word AND its reverse (so the check
 * is direction-agnostic), plus the maximum word length to bound how far
 * back we need to read along each direction.
 *
 * `extraWords` lets callers merge in an additional dictionary (e.g. the
 * project-level wordlist.txt) so common real words are never accidentally
 * formed by the random fill letters.
 * @param {string[]} words
 * @param {string[]} [extraWords]
 * @param {number} [minLen]
 * @param {object} [opts]
 * @param {'words'|'math'} [opts.language]
 * @returns {{set:Set<string>, maxLen:number}}
 */
export function buildForbiddenIndex(
  words = [],
  extraWords = getExternalWordList(),
  minLen = 4,
  opts = {}
) {
  const { language = 'words' } = opts;
  const set = new Set();
  let maxLen = 0;
  // In math mode, skip the English external wordlist so we only index target equations.
  const effectiveExtra = language === 'math' ? [] : extraWords;
  const all = cleanWordList([...words, ...effectiveExtra], { language });
  console.log(
    `[wordlist] buildForbiddenIndex: target=${words.length} extra=${effectiveExtra.length} combined=${all.length}`
  );
  for (const w of all) {
    // Short fragments (a, is, the, cat...) occur so often that forbidding
    // them removes nearly every candidate letter and collapses the fill
    // distribution. Only guard against longer, "real" words.
    if (w.length < minLen) continue;
    set.add(w);
    set.add([...w].reverse().join(''));
    if (w.length > maxLen) maxLen = w.length;
  }
  console.log(`[wordlist] forbidden index: ${set.size} entries, maxLen=${maxLen}`);
  return { set, maxLen };
}
