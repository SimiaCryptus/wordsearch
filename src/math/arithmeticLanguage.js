// Arithmetic equation pseudolanguage for Mathsearch.
//
// Provides:
// - Canonical math alphabet: digits 0-9, operators + - × ÷, and =
// - Normalisation (maps ASCII * -> ×, / -> ÷, Unicode minus -> -)
// - Exact rational expression parser & equation validator (PEMDAS/BODMAS)
// - Deterministic procedural equation & corpus generators for Markov training
// - Fast accidental-true-equation avoidance for Play-mode filler

export const MATH_ALPHABET = [
  '0',
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '+',
  '-',
  '×',
  '÷',
  '=',
];

export const MATH_OPERATORS = new Set(['+', '-', '×', '÷']);
export const MIN_EQUATION_LEN = 5; // Shortest valid equation: e.g. 1+1=2

/**
 * Normalise raw text into the arithmetic equation alphabet.
 * Maps `*` -> `×`, `/` -> `÷`, `−`/`–` -> `-`, and strips non-math characters.
 *
 * @param {string} text
 * @param {object} [opts]
 * @param {boolean} [opts.keepSpaces]
 * @returns {string}
 */
export function normaliseMathText(text, opts = {}) {
  const { keepSpaces = false } = opts;
  let out = String(text || '');
  out = out.replace(/\*/g, '×').replace(/\//g, '÷').replace(/[−–—]/g, '-');
  out = out.replace(/[^0-9+\-×÷=]+/g, ' ');
  out = out.replace(/\s+/g, ' ').trim();
  if (!keepSpaces) {
    out = out.replace(/ /g, '');
  }
  return out;
}

function gcd(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

function makeFrac(num, den = 1) {
  if (den === 0 || !Number.isSafeInteger(num) || !Number.isSafeInteger(den)) return null;
  if (num === 0) return { num: 0, den: 1 };
  const sign = den < 0 ? -1 : 1;
  const g = gcd(num, den);
  const n = (sign * num) / g;
  const d = (sign * den) / g;
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d)) return null;
  return { num: n, den: d };
}

/**
 * Parse and evaluate an unsigned-integer arithmetic expression with +, -, ×, ÷
 * using standard operator precedence (× and ÷ before + and -, left-to-right).
 * Disallows leading zeros on multi-digit numbers (e.g. "05") and division by zero.
 *
 * @param {string} expr
 * @returns {{ num: number, den: number } | null}
 */
export function evaluateExpression(expr) {
  if (!expr || typeof expr !== 'string') return null;

  // Tokenise into alternating integer literals and binary operators.
  const numbers = [];
  const ops = [];
  let i = 0;
  const n = expr.length;

  while (i < n) {
    const start = i;
    while (i < n && expr[i] >= '0' && expr[i] <= '9') i++;
    if (i === start) return null; // Expected a number (catches leading/consecutive ops)
    const token = expr.slice(start, i);
    // Reject leading zeros on multi-digit integers (e.g. "00", "05").
    if (token.length > 1 && token[0] === '0') return null;
    const val = Number(token);
    if (!Number.isSafeInteger(val)) return null;
    numbers.push(makeFrac(val, 1));

    if (i < n) {
      const op = expr[i];
      if (!MATH_OPERATORS.has(op)) return null;
      ops.push(op);
      i++;
      if (i === n) return null; // Trailing operator
    }
  }

  if (numbers.length === 0 || numbers.length !== ops.length + 1) return null;

  // First pass: evaluate × and ÷ left-to-right.
  const addNums = [numbers[0]];
  const addOps = [];
  for (let k = 0; k < ops.length; k++) {
    const op = ops[k];
    const rhs = numbers[k + 1];
    if (op === '×' || op === '÷') {
      const lhs = addNums.pop();
      const res =
        op === '×'
          ? makeFrac(lhs.num * rhs.num, lhs.den * rhs.den)
          : rhs.num === 0
            ? null
            : makeFrac(lhs.num * rhs.den, lhs.den * rhs.num);
      if (!res) return null;
      addNums.push(res);
    } else {
      addOps.push(op);
      addNums.push(rhs);
    }
  }

  // Second pass: evaluate + and - left-to-right.
  let acc = addNums[0];
  for (let k = 0; k < addOps.length; k++) {
    const op = addOps[k];
    const rhs = addNums[k + 1];
    const num =
      op === '+' ? acc.num * rhs.den + rhs.num * acc.den : acc.num * rhs.den - rhs.num * acc.den;
    acc = makeFrac(num, acc.den * rhs.den);
    if (!acc) return null;
  }

  return acc;
}

