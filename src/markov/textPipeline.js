// Normalise and tokenise reference text into a clean character stream.
import { normaliseMathText } from '../math/arithmeticLanguage.js';

/**
 * Normalise text: lowercase, collapse whitespace, strip to a
 * configurable alphabet (default a-z + space, or arithmetic equations when
 * `language: 'math'`).
 *
 * @param {string} text
 * @param {object} [opts]
 * @param {RegExp} [opts.allowed] characters to keep
 * @param {boolean} [opts.keepSpaces]
 * @param {'words'|'math'} [opts.language]
 * @returns {string}
 */
export function normaliseText(text, opts = {}) {
  const { keepSpaces = false, language = 'words' } = opts;
  if (language === 'math') {
    return normaliseMathText(text, { keepSpaces });
  }
  let out = (text || '').toLowerCase();
  // Replace any run of non-letters with a single space.
  out = out.replace(/[^a-z]+/g, ' ');
  out = out.replace(/\s+/g, ' ').trim();
  if (!keepSpaces) {
    out = out.replace(/ /g, '');
  }
  return out;
}

/**
 * Split normalised text into word/equation tokens.
 * @param {string} text
 * @param {object} [opts]
 * @param {'words'|'math'} [opts.language]
 * @returns {string[]}
 */
export function tokenise(text, opts = {}) {
  return normaliseText(text, { ...opts, keepSpaces: true })
    .split(' ')
    .filter(Boolean);
}
