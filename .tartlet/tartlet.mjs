#!/usr/bin/env node
import { readdirSync, mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { basename, resolve, join } from "node:path";
import { createHash } from "node:crypto";
const SMALL = 2147483647;
const SMALL_B = 0x7fffffffn;
const SAFE = Number.MAX_SAFE_INTEGER;
const ZERO = { n: 0, d: 1 };
const ONE = { n: 1, d: 1 };
function isSmall(r) {
  return typeof r.n === "number";
}
function safe(x) {
  return x <= SAFE && x >= -SAFE;
}
function gcdN(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b !== 0) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a;
}
function gcdB(a, b) {
  if (a < 0n) a = -a;
  if (b < 0n) b = -b;
  while (b !== 0n) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a;
}
function normN(n, d) {
  if (d === 0) throw new RangeError("Rational: zero denominator");
  if (n === 0) return ZERO;
  if (d < 0) {
    n = -n;
    d = -d;
  }
  const g = gcdN(n, d);
  if (g !== 1) {
    n /= g;
    d /= g;
  }
  if (d <= SMALL && n <= SMALL && n >= -SMALL) return { n, d };
  return { n: BigInt(n), d: BigInt(d) };
}
function normB(n, d) {
  if (d === 0n) throw new RangeError("Rational: zero denominator");
  if (n === 0n) return ZERO;
  if (d < 0n) {
    n = -n;
    d = -d;
  }
  const g = gcdB(n, d);
  if (g !== 1n) {
    n /= g;
    d /= g;
  }
  if (d <= SMALL_B && n <= SMALL_B && n >= -SMALL_B) return { n: Number(n), d: Number(d) };
  return { n, d };
}
function big(r) {
  return [BigInt(r.n), BigInt(r.d)];
}
function rat(n, d = 1) {
  if (typeof n === "number" && typeof d === "number") {
    if (!Number.isInteger(n) || !Number.isInteger(d)) throw new RangeError("rat: integer components required");
    if (safe(n) && safe(d)) return normN(n, d);
  }
  return normB(BigInt(n), BigInt(d));
}
function isRational(x) {
  if (typeof x !== "object" || x === null) return false;
  const r = x;
  return typeof r.n === "number" && typeof r.d === "number" || typeof r.n === "bigint" && typeof r.d === "bigint";
}
function add(a, b) {
  if (isSmall(a) && isSmall(b)) {
    if (a.d === b.d) {
      const s = a.n + b.n;
      if (safe(s)) return normN(s, a.d);
    } else {
      const x = a.n * b.d;
      const y = b.n * a.d;
      const z = a.d * b.d;
      if (safe(x) && safe(y) && safe(z) && safe(x + y)) return normN(x + y, z);
    }
  }
  const [an, ad] = big(a);
  const [bn, bd] = big(b);
  return normB(an * bd + bn * ad, ad * bd);
}
function neg(a) {
  if (isSmall(a)) return a.n === 0 ? ZERO : { n: -a.n, d: a.d };
  return { n: -a.n, d: a.d };
}
function sub(a, b) {
  return add(a, neg(b));
}
function mul(a, b) {
  if (isSmall(a) && isSmall(b)) {
    const x = a.n * b.n;
    const z = a.d * b.d;
    if (safe(x) && safe(z)) return normN(x, z);
  }
  const [an, ad] = big(a);
  const [bn, bd] = big(b);
  return normB(an * bn, ad * bd);
}
function div(a, b) {
  if (isZero(b)) throw new RangeError("Rational: division by zero");
  if (isSmall(a) && isSmall(b)) {
    const x = a.n * b.d;
    const z = a.d * b.n;
    if (safe(x) && safe(z)) return normN(x, z);
  }
  const [an, ad] = big(a);
  const [bn, bd] = big(b);
  return normB(an * bd, ad * bn);
}
function cmp(a, b) {
  if (isSmall(a) && isSmall(b)) {
    const x2 = a.n * b.d;
    const y2 = b.n * a.d;
    if (safe(x2) && safe(y2)) return x2 < y2 ? -1 : x2 > y2 ? 1 : 0;
  }
  const [an, ad] = big(a);
  const [bn, bd] = big(b);
  const x = an * bd;
  const y = bn * ad;
  return x < y ? -1 : x > y ? 1 : 0;
}
const eq = (a, b) => cmp(a, b) === 0;
const lt = (a, b) => cmp(a, b) < 0;
const lte = (a, b) => cmp(a, b) <= 0;
const gt = (a, b) => cmp(a, b) > 0;
const gte = (a, b) => cmp(a, b) >= 0;
const min = (a, b) => lte(a, b) ? a : b;
const max = (a, b) => gte(a, b) ? a : b;
function isZero(a) {
  return isSmall(a) ? a.n === 0 : a.n === 0n;
}
function floor(a) {
  if (isSmall(a)) {
    const m = a.n % a.d;
    let q2 = (a.n - m) / a.d;
    if (m < 0) q2 -= 1;
    return normN(q2, 1);
  }
  const [n, d] = big(a);
  let q = n / d;
  if (n % d !== 0n && n < 0n) q -= 1n;
  return normB(q, 1n);
}
function toNumber(a) {
  return Number(a.n) / Number(a.d);
}
function toString(a) {
  return isSmall(a) ? a.d === 1 ? String(a.n) : `${String(a.n)}/${String(a.d)}` : `${a.n.toString()}/${a.d.toString()}`;
}
function fromFloat(x, maxDen = 1e6) {
  if (!Number.isFinite(x)) throw new RangeError("fromFloat: non-finite");
  if (Number.isInteger(x) && safe(x)) return normN(x, 1);
  let h0 = 0;
  let h1 = 1;
  let k0 = 1;
  let k1 = 0;
  let v = x;
  for (let i = 0; i < 64; i++) {
    const a = Math.floor(v);
    const h2 = a * h1 + h0;
    const k2 = a * k1 + k0;
    if (k2 > maxDen || !safe(h2)) break;
    h0 = h1;
    h1 = h2;
    k0 = k1;
    k1 = k2;
    const frac2 = v - a;
    if (frac2 < 1e-12) break;
    v = 1 / frac2;
  }
  return k1 === 0 ? normN(Math.round(x), 1) : normN(h1, k1);
}
const DIGITS$1 = /^\d*$/;
const EXPONENT = /^[+-]?\d+$/;
function parseDecimal(text) {
  let body = text;
  let negative = false;
  if (body.startsWith("+") || body.startsWith("-")) {
    negative = body.startsWith("-");
    body = body.slice(1);
  }
  let expText = "0";
  const e = body.search(/[eE]/);
  if (e >= 0) {
    expText = body.slice(e + 1);
    body = body.slice(0, e);
    if (!EXPONENT.test(expText)) return null;
  }
  const dot = body.indexOf(".");
  const intPart = dot >= 0 ? body.slice(0, dot) : body;
  const fracPart = dot >= 0 ? body.slice(dot + 1) : "";
  if (!DIGITS$1.test(intPart) || !DIGITS$1.test(fracPart)) return null;
  if (intPart === "" && fracPart === "") return null;
  const exp = Number(expText) - fracPart.length;
  if (Math.abs(exp) > 40) return null;
  let n = BigInt(intPart + fracPart || "0");
  if (negative) n = -n;
  return exp >= 0 ? normB(n * 10n ** BigInt(exp), 1n) : normB(n, 10n ** BigInt(-exp));
}
function spanCycles(s) {
  const out = [];
  let b = s.begin;
  while (lt(b, s.end)) {
    const e = min(add(floor(b), ONE), s.end);
    out.push({ begin: b, end: e });
    b = e;
  }
  return out;
}
function sect(a, b) {
  const begin = max(a.begin, b.begin);
  const end = min(a.end, b.end);
  return lt(begin, end) ? { begin, end } : null;
}
function mapSpan(s, f) {
  return { begin: f(s.begin), end: f(s.end) };
}
const SAFE_B = BigInt(Number.MAX_SAFE_INTEGER);
function enc(x) {
  if (typeof x === "number") return x;
  return x <= SAFE_B && x >= -SAFE_B ? Number(x) : x.toString();
}
function toJson(r) {
  return [enc(r.n), enc(r.d)];
}
function rate(s, c) {
  return s.a === s.b ? s.a : s.a + (s.b - s.a) * (c - s.c0) / (s.c1 - s.c0);
}
function span(s, x, y) {
  if (s.a === s.b) return (y - x) / s.a;
  const k = (s.b - s.a) / (s.c1 - s.c0);
  return Math.log(rate(s, y) / rate(s, x)) / k;
}
function tempoCurve(map, base) {
  const b0 = toNumber(base);
  const segs = [];
  const first = map[0];
  if (!first) {
    segs.push({ c0: -Infinity, c1: Infinity, a: b0, b: b0 });
  } else {
    segs.push({ c0: -Infinity, c1: toNumber(first.cycle), a: b0, b: b0 });
    for (let i = 0; i + 1 < map.length; i++) {
      const p = map[i];
      const q = map[i + 1];
      if (!p || !q) continue;
      const c0 = toNumber(p.cycle);
      const c1 = toNumber(q.cycle);
      if (c1 > c0) segs.push({ c0, c1, a: toNumber(p.cps), b: toNumber(q.cps) });
    }
    const last = map[map.length - 1] ?? first;
    const l = toNumber(last.cps);
    segs.push({ c0: toNumber(last.cycle), c1: Infinity, a: l, b: l });
  }
  const between = (x, y) => {
    let t = 0;
    for (const s of segs) {
      const lo = Math.max(x, s.c0);
      const hi = Math.min(y, s.c1);
      if (hi > lo) t += span(s, lo, hi);
    }
    return t;
  };
  return {
    seconds: (c) => c >= 0 ? between(0, c) : -between(c, 0),
    cycle: (t) => {
      const s0 = segs[0];
      if (t <= 0 || !s0) return t * (s0?.a ?? b0);
      let rem = t;
      let x = 0;
      for (const s of segs) {
        if (s.c1 <= x) continue;
        const lo = Math.max(x, s.c0);
        const dt = Number.isFinite(s.c1) ? span(s, lo, s.c1) : Infinity;
        if (rem <= dt) {
          const r = rate(s, lo);
          if (s.a === s.b) return lo + rem * r;
          const k = (s.b - s.a) / (s.c1 - s.c0);
          return lo + (r * Math.exp(k * rem) - r) / k;
        }
        rem -= dt;
        x = s.c1;
      }
      return x;
    },
    cps: (c) => {
      for (const s of segs) if (c >= s.c0 && c < s.c1) return rate(s, c);
      return segs[segs.length - 1]?.a ?? b0;
    }
  };
}
const PUNCT = /* @__PURE__ */ new Set(["[", "]", "<", ">", "{", "}", ",", "*", "/", "!", "@", ":", "(", ")", "?", "%", "|"]);
const WORD = /[A-Za-z0-9#.\-_^']/;
const SPACE = /\s/;
function lexMini(src) {
  const tokens = [];
  const diagnostics = [];
  let i = 0;
  let space = true;
  while (i < src.length) {
    const ch = src.charAt(i);
    if (SPACE.test(ch)) {
      i++;
      space = true;
      continue;
    }
    if (ch === "~") {
      tokens.push({ kind: "rest", text: ch, start: i, end: i + 1, spaceBefore: space });
      i++;
    } else if (PUNCT.has(ch)) {
      tokens.push({ kind: "punct", text: ch, start: i, end: i + 1, spaceBefore: space });
      i++;
    } else if (WORD.test(ch)) {
      let j = i + 1;
      while (j < src.length && WORD.test(src.charAt(j))) j++;
      tokens.push({ kind: "word", text: src.slice(i, j), start: i, end: j, spaceBefore: space });
      i = j;
    } else {
      diagnostics.push({ id: "E-MINI-CHAR", message: `Unexpected character \`${ch}\` in pattern.`, range: [i, i + 1] });
      i++;
    }
    space = false;
  }
  return { tokens, diagnostics };
}
const MAX_STEP_MULTIPLIER = 1024;
const MAX_MINI_DEPTH = 32;
const LIMIT$1 = rat(MAX_STEP_MULTIPLIER);
const INT = /^\d+$/;
const SEQ_END = [",", "]", ">", "}", ")", "|"];
function parseMini(src) {
  const { tokens, diagnostics } = lexMini(src);
  const parser = new MiniParser(tokens, diagnostics);
  return { ast: parser.parseTop(), diagnostics };
}
function singleAtomText(ast) {
  if (ast.t !== "seq" || ast.steps.length !== 1) return void 0;
  const body = ast.steps[0]?.body;
  return body?.t === "atom" ? body.text : void 0;
}
class MiniParser {
  constructor(toks, diags) {
    this.toks = toks;
    this.diags = diags;
  }
  i = 0;
  depth = 0;
  aborted = false;
  parseTop() {
    const ast = this.parseStack(null, void 0);
    const t = this.toks[this.i];
    if (t && !this.aborted) {
      this.err("E-MINI-UNEXPECTED", `Unexpected \`${t.text}\`.`, t);
      this.i = this.toks.length;
    }
    return ast;
  }
  peek() {
    return this.toks[this.i];
  }
  isPunct(t, ch) {
    return t !== void 0 && t.kind === "punct" && t.text === ch;
  }
  err(id, message, t) {
    this.diags.push({ id, message, range: [t.start, t.end] });
  }
  overLimit(text) {
    const v = text === void 0 ? null : parseDecimal(text);
    return v !== null && gt(v, LIMIT$1);
  }
  parseStack(close, open) {
    const layers = [this.parseLayer()];
    while (!this.aborted && this.isPunct(this.peek(), ",")) {
      this.i++;
      layers.push(this.parseLayer());
    }
    if (close !== null && !this.aborted) {
      if (this.isPunct(this.peek(), close)) this.i++;
      else if (open) this.err("E-MINI-UNCLOSED", `\`${open.text}\` is never closed; expected \`${close}\`.`, open);
    }
    return layers.length === 1 && layers[0] ? layers[0] : { t: "stack", layers };
  }
  /** Sequences separated by `|` form a seeded per-cycle choice (M-25). */
  parseLayer() {
    const first = this.parseSeq();
    const items = [first];
    let at2;
    while (!this.aborted && this.isPunct(this.peek(), "|")) {
      at2 ??= this.peek()?.start;
      this.i++;
      items.push(this.parseSeq());
    }
    return items.length === 1 ? first : { t: "choice", items, at: at2 ?? 0 };
  }
  parseSeq() {
    const steps = [];
    const groups = [];
    for (; ; ) {
      if (this.aborted) break;
      const t = this.peek();
      if (!t) break;
      if (t.kind === "punct" && SEQ_END.includes(t.text)) break;
      if (this.isPunct(t, "!")) {
        this.i++;
        const last = steps[steps.length - 1];
        if (!last) this.err("E-MINI-REPLICATE", "`!` must follow a step.", t);
        else steps[steps.length - 1] = { ...last, replicate: last.replicate + 1 };
        continue;
      }
      if (t.kind === "word" && t.text === ".") {
        groups.push(steps.splice(0));
        this.i++;
        continue;
      }
      const step = this.parseStep();
      if (step) steps.push(step);
    }
    if (groups.length === 0) return { t: "seq", steps };
    groups.push(steps);
    return {
      t: "seq",
      steps: groups.filter((g) => g.length > 0).map((g) => ({ body: { t: "seq", steps: g }, weight: ONE, replicate: 1, ops: [] }))
    };
  }
  parseStep() {
    const body = this.parseTerm();
    if (!body) return null;
    let weight = ONE;
    let replicate = 1;
    const ops = [];
    for (; ; ) {
      if (this.aborted) break;
      const t = this.peek();
      if (!t || t.kind !== "punct" || t.spaceBefore) break;
      if (t.text === "*" || t.text === "/") {
        this.i++;
        const by = this.parseTerm();
        if (!by) {
          this.err("E-MINI-FACTOR", `\`${t.text}\` needs a factor.`, t);
          break;
        }
        if (by.t === "atom" && this.overLimit(by.text)) {
          this.diags.push({
            id: "E-LIMIT-MULTIPLIER",
            message: `Factor exceeds ${String(MAX_STEP_MULTIPLIER)}.`,
            range: by.range
          });
        }
        ops.push({ op: t.text === "*" ? "fast" : "slow", by });
        continue;
      }
      if (t.text === "!") {
        const nt = this.toks[this.i + 1];
        if (nt && nt.kind === "word" && !nt.spaceBefore && INT.test(nt.text)) {
          this.i += 2;
          replicate = Number(nt.text);
          if (replicate > MAX_STEP_MULTIPLIER) {
            this.err("E-LIMIT-MULTIPLIER", `Replication exceeds ${String(MAX_STEP_MULTIPLIER)}.`, nt);
            replicate = 1;
          }
        } else {
          this.i++;
          replicate += 1;
        }
        continue;
      }
      if (t.text === "@") {
        this.i++;
        const nt = this.peek();
        const w = nt?.kind === "word" ? parseDecimal(nt.text) : null;
        if (nt?.kind === "word") this.i++;
        if (!w || lte(w, ZERO)) this.err("E-MINI-WEIGHT", "`@` needs a positive number.", t);
        else weight = w;
        continue;
      }
      if (t.text === "?") {
        this.i++;
        let amount;
        const nt = this.peek();
        if (nt?.kind === "word" && !nt.spaceBefore) {
          const v = parseDecimal(nt.text);
          if (v) {
            this.i++;
            const x = toNumber(v);
            if (x < 0 || x > 1) this.err("E-MINI-DEGRADE", "`?` amount must be between 0 and 1.", nt);
            else amount = x;
          }
        }
        ops.push(amount === void 0 ? { op: "degrade", at: t.start } : { op: "degrade", amount, at: t.start });
        continue;
      }
      if (t.text === "(") {
        const e = this.parseEuclid(t);
        if (e) ops.push(e);
        continue;
      }
      break;
    }
    return { body, weight, replicate, ops };
  }
  parseEuclid(open) {
    this.i++;
    const k = this.parseSeq();
    if (!this.isPunct(this.peek(), ",")) {
      this.err("E-MINI-EUCLID", "Euclid needs `(k,n)` or `(k,n,r)`.", open);
      while (this.peek() && !this.isPunct(this.peek(), ")")) this.i++;
      if (this.isPunct(this.peek(), ")")) this.i++;
      return null;
    }
    this.i++;
    const n = this.parseSeq();
    let rot;
    if (this.isPunct(this.peek(), ",")) {
      this.i++;
      rot = this.parseSeq();
    }
    if (!this.isPunct(this.peek(), ")")) {
      if (!this.aborted) this.err("E-MINI-UNCLOSED", "`(` is never closed; expected `)`.", open);
      return null;
    }
    this.i++;
    const empty = (a) => a.t === "seq" && a.steps.length === 0;
    if (empty(k) || empty(n) || rot !== void 0 && empty(rot)) {
      this.err("E-MINI-EUCLID", "Euclid needs `(k,n)` or `(k,n,r)`.", open);
      return null;
    }
    if (this.overLimit(singleAtomText(n)))
      this.err("E-LIMIT-MULTIPLIER", `Euclid steps exceed ${String(MAX_STEP_MULTIPLIER)}.`, open);
    return rot ? { op: "euclid", k, n, rot } : { op: "euclid", k, n };
  }
  parsePoly(open) {
    const body = this.parseStack("}", open);
    const layers = body.t === "stack" ? body.layers : [body];
    const c = this.peek();
    if (!this.aborted && c && this.isPunct(c, "%") && !c.spaceBefore) {
      this.i++;
      const steps = this.parseTerm();
      if (!steps) {
        this.err("E-MINI-FACTOR", "`%` needs a step count.", c);
        return { t: "poly", layers };
      }
      if (steps.t === "atom" && this.overLimit(steps.text)) {
        this.diags.push({
          id: "E-LIMIT-MULTIPLIER",
          message: `Steps exceed ${String(MAX_STEP_MULTIPLIER)}.`,
          range: steps.range
        });
      }
      return { t: "poly", layers, steps };
    }
    return { t: "poly", layers };
  }
  parseTerm() {
    const t = this.toks[this.i++];
    if (!t) return null;
    if (t.kind === "rest") return { t: "rest", range: [t.start, t.end] };
    if (t.kind === "word") {
      const c = this.peek();
      if (this.isPunct(c, ":") && c && !c.spaceBefore) {
        const nt = this.toks[this.i + 1];
        if (nt && nt.kind === "word" && !nt.spaceBefore) {
          this.i += 2;
          if (INT.test(nt.text)) return { t: "atom", text: t.text, index: Number(nt.text), range: [t.start, nt.end] };
          return { t: "atom", text: `${t.text}:${nt.text}`, range: [t.start, nt.end] };
        }
        this.err("E-MINI-INDEX", "`:` needs a whole-number index.", c);
        this.i++;
      }
      return { t: "atom", text: t.text, range: [t.start, t.end] };
    }
    if (t.text === "[" || t.text === "<" || t.text === "{") {
      if (++this.depth > MAX_MINI_DEPTH) {
        this.err("E-LIMIT-DEPTH", `Pattern nests deeper than ${String(MAX_MINI_DEPTH)} levels.`, t);
        this.aborted = true;
        this.i = this.toks.length;
        this.depth--;
        return null;
      }
      const r = t.text === "[" ? this.parseStack("]", t) : t.text === "<" ? toAlt(this.parseStack(">", t)) : this.parsePoly(t);
      this.depth--;
      return r;
    }
    this.err("E-MINI-UNEXPECTED", `Unexpected \`${t.text}\`.`, t);
    return null;
  }
}
function toAlt(ast) {
  if (ast.t === "stack") return { t: "stack", layers: ast.layers.map(toAlt) };
  if (ast.t !== "seq") return { t: "alt", items: [ast] };
  const items = [];
  for (const step of ast.steps) {
    const plain = step.ops.length === 0;
    for (let r = 0; r < step.replicate; r++) {
      items.push(plain ? step.body : { t: "seq", steps: [{ ...step, replicate: 1 }] });
    }
  }
  return { t: "alt", items };
}
const IDENT_START = /[A-Za-z_$]/;
const IDENT = /[A-Za-z0-9_$]/;
const NUM = /(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y;
const PUNCT3 = ["..."];
const PUNCT2 = ["=>"];
const PUNCT1 = new Set("()[]{}.,;:=+-*/<>!?&|%".split(""));
function lex(src) {
  const tokens = [];
  const comments = [];
  const diagnostics = [];
  let i = 0;
  let nl = true;
  const push = (kind, start, end) => {
    tokens.push({ kind, text: src.slice(start, end), start, end, nlBefore: nl });
    nl = false;
  };
  while (i < src.length) {
    const ch = src.charAt(i);
    if (ch === "\n") {
      nl = true;
      i++;
      continue;
    }
    if (ch === " " || ch === "	" || ch === "\r") {
      i++;
      continue;
    }
    if (src.startsWith("//", i)) {
      const e = src.indexOf("\n", i);
      const end = e < 0 ? src.length : e;
      comments.push({ start: i, end });
      i = end;
      continue;
    }
    if (src.startsWith("/*", i)) {
      const e = src.indexOf("*/", i + 2);
      const end = e < 0 ? src.length : e + 2;
      if (e < 0) diagnostics.push({ id: "E-SYN-UNTERMINATED", message: "Unclosed comment.", range: { start: i, end } });
      if (src.slice(i, end).includes("\n")) nl = true;
      comments.push({ start: i, end });
      i = end;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      let j = i + 1;
      let closed = false;
      while (j < src.length) {
        const c = src.charAt(j);
        if (c === "\\") {
          j += 2;
          continue;
        }
        if (c === ch) {
          closed = true;
          break;
        }
        if (c === "\n" && ch !== "`") break;
        if (ch === "`" && c === "$" && src.charAt(j + 1) === "{") {
          diagnostics.push({
            id: "E-LX-INTERP",
            message: "Template interpolation `${…}` is not allowed.",
            range: { start: j, end: j + 2 }
          });
        }
        j++;
      }
      if (!closed)
        diagnostics.push({ id: "E-SYN-UNTERMINATED", message: "Unterminated string.", range: { start: i, end: j } });
      push("str", i, closed ? j + 1 : j);
      i = closed ? j + 1 : j;
      continue;
    }
    NUM.lastIndex = i;
    const m = /[0-9.]/.test(ch) ? NUM.exec(src) : null;
    if (m && !(ch === "." && !/[0-9]/.test(src.charAt(i + 1)))) {
      push("num", i, i + m[0].length);
      i += m[0].length;
      continue;
    }
    if (IDENT_START.test(ch)) {
      let j = i + 1;
      while (j < src.length && IDENT.test(src.charAt(j))) j++;
      push("ident", i, j);
      i = j;
      continue;
    }
    const p3 = PUNCT3.find((p) => src.startsWith(p, i));
    const p2 = p3 ?? PUNCT2.find((p) => src.startsWith(p, i));
    if (p2) {
      push("punct", i, i + p2.length);
      i += p2.length;
      continue;
    }
    if (PUNCT1.has(ch)) {
      push("punct", i, i + 1);
      i++;
      continue;
    }
    diagnostics.push({ id: "E-SYN-CHAR", message: `Unexpected character \`${ch}\`.`, range: { start: i, end: i + 1 } });
    i++;
  }
  tokens.push({ kind: "eof", text: "", start: src.length, end: src.length, nlBefore: true });
  return { tokens, comments, diagnostics };
}
class ParseError extends Error {
  constructor(token, message, id = "E-SYN-UNEXPECTED") {
    super(message);
    this.token = token;
    this.id = id;
  }
}
const MAX_DEPTH = 32;
const CONTROL_KW = /* @__PURE__ */ new Set([
  "for",
  "while",
  "do",
  "if",
  "else",
  "switch",
  "case",
  "try",
  "catch",
  "finally",
  "throw",
  "return",
  "break",
  "continue"
]);
const LX_KW = /* @__PURE__ */ new Map([
  ["import", "E-LX-IMPORT"],
  ["export", "E-LX-IMPORT"],
  ["function", "E-LX-KEYWORD"],
  ["class", "E-LX-KEYWORD"],
  ["new", "E-LX-KEYWORD"],
  ["async", "E-LX-KEYWORD"],
  ["await", "E-LX-KEYWORD"],
  ["var", "E-LX-KEYWORD"],
  ["yield", "E-LX-KEYWORD"],
  ["delete", "E-LX-KEYWORD"],
  ["typeof", "E-LX-KEYWORD"],
  ["void", "E-LX-KEYWORD"],
  ["this", "E-LX-KEYWORD"],
  ["super", "E-LX-KEYWORD"],
  ["with", "E-LX-KEYWORD"],
  ["debugger", "E-LX-KEYWORD"]
]);
function keywordId(name) {
  return CONTROL_KW.has(name) ? "E-LX-CONTROL" : LX_KW.get(name);
}
function parse(source) {
  const { tokens, comments, diagnostics } = lex(source);
  const p = new Parser(tokens, diagnostics);
  return { source, statements: p.program(), comments, diagnostics };
}
class Parser {
  constructor(toks, diags) {
    this.toks = toks;
    this.diags = diags;
  }
  i = 0;
  depth = 0;
  peek(o = 0) {
    return this.toks[Math.min(this.i + o, this.toks.length - 1)];
  }
  next() {
    const t = this.peek();
    if (t.kind !== "eof") this.i++;
    return t;
  }
  isP(t, s) {
    return t.kind === "punct" && t.text === s;
  }
  expectP(s) {
    const t = this.peek();
    if (!this.isP(t, s))
      throw new ParseError(
        t,
        `Expected \`${s}\`${t.kind === "eof" ? " before end of input" : `, found \`${t.text}\``}.`
      );
    return this.next();
  }
  r(a, b) {
    return { start: a.start, end: b.end };
  }
  prevEnd() {
    return (this.toks[this.i - 1] ?? this.peek()).end;
  }
  program() {
    const out = [];
    while (this.peek().kind !== "eof") {
      if (this.isP(this.peek(), ";")) {
        this.i++;
        continue;
      }
      const start = this.peek().start;
      try {
        out.push(this.statement());
      } catch (e) {
        if (!(e instanceof ParseError)) throw e;
        this.diags.push({ id: e.id, message: e.message, range: { start: e.token.start, end: e.token.end } });
        this.recover(e.token);
        out.push({ k: "error", range: { start, end: this.prevEnd() } });
      }
    }
    return out;
  }
  /**
   * Skips to the next token that starts a line at bracket depth 0 and is not a chain
   * continuation, or to a `;` (idea.md §10.2). Brackets opened after the error are balanced,
   * so a whole `for (…) { … }` block is skipped as one unit.
   */
  recover(from) {
    this.depth = 0;
    while (this.i < this.toks.length - 1 && this.peek() !== from && this.peek().start < from.start) this.i++;
    const startIdx = this.i;
    let nest = 0;
    for (; ; ) {
      const t = this.peek();
      if (t.kind === "eof") break;
      if (nest === 0 && this.i > startIdx && (this.isP(t, ";") || t.nlBefore && !this.isP(t, "."))) break;
      if (t.kind === "punct" && "([{".includes(t.text)) nest++;
      else if (t.kind === "punct" && ")]}".includes(t.text)) nest = Math.max(0, nest - 1);
      this.i++;
    }
  }
  endStatement() {
    const t = this.peek();
    if (t.kind === "eof" || this.isP(t, ";") || t.nlBefore) return;
    throw new ParseError(t, `Unexpected \`${t.text}\` after the end of a statement.`);
  }
  statement() {
    const t = this.peek();
    if (t.kind === "ident" && (t.text === "const" || t.text === "let")) {
      this.next();
      const name = this.next();
      if (name.kind !== "ident") throw new ParseError(name, "Expected a binding name.");
      this.expectP("=");
      const expr2 = this.expr();
      this.endStatement();
      return {
        k: "binding",
        decl: t.text,
        name: name.text,
        nameRange: this.r(name, name),
        expr: expr2,
        range: this.r(t, expr2.range)
      };
    }
    if (t.kind === "ident" && this.isP(this.peek(1), ":") && keywordId(t.text) === void 0) {
      this.next();
      this.next();
      const expr2 = this.expr();
      this.endStatement();
      return { k: "output", label: t.text, labelRange: this.r(t, t), expr: expr2, range: this.r(t, expr2.range) };
    }
    const expr = this.expr();
    this.endStatement();
    return { k: "expr", expr, range: expr.range };
  }
  expr() {
    if (++this.depth > MAX_DEPTH) throw new ParseError(this.peek(), "Expression nests too deeply.", "E-LIMIT-DEPTH");
    try {
      let left = this.mult();
      while (this.isP(this.peek(), "+") || this.isP(this.peek(), "-")) {
        const op = this.next().text;
        const right = this.mult();
        left = { k: "binary", op, left, right, range: this.r(left.range, right.range) };
      }
      const t = this.peek();
      if (this.isP(t, "?"))
        throw new ParseError(t, "Conditionals are not allowed in a Tartlet document.", "E-LX-CONTROL");
      if (this.isP(t, "="))
        throw new ParseError(t, "Assignment is allowed only in a fresh `const` or `let` binding.", "E-LX-ASSIGN");
      return left;
    } finally {
      this.depth--;
    }
  }
  mult() {
    let left = this.unary();
    while (this.isP(this.peek(), "*") || this.isP(this.peek(), "/")) {
      const op = this.next().text;
      const right = this.unary();
      left = { k: "binary", op, left, right, range: this.r(left.range, right.range) };
    }
    return left;
  }
  unary() {
    const t = this.peek();
    if (this.isP(t, "-") || this.isP(t, "+")) {
      this.next();
      const arg = this.unary();
      return { k: "unary", op: t.text, arg, range: this.r(t, arg.range) };
    }
    return this.postfix();
  }
  postfix() {
    let e = this.primary();
    for (; ; ) {
      const t = this.peek();
      if (this.isP(t, ".")) {
        this.next();
        const name = this.next();
        if (name.kind !== "ident") throw new ParseError(name, "Expected a method name after `.`.");
        e = { k: "member", object: e, name: name.text, nameRange: this.r(name, name), range: this.r(e.range, name) };
      } else if (this.isP(t, "(") && !t.nlBefore) {
        const args = this.list("(", ")");
        e = { k: "call", callee: e, args: args.items, range: { start: e.range.start, end: args.end } };
      } else if (this.isP(t, "[") && !t.nlBefore) {
        throw new ParseError(t, "Computed member access `a[b]` is not allowed.", "E-LX-MEMBER");
      } else {
        return e;
      }
    }
  }
  list(open, close) {
    this.expectP(open);
    const items = [];
    while (!this.isP(this.peek(), close)) {
      const t = this.peek();
      if (this.isP(t, "...")) {
        this.next();
        const arg = this.expr();
        items.push({ k: "spread", arg, range: { start: t.start, end: arg.range.end } });
      } else {
        items.push(this.expr());
      }
      if (!this.isP(this.peek(), ",")) break;
      this.next();
    }
    const end = this.expectP(close).end;
    return { items, end };
  }
  /** Whether the bracket group opening at the current token is directly followed by `=>`. */
  arrowAhead() {
    let nest = 0;
    for (let j = this.i; j < this.toks.length; j++) {
      const t = this.toks[j];
      if (!t || t.kind === "eof") return false;
      if (t.kind !== "punct") continue;
      if ("([{".includes(t.text)) nest++;
      else if (")]}".includes(t.text) && --nest <= 0) {
        const n = this.toks[j + 1];
        return n !== void 0 && this.isP(n, "=>");
      }
    }
    return false;
  }
  /** Parses `(a, b = 2) =>`. Defaults are expressions; the checker requires them to be constant (TS-48). */
  arrowParams() {
    this.expectP("(");
    const params = [];
    while (!this.isP(this.peek(), ")")) {
      const name = this.next();
      if (name.kind !== "ident") throw new ParseError(name, "Expected a parameter name.");
      const kw = keywordId(name.text);
      if (kw) throw new ParseError(name, `\`${name.text}\` is not allowed in a Tartlet document.`, kw);
      let dflt;
      if (this.isP(this.peek(), "=")) {
        this.next();
        dflt = this.expr();
      }
      params.push({ name: name.text, range: this.r(name, name), ...dflt ? { default: dflt } : void 0 });
      if (!this.isP(this.peek(), ",")) break;
      this.next();
    }
    this.expectP(")");
    this.expectP("=>");
    return params;
  }
  /** Parses a lambda body after `=>`. Block bodies must be exactly `{ return expr; }`. */
  lambdaRest(params, start) {
    const first = params[0];
    const head = {
      param: first?.name ?? null,
      paramRange: first?.range ?? { start, end: start + 1 },
      params
    };
    if (this.isP(this.peek(), "{")) {
      const open = this.i;
      try {
        return this.blockLambda(head, start);
      } catch (e) {
        if (e instanceof ParseError) this.skipBlock(open);
        throw e;
      }
    }
    const body = this.expr();
    return { k: "lambda", ...head, body, block: false, range: { start, end: body.range.end } };
  }
  /** Moves past the bracket group opened at token index `open`, or to end of input. */
  skipBlock(open) {
    this.i = open;
    let nest = 0;
    for (; ; ) {
      const t = this.next();
      if (t.kind === "eof") return;
      if (t.kind === "punct" && "([{".includes(t.text)) nest++;
      else if (t.kind === "punct" && ")]}".includes(t.text) && --nest <= 0) return;
    }
  }
  blockLambda(head, start) {
    this.next();
    const ret = this.peek();
    if (!(ret.kind === "ident" && ret.text === "return")) {
      throw new ParseError(ret, "A function block may contain only a single `return`.", "E-LX-LAMBDA");
    }
    this.next();
    const body = this.expr();
    if (this.isP(this.peek(), ";")) this.next();
    const close = this.peek();
    if (!this.isP(close, "}"))
      throw new ParseError(close, "A function block may contain only a single `return`.", "E-LX-LAMBDA");
    this.next();
    return { k: "lambda", ...head, body, block: true, range: { start, end: close.end } };
  }
  primary() {
    const t = this.peek();
    switch (t.kind) {
      case "num":
        this.next();
        return { k: "num", text: t.text, range: this.r(t, t) };
      case "str": {
        this.next();
        const closed = t.text.length >= 2 && t.text.endsWith(t.text.charAt(0));
        return {
          k: "str",
          value: t.text.slice(1, closed ? -1 : void 0),
          contentStart: t.start + 1,
          quote: t.text.charAt(0),
          range: this.r(t, t)
        };
      }
      case "ident": {
        const kw = keywordId(t.text);
        if (kw) throw new ParseError(t, `\`${t.text}\` is not allowed in a Tartlet document.`, kw);
        if (t.text === "true" || t.text === "false") {
          this.next();
          return { k: "bool", value: t.text === "true", range: this.r(t, t) };
        }
        if (this.isP(this.peek(1), "=>")) {
          this.next();
          this.next();
          return this.lambdaRest([{ name: t.text, range: this.r(t, t) }], t.start);
        }
        this.next();
        return { k: "ident", name: t.text, range: this.r(t, t) };
      }
      case "punct":
        if (t.text === "(") {
          if (this.arrowAhead()) return this.lambdaRest(this.arrowParams(), t.start);
          this.next();
          const e = this.expr();
          this.expectP(")");
          return e;
        }
        if (t.text === "[") {
          const l = this.list("[", "]");
          return { k: "array", items: l.items, range: { start: t.start, end: l.end } };
        }
        if (t.text === "{") throw new ParseError(t, "Object literals are not supported yet.", "E-NOT-YET");
        throw new ParseError(t, `Unexpected \`${t.text}\`.`);
      default:
        throw new ParseError(t, "Unexpected end of input.");
    }
  }
}
function utf8Length(s, from, to) {
  let n = 0;
  for (let i = from; i < to; i++) {
    const c = s.charCodeAt(i);
    if (c < 128) n += 1;
    else if (c < 2048) n += 2;
    else if (c >= 55296 && c < 56320 && i + 1 < to) {
      n += 4;
      i++;
    } else n += 3;
  }
  return n;
}
class LineIndex {
  constructor(text) {
    this.text = text;
    for (let i = 0; i < text.length; i++) {
      if (text.charCodeAt(i) === 10) {
        const prev = this.starts[this.starts.length - 1] ?? 0;
        this.byteStarts.push((this.byteStarts[this.byteStarts.length - 1] ?? 0) + utf8Length(text, prev, i + 1));
        this.starts.push(i + 1);
      }
    }
  }
  starts = [0];
  byteStarts = [0];
  position(index) {
    const i = Math.max(0, Math.min(index, this.text.length));
    let lo = 0;
    let hi = this.starts.length - 1;
    while (lo < hi) {
      const mid = lo + hi + 1 >> 1;
      if ((this.starts[mid] ?? 0) <= i) lo = mid;
      else hi = mid - 1;
    }
    const start = this.starts[lo] ?? 0;
    return { line: lo, col: i - start, byte: (this.byteStarts[lo] ?? 0) + utf8Length(this.text, start, i) };
  }
  index(pos) {
    return (this.starts[pos.line] ?? this.text.length) + pos.col;
  }
  lineText(line) {
    const s = this.starts[line] ?? this.text.length;
    const e = this.starts[line + 1] ?? this.text.length + 1;
    return this.text.slice(s, e - 1);
  }
}
const MAX_SAMPLE_PATH = 256;
const MAX_CLIP_URL = 2048;
const MAX_DATA_CLIP_URL = 2 * 1024 * 1024;
const SEGMENT = /^[A-Za-z0-9_.-]+$/;
const SOUND_NAME = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
const ASCII_VISIBLE = /^[\x21-\x7E]+$/;
const HOST_CHARS = /^[A-Za-z0-9._~:%+-]+$/;
const DIGITS = /^\d{1,5}$/;
const BASE64_CHARS = /^[A-Za-z0-9+/=]+$/;
const MIME_SUBTYPE = /^[A-Za-z0-9.+-]+$/;
function hasForbiddenUrlChars(s) {
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '"' || c === "'" || c === "<" || c === ">" || c === "\\") return true;
  }
  return false;
}
function isHttpClipUrl(u) {
  const lower = u.toLowerCase();
  const rest2 = lower.startsWith("https://") ? u.slice(8) : lower.startsWith("http://") ? u.slice(7) : "";
  if (rest2.length === 0 || hasForbiddenUrlChars(rest2)) return false;
  let cut = rest2.length;
  for (const sep of ["/", "?", "#"]) {
    const idx = rest2.indexOf(sep);
    if (idx >= 0 && idx < cut) cut = idx;
  }
  const authority = rest2.slice(0, cut);
  if (authority.length === 0) return false;
  const colon = authority.lastIndexOf(":");
  if (colon >= 0) {
    const host = authority.slice(0, colon);
    const port = authority.slice(colon + 1);
    return host.length > 0 && HOST_CHARS.test(host) && DIGITS.test(port);
  }
  return HOST_CHARS.test(authority);
}
function isBlobClipUrl(u) {
  const rest2 = u.slice(5);
  if (hasForbiddenUrlChars(rest2)) return false;
  if (rest2.toLowerCase().startsWith("null/")) return rest2.length > 5;
  if (!isHttpClipUrl(rest2)) return false;
  const slash = rest2.indexOf("/", rest2.indexOf("://") + 3);
  return slash >= 0 && slash < rest2.length - 1;
}
function isDataAudioUrl(u) {
  if (u.length > MAX_DATA_CLIP_URL) return false;
  const comma = u.indexOf(",");
  if (comma < 0) return false;
  const header = u.slice(5, comma).toLowerCase();
  const payload = u.slice(comma + 1);
  if (!header.startsWith("audio/") || !header.endsWith(";base64") || payload.length === 0) return false;
  const media = header.slice(6, -7);
  const subtype = media.split(";", 1)[0] ?? "";
  return MIME_SUBTYPE.test(subtype) && BASE64_CHARS.test(payload);
}
function isSamplePath(p) {
  if (p.length === 0 || p.length > MAX_SAMPLE_PATH) return false;
  let body = p.startsWith("./") ? p.slice(2) : p;
  if (body.endsWith("/")) body = body.slice(0, -1);
  if (body.length === 0) return false;
  return body.split("/").every((seg) => SEGMENT.test(seg) && seg !== "." && seg !== "..");
}
function isSoundName(name) {
  return SOUND_NAME.test(name);
}
function isBankPath(p) {
  return isSamplePath(p) && (p.endsWith("/") || /\.json$/i.test(p));
}
function isWavPath(p) {
  return isSamplePath(p) && !p.endsWith("/") && /\.wav$/i.test(p);
}
function isClipUrl(u) {
  if (u.length === 0) return false;
  const lower = u.toLowerCase();
  if (lower.startsWith("data:")) return isDataAudioUrl(u);
  if (u.length > MAX_CLIP_URL || !ASCII_VISIBLE.test(u)) return false;
  if (lower.startsWith("https://") || lower.startsWith("http://")) return isHttpClipUrl(u);
  if (lower.startsWith("blob:")) return isBlobClipUrl(u);
  if (u.startsWith("//") || u.includes(":")) return false;
  const rel = u.startsWith("/") ? u.slice(1) : u;
  const pathOnly = rel.split(/[?#]/, 1)[0] ?? "";
  return isSamplePath(pathOnly) && !pathOnly.endsWith("/");
}
function encodeProgram(p) {
  return JSON.stringify(p, (_k, v) => isRational(v) ? toJson(v) : typeof v === "bigint" ? v.toString() : v);
}
const DEFAULT_LIMITS = {
  maxSourceBytes: 65536,
  maxNestingDepth: 32,
  maxStepMultiplier: 1024,
  cpsRange: [1e-3, 100],
  maxEvalSteps: 2e5,
  maxEventsPerWindow: 2048,
  maxDenominator: 10n ** 9n,
  maxExpandedNodes: 1e4
};
const SINCE = "0.0.0";
const SINCE_T1 = "0.1.0";
const SINCE_T2 = "0.2.0";
const SINCE_T3 = "0.3.0";
const SINCE_T4 = "0.4.0";
const SINCE_T5 = "0.5.0";
const SINCE_T6 = "0.6.0";
const SINCE_T7 = "0.7.0";
const SINCE_T8 = "0.8.0";
const SINCE_T9 = "0.9.0";
const SINCE_T10 = "0.10.0";
const SINCE_T11 = "0.11.0";
const SINCE_T12 = "0.12.0";
const SINCE_T13 = "0.13.0";
const SINCE_T14 = "0.14.0";
const SINCE_T15 = "0.15.0";
const SINCE_T16 = "0.16.0";
const SINCE_T17 = "0.17.0";
function control(id, names, kind, description, extra = /* @__PURE__ */ Object.create(
  null
)) {
  return {
    id,
    names,
    ...extra.compat ? { compatAliases: extra.compat } : void 0,
    form: "both",
    params: [{ name: "value", type: kind, patternable: true, ...extra.range ? { range: extra.range } : void 0 }],
    returns: { kind: "pattern", of: "controls" },
    level: "L2",
    deterministic: "pure",
    since: extra.since ?? SINCE,
    description,
    category: "control"
  };
}
function transform(id, names, params, description, deterministic = "pure") {
  return {
    id,
    names,
    form: "method",
    params,
    returns: "same-as-receiver",
    level: "L2",
    deterministic,
    since: SINCE_T1,
    description,
    category: "transform"
  };
}
const ANY = { name: "pattern", type: "pattern-any", patternable: true };
const FACTOR = { name: "factor", type: "number", patternable: true };
const SHIFT = { name: "cycles", type: "number", patternable: true };
const FN = { name: "f", type: "function", patternable: false };
const RHYTHM = { name: "rhythm", type: "string", patternable: true };
const CONST_NUM = (name, optional = false) => ({
  name,
  type: "number",
  patternable: false,
  ...optional ? { optional } : void 0
});
function t2(id, names, params, description, deterministic = "pure") {
  return { ...transform(id, names, params, description, deterministic), since: SINCE_T2 };
}
function t3(id, names, params, description) {
  return { ...transform(id, names, params, description), since: SINCE_T3 };
}
function lib(id, names, params, description, deterministic = "pure") {
  return { ...transform(id, names, params, description, deterministic), level: "L3", since: SINCE_T6 };
}
const UNIT = (name) => ({ name, type: "number", patternable: false, range: [0, 1] });
const AMOUNT = { name: "amount", type: "number", patternable: true };
function earControl(id, kind, description, range) {
  return {
    ...control(id, [id], kind, description, { since: SINCE_T8, ...range ? { range } : void 0 }),
    level: "L3"
  };
}
function envControl(id, kind, description, range) {
  return {
    ...control(id, [id], kind, description, { since: SINCE_T9, ...range ? { range } : void 0 }),
    level: "L3"
  };
}
function dspControl(id, kind, description, range) {
  return {
    ...control(id, [id], kind, description, { since: SINCE_T10, ...range ? { range } : void 0 }),
    level: "L3"
  };
}
function irControl(id, kind, description, range) {
  return {
    ...control(id, [id], kind, description, { since: SINCE_T11, ...range ? { range } : void 0 }),
    level: "L3"
  };
}
function cvControl(id, kind, description, range) {
  return {
    ...control(id, [id], kind, description, { since: SINCE_T12, ...range ? { range } : void 0 }),
    level: "L3"
  };
}
function acControl(id, kind, description, range) {
  return {
    ...control(id, [id], kind, description, { since: SINCE_T15, ...range ? { range } : void 0 }),
    level: "L3"
  };
}
function signalEntry(id, description) {
  return {
    id,
    names: [id],
    form: "constructor",
    params: [],
    returns: { kind: "signal", of: "number" },
    level: "L2",
    deterministic: id === "rand" ? "seeded" : "pure",
    since: SINCE_T2,
    description,
    category: "signal"
  };
}
function sym(id, params, description, deterministic = "pure") {
  return { ...transform(id, [id], params, description, deterministic), level: "L3", since: SINCE_T14 };
}
function gen(id, params, returns, description) {
  return {
    id,
    names: [id],
    form: "constructor",
    params,
    returns,
    level: "L3",
    deterministic: "pure",
    since: SINCE_T14,
    description,
    category: "generator"
  };
}
const CONST_IN = (name, lo, hi, optional = false) => ({
  name,
  type: "number",
  patternable: false,
  range: [lo, hi],
  ...optional ? { optional } : void 0
});
const CONST_STR = (name) => ({ name, type: "string", patternable: false });
const RATIOS = [
  { name: "r1", type: "number", patternable: false },
  ...["r2", "r3", "r4", "r5", "r6"].map((n) => ({
    name: n,
    type: "number",
    patternable: false,
    optional: true
  }))
];
function songT(id, params, description) {
  return { ...transform(id, [id], params, description), level: "L3", since: SINCE_T16 };
}
const VARIANT_FNS = [
  { ...FN, name: "f1" },
  ...["f2", "f3", "f4", "f5", "f6"].map((n) => ({ ...FN, name: n, optional: true }))
];
const ENTRIES = [
  control(
    "s",
    ["s", "sound"],
    "sample",
    "Chooses the sound source: a kit name, a sample variant or a built-in oscillator."
  ),
  control("note", ["note"], "note", "Sets pitch from note names or MIDI numbers."),
  control("n", ["n"], "number", "Sets a number used as a sample variant or as a scale degree."),
  control("freq", ["freq"], "number", "Sets pitch directly in hertz."),
  control("gain", ["gain"], "number", "Scales loudness. One is unity.", { range: [0, 1.5] }),
  control("velocity", ["velocity"], "number", "Scales loudness per note, between zero and one.", { range: [0, 1] }),
  control("pan", ["pan"], "number", "Stereo position: zero is left, one is right.", { range: [0, 1] }),
  control("speed", ["speed"], "number", "Playback rate for samples."),
  control("cutoff", ["cutoff", "lpf"], "number", "Low-pass filter frequency in hertz.", { range: [20, 2e4] }),
  control("resonance", ["resonance", "lpq"], "number", "Emphasis at the low-pass cutoff.", { range: [0, 30] }),
  control("hcutoff", ["hcutoff", "hpf"], "number", "High-pass filter frequency in hertz.", { range: [20, 2e4] }),
  control("attack", ["attack"], "number", "Seconds to rise to full level."),
  control("decay", ["decay"], "number", "Seconds to fall from peak to the sustain level."),
  control("sustain", ["sustain"], "number", "Held level as a fraction of peak."),
  control("release", ["release"], "number", "Seconds to fade out after the note ends."),
  control("room", ["room"], "number", "Amount of reverb send.", { compat: ["reverb"], range: [0, 1] }),
  control("size", ["size"], "number", "Reverb space size."),
  control("delay", ["delay"], "number", "Amount of echo send.", { range: [0, 1] }),
  control("delaytime", ["delaytime"], "number", "Echo spacing, in cycles or seconds depending on the host."),
  control("delayfeedback", ["delayfeedback"], "number", "How much each echo feeds the next.", {
    compat: ["feedback"],
    range: [0, 0.98]
  }),
  control("shape", ["shape"], "number", "Waveshaping distortion amount.", { range: [0, 1] }),
  control("crush", ["crush"], "number", "Bit-depth reduction.", { range: [1, 16] }),
  control(
    "vowel",
    ["vowel"],
    "string",
    "Formant filter vowel: a e i o u, or ae ah aw eh er ih oh oo uh. Unknown vowels are sung as ah."
  ),
  control("orbit", ["orbit"], "number", "Effects bus number."),
  // Headphone extensions (TS-40).
  control(
    "binaural",
    ["binaural"],
    "number",
    "Beat rate in hertz for headphones: the left ear hears the pitch lowered by half this amount, the right ear raised by half.",
    { range: [0, 40], since: SINCE_T3 }
  ),
  control(
    "azimuth",
    ["azimuth"],
    "number",
    "Direction around the listener in degrees: zero is straight ahead, 90 is to the right and -90 to the left.",
    { range: [-180, 180], since: SINCE_T3 }
  ),
  control("elevation", ["elevation"], "number", "Height above or below the listener in degrees.", {
    range: [-90, 90],
    since: SINCE_T3
  }),
  control(
    "distance",
    ["distance"],
    "number",
    "How far the sound is from the listener. One is the reference distance; farther sounds are quieter.",
    { range: [0.5, 50], since: SINCE_T3 }
  ),
  // Per-ear extensions (TS-62). L3, so they stay out of the system prompt.
  {
    ...control(
      "earsh",
      ["earsh"],
      "number",
      "Detunes the ears in opposite directions, in cents: the right ear is raised and the left lowered by half each.",
      { range: [-100, 100], since: SINCE_T7 }
    ),
    level: "L3"
  },
  {
    ...control(
      "itd",
      ["itd"],
      "number",
      "Delays one ear by up to 40 milliseconds. Positive values delay the left ear, so the sound leans to the right.",
      { range: [-40, 40], since: SINCE_T7 }
    ),
    level: "L3"
  },
  {
    ...control(
      "ild",
      ["ild"],
      "number",
      "Level difference between the ears in decibels. Positive is louder on the right; total loudness stays the same.",
      { range: [-12, 12], since: SINCE_T7 }
    ),
    level: "L3"
  },
  {
    ...control(
      "iphase",
      ["iphase"],
      "number",
      "Phase offset between the ears for oscillator voices, in degrees. Near 180 the tone seems to sit inside the head.",
      { range: [0, 180], since: SINCE_T7 }
    ),
    level: "L3"
  },
  {
    ...control(
      "earswap",
      ["earswap"],
      "number",
      "Swaps the left and right ears when set to one. Patterned, it makes the sound hop from ear to ear.",
      { range: [0, 1], since: SINCE_T7 }
    ),
    level: "L3"
  },
  // Per-ear filters, correlation, spectral splits, dichotic pitch and pulses (TS-64 to TS-67).
  earControl("lcutoff", "number", "A low-pass filter on the left ear only, in hertz.", [20, 2e4]),
  earControl("rcutoff", "number", "A low-pass filter on the right ear only, in hertz.", [20, 2e4]),
  earControl("lhcutoff", "number", "A high-pass filter on the left ear only, in hertz.", [20, 2e4]),
  earControl("rhcutoff", "number", "A high-pass filter on the right ear only, in hertz.", [20, 2e4]),
  earControl(
    "icorr",
    "number",
    "How alike the two ears are for noise sounds: one gives the same noise in both, zero gives unrelated noise in each.",
    [0, 1]
  ),
  earControl(
    "earsplit",
    "string",
    'Splits a sound between the ears: "harmonics" sends alternate harmonics of an oscillator to each ear, "bands" sends the lows left and the highs right, "none" turns it off.'
  ),
  earControl("splitfreq", "number", 'Crossover frequency in hertz for earsplit "bands".', [100, 8e3]),
  earControl(
    "dichotic",
    "number",
    "On noise sounds, shifts the phase of one ear in a narrow band at this frequency, so headphones hear a faint pitch that neither ear hears alone. Zero turns it off.",
    [0, 2e3]
  ),
  earControl("dichoticq", "number", "How narrow the dichotic band is; higher gives a clearer pitch.", [1, 50]),
  earControl(
    "isochronic",
    "number",
    "Pulses the loudness at this rate in hertz. Unlike a binaural beat, it can be heard on speakers too.",
    [0, 40]
  ),
  earControl("isodepth", "number", "How deep the isochronic pulses are, from zero for none to one for full.", [0, 1]),
  earControl(
    "irate",
    "number",
    "Rotates the phase between the ears of an oscillator voice at this rate in hertz, like a slow binaural beat.",
    [0, 10]
  ),
  // Synthesis extensions (TS-42).
  control(
    "lpenv",
    ["lpenv"],
    "number",
    "How far the filter envelope moves the low-pass cutoff, in octaves. Negative values sweep downwards.",
    { range: [-8, 8], since: SINCE_T3 }
  ),
  control("lpattack", ["lpattack"], "number", "Seconds for the filter envelope to reach its peak.", {
    range: [0, 10],
    since: SINCE_T3
  }),
  control("lpdecay", ["lpdecay"], "number", "Seconds for the filter envelope to fall to its held level.", {
    range: [0, 10],
    since: SINCE_T3
  }),
  control("lpsustain", ["lpsustain"], "number", "Held level of the filter envelope, from zero to one.", {
    range: [0, 1],
    since: SINCE_T3
  }),
  control("lprelease", ["lprelease"], "number", "Seconds for the filter envelope to settle after the note ends.", {
    range: [0, 10],
    since: SINCE_T3
  }),
  control(
    "penv",
    ["penv"],
    "number",
    "Starting pitch offset in semitones; the pitch then settles back onto the note.",
    { range: [-48, 48], since: SINCE_T3 }
  ),
  control("pdecay", ["pdecay"], "number", "Seconds for the pitch offset to settle.", {
    range: [0, 5],
    since: SINCE_T3
  }),
  control("vib", ["vib"], "number", "Vibrato rate in hertz.", {
    compat: ["vibrato"],
    range: [0, 30],
    since: SINCE_T3
  }),
  control("vibdepth", ["vibdepth"], "number", "Vibrato depth in semitones.", { range: [0, 12], since: SINCE_T3 }),
  control("trem", ["trem"], "number", "Tremolo rate in hertz.", {
    compat: ["tremolo"],
    range: [0, 30],
    since: SINCE_T3
  }),
  control("tremdepth", ["tremdepth"], "number", "Tremolo depth, from zero for none to one for full.", {
    range: [0, 1],
    since: SINCE_T3
  }),
  control("fm", ["fm", "fmi"], "number", "Frequency-modulation index: how strongly a sine modulator bends the pitch.", {
    range: [0, 50],
    since: SINCE_T3
  }),
  control("fmh", ["fmh"], "number", "Modulator frequency as a multiple of the note frequency.", {
    range: [0, 16],
    since: SINCE_T3
  }),
  control("pw", ["pw"], "number", "Pulse width for square voices; one half is a plain square.", {
    range: [0, 1],
    since: SINCE_T3
  }),
  control("unison", ["unison"], "number", "How many slightly detuned copies of an oscillator voice to stack.", {
    range: [1, 16],
    since: SINCE_T3
  }),
  control("detune", ["detune"], "number", "Total spread of the unison copies, in cents.", {
    range: [0, 100],
    since: SINCE_T3
  }),
  control(
    "timbre",
    ["timbre"],
    "string",
    "A named waveform for oscillator voices: organ, hollow, bright, soft, reed or glass.",
    { since: SINCE_T3 }
  ),
  control("glide", ["glide"], "number", "Seconds to slide from the previous note of the same mono line.", {
    compat: ["portamento"],
    range: [0, 5],
    since: SINCE_T3
  }),
  control("mono", ["mono"], "number", "A monophonic line number: a new note on the line ends the one before.", {
    range: [0, 64],
    since: SINCE_T3
  }),
  // Vocal extensions (TS-43 to TS-47).
  control(
    "voicetype",
    ["voicetype"],
    "string",
    "Voice type that sets the vowel resonances: bass, tenor, alto, soprano or child.",
    {
      since: SINCE_T4
    }
  ),
  control(
    "formant",
    ["formant"],
    "number",
    "Moves the vowel resonances by semitones without changing pitch; lower sounds larger.",
    {
      range: [-12, 12],
      since: SINCE_T4
    }
  ),
  control("vglide", ["vglide"], "number", "Seconds to slide the vowel from the previous note of the same mono line.", {
    range: [0, 5],
    since: SINCE_T4
  }),
  control("ring", ["ring"], "number", "Adds a bright resonance near three kilohertz, like a trained singer.", {
    range: [0, 1],
    since: SINCE_T4
  }),
  control("breath", ["breath"], "number", "How much breath noise is mixed into a voice.", {
    range: [0, 1],
    since: SINCE_T4
  }),
  control(
    "effort",
    ["effort"],
    "number",
    "Vocal effort: soft voices are darker and breathier, strong ones brighter. Defaults to velocity.",
    {
      range: [0, 1],
      since: SINCE_T4
    }
  ),
  control("jitter", ["jitter"], "number", "Small random wobble in the pitch of a voice.", {
    range: [0, 1],
    since: SINCE_T4
  }),
  control("shimmer", ["shimmer"], "number", "Small random wobble in the loudness of a voice.", {
    range: [0, 1],
    since: SINCE_T4
  }),
  control("scoop", ["scoop"], "number", "Semitones below the note where a voice starts before rising into it.", {
    range: [-12, 0],
    since: SINCE_T4
  }),
  control("vibdel", ["vibdel"], "number", "Seconds before vibrato fades in.", { range: [0, 2], since: SINCE_T4 }),
  control("fry", ["fry"], "number", "Adds a rough undertone an octave down, for vocal fry and growls.", {
    range: [0, 1],
    since: SINCE_T4
  }),
  control("scatter", ["scatter"], "number", "Seconds by which the voices of a choir start apart from each other.", {
    range: [0, 0.06],
    since: SINCE_T4
  }),
  control("width", ["width"], "number", "Stereo spread of the voices in a choir.", { range: [0, 1], since: SINCE_T4 }),
  control(
    "syl",
    ["syl"],
    "string",
    'A sung syllable in the phonetic singing alphabet, such as "la", "shee" or "mi_a_u". A lone "_" holds the previous vowel.',
    { since: SINCE_T4 }
  ),
  control("talk", ["talk"], "number", "How strongly a vowel or syllable shapes a non-voice sound, like a talkbox.", {
    range: [0, 1],
    since: SINCE_T4
  }),
  control("overtone", ["overtone"], "number", "Boosts one harmonic of the note, for overtone-singing whistles.", {
    range: [4, 16],
    since: SINCE_T4
  }),
  // Library controls (TS-59).
  {
    ...control(
      "legato",
      ["legato", "clip"],
      "number",
      "How long each note sounds, as a share of its step: below one is detached, above one overlaps.",
      { range: [0, 8], since: SINCE_T6 }
    ),
    level: "L3"
  },
  {
    ...control(
      "nudge",
      ["nudge"],
      "number",
      "Moves each note by a small number of seconds of real time without changing the pattern; negative is earlier.",
      { range: [-0.05, 0.25], since: SINCE_T6 }
    ),
    level: "L3"
  },
  // Space and environment (TS-69 to TS-72).
  envControl(
    "space",
    "string",
    "The kind of space the reverb on this orbit imitates: room, hall, plate, church or outdoor, or model to render it from spaceshape, spacesize and spacemat. room and size still set how much and how long."
  ),
  envControl(
    "occlude",
    "number",
    "Muffles and softens a sound as if it were behind a wall or in the next room, from zero for none to one for fully hidden.",
    [0, 1]
  ),
  envControl(
    "posglide",
    "number",
    "Seconds a placed sound takes to travel from where the previous note of the same sound and orbit was, so sweeps glide instead of jumping.",
    [0, 2]
  ),
  // Sound textures (TS-73 to TS-76).
  envControl(
    "intensity",
    "number",
    "How strong an ambience or creature sound is: lighter or heavier rain, calmer or wilder wind, a smaller or bigger fire.",
    [0, 1]
  ),
  envControl(
    "density",
    "number",
    "How many small events per second happen inside an ambience or creature sound: drops, crackles, gusts or chirps.",
    [0.1, 200]
  ),
  envControl(
    "grain",
    "number",
    "Grain length in milliseconds. Setting it plays an oscillator or noise sound as a cloud of short overlapping grains.",
    [5, 500]
  ),
  envControl("gdensity", "number", "How many grains start each second.", [1, 200]),
  envControl(
    "gjitter",
    "number",
    "How far the grains wander in time and in source position, from zero for none to one.",
    [0, 1]
  ),
  envControl(
    "gpos",
    "number",
    "Where in the source the grains are read from, from zero for the start to one for the end.",
    [0, 1]
  ),
  // Spectral shaping with native filters (TS-77, TS-78).
  dspControl("lowshelf", "number", "Boosts or cuts everything below about 200 Hz, in decibels.", [-18, 12]),
  dspControl("highshelf", "number", "Boosts or cuts everything above about 4 kHz, in decibels.", [-18, 12]),
  dspControl("lsfreq", "number", "Moves the low shelf to another frequency, in hertz.", [20, 2e4]),
  dspControl("hsfreq", "number", "Moves the high shelf to another frequency, in hertz.", [20, 2e4]),
  dspControl("peak", "number", "Boosts or cuts a band around peakfreq, in decibels. Zero turns it off.", [-18, 12]),
  dspControl("peakfreq", "number", "Centre of the peak band, in hertz.", [20, 2e4]),
  dspControl("peakq", "number", "How narrow the peak band is; higher is narrower.", [0.1, 18]),
  dspControl("bandf", "number", "Keeps only a band around this frequency, in hertz.", [20, 2e4]),
  dspControl("bandq", "number", "How narrow the kept band is; higher is narrower.", [0.1, 30]),
  dspControl("notch", "number", "Removes a narrow band at this frequency, in hertz.", [20, 2e4]),
  dspControl("notchq", "number", "How narrow the removed band is; higher is narrower.", [0.1, 30]),
  dspControl(
    "tilt",
    "number",
    "Tilts the whole spectrum around 1 kHz, in decibels per octave: negative is darker, positive brighter.",
    [-6, 6]
  ),
  dspControl(
    "fshift",
    "number",
    "Moves every partial up or down by the same number of hertz, so harmonic tones turn bell-like or metallic.",
    [-2e3, 2e3]
  ),
  dspControl(
    "ringmod",
    "number",
    "Multiplies the sound by a sine at this frequency, in hertz, for clangorous sidebands. Zero turns it off.",
    [0, 4e3]
  ),
  dspControl("ringmix", "number", "How much of the ring-modulated sound is heard, from zero to one.", [0, 1]),
  // Short-time spectral processing (TS-79, TS-80).
  dspControl(
    "spectral",
    "string",
    "A spectral effect: none, freeze, blur, gate, robot, whisper, comb or shift. It works on the spectrum of short slices of the sound."
  ),
  dspControl("samount", "number", "How strong the spectral effect is, from zero to one.", [0, 1]),
  dspControl(
    "sgate",
    "number",
    'Level in decibels below which spectral("gate") removes parts of the spectrum.',
    [-90, 0]
  ),
  dspControl(
    "scomb",
    "number",
    'Spacing in hertz for spectral("comb"): only the spectrum near multiples of it is kept, so noise turns into a buzz.',
    [20, 2e3]
  ),
  dspControl("sshift", "number", 'Semitones for spectral("shift"), a cheap and smeary pitch shift.', [-24, 24]),
  dspControl(
    "ssend",
    "number",
    "Sends to one spectral effect shared by the orbit instead of giving every note its own.",
    [0, 1]
  ),
  // Impulse-response filters (TS-81 to TS-85).
  irControl(
    "fir",
    "string",
    "A linear-phase filter that keeps transients sharp: none, lowpass, highpass, bandpass or bandstop. It delays the sound slightly, so playback starts it early."
  ),
  irControl("firfreq", "number", "Cutoff of the fir filter in hertz, or the centre of its band.", [20, 2e4]),
  irControl("firwidth", "number", "Width of the fir band in octaves, for bandpass and bandstop.", [0.1, 4]),
  irControl(
    "firlen",
    "string",
    "How long the fir filter is: short, medium or long. Longer is steeper but delays the sound more."
  ),
  irControl(
    "body",
    "string",
    "Plays the sound through a generated resonant body: box, guitar, violin, tube, can, phone, radio or megaphone. none turns it off."
  ),
  irControl(
    "bodysize",
    "number",
    "Scales the body: above one sounds larger and lower, below one smaller and higher.",
    [0.25, 4]
  ),
  irControl("bodymix", "number", "How much of the body response is heard, from zero to one.", [0, 1]),
  irControl(
    "cab",
    "string",
    "Sends the sound through a generated speaker cabinet shared by the orbit: small, open, closed, combo or stack. none turns it off."
  ),
  irControl("spacepre", "number", "Silence before the reverb tail of a space, in milliseconds.", [0, 200]),
  irControl("spacedamp", "number", "How quickly the tail of a space darkens, from zero to one.", [0, 1]),
  // Transfer curves, dynamics and control curves (TS-86 to TS-89).
  cvControl(
    "curve",
    "string",
    "A transfer curve the sound passes through: none, soft, hard, tanh, tube, fold, rect, half, or cheby2 to cheby7, which turn a loud sine into that harmonic."
  ),
  cvControl(
    "drive",
    "number",
    "How hard the sound is pushed into the curve, in decibels. Loudness stays level, so more drive changes the colour, not the volume.",
    [0, 24]
  ),
  cvControl("bias", "number", "Offsets the sound before the curve, adding even harmonics.", [-0.5, 0.5]),
  cvControl("curvemix", "number", "How much of the curved sound is heard, from zero to one.", [0, 1]),
  cvControl(
    "comp",
    "number",
    "Threshold in decibels of a compressor shared by the orbit, which glues its tracks together. Zero turns it off.",
    [-60, 0]
  ),
  cvControl("compratio", "number", "How strongly the orbit compressor squeezes loud sound.", [1, 20]),
  cvControl("compknee", "number", "How gradually the orbit compressor starts to act, in decibels.", [0, 40]),
  cvControl("compattack", "number", "Seconds the orbit compressor takes to react.", [0, 1]),
  cvControl("comprelease", "number", "Seconds the orbit compressor takes to let go.", [0, 1]),
  cvControl(
    "gate",
    "number",
    "Silences the sound whenever it falls below this level, in decibels, for tight noise beds and short tails.",
    [-90, 0]
  ),
  cvControl("gaterelease", "number", "Seconds the gate takes to close.", [5e-3, 1]),
  cvControl(
    "envcurve",
    "string",
    "Shape of the loudness envelope: lin, exp or log. exp fades fast and then slowly, which sounds natural."
  ),
  cvControl(
    "velcurve",
    "number",
    "Bends how velocity maps to loudness: above one, soft notes get softer; below one, they get louder.",
    [0.25, 4]
  ),
  // Acoustic rendering (docs/acoustic_rendering.md).
  acControl(
    "cavity",
    "string",
    "Plays the sound through a rendered resonant cavity: box, cylinder, sphere or tube. none turns it off. It replaces body."
  ),
  acControl("cavsize", "number", "Largest inside dimension of the cavity, in metres.", [0.05, 2]),
  acControl("cavratio", "number", "Ratio of the smaller dimensions of the cavity to the largest.", [0.1, 1]),
  acControl(
    "material",
    "string",
    "What the cavity walls are made of: spruce, maple, wood, metal, glass, plastic, skin or felt."
  ),
  acControl(
    "cavhole",
    "number",
    "Size of an opening in the cavity, as a share of one face. Zero is closed; an opening adds an air resonance.",
    [0, 1]
  ),
  acControl("cavsrc", "number", "Where the sound starts along the cavity, from zero to one. Constant only.", [0, 1]),
  acControl("cavmic", "number", "Where the cavity is heard from, from zero to one. Constant only.", [0, 1]),
  acControl("cavmix", "number", "How much of the cavity response is heard, from zero to one.", [0, 1]),
  acControl(
    "spaceshape",
    "string",
    'Shape of a modelled space: box, cylinder, dome or corridor. Needs space("model").'
  ),
  acControl("spacesize", "number", "Largest inside dimension of a modelled space, in metres.", [2, 100]),
  acControl("spaceratio", "number", "Ratio of the smaller dimensions of a modelled space to the largest.", [0.1, 1]),
  acControl(
    "spacemat",
    "string",
    "What a modelled space is made of: concrete, stone, brick, plaster, wood, glass, carpet, curtain or snow."
  ),
  acControl(
    "spacesrc",
    "number",
    "Distance of the sound from the listener in a modelled space, as a share of its size. Constant only.",
    [0, 1]
  ),
  {
    id: "stack",
    names: ["stack"],
    form: "both",
    params: [{ ...ANY, name: "layers" }],
    returns: { kind: "pattern", of: "controls" },
    level: "L2",
    deterministic: "pure",
    since: SINCE,
    description: "Plays all layers at once.",
    category: "combinator"
  },
  {
    id: "slowcat",
    names: ["cat", "slowcat"],
    form: "constructor",
    params: [{ ...ANY, name: "items" }],
    returns: { kind: "pattern", of: "controls" },
    level: "L2",
    deterministic: "pure",
    since: SINCE,
    description: "Plays one item per cycle, in turn.",
    category: "combinator"
  },
  {
    id: "fastcat",
    names: ["seq", "fastcat"],
    form: "constructor",
    params: [{ ...ANY, name: "items" }],
    returns: { kind: "pattern", of: "controls" },
    level: "L2",
    deterministic: "pure",
    since: SINCE,
    description: "Squeezes all items into each cycle, in order.",
    category: "combinator"
  },
  transform("fast", ["fast"], [FACTOR], "Speeds the pattern up by a factor."),
  transform("slow", ["slow"], [FACTOR], "Stretches the pattern by a factor."),
  transform("rev", ["rev"], [], "Plays every cycle back to front."),
  transform(
    "every",
    ["every", "firstOf"],
    [
      { name: "n", type: "number", patternable: false },
      { name: "f", type: "function", patternable: false }
    ],
    "Applies a function on the first cycle of every group of n cycles."
  ),
  transform("early", ["early"], [SHIFT], "Moves the pattern earlier by a number of cycles."),
  transform("late", ["late"], [SHIFT], "Moves the pattern later by a number of cycles."),
  transform(
    "degradeBy",
    ["degradeBy"],
    [{ name: "amount", type: "number", patternable: true, range: [0, 1] }],
    "Removes a seeded random share of events. The share is between zero and one.",
    "seeded"
  ),
  t2("off", ["off"], [SHIFT, FN], "Layers a copy shifted later in time, with a function applied to the copy."),
  t2("jux", ["jux"], [FN], "Plays the pattern on the left and a transformed copy on the right."),
  t2("ply", ["ply"], [FACTOR], "Repeats each event several times within its own duration."),
  t2(
    "struct",
    ["struct"],
    [RHYTHM],
    "Takes its rhythm from a pattern of true and false steps and keeps this pattern's values."
  ),
  t2("mask", ["mask"], [RHYTHM], "Silences the pattern wherever the mask is false or zero."),
  t2(
    "euclid",
    ["euclid"],
    [CONST_NUM("k"), CONST_NUM("n"), CONST_NUM("rotation", true)],
    "Keeps the pattern only on the hits of k onsets spread evenly over n steps."
  ),
  t2("degrade", ["degrade"], [], "Removes about half of the events, chosen by a seeded draw.", "seeded"),
  t2(
    "sometimesBy",
    ["sometimesBy"],
    [{ name: "amount", type: "number", patternable: false, range: [0, 1] }, FN],
    "Applies a function to a seeded random share of events.",
    "seeded"
  ),
  t2(
    "sometimes",
    ["sometimes"],
    [FN],
    "Applies a function to about half of the events, chosen by a seeded draw.",
    "seeded"
  ),
  t2(
    "add",
    ["add"],
    [{ name: "amount", type: "number", patternable: true }],
    "Adds a number to notes, degrees or plain numbers."
  ),
  t2(
    "transpose",
    ["transpose"],
    [{ name: "semitones", type: "number", patternable: true }],
    "Shifts notes by a number of semitones."
  ),
  t2(
    "range",
    ["range"],
    [CONST_NUM("min"), CONST_NUM("max")],
    "Rescales values between zero and one onto a new interval."
  ),
  t2(
    "seed",
    ["seed"],
    [{ name: "value", type: "string", patternable: false }],
    "Pins the random choices below this point to a named variation.",
    "seeded"
  ),
  t2(
    "label",
    ["label"],
    [{ name: "name", type: "string", patternable: false }],
    "Gives a track a stable name for mixers, diagnostics and diffs."
  ),
  t3(
    "iter",
    ["iter"],
    [CONST_NUM("n")],
    "Starts each cycle one nth further into the pattern, wrapping around after n cycles."
  ),
  t3("iterBack", ["iterBack"], [CONST_NUM("n")], "Like iter, but each cycle starts one nth earlier instead."),
  t3("palindrome", ["palindrome"], [], "Plays forwards, then backwards, on alternating cycles."),
  {
    ...transform(
      "apply",
      ["apply"],
      [FN],
      "Hands the pattern to a function, such as a named const function. Further arguments follow the pattern."
    ),
    since: SINCE_T5
  },
  // ---- Standard library (TS-53 to TS-59)
  lib(
    "within",
    ["within"],
    [UNIT("begin"), UNIT("end"), FN],
    "Applies a function, keeping only what it plays between two points of each cycle; the rest of the cycle is left as it was."
  ),
  lib(
    "chunk",
    ["chunk"],
    [CONST_NUM("n"), FN],
    "Splits each cycle into n parts and applies a function to one of them, moving one part later each cycle."
  ),
  lib(
    "chunkBack",
    ["chunkBack"],
    [CONST_NUM("n"), FN],
    "Like chunk, but the transformed part moves one part earlier each cycle."
  ),
  lib("lastOf", ["lastOf"], [CONST_NUM("n"), FN], "Applies a function on the last cycle of every group of n cycles."),
  lib(
    "zoom",
    ["zoom"],
    [CONST_NUM("begin"), CONST_NUM("end")],
    "Plays only the stretch of each cycle between begin and end, stretched to fill the whole cycle."
  ),
  lib(
    "compress",
    ["compress"],
    [UNIT("begin"), UNIT("end")],
    "Squeezes each cycle into the stretch between begin and end, leaving the rest silent."
  ),
  lib(
    "fastGap",
    ["fastGap"],
    [CONST_NUM("factor")],
    "Plays each cycle faster by a factor, then rests until the next cycle begins."
  ),
  lib("linger", ["linger"], [UNIT("fraction")], "Repeats the opening fraction of each cycle until the cycle is full."),
  lib(
    "segment",
    ["segment"],
    [CONST_NUM("n")],
    "Samples the pattern at n evenly spaced steps per cycle, turning a signal into separate events."
  ),
  lib("hurry", ["hurry"], [FACTOR], "Speeds the pattern up and raises sample playback speed by the same factor."),
  lib(
    "swingBy",
    ["swingBy"],
    [CONST_NUM("amount"), CONST_NUM("n")],
    "Divides each cycle into n slices and delays the events in the second half of each slice by a share of a slice."
  ),
  lib("swing", ["swing"], [CONST_NUM("n")], "A light swing: swingBy with a third of a slice."),
  lib("brak", ["brak"], [], "On every other cycle, squeezes the cycle into its middle half for a syncopated break."),
  lib("press", ["press"], [], "Moves every event into the second half of its own duration."),
  lib(
    "pressBy",
    ["pressBy"],
    [{ name: "amount", type: "number", patternable: true, range: [0, 1] }],
    "Delays the start of every event by a share of its own duration, keeping its end."
  ),
  lib("superimpose", ["superimpose"], [FN], "Plays the pattern together with a transformed copy of itself."),
  lib(
    "echo",
    ["echo"],
    [CONST_NUM("times"), CONST_NUM("time"), UNIT("feedback")],
    "Adds delayed copies, each one later by the given time and quieter by the feedback factor."
  ),
  lib(
    "often",
    ["often"],
    [FN],
    "Applies a function to about three quarters of the events, chosen by a seeded draw.",
    "seeded"
  ),
  lib(
    "rarely",
    ["rarely"],
    [FN],
    "Applies a function to about a quarter of the events, chosen by a seeded draw.",
    "seeded"
  ),
  lib(
    "almostNever",
    ["almostNever"],
    [FN],
    "Applies a function to about one event in ten, chosen by a seeded draw.",
    "seeded"
  ),
  lib(
    "almostAlways",
    ["almostAlways"],
    [FN],
    "Applies a function to about nine events in ten, chosen by a seeded draw.",
    "seeded"
  ),
  lib("always", ["always"], [FN], "Applies a function to every event."),
  lib("never", ["never"], [FN], "Ignores the function and plays the pattern unchanged."),
  lib(
    "someCyclesBy",
    ["someCyclesBy"],
    [UNIT("amount"), FN],
    "Decides once per cycle, with a seeded draw, whether to apply a function to the whole cycle.",
    "seeded"
  ),
  lib(
    "someCycles",
    ["someCycles"],
    [FN],
    "Applies a function to about half of the cycles, decided once per cycle by a seeded draw.",
    "seeded"
  ),
  lib(
    "shuffle",
    ["shuffle"],
    [CONST_NUM("n")],
    "Cuts each cycle into n slices and plays every slice once, in a seeded random order.",
    "seeded"
  ),
  lib(
    "scramble",
    ["scramble"],
    [CONST_NUM("n")],
    "Cuts each cycle into n slices and fills each slot with a slice picked by a seeded draw, so slices may repeat.",
    "seeded"
  ),
  lib(
    "undegradeBy",
    ["undegradeBy"],
    [{ name: "amount", type: "number", patternable: true, range: [0, 1] }],
    "Keeps only a seeded random share of the events. The share is between zero and one.",
    "seeded"
  ),
  lib("sub", ["sub"], [AMOUNT], "Subtracts a number from notes, degrees or plain numbers."),
  lib("mul", ["mul"], [AMOUNT], "Multiplies notes, degrees or plain numbers by a number."),
  lib("div", ["div"], [AMOUNT], "Divides notes, degrees or plain numbers by a number; zero leaves them unchanged."),
  lib("mod", ["mod"], [AMOUNT], "Wraps notes, degrees or plain numbers into the range from zero up to a number."),
  lib("round", ["round"], [], "Rounds notes, degrees or plain numbers to the nearest whole number."),
  lib("floor", ["floor"], [], "Rounds notes, degrees or plain numbers down to a whole number."),
  lib("ceil", ["ceil"], [], "Rounds notes, degrees or plain numbers up to a whole number."),
  lib("toBipolar", ["toBipolar"], [], "Maps values between zero and one onto values between minus one and one."),
  lib("fromBipolar", ["fromBipolar"], [], "Maps values between minus one and one onto values between zero and one."),
  lib(
    "octave",
    ["octave"],
    [{ name: "octaves", type: "number", patternable: true }],
    "Moves notes up or down by whole octaves."
  ),
  lib("accent", ["accent"], [RHYTHM], "Makes events louder wherever the rhythm is true at their start."),
  // ---- Long-form and generative composition (docs/symphonic.md)
  gen(
    "form",
    [CONST_STR("layout"), { ...ANY, name: "parts" }],
    { kind: "pattern", of: "controls" },
    'Plays sections in order, written as letters with lengths in cycles such as "A@16 B@8". Each section starts its part from the beginning, and a prime makes a seeded variant.'
  ),
  gen(
    "env",
    [CONST_STR("points"), { name: "cycles", type: "number", patternable: false }],
    { kind: "signal", of: "number" },
    'A breakpoint envelope over a number of cycles, or over each "section" or the whole "song": values with @ weights for segment lengths, joined by straight lines, then repeated.'
  ),
  gen(
    "ints",
    [CONST_STR("name"), CONST_IN("steps", 1, 1024, true), CONST_NUM("a", true), CONST_NUM("b", true)],
    { kind: "pattern", of: "number" },
    "A named integer sequence counted from the start of the piece, a set number of steps per cycle: ruler, thuemorse, norgard, fib, sturm, vdc, prime, collatz or digits."
  ),
  gen(
    "sieve",
    [CONST_STR("expr"), CONST_IN("steps", 1, 1024)],
    { kind: "pattern", of: "bool" },
    "A rhythm from residue classes: m@r keeps the steps that leave remainder r when divided by m; | joins, & intersects and - complements."
  ),
  gen(
    "lsys",
    [CONST_STR("axiom"), CONST_STR("rules"), CONST_IN("generations", 0, 16), CONST_NUM("cycles", true)],
    { kind: "pattern", of: "string" },
    'Rewrites an axiom by rules such as "a=a b, b=a" for some generations, then spreads the symbols evenly over the given cycles.'
  ),
  gen(
    "row",
    [{ name: "pitches", type: "number", patternable: true }],
    { kind: "pattern", of: "controls" },
    "A twelve-tone row of pitch classes from 0 to 11, played like n."
  ),
  {
    ...gen(
      "arrange",
      [CONST_NUM("cycles"), { ...ANY, name: "part" }],
      { kind: "pattern", of: "controls" },
      "Plays parts one after another, each for a number of cycles, written as pairs such as arrange(8, verse, 4, chorus), then repeats. Each part starts from its beginning."
    ),
    since: SINCE_T16
  },
  sym(
    "once",
    [CONST_NUM("cycles", true)],
    "Plays a form once and then nothing. On any other pattern, plays the first cycles (one, or the whole song) and then nothing."
  ),
  sym(
    "during",
    [CONST_NUM("begin"), CONST_NUM("end"), FN, CONST_NUM("period", true)],
    "Applies a function in the cycles from begin up to end, repeating every period cycles when one is given."
  ),
  sym("enter", [CONST_NUM("cycle")], "Stays silent before the given cycle."),
  sym("exit", [CONST_NUM("cycle")], "Falls silent from the given cycle on."),
  sym("fadein", [CONST_NUM("cycles")], "Raises the gain from zero to full over the first cycles of the piece."),
  sym(
    "fadeout",
    [CONST_NUM("cycles"), CONST_NUM("at")],
    "Lowers the gain from full to zero over the given cycles, starting at cycle at."
  ),
  sym(
    "invert",
    [CONST_NUM("axis", true)],
    "Mirrors degrees, numbers or notes around an axis: zero for degrees and numbers, and middle C for notes unless an axis is given."
  ),
  sym("retro", [CONST_NUM("cycles", true)], "Plays each window of the given number of cycles backwards."),
  sym(
    "sequence",
    [CONST_NUM("step"), CONST_IN("copies", 1, 1024)],
    "Repeats the pattern in groups of cycles, each cycle a step higher than the one before."
  ),
  sym(
    "canon",
    [CONST_IN("voices", 1, 16), CONST_NUM("delay"), CONST_NUM("interval", true)],
    "Stacks copies of the pattern, each one later by the delay and higher by the interval."
  ),
  sym("prolation", RATIOS, "Stacks copies played at the given speed ratios, as in a mensuration canon."),
  sym("fragment", [UNIT("fraction")], "Repeats the opening fraction of each cycle, like linger."),
  sym("augment", [FACTOR], "Plays the pattern a number of times slower, like slow."),
  sym(
    "phase",
    [CONST_NUM("step")],
    "Delays each cycle by the cycle number times step, wrapped within a cycle, so a copy drifts away from the original and back."
  ),
  sym(
    "additive",
    [CONST_IN("n", 1, 1024)],
    "Cuts each cycle into n steps and plays one step more each cycle, stretched to fill it."
  ),
  sym(
    "subtractive",
    [CONST_IN("n", 1, 1024)],
    "Cuts each cycle into n steps and plays one step fewer each cycle, stretched to fill it."
  ),
  sym(
    "converge",
    [CONST_NUM("at"), ...RATIOS],
    "Stacks copies at the given speed ratios that all reach the same point of the pattern at cycle at, like a tempo canon."
  ),
  sym(
    "permute",
    [CONST_IN("n", 2, 1024), { name: "k", type: "number", patternable: true }],
    "Cuts each cycle into n slices and plays them in the order of the k-th permutation."
  ),
  // Typed as `ring`, like the vocal control; the checker picks this one when the first argument
  // is a string. Its own id keeps the control reachable through `get('ring')`.
  {
    ...sym(
      "ringing",
      [CONST_STR("method"), CONST_IN("bells", 3, 16)],
      "Cuts each cycle into slices and plays them in successive rows of a change-ringing method: plainhunt."
    ),
    names: ["ring"]
  },
  sym(
    "rowform",
    [{ name: "form", type: "string", patternable: true }],
    "Turns pitch classes into a row form such as P0, I5, R3 or RI7."
  ),
  // ---- Song structure (docs/long_compositions.md)
  {
    id: "song",
    names: ["song"],
    form: "directive",
    params: [CONST_STR("layout"), { name: "mode", type: "string", patternable: false, optional: true }],
    returns: { kind: "error" },
    level: "L3",
    deterministic: "pure",
    since: SINCE_T16,
    description: 'Declares the sections of the piece once, such as "intro@4 verse@16 chorus@16", so tracks can say where they play. A second argument "once" ends the piece after the last section.',
    category: "directive"
  },
  {
    id: "tempomap",
    names: ["tempomap"],
    form: "directive",
    params: [CONST_STR("points")],
    returns: { kind: "error" },
    level: "L3",
    deterministic: "pure",
    since: SINCE_T16,
    description: 'Changes the tempo over the piece: cycle:cpm points such as "0:25 92:25 100:15", joined by straight lines. A repeated cycle makes a step.',
    category: "directive"
  },
  songT(
    "sections",
    [CONST_STR("names")],
    "Plays only in the named song sections, starting from the beginning in each one."
  ),
  songT(
    "exceptSections",
    [CONST_STR("names")],
    "Plays everywhere except the named song sections, starting from the beginning in each section."
  ),
  songT(
    "atStart",
    [CONST_NUM("cycles"), FN],
    "Applies a function during the first cycles of every song section, for entrances and pickups."
  ),
  songT(
    "atEnd",
    [CONST_NUM("cycles"), FN],
    "Applies a function during the last cycles of every song section, for fills."
  ),
  songT(
    "variant",
    VARIANT_FNS,
    "In a primed song section such as verse', applies the function for its number of primes: the first for one prime, the second for two, and the last beyond that."
  ),
  {
    ...gen(
      "bysec",
      [CONST_STR("map")],
      { kind: "pattern", of: "number" },
      'A value per song section, written as name:value pairs with an optional *:value default, such as "intro:.4 *:.9".'
    ),
    since: SINCE_T16
  },
  {
    id: "run",
    names: ["run"],
    form: "constructor",
    params: [CONST_NUM("n")],
    returns: { kind: "pattern", of: "number" },
    level: "L3",
    deterministic: "pure",
    since: SINCE_T6,
    description: "Counts from zero up to n minus one, spread evenly over each cycle.",
    category: "constant"
  },
  {
    id: "irand",
    names: ["irand"],
    form: "constructor",
    params: [CONST_NUM("n")],
    returns: { kind: "signal", of: "number" },
    level: "L3",
    deterministic: "seeded",
    since: SINCE_T6,
    description: "A seeded random whole number from zero up to, but not including, n.",
    category: "signal"
  },
  {
    ...signalEntry("perlin", "A seeded value between zero and one that drifts smoothly from cycle to cycle."),
    level: "L3",
    deterministic: "seeded",
    since: SINCE_T6
  },
  signalEntry("sine", "A smooth wave from zero up to one and back, once per cycle."),
  signalEntry("cosine", "The smooth wave, started a quarter of a cycle later."),
  signalEntry("saw", "Climbs from zero to one across each cycle."),
  signalEntry("isaw", "Falls from one to zero across each cycle."),
  signalEntry("tri", "Climbs and then falls once per cycle."),
  signalEntry("square", "Zero in the first half of each cycle and one in the second."),
  signalEntry("rand", "A seeded random value between zero and one."),
  {
    id: "param",
    names: ["param"],
    form: "constructor",
    params: [CONST_STR("name"), CONST_NUM("fallback", true), CONST_NUM("min", true), CONST_NUM("max", true)],
    returns: { kind: "signal", of: "number" },
    level: "L2",
    deterministic: "pure",
    since: SINCE_T17,
    description: "Reads a named live parameter supplied by the host, with an optional fallback value and min/max range.",
    category: "signal"
  },
  {
    id: "scale",
    names: ["scale"],
    form: "method",
    params: [{ name: "name", type: "string", patternable: true }],
    returns: "same-as-receiver",
    level: "L2",
    deterministic: "pure",
    since: SINCE,
    description: 'Turns `n` degrees into notes of a named scale such as "D:minor", or a pattern of scales such as "<D:minor F:major>".',
    category: "tonal"
  },
  {
    id: "silence",
    names: ["silence"],
    form: "constructor",
    params: [],
    returns: { kind: "pattern", of: "controls" },
    level: "L2",
    deterministic: "pure",
    since: SINCE,
    description: "A pattern with no events.",
    category: "constant"
  },
  {
    id: "setcps",
    names: ["setcps"],
    form: "directive",
    params: [{ name: "cps", type: "number", patternable: false }],
    returns: { kind: "error" },
    level: "L2",
    deterministic: "pure",
    since: SINCE,
    description: "Sets tempo in cycles per second.",
    category: "directive"
  },
  {
    id: "setcpm",
    names: ["setcpm"],
    form: "directive",
    params: [{ name: "cpm", type: "number", patternable: false }],
    returns: { kind: "error" },
    level: "L2",
    deterministic: "pure",
    since: SINCE,
    description: "Sets tempo in cycles per minute.",
    category: "directive"
  },
  {
    id: "samples",
    names: ["samples"],
    form: "directive",
    params: [{ name: "bank", type: "string", patternable: false }],
    returns: { kind: "error" },
    level: "L2",
    deterministic: "pure",
    since: SINCE,
    description: "Declares a sample bank. It is fetched only if the host allows it.",
    category: "directive"
  },
  {
    id: "sample",
    names: ["sample"],
    form: "directive",
    params: [
      { name: "name", type: "string", patternable: false },
      { name: "path", type: "string", patternable: false }
    ],
    returns: { kind: "error" },
    level: "L3",
    deterministic: "pure",
    since: SINCE_T13,
    description: "Binds a WAV file, given by a path relative to the sample collection, to a sound name. The host loads it; the document never fetches anything.",
    category: "directive"
  },
  {
    id: "importClip",
    names: ["importClip"],
    form: "directive",
    params: [
      { name: "name", type: "string", patternable: false },
      { name: "url", type: "string", patternable: false },
      { name: "root", type: "note", patternable: false, optional: true }
    ],
    returns: { kind: "error" },
    level: "L3",
    deterministic: "pure",
    since: SINCE_T13,
    description: "Imports an audio clip (WAV or browser-decodable audio) from a URL and binds it to a sound name. The runtime resamples and retunes it for calibrated musical use.",
    category: "directive"
  }
];
class Registry {
  #byName = /* @__PURE__ */ new Map();
  #byId = /* @__PURE__ */ new Map();
  constructor(entries) {
    for (const entry2 of entries) {
      this.#byId.set(entry2.id, entry2);
      entry2.names.forEach(
        (typed, i) => this.#byName.set(typed, { entry: entry2, via: i === 0 ? "canonical" : "alias", typed })
      );
      for (const typed of entry2.compatAliases ?? []) this.#byName.set(typed, { entry: entry2, via: "compat", typed });
    }
  }
  /** Map-backed, so `__proto__` and `constructor` never resolve (idea.md §6.2). */
  lookup(name) {
    return this.#byName.get(name);
  }
  get(id) {
    return this.#byId.get(id);
  }
  entries() {
    return this.#byId.values();
  }
  /** The closest known name within edit distance 2, if it is unique. */
  suggest(name) {
    let best;
    let tie = false;
    for (const known of this.#byName.keys()) {
      const d = editDistance(name, known);
      if (d > 2) continue;
      if (!best || d < best.distance) {
        best = { name: known, distance: d };
        tie = false;
      } else if (d === best.distance) {
        tie = true;
      }
    }
    return tie ? void 0 : best;
  }
}
function editDistance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0] ?? 0;
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cur = row[j] ?? 0;
      row[j] = Math.min(cur + 1, (row[j - 1] ?? 0) + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
  }
  return row[b.length] ?? 0;
}
const defaultRegistry = new Registry(ENTRIES);
function systemPrompt(reg = defaultRegistry) {
  const names = (c) => [...reg.entries()].filter((e) => e.category === c && e.level !== "L3").map((e) => e.names[0] ?? e.id).join(", ");
  return [
    "Write music as Tartlet source (Strudel-compatible). Rules:",
    "- One track per line: `$: <pattern>`. Optionally start with `setcpm(n)`.",
    '- Start a track with s("…"), note("…") or n("…").scale("D:minor"), then chain methods.',
    "- Mini-notation inside strings: `a b` sequence, `~` rest, `[a b]` group, `<a b>` one per cycle, `a, b` layers, `*n` `/n` `!n` `@n` `?` `(k,n)`.",
    `- Controls: ${names("control")}.`,
    `- Transforms: ${names("transform")}. Combinators: ${names("combinator")}.`,
    `- Signals: ${names("signal")}, as in .lpf(sine.range(200, 2000)).`,
    "- Also: often, rarely, superimpose, echo, swing, chunk, run(n).",
    "- A function argument is a transform name like `rev`, or `x => x.fast(2)`.",
    "- Drums: bd, sd, hh, oh, cp, rim, lt, mt, ht, cr, rd. Synths: sine, square, triangle, sawtooth. Noise: white, pink, brown.",
    '- Voices: voice, aah, ooh, hum, whisper, choir. syl("la shee _") sings phonetic syllables: up to two consonants, then a vowel (a e i o u ah oo ee); "_" holds.',
    "- Use `const` for reuse. No imports, loops, if, async, window or fetch."
  ].join("\n");
}
const PITCH_CLASS = /* @__PURE__ */ new Map([
  ["c", 0],
  ["d", 2],
  ["e", 4],
  ["f", 5],
  ["g", 7],
  ["a", 9],
  ["b", 11]
]);
const NOTE = /^([a-gA-G])([#sbf]*)(-?\d+)?$/;
const NUMBER = /^-?(\d+\.?\d*|\.\d+)$/;
function noteToMidi(text) {
  if (NUMBER.test(text)) return Number(text);
  const m = NOTE.exec(text);
  if (!m) return null;
  const pc = PITCH_CLASS.get((m[1] ?? "").toLowerCase());
  if (pc === void 0) return null;
  let acc = 0;
  for (const ch of m[2] ?? "") acc += ch === "#" || ch === "s" ? 1 : -1;
  const octave = m[3] === void 0 ? 3 : Number(m[3]);
  return 12 * (octave + 1) + pc + acc;
}
const SCALES = /* @__PURE__ */ new Map([
  ["major", [0, 2, 4, 5, 7, 9, 11]],
  ["ionian", [0, 2, 4, 5, 7, 9, 11]],
  ["minor", [0, 2, 3, 5, 7, 8, 10]],
  ["aeolian", [0, 2, 3, 5, 7, 8, 10]],
  ["dorian", [0, 2, 3, 5, 7, 9, 10]],
  ["phrygian", [0, 1, 3, 5, 7, 8, 10]],
  ["lydian", [0, 2, 4, 6, 7, 9, 11]],
  ["mixolydian", [0, 2, 4, 5, 7, 9, 10]],
  ["locrian", [0, 1, 3, 5, 6, 8, 10]],
  ["harmonic minor", [0, 2, 3, 5, 7, 8, 11]],
  ["melodic minor", [0, 2, 3, 5, 7, 9, 11]],
  ["major pentatonic", [0, 2, 4, 7, 9]],
  ["minor pentatonic", [0, 3, 5, 7, 10]],
  ["blues", [0, 3, 5, 6, 7, 10]],
  ["chromatic", [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]],
  ["whole tone", [0, 2, 4, 6, 8, 10]],
  ["augmented", [0, 3, 4, 7, 8, 11]],
  ["diminished", [0, 2, 3, 5, 6, 8, 9, 11]],
  ["phrygian dominant", [0, 1, 4, 5, 7, 8, 10]],
  ["lydian dominant", [0, 2, 4, 6, 7, 9, 10]],
  ["hungarian minor", [0, 2, 3, 6, 7, 8, 11]],
  ["hirajoshi", [0, 2, 3, 7, 8]],
  ["in sen", [0, 1, 5, 7, 10]],
  ["egyptian", [0, 2, 5, 7, 10]]
]);
const scaleKey = (s) => s.toLowerCase().replace(/[\s_-]+/g, "");
const SCALE_INDEX = new Map(
  [...SCALES].map(([k, v]) => [scaleKey(k), v])
);
function parseScale(spec) {
  const [rootText = "", ...rest2] = spec.trim().split(":");
  const root = noteToMidi(rootText);
  const intervals = SCALE_INDEX.get(scaleKey(rest2.join(" ")));
  return root === null || !intervals ? null : { root, intervals };
}
function degreeToMidi(degree, scale) {
  const len = scale.intervals.length;
  const d = Math.floor(degree);
  const octave = Math.floor(d / len);
  const idx = d - octave * len;
  return scale.root + (scale.intervals[idx] ?? 0) + 12 * octave;
}
const VOWELS = [
  "a",
  "e",
  "i",
  "o",
  "u",
  "ae",
  "ah",
  "aw",
  "eh",
  "er",
  "ih",
  "oh",
  "oo",
  "uh"
];
const VOWEL_ALIASES = /* @__PURE__ */ new Map([
  ["ee", "i"],
  ["ou", "oo"],
  ["ue", "oo"],
  ["ai", "e"],
  ["oa", "oh"]
]);
const CONSONANTS = [
  "p",
  "t",
  "k",
  "b",
  "d",
  "g",
  "f",
  "s",
  "sh",
  "h",
  "v",
  "z",
  "th",
  "m",
  "n",
  "ng",
  "l",
  "r",
  "w",
  "y"
];
const VOICE_TYPES = ["bass", "tenor", "alto", "soprano", "child"];
const VOCAL_SOUNDS = ["voice", "aah", "ooh", "hum", "whisper", "choir"];
const MAX_SYLLABLE_LENGTH = 16;
const MAX_CLUSTER = 2;
const VOWEL_SET = new Set(VOWELS);
const CONSONANT_SET = new Set(CONSONANTS);
const LETTERS = /^[a-z_]+$/;
const ALPHABET = "abcdefghijklmnopqrstuvwxyz";
function normalizeVowel(text) {
  const v = text.toLowerCase();
  return VOWEL_SET.has(v) ? v : VOWEL_ALIASES.get(v);
}
function phonemes(seg) {
  const out = [];
  let i = 0;
  while (i < seg.length) {
    const two = seg.slice(i, i + 2);
    if (two.length === 2) {
      const v = normalizeVowel(two);
      if (v !== void 0) {
        out.push({ vowel: true, p: v });
        i += 2;
        continue;
      }
      if (CONSONANT_SET.has(two)) {
        out.push({ vowel: false, p: two });
        i += 2;
        continue;
      }
    }
    const one = seg.charAt(i);
    if (VOWEL_SET.has(one)) out.push({ vowel: true, p: one });
    else if (CONSONANT_SET.has(one)) out.push({ vowel: false, p: one });
    else return null;
    i++;
  }
  return out;
}
function segment$1(seg) {
  const ps = phonemes(seg);
  if (!ps) return null;
  const vi = ps.findIndex((p) => p.vowel);
  if (vi < 0 || ps.slice(vi + 1).some((p) => p.vowel)) return null;
  const vowel = ps[vi]?.p;
  if (vowel === void 0) return null;
  const onset = ps.slice(0, vi).map((p) => p.p);
  const coda = ps.slice(vi + 1).map((p) => p.p);
  if (onset.length > MAX_CLUSTER || coda.length > MAX_CLUSTER) return null;
  return { onset, vowel, coda };
}
function parseSyllable(text) {
  const s = text.toLowerCase();
  if (s.length === 0 || s.length > MAX_SYLLABLE_LENGTH || !LETTERS.test(s)) return null;
  if (s === "_") return { hold: true, onset: [], vowels: [], coda: [] };
  const segs = s.split("_");
  let onset = [];
  let coda = [];
  const vowels = [];
  for (const [i, seg] of segs.entries()) {
    const p = segment$1(seg);
    if (!p) return null;
    const last = i === segs.length - 1;
    if (i > 0 && p.onset.length > 0 || !last && p.coda.length > 0) return null;
    if (i === 0) onset = p.onset;
    if (last) coda = p.coda;
    vowels.push(p.vowel);
  }
  return { hold: false, onset, vowels, coda };
}
function suggestSyllable(text) {
  const s = text.toLowerCase();
  if (s.length === 0 || s.length > MAX_SYLLABLE_LENGTH + 1) return void 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.slice(0, i) + s.slice(i + 1);
    if (c.length > 0 && parseSyllable(c) !== null) return c;
  }
  for (let i = 0; i < s.length; i++) {
    for (const ch of ALPHABET) {
      const c = s.slice(0, i) + ch + s.slice(i + 1);
      if (parseSyllable(c) !== null) return c;
    }
  }
  return void 0;
}
const OSCILLATOR_SOUNDS = ["sine", "square", "triangle", "sawtooth"];
const NOISE_SOUNDS = ["white", "pink", "brown"];
const DRUM_SOUNDS = ["bd", "sd", "hh", "oh", "cp", "rim", "lt", "mt", "ht", "cr", "rd"];
const AMBIENCE_SOUNDS = ["rain", "wind", "fire", "stream", "surf", "crowd"];
const FOLEY_SOUNDS = ["drip", "click", "tick", "creak", "step"];
const CREATURE_SOUNDS = ["bird", "insect", "engine"];
const TEXTURE_SOUNDS = [...AMBIENCE_SOUNDS, ...FOLEY_SOUNDS, ...CREATURE_SOUNDS];
const SPACE_NAMES = ["room", "hall", "plate", "church", "outdoor", "model"];
const SPECTRAL_MODES = [
  "none",
  "freeze",
  "blur",
  "gate",
  "robot",
  "whisper",
  "comb",
  "shift"
];
const FIR_DESIGNS = ["none", "lowpass", "highpass", "bandpass", "bandstop"];
const FIR_LENGTHS = ["short", "medium", "long"];
const BODY_NAMES = [
  "none",
  "box",
  "guitar",
  "violin",
  "tube",
  "can",
  "phone",
  "radio",
  "megaphone"
];
const CAB_NAMES = ["none", "small", "open", "closed", "combo", "stack"];
const CURVE_NAMES = [
  "none",
  "soft",
  "hard",
  "tanh",
  "tube",
  "fold",
  "rect",
  "half",
  "cheby2",
  "cheby3",
  "cheby4",
  "cheby5",
  "cheby6",
  "cheby7"
];
const ENVCURVE_NAMES = ["lin", "exp", "log"];
const CAVITY_NAMES = ["none", "box", "cylinder", "sphere", "tube"];
const MATERIAL_NAMES = [
  "spruce",
  "maple",
  "wood",
  "metal",
  "glass",
  "plastic",
  "skin",
  "felt"
];
const SPACE_SHAPES = ["box", "cylinder", "dome", "corridor"];
const SPACE_MATERIALS = [
  "concrete",
  "stone",
  "brick",
  "plaster",
  "wood",
  "glass",
  "carpet",
  "curtain",
  "snow"
];
function isSpace(ch) {
  return ch === " " || ch === "	" || ch === "\n" || ch === "\r";
}
function words(text, base) {
  const out = [];
  let i = 0;
  while (i < text.length) {
    if (isSpace(text.charAt(i))) {
      i++;
      continue;
    }
    let j = i;
    while (j < text.length && !isSpace(text.charAt(j))) j++;
    out.push({ text: text.slice(i, j), start: base + i, end: base + j });
    i = j;
  }
  return out;
}
function fail$1(message, start, end) {
  return { error: { message, range: [start, Math.max(start, end)] } };
}
const MAX_REPEAT = 16;
const MAX_GROUP_DEPTH = 32;
const ENDING = /^(\d{1,2})\.(.+)$/;
const REPEAT = /^\*(\d{1,3})/;
class LayoutFail extends Error {
  constructor(error) {
    super(error.message);
    this.error = error;
  }
}
function layoutWords(text) {
  let i = 0;
  function stop(message, s, e) {
    throw new LayoutFail({ message, range: [s, Math.max(s, e)] });
  }
  const seq = (depth, open) => {
    const items = [];
    for (; ; ) {
      while (i < text.length && isSpace(text.charAt(i))) i++;
      if (i >= text.length) {
        if (open !== null) stop("`(` is never closed; expected `)*n`.", open, open + 1);
        return items;
      }
      const ch = text.charAt(i);
      if (ch === ")") {
        if (open === null) stop("Unexpected `)`.", i, i + 1);
        return items;
      }
      if (ch === "(") {
        const start = i;
        if (depth >= MAX_GROUP_DEPTH) stop("Repeats nest too deeply.", i, i + 1);
        i++;
        const inner = seq(depth + 1, start);
        i++;
        const m2 = REPEAT.exec(text.slice(i));
        if (!m2) stop("A group needs a repeat count right after `)`, such as `)*2`.", i - 1, i);
        const times = Number(m2[1]);
        const countStart = i;
        i += m2[0].length;
        if (!(times >= 2 && times <= MAX_REPEAT))
          stop(`A group repeats from 2 to ${String(MAX_REPEAT)} times.`, countStart, i);
        if (inner.length === 0) stop("A group needs at least one section.", start, i);
        for (const it of inner) {
          if (it.k === "w" && it.ending !== void 0 && it.ending > times)
            stop(
              `Ending ${String(it.ending)} never plays: the group repeats ${String(times)} times.`,
              it.w.start,
              it.w.end
            );
        }
        items.push({ k: "g", items: inner, times });
        continue;
      }
      let j = i;
      while (j < text.length && !isSpace(text.charAt(j)) && text.charAt(j) !== "(" && text.charAt(j) !== ")") j++;
      const raw = text.slice(i, j);
      const m = ENDING.exec(raw);
      if (m) {
        if (open === null)
          stop("An ending such as `1.name` must be inside a repeated group, as in `(a 1.b 2.c)*2`.", i, j);
        const n = Number(m[1]);
        if (n < 1) stop("Endings count from 1.", i, j);
        const off = (m[1] ?? "").length + 1;
        items.push({ k: "w", w: { text: m[2] ?? "", start: i + off, end: j }, ending: n });
      } else {
        items.push({ k: "w", w: { text: raw, start: i, end: j } });
      }
      i = j;
    }
  };
  try {
    const items = seq(0, null);
    const out = [];
    const emit = (list, pass) => {
      for (const it of list) {
        if (it.k === "g") {
          for (let p = 1; p <= it.times; p++) emit(it.items, p);
          continue;
        }
        if (it.ending !== void 0 && it.ending !== pass) continue;
        if (out.length >= MAX_SECTIONS)
          stop(
            `A layout has at most ${String(MAX_SECTIONS)} sections once repeats are played out.`,
            it.w.start,
            it.w.end
          );
        out.push(it.w);
      }
    };
    emit(items, void 0);
    return { words: out };
  } catch (e) {
    if (e instanceof LayoutFail) return { error: e.error };
    throw e;
  }
}
const MAX_SECTIONS = 256;
const SECTION = /^([A-Z]{1,3})('*)(?:@(.+))?$/;
const NUMBERED = /^#(\d{1,4})('*)(?:@(.+))?$/;
function partIndex(letters) {
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}
function partName(i) {
  let n = Math.floor(i) + 1;
  let s = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}
function parseLength(text, fractions) {
  const i = text.indexOf("/");
  if (i < 0 || !fractions) return parseDecimal(text);
  const n = parseDecimal(text.slice(0, i));
  const d = parseDecimal(text.slice(i + 1));
  return n && d && !isZero(d) ? div(n, d) : null;
}
function parseFormLayout(text, opts2) {
  const numbered = opts2?.numbered === true;
  const lw = layoutWords(text);
  if ("error" in lw) return lw;
  const ws = lw.words;
  if (ws.length === 0) return fail$1('A form needs at least one section, such as "A@8".', 0, text.length);
  const sections = [];
  let total = ZERO;
  for (const w of ws) {
    const m = SECTION.exec(w.text) ?? (numbered ? NUMBERED.exec(w.text) : null);
    if (!m) {
      return fail$1(
        `\`${w.text}\` is not a section: use capital letters (A to Z, then AA, AB, …), optional primes and an optional length, such as "A@8" or "B'".`,
        w.start,
        w.end
      );
    }
    const lenText = m[3];
    const len = lenText === void 0 ? ONE : parseLength(lenText, numbered);
    if (!len || lte(len, ZERO)) return fail$1(`The length of \`${w.text}\` must be a positive number.`, w.start, w.end);
    const head = m[1] ?? "A";
    sections.push({
      part: /^\d/.test(head) ? Number(head) : partIndex(head),
      primes: (m[2] ?? "").length,
      len,
      range: [w.start, w.end]
    });
    total = add(total, len);
  }
  return { sections, total };
}
const SONG_SECTION = /^([a-z][a-z0-9_]*)('*)(?:@(.+))?$/;
const SECTION_NAME = /^([a-z][a-z0-9_]*)('*)$/;
const MAP_ENTRY = /^(\*|[a-z][a-z0-9_]*)('*):(.+)$/;
function parseSongLayout(text) {
  const lw = layoutWords(text);
  if ("error" in lw) return lw;
  const ws = lw.words;
  if (ws.length === 0) return fail$1('A song needs at least one section, such as "verse@8".', 0, text.length);
  const sections = [];
  let total = ZERO;
  for (const w of ws) {
    const m = SONG_SECTION.exec(w.text);
    if (!m) {
      return fail$1(
        `\`${w.text}\` is not a section: use a lowercase name, optional primes and an optional length, such as "verse@16" or "chorus'".`,
        w.start,
        w.end
      );
    }
    const lenText = m[3] ?? "1";
    const len = parseDecimal(lenText);
    if (!len || lte(len, ZERO)) return fail$1(`The length of \`${w.text}\` must be a positive number.`, w.start, w.end);
    sections.push({ name: m[1] ?? "", primes: (m[2] ?? "").length, len, lenText, range: [w.start, w.end] });
    total = add(total, len);
  }
  return { sections, total };
}
function parseSectionNames(text) {
  const ws = words(text, 0);
  if (ws.length === 0) return fail$1('Name at least one section, such as "chorus".', 0, text.length);
  if (ws.length > MAX_SECTIONS) return fail$1("Too many section names.", 0, text.length);
  const names = [];
  for (const w of ws) {
    const m = SECTION_NAME.exec(w.text);
    if (!m) return fail$1(`\`${w.text}\` is not a section name such as "verse" or "chorus'".`, w.start, w.end);
    names.push({ name: m[1] ?? "", primes: (m[2] ?? "").length, range: [w.start, w.end] });
  }
  return { names };
}
function parseSectionMap(text) {
  const ws = words(text, 0);
  if (ws.length === 0) return fail$1('Give at least one value, such as "verse:.6 *:.9".', 0, text.length);
  if (ws.length > MAX_SECTIONS + 1) return fail$1("Too many section values.", 0, text.length);
  const entries = [];
  const seen = /* @__PURE__ */ new Set();
  for (const w of ws) {
    const m = MAP_ENTRY.exec(w.text);
    const name = m?.[1];
    const primes = (m?.[2] ?? "").length;
    if (!m || name === void 0 || name === "*" && primes > 0) {
      return fail$1(`\`${w.text}\` is not a section value such as "verse:.6" or "*:1".`, w.start, w.end);
    }
    const key = `${name}${"'".repeat(primes)}`;
    if (seen.has(key)) return fail$1(`\`${key}\` has two values.`, w.start, w.end);
    seen.add(key);
    entries.push({ name, primes, value: m[3] ?? "", range: [w.start, w.end] });
  }
  return { entries };
}
const MAX_TEMPO_POINTS = 256;
const TEMPO_POINT = /^([^:]+):([^:]+)$/;
function parseTempoMap(text) {
  const ws = words(text, 0);
  if (ws.length === 0) return fail$1('A tempo map needs at least one point, such as "0:120".', 0, text.length);
  if (ws.length > MAX_TEMPO_POINTS) {
    return fail$1(
      `A tempo map has at most ${String(MAX_TEMPO_POINTS)} points.`,
      ws[MAX_TEMPO_POINTS]?.start ?? 0,
      text.length
    );
  }
  const points = [];
  for (const w of ws) {
    const m = TEMPO_POINT.exec(w.text);
    const cycle = m?.[1] === void 0 ? null : parseDecimal(m[1]);
    const cpm = m?.[2] === void 0 ? null : parseDecimal(m[2]);
    if (!cycle || !cpm) {
      return fail$1(
        `\`${w.text}\` is not a point such as "16:120": a cycle, a colon and a tempo in cycles per minute.`,
        w.start,
        w.end
      );
    }
    if (lt(cycle, ZERO)) return fail$1(`The cycle of \`${w.text}\` must not be negative.`, w.start, w.end);
    if (lte(cpm, ZERO)) return fail$1(`The tempo of \`${w.text}\` must be positive.`, w.start, w.end);
    const prev = points[points.length - 1];
    if (prev && lt(cycle, prev.cycle)) {
      return fail$1(
        `\`${w.text}\` comes before the point in front of it; list points in order of cycle.`,
        w.start,
        w.end
      );
    }
    points.push({ cycle, cpm, range: [w.start, w.end] });
  }
  return { points };
}
const POINT = /^([^@]+)(?:@(.+))?$/;
function parseEnvPoints(text) {
  const ws = words(text, 0);
  if (ws.length === 0) return fail$1("An envelope needs at least one value.", 0, text.length);
  if (ws.length > 256) return fail$1("An envelope has at most 256 points.", 0, text.length);
  const points = [];
  for (const w of ws) {
    const m = POINT.exec(w.text);
    const v = m?.[1] === void 0 ? null : parseDecimal(m[1]);
    if (!m || !v) return fail$1(`\`${w.text}\` is not a value such as "0.5" or "1@3".`, w.start, w.end);
    const wt = m[2] === void 0 ? ONE : parseDecimal(m[2]);
    if (!wt || lte(wt, ZERO)) return fail$1(`The weight of \`${w.text}\` must be a positive number.`, w.start, w.end);
    points.push({ value: Number(v.n) / Number(v.d), weight: Number(wt.n) / Number(wt.d) });
  }
  return { points };
}
function envAt(points, pos) {
  const n = points.length;
  const first = points[0];
  if (!first) return 0;
  let total = 0;
  for (let i = 0; i < n - 1; i++) total += points[i]?.weight ?? 0;
  if (n === 1 || total <= 0) return first.value;
  let x = Math.min(1, Math.max(0, pos)) * total;
  for (let i = 0; i < n - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (!a || !b) break;
    if (x < a.weight || i === n - 2) {
      const f = a.weight > 0 ? Math.min(1, x / a.weight) : 1;
      return a.value + (b.value - a.value) * f;
    }
    x -= a.weight;
  }
  return points[n - 1]?.value ?? first.value;
}
class SieveFail extends Error {
  constructor(error) {
    super(error.message);
    this.error = error;
  }
}
function parseSieve(text) {
  const toks = [];
  for (let i = 0; i < text.length; ) {
    const ch = text.charAt(i);
    if (isSpace(ch)) {
      i++;
      continue;
    }
    if (ch >= "0" && ch <= "9") {
      let j = i + 1;
      while (j < text.length && text.charAt(j) >= "0" && text.charAt(j) <= "9") j++;
      toks.push({ t: text.slice(i, j), s: i, e: j });
      i = j;
      continue;
    }
    if ("@|&-()".includes(ch)) {
      toks.push({ t: ch, s: i, e: i + 1 });
      i++;
      continue;
    }
    return fail$1(`Unexpected \`${ch}\` in a sieve.`, i, i + 1);
  }
  if (toks.length > 256) return fail$1("A sieve has at most 256 symbols.", 0, text.length);
  let p = 0;
  let depth = 0;
  const isInt2 = (t) => t !== void 0 && /^\d+$/.test(t.t);
  function stop(message, t = toks[p]) {
    throw new SieveFail({
      message,
      range: t ? [t.s, t.e] : [Math.max(0, text.length - 1), text.length]
    });
  }
  const peek = () => toks[p]?.t;
  const or = () => {
    let a = and();
    while (peek() === "|") {
      p++;
      a = { k: "or", a, b: and() };
    }
    return a;
  };
  const and = () => {
    let a = unary();
    while (peek() === "&") {
      p++;
      a = { k: "and", a, b: unary() };
    }
    return a;
  };
  const unary = () => {
    if (++depth > 32) stop("The sieve nests too deeply.");
    try {
      if (peek() === "-") {
        p++;
        return { k: "not", a: unary() };
      }
      return primary();
    } finally {
      depth--;
    }
  };
  const primary = () => {
    const t = toks[p];
    if (t?.t === "(") {
      p++;
      const inner = or();
      if (peek() !== ")") stop("Expected `)`.");
      p++;
      return inner;
    }
    if (!isInt2(t)) return stop("Expected a residue class such as `3@0`.");
    p++;
    if (peek() !== "@") stop("Expected `@` and a remainder, as in `3@0`.");
    p++;
    const r = toks[p];
    if (!isInt2(r)) return stop("Expected a remainder after `@`.");
    p++;
    const m = Number(t.t);
    if (m < 1 || m > 1e6) stop("The modulus must be from 1 to 1000000.", t);
    return { k: "class", m, r: Number(r.t) % m };
  };
  try {
    const sieve = or();
    if (p < toks.length) stop(`Unexpected \`${toks[p]?.t ?? ""}\`.`);
    return { sieve };
  } catch (e) {
    if (e instanceof SieveFail) return { error: e.error };
    throw e;
  }
}
function sieveHas(s, i) {
  switch (s.k) {
    case "class":
      return (i % s.m + s.m) % s.m === s.r;
    case "or":
      return sieveHas(s.a, i) || sieveHas(s.b, i);
    case "and":
      return sieveHas(s.a, i) && sieveHas(s.b, i);
    case "not":
      return !sieveHas(s.a, i);
  }
}
const INT_SEQUENCES = [
  "ruler",
  "thuemorse",
  "norgard",
  "fib",
  "sturm",
  "vdc",
  "prime",
  "collatz",
  "digits"
];
const MAX_INT_INDEX = 2 ** 31 - 1;
const isInt = (x, lo, hi) => x !== void 0 && Number.isInteger(x) && x >= lo && x <= hi;
function modPow(b, e, m) {
  let r = 1n;
  let x = b % m;
  let k = e;
  while (k > 0n) {
    if ((k & 1n) === 1n) r = r * x % m;
    x = x * x % m;
    k >>= 1n;
  }
  return r;
}
function isPrime(n) {
  if (n < 2) return false;
  for (const p of [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37]) {
    if (n === p) return true;
    if (n % p === 0) return false;
  }
  if (n < 1369) return true;
  const N = BigInt(n);
  let d = N - 1n;
  let s = 0;
  while ((d & 1n) === 0n) {
    d >>= 1n;
    s++;
  }
  for (const a of [2n, 3n, 5n, 7n]) {
    let x = modPow(a, d, N);
    if (x === 1n || x === N - 1n) continue;
    let composite = true;
    for (let r = 1; r < s; r++) {
      x = x * x % N;
      if (x === N - 1n) {
        composite = false;
        break;
      }
    }
    if (composite) return false;
  }
  return true;
}
function fibMod(i, m) {
  let a = 0;
  let b = 1 % m;
  for (const bit of i.toString(2)) {
    const c = a * ((2 * b - a + m) % m) % m;
    const d = (a * a + b * b) % m;
    if (bit === "1") {
      a = d;
      b = (c + d) % m;
    } else {
      a = c;
      b = d;
    }
  }
  return a;
}
function champernowne(i, b) {
  let idx = i;
  if (idx < b) return idx;
  idx -= b;
  let k = 2;
  let start = b;
  for (; ; ) {
    const total = start * (b - 1) * k;
    if (idx < total) {
      const num2 = start + Math.floor(idx / k);
      const pos = idx % k;
      return Math.floor(num2 / b ** (k - 1 - pos)) % b;
    }
    idx -= total;
    start *= b;
    k++;
  }
}
function intAt(name, i, a, b) {
  if (!isInt(i, 0, MAX_INT_INDEX)) return void 0;
  switch (name) {
    case "ruler": {
      let x = i + 1;
      let n = 0;
      while (x % 2 === 0) {
        x /= 2;
        n++;
      }
      return n;
    }
    case "thuemorse": {
      let v = i >>> 0;
      let n = 0;
      while (v !== 0) {
        v &= v - 1;
        n++;
      }
      return n & 1;
    }
    case "norgard": {
      if (i === 0) return 0;
      let v = 0;
      for (const bit of i.toString(2)) v = bit === "1" ? v + 1 : 0 - v;
      return v;
    }
    case "fib": {
      const m = a ?? 12;
      return isInt(m, 1, 1e6) ? fibMod(i, m) : void 0;
    }
    case "sturm": {
      const p = a ?? 1;
      const q = b ?? 2;
      if (!isInt(q, 1, 1048576) || !isInt(p, 0, q)) return void 0;
      return Math.floor((i + 1) * p / q) - Math.floor(i * p / q);
    }
    case "vdc": {
      const base = a ?? 2;
      if (!isInt(base, 2, 36)) return void 0;
      let x = 0;
      let f = 1 / base;
      let n = i;
      while (n > 0) {
        x += n % base * f;
        n = Math.floor(n / base);
        f /= base;
      }
      return x;
    }
    case "prime":
      return isPrime(i) ? 1 : 0;
    case "collatz": {
      let n = i + 1;
      let steps = 0;
      while (n !== 1 && steps < 1024) {
        n = n % 2 === 0 ? n / 2 : 3 * n + 1;
        if (n > 2 ** 52) return 1024;
        steps++;
      }
      return steps;
    }
    case "digits": {
      const base = a ?? 10;
      return isInt(base, 2, 36) ? champernowne(i, base) : void 0;
    }
    default:
      return void 0;
  }
}
function factorial(n) {
  if (n > 18) return Infinity;
  let f = 1;
  for (let k = 2; k <= n; k++) f *= k;
  return f;
}
function permutation(n, k) {
  const items = Array.from({ length: n }, (_, j) => j);
  let rest2 = Math.max(0, Math.floor(k));
  const all = factorial(n);
  if (Number.isFinite(all)) rest2 %= all;
  const out = [];
  for (let i = 0; i < n; i++) {
    const f = factorial(n - 1 - i);
    const d = Number.isFinite(f) ? Math.floor(rest2 / f) : 0;
    if (Number.isFinite(f)) rest2 %= f;
    out.push(items.splice(Math.min(d, items.length - 1), 1)[0] ?? 0);
  }
  return out;
}
const RING_METHODS = ["plainhunt"];
function ringRow(method, bells, row) {
  if (method !== "plainhunt" || !isInt(bells, 3, 16)) return null;
  const period = 2 * bells;
  const r = (Math.floor(row) % period + period) % period;
  const out = Array.from({ length: bells }, (_, j) => j + 1);
  for (let c = 0; c < r; c++) {
    for (let j = c % 2; j + 1 < bells; j += 2) {
      const t = out[j] ?? 0;
      out[j] = out[j + 1] ?? 0;
      out[j + 1] = t;
    }
  }
  return out;
}
function isTwelveToneRow(pcs) {
  return pcs.length === 12 && pcs.every((x) => isInt(x, 0, 11)) && new Set(pcs).size === 12;
}
const ROW_FORM = /^(RI|P|I|R)(\d{1,2})$/;
function parseRowForm(text) {
  const m = ROW_FORM.exec(text);
  if (!m) return null;
  const t = Number(m[2]);
  if (t > 11) return null;
  const kind = m[1] ?? "P";
  return { retro: kind.startsWith("R"), invert: kind.includes("I"), t };
}
const MAX_LSYS_GENERATIONS = 16;
const MAX_LSYS_LENGTH = 2 ** 20;
const ATOM = /^[A-Za-z0-9#._^'-]+$/;
function atomError(w) {
  return fail$1(`\`${w.text}\` is not a symbol: use letters, digits and . _ # - ^ '.`, w.start, w.end);
}
function parseLsysAxiom(text) {
  const ws = words(text, 0);
  if (ws.length === 0) return fail$1("The axiom needs at least one symbol.", 0, text.length);
  for (const w of ws) if (!ATOM.test(w.text)) return atomError(w);
  return { atoms: ws.map((w) => w.text) };
}
function parseLsysRules(text) {
  const rules = /* @__PURE__ */ new Map();
  if (text.trim() === "") return { rules };
  let start = 0;
  for (let i = 0; i <= text.length; i++) {
    if (i < text.length && text.charAt(i) !== ",") continue;
    const piece = text.slice(start, i);
    const bar = piece.indexOf("|");
    if (bar >= 0) return fail$1("Choosing between rules with `|` is not supported yet.", start + bar, start + bar + 1);
    const eq2 = piece.indexOf("=");
    if (eq2 < 0) return fail$1("Expected a rule such as `a=a b`.", start, i);
    const lhs = words(piece.slice(0, eq2), start);
    const rhs = words(piece.slice(eq2 + 1), start + eq2 + 1);
    const name = lhs[0];
    if (!name || lhs.length !== 1) return fail$1("A rule rewrites exactly one symbol.", start, start + eq2);
    if (!ATOM.test(name.text)) return atomError(name);
    if (rhs.length === 0) return fail$1("A rule needs at least one symbol after `=`.", start + eq2, i);
    for (const w of rhs) if (!ATOM.test(w.text)) return atomError(w);
    if (rules.has(name.text)) return fail$1(`\`${name.text}\` has two rules.`, name.start, name.end);
    rules.set(
      name.text,
      rhs.map((w) => w.text)
    );
    start = i + 1;
  }
  return { rules };
}
function lsysPlan(axiom, rules, generations) {
  const g = Math.max(0, Math.min(MAX_LSYS_GENERATIONS, Math.floor(generations)));
  const symbols = new Set(axiom);
  for (const [k, v] of rules) {
    symbols.add(k);
    for (const x of v) symbols.add(x);
  }
  const cap = MAX_LSYS_LENGTH + 1;
  const lens = [new Map([...symbols].map((s) => [s, 1]))];
  for (let k = 1; k <= g; k++) {
    const prev = lens[k - 1] ?? /* @__PURE__ */ new Map();
    const next = /* @__PURE__ */ new Map();
    for (const s of symbols) {
      const rhs = rules.get(s);
      if (!rhs) {
        next.set(s, 1);
        continue;
      }
      let sum = 0;
      for (const x of rhs) {
        sum += prev.get(x) ?? 1;
        if (sum >= cap) {
          sum = cap;
          break;
        }
      }
      next.set(s, sum);
    }
    lens.push(next);
  }
  const top = lens[g] ?? /* @__PURE__ */ new Map();
  let total = 0;
  for (const s of axiom) total = Math.min(cap, total + (top.get(s) ?? 1));
  if (total > MAX_LSYS_LENGTH) return null;
  return { axiom, rules, lens, total, generations: g };
}
function lsysAt(plan, j) {
  let g = plan.generations;
  let seq = plan.axiom;
  let rest2 = j;
  for (; ; ) {
    const lens = plan.lens[g];
    let found;
    for (const s of seq) {
      const l = lens?.get(s) ?? 1;
      if (rest2 < l) {
        found = s;
        break;
      }
      rest2 -= l;
    }
    if (found === void 0) return seq[seq.length - 1] ?? "";
    if (g === 0) return found;
    const rhs = plan.rules.get(found);
    if (!rhs) return found;
    seq = rhs;
    g--;
  }
}
function hash64(...parts) {
  let h1 = 2166136261;
  let h2 = 2654435769;
  const feed = (byte) => {
    h1 = Math.imul(h1 ^ byte, 16777619);
    h2 = Math.imul(h2 ^ byte, 1540483477);
    h2 ^= h2 >>> 15;
  };
  for (const p of parts) {
    const len = p.length;
    feed(len & 255);
    feed(len >>> 8 & 255);
    feed(len >>> 16 & 255);
    for (let i = 0; i < len; i++) {
      const c = p.charCodeAt(i);
      feed(c & 255);
      feed(c >>> 8);
    }
  }
  h1 = fmix(h1 ^ h2);
  h2 = fmix(h2 ^ h1);
  return hex(h1) + hex(h2);
}
function fmix(h) {
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909);
  h ^= h >>> 16;
  return h >>> 0;
}
function hex(x) {
  return (x >>> 0).toString(16).padStart(8, "0");
}
function rootSeed(documentId, blobIndex, seed) {
  return hash64("tartlet-root", documentId, blobIndex, seed ?? "default");
}
function draw(...parts) {
  return parseInt(hash64(...parts).slice(0, 13), 16) / 4503599627370496;
}
const CONTROLS = { kind: "pattern", of: "controls" };
const ERR = { kind: "error" };
const SAMPLE_IDS = /* @__PURE__ */ new Set(["s"]);
const SCALE_OK = /* @__PURE__ */ new Set(["n", "note", "freq"]);
const PITCH_OK = /* @__PURE__ */ new Set(["note", "freq"]);
const PITCH_CHECKS = /* @__PURE__ */ new Map([
  ["scale", SCALE_OK],
  ["transpose", PITCH_OK],
  ["octave", PITCH_OK],
  ["invert", SCALE_OK],
  ["sequence", SCALE_OK],
  ["rowform", SCALE_OK]
]);
const VOCAL_STRINGS = /* @__PURE__ */ new Set([
  "syl",
  "vowel",
  "voicetype",
  "earsplit",
  "space",
  "spectral",
  "fir",
  "firlen",
  "body",
  "cab",
  "curve",
  "envcurve",
  "cavity",
  "material",
  "spaceshape",
  "spacemat"
]);
const EARSPLIT_MODES = /* @__PURE__ */ new Set(["none", "harmonics", "bands"]);
const SPACE_SET = new Set(SPACE_NAMES);
const SPECTRAL_SET = new Set(SPECTRAL_MODES);
const SPECTRAL_NEEDS = /* @__PURE__ */ new Map([
  ["scomb", "comb"],
  ["sgate", "gate"],
  ["sshift", "shift"]
]);
const FIR_SET = new Set(FIR_DESIGNS);
const MODE_LISTS = /* @__PURE__ */ new Map([
  ["fir", { names: FIR_DESIGNS, fallback: "none" }],
  ["firlen", { names: FIR_LENGTHS, fallback: "medium" }],
  ["body", { names: BODY_NAMES, fallback: "none" }],
  ["cab", { names: CAB_NAMES, fallback: "none" }],
  ["curve", { names: CURVE_NAMES, fallback: "none" }],
  ["envcurve", { names: ENVCURVE_NAMES, fallback: "lin" }],
  ["cavity", { names: CAVITY_NAMES, fallback: "none" }],
  ["material", { names: MATERIAL_NAMES, fallback: "wood" }],
  ["spaceshape", { names: SPACE_SHAPES, fallback: "box" }],
  ["spacemat", { names: SPACE_MATERIALS, fallback: "plaster" }]
]);
const MODEL_ONLY = /* @__PURE__ */ new Set(["model"]);
const MODE_NEEDS = /* @__PURE__ */ new Map([
  ["firwidth", { owner: "fir", modes: /* @__PURE__ */ new Set(["bandpass", "bandstop"]) }],
  ["bodysize", { owner: "body" }],
  ["bodymix", { owner: "body" }],
  ["spacepre", { owner: "space" }],
  ["spacedamp", { owner: "space" }],
  ["drive", { owner: "curve" }],
  ["bias", { owner: "curve" }],
  ["curvemix", { owner: "curve" }],
  // Acoustic rendering (docs/acoustic_rendering.md).
  ["cavsize", { owner: "cavity" }],
  ["cavratio", { owner: "cavity" }],
  ["cavhole", { owner: "cavity" }],
  ["cavsrc", { owner: "cavity" }],
  ["cavmic", { owner: "cavity" }],
  ["cavmix", { owner: "cavity" }],
  ["material", { owner: "cavity" }],
  ["spaceshape", { owner: "space", modes: MODEL_ONLY }],
  ["spacesize", { owner: "space", modes: MODEL_ONLY }],
  ["spaceratio", { owner: "space", modes: MODEL_ONLY }],
  ["spacemat", { owner: "space", modes: MODEL_ONLY }],
  ["spacesrc", { owner: "space", modes: MODEL_ONLY }]
]);
const OWNER_SETS = /* @__PURE__ */ new Map([
  ["fir", FIR_SET],
  ["body", new Set(BODY_NAMES)],
  ["space", SPACE_SET],
  ["curve", new Set(CURVE_NAMES)],
  ["cavity", new Set(CAVITY_NAMES)]
]);
const CONST_ONLY = /* @__PURE__ */ new Set(["cavsrc", "cavmic", "spacesrc"]);
const SPACE_MODEL_CONTROLS = /* @__PURE__ */ new Set([
  "spaceshape",
  "spacesize",
  "spaceratio",
  "spacemat",
  "spacesrc"
]);
const VOICE_TYPE_SET = new Set(VOICE_TYPES);
const PLACEHOLDER = rat(1);
const DUMMY_FN = { kind: "function", fn: { kind: "ref", fn: "rev", args: [] } };
const LAYOUT_KEYS = /* @__PURE__ */ new Set([
  "range",
  "paramRange",
  "nameRange",
  "contentStart",
  "quote",
  "block"
]);
const HOST_NAMES = /* @__PURE__ */ new Set([
  "window",
  "document",
  "globalThis",
  "self",
  "fetch",
  "eval",
  "Function",
  "setTimeout",
  "setInterval",
  "require",
  "XMLHttpRequest",
  "WebSocket",
  "localStorage",
  "sessionStorage",
  "navigator",
  "location",
  "process",
  "Deno",
  "Worker"
]);
const PROTO_NAMES = /* @__PURE__ */ new Set(["__proto__", "constructor", "prototype"]);
const HEADPHONE_CONTROLS = /* @__PURE__ */ new Set([
  "binaural",
  "azimuth",
  "elevation",
  "distance",
  "earsh",
  "itd",
  "ild",
  "iphase",
  "earswap",
  "lcutoff",
  "rcutoff",
  "lhcutoff",
  "rhcutoff",
  "icorr",
  "earsplit",
  "dichotic",
  "irate"
]);
const PULSE_CONTROLS = /* @__PURE__ */ new Set(["binaural", "isochronic", "irate"]);
const PULSE_RANGE = [3, 30];
const MONO_PHASE = 150;
const OSC_ONLY = /* @__PURE__ */ new Set(["iphase", "irate"]);
const NOISE_ONLY = /* @__PURE__ */ new Set(["dichotic", "icorr"]);
const COMP_CONTROLS = /* @__PURE__ */ new Set(["comp", "compratio", "compknee", "compattack", "comprelease"]);
const OSC_SET = new Set(OSCILLATOR_SOUNDS);
const NOISE_SET = new Set(NOISE_SOUNDS);
const DRUM_SET = new Set(DRUM_SOUNDS);
const KIT_SOUNDS = /* @__PURE__ */ new Set([
  ...OSCILLATOR_SOUNDS,
  ...NOISE_SOUNDS,
  ...DRUM_SOUNDS,
  ...VOCAL_SOUNDS,
  ...TEXTURE_SOUNDS
]);
function soundKind(name) {
  if (OSC_SET.has(name)) return "osc";
  if (NOISE_SET.has(name)) return "noise";
  if (DRUM_SET.has(name)) return "drum";
  return "other";
}
const SONG_METHODS = /* @__PURE__ */ new Set(["sections", "exceptSections", "atStart", "atEnd", "variant"]);
function formatDuration(secs) {
  const t = Math.round(secs);
  if (t < 60) return `${String(t)} s`;
  const m = Math.floor(t / 60);
  const s = t % 60;
  return s === 0 ? `${String(m)} min` : `${String(m)} min ${String(s)} s`;
}
function pieceSeconds(settings, cycles) {
  const map = settings.tempoMap;
  return map && map.length > 0 ? tempoCurve(map, settings.cps).seconds(cycles) : cycles / toNumber(settings.cps);
}
function pieceLength(program, periods) {
  const song = program.settings.song;
  let cycles = song ? toNumber(song.cycles) : 0;
  if (!song && periods) {
    for (const p of Object.values(periods)) if (p !== null) cycles = Math.max(cycles, p);
  }
  return cycles > 0 ? { cycles, seconds: pieceSeconds(program.settings, cycles) } : null;
}
const ROOT_CTX = { scope: /* @__PURE__ */ new Map() };
class ExpandLimit extends Error {
  constructor() {
    super("function expansion limit reached");
  }
}
function diagKey(id, r) {
  return `${id}@${String(r.start)}:${String(r.end)}`;
}
function exprKey(e) {
  return JSON.stringify(e, (k, v) => LAYOUT_KEYS.has(k) ? void 0 : v);
}
function locator(source) {
  const li = new LineIndex(source);
  return (i) => li.position(i);
}
function utf8Bytes(s) {
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    n += c < 128 ? 1 : c < 2048 ? 2 : c >= 55296 && c < 56320 ? (i++, 4) : 3;
  }
  return n;
}
function rootOf(e) {
  let cur = e;
  for (; ; ) {
    if (cur.k === "call") cur = cur.callee;
    else if (cur.k === "member") cur = cur.object;
    else return cur;
  }
}
function chainLabel(e) {
  let cur = e;
  while (cur.k === "call" && cur.callee.k === "member") {
    const a = cur.args[0];
    if (cur.callee.name === "label" && a?.k === "str") return a.value;
    cur = cur.callee.object;
  }
  return void 0;
}
function miniAtoms(a, out) {
  switch (a.t) {
    case "atom":
      out.push(a);
      return;
    case "rest":
      return;
    case "seq":
      for (const s of a.steps) miniAtoms(s.body, out);
      return;
    case "stack":
    case "poly":
      for (const l of a.layers) miniAtoms(l, out);
      return;
    case "alt":
    case "choice":
      for (const i of a.items) miniAtoms(i, out);
      return;
  }
}
function constRates(a) {
  if (a.kind === "const") return a.value.t === "num" ? [toNumber(a.value.v)] : [];
  if (a.kind !== "pattern") return [];
  const n = a.node;
  if (n.kind === "pure") return n.value.t === "num" ? [toNumber(n.value.v)] : [];
  if (n.kind !== "mini") return [];
  const found = [];
  miniAtoms(n.ast, found);
  return found.flatMap((x) => {
    const v = parseDecimal(x.text);
    return v ? [toNumber(v)] : [];
  });
}
function constStrings(a) {
  if (a.kind === "const") return a.value.t === "str" ? [a.value.v] : [];
  if (a.kind !== "pattern") return [];
  const n = a.node;
  if (n.kind === "pure") return n.value.t === "str" ? [n.value.v] : [];
  if (n.kind !== "mini") return [];
  const found = [];
  miniAtoms(n.ast, found);
  return found.map((x) => x.text);
}
function isConstArg(a) {
  return a.kind === "const" || a.kind === "pattern" && (a.node.kind === "pure" || a.node.kind === "mini");
}
function check(source, opts2) {
  const limits = { ...DEFAULT_LIMITS, ...opts2.limits };
  const lines = new LineIndex(source);
  const sr = (r) => ({ start: lines.position(r.start), end: lines.position(r.end) });
  const diagnostics = [];
  if (source.length > limits.maxSourceBytes || utf8Bytes(source) > limits.maxSourceBytes) {
    const d = {
      id: "E-LIMIT-SOURCE",
      severity: "error",
      message: `Source exceeds ${String(limits.maxSourceBytes)} bytes.`,
      range: sr({ start: 0, end: 0 }),
      effect: "program-rejected"
    };
    return {
      program: emptyProgram([d]),
      diagnostics: [d],
      tree: { source, statements: [], comments: [], diagnostics: [] }
    };
  }
  const tree = parse(source);
  for (const d of tree.diagnostics) {
    diagnostics.push({ id: d.id, severity: "error", message: d.message, range: sr(d.range), effect: "subtree-muted" });
  }
  const lw = new Lowerer(opts2.registry ?? defaultRegistry, sr, diagnostics, limits);
  lw.run(tree);
  lw.checkVocal();
  if (opts2.catalog) lw.checkResources(opts2.catalog);
  lw.checkAdvisories();
  lw.checkLength(opts2.minSeconds);
  if (!lw.outputs.some((o) => o.status === "ok") && diagnostics.some((d) => d.severity === "error")) {
    diagnostics.push({
      id: "E-PROGRAM-EMPTY",
      severity: "error",
      message: "Nothing in this document can play.",
      range: sr({ start: 0, end: 0 }),
      effect: "program-rejected"
    });
  }
  const program = {
    irVersion: "tartlet/1",
    source: { hash: hash64(source), length: source.length },
    settings: {
      cps: lw.cps,
      ...lw.tempoMap ? { tempoMap: lw.tempoMap } : void 0,
      ...lw.songSettings ? { song: lw.songSettings } : void 0,
      ...opts2.seed !== void 0 ? { seed: opts2.seed } : void 0,
      meta: /* @__PURE__ */ Object.create(null)
    },
    bindings: lw.bindings,
    outputs: lw.outputs,
    resources: lw.resources,
    ...lw.liveParamDecls.length > 0 ? { params: lw.liveParamDecls } : void 0,
    ...lw.advisories.length > 0 ? { advisories: lw.advisories } : void 0,
    diagnostics
  };
  return { program, diagnostics, tree };
}
function emptyProgram(diagnostics) {
  return {
    irVersion: "tartlet/1",
    settings: { cps: rat(1, 2), meta: /* @__PURE__ */ Object.create(null) },
    bindings: [],
    outputs: [],
    resources: [],
    diagnostics
  };
}
class Lowerer {
  constructor(reg, sr, diags, limits) {
    this.reg = reg;
    this.sr = sr;
    this.diags = diags;
    this.limits = limits;
  }
  cps = rat(1, 2);
  /** Points of the `tempomap` directive, already clamped (P5). */
  tempoMap = void 0;
  bindings = [];
  outputs = [];
  resources = [];
  advisories = [];
  bindingIndex = /* @__PURE__ */ new Map();
  bindingExprs = /* @__PURE__ */ new Map();
  constBindings = /* @__PURE__ */ new Map();
  liveParams = /* @__PURE__ */ new Map();
  labels = /* @__PURE__ */ new Set();
  /** User function definitions (TS-48). */
  functions = /* @__PURE__ */ new Map();
  /** The lexical context: what names mean here. */
  ctx = ROOT_CTX;
  /** IR lambda parameter ids enclosing the node being lowered, used to keep ids unique (TS-51). */
  irParams = [];
  /** Function expansions in progress, innermost last. */
  frames = [];
  /** The definition being checked on its own, if any (TS-50). */
  dry;
  defLabel;
  expandCount = 0;
  /** Set when a constant fold touched a placeholder parameter. */
  taint = false;
  seenDiags = /* @__PURE__ */ new Set();
  sizes = /* @__PURE__ */ new WeakMap();
  tempoSeen = false;
  mapSeen = false;
  outputLabel;
  errored = false;
  /** The shared timeline from `song(…)` (docs/long_compositions.md). */
  song = void 0;
  songBroken = false;
  /** Full section names that some `.sections` or `.exceptSections` plays in. */
  songPlayed = /* @__PURE__ */ new Set();
  /** Set when an output statement plays without restricting itself to sections. */
  songEverywhere = false;
  songUsed = false;
  /** Length of the longest form in cycles, for W-SONG-SHORT without a song (P6). */
  formCycles = 0;
  run(tree) {
    for (const st of tree.statements) {
      if (st.k !== "expr" || !this.isSong(st.expr)) continue;
      this.resetErrored();
      this.resetState();
      this.outputLabel = void 0;
      this.songDirective(st.expr);
    }
    let slot = 0;
    for (const st of tree.statements) {
      this.resetErrored();
      this.resetState();
      if (st.k === "error") continue;
      if (st.k === "binding") {
        this.outputLabel = void 0;
        this.binding(st);
        continue;
      }
      this.outputLabel = void 0;
      if (st.k === "expr" && this.directive(st.expr)) continue;
      const named = st.k === "output" && st.label !== "$";
      const label = named ? st.label : chainLabel(st.expr);
      if (label !== void 0) {
        if (this.labels.has(label)) {
          this.diag(
            "E-NAME-DUP",
            "error",
            `Output \`${label}\` is already defined (TS-6).`,
            st.k === "output" ? st.labelRange : st.range,
            "output-muted"
          );
          continue;
        }
        this.labels.add(label);
      }
      const anchor = label ?? `$${String(slot++)}`;
      this.outputLabel = anchor;
      this.resetSongUsed();
      const lowered = this.guarded(st.range, () => this.pattern(st.expr, hash64("output", anchor)));
      if (!this.songUsed) this.songEverywhere = true;
      const expr = this.songOnce(lowered);
      this.outputs.push({
        id: hash64("out", anchor),
        label: anchor,
        expr,
        status: this.errored ? "muted-error" : "ok"
      });
    }
    this.outputLabel = void 0;
    this.songReport();
  }
  /** The song as carried by the Program settings. */
  get songSettings() {
    const song = this.song;
    return song ? { cycles: song.total, once: song.once } : void 0;
  }
  /** Deduplicated live parameter declarations recorded across the program. */
  get liveParamDecls() {
    return [...this.liveParams.values()].map((entry2) => entry2.decl);
  }
  seconds(cycles) {
    const map = this.tempoMap;
    return map ? tempoCurve(map, this.cps).seconds(cycles) : cycles / toNumber(this.cps);
  }
  /** W-SONG-SHORT when the host set a target length and the piece falls short of it (P6). */
  checkLength(min2) {
    if (min2 === void 0 || !(min2 > 0) || !this.outputs.some((o) => o.status === "ok")) return;
    this.resetState();
    this.outputLabel = void 0;
    const song = this.song;
    const cycles = song ? toNumber(song.total) : this.formCycles;
    const range = song?.range ?? { start: 0, end: 0 };
    if (cycles <= 0) {
      this.diag(
        "W-SONG-SHORT",
        "warning",
        `This piece has no song("…") timeline or form, so it is a short loop. Aim for at least ${formatDuration(min2)}.`,
        range,
        "none"
      );
      return;
    }
    const secs = this.seconds(cycles);
    if (secs < min2)
      this.diag(
        "W-SONG-SHORT",
        "warning",
        `This piece lasts ${formatDuration(secs)}, shorter than the target of ${formatDuration(min2)}. Add sections or make them longer.`,
        range,
        "none"
      );
  }
  resetSongUsed() {
    this.songUsed = false;
  }
  isSong(e) {
    return e.k === "call" && e.callee.k === "ident" && this.reg.lookup(e.callee.name)?.entry.id === "song";
  }
  /** With `song(…, "once")`, every playable track falls silent at the end of the song. */
  songOnce(expr) {
    const song = this.song;
    if (!song?.once || this.errored) return expr;
    return {
      kind: "transform",
      id: hash64(expr.id, "song-once"),
      range: expr.range,
      type: expr.type,
      fn: "exit",
      target: expr,
      args: [{ kind: "const", value: { t: "num", v: song.total } }]
    };
  }
  songDirective(e) {
    if (this.song || this.songBroken) {
      this.diag("E-NAME-DUP", "error", "A document has at most one `song`.", e.range, "none");
      return;
    }
    const a = e.args[0];
    if (a?.k !== "str") {
      this.songBroken = true;
      this.diag(
        "E-ARG-TYPE",
        "error",
        '`song` needs a constant layout string, as in song("intro@4 verse@16 chorus@16").',
        e.range,
        "none"
      );
      return;
    }
    const parsed = parseSongLayout(a.value);
    if ("error" in parsed) {
      this.songBroken = true;
      this.diag(
        "E-ARG-GRAMMAR",
        "error",
        parsed.error.message,
        { start: a.contentStart + parsed.error.range[0], end: a.contentStart + parsed.error.range[1] },
        "none"
      );
      return;
    }
    let once = false;
    const m = e.args[1];
    if (m?.k === "str" && (m.value === "once" || m.value === "loop")) once = m.value === "once";
    else if (m)
      this.diag(
        "W-ARG-MODE",
        "warning",
        'The second argument of `song` is "loop" or "once". The song loops.',
        m.range,
        "none"
      );
    let at2 = ZERO;
    const sections = parsed.sections.map((s) => {
      const part = {
        name: s.name,
        primes: s.primes,
        full: s.name + "'".repeat(s.primes),
        len: s.len,
        lenText: s.lenText,
        start: at2,
        textRange: { start: a.contentStart + s.range[0], end: a.contentStart + s.range[1] }
      };
      at2 = add(at2, s.len);
      return part;
    });
    this.song = { sections, total: parsed.total, once, range: e.range };
  }
  /** I-SONG-LENGTH, and W-SONG-UNUSED for sections no track plays in. */
  songReport() {
    const song = this.song;
    if (!song) return;
    this.resetState();
    this.outputLabel = void 0;
    const map = this.tempoMap;
    const secs = map ? tempoCurve(map, this.cps).seconds(toNumber(song.total)) : toNumber(song.total) / toNumber(this.cps);
    this.diag(
      "I-SONG-LENGTH",
      "info",
      `This song lasts ${String(toNumber(song.total))} cycles (${formatDuration(secs)} ${map ? "with the tempo map" : "at the set tempo"}) and then ${song.once ? "ends" : "repeats"}.`,
      song.range,
      "none"
    );
    if (this.songEverywhere || this.outputs.length === 0) return;
    const seen = /* @__PURE__ */ new Set();
    for (const s of song.sections) {
      if (this.songPlayed.has(s.full) || seen.has(s.full)) continue;
      seen.add(s.full);
      this.diag(
        "W-SONG-UNUSED",
        "warning",
        `No track plays in section \`${s.full}\`, so it is silent.`,
        s.textRange,
        "none"
      );
    }
  }
  songFor(typed, at2) {
    if (this.song) return this.song;
    this.diag(
      "E-ARG-MISSING",
      "error",
      this.songBroken ? `\`${typed}\` uses the song, but the \`song\` directive has errors.` : `\`${typed}\` needs a song("…") directive that names the sections, as in song("verse@8 chorus@8").`,
      at2,
      "subtree-muted"
    );
    return void 0;
  }
  /** A generated `form` over `parts`, with numbered parts in its layout. */
  songForm(id, range, base, parts, layout, type) {
    return {
      kind: "transform",
      id,
      range: this.sr(range),
      type,
      fn: "form",
      target: {
        kind: "combine",
        id: hash64(base, "song", "parts"),
        range: this.sr(range),
        type: CONTROLS,
        op: "stack",
        children: parts
      },
      args: [{ kind: "const", value: { t: "str", v: layout } }]
    };
  }
  windowsNode(target, windows, fn, id, range, song) {
    const text = windows.map(([b, e]) => `${toString(b)} ${toString(e)}`).join(" ");
    return {
      kind: "transform",
      id,
      range: this.sr(range),
      type: target.type,
      fn: "inWindows",
      target,
      args: [
        { kind: "const", value: { t: "str", v: text } },
        fn,
        { kind: "const", value: { t: "num", v: song.once ? ZERO : song.total } }
      ]
    };
  }
  /** `.sections`, `.exceptSections`, `.atStart`, `.atEnd` and `.variant`. */
  songMethod(entry2, recv, args, range, nameRange, typed) {
    const base = this.salted(recv.id);
    const id = hash64(base, entry2.id);
    const lowered = this.lowerArgs(entry2, args, range, base, typed);
    if (!lowered) return this.errorNode("E-ARG-TYPE", range, recv);
    if (entry2.id !== "sections" && entry2.id !== "exceptSections")
      return this.edgeCall(entry2.id, recv, lowered, range, nameRange, id, typed);
    const raw = this.resolve(args[0]);
    if (raw === "abstract") return recv;
    if (raw?.k !== "str")
      return this.reject(
        "E-ARG-TYPE",
        `\`${typed}\` needs a constant string of section names, as in ${typed}("chorus").`,
        raw?.range ?? range,
        range,
        recv
      );
    const song = this.songFor(typed, nameRange);
    if (!song) return this.errorNode("E-ARG-MISSING", range, recv);
    const parsed = parseSectionNames(raw.value);
    if ("error" in parsed) return this.grammarError(raw, parsed.error, range);
    const matches = (sel, s) => s.name === sel.name && (sel.primes === 0 || s.primes === sel.primes);
    let missing = false;
    for (const sel of parsed.names) {
      if (song.sections.some((s) => matches(sel, s))) continue;
      missing = true;
      this.diag(
        "E-ARG-MISSING",
        "error",
        `The song has no section \`${sel.name}${"'".repeat(sel.primes)}\`.`,
        { start: raw.contentStart + sel.range[0], end: raw.contentStart + sel.range[1] },
        "subtree-muted"
      );
    }
    if (missing) return this.errorNode("E-ARG-MISSING", range, recv);
    const invert = entry2.id === "exceptSections";
    this.songUsed = true;
    const layout = song.sections.map((s) => {
      const on = parsed.names.some((sel) => matches(sel, s)) !== invert;
      if (on) this.songPlayed.add(s.full);
      return `#${on ? "0" : "1"}${"'".repeat(s.primes)}@${s.lenText}`;
    }).join(" ");
    const silence2 = {
      kind: "silence",
      id: hash64(base, "song", "silence"),
      range: this.sr(range),
      type: CONTROLS
    };
    return this.songForm(id, range, base, [recv, silence2], layout, recv.type);
  }
  edgeCall(fn, recv, lowered, range, nameRange, id, typed) {
    const song = this.song;
    if (!song) {
      this.diag(
        "W-ARG-UNSUPPORTED",
        "warning",
        `\`${typed}\` only works with a song("…") directive; it has no effect here.`,
        { start: nameRange.start, end: range.end },
        "none"
      );
      return recv;
    }
    if (fn === "variant") {
      const fns = lowered.filter((x) => x.kind === "function");
      let node = recv;
      fns.forEach((f2, i) => {
        const windows2 = song.sections.filter((s) => s.primes > 0 && Math.min(s.primes, fns.length) - 1 === i).map((s) => [s.start, add(s.start, s.len)]);
        if (windows2.length > 0) node = this.windowsNode(node, windows2, f2, hash64(id, String(i)), range, song);
      });
      return node;
    }
    const k = lowered[0];
    const f = lowered[1];
    const cycles = k?.kind === "const" && k.value.t === "num" ? k.value.v : null;
    if (cycles === null || f?.kind !== "function" || !lt(ZERO, cycles)) return recv;
    const windows = song.sections.map((s) => {
      const w = min(cycles, s.len);
      const end = add(s.start, s.len);
      return fn === "atStart" ? [s.start, add(s.start, w)] : [sub(end, w), end];
    });
    return this.windowsNode(recv, windows, f, id, range, song);
  }
  /** `bysec("intro:.4 *:.9")`: a form over constant parts, one per distinct value. */
  bysecCall(entry2, args, range, anchor, id) {
    const lowered = this.lowerArgs(entry2, args, range, anchor, "bysec");
    if (!lowered) return this.errorNode("E-ARG-TYPE", range);
    const raw = this.resolve(args[0]);
    if (raw === "abstract")
      return { kind: "silence", id: hash64(anchor, "silence"), range: this.sr(range), type: CONTROLS };
    if (raw?.k !== "str")
      return this.reject(
        "E-ARG-TYPE",
        '`bysec` needs a constant string of section values, as in bysec("verse:.6 *:.9").',
        raw?.range ?? range,
        range
      );
    const song = this.songFor("bysec", range);
    if (!song) return this.errorNode("E-ARG-MISSING", range);
    const parsed = parseSectionMap(raw.value);
    if ("error" in parsed) return this.grammarError(raw, parsed.error, range);
    let missing = false;
    for (const en of parsed.entries) {
      if (en.name === "*") continue;
      if (song.sections.some((s) => s.name === en.name && (en.primes === 0 || s.primes === en.primes))) continue;
      missing = true;
      this.diag(
        "E-ARG-MISSING",
        "error",
        `The song has no section \`${en.name}${"'".repeat(en.primes)}\`.`,
        { start: raw.contentStart + en.range[0], end: raw.contentStart + en.range[1] },
        "subtree-muted"
      );
    }
    if (missing) return this.errorNode("E-ARG-MISSING", range);
    const es = parsed.entries;
    const pick = (s) => (es.find((e) => e.name === s.name && e.primes === s.primes) ?? es.find((e) => e.name === s.name && e.primes === 0) ?? es.find((e) => e.name === "*"))?.value ?? "";
    const values = [];
    const layout = song.sections.map((s) => {
      const v = pick(s);
      let i = values.indexOf(v);
      if (i < 0) {
        i = values.length;
        values.push(v);
      }
      return `#${String(i)}${"'".repeat(s.primes)}@${s.lenText}`;
    }).join(" ");
    const numeric = values.every((v) => v === "" || parseDecimal(v) !== null);
    const type = { kind: "pattern", of: numeric ? "number" : "string" };
    const parts = values.map((v, i) => {
      const n = parseDecimal(v);
      return {
        kind: "pure",
        id: hash64(anchor, "bysec", String(i)),
        range: this.sr(range),
        type,
        value: n ? { t: "num", v: n } : { t: "str", v }
      };
    });
    return this.songForm(id, range, anchor, parts, layout, type);
  }
  /**
   * Clears the per-statement error flag. A method call keeps TypeScript from narrowing
   * `errored` to `false` for the rest of the statement.
   */
  resetErrored() {
    this.errored = false;
  }
  /**
   * Clears the placeholder taint flag before a constant fold. A method call keeps TypeScript
   * from narrowing `taint` to `false`, since `fold` may set it.
   */
  resetTaint() {
    this.taint = false;
  }
  resetState() {
    this.ctx = ROOT_CTX;
    this.irParams.length = 0;
    this.frames.length = 0;
    this.dry = void 0;
    this.defLabel = void 0;
    this.expandCount = 0;
  }
  binding(st) {
    if (PROTO_NAMES.has(st.name) || HOST_NAMES.has(st.name)) {
      this.diag(
        "E-LX-PROTO",
        "error",
        `\`${st.name}\` cannot be used as a binding name.`,
        st.nameRange,
        "subtree-muted"
      );
      return;
    }
    if (this.bindingIndex.has(st.name) || this.functions.has(st.name)) {
      this.diag("E-NAME-DUP", "error", `\`${st.name}\` is already declared.`, st.nameRange, "subtree-muted");
      return;
    }
    if (this.reg.lookup(st.name)) {
      this.diag(
        "E-NAME-SHADOW",
        "error",
        `\`${st.name}\` is a built-in name. Choose another name.`,
        st.nameRange,
        "subtree-muted"
      );
      return;
    }
    if (st.expr.k === "lambda") {
      this.defineFunction(st.name, st.expr, st.range);
      return;
    }
    const expr = this.guarded(st.range, () => this.pattern(st.expr, hash64("bind", st.name)));
    const id = hash64("binding", st.name);
    this.bindings.push({ id, name: st.name, expr });
    this.bindingExprs.set(id, expr);
    this.bindingIndex.set(st.name, { id, errored: this.errored });
    if (expr.kind === "pure" && expr.value.t === "num" && !this.hasLiveParam(expr)) {
      this.constBindings.set(st.name, expr.value.v);
    }
  }
  /** Whether a lowered node or any referenced binding contains a live `param(...)` node. */
  hasLiveParam(n, depth = 0) {
    if (depth > 64) return false;
    switch (n.kind) {
      case "param":
        return true;
      case "ref": {
        if (n.binding.startsWith("param:")) return false;
        const b = this.bindingExprs.get(n.binding);
        return b ? this.hasLiveParam(b, depth + 1) : false;
      }
      case "combine":
        return n.children.some((c) => this.hasLiveParam(c, depth + 1));
      case "transform":
        return this.hasLiveParam(n.target, depth + 1) || n.args.some(
          (a) => a.kind === "pattern" && this.hasLiveParam(a.node, depth + 1) || a.kind === "function" && a.fn.kind === "lambda" && this.hasLiveParam(a.fn.body, depth + 1)
        );
      case "control":
        return n.target !== null && this.hasLiveParam(n.target, depth + 1) || n.value.kind === "pattern" && this.hasLiveParam(n.value.node, depth + 1);
      case "error":
        return n.recovered ? this.hasLiveParam(n.recovered, depth + 1) : false;
      default:
        return false;
    }
  }
  /** Runs a lowering, turning an exhausted expansion budget into E-LIMIT-EXPAND (TS-52). */
  guarded(range, f) {
    try {
      return f();
    } catch (e) {
      if (!(e instanceof ExpandLimit)) throw e;
      this.frames.length = 0;
      this.diag(
        "E-LIMIT-EXPAND",
        "error",
        `Function calls here expand to more than ${String(this.limits.maxExpandedNodes)} nodes. Track muted.`,
        range,
        "output-muted"
      );
      return this.errorNode("E-LIMIT-EXPAND", range);
    }
  }
  // ---- user functions (TS-48 to TS-52)
  /** Checks a definition once, with placeholder parameters, and records it (TS-50). */
  defineFunction(name, lam, range) {
    this.defLabel = name;
    const def = {
      name,
      lambda: lam,
      range,
      defHash: hash64("fn", exprKey(lam)),
      errored: false,
      dryKeys: /* @__PURE__ */ new Set()
    };
    const scope = /* @__PURE__ */ new Map();
    const counters = [];
    for (const p of lam.params) {
      if (PROTO_NAMES.has(p.name) || HOST_NAMES.has(p.name)) {
        this.diag("E-LX-PROTO", "error", `\`${p.name}\` cannot be used as a parameter name.`, p.range, "subtree-muted");
        continue;
      }
      if (scope.has(p.name)) {
        this.diag("E-NAME-DUP", "error", `Parameter \`${p.name}\` appears twice.`, p.range, "subtree-muted");
        continue;
      }
      const d = p.default;
      if (d && d.k !== "str" && d.k !== "bool" && !this.fold(d)) {
        this.diag("E-ARG-TYPE", "error", "A default must be a constant.", d.range, "subtree-muted");
      }
      const used = { n: 0 };
      scope.set(p.name, { k: "abstract", used });
      counters.push({ name: p.name, range: p.range, used });
    }
    this.dry = def;
    this.guarded(
      range,
      () => this.inCtx({ scope, salt: hash64("dry", name) }, () => this.pattern(lam.body, hash64("fn", name)))
    );
    this.dry = void 0;
    def.errored = this.errored;
    if (!def.errored) {
      for (const c of counters) {
        if (c.used.n === 0)
          this.diag("W-FN-UNUSED", "warning", `Parameter \`${c.name}\` of \`${name}\` is never used.`, c.range, "none");
      }
    }
    this.functions.set(name, def);
    this.defLabel = void 0;
  }
  /** Expands a call by lowering the body with its parameters bound (TS-48, TS-49). */
  callUser(def, recv, base, args, callRange, nameRange) {
    if (def.errored) {
      this.diag(
        "E-NAME-ERRORED",
        "error",
        `\`${def.name}\` has errors, so this output is muted.`,
        nameRange,
        "output-muted"
      );
      return this.errorNode("E-NAME-ERRORED", callRange);
    }
    const params = def.lambda.params;
    const scope = /* @__PURE__ */ new Map();
    let pi = 0;
    if (recv) {
      const p0 = params[0];
      if (!p0) {
        this.diag(
          "E-ARG-TYPE",
          "error",
          `\`${def.name}\` takes no pattern, so it cannot be called on one. Call it as \`${def.name}()\`.`,
          nameRange,
          "subtree-muted"
        );
        return this.errorNode("E-ARG-TYPE", callRange);
      }
      scope.set(p0.name, recv);
      pi = 1;
    }
    let ai = 0;
    for (; pi < params.length; pi++) {
      const p = params[pi];
      if (!p) break;
      const a = args[ai++];
      if (a) scope.set(p.name, a);
      else if (p.default) scope.set(p.name, { k: "arg", expr: p.default, ctx: ROOT_CTX });
      else {
        this.diag("E-ARG-MISSING", "error", `\`${def.name}\` needs \`${p.name}\`.`, callRange, "subtree-muted");
        return this.errorNode("E-ARG-MISSING", callRange);
      }
    }
    const extra = args[ai];
    if (extra) {
      this.diag(
        "W-ARG-EXTRA",
        "warning",
        `Extra arguments to \`${def.name}\` are ignored.`,
        extra.k === "arg" ? extra.expr.range : callRange,
        "none"
      );
    }
    const id = hash64(base, "user", def.name, def.defHash);
    this.frames.push({ def, callRange });
    try {
      return this.inCtx({ scope, salt: id }, () => this.pattern(def.lambda.body, id));
    } finally {
      this.frames.pop();
    }
  }
  /** A user function passed where a function value is expected (`.every(4, chop(3))`). */
  userFnValue(def, partial, anchor, callRange, nameRange) {
    const p0 = def.lambda.params[0];
    if (!p0) {
      this.diag(
        "E-ARG-FUNCTION",
        "error",
        `\`${def.name}\` takes no pattern, so it cannot be used as a function here.`,
        nameRange,
        "subtree-muted"
      );
      return null;
    }
    const id = this.freshParam(p0.name);
    this.irParams.push(id);
    try {
      const body = this.callUser(def, { k: "param", id }, anchor, partial, callRange, nameRange);
      return { kind: "function", fn: { kind: "lambda", param: id, body } };
    } finally {
      this.irParams.pop();
    }
  }
  /** `.apply(f, …args)`: lowers `f` applied to the receiver inline (TS-48). */
  applyCall(recv, rawArgs, range) {
    const args = this.spreads(rawArgs);
    const f = args[0];
    if (!f) {
      this.diag("E-ARG-MISSING", "error", "`.apply` needs a function.", range, "subtree-muted");
      return this.errorNode("E-ARG-MISSING", range, recv);
    }
    return this.applyTo(
      f,
      this.ctx,
      recv,
      args.slice(1).map((a) => this.thunk(a)),
      range
    );
  }
  applyTo(f, ctx, recv, extra, range) {
    let head;
    let callArgs = [];
    if (f.k === "ident") head = f;
    else if (f.k === "call" && f.callee.k === "ident") {
      head = f.callee;
      callArgs = f.args;
    }
    if (head) {
      const s = ctx.scope.get(head.name);
      if (s && f.k === "ident") {
        if (s.k === "arg") return this.applyTo(s.expr, s.ctx, recv, extra, range);
        if (s.k === "abstract") {
          s.used.n++;
          return recv;
        }
      }
      if (s) {
        if (s.k === "abstract") s.used.n++;
        return this.reject(
          "E-ARG-FUNCTION",
          f.k === "call" ? `\`${head.name}\` is a parameter. Pass its extra arguments to \`.apply\` instead, as in \`.apply(${head.name}, …)\`.` : `\`${head.name}\` is a pattern, not a function.`,
          head.range,
          range,
          recv
        );
      }
      const partial = this.inCtx(ctx, () => this.thunks(callArgs));
      const all = [...partial, ...extra];
      const def = this.functions.get(head.name);
      if (def) return this.callUser(def, { k: "node", node: recv }, recv.id, all, range, head.range);
      const hit = this.reg.lookup(head.name);
      if (hit && (hit.entry.category === "transform" || hit.entry.category === "tonal") && hit.entry.id !== "apply") {
        return this.syntheticMethod(recv, head.name, head.range, all, range);
      }
      return this.reject("E-ARG-FUNCTION", `\`${head.name}\` is not a known transform.`, head.range, range, recv);
    }
    if (f.k === "lambda") {
      const scope = new Map(ctx.scope);
      const bound = [{ k: "node", node: recv }, ...extra];
      for (const [i, p] of f.params.entries()) {
        if (PROTO_NAMES.has(p.name))
          return this.reject("E-LX-PROTO", `\`${p.name}\` cannot be used as a name.`, p.range, range, recv);
        const a = bound[i];
        if (a) scope.set(p.name, a);
        else if (p.default) scope.set(p.name, { k: "arg", expr: p.default, ctx });
        else return this.reject("E-ARG-MISSING", `The function needs \`${p.name}\`.`, f.range, range, recv);
      }
      const id = hash64(recv.id, "apply", hash64(exprKey(f)));
      return this.inCtx({ scope, salt: id }, () => this.pattern(f.body, id));
    }
    return this.reject(
      "E-ARG-FUNCTION",
      "Expected a function such as `rev`, a named function, or `x => x.fast(2)`.",
      f.range,
      range,
      recv
    );
  }
  /** Lowers `recv.name(args…)` for a registry transform reached through `.apply`. */
  syntheticMethod(recv, name, nameRange, args, range) {
    const scope = /* @__PURE__ */ new Map([["#recv", { k: "node", node: recv }]]);
    const idents = args.map((a, i) => {
      const key = `#arg${String(i)}`;
      scope.set(key, a);
      return { k: "ident", name: key, range: a.k === "arg" ? a.expr.range : range };
    });
    const member = { k: "member", object: { k: "ident", name: "#recv", range }, name, nameRange, range };
    return this.inCtx({ ...this.ctx, scope }, () => this.method(member, idents, range, recv.id));
  }
  lookup(name) {
    return this.ctx.scope.get(name);
  }
  inCtx(ctx, f) {
    const saved = this.ctx;
    this.ctx = ctx;
    try {
      return f();
    } finally {
      this.ctx = saved;
    }
  }
  thunk(e) {
    return { k: "arg", expr: e, ctx: this.ctx };
  }
  thunks(args) {
    return this.spreads(args).map((a) => this.thunk(a));
  }
  /** Salts a base id inside an expansion, so each call has its own ids (TS-49). */
  salted(id) {
    return this.ctx.salt === void 0 ? id : hash64(id, "in", this.ctx.salt);
  }
  /** A lambda parameter id not used by any enclosing lambda in the IR (TS-51). */
  freshParam(name) {
    let id = name;
    for (let k = 1; this.irParams.includes(id); k++) id = `${name}$${String(k)}`;
    return id;
  }
  /** Follows argument substitutions, for checks that inspect the source form. */
  resolve(e, ctx = this.ctx) {
    if (e?.k !== "ident") return e;
    const s = ctx.scope.get(e.name);
    if (s?.k === "arg") return this.resolve(s.expr, s.ctx);
    if (s?.k === "abstract") return "abstract";
    return e;
  }
  sizeOf(n) {
    const hit = this.sizes.get(n);
    if (hit !== void 0) return hit;
    let size = 1;
    const arg = (a) => {
      if (a.kind === "pattern") size += this.sizeOf(a.node);
      else if (a.kind === "function") {
        if (a.fn.kind === "lambda") size += this.sizeOf(a.fn.body);
        else a.fn.args.forEach(arg);
      }
    };
    switch (n.kind) {
      case "combine":
        for (const c of n.children) size += this.sizeOf(c);
        break;
      case "transform":
        size += this.sizeOf(n.target);
        n.args.forEach(arg);
        break;
      case "control":
        if (n.target) size += this.sizeOf(n.target);
        arg(n.value);
        break;
      case "error":
        if (n.recovered) size += this.sizeOf(n.recovered);
        break;
    }
    this.sizes.set(n, size);
    return size;
  }
  /** Counts a reused node against the expansion budget (TS-52). */
  charge(n) {
    if (this.frames.length === 0) return;
    this.expandCount += this.sizeOf(n);
    if (this.expandCount > this.limits.maxExpandedNodes) throw new ExpandLimit();
  }
  // ---- diagnostics
  /** Resource diagnostics for every sample name used by an `s` control (idea.md §11.2). */
  checkResources(cat) {
    const seen = /* @__PURE__ */ new Set();
    const declared = new Set(
      this.resources.flatMap((r) => (r.kind === "wav" || r.kind === "clip") && r.name ? [r.name] : [])
    );
    const banks = this.resources.some((r) => r.kind === "bank");
    const walk2 = (n, inS) => {
      switch (n.kind) {
        case "mini": {
          if (!inS) return;
          const found = [];
          miniAtoms(n.ast, found);
          for (const a of found) {
            const start = n.textOffset + a.range[0];
            if (seen.has(start)) continue;
            seen.add(start);
            const range = { start, end: n.textOffset + a.range[1] };
            if (declared.has(a.text)) continue;
            const r = cat.resolve(a.text);
            if (banks && r.status !== "ok") continue;
            if (r.status === "fallback")
              this.diag(
                "I-RES-FALLBACK",
                "info",
                `\`${a.text}\` is not in the kit, so it plays as \`${r.to}\`.`,
                range,
                "none"
              );
            else if (r.status === "missing")
              this.diag(
                "W-RES-MISSING",
                "warning",
                `No sound named \`${a.text}\` is available. It will be silent.`,
                range,
                "none"
              );
          }
          return;
        }
        case "control":
          if (n.target) walk2(n.target, false);
          if (n.value.kind === "pattern") walk2(n.value.node, n.control === "s");
          return;
        case "transform":
          walk2(n.target, false);
          for (const a of n.args) {
            if (a.kind === "pattern") walk2(a.node, false);
            else if (a.kind === "function" && a.fn.kind === "lambda") walk2(a.fn.body, false);
          }
          return;
        case "combine":
          for (const c of n.children) walk2(c, inS);
          return;
        case "error":
          if (n.recovered) walk2(n.recovered, inS);
          return;
        default:
          return;
      }
    };
    this.outputLabel = void 0;
    for (const b of this.bindings) walk2(b.expr, false);
    for (const o of this.outputs) {
      this.outputLabel = o.label;
      walk2(o.expr, false);
    }
    this.outputLabel = void 0;
  }
  /** Syllables, vowels and voice types in constant patterns (W-ARG-PHONEME, W-ARG-VOWEL; TS-45). */
  checkVocal() {
    const seen = /* @__PURE__ */ new Set();
    const inspect = (control2, n) => {
      if (n.kind !== "mini" || !VOCAL_STRINGS.has(control2)) return;
      const found = [];
      miniAtoms(n.ast, found);
      for (const a of found) {
        const start = n.textOffset + a.range[0];
        if (seen.has(start)) continue;
        seen.add(start);
        const range = { start, end: n.textOffset + a.range[1] };
        if (control2 === "syl") {
          if (parseSyllable(a.text) !== null) continue;
          const fix = suggestSyllable(a.text);
          this.diag(
            "W-ARG-PHONEME",
            "warning",
            `\`${a.text}\` is not a syllable in the singing alphabet, so it is sung as \`ah\`.`,
            range,
            "none",
            fix === void 0 ? void 0 : [{ title: `Replace with \`${fix}\``, edits: [{ range: this.sr(range), text: fix }], safe: false }]
          );
        } else if (control2 === "vowel") {
          if (normalizeVowel(a.text) === void 0)
            this.diag("W-ARG-VOWEL", "warning", `Unknown vowel \`${a.text}\`; \`ah\` is used.`, range, "none");
        } else if (control2 === "earsplit") {
          if (!EARSPLIT_MODES.has(a.text))
            this.diag(
              "W-ARG-MODE",
              "warning",
              `Unknown earsplit mode \`${a.text}\`; use none, harmonics or bands. \`none\` is used.`,
              range,
              "none"
            );
        } else if (control2 === "space") {
          if (!SPACE_SET.has(a.text))
            this.diag(
              "W-ARG-MODE",
              "warning",
              `Unknown space \`${a.text}\`; use ${SPACE_NAMES.join(", ")}. The plain reverb is used.`,
              range,
              "none"
            );
        } else if (control2 === "spectral") {
          if (!SPECTRAL_SET.has(a.text))
            this.diag(
              "W-ARG-MODE",
              "warning",
              `Unknown spectral mode \`${a.text}\`; use ${SPECTRAL_MODES.join(", ")}. \`none\` is used.`,
              range,
              "none"
            );
        } else if (MODE_LISTS.has(control2)) {
          const m = MODE_LISTS.get(control2);
          if (m && !m.names.includes(a.text))
            this.diag(
              "W-ARG-MODE",
              "warning",
              `Unknown ${control2} value \`${a.text}\`; use ${m.names.join(", ")}. \`${m.fallback}\` is used.`,
              range,
              "none"
            );
        } else if (!VOICE_TYPE_SET.has(a.text.toLowerCase())) {
          this.diag("W-ARG-VOWEL", "warning", `Unknown voice type \`${a.text}\`; \`tenor\` is used.`, range, "none");
        }
      }
    };
    const walkArg = (a) => {
      if (a.kind === "pattern") walk2(a.node);
      else if (a.kind === "function") {
        if (a.fn.kind === "lambda") walk2(a.fn.body);
        else a.fn.args.forEach(walkArg);
      }
    };
    const walk2 = (n) => {
      switch (n.kind) {
        case "control":
          if (n.target) walk2(n.target);
          if (n.value.kind === "pattern") inspect(n.control, n.value.node);
          walkArg(n.value);
          return;
        case "transform":
          walk2(n.target);
          n.args.forEach(walkArg);
          return;
        case "combine":
          n.children.forEach(walk2);
          return;
        case "error":
          if (n.recovered) walk2(n.recovered);
          return;
        default:
          return;
      }
    };
    this.outputLabel = void 0;
    for (const b of this.bindings) walk2(b.expr);
    for (const o of this.outputs) {
      this.outputLabel = o.label;
      walk2(o.expr);
    }
    this.outputLabel = void 0;
  }
  /** Headphone, pulse and mono facts per playable output, for hosts to show warnings (TS-61, TS-68). */
  checkAdvisories() {
    const orbitComp = /* @__PURE__ */ new Map();
    const orbitModel = /* @__PURE__ */ new Map();
    for (const o of this.outputs) {
      if (o.status !== "ok") continue;
      const phones = [];
      const pulsing = [];
      const rates = [];
      const mono = [];
      const sounds = /* @__PURE__ */ new Set();
      const needOsc = [];
      const needNoise = [];
      const seen = /* @__PURE__ */ new Set();
      const spectralModes = /* @__PURE__ */ new Set();
      const spectral = { open: false };
      const needSpectral = [];
      const owned = /* @__PURE__ */ new Map();
      const ownerOpen = /* @__PURE__ */ new Set();
      const needOwner = [];
      const lag = { send: false };
      const compVals = /* @__PURE__ */ new Map();
      const compState = { open: false };
      const orbits = [];
      const firstOf = /* @__PURE__ */ new Map();
      const modelVals = /* @__PURE__ */ new Map();
      const modelState = { open: false };
      const walkArg = (a) => {
        if (a.kind === "pattern") walk2(a.node);
        else if (a.kind === "function") {
          if (a.fn.kind === "lambda") walk2(a.fn.body);
          else a.fn.args.forEach(walkArg);
        }
      };
      const walk2 = (n) => {
        switch (n.kind) {
          case "control":
            if (HEADPHONE_CONTROLS.has(n.control)) phones.push(n);
            if (PULSE_CONTROLS.has(n.control)) {
              for (const r of constRates(n.value)) {
                if (r <= 0) continue;
                rates.push(r);
                if (r >= PULSE_RANGE[0] && r <= PULSE_RANGE[1]) pulsing.push(n);
              }
            }
            if (n.control === "s") for (const x of constStrings(n.value)) sounds.add(x);
            if (n.control === "iphase" && constRates(n.value).some((r) => r >= MONO_PHASE)) mono.push(n);
            if (OSC_ONLY.has(n.control) || n.control === "earsplit" && constStrings(n.value).includes("harmonics"))
              needOsc.push(n);
            if (NOISE_ONLY.has(n.control)) needNoise.push(n);
            if (n.control === "spectral") {
              if (isConstArg(n.value)) for (const x of constStrings(n.value)) spectralModes.add(x);
              else spectral.open = true;
            }
            if (SPECTRAL_NEEDS.has(n.control)) needSpectral.push(n);
            if (OWNER_SETS.has(n.control)) {
              if (isConstArg(n.value)) {
                let set = owned.get(n.control);
                if (!set) {
                  set = /* @__PURE__ */ new Set();
                  owned.set(n.control, set);
                }
                for (const x of constStrings(n.value)) set.add(x);
              } else {
                ownerOpen.add(n.control);
              }
            }
            if (MODE_NEEDS.has(n.control)) needOwner.push(n);
            if (n.control === "fir") lag.fir ??= n;
            if (n.control === "spectral") lag.spectral ??= n;
            if (n.control === "ssend") lag.send = true;
            if (COMP_CONTROLS.has(n.control)) {
              if (isConstArg(n.value)) compVals.set(n.control, constRates(n.value).join("|"));
              else compState.open = true;
              if (n.control === "comp") compState.node ??= n;
            }
            if (n.control === "orbit") orbits.push(...constRates(n.value).map((x) => Math.round(x)));
            if (!firstOf.has(n.control)) firstOf.set(n.control, n);
            if (SPACE_MODEL_CONTROLS.has(n.control)) {
              if (isConstArg(n.value))
                modelVals.set(n.control, `${constRates(n.value).join("|")}/${constStrings(n.value).join("|")}`);
              else modelState.open = true;
            }
            if (n.target) walk2(n.target);
            walkArg(n.value);
            return;
          case "transform":
            walk2(n.target);
            n.args.forEach(walkArg);
            return;
          case "combine":
            n.children.forEach(walk2);
            return;
          case "ref": {
            if (n.binding.startsWith("param:") || seen.has(n.binding)) return;
            seen.add(n.binding);
            const b = this.bindingExprs.get(n.binding);
            if (b) walk2(b);
            return;
          }
          case "error":
            if (n.recovered) walk2(n.recovered);
            return;
          default:
            return;
        }
      };
      walk2(o.expr);
      const output = o.label ?? o.id;
      const hp = phones[0];
      if (hp) this.advise("I-EXT-HEADPHONES", "This track uses controls that only work on headphones.", hp, output);
      const pulse = pulsing[0];
      if (pulse) this.advise("I-EXT-PULSE", "This track pulses at a steady rate between 3 and 30 Hz.", pulse, output);
      const m = mono[0];
      if (m)
        this.advise(
          "I-EXT-MONO",
          "The two ears are in opposite phase, so this track nearly cancels on speakers or in mono.",
          m,
          output
        );
      const firOn = [...owned.get("fir") ?? []].some((v) => v !== "none" && FIR_SET.has(v));
      const specOn = !lag.send && [...spectralModes].some((v) => v !== "none" && SPECTRAL_SET.has(v));
      const lagNode = firOn ? lag.fir : specOn ? lag.spectral : void 0;
      if (lagNode)
        this.advise(
          "I-DSP-LATENCY",
          "This track uses a filter that delays its sound, so playback starts it a little early to stay in time.",
          lagNode,
          output
        );
      const kinds = [...sounds].map(soundKind);
      const only = (...ks) => kinds.length > 0 && kinds.every((k) => ks.includes(k));
      if (only("noise", "drum"))
        for (const n of needOsc)
          this.unsupported(n, "needs an oscillator voice; it has no effect on noise or drums.", output);
      if (only("osc"))
        for (const n of needNoise)
          this.unsupported(n, "works on noise sounds only; it has no effect on oscillators.", output);
      if (!spectral.open) {
        for (const n of needSpectral) {
          const mode = SPECTRAL_NEEDS.get(n.control) ?? "";
          if (!spectralModes.has(mode))
            this.unsupported(n, `only affects spectral("${mode}"); it has no effect here.`, output);
        }
      }
      for (const n of needOwner) {
        const need = MODE_NEEDS.get(n.control);
        if (!need || ownerOpen.has(need.owner)) continue;
        const known2 = OWNER_SETS.get(need.owner);
        const modes = need.modes;
        const vals = [...owned.get(need.owner) ?? []];
        const ok = vals.some((v) => modes ? modes.has(v) : known2?.has(v) === true && v !== "none");
        if (ok) continue;
        this.unsupported(
          n,
          modes ? `only affects ${[...modes].map((x) => `${need.owner}("${x}")`).join(" or ")}; it has no effect here.` : `needs ${need.owner}; it has no effect here.`,
          output
        );
      }
      const known = (owner) => [...owned.get(owner) ?? []].some((v) => v !== "none" && OWNER_SETS.get(owner)?.has(v) === true);
      const cavityNode = firstOf.get("cavity");
      const bodyNode = firstOf.get("body");
      const spaceNode = firstOf.get("space");
      const cavityOn = known("cavity");
      if (cavityOn && bodyNode && known("body"))
        this.unsupported(bodyNode, "is replaced by `cavity` on this track; it has no effect.", output);
      if (cavityOn && cavityNode)
        this.advise(
          "I-DSP-RENDER",
          "This track plays through a rendered cavity; the first notes may use a generated body while it renders.",
          cavityNode,
          output
        );
      const spaces = owned.get("space") ?? /* @__PURE__ */ new Set();
      const modelOn = spaces.has("model");
      if (modelOn && spaceNode)
        this.advise(
          "I-DSP-RENDER",
          "This track uses a modelled space; the first notes may use a generated space while it renders.",
          spaceNode,
          output
        );
      const cn = compState.node;
      const cv = compVals.get("comp");
      if (cn && !compState.open && cv !== void 0 && cv !== "0") {
        const sig = [...compVals].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join(",");
        for (const orbit of orbits.length > 0 ? orbits : [0]) {
          const prev = orbitComp.get(orbit);
          if (prev === void 0) {
            orbitComp.set(orbit, sig);
          } else if (prev !== sig) {
            this.advise(
              "I-DSP-ORBIT",
              `Another track on orbit ${String(orbit)} sets different compressor settings; the latest onset wins.`,
              cn,
              output
            );
            break;
          }
        }
      }
      if (modelOn && spaceNode && spaces.size === 1 && !modelState.open && !ownerOpen.has("space")) {
        const sig = [...modelVals].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join(",");
        for (const orbit of orbits.length > 0 ? orbits : [0]) {
          const prev = orbitModel.get(orbit);
          if (prev === void 0) {
            orbitModel.set(orbit, sig);
          } else if (prev !== sig) {
            this.advise(
              "I-DSP-ORBIT",
              `Another track on orbit ${String(orbit)} sets a different space model; the latest onset wins.`,
              spaceNode,
              output
            );
            break;
          }
        }
      }
      if (!hp && rates.length === 0) continue;
      this.advisories.push({
        output,
        headphones: hp !== void 0,
        ...rates.length > 0 ? { pulse: [Math.min(...rates), Math.max(...rates)] } : void 0
      });
    }
  }
  advise(id, message, n, output) {
    this.diags.push({ id, severity: "info", message, range: n.range, effect: "none", output });
  }
  unsupported(n, rest2, output) {
    this.diags.push({
      id: "W-ARG-UNSUPPORTED",
      severity: "warning",
      message: `\`${n.control}\` ${rest2}`,
      range: n.range,
      effect: "none",
      output
    });
  }
  /** Whether a subtree sets any of `ids`. Lambda parameters are assumed to (idea.md §11.1). */
  hasControl(n, ids, depth = 0) {
    if (depth > 64) return false;
    switch (n.kind) {
      case "control":
        return ids.has(n.control) || n.target !== null && this.hasControl(n.target, ids, depth + 1);
      case "transform":
        if (n.fn === "scale" && ids.has("note")) return true;
        return this.hasControl(n.target, ids, depth + 1);
      case "combine":
        return n.children.some((c) => this.hasControl(c, ids, depth + 1));
      case "ref": {
        if (n.binding.startsWith("param:")) return true;
        const b = this.bindingExprs.get(n.binding);
        return b ? this.hasControl(b, ids, depth + 1) : false;
      }
      case "error":
        return n.recovered ? this.hasControl(n.recovered, ids, depth + 1) : false;
      default:
        return false;
    }
  }
  /**
   * Emits a diagnostic. Inside an expansion, a diagnostic in a function body that was already
   * reported at the definition is dropped; any other one is moved to the call site (TS-50).
   */
  diag(id, severity, message, range, effect, fixes) {
    if (severity === "error" && effect !== "none") this.errored = true;
    let r = range;
    let msg = message;
    let fx = fixes;
    const related = [];
    for (let i = this.frames.length - 1; i >= 0; i--) {
      const f = this.frames[i];
      if (!f || r.start < f.def.range.start || r.end > f.def.range.end) continue;
      if (f.def.dryKeys.has(diagKey(id, r))) return;
      related.push({ range: this.sr(r), message: `Inside \`${f.def.name}\`.` });
      r = f.callRange;
      msg = `In \`${f.def.name}\`: ${msg}`;
      fx = void 0;
    }
    const key = diagKey(id, r);
    if (this.dry) this.dry.dryKeys.add(key);
    if (this.seenDiags.has(key)) return;
    this.seenDiags.add(key);
    this.diags.push({
      id,
      severity,
      message: msg,
      range: this.sr(r),
      effect,
      ...this.outputLabel !== void 0 ? { output: this.outputLabel } : void 0,
      ...this.outputLabel === void 0 && this.defLabel !== void 0 ? { definition: this.defLabel } : void 0,
      ...fx ? { fixes: fx } : void 0,
      ...related.length > 0 ? { related } : void 0
    });
  }
  errorNode(id, range, recovered) {
    return {
      kind: "error",
      id: hash64("error", id, String(range.start)),
      range: this.sr(range),
      type: ERR,
      diagnostic: id,
      ...recovered ? { recovered } : void 0
    };
  }
  reject(id, message, at2, whole, recovered) {
    this.diag(id, "error", message, at2, "subtree-muted");
    return this.errorNode(id, whole, recovered);
  }
  // ---- directives
  directive(e) {
    if (e.k !== "call" || e.callee.k !== "ident") return false;
    const hit = this.reg.lookup(e.callee.name);
    if (hit?.entry.category !== "directive") return false;
    const id = hit.entry.id;
    if (id === "song") return true;
    if (id === "tempomap") {
      this.tempoDirective(e);
      return true;
    }
    if (id === "samples" || id === "sample") {
      this.sampleDirective(id, e);
      return true;
    }
    if (id === "importClip") {
      this.clipDirective(e);
      return true;
    }
    const a = e.args[0];
    const v = a ? this.fold(a) : null;
    if (!v) {
      this.diag("E-ARG-TYPE", "error", `\`${id}\` needs a constant number.`, e.range, "none");
      return true;
    }
    if (this.tempoSeen)
      this.diag("I-TEMPO-OVERRIDE", "info", "A later tempo directive replaces an earlier one (TS-7).", e.range, "none");
    else if (this.mapSeen)
      this.diag(
        "I-TEMPO-OVERRIDE",
        "info",
        "The tempo map overrides this tempo from its first point.",
        e.range,
        "none"
      );
    this.tempoSeen = true;
    let cps = id === "setcpm" ? div(v, rat(60)) : v;
    const lo = fromFloat(this.limits.cpsRange[0]);
    const hi = fromFloat(this.limits.cpsRange[1]);
    const clamped = max(lo, min(hi, cps));
    if (clamped !== cps)
      this.diag("W-RANGE", "warning", `Tempo clamped to ${String(toNumber(clamped))} cps.`, e.range, "none");
    cps = clamped;
    this.cps = cps;
    return true;
  }
  /** `tempomap("0:25 92:25 100:15")`: tempo points carried by the Program (P5). */
  tempoDirective(e) {
    if (this.mapSeen) {
      this.diag("E-NAME-DUP", "error", "A document has at most one `tempomap`.", e.range, "none");
      return;
    }
    this.mapSeen = true;
    const a = e.args[0];
    if (a?.k !== "str") {
      this.diag(
        "E-ARG-TYPE",
        "error",
        '`tempomap` needs a constant string of cycle:cpm points, as in tempomap("0:120 32:90").',
        e.range,
        "none"
      );
      return;
    }
    const parsed = parseTempoMap(a.value);
    if ("error" in parsed) {
      this.diag(
        "E-ARG-GRAMMAR",
        "error",
        parsed.error.message,
        { start: a.contentStart + parsed.error.range[0], end: a.contentStart + parsed.error.range[1] },
        "none"
      );
      return;
    }
    if (this.tempoSeen)
      this.diag(
        "I-TEMPO-OVERRIDE",
        "info",
        "The tempo map overrides the tempo directive from its first point.",
        e.range,
        "none"
      );
    const lo = fromFloat(this.limits.cpsRange[0]);
    const hi = fromFloat(this.limits.cpsRange[1]);
    this.tempoMap = parsed.points.map((p) => {
      const cps = div(p.cpm, rat(60));
      const c = max(lo, min(hi, cps));
      if (!eq(c, cps))
        this.diag(
          "W-RANGE",
          "warning",
          `Tempo clamped to ${String(toNumber(c) * 60)} cycles per minute.`,
          { start: a.contentStart + p.range[0], end: a.contentStart + p.range[1] },
          "none"
        );
      return { cycle: p.cycle, cps: c };
    });
  }
  /** `sample(name, path)` and `samples(path)` (docs/samples.md §1, TS-90). Nothing is fetched here. */
  sampleDirective(id, e) {
    const strArg = (i) => {
      const a = e.args[i];
      return a?.k === "str" ? a : void 0;
    };
    const badPath = (a, what) => {
      this.diag(
        "E-RES-PATH",
        "error",
        `\`${a.value}\` is not a ${what}. Use a relative path inside the sample collection, such as "./drums/kick.wav"; absolute paths, URLs and ".." are not allowed.`,
        a.range,
        "none"
      );
    };
    if (id === "samples") {
      const a = strArg(0);
      if (!a) {
        this.diag("E-ARG-TYPE", "error", "`samples` needs a constant string.", e.range, "none");
        return;
      }
      if (a.value.includes(":")) {
        this.resources.push({ kind: "samples", spec: a.value, range: this.sr(a.range) });
        this.diag(
          "I-RES-DECLARED",
          "info",
          "Sample bank declared. It is fetched only if the host allows it.",
          e.range,
          "none"
        );
        return;
      }
      if (!isBankPath(a.value)) {
        badPath(a, 'bank path (a directory ending in "/" or a ".json" manifest)');
        return;
      }
      this.resources.push({ kind: "bank", spec: a.value, range: this.sr(a.range) });
      this.diag(
        "I-RES-DECLARED",
        "info",
        "Sample bank declared. The host loads it from its sample collection.",
        e.range,
        "none"
      );
      return;
    }
    const n = strArg(0);
    const p = strArg(1);
    if (!n || !p) {
      this.diag(
        "E-ARG-TYPE",
        "error",
        '`sample` needs a constant name and a constant path, as in sample("kick", "./drums/kick.wav").',
        e.range,
        "none"
      );
      return;
    }
    if (!isSoundName(n.value)) {
      this.diag(
        "E-ARG-TYPE",
        "error",
        `\`${n.value}\` is not a sound name: start with a letter, then use letters, digits, "_" or "-".`,
        n.range,
        "none"
      );
      return;
    }
    if (!isWavPath(p.value)) {
      badPath(p, "path to a .wav file");
      return;
    }
    if (this.resources.some((r) => (r.kind === "wav" || r.kind === "clip") && r.name === n.value)) {
      this.diag("E-NAME-DUP", "error", `The sample \`${n.value}\` is already declared.`, n.range, "none");
      return;
    }
    if (KIT_SOUNDS.has(n.value)) {
      this.diag(
        "I-RES-OVERRIDE",
        "info",
        `The sample \`${n.value}\` replaces the built-in kit sound of the same name in this document.`,
        n.range,
        "none"
      );
    }
    this.resources.push({ kind: "wav", name: n.value, spec: p.value, range: this.sr(p.range) });
  }
  /** `importClip(name, url, root?)`: declares a URL audio clip to be resampled and retuned at runtime. */
  clipDirective(e) {
    const strArg = (i) => {
      const a = e.args[i];
      return a?.k === "str" ? a : void 0;
    };
    const n = strArg(0);
    const u = strArg(1);
    if (!n || !u) {
      this.diag(
        "E-ARG-TYPE",
        "error",
        '`importClip` needs a constant name and a constant URL, as in importClip("bell", "https://example.com/bell.wav").',
        e.range,
        "none"
      );
      return;
    }
    if (!isSoundName(n.value)) {
      this.diag(
        "E-ARG-TYPE",
        "error",
        `\`${n.value}\` is not a sound name: start with a letter, then use letters, digits, "_" or "-".`,
        n.range,
        "none"
      );
      return;
    }
    if (!isClipUrl(u.value)) {
      this.diag(
        "E-RES-PATH",
        "error",
        `\`${u.value}\` is not a valid clip URL. Use an https://, http://, blob:, data:audio/... or relative path.`,
        u.range,
        "none"
      );
      return;
    }
    let root;
    const rootArg = e.args[2];
    if (rootArg !== void 0) {
      if (rootArg.k === "str") {
        const parsed = noteToMidi(rootArg.value);
        if (parsed === null || parsed < 0 || parsed > 127) {
          this.diag(
            "E-ARG-TYPE",
            "error",
            `\`${rootArg.value}\` is not a valid note name (for example "c4" or "a4").`,
            rootArg.range,
            "none"
          );
          return;
        }
        root = parsed;
      } else {
        const folded = this.fold(rootArg);
        const midi = folded ? Math.round(toNumber(folded)) : NaN;
        if (!folded || !Number.isInteger(midi) || midi < 0 || midi > 127) {
          this.diag(
            "E-ARG-TYPE",
            "error",
            '`importClip` root must be a note name (such as "c4") or MIDI number 0–127.',
            rootArg.range,
            "none"
          );
          return;
        }
        root = midi;
      }
    }
    if (this.resources.some((r) => (r.kind === "wav" || r.kind === "clip") && r.name === n.value)) {
      this.diag("E-NAME-DUP", "error", `The sample \`${n.value}\` is already declared.`, n.range, "none");
      return;
    }
    if (KIT_SOUNDS.has(n.value)) {
      this.diag(
        "I-RES-OVERRIDE",
        "info",
        `The clip \`${n.value}\` replaces the built-in kit sound of the same name in this document.`,
        n.range,
        "none"
      );
    }
    this.resources.push({
      kind: "clip",
      name: n.value,
      spec: u.value,
      ...root !== void 0 ? { root } : void 0,
      range: this.sr(u.range)
    });
  }
  // ---- constants
  fold(e) {
    switch (e.k) {
      case "num":
        return parseDecimal(e.text);
      case "ident": {
        const s = this.lookup(e.name);
        if (s?.k === "arg") {
          const { expr, ctx } = s;
          return this.inCtx(ctx, () => this.fold(expr));
        }
        if (s?.k === "abstract") {
          s.used.n++;
          this.taint = true;
          return PLACEHOLDER;
        }
        if (s) return null;
        return this.constBindings.get(e.name) ?? null;
      }
      case "unary": {
        const v = this.fold(e.arg);
        return v && (e.op === "-" ? neg(v) : v);
      }
      case "binary": {
        const l = this.fold(e.left);
        const r = this.fold(e.right);
        if (!l || !r) return null;
        if (e.op === "/" && isZero(r)) {
          this.diag("E-ARG-DIVZERO", "error", "Division by zero.", e.range, "subtree-muted");
          return null;
        }
        return e.op === "+" ? add(l, r) : e.op === "-" ? sub(l, r) : e.op === "*" ? mul(l, r) : div(l, r);
      }
      default:
        return null;
    }
  }
  // ---- patterns
  mini(e, kind, id) {
    const res = parseMini(e.value);
    if (res.diagnostics.length > 0) {
      for (const d of res.diagnostics) {
        this.diag(
          d.id,
          "error",
          d.message,
          { start: e.contentStart + d.range[0], end: e.contentStart + d.range[1] },
          "output-muted"
        );
      }
      return this.errorNode(res.diagnostics[0]?.id ?? "E-MINI", e.range);
    }
    if (kind !== "string") {
      const found = [];
      miniAtoms(res.ast, found);
      const bad = found.find((x) => x.text.includes(":"));
      if (bad) {
        const at2 = e.contentStart + bad.range[0] + bad.text.indexOf(":");
        this.diag(
          "E-MINI-INDEX",
          "error",
          "`:` needs a whole-number index.",
          { start: at2, end: at2 + 1 },
          "output-muted"
        );
        return this.errorNode("E-MINI-INDEX", e.range);
      }
    }
    return {
      kind: "mini",
      id,
      range: this.sr(e.range),
      type: { kind: "pattern", of: kind },
      text: e.value,
      textOffset: e.contentStart,
      ast: res.ast,
      valueKind: kind
    };
  }
  pattern(e, anchor) {
    if (this.frames.length > 0 && ++this.expandCount > this.limits.maxExpandedNodes) throw new ExpandLimit();
    switch (e.k) {
      case "str":
        return this.mini(e, "string", hash64(anchor, "mini"));
      case "num":
      case "unary":
      case "binary": {
        const v = this.fold(e);
        if (!v) return this.errorNode("E-ARG-TYPE", e.range);
        return {
          kind: "pure",
          id: hash64(anchor, "pure"),
          range: this.sr(e.range),
          type: { kind: "pattern", of: "number" },
          value: { t: "num", v }
        };
      }
      case "ident":
        return this.ident(e, anchor);
      case "call": {
        if (e.callee.k === "ident") {
          const name = e.callee.name;
          if (PROTO_NAMES.has(name))
            return this.reject("E-LX-PROTO", `\`${name}\` cannot be used as a name.`, e.callee.range, e.range);
          if (HOST_NAMES.has(name))
            return this.reject(
              "E-LX-HOST",
              `\`${name}\` is a host API. Documents cannot reach it.`,
              e.callee.range,
              e.range
            );
          const s = this.lookup(name);
          if (s) {
            if (s.k === "abstract") s.used.n++;
            return this.reject(
              "E-LX-CALL",
              `\`${name}\` is a parameter, not a function. Use \`.apply(${name})\` to call a function argument.`,
              e.callee.range,
              e.range
            );
          }
          const def = this.functions.get(name);
          if (def) return this.callUser(def, void 0, anchor, this.thunks(e.args), e.range, e.callee.range);
          if (this.bindingIndex.has(name))
            return this.reject("E-LX-CALL", `\`${name}\` is a pattern, not a function.`, e.callee.range, e.range);
          return this.constructorCall(name, e.callee.range, e.args, e.range, anchor);
        }
        if (e.callee.k === "member") return this.method(e.callee, e.args, e.range, anchor);
        break;
      }
      case "member": {
        const r = rootOf(e);
        if (r.k === "ident" && HOST_NAMES.has(r.name))
          return this.reject("E-LX-HOST", `\`${r.name}\` is a host API. Documents cannot reach it.`, r.range, e.range);
        if (PROTO_NAMES.has(e.name))
          return this.reject("E-LX-PROTO", `\`${e.name}\` cannot be used as a name.`, e.nameRange, e.range);
        return this.reject("E-LX-MEMBER", `\`.${e.name}\` must be called as a method.`, e.nameRange, e.range);
      }
      case "lambda":
        return this.reject("E-ARG-TYPE", "A function cannot be used as a pattern here.", e.range, e.range);
      case "spread":
        return this.reject(
          "E-LX-SPREAD",
          "A spread is allowed only as a call argument over an array literal.",
          e.range,
          e.range
        );
    }
    return this.reject("E-SYN-EXPR", "This expression is not a pattern.", e.range, e.range);
  }
  /** Lowers a substituted name in a pattern position. */
  substPattern(s, e, anchor) {
    switch (s.k) {
      case "param":
      case "abstract": {
        if (s.k === "abstract") s.used.n++;
        const id = s.k === "param" ? s.id : e.name;
        return {
          kind: "ref",
          id: hash64(anchor, "param", e.name),
          range: this.sr(e.range),
          type: CONTROLS,
          name: e.name,
          binding: `param:${id}`
        };
      }
      case "arg": {
        const { expr, ctx } = s;
        return this.inCtx(ctx, () => this.pattern(expr, anchor));
      }
      case "node":
        this.charge(s.node);
        return s.node;
    }
  }
  ident(e, anchor) {
    if (PROTO_NAMES.has(e.name))
      return this.reject("E-LX-PROTO", `\`${e.name}\` cannot be used as a name.`, e.range, e.range);
    const s = this.lookup(e.name);
    if (s) return this.substPattern(s, e, anchor);
    if (HOST_NAMES.has(e.name))
      return this.reject("E-LX-HOST", `\`${e.name}\` is a host API. Documents cannot reach it.`, e.range, e.range);
    const b = this.bindingIndex.get(e.name);
    if (b) {
      if (b.errored)
        this.diag(
          "E-NAME-ERRORED",
          "error",
          `\`${e.name}\` has errors, so this output is muted.`,
          e.range,
          "output-muted"
        );
      return {
        kind: "ref",
        id: hash64(anchor, "ref", e.name),
        range: this.sr(e.range),
        type: CONTROLS,
        name: e.name,
        binding: b.id
      };
    }
    if (this.functions.has(e.name))
      return this.reject(
        "E-ARG-TYPE",
        `\`${e.name}\` is a function. Call it, as in \`${e.name}(…)\`, or pass it to a method such as \`.every\`.`,
        e.range,
        e.range
      );
    const hit = this.reg.lookup(e.name);
    if (hit?.entry.id === "run" || hit?.entry.id === "irand")
      return this.reject("E-ARG-MISSING", `\`${e.name}\` needs a count, as in \`${e.name}(8)\`.`, e.range, e.range);
    if (hit?.entry.id === "param")
      return this.reject("E-ARG-MISSING", '`param` needs a name, as in `param("cutoff", 800)`.', e.range, e.range);
    if (hit?.entry.id === "silence")
      return { kind: "silence", id: hash64(anchor, "silence"), range: this.sr(e.range), type: CONTROLS };
    if (hit?.entry.category === "signal") {
      return {
        kind: "signal",
        id: hash64(anchor, "signal", hit.entry.id),
        range: this.sr(e.range),
        type: { kind: "signal", of: "number" },
        fn: hit.entry.id
      };
    }
    return this.reject("E-NAME-UNDEF", `\`${e.name}\` is not defined.`, e.range, e.range);
  }
  /** Unrolls constant array spreads into ordinary arguments (idea.md §7.3). */
  spreads(args) {
    const out = [];
    for (const a of args) {
      if (a.k !== "spread") {
        out.push(a);
        continue;
      }
      if (a.arg.k === "array" && a.arg.items.every((x) => x.k !== "spread")) out.push(...a.arg.items);
      else
        this.diag(
          "E-LX-SPREAD",
          "error",
          "Only an array literal can be spread, as in `stack(...[a, b])`.",
          a.range,
          "subtree-muted"
        );
    }
    return out;
  }
  unknown(name, nameRange, full) {
    let s = this.reg.suggest(name);
    for (const fn of this.functions.keys()) {
      const d = editDistance(name, fn);
      if (d <= 2 && (!s || d < s.distance)) s = { name: fn, distance: d };
    }
    if (!s) return { message: `Unknown function \`${name}\`.` };
    return {
      message: `Unknown function \`${name}\`. Did you mean \`${s.name}\`?`,
      fixes: [
        {
          title: `Replace with \`${s.name}\``,
          edits: [{ range: this.sr(nameRange), text: s.name }],
          safe: s.distance === 1 && full.end > full.start
        }
      ]
    };
  }
  constructorCall(name, nameRange, rawArgs, range, anchor) {
    const hit = this.lookupFor(name, rawArgs);
    if (!hit || hit.entry.form === "method" || hit.entry.form === "directive") {
      const u = this.unknown(name, nameRange, range);
      this.diag("E-REG-UNKNOWN", "error", u.message, nameRange, "subtree-muted", u.fixes);
      return this.errorNode("E-REG-UNKNOWN", range);
    }
    this.alias(hit, nameRange);
    const args = this.spreads(rawArgs);
    const entry2 = hit.entry;
    const id = hash64(anchor, entry2.id);
    if (entry2.category === "control") {
      const a = args[0];
      const p = entry2.params[0];
      if (!a || !p) {
        this.diag("E-ARG-MISSING", "error", `\`${name}\` needs a value.`, range, "subtree-muted");
        return this.errorNode("E-ARG-MISSING", range);
      }
      const value = this.arg(a, p, hash64(anchor, entry2.id, "0"), entry2);
      if (!value) return this.errorNode("E-ARG-TYPE", range);
      return {
        kind: "control",
        id,
        range: this.sr(range),
        type: CONTROLS,
        control: entry2.id,
        ...hit.via !== "canonical" ? { alias: hit.typed } : void 0,
        target: null,
        value
      };
    }
    if (entry2.id === "run") return this.runCall(args, range, anchor, id);
    if (entry2.id === "param") return this.paramCall(args, range, anchor);
    if (entry2.id === "irand") {
      const lowered = this.lowerArgs(entry2, args, range, anchor, name);
      if (!lowered) return this.errorNode("E-ARG-TYPE", range);
      const sig = { kind: "signal", of: "number" };
      const target = {
        kind: "signal",
        id: hash64(anchor, "signal", "rand"),
        range: this.sr(range),
        type: sig,
        fn: "rand"
      };
      return { kind: "transform", id, range: this.sr(range), type: sig, fn: "irand", target, args: lowered };
    }
    if (entry2.category === "combinator") {
      const op = entry2.id;
      const children = args.map((a, i) => this.pattern(a, hash64(anchor, entry2.id, String(i))));
      return { kind: "combine", id, range: this.sr(range), type: CONTROLS, op, children };
    }
    if (entry2.category === "generator") return this.generatorCall(entry2, name, args, range, anchor, id);
    if (entry2.id === "silence") return { kind: "silence", id, range: this.sr(range), type: CONTROLS };
    this.diag("E-NOT-YET", "error", `\`${name}\` cannot start a pattern.`, range, "subtree-muted");
    return this.errorNode("E-NOT-YET", range);
  }
  /** `run(n)` lowers to a fastcat of the constants 0 … n−1 (TS-58). */
  runCall(args, range, anchor, id) {
    const a = args[0];
    const v = a ? this.fold(a) : null;
    const k = v ? toNumber(v) : NaN;
    const cap = this.limits.maxStepMultiplier;
    if (!Number.isInteger(k) || k < 1 || k > cap) {
      this.diag(
        "E-ARG-TYPE",
        "error",
        `\`run\` needs a whole number from 1 to ${String(cap)}.`,
        a?.range ?? range,
        "subtree-muted"
      );
      return this.errorNode("E-ARG-TYPE", range);
    }
    const extra = args[1];
    if (extra) this.diag("W-ARG-EXTRA", "warning", "Extra arguments to `run` are ignored.", extra.range, "none");
    if (this.frames.length > 0) {
      this.expandCount += k;
      if (this.expandCount > this.limits.maxExpandedNodes) throw new ExpandLimit();
    }
    const type = { kind: "pattern", of: "number" };
    const children = Array.from({ length: k }, (_, i) => ({
      kind: "pure",
      id: hash64(anchor, "run", String(i)),
      range: this.sr(range),
      type,
      value: { t: "num", v: rat(i) }
    }));
    return { kind: "combine", id, range: this.sr(range), type, op: "fastcat", children };
  }
  /** Lowers `param(name, defaultValue?, min?, max?)` into a `LiveParamNode` and records a `LiveParamDecl`. */
  paramCall(args, range, anchor) {
    const a0 = args[0];
    if (!a0) {
      this.diag(
        "E-ARG-MISSING",
        "error",
        '`param` needs a name, as in `param("cutoff", 800)`.',
        range,
        "subtree-muted"
      );
      return this.errorNode("E-ARG-MISSING", range);
    }
    const rawName = this.resolve(a0);
    const numArg = (i, label) => {
      const e = args[i];
      if (!e) return { ok: true, tainted: false };
      this.resetTaint();
      const v = this.fold(e);
      if (!v) {
        this.diag(
          "E-ARG-TYPE",
          "error",
          `\`param\` ${label} must be a constant finite number.`,
          e.range,
          "subtree-muted"
        );
        return { ok: false, tainted: false };
      }
      const n = toNumber(v);
      if (!Number.isFinite(n)) {
        this.diag("E-ARG-TYPE", "error", `\`param\` ${label} must be a finite number.`, e.range, "subtree-muted");
        return { ok: false, tainted: false };
      }
      return { ok: true, value: n, tainted: this.taint };
    };
    const defArg = numArg(1, "default value");
    const minArg = numArg(2, "min");
    const maxArg = numArg(3, "max");
    if (args[4]) {
      this.diag("W-ARG-EXTRA", "warning", "Extra arguments to `param` are ignored.", args[4].range, "none");
    }
    if (rawName === "abstract") {
      if (!defArg.ok || !minArg.ok || !maxArg.ok) return this.errorNode("E-ARG-TYPE", range);
      return {
        kind: "param",
        id: hash64(anchor, "param"),
        range: this.sr(range),
        type: { kind: "signal", of: "number" },
        name: "",
        defaultValue: defArg.value ?? 0,
        ...minArg.value !== void 0 ? { min: minArg.value } : void 0,
        ...maxArg.value !== void 0 ? { max: maxArg.value } : void 0
      };
    }
    if (rawName?.k !== "str") {
      this.diag(
        "E-ARG-TYPE",
        "error",
        "`param` name must be a constant non-empty string.",
        rawName?.range ?? a0.range,
        "subtree-muted"
      );
      return this.errorNode("E-ARG-TYPE", range);
    }
    const name = rawName.value;
    if (name.trim().length === 0) {
      this.diag("E-ARG-TYPE", "error", "`param` name must be a non-empty string.", rawName.range, "subtree-muted");
      return this.errorNode("E-ARG-TYPE", range);
    }
    if (!defArg.ok || !minArg.ok || !maxArg.ok) return this.errorNode("E-ARG-TYPE", range);
    const hasExplicitDefault = defArg.value !== void 0;
    let defaultValue = defArg.value ?? 0;
    let minVal = minArg.value;
    let maxVal = maxArg.value;
    if (minVal !== void 0 && maxVal !== void 0 && !minArg.tainted && !maxArg.tainted && minVal > maxVal) {
      const r2 = args[2]?.range ?? range;
      const r3 = args[3]?.range ?? range;
      this.diag(
        "E-ARG-TYPE",
        "error",
        `\`param\` min (${String(minVal)}) must not exceed max (${String(maxVal)}).`,
        { start: r2.start, end: r3.end },
        "subtree-muted"
      );
      return this.errorNode("E-ARG-TYPE", range);
    }
    if (!this.dry && !defArg.tainted && !minArg.tainted && !maxArg.tainted) {
      const prev = this.liveParams.get(name);
      if (prev) {
        const mergedMin = prev.decl.min ?? minVal;
        const mergedMax = prev.decl.max ?? maxVal;
        const conflict = prev.hasExplicitDefault && hasExplicitDefault && prev.decl.defaultValue !== defaultValue || prev.decl.min !== void 0 && minVal !== void 0 && prev.decl.min !== minVal || prev.decl.max !== void 0 && maxVal !== void 0 && prev.decl.max !== maxVal || mergedMin !== void 0 && mergedMax !== void 0 && mergedMin > mergedMax;
        if (conflict) {
          this.diag(
            "E-NAME-DUP",
            "error",
            `Live parameter \`${name}\` was already declared with different settings.`,
            range,
            "subtree-muted"
          );
          return this.errorNode("E-NAME-DUP", range);
        }
        const mergedDefault = prev.hasExplicitDefault ? prev.decl.defaultValue : defaultValue;
        const mergedHasDefault = prev.hasExplicitDefault || hasExplicitDefault;
        const decl = {
          name,
          defaultValue: mergedDefault,
          ...mergedMin !== void 0 ? { min: mergedMin } : void 0,
          ...mergedMax !== void 0 ? { max: mergedMax } : void 0
        };
        this.liveParams.set(name, { decl, hasExplicitDefault: mergedHasDefault });
        defaultValue = mergedDefault;
        minVal = mergedMin;
        maxVal = mergedMax;
      } else {
        const decl = {
          name,
          defaultValue,
          ...minVal !== void 0 ? { min: minVal } : void 0,
          ...maxVal !== void 0 ? { max: maxVal } : void 0
        };
        this.liveParams.set(name, { decl, hasExplicitDefault });
      }
    }
    if (!defArg.tainted && !minArg.tainted && !maxArg.tainted && (minVal !== void 0 && defaultValue < minVal || maxVal !== void 0 && defaultValue > maxVal)) {
      this.diag(
        "W-RANGE",
        "warning",
        `\`param\` default value ${String(defaultValue)} is outside its min/max range.`,
        args[1]?.range ?? range,
        "none"
      );
    }
    const node = {
      kind: "param",
      id: hash64(anchor, "param", name),
      range: this.sr(range),
      type: { kind: "signal", of: "number" },
      name,
      defaultValue,
      ...minVal !== void 0 ? { min: minVal } : void 0,
      ...maxVal !== void 0 ? { max: maxVal } : void 0
    };
    return node;
  }
  // ---- long-form composition (docs/symphonic.md)
  /** Constant-argument constructors, lowered as transforms on silence like `irand` (TS-58). */
  generatorCall(entry2, name, args, range, anchor, id) {
    if (entry2.id === "bysec") return this.bysecCall(entry2, args, range, anchor, id);
    if (entry2.id === "arrange") return this.arrangeCall(args, range, anchor, id);
    if (entry2.id === "env") {
      const mode = this.resolve(args[1]);
      if (mode !== void 0 && mode !== "abstract" && mode.k === "str")
        return this.songEnv(args, mode, range, anchor, id);
    }
    if (entry2.id === "form") return this.formCall(args, range, anchor, id);
    if (entry2.id === "row") return this.rowCall(entry2, args, range, anchor, id);
    const lowered = this.lowerArgs(entry2, args, range, anchor, name);
    if (!lowered) return this.errorNode("E-ARG-TYPE", range);
    const str2 = (i) => {
      const r = this.resolve(args[i]);
      return r !== void 0 && r !== "abstract" && r.k === "str" ? r : void 0;
    };
    if (entry2.id === "env") {
      const s = str2(0);
      const r = s ? parseEnvPoints(s.value) : void 0;
      if (s && r && "error" in r) return this.grammarError(s, r.error, range);
    }
    if (entry2.id === "sieve") {
      const s = str2(0);
      const r = s ? parseSieve(s.value) : void 0;
      if (s && r && "error" in r) return this.grammarError(s, r.error, range);
    }
    if (entry2.id === "ints") {
      const s = str2(0);
      if (s && !INT_SEQUENCES.includes(s.value)) {
        this.diag(
          "W-ARG-MODE",
          "warning",
          `Unknown sequence \`${s.value}\`; use ${INT_SEQUENCES.join(", ")}. It is silent.`,
          s.range,
          "none"
        );
      }
    }
    if (entry2.id === "lsys") {
      const ax = str2(0);
      const ru = str2(1);
      const pa = ax ? parseLsysAxiom(ax.value) : void 0;
      if (ax && pa && "error" in pa) return this.grammarError(ax, pa.error, range);
      const pr = ru ? parseLsysRules(ru.value) : void 0;
      if (ru && pr && "error" in pr) return this.grammarError(ru, pr.error, range);
      const g = lowered[2];
      const gen2 = g?.kind === "const" && g.value.t === "num" ? Math.floor(toNumber(g.value.v)) : void 0;
      if (pa && !("error" in pa) && pr && !("error" in pr) && gen2 !== void 0 && lsysPlan(pa.atoms, pr.rules, Math.max(0, Math.min(MAX_LSYS_GENERATIONS, gen2))) === null) {
        this.diag(
          "E-LIMIT-GROWTH",
          "error",
          `This rewriting system grows past ${String(MAX_LSYS_LENGTH)} symbols. Use fewer generations. Track muted.`,
          range,
          "output-muted"
        );
        return this.errorNode("E-LIMIT-GROWTH", range);
      }
    }
    const type = entry2.id === "env" ? { kind: "signal", of: "number" } : { kind: "pattern", of: entry2.id === "sieve" ? "bool" : entry2.id === "lsys" ? "string" : "number" };
    const target = {
      kind: "silence",
      id: hash64(anchor, "silence"),
      range: this.sr(range),
      type: CONTROLS
    };
    return { kind: "transform", id, range: this.sr(range), type, fn: entry2.id, target, args: lowered };
  }
  /** A malformed embedded grammar, reported inside its string like mini-notation errors. */
  grammarError(s, err, range) {
    this.diag(
      "E-ARG-GRAMMAR",
      "error",
      err.message,
      { start: s.contentStart + err.range[0], end: s.contentStart + err.range[1] },
      "output-muted"
    );
    return this.errorNode("E-ARG-GRAMMAR", range);
  }
  /** `env(points, "section")` and `env(points, "song")` (P2): stretched over sections or the song. */
  songEnv(args, mode, range, anchor, id) {
    if (mode.value !== "section" && mode.value !== "song")
      return this.reject(
        "E-ARG-TYPE",
        '`env` needs a number of cycles, "section" or "song" after the points.',
        mode.range,
        range
      );
    const pts = this.resolve(args[0]);
    if (pts === void 0 || pts === "abstract" || pts.k !== "str")
      return this.reject(
        "E-ARG-TYPE",
        '`env` needs a constant string of points, as in env("0 1", "section").',
        args[0]?.range ?? range,
        range
      );
    const parsed = parseEnvPoints(pts.value);
    if ("error" in parsed) return this.grammarError(pts, parsed.error, range);
    const extra = args[2];
    if (extra) this.diag("W-ARG-EXTRA", "warning", "Extra arguments to `env` are ignored.", extra.range, "none");
    const song = this.songFor(`env(…, "${mode.value}")`, mode.range);
    if (!song) return this.errorNode("E-ARG-MISSING", range);
    const text = pts.value;
    const type = { kind: "signal", of: "number" };
    const envNode = (cycles, key, nodeId) => ({
      kind: "transform",
      id: nodeId,
      range: this.sr(range),
      type,
      fn: "env",
      target: { kind: "silence", id: hash64(anchor, "silence", key), range: this.sr(range), type: CONTROLS },
      args: [
        { kind: "const", value: { t: "str", v: text } },
        { kind: "const", value: { t: "num", v: cycles } }
      ]
    });
    if (mode.value === "song") return envNode(song.total, "song", id);
    const lens = [];
    const layout = song.sections.map((s) => {
      let i = lens.findIndex((l) => eq(l, s.len));
      if (i < 0) {
        i = lens.length;
        lens.push(s.len);
      }
      return `#${String(i)}@${s.lenText}`;
    }).join(" ");
    const parts = lens.map((l, i) => envNode(l, String(i), hash64(anchor, "env", String(i))));
    return this.songForm(id, range, anchor, parts, layout, type);
  }
  /** `form(layout, ...parts)`: the parts are kept as a stack so ids and walks stay ordinary. */
  formCall(args, range, anchor, id) {
    const raw = this.resolve(args[0]);
    if (raw === void 0 || raw === "abstract" || raw.k !== "str") {
      this.diag(
        "E-ARG-TYPE",
        "error",
        '`form` needs a constant layout string first, as in form("A@8 B@4", verse, chorus).',
        args[0]?.range ?? range,
        "subtree-muted"
      );
      return this.errorNode("E-ARG-TYPE", range);
    }
    const parsed = parseFormLayout(raw.value);
    if ("error" in parsed) return this.grammarError(raw, parsed.error, range);
    const partExprs = args.slice(1);
    const children = partExprs.map((a, i) => this.pattern(a, hash64(anchor, "form", String(i))));
    const letter = partName;
    const used = /* @__PURE__ */ new Set();
    let missing = false;
    for (const s of parsed.sections) {
      used.add(s.part);
      if (s.part < children.length) continue;
      missing = true;
      this.diag(
        "E-ARG-MISSING",
        "error",
        `Section \`${letter(s.part)}\` names part ${String(s.part + 1)}, but \`form\` has ${String(children.length)} part${children.length === 1 ? "" : "s"} after the layout.`,
        { start: raw.contentStart + s.range[0], end: raw.contentStart + s.range[0] + 1 },
        "subtree-muted"
      );
    }
    if (missing) return this.errorNode("E-ARG-MISSING", range);
    partExprs.forEach((a, i) => {
      if (!used.has(i))
        this.diag(
          "W-FORM-UNUSED",
          "warning",
          `Part \`${letter(i)}\` of \`form\` is never named in the layout, so it never plays.`,
          a.range,
          "none"
        );
    });
    this.diag(
      "I-FORM-LENGTH",
      "info",
      `This form lasts ${String(toNumber(parsed.total))} cycles and then repeats.`,
      range,
      "none"
    );
    this.formCycles = Math.max(this.formCycles, toNumber(parsed.total));
    return {
      kind: "transform",
      id,
      range: this.sr(range),
      type: CONTROLS,
      fn: "form",
      target: {
        kind: "combine",
        id: hash64(anchor, "form", "parts"),
        range: this.sr(range),
        type: CONTROLS,
        op: "stack",
        children
      },
      args: [{ kind: "const", value: { t: "str", v: raw.value } }]
    };
  }
  /** `arrange(c1, p1, c2, p2, …)`: a form with numbered parts, so parts are not limited to letters (P7). */
  arrangeCall(args, range, anchor, id) {
    if (args.length === 0 || args.length % 2 !== 0) {
      this.diag(
        "E-ARG-MISSING",
        "error",
        "`arrange` needs pairs of a cycle count and a part, as in arrange(8, verse, 4, chorus).",
        args[args.length - 1]?.range ?? range,
        "subtree-muted"
      );
      return this.errorNode("E-ARG-MISSING", range);
    }
    if (args.length / 2 > MAX_SECTIONS) {
      this.diag(
        "E-ARG-TYPE",
        "error",
        `\`arrange\` has at most ${String(MAX_SECTIONS)} parts.`,
        range,
        "subtree-muted"
      );
      return this.errorNode("E-ARG-TYPE", range);
    }
    const children = [];
    const words2 = [];
    let total = ZERO;
    let bad = false;
    for (let i = 0; i + 1 < args.length; i += 2) {
      const c = args[i];
      const p = args[i + 1];
      if (!c || !p) break;
      const v = this.fold(c);
      if (!v || !lt(ZERO, v)) {
        this.diag(
          "E-ARG-TYPE",
          "error",
          "Each cycle count of `arrange` must be a positive constant.",
          c.range,
          "subtree-muted"
        );
        bad = true;
        continue;
      }
      const k = children.length;
      children.push(this.pattern(p, hash64(anchor, "arrange", String(k))));
      words2.push(`#${String(k)}@${toString(v)}`);
      total = add(total, v);
    }
    if (bad) return this.errorNode("E-ARG-TYPE", range);
    this.diag(
      "I-FORM-LENGTH",
      "info",
      `This arrangement lasts ${String(toNumber(total))} cycles and then repeats.`,
      range,
      "none"
    );
    this.formCycles = Math.max(this.formCycles, toNumber(total));
    return this.songForm(id, range, anchor, children, words2.join(" "), CONTROLS);
  }
  /** `row(p)` plays like `n(p)`; a constant row that is not a permutation of 0–11 warns. */
  rowCall(entry2, args, range, anchor, id) {
    const a = args[0];
    const p = entry2.params[0];
    if (!a || !p) {
      this.diag(
        "E-ARG-MISSING",
        "error",
        '`row` needs pitch classes, as in row("0 11 3 4 …").',
        range,
        "subtree-muted"
      );
      return this.errorNode("E-ARG-MISSING", range);
    }
    const value = this.arg(a, p, hash64(anchor, entry2.id, "0"), entry2);
    if (!value) return this.errorNode("E-ARG-TYPE", range);
    const s = this.resolve(a);
    if (s !== void 0 && s !== "abstract" && s.k === "str") {
      const res = parseMini(s.value);
      if (res.diagnostics.length === 0) {
        const found = [];
        miniAtoms(res.ast, found);
        const pcs = found.map((x) => {
          const v = parseDecimal(x.text);
          return v ? toNumber(v) : NaN;
        });
        if (!isTwelveToneRow(pcs))
          this.diag(
            "W-ARG-ROW",
            "warning",
            "This row is not a permutation of the twelve pitch classes 0 to 11. It plays as written.",
            s.range,
            "none"
          );
      }
    }
    return { kind: "control", id, range: this.sr(range), type: CONTROLS, control: "n", target: null, value };
  }
  isForm(n, depth) {
    if (depth > 64) return false;
    if (n.kind === "transform") return n.fn === "form";
    if (n.kind === "ref" && !n.binding.startsWith("param:")) {
      const b = this.bindingExprs.get(n.binding);
      return b ? this.isForm(b, depth + 1) : false;
    }
    return false;
  }
  /** Soft checks on the long-form transforms. */
  symphonicChecks(id, args, recv, nameRange) {
    if (id === "once" && args.length > 0 && this.isForm(recv, 0))
      this.diag(
        "W-ARG-UNSUPPORTED",
        "warning",
        "`.once()` on a form plays the whole form once; the cycle count is ignored.",
        nameRange,
        "none"
      );
    const s = this.resolve(args[0]);
    if (s === void 0 || s === "abstract" || s.k !== "str") return;
    if (id === "ringing" && !RING_METHODS.includes(s.value))
      this.diag(
        "W-ARG-MODE",
        "warning",
        `Unknown ringing method \`${s.value}\`; use ${RING_METHODS.join(", ")}. The pattern plays unchanged.`,
        s.range,
        "none"
      );
    if (id === "rowform") {
      const res = parseMini(s.value);
      if (res.diagnostics.length > 0) return;
      const found = [];
      miniAtoms(res.ast, found);
      const bad = found.find((x) => parseRowForm(x.text) === null);
      if (bad)
        this.diag(
          "W-ARG-MODE",
          "warning",
          `Unknown row form \`${bad.text}\`; use P, I, R or RI and a transposition from 0 to 11, as in "I5". It plays unchanged.`,
          { start: s.contentStart + bad.range[0], end: s.contentStart + bad.range[1] },
          "none"
        );
    }
  }
  method(m, rawArgs, range, anchor) {
    const recv = this.pattern(m.object, anchor);
    if (PROTO_NAMES.has(m.name))
      return this.reject("E-LX-PROTO", `\`${m.name}\` cannot be used as a name.`, m.nameRange, range, recv);
    const def = this.functions.get(m.name);
    if (def) return this.callUser(def, { k: "node", node: recv }, recv.id, this.thunks(rawArgs), range, m.nameRange);
    const hit = this.lookupFor(m.name, rawArgs);
    if (!hit || hit.entry.form === "constructor" || hit.entry.form === "directive") {
      const u = this.unknown(m.name, m.nameRange, range);
      const suggested = this.reg.lookup(u.fixes?.[0]?.edits[0]?.text ?? "");
      if (suggested?.entry.category === "control") {
        this.diag(
          "W-REG-UNKNOWN",
          "warning",
          `${u.message} Control dropped; track plays.`,
          { start: m.nameRange.start, end: range.end },
          "none",
          u.fixes
        );
        return recv;
      }
      this.diag(
        "E-REG-UNKNOWN",
        "error",
        `${u.message} Track muted.`,
        { start: m.nameRange.start, end: range.end },
        "subtree-muted",
        u.fixes
      );
      return this.errorNode("E-REG-UNKNOWN", range, recv);
    }
    if (hit.entry.id === "apply") return this.applyCall(recv, rawArgs, range);
    if (SONG_METHODS.has(hit.entry.id)) {
      this.alias(hit, m.nameRange);
      return this.songMethod(hit.entry, recv, this.spreads(rawArgs), range, m.nameRange, `.${m.name}`);
    }
    this.alias(hit, m.nameRange);
    const args = this.spreads(rawArgs);
    const entry2 = hit.entry;
    const base = this.salted(recv.id);
    const id = hash64(base, entry2.id);
    if (entry2.category === "control") {
      const a0 = args[0];
      const p = entry2.params[0];
      if (!a0 || !p) {
        this.diag("E-ARG-MISSING", "error", `\`.${m.name}\` needs a value.`, range, "subtree-muted");
        return this.errorNode("E-ARG-MISSING", range, recv);
      }
      const value = this.arg(a0, p, hash64(base, entry2.id, "0"), entry2);
      if (!value) return this.errorNode("E-ARG-TYPE", range, recv);
      if (CONST_ONLY.has(entry2.id) && value.kind !== "const") {
        this.diag(
          "W-ARG-UNSUPPORTED",
          "warning",
          `\`.${m.name}\` takes a constant only, because each position needs its own render. The default is used.`,
          { start: m.nameRange.start, end: range.end },
          "none"
        );
        return recv;
      }
      return {
        kind: "control",
        id,
        range: this.sr(range),
        type: CONTROLS,
        control: entry2.id,
        ...hit.via !== "canonical" ? { alias: hit.typed } : void 0,
        target: recv,
        value
      };
    }
    if (entry2.category === "transform" || entry2.category === "tonal") {
      const ok = PITCH_CHECKS.get(entry2.id);
      if (ok) {
        if (this.hasControl(recv, SAMPLE_IDS) && !this.hasControl(recv, ok)) {
          return this.reject(
            "E-CAP-PITCHED",
            `\`.${m.name}\` needs pitched or numeric events; this track plays samples. Track muted.`,
            m.nameRange,
            range,
            recv
          );
        }
      }
      if (entry2.id === "scale" && args[0] === void 0) {
        this.diag("E-ARG-SCALE", "error", 'Unknown scale. Use a form like "D:minor".', range, "subtree-muted");
        return this.errorNode("E-ARG-SCALE", range, recv);
      }
      const lowered = this.lowerArgs(entry2, args, range, base, `.${m.name}`);
      if (!lowered) return this.errorNode("E-ARG-TYPE", range, recv);
      this.symphonicChecks(entry2.id, args, recv, m.nameRange);
      const song = this.song;
      if (entry2.id === "once" && lowered.length === 0 && song && !this.isForm(recv, 0))
        lowered.push({ kind: "const", value: { t: "num", v: song.total } });
      if (entry2.id === "label") return recv;
      return {
        kind: "transform",
        id,
        range: this.sr(range),
        type: recv.type,
        fn: entry2.id,
        target: recv,
        args: lowered
      };
    }
    this.diag("E-NOT-YET", "error", `\`.${m.name}\` is not supported as a method yet.`, m.nameRange, "subtree-muted");
    return this.errorNode("E-NOT-YET", range, recv);
  }
  /**
   * Looks up a typed name. `ring` names both the vocal control and the change-ringing transform;
   * the transform is chosen only when the first argument is a string, as in `.ring("plainhunt", 4)`.
   */
  lookupFor(name, args) {
    const hit = this.reg.lookup(name);
    if (hit?.entry.id !== "ringing") return hit;
    const a0 = this.resolve(args[0]);
    if (a0 !== void 0 && a0 !== "abstract" && a0.k === "str") return hit;
    const control2 = this.reg.get("ring");
    return control2 ? { entry: control2, via: "canonical", typed: name } : hit;
  }
  lowerArgs(entry2, list, range, base, typed) {
    const out = [];
    for (const [i, p] of entry2.params.entries()) {
      const e = list[i];
      const anchor = hash64(base, entry2.id, String(i));
      if (!e) {
        if (p.optional === true) continue;
        this.diag("E-ARG-MISSING", "error", `\`${typed}\` needs \`${p.name}\`.`, range, "subtree-muted");
        return null;
      }
      const a = p.type === "function" ? this.fnArg(e, anchor) : this.arg(e, p, anchor, entry2);
      if (!a) return null;
      out.push(a);
    }
    const extra = list[entry2.params.length];
    if (extra) this.diag("W-ARG-EXTRA", "warning", `Extra arguments to \`${typed}\` are ignored.`, extra.range, "none");
    return out;
  }
  alias(hit, range) {
    if (hit.via === "compat") {
      this.diag(
        "I-REG-ALIAS",
        "info",
        `\`${hit.typed}\` is read as \`${hit.entry.names[0] ?? hit.entry.id}\`. Track plays.`,
        range,
        "none"
      );
    }
  }
  arg(e, p, anchor, entry2) {
    if (e.k === "ident") {
      const s = this.lookup(e.name);
      if (s?.k === "arg") {
        const { expr, ctx } = s;
        return this.inCtx(ctx, () => this.arg(expr, p, anchor, entry2));
      }
      if (s?.k === "abstract") {
        if (p.patternable) return { kind: "pattern", node: this.substPattern(s, e, anchor) };
        s.used.n++;
        return { kind: "const", value: { t: "num", v: PLACEHOLDER } };
      }
    }
    if (entry2.id === "scale") return this.scaleArg(e, anchor);
    this.resetTaint();
    const v = this.fold(e);
    if (v) {
      if (p.range && !this.taint) {
        const x = toNumber(v);
        if (x < p.range[0] || x > p.range[1]) {
          this.diag(
            "W-RANGE",
            "warning",
            `\`${entry2.names[0] ?? entry2.id}\` value ${String(x)} is outside ${String(p.range[0])}–${String(p.range[1])}; playback clamps it.`,
            e.range,
            "none"
          );
        }
      }
      return { kind: "const", value: { t: "num", v } };
    }
    if (e.k === "str") {
      if (!p.patternable) {
        if (p.type === "number") {
          this.diag("E-ARG-TYPE", "error", `\`${p.name}\` must be a constant number.`, e.range, "subtree-muted");
          return null;
        }
        return { kind: "const", value: { t: "str", v: e.value } };
      }
      const kind = p.type === "note" || p.type === "sample" || p.type === "number" || p.type === "string" ? p.type : "string";
      return { kind: "pattern", node: this.mini(e, kind, hash64(anchor, "mini")) };
    }
    if (e.k === "bool") return { kind: "const", value: { t: "bool", v: e.value } };
    if (!p.patternable) {
      this.diag("E-ARG-TYPE", "error", `\`${p.name}\` must be a constant.`, e.range, "subtree-muted");
      return null;
    }
    if (e.k === "lambda") {
      this.diag("E-ARG-TYPE", "error", `\`${p.name}\` is not a function argument.`, e.range, "subtree-muted");
      return null;
    }
    return { kind: "pattern", node: this.pattern(e, anchor) };
  }
  /** The argument of `.scale`: a constant scale, or a pattern of them (P2). */
  scaleArg(e, anchor) {
    const bad = (r) => {
      this.diag(
        "E-ARG-SCALE",
        "error",
        'Unknown scale. Use a form like "D:minor", or a pattern of them such as "<D:minor F:major>" (write C:whole-tone with a hyphen inside a pattern).',
        r,
        "subtree-muted"
      );
      return null;
    };
    if (e.k === "str") {
      if (parseScale(e.value)) return { kind: "const", value: { t: "str", v: e.value } };
      const node2 = this.mini(e, "string", hash64(anchor, "mini"));
      if (node2.kind !== "mini") return null;
      const found = [];
      miniAtoms(node2.ast, found);
      const wrong = found.find((x) => !parseScale(x.text));
      if (wrong) return bad({ start: e.contentStart + wrong.range[0], end: e.contentStart + wrong.range[1] });
      if (found.length === 0) return bad(e.range);
      return { kind: "pattern", node: node2 };
    }
    const node = this.pattern(e, anchor);
    const vals = [];
    this.scaleValues(node, vals, 0);
    if (vals.some((v) => v !== "" && !parseScale(v))) return bad(e.range);
    return { kind: "pattern", node };
  }
  /** Constant values a scale pattern can take; `#` stands for anything that is not a string. */
  scaleValues(n, out, depth) {
    if (depth > 64) return;
    switch (n.kind) {
      case "pure":
        out.push(n.value.t === "str" ? n.value.v : "#");
        return;
      case "mini": {
        const found = [];
        miniAtoms(n.ast, found);
        for (const x of found) out.push(x.text);
        return;
      }
      case "combine":
        for (const c of n.children) this.scaleValues(c, out, depth + 1);
        return;
      case "transform":
        this.scaleValues(n.target, out, depth + 1);
        return;
      case "control":
      case "signal":
      case "param":
        out.push("#");
        return;
      case "ref": {
        if (n.binding.startsWith("param:")) return;
        const b = this.bindingExprs.get(n.binding);
        if (b) this.scaleValues(b, out, depth + 1);
        return;
      }
      default:
        return;
    }
  }
  /**
   * Lowers a function argument: a registered transform, a partial application, a user function
   * (TS-48) or a restricted lambda.
   */
  fnArg(e, anchor) {
    if (e.k === "ident") {
      const s = this.lookup(e.name);
      if (s?.k === "arg") {
        const { expr, ctx } = s;
        return this.inCtx(ctx, () => this.fnArg(expr, anchor));
      }
      if (s?.k === "abstract") {
        s.used.n++;
        return DUMMY_FN;
      }
      if (s) {
        this.diag("E-ARG-FUNCTION", "error", `\`${e.name}\` is a pattern, not a function.`, e.range, "subtree-muted");
        return null;
      }
      const def = this.functions.get(e.name);
      if (def) return this.userFnValue(def, [], anchor, e.range, e.range);
    }
    if (e.k === "call" && e.callee.k === "ident") {
      const name = e.callee.name;
      const s = this.lookup(name);
      if (s) {
        if (s.k === "abstract") s.used.n++;
        this.diag(
          "E-LX-CALL",
          "error",
          `\`${name}\` is a parameter, not a function. Use \`.apply(${name})\` to call a function argument.`,
          e.callee.range,
          "subtree-muted"
        );
        return null;
      }
      const def = this.functions.get(name);
      if (def) return this.userFnValue(def, this.thunks(e.args), anchor, e.range, e.callee.range);
    }
    const transformRef = (name, nameRange, args, range) => {
      const hit = this.reg.lookup(name);
      if (!hit || hit.entry.category !== "transform" && hit.entry.category !== "tonal" || hit.entry.id === "apply") {
        this.diag("E-ARG-FUNCTION", "error", `\`${name}\` is not a known transform.`, nameRange, "subtree-muted");
        return null;
      }
      if (SONG_METHODS.has(hit.entry.id)) {
        this.diag(
          "E-ARG-FUNCTION",
          "error",
          `\`${name}\` cannot be passed as a function; write it as a lambda, as in \`x => x.${name}(…)\`.`,
          nameRange,
          "subtree-muted"
        );
        return null;
      }
      this.alias(hit, nameRange);
      const lowered = this.lowerArgs(hit.entry, this.spreads(args), range, anchor, name);
      return lowered ? { kind: "function", fn: { kind: "ref", fn: hit.entry.id, args: lowered } } : null;
    };
    if (e.k === "ident") return transformRef(e.name, e.range, [], e.range);
    if (e.k === "call" && e.callee.k === "ident") return transformRef(e.callee.name, e.callee.range, e.args, e.range);
    if (e.k === "lambda") {
      const param = e.param;
      const root = rootOf(e.body);
      const startsFromParam = root.k === "ident" && root.name === param;
      const registryCall = e.body.k === "call" && e.body.callee.k === "ident" && root.k === "ident" && !HOST_NAMES.has(root.name) && (this.reg.lookup(root.name) !== void 0 || this.functions.has(root.name));
      const oneParam = e.params.length === 1 && e.params[0]?.default === void 0;
      if (param === null || !oneParam || PROTO_NAMES.has(param) || !(startsFromParam || registryCall)) {
        this.diag(
          "E-LX-LAMBDA",
          "error",
          "A function must take one parameter and transform it, as in `x => x.fast(2)`.",
          e.range,
          "subtree-muted"
        );
        return null;
      }
      const id = this.freshParam(param);
      const scope = new Map(this.ctx.scope);
      scope.set(param, { k: "param", id });
      this.irParams.push(id);
      try {
        const body = this.inCtx({ ...this.ctx, scope }, () => this.pattern(e.body, hash64(anchor, "lambda")));
        return { kind: "function", fn: { kind: "lambda", param: id, body } };
      } finally {
        this.irParams.pop();
      }
    }
    this.diag(
      "E-ARG-FUNCTION",
      "error",
      "Expected a function such as `rev` or `x => x.fast(2)`.",
      e.range,
      "subtree-muted"
    );
    return null;
  }
}
function isBenign(d) {
  return d.severity === "info" || d.severity === "warning" && d.effect === "none";
}
function repairPayload(result, opts2) {
  const lines = new LineIndex(result.tree.source);
  const shown = result.diagnostics.filter(
    (d) => opts2?.includeBenign === true || !isBenign(d) || opts2?.show?.includes(d.id) === true
  );
  const hidden = result.diagnostics.length - shown.length;
  const note = hidden > 0 ? ` (${String(hidden)} cosmetic note${hidden === 1 ? "" : "s"} not shown)` : "";
  if (shown.length === 0) return `tartlet: no issues to fix${note}`;
  const primary = shown.filter((d) => d.id !== "E-NAME-ERRORED");
  const listed = primary.length > 0 ? primary : shown;
  const knockOn = shown.length - listed.length;
  const out = [`tartlet: ${String(listed.length)} issue${listed.length === 1 ? "" : "s"} to fix${note}`];
  for (const d of listed) {
    const line = d.range.start.line;
    const where = d.output !== void 0 ? `track "${d.output}", ` : d.definition !== void 0 ? `function "${d.definition}", ` : "";
    out.push(
      `  ${d.id}  ${where}line ${String(line + 1)}:`,
      `      ${lines.lineText(line).trim()}`,
      `    ${d.message}`
    );
  }
  if (knockOn > 0) {
    out.push(
      `  ${String(knockOn)} more track${knockOn === 1 ? " is" : "s are"} muted only because ${knockOn === 1 ? "it uses" : "they use"} a definition listed above.`
    );
  }
  const ls = [...new Set(listed.map((d) => d.range.start.line + 1))];
  const plural = ls.length !== 1;
  const defs = listed.filter((d) => d.definition !== void 0).length;
  const target = defs === listed.length ? plural ? "definitions on lines" : "definition on line" : defs === 0 ? plural ? "tracks on lines" : "track on line" : plural ? "lines" : "line";
  const rest2 = defs === 0 ? "tracks" : "lines";
  out.push(`  Rewrite ONLY the ${target} ${ls.join(", ")}; keep all other ${rest2} unchanged.`);
  return out.join("\n");
}
class BudgetExceeded extends Error {
  constructor(which) {
    super(`query budget exceeded: ${which}`);
    this.which = which;
  }
}
const NO_PROV = Object.freeze([]);
const MAX_PLY = 1024;
const FALSY = /* @__PURE__ */ new Set(["0", "~", "f", "false", ""]);
function pattern(query) {
  return { query };
}
function tick(st) {
  if (--st.budget.steps < 0) throw new BudgetExceeded("steps");
}
function at(st, s) {
  return { ...st, span: s };
}
function truthy(v) {
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0;
  if (typeof v === "string") return !FALSY.has(v);
  if (isRational(v)) return !isZero(v);
  return v !== null && v !== void 0;
}
function mapEventTime(ev, f) {
  return {
    whole: ev.whole ? mapSpan(ev.whole, f) : null,
    part: mapSpan(ev.part, f),
    value: ev.value,
    provenance: ev.provenance
  };
}
function silence() {
  return pattern(() => []);
}
function pure(value, provenance = NO_PROV) {
  return pattern((st) => {
    tick(st);
    return spanCycles(st.span).map((part) => {
      const c = floor(part.begin);
      return { whole: { begin: c, end: add(c, ONE) }, part, value, provenance: st.provenance ? provenance : NO_PROV };
    });
  });
}
function signal(f) {
  return pattern((st) => {
    tick(st);
    return lt(st.span.begin, st.span.end) ? [{ whole: null, part: st.span, value: f(st.span.begin, st), provenance: NO_PROV }] : [];
  });
}
function fmap(pat, f) {
  return pattern((st) => pat.query(st).map((ev) => ({ ...ev, value: f(ev.value) })));
}
function stack(pats) {
  return pattern((st) => {
    tick(st);
    return pats.flatMap((p) => p.query(st));
  });
}
function compress(pat, b, e) {
  if (lte(e, b)) return silence();
  const w = sub(e, b);
  return pattern((st) => {
    tick(st);
    const out = [];
    for (const piece of spanCycles(st.span)) {
      const c = floor(piece.begin);
      const start = add(c, b);
      const win = sect(piece, { begin: start, end: add(c, e) });
      if (!win) continue;
      const toInner = (t) => add(c, div(sub(t, start), w));
      const toOuter = (t) => add(start, mul(sub(t, c), w));
      for (const ev of pat.query(at(st, mapSpan(win, toInner)))) out.push(mapEventTime(ev, toOuter));
    }
    return out;
  });
}
function timecat(parts) {
  const total = parts.reduce((acc, [, w]) => add(acc, w), ZERO);
  if (lte(total, ZERO)) return silence();
  let pos = ZERO;
  const layers = [];
  for (const [p, w] of parts) {
    const b = div(pos, total);
    pos = add(pos, w);
    layers.push(compress(p, b, div(pos, total)));
  }
  return stack(layers);
}
function fastcat(pats) {
  return timecat(pats.map((p) => [p, ONE]));
}
function slowcat(pats) {
  const n = pats.length;
  if (n === 0) return silence();
  const nR = rat(n);
  return pattern((st) => {
    tick(st);
    const out = [];
    for (const piece of spanCycles(st.span)) {
      const c = floor(piece.begin);
      const k = floor(div(c, nR));
      const idx = toNumber(sub(c, mul(k, nR)));
      const child = pats[idx];
      if (!child) continue;
      const offset = sub(c, k);
      for (const ev of child.query(
        at(
          st,
          mapSpan(piece, (t) => sub(t, offset))
        )
      )) {
        out.push(mapEventTime(ev, (t) => add(t, offset)));
      }
    }
    return out;
  });
}
function chooseCycle(pats, salt) {
  const n = pats.length;
  if (n === 0) return silence();
  return pattern((st) => {
    tick(st);
    const out = [];
    for (const piece of spanCycles(st.span)) {
      const c = floor(piece.begin);
      const idx = Math.min(n - 1, Math.floor(draw(st.seed, salt, toString(c)) * n));
      const child = pats[idx];
      if (child) for (const ev of child.query(at(st, piece))) out.push(ev);
    }
    return out;
  });
}
function fast(factor, pat) {
  if (lte(factor, ZERO)) return silence();
  if (eq(factor, ONE)) return pat;
  return pattern((st) => {
    tick(st);
    return pat.query(
      at(
        st,
        mapSpan(st.span, (t) => mul(t, factor))
      )
    ).map((ev) => mapEventTime(ev, (t) => div(t, factor)));
  });
}
function slow(factor, pat) {
  return lte(factor, ZERO) ? silence() : fast(div(ONE, factor), pat);
}
function late(t, pat) {
  if (isZero(t)) return pat;
  return pattern((st) => {
    tick(st);
    return pat.query(
      at(
        st,
        mapSpan(st.span, (x) => sub(x, t))
      )
    ).map((ev) => mapEventTime(ev, (x) => add(x, t)));
  });
}
function early(t, pat) {
  return late(neg(t), pat);
}
function rev(pat) {
  return pattern((st) => {
    tick(st);
    const out = [];
    for (const piece of spanCycles(st.span)) {
      const c = floor(piece.begin);
      const mirror = add(c, add(c, ONE));
      const refl = (s) => ({ begin: sub(mirror, s.end), end: sub(mirror, s.begin) });
      for (const ev of pat.query(at(st, refl(piece)))) {
        out.push({
          whole: ev.whole ? refl(ev.whole) : null,
          part: refl(ev.part),
          value: ev.value,
          provenance: ev.provenance
        });
      }
    }
    return out;
  });
}
function every(n, f, pat) {
  if (!(n >= 1)) return pat;
  const alt = f(pat);
  return pattern((st) => {
    tick(st);
    const out = [];
    for (const piece of spanCycles(st.span)) {
      const c = toNumber(floor(piece.begin));
      const p = (c % n + n) % n === 0 ? alt : pat;
      for (const ev of p.query(at(st, piece))) out.push(ev);
    }
    return out;
  });
}
function iter(n, pat, back = false) {
  if (!Number.isInteger(n) || n <= 1 || n > MAX_PLY) return pat;
  const nR = rat(n);
  return pattern((st) => {
    tick(st);
    const out = [];
    for (const piece of spanCycles(st.span)) {
      const c = toNumber(floor(piece.begin));
      const i = (c % n + n) % n;
      const s = div(rat(i), nR);
      const shift = back ? neg(s) : s;
      if (isZero(shift)) {
        for (const ev of pat.query(at(st, piece))) out.push(ev);
        continue;
      }
      for (const ev of pat.query(
        at(
          st,
          mapSpan(piece, (t) => add(t, shift))
        )
      )) {
        out.push(mapEventTime(ev, (t) => sub(t, shift)));
      }
    }
    return out;
  });
}
function palindrome(pat) {
  const backwards = rev(pat);
  return pattern((st) => {
    tick(st);
    const out = [];
    for (const piece of spanCycles(st.span)) {
      const c = toNumber(floor(piece.begin));
      const p = (c % 2 + 2) % 2 === 1 ? backwards : pat;
      for (const ev of p.query(at(st, piece))) out.push(ev);
    }
    return out;
  });
}
function ply(factor, pat) {
  const n = Math.floor(toNumber(factor));
  if (n <= 0 || n > MAX_PLY) return silence();
  if (n === 1) return pat;
  const nR = rat(n);
  return pattern((st) => {
    tick(st);
    const out = [];
    for (const ev of pat.query(st)) {
      if (!ev.whole) {
        out.push(ev);
        continue;
      }
      const w = ev.whole;
      const step = div(sub(w.end, w.begin), nR);
      for (let i = 0; i < n; i++) {
        const b = add(w.begin, mul(step, rat(i)));
        const piece = { begin: b, end: add(b, step) };
        const part = sect(piece, ev.part);
        if (part) out.push({ ...ev, whole: piece, part });
      }
    }
    return out;
  });
}
function degradeBy(amount, pat, salt = "", invert = false) {
  if (amount <= 0) return invert ? silence() : pat;
  return pattern(
    (st) => pat.query(st).filter((ev) => {
      const b = (ev.whole ?? ev.part).begin;
      const kept = draw(st.seed, salt, toString(floor(b)), toString(b), "0") >= amount;
      return invert ? !kept : kept;
    })
  );
}
function withSeed(seed, pat) {
  return pattern((st) => pat.query({ ...st, seed }));
}
function arrangeSections(sections, once = false) {
  const total = sections.reduce((acc, s) => add(acc, s.len), ZERO);
  if (sections.length === 0 || lte(total, ZERO)) return silence();
  return pattern((st) => {
    tick(st);
    const out = [];
    const { begin, end } = st.span;
    if (!lt(begin, end)) return out;
    let k = once ? ZERO : floor(div(begin, total));
    for (; ; ) {
      const offset = mul(k, total);
      if (!lt(offset, end)) break;
      tick(st);
      for (const s of sections) {
        const s0 = add(offset, s.start);
        const window = { begin: s0, end: add(s0, s.len) };
        const w = sect(st.span, window);
        if (!w) continue;
        for (const ev of s.pat.query(
          at(
            st,
            mapSpan(w, (t) => sub(t, s0))
          )
        )) {
          const moved = mapEventTime(ev, (t) => add(t, s0));
          const whole = moved.whole ? sect(moved.whole, window) : null;
          if (moved.whole && !whole) continue;
          out.push({ ...moved, whole });
        }
      }
      if (once) break;
      k = add(k, ONE);
    }
    return out;
  });
}
function clipTime(pat, from, until) {
  return pattern((st) => {
    const b = from !== null && lt(st.span.begin, from) ? from : st.span.begin;
    const e = until !== null && lt(until, st.span.end) ? until : st.span.end;
    if (!lt(b, e)) return [];
    const out = [];
    for (const ev of pat.query(at(st, { begin: b, end: e }))) {
      if (!ev.whole) {
        out.push(ev);
        continue;
      }
      const whole = sect(ev.whole, { begin: from ?? ev.whole.begin, end: until ?? ev.whole.end });
      if (whole) out.push({ ...ev, whole });
    }
    return out;
  });
}
function grid(step, f) {
  if (lte(step, ZERO)) return silence();
  return pattern((st) => {
    tick(st);
    const out = [];
    for (let j = floor(div(st.span.begin, step)); ; j = add(j, ONE)) {
      const b = mul(j, step);
      if (!lt(b, st.span.end)) break;
      tick(st);
      const whole = { begin: b, end: add(b, step) };
      const part = sect(whole, st.span);
      if (!part) continue;
      const value = f(toNumber(j));
      if (value === void 0) continue;
      out.push({ whole, part, value, provenance: NO_PROV });
    }
    return out;
  });
}
function perCycle(f) {
  return pattern((st) => {
    tick(st);
    const out = [];
    for (const piece of spanCycles(st.span)) {
      const c = toNumber(floor(piece.begin));
      for (const ev of f(c).query(at(st, piece))) out.push(ev);
    }
    return out;
  });
}
function phaseShift(step, pat) {
  if (isZero(step)) return pat;
  return pattern((st) => {
    tick(st);
    const out = [];
    for (const piece of spanCycles(st.span)) {
      const prod = mul(floor(piece.begin), step);
      const shift = sub(prod, floor(prod));
      if (isZero(shift)) {
        for (const ev of pat.query(at(st, piece))) out.push(ev);
        continue;
      }
      for (const ev of pat.query(
        at(
          st,
          mapSpan(piece, (t) => sub(t, shift))
        )
      )) {
        out.push(mapEventTime(ev, (t) => add(t, shift)));
      }
    }
    return out;
  });
}
function withOnset(pat, f) {
  return pattern((st) => pat.query(st).map((ev) => ({ ...ev, value: f(ev.value, (ev.whole ?? ev.part).begin) })));
}
function retrograde(w, pat) {
  if (lte(w, ZERO)) return pat;
  if (eq(w, ONE)) return rev(pat);
  return pattern((st) => {
    tick(st);
    const out = [];
    let b = st.span.begin;
    while (lt(b, st.span.end)) {
      tick(st);
      const s0 = mul(floor(div(b, w)), w);
      const e = min(add(s0, w), st.span.end);
      const mirror = add(add(s0, s0), w);
      const refl = (s) => ({ begin: sub(mirror, s.end), end: sub(mirror, s.begin) });
      for (const ev of pat.query(at(st, refl({ begin: b, end: e })))) {
        out.push({ ...ev, whole: ev.whole ? refl(ev.whole) : null, part: refl(ev.part) });
      }
      b = e;
    }
    return out;
  });
}
function cyclePos(t) {
  return sub(t, floor(t));
}
function filterOnsets(pat, keep) {
  return pattern((st) => pat.query(st).filter((ev) => keep((ev.whole ?? ev.part).begin)));
}
function within(b, e, f, pat) {
  if (!lt(b, e)) return pat;
  const inside = (t) => {
    const x = cyclePos(t);
    return lte(b, x) && lt(x, e);
  };
  return stack([filterOnsets(f(pat), inside), filterOnsets(pat, (t) => !inside(t))]);
}
function chunk(n, f, pat, back = false) {
  if (!Number.isInteger(n) || n < 1 || n > MAX_PLY) return pat;
  const nR = rat(n);
  const inside = (t) => {
    const c = floor(t);
    const k = toNumber(c);
    const i = (k % n + n) % n;
    const slot = back ? (n - i) % n : i;
    return toNumber(floor(mul(sub(t, c), nR))) === slot;
  };
  return stack([filterOnsets(f(pat), inside), filterOnsets(pat, (t) => !inside(t))]);
}
function whenCycle(pred, f, pat) {
  const alt = f(pat);
  return pattern((st) => {
    tick(st);
    const out = [];
    for (const piece of spanCycles(st.span)) {
      const p = pred(floor(piece.begin), st) ? alt : pat;
      for (const ev of p.query(at(st, piece))) out.push(ev);
    }
    return out;
  });
}
function lastOf(n, f, pat) {
  if (!(n >= 1)) return pat;
  return whenCycle(
    (c) => {
      const k = toNumber(c);
      return (k % n + n) % n === n - 1;
    },
    f,
    pat
  );
}
function brak(pat) {
  return whenCycle(
    (c) => {
      const k = toNumber(c);
      return (k % 2 + 2) % 2 === 1;
    },
    (p) => late(rat(1, 4), compress(p, ZERO, rat(1, 2))),
    pat
  );
}
function someCyclesBy(amount, f, pat, salt) {
  if (amount <= 0) return pat;
  return whenCycle((c, st) => draw(st.seed, salt, toString(c)) < amount, f, pat);
}
function zoom(b, e, pat) {
  if (!lt(b, e)) return silence();
  const w = sub(e, b);
  if (isZero(b) && eq(w, ONE)) return pat;
  return pattern((st) => {
    tick(st);
    const out = [];
    for (const piece of spanCycles(st.span)) {
      const c = floor(piece.begin);
      const toInner = (t) => add(add(c, b), mul(sub(t, c), w));
      const toOuter = (t) => add(c, div(sub(sub(t, c), b), w));
      for (const ev of pat.query(at(st, mapSpan(piece, toInner)))) out.push(mapEventTime(ev, toOuter));
    }
    return out;
  });
}
function linger(f, pat) {
  if (lte(f, ZERO) || gte(f, ONE)) return pat;
  if (lt(mul(f, rat(MAX_PLY)), ONE)) return silence();
  return pattern((st) => {
    tick(st);
    const out = [];
    for (const piece of spanCycles(st.span)) {
      const c = floor(piece.begin);
      const next = add(c, ONE);
      for (let k = 0; ; k++) {
        const shift = mul(f, rat(k));
        const start = add(c, shift);
        if (!lt(start, piece.end)) break;
        const win = sect(piece, { begin: start, end: min(add(start, f), next) });
        if (!win) continue;
        for (const ev of pat.query(
          at(
            st,
            mapSpan(win, (t) => sub(t, shift))
          )
        )) {
          out.push(mapEventTime(ev, (t) => add(t, shift)));
        }
      }
    }
    return out;
  });
}
function segment(n, pat) {
  if (!Number.isInteger(n) || n < 1 || n > MAX_PLY) return pat;
  return appLeft(fast(rat(n), pure(true)), pat, (_g, v) => v);
}
function pressBy(r, pat) {
  if (lte(r, ZERO)) return pat;
  if (gte(r, ONE)) return silence();
  return pattern((st) => {
    tick(st);
    const out = [];
    for (const ev of pat.query(st)) {
      if (!ev.whole) {
        out.push(ev);
        continue;
      }
      const w = ev.whole;
      const whole = { begin: add(w.begin, mul(r, sub(w.end, w.begin))), end: w.end };
      const part = sect(whole, ev.part);
      if (part) out.push({ ...ev, whole, part });
    }
    return out;
  });
}
function swingBy(amount, n, pat) {
  if (!Number.isInteger(n) || n < 1 || n > MAX_PLY || isZero(amount)) return pat;
  const nR = rat(n);
  const half = rat(1, 2);
  const second = (t) => !lt(cyclePos(t), half);
  const inner = slow(nR, pat);
  return fast(nR, stack([late(amount, filterOnsets(inner, second)), filterOnsets(inner, (t) => !second(t))]));
}
function shuffle(n, pat, salt, replace = false) {
  if (!Number.isInteger(n) || n <= 1 || n > MAX_PLY) return pat;
  const order = (seed, cs) => {
    if (replace) {
      return Array.from({ length: n }, (_, j) => Math.min(n - 1, Math.floor(draw(seed, salt, cs, String(j)) * n)));
    }
    const out = Array.from({ length: n }, (_, j) => j);
    for (let k = n - 1; k > 0; k--) {
      const r = Math.min(k, Math.floor(draw(seed, salt, cs, "p", String(k)) * (k + 1)));
      const tmp = out[k] ?? k;
      out[k] = out[r] ?? r;
      out[r] = tmp;
    }
    return out;
  };
  return reorder(n, (st, c) => order(st.seed, toString(c)), pat);
}
function reorder(n, order, pat) {
  if (!Number.isInteger(n) || n < 1 || n > MAX_PLY) return pat;
  const nR = rat(n);
  return pattern((st) => {
    tick(st);
    const res = [];
    for (const piece of spanCycles(st.span)) {
      const c = floor(piece.begin);
      const ord = order(st, c);
      for (let j = 0; j < n; j++) {
        const win = sect(piece, { begin: add(c, div(rat(j), nR)), end: add(c, div(rat(j + 1), nR)) });
        if (!win) continue;
        const shift = div(rat((ord[j] ?? j) - j), nR);
        for (const ev of pat.query(
          at(
            st,
            mapSpan(win, (t) => add(t, shift))
          )
        )) {
          res.push(mapEventTime(ev, (t) => sub(t, shift)));
        }
      }
    }
    return res;
  });
}
function sampleOnset(recv, arg, f) {
  return pattern((st) => {
    tick(st);
    return recv.query(st).map((r) => {
      const span2 = r.whole ?? r.part;
      let hit;
      for (const x of arg.query(at(st, span2))) {
        if (lte(x.part.begin, span2.begin) && lt(span2.begin, x.part.end)) {
          hit = x.value;
          break;
        }
      }
      return { whole: r.whole, part: r.part, value: f(r.value, hit), provenance: r.provenance };
    });
  });
}
function bindWindow(arg, f) {
  return pattern((st) => {
    tick(st);
    const out = [];
    for (const a of arg.query(st)) for (const ev of f(a.value).query(at(st, a.part))) out.push(ev);
    return out;
  });
}
function appLeft(recv, arg, f, keep) {
  return pattern((st) => {
    tick(st);
    const out = [];
    for (const r of recv.query(st)) {
      for (const x of arg.query(at(st, r.whole ?? r.part))) {
        if (keep && !keep(x.value)) continue;
        const part = sect(r.part, x.part);
        if (!part) continue;
        out.push({
          whole: r.whole,
          part,
          value: f(r.value, x.value),
          provenance: st.provenance ? [...r.provenance, ...x.provenance] : NO_PROV
        });
      }
    }
    return out;
  });
}
function appRight(recv, arg, f, keep) {
  return pattern((st) => {
    tick(st);
    const out = [];
    for (const x of arg.query(st)) {
      if (keep && !keep(x.value)) continue;
      for (const r of recv.query(at(st, x.whole ?? x.part))) {
        const part = sect(x.part, r.part);
        if (!part) continue;
        out.push({
          whole: x.whole,
          part,
          value: f(r.value, x.value),
          provenance: st.provenance ? [...r.provenance, ...x.provenance] : NO_PROV
        });
      }
    }
    return out;
  });
}
const LIMIT = rat(MAX_STEP_MULTIPLIER);
const numberLeaf = (a) => {
  const v = parseDecimal(a.text);
  return v ? pure(v) : silence();
};
const intOf = (r) => Math.floor(toNumber(r));
function bjorklund(k, n) {
  if (n <= 0) return [];
  if (k <= 0) return Array.from({ length: n }, () => false);
  if (k >= n) return Array.from({ length: n }, () => true);
  let a = Array.from({ length: k }, () => [true]);
  let b = Array.from({ length: n - k }, () => [false]);
  while (b.length > 1) {
    const m = Math.min(a.length, b.length);
    const joined = [];
    for (let i = 0; i < m; i++) joined.push([...a[i] ?? [], ...b[i] ?? []]);
    const rest2 = a.length > m ? a.slice(m) : b.slice(m);
    a = joined;
    b = rest2;
  }
  return [...a.flat(), ...b.flat()];
}
function euclid(p, k, n, rot) {
  if (n <= 0 || n > MAX_STEP_MULTIPLIER) return silence();
  const bits = bjorklund(k, n);
  const r = (rot % n + n) % n;
  const rotated = bits.slice(r).concat(bits.slice(0, r));
  return fastcat(rotated.map((on) => on ? p : silence()));
}
function stepCount(a) {
  if (a.t !== "seq") return ONE;
  return a.steps.reduce((acc, s) => add(acc, mul(s.weight, rat(s.replicate))), ZERO);
}
function applyOp(p, op, salt) {
  switch (op.op) {
    case "fast":
    case "slow": {
      const factor = compileMini(op.by, numberLeaf, salt);
      return bindWindow(factor, (r) => isZero(r) ? silence() : fast(op.op === "fast" ? r : div(ONE, r), p));
    }
    case "degrade":
      return degradeBy(op.amount ?? 0.5, p, `${salt}?${String(op.at ?? 0)}`);
    case "euclid": {
      const kP = compileMini(op.k, numberLeaf, salt);
      const nP = compileMini(op.n, numberLeaf, salt);
      const rP = op.rot ? compileMini(op.rot, numberLeaf, salt) : pure(ZERO);
      return bindWindow(
        kP,
        (k) => bindWindow(nP, (n) => bindWindow(rP, (r) => euclid(p, intOf(k), intOf(n), intOf(r))))
      );
    }
  }
}
function compileMini(ast, leaf, salt = "") {
  const rec = (a) => compileMini(a, leaf, salt);
  switch (ast.t) {
    case "atom":
      return leaf(ast);
    case "rest":
      return silence();
    case "stack":
      return stack(ast.layers.map(rec));
    case "alt":
      return slowcat(ast.items.map(rec));
    case "choice":
      return chooseCycle(ast.items.map(rec), `${salt}|${String(ast.at ?? 0)}`);
    case "poly": {
      const counts = ast.layers.map(stepCount);
      const layers = ast.layers.map(rec);
      const steps = ast.steps ? compileMini(ast.steps, numberLeaf, salt) : pure(counts[0] ?? ONE);
      return bindWindow(steps, (s) => {
        if (isZero(s) || gt(s, LIMIT)) return silence();
        return stack(
          layers.map((p, i) => {
            const c = counts[i] ?? ONE;
            return isZero(c) ? silence() : fast(div(s, c), p);
          })
        );
      });
    }
    case "seq": {
      const parts = [];
      for (const step of ast.steps) {
        const p = step.ops.reduce((acc, op) => applyOp(acc, op, salt), rec(step.body));
        for (let r = 0; r < step.replicate; r++) parts.push([p, step.weight]);
      }
      if (parts.length === 1 && parts[0]) return parts[0][0];
      return timecat(parts);
    }
  }
}
const NO_ENV = /* @__PURE__ */ new Map();
const NO_PARAMS = [];
const EMPTY_CONTROLS = /* @__PURE__ */ new Map();
const NONE = [];
const TAU = 2 * Math.PI;
const frac = (t) => toNumber(sub(t, floor(t)));
const SIGNALS = /* @__PURE__ */ new Map([
  ["sine", (t) => (Math.sin(TAU * toNumber(t)) + 1) / 2],
  ["cosine", (t) => (Math.cos(TAU * toNumber(t)) + 1) / 2],
  ["saw", (t) => frac(t)],
  ["isaw", (t) => 1 - frac(t)],
  [
    "tri",
    (t) => {
      const x = frac(t);
      return x < 0.5 ? 2 * x : 2 - 2 * x;
    }
  ],
  ["square", (t) => frac(t) < 0.5 ? 0 : 1],
  ["rand", (t, st, salt) => draw(st.seed, salt, "rand", toString(t))],
  [
    // Smooth noise: one seeded value per cycle boundary, eased in between (TS-56).
    "perlin",
    (t, st, salt) => {
      const c = floor(t);
      const a = draw(st.seed, salt, "perlin", toString(c));
      const b = draw(st.seed, salt, "perlin", toString(add(c, ONE)));
      const x = frac(t);
      return a + (b - a) * x * x * (3 - 2 * x);
    }
  ]
]);
const VOCAL_SET = new Set(VOCAL_SOUNDS);
const TEXTURE_SET = new Set(TEXTURE_SOUNDS);
const SHARES = /* @__PURE__ */ new Map([
  ["often", 0.75],
  ["rarely", 0.25],
  ["almostNever", 0.1],
  ["almostAlways", 0.9]
]);
const ARITH = /* @__PURE__ */ new Map([
  ["add", (a, b) => a + b],
  ["sub", (a, b) => a - b],
  ["mul", (a, b) => a * b],
  ["div", (a, b) => b === 0 ? a : a / b],
  ["mod", (a, b) => b === 0 ? a : (a % b + b) % b]
]);
const MAX_ECHO = 64;
const MAX_STEPS = 1024;
const MAX_VOICES = 16;
const MIDDLE_C = 60;
const INDEX_WRAP = 2 ** 31;
const wrapIndex = (j) => (j % INDEX_WRAP + INDEX_WRAP) % INDEX_WRAP;
const ACCENT = 1.3;
function withEventSeeds(pat, id, sampled) {
  return pattern(
    (st) => pat.query(st).map((ev) => {
      const v = ev.value;
      const s = typeof v.s === "string" ? v.s : "";
      const vocal = VOCAL_SET.has(s) || typeof v.syl === "string";
      const ears = typeof v.icorr === "number";
      const textured = TEXTURE_SET.has(s) || typeof v.grain === "number";
      const spectral = typeof v.spectral === "string" && v.spectral !== "none";
      const rr = sampled && (s !== "" || typeof v.note === "object");
      if (!vocal && !ears && !textured && !spectral && !rr) return ev;
      const at2 = toString((ev.whole ?? ev.part).begin);
      const out = dict();
      Object.assign(out, v);
      if (vocal) {
        const note = v.note;
        const pitch = typeof note?.value === "number" ? String(note.value) : "";
        out.vseed = draw(st.seed, id, "vseed", at2, pitch, s);
      }
      if (ears) out.iseed = draw(st.seed, id, "iseed", at2, s);
      if (textured) out.tseed = draw(st.seed, id, "tseed", at2, s);
      if (spectral) out.dseed = draw(st.seed, id, "dseed", at2, s);
      if (rr) out.rseed = draw(st.seed, id, "rseed", at2, s);
      return { ...ev, value: out };
    })
  );
}
function isObj(v) {
  return typeof v === "object" && v !== null && !isRational(v);
}
function dict() {
  return /* @__PURE__ */ Object.create(null);
}
function num(v) {
  return isRational(v) ? toNumber(v) : v;
}
function controlsFor(control2, v) {
  const out = dict();
  if (v === "") return out;
  if (control2 === "s") {
    if (isObj(v) && typeof v.s === "string") {
      out.s = v.s;
      if (typeof v.n === "number") out.n = v.n;
    } else if (typeof v === "string") {
      out.s = v;
    }
  } else if (control2 === "note") {
    const m = typeof v === "string" ? noteToMidi(v) : num(v);
    if (typeof m === "number" && Number.isFinite(m)) out.note = { kind: "midi", value: m };
  } else {
    out[control2] = num(v);
  }
  return out;
}
function merge(a, b) {
  const out = dict();
  if (isObj(a)) Object.assign(out, a);
  Object.assign(out, b);
  return out;
}
function mapNumeric(v, g, noteOnly = false) {
  if (typeof v === "number") return g(v);
  if (isRational(v)) return g(toNumber(v));
  if (!isObj(v)) return v;
  const out = dict();
  Object.assign(out, v);
  const note = v.note;
  if (note?.kind === "midi" && typeof note.value === "number") out.note = { kind: "midi", value: g(note.value) };
  else if (!noteOnly && typeof v.n === "number") out.n = g(v.n);
  return out;
}
function arith(v, x, op, noteOnly) {
  return typeof x === "number" ? mapNumeric(v, (p) => op(p, x), noteOnly) : v;
}
function scaleControl(v, key, k) {
  if (!isObj(v)) return v;
  const out = dict();
  Object.assign(out, v);
  const cur = v[key];
  out[key] = (typeof cur === "number" ? cur : 1) * k;
  return out;
}
function constValue(c) {
  return c.v;
}
function constNum(a) {
  return a?.kind === "const" && a.value.t === "num" ? toNumber(a.value.v) : null;
}
function constRat(a) {
  return a?.kind === "const" && a.value.t === "num" ? a.value.v : null;
}
function constStr(a) {
  return a?.kind === "const" && a.value.t === "str" ? a.value.v : null;
}
function invertValue(v, axis) {
  const note = isObj(v) ? v.note : void 0;
  const k = axis ?? (note?.kind === "midi" ? MIDDLE_C : 0);
  return mapNumeric(v, (x) => {
    const y = 2 * k - x;
    return y === 0 ? 0 : y;
  });
}
const mod12 = (x) => (x % 12 + 12) % 12;
function ratText(s) {
  const i = s.indexOf("/");
  if (i < 0) return parseDecimal(s);
  const n = parseDecimal(s.slice(0, i));
  const d = parseDecimal(s.slice(i + 1));
  return n && d && !isZero(d) ? div(n, d) : null;
}
function compile(program, opts2) {
  const locate = opts2?.locate ?? ((i) => ({ line: 0, col: i, byte: i }));
  const bindings = new Map(program.bindings.map((b) => [b.id, b]));
  const refCache = /* @__PURE__ */ new Map();
  const inProgress = /* @__PURE__ */ new Set();
  const onceOf = /* @__PURE__ */ new WeakMap();
  const root = rootSeed(opts2?.documentId ?? "", opts2?.blobIndex ?? "", opts2?.seed ?? program.settings.seed);
  const atomValue = (atom, kind) => {
    switch (kind) {
      case "note":
        return noteToMidi(atom.text) ?? void 0;
      case "sample":
        return atom.index === void 0 ? { s: atom.text } : { s: atom.text, n: atom.index };
      case "number":
        return parseDecimal(atom.text) ?? void 0;
      default:
        return atom.text;
    }
  };
  const argPattern = (a, prov, env) => a.kind === "const" ? pure(constValue(a.value), prov) : a.kind === "pattern" ? node(a.node, env) : silence();
  function node(n, env) {
    switch (n.kind) {
      case "mini":
        return compileMini(
          n.ast,
          (atom) => {
            const v = atomValue(atom, n.valueKind);
            if (v === void 0) return silence();
            const prov = [
              {
                node: n.id,
                range: { start: locate(n.textOffset + atom.range[0]), end: locate(n.textOffset + atom.range[1]) },
                role: "origin"
              }
            ];
            return pure(v, prov);
          },
          n.id
        );
      case "pure":
        return pure(constValue(n.value), [{ node: n.id, range: n.range, role: "origin" }]);
      case "signal": {
        const f = SIGNALS.get(n.fn);
        return f ? signal((t, st) => f(t, st, n.id)) : silence();
      }
      case "param":
        return signal((_t, st) => {
          const raw = st.controls.get(n.name);
          let v = typeof raw === "number" ? raw : isRational(raw) ? toNumber(raw) : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : n.defaultValue;
          if (!Number.isFinite(v)) v = n.defaultValue;
          if (n.min !== void 0 && v < n.min) v = n.min;
          if (n.max !== void 0 && v > n.max) v = n.max;
          return v;
        });
      case "silence":
      case "error":
        return silence();
      case "ref": {
        const bound = env.get(n.binding);
        if (bound) return bound;
        const cached = refCache.get(n.binding);
        if (cached) return cached;
        const b = bindings.get(n.binding);
        if (!b || inProgress.has(n.binding)) return silence();
        inProgress.add(n.binding);
        const p = node(b.expr, NO_ENV);
        inProgress.delete(n.binding);
        refCache.set(n.binding, p);
        return p;
      }
      case "combine": {
        const kids = n.children.map((c) => node(c, env));
        if (n.op === "stack") return stack(kids);
        if (n.op === "slowcat") return slowcat(kids);
        if (n.op === "fastcat") return fastcat(kids);
        return silence();
      }
      case "transform":
        if (n.fn === "form") return formNode(n, env);
        return transform2(n.fn, node(n.target, env), n.args, env, n.id);
      case "control": {
        if (n.value.kind === "const") {
          const c = controlsFor(n.control, constValue(n.value.value));
          return n.target === null ? pure(c, [{ node: n.id, range: n.range, role: "control" }]) : fmap(node(n.target, env), (v) => merge(v, c));
        }
        const ctl = fmap(
          argPattern(n.value, [{ node: n.id, range: n.range, role: "control" }], env),
          (v) => controlsFor(n.control, v)
        );
        return n.target === null ? ctl : appLeft(node(n.target, env), ctl, merge);
      }
    }
  }
  function formNode(n, env) {
    const layout = constStr(n.args[0]);
    const parsed = layout === null ? null : parseFormLayout(layout, { numbered: true });
    if (!parsed || "error" in parsed) return silence();
    const parts = n.target.kind === "combine" ? n.target.children.map((c) => node(c, env)) : [];
    let start = ZERO;
    const sections = parsed.sections.map((s) => {
      const base = parts[s.part] ?? silence();
      const pat = s.primes > 0 ? withSeed(hash64(root, "seed", "'".repeat(s.primes)), base) : base;
      const sec = { pat, start, len: s.len };
      start = add(start, s.len);
      return sec;
    });
    const loop = arrangeSections(sections);
    onceOf.set(loop, arrangeSections(sections, true));
    return loop;
  }
  function applyFn(fv, target, env, id) {
    if (fv.kind === "ref") return transform2(fv.fn, target, fv.args, env, id);
    const inner = new Map(env);
    inner.set(`param:${fv.param}`, target);
    return node(fv.body, inner);
  }
  function numArg(a, env, apply) {
    if (!a) return null;
    if (a.kind === "const") return a.value.t === "num" ? apply(a.value.v) : null;
    if (a.kind === "pattern") {
      return bindWindow(
        node(a.node, env),
        (v) => isRational(v) ? apply(v) : typeof v === "number" && Number.isFinite(v) ? apply(fromFloat(v)) : silence()
      );
    }
    return null;
  }
  function transform2(fn, target, args, env, id) {
    const a = args[0];
    const fid = `${id}:f`;
    const sometimes = (amount, f) => stack([degradeBy(amount, target, id), applyFn(f, degradeBy(amount, target, id, true), env, fid)]);
    switch (fn) {
      case "fast":
        return numArg(a, env, (r) => fast(r, target)) ?? target;
      case "slow":
        return numArg(a, env, (r) => isZero(r) ? silence() : slow(r, target)) ?? target;
      case "late":
        return numArg(a, env, (r) => late(r, target)) ?? target;
      case "early":
        return numArg(a, env, (r) => early(r, target)) ?? target;
      case "rev":
        return rev(target);
      case "degradeBy":
        return numArg(a, env, (r) => degradeBy(toNumber(r), target, id)) ?? target;
      case "undegradeBy":
        return numArg(a, env, (r) => degradeBy(toNumber(r), target, id, true)) ?? target;
      case "degrade":
        return degradeBy(0.5, target, id);
      case "sometimesBy": {
        const amount = constNum(a);
        const f = args[1];
        if (amount === null || f?.kind !== "function") return target;
        return sometimes(amount, f.fn);
      }
      case "sometimes":
        return a?.kind === "function" ? sometimes(0.5, a.fn) : target;
      case "often":
      case "rarely":
      case "almostNever":
      case "almostAlways":
        return a?.kind === "function" ? sometimes(SHARES.get(fn) ?? 0.5, a.fn) : target;
      case "always":
        return a?.kind === "function" ? applyFn(a.fn, target, env, fid) : target;
      case "never":
        return target;
      case "someCyclesBy":
      case "someCycles": {
        const amount = fn === "someCycles" ? 0.5 : constNum(a);
        const f = fn === "someCycles" ? a : args[1];
        if (amount === null || f?.kind !== "function") return target;
        return someCyclesBy(amount, (p) => applyFn(f.fn, p, env, fid), target, id);
      }
      case "shuffle":
      case "scramble": {
        const n = constNum(a);
        return n === null ? target : shuffle(Math.floor(n), target, id, fn === "scramble");
      }
      case "every": {
        const n = constNum(a);
        const f = args[1];
        if (n === null || f?.kind !== "function") return target;
        return every(Math.floor(n), (p) => applyFn(f.fn, p, env, fid), target);
      }
      case "lastOf": {
        const n = constNum(a);
        const f = args[1];
        if (n === null || f?.kind !== "function") return target;
        return lastOf(Math.floor(n), (p) => applyFn(f.fn, p, env, fid), target);
      }
      case "within": {
        const b = constRat(a);
        const e = constRat(args[1]);
        const f = args[2];
        if (b === null || e === null || f?.kind !== "function") return target;
        return within(b, e, (p) => applyFn(f.fn, p, env, fid), target);
      }
      case "chunk":
      case "chunkBack": {
        const n = constNum(a);
        const f = args[1];
        if (n === null || f?.kind !== "function") return target;
        return chunk(Math.floor(n), (p) => applyFn(f.fn, p, env, fid), target, fn === "chunkBack");
      }
      case "superimpose":
        return a?.kind === "function" ? stack([target, applyFn(a.fn, target, env, fid)]) : target;
      case "echo": {
        const times = constNum(a);
        const time = constRat(args[1]);
        const fb = constNum(args[2]);
        if (times === null || time === null || fb === null) return target;
        const k = Math.min(Math.floor(times), MAX_ECHO);
        if (k < 1) return target;
        const copies = [target];
        for (let i = 1; i < k; i++) {
          const g = fb ** i;
          copies.push(fmap(late(mul(time, rat(i)), target), (v) => scaleControl(v, "gain", g)));
        }
        return stack(copies);
      }
      case "zoom": {
        const b = constRat(a);
        const e = constRat(args[1]);
        return b === null || e === null ? target : zoom(b, e, target);
      }
      case "compress": {
        const b = constRat(a);
        const e = constRat(args[1]);
        if (b === null || e === null || lt(b, ZERO) || lt(ONE, e) || !lt(b, e)) return target;
        return compress(target, b, e);
      }
      case "fastGap": {
        const r = constRat(a);
        if (r === null || lt(r, ONE)) return target;
        return compress(target, ZERO, div(ONE, r));
      }
      case "linger": {
        const r = constRat(a);
        return r === null ? target : linger(r, target);
      }
      case "segment": {
        const n = constNum(a);
        return n === null ? target : segment(Math.floor(n), target);
      }
      case "hurry":
        return numArg(a, env, (r) => {
          const k = toNumber(r);
          return fmap(fast(r, target), (v) => scaleControl(v, "speed", k));
        }) ?? target;
      case "swingBy": {
        const amount = constRat(a);
        const n = constNum(args[1]);
        return amount === null || n === null ? target : swingBy(amount, Math.floor(n), target);
      }
      case "swing": {
        const n = constNum(a);
        return n === null ? target : swingBy(rat(1, 3), Math.floor(n), target);
      }
      case "brak":
        return brak(target);
      case "press":
        return pressBy(rat(1, 2), target);
      case "pressBy":
        return numArg(a, env, (r) => pressBy(r, target)) ?? target;
      case "iter":
      case "iterBack": {
        const n = constNum(a);
        if (n === null) return target;
        return iter(Math.floor(n), target, fn === "iterBack");
      }
      case "palindrome":
        return palindrome(target);
      case "off": {
        const f = args[1];
        if (f?.kind !== "function") return target;
        return numArg(a, env, (r) => stack([target, applyFn(f.fn, late(r, target), env, fid)])) ?? target;
      }
      case "jux": {
        if (a?.kind !== "function") return target;
        const panned = (p, v) => fmap(p, (x) => merge(x, controlsFor("pan", v)));
        return stack([panned(target, 0), panned(applyFn(a.fn, target, env, fid), 1)]);
      }
      case "ply":
        return numArg(a, env, (r) => ply(r, target)) ?? target;
      case "struct":
        return a ? appRight(target, argPattern(a, NONE, env), (v) => v, truthy) : target;
      case "mask":
        return a ? appLeft(target, argPattern(a, NONE, env), (v) => v, truthy) : target;
      case "accent":
        return a ? sampleOnset(
          target,
          argPattern(a, NONE, env),
          (v, x) => x !== void 0 && truthy(x) ? scaleControl(v, "gain", ACCENT) : v
        ) : target;
      case "euclid": {
        const k = constNum(a);
        const n = constNum(args[1]);
        const r = constNum(args[2]) ?? 0;
        if (k === null || n === null) return target;
        return appRight(target, euclid(pure(true), Math.floor(k), Math.floor(n), Math.floor(r)), (v) => v);
      }
      case "add":
      case "sub":
      case "mul":
      case "div":
      case "mod":
      case "transpose":
      case "octave": {
        if (!a) return target;
        const noteOnly = fn === "transpose" || fn === "octave";
        const op = ARITH.get(noteOnly ? "add" : fn);
        if (!op) return target;
        const k = fn === "octave" ? 12 : 1;
        const by = (x) => {
          const y = num(x);
          return typeof y === "number" ? y * k : y;
        };
        if (a.kind === "const") {
          const x = by(constValue(a.value));
          return fmap(target, (v) => arith(v, x, op, noteOnly));
        }
        return appLeft(target, argPattern(a, NONE, env), (v, x) => arith(v, by(x), op, noteOnly));
      }
      case "round":
        return fmap(target, (v) => mapNumeric(v, (x) => Math.round(x)));
      case "floor":
        return fmap(target, (v) => mapNumeric(v, (x) => Math.floor(x)));
      case "ceil":
        return fmap(target, (v) => mapNumeric(v, (x) => Math.ceil(x)));
      case "toBipolar":
      case "fromBipolar":
        return fmap(target, (v) => {
          const x = num(v);
          if (typeof x !== "number") return v;
          return fn === "toBipolar" ? x * 2 - 1 : (x + 1) / 2;
        });
      case "irand": {
        const n = constNum(a);
        if (n === null || n < 1) return target;
        const m = Math.floor(n);
        return fmap(target, (v) => {
          const x = num(v);
          return typeof x === "number" ? Math.min(m - 1, Math.floor(x * m)) : v;
        });
      }
      case "range": {
        const lo = constNum(a);
        const hi = constNum(args[1]);
        if (lo === null || hi === null) return target;
        return fmap(target, (v) => {
          const x = num(v);
          return typeof x === "number" ? lo + x * (hi - lo) : v;
        });
      }
      case "seed": {
        if (a?.kind !== "const") return target;
        const v = a.value;
        const s = v.t === "num" ? toString(v.v) : String(v.v);
        return withSeed(hash64(root, "seed", s), target);
      }
      case "label":
        return target;
      case "scale": {
        if (!a) return target;
        const toScale = (v, sc) => {
          if (!sc || !isObj(v) || typeof v.n !== "number") return v;
          const out = dict();
          Object.assign(out, v);
          delete out.n;
          out.note = { kind: "midi", value: degreeToMidi(v.n, sc) };
          return out;
        };
        if (a.kind === "const") {
          if (a.value.t !== "str") return target;
          const sc = parseScale(a.value.v);
          return sc ? fmap(target, (v) => toScale(v, sc)) : target;
        }
        const cache = /* @__PURE__ */ new Map();
        const lookup = (x) => {
          if (typeof x !== "string") return null;
          let sc = cache.get(x);
          if (sc === void 0) {
            sc = parseScale(x);
            cache.set(x, sc);
          }
          return sc;
        };
        return sampleOnset(target, argPattern(a, NONE, env), (v, x) => toScale(v, lookup(x)));
      }
      // ---- long-form transforms and generators (docs/symphonic.md)
      case "once": {
        const whole = onceOf.get(target);
        if (whole) return whole;
        const c = constRat(a);
        return clipTime(target, null, c !== null && lt(ZERO, c) ? c : ONE);
      }
      case "inWindows": {
        const text = constStr(a);
        const f = args[1];
        const period = constRat(args[2]) ?? ZERO;
        if (text === null || f?.kind !== "function") return target;
        const nums = text.split(/\s+/).filter((x) => x !== "").map(ratText);
        if (nums.length % 2 !== 0 || nums.length > 2 * MAX_STEPS) return target;
        const windows = [];
        for (let i = 0; i + 1 < nums.length; i += 2) {
          const b = nums[i];
          const e = nums[i + 1];
          if (!b || !e) return target;
          windows.push([b, e]);
        }
        const looped = lt(ZERO, period);
        const inside = (t) => {
          const x = looped ? sub(t, mul(floor(div(t, period)), period)) : t;
          return windows.some(([b, e]) => lte(b, x) && lt(x, e));
        };
        return stack([filterOnsets(applyFn(f.fn, target, env, fid), inside), filterOnsets(target, (t) => !inside(t))]);
      }
      case "during": {
        const b = constNum(a);
        const e = constNum(args[1]);
        const f = args[2];
        const period = constNum(args[3]);
        if (b === null || e === null || f?.kind !== "function") return target;
        const p = period !== null && period > 0 ? period : 0;
        return whenCycle(
          (c) => {
            const k = toNumber(c);
            const m = p > 0 ? (k % p + p) % p : k;
            return m >= b && m < e;
          },
          (q) => applyFn(f.fn, q, env, fid),
          target
        );
      }
      case "enter": {
        const c = constRat(a);
        return c === null ? target : clipTime(target, c, null);
      }
      case "exit": {
        const c = constRat(a);
        return c === null ? target : clipTime(target, null, c);
      }
      case "fadein": {
        const k = constNum(a);
        if (k === null || k <= 0) return target;
        return withOnset(target, (v, t) => scaleControl(v, "gain", Math.min(1, Math.max(0, toNumber(t) / k))));
      }
      case "fadeout": {
        const k = constNum(a);
        const start = constNum(args[1]);
        if (k === null || start === null || k <= 0) return target;
        return withOnset(
          target,
          (v, t) => scaleControl(v, "gain", Math.min(1, Math.max(0, 1 - (toNumber(t) - start) / k)))
        );
      }
      case "invert": {
        const axis = constNum(a);
        return fmap(target, (v) => invertValue(v, axis));
      }
      case "retro":
        return retrograde(constRat(a) ?? ONE, target);
      case "sequence": {
        const step = constNum(a);
        const copies = constNum(args[1]);
        if (step === null || copies === null) return target;
        const m = Math.min(MAX_STEPS, Math.max(1, Math.floor(copies)));
        return withOnset(target, (v, t) => {
          const c = toNumber(floor(t));
          const i = (c % m + m) % m;
          return i === 0 ? v : mapNumeric(v, (x) => x + step * i);
        });
      }
      case "canon": {
        const voices = constNum(a);
        const delay = constRat(args[1]);
        const interval = constNum(args[2]) ?? 0;
        if (voices === null || delay === null) return target;
        const k = Math.min(MAX_VOICES, Math.max(1, Math.floor(voices)));
        const copies = [];
        for (let i = 0; i < k; i++) {
          const shifted = late(mul(delay, rat(i)), target);
          copies.push(
            interval === 0 || i === 0 ? shifted : fmap(shifted, (v) => mapNumeric(v, (x) => x + interval * i))
          );
        }
        return stack(copies);
      }
      case "prolation": {
        const copies = args.slice(0, MAX_VOICES).map((x) => constRat(x)).filter((r) => r !== null && lt(ZERO, r)).map((r) => fast(r, target));
        return copies.length === 0 ? target : stack(copies);
      }
      case "fragment": {
        const r = constRat(a);
        return r === null ? target : linger(r, target);
      }
      case "augment":
        return numArg(a, env, (r) => isZero(r) ? silence() : slow(r, target)) ?? target;
      case "phase": {
        const r = constRat(a);
        return r === null ? target : phaseShift(r, target);
      }
      case "additive":
      case "subtractive": {
        const n0 = constNum(a);
        if (n0 === null) return target;
        const n = Math.floor(n0);
        if (n < 1 || n > MAX_STEPS) return target;
        const zooms = /* @__PURE__ */ new Map();
        return perCycle((c) => {
          const i = (c % n + n) % n;
          const k = fn === "additive" ? i + 1 : n - i;
          let z = zooms.get(k);
          if (!z) {
            z = zoom(ZERO, rat(k, n), target);
            zooms.set(k, z);
          }
          return z;
        });
      }
      case "converge": {
        const point = constRat(a);
        if (point === null) return target;
        const copies = args.slice(1, 1 + MAX_VOICES).map((x) => constRat(x)).filter((r) => r !== null && lt(ZERO, r)).map((r) => early(div(mul(point, sub(ONE, r)), r), fast(r, target)));
        return copies.length === 0 ? target : stack(copies);
      }
      case "permute": {
        const n0 = constNum(a);
        if (n0 === null) return target;
        const n = Math.floor(n0);
        if (n < 2 || n > MAX_STEPS) return target;
        return numArg(args[1], env, (k) => {
          const order = permutation(n, toNumber(k));
          return reorder(n, () => order, target);
        }) ?? target;
      }
      case "ringing": {
        const method = constStr(a);
        const bells = constNum(args[1]);
        if (method === null || bells === null) return target;
        const b = Math.floor(bells);
        if (ringRow(method, b, 0) === null) return target;
        return reorder(b, (_st, c) => (ringRow(method, b, toNumber(c)) ?? []).map((x) => x - 1), target);
      }
      case "rowform": {
        if (!a) return target;
        return bindWindow(argPattern(a, NONE, env), (v) => {
          const form = typeof v === "string" ? parseRowForm(v) : null;
          if (!form) return target;
          const base = form.retro ? rev(target) : target;
          return fmap(base, (x) => mapNumeric(x, (p) => form.invert ? mod12(form.t - p) : mod12(p + form.t)));
        });
      }
      case "env": {
        const text = constStr(a);
        const cycles = constRat(args[1]);
        const parsed = text === null ? null : parseEnvPoints(text);
        if (!parsed || "error" in parsed || cycles === null || !lt(ZERO, cycles)) return silence();
        const pts = parsed.points;
        return signal((t) => envAt(pts, frac(div(t, cycles))));
      }
      case "ints": {
        const name = constStr(a);
        if (name === null) return silence();
        const steps = Math.floor(constNum(args[1]) ?? 1);
        if (steps < 1 || steps > MAX_STEPS) return silence();
        const pa = constNum(args[2]) ?? void 0;
        const pb = constNum(args[3]) ?? void 0;
        return grid(rat(1, steps), (j) => intAt(name, wrapIndex(j), pa, pb));
      }
      case "sieve": {
        const text = constStr(a);
        const steps = constNum(args[1]);
        const parsed = text === null ? null : parseSieve(text);
        if (!parsed || "error" in parsed || steps === null) return silence();
        const k = Math.floor(steps);
        if (k < 1 || k > MAX_STEPS) return silence();
        const sv = parsed.sieve;
        return grid(rat(1, k), (j) => sieveHas(sv, j) ? true : void 0);
      }
      case "lsys": {
        const ax = constStr(a);
        const rules = constStr(args[1]);
        const gens = constNum(args[2]);
        const cycles = constRat(args[3]) ?? ONE;
        if (ax === null || rules === null || gens === null || !lt(ZERO, cycles)) return silence();
        const pa = parseLsysAxiom(ax);
        const pr = parseLsysRules(rules);
        if ("error" in pa || "error" in pr) return silence();
        const plan = lsysPlan(pa.atoms, pr.rules, Math.max(0, Math.min(MAX_LSYS_GENERATIONS, Math.floor(gens))));
        if (!plan || plan.total <= 0) return silence();
        const total = plan.total;
        return grid(div(cycles, rat(total)), (j) => {
          const sym2 = lsysAt(plan, (j % total + total) % total);
          const v = parseDecimal(sym2);
          return v ? toNumber(v) : sym2;
        });
      }
      default:
        return target;
    }
  }
  const outputs = /* @__PURE__ */ new Map();
  const labels = /* @__PURE__ */ new Map();
  const ranges = /* @__PURE__ */ new Map();
  const sampled = program.resources.some((r) => r.kind === "wav" || r.kind === "bank" || r.kind === "clip");
  for (const o of program.outputs) {
    if (o.status !== "ok") continue;
    outputs.set(o.id, withEventSeeds(node(o.expr, NO_ENV), o.id, sampled));
    labels.set(o.id, o.label ?? o.id);
    ranges.set(o.id, o.expr.range);
  }
  return {
    outputs,
    labels,
    params: program.params ?? NO_PARAMS,
    query(span2, q) {
      const limits = { ...DEFAULT_LIMITS, ...q.limits };
      const controls = q.controls ?? EMPTY_CONTROLS;
      const events = [];
      const byOutput = /* @__PURE__ */ new Map();
      const muted = /* @__PURE__ */ new Map();
      for (const [id, pat] of outputs) {
        const mute = (msg) => {
          const range = ranges.get(id) ?? { start: locate(0), end: locate(0) };
          muted.set(id, {
            id: "E-LIMIT-DENSITY",
            severity: "error",
            message: msg,
            range,
            effect: "output-muted",
            output: labels.get(id) ?? id
          });
        };
        try {
          const evs = pat.query({
            span: span2,
            seed: root,
            controls,
            provenance: q.provenance,
            budget: { steps: limits.maxEvalSteps, events: limits.maxEventsPerWindow }
          });
          if (evs.length > limits.maxEventsPerWindow) {
            mute(`More than ${String(limits.maxEventsPerWindow)} events in one window. Track muted.`);
            continue;
          }
          byOutput.set(id, evs);
          events.push(...evs);
        } catch (e) {
          if (!(e instanceof BudgetExceeded)) throw e;
          mute("This track needs too much work per window. Track muted.");
        }
      }
      return { events, byOutput, muted };
    }
  };
}
function periodOf(sigs) {
  const n = sigs.length;
  for (let p = 1; p <= Math.floor(n / 2); p++) {
    let same = true;
    for (let i = 0; i + p < n; i++) {
      if (sigs[i] !== sigs[i + p]) {
        same = false;
        break;
      }
    }
    if (same) return p;
  }
  return null;
}
function sanity(p, cycles = 4) {
  const counts = /* @__PURE__ */ new Map();
  for (const id of p.outputs.keys()) counts.set(id, 0);
  const sigs = /* @__PURE__ */ new Map();
  for (const id of p.outputs.keys()) sigs.set(id, []);
  const muted = /* @__PURE__ */ new Set();
  let total = 0;
  let maxPer = 0;
  let lo = Infinity;
  let hi = -Infinity;
  for (let c = 0; c < cycles; c++) {
    const r = p.query({ begin: rat(c), end: rat(c + 1) }, { provenance: false });
    for (const id of r.muted.keys()) muted.add(id);
    for (const id of p.outputs.keys()) {
      const at2 = rat(c);
      const parts = (r.byOutput.get(id) ?? []).flatMap(
        (ev) => ev.whole && eq(ev.whole.begin, ev.part.begin) ? [
          JSON.stringify(
            [toString(sub(ev.whole.begin, at2)), toString(sub(ev.whole.end, at2)), ev.value],
            (_k, v) => typeof v === "bigint" ? v.toString() : v
          )
        ] : []
      ).sort();
      sigs.get(id)?.push(parts.join("\n"));
    }
    let per = 0;
    for (const [id, evs] of r.byOutput) {
      for (const ev of evs) {
        if (!ev.whole || !eq(ev.whole.begin, ev.part.begin)) continue;
        per++;
        counts.set(id, (counts.get(id) ?? 0) + 1);
        const note = ev.value.note;
        if (typeof note?.value === "number") {
          lo = Math.min(lo, note.value);
          hi = Math.max(hi, note.value);
        }
      }
    }
    total += per;
    maxPer = Math.max(maxPer, per);
  }
  const label = (id) => p.labels.get(id) ?? id;
  const silentOutputs = [...counts].filter(([id, n]) => n === 0 && !muted.has(id)).map(([id]) => label(id));
  const periods = /* @__PURE__ */ Object.create(null);
  for (const [id, list] of sigs) periods[label(id)] = periodOf(list);
  return {
    totalEvents: total,
    eventsPerCycle: cycles > 0 ? total / cycles : 0,
    maxEventsPerCycle: maxPer,
    silentOutputs,
    mutedOutputs: [...muted].map(label),
    pitch: lo <= hi ? { min: lo, max: hi } : null,
    periods,
    ok: total > 0 && silentOutputs.length === 0 && muted.size === 0
  };
}
const OSCILLATORS = ["sine", "square", "triangle", "sawtooth"];
const DRUMS = ["bd", "sd", "hh", "oh", "cp", "rim", "lt", "mt", "ht", "cr", "rd"];
const NOISES = ["white", "pink", "brown"];
const VOICES = ["voice", "aah", "ooh", "hum", "whisper", "choir"];
const AMBIENCES = ["rain", "wind", "fire", "stream", "surf", "crowd"];
const FOLEY = ["drip", "click", "tick", "creak", "step"];
const CREATURES = ["bird", "insect", "engine"];
const GENERAL_KIT = [
  ...DRUMS.map((name) => ({
    name,
    kind: "drum",
    license: "Apache-2.0",
    provenance: "synthesized in @tartlet/webaudio"
  })),
  ...OSCILLATORS.map((name) => ({
    name,
    kind: "oscillator",
    license: "Apache-2.0",
    provenance: "Web Audio oscillator"
  })),
  ...NOISES.map((name) => ({
    name,
    kind: "noise",
    license: "Apache-2.0",
    provenance: "generated deterministically in @tartlet/webaudio"
  })),
  ...VOICES.map((name) => ({
    name,
    kind: "voice",
    license: "Apache-2.0",
    provenance: "glottal source and formant filters synthesized in @tartlet/webaudio"
  })),
  ...AMBIENCES.map((name) => ({
    name,
    kind: "ambience",
    license: "Apache-2.0",
    provenance: "filtered fixed-seed noise and seeded micro-events synthesized in @tartlet/webaudio"
  })),
  ...FOLEY.map((name) => ({
    name,
    kind: "foley",
    license: "Apache-2.0",
    provenance: "synthesized in @tartlet/webaudio"
  })),
  ...CREATURES.map((name) => ({
    name,
    kind: "creature",
    license: "Apache-2.0",
    provenance: "FM, noise-band and pulse-train models synthesized in @tartlet/webaudio"
  }))
];
const ALIASES = /* @__PURE__ */ new Map([
  ["kick", "bd"],
  ["bassdrum", "bd"],
  ["808", "bd"],
  ["808bd", "bd"],
  ["909", "bd"],
  ["909bd", "bd"],
  ["snare", "sd"],
  ["sn", "sd"],
  ["808sd", "sd"],
  ["909sd", "sd"],
  ["hihat", "hh"],
  ["hat", "hh"],
  ["ch", "hh"],
  ["hc", "hh"],
  ["808hc", "hh"],
  ["808ch", "hh"],
  ["openhat", "oh"],
  ["808oh", "oh"],
  ["ho", "oh"],
  ["clap", "cp"],
  ["handclap", "cp"],
  ["808cp", "cp"],
  ["realclaps", "cp"],
  ["rimshot", "rim"],
  ["rs", "rim"],
  ["808rs", "rim"],
  ["tom", "mt"],
  ["808lt", "lt"],
  ["808mt", "mt"],
  ["808ht", "ht"],
  ["crash", "cr"],
  ["ride", "rd"],
  ["piano", "triangle"],
  ["superpiano", "triangle"],
  ["rhodes", "triangle"],
  ["epiano", "triangle"],
  ["keys", "triangle"],
  ["casio", "square"],
  ["arpy", "triangle"],
  ["pluck", "triangle"],
  ["gm_acoustic_grand_piano", "triangle"],
  ["bass", "sawtooth"],
  ["synthbass", "sawtooth"],
  ["pad", "sawtooth"],
  ["supersaw", "sawtooth"],
  ["saw", "sawtooth"],
  ["tri", "triangle"],
  ["sin", "sine"],
  ["sqr", "square"],
  ["pulse", "square"],
  ["noise", "white"],
  ["whitenoise", "white"],
  ["pinknoise", "pink"],
  ["brownnoise", "brown"],
  ["hiss", "white"],
  ["vox", "voice"],
  ["vocal", "voice"],
  ["vocals", "voice"],
  ["singer", "voice"],
  ["chorus", "choir"],
  ["whisp", "whisper"],
  ["chatter", "crowd"],
  ["people", "crowd"],
  ["ocean", "surf"],
  ["waves", "surf"],
  ["sea", "surf"],
  ["river", "stream"],
  ["brook", "stream"],
  ["water", "stream"],
  ["storm", "rain"],
  ["breeze", "wind"],
  ["campfire", "fire"],
  ["crackle", "fire"],
  ["footstep", "step"],
  ["footsteps", "step"],
  ["clock", "tick"],
  ["door", "creak"],
  ["drop", "drip"],
  ["clicks", "click"],
  ["birdsong", "bird"],
  ["chirp", "bird"],
  ["cricket", "insect"],
  ["cicada", "insect"],
  ["motor", "engine"]
]);
const HEURISTICS = [
  [/kick|bd/, "bd"],
  [/snare|sd/, "sd"],
  [/open.?hat|oh/, "oh"],
  [/hat|hh/, "hh"],
  [/clap|cp/, "cp"],
  [/rim/, "rim"],
  [/crash/, "cr"],
  [/ride/, "rd"],
  [/tom/, "mt"],
  [/perc|wood|block/, "rim"],
  [/click/, "click"],
  [/piano|keys|rhodes|organ|pluck|bell|marimba|vibe|harp/, "triangle"],
  [/choir/, "choir"],
  [/whisper/, "whisper"],
  [/vox|vocal|voice|sing/, "voice"],
  [/bass|pad|string|lead|brass/, "sawtooth"],
  [/sine|sub/, "sine"],
  [/square|chip/, "square"],
  [/rain|storm|drizzle/, "rain"],
  [/wind|breeze|gust/, "wind"],
  [/fire|crackl|flame/, "fire"],
  [/stream|river|brook|creek|water/, "stream"],
  [/crowd|murmur|people/, "crowd"],
  [/bird|chirp|tweet|gull/, "bird"],
  [/surf|wave|ocean|sea|beach|tide/, "surf"],
  [/insect|cricket|cicada|bug/, "insect"],
  [/engine|motor|truck/, "engine"],
  [/drip|drop/, "drip"],
  [/step|foot/, "step"],
  [/tick|clock/, "tick"],
  [/creak|door|squeak/, "creak"],
  [/pink/, "pink"],
  [/brown|rumble/, "brown"],
  [/noise|hiss|static/, "white"]
];
function createCatalog(opts2 = /* @__PURE__ */ Object.create(null)) {
  const known = /* @__PURE__ */ new Set([...GENERAL_KIT.map((k) => k.name), ...opts2.extra ?? []]);
  const fallback = opts2.fallback !== false;
  return {
    resolve(name) {
      if (known.has(name)) return { status: "ok", name };
      if (!fallback) return { status: "missing", name };
      const lower = name.toLowerCase();
      const alias = ALIASES.get(lower);
      if (alias) return { status: "fallback", name, to: alias };
      for (const [re, to] of HEURISTICS) if (re.test(lower)) return { status: "fallback", name, to };
      return { status: "missing", name };
    },
    list: () => [...known]
  };
}
createCatalog();
const CATALOG = createCatalog();
function extractCode(output) {
  const blocks = [...output.matchAll(/```[A-Za-z0-9_-]*[^\n]*\n([\s\S]*?)```/g)].map((m) => m[1] ?? "");
  if (blocks.length === 0) return output;
  return blocks.reduce((a, b) => b.length > a.length ? b : a, "");
}
function lineStarts(src) {
  const starts = [0];
  for (let i = 0; i < src.length; i++) if (src.charCodeAt(i) === 10) starts.push(i + 1);
  return starts;
}
function classify(source) {
  const r = check(source, { catalog: CATALOG });
  const compiled = compile(r.program, { locate: locator(source), documentId: "corpus", blobIndex: "0" });
  const s = sanity(compiled);
  const ok = r.program.outputs.filter((o) => o.status === "ok").length;
  const errors = r.diagnostics.some((d) => d.severity === "error");
  const warnings = r.diagnostics.some((d) => d.severity === "warning");
  let bucket;
  if (ok === 0) bucket = "rejected";
  else if (errors || ok < r.program.outputs.length || !s.ok) bucket = "partial";
  else if (warnings) bucket = "degraded";
  else bucket = "clean";
  const starts = lineStarts(source);
  const misses = r.diagnostics.filter((d) => d.severity !== "info" || d.id === "I-REG-ALIAS" || d.id === "I-RES-FALLBACK").map((d) => {
    const a = (starts[d.range.start.line] ?? 0) + d.range.start.col;
    const b = (starts[d.range.end.line] ?? 0) + d.range.end.col;
    return `${d.id} ${source.slice(a, Math.min(b, a + 40))}`;
  });
  return { bucket, diagnostics: r.diagnostics, sanity: s, misses };
}
function summarise(results) {
  const buckets = { clean: 0, degraded: 0, partial: 0, rejected: 0 };
  const freq = /* @__PURE__ */ new Map();
  for (const r of results) {
    buckets[r.bucket]++;
    for (const m of new Set(r.misses)) freq.set(m, (freq.get(m) ?? 0) + 1);
  }
  return { total: results.length, buckets, ranking: [...freq].sort((a, b) => b[1] - a[1]) };
}
const MAX_WAV_BYTES = 64 * 1024 * 1024;
class WavError extends Error {
  constructor(message) {
    super(message);
    this.name = "WavError";
  }
}
function tag(b, o) {
  return String.fromCharCode(b[o] ?? 0, b[o + 1] ?? 0, b[o + 2] ?? 0, b[o + 3] ?? 0);
}
function parseWav(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.length > MAX_WAV_BYTES) throw new WavError("The file is larger than 64 MiB.");
  if (bytes.length < 12 || tag(bytes, 0) !== "RIFF" || tag(bytes, 8) !== "WAVE") {
    throw new WavError("Not a RIFF/WAVE file.");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let fmt;
  let data;
  let pos = 12;
  while (pos + 8 <= bytes.length) {
    const id = tag(bytes, pos);
    const size = view.getUint32(pos + 4, true);
    const body = pos + 8;
    if (body + size > bytes.length) {
      if (id === "data" || id === "fmt ") throw new WavError(`The ${id.trim()} chunk is truncated.`);
      break;
    }
    if (id === "fmt ") {
      if (size < 16) throw new WavError("The fmt chunk is too short.");
      let format2 = view.getUint16(body, true);
      if (format2 === 65534) {
        if (size < 40) throw new WavError("The extensible fmt chunk is too short.");
        format2 = view.getUint16(body + 24, true);
      }
      fmt = {
        format: format2,
        channels: view.getUint16(body + 2, true),
        rate: view.getUint32(body + 4, true),
        align: view.getUint16(body + 12, true),
        bits: view.getUint16(body + 14, true)
      };
    } else if (id === "data") {
      data = { offset: body, length: size };
    }
    pos = body + size + (size & 1);
  }
  if (!fmt) throw new WavError("The file has no fmt chunk.");
  if (!data) throw new WavError("The file has no data chunk.");
  const { format, channels, rate: rate2, align, bits } = fmt;
  const float = format === 3 && bits === 32;
  const pcm = format === 1 && (bits === 16 || bits === 24);
  if (!pcm && !float) {
    throw new WavError(
      `Unsupported encoding (format ${String(format)}, ${String(bits)} bits). Use 16-bit or 24-bit PCM, or 32-bit float.`
    );
  }
  if (channels < 1 || channels > 2) throw new WavError(`Unsupported channel count ${String(channels)}.`);
  if (rate2 < 8e3 || rate2 > 192e3) throw new WavError(`Unsupported sample rate ${String(rate2)}.`);
  const bps = bits / 8;
  if (align !== channels * bps) throw new WavError("The block alignment does not match the format.");
  const frames = Math.floor(data.length / align);
  const out = Array.from({ length: channels }, () => new Float32Array(frames));
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < channels; c++) {
      const o = data.offset + i * align + c * bps;
      let v;
      if (float) v = view.getFloat32(o, true);
      else if (bits === 16) v = view.getInt16(o, true) / 32768;
      else {
        const raw = (bytes[o] ?? 0) | (bytes[o + 1] ?? 0) << 8 | (bytes[o + 2] ?? 0) << 16;
        v = (raw << 8 >> 8) / 8388608;
      }
      const ch = out[c];
      if (ch) ch[i] = Number.isFinite(v) ? v : 0;
    }
  }
  return { sampleRate: rate2, channels: out };
}
function encodeWav(w, format = "pcm16") {
  const nCh = w.channels.length;
  const frames = w.channels[0]?.length ?? 0;
  const bps = format === "pcm16" ? 2 : format === "pcm24" ? 3 : 4;
  const dataLen = frames * nCh * bps;
  const buf = new ArrayBuffer(44 + dataLen + (dataLen & 1));
  const v = new DataView(buf);
  const bytes = new Uint8Array(buf);
  const str2 = (o2, s) => {
    for (let i = 0; i < s.length; i++) v.setUint8(o2 + i, s.charCodeAt(i));
  };
  str2(0, "RIFF");
  v.setUint32(4, buf.byteLength - 8, true);
  str2(8, "WAVE");
  str2(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, format === "float32" ? 3 : 1, true);
  v.setUint16(22, nCh, true);
  v.setUint32(24, w.sampleRate, true);
  v.setUint32(28, w.sampleRate * nCh * bps, true);
  v.setUint16(32, nCh * bps, true);
  v.setUint16(34, bps * 8, true);
  str2(36, "data");
  v.setUint32(40, dataLen, true);
  let o = 44;
  for (let i = 0; i < frames; i++) {
    for (const ch of w.channels) {
      const x = Math.max(-1, Math.min(1, ch[i] ?? 0));
      if (format === "float32") v.setFloat32(o, x, true);
      else if (format === "pcm16") v.setInt16(o, Math.round(x < 0 ? x * 32768 : x * 32767), true);
      else {
        const s = Math.round(x < 0 ? x * 8388608 : x * 8388607);
        bytes[o] = s & 255;
        bytes[o + 1] = s >> 8 & 255;
        bytes[o + 2] = s >> 16 & 255;
      }
      o += bps;
    }
  }
  return bytes;
}
const PEAK_TARGET = 10 ** (-1 / 20);
const SILENCE = 1e-3;
const PEAK_TOLERANCE_DB = 0.5;
const DC_TOLERANCE = 5e-3;
const MAX_LEAD_SECONDS = 1e-3;
const MAX_SAMPLE_SECONDS = { impulse: 30, note: 120 };
function frameCount(w) {
  return w.channels[0]?.length ?? 0;
}
function measure(w) {
  const frames = frameCount(w);
  let peak = 0;
  let dc = 0;
  for (const ch of w.channels) {
    let sum = 0;
    for (const v of ch) {
      sum += v;
      peak = Math.max(peak, Math.abs(v));
    }
    if (frames > 0) dc = Math.max(dc, Math.abs(sum / frames));
  }
  let lead = 0;
  while (lead < frames && w.channels.every((ch) => Math.abs(ch[lead] ?? 0) < SILENCE)) lead++;
  return { peak, dc, leadIn: lead / w.sampleRate, seconds: frames / w.sampleRate };
}
function standardIssues(w, kind) {
  const m = measure(w);
  const out = [];
  if (m.peak === 0) out.push("it is silent");
  else {
    const db = 20 * Math.log10(m.peak / PEAK_TARGET);
    if (Math.abs(db) > PEAK_TOLERANCE_DB) out.push(`its peak is ${db.toFixed(1)} dB away from -1 dBFS`);
    if (m.leadIn > MAX_LEAD_SECONDS) out.push(`it starts with ${(m.leadIn * 1e3).toFixed(0)} ms of silence`);
  }
  if (m.dc > DC_TOLERANCE) out.push("it has a DC offset");
  if (m.seconds > MAX_SAMPLE_SECONDS[kind]) {
    out.push(`it is longer than ${String(MAX_SAMPLE_SECONDS[kind])} s`);
  }
  return out;
}
function normalize(w) {
  const frames = frameCount(w);
  const centred = w.channels.map((ch) => {
    let sum = 0;
    for (const v of ch) sum += v;
    const mean = frames > 0 ? sum / frames : 0;
    const out = new Float32Array(frames);
    for (let i = 0; i < frames; i++) out[i] = (ch[i] ?? 0) - mean;
    return out;
  });
  let lead = 0;
  while (lead < frames && centred.every((ch) => Math.abs(ch[lead] ?? 0) < SILENCE)) lead++;
  let peak = 0;
  for (const ch of centred) for (let i = lead; i < frames; i++) peak = Math.max(peak, Math.abs(ch[i] ?? 0));
  const g = peak > 0 ? PEAK_TARGET / peak : 1;
  const len = Math.max(0, frames - lead);
  const channels = centred.map((ch) => {
    const out = new Float32Array(len);
    for (let i = 0; i < len; i++) out[i] = (ch[i + lead] ?? 0) * g;
    return out;
  });
  return { sampleRate: w.sampleRate, channels };
}
const MANIFEST_VERSION = 1;
const FORBIDDEN = /* @__PURE__ */ new Set(["__proto__", "constructor", "prototype"]);
const MAX_ENTRIES = 1024;
const MAX_TAKES = 128;
const HEX64 = /^[0-9a-f]{64}$/;
class ManifestError extends Error {
  constructor(path, message) {
    super(`${path}: ${message}`);
    this.path = path;
    this.name = "ManifestError";
  }
}
function fail(path, msg) {
  throw new ManifestError(path, msg);
}
function obj(v, p) {
  if (typeof v !== "object" || v === null || Array.isArray(v)) fail(p, "expected an object");
  for (const k of Object.keys(v)) if (FORBIDDEN.has(k)) fail(`${p}.${k}`, "forbidden key");
  return v;
}
function arr(v, p, max2) {
  if (!Array.isArray(v)) fail(p, "expected an array");
  if (v.length > max2) fail(p, `more than ${String(max2)} items`);
  return v;
}
function str(v, p) {
  if (typeof v !== "string") fail(p, "expected a string");
  return v;
}
function int(v, p, lo, hi, dflt) {
  if (v === void 0 && dflt !== void 0) return dflt;
  if (typeof v !== "number" || !Number.isInteger(v) || v < lo || v > hi) {
    fail(p, `expected an integer in [${String(lo)}, ${String(hi)}]`);
  }
  return v;
}
function unit(v, p, dflt) {
  if (v === void 0) return dflt;
  if (typeof v !== "number" || !(v >= 0 && v <= 1)) fail(p, "expected a number in [0, 1]");
  return v;
}
function take(v, p) {
  const o = obj(v, p);
  const file2 = str(o.file, `${p}.file`);
  if (!isWavPath(file2)) fail(`${p}.file`, "not a relative .wav path inside the bank");
  const sha256 = str(o.sha256, `${p}.sha256`);
  if (!HEX64.test(sha256)) fail(`${p}.sha256`, "expected 64 lowercase hex digits");
  const lo = int(o.lo, `${p}.lo`, 0, 127, 0);
  const hi = int(o.hi, `${p}.hi`, 0, 127, 127);
  if (lo > hi) fail(p, "lo is above hi");
  const vlo = unit(o.vlo, `${p}.vlo`, 0);
  const vhi = unit(o.vhi, `${p}.vhi`, 1);
  if (vlo > vhi) fail(p, "vlo is above vhi");
  return { file: file2, sha256, root: int(o.root, `${p}.root`, 0, 127, 60), lo, hi, vlo, vhi };
}
function entry(v, p, names) {
  const o = obj(v, p);
  const name = str(o.name, `${p}.name`);
  if (!isSoundName(name)) fail(`${p}.name`, "not a sound name");
  if (names.has(name)) fail(`${p}.name`, `duplicate name ${name}`);
  names.add(name);
  const kind = o.kind === "impulse" || o.kind === "note" ? o.kind : fail(`${p}.kind`, "expected impulse or note");
  const takes = arr(o.takes, `${p}.takes`, MAX_TAKES).map((t, i) => take(t, `${p}.takes[${String(i)}]`));
  if (takes.length === 0) fail(`${p}.takes`, "expected at least one take");
  let loop = null;
  if (o.loop !== void 0 && o.loop !== null) {
    const l = obj(o.loop, `${p}.loop`);
    const start = int(l.start, `${p}.loop.start`, 0, 2 ** 31);
    const end = int(l.end, `${p}.loop.end`, 1, 2 ** 31);
    if (end <= start) fail(`${p}.loop`, "end must be after start");
    loop = { start, end };
  }
  const license = str(o.license, `${p}.license`).trim();
  if (!license) fail(`${p}.license`, 'a licence is required (use "UNKNOWN" until it is known)');
  return {
    name,
    kind,
    takes,
    loop,
    license,
    ...o.consent !== void 0 ? { consent: str(o.consent, `${p}.consent`) } : {},
    ...o.gm !== void 0 ? { gm: int(o.gm, `${p}.gm`, 0, 127) } : {}
  };
}
function parseManifest(raw) {
  const o = obj(raw, "$");
  if (o.v !== MANIFEST_VERSION) fail("$.v", "unsupported manifest version");
  const bank = str(o.bank, "$.bank");
  if (!isSoundName(bank)) fail("$.bank", "not a bank name");
  const gm = o.gm === void 0 ? false : typeof o.gm === "boolean" ? o.gm : fail("$.gm", "expected a boolean");
  const names = /* @__PURE__ */ new Set();
  const entries = arr(o.entries, "$.entries", MAX_ENTRIES).map((e, i) => entry(e, `$.entries[${String(i)}]`, names));
  return { v: 1, bank, gm, entries };
}
function parseManifestText(text) {
  const raw = JSON.parse(text, (k, v) => {
    if (FORBIDDEN.has(k)) fail(k, "forbidden key");
    return v;
  });
  return parseManifest(raw);
}
function toManifestJson(m) {
  return {
    v: m.v,
    bank: m.bank,
    ...m.gm ? { gm: true } : {},
    entries: m.entries.map((e) => ({
      name: e.name,
      kind: e.kind,
      takes: e.takes.map((t) => ({
        file: t.file,
        sha256: t.sha256,
        ...e.kind === "note" ? { root: t.root, lo: t.lo, hi: t.hi } : {},
        ...t.vlo !== 0 || t.vhi !== 1 ? { vlo: t.vlo, vhi: t.vhi } : {}
      })),
      loop: e.loop,
      license: e.license,
      ...e.consent !== void 0 ? { consent: e.consent } : {},
      ...e.gm !== void 0 ? { gm: e.gm } : {}
    }))
  };
}
const INDEX_FORMAT = "tartlet-sample-index";
const sha = (b) => createHash("sha256").update(b).digest("hex");
function slugName(s) {
  return s.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^[^a-z]+/, "").replace(/[-_]+$/, "").slice(0, 64);
}
function parseStem(stem) {
  const parts = stem.toLowerCase().split(/[_\s]+/).filter((p) => p.length > 0);
  let layer = 0;
  let root;
  const last = parts[parts.length - 1];
  if (parts.length > 1 && last !== void 0 && /^v\d{1,2}$/.test(last)) {
    layer = Number(last.slice(1));
    parts.pop();
  }
  const note = parts[parts.length - 1];
  if (parts.length > 1 && note !== void 0 && /^[a-g][#sb]?-?\d$/.test(note)) {
    const m = noteToMidi(note);
    if (m !== null) {
      root = m;
      parts.pop();
    }
  }
  return { name: slugName(parts.join("_")) || "sample", layer, ...root !== void 0 ? { root } : {} };
}
function buildEntry(name, list, forced, license, log) {
  const pitched = forced !== void 0 || list.some((x) => x.info.root !== void 0);
  if (!pitched) {
    log.push(`${name}: impulse, ${String(list.length)} take(s)`);
    const takes2 = list.map((x) => ({
      file: x.file,
      sha256: x.sha256,
      root: 60,
      lo: 0,
      hi: 127,
      vlo: 0,
      vhi: 1
    }));
    return { name, kind: "impulse", takes: takes2, loop: null, license };
  }
  const rootOf2 = (x) => x.info.root ?? forced ?? 60;
  const roots = [...new Set(list.map(rootOf2))].sort((a, b) => a - b);
  const takes = list.map((x) => {
    const r = rootOf2(x);
    const i = roots.indexOf(r);
    const prev = roots[i - 1];
    const next = roots[i + 1];
    const layers = [...new Set(list.filter((y) => rootOf2(y) === r).map((y) => y.info.layer))].sort((a, b) => a - b);
    const j = layers.indexOf(x.info.layer);
    return {
      file: x.file,
      sha256: x.sha256,
      root: r,
      lo: prev === void 0 ? 0 : Math.floor((prev + r) / 2) + 1,
      hi: next === void 0 ? 127 : Math.floor((r + next) / 2),
      vlo: j / layers.length,
      vhi: (j + 1) / layers.length
    };
  });
  log.push(`${name}: note, roots ${roots.join(", ")} (guessed from file names)`);
  return { name, kind: "note", takes, loop: null, license };
}
function readIndex(dir) {
  const p = join(dir, "index.json");
  if (!existsSync(p)) return [];
  const raw = JSON.parse(readFileSync(p, "utf8"));
  return Array.isArray(raw.banks) ? raw.banks.filter((b) => typeof b === "string") : [];
}
function writeIndex(dir, banks) {
  const data = { format: INDEX_FORMAT, v: 1, banks: [...new Set(banks)].sort() };
  writeFileSync(join(dir, "index.json"), `${JSON.stringify(data, null, 2)}
`);
}
function collectionBanks(dir) {
  const listed = readIndex(dir);
  if (listed.length > 0) return listed;
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter(
    (d) => statSync(join(dir, d)).isDirectory() && existsSync(join(dir, d, "manifest.json"))
  );
}
function importSamples(dir, opts2) {
  const log = [];
  const files = readdirSync(dir).filter((f) => /\.wav$/i.test(f)).sort();
  if (files.length === 0) throw new Error(`No .wav files in ${dir}.`);
  const bank = slugName(opts2.bank ?? basename(resolve(dir))) || "bank";
  const bankDir = join(opts2.into, bank);
  mkdirSync(bankDir, { recursive: true });
  let forced;
  if (opts2.root !== void 0) {
    const m = noteToMidi(opts2.root);
    if (m === null) throw new Error(`Unknown root note ${opts2.root}.`);
    forced = m;
  }
  const groups = /* @__PURE__ */ new Map();
  for (const f of files) {
    const stem = f.replace(/\.wav$/i, "");
    let wav;
    try {
      wav = parseWav(readFileSync(join(dir, f)));
    } catch (e) {
      if (!(e instanceof WavError)) throw e;
      log.push(`skipped ${f}: ${e.message}`);
      continue;
    }
    if (wav.sampleRate !== 44100 && wav.sampleRate !== 48e3) {
      log.push(`I-RES-RATE ${f}: ${String(wav.sampleRate)} Hz; the engine resamples it`);
    }
    const info = parseStem(stem);
    const bytes = encodeWav(normalize(wav), "pcm24");
    const out = `${stem.toLowerCase().replace(/#/g, "s").replace(/[^a-z0-9_.-]+/g, "-")}.wav`;
    writeFileSync(join(bankDir, out), bytes);
    const list = groups.get(info.name) ?? [];
    list.push({ info, file: out, sha256: sha(bytes) });
    groups.set(info.name, list);
  }
  const entries = [...groups].map(([name, list]) => buildEntry(name, list, forced, opts2.license ?? "UNKNOWN", log));
  const manifestPath = join(bankDir, "manifest.json");
  let kept = [];
  let gm = false;
  if (existsSync(manifestPath)) {
    const old = parseManifestText(readFileSync(manifestPath, "utf8"));
    kept = old.entries.filter((e) => !groups.has(e.name));
    gm = old.gm;
  }
  const manifest = { v: 1, bank, gm, entries: [...kept, ...entries] };
  writeFileSync(manifestPath, `${JSON.stringify(toManifestJson(manifest), null, 2)}
`);
  writeIndex(opts2.into, [...readIndex(opts2.into), bank]);
  if (opts2.license === void 0) log.push("no --license given: entries are marked UNKNOWN and verify will fail");
  log.push(`wrote ${String(entries.length)} entr${entries.length === 1 ? "y" : "ies"} to ${manifestPath}`);
  return log;
}
function verifyCollection(dir) {
  const problems = [];
  const banks = collectionBanks(dir);
  if (banks.length === 0) problems.push(`no banks found in ${dir}`);
  for (const bank of banks) {
    const mpath = join(dir, bank, "manifest.json");
    if (!existsSync(mpath)) {
      problems.push(`${bank}: manifest.json is missing`);
      continue;
    }
    let m;
    try {
      m = parseManifestText(readFileSync(mpath, "utf8"));
    } catch (e) {
      problems.push(`${bank}: ${e instanceof Error ? e.message : String(e)}`);
      continue;
    }
    for (const e of m.entries) {
      if (e.license === "UNKNOWN") problems.push(`I-RES-LICENSE ${bank}/${e.name}: no licence recorded`);
      for (const t of e.takes) {
        const p = join(dir, bank, t.file);
        if (!existsSync(p)) {
          problems.push(`${bank}/${t.file}: file is missing`);
          continue;
        }
        const bytes = readFileSync(p);
        if (sha(bytes) !== t.sha256) problems.push(`W-RES-HASH ${bank}/${t.file}: hash does not match the manifest`);
        try {
          const issues = standardIssues(parseWav(bytes), e.kind);
          if (issues.length > 0) problems.push(`W-RES-FORMAT ${bank}/${t.file}: ${issues.join("; ")}`);
        } catch (err) {
          problems.push(`W-RES-FORMAT ${bank}/${t.file}: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
    }
  }
  return problems;
}
function listCollection(dir) {
  return collectionBanks(dir).flatMap((bank) => {
    const m = parseManifestText(readFileSync(join(dir, bank, "manifest.json"), "utf8"));
    return m.entries.map((e) => ({
      bank,
      name: e.name,
      kind: e.kind,
      takes: e.takes.length,
      roots: e.kind === "note" ? [...new Set(e.takes.map((t) => t.root))] : [],
      license: e.license
    }));
  });
}
const [cmd, file, ...rest] = process.argv.slice(2);
const opts = { documentId: "cli", blobIndex: "0" };
function load(path) {
  if (!path) {
    console.error("missing file argument");
    process.exit(2);
  }
  return readFileSync(path, "utf8");
}
function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith(".json") ? [p] : [];
  });
}
switch (cmd) {
  case "check": {
    const src = load(file);
    const mi = rest.indexOf("--min-seconds");
    const min2 = mi >= 0 ? Number(rest[mi + 1]) : NaN;
    const target = Number.isFinite(min2) && min2 > 0 ? min2 : void 0;
    const r = check(src, { ...opts, ...target !== void 0 ? { minSeconds: target } : {} });
    if (rest.includes("--json")) {
      console.log(JSON.stringify(r.diagnostics, null, 2));
    } else {
      console.log(
        repairPayload(r, {
          includeBenign: rest.includes("--all"),
          ...target !== void 0 ? { show: ["W-SONG-SHORT"] } : {}
        })
      );
      const len = pieceLength(r.program);
      if (len)
        console.log(`piece: ${String(Math.round(len.cycles * 1e3) / 1e3)} cycles, ${formatDuration(len.seconds)}`);
    }
    process.exitCode = r.diagnostics.some((d) => d.severity === "error") ? 1 : 0;
    break;
  }
  case "ir":
    console.log(encodeProgram(check(load(file), opts).program));
    break;
  case "events": {
    const src = load(file);
    const b = parseDecimal(rest[0] ?? "0") ?? rat(0);
    const e = parseDecimal(rest[1] ?? "1") ?? rat(1);
    const p = compile(check(src, opts).program, { locate: locator(src), ...opts });
    for (const ev of p.query({ begin: b, end: e }, { provenance: false }).events) {
      console.log(
        JSON.stringify({
          whole: ev.whole && [toJson(ev.whole.begin), toJson(ev.whole.end)],
          part: [toJson(ev.part.begin), toJson(ev.part.end)],
          value: ev.value
        })
      );
    }
    break;
  }
  case "sanity": {
    const src = load(file);
    const ci = rest.indexOf("--cycles");
    const asked = ci >= 0 ? Number(rest[ci + 1]) : 4;
    const cycles = Number.isInteger(asked) && asked > 0 ? Math.min(asked, 4096) : 4;
    const program = check(src, opts).program;
    const report = sanity(compile(program, { locate: locator(src), ...opts }), cycles);
    const len = pieceLength(program, report.periods);
    console.log(JSON.stringify({ ...report, length: len && { ...len, text: formatDuration(len.seconds) } }, null, 2));
    process.exitCode = report.ok ? 0 : 1;
    break;
  }
  case "corpus": {
    if (!file) {
      console.error("usage: tartlet corpus <runs-dir>");
      process.exit(2);
    }
    const results = [];
    for (const path of walk(file)) {
      const rec = JSON.parse(readFileSync(path, "utf8"));
      if (typeof rec.output !== "string") continue;
      results.push(classify(extractCode(rec.output)));
    }
    const s = summarise(results);
    console.log(JSON.stringify({ total: s.total, buckets: s.buckets, top: s.ranking.slice(0, 50) }, null, 2));
    break;
  }
  case "prompt":
    console.log(systemPrompt());
    break;
  case "samples": {
    const target = rest[0];
    const flag = (n) => {
      const i = rest.indexOf(`--${n}`);
      return i >= 0 ? rest[i + 1] : void 0;
    };
    if (file === "import") {
      const into = flag("into");
      if (!target || !into) {
        console.error(
          "usage: tartlet samples import <dir> --into <collection> [--bank b] [--license spdx] [--root note]"
        );
        process.exit(2);
      }
      const bank = flag("bank");
      const license = flag("license");
      const root = flag("root");
      const lines = importSamples(target, {
        into,
        ...bank !== void 0 ? { bank } : {},
        ...license !== void 0 ? { license } : {},
        ...root !== void 0 ? { root } : {}
      });
      for (const line of lines) console.log(line);
    } else if (file === "verify" && target) {
      const problems = verifyCollection(target);
      for (const p of problems) console.log(p);
      console.log(problems.length === 0 ? "collection ok" : `${String(problems.length)} problem(s)`);
      process.exitCode = problems.length === 0 ? 0 : 1;
    } else if (file === "list" && target) {
      const rows = listCollection(target);
      if (rest.includes("--json")) console.log(JSON.stringify(rows, null, 2));
      else
        for (const r of rows) {
          const roots = r.roots.length > 0 ? ` roots ${r.roots.join(",")}` : "";
          console.log(`${r.bank}/${r.name}  ${r.kind}  ${String(r.takes)} take(s)${roots}  ${r.license}`);
        }
    } else {
      console.error("usage: tartlet samples <import|verify|list> <dir> [...]");
      process.exitCode = 2;
    }
    break;
  }
  default:
    console.error("usage: tartlet <check|ir|events|sanity|corpus|prompt|samples> [file] [...]");
    process.exitCode = 2;
}