/**
 * Return true iff `str` is a syntactically valid, mathematically true
 * arithmetic equation with exactly one `=` and at least one operator (+, -, ×, ÷).
 *
 * @param {string} str
 * @returns {boolean}
 */
export function isValidEquation(str) {
  if (!str || str.length < MIN_EQUATION_LEN) return false;
  const norm = normaliseMathText(str);
  if (norm.length !== str.length) return false;

  const eqIdx = norm.indexOf('=');
  if (eqIdx <= 0 || eqIdx === norm.length - 1) return false;
  // Must have exactly one '='.
  if (norm.indexOf('=', eqIdx + 1) !== -1) return false;

  // Require at least one operator so trivial identities like "5=5" don't match.
  let hasOp = false;
  for (let i = 0; i < norm.length; i++) {
    if (MATH_OPERATORS.has(norm[i])) {
      hasOp = true;
      break;
    }
  }
  if (!hasOp) return false;

  const lhs = evaluateExpression(norm.slice(0, eqIdx));
  if (!lhs) return false;
  const rhs = evaluateExpression(norm.slice(eqIdx + 1));
  if (!rhs) return false;

  return lhs.num === rhs.num && lhs.den === rhs.den;
}

function hasOperator(s) {
  for (let i = 0; i < s.length; i++) {
    if (MATH_OPERATORS.has(s[i])) return true;
  }
  return false;
}

/**
 * Check whether a grid selection (or its reverse) forms a valid true equation.
 * When both directions are valid (e.g. "2+3=5" and "5=3+2"), prefers the
 * orientation with an operator on the left-hand side of `=`.
 *
 * @param {string} str
 * @returns {{ equation: string, reversed: boolean } | null}
 */
export function matchEquationSelection(str) {
  if (!str || str.length < MIN_EQUATION_LEN) return null;
  const rev = [...str].reverse().join('');
  const fwdOk = isValidEquation(str);
  const revOk = rev !== str && isValidEquation(rev);
  if (!fwdOk && !revOk) return null;
  if (fwdOk && !revOk) return { equation: str, reversed: false };
  if (!fwdOk && revOk) return { equation: rev, reversed: true };
  // Both valid: prefer the orientation where the LHS contains an operator.
  const fwdLhsHasOp = hasOperator(str.slice(0, str.indexOf('=')));
  const revLhsHasOp = hasOperator(rev.slice(0, rev.indexOf('=')));
  if (!fwdLhsHasOp && revLhsHasOp) return { equation: rev, reversed: true };
  return { equation: str, reversed: false };
}

/**
 * Determine which math characters at (x, y) would accidentally complete a
 * mathematically true equation along any lattice direction. Used by the filler
 * in Mathsearch Play mode when `avoidWords` is enabled, so the Markov filler
 * builds convincing false-equation decoys rather than unintended solutions.
 *
 * @param {import('../grid/Grid.js').Grid} grid
 * @param {number} x
 * @param {number} y
 * @param {Array<{name:string,dx:number,dy:number}>} dirs
 * @param {'square'|'hex'|'triangular'} lattice
 * @param {(grid:any, x:number, y:number, dir:any, b:number, a:number, lat:string) => {before:string, after:string}} readLineAround
 * @param {number} [maxLen=7]
 * @returns {Set<string>}
 */
export function forbiddenMathChars(grid, x, y, dirs, lattice, readLineAround, maxLen = 7) {
  const avoid = new Set();
  const reach = maxLen - 1;
  for (const d of dirs) {
    const { before, after } = readLineAround(grid, x, y, d, reach, reach, lattice);
    if (before.length + 1 + after.length < MIN_EQUATION_LEN) continue;
    for (const ch of MATH_ALPHABET) {
      if (avoid.has(ch)) continue;
      const line = `${before}${ch}${after}`;
      const candPos = before.length;
      const maxSub = Math.min(maxLen, line.length);
      let formsEq = false;
      for (let len = MIN_EQUATION_LEN; len <= maxSub && !formsEq; len++) {
        const minStart = Math.max(0, candPos - len + 1);
        const maxStart = Math.min(candPos, line.length - len);
        for (let start = minStart; start <= maxStart; start++) {
          const sub = line.slice(start, start + len);
          if (sub.indexOf('=') === -1) continue;
          if (isValidEquation(sub) || isValidEquation([...sub].reverse().join(''))) {
            formsEq = true;
            break;
          }
        }
      }
      if (formsEq) avoid.add(ch);
    }
  }
  return avoid;
}

function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

function sampleOneEquation(style, rng) {
  if (style === 'basic') {
    if (rng() < 0.5) {
      const a = randInt(rng, 2, 45);
      const b = randInt(rng, 2, 45);
      return `${a}+${b}=${a + b}`;
    }
    const b = randInt(rng, 2, 39);
    const c = randInt(rng, 2, 45);
    return `${b + c}-${b}=${c}`;
  }

  if (style === 'times') {
    if (rng() < 0.5) {
      const a = randInt(rng, 2, 12);
      const b = randInt(rng, 2, 12);
      return `${a}×${b}=${a * b}`;
    }
    const b = randInt(rng, 2, 12);
    const c = randInt(rng, 2, 12);
    return `${b * c}÷${b}=${c}`;
  }

  // 'mixed': all four operators plus occasional 2-step equations
  const r = rng();
  if (r < 0.24) {
    const a = randInt(rng, 2, 35);
    const b = randInt(rng, 2, 35);
    return `${a}+${b}=${a + b}`;
  }
  if (r < 0.48) {
    const b = randInt(rng, 2, 30);
    const c = randInt(rng, 2, 35);
    return `${b + c}-${b}=${c}`;
  }
  if (r < 0.72) {
    const a = randInt(rng, 2, 12);
    const b = randInt(rng, 2, 12);
    return `${a}×${b}=${a * b}`;
  }
  if (r < 0.9) {
    const b = randInt(rng, 2, 12);
    const c = randInt(rng, 2, 12);
    return `${b * c}÷${b}=${c}`;
  }
  // Two-operator equation (respecting precedence)
  const a = randInt(rng, 2, 9);
  const b = randInt(rng, 2, 9);
  const c = randInt(rng, 1, 9);
  if (rng() < 0.5) {
    return `${a}×${b}+${c}=${a * b + c}`;
  }
  return `${a}×${b}-${c}=${a * b - c}`;
}

/**
 * Generate a list of unique, mathematically true arithmetic equations.
 *
 * @param {object} [opts]
 * @param {'mixed'|'basic'|'times'} [opts.style='mixed']
 * @param {number} [opts.count=24]
 * @param {number} [opts.minLen=5]
 * @param {number} [opts.maxLen=9]
 * @param {() => number} [opts.rng=Math.random]
 * @returns {string[]}
 */
export function generateEquations(opts = {}) {
  const { style = 'mixed', count = 24, minLen = 5, maxLen = 9, rng = Math.random } = opts;
  const seen = new Set();
  const out = [];
  let guard = count * 40;
  while (out.length < count && guard-- > 0) {
    const eq = sampleOneEquation(style, rng);
    if (eq.length < minLen || eq.length > maxLen) continue;
    if (seen.has(eq)) continue;
    if (!isValidEquation(eq)) continue;
    seen.add(eq);
    out.push(eq);
  }
  return out;
}

/**
 * Generate a space-separated reference corpus of true arithmetic equations
 * suitable for training the Order-N Markov model.
 *
 * @param {object} [opts]
 * @param {'mixed'|'basic'|'times'} [opts.style='mixed']
 * @param {number} [opts.equations=220]
 * @param {() => number} [opts.rng=Math.random]
 * @returns {string}
 */
export function generateEquationCorpus(opts = {}) {
  const { style = 'mixed', equations = 220, rng = Math.random } = opts;
  const list = [];
  for (let i = 0; i < equations; i++) {
    const eq = sampleOneEquation(style, rng);
    if (isValidEquation(eq)) list.push(eq);
  }
  return list.join(' ');
}
