const __tartletWorkerBlobUrls = new Map();
function __tartletWorkerBlobUrl(key, source) {
  let url = __tartletWorkerBlobUrls.get(key);
  if (!url) {
    url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
    __tartletWorkerBlobUrls.set(key, url);
  }
  return url;
}
class Xe extends Error {
  constructor(e) {
    super(e), this.name = "WavError";
  }
}
function os(n, e) {
  return String.fromCharCode(n[e] ?? 0, n[e + 1] ?? 0, n[e + 2] ?? 0, n[e + 3] ?? 0);
}
function Go(n) {
  const e = n instanceof Uint8Array ? n : new Uint8Array(n);
  if (e.length > 67108864) throw new Xe("The file is larger than 64 MiB.");
  if (e.length < 12 || os(e, 0) !== "RIFF" || os(e, 8) !== "WAVE")
    throw new Xe("Not a RIFF/WAVE file.");
  const t = new DataView(e.buffer, e.byteOffset, e.byteLength);
  let s, r, o = 12;
  for (; o + 8 <= e.length; ) {
    const v = os(e, o), E = t.getUint32(o + 4, !0), y = o + 8;
    if (y + E > e.length) {
      if (v === "data" || v === "fmt ") throw new Xe(`The ${v.trim()} chunk is truncated.`);
      break;
    }
    if (v === "fmt ") {
      if (E < 16) throw new Xe("The fmt chunk is too short.");
      let g = t.getUint16(y, !0);
      if (g === 65534) {
        if (E < 40) throw new Xe("The extensible fmt chunk is too short.");
        g = t.getUint16(y + 24, !0);
      }
      s = {
        format: g,
        channels: t.getUint16(y + 2, !0),
        rate: t.getUint32(y + 4, !0),
        align: t.getUint16(y + 12, !0),
        bits: t.getUint16(y + 14, !0)
      };
    } else v === "data" && (r = { offset: y, length: E });
    o = y + E + (E & 1);
  }
  if (!s) throw new Xe("The file has no fmt chunk.");
  if (!r) throw new Xe("The file has no data chunk.");
  const { format: i, channels: a, rate: c, align: l, bits: h } = s, u = i === 3 && h === 32;
  if (!(i === 1 && (h === 16 || h === 24)) && !u)
    throw new Xe(
      `Unsupported encoding (format ${String(i)}, ${String(h)} bits). Use 16-bit or 24-bit PCM, or 32-bit float.`
    );
  if (a < 1 || a > 2) throw new Xe(`Unsupported channel count ${String(a)}.`);
  if (c < 8e3 || c > 192e3) throw new Xe(`Unsupported sample rate ${String(c)}.`);
  const d = h / 8;
  if (l !== a * d) throw new Xe("The block alignment does not match the format.");
  const m = Math.floor(r.length / l), w = Array.from({ length: a }, () => new Float32Array(m));
  for (let v = 0; v < m; v++)
    for (let E = 0; E < a; E++) {
      const y = r.offset + v * l + E * d;
      let g;
      u ? g = t.getFloat32(y, !0) : h === 16 ? g = t.getInt16(y, !0) / 32768 : g = (((e[y] ?? 0) | (e[y + 1] ?? 0) << 8 | (e[y + 2] ?? 0) << 16) << 8 >> 8) / 8388608;
      const p = w[E];
      p && (p[v] = Number.isFinite(g) ? g : 0);
    }
  return { sampleRate: c, channels: w };
}
const Do = 10 ** (-1 / 20), Bo = 1e-3, ca = 0.5, la = 5e-3, ua = 1e-3, fr = { impulse: 30, note: 120 };
function Fo(n) {
  return n.channels[0]?.length ?? 0;
}
function ha(n) {
  const e = Fo(n);
  let t = 0, s = 0;
  for (const o of n.channels) {
    let i = 0;
    for (const a of o)
      i += a, t = Math.max(t, Math.abs(a));
    e > 0 && (s = Math.max(s, Math.abs(i / e)));
  }
  let r = 0;
  for (; r < e && n.channels.every((o) => Math.abs(o[r] ?? 0) < Bo); ) r++;
  return { peak: t, dc: s, leadIn: r / n.sampleRate, seconds: e / n.sampleRate };
}
function fa(n, e) {
  const t = ha(n), s = [];
  if (t.peak === 0) s.push("it is silent");
  else {
    const r = 20 * Math.log10(t.peak / Do);
    Math.abs(r) > ca && s.push(`its peak is ${r.toFixed(1)} dB away from -1 dBFS`), t.leadIn > ua && s.push(`it starts with ${(t.leadIn * 1e3).toFixed(0)} ms of silence`);
  }
  return t.dc > la && s.push("it has a DC offset"), t.seconds > fr[e] && s.push(`it is longer than ${String(fr[e])} s`), s;
}
function Vo(n) {
  const e = Fo(n), t = n.channels.map((c) => {
    let l = 0;
    for (const f of c) l += f;
    const h = e > 0 ? l / e : 0, u = new Float32Array(e);
    for (let f = 0; f < e; f++) u[f] = (c[f] ?? 0) - h;
    return u;
  });
  let s = 0;
  for (; s < e && t.every((c) => Math.abs(c[s] ?? 0) < Bo); ) s++;
  let r = 0;
  for (const c of t) for (let l = s; l < e; l++) r = Math.max(r, Math.abs(c[l] ?? 0));
  const o = r > 0 ? Do / r : 1, i = Math.max(0, e - s), a = t.map((c) => {
    const l = new Float32Array(i);
    for (let h = 0; h < i; h++) l[h] = (c[h + s] ?? 0) * o;
    return l;
  });
  return { sampleRate: n.sampleRate, channels: a };
}
const zo = 48e3, Uo = 50, Wo = 2e3, da = 0.15, pa = 0.75, dr = 3, jo = 0.25, Ho = 4, ma = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
function ga(n) {
  return 440 * 2 ** ((n - 69) / 12);
}
function ba(n) {
  return 69 + 12 * Math.log2(n / 440);
}
function gd(n) {
  const e = Math.round(n), t = ma[(e % 12 + 12) % 12] ?? "C", s = Math.floor(e / 12) - 1;
  return `${t}${String(s)}`;
}
function gt(n, e, t) {
  return Math.min(t, Math.max(e, n));
}
function va(n) {
  const e = n.channels.length, t = n.channels[0]?.length ?? 0;
  if (e === 0 || t === 0) return new Float32Array(0);
  if (e === 1) return n.channels[0] ?? new Float32Array(0);
  const s = new Float32Array(t), r = 1 / e;
  for (let o = 0; o < t; o++) {
    let i = 0;
    for (const a of n.channels) i += a[o] ?? 0;
    s[o] = i * r;
  }
  return s;
}
function ya(n, e, t, s, r, o) {
  let i = 0;
  for (let d = 0; d < t; d++) {
    const m = n[e + d] ?? 0;
    i += m * m;
  }
  if (Math.sqrt(i / t) < 0.01) return null;
  const a = new Float64Array(r + 1);
  a[0] = 1;
  let c = 0;
  for (let d = 1; d <= r; d++) {
    let m = 0;
    for (let w = 0; w < t; w++) {
      const v = (n[e + w] ?? 0) - (n[e + w + d] ?? 0);
      m += v * v;
    }
    c += m, a[d] = c > 0 ? m * d / c : 1;
  }
  let l = -1;
  for (let d = s; d <= r; d++)
    if ((a[d] ?? 1) < da) {
      for (; d + 1 <= r && (a[d + 1] ?? 1) < (a[d] ?? 1); ) d++;
      l = d;
      break;
    }
  if (l < 0) {
    let d = 1;
    for (let m = s; m <= r; m++) {
      const w = a[m] ?? 1;
      w < d && (d = w, l = m);
    }
  }
  if (l < s) return null;
  const h = a[l] ?? 1;
  let u = l;
  if (l > s && l < r) {
    const d = a[l - 1] ?? h, m = h, w = a[l + 1] ?? h, v = 2 * (2 * m - d - w);
    if (Math.abs(v) > 1e-12) {
      const E = gt((w - d) / v, -0.5, 0.5);
      u = l + E;
    }
  }
  if (u <= 0) return null;
  const f = o / u;
  return f < Uo || f > Wo ? null : { hz: f, clarity: gt(1 - h, 0, 1) };
}
function wa(n) {
  const e = va(n), t = e.length, s = n.sampleRate;
  if (t < 64 || s < 8e3) return { hz: null, clarity: 0, midi: null, cents: 0 };
  const r = Math.max(2, Math.floor(s / Wo)), o = Math.min(Math.ceil(s / Uo), Math.floor(t / 2) - 1);
  if (o <= r) return { hz: null, clarity: 0, midi: null, cents: 0 };
  const i = Math.min(Math.max(o, Math.round(s * 0.03)), t - o);
  if (i < r) return { hz: null, clarity: 0, midi: null, cents: 0 };
  let a = 0;
  for (let O = 0; O < t; O++) a = Math.max(a, Math.abs(e[O] ?? 0));
  if (a < 1e-4) return { hz: null, clarity: 0, midi: null, cents: 0 };
  const c = a * 0.1;
  let l = t - 1;
  for (; l > 0 && Math.abs(e[l] ?? 0) < c; ) l--;
  const h = Math.max(0, Math.min(t - i - o, l - i - o)), u = t > s * 0.08 ? Math.min(Math.round(s * 0.01), h) : 0, f = Math.max(0, h - u), d = f > 0 ? Math.min(5, Math.max(1, Math.floor(f / Math.max(1, Math.floor(i / 2))) + 1)) : 1, m = [];
  let w = 0;
  for (let O = 0; O < d; O++) {
    const T = d === 1 ? u : Math.round(u + f * O / (d - 1)), C = ya(e, T, i, r, o, s);
    C && (C.clarity > w && (w = C.clarity), C.clarity >= pa && m.push(C));
  }
  if (m.length === 0) return { hz: null, clarity: w, midi: null, cents: 0 };
  const v = m.map((O) => O.hz).sort((O, T) => O - T), E = Math.floor(v.length / 2), y = v.length % 2 === 1 ? v[E] ?? 0 : ((v[E - 1] ?? 0) + (v[E] ?? 0)) / 2, g = m.reduce((O, T) => O + T.clarity, 0) / m.length, p = ba(y), k = gt(Math.round(p), 0, 127), A = (p - k) * 100;
  return { hz: y, clarity: g, midi: k, cents: A };
}
function pr(n) {
  if (Math.abs(n) < 1e-8) return 1;
  const e = Math.PI * n;
  return Math.sin(e) / e;
}
function ka(n, e) {
  return Math.abs(n) >= e ? 0 : pr(n) * pr(n / e);
}
function Ma(n, e, t = 1) {
  const s = gt(Math.round(e), 8e3, 192e3), r = Number.isFinite(t) && t > 0 ? gt(t, jo, Ho) : 1, o = n.channels[0]?.length ?? 0;
  if (o === 0) return { sampleRate: s, channels: n.channels.map(() => new Float32Array(0)) };
  if (n.sampleRate === s && Math.abs(r - 1) < 1e-7)
    return { sampleRate: s, channels: n.channels.map((u) => new Float32Array(u)) };
  const i = r * n.sampleRate / s, a = Math.max(1, Math.round(o / i)), c = i > 1 ? 1 / i : 1, l = Math.ceil(dr / c), h = n.channels.map((u) => {
    const f = new Float32Array(a);
    for (let d = 0; d < a; d++) {
      const m = d * i, w = Math.max(0, Math.floor(m - l)), v = Math.min(o - 1, Math.ceil(m + l));
      let E = 0, y = 0;
      for (let g = w; g <= v; g++) {
        const p = ka((m - g) * c, dr);
        E += (u[g] ?? 0) * p, y += p;
      }
      f[d] = y > 1e-12 ? E / y : u[Math.min(o - 1, Math.round(m))] ?? 0;
    }
    return f;
  });
  return { sampleRate: s, channels: h };
}
function xa(n, e = {}) {
  const t = gt(Math.round(e.targetSampleRate ?? zo), 8e3, 192e3), s = e.normalize === !1 ? n : Vo(n), r = wa(s), o = e.kind ?? (r.hz !== null || e.targetRoot !== void 0 ? "note" : "impulse");
  let i = null, a = 1, c = 0;
  if (r.hz !== null && e.retune !== !1) {
    const u = e.targetRoot !== void 0 && Number.isFinite(e.targetRoot) ? gt(Math.round(e.targetRoot), 0, 127) : r.midi ?? 60, f = ga(u);
    a = gt(f / r.hz, jo, Ho), c = 1200 * Math.log2(a), i = u;
  } else e.targetRoot !== void 0 && Number.isFinite(e.targetRoot) ? i = gt(Math.round(e.targetRoot), 0, 127) : o === "note" && (i = 60);
  const l = Ma(s, t, a), h = t / n.sampleRate / a;
  return {
    wav: l,
    calibration: {
      sourceSampleRate: n.sampleRate,
      sampleRate: l.sampleRate,
      detectedHz: r.hz,
      clarity: r.clarity,
      root: i,
      retuneCents: c,
      resampleRatio: h,
      kind: o
    }
  };
}
const is = 2147483647, as = 0x7fffffffn, mr = Number.MAX_SAFE_INTEGER, J = { n: 0, d: 1 }, de = { n: 1, d: 1 };
function st(n) {
  return typeof n.n == "number";
}
function Ve(n) {
  return n <= mr && n >= -mr;
}
function Ea(n, e) {
  for (n = Math.abs(n), e = Math.abs(e); e !== 0; ) {
    const t = n % e;
    n = e, e = t;
  }
  return n;
}
function Sa(n, e) {
  for (n < 0n && (n = -n), e < 0n && (e = -e); e !== 0n; ) {
    const t = n % e;
    n = e, e = t;
  }
  return n;
}
function yt(n, e) {
  if (e === 0) throw new RangeError("Rational: zero denominator");
  if (n === 0) return J;
  e < 0 && (n = -n, e = -e);
  const t = Ea(n, e);
  return t !== 1 && (n /= t, e /= t), e <= is && n <= is && n >= -is ? { n, d: e } : { n: BigInt(n), d: BigInt(e) };
}
function Ft(n, e) {
  if (e === 0n) throw new RangeError("Rational: zero denominator");
  if (n === 0n) return J;
  e < 0n && (n = -n, e = -e);
  const t = Sa(n, e);
  return t !== 1n && (n /= t, e /= t), e <= as && n <= as && n >= -as ? { n: Number(n), d: Number(e) } : { n, d: e };
}
function wt(n) {
  return [BigInt(n.n), BigInt(n.d)];
}
function oe(n, e = 1) {
  if (typeof n == "number" && typeof e == "number") {
    if (!Number.isInteger(n) || !Number.isInteger(e)) throw new RangeError("rat: integer components required");
    if (Ve(n) && Ve(e)) return yt(n, e);
  }
  return Ft(BigInt(n), BigInt(e));
}
function rn(n) {
  if (typeof n != "object" || n === null) return !1;
  const e = n;
  return typeof e.n == "number" && typeof e.d == "number" || typeof e.n == "bigint" && typeof e.d == "bigint";
}
function X(n, e) {
  if (st(n) && st(e))
    if (n.d === e.d) {
      const i = n.n + e.n;
      if (Ve(i)) return yt(i, n.d);
    } else {
      const i = n.n * e.d, a = e.n * n.d, c = n.d * e.d;
      if (Ve(i) && Ve(a) && Ve(c) && Ve(i + a)) return yt(i + a, c);
    }
  const [t, s] = wt(n), [r, o] = wt(e);
  return Ft(t * o + r * s, s * o);
}
function on(n) {
  return st(n) ? n.n === 0 ? J : { n: -n.n, d: n.d } : { n: -n.n, d: n.d };
}
function ce(n, e) {
  return X(n, on(e));
}
function Pe(n, e) {
  if (st(n) && st(e)) {
    const i = n.n * e.n, a = n.d * e.d;
    if (Ve(i) && Ve(a)) return yt(i, a);
  }
  const [t, s] = wt(n), [r, o] = wt(e);
  return Ft(t * r, s * o);
}
function be(n, e) {
  if (Be(e)) throw new RangeError("Rational: division by zero");
  if (st(n) && st(e)) {
    const i = n.n * e.d, a = n.d * e.n;
    if (Ve(i) && Ve(a)) return yt(i, a);
  }
  const [t, s] = wt(n), [r, o] = wt(e);
  return Ft(t * o, s * r);
}
function Rn(n, e) {
  if (st(n) && st(e)) {
    const c = n.n * e.d, l = e.n * n.d;
    if (Ve(c) && Ve(l)) return c < l ? -1 : c > l ? 1 : 0;
  }
  const [t, s] = wt(n), [r, o] = wt(e), i = t * o, a = r * s;
  return i < a ? -1 : i > a ? 1 : 0;
}
const it = (n, e) => Rn(n, e) === 0, ae = (n, e) => Rn(n, e) < 0, Oe = (n, e) => Rn(n, e) <= 0, Ks = (n, e) => Rn(n, e) > 0, Qs = (n, e) => Rn(n, e) >= 0, Bt = (n, e) => Oe(n, e) ? n : e, Xn = (n, e) => Qs(n, e) ? n : e;
function Be(n) {
  return st(n) ? n.n === 0 : n.n === 0n;
}
function ge(n) {
  if (st(n)) {
    const r = n.n % n.d;
    let o = (n.n - r) / n.d;
    return r < 0 && (o -= 1), yt(o, 1);
  }
  const [e, t] = wt(n);
  let s = e / t;
  return e % t !== 0n && e < 0n && (s -= 1n), Ft(s, 1n);
}
function Aa(n) {
  return on(ge(on(n)));
}
function F(n) {
  return Number(n.n) / Number(n.d);
}
function Ue(n) {
  return st(n) ? n.d === 1 ? String(n.n) : `${String(n.n)}/${String(n.d)}` : `${n.n.toString()}/${n.d.toString()}`;
}
function bt(n, e = 1e6) {
  if (!Number.isFinite(n)) throw new RangeError("fromFloat: non-finite");
  if (Number.isInteger(n) && Ve(n)) return yt(n, 1);
  let t = 0, s = 1, r = 1, o = 0, i = n;
  for (let a = 0; a < 64; a++) {
    const c = Math.floor(i), l = c * s + t, h = c * o + r;
    if (h > e || !Ve(l)) break;
    t = s, s = l, r = o, o = h;
    const u = i - c;
    if (u < 1e-12) break;
    i = 1 / u;
  }
  return o === 0 ? yt(Math.round(n), 1) : yt(s, o);
}
const gr = /^\d*$/, Ta = /^[+-]?\d+$/;
function Ae(n) {
  let e = n, t = !1;
  (e.startsWith("+") || e.startsWith("-")) && (t = e.startsWith("-"), e = e.slice(1));
  let s = "0";
  const r = e.search(/[eE]/);
  if (r >= 0 && (s = e.slice(r + 1), e = e.slice(0, r), !Ta.test(s)))
    return null;
  const o = e.indexOf("."), i = o >= 0 ? e.slice(0, o) : e, a = o >= 0 ? e.slice(o + 1) : "";
  if (!gr.test(i) || !gr.test(a) || i === "" && a === "") return null;
  const c = Number(s) - a.length;
  if (Math.abs(c) > 40) return null;
  let l = BigInt(i + a || "0");
  return t && (l = -l), c >= 0 ? Ft(l * 10n ** BigInt(c), 1n) : Ft(l, 10n ** BigInt(-c));
}
function Ye(n) {
  const e = [];
  let t = n.begin;
  for (; ae(t, n.end); ) {
    const s = Bt(X(ge(t), de), n.end);
    e.push({ begin: t, end: s }), t = s;
  }
  return e;
}
function at(n, e) {
  const t = Xn(n.begin, e.begin), s = Bt(n.end, e.end);
  return ae(t, s) ? { begin: t, end: s } : null;
}
function rt(n, e) {
  return { begin: e(n.begin), end: e(n.end) };
}
const br = BigInt(Number.MAX_SAFE_INTEGER);
function vr(n) {
  return typeof n == "number" ? n : n <= br && n >= -br ? Number(n) : n.toString();
}
function bd(n) {
  return [vr(n.n), vr(n.d)];
}
function Yn(n, e) {
  return n.a === n.b ? n.a : n.a + (n.b - n.a) * (e - n.c0) / (n.c1 - n.c0);
}
function yr(n, e, t) {
  if (n.a === n.b) return (t - e) / n.a;
  const s = (n.b - n.a) / (n.c1 - n.c0);
  return Math.log(Yn(n, t) / Yn(n, e)) / s;
}
function Kn(n, e) {
  const t = F(e), s = [], r = n[0];
  if (!r)
    s.push({ c0: -1 / 0, c1: 1 / 0, a: t, b: t });
  else {
    s.push({ c0: -1 / 0, c1: F(r.cycle), a: t, b: t });
    for (let c = 0; c + 1 < n.length; c++) {
      const l = n[c], h = n[c + 1];
      if (!l || !h) continue;
      const u = F(l.cycle), f = F(h.cycle);
      f > u && s.push({ c0: u, c1: f, a: F(l.cps), b: F(h.cps) });
    }
    const i = n[n.length - 1] ?? r, a = F(i.cps);
    s.push({ c0: F(i.cycle), c1: 1 / 0, a, b: a });
  }
  const o = (i, a) => {
    let c = 0;
    for (const l of s) {
      const h = Math.max(i, l.c0), u = Math.min(a, l.c1);
      u > h && (c += yr(l, h, u));
    }
    return c;
  };
  return {
    seconds: (i) => i >= 0 ? o(0, i) : -o(i, 0),
    cycle: (i) => {
      const a = s[0];
      if (i <= 0 || !a) return i * (a?.a ?? t);
      let c = i, l = 0;
      for (const h of s) {
        if (h.c1 <= l) continue;
        const u = Math.max(l, h.c0), f = Number.isFinite(h.c1) ? yr(h, u, h.c1) : 1 / 0;
        if (c <= f) {
          const d = Yn(h, u);
          if (h.a === h.b) return u + c * d;
          const m = (h.b - h.a) / (h.c1 - h.c0);
          return u + (d * Math.exp(m * c) - d) / m;
        }
        c -= f, l = h.c1;
      }
      return l;
    },
    cps: (i) => {
      for (const a of s) if (i >= a.c0 && i < a.c1) return Yn(a, i);
      return s[s.length - 1]?.a ?? t;
    }
  };
}
const Ra = 256, Na = 2048, Ia = 2 * 1024 * 1024, Pa = /^[A-Za-z0-9_.-]+$/, Ca = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/, Oa = /^[\x21-\x7E]+$/, wr = /^[A-Za-z0-9._~:%+-]+$/, $a = /^\d{1,5}$/, La = /^[A-Za-z0-9+/=]+$/, qa = /^[A-Za-z0-9.+-]+$/;
function Xo(n) {
  for (let e = 0; e < n.length; e++) {
    const t = n[e];
    if (t === '"' || t === "'" || t === "<" || t === ">" || t === "\\") return !0;
  }
  return !1;
}
function Yo(n) {
  const e = n.toLowerCase(), t = e.startsWith("https://") ? n.slice(8) : e.startsWith("http://") ? n.slice(7) : "";
  if (t.length === 0 || Xo(t)) return !1;
  let s = t.length;
  for (const i of ["/", "?", "#"]) {
    const a = t.indexOf(i);
    a >= 0 && a < s && (s = a);
  }
  const r = t.slice(0, s);
  if (r.length === 0) return !1;
  const o = r.lastIndexOf(":");
  if (o >= 0) {
    const i = r.slice(0, o), a = r.slice(o + 1);
    return i.length > 0 && wr.test(i) && $a.test(a);
  }
  return wr.test(r);
}
function _a(n) {
  const e = n.slice(5);
  if (Xo(e)) return !1;
  if (e.toLowerCase().startsWith("null/")) return e.length > 5;
  if (!Yo(e)) return !1;
  const t = e.indexOf("/", e.indexOf("://") + 3);
  return t >= 0 && t < e.length - 1;
}
function Ga(n) {
  if (n.length > Ia) return !1;
  const e = n.indexOf(",");
  if (e < 0) return !1;
  const t = n.slice(5, e).toLowerCase(), s = n.slice(e + 1);
  if (!t.startsWith("audio/") || !t.endsWith(";base64") || s.length === 0) return !1;
  const o = t.slice(6, -7).split(";", 1)[0] ?? "";
  return qa.test(o) && La.test(s);
}
function Zs(n) {
  if (n.length === 0 || n.length > Ra) return !1;
  let e = n.startsWith("./") ? n.slice(2) : n;
  return e.endsWith("/") && (e = e.slice(0, -1)), e.length === 0 ? !1 : e.split("/").every((t) => Pa.test(t) && t !== "." && t !== "..");
}
function Qn(n) {
  return Ca.test(n);
}
function Da(n) {
  return Zs(n) && (n.endsWith("/") || /\.json$/i.test(n));
}
function Ko(n) {
  return Zs(n) && !n.endsWith("/") && /\.wav$/i.test(n);
}
function Ba(n) {
  if (n.length === 0) return !1;
  const e = n.toLowerCase();
  if (e.startsWith("data:")) return Ga(n);
  if (n.length > Na || !Oa.test(n)) return !1;
  if (e.startsWith("https://") || e.startsWith("http://")) return Yo(n);
  if (e.startsWith("blob:")) return _a(n);
  if (n.startsWith("//") || n.includes(":")) return !1;
  const s = (n.startsWith("/") ? n.slice(1) : n).split(/[?#]/, 1)[0] ?? "";
  return Zs(s) && !s.endsWith("/");
}
const Qo = {
  maxSourceBytes: 65536,
  maxNestingDepth: 32,
  maxStepMultiplier: 1024,
  cpsRange: [1e-3, 100],
  maxEvalSteps: 2e5,
  maxEventsPerWindow: 2048,
  maxDenominator: 10n ** 9n,
  maxExpandedNodes: 1e4
}, Fa = 1, Zo = /* @__PURE__ */ new Set(["__proto__", "constructor", "prototype"]), Va = 1024, za = 128, Ua = /^[0-9a-f]{64}$/;
class Jo extends Error {
  constructor(e, t) {
    super(`${e}: ${t}`), this.path = e, this.name = "ManifestError";
  }
}
function Re(n, e) {
  throw new Jo(n, e);
}
function Zn(n, e) {
  (typeof n != "object" || n === null || Array.isArray(n)) && Re(e, "expected an object");
  for (const t of Object.keys(n)) Zo.has(t) && Re(`${e}.${t}`, "forbidden key");
  return n;
}
function ei(n, e, t) {
  return Array.isArray(n) || Re(e, "expected an array"), n.length > t && Re(e, `more than ${String(t)} items`), n;
}
function nn(n, e) {
  return typeof n != "string" && Re(e, "expected a string"), n;
}
function sn(n, e, t, s, r) {
  return n === void 0 && r !== void 0 ? r : ((typeof n != "number" || !Number.isInteger(n) || n < t || n > s) && Re(e, `expected an integer in [${String(t)}, ${String(s)}]`), n);
}
function kr(n, e, t) {
  return n === void 0 ? t : ((typeof n != "number" || !(n >= 0 && n <= 1)) && Re(e, "expected a number in [0, 1]"), n);
}
function Wa(n, e) {
  const t = Zn(n, e), s = nn(t.file, `${e}.file`);
  Ko(s) || Re(`${e}.file`, "not a relative .wav path inside the bank");
  const r = nn(t.sha256, `${e}.sha256`);
  Ua.test(r) || Re(`${e}.sha256`, "expected 64 lowercase hex digits");
  const o = sn(t.lo, `${e}.lo`, 0, 127, 0), i = sn(t.hi, `${e}.hi`, 0, 127, 127);
  o > i && Re(e, "lo is above hi");
  const a = kr(t.vlo, `${e}.vlo`, 0), c = kr(t.vhi, `${e}.vhi`, 1);
  return a > c && Re(e, "vlo is above vhi"), { file: s, sha256: r, root: sn(t.root, `${e}.root`, 0, 127, 60), lo: o, hi: i, vlo: a, vhi: c };
}
function ja(n, e, t) {
  const s = Zn(n, e), r = nn(s.name, `${e}.name`);
  Qn(r) || Re(`${e}.name`, "not a sound name"), t.has(r) && Re(`${e}.name`, `duplicate name ${r}`), t.add(r);
  const o = s.kind === "impulse" || s.kind === "note" ? s.kind : Re(`${e}.kind`, "expected impulse or note"), i = ei(s.takes, `${e}.takes`, za).map((l, h) => Wa(l, `${e}.takes[${String(h)}]`));
  i.length === 0 && Re(`${e}.takes`, "expected at least one take");
  let a = null;
  if (s.loop !== void 0 && s.loop !== null) {
    const l = Zn(s.loop, `${e}.loop`), h = sn(l.start, `${e}.loop.start`, 0, 2 ** 31), u = sn(l.end, `${e}.loop.end`, 1, 2 ** 31);
    u <= h && Re(`${e}.loop`, "end must be after start"), a = { start: h, end: u };
  }
  const c = nn(s.license, `${e}.license`).trim();
  return c || Re(`${e}.license`, 'a licence is required (use "UNKNOWN" until it is known)'), {
    name: r,
    kind: o,
    takes: i,
    loop: a,
    license: c,
    ...s.consent !== void 0 ? { consent: nn(s.consent, `${e}.consent`) } : {},
    ...s.gm !== void 0 ? { gm: sn(s.gm, `${e}.gm`, 0, 127) } : {}
  };
}
function Ha(n) {
  const e = Zn(n, "$");
  e.v !== Fa && Re("$.v", "unsupported manifest version");
  const t = nn(e.bank, "$.bank");
  Qn(t) || Re("$.bank", "not a bank name");
  const s = e.gm === void 0 ? !1 : typeof e.gm == "boolean" ? e.gm : Re("$.gm", "expected a boolean"), r = /* @__PURE__ */ new Set(), o = ei(e.entries, "$.entries", Va).map((i, a) => ja(i, `$.entries[${String(a)}]`, r));
  return { v: 1, bank: t, gm: s, entries: o };
}
function Xa(n) {
  const e = JSON.parse(n, (t, s) => (Zo.has(t) && Re(t, "forbidden key"), s));
  return Ha(e);
}
const Mr = 24, Un = (n, e, t) => Math.min(t, Math.max(e, n));
function ti(n) {
  const e = n !== void 0 && Number.isFinite(n) ? Math.abs(n) : 1;
  return Un(e, 0.125, 8);
}
function Ya(n, e) {
  const t = Math.max(1, Math.floor(n));
  return { take: ((e.n !== void 0 && Number.isFinite(e.n) ? Math.floor(e.n) : 0) % t + t) % t, rate: ti(e.speed) };
}
function Ka(n, e) {
  const t = n[0];
  if (!t) return null;
  const s = e.note !== void 0 && Number.isFinite(e.note) ? e.note : t.root, r = Un(e.velocity !== void 0 && Number.isFinite(e.velocity) ? e.velocity : 1, 0, 1);
  let o = n.flatMap((h, u) => h.lo <= s && s <= h.hi && h.vlo <= r && r <= h.vhi ? [u] : []);
  if (o.length === 0) {
    let h = t.root;
    for (const u of n) {
      const f = Math.abs(u.root - s), d = Math.abs(h - s);
      (f < d || f === d && u.root < h) && (h = u.root);
    }
    o = n.flatMap((u, f) => u.root === h ? [f] : []);
  }
  const i = Un(e.rseed !== void 0 && Number.isFinite(e.rseed) ? e.rseed : 0, 0, 1), a = o[Math.min(o.length - 1, Math.floor(i * o.length))] ?? 0, c = n[a]?.root ?? t.root, l = Un(s - c, -Mr, Mr);
  return { take: a, rate: 2 ** (l / 12) * ti(e.speed) };
}
const Qa = /* @__PURE__ */ new Map([
  [35, "kick"],
  [36, "kick"],
  [37, "rim"],
  [38, "snare"],
  [39, "clap"],
  [40, "snare"],
  [41, "tom"],
  [42, "hat"],
  [43, "tom"],
  [44, "hat"],
  [45, "tom"],
  [46, "openhat"],
  [47, "tom"],
  [48, "tom"],
  [49, "crash"],
  [50, "tom"],
  [51, "ride"],
  [57, "crash"],
  [59, "ride"]
]);
async function Za(n) {
  const e = n instanceof Uint8Array ? n : new Uint8Array(n), t = new Uint8Array(e.byteLength);
  t.set(e);
  const s = await crypto.subtle.digest("SHA-256", t);
  return [...new Uint8Array(s)].map((r) => r.toString(16).padStart(2, "0")).join("");
}
function Ja(n) {
  const e = n.lastIndexOf("/");
  return e < 0 ? "" : n.slice(0, e + 1);
}
function ec(n, e) {
  const t = n.startsWith("./") ? n.slice(2) : n, s = e.startsWith("./") ? e.slice(2) : e;
  return `${t}${s}`;
}
class Sn {
  #e = /* @__PURE__ */ new Map();
  #t = /* @__PURE__ */ new Set();
  #s = !1;
  get(e) {
    return this.#e.get(e);
  }
  set(e) {
    this.#e.set(e.name, e), this.#t.delete(e.name);
  }
  markPending(e) {
    this.#e.has(e) || this.#t.add(e);
  }
  clearPending(e) {
    this.#t.delete(e);
  }
  isPending(e) {
    return this.#t.has(e);
  }
  get pendingCount() {
    return this.#t.size;
  }
  enableGm() {
    this.#s = !0;
  }
  /** The entry a General MIDI percussion note plays, if any. */
  gmName(e) {
    for (const s of this.#e.values()) if (s.gm === e) return s.name;
    if (!this.#s) return;
    const t = Qa.get(e);
    return t !== void 0 && this.#e.has(t) ? t : void 0;
  }
  names() {
    return [...this.#e.keys()];
  }
  get size() {
    return this.#e.size;
  }
}
function ni(n) {
  return n.filter((e) => e.kind === "wav" || e.kind === "bank" || e.kind === "clip");
}
async function tc(n, e) {
  try {
    return Go(n);
  } catch (t) {
    if (!(t instanceof Xe)) throw t;
    if (e) {
      const s = await e(n);
      if (s) return s;
    }
    throw t;
  }
}
async function Js(n, e, t, s = {}) {
  const r = await tc(t, s.decodeAudio), { wav: o, calibration: i } = xa(r, s), a = {
    name: n,
    kind: i.kind,
    license: "",
    takes: [{ file: e, wav: o, root: i.root ?? 60, lo: 0, hi: 127, vlo: 0, vhi: 1 }],
    calibration: i
  };
  return s.library?.set(a), a;
}
async function si(n, e, t = {}) {
  const r = await (t.fetchBytes ?? (async (o) => {
    const i = await fetch(o);
    return i.ok ? await i.arrayBuffer() : null;
  }))(e);
  if (!r) throw new Error(`Clip at \`${e}\` could not be loaded.`);
  return Js(n, e, r, t);
}
async function Nn(n, e) {
  try {
    return await n(e);
  } catch {
    return null;
  }
}
class nc {
  constructor(e, t, s, r, o, i) {
    this.fetchBytes = e, this.library = t, this.verifyHash = s, this.targetSampleRate = r, this.fetchUrl = o, this.decodeAudio = i;
  }
  diagnostics = [];
  note(e, t, s) {
    this.diagnostics.push({ id: e, severity: e === "I-RES-LICENSE" ? "info" : "warning", message: t, resource: s });
  }
  decode(e, t, s, r) {
    let o;
    try {
      o = Go(e);
    } catch (a) {
      if (!(a instanceof Xe)) throw a;
      this.note("W-RES-FORMAT", `\`${s}\`: ${a.message} It is not played.`, r);
      return;
    }
    const i = fa(o, t);
    return i.length === 0 ? o : (this.note("W-RES-FORMAT", `\`${s}\` breaks the sample standard (${i.join("; ")}); it is normalised.`, r), Vo(o));
  }
  async clip(e) {
    const t = e.name;
    if (t === void 0) return;
    const s = await Nn(this.fetchUrl, e.spec);
    if (!s) {
      this.note("W-RES-MISSING", `\`${e.spec}\` could not be loaded, so \`${t}\` is silent.`, e), this.library.clearPending(t);
      return;
    }
    try {
      await Js(t, e.spec, s, {
        targetSampleRate: this.targetSampleRate,
        ...e.root !== void 0 ? { targetRoot: e.root } : void 0,
        ...this.decodeAudio ? { decodeAudio: this.decodeAudio } : void 0,
        library: this.library
      });
    } catch (r) {
      if (!(r instanceof Xe)) throw r;
      this.note("W-RES-FORMAT", `\`${e.spec}\`: ${r.message} It is not played.`, e), this.library.clearPending(t);
    }
  }
  async wav(e) {
    const t = e.name;
    if (t === void 0) return;
    const s = await Nn(this.fetchBytes, e.spec), r = s ? this.decode(s, "impulse", e.spec, e) : void 0;
    if (s || this.note("W-RES-MISSING", `\`${e.spec}\` could not be loaded, so \`${t}\` is silent.`, e), !r) {
      this.library.clearPending(t);
      return;
    }
    this.library.set({
      name: t,
      kind: "impulse",
      license: "",
      takes: [{ file: e.spec, wav: r, root: 60, lo: 0, hi: 127, vlo: 0, vhi: 1 }]
    });
  }
  async bank(e) {
    const t = e.spec.endsWith("/") ? `${e.spec}manifest.json` : e.spec, s = Ja(t), r = await Nn(this.fetchBytes, t);
    if (!r) {
      this.note("W-RES-MISSING", `The bank manifest \`${t}\` could not be loaded.`, e);
      return;
    }
    let o;
    try {
      o = Xa(new TextDecoder().decode(r));
    } catch (i) {
      if (!(i instanceof Jo || i instanceof SyntaxError)) throw i;
      this.note("W-RES-FORMAT", `The bank manifest \`${t}\` is invalid: ${i.message}`, e);
      return;
    }
    o.gm && this.library.enableGm();
    for (const i of o.entries) {
      i.license === "UNKNOWN" && this.note("I-RES-LICENSE", `\`${i.name}\` in bank \`${o.bank}\` has no licence recorded.`, e);
      const a = [];
      for (const c of i.takes) {
        const l = ec(s, c.file), h = await Nn(this.fetchBytes, l);
        if (!h) {
          this.note("W-RES-MISSING", `\`${l}\` could not be loaded.`, e);
          continue;
        }
        if (this.verifyHash && await Za(h) !== c.sha256) {
          this.note("W-RES-HASH", `\`${l}\` does not match its manifest hash, so it is not played.`, e);
          continue;
        }
        const u = this.decode(h, i.kind, l, e);
        if (!u) continue;
        const f = u.channels[0]?.length ?? 0, d = i.loop && Math.min(i.loop.end, f) > i.loop.start ? { start: i.loop.start, end: Math.min(i.loop.end, f) } : void 0;
        a.push({
          file: l,
          wav: u,
          root: c.root,
          lo: c.lo,
          hi: c.hi,
          vlo: c.vlo,
          vhi: c.vhi,
          ...d ? { loop: d } : {}
        });
      }
      a.length > 0 && this.library.set({
        name: i.name,
        kind: i.kind,
        takes: a,
        license: i.license,
        ...i.gm !== void 0 ? { gm: i.gm } : {}
      });
    }
  }
}
async function sc(n, e, t = {}) {
  const s = new nc(
    e,
    t.library ?? new Sn(),
    t.verifyHash !== !1,
    t.targetSampleRate ?? zo,
    t.fetchUrl ?? e,
    t.decodeAudio
  ), r = ni(n);
  for (const o of r)
    (o.kind === "wav" || o.kind === "clip") && o.name !== void 0 && s.library.markPending(o.name);
  for (const o of r)
    o.kind === "wav" ? await s.wav(o) : o.kind === "clip" ? await s.clip(o) : await s.bank(o);
  return { library: s.library, diagnostics: s.diagnostics };
}
function Xt(n, e) {
  return n.tempo ? n.t0 + n.tempo.seconds(F(e)) - n.tempo.seconds(F(n.cycle0)) : n.t0 + F(ce(e, n.cycle0)) / F(n.cps);
}
function In(n, e) {
  return n.tempo ? n.tempo.cycle(n.tempo.seconds(F(n.cycle0)) + e - n.t0) : F(n.cycle0) + (e - n.t0) * F(n.cps);
}
function rc(n, e) {
  return n.length === e.length && n.every((t, s) => {
    const r = e[s];
    return r !== void 0 && it(t.cycle, r.cycle) && it(t.cps, r.cps);
  });
}
function xr(n) {
  return n instanceof Map;
}
class oc {
  constructor(e) {
    this.opts = e, this.points = e.tempo ?? [], this.clock = this.anchored(0, J, e.cps);
  }
  cursor = J;
  points;
  clock;
  timer;
  busy = !1;
  generation = 0;
  currentControls = /* @__PURE__ */ new Map();
  injected = [];
  get mapping() {
    return this.clock;
  }
  get running() {
    return this.timer !== void 0;
  }
  get controls() {
    return this.currentControls;
  }
  /** The current cycle position (approximate, for display only). */
  position() {
    return In(this.clock, this.opts.now());
  }
  start(e = this.cursor) {
    this.timer === void 0 && (this.generation++, this.cursor = e, this.clock = this.anchored(this.opts.now() + 0.05, e, this.clock.cps), this.tick(), this.timer = setInterval(
      () => {
        this.tick();
      },
      (this.opts.interval ?? 0.025) * 1e3
    ));
  }
  stop() {
    this.generation++, this.timer !== void 0 && clearInterval(this.timer), this.timer = void 0, this.injected = [];
  }
  /** Replaces the live control map and forwards it to `onControls` (if provided). */
  setControls(e) {
    const t = /* @__PURE__ */ new Map(), s = xr(e) ? e.entries() : Object.entries(e);
    for (const [r, o] of s)
      o !== void 0 && t.set(r, o);
    this.currentControls = t, this.opts.onControls?.(t);
  }
  /** Merges control updates into the live control map and forwards the result to `onControls`. */
  updateControls(e) {
    const t = new Map(this.currentControls), s = xr(e) ? e.entries() : Object.entries(e);
    for (const [r, o] of s)
      o === void 0 ? t.delete(r) : t.set(r, o);
    this.currentControls = t, this.opts.onControls?.(t);
  }
  /** Queues an imperative one-shot or grid-quantized event for dispatch in time order. */
  inject(e, t) {
    const s = t?.quantize;
    if (s !== void 0 && ae(s, J))
      throw new RangeError("Scheduler.inject: quantize must be non-negative");
    if (t?.durationSeconds !== void 0 && !Number.isFinite(t.durationSeconds))
      throw new RangeError("Scheduler.inject: durationSeconds must be finite");
    let r = this.cursor;
    if (this.running) {
      const i = bt(Math.max(F(this.clock.cycle0), In(this.clock, this.opts.now())), 1e3);
      r = Xn(r, i);
    }
    const o = s !== void 0 && Ks(s, J) ? Pe(Aa(be(r, s)), s) : r;
    this.injected.push({
      begin: o,
      value: e,
      ...t?.durationCycles !== void 0 ? { durationCycles: t.durationCycles } : {},
      ...t?.durationSeconds !== void 0 ? { durationSeconds: t.durationSeconds } : {}
    });
  }
  /** Re-anchors at the cursor. The event graph is untouched. */
  setCps(e) {
    this.setTempo(e, this.points);
  }
  /** Re-anchors at the cursor with a new base tempo and tempo map. */
  setTempo(e, t = []) {
    if (it(e, this.clock.cps) && rc(t, this.points)) return;
    const s = Xt(this.clock, this.cursor);
    this.points = t, this.clock = this.anchored(s, this.cursor, e);
  }
  anchored(e, t, s) {
    return this.points.length > 0 ? { t0: e, cycle0: t, cps: s, tempo: Kn(this.points, s) } : { t0: e, cycle0: t, cps: s };
  }
  tick() {
    if (this.busy) return;
    const e = this.clock, t = this.opts.now() + (this.opts.lookahead ?? 0.1), s = e.tempo ? In(e, t) - F(e.cycle0) : (t - e.t0) * F(e.cps), r = X(e.cycle0, bt(Math.max(0, s), 1e3));
    if (Oe(r, this.cursor)) return;
    const o = this.cursor;
    this.cursor = r;
    const i = this.currentControls, a = this.generation;
    this.busy = !0, Promise.resolve().then(() => this.opts.query({ begin: o, end: r }, i)).then(
      (c) => {
        if (a !== this.generation) return;
        const l = [];
        for (const h of c) {
          if (!h.whole || !it(h.part.begin, h.whole.begin)) continue;
          const u = Xt(e, h.whole.begin), f = e.tempo ? Xt(e, h.whole.end) - u : F(ce(h.whole.end, h.whole.begin)) / F(e.cps);
          l.push([h, u, f]);
        }
        if (this.injected.length > 0) {
          const h = [];
          for (const u of this.injected) {
            if (!ae(u.begin, r)) {
              h.push(u);
              continue;
            }
            const f = Xt(e, u.begin);
            let d;
            if (u.durationCycles !== void 0)
              d = X(u.begin, ae(u.durationCycles, J) ? J : u.durationCycles);
            else if (u.durationSeconds !== void 0) {
              const E = Math.max(0, u.durationSeconds), y = e.tempo ? bt(Math.max(0, In(e, f + E) - F(u.begin)), 1e6) : bt(E * F(e.cps), 1e6);
              d = X(u.begin, y);
            } else
              d = X(u.begin, de);
            const m = { begin: u.begin, end: d }, w = { whole: m, part: m, value: u.value, provenance: [] }, v = e.tempo ? Xt(e, d) - f : F(ce(d, u.begin)) / F(e.cps);
            l.push([w, f, v]);
          }
          this.injected = h;
        }
        l.sort((h, u) => h[1] - u[1]);
        for (const [h, u, f] of l) this.opts.onEvent(h, u, f);
      },
      (c) => this.opts.onError?.(c)
    ).finally(() => {
      this.busy = !1;
    });
  }
}
const ri = ["sine", "square", "triangle", "sawtooth"], oi = ["bd", "sd", "hh", "oh", "cp", "rim", "lt", "mt", "ht", "cr", "rd"], ii = ["white", "pink", "brown"], ai = ["voice", "aah", "ooh", "hum", "whisper", "choir"], ci = ["rain", "wind", "fire", "stream", "surf", "crowd"], li = ["drip", "click", "tick", "creak", "step"], ui = ["bird", "insect", "engine"], ic = [
  ...oi.map((n) => ({
    name: n,
    kind: "drum",
    license: "Apache-2.0",
    provenance: "synthesized in @tartlet/webaudio"
  })),
  ...ri.map((n) => ({
    name: n,
    kind: "oscillator",
    license: "Apache-2.0",
    provenance: "Web Audio oscillator"
  })),
  ...ii.map((n) => ({
    name: n,
    kind: "noise",
    license: "Apache-2.0",
    provenance: "generated deterministically in @tartlet/webaudio"
  })),
  ...ai.map((n) => ({
    name: n,
    kind: "voice",
    license: "Apache-2.0",
    provenance: "glottal source and formant filters synthesized in @tartlet/webaudio"
  })),
  ...ci.map((n) => ({
    name: n,
    kind: "ambience",
    license: "Apache-2.0",
    provenance: "filtered fixed-seed noise and seeded micro-events synthesized in @tartlet/webaudio"
  })),
  ...li.map((n) => ({
    name: n,
    kind: "foley",
    license: "Apache-2.0",
    provenance: "synthesized in @tartlet/webaudio"
  })),
  ...ui.map((n) => ({
    name: n,
    kind: "creature",
    license: "Apache-2.0",
    provenance: "FM, noise-band and pulse-train models synthesized in @tartlet/webaudio"
  }))
], ac = /* @__PURE__ */ new Map([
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
]), cc = [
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
function lc(n = /* @__PURE__ */ Object.create(null)) {
  const e = /* @__PURE__ */ new Set([...ic.map((s) => s.name), ...n.extra ?? []]), t = n.fallback !== !1;
  return {
    resolve(s) {
      if (e.has(s)) return { status: "ok", name: s };
      if (!t) return { status: "missing", name: s };
      const r = s.toLowerCase(), o = ac.get(r);
      if (o) return { status: "fallback", name: s, to: o };
      for (const [i, a] of cc) if (i.test(r)) return { status: "fallback", name: s, to: a };
      return { status: "missing", name: s };
    },
    list: () => [...e]
  };
}
const uc = lc();
function Er(n) {
  return uc.resolve(n);
}
const pt = "0.0.0", hc = "0.1.0", hi = "0.2.0", we = "0.3.0", qe = "0.4.0", fc = "0.5.0", Yt = "0.6.0", hn = "0.7.0", dc = "0.8.0", pc = "0.9.0", mc = "0.10.0", gc = "0.11.0", bc = "0.12.0", Sr = "0.13.0", fi = "0.14.0", vc = "0.15.0", wn = "0.16.0", yc = "0.17.0";
function V(n, e, t, s, r = /* @__PURE__ */ Object.create(
  null
)) {
  return {
    id: n,
    names: e,
    ...r.compat ? { compatAliases: r.compat } : void 0,
    form: "both",
    params: [{ name: "value", type: t, patternable: !0, ...r.range ? { range: r.range } : void 0 }],
    returns: { kind: "pattern", of: "controls" },
    level: "L2",
    deterministic: "pure",
    since: r.since ?? pt,
    description: s,
    category: "control"
  };
}
function Je(n, e, t, s, r = "pure") {
  return {
    id: n,
    names: e,
    form: "method",
    params: t,
    returns: "same-as-receiver",
    level: "L2",
    deterministic: r,
    since: hc,
    description: s,
    category: "transform"
  };
}
const fn = { name: "pattern", type: "pattern-any", patternable: !0 }, dn = { name: "factor", type: "number", patternable: !0 }, cs = { name: "cycles", type: "number", patternable: !0 }, Ee = { name: "f", type: "function", patternable: !1 }, ls = { name: "rhythm", type: "string", patternable: !0 }, Z = (n, e = !1) => ({
  name: n,
  type: "number",
  patternable: !1,
  ...e ? { optional: e } : void 0
});
function He(n, e, t, s, r = "pure") {
  return { ...Je(n, e, t, s, r), since: hi };
}
function us(n, e, t, s) {
  return { ...Je(n, e, t, s), since: we };
}
function te(n, e, t, s, r = "pure") {
  return { ...Je(n, e, t, s, r), level: "L3", since: Yt };
}
const Mt = (n) => ({ name: n, type: "number", patternable: !1, range: [0, 1] }), Pn = { name: "amount", type: "number", patternable: !0 };
function tt(n, e, t, s) {
  return {
    ...V(n, [n], e, t, { since: dc, ...s ? { range: s } : void 0 }),
    level: "L3"
  };
}
function ht(n, e, t, s) {
  return {
    ...V(n, [n], e, t, { since: pc, ...s ? { range: s } : void 0 }),
    level: "L3"
  };
}
function Te(n, e, t, s) {
  return {
    ...V(n, [n], e, t, { since: mc, ...s ? { range: s } : void 0 }),
    level: "L3"
  };
}
function ct(n, e, t, s) {
  return {
    ...V(n, [n], e, t, { since: gc, ...s ? { range: s } : void 0 }),
    level: "L3"
  };
}
function Ke(n, e, t, s) {
  return {
    ...V(n, [n], e, t, { since: bc, ...s ? { range: s } : void 0 }),
    level: "L3"
  };
}
function Qe(n, e, t, s) {
  return {
    ...V(n, [n], e, t, { since: vc, ...s ? { range: s } : void 0 }),
    level: "L3"
  };
}
function xt(n, e) {
  return {
    id: n,
    names: [n],
    form: "constructor",
    params: [],
    returns: { kind: "signal", of: "number" },
    level: "L2",
    deterministic: n === "rand" ? "seeded" : "pure",
    since: hi,
    description: e,
    category: "signal"
  };
}
function Ne(n, e, t, s = "pure") {
  return { ...Je(n, [n], e, t, s), level: "L3", since: fi };
}
function Et(n, e, t, s) {
  return {
    id: n,
    names: [n],
    form: "constructor",
    params: e,
    returns: t,
    level: "L3",
    deterministic: "pure",
    since: fi,
    description: s,
    category: "generator"
  };
}
const ft = (n, e, t, s = !1) => ({
  name: n,
  type: "number",
  patternable: !1,
  range: [e, t],
  ...s ? { optional: s } : void 0
}), Ze = (n) => ({ name: n, type: "string", patternable: !1 }), Ar = [
  { name: "r1", type: "number", patternable: !1 },
  ...["r2", "r3", "r4", "r5", "r6"].map((n) => ({
    name: n,
    type: "number",
    patternable: !1,
    optional: !0
  }))
];
function pn(n, e, t) {
  return { ...Je(n, [n], e, t), level: "L3", since: wn };
}
const wc = [
  { ...Ee, name: "f1" },
  ...["f2", "f3", "f4", "f5", "f6"].map((n) => ({ ...Ee, name: n, optional: !0 }))
], kc = [
  V(
    "s",
    ["s", "sound"],
    "sample",
    "Chooses the sound source: a kit name, a sample variant or a built-in oscillator."
  ),
  V("note", ["note"], "note", "Sets pitch from note names or MIDI numbers."),
  V("n", ["n"], "number", "Sets a number used as a sample variant or as a scale degree."),
  V("freq", ["freq"], "number", "Sets pitch directly in hertz."),
  V("gain", ["gain"], "number", "Scales loudness. One is unity.", { range: [0, 1.5] }),
  V("velocity", ["velocity"], "number", "Scales loudness per note, between zero and one.", { range: [0, 1] }),
  V("pan", ["pan"], "number", "Stereo position: zero is left, one is right.", { range: [0, 1] }),
  V("speed", ["speed"], "number", "Playback rate for samples."),
  V("cutoff", ["cutoff", "lpf"], "number", "Low-pass filter frequency in hertz.", { range: [20, 2e4] }),
  V("resonance", ["resonance", "lpq"], "number", "Emphasis at the low-pass cutoff.", { range: [0, 30] }),
  V("hcutoff", ["hcutoff", "hpf"], "number", "High-pass filter frequency in hertz.", { range: [20, 2e4] }),
  V("attack", ["attack"], "number", "Seconds to rise to full level."),
  V("decay", ["decay"], "number", "Seconds to fall from peak to the sustain level."),
  V("sustain", ["sustain"], "number", "Held level as a fraction of peak."),
  V("release", ["release"], "number", "Seconds to fade out after the note ends."),
  V("room", ["room"], "number", "Amount of reverb send.", { compat: ["reverb"], range: [0, 1] }),
  V("size", ["size"], "number", "Reverb space size."),
  V("delay", ["delay"], "number", "Amount of echo send.", { range: [0, 1] }),
  V("delaytime", ["delaytime"], "number", "Echo spacing, in cycles or seconds depending on the host."),
  V("delayfeedback", ["delayfeedback"], "number", "How much each echo feeds the next.", {
    compat: ["feedback"],
    range: [0, 0.98]
  }),
  V("shape", ["shape"], "number", "Waveshaping distortion amount.", { range: [0, 1] }),
  V("crush", ["crush"], "number", "Bit-depth reduction.", { range: [1, 16] }),
  V(
    "vowel",
    ["vowel"],
    "string",
    "Formant filter vowel: a e i o u, or ae ah aw eh er ih oh oo uh. Unknown vowels are sung as ah."
  ),
  V("orbit", ["orbit"], "number", "Effects bus number."),
  // Headphone extensions (TS-40).
  V(
    "binaural",
    ["binaural"],
    "number",
    "Beat rate in hertz for headphones: the left ear hears the pitch lowered by half this amount, the right ear raised by half.",
    { range: [0, 40], since: we }
  ),
  V(
    "azimuth",
    ["azimuth"],
    "number",
    "Direction around the listener in degrees: zero is straight ahead, 90 is to the right and -90 to the left.",
    { range: [-180, 180], since: we }
  ),
  V("elevation", ["elevation"], "number", "Height above or below the listener in degrees.", {
    range: [-90, 90],
    since: we
  }),
  V(
    "distance",
    ["distance"],
    "number",
    "How far the sound is from the listener. One is the reference distance; farther sounds are quieter.",
    { range: [0.5, 50], since: we }
  ),
  // Per-ear extensions (TS-62). L3, so they stay out of the system prompt.
  {
    ...V(
      "earsh",
      ["earsh"],
      "number",
      "Detunes the ears in opposite directions, in cents: the right ear is raised and the left lowered by half each.",
      { range: [-100, 100], since: hn }
    ),
    level: "L3"
  },
  {
    ...V(
      "itd",
      ["itd"],
      "number",
      "Delays one ear by up to 40 milliseconds. Positive values delay the left ear, so the sound leans to the right.",
      { range: [-40, 40], since: hn }
    ),
    level: "L3"
  },
  {
    ...V(
      "ild",
      ["ild"],
      "number",
      "Level difference between the ears in decibels. Positive is louder on the right; total loudness stays the same.",
      { range: [-12, 12], since: hn }
    ),
    level: "L3"
  },
  {
    ...V(
      "iphase",
      ["iphase"],
      "number",
      "Phase offset between the ears for oscillator voices, in degrees. Near 180 the tone seems to sit inside the head.",
      { range: [0, 180], since: hn }
    ),
    level: "L3"
  },
  {
    ...V(
      "earswap",
      ["earswap"],
      "number",
      "Swaps the left and right ears when set to one. Patterned, it makes the sound hop from ear to ear.",
      { range: [0, 1], since: hn }
    ),
    level: "L3"
  },
  // Per-ear filters, correlation, spectral splits, dichotic pitch and pulses (TS-64 to TS-67).
  tt("lcutoff", "number", "A low-pass filter on the left ear only, in hertz.", [20, 2e4]),
  tt("rcutoff", "number", "A low-pass filter on the right ear only, in hertz.", [20, 2e4]),
  tt("lhcutoff", "number", "A high-pass filter on the left ear only, in hertz.", [20, 2e4]),
  tt("rhcutoff", "number", "A high-pass filter on the right ear only, in hertz.", [20, 2e4]),
  tt(
    "icorr",
    "number",
    "How alike the two ears are for noise sounds: one gives the same noise in both, zero gives unrelated noise in each.",
    [0, 1]
  ),
  tt(
    "earsplit",
    "string",
    'Splits a sound between the ears: "harmonics" sends alternate harmonics of an oscillator to each ear, "bands" sends the lows left and the highs right, "none" turns it off.'
  ),
  tt("splitfreq", "number", 'Crossover frequency in hertz for earsplit "bands".', [100, 8e3]),
  tt(
    "dichotic",
    "number",
    "On noise sounds, shifts the phase of one ear in a narrow band at this frequency, so headphones hear a faint pitch that neither ear hears alone. Zero turns it off.",
    [0, 2e3]
  ),
  tt("dichoticq", "number", "How narrow the dichotic band is; higher gives a clearer pitch.", [1, 50]),
  tt(
    "isochronic",
    "number",
    "Pulses the loudness at this rate in hertz. Unlike a binaural beat, it can be heard on speakers too.",
    [0, 40]
  ),
  tt("isodepth", "number", "How deep the isochronic pulses are, from zero for none to one for full.", [0, 1]),
  tt(
    "irate",
    "number",
    "Rotates the phase between the ears of an oscillator voice at this rate in hertz, like a slow binaural beat.",
    [0, 10]
  ),
  // Synthesis extensions (TS-42).
  V(
    "lpenv",
    ["lpenv"],
    "number",
    "How far the filter envelope moves the low-pass cutoff, in octaves. Negative values sweep downwards.",
    { range: [-8, 8], since: we }
  ),
  V("lpattack", ["lpattack"], "number", "Seconds for the filter envelope to reach its peak.", {
    range: [0, 10],
    since: we
  }),
  V("lpdecay", ["lpdecay"], "number", "Seconds for the filter envelope to fall to its held level.", {
    range: [0, 10],
    since: we
  }),
  V("lpsustain", ["lpsustain"], "number", "Held level of the filter envelope, from zero to one.", {
    range: [0, 1],
    since: we
  }),
  V("lprelease", ["lprelease"], "number", "Seconds for the filter envelope to settle after the note ends.", {
    range: [0, 10],
    since: we
  }),
  V(
    "penv",
    ["penv"],
    "number",
    "Starting pitch offset in semitones; the pitch then settles back onto the note.",
    { range: [-48, 48], since: we }
  ),
  V("pdecay", ["pdecay"], "number", "Seconds for the pitch offset to settle.", {
    range: [0, 5],
    since: we
  }),
  V("vib", ["vib"], "number", "Vibrato rate in hertz.", {
    compat: ["vibrato"],
    range: [0, 30],
    since: we
  }),
  V("vibdepth", ["vibdepth"], "number", "Vibrato depth in semitones.", { range: [0, 12], since: we }),
  V("trem", ["trem"], "number", "Tremolo rate in hertz.", {
    compat: ["tremolo"],
    range: [0, 30],
    since: we
  }),
  V("tremdepth", ["tremdepth"], "number", "Tremolo depth, from zero for none to one for full.", {
    range: [0, 1],
    since: we
  }),
  V("fm", ["fm", "fmi"], "number", "Frequency-modulation index: how strongly a sine modulator bends the pitch.", {
    range: [0, 50],
    since: we
  }),
  V("fmh", ["fmh"], "number", "Modulator frequency as a multiple of the note frequency.", {
    range: [0, 16],
    since: we
  }),
  V("pw", ["pw"], "number", "Pulse width for square voices; one half is a plain square.", {
    range: [0, 1],
    since: we
  }),
  V("unison", ["unison"], "number", "How many slightly detuned copies of an oscillator voice to stack.", {
    range: [1, 16],
    since: we
  }),
  V("detune", ["detune"], "number", "Total spread of the unison copies, in cents.", {
    range: [0, 100],
    since: we
  }),
  V(
    "timbre",
    ["timbre"],
    "string",
    "A named waveform for oscillator voices: organ, hollow, bright, soft, reed or glass.",
    { since: we }
  ),
  V("glide", ["glide"], "number", "Seconds to slide from the previous note of the same mono line.", {
    compat: ["portamento"],
    range: [0, 5],
    since: we
  }),
  V("mono", ["mono"], "number", "A monophonic line number: a new note on the line ends the one before.", {
    range: [0, 64],
    since: we
  }),
  // Vocal extensions (TS-43 to TS-47).
  V(
    "voicetype",
    ["voicetype"],
    "string",
    "Voice type that sets the vowel resonances: bass, tenor, alto, soprano or child.",
    {
      since: qe
    }
  ),
  V(
    "formant",
    ["formant"],
    "number",
    "Moves the vowel resonances by semitones without changing pitch; lower sounds larger.",
    {
      range: [-12, 12],
      since: qe
    }
  ),
  V("vglide", ["vglide"], "number", "Seconds to slide the vowel from the previous note of the same mono line.", {
    range: [0, 5],
    since: qe
  }),
  V("ring", ["ring"], "number", "Adds a bright resonance near three kilohertz, like a trained singer.", {
    range: [0, 1],
    since: qe
  }),
  V("breath", ["breath"], "number", "How much breath noise is mixed into a voice.", {
    range: [0, 1],
    since: qe
  }),
  V(
    "effort",
    ["effort"],
    "number",
    "Vocal effort: soft voices are darker and breathier, strong ones brighter. Defaults to velocity.",
    {
      range: [0, 1],
      since: qe
    }
  ),
  V("jitter", ["jitter"], "number", "Small random wobble in the pitch of a voice.", {
    range: [0, 1],
    since: qe
  }),
  V("shimmer", ["shimmer"], "number", "Small random wobble in the loudness of a voice.", {
    range: [0, 1],
    since: qe
  }),
  V("scoop", ["scoop"], "number", "Semitones below the note where a voice starts before rising into it.", {
    range: [-12, 0],
    since: qe
  }),
  V("vibdel", ["vibdel"], "number", "Seconds before vibrato fades in.", { range: [0, 2], since: qe }),
  V("fry", ["fry"], "number", "Adds a rough undertone an octave down, for vocal fry and growls.", {
    range: [0, 1],
    since: qe
  }),
  V("scatter", ["scatter"], "number", "Seconds by which the voices of a choir start apart from each other.", {
    range: [0, 0.06],
    since: qe
  }),
  V("width", ["width"], "number", "Stereo spread of the voices in a choir.", { range: [0, 1], since: qe }),
  V(
    "syl",
    ["syl"],
    "string",
    'A sung syllable in the phonetic singing alphabet, such as "la", "shee" or "mi_a_u". A lone "_" holds the previous vowel.',
    { since: qe }
  ),
  V("talk", ["talk"], "number", "How strongly a vowel or syllable shapes a non-voice sound, like a talkbox.", {
    range: [0, 1],
    since: qe
  }),
  V("overtone", ["overtone"], "number", "Boosts one harmonic of the note, for overtone-singing whistles.", {
    range: [4, 16],
    since: qe
  }),
  // Library controls (TS-59).
  {
    ...V(
      "legato",
      ["legato", "clip"],
      "number",
      "How long each note sounds, as a share of its step: below one is detached, above one overlaps.",
      { range: [0, 8], since: Yt }
    ),
    level: "L3"
  },
  {
    ...V(
      "nudge",
      ["nudge"],
      "number",
      "Moves each note by a small number of seconds of real time without changing the pattern; negative is earlier.",
      { range: [-0.05, 0.25], since: Yt }
    ),
    level: "L3"
  },
  // Space and environment (TS-69 to TS-72).
  ht(
    "space",
    "string",
    "The kind of space the reverb on this orbit imitates: room, hall, plate, church or outdoor, or model to render it from spaceshape, spacesize and spacemat. room and size still set how much and how long."
  ),
  ht(
    "occlude",
    "number",
    "Muffles and softens a sound as if it were behind a wall or in the next room, from zero for none to one for fully hidden.",
    [0, 1]
  ),
  ht(
    "posglide",
    "number",
    "Seconds a placed sound takes to travel from where the previous note of the same sound and orbit was, so sweeps glide instead of jumping.",
    [0, 2]
  ),
  // Sound textures (TS-73 to TS-76).
  ht(
    "intensity",
    "number",
    "How strong an ambience or creature sound is: lighter or heavier rain, calmer or wilder wind, a smaller or bigger fire.",
    [0, 1]
  ),
  ht(
    "density",
    "number",
    "How many small events per second happen inside an ambience or creature sound: drops, crackles, gusts or chirps.",
    [0.1, 200]
  ),
  ht(
    "grain",
    "number",
    "Grain length in milliseconds. Setting it plays an oscillator or noise sound as a cloud of short overlapping grains.",
    [5, 500]
  ),
  ht("gdensity", "number", "How many grains start each second.", [1, 200]),
  ht(
    "gjitter",
    "number",
    "How far the grains wander in time and in source position, from zero for none to one.",
    [0, 1]
  ),
  ht(
    "gpos",
    "number",
    "Where in the source the grains are read from, from zero for the start to one for the end.",
    [0, 1]
  ),
  // Spectral shaping with native filters (TS-77, TS-78).
  Te("lowshelf", "number", "Boosts or cuts everything below about 200 Hz, in decibels.", [-18, 12]),
  Te("highshelf", "number", "Boosts or cuts everything above about 4 kHz, in decibels.", [-18, 12]),
  Te("lsfreq", "number", "Moves the low shelf to another frequency, in hertz.", [20, 2e4]),
  Te("hsfreq", "number", "Moves the high shelf to another frequency, in hertz.", [20, 2e4]),
  Te("peak", "number", "Boosts or cuts a band around peakfreq, in decibels. Zero turns it off.", [-18, 12]),
  Te("peakfreq", "number", "Centre of the peak band, in hertz.", [20, 2e4]),
  Te("peakq", "number", "How narrow the peak band is; higher is narrower.", [0.1, 18]),
  Te("bandf", "number", "Keeps only a band around this frequency, in hertz.", [20, 2e4]),
  Te("bandq", "number", "How narrow the kept band is; higher is narrower.", [0.1, 30]),
  Te("notch", "number", "Removes a narrow band at this frequency, in hertz.", [20, 2e4]),
  Te("notchq", "number", "How narrow the removed band is; higher is narrower.", [0.1, 30]),
  Te(
    "tilt",
    "number",
    "Tilts the whole spectrum around 1 kHz, in decibels per octave: negative is darker, positive brighter.",
    [-6, 6]
  ),
  Te(
    "fshift",
    "number",
    "Moves every partial up or down by the same number of hertz, so harmonic tones turn bell-like or metallic.",
    [-2e3, 2e3]
  ),
  Te(
    "ringmod",
    "number",
    "Multiplies the sound by a sine at this frequency, in hertz, for clangorous sidebands. Zero turns it off.",
    [0, 4e3]
  ),
  Te("ringmix", "number", "How much of the ring-modulated sound is heard, from zero to one.", [0, 1]),
  // Short-time spectral processing (TS-79, TS-80).
  Te(
    "spectral",
    "string",
    "A spectral effect: none, freeze, blur, gate, robot, whisper, comb or shift. It works on the spectrum of short slices of the sound."
  ),
  Te("samount", "number", "How strong the spectral effect is, from zero to one.", [0, 1]),
  Te(
    "sgate",
    "number",
    'Level in decibels below which spectral("gate") removes parts of the spectrum.',
    [-90, 0]
  ),
  Te(
    "scomb",
    "number",
    'Spacing in hertz for spectral("comb"): only the spectrum near multiples of it is kept, so noise turns into a buzz.',
    [20, 2e3]
  ),
  Te("sshift", "number", 'Semitones for spectral("shift"), a cheap and smeary pitch shift.', [-24, 24]),
  Te(
    "ssend",
    "number",
    "Sends to one spectral effect shared by the orbit instead of giving every note its own.",
    [0, 1]
  ),
  // Impulse-response filters (TS-81 to TS-85).
  ct(
    "fir",
    "string",
    "A linear-phase filter that keeps transients sharp: none, lowpass, highpass, bandpass or bandstop. It delays the sound slightly, so playback starts it early."
  ),
  ct("firfreq", "number", "Cutoff of the fir filter in hertz, or the centre of its band.", [20, 2e4]),
  ct("firwidth", "number", "Width of the fir band in octaves, for bandpass and bandstop.", [0.1, 4]),
  ct(
    "firlen",
    "string",
    "How long the fir filter is: short, medium or long. Longer is steeper but delays the sound more."
  ),
  ct(
    "body",
    "string",
    "Plays the sound through a generated resonant body: box, guitar, violin, tube, can, phone, radio or megaphone. none turns it off."
  ),
  ct(
    "bodysize",
    "number",
    "Scales the body: above one sounds larger and lower, below one smaller and higher.",
    [0.25, 4]
  ),
  ct("bodymix", "number", "How much of the body response is heard, from zero to one.", [0, 1]),
  ct(
    "cab",
    "string",
    "Sends the sound through a generated speaker cabinet shared by the orbit: small, open, closed, combo or stack. none turns it off."
  ),
  ct("spacepre", "number", "Silence before the reverb tail of a space, in milliseconds.", [0, 200]),
  ct("spacedamp", "number", "How quickly the tail of a space darkens, from zero to one.", [0, 1]),
  // Transfer curves, dynamics and control curves (TS-86 to TS-89).
  Ke(
    "curve",
    "string",
    "A transfer curve the sound passes through: none, soft, hard, tanh, tube, fold, rect, half, or cheby2 to cheby7, which turn a loud sine into that harmonic."
  ),
  Ke(
    "drive",
    "number",
    "How hard the sound is pushed into the curve, in decibels. Loudness stays level, so more drive changes the colour, not the volume.",
    [0, 24]
  ),
  Ke("bias", "number", "Offsets the sound before the curve, adding even harmonics.", [-0.5, 0.5]),
  Ke("curvemix", "number", "How much of the curved sound is heard, from zero to one.", [0, 1]),
  Ke(
    "comp",
    "number",
    "Threshold in decibels of a compressor shared by the orbit, which glues its tracks together. Zero turns it off.",
    [-60, 0]
  ),
  Ke("compratio", "number", "How strongly the orbit compressor squeezes loud sound.", [1, 20]),
  Ke("compknee", "number", "How gradually the orbit compressor starts to act, in decibels.", [0, 40]),
  Ke("compattack", "number", "Seconds the orbit compressor takes to react.", [0, 1]),
  Ke("comprelease", "number", "Seconds the orbit compressor takes to let go.", [0, 1]),
  Ke(
    "gate",
    "number",
    "Silences the sound whenever it falls below this level, in decibels, for tight noise beds and short tails.",
    [-90, 0]
  ),
  Ke("gaterelease", "number", "Seconds the gate takes to close.", [5e-3, 1]),
  Ke(
    "envcurve",
    "string",
    "Shape of the loudness envelope: lin, exp or log. exp fades fast and then slowly, which sounds natural."
  ),
  Ke(
    "velcurve",
    "number",
    "Bends how velocity maps to loudness: above one, soft notes get softer; below one, they get louder.",
    [0.25, 4]
  ),
  // Acoustic rendering (docs/acoustic_rendering.md).
  Qe(
    "cavity",
    "string",
    "Plays the sound through a rendered resonant cavity: box, cylinder, sphere or tube. none turns it off. It replaces body."
  ),
  Qe("cavsize", "number", "Largest inside dimension of the cavity, in metres.", [0.05, 2]),
  Qe("cavratio", "number", "Ratio of the smaller dimensions of the cavity to the largest.", [0.1, 1]),
  Qe(
    "material",
    "string",
    "What the cavity walls are made of: spruce, maple, wood, metal, glass, plastic, skin or felt."
  ),
  Qe(
    "cavhole",
    "number",
    "Size of an opening in the cavity, as a share of one face. Zero is closed; an opening adds an air resonance.",
    [0, 1]
  ),
  Qe("cavsrc", "number", "Where the sound starts along the cavity, from zero to one. Constant only.", [0, 1]),
  Qe("cavmic", "number", "Where the cavity is heard from, from zero to one. Constant only.", [0, 1]),
  Qe("cavmix", "number", "How much of the cavity response is heard, from zero to one.", [0, 1]),
  Qe(
    "spaceshape",
    "string",
    'Shape of a modelled space: box, cylinder, dome or corridor. Needs space("model").'
  ),
  Qe("spacesize", "number", "Largest inside dimension of a modelled space, in metres.", [2, 100]),
  Qe("spaceratio", "number", "Ratio of the smaller dimensions of a modelled space to the largest.", [0.1, 1]),
  Qe(
    "spacemat",
    "string",
    "What a modelled space is made of: concrete, stone, brick, plaster, wood, glass, carpet, curtain or snow."
  ),
  Qe(
    "spacesrc",
    "number",
    "Distance of the sound from the listener in a modelled space, as a share of its size. Constant only.",
    [0, 1]
  ),
  {
    id: "stack",
    names: ["stack"],
    form: "both",
    params: [{ ...fn, name: "layers" }],
    returns: { kind: "pattern", of: "controls" },
    level: "L2",
    deterministic: "pure",
    since: pt,
    description: "Plays all layers at once.",
    category: "combinator"
  },
  {
    id: "slowcat",
    names: ["cat", "slowcat"],
    form: "constructor",
    params: [{ ...fn, name: "items" }],
    returns: { kind: "pattern", of: "controls" },
    level: "L2",
    deterministic: "pure",
    since: pt,
    description: "Plays one item per cycle, in turn.",
    category: "combinator"
  },
  {
    id: "fastcat",
    names: ["seq", "fastcat"],
    form: "constructor",
    params: [{ ...fn, name: "items" }],
    returns: { kind: "pattern", of: "controls" },
    level: "L2",
    deterministic: "pure",
    since: pt,
    description: "Squeezes all items into each cycle, in order.",
    category: "combinator"
  },
  Je("fast", ["fast"], [dn], "Speeds the pattern up by a factor."),
  Je("slow", ["slow"], [dn], "Stretches the pattern by a factor."),
  Je("rev", ["rev"], [], "Plays every cycle back to front."),
  Je(
    "every",
    ["every", "firstOf"],
    [
      { name: "n", type: "number", patternable: !1 },
      { name: "f", type: "function", patternable: !1 }
    ],
    "Applies a function on the first cycle of every group of n cycles."
  ),
  Je("early", ["early"], [cs], "Moves the pattern earlier by a number of cycles."),
  Je("late", ["late"], [cs], "Moves the pattern later by a number of cycles."),
  Je(
    "degradeBy",
    ["degradeBy"],
    [{ name: "amount", type: "number", patternable: !0, range: [0, 1] }],
    "Removes a seeded random share of events. The share is between zero and one.",
    "seeded"
  ),
  He("off", ["off"], [cs, Ee], "Layers a copy shifted later in time, with a function applied to the copy."),
  He("jux", ["jux"], [Ee], "Plays the pattern on the left and a transformed copy on the right."),
  He("ply", ["ply"], [dn], "Repeats each event several times within its own duration."),
  He(
    "struct",
    ["struct"],
    [ls],
    "Takes its rhythm from a pattern of true and false steps and keeps this pattern's values."
  ),
  He("mask", ["mask"], [ls], "Silences the pattern wherever the mask is false or zero."),
  He(
    "euclid",
    ["euclid"],
    [Z("k"), Z("n"), Z("rotation", !0)],
    "Keeps the pattern only on the hits of k onsets spread evenly over n steps."
  ),
  He("degrade", ["degrade"], [], "Removes about half of the events, chosen by a seeded draw.", "seeded"),
  He(
    "sometimesBy",
    ["sometimesBy"],
    [{ name: "amount", type: "number", patternable: !1, range: [0, 1] }, Ee],
    "Applies a function to a seeded random share of events.",
    "seeded"
  ),
  He(
    "sometimes",
    ["sometimes"],
    [Ee],
    "Applies a function to about half of the events, chosen by a seeded draw.",
    "seeded"
  ),
  He(
    "add",
    ["add"],
    [{ name: "amount", type: "number", patternable: !0 }],
    "Adds a number to notes, degrees or plain numbers."
  ),
  He(
    "transpose",
    ["transpose"],
    [{ name: "semitones", type: "number", patternable: !0 }],
    "Shifts notes by a number of semitones."
  ),
  He(
    "range",
    ["range"],
    [Z("min"), Z("max")],
    "Rescales values between zero and one onto a new interval."
  ),
  He(
    "seed",
    ["seed"],
    [{ name: "value", type: "string", patternable: !1 }],
    "Pins the random choices below this point to a named variation.",
    "seeded"
  ),
  He(
    "label",
    ["label"],
    [{ name: "name", type: "string", patternable: !1 }],
    "Gives a track a stable name for mixers, diagnostics and diffs."
  ),
  us(
    "iter",
    ["iter"],
    [Z("n")],
    "Starts each cycle one nth further into the pattern, wrapping around after n cycles."
  ),
  us("iterBack", ["iterBack"], [Z("n")], "Like iter, but each cycle starts one nth earlier instead."),
  us("palindrome", ["palindrome"], [], "Plays forwards, then backwards, on alternating cycles."),
  {
    ...Je(
      "apply",
      ["apply"],
      [Ee],
      "Hands the pattern to a function, such as a named const function. Further arguments follow the pattern."
    ),
    since: fc
  },
  // ---- Standard library (TS-53 to TS-59)
  te(
    "within",
    ["within"],
    [Mt("begin"), Mt("end"), Ee],
    "Applies a function, keeping only what it plays between two points of each cycle; the rest of the cycle is left as it was."
  ),
  te(
    "chunk",
    ["chunk"],
    [Z("n"), Ee],
    "Splits each cycle into n parts and applies a function to one of them, moving one part later each cycle."
  ),
  te(
    "chunkBack",
    ["chunkBack"],
    [Z("n"), Ee],
    "Like chunk, but the transformed part moves one part earlier each cycle."
  ),
  te("lastOf", ["lastOf"], [Z("n"), Ee], "Applies a function on the last cycle of every group of n cycles."),
  te(
    "zoom",
    ["zoom"],
    [Z("begin"), Z("end")],
    "Plays only the stretch of each cycle between begin and end, stretched to fill the whole cycle."
  ),
  te(
    "compress",
    ["compress"],
    [Mt("begin"), Mt("end")],
    "Squeezes each cycle into the stretch between begin and end, leaving the rest silent."
  ),
  te(
    "fastGap",
    ["fastGap"],
    [Z("factor")],
    "Plays each cycle faster by a factor, then rests until the next cycle begins."
  ),
  te("linger", ["linger"], [Mt("fraction")], "Repeats the opening fraction of each cycle until the cycle is full."),
  te(
    "segment",
    ["segment"],
    [Z("n")],
    "Samples the pattern at n evenly spaced steps per cycle, turning a signal into separate events."
  ),
  te("hurry", ["hurry"], [dn], "Speeds the pattern up and raises sample playback speed by the same factor."),
  te(
    "swingBy",
    ["swingBy"],
    [Z("amount"), Z("n")],
    "Divides each cycle into n slices and delays the events in the second half of each slice by a share of a slice."
  ),
  te("swing", ["swing"], [Z("n")], "A light swing: swingBy with a third of a slice."),
  te("brak", ["brak"], [], "On every other cycle, squeezes the cycle into its middle half for a syncopated break."),
  te("press", ["press"], [], "Moves every event into the second half of its own duration."),
  te(
    "pressBy",
    ["pressBy"],
    [{ name: "amount", type: "number", patternable: !0, range: [0, 1] }],
    "Delays the start of every event by a share of its own duration, keeping its end."
  ),
  te("superimpose", ["superimpose"], [Ee], "Plays the pattern together with a transformed copy of itself."),
  te(
    "echo",
    ["echo"],
    [Z("times"), Z("time"), Mt("feedback")],
    "Adds delayed copies, each one later by the given time and quieter by the feedback factor."
  ),
  te(
    "often",
    ["often"],
    [Ee],
    "Applies a function to about three quarters of the events, chosen by a seeded draw.",
    "seeded"
  ),
  te(
    "rarely",
    ["rarely"],
    [Ee],
    "Applies a function to about a quarter of the events, chosen by a seeded draw.",
    "seeded"
  ),
  te(
    "almostNever",
    ["almostNever"],
    [Ee],
    "Applies a function to about one event in ten, chosen by a seeded draw.",
    "seeded"
  ),
  te(
    "almostAlways",
    ["almostAlways"],
    [Ee],
    "Applies a function to about nine events in ten, chosen by a seeded draw.",
    "seeded"
  ),
  te("always", ["always"], [Ee], "Applies a function to every event."),
  te("never", ["never"], [Ee], "Ignores the function and plays the pattern unchanged."),
  te(
    "someCyclesBy",
    ["someCyclesBy"],
    [Mt("amount"), Ee],
    "Decides once per cycle, with a seeded draw, whether to apply a function to the whole cycle.",
    "seeded"
  ),
  te(
    "someCycles",
    ["someCycles"],
    [Ee],
    "Applies a function to about half of the cycles, decided once per cycle by a seeded draw.",
    "seeded"
  ),
  te(
    "shuffle",
    ["shuffle"],
    [Z("n")],
    "Cuts each cycle into n slices and plays every slice once, in a seeded random order.",
    "seeded"
  ),
  te(
    "scramble",
    ["scramble"],
    [Z("n")],
    "Cuts each cycle into n slices and fills each slot with a slice picked by a seeded draw, so slices may repeat.",
    "seeded"
  ),
  te(
    "undegradeBy",
    ["undegradeBy"],
    [{ name: "amount", type: "number", patternable: !0, range: [0, 1] }],
    "Keeps only a seeded random share of the events. The share is between zero and one.",
    "seeded"
  ),
  te("sub", ["sub"], [Pn], "Subtracts a number from notes, degrees or plain numbers."),
  te("mul", ["mul"], [Pn], "Multiplies notes, degrees or plain numbers by a number."),
  te("div", ["div"], [Pn], "Divides notes, degrees or plain numbers by a number; zero leaves them unchanged."),
  te("mod", ["mod"], [Pn], "Wraps notes, degrees or plain numbers into the range from zero up to a number."),
  te("round", ["round"], [], "Rounds notes, degrees or plain numbers to the nearest whole number."),
  te("floor", ["floor"], [], "Rounds notes, degrees or plain numbers down to a whole number."),
  te("ceil", ["ceil"], [], "Rounds notes, degrees or plain numbers up to a whole number."),
  te("toBipolar", ["toBipolar"], [], "Maps values between zero and one onto values between minus one and one."),
  te("fromBipolar", ["fromBipolar"], [], "Maps values between minus one and one onto values between zero and one."),
  te(
    "octave",
    ["octave"],
    [{ name: "octaves", type: "number", patternable: !0 }],
    "Moves notes up or down by whole octaves."
  ),
  te("accent", ["accent"], [ls], "Makes events louder wherever the rhythm is true at their start."),
  // ---- Long-form and generative composition (docs/symphonic.md)
  Et(
    "form",
    [Ze("layout"), { ...fn, name: "parts" }],
    { kind: "pattern", of: "controls" },
    'Plays sections in order, written as letters with lengths in cycles such as "A@16 B@8". Each section starts its part from the beginning, and a prime makes a seeded variant.'
  ),
  Et(
    "env",
    [Ze("points"), { name: "cycles", type: "number", patternable: !1 }],
    { kind: "signal", of: "number" },
    'A breakpoint envelope over a number of cycles, or over each "section" or the whole "song": values with @ weights for segment lengths, joined by straight lines, then repeated.'
  ),
  Et(
    "ints",
    [Ze("name"), ft("steps", 1, 1024, !0), Z("a", !0), Z("b", !0)],
    { kind: "pattern", of: "number" },
    "A named integer sequence counted from the start of the piece, a set number of steps per cycle: ruler, thuemorse, norgard, fib, sturm, vdc, prime, collatz or digits."
  ),
  Et(
    "sieve",
    [Ze("expr"), ft("steps", 1, 1024)],
    { kind: "pattern", of: "bool" },
    "A rhythm from residue classes: m@r keeps the steps that leave remainder r when divided by m; | joins, & intersects and - complements."
  ),
  Et(
    "lsys",
    [Ze("axiom"), Ze("rules"), ft("generations", 0, 16), Z("cycles", !0)],
    { kind: "pattern", of: "string" },
    'Rewrites an axiom by rules such as "a=a b, b=a" for some generations, then spreads the symbols evenly over the given cycles.'
  ),
  Et(
    "row",
    [{ name: "pitches", type: "number", patternable: !0 }],
    { kind: "pattern", of: "controls" },
    "A twelve-tone row of pitch classes from 0 to 11, played like n."
  ),
  {
    ...Et(
      "arrange",
      [Z("cycles"), { ...fn, name: "part" }],
      { kind: "pattern", of: "controls" },
      "Plays parts one after another, each for a number of cycles, written as pairs such as arrange(8, verse, 4, chorus), then repeats. Each part starts from its beginning."
    ),
    since: wn
  },
  Ne(
    "once",
    [Z("cycles", !0)],
    "Plays a form once and then nothing. On any other pattern, plays the first cycles (one, or the whole song) and then nothing."
  ),
  Ne(
    "during",
    [Z("begin"), Z("end"), Ee, Z("period", !0)],
    "Applies a function in the cycles from begin up to end, repeating every period cycles when one is given."
  ),
  Ne("enter", [Z("cycle")], "Stays silent before the given cycle."),
  Ne("exit", [Z("cycle")], "Falls silent from the given cycle on."),
  Ne("fadein", [Z("cycles")], "Raises the gain from zero to full over the first cycles of the piece."),
  Ne(
    "fadeout",
    [Z("cycles"), Z("at")],
    "Lowers the gain from full to zero over the given cycles, starting at cycle at."
  ),
  Ne(
    "invert",
    [Z("axis", !0)],
    "Mirrors degrees, numbers or notes around an axis: zero for degrees and numbers, and middle C for notes unless an axis is given."
  ),
  Ne("retro", [Z("cycles", !0)], "Plays each window of the given number of cycles backwards."),
  Ne(
    "sequence",
    [Z("step"), ft("copies", 1, 1024)],
    "Repeats the pattern in groups of cycles, each cycle a step higher than the one before."
  ),
  Ne(
    "canon",
    [ft("voices", 1, 16), Z("delay"), Z("interval", !0)],
    "Stacks copies of the pattern, each one later by the delay and higher by the interval."
  ),
  Ne("prolation", Ar, "Stacks copies played at the given speed ratios, as in a mensuration canon."),
  Ne("fragment", [Mt("fraction")], "Repeats the opening fraction of each cycle, like linger."),
  Ne("augment", [dn], "Plays the pattern a number of times slower, like slow."),
  Ne(
    "phase",
    [Z("step")],
    "Delays each cycle by the cycle number times step, wrapped within a cycle, so a copy drifts away from the original and back."
  ),
  Ne(
    "additive",
    [ft("n", 1, 1024)],
    "Cuts each cycle into n steps and plays one step more each cycle, stretched to fill it."
  ),
  Ne(
    "subtractive",
    [ft("n", 1, 1024)],
    "Cuts each cycle into n steps and plays one step fewer each cycle, stretched to fill it."
  ),
  Ne(
    "converge",
    [Z("at"), ...Ar],
    "Stacks copies at the given speed ratios that all reach the same point of the pattern at cycle at, like a tempo canon."
  ),
  Ne(
    "permute",
    [ft("n", 2, 1024), { name: "k", type: "number", patternable: !0 }],
    "Cuts each cycle into n slices and plays them in the order of the k-th permutation."
  ),
  // Typed as `ring`, like the vocal control; the checker picks this one when the first argument
  // is a string. Its own id keeps the control reachable through `get('ring')`.
  {
    ...Ne(
      "ringing",
      [Ze("method"), ft("bells", 3, 16)],
      "Cuts each cycle into slices and plays them in successive rows of a change-ringing method: plainhunt."
    ),
    names: ["ring"]
  },
  Ne(
    "rowform",
    [{ name: "form", type: "string", patternable: !0 }],
    "Turns pitch classes into a row form such as P0, I5, R3 or RI7."
  ),
  // ---- Song structure (docs/long_compositions.md)
  {
    id: "song",
    names: ["song"],
    form: "directive",
    params: [Ze("layout"), { name: "mode", type: "string", patternable: !1, optional: !0 }],
    returns: { kind: "error" },
    level: "L3",
    deterministic: "pure",
    since: wn,
    description: 'Declares the sections of the piece once, such as "intro@4 verse@16 chorus@16", so tracks can say where they play. A second argument "once" ends the piece after the last section.',
    category: "directive"
  },
  {
    id: "tempomap",
    names: ["tempomap"],
    form: "directive",
    params: [Ze("points")],
    returns: { kind: "error" },
    level: "L3",
    deterministic: "pure",
    since: wn,
    description: 'Changes the tempo over the piece: cycle:cpm points such as "0:25 92:25 100:15", joined by straight lines. A repeated cycle makes a step.',
    category: "directive"
  },
  pn(
    "sections",
    [Ze("names")],
    "Plays only in the named song sections, starting from the beginning in each one."
  ),
  pn(
    "exceptSections",
    [Ze("names")],
    "Plays everywhere except the named song sections, starting from the beginning in each section."
  ),
  pn(
    "atStart",
    [Z("cycles"), Ee],
    "Applies a function during the first cycles of every song section, for entrances and pickups."
  ),
  pn(
    "atEnd",
    [Z("cycles"), Ee],
    "Applies a function during the last cycles of every song section, for fills."
  ),
  pn(
    "variant",
    wc,
    "In a primed song section such as verse', applies the function for its number of primes: the first for one prime, the second for two, and the last beyond that."
  ),
  {
    ...Et(
      "bysec",
      [Ze("map")],
      { kind: "pattern", of: "number" },
      'A value per song section, written as name:value pairs with an optional *:value default, such as "intro:.4 *:.9".'
    ),
    since: wn
  },
  {
    id: "run",
    names: ["run"],
    form: "constructor",
    params: [Z("n")],
    returns: { kind: "pattern", of: "number" },
    level: "L3",
    deterministic: "pure",
    since: Yt,
    description: "Counts from zero up to n minus one, spread evenly over each cycle.",
    category: "constant"
  },
  {
    id: "irand",
    names: ["irand"],
    form: "constructor",
    params: [Z("n")],
    returns: { kind: "signal", of: "number" },
    level: "L3",
    deterministic: "seeded",
    since: Yt,
    description: "A seeded random whole number from zero up to, but not including, n.",
    category: "signal"
  },
  {
    ...xt("perlin", "A seeded value between zero and one that drifts smoothly from cycle to cycle."),
    level: "L3",
    deterministic: "seeded",
    since: Yt
  },
  xt("sine", "A smooth wave from zero up to one and back, once per cycle."),
  xt("cosine", "The smooth wave, started a quarter of a cycle later."),
  xt("saw", "Climbs from zero to one across each cycle."),
  xt("isaw", "Falls from one to zero across each cycle."),
  xt("tri", "Climbs and then falls once per cycle."),
  xt("square", "Zero in the first half of each cycle and one in the second."),
  xt("rand", "A seeded random value between zero and one."),
  {
    id: "param",
    names: ["param"],
    form: "constructor",
    params: [Ze("name"), Z("fallback", !0), Z("min", !0), Z("max", !0)],
    returns: { kind: "signal", of: "number" },
    level: "L2",
    deterministic: "pure",
    since: yc,
    description: "Reads a named live parameter supplied by the host, with an optional fallback value and min/max range.",
    category: "signal"
  },
  {
    id: "scale",
    names: ["scale"],
    form: "method",
    params: [{ name: "name", type: "string", patternable: !0 }],
    returns: "same-as-receiver",
    level: "L2",
    deterministic: "pure",
    since: pt,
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
    since: pt,
    description: "A pattern with no events.",
    category: "constant"
  },
  {
    id: "setcps",
    names: ["setcps"],
    form: "directive",
    params: [{ name: "cps", type: "number", patternable: !1 }],
    returns: { kind: "error" },
    level: "L2",
    deterministic: "pure",
    since: pt,
    description: "Sets tempo in cycles per second.",
    category: "directive"
  },
  {
    id: "setcpm",
    names: ["setcpm"],
    form: "directive",
    params: [{ name: "cpm", type: "number", patternable: !1 }],
    returns: { kind: "error" },
    level: "L2",
    deterministic: "pure",
    since: pt,
    description: "Sets tempo in cycles per minute.",
    category: "directive"
  },
  {
    id: "samples",
    names: ["samples"],
    form: "directive",
    params: [{ name: "bank", type: "string", patternable: !1 }],
    returns: { kind: "error" },
    level: "L2",
    deterministic: "pure",
    since: pt,
    description: "Declares a sample bank. It is fetched only if the host allows it.",
    category: "directive"
  },
  {
    id: "sample",
    names: ["sample"],
    form: "directive",
    params: [
      { name: "name", type: "string", patternable: !1 },
      { name: "path", type: "string", patternable: !1 }
    ],
    returns: { kind: "error" },
    level: "L3",
    deterministic: "pure",
    since: Sr,
    description: "Binds a WAV file, given by a path relative to the sample collection, to a sound name. The host loads it; the document never fetches anything.",
    category: "directive"
  },
  {
    id: "importClip",
    names: ["importClip"],
    form: "directive",
    params: [
      { name: "name", type: "string", patternable: !1 },
      { name: "url", type: "string", patternable: !1 },
      { name: "root", type: "note", patternable: !1, optional: !0 }
    ],
    returns: { kind: "error" },
    level: "L3",
    deterministic: "pure",
    since: Sr,
    description: "Imports an audio clip (WAV or browser-decodable audio) from a URL and binds it to a sound name. The runtime resamples and retunes it for calibrated musical use.",
    category: "directive"
  }
];
class Mc {
  #e = /* @__PURE__ */ new Map();
  #t = /* @__PURE__ */ new Map();
  constructor(e) {
    for (const t of e) {
      this.#t.set(t.id, t), t.names.forEach(
        (s, r) => this.#e.set(s, { entry: t, via: r === 0 ? "canonical" : "alias", typed: s })
      );
      for (const s of t.compatAliases ?? []) this.#e.set(s, { entry: t, via: "compat", typed: s });
    }
  }
  /** Map-backed, so `__proto__` and `constructor` never resolve (idea.md §6.2). */
  lookup(e) {
    return this.#e.get(e);
  }
  get(e) {
    return this.#t.get(e);
  }
  entries() {
    return this.#t.values();
  }
  /** The closest known name within edit distance 2, if it is unique. */
  suggest(e) {
    let t, s = !1;
    for (const r of this.#e.keys()) {
      const o = di(e, r);
      o > 2 || (!t || o < t.distance ? (t = { name: r, distance: o }, s = !1) : o === t.distance && (s = !0));
    }
    return s ? void 0 : t;
  }
}
function di(n, e) {
  const t = Array.from({ length: e.length + 1 }, (s, r) => r);
  for (let s = 1; s <= n.length; s++) {
    let r = t[0] ?? 0;
    t[0] = s;
    for (let o = 1; o <= e.length; o++) {
      const i = t[o] ?? 0;
      t[o] = Math.min(i + 1, (t[o - 1] ?? 0) + 1, r + (n[s - 1] === e[o - 1] ? 0 : 1)), r = i;
    }
  }
  return t[e.length] ?? 0;
}
const pi = new Mc(kc);
function vd(n = pi) {
  const e = (t) => [...n.entries()].filter((s) => s.category === t && s.level !== "L3").map((s) => s.names[0] ?? s.id).join(", ");
  return [
    "Write music as Tartlet source (Strudel-compatible). Rules:",
    "- One track per line: `$: <pattern>`. Optionally start with `setcpm(n)`.",
    '- Start a track with s("…"), note("…") or n("…").scale("D:minor"), then chain methods.',
    "- Mini-notation inside strings: `a b` sequence, `~` rest, `[a b]` group, `<a b>` one per cycle, `a, b` layers, `*n` `/n` `!n` `@n` `?` `(k,n)`.",
    `- Controls: ${e("control")}.`,
    `- Transforms: ${e("transform")}. Combinators: ${e("combinator")}.`,
    `- Signals: ${e("signal")}, as in .lpf(sine.range(200, 2000)).`,
    "- Also: often, rarely, superimpose, echo, swing, chunk, run(n).",
    "- A function argument is a transform name like `rev`, or `x => x.fast(2)`.",
    "- Drums: bd, sd, hh, oh, cp, rim, lt, mt, ht, cr, rd. Synths: sine, square, triangle, sawtooth. Noise: white, pink, brown.",
    '- Voices: voice, aah, ooh, hum, whisper, choir. syl("la shee _") sings phonetic syllables: up to two consonants, then a vowel (a e i o u ah oo ee); "_" holds.',
    "- Use `const` for reuse. No imports, loops, if, async, window or fetch."
  ].join(`
`);
}
const xc = /* @__PURE__ */ new Map([
  ["c", 0],
  ["d", 2],
  ["e", 4],
  ["f", 5],
  ["g", 7],
  ["a", 9],
  ["b", 11]
]), Ec = /^([a-gA-G])([#sbf]*)(-?\d+)?$/, Sc = /^-?(\d+\.?\d*|\.\d+)$/;
function ss(n) {
  if (Sc.test(n)) return Number(n);
  const e = Ec.exec(n);
  if (!e) return null;
  const t = xc.get((e[1] ?? "").toLowerCase());
  if (t === void 0) return null;
  let s = 0;
  for (const o of e[2] ?? "") s += o === "#" || o === "s" ? 1 : -1;
  return 12 * ((e[3] === void 0 ? 3 : Number(e[3])) + 1) + t + s;
}
const Ac = /* @__PURE__ */ new Map([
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
]), mi = (n) => n.toLowerCase().replace(/[\s_-]+/g, ""), Tc = new Map(
  [...Ac].map(([n, e]) => [mi(n), e])
);
function Mn(n) {
  const [e = "", ...t] = n.trim().split(":"), s = ss(e), r = Tc.get(mi(t.join(" ")));
  return s === null || !r ? null : { root: s, intervals: r };
}
function Rc(n, e) {
  const t = e.intervals.length, s = Math.floor(n), r = Math.floor(s / t), o = s - r * t;
  return e.root + (e.intervals[o] ?? 0) + 12 * r;
}
const Nc = [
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
], Ic = /* @__PURE__ */ new Map([
  ["ee", "i"],
  ["ou", "oo"],
  ["ue", "oo"],
  ["ai", "e"],
  ["oa", "oh"]
]), Pc = [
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
], Cc = ["bass", "tenor", "alto", "soprano", "child"], gi = ["voice", "aah", "ooh", "hum", "whisper", "choir"], bi = 16, Tr = 2, vi = new Set(Nc), Rr = new Set(Pc), Oc = /^[a-z_]+$/, $c = "abcdefghijklmnopqrstuvwxyz";
function er(n) {
  const e = n.toLowerCase();
  return vi.has(e) ? e : Ic.get(e);
}
function Lc(n) {
  const e = [];
  let t = 0;
  for (; t < n.length; ) {
    const s = n.slice(t, t + 2);
    if (s.length === 2) {
      const o = er(s);
      if (o !== void 0) {
        e.push({ vowel: !0, p: o }), t += 2;
        continue;
      }
      if (Rr.has(s)) {
        e.push({ vowel: !1, p: s }), t += 2;
        continue;
      }
    }
    const r = n.charAt(t);
    if (vi.has(r)) e.push({ vowel: !0, p: r });
    else if (Rr.has(r)) e.push({ vowel: !1, p: r });
    else return null;
    t++;
  }
  return e;
}
function qc(n) {
  const e = Lc(n);
  if (!e) return null;
  const t = e.findIndex((i) => i.vowel);
  if (t < 0 || e.slice(t + 1).some((i) => i.vowel)) return null;
  const s = e[t]?.p;
  if (s === void 0) return null;
  const r = e.slice(0, t).map((i) => i.p), o = e.slice(t + 1).map((i) => i.p);
  return r.length > Tr || o.length > Tr ? null : { onset: r, vowel: s, coda: o };
}
function Jn(n) {
  const e = n.toLowerCase();
  if (e.length === 0 || e.length > bi || !Oc.test(e)) return null;
  if (e === "_") return { hold: !0, onset: [], vowels: [], coda: [] };
  const t = e.split("_");
  let s = [], r = [];
  const o = [];
  for (const [i, a] of t.entries()) {
    const c = qc(a);
    if (!c) return null;
    const l = i === t.length - 1;
    if (i > 0 && c.onset.length > 0 || !l && c.coda.length > 0) return null;
    i === 0 && (s = c.onset), l && (r = c.coda), o.push(c.vowel);
  }
  return { hold: !1, onset: s, vowels: o, coda: r };
}
function _c(n) {
  const e = n.toLowerCase();
  if (!(e.length === 0 || e.length > bi + 1)) {
    for (let t = 0; t < e.length; t++) {
      const s = e.slice(0, t) + e.slice(t + 1);
      if (s.length > 0 && Jn(s) !== null) return s;
    }
    for (let t = 0; t < e.length; t++)
      for (const s of $c) {
        const r = e.slice(0, t) + s + e.slice(t + 1);
        if (Jn(r) !== null) return r;
      }
  }
}
const yi = ["sine", "square", "triangle", "sawtooth"], wi = ["white", "pink", "brown"], ki = ["bd", "sd", "hh", "oh", "cp", "rim", "lt", "mt", "ht", "cr", "rd"], Gc = ["rain", "wind", "fire", "stream", "surf", "crowd"], Dc = ["drip", "click", "tick", "creak", "step"], Bc = ["bird", "insect", "engine"], Mi = [...Gc, ...Dc, ...Bc], xi = ["room", "hall", "plate", "church", "outdoor", "model"], tr = [
  "none",
  "freeze",
  "blur",
  "gate",
  "robot",
  "whisper",
  "comb",
  "shift"
], nr = ["none", "lowpass", "highpass", "bandpass", "bandstop"], Fc = ["short", "medium", "long"], Ei = [
  "none",
  "box",
  "guitar",
  "violin",
  "tube",
  "can",
  "phone",
  "radio",
  "megaphone"
], Vc = ["none", "small", "open", "closed", "combo", "stack"], sr = [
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
], zc = ["lin", "exp", "log"], rr = ["none", "box", "cylinder", "sphere", "tube"], Si = [
  "spruce",
  "maple",
  "wood",
  "metal",
  "glass",
  "plastic",
  "skin",
  "felt"
], Ai = ["box", "cylinder", "dome", "corridor"], Ti = [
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
function An(n) {
  return n === " " || n === "	" || n === `
` || n === "\r";
}
function Vt(n, e) {
  const t = [];
  let s = 0;
  for (; s < n.length; ) {
    if (An(n.charAt(s))) {
      s++;
      continue;
    }
    let r = s;
    for (; r < n.length && !An(n.charAt(r)); ) r++;
    t.push({ text: n.slice(s, r), start: e + s, end: e + r }), s = r;
  }
  return t;
}
function fe(n, e, t) {
  return { error: { message: n, range: [e, Math.max(e, t)] } };
}
const Nr = 16, Uc = 32, Wc = /^(\d{1,2})\.(.+)$/, jc = /^\*(\d{1,3})/;
class Ir extends Error {
  constructor(e) {
    super(e.message), this.error = e;
  }
}
function Ri(n) {
  let e = 0;
  function t(r, o, i) {
    throw new Ir({ message: r, range: [o, Math.max(o, i)] });
  }
  const s = (r, o) => {
    const i = [];
    for (; ; ) {
      for (; e < n.length && An(n.charAt(e)); ) e++;
      if (e >= n.length)
        return o !== null && t("`(` is never closed; expected `)*n`.", o, o + 1), i;
      const a = n.charAt(e);
      if (a === ")")
        return o === null && t("Unexpected `)`.", e, e + 1), i;
      if (a === "(") {
        const u = e;
        r >= Uc && t("Repeats nest too deeply.", e, e + 1), e++;
        const f = s(r + 1, u);
        e++;
        const d = jc.exec(n.slice(e));
        d || t("A group needs a repeat count right after `)`, such as `)*2`.", e - 1, e);
        const m = Number(d[1]), w = e;
        e += d[0].length, m >= 2 && m <= Nr || t(`A group repeats from 2 to ${String(Nr)} times.`, w, e), f.length === 0 && t("A group needs at least one section.", u, e);
        for (const v of f)
          v.k === "w" && v.ending !== void 0 && v.ending > m && t(
            `Ending ${String(v.ending)} never plays: the group repeats ${String(m)} times.`,
            v.w.start,
            v.w.end
          );
        i.push({ k: "g", items: f, times: m });
        continue;
      }
      let c = e;
      for (; c < n.length && !An(n.charAt(c)) && n.charAt(c) !== "(" && n.charAt(c) !== ")"; ) c++;
      const l = n.slice(e, c), h = Wc.exec(l);
      if (h) {
        o === null && t("An ending such as `1.name` must be inside a repeated group, as in `(a 1.b 2.c)*2`.", e, c);
        const u = Number(h[1]);
        u < 1 && t("Endings count from 1.", e, c);
        const f = (h[1] ?? "").length + 1;
        i.push({ k: "w", w: { text: h[2] ?? "", start: e + f, end: c }, ending: u });
      } else
        i.push({ k: "w", w: { text: l, start: e, end: c } });
      e = c;
    }
  };
  try {
    const r = s(0, null), o = [], i = (a, c) => {
      for (const l of a) {
        if (l.k === "g") {
          for (let h = 1; h <= l.times; h++) i(l.items, h);
          continue;
        }
        l.ending !== void 0 && l.ending !== c || (o.length >= an && t(
          `A layout has at most ${String(an)} sections once repeats are played out.`,
          l.w.start,
          l.w.end
        ), o.push(l.w));
      }
    };
    return i(r, void 0), { words: o };
  } catch (r) {
    if (r instanceof Ir) return { error: r.error };
    throw r;
  }
}
const an = 256, Hc = /^([A-Z]{1,3})('*)(?:@(.+))?$/, Xc = /^#(\d{1,4})('*)(?:@(.+))?$/;
function Yc(n) {
  let e = 0;
  for (const t of n) e = e * 26 + (t.charCodeAt(0) - 64);
  return e - 1;
}
function Kc(n) {
  let e = Math.floor(n) + 1, t = "";
  for (; e > 0; ) {
    const s = (e - 1) % 26;
    t = String.fromCharCode(65 + s) + t, e = Math.floor((e - 1) / 26);
  }
  return t;
}
function Qc(n, e) {
  const t = n.indexOf("/");
  if (t < 0 || !e) return Ae(n);
  const s = Ae(n.slice(0, t)), r = Ae(n.slice(t + 1));
  return s && r && !Be(r) ? be(s, r) : null;
}
function Ni(n, e) {
  const t = e?.numbered === !0, s = Ri(n);
  if ("error" in s) return s;
  const r = s.words;
  if (r.length === 0) return fe('A form needs at least one section, such as "A@8".', 0, n.length);
  const o = [];
  let i = J;
  for (const a of r) {
    const c = Hc.exec(a.text) ?? (t ? Xc.exec(a.text) : null);
    if (!c)
      return fe(
        `\`${a.text}\` is not a section: use capital letters (A to Z, then AA, AB, …), optional primes and an optional length, such as "A@8" or "B'".`,
        a.start,
        a.end
      );
    const l = c[3], h = l === void 0 ? de : Qc(l, t);
    if (!h || Oe(h, J)) return fe(`The length of \`${a.text}\` must be a positive number.`, a.start, a.end);
    const u = c[1] ?? "A";
    o.push({
      part: /^\d/.test(u) ? Number(u) : Yc(u),
      primes: (c[2] ?? "").length,
      len: h,
      range: [a.start, a.end]
    }), i = X(i, h);
  }
  return { sections: o, total: i };
}
const Zc = /^([a-z][a-z0-9_]*)('*)(?:@(.+))?$/, Jc = /^([a-z][a-z0-9_]*)('*)$/, el = /^(\*|[a-z][a-z0-9_]*)('*):(.+)$/;
function tl(n) {
  const e = Ri(n);
  if ("error" in e) return e;
  const t = e.words;
  if (t.length === 0) return fe('A song needs at least one section, such as "verse@8".', 0, n.length);
  const s = [];
  let r = J;
  for (const o of t) {
    const i = Zc.exec(o.text);
    if (!i)
      return fe(
        `\`${o.text}\` is not a section: use a lowercase name, optional primes and an optional length, such as "verse@16" or "chorus'".`,
        o.start,
        o.end
      );
    const a = i[3] ?? "1", c = Ae(a);
    if (!c || Oe(c, J)) return fe(`The length of \`${o.text}\` must be a positive number.`, o.start, o.end);
    s.push({ name: i[1] ?? "", primes: (i[2] ?? "").length, len: c, lenText: a, range: [o.start, o.end] }), r = X(r, c);
  }
  return { sections: s, total: r };
}
function nl(n) {
  const e = Vt(n, 0);
  if (e.length === 0) return fe('Name at least one section, such as "chorus".', 0, n.length);
  if (e.length > an) return fe("Too many section names.", 0, n.length);
  const t = [];
  for (const s of e) {
    const r = Jc.exec(s.text);
    if (!r) return fe(`\`${s.text}\` is not a section name such as "verse" or "chorus'".`, s.start, s.end);
    t.push({ name: r[1] ?? "", primes: (r[2] ?? "").length, range: [s.start, s.end] });
  }
  return { names: t };
}
function sl(n) {
  const e = Vt(n, 0);
  if (e.length === 0) return fe('Give at least one value, such as "verse:.6 *:.9".', 0, n.length);
  if (e.length > an + 1) return fe("Too many section values.", 0, n.length);
  const t = [], s = /* @__PURE__ */ new Set();
  for (const r of e) {
    const o = el.exec(r.text), i = o?.[1], a = (o?.[2] ?? "").length;
    if (!o || i === void 0 || i === "*" && a > 0)
      return fe(`\`${r.text}\` is not a section value such as "verse:.6" or "*:1".`, r.start, r.end);
    const c = `${i}${"'".repeat(a)}`;
    if (s.has(c)) return fe(`\`${c}\` has two values.`, r.start, r.end);
    s.add(c), t.push({ name: i, primes: a, value: o[3] ?? "", range: [r.start, r.end] });
  }
  return { entries: t };
}
const hs = 256, rl = /^([^:]+):([^:]+)$/;
function ol(n) {
  const e = Vt(n, 0);
  if (e.length === 0) return fe('A tempo map needs at least one point, such as "0:120".', 0, n.length);
  if (e.length > hs)
    return fe(
      `A tempo map has at most ${String(hs)} points.`,
      e[hs]?.start ?? 0,
      n.length
    );
  const t = [];
  for (const s of e) {
    const r = rl.exec(s.text), o = r?.[1] === void 0 ? null : Ae(r[1]), i = r?.[2] === void 0 ? null : Ae(r[2]);
    if (!o || !i)
      return fe(
        `\`${s.text}\` is not a point such as "16:120": a cycle, a colon and a tempo in cycles per minute.`,
        s.start,
        s.end
      );
    if (ae(o, J)) return fe(`The cycle of \`${s.text}\` must not be negative.`, s.start, s.end);
    if (Oe(i, J)) return fe(`The tempo of \`${s.text}\` must be positive.`, s.start, s.end);
    const a = t[t.length - 1];
    if (a && ae(o, a.cycle))
      return fe(
        `\`${s.text}\` comes before the point in front of it; list points in order of cycle.`,
        s.start,
        s.end
      );
    t.push({ cycle: o, cpm: i, range: [s.start, s.end] });
  }
  return { points: t };
}
const il = /^([^@]+)(?:@(.+))?$/;
function Gs(n) {
  const e = Vt(n, 0);
  if (e.length === 0) return fe("An envelope needs at least one value.", 0, n.length);
  if (e.length > 256) return fe("An envelope has at most 256 points.", 0, n.length);
  const t = [];
  for (const s of e) {
    const r = il.exec(s.text), o = r?.[1] === void 0 ? null : Ae(r[1]);
    if (!r || !o) return fe(`\`${s.text}\` is not a value such as "0.5" or "1@3".`, s.start, s.end);
    const i = r[2] === void 0 ? de : Ae(r[2]);
    if (!i || Oe(i, J)) return fe(`The weight of \`${s.text}\` must be a positive number.`, s.start, s.end);
    t.push({ value: Number(o.n) / Number(o.d), weight: Number(i.n) / Number(i.d) });
  }
  return { points: t };
}
function al(n, e) {
  const t = n.length, s = n[0];
  if (!s) return 0;
  let r = 0;
  for (let i = 0; i < t - 1; i++) r += n[i]?.weight ?? 0;
  if (t === 1 || r <= 0) return s.value;
  let o = Math.min(1, Math.max(0, e)) * r;
  for (let i = 0; i < t - 1; i++) {
    const a = n[i], c = n[i + 1];
    if (!a || !c) break;
    if (o < a.weight || i === t - 2) {
      const l = a.weight > 0 ? Math.min(1, o / a.weight) : 1;
      return a.value + (c.value - a.value) * l;
    }
    o -= a.weight;
  }
  return n[t - 1]?.value ?? s.value;
}
class Pr extends Error {
  constructor(e) {
    super(e.message), this.error = e;
  }
}
function Ii(n) {
  const e = [];
  for (let u = 0; u < n.length; ) {
    const f = n.charAt(u);
    if (An(f)) {
      u++;
      continue;
    }
    if (f >= "0" && f <= "9") {
      let d = u + 1;
      for (; d < n.length && n.charAt(d) >= "0" && n.charAt(d) <= "9"; ) d++;
      e.push({ t: n.slice(u, d), s: u, e: d }), u = d;
      continue;
    }
    if ("@|&-()".includes(f)) {
      e.push({ t: f, s: u, e: u + 1 }), u++;
      continue;
    }
    return fe(`Unexpected \`${f}\` in a sieve.`, u, u + 1);
  }
  if (e.length > 256) return fe("A sieve has at most 256 symbols.", 0, n.length);
  let t = 0, s = 0;
  const r = (u) => u !== void 0 && /^\d+$/.test(u.t);
  function o(u, f = e[t]) {
    throw new Pr({
      message: u,
      range: f ? [f.s, f.e] : [Math.max(0, n.length - 1), n.length]
    });
  }
  const i = () => e[t]?.t, a = () => {
    let u = c();
    for (; i() === "|"; )
      t++, u = { k: "or", a: u, b: c() };
    return u;
  }, c = () => {
    let u = l();
    for (; i() === "&"; )
      t++, u = { k: "and", a: u, b: l() };
    return u;
  }, l = () => {
    ++s > 32 && o("The sieve nests too deeply.");
    try {
      return i() === "-" ? (t++, { k: "not", a: l() }) : h();
    } finally {
      s--;
    }
  }, h = () => {
    const u = e[t];
    if (u?.t === "(") {
      t++;
      const m = a();
      return i() !== ")" && o("Expected `)`."), t++, m;
    }
    if (!r(u)) return o("Expected a residue class such as `3@0`.");
    t++, i() !== "@" && o("Expected `@` and a remainder, as in `3@0`."), t++;
    const f = e[t];
    if (!r(f)) return o("Expected a remainder after `@`.");
    t++;
    const d = Number(u.t);
    return (d < 1 || d > 1e6) && o("The modulus must be from 1 to 1000000.", u), { k: "class", m: d, r: Number(f.t) % d };
  };
  try {
    const u = a();
    return t < e.length && o(`Unexpected \`${e[t]?.t ?? ""}\`.`), { sieve: u };
  } catch (u) {
    if (u instanceof Pr) return { error: u.error };
    throw u;
  }
}
function Kt(n, e) {
  switch (n.k) {
    case "class":
      return (e % n.m + n.m) % n.m === n.r;
    case "or":
      return Kt(n.a, e) || Kt(n.b, e);
    case "and":
      return Kt(n.a, e) && Kt(n.b, e);
    case "not":
      return !Kt(n.a, e);
  }
}
const Cr = [
  "ruler",
  "thuemorse",
  "norgard",
  "fib",
  "sturm",
  "vdc",
  "prime",
  "collatz",
  "digits"
], cl = 2 ** 31 - 1, Tt = (n, e, t) => n !== void 0 && Number.isInteger(n) && n >= e && n <= t;
function ll(n, e, t) {
  let s = 1n, r = n % t, o = e;
  for (; o > 0n; )
    (o & 1n) === 1n && (s = s * r % t), r = r * r % t, o >>= 1n;
  return s;
}
function ul(n) {
  if (n < 2) return !1;
  for (const r of [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37]) {
    if (n === r) return !0;
    if (n % r === 0) return !1;
  }
  if (n < 1369) return !0;
  const e = BigInt(n);
  let t = e - 1n, s = 0;
  for (; (t & 1n) === 0n; )
    t >>= 1n, s++;
  for (const r of [2n, 3n, 5n, 7n]) {
    let o = ll(r, t, e);
    if (o === 1n || o === e - 1n) continue;
    let i = !0;
    for (let a = 1; a < s; a++)
      if (o = o * o % e, o === e - 1n) {
        i = !1;
        break;
      }
    if (i) return !1;
  }
  return !0;
}
function hl(n, e) {
  let t = 0, s = 1 % e;
  for (const r of n.toString(2)) {
    const o = t * ((2 * s - t + e) % e) % e, i = (t * t + s * s) % e;
    r === "1" ? (t = i, s = (o + i) % e) : (t = o, s = i);
  }
  return t;
}
function fl(n, e) {
  let t = n;
  if (t < e) return t;
  t -= e;
  let s = 2, r = e;
  for (; ; ) {
    const o = r * (e - 1) * s;
    if (t < o) {
      const i = r + Math.floor(t / s), a = t % s;
      return Math.floor(i / e ** (s - 1 - a)) % e;
    }
    t -= o, r *= e, s++;
  }
}
function dl(n, e, t, s) {
  if (Tt(e, 0, cl))
    switch (n) {
      case "ruler": {
        let r = e + 1, o = 0;
        for (; r % 2 === 0; )
          r /= 2, o++;
        return o;
      }
      case "thuemorse": {
        let r = e >>> 0, o = 0;
        for (; r !== 0; )
          r &= r - 1, o++;
        return o & 1;
      }
      case "norgard": {
        if (e === 0) return 0;
        let r = 0;
        for (const o of e.toString(2)) r = o === "1" ? r + 1 : 0 - r;
        return r;
      }
      case "fib": {
        const r = t ?? 12;
        return Tt(r, 1, 1e6) ? hl(e, r) : void 0;
      }
      case "sturm": {
        const r = t ?? 1, o = s ?? 2;
        return !Tt(o, 1, 1048576) || !Tt(r, 0, o) ? void 0 : Math.floor((e + 1) * r / o) - Math.floor(e * r / o);
      }
      case "vdc": {
        const r = t ?? 2;
        if (!Tt(r, 2, 36)) return;
        let o = 0, i = 1 / r, a = e;
        for (; a > 0; )
          o += a % r * i, a = Math.floor(a / r), i /= r;
        return o;
      }
      case "prime":
        return ul(e) ? 1 : 0;
      case "collatz": {
        let r = e + 1, o = 0;
        for (; r !== 1 && o < 1024; ) {
          if (r = r % 2 === 0 ? r / 2 : 3 * r + 1, r > 2 ** 52) return 1024;
          o++;
        }
        return o;
      }
      case "digits": {
        const r = t ?? 10;
        return Tt(r, 2, 36) ? fl(e, r) : void 0;
      }
      default:
        return;
    }
}
function Or(n) {
  if (n > 18) return 1 / 0;
  let e = 1;
  for (let t = 2; t <= n; t++) e *= t;
  return e;
}
function pl(n, e) {
  const t = Array.from({ length: n }, (i, a) => a);
  let s = Math.max(0, Math.floor(e));
  const r = Or(n);
  Number.isFinite(r) && (s %= r);
  const o = [];
  for (let i = 0; i < n; i++) {
    const a = Or(n - 1 - i), c = Number.isFinite(a) ? Math.floor(s / a) : 0;
    Number.isFinite(a) && (s %= a), o.push(t.splice(Math.min(c, t.length - 1), 1)[0] ?? 0);
  }
  return o;
}
const $r = ["plainhunt"];
function Lr(n, e, t) {
  if (n !== "plainhunt" || !Tt(e, 3, 16)) return null;
  const s = 2 * e, r = (Math.floor(t) % s + s) % s, o = Array.from({ length: e }, (i, a) => a + 1);
  for (let i = 0; i < r; i++)
    for (let a = i % 2; a + 1 < e; a += 2) {
      const c = o[a] ?? 0;
      o[a] = o[a + 1] ?? 0, o[a + 1] = c;
    }
  return o;
}
function ml(n) {
  return n.length === 12 && n.every((e) => Tt(e, 0, 11)) && new Set(n).size === 12;
}
const gl = /^(RI|P|I|R)(\d{1,2})$/;
function Pi(n) {
  const e = gl.exec(n);
  if (!e) return null;
  const t = Number(e[2]);
  if (t > 11) return null;
  const s = e[1] ?? "P";
  return { retro: s.startsWith("R"), invert: s.includes("I"), t };
}
const or = 16, Ds = 2 ** 20, Bs = /^[A-Za-z0-9#._^'-]+$/;
function Fs(n) {
  return fe(`\`${n.text}\` is not a symbol: use letters, digits and . _ # - ^ '.`, n.start, n.end);
}
function Ci(n) {
  const e = Vt(n, 0);
  if (e.length === 0) return fe("The axiom needs at least one symbol.", 0, n.length);
  for (const t of e) if (!Bs.test(t.text)) return Fs(t);
  return { atoms: e.map((t) => t.text) };
}
function Oi(n) {
  const e = /* @__PURE__ */ new Map();
  if (n.trim() === "") return { rules: e };
  let t = 0;
  for (let s = 0; s <= n.length; s++) {
    if (s < n.length && n.charAt(s) !== ",") continue;
    const r = n.slice(t, s), o = r.indexOf("|");
    if (o >= 0) return fe("Choosing between rules with `|` is not supported yet.", t + o, t + o + 1);
    const i = r.indexOf("=");
    if (i < 0) return fe("Expected a rule such as `a=a b`.", t, s);
    const a = Vt(r.slice(0, i), t), c = Vt(r.slice(i + 1), t + i + 1), l = a[0];
    if (!l || a.length !== 1) return fe("A rule rewrites exactly one symbol.", t, t + i);
    if (!Bs.test(l.text)) return Fs(l);
    if (c.length === 0) return fe("A rule needs at least one symbol after `=`.", t + i, s);
    for (const h of c) if (!Bs.test(h.text)) return Fs(h);
    if (e.has(l.text)) return fe(`\`${l.text}\` has two rules.`, l.start, l.end);
    e.set(
      l.text,
      c.map((h) => h.text)
    ), t = s + 1;
  }
  return { rules: e };
}
function $i(n, e, t) {
  const s = Math.max(0, Math.min(or, Math.floor(t))), r = new Set(n);
  for (const [l, h] of e) {
    r.add(l);
    for (const u of h) r.add(u);
  }
  const o = Ds + 1, i = [new Map([...r].map((l) => [l, 1]))];
  for (let l = 1; l <= s; l++) {
    const h = i[l - 1] ?? /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map();
    for (const f of r) {
      const d = e.get(f);
      if (!d) {
        u.set(f, 1);
        continue;
      }
      let m = 0;
      for (const w of d)
        if (m += h.get(w) ?? 1, m >= o) {
          m = o;
          break;
        }
      u.set(f, m);
    }
    i.push(u);
  }
  const a = i[s] ?? /* @__PURE__ */ new Map();
  let c = 0;
  for (const l of n) c = Math.min(o, c + (a.get(l) ?? 1));
  return c > Ds ? null : { axiom: n, rules: e, lens: i, total: c, generations: s };
}
function bl(n, e) {
  let t = n.generations, s = n.axiom, r = e;
  for (; ; ) {
    const o = n.lens[t];
    let i;
    for (const c of s) {
      const l = o?.get(c) ?? 1;
      if (r < l) {
        i = c;
        break;
      }
      r -= l;
    }
    if (i === void 0) return s[s.length - 1] ?? "";
    if (t === 0) return i;
    const a = n.rules.get(i);
    if (!a) return i;
    s = a, t--;
  }
}
const he = (n, e, t) => Math.min(t, Math.max(e, n));
function kt(n) {
  let e = n | 0;
  return e === 0 && (e = 625341585), () => (e ^= e << 13, e ^= e >>> 17, e ^= e << 5, (e >>> 0) / 4294967295 * 2 - 1);
}
function Vs(n, e, t = 625341585) {
  const s = kt(t);
  let r = 0, o = 0, i = 0, a = 0, c = 0;
  for (let l = 0; l < e.length; l++) {
    const h = s();
    let u = h;
    n === "pink" ? (r = 0.99765 * r + h * 0.099046, o = 0.963 * o + h * 0.2965164, i = 0.57 * i + h * 1.0526913, u = r + o + i + h * 0.1848) : n === "brown" && (a = (a + 0.02 * h) / 1.02, u = a), e[l] = u, c = Math.max(c, Math.abs(u));
  }
  if (n !== "white" && c > 0) {
    const l = 0.9 / c;
    for (let h = 0; h < e.length; h++) e[h] = (e[h] ?? 0) * l;
  }
}
function vl(n, e) {
  Vs("white", n, e);
  const t = n.length;
  for (let s = 0; s < t; s++) n[s] = (n[s] ?? 0) * Math.exp(-6.9 * s / t);
}
function mn(n, e, t, s) {
  const r = n + Math.max(e, t.a), o = [
    [n, 0],
    [n + t.a, s]
  ], i = s * t.s;
  let a = s;
  if (t.s < 1) {
    const c = Math.max(t.d, 1e-3);
    n + t.a + c <= r ? (o.push([n + t.a + c, i]), a = i) : a = s - (s - i) * ((r - n - t.a) / c);
  }
  return o.push([r, a], [r + t.r, 0]), o;
}
function yl(n, e, t) {
  const s = Math.max(0, e.a), r = [
    [n, 0],
    [n + s, t]
  ], o = he(e.s, 0, 1);
  if (o < 1) {
    const i = Math.max(e.d, 1e-3);
    r.push([n + s + i, t * o]);
  }
  return r;
}
function wl(n, e, t, s) {
  if (!(e > n)) return 0;
  const r = Math.max(0, t.a);
  if (r > 0 && e < n + r) return s * ((e - n) / r);
  const o = he(t.s, 0, 1), i = s * o;
  if (o >= 1) return i;
  const a = Math.max(t.d, 1e-3), c = e - n - r;
  return c < a ? s - (s - i) * (c / a) : i;
}
const qr = 1e-4, kl = 30;
function _r(n, e, t, s, r = "target") {
  if (!Number.isFinite(e) || !Number.isFinite(t)) return;
  const o = Math.max(0, t), i = Number.isFinite(s) ? he(s, 0, kl) : 0;
  let a = e;
  if (typeof n.minValue == "number" && Number.isFinite(n.minValue) && (a = Math.max(a, n.minValue)), typeof n.maxValue == "number" && Number.isFinite(n.maxValue) && (a = Math.min(a, n.maxValue)), r === "exponential") {
    const c = typeof n.maxValue == "number" && Number.isFinite(n.maxValue) && n.maxValue < qr ? Math.max(n.maxValue, Number.MIN_VALUE) : qr;
    a = Math.max(a, c);
  }
  if (i <= 0) {
    n.setValueAtTime(a, o);
    return;
  }
  r === "linear" ? n.linearRampToValueAtTime(a, o + i) : r === "exponential" ? n.exponentialRampToValueAtTime(a, o + i) : n.setTargetAtTime(a, o, i);
}
function Gr(n, e = 64) {
  const t = new Float32Array(e + 1), s = new Float32Array(e + 1);
  for (let r = 1; r <= e; r++) {
    const o = Math.sin(Math.PI * r * n);
    t[r] = 2 / (r * Math.PI) * Math.sin(2 * Math.PI * r * n), s[r] = 4 / (r * Math.PI) * o * o;
  }
  return { real: t, imag: s };
}
const Li = /* @__PURE__ */ new Map([
  ["organ", [1, 0.8, 0, 0.6, 0, 0, 0, 0.4]],
  ["hollow", [1, 0, 0.33, 0, 0.2, 0, 0.14, 0, 0.11]],
  ["bright", Array.from({ length: 16 }, (n, e) => 1 / (e + 1))],
  ["soft", [1, 0.2, 0.05]],
  ["reed", [1, 0.5, 0.8, 0.3, 0.6, 0.2, 0.4, 0.15]],
  ["glass", [1, 0, 0, 0.5, 0, 0, 0, 0, 0.25]]
]);
function Ml(n) {
  const e = Li.get(n.toLowerCase());
  if (!e) return null;
  const t = new Float32Array(e.length + 1), s = new Float32Array(e.length + 1);
  return e.forEach((r, o) => {
    s[o + 1] = r;
  }), { real: t, imag: s };
}
function qi(n, e = 32) {
  const t = (s) => s + 1;
  switch (n) {
    case "sine":
      return [1];
    case "sawtooth":
      return Array.from({ length: e }, (s, r) => (r % 2 === 0 ? 1 : -1) * 2 / (Math.PI * t(r)));
    case "square":
      return Array.from({ length: e }, (s, r) => t(r) % 2 === 1 ? 4 / (Math.PI * t(r)) : 0);
    case "triangle":
      return Array.from({ length: e }, (s, r) => {
        const o = t(r);
        return o % 2 === 0 ? 0 : ((o - 1) / 2 % 2 === 0 ? 1 : -1) * 8 / (Math.PI * Math.PI * o * o);
      });
    default:
      return null;
  }
}
function xl(n) {
  const e = n.length + 1, t = new Float32Array(e), s = new Float32Array(e);
  let r = 0;
  n.forEach((c, l) => {
    if (c === 0) return;
    const h = r % 2 === 0 ? t : s;
    h[l + 1] = c, r++;
  });
  let o = 0;
  const i = 512;
  for (let c = 0; c < i; c++) {
    const l = 2 * Math.PI * c / i;
    let h = 0;
    n.forEach((u, f) => {
      h += u * Math.sin((f + 1) * l);
    }), o = Math.max(o, Math.abs(h));
  }
  const a = o > 0 ? 1 / o : 1;
  for (let c = 0; c < e; c++)
    t[c] = (t[c] ?? 0) * a, s[c] = (s[c] ?? 0) * a;
  return { left: { real: new Float32Array(e), imag: t }, right: { real: new Float32Array(e), imag: s } };
}
function El() {
  const n = new Float32Array(8), e = new Float32Array(8);
  for (const t of [1, 3, 5, 7]) {
    const s = Math.PI * t / 8;
    e[t] = 1 / t * (Math.sin(s) / s);
  }
  return { real: n, imag: e };
}
function Sl(n, e = 48) {
  const t = 2 - he(n, 0, 1), s = new Float32Array(e + 1), r = new Float32Array(e + 1);
  for (let o = 1; o <= e; o++) r[o] = o ** -t;
  return { real: s, imag: r };
}
const zs = /* @__PURE__ */ new Map([
  ["a", [800, 1150, 2900, 0.5, 0.25]],
  ["e", [400, 1600, 2700, 0.4, 0.25]],
  ["i", [270, 2140, 2950, 0.3, 0.2]],
  ["o", [450, 800, 2830, 0.5, 0.15]],
  ["u", [325, 700, 2530, 0.3, 0.1]],
  ["ae", [660, 1720, 2410, 0.5, 0.3]],
  ["ah", [730, 1090, 2440, 0.6, 0.25]],
  ["aw", [570, 840, 2410, 0.6, 0.2]],
  ["eh", [530, 1840, 2480, 0.4, 0.3]],
  ["er", [490, 1350, 1690, 0.5, 0.4]],
  ["ih", [390, 1990, 2550, 0.35, 0.25]],
  ["oh", [480, 820, 2600, 0.5, 0.15]],
  ["oo", [300, 870, 2240, 0.3, 0.1]],
  ["uh", [640, 1190, 2390, 0.55, 0.25]]
]), Al = /* @__PURE__ */ new Map([
  ["bass", { scale: 0.9, f4: 3200, f5: 3700 }],
  ["tenor", { scale: 1, f4: 3400, f5: 3950 }],
  ["alto", { scale: 1.12, f4: 3750, f5: 4350 }],
  ["soprano", { scale: 1.22, f4: 4e3, f5: 4700 }],
  ["child", { scale: 1.35, f4: 4400, f5: 5200 }]
]), Tl = { scale: 1, f4: 3400, f5: 3950 }, Rl = [90, 110, 170, 250, 300];
function ir(n) {
  return Al.get((n ?? "tenor").toLowerCase()) ?? Tl;
}
function Nl(n) {
  return ir(n).scale;
}
function _i(n, e, t, s) {
  const r = 2 ** (s / 12);
  return [n[0] * t.scale, n[1] * t.scale, n[2] * t.scale, t.f4, t.f5].map((i) => he(i * r, 50, 16e3)).map((i, a) => [i, e[a] ?? 0, he(i / ((Rl[a] ?? 200) * t.scale), 2, 30)]);
}
function Gi(n, e, t = 0) {
  const s = zs.get(n) ?? zs.get("ah") ?? [730, 1090, 2440, 0.6, 0.25];
  return _i([s[0], s[1], s[2]], [1, s[3], s[4], 0.12, 0.06], ir(e), t);
}
function Il(n, e = 0) {
  return _i([250, 1100, 2500], [1, 0.06, 0.03, 0.02, 0.01], ir(n), e);
}
new Map(
  [...zs.keys()].map((n) => [n, Gi(n).slice(0, 3)])
);
const zt = (n, e, t, s) => ({
  kind: "plosive",
  dur: 0.03,
  filter: "bandpass",
  f: n,
  q: e,
  gain: t,
  voiced: s,
  tract: !1
}), $t = (n, e, t, s, r, o = !1) => ({ kind: "fricative", dur: o ? 0.06 : 0.08, filter: n, f: e, q: t, gain: s, voiced: r, tract: o }), fs = (n) => ({
  kind: "nasal",
  dur: 0.06,
  filter: "lowpass",
  f: n,
  q: 0.7,
  gain: 0.6,
  voiced: !0,
  tract: !1
}), Cn = (n) => ({
  kind: "approximant",
  dur: 0.05,
  filter: "bandpass",
  f: 1e3,
  q: 1,
  gain: 0,
  voiced: !0,
  tract: !0,
  locus: n
}), Wn = /* @__PURE__ */ new Map([
  ["p", zt(900, 1, 0.5, !1)],
  ["t", zt(4e3, 1.5, 0.5, !1)],
  ["k", zt(2e3, 2, 0.5, !1)],
  ["b", zt(700, 1, 0.3, !0)],
  ["d", zt(3500, 1.5, 0.3, !0)],
  ["g", zt(1800, 2, 0.3, !0)],
  ["f", $t("bandpass", 7e3, 0.7, 0.25, !1)],
  ["th", $t("bandpass", 6500, 0.8, 0.15, !1)],
  ["s", $t("highpass", 5500, 0.7, 0.5, !1)],
  ["sh", $t("bandpass", 2800, 1.5, 0.5, !1)],
  ["h", $t("bandpass", 1500, 0.5, 0.4, !1, !0)],
  ["v", $t("bandpass", 6e3, 0.7, 0.15, !0)],
  ["z", $t("highpass", 5e3, 0.7, 0.3, !0)],
  ["m", fs(300)],
  ["n", fs(400)],
  ["ng", fs(500)],
  ["l", Cn("oo")],
  ["r", Cn("er")],
  ["w", Cn("u")],
  ["y", Cn("i")]
]);
function Pl(n, e = 4096) {
  const s = 2 ** (Math.min(16, Math.max(1, Math.round(n))) - 1), r = new Float32Array(e);
  for (let o = 0; o < e; o++) {
    const i = o / (e - 1) * 2 - 1;
    r[o] = Math.round(i * s) / s;
  }
  return r;
}
function Cl(n, e = 1024) {
  const t = Math.min(1, Math.max(0, n)), s = 1 + t * 30, r = Math.tanh(s), o = 1 - 0.4 * t, i = new Float32Array(e);
  for (let a = 0; a < e; a++) {
    const c = a / (e - 1) * 2 - 1;
    i[a] = Math.tanh(s * c) / r * o;
  }
  return i;
}
function ds(n, e) {
  return n <= 1 ? [0] : Array.from({ length: n }, (t, s) => (s / (n - 1) - 0.5) * e);
}
const ar = { base: 0.3, span: 1.2, predelay: 4e-3, damping: 0.6, density: 1, wet: 0.5 }, xn = /* @__PURE__ */ new Map([
  ["room", ar],
  ["hall", { base: 1.2, span: 2.8, predelay: 0.02, damping: 0.4, density: 1, wet: 0.5 }],
  ["plate", { base: 0.8, span: 2.2, predelay: 0, damping: 0.15, density: 1, wet: 0.55 }],
  ["church", { base: 2.5, span: 4.5, predelay: 0.04, damping: 0.55, density: 1, wet: 0.45 }],
  ["outdoor", { base: 0.15, span: 0.6, predelay: 0.01, damping: 0.8, density: 0.08, wet: 0.35 }]
]);
function Ol(n, e) {
  const t = xn.get(n) ?? ar;
  return t.base + t.span * he(e, 0, 1);
}
function $l(n, e, t, s, r = {}) {
  const o = xn.get(t) ?? ar, i = he(r.predelay ?? o.predelay, 0, 0.5), a = he(r.damping ?? o.damping, 0, 1), c = kt(s), l = n.length, h = Math.min(l, Math.round(i * e));
  let u = 0;
  for (let f = 0; f < l; f++) {
    if (f < h) {
      n[f] = 0;
      continue;
    }
    const d = (f - h) / Math.max(1, l - h);
    let m = c();
    o.density < 1 && Math.abs(c()) > o.density ? m = 0 : o.density < 1 && (m /= Math.sqrt(o.density)), u += (1 - a * 0.9 * d) * (m - u), n[f] = u * Math.exp(-6.9 * d);
  }
}
const Di = { count: 6, min: 4e-3, max: 0.025, gain: 0.5 }, Ll = /* @__PURE__ */ new Map([
  ["room", Di],
  ["hall", { count: 6, min: 0.012, max: 0.07, gain: 0.4 }],
  ["plate", { count: 0, min: 0, max: 0, gain: 0 }],
  ["church", { count: 8, min: 0.02, max: 0.12, gain: 0.35 }],
  ["outdoor", { count: 2, min: 0.06, max: 0.25, gain: 0.25 }]
]);
function ql(n, e, t) {
  const s = Ll.get(n) ?? Di, r = kt(t), o = 0.5 + he(e, 0, 1), i = [];
  for (let a = 0; a < s.count; a++) {
    const c = (a + 0.5 + 0.4 * r()) / s.count, l = a % 2 === 0 ? -1 : 1;
    i.push({
      delay: Math.min(0.5, (s.min + (s.max - s.min) * c) * o),
      gain: s.gain * 0.75 ** a,
      pan: l * (0.3 + 0.6 * Math.abs(r())),
      cutoff: 6e3 * 0.8 ** a
    });
  }
  return i;
}
function _l(n) {
  return n > 1 ? he(2e4 * n ** -0.65, 1200, 2e4) : 2e4;
}
function Gl(n) {
  return n > 1 ? Math.min(0.5, 0.5 * Math.log(n) / Math.log(50)) : 0;
}
function Dl(n) {
  const e = he(n, 0, 1);
  return { cutoff: 2e4 * 0.02 ** e, gain: 1 - 0.5 * e };
}
function ps(n, e, t, s, r = 0.02) {
  const o = [];
  if (!(t > 0) || !(e > 0)) return o;
  const i = kt(n), a = () => Math.min(0.999999, (i() + 1) / 2);
  let c = 0;
  for (; o.length < s && (c += Math.max(r, -Math.log(1 - a()) / t), !(c >= e)); )
    o.push({ at: c, v: a(), w: a() });
  return o;
}
function Us(n, e, t) {
  const s = Math.max(2, Math.round(e)), r = Math.max(1, Math.round(t)), o = kt(n), i = Array.from({ length: r + 1 }, () => he((o() + 1) / 2, 0, 1)), a = new Float32Array(s);
  for (let c = 0; c < s; c++) {
    const l = c / (s - 1) * r, h = Math.min(r - 1, Math.floor(l)), u = l - h, f = (1 - Math.cos(Math.PI * u)) / 2, d = i[h] ?? 0, m = i[h + 1] ?? d;
    a[c] = d + (m - d) * f;
  }
  return a;
}
function Bl(n, e, t, s) {
  const r = Math.max(2, Math.round(e)), o = new Float32Array(r), i = Us(n ^ 1540483477, r, Math.max(1, Math.min(r / 2, t * s)));
  let c = (kt(n)() + 1) / 2;
  const l = t / (r - 1);
  for (let h = 0; h < r; h++)
    o[h] = ((1 - Math.cos(2 * Math.PI * c)) / 2) ** 1.5, c += s * l * (0.75 + 0.5 * (i[h] ?? 0.5));
  return o;
}
function Fl(n, e, t, s, r, o, i, a) {
  const c = [];
  if (!(t > 0) || !(e > 0) || !(s > 0) || !(i > 0)) return c;
  const l = kt(n), h = Math.min(s, i), u = Math.max(0, i - h), f = 1 / t, d = he(o, 0, 1), m = he(r, 0, 1);
  for (let w = 0; c.length < a; w++) {
    const v = w * f + d * f * 0.5 * l();
    if (v >= e) break;
    c.push({ at: Math.max(0, v), offset: he(m * u + d * u * 0.5 * l(), 0, u), len: h });
  }
  return c;
}
function Vl(n, e, t, s = 0.5) {
  const r = qi(n) ?? [1], o = Math.max(1, Math.round(s * t)), i = new Float32Array(o), a = 2 * Math.PI * e / t;
  r.forEach((l, h) => {
    const u = h + 1;
    if (!(l === 0 || u * e >= t / 2))
      for (let f = 0; f < o; f++) i[f] = (i[f] ?? 0) + l * Math.sin(u * a * f);
  });
  let c = 0;
  for (const l of i) c = Math.max(c, Math.abs(l));
  if (c > 0) for (let l = 0; l < o; l++) i[l] = (i[l] ?? 0) * 0.9 / c;
  return i;
}
const en = (n, e) => typeof n == "number" && Number.isFinite(n) ? n : e;
function zl(n) {
  const e = he(n, -6, 6);
  return {
    shelves: [0, 1, 2, 3].map((t) => ({ freq: 1e3 * 2 ** (t - 1.5), gain: e })),
    makeup: -2 * e
  };
}
const Ul = [0.6923878, 0.9360654322959, 0.988229522686, 0.9987488452737], Wl = [0.4021921162426, 0.856171088242, 0.9722909545651, 0.9952884791278];
function Bi() {
  const n = (e, t) => {
    const s = e * e;
    return { feedforward: t ? [0, s, 0, -1] : [s, 0, -1], feedback: [1, 0, -s] };
  };
  return {
    first: Ul.map((e, t) => n(e, t === 0)),
    second: Wl.map((e) => n(e, !1))
  };
}
function jl(n, e) {
  let t = 0, s = 0;
  n.feedforward.forEach((a, c) => {
    t += a * Math.cos(e * c), s -= a * Math.sin(e * c);
  });
  let r = 0, o = 0;
  n.feedback.forEach((a, c) => {
    r += a * Math.cos(e * c), o -= a * Math.sin(e * c);
  });
  const i = r * r + o * o;
  return [(t * r + s * o) / i, (s * r - t * o) / i];
}
function Hl(n) {
  const e = 2 * Math.PI * n, t = (l) => l.reduce(
    ([h, u], f) => {
      const [d, m] = jl(f, e);
      return [h * d - u * m, h * m + u * d];
    },
    [1, 0]
  ), { first: s, second: r } = Bi(), [o, i] = t(s), [a, c] = t(r);
  return Math.atan2(c * o - a * i, a * o + c * i);
}
const Xl = Math.sign(Hl(0.125));
function Yl(n) {
  return Xl * Math.sign(n);
}
const Ws = 1024, Dr = 256;
function js(n) {
  const e = typeof n == "string" ? tr.indexOf(n) : -1;
  return e < 0 ? 0 : e;
}
function ms(n) {
  return {
    mode: js(n.spectral),
    amount: he(en(n.samount, 1), 0, 1),
    gate: he(en(n.sgate, -40), -90, 0),
    comb: he(en(n.scomb, 110), 20, 2e3),
    shift: he(en(n.sshift, 0), -24, 24)
  };
}
function Kl(n, e, t) {
  const s = n.length;
  for (let r = 1, o = 0; r < s; r++) {
    let i = s >> 1;
    for (; (o & i) !== 0; )
      o ^= i, i >>= 1;
    if (o ^= i, r < o) {
      const a = n[r] ?? 0;
      n[r] = n[o] ?? 0, n[o] = a;
      const c = e[r] ?? 0;
      e[r] = e[o] ?? 0, e[o] = c;
    }
  }
  for (let r = 2; r <= s; r <<= 1) {
    const o = (t ? 2 : -2) * Math.PI / r, i = Math.cos(o), a = Math.sin(o), c = r >> 1;
    for (let l = 0; l < s; l += r) {
      let h = 1, u = 0;
      for (let f = 0; f < c; f++) {
        const d = l + f, m = d + c, w = n[m] ?? 0, v = e[m] ?? 0, E = w * h - v * u, y = w * u + v * h, g = n[d] ?? 0, p = e[d] ?? 0;
        n[m] = g - E, e[m] = p - y, n[d] = g + E, e[d] = p + y;
        const k = h * i - u * a;
        u = h * a + u * i, h = k;
      }
    }
  }
  if (t)
    for (let r = 0; r < s; r++)
      n[r] = (n[r] ?? 0) / s, e[r] = (e[r] ?? 0) / s;
}
function Ql(n, e, t, s) {
  const r = new Float64Array(n);
  let o = 0;
  for (let c = 0; c < n; c++) {
    const l = 0.5 - 0.5 * Math.cos(2 * Math.PI * c / n);
    r[c] = l, o += l * l;
  }
  const i = n / 2 + 1, a = s | 0;
  return {
    n,
    hop: e,
    sr: t,
    scale: e / o,
    ring: new Float64Array(n),
    ringPos: 0,
    count: 0,
    acc: new Float64Array(n),
    outQ: new Float64Array(e),
    outIdx: 0,
    re: new Float64Array(n),
    im: new Float64Array(n),
    win: r,
    mag: new Float64Array(i),
    avg: new Float64Array(i),
    frozen: new Float64Array(i),
    fphase: new Float64Array(i),
    smag: new Float64Array(i),
    sphase: new Float64Array(i),
    capFrames: 0,
    capEnergy: 0,
    rng: a === 0 ? 625341585 : a,
    fade: 1,
    mode: 0
  };
}
function Zl(n, e, t, s, r) {
  const o = n.n, i = n.hop, a = o / 2, c = 2 * Math.PI, l = Math.round(s.mode);
  l !== n.mode && (n.mode = l, n.capFrames = 0, n.capEnergy = 0, n.fade = 1);
  const h = Math.min(1, Math.max(0, s.amount)), u = n.re, f = n.im, d = n.win, m = n.mag, w = n.ring, v = n.acc;
  for (let E = 0; E < t.length; E++)
    if (t[E] = n.outQ[n.outIdx] ?? 0, n.outIdx++, w[n.ringPos] = e === null ? 0 : e[E] ?? 0, n.ringPos = (n.ringPos + 1) % o, n.count++, !(n.count < i)) {
      n.count = 0, n.outIdx = 0, e === null && (n.fade = Math.max(0, n.fade - 0.1));
      for (let y = 0; y < o; y++)
        u[y] = (w[(n.ringPos + y) % o] ?? 0) * (d[y] ?? 0), f[y] = 0;
      if (r(u, f, !1), l > 0 && h > 0) {
        let y = 0;
        for (let g = 0; g <= a; g++) {
          const p = u[g] ?? 0, k = f[g] ?? 0, A = p * p + k * k;
          y += A, m[g] = Math.sqrt(A);
        }
        if (l === 1) {
          y > 1e-9 && n.capFrames < 4 && (n.capFrames++, y > n.capEnergy && (n.capEnergy = y, n.frozen.set(m)));
          const g = h * n.fade;
          for (let p = 0; p <= a; p++) {
            const k = ((n.fphase[p] ?? 0) + c * p * i / o) % c;
            n.fphase[p] = k;
            const A = n.frozen[p] ?? 0;
            u[p] = (1 - g) * (u[p] ?? 0) + g * A * Math.cos(k), f[p] = (1 - g) * (f[p] ?? 0) + g * A * Math.sin(k);
          }
        } else if (l === 2) {
          const g = 0.99 * h;
          for (let p = 0; p <= a; p++) {
            const k = m[p] ?? 0, A = (n.avg[p] ?? 0) * g + k * (1 - g);
            n.avg[p] = A, k > 1e-20 ? (u[p] = (u[p] ?? 0) * A / k, f[p] = (f[p] ?? 0) * A / k) : (u[p] = A, f[p] = 0);
          }
        } else if (l === 3) {
          const g = o / 4 * 10 ** (Math.min(0, Math.max(-90, s.gate)) / 20);
          for (let p = 0; p <= a; p++)
            (m[p] ?? 0) < g && (u[p] = (u[p] ?? 0) * (1 - h), f[p] = (f[p] ?? 0) * (1 - h));
        } else if (l === 4)
          for (let g = 0; g <= a; g++)
            u[g] = (1 - h) * (u[g] ?? 0) + h * (m[g] ?? 0), f[g] = (1 - h) * (f[g] ?? 0);
        else if (l === 5) {
          let g = n.rng;
          for (let p = 0; p <= a; p++) {
            g ^= g << 13, g ^= g >>> 17, g ^= g << 5;
            const k = (g >>> 0) / 4294967296 * c, A = m[p] ?? 0;
            u[p] = (1 - h) * (u[p] ?? 0) + h * A * Math.cos(k), f[p] = (1 - h) * (f[p] ?? 0) + h * A * Math.sin(k);
          }
          n.rng = g;
        } else if (l === 6) {
          const g = Math.min(2e3, Math.max(20, s.comb));
          for (let p = 0; p <= a; p++) {
            const k = p * n.sr / o / g;
            let A = 0;
            k >= 0.5 && (A = Math.max(0, 1 - 4 * Math.abs(k - Math.round(k))));
            const O = 1 - h + h * A;
            u[p] = (u[p] ?? 0) * O, f[p] = (f[p] ?? 0) * O;
          }
        } else if (l === 7) {
          const g = 2 ** (Math.min(24, Math.max(-24, s.shift)) / 12);
          n.smag.fill(0);
          for (let p = 0; p <= a; p++) {
            const k = Math.round(p * g);
            k <= a && (n.smag[k] = (n.smag[k] ?? 0) + (m[p] ?? 0));
          }
          for (let p = 0; p <= a; p++) {
            const k = ((n.sphase[p] ?? 0) + c * p * i / o) % c;
            n.sphase[p] = k;
            const A = n.smag[p] ?? 0;
            u[p] = (1 - h) * (u[p] ?? 0) + h * A * Math.cos(k), f[p] = (1 - h) * (f[p] ?? 0) + h * A * Math.sin(k);
          }
        }
        f[0] = 0, f[a] = 0;
        for (let g = 1; g < a; g++)
          u[o - g] = u[g] ?? 0, f[o - g] = -(f[g] ?? 0);
      }
      r(u, f, !0);
      for (let y = 0; y < o; y++) v[y] = (v[y] ?? 0) + (u[y] ?? 0) * (d[y] ?? 0) * n.scale;
      for (let y = 0; y < i; y++) n.outQ[y] = v[y] ?? 0;
      v.copyWithin(0, i), v.fill(0, o - i);
    }
}
const Br = /* @__PURE__ */ new Map([
  ["short", 255],
  ["medium", 1023],
  ["long", 4095]
]), Jl = 6, eu = new Set(nr);
function Fr(n) {
  let e = 1, t = 1;
  const s = n * n / 4;
  for (let r = 1; r < 64 && (t *= s / (r * r), e += t, !(t < e * 1e-12)); r++)
    ;
  return e;
}
function tu(n, e = Jl) {
  const t = new Float64Array(n), s = n - 1, r = Fr(e);
  for (let o = 0; o < n; o++) {
    const i = s > 0 ? 2 * o / s - 1 : 0;
    t[o] = Fr(e * Math.sqrt(Math.max(0, 1 - i * i))) / r;
  }
  return t;
}
function gs(n, e, t) {
  const s = new Float64Array(n), r = (n - 1) / 2;
  let o = 0;
  for (let i = 0; i < n; i++) {
    const a = i - r, l = (a === 0 ? 2 * e : Math.sin(2 * Math.PI * e * a) / (Math.PI * a)) * (t[i] ?? 0);
    s[i] = l, o += l;
  }
  if (o !== 0) for (let i = 0; i < n; i++) s[i] = (s[i] ?? 0) / o;
  return s;
}
function nu(n, e) {
  let t = 0, s = 0;
  const r = 2 * Math.PI * e;
  for (let o = 0; o < n.length; o++) {
    const i = n[o] ?? 0;
    t += i * Math.cos(r * o), s -= i * Math.sin(r * o);
  }
  return Math.hypot(t, s);
}
function su(n, e, t, s, r) {
  const o = s % 2 === 1 ? s : s + 1, i = r / 2, a = (f) => he(f, 10, i * 0.98) / r, c = tu(o), l = (o - 1) / 2;
  let h;
  if (n === "lowpass" || n === "highpass") {
    if (h = gs(o, a(e), c), n === "highpass") {
      for (let f = 0; f < o; f++) h[f] = -(h[f] ?? 0);
      h[l] = (h[l] ?? 0) + 1;
    }
  } else {
    const f = 2 ** (he(t, 0.1, 4) / 2), d = gs(o, a(e / f), c), m = gs(o, a(e * f), c);
    h = new Float64Array(o);
    for (let v = 0; v < o; v++) h[v] = (m[v] ?? 0) - (d[v] ?? 0);
    const w = nu(h, a(e));
    if (w > 1e-6) for (let v = 0; v < o; v++) h[v] = (h[v] ?? 0) / w;
    if (n === "bandstop") {
      for (let v = 0; v < o; v++) h[v] = -(h[v] ?? 0);
      h[l] = (h[l] ?? 0) + 1;
    }
  }
  const u = new Float32Array(o);
  for (let f = 0; f < o; f++) u[f] = h[f] ?? 0;
  return u;
}
function ru(n) {
  return (n - 1) / 2;
}
function ou(n) {
  const e = he(n, 20, 2e4);
  return 440 * 2 ** (Math.round(24 * Math.log2(e / 440)) / 24);
}
function Vr(n) {
  const e = typeof n.fir == "string" && eu.has(n.fir) ? n.fir : "none";
  if (e === "none") return null;
  const t = typeof n.firlen == "string" && Br.has(n.firlen) ? n.firlen : "medium";
  return {
    design: e,
    len: t,
    taps: Br.get(t) ?? 1023,
    freq: ou(en(n.firfreq, 1e3)),
    width: Math.round(he(en(n.firwidth, 1), 0.1, 4) * 4) / 4
  };
}
function Fi(n) {
  let e = 0;
  for (const s of n) e += s * s;
  if (e <= 0) return;
  const t = 1 / Math.sqrt(e);
  for (let s = 0; s < n.length; s++) n[s] = (n[s] ?? 0) * t;
}
const iu = 0.1, cr = /* @__PURE__ */ new Map([
  [
    "box",
    {
      modes: [
        [180, 0.04, 1],
        [310, 0.03, 0.7],
        [470, 0.025, 0.5],
        [690, 0.02, 0.35]
      ],
      noise: 0.1,
      noiseDecay: 0.01,
      seconds: 0.06
    }
  ],
  [
    "guitar",
    {
      modes: [
        [100, 0.08, 1],
        [200, 0.06, 0.9],
        [390, 0.04, 0.5],
        [580, 0.03, 0.4],
        [850, 0.02, 0.3],
        [1300, 0.015, 0.25],
        [2600, 0.01, 0.2]
      ],
      noise: 0.2,
      noiseDecay: 8e-3,
      seconds: 0.1
    }
  ],
  [
    "violin",
    {
      modes: [
        [280, 0.05, 0.8],
        [460, 0.04, 1],
        [700, 0.035, 0.7],
        [1e3, 0.03, 0.6],
        [1500, 0.025, 0.5],
        [2100, 0.02, 0.7],
        [2500, 0.02, 0.9],
        [2900, 0.015, 0.6],
        [3400, 0.012, 0.3]
      ],
      noise: 0.1,
      noiseDecay: 5e-3,
      seconds: 0.08
    }
  ],
  [
    "tube",
    {
      modes: [
        [220, 0.06, 1],
        [440, 0.05, 0.6],
        [660, 0.045, 0.45],
        [880, 0.04, 0.3],
        [1100, 0.035, 0.2]
      ],
      noise: 0.05,
      noiseDecay: 5e-3,
      seconds: 0.1
    }
  ],
  [
    "can",
    {
      modes: [
        [540, 0.06, 1],
        [1270, 0.05, 0.8],
        [2030, 0.04, 0.7],
        [3150, 0.035, 0.5],
        [4400, 0.03, 0.4]
      ],
      noise: 0.15,
      noiseDecay: 4e-3,
      seconds: 0.09
    }
  ],
  [
    "phone",
    {
      modes: [
        [350, 0.01, 0.6],
        [600, 0.012, 0.9],
        [900, 0.012, 1],
        [1300, 0.01, 0.9],
        [1800, 0.01, 0.9],
        [2400, 8e-3, 0.8],
        [3e3, 8e-3, 0.6],
        [3400, 6e-3, 0.4]
      ],
      noise: 0.05,
      noiseDecay: 3e-3,
      seconds: 0.03
    }
  ],
  [
    "radio",
    {
      modes: [
        [180, 0.02, 0.5],
        [450, 0.03, 1],
        [800, 0.015, 0.7],
        [1400, 0.012, 0.7],
        [2500, 0.01, 0.6],
        [4e3, 8e-3, 0.3]
      ],
      noise: 0.1,
      noiseDecay: 4e-3,
      seconds: 0.05
    }
  ],
  [
    "megaphone",
    {
      modes: [
        [600, 0.03, 0.7],
        [1100, 0.04, 1],
        [1700, 0.035, 0.9],
        [2300, 0.03, 0.8],
        [3100, 0.02, 0.5]
      ],
      noise: 0.1,
      noiseDecay: 4e-3,
      seconds: 0.07
    }
  ]
]);
function au(n, e) {
  const t = cr.get(n);
  return Math.max(1, Math.round(Math.min(iu, t?.seconds ?? 0.01) * e));
}
function cu(n, e, t, s, r) {
  n.fill(0);
  const o = cr.get(t);
  if (!o) return;
  const i = kt(r), a = 1 / he(s, 0.25, 4), c = e * 0.45;
  for (const [l, h, u] of o.modes) {
    const f = l * a, d = Math.PI * i();
    if (f >= c) continue;
    const m = 2 * Math.PI * f / e, w = 6.9 / (h * e);
    for (let v = 0; v < n.length; v++) n[v] = (n[v] ?? 0) + u * Math.exp(-w * v) * Math.sin(m * v + d);
  }
  if (o.noise > 0) {
    const l = 6.9 / (o.noiseDecay * e);
    for (let h = 0; h < n.length; h++) n[h] = (n[h] ?? 0) + o.noise * i() * Math.exp(-l * h);
  }
  Fi(n);
}
const lu = 0.05, lr = /* @__PURE__ */ new Map([
  ["small", { low: 150, high: 3500, cone: 900, coneGain: 0.5, box: 0.2, seconds: 0.02 }],
  ["open", { low: 90, high: 5e3, cone: 120, coneGain: 0.6, box: 0.1, seconds: 0.03 }],
  ["closed", { low: 80, high: 4500, cone: 110, coneGain: 0.9, box: 0.4, seconds: 0.035 }],
  ["combo", { low: 100, high: 4200, cone: 700, coneGain: 0.6, box: 0.3, seconds: 0.03 }],
  ["stack", { low: 70, high: 5500, cone: 95, coneGain: 1, box: 0.5, seconds: 0.045 }]
]);
function uu(n, e) {
  const t = lr.get(n);
  return Math.max(1, Math.round(Math.min(lu, t?.seconds ?? 0.01) * e));
}
function hu(n, e, t, s) {
  n.fill(0);
  const r = lr.get(t);
  if (!r) return;
  const o = kt(s), i = 6.9 / (r.seconds * e), a = i / 1.5, c = 1 - Math.exp(-2 * Math.PI * r.low / e), l = 1 - Math.exp(-2 * Math.PI * Math.min(r.high, e * 0.45) / e), h = 2 * Math.PI * r.cone / e, u = 2 * Math.PI * r.low * 1.6 / e;
  let f = 0, d = 0, m = 0;
  for (let w = 0; w < n.length; w++) {
    const v = Math.exp(-a * w) * 0.3, E = (w === 0 ? 1 : 0) + 0.4 * o() * Math.exp(-i * w) + r.coneGain * v * Math.sin(h * w) + r.box * v * Math.sin(u * w);
    f += c * (E - f);
    const y = E - f;
    d += l * (y - d), m += l * (d - m), n[w] = m;
  }
  Fi(n);
}
const fu = 0.5, du = 4096, pu = new Set(sr), mu = /* @__PURE__ */ new Set(["tube", "rect", "half", "cheby2", "cheby4", "cheby6"]);
function gu(n) {
  return typeof n == "string" && n !== "none" && pu.has(n) ? n : void 0;
}
function zr(n, e) {
  switch (n) {
    case "soft": {
      const t = he(e, -1, 1);
      return 1.5 * t - 0.5 * t * t * t;
    }
    case "hard":
      return he(e, -1, 1);
    case "tanh":
      return Math.tanh(e);
    case "tube":
      return e >= 0 ? Math.tanh(e) : Math.tanh(1.6 * e) / 1.6;
    case "fold": {
      const t = ((e + 1) % 4 + 4) % 4;
      return t < 2 ? t - 1 : 3 - t;
    }
    case "rect":
      return Math.min(1, Math.abs(e));
    case "half":
      return he(e, 0, 1);
    default: {
      const t = n.startsWith("cheby") ? Number(n.slice(5)) : NaN;
      return t >= 2 && t <= 7 ? Math.cos(t * Math.acos(he(e, -1, 1))) : e;
    }
  }
}
function bu(n, e) {
  const t = n.length, s = (he(e, -1, 1) + 1) / 2 * (t - 1), r = Math.floor(s), o = s - r, i = n[r] ?? 0, a = n[Math.min(t - 1, r + 1)] ?? i;
  return i + (a - i) * o;
}
function vu(n, e, t, s = du) {
  const r = 10 ** (he(e, 0, 24) / 20), o = he(t, -0.5, 0.5), i = zr(n, o), a = new Float32Array(s);
  let c = 0;
  for (let d = 0; d < s; d++) {
    const m = d / (s - 1) * 2 - 1, w = zr(n, r * m + o) - i;
    a[d] = w, c = Math.max(c, Math.abs(w));
  }
  if (c > 1) for (let d = 0; d < s; d++) a[d] = (a[d] ?? 0) / c;
  const l = 1024;
  let h = 0, u = 0;
  for (let d = 0; d < l; d++) {
    const m = fu * Math.sin(2 * Math.PI * d / l), w = bu(a, m);
    h += m * m, u += w * w;
  }
  const f = u > 1e-12 ? he(Math.sqrt(h / u), 0.25, 4) : 1;
  return { table: a, makeup: f, asymmetric: o !== 0 || mu.has(n) };
}
function On(n, e, t = 8) {
  if (e !== "exp" && e !== "log") return n.map(([a, c]) => [a, c]);
  const s = 5, r = e === "exp" ? (a) => (1 - Math.exp(-s * a)) / (1 - Math.exp(-s)) : (a) => (Math.exp(s * a) - 1) / (Math.exp(s) - 1), o = [], i = n[0];
  if (!i) return o;
  o.push([i[0], i[1]]);
  for (let a = 1; a < n.length; a++) {
    const c = n[a - 1] ?? i, l = n[a] ?? c;
    if (l[1] === c[1] || l[0] <= c[0]) {
      o.push([l[0], l[1]]);
      continue;
    }
    for (let h = 1; h <= t; h++) {
      const u = h / t;
      o.push([c[0] + (l[0] - c[0]) * u, c[1] + (l[1] - c[1]) * r(u)]);
    }
  }
  return o;
}
function yu() {
  return { env: 0, gain: 0 };
}
function wu(n, e, t, s, r, o) {
  const i = t[0] ? t[0].length : 0, a = 10 ** (Math.min(0, Math.max(-90, s)) / 20), c = Math.exp(-1 / (0.05 * o)), l = 1 - Math.exp(-1 / (1e-3 * o)), h = 1 - Math.exp(-1 / (Math.min(1, Math.max(5e-3, r)) * o));
  for (let u = 0; u < i; u++) {
    let f = 0;
    for (let m = 0; m < e.length; m++) {
      const w = Math.abs(e[m]?.[u] ?? 0);
      w > f && (f = w);
    }
    n.env = f > n.env ? f : n.env * c;
    const d = n.env >= a ? 1 : 0;
    n.gain += (d - n.gain) * (d > n.gain ? l : h);
    for (let m = 0; m < t.length; m++) {
      const w = t[m];
      if (!w) continue;
      const v = e[m] ?? e[0], E = v ? v[u] ?? 0 : 0;
      w[u] = Number.isFinite(E) ? E * n.gain : 0;
    }
  }
}
const ku = `
const CEILING = 0.98;
class TartletSafety extends AudioWorkletProcessor {
  constructor() {
    super();
    this.env = 1;
    this.x1 = [0, 0];
    this.y1 = [0, 0];
    this.rel = Math.exp(-1 / (0.08 * sampleRate));
    this.tmp = [0, 0];
  }
  process(inputs, outputs) {
    const input = inputs[0] || [];
    const output = outputs[0];
    const frames = output[0] ? output[0].length : 128;
    const chans = output.length;
    while (this.x1.length < chans) {
      this.x1.push(0);
      this.y1.push(0);
      this.tmp.push(0);
    }
    for (let i = 0; i < frames; i++) {
      let peak = 0;
      for (let c = 0; c < chans; c++) {
        const src = input[c] || input[0];
        let x = src ? src[i] : 0;
        if (!Number.isFinite(x)) { x = 0; this.x1[c] = 0; this.y1[c] = 0; }
        const y = x - this.x1[c] + 0.995 * this.y1[c];
        this.x1[c] = x;
        this.y1[c] = Number.isFinite(y) ? y : 0;
        this.tmp[c] = this.y1[c];
        const a = Math.abs(this.tmp[c]);
        if (a > peak) peak = a;
      }
      const target = peak > CEILING ? CEILING / peak : 1;
      this.env = target < this.env ? target : target + (this.env - target) * this.rel;
      for (let c = 0; c < chans; c++) {
        const v = this.tmp[c] * this.env;
        output[c][i] = v > CEILING ? CEILING : v < -CEILING ? -CEILING : v;
      }
    }
    return true;
  }
}
registerProcessor("tartlet-safety", TartletSafety);
`, Mu = `
const fftInPlace = (${Kl.toString()});
const createStftState = (${Ql.toString()});
const stftBlock = (${Zl.toString()});
class TartletSpectral extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: "mode", defaultValue: 0, minValue: 0, maxValue: 7, automationRate: "k-rate" },
      { name: "amount", defaultValue: 1, minValue: 0, maxValue: 1, automationRate: "k-rate" },
      { name: "gate", defaultValue: -40, minValue: -90, maxValue: 0, automationRate: "k-rate" },
      { name: "comb", defaultValue: 110, minValue: 20, maxValue: 2000, automationRate: "k-rate" },
      { name: "shift", defaultValue: 0, minValue: -24, maxValue: 24, automationRate: "k-rate" },
    ];
  }
  constructor(options) {
    super();
    const o = (options && options.processorOptions) || {};
    this.persist = o.persist === true;
    const seed = typeof o.seed === "number" ? o.seed : 1;
    this.st = [
      createStftState(${String(Ws)}, ${String(Dr)}, sampleRate, seed),
      createStftState(${String(Ws)}, ${String(Dr)}, sampleRate, seed ^ 0x5bd1e995),
    ];
    this.idle = 0;
  }
  process(inputs, outputs, parameters) {
    const input = inputs[0] || [];
    const output = outputs[0] || [];
    const silent = input.length === 0;
    this.idle = silent ? this.idle + 1 : 0;
    const p = {
      mode: parameters.mode[0],
      amount: parameters.amount[0],
      gate: parameters.gate[0],
      comb: parameters.comb[0],
      shift: parameters.shift[0],
    };
    for (let c = 0; c < output.length; c++) {
      const src = silent ? null : input[c] || input[0] || null;
      stftBlock(this.st[c % 2], src, output[c], p, fftInPlace);
    }
    return this.persist || this.idle < 64;
  }
}
registerProcessor("tartlet-spectral", TartletSpectral);
`, xu = `
const createGateState = (${yu.toString()});
const gateBlock = (${wu.toString()});
class TartletGate extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: "threshold", defaultValue: -50, minValue: -90, maxValue: 0, automationRate: "k-rate" },
      { name: "release", defaultValue: 0.1, minValue: 0.005, maxValue: 1, automationRate: "k-rate" },
    ];
  }
  constructor() {
    super();
    this.st = createGateState();
    this.idle = 0;
  }
  process(inputs, outputs, parameters) {
    const input = inputs[0] || [];
    const output = outputs[0] || [];
    this.idle = input.length === 0 ? this.idle + 1 : 0;
    gateBlock(this.st, input, output, parameters.threshold[0], parameters.release[0], sampleRate);
    return this.idle < 64;
  }
}
registerProcessor("tartlet-gate", TartletGate);
`, ye = (n, e, t) => Math.min(t, Math.max(e, n)), ze = (n, e) => typeof n == "number" && Number.isFinite(n) ? n : e, Eu = 343, Fe = Eu, ot = 2 * Math.PI, Su = Math.sqrt(3), Tn = [63, 125, 250, 500, 1e3, 2e3, 4e3, 8e3], lt = Tn.length, Ur = 4096, Wr = 64, Hs = 3, jr = 64, Ut = 16, En = 1e-3, Vi = 0.1, zi = 10, Au = 0.01, Hr = 0.25, Tu = 3e-3, Ru = 20, $n = 64, Rt = "Vorlaender, Auralization (Springer 2008), Appendix A: typical values", bs = "Cox and D'Antonio, Acoustic Absorbers and Diffusers (2nd ed.): typical values", vs = "Fletcher and Rossing, The Physics of Musical Instruments (2nd ed.): wall losses estimated from body mode Q", Ui = { alpha: [0.15, 0.11, 0.1, 0.07, 0.06, 0.07, 0.07, 0.08], scatter: 0.1, source: Rt }, Wi = {
  alpha: [0.01, 0.013, 0.015, 0.02, 0.03, 0.04, 0.05, 0.05],
  scatter: 0.1,
  source: Rt
}, Nu = /* @__PURE__ */ new Map([
  ["spruce", { alpha: [0.06, 0.05, 0.04, 0.04, 0.05, 0.06, 0.08, 0.1], scatter: 0.1, source: vs }],
  ["maple", { alpha: [0.05, 0.04, 0.03, 0.03, 0.04, 0.05, 0.07, 0.09], scatter: 0.1, source: vs }],
  ["wood", Ui],
  ["metal", { alpha: [0.01, 0.01, 0.01, 0.01, 0.01, 0.02, 0.02, 0.02], scatter: 0.05, source: Rt }],
  ["glass", { alpha: [0.18, 0.18, 0.06, 0.04, 0.03, 0.02, 0.02, 0.02], scatter: 0.05, source: Rt }],
  ["plastic", { alpha: [0.03, 0.03, 0.03, 0.03, 0.04, 0.05, 0.05, 0.06], scatter: 0.05, source: Rt }],
  ["skin", { alpha: [0.1, 0.12, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4], scatter: 0.15, source: vs }],
  ["felt", { alpha: [0.08, 0.12, 0.25, 0.5, 0.7, 0.8, 0.85, 0.85], scatter: 0.3, source: bs }],
  ["concrete", { alpha: [0.01, 0.01, 0.01, 0.02, 0.02, 0.02, 0.03, 0.04], scatter: 0.1, source: Rt }],
  ["stone", { alpha: [0.02, 0.02, 0.03, 0.04, 0.05, 0.05, 0.05, 0.06], scatter: 0.3, source: Rt }],
  ["brick", { alpha: [0.03, 0.03, 0.03, 0.04, 0.05, 0.07, 0.07, 0.08], scatter: 0.2, source: Rt }],
  ["plaster", Wi],
  ["carpet", { alpha: [0.02, 0.02, 0.06, 0.14, 0.37, 0.6, 0.65, 0.65], scatter: 0.3, source: bs }],
  ["curtain", { alpha: [0.05, 0.07, 0.31, 0.49, 0.75, 0.7, 0.6, 0.6], scatter: 0.4, source: bs }],
  [
    "snow",
    {
      alpha: [0.45, 0.45, 0.75, 0.9, 0.95, 0.95, 0.95, 0.95],
      scatter: 0.5,
      source: "Published measurements of fresh snow cover: typical values"
    }
  ]
]), Iu = [23e-6, 92e-6, 23e-5, 44e-5, 85e-5, 22e-4, 76e-4, 0.027];
function Pu(n, e, t, s) {
  const r = ye(ze(e, 1), 0.01, 200), o = ye(ze(t, 0.5), 0.05, 1), i = ye(ze(s, 0), 0, 1);
  switch (n) {
    case "cylinder":
    case "tube": {
      const a = r * o / 2, c = Math.PI * a * a, l = n === "tube";
      return {
        kind: n,
        lx: r,
        ly: 2 * a,
        lz: 2 * a,
        r: a,
        volume: c * r,
        surface: ot * a * r + 2 * c,
        open: l ? 2 * c : i * c,
        escape: l ? [0, 1, 1] : [0, 0, i]
      };
    }
    case "sphere":
    case "dome": {
      const a = r / 2, c = n === "sphere";
      return {
        kind: n,
        lx: r,
        ly: r,
        lz: c ? r : a,
        r: a,
        volume: (c ? 4 : 2) / 3 * Math.PI * a ** 3,
        surface: (c ? 4 : 3) * Math.PI * a * a,
        open: i * Math.PI * a * a,
        escape: c ? [i / 4] : [i / 2, 0]
      };
    }
    default: {
      const a = n === "corridor" ? 0.3 : 1, c = r * o * a, l = c;
      return {
        kind: "box",
        lx: r,
        ly: c,
        lz: l,
        r: 0,
        volume: r * c * l,
        surface: 2 * (r * c + r * l + c * l),
        open: i * r * c,
        escape: [0, 0, 0, 0, 0, i]
      };
    }
  }
}
function Cu(n, e) {
  const t = Math.min(n.open, n.surface);
  return (ye(e, 0, 1) * (n.surface - t) + t) / n.surface;
}
function Ou(n, e, t, s = 0) {
  const r = ye(t, 0, 0.999999), o = -e * Math.log(1 - r) + 4 * s * n;
  return o > 0 ? 0.161 * n / o : 1 / 0;
}
function $u(n, e, t) {
  return n > 0 && e > 0 && t > 0 ? Fe / ot * Math.sqrt(n / (e * t)) : 0;
}
const ji = (n, e) => Math.hypot(n[0] - e[0], n[1] - e[1], n[2] - e[2]);
function Ln(n, e, t, s) {
  const r = ye(e, 0.05, 0.95);
  switch (n.kind) {
    case "box":
      return [r * n.lx, (0.5 + 0.3 * t) * n.ly, (0.5 + 0.3 * s) * n.lz];
    case "cylinder":
    case "tube":
      return [r * n.lx, 0.5 * t * n.r, 0.5 * s * n.r];
    case "sphere":
      return [(2 * r - 1) * 0.6 * n.r, 0.3 * t * n.r, 0.3 * s * n.r];
    case "dome":
      return [(2 * r - 1) * 0.6 * n.r, 0.3 * t * n.r, (0.35 + 0.15 * s) * n.r];
  }
}
function Lu(n, e) {
  return e.space ? {
    mic: Ln(n, 0.2, 0.1, -0.4),
    src: Ln(n, 0.2 + 0.75 * ye(e.src, 0, 1), -0.2, -0.4)
  } : { src: Ln(n, e.src, 0.4, -0.3), mic: Ln(n, e.mic, -0.35, 0.25) };
}
function jn(n) {
  let e = n | 0;
  return e = Math.imul(e ^ e >>> 16, 2146121005), e = Math.imul(e ^ e >>> 15, 2221713035), (e ^ e >>> 16) >>> 0;
}
function Qt(n, e, t) {
  return jn(n ^ jn(Math.imul(e, 2654435769) ^ jn(t + 1663821227))) / 4294967296;
}
function qu(n) {
  let e = 2166136261;
  for (let t = 0; t < n.length; t++)
    e ^= n.charCodeAt(t), e = Math.imul(e, 16777619);
  return jn(e);
}
function _u(n, e, t, s, r, o, i, a) {
  a.t = 1 / 0;
  const c = (f, d, m, w, v) => {
    f > 1e-12 && f < a.t && (a.t = f, a.s = d, a.nx = m, a.ny = w, a.nz = v);
  };
  if (n.kind === "box") {
    r > 0 ? c((n.lx - e) / r, 1, -1, 0, 0) : r < 0 && c(-e / r, 0, 1, 0, 0), o > 0 ? c((n.ly - t) / o, 3, 0, -1, 0) : o < 0 && c(-t / o, 2, 0, 1, 0), i > 0 ? c((n.lz - s) / i, 5, 0, 0, -1) : i < 0 && c(-s / i, 4, 0, 0, 1);
    return;
  }
  if (n.kind === "cylinder" || n.kind === "tube") {
    const f = o * o + i * i;
    if (f > 1e-15) {
      const d = t * o + s * i, m = t * t + s * s - n.r * n.r, w = d * d - f * m;
      if (w >= 0) {
        const v = (-d + Math.sqrt(w)) / f, E = t + v * o, y = s + v * i;
        c(v, 0, 0, -E / n.r, -y / n.r);
      }
    }
    r > 0 ? c((n.lx - e) / r, 2, -1, 0, 0) : r < 0 && c(-e / r, 1, 1, 0, 0);
    return;
  }
  const l = e * r + t * o + s * i, h = e * e + t * t + s * s - n.r * n.r, u = l * l - h;
  if (u >= 0) {
    const f = -l + Math.sqrt(u);
    c(f, 0, -(e + f * r) / n.r, -(t + f * o) / n.r, -(s + f * i) / n.r);
  }
  n.kind === "dome" && i < 0 && c(-s / i, 1, 0, 0, 1);
}
function Gu(n, e, t, s, r, o) {
  const i = [], a = n.kind === "box" ? Hs : 0, c = n.escape[5] ?? 0, l = (u, f, d) => u % 2 === 0 ? u * d + f : (u + 1) * d - f, h = 1 - ye(r, 0, 1);
  for (let u = -a; u <= a; u++)
    for (let f = -a; f <= a; f++)
      for (let d = -a; d <= a; d++) {
        const m = Math.abs(u) + Math.abs(f) + Math.abs(d);
        if (m > a) continue;
        const w = [l(u, e[0], n.lx), l(f, e[1], n.ly), l(d, e[2], n.lz)], v = Math.max(ji(w, t), 1e-3), E = d > 0 ? Math.ceil(d / 2) : Math.floor(-d / 2), y = Tn.map((g, p) => {
          const k = ((1 - ye(s[p] ?? 0, 0, 1)) * h) ** m * (1 - c) ** E, A = o ? Math.exp(-(o[p] ?? 0) * v / 2) : 1;
          return Math.sqrt(k) * A / v;
        });
        i.push({ delay: v / Fe, gains: y, order: m });
      }
  return i.sort((u, f) => u.delay - f.delay);
}
function Du(n, e, t, s, r, o) {
  const i = ye(Math.floor(o.rays ?? Ur), 1, Ur), a = Math.max(1, Math.ceil(o.seconds / En)), c = Array.from({ length: lt }, () => new Float64Array(a)), l = o.detector ?? Math.max(1e-3, 0.2 * Math.cbrt(n.volume)), h = 4 * Math.PI / (4 / 3 * Math.PI * l ** 3), u = new Array(lt).fill(0), f = new Float64Array(lt), d = Tn.map((T, C) => 1 - ye(s[C] ?? 0, 0, 1)), m = o.air ?? null, w = ye(r, 0, 1), v = { t: 0, nx: 0, ny: 0, nz: 0, s: 0 }, E = 1e-7 * Math.max(n.lx, n.ly, n.lz), y = 1e-6 / i, [g, p, k] = t;
  let A = 1 / 0, O = 0;
  for (let T = 0; T < i; T++) {
    const C = 2 * Qt(o.seed, T, 0) - 1, _ = ot * Qt(o.seed, T, 1), b = Math.sqrt(Math.max(0, 1 - C * C));
    let M = b * Math.cos(_), I = b * Math.sin(_), N = C, L = e[0], B = e[1], W = e[2];
    f.fill(1 / i);
    let H = 0, ie = !0, ue = 0, se = !0, me = 2;
    for (; ue < Wr; ) {
      if (O++, _u(n, L, B, W, M, I, N, v), !Number.isFinite(v.t)) {
        se = !1;
        break;
      }
      const Y = v.t;
      if (!(ie && ue <= o.excludeSpecular)) {
        const G = g - L, U = p - B, q = k - W, x = G * M + U * I + q * N, R = G * G + U * U + q * q - x * x;
        if (R < l * l) {
          const $ = Math.sqrt(l * l - R), z = Math.max(0, x - $), j = Math.min(Y, x + $);
          if (j > z) {
            const ee = Math.floor((H + (z + j) / 2) / Fe / En);
            if (ee < a)
              for (let K = 0; K < lt; K++) {
                const $e = c[K];
                $e && ($e[ee] = ($e[ee] ?? 0) + h * (f[K] ?? 0) * (j - z));
              }
          }
        }
      }
      if (H += Y, m) for (let G = 0; G < lt; G++) f[G] = (f[G] ?? 0) * Math.exp(-(m[G] ?? 0) * Y);
      if (H / Fe > o.seconds) {
        se = !1;
        break;
      }
      L += Y * M, B += Y * I, W += Y * N;
      const Se = n.escape[v.s] ?? 0;
      let D = 0;
      for (let G = 0; G < lt; G++) {
        const U = (f[G] ?? 0) * (d[G] ?? 1) * (1 - Se);
        f[G] = U, D = Math.max(D, U);
      }
      if (ue++, D < y) {
        se = !1;
        break;
      }
      if (Qt(o.seed, T, me++) < w) {
        const G = 2 * Qt(o.seed, T, me++) - 1, U = ot * Qt(o.seed, T, me++), q = Math.sqrt(Math.max(0, 1 - G * G));
        let x = v.nx + q * Math.cos(U), R = v.ny + q * Math.sin(U), $ = v.nz + G;
        const z = Math.hypot(x, R, $);
        z < 1e-9 ? (x = v.nx, R = v.ny, $ = v.nz) : (x /= z, R /= z, $ /= z), M = x, I = R, N = $, ie = !1;
      } else {
        const G = M * v.nx + I * v.ny + N * v.nz;
        M -= 2 * G * v.nx, I -= 2 * G * v.ny, N -= 2 * G * v.nz;
      }
      L += E * v.nx, B += E * v.ny, W += E * v.nz;
    }
    if (se && ue >= Wr) {
      for (let Y = 0; Y < lt; Y++) u[Y] = (u[Y] ?? 0) + (f[Y] ?? 0);
      A = Math.min(A, H / Fe);
    }
  }
  return { hist: c, remaining: u, cut: A, work: O };
}
function ys(n, e) {
  let t = 1;
  for (let i = 2; i <= n; i++) t *= i;
  let s = (e / 2) ** n / t, r = s;
  const o = -(e * e) / 4;
  for (let i = 1; i < 80 && (s *= o / (i * (i + n)), r += s, !(Math.abs(s) < 1e-16 * Math.abs(r) && i > e)); i++)
    ;
  return r;
}
function ws(n, e) {
  let t = 1;
  for (let i = 3; i <= 2 * n + 1; i += 2) t *= i;
  let s = e ** n / t, r = s;
  const o = -(e * e) / 2;
  for (let i = 1; i < 80 && (s *= o / (i * (2 * n + 2 * i + 1)), r += s, !(Math.abs(s) < 1e-16 * Math.abs(r) && i > e)); i++)
    ;
  return r;
}
function Bu(n, e) {
  let t = 1;
  if (n === 0) return t;
  let s = e;
  for (let r = 1; r < n; r++) {
    const o = ((2 * r + 1) * e * s - r * t) / (r + 1);
    t = s, s = o;
  }
  return s;
}
const Fu = [
  [0, 3.8317, 7.0156, 10.1735, 13.3237],
  [1.8412, 5.3314, 8.5363, 11.706],
  [3.0542, 6.7061, 9.9695],
  [4.2012, 8.0152, 11.3459],
  [5.3176, 9.2824],
  [6.4156, 10.5199],
  [7.5013],
  [8.5778]
], Vu = [
  [4.4934, 7.7253, 10.9041],
  [2.0816, 5.9404, 9.2058],
  [3.3421, 7.2899, 10.6139],
  [4.5141, 8.5838],
  [5.6467, 9.8404],
  [6.7565],
  [7.8511],
  [8.9348]
];
function zu(n, e, t, s) {
  const r = [];
  let o = 0, i;
  if (n.kind === "box") {
    i = (Ut + 1) * Fe / (2 * Math.max(n.lx, n.ly, n.lz));
    for (let a = 0; a <= Ut; a++)
      for (let c = 0; c <= Ut; c++)
        for (let l = 0; l <= Ut; l++) {
          if (o++, a === 0 && c === 0 && l === 0) continue;
          const h = Fe / 2 * Math.sqrt((a / n.lx) ** 2 + (c / n.ly) ** 2 + (l / n.lz) ** 2);
          if (h >= s) continue;
          const u = (d) => Math.cos(a * Math.PI * d[0] / n.lx) * Math.cos(c * Math.PI * d[1] / n.ly) * Math.cos(l * Math.PI * d[2] / n.lz), f = (a === 0 ? 1 : 0.5) * (c === 0 ? 1 : 0.5) * (l === 0 ? 1 : 0.5);
          r.push({ f: h, coupling: u(e) * u(t) / f });
        }
  } else if (n.kind === "cylinder" || n.kind === "tube") {
    const a = n.kind === "tube";
    i = Math.min(8.5 * Fe / (ot * n.r), (Ut + 1) * Fe / (2 * n.lx));
    const c = Math.hypot(e[1], e[2]), l = Math.hypot(t[1], t[2]), h = Math.atan2(e[2], e[1]) - Math.atan2(t[2], t[1]);
    Fu.forEach((u, f) => {
      for (const d of u)
        for (let m = 0; m <= Ut; m++) {
          if (o++, a && m === 0 || !a && d === 0 && m === 0) continue;
          const w = Fe / ot * Math.sqrt((d / n.r) ** 2 + (m * Math.PI / n.lx) ** 2);
          if (w >= s) continue;
          const v = (p) => a ? Math.sin(m * Math.PI * p / n.lx) : Math.cos(m * Math.PI * p / n.lx), y = (d === 0 ? 1 : (1 - f * f / (d * d)) * ys(f, d) ** 2) * (f > 0 ? 0.5 : 1) * (a || m > 0 ? 0.5 : 1), g = ys(f, d * c / n.r) * ys(f, d * l / n.r) * Math.cos(f * h) * v(e[0]) * v(t[0]);
          y > 1e-12 && r.push({ f: w, coupling: g / y });
        }
    });
  } else {
    i = 7.8 * Fe / (ot * n.r);
    const a = Math.hypot(e[0], e[1], e[2]), c = Math.hypot(t[0], t[1], t[2]), l = a > 0 && c > 0 ? ye((e[0] * t[0] + e[1] * t[1] + e[2] * t[2]) / (a * c), -1, 1) : 1;
    Vu.forEach((h, u) => {
      for (const f of h) {
        o += 1 + $n;
        const d = Fe * f / (ot * n.r);
        if (d >= s) continue;
        const m = f / n.r;
        let w = 0;
        for (let E = 0; E < $n; E++) {
          const y = (E + 0.5) / $n * n.r;
          w += ws(u, m * y) ** 2 * y * y;
        }
        w *= 3 * (n.r / $n) / n.r ** 3;
        const v = (2 * u + 1) * ws(u, m * a) * ws(u, m * c) * Bu(u, l);
        w > 1e-12 && r.push({ f: d, coupling: v / w });
      }
    });
  }
  return r.sort((a, c) => a.f - c.f), { list: r, limit: i, work: o };
}
function Uu(n, e, t) {
  const s = ot * e / t, r = Math.sin(s) / (2 * Math.SQRT2), o = 1 + r, i = r / o, a = -r / o, c = -2 * Math.cos(s) / o, l = (1 - r) / o;
  let h = 0, u = 0, f = 0, d = 0;
  for (let m = 0; m < n.length; m++) {
    const w = n[m] ?? 0, v = i * w + a * u - c * f - l * d;
    u = h, h = w, d = f, f = v, n[m] = v;
  }
}
function Wu(n) {
  return Nu.get(n.material) ?? (n.space ? Wi : Ui);
}
const ju = (n) => ye(Math.round(Math.log2(Math.max(n, 1) / 63)), 0, lt - 1);
function Hu(n, e, t, s) {
  const r = ye(ze(e, 48e3), 8e3, 192e3), o = ye(ze(t, Vi), 1e-3, zi), i = Wu(n), a = Pu(n.shape, n.size, n.ratio, n.space ? 0 : n.hole), c = n.space ? Iu : null, { src: l, mic: h } = Lu(a, n), u = (R) => c ? c[R] ?? 0 : 0, f = Tn.map(
    (R, $) => Ou(a.volume, a.surface, Cu(a, Math.max(i.alpha[$] ?? 0, Au)), u($))
  ), d = ((f[3] ?? 1) + (f[4] ?? 1)) / 2, m = 2e3 * Math.sqrt(d / a.volume), w = 0.45 * r, v = ji(l, h) / Fe, E = ye(v + 1.1 * Math.max(...f) + 0.02, 2e-3, o), y = Math.max(1, Math.round(E * r));
  let g = 0;
  const p = zu(a, l, h, Math.min(m, w));
  g += p.work;
  const k = p.list.slice(0, jr).map((R) => ({ f: R.f, coupling: R.coupling, delta: 6.9 / (f[ju(R.f)] ?? 1) })), A = k[k.length - 1], O = Math.min(m, p.limit, k.length >= jr && A ? A.f : 1 / 0);
  if (a.open > 0 && a.kind !== "tube") {
    const R = Math.sqrt(a.open / Math.PI), $ = $u(a.open, a.volume, Tu + 1.7 * R);
    $ > 0 && $ < w && k.push({ f: $, coupling: 1, delta: Math.PI * $ / Ru });
  }
  const T = (R) => ye(Math.log2(R / O) + 0.5, 0, 1), C = Du(a, l, h, i.alpha, i.scatter, {
    seconds: E,
    seed: s,
    excludeSpecular: a.kind === "box" ? Hs : 0,
    air: c
  });
  g += C.work;
  const _ = C.hist[0]?.length ?? 1, b = Number.isFinite(C.cut) ? Math.max(1, Math.floor(0.8 * C.cut / En)) : _, M = C.hist.map((R, $) => {
    const z = new Float64Array(_);
    for (let j = 0; j < _; j++) z[j] = ((R[j - 1] ?? 0) + (R[j] ?? 0) + (R[j + 1] ?? 0)) / 3;
    if (b < _) {
      let j = 0, ee = 0;
      for (let ve = Math.max(0, b - 10); ve < b; ve++)
        j += z[ve] ?? 0, ee++;
      const K = ee > 0 ? j / ee : 0, $e = 13.8 * En / (f[$] ?? 1);
      for (let ve = b; ve < _; ve++) z[ve] = K * Math.exp(-$e * (ve - b));
    }
    return z;
  });
  g += 2 * _ * lt;
  const I = Gu(a, l, h, i.alpha, i.scatter, c);
  g += (2 * Hs + 1) ** 3;
  const N = new Float64Array(y), L = new Float64Array(y), B = r * En;
  for (let R = 0; R < lt; R++) {
    const $ = Tn[R] ?? 1e3;
    if ($ * Math.SQRT2 > w) continue;
    const z = T($);
    if (z <= 0) continue;
    const j = M[R];
    for (let ee = 0; ee < y; ee++) {
      const K = (ee + 0.5) / B - 0.5, $e = Math.max(0, Math.floor(K)), ve = ye(K - $e, 0, 1), We = j?.[$e] ?? 0, je = We * (1 - ve) + (j?.[$e + 1] ?? We) * ve;
      L[ee] = Math.sqrt(Math.max(0, je) / B) * Su * (2 * Qt(s ^ 1540483477, R + 1, ee) - 1);
    }
    for (const ee of I) {
      const K = Math.round(ee.delay * r);
      K < y && (L[K] = (L[K] ?? 0) + (ee.gains[R] ?? 0));
    }
    Uu(L, $, r);
    for (let ee = 0; ee < y; ee++) N[ee] = (N[ee] ?? 0) + z * (L[ee] ?? 0);
    g += 3 * y + I.length;
  }
  let W = 0;
  for (const R of N) W += R * R;
  g += y;
  const H = k.map(
    (R) => 4 * Math.PI * Fe * Fe * R.coupling * (1 - T(R.f)) / (r * a.volume * ot * R.f)
  ), ie = k.map((R, $) => (H[$] ?? 0) ** 2 * r / (4 * R.delta)), ue = W + ie.reduce((R, $) => R + $, 0);
  k.forEach((R, $) => {
    let z = H[$] ?? 0;
    const j = ie[$] ?? 0;
    if (j > Hr * ue && j > 0 && (z *= Math.sqrt(Hr * ue / j)), z === 0 || !Number.isFinite(z)) return;
    const ee = Math.exp(-R.delta / r), K = ot * R.f / r, $e = ee * Math.cos(K), ve = ee * Math.sin(K);
    let We = 1, je = 0;
    for (let Ot = 0; Ot < y; Ot++) {
      N[Ot] = (N[Ot] ?? 0) + z * je;
      const aa = We * $e - je * ve;
      je = We * ve + je * $e, We = aa;
    }
    g += y;
  });
  let se = 0;
  for (const R of N) se += R;
  se /= y;
  let me = 0;
  for (let R = 0; R < y; R++) {
    const $ = (N[R] ?? 0) - se;
    N[R] = $, me = Math.max(me, Math.abs($));
  }
  let Y = y;
  if (me > 0) {
    const R = me * 1e-3;
    for (; Y > 1 && Math.abs(N[Y - 1] ?? 0) < R; ) Y--;
  }
  const Se = Math.min(Math.round(5e-3 * r), Math.floor(Y / 4));
  for (let R = 0; R < Se; R++) {
    const $ = Y - Se + R;
    N[$] = (N[$] ?? 0) * (0.5 + 0.5 * Math.cos(Math.PI * (R + 1) / Se));
  }
  let D = 0;
  for (let R = 0; R < Y; R++) D += (N[R] ?? 0) ** 2;
  g += 4 * y;
  const G = new Float32Array(Y), U = { work: g, decay: f, schroeder: m };
  if (!(D > 0) || !Number.isFinite(D)) return { data: G, ok: !1, ...U };
  const q = 1 / Math.sqrt(D);
  let x = !0;
  for (let R = 0; R < Y; R++) {
    const $ = (N[R] ?? 0) * q;
    Number.isFinite($) || (x = !1), G[R] = $;
  }
  return { data: x ? G : new Float32Array(Y), ok: x, ...U, work: g + Y };
}
function Xu(n, e, t, s) {
  try {
    const r = Hu(n, e, t, s);
    return { data: r.data, ok: r.ok };
  } catch {
    return { data: new Float32Array(1), ok: !1 };
  }
}
function Hi(n) {
  const [e, t] = n.space ? [2, 100] : [0.05, 2], s = (r) => Math.round(ye(ze(r, 0), 0, 1) * 8) / 8;
  return {
    ...n,
    size: 2 ** (Math.round(Math.log2(ye(ze(n.size, e), e, t)) * 4) / 4),
    ratio: Math.max(1 / 8, s(n.ratio)),
    hole: s(n.hole),
    src: s(n.src),
    mic: s(n.mic)
  };
}
function Xi(n) {
  return [
    n.space ? "space" : "cavity",
    n.shape,
    n.material,
    String(Math.round(Math.log2(n.size) * 4)),
    String(n.ratio),
    String(n.hole),
    String(n.src),
    String(n.mic)
  ].join(":");
}
function Yu(n) {
  return (qu(`tartlet-acoustic\0${Xi(n)}`) | 1) >>> 0;
}
const Ku = new Set(rr.filter((n) => n !== "none")), Qu = new Set(Si), Zu = new Set(Ai), Ju = new Set(Ti);
function eh(n) {
  const e = typeof n.cavity == "string" && Ku.has(n.cavity) ? n.cavity : null;
  if (e === null) return null;
  const t = typeof n.material == "string" && Qu.has(n.material) ? n.material : "wood";
  return Hi({
    space: !1,
    shape: e,
    size: ze(n.cavsize, 0.4),
    ratio: ze(n.cavratio, 0.5),
    material: t,
    hole: ze(n.cavhole, 0),
    src: ze(n.cavsrc, 0.3),
    mic: ze(n.cavmic, 0.7)
  });
}
function th(n) {
  if (n.space !== "model") return null;
  const e = typeof n.spaceshape == "string" && Zu.has(n.spaceshape) ? n.spaceshape : "box", t = typeof n.spacemat == "string" && Ju.has(n.spacemat) ? n.spacemat : "plaster";
  return Hi({
    space: !0,
    shape: e,
    size: ze(n.spacesize, 15),
    ratio: ze(n.spaceratio, 0.6),
    material: t,
    hole: 0,
    src: ze(n.spacesrc, 0.3),
    mic: 0
  });
}
function nh(n) {
  const e = n.material === "spruce" || n.material === "maple" || n.material === "wood";
  return { body: n.shape === "tube" ? "tube" : n.material === "metal" ? "can" : n.hole > 0 && e ? "guitar" : "box", size: ye(n.size / 0.45, 0.25, 4) };
}
function sh(n) {
  return n.shape === "dome" ? "church" : n.size < 8 ? "room" : n.size < 30 ? "hall" : "church";
}
function rh(n, e, t) {
  const s = Math.max(1, Math.round(n.length * ye(t.length ?? 1, 0.05, 1))), r = Math.round(ye(t.predelay ?? 0, 0, 0.5) * e), o = ye(t.damping ?? 0, 0, 1), i = new Float32Array(r + s);
  let a = 0;
  for (let h = 0; h < s; h++) {
    const u = n[h] ?? 0;
    a += (1 - o * 0.9 * (h / s)) * (u - a), i[r + h] = o > 0 ? a : u;
  }
  const c = Math.min(Math.round(5e-3 * e), Math.floor(s / 4));
  for (let h = 0; h < c; h++) {
    const u = i.length - c + h;
    i[u] = (i[u] ?? 0) * (0.5 + 0.5 * Math.cos(Math.PI * (h + 1) / c));
  }
  let l = 0;
  for (const h of i) l += h * h;
  if (l > 0) {
    const h = 1 / Math.sqrt(l);
    for (let u = 0; u < i.length; u++) i[u] = (i[u] ?? 0) * h;
  }
  return i;
}
const oh = 3, ih = { voice: 32, orbit: 8 };
function Xr(n, e) {
  setTimeout(() => {
    n.resolve(Xu(n.params, e, n.seconds, n.seed));
  }, 0);
}
function ah(n) {
  if (typeof n != "object" || n === null) return !1;
  const e = n;
  return typeof e.id == "number" && typeof e.ok == "boolean" && e.data instanceof Float32Array;
}
class ch {
  /** Requests answered by a nearby or generated response because the exact one was not ready. */
  substitutions = 0;
  /** Renders that failed or produced non-finite samples. */
  failures = 0;
  #e = {
    voice: /* @__PURE__ */ new Map(),
    orbit: /* @__PURE__ */ new Map()
  };
  #t = /* @__PURE__ */ new Set();
  #s = /* @__PURE__ */ new Set();
  #i = [];
  #n;
  #a = 0;
  #c = /* @__PURE__ */ new Map();
  #r;
  #o;
  #l;
  constructor(e, t = {}) {
    this.#r = e, this.#o = t.clock ?? (() => typeof performance < "u" ? performance.now() : Date.now()), this.#l = t.worker !== !1;
  }
  /** The cached response for `p`, or undefined after requesting its render. */
  lookup(e, t) {
    const s = `${e}:${Xi(t)}`, r = this.#e[e], o = r.get(s);
    if (o)
      return r.delete(s), r.set(s, o), o;
    this.#p(e, s, t);
  }
  /** The cached response of the same shape and material closest to `p`. */
  nearest(e, t) {
    let s, r = 1 / 0;
    for (const o of this.#e[e].values()) {
      const i = o.params;
      if (i.shape !== t.shape || i.material !== t.material) continue;
      const a = Math.abs(Math.log2(i.size / t.size)) + Math.abs(i.ratio - t.ratio) + Math.abs(i.hole - t.hole) + Math.abs(i.src - t.src) + Math.abs(i.mic - t.mic);
      a < r && (r = a, s = o);
    }
    return s;
  }
  /** Resolves once every started render has finished. */
  async idle() {
    for (; this.#s.size > 0; ) await Promise.all([...this.#s]);
  }
  #p(e, t, s) {
    if (this.#t.has(t)) return;
    const r = this.#o();
    if (this.#i = this.#i.filter((a) => r - a < 1e3), this.#i.length >= oh) return;
    this.#i.push(r), this.#t.add(t);
    const o = e === "voice" ? Vi : zi, i = this.#f(s, o, Yu(s)).then((a) => {
      if (this.#t.delete(t), !a.ok) {
        this.failures++;
        return;
      }
      const c = this.#e[e];
      for (c.set(t, { key: t, params: s, data: a.data }); c.size > ih[e]; ) {
        const l = c.keys().next();
        if (l.done) break;
        c.delete(l.value);
      }
    });
    this.#s.add(i), i.finally(() => this.#s.delete(i));
  }
  #f(e, t, s) {
    return new Promise((r) => {
      const o = { params: e, seconds: t, seed: s, resolve: r }, i = this.#h();
      if (!i) {
        Xr(o, this.#r);
        return;
      }
      const a = ++this.#a;
      this.#c.set(a, o), i.postMessage({ id: a, params: e, sampleRate: this.#r, seconds: t, seed: s });
    });
  }
  #h() {
    if (this.#n !== void 0) return this.#n;
    if (!this.#l || typeof Worker > "u")
      return this.#n = null, null;
    try {
      const e = new Worker(__tartletWorkerBlobUrl("assets/render-worker-BkfVwNww.js", "(function(){\"use strict\";const se=\"0.0.0\",ht=\"0.1.0\",Je=\"0.2.0\",S=\"0.3.0\",R=\"0.4.0\",ut=\"0.5.0\",Se=\"0.6.0\",xe=\"0.7.0\",mt=\"0.8.0\",dt=\"0.9.0\",ft=\"0.10.0\",pt=\"0.11.0\",bt=\"0.12.0\",$e=\"0.13.0\",et=\"0.14.0\",yt=\"0.15.0\",Ce=\"0.16.0\",gt=\"0.17.0\";function o(e,t,n,s,r=Object.create(null)){return{id:e,names:t,...r.compat?{compatAliases:r.compat}:void 0,form:\"both\",params:[{name:\"value\",type:n,patternable:!0,...r.range?{range:r.range}:void 0}],returns:{kind:\"pattern\",of:\"controls\"},level:\"L2\",deterministic:\"pure\",since:r.since??se,description:s,category:\"control\"}}function F(e,t,n,s,r=\"pure\"){return{id:e,names:t,form:\"method\",params:n,returns:\"same-as-receiver\",level:\"L2\",deterministic:r,since:ht,description:s,category:\"transform\"}}const Le={name:\"pattern\",type:\"pattern-any\",patternable:!0},qe={name:\"factor\",type:\"number\",patternable:!0},Ve={name:\"cycles\",type:\"number\",patternable:!0},A={name:\"f\",type:\"function\",patternable:!1},We={name:\"rhythm\",type:\"string\",patternable:!0},m=(e,t=!1)=>({name:e,type:\"number\",patternable:!1,...t?{optional:t}:void 0});function B(e,t,n,s,r=\"pure\"){return{...F(e,t,n,s,r),since:Je}}function Ue(e,t,n,s){return{...F(e,t,n,s),since:S}}function d(e,t,n,s,r=\"pure\"){return{...F(e,t,n,s,r),level:\"L3\",since:Se}}const ce=e=>({name:e,type:\"number\",patternable:!1,range:[0,1]}),Oe={name:\"amount\",type:\"number\",patternable:!0};function Z(e,t,n,s){return{...o(e,[e],t,n,{since:mt,...s?{range:s}:void 0}),level:\"L3\"}}function re(e,t,n,s){return{...o(e,[e],t,n,{since:dt,...s?{range:s}:void 0}),level:\"L3\"}}function I(e,t,n,s){return{...o(e,[e],t,n,{since:ft,...s?{range:s}:void 0}),level:\"L3\"}}function ee(e,t,n,s){return{...o(e,[e],t,n,{since:pt,...s?{range:s}:void 0}),level:\"L3\"}}function j(e,t,n,s){return{...o(e,[e],t,n,{since:bt,...s?{range:s}:void 0}),level:\"L3\"}}function V(e,t,n,s){return{...o(e,[e],t,n,{since:yt,...s?{range:s}:void 0}),level:\"L3\"}}function le(e,t){return{id:e,names:[e],form:\"constructor\",params:[],returns:{kind:\"signal\",of:\"number\"},level:\"L2\",deterministic:e===\"rand\"?\"seeded\":\"pure\",since:Je,description:t,category:\"signal\"}}function C(e,t,n,s=\"pure\"){return{...F(e,[e],t,n,s),level:\"L3\",since:et}}function he(e,t,n,s){return{id:e,names:[e],form:\"constructor\",params:t,returns:n,level:\"L3\",deterministic:\"pure\",since:et,description:s,category:\"generator\"}}const oe=(e,t,n,s=!1)=>({name:e,type:\"number\",patternable:!1,range:[t,n],...s?{optional:s}:void 0}),W=e=>({name:e,type:\"string\",patternable:!1}),tt=[{name:\"r1\",type:\"number\",patternable:!1},...[\"r2\",\"r3\",\"r4\",\"r5\",\"r6\"].map(e=>({name:e,type:\"number\",patternable:!1,optional:!0}))];function Ne(e,t,n){return{...F(e,[e],t,n),level:\"L3\",since:Ce}}const vt=[{...A,name:\"f1\"},...[\"f2\",\"f3\",\"f4\",\"f5\",\"f6\"].map(e=>({...A,name:e,optional:!0}))],wt=[o(\"s\",[\"s\",\"sound\"],\"sample\",\"Chooses the sound source: a kit name, a sample variant or a built-in oscillator.\"),o(\"note\",[\"note\"],\"note\",\"Sets pitch from note names or MIDI numbers.\"),o(\"n\",[\"n\"],\"number\",\"Sets a number used as a sample variant or as a scale degree.\"),o(\"freq\",[\"freq\"],\"number\",\"Sets pitch directly in hertz.\"),o(\"gain\",[\"gain\"],\"number\",\"Scales loudness. One is unity.\",{range:[0,1.5]}),o(\"velocity\",[\"velocity\"],\"number\",\"Scales loudness per note, between zero and one.\",{range:[0,1]}),o(\"pan\",[\"pan\"],\"number\",\"Stereo position: zero is left, one is right.\",{range:[0,1]}),o(\"speed\",[\"speed\"],\"number\",\"Playback rate for samples.\"),o(\"cutoff\",[\"cutoff\",\"lpf\"],\"number\",\"Low-pass filter frequency in hertz.\",{range:[20,2e4]}),o(\"resonance\",[\"resonance\",\"lpq\"],\"number\",\"Emphasis at the low-pass cutoff.\",{range:[0,30]}),o(\"hcutoff\",[\"hcutoff\",\"hpf\"],\"number\",\"High-pass filter frequency in hertz.\",{range:[20,2e4]}),o(\"attack\",[\"attack\"],\"number\",\"Seconds to rise to full level.\"),o(\"decay\",[\"decay\"],\"number\",\"Seconds to fall from peak to the sustain level.\"),o(\"sustain\",[\"sustain\"],\"number\",\"Held level as a fraction of peak.\"),o(\"release\",[\"release\"],\"number\",\"Seconds to fade out after the note ends.\"),o(\"room\",[\"room\"],\"number\",\"Amount of reverb send.\",{compat:[\"reverb\"],range:[0,1]}),o(\"size\",[\"size\"],\"number\",\"Reverb space size.\"),o(\"delay\",[\"delay\"],\"number\",\"Amount of echo send.\",{range:[0,1]}),o(\"delaytime\",[\"delaytime\"],\"number\",\"Echo spacing, in cycles or seconds depending on the host.\"),o(\"delayfeedback\",[\"delayfeedback\"],\"number\",\"How much each echo feeds the next.\",{compat:[\"feedback\"],range:[0,.98]}),o(\"shape\",[\"shape\"],\"number\",\"Waveshaping distortion amount.\",{range:[0,1]}),o(\"crush\",[\"crush\"],\"number\",\"Bit-depth reduction.\",{range:[1,16]}),o(\"vowel\",[\"vowel\"],\"string\",\"Formant filter vowel: a e i o u, or ae ah aw eh er ih oh oo uh. Unknown vowels are sung as ah.\"),o(\"orbit\",[\"orbit\"],\"number\",\"Effects bus number.\"),o(\"binaural\",[\"binaural\"],\"number\",\"Beat rate in hertz for headphones: the left ear hears the pitch lowered by half this amount, the right ear raised by half.\",{range:[0,40],since:S}),o(\"azimuth\",[\"azimuth\"],\"number\",\"Direction around the listener in degrees: zero is straight ahead, 90 is to the right and -90 to the left.\",{range:[-180,180],since:S}),o(\"elevation\",[\"elevation\"],\"number\",\"Height above or below the listener in degrees.\",{range:[-90,90],since:S}),o(\"distance\",[\"distance\"],\"number\",\"How far the sound is from the listener. One is the reference distance; farther sounds are quieter.\",{range:[.5,50],since:S}),{...o(\"earsh\",[\"earsh\"],\"number\",\"Detunes the ears in opposite directions, in cents: the right ear is raised and the left lowered by half each.\",{range:[-100,100],since:xe}),level:\"L3\"},{...o(\"itd\",[\"itd\"],\"number\",\"Delays one ear by up to 40 milliseconds. Positive values delay the left ear, so the sound leans to the right.\",{range:[-40,40],since:xe}),level:\"L3\"},{...o(\"ild\",[\"ild\"],\"number\",\"Level difference between the ears in decibels. Positive is louder on the right; total loudness stays the same.\",{range:[-12,12],since:xe}),level:\"L3\"},{...o(\"iphase\",[\"iphase\"],\"number\",\"Phase offset between the ears for oscillator voices, in degrees. Near 180 the tone seems to sit inside the head.\",{range:[0,180],since:xe}),level:\"L3\"},{...o(\"earswap\",[\"earswap\"],\"number\",\"Swaps the left and right ears when set to one. Patterned, it makes the sound hop from ear to ear.\",{range:[0,1],since:xe}),level:\"L3\"},Z(\"lcutoff\",\"number\",\"A low-pass filter on the left ear only, in hertz.\",[20,2e4]),Z(\"rcutoff\",\"number\",\"A low-pass filter on the right ear only, in hertz.\",[20,2e4]),Z(\"lhcutoff\",\"number\",\"A high-pass filter on the left ear only, in hertz.\",[20,2e4]),Z(\"rhcutoff\",\"number\",\"A high-pass filter on the right ear only, in hertz.\",[20,2e4]),Z(\"icorr\",\"number\",\"How alike the two ears are for noise sounds: one gives the same noise in both, zero gives unrelated noise in each.\",[0,1]),Z(\"earsplit\",\"string\",'Splits a sound between the ears: \"harmonics\" sends alternate harmonics of an oscillator to each ear, \"bands\" sends the lows left and the highs right, \"none\" turns it off.'),Z(\"splitfreq\",\"number\",'Crossover frequency in hertz for earsplit \"bands\".',[100,8e3]),Z(\"dichotic\",\"number\",\"On noise sounds, shifts the phase of one ear in a narrow band at this frequency, so headphones hear a faint pitch that neither ear hears alone. Zero turns it off.\",[0,2e3]),Z(\"dichoticq\",\"number\",\"How narrow the dichotic band is; higher gives a clearer pitch.\",[1,50]),Z(\"isochronic\",\"number\",\"Pulses the loudness at this rate in hertz. Unlike a binaural beat, it can be heard on speakers too.\",[0,40]),Z(\"isodepth\",\"number\",\"How deep the isochronic pulses are, from zero for none to one for full.\",[0,1]),Z(\"irate\",\"number\",\"Rotates the phase between the ears of an oscillator voice at this rate in hertz, like a slow binaural beat.\",[0,10]),o(\"lpenv\",[\"lpenv\"],\"number\",\"How far the filter envelope moves the low-pass cutoff, in octaves. Negative values sweep downwards.\",{range:[-8,8],since:S}),o(\"lpattack\",[\"lpattack\"],\"number\",\"Seconds for the filter envelope to reach its peak.\",{range:[0,10],since:S}),o(\"lpdecay\",[\"lpdecay\"],\"number\",\"Seconds for the filter envelope to fall to its held level.\",{range:[0,10],since:S}),o(\"lpsustain\",[\"lpsustain\"],\"number\",\"Held level of the filter envelope, from zero to one.\",{range:[0,1],since:S}),o(\"lprelease\",[\"lprelease\"],\"number\",\"Seconds for the filter envelope to settle after the note ends.\",{range:[0,10],since:S}),o(\"penv\",[\"penv\"],\"number\",\"Starting pitch offset in semitones; the pitch then settles back onto the note.\",{range:[-48,48],since:S}),o(\"pdecay\",[\"pdecay\"],\"number\",\"Seconds for the pitch offset to settle.\",{range:[0,5],since:S}),o(\"vib\",[\"vib\"],\"number\",\"Vibrato rate in hertz.\",{compat:[\"vibrato\"],range:[0,30],since:S}),o(\"vibdepth\",[\"vibdepth\"],\"number\",\"Vibrato depth in semitones.\",{range:[0,12],since:S}),o(\"trem\",[\"trem\"],\"number\",\"Tremolo rate in hertz.\",{compat:[\"tremolo\"],range:[0,30],since:S}),o(\"tremdepth\",[\"tremdepth\"],\"number\",\"Tremolo depth, from zero for none to one for full.\",{range:[0,1],since:S}),o(\"fm\",[\"fm\",\"fmi\"],\"number\",\"Frequency-modulation index: how strongly a sine modulator bends the pitch.\",{range:[0,50],since:S}),o(\"fmh\",[\"fmh\"],\"number\",\"Modulator frequency as a multiple of the note frequency.\",{range:[0,16],since:S}),o(\"pw\",[\"pw\"],\"number\",\"Pulse width for square voices; one half is a plain square.\",{range:[0,1],since:S}),o(\"unison\",[\"unison\"],\"number\",\"How many slightly detuned copies of an oscillator voice to stack.\",{range:[1,16],since:S}),o(\"detune\",[\"detune\"],\"number\",\"Total spread of the unison copies, in cents.\",{range:[0,100],since:S}),o(\"timbre\",[\"timbre\"],\"string\",\"A named waveform for oscillator voices: organ, hollow, bright, soft, reed or glass.\",{since:S}),o(\"glide\",[\"glide\"],\"number\",\"Seconds to slide from the previous note of the same mono line.\",{compat:[\"portamento\"],range:[0,5],since:S}),o(\"mono\",[\"mono\"],\"number\",\"A monophonic line number: a new note on the line ends the one before.\",{range:[0,64],since:S}),o(\"voicetype\",[\"voicetype\"],\"string\",\"Voice type that sets the vowel resonances: bass, tenor, alto, soprano or child.\",{since:R}),o(\"formant\",[\"formant\"],\"number\",\"Moves the vowel resonances by semitones without changing pitch; lower sounds larger.\",{range:[-12,12],since:R}),o(\"vglide\",[\"vglide\"],\"number\",\"Seconds to slide the vowel from the previous note of the same mono line.\",{range:[0,5],since:R}),o(\"ring\",[\"ring\"],\"number\",\"Adds a bright resonance near three kilohertz, like a trained singer.\",{range:[0,1],since:R}),o(\"breath\",[\"breath\"],\"number\",\"How much breath noise is mixed into a voice.\",{range:[0,1],since:R}),o(\"effort\",[\"effort\"],\"number\",\"Vocal effort: soft voices are darker and breathier, strong ones brighter. Defaults to velocity.\",{range:[0,1],since:R}),o(\"jitter\",[\"jitter\"],\"number\",\"Small random wobble in the pitch of a voice.\",{range:[0,1],since:R}),o(\"shimmer\",[\"shimmer\"],\"number\",\"Small random wobble in the loudness of a voice.\",{range:[0,1],since:R}),o(\"scoop\",[\"scoop\"],\"number\",\"Semitones below the note where a voice starts before rising into it.\",{range:[-12,0],since:R}),o(\"vibdel\",[\"vibdel\"],\"number\",\"Seconds before vibrato fades in.\",{range:[0,2],since:R}),o(\"fry\",[\"fry\"],\"number\",\"Adds a rough undertone an octave down, for vocal fry and growls.\",{range:[0,1],since:R}),o(\"scatter\",[\"scatter\"],\"number\",\"Seconds by which the voices of a choir start apart from each other.\",{range:[0,.06],since:R}),o(\"width\",[\"width\"],\"number\",\"Stereo spread of the voices in a choir.\",{range:[0,1],since:R}),o(\"syl\",[\"syl\"],\"string\",'A sung syllable in the phonetic singing alphabet, such as \"la\", \"shee\" or \"mi_a_u\". A lone \"_\" holds the previous vowel.',{since:R}),o(\"talk\",[\"talk\"],\"number\",\"How strongly a vowel or syllable shapes a non-voice sound, like a talkbox.\",{range:[0,1],since:R}),o(\"overtone\",[\"overtone\"],\"number\",\"Boosts one harmonic of the note, for overtone-singing whistles.\",{range:[4,16],since:R}),{...o(\"legato\",[\"legato\",\"clip\"],\"number\",\"How long each note sounds, as a share of its step: below one is detached, above one overlaps.\",{range:[0,8],since:Se}),level:\"L3\"},{...o(\"nudge\",[\"nudge\"],\"number\",\"Moves each note by a small number of seconds of real time without changing the pattern; negative is earlier.\",{range:[-.05,.25],since:Se}),level:\"L3\"},re(\"space\",\"string\",\"The kind of space the reverb on this orbit imitates: room, hall, plate, church or outdoor, or model to render it from spaceshape, spacesize and spacemat. room and size still set how much and how long.\"),re(\"occlude\",\"number\",\"Muffles and softens a sound as if it were behind a wall or in the next room, from zero for none to one for fully hidden.\",[0,1]),re(\"posglide\",\"number\",\"Seconds a placed sound takes to travel from where the previous note of the same sound and orbit was, so sweeps glide instead of jumping.\",[0,2]),re(\"intensity\",\"number\",\"How strong an ambience or creature sound is: lighter or heavier rain, calmer or wilder wind, a smaller or bigger fire.\",[0,1]),re(\"density\",\"number\",\"How many small events per second happen inside an ambience or creature sound: drops, crackles, gusts or chirps.\",[.1,200]),re(\"grain\",\"number\",\"Grain length in milliseconds. Setting it plays an oscillator or noise sound as a cloud of short overlapping grains.\",[5,500]),re(\"gdensity\",\"number\",\"How many grains start each second.\",[1,200]),re(\"gjitter\",\"number\",\"How far the grains wander in time and in source position, from zero for none to one.\",[0,1]),re(\"gpos\",\"number\",\"Where in the source the grains are read from, from zero for the start to one for the end.\",[0,1]),I(\"lowshelf\",\"number\",\"Boosts or cuts everything below about 200 Hz, in decibels.\",[-18,12]),I(\"highshelf\",\"number\",\"Boosts or cuts everything above about 4 kHz, in decibels.\",[-18,12]),I(\"lsfreq\",\"number\",\"Moves the low shelf to another frequency, in hertz.\",[20,2e4]),I(\"hsfreq\",\"number\",\"Moves the high shelf to another frequency, in hertz.\",[20,2e4]),I(\"peak\",\"number\",\"Boosts or cuts a band around peakfreq, in decibels. Zero turns it off.\",[-18,12]),I(\"peakfreq\",\"number\",\"Centre of the peak band, in hertz.\",[20,2e4]),I(\"peakq\",\"number\",\"How narrow the peak band is; higher is narrower.\",[.1,18]),I(\"bandf\",\"number\",\"Keeps only a band around this frequency, in hertz.\",[20,2e4]),I(\"bandq\",\"number\",\"How narrow the kept band is; higher is narrower.\",[.1,30]),I(\"notch\",\"number\",\"Removes a narrow band at this frequency, in hertz.\",[20,2e4]),I(\"notchq\",\"number\",\"How narrow the removed band is; higher is narrower.\",[.1,30]),I(\"tilt\",\"number\",\"Tilts the whole spectrum around 1 kHz, in decibels per octave: negative is darker, positive brighter.\",[-6,6]),I(\"fshift\",\"number\",\"Moves every partial up or down by the same number of hertz, so harmonic tones turn bell-like or metallic.\",[-2e3,2e3]),I(\"ringmod\",\"number\",\"Multiplies the sound by a sine at this frequency, in hertz, for clangorous sidebands. Zero turns it off.\",[0,4e3]),I(\"ringmix\",\"number\",\"How much of the ring-modulated sound is heard, from zero to one.\",[0,1]),I(\"spectral\",\"string\",\"A spectral effect: none, freeze, blur, gate, robot, whisper, comb or shift. It works on the spectrum of short slices of the sound.\"),I(\"samount\",\"number\",\"How strong the spectral effect is, from zero to one.\",[0,1]),I(\"sgate\",\"number\",'Level in decibels below which spectral(\"gate\") removes parts of the spectrum.',[-90,0]),I(\"scomb\",\"number\",'Spacing in hertz for spectral(\"comb\"): only the spectrum near multiples of it is kept, so noise turns into a buzz.',[20,2e3]),I(\"sshift\",\"number\",'Semitones for spectral(\"shift\"), a cheap and smeary pitch shift.',[-24,24]),I(\"ssend\",\"number\",\"Sends to one spectral effect shared by the orbit instead of giving every note its own.\",[0,1]),ee(\"fir\",\"string\",\"A linear-phase filter that keeps transients sharp: none, lowpass, highpass, bandpass or bandstop. It delays the sound slightly, so playback starts it early.\"),ee(\"firfreq\",\"number\",\"Cutoff of the fir filter in hertz, or the centre of its band.\",[20,2e4]),ee(\"firwidth\",\"number\",\"Width of the fir band in octaves, for bandpass and bandstop.\",[.1,4]),ee(\"firlen\",\"string\",\"How long the fir filter is: short, medium or long. Longer is steeper but delays the sound more.\"),ee(\"body\",\"string\",\"Plays the sound through a generated resonant body: box, guitar, violin, tube, can, phone, radio or megaphone. none turns it off.\"),ee(\"bodysize\",\"number\",\"Scales the body: above one sounds larger and lower, below one smaller and higher.\",[.25,4]),ee(\"bodymix\",\"number\",\"How much of the body response is heard, from zero to one.\",[0,1]),ee(\"cab\",\"string\",\"Sends the sound through a generated speaker cabinet shared by the orbit: small, open, closed, combo or stack. none turns it off.\"),ee(\"spacepre\",\"number\",\"Silence before the reverb tail of a space, in milliseconds.\",[0,200]),ee(\"spacedamp\",\"number\",\"How quickly the tail of a space darkens, from zero to one.\",[0,1]),j(\"curve\",\"string\",\"A transfer curve the sound passes through: none, soft, hard, tanh, tube, fold, rect, half, or cheby2 to cheby7, which turn a loud sine into that harmonic.\"),j(\"drive\",\"number\",\"How hard the sound is pushed into the curve, in decibels. Loudness stays level, so more drive changes the colour, not the volume.\",[0,24]),j(\"bias\",\"number\",\"Offsets the sound before the curve, adding even harmonics.\",[-.5,.5]),j(\"curvemix\",\"number\",\"How much of the curved sound is heard, from zero to one.\",[0,1]),j(\"comp\",\"number\",\"Threshold in decibels of a compressor shared by the orbit, which glues its tracks together. Zero turns it off.\",[-60,0]),j(\"compratio\",\"number\",\"How strongly the orbit compressor squeezes loud sound.\",[1,20]),j(\"compknee\",\"number\",\"How gradually the orbit compressor starts to act, in decibels.\",[0,40]),j(\"compattack\",\"number\",\"Seconds the orbit compressor takes to react.\",[0,1]),j(\"comprelease\",\"number\",\"Seconds the orbit compressor takes to let go.\",[0,1]),j(\"gate\",\"number\",\"Silences the sound whenever it falls below this level, in decibels, for tight noise beds and short tails.\",[-90,0]),j(\"gaterelease\",\"number\",\"Seconds the gate takes to close.\",[.005,1]),j(\"envcurve\",\"string\",\"Shape of the loudness envelope: lin, exp or log. exp fades fast and then slowly, which sounds natural.\"),j(\"velcurve\",\"number\",\"Bends how velocity maps to loudness: above one, soft notes get softer; below one, they get louder.\",[.25,4]),V(\"cavity\",\"string\",\"Plays the sound through a rendered resonant cavity: box, cylinder, sphere or tube. none turns it off. It replaces body.\"),V(\"cavsize\",\"number\",\"Largest inside dimension of the cavity, in metres.\",[.05,2]),V(\"cavratio\",\"number\",\"Ratio of the smaller dimensions of the cavity to the largest.\",[.1,1]),V(\"material\",\"string\",\"What the cavity walls are made of: spruce, maple, wood, metal, glass, plastic, skin or felt.\"),V(\"cavhole\",\"number\",\"Size of an opening in the cavity, as a share of one face. Zero is closed; an opening adds an air resonance.\",[0,1]),V(\"cavsrc\",\"number\",\"Where the sound starts along the cavity, from zero to one. Constant only.\",[0,1]),V(\"cavmic\",\"number\",\"Where the cavity is heard from, from zero to one. Constant only.\",[0,1]),V(\"cavmix\",\"number\",\"How much of the cavity response is heard, from zero to one.\",[0,1]),V(\"spaceshape\",\"string\",'Shape of a modelled space: box, cylinder, dome or corridor. Needs space(\"model\").'),V(\"spacesize\",\"number\",\"Largest inside dimension of a modelled space, in metres.\",[2,100]),V(\"spaceratio\",\"number\",\"Ratio of the smaller dimensions of a modelled space to the largest.\",[.1,1]),V(\"spacemat\",\"string\",\"What a modelled space is made of: concrete, stone, brick, plaster, wood, glass, carpet, curtain or snow.\"),V(\"spacesrc\",\"number\",\"Distance of the sound from the listener in a modelled space, as a share of its size. Constant only.\",[0,1]),{id:\"stack\",names:[\"stack\"],form:\"both\",params:[{...Le,name:\"layers\"}],returns:{kind:\"pattern\",of:\"controls\"},level:\"L2\",deterministic:\"pure\",since:se,description:\"Plays all layers at once.\",category:\"combinator\"},{id:\"slowcat\",names:[\"cat\",\"slowcat\"],form:\"constructor\",params:[{...Le,name:\"items\"}],returns:{kind:\"pattern\",of:\"controls\"},level:\"L2\",deterministic:\"pure\",since:se,description:\"Plays one item per cycle, in turn.\",category:\"combinator\"},{id:\"fastcat\",names:[\"seq\",\"fastcat\"],form:\"constructor\",params:[{...Le,name:\"items\"}],returns:{kind:\"pattern\",of:\"controls\"},level:\"L2\",deterministic:\"pure\",since:se,description:\"Squeezes all items into each cycle, in order.\",category:\"combinator\"},F(\"fast\",[\"fast\"],[qe],\"Speeds the pattern up by a factor.\"),F(\"slow\",[\"slow\"],[qe],\"Stretches the pattern by a factor.\"),F(\"rev\",[\"rev\"],[],\"Plays every cycle back to front.\"),F(\"every\",[\"every\",\"firstOf\"],[{name:\"n\",type:\"number\",patternable:!1},{name:\"f\",type:\"function\",patternable:!1}],\"Applies a function on the first cycle of every group of n cycles.\"),F(\"early\",[\"early\"],[Ve],\"Moves the pattern earlier by a number of cycles.\"),F(\"late\",[\"late\"],[Ve],\"Moves the pattern later by a number of cycles.\"),F(\"degradeBy\",[\"degradeBy\"],[{name:\"amount\",type:\"number\",patternable:!0,range:[0,1]}],\"Removes a seeded random share of events. The share is between zero and one.\",\"seeded\"),B(\"off\",[\"off\"],[Ve,A],\"Layers a copy shifted later in time, with a function applied to the copy.\"),B(\"jux\",[\"jux\"],[A],\"Plays the pattern on the left and a transformed copy on the right.\"),B(\"ply\",[\"ply\"],[qe],\"Repeats each event several times within its own duration.\"),B(\"struct\",[\"struct\"],[We],\"Takes its rhythm from a pattern of true and false steps and keeps this pattern's values.\"),B(\"mask\",[\"mask\"],[We],\"Silences the pattern wherever the mask is false or zero.\"),B(\"euclid\",[\"euclid\"],[m(\"k\"),m(\"n\"),m(\"rotation\",!0)],\"Keeps the pattern only on the hits of k onsets spread evenly over n steps.\"),B(\"degrade\",[\"degrade\"],[],\"Removes about half of the events, chosen by a seeded draw.\",\"seeded\"),B(\"sometimesBy\",[\"sometimesBy\"],[{name:\"amount\",type:\"number\",patternable:!1,range:[0,1]},A],\"Applies a function to a seeded random share of events.\",\"seeded\"),B(\"sometimes\",[\"sometimes\"],[A],\"Applies a function to about half of the events, chosen by a seeded draw.\",\"seeded\"),B(\"add\",[\"add\"],[{name:\"amount\",type:\"number\",patternable:!0}],\"Adds a number to notes, degrees or plain numbers.\"),B(\"transpose\",[\"transpose\"],[{name:\"semitones\",type:\"number\",patternable:!0}],\"Shifts notes by a number of semitones.\"),B(\"range\",[\"range\"],[m(\"min\"),m(\"max\")],\"Rescales values between zero and one onto a new interval.\"),B(\"seed\",[\"seed\"],[{name:\"value\",type:\"string\",patternable:!1}],\"Pins the random choices below this point to a named variation.\",\"seeded\"),B(\"label\",[\"label\"],[{name:\"name\",type:\"string\",patternable:!1}],\"Gives a track a stable name for mixers, diagnostics and diffs.\"),Ue(\"iter\",[\"iter\"],[m(\"n\")],\"Starts each cycle one nth further into the pattern, wrapping around after n cycles.\"),Ue(\"iterBack\",[\"iterBack\"],[m(\"n\")],\"Like iter, but each cycle starts one nth earlier instead.\"),Ue(\"palindrome\",[\"palindrome\"],[],\"Plays forwards, then backwards, on alternating cycles.\"),{...F(\"apply\",[\"apply\"],[A],\"Hands the pattern to a function, such as a named const function. Further arguments follow the pattern.\"),since:ut},d(\"within\",[\"within\"],[ce(\"begin\"),ce(\"end\"),A],\"Applies a function, keeping only what it plays between two points of each cycle; the rest of the cycle is left as it was.\"),d(\"chunk\",[\"chunk\"],[m(\"n\"),A],\"Splits each cycle into n parts and applies a function to one of them, moving one part later each cycle.\"),d(\"chunkBack\",[\"chunkBack\"],[m(\"n\"),A],\"Like chunk, but the transformed part moves one part earlier each cycle.\"),d(\"lastOf\",[\"lastOf\"],[m(\"n\"),A],\"Applies a function on the last cycle of every group of n cycles.\"),d(\"zoom\",[\"zoom\"],[m(\"begin\"),m(\"end\")],\"Plays only the stretch of each cycle between begin and end, stretched to fill the whole cycle.\"),d(\"compress\",[\"compress\"],[ce(\"begin\"),ce(\"end\")],\"Squeezes each cycle into the stretch between begin and end, leaving the rest silent.\"),d(\"fastGap\",[\"fastGap\"],[m(\"factor\")],\"Plays each cycle faster by a factor, then rests until the next cycle begins.\"),d(\"linger\",[\"linger\"],[ce(\"fraction\")],\"Repeats the opening fraction of each cycle until the cycle is full.\"),d(\"segment\",[\"segment\"],[m(\"n\")],\"Samples the pattern at n evenly spaced steps per cycle, turning a signal into separate events.\"),d(\"hurry\",[\"hurry\"],[qe],\"Speeds the pattern up and raises sample playback speed by the same factor.\"),d(\"swingBy\",[\"swingBy\"],[m(\"amount\"),m(\"n\")],\"Divides each cycle into n slices and delays the events in the second half of each slice by a share of a slice.\"),d(\"swing\",[\"swing\"],[m(\"n\")],\"A light swing: swingBy with a third of a slice.\"),d(\"brak\",[\"brak\"],[],\"On every other cycle, squeezes the cycle into its middle half for a syncopated break.\"),d(\"press\",[\"press\"],[],\"Moves every event into the second half of its own duration.\"),d(\"pressBy\",[\"pressBy\"],[{name:\"amount\",type:\"number\",patternable:!0,range:[0,1]}],\"Delays the start of every event by a share of its own duration, keeping its end.\"),d(\"superimpose\",[\"superimpose\"],[A],\"Plays the pattern together with a transformed copy of itself.\"),d(\"echo\",[\"echo\"],[m(\"times\"),m(\"time\"),ce(\"feedback\")],\"Adds delayed copies, each one later by the given time and quieter by the feedback factor.\"),d(\"often\",[\"often\"],[A],\"Applies a function to about three quarters of the events, chosen by a seeded draw.\",\"seeded\"),d(\"rarely\",[\"rarely\"],[A],\"Applies a function to about a quarter of the events, chosen by a seeded draw.\",\"seeded\"),d(\"almostNever\",[\"almostNever\"],[A],\"Applies a function to about one event in ten, chosen by a seeded draw.\",\"seeded\"),d(\"almostAlways\",[\"almostAlways\"],[A],\"Applies a function to about nine events in ten, chosen by a seeded draw.\",\"seeded\"),d(\"always\",[\"always\"],[A],\"Applies a function to every event.\"),d(\"never\",[\"never\"],[A],\"Ignores the function and plays the pattern unchanged.\"),d(\"someCyclesBy\",[\"someCyclesBy\"],[ce(\"amount\"),A],\"Decides once per cycle, with a seeded draw, whether to apply a function to the whole cycle.\",\"seeded\"),d(\"someCycles\",[\"someCycles\"],[A],\"Applies a function to about half of the cycles, decided once per cycle by a seeded draw.\",\"seeded\"),d(\"shuffle\",[\"shuffle\"],[m(\"n\")],\"Cuts each cycle into n slices and plays every slice once, in a seeded random order.\",\"seeded\"),d(\"scramble\",[\"scramble\"],[m(\"n\")],\"Cuts each cycle into n slices and fills each slot with a slice picked by a seeded draw, so slices may repeat.\",\"seeded\"),d(\"undegradeBy\",[\"undegradeBy\"],[{name:\"amount\",type:\"number\",patternable:!0,range:[0,1]}],\"Keeps only a seeded random share of the events. The share is between zero and one.\",\"seeded\"),d(\"sub\",[\"sub\"],[Oe],\"Subtracts a number from notes, degrees or plain numbers.\"),d(\"mul\",[\"mul\"],[Oe],\"Multiplies notes, degrees or plain numbers by a number.\"),d(\"div\",[\"div\"],[Oe],\"Divides notes, degrees or plain numbers by a number; zero leaves them unchanged.\"),d(\"mod\",[\"mod\"],[Oe],\"Wraps notes, degrees or plain numbers into the range from zero up to a number.\"),d(\"round\",[\"round\"],[],\"Rounds notes, degrees or plain numbers to the nearest whole number.\"),d(\"floor\",[\"floor\"],[],\"Rounds notes, degrees or plain numbers down to a whole number.\"),d(\"ceil\",[\"ceil\"],[],\"Rounds notes, degrees or plain numbers up to a whole number.\"),d(\"toBipolar\",[\"toBipolar\"],[],\"Maps values between zero and one onto values between minus one and one.\"),d(\"fromBipolar\",[\"fromBipolar\"],[],\"Maps values between minus one and one onto values between zero and one.\"),d(\"octave\",[\"octave\"],[{name:\"octaves\",type:\"number\",patternable:!0}],\"Moves notes up or down by whole octaves.\"),d(\"accent\",[\"accent\"],[We],\"Makes events louder wherever the rhythm is true at their start.\"),he(\"form\",[W(\"layout\"),{...Le,name:\"parts\"}],{kind:\"pattern\",of:\"controls\"},'Plays sections in order, written as letters with lengths in cycles such as \"A@16 B@8\". Each section starts its part from the beginning, and a prime makes a seeded variant.'),he(\"env\",[W(\"points\"),{name:\"cycles\",type:\"number\",patternable:!1}],{kind:\"signal\",of:\"number\"},'A breakpoint envelope over a number of cycles, or over each \"section\" or the whole \"song\": values with @ weights for segment lengths, joined by straight lines, then repeated.'),he(\"ints\",[W(\"name\"),oe(\"steps\",1,1024,!0),m(\"a\",!0),m(\"b\",!0)],{kind:\"pattern\",of:\"number\"},\"A named integer sequence counted from the start of the piece, a set number of steps per cycle: ruler, thuemorse, norgard, fib, sturm, vdc, prime, collatz or digits.\"),he(\"sieve\",[W(\"expr\"),oe(\"steps\",1,1024)],{kind:\"pattern\",of:\"bool\"},\"A rhythm from residue classes: m@r keeps the steps that leave remainder r when divided by m; | joins, & intersects and - complements.\"),he(\"lsys\",[W(\"axiom\"),W(\"rules\"),oe(\"generations\",0,16),m(\"cycles\",!0)],{kind:\"pattern\",of:\"string\"},'Rewrites an axiom by rules such as \"a=a b, b=a\" for some generations, then spreads the symbols evenly over the given cycles.'),he(\"row\",[{name:\"pitches\",type:\"number\",patternable:!0}],{kind:\"pattern\",of:\"controls\"},\"A twelve-tone row of pitch classes from 0 to 11, played like n.\"),{...he(\"arrange\",[m(\"cycles\"),{...Le,name:\"part\"}],{kind:\"pattern\",of:\"controls\"},\"Plays parts one after another, each for a number of cycles, written as pairs such as arrange(8, verse, 4, chorus), then repeats. Each part starts from its beginning.\"),since:Ce},C(\"once\",[m(\"cycles\",!0)],\"Plays a form once and then nothing. On any other pattern, plays the first cycles (one, or the whole song) and then nothing.\"),C(\"during\",[m(\"begin\"),m(\"end\"),A,m(\"period\",!0)],\"Applies a function in the cycles from begin up to end, repeating every period cycles when one is given.\"),C(\"enter\",[m(\"cycle\")],\"Stays silent before the given cycle.\"),C(\"exit\",[m(\"cycle\")],\"Falls silent from the given cycle on.\"),C(\"fadein\",[m(\"cycles\")],\"Raises the gain from zero to full over the first cycles of the piece.\"),C(\"fadeout\",[m(\"cycles\"),m(\"at\")],\"Lowers the gain from full to zero over the given cycles, starting at cycle at.\"),C(\"invert\",[m(\"axis\",!0)],\"Mirrors degrees, numbers or notes around an axis: zero for degrees and numbers, and middle C for notes unless an axis is given.\"),C(\"retro\",[m(\"cycles\",!0)],\"Plays each window of the given number of cycles backwards.\"),C(\"sequence\",[m(\"step\"),oe(\"copies\",1,1024)],\"Repeats the pattern in groups of cycles, each cycle a step higher than the one before.\"),C(\"canon\",[oe(\"voices\",1,16),m(\"delay\"),m(\"interval\",!0)],\"Stacks copies of the pattern, each one later by the delay and higher by the interval.\"),C(\"prolation\",tt,\"Stacks copies played at the given speed ratios, as in a mensuration canon.\"),C(\"fragment\",[ce(\"fraction\")],\"Repeats the opening fraction of each cycle, like linger.\"),C(\"augment\",[qe],\"Plays the pattern a number of times slower, like slow.\"),C(\"phase\",[m(\"step\")],\"Delays each cycle by the cycle number times step, wrapped within a cycle, so a copy drifts away from the original and back.\"),C(\"additive\",[oe(\"n\",1,1024)],\"Cuts each cycle into n steps and plays one step more each cycle, stretched to fill it.\"),C(\"subtractive\",[oe(\"n\",1,1024)],\"Cuts each cycle into n steps and plays one step fewer each cycle, stretched to fill it.\"),C(\"converge\",[m(\"at\"),...tt],\"Stacks copies at the given speed ratios that all reach the same point of the pattern at cycle at, like a tempo canon.\"),C(\"permute\",[oe(\"n\",2,1024),{name:\"k\",type:\"number\",patternable:!0}],\"Cuts each cycle into n slices and plays them in the order of the k-th permutation.\"),{...C(\"ringing\",[W(\"method\"),oe(\"bells\",3,16)],\"Cuts each cycle into slices and plays them in successive rows of a change-ringing method: plainhunt.\"),names:[\"ring\"]},C(\"rowform\",[{name:\"form\",type:\"string\",patternable:!0}],\"Turns pitch classes into a row form such as P0, I5, R3 or RI7.\"),{id:\"song\",names:[\"song\"],form:\"directive\",params:[W(\"layout\"),{name:\"mode\",type:\"string\",patternable:!1,optional:!0}],returns:{kind:\"error\"},level:\"L3\",deterministic:\"pure\",since:Ce,description:'Declares the sections of the piece once, such as \"intro@4 verse@16 chorus@16\", so tracks can say where they play. A second argument \"once\" ends the piece after the last section.',category:\"directive\"},{id:\"tempomap\",names:[\"tempomap\"],form:\"directive\",params:[W(\"points\")],returns:{kind:\"error\"},level:\"L3\",deterministic:\"pure\",since:Ce,description:'Changes the tempo over the piece: cycle:cpm points such as \"0:25 92:25 100:15\", joined by straight lines. A repeated cycle makes a step.',category:\"directive\"},Ne(\"sections\",[W(\"names\")],\"Plays only in the named song sections, starting from the beginning in each one.\"),Ne(\"exceptSections\",[W(\"names\")],\"Plays everywhere except the named song sections, starting from the beginning in each section.\"),Ne(\"atStart\",[m(\"cycles\"),A],\"Applies a function during the first cycles of every song section, for entrances and pickups.\"),Ne(\"atEnd\",[m(\"cycles\"),A],\"Applies a function during the last cycles of every song section, for fills.\"),Ne(\"variant\",vt,\"In a primed song section such as verse', applies the function for its number of primes: the first for one prime, the second for two, and the last beyond that.\"),{...he(\"bysec\",[W(\"map\")],{kind:\"pattern\",of:\"number\"},'A value per song section, written as name:value pairs with an optional *:value default, such as \"intro:.4 *:.9\".'),since:Ce},{id:\"run\",names:[\"run\"],form:\"constructor\",params:[m(\"n\")],returns:{kind:\"pattern\",of:\"number\"},level:\"L3\",deterministic:\"pure\",since:Se,description:\"Counts from zero up to n minus one, spread evenly over each cycle.\",category:\"constant\"},{id:\"irand\",names:[\"irand\"],form:\"constructor\",params:[m(\"n\")],returns:{kind:\"signal\",of:\"number\"},level:\"L3\",deterministic:\"seeded\",since:Se,description:\"A seeded random whole number from zero up to, but not including, n.\",category:\"signal\"},{...le(\"perlin\",\"A seeded value between zero and one that drifts smoothly from cycle to cycle.\"),level:\"L3\",deterministic:\"seeded\",since:Se},le(\"sine\",\"A smooth wave from zero up to one and back, once per cycle.\"),le(\"cosine\",\"The smooth wave, started a quarter of a cycle later.\"),le(\"saw\",\"Climbs from zero to one across each cycle.\"),le(\"isaw\",\"Falls from one to zero across each cycle.\"),le(\"tri\",\"Climbs and then falls once per cycle.\"),le(\"square\",\"Zero in the first half of each cycle and one in the second.\"),le(\"rand\",\"A seeded random value between zero and one.\"),{id:\"param\",names:[\"param\"],form:\"constructor\",params:[W(\"name\"),m(\"fallback\",!0),m(\"min\",!0),m(\"max\",!0)],returns:{kind:\"signal\",of:\"number\"},level:\"L2\",deterministic:\"pure\",since:gt,description:\"Reads a named live parameter supplied by the host, with an optional fallback value and min/max range.\",category:\"signal\"},{id:\"scale\",names:[\"scale\"],form:\"method\",params:[{name:\"name\",type:\"string\",patternable:!0}],returns:\"same-as-receiver\",level:\"L2\",deterministic:\"pure\",since:se,description:'Turns `n` degrees into notes of a named scale such as \"D:minor\", or a pattern of scales such as \"<D:minor F:major>\".',category:\"tonal\"},{id:\"silence\",names:[\"silence\"],form:\"constructor\",params:[],returns:{kind:\"pattern\",of:\"controls\"},level:\"L2\",deterministic:\"pure\",since:se,description:\"A pattern with no events.\",category:\"constant\"},{id:\"setcps\",names:[\"setcps\"],form:\"directive\",params:[{name:\"cps\",type:\"number\",patternable:!1}],returns:{kind:\"error\"},level:\"L2\",deterministic:\"pure\",since:se,description:\"Sets tempo in cycles per second.\",category:\"directive\"},{id:\"setcpm\",names:[\"setcpm\"],form:\"directive\",params:[{name:\"cpm\",type:\"number\",patternable:!1}],returns:{kind:\"error\"},level:\"L2\",deterministic:\"pure\",since:se,description:\"Sets tempo in cycles per minute.\",category:\"directive\"},{id:\"samples\",names:[\"samples\"],form:\"directive\",params:[{name:\"bank\",type:\"string\",patternable:!1}],returns:{kind:\"error\"},level:\"L2\",deterministic:\"pure\",since:se,description:\"Declares a sample bank. It is fetched only if the host allows it.\",category:\"directive\"},{id:\"sample\",names:[\"sample\"],form:\"directive\",params:[{name:\"name\",type:\"string\",patternable:!1},{name:\"path\",type:\"string\",patternable:!1}],returns:{kind:\"error\"},level:\"L3\",deterministic:\"pure\",since:$e,description:\"Binds a WAV file, given by a path relative to the sample collection, to a sound name. The host loads it; the document never fetches anything.\",category:\"directive\"},{id:\"importClip\",names:[\"importClip\"],form:\"directive\",params:[{name:\"name\",type:\"string\",patternable:!1},{name:\"url\",type:\"string\",patternable:!1},{name:\"root\",type:\"note\",patternable:!1,optional:!0}],returns:{kind:\"error\"},level:\"L3\",deterministic:\"pure\",since:$e,description:\"Imports an audio clip (WAV or browser-decodable audio) from a URL and binds it to a sound name. The runtime resamples and retunes it for calibrated musical use.\",category:\"directive\"}];class kt{#e=new Map;#t=new Map;constructor(t){for(const n of t){this.#t.set(n.id,n),n.names.forEach((s,r)=>this.#e.set(s,{entry:n,via:r===0?\"canonical\":\"alias\",typed:s}));for(const s of n.compatAliases??[])this.#e.set(s,{entry:n,via:\"compat\",typed:s})}}lookup(t){return this.#e.get(t)}get(t){return this.#t.get(t)}entries(){return this.#t.values()}suggest(t){let n,s=!1;for(const r of this.#e.keys()){const l=Mt(t,r);l>2||(!n||l<n.distance?(n={name:r,distance:l},s=!1):l===n.distance&&(s=!0))}return s?void 0:n}}function Mt(e,t){const n=Array.from({length:t.length+1},(s,r)=>r);for(let s=1;s<=e.length;s++){let r=n[0]??0;n[0]=s;for(let l=1;l<=t.length;l++){const c=n[l]??0;n[l]=Math.min(c+1,(n[l-1]??0)+1,r+(e[s-1]===t[l-1]?0:1)),r=c}}return n[t.length]??0}new kt(wt);const St=new Map([[\"major\",[0,2,4,5,7,9,11]],[\"ionian\",[0,2,4,5,7,9,11]],[\"minor\",[0,2,3,5,7,8,10]],[\"aeolian\",[0,2,3,5,7,8,10]],[\"dorian\",[0,2,3,5,7,9,10]],[\"phrygian\",[0,1,3,5,7,8,10]],[\"lydian\",[0,2,4,6,7,9,11]],[\"mixolydian\",[0,2,4,5,7,9,10]],[\"locrian\",[0,1,3,5,6,8,10]],[\"harmonic minor\",[0,2,3,5,7,8,11]],[\"melodic minor\",[0,2,3,5,7,9,11]],[\"major pentatonic\",[0,2,4,7,9]],[\"minor pentatonic\",[0,3,5,7,10]],[\"blues\",[0,3,5,6,7,10]],[\"chromatic\",[0,1,2,3,4,5,6,7,8,9,10,11]],[\"whole tone\",[0,2,4,6,8,10]],[\"augmented\",[0,3,4,7,8,11]],[\"diminished\",[0,2,3,5,6,8,9,11]],[\"phrygian dominant\",[0,1,4,5,7,8,10]],[\"lydian dominant\",[0,2,4,6,7,9,10]],[\"hungarian minor\",[0,2,3,6,7,8,11]],[\"hirajoshi\",[0,2,3,7,8]],[\"in sen\",[0,1,5,7,10]],[\"egyptian\",[0,2,5,7,10]]]),At=e=>e.toLowerCase().replace(/[\\s_-]+/g,\"\");new Map([...St].map(([e,t])=>[At(e),t]));const zt=[\"a\",\"e\",\"i\",\"o\",\"u\",\"ae\",\"ah\",\"aw\",\"eh\",\"er\",\"ih\",\"oh\",\"oo\",\"uh\"],Et=[\"p\",\"t\",\"k\",\"b\",\"d\",\"g\",\"f\",\"s\",\"sh\",\"h\",\"v\",\"z\",\"th\",\"m\",\"n\",\"ng\",\"l\",\"r\",\"w\",\"y\"];new Set(zt),new Set(Et);const It=[\"none\",\"box\",\"cylinder\",\"sphere\",\"tube\"],xt=[\"spruce\",\"maple\",\"wood\",\"metal\",\"glass\",\"plastic\",\"skin\",\"felt\"],Ct=[\"box\",\"cylinder\",\"dome\",\"corridor\"],Lt=[\"concrete\",\"stone\",\"brick\",\"plaster\",\"wood\",\"glass\",\"carpet\",\"curtain\",\"snow\"];BigInt(Number.MAX_SAFE_INTEGER);const T=(e,t,n)=>Math.min(n,Math.max(t,e)),Te=(e,t)=>typeof e==\"number\"&&Number.isFinite(e)?e:t,_=343,Q=2*Math.PI,qt=Math.sqrt(3),Re=[63,125,250,500,1e3,2e3,4e3,8e3],te=Re.length,nt=4096,st=64,Ze=3,rt=64,Ae=16,Pe=.001,Nt=.1,ot=10,Tt=.01,at=.25,Rt=.003,Pt=20,Be=64,ue=\"Vorlaender, Auralization (Springer 2008), Appendix A: typical values\",Xe=\"Cox and D'Antonio, Acoustic Absorbers and Diffusers (2nd ed.): typical values\",Ge=\"Fletcher and Rossing, The Physics of Musical Instruments (2nd ed.): wall losses estimated from body mode Q\",it={alpha:[.15,.11,.1,.07,.06,.07,.07,.08],scatter:.1,source:ue},ct={alpha:[.01,.013,.015,.02,.03,.04,.05,.05],scatter:.1,source:ue},_t=new Map([[\"spruce\",{alpha:[.06,.05,.04,.04,.05,.06,.08,.1],scatter:.1,source:Ge}],[\"maple\",{alpha:[.05,.04,.03,.03,.04,.05,.07,.09],scatter:.1,source:Ge}],[\"wood\",it],[\"metal\",{alpha:[.01,.01,.01,.01,.01,.02,.02,.02],scatter:.05,source:ue}],[\"glass\",{alpha:[.18,.18,.06,.04,.03,.02,.02,.02],scatter:.05,source:ue}],[\"plastic\",{alpha:[.03,.03,.03,.03,.04,.05,.05,.06],scatter:.05,source:ue}],[\"skin\",{alpha:[.1,.12,.15,.2,.25,.3,.35,.4],scatter:.15,source:Ge}],[\"felt\",{alpha:[.08,.12,.25,.5,.7,.8,.85,.85],scatter:.3,source:Xe}],[\"concrete\",{alpha:[.01,.01,.01,.02,.02,.02,.03,.04],scatter:.1,source:ue}],[\"stone\",{alpha:[.02,.02,.03,.04,.05,.05,.05,.06],scatter:.3,source:ue}],[\"brick\",{alpha:[.03,.03,.03,.04,.05,.07,.07,.08],scatter:.2,source:ue}],[\"plaster\",ct],[\"carpet\",{alpha:[.02,.02,.06,.14,.37,.6,.65,.65],scatter:.3,source:Xe}],[\"curtain\",{alpha:[.05,.07,.31,.49,.75,.7,.6,.6],scatter:.4,source:Xe}],[\"snow\",{alpha:[.45,.45,.75,.9,.95,.95,.95,.95],scatter:.5,source:\"Published measurements of fresh snow cover: typical values\"}]]),Ht=[23e-6,92e-6,23e-5,44e-5,85e-5,.0022,.0076,.027];function Ot(e,t,n,s){const r=T(Te(t,1),.01,200),l=T(Te(n,.5),.05,1),c=T(Te(s,0),0,1);switch(e){case\"cylinder\":case\"tube\":{const a=r*l/2,h=Math.PI*a*a,f=e===\"tube\";return{kind:e,lx:r,ly:2*a,lz:2*a,r:a,volume:h*r,surface:Q*a*r+2*h,open:f?2*h:c*h,escape:f?[0,1,1]:[0,0,c]}}case\"sphere\":case\"dome\":{const a=r/2,h=e===\"sphere\";return{kind:e,lx:r,ly:r,lz:h?r:a,r:a,volume:(h?4:2)/3*Math.PI*a**3,surface:(h?4:3)*Math.PI*a*a,open:c*Math.PI*a*a,escape:h?[c/4]:[c/2,0]}}default:{const a=e===\"corridor\"?.3:1,h=r*l*a,f=h;return{kind:\"box\",lx:r,ly:h,lz:f,r:0,volume:r*h*f,surface:2*(r*h+r*f+h*f),open:c*r*h,escape:[0,0,0,0,0,c]}}}}function Bt(e,t){const n=Math.min(e.open,e.surface);return(T(t,0,1)*(e.surface-n)+n)/e.surface}function Dt(e,t,n,s=0){const r=T(n,0,.999999),l=-t*Math.log(1-r)+4*s*e;return l>0?.161*e/l:1/0}function Ft(e,t,n){return e>0&&t>0&&n>0?_/Q*Math.sqrt(e/(t*n)):0}const lt=(e,t)=>Math.hypot(e[0]-t[0],e[1]-t[1],e[2]-t[2]);function De(e,t,n,s){const r=T(t,.05,.95);switch(e.kind){case\"box\":return[r*e.lx,(.5+.3*n)*e.ly,(.5+.3*s)*e.lz];case\"cylinder\":case\"tube\":return[r*e.lx,.5*n*e.r,.5*s*e.r];case\"sphere\":return[(2*r-1)*.6*e.r,.3*n*e.r,.3*s*e.r];case\"dome\":return[(2*r-1)*.6*e.r,.3*n*e.r,(.35+.15*s)*e.r]}}function jt(e,t){return t.space?{mic:De(e,.2,.1,-.4),src:De(e,.2+.75*T(t.src,0,1),-.2,-.4)}:{src:De(e,t.src,.4,-.3),mic:De(e,t.mic,-.35,.25)}}function Qe(e){let t=e|0;return t=Math.imul(t^t>>>16,2146121005),t=Math.imul(t^t>>>15,2221713035),(t^t>>>16)>>>0}function ze(e,t,n){return Qe(e^Qe(Math.imul(t,2654435769)^Qe(n+1663821227)))/4294967296}function Vt(e,t,n,s,r,l,c,a){a.t=1/0;const h=(u,p,v,z,b)=>{u>1e-12&&u<a.t&&(a.t=u,a.s=p,a.nx=v,a.ny=z,a.nz=b)};if(e.kind===\"box\"){r>0?h((e.lx-t)/r,1,-1,0,0):r<0&&h(-t/r,0,1,0,0),l>0?h((e.ly-n)/l,3,0,-1,0):l<0&&h(-n/l,2,0,1,0),c>0?h((e.lz-s)/c,5,0,0,-1):c<0&&h(-s/c,4,0,0,1);return}if(e.kind===\"cylinder\"||e.kind===\"tube\"){const u=l*l+c*c;if(u>1e-15){const p=n*l+s*c,v=n*n+s*s-e.r*e.r,z=p*p-u*v;if(z>=0){const b=(-p+Math.sqrt(z))/u,H=n+b*l,k=s+b*c;h(b,0,0,-H/e.r,-k/e.r)}}r>0?h((e.lx-t)/r,2,-1,0,0):r<0&&h(-t/r,1,1,0,0);return}const f=t*r+n*l+s*c,L=t*t+n*n+s*s-e.r*e.r,g=f*f-L;if(g>=0){const u=-f+Math.sqrt(g);h(u,0,-(t+u*r)/e.r,-(n+u*l)/e.r,-(s+u*c)/e.r)}e.kind===\"dome\"&&c<0&&h(-s/c,1,0,0,1)}function Wt(e,t,n,s,r,l){const c=[],a=e.kind===\"box\"?Ze:0,h=e.escape[5]??0,f=(g,u,p)=>g%2===0?g*p+u:(g+1)*p-u,L=1-T(r,0,1);for(let g=-a;g<=a;g++)for(let u=-a;u<=a;u++)for(let p=-a;p<=a;p++){const v=Math.abs(g)+Math.abs(u)+Math.abs(p);if(v>a)continue;const z=[f(g,t[0],e.lx),f(u,t[1],e.ly),f(p,t[2],e.lz)],b=Math.max(lt(z,n),.001),H=p>0?Math.ceil(p/2):Math.floor(-p/2),k=Re.map((O,Y)=>{const K=((1-T(s[Y]??0,0,1))*L)**v*(1-h)**H,me=l?Math.exp(-(l[Y]??0)*b/2):1;return Math.sqrt(K)*me/b});c.push({delay:b/_,gains:k,order:v})}return c.sort((g,u)=>g.delay-u.delay)}function Ut(e,t,n,s,r,l){const c=T(Math.floor(l.rays??nt),1,nt),a=Math.max(1,Math.ceil(l.seconds/Pe)),h=Array.from({length:te},()=>new Float64Array(a)),f=l.detector??Math.max(.001,.2*Math.cbrt(e.volume)),L=4*Math.PI/(4/3*Math.PI*f**3),g=new Array(te).fill(0),u=new Float64Array(te),p=Re.map((J,$)=>1-T(s[$]??0,0,1)),v=l.air??null,z=T(r,0,1),b={t:0,nx:0,ny:0,nz:0,s:0},H=1e-7*Math.max(e.lx,e.ly,e.lz),k=1e-6/c,[O,Y,K]=n;let me=1/0,Fe=0;for(let J=0;J<c;J++){const $=2*ze(l.seed,J,0)-1,ae=Q*ze(l.seed,J,1),de=Math.sqrt(Math.max(0,1-$*$));let fe=de*Math.cos(ae),ie=de*Math.sin(ae),q=$,ne=t[0],ve=t[1],we=t[2];u.fill(1/c);let ke=0,_e=!0,Me=0,pe=!0,be=2;for(;Me<st;){if(Fe++,Vt(e,ne,ve,we,fe,ie,q,b),!Number.isFinite(b.t)){pe=!1;break}const E=b.t;if(!(_e&&Me<=l.excludeSpecular)){const w=O-ne,X=Y-ve,ge=K-we,U=w*fe+X*ie+ge*q,i=w*w+X*X+ge*ge-U*U;if(i<f*f){const y=Math.sqrt(f*f-i),x=Math.max(0,U-y),N=Math.min(E,U+y);if(N>x){const M=Math.floor((ke+(x+N)/2)/_/Pe);if(M<a)for(let P=0;P<te;P++){const G=h[P];G&&(G[M]=(G[M]??0)+L*(u[P]??0)*(N-x))}}}}if(ke+=E,v)for(let w=0;w<te;w++)u[w]=(u[w]??0)*Math.exp(-(v[w]??0)*E);if(ke/_>l.seconds){pe=!1;break}ne+=E*fe,ve+=E*ie,we+=E*q;const He=e.escape[b.s]??0;let ye=0;for(let w=0;w<te;w++){const X=(u[w]??0)*(p[w]??1)*(1-He);u[w]=X,ye=Math.max(ye,X)}if(Me++,ye<k){pe=!1;break}if(ze(l.seed,J,be++)<z){const w=2*ze(l.seed,J,be++)-1,X=Q*ze(l.seed,J,be++),ge=Math.sqrt(Math.max(0,1-w*w));let U=b.nx+ge*Math.cos(X),i=b.ny+ge*Math.sin(X),y=b.nz+w;const x=Math.hypot(U,i,y);x<1e-9?(U=b.nx,i=b.ny,y=b.nz):(U/=x,i/=x,y/=x),fe=U,ie=i,q=y,_e=!1}else{const w=fe*b.nx+ie*b.ny+q*b.nz;fe-=2*w*b.nx,ie-=2*w*b.ny,q-=2*w*b.nz}ne+=H*b.nx,ve+=H*b.ny,we+=H*b.nz}if(pe&&Me>=st){for(let E=0;E<te;E++)g[E]=(g[E]??0)+(u[E]??0);me=Math.min(me,ke/_)}}return{hist:h,remaining:g,cut:me,work:Fe}}function Ye(e,t){let n=1;for(let c=2;c<=e;c++)n*=c;let s=(t/2)**e/n,r=s;const l=-(t*t)/4;for(let c=1;c<80&&(s*=l/(c*(c+e)),r+=s,!(Math.abs(s)<1e-16*Math.abs(r)&&c>t));c++);return r}function Ke(e,t){let n=1;for(let c=3;c<=2*e+1;c+=2)n*=c;let s=t**e/n,r=s;const l=-(t*t)/2;for(let c=1;c<80&&(s*=l/(c*(2*e+2*c+1)),r+=s,!(Math.abs(s)<1e-16*Math.abs(r)&&c>t));c++);return r}function Zt(e,t){let n=1;if(e===0)return n;let s=t;for(let r=1;r<e;r++){const l=((2*r+1)*t*s-r*n)/(r+1);n=s,s=l}return s}const Xt=[[0,3.8317,7.0156,10.1735,13.3237],[1.8412,5.3314,8.5363,11.706],[3.0542,6.7061,9.9695],[4.2012,8.0152,11.3459],[5.3176,9.2824],[6.4156,10.5199],[7.5013],[8.5778]],Gt=[[4.4934,7.7253,10.9041],[2.0816,5.9404,9.2058],[3.3421,7.2899,10.6139],[4.5141,8.5838],[5.6467,9.8404],[6.7565],[7.8511],[8.9348]];function Qt(e,t,n,s){const r=[];let l=0,c;if(e.kind===\"box\"){c=(Ae+1)*_/(2*Math.max(e.lx,e.ly,e.lz));for(let a=0;a<=Ae;a++)for(let h=0;h<=Ae;h++)for(let f=0;f<=Ae;f++){if(l++,a===0&&h===0&&f===0)continue;const L=_/2*Math.sqrt((a/e.lx)**2+(h/e.ly)**2+(f/e.lz)**2);if(L>=s)continue;const g=p=>Math.cos(a*Math.PI*p[0]/e.lx)*Math.cos(h*Math.PI*p[1]/e.ly)*Math.cos(f*Math.PI*p[2]/e.lz),u=(a===0?1:.5)*(h===0?1:.5)*(f===0?1:.5);r.push({f:L,coupling:g(t)*g(n)/u})}}else if(e.kind===\"cylinder\"||e.kind===\"tube\"){const a=e.kind===\"tube\";c=Math.min(8.5*_/(Q*e.r),(Ae+1)*_/(2*e.lx));const h=Math.hypot(t[1],t[2]),f=Math.hypot(n[1],n[2]),L=Math.atan2(t[2],t[1])-Math.atan2(n[2],n[1]);Xt.forEach((g,u)=>{for(const p of g)for(let v=0;v<=Ae;v++){if(l++,a&&v===0||!a&&p===0&&v===0)continue;const z=_/Q*Math.sqrt((p/e.r)**2+(v*Math.PI/e.lx)**2);if(z>=s)continue;const b=Y=>a?Math.sin(v*Math.PI*Y/e.lx):Math.cos(v*Math.PI*Y/e.lx),k=(p===0?1:(1-u*u/(p*p))*Ye(u,p)**2)*(u>0?.5:1)*(a||v>0?.5:1),O=Ye(u,p*h/e.r)*Ye(u,p*f/e.r)*Math.cos(u*L)*b(t[0])*b(n[0]);k>1e-12&&r.push({f:z,coupling:O/k})}})}else{c=7.8*_/(Q*e.r);const a=Math.hypot(t[0],t[1],t[2]),h=Math.hypot(n[0],n[1],n[2]),f=a>0&&h>0?T((t[0]*n[0]+t[1]*n[1]+t[2]*n[2])/(a*h),-1,1):1;Gt.forEach((L,g)=>{for(const u of L){l+=1+Be;const p=_*u/(Q*e.r);if(p>=s)continue;const v=u/e.r;let z=0;for(let H=0;H<Be;H++){const k=(H+.5)/Be*e.r;z+=Ke(g,v*k)**2*k*k}z*=3*(e.r/Be)/e.r**3;const b=(2*g+1)*Ke(g,v*a)*Ke(g,v*h)*Zt(g,f);z>1e-12&&r.push({f:p,coupling:b/z})}})}return r.sort((a,h)=>a.f-h.f),{list:r,limit:c,work:l}}function Yt(e,t,n){const s=Q*t/n,r=Math.sin(s)/(2*Math.SQRT2),l=1+r,c=r/l,a=-r/l,h=-2*Math.cos(s)/l,f=(1-r)/l;let L=0,g=0,u=0,p=0;for(let v=0;v<e.length;v++){const z=e[v]??0,b=c*z+a*g-h*u-f*p;g=L,L=z,p=u,u=b,e[v]=b}}function Kt(e){return _t.get(e.material)??(e.space?ct:it)}const Jt=e=>T(Math.round(Math.log2(Math.max(e,1)/63)),0,te-1);function $t(e,t,n,s){const r=T(Te(t,48e3),8e3,192e3),l=T(Te(n,Nt),.001,ot),c=Kt(e),a=Ot(e.shape,e.size,e.ratio,e.space?0:e.hole),h=e.space?Ht:null,{src:f,mic:L}=jt(a,e),g=i=>h?h[i]??0:0,u=Re.map((i,y)=>Dt(a.volume,a.surface,Bt(a,Math.max(c.alpha[y]??0,Tt)),g(y))),p=((u[3]??1)+(u[4]??1))/2,v=2e3*Math.sqrt(p/a.volume),z=.45*r,b=lt(f,L)/_,H=T(b+1.1*Math.max(...u)+.02,.002,l),k=Math.max(1,Math.round(H*r));let O=0;const Y=Qt(a,f,L,Math.min(v,z));O+=Y.work;const K=Y.list.slice(0,rt).map(i=>({f:i.f,coupling:i.coupling,delta:6.9/(u[Jt(i.f)]??1)})),me=K[K.length-1],Fe=Math.min(v,Y.limit,K.length>=rt&&me?me.f:1/0);if(a.open>0&&a.kind!==\"tube\"){const i=Math.sqrt(a.open/Math.PI),y=Ft(a.open,a.volume,Rt+1.7*i);y>0&&y<z&&K.push({f:y,coupling:1,delta:Math.PI*y/Pt})}const J=i=>T(Math.log2(i/Fe)+.5,0,1),$=Ut(a,f,L,c.alpha,c.scatter,{seconds:H,seed:s,excludeSpecular:a.kind===\"box\"?Ze:0,air:h});O+=$.work;const ae=$.hist[0]?.length??1,de=Number.isFinite($.cut)?Math.max(1,Math.floor(.8*$.cut/Pe)):ae,fe=$.hist.map((i,y)=>{const x=new Float64Array(ae);for(let N=0;N<ae;N++)x[N]=((i[N-1]??0)+(i[N]??0)+(i[N+1]??0))/3;if(de<ae){let N=0,M=0;for(let D=Math.max(0,de-10);D<de;D++)N+=x[D]??0,M++;const P=M>0?N/M:0,G=13.8*Pe/(u[y]??1);for(let D=de;D<ae;D++)x[D]=P*Math.exp(-G*(D-de))}return x});O+=2*ae*te;const ie=Wt(a,f,L,c.alpha,c.scatter,h);O+=(2*Ze+1)**3;const q=new Float64Array(k),ne=new Float64Array(k),ve=r*Pe;for(let i=0;i<te;i++){const y=Re[i]??1e3;if(y*Math.SQRT2>z)continue;const x=J(y);if(x<=0)continue;const N=fe[i];for(let M=0;M<k;M++){const P=(M+.5)/ve-.5,G=Math.max(0,Math.floor(P)),D=T(P-G,0,1),Ee=N?.[G]??0,Ie=Ee*(1-D)+(N?.[G+1]??Ee)*D;ne[M]=Math.sqrt(Math.max(0,Ie)/ve)*qt*(2*ze(s^1540483477,i+1,M)-1)}for(const M of ie){const P=Math.round(M.delay*r);P<k&&(ne[P]=(ne[P]??0)+(M.gains[i]??0))}Yt(ne,y,r);for(let M=0;M<k;M++)q[M]=(q[M]??0)+x*(ne[M]??0);O+=3*k+ie.length}let we=0;for(const i of q)we+=i*i;O+=k;const ke=K.map(i=>4*Math.PI*_*_*i.coupling*(1-J(i.f))/(r*a.volume*Q*i.f)),_e=K.map((i,y)=>(ke[y]??0)**2*r/(4*i.delta)),Me=we+_e.reduce((i,y)=>i+y,0);K.forEach((i,y)=>{let x=ke[y]??0;const N=_e[y]??0;if(N>at*Me&&N>0&&(x*=Math.sqrt(at*Me/N)),x===0||!Number.isFinite(x))return;const M=Math.exp(-i.delta/r),P=Q*i.f/r,G=M*Math.cos(P),D=M*Math.sin(P);let Ee=1,Ie=0;for(let je=0;je<k;je++){q[je]=(q[je]??0)+x*Ie;const sn=Ee*G-Ie*D;Ie=Ee*D+Ie*G,Ee=sn}O+=k});let pe=0;for(const i of q)pe+=i;pe/=k;let be=0;for(let i=0;i<k;i++){const y=(q[i]??0)-pe;q[i]=y,be=Math.max(be,Math.abs(y))}let E=k;if(be>0){const i=be*.001;for(;E>1&&Math.abs(q[E-1]??0)<i;)E--}const He=Math.min(Math.round(.005*r),Math.floor(E/4));for(let i=0;i<He;i++){const y=E-He+i;q[y]=(q[y]??0)*(.5+.5*Math.cos(Math.PI*(i+1)/He))}let ye=0;for(let i=0;i<E;i++)ye+=(q[i]??0)**2;O+=4*k;const w=new Float32Array(E),X={work:O,decay:u,schroeder:v};if(!(ye>0)||!Number.isFinite(ye))return{data:w,ok:!1,...X};const ge=1/Math.sqrt(ye);let U=!0;for(let i=0;i<E;i++){const y=(q[i]??0)*ge;Number.isFinite(y)||(U=!1),w[i]=y}return{data:U?w:new Float32Array(E),ok:U,...X,work:O+E}}function en(e,t,n,s){try{const r=$t(e,t,n,s);return{data:r.data,ok:r.ok}}catch{return{data:new Float32Array(1),ok:!1}}}new Set(It.filter(e=>e!==\"none\")),new Set(xt),new Set(Ct),new Set(Lt);function tn(e){if(typeof e!=\"object\"||e===null)return!1;const t=e;return typeof t.space==\"boolean\"&&typeof t.shape==\"string\"&&typeof t.material==\"string\"&&[\"size\",\"ratio\",\"hole\",\"src\",\"mic\"].every(n=>typeof t[n]==\"number\"&&Number.isFinite(t[n]))}function nn(e){e.addEventListener(\"message\",t=>{const n=t.data;if(typeof n!=\"object\"||n===null||typeof n.id!=\"number\"||typeof n.sampleRate!=\"number\"||typeof n.seconds!=\"number\"||typeof n.seed!=\"number\"||!tn(n.params))return;const s=en(n.params,n.sampleRate,Math.min(n.seconds,ot),n.seed);e.postMessage({id:n.id,ok:s.ok,data:s.data},{transfer:[s.data.buffer]})})}nn(self)})();\n"), { type: "module" });
      e.addEventListener("message", (t) => {
        this.#v(t.data);
      }), e.addEventListener("error", (t) => {
        t.preventDefault(), this.#u();
      }), this.#n = e;
    } catch {
      this.#n = null;
    }
    return this.#n;
  }
  #v(e) {
    if (!ah(e)) return;
    const t = this.#c.get(e.id);
    t && (this.#c.delete(e.id), t.resolve({ data: new Float32Array(e.data), ok: e.ok }));
  }
  /** A refused or crashed worker: its jobs and all later ones run on the main thread. */
  #u() {
    this.#n?.terminate(), this.#n = null;
    const e = [...this.#c.values()];
    this.#c.clear();
    for (const t of e) Xr(t, this.#r);
  }
}
const Yr = new Set(ri), lh = new Set(ii), uh = new Set(oi), hh = new Set(ai), qn = (n) => lh.has(n), fh = new Set(ci), dh = new Set(li), ph = new Set(ui), mh = 256, gh = 64, Kr = 40, ks = 40, Qr = 12, Zr = 10, Jr = [100, 2e3], Ms = 8, bh = 0.06, eo = 4, vh = /* @__PURE__ */ new Map([["ooh", "oo"]]), to = Math.PI / 180, yh = 8, wh = 4, kh = 0.06, Mh = /* @__PURE__ */ new Map([
  ["short", 1],
  ["medium", 2],
  ["long", 4]
]), xh = 32, Eh = 3, Sh = 8, Ah = 8, Th = 2, no = 0.02, S = (n, e, t) => Math.min(t, Math.max(e, n)), P = (n, e) => typeof n == "number" && Number.isFinite(n) ? n : e, Me = (n) => typeof n == "number" && Number.isFinite(n) ? n : void 0, _n = (n) => typeof n.envcurve == "string" ? n.envcurve : "lin", Rh = (n) => Math.floor(S(n, 0, 1) * 2147483646) + 1;
function Yi(n) {
  return n.beat > 0 || n.cents !== 0 || n.phase > 0 || n.harmonics;
}
function Nh(n) {
  return Yi(n) || n.icorr < 1 || n.dichotic > 0;
}
function dt(n, e) {
  return S(n.density ?? e, 0.1, 200);
}
function Lt(n) {
  return Math.floor((n() + 1) / 2 * 2147483646) + 1;
}
function Ki(n, e, t) {
  const s = new Float32Array(n.length);
  for (let r = 0; r < n.length; r++) s[r] = e + (t - e) * (n[r] ?? 0);
  return s;
}
function qt(n, e, t, s, r) {
  n.setValueCurveAtTime(Ki(t, s, r), e.t, e.span);
}
function so(n, e, t, s, r) {
  n.setValueAtTime(1e-4, e), n.linearRampToValueAtTime(Math.max(t, 2e-4), e + s), n.exponentialRampToValueAtTime(1e-4, e + s + r);
}
function Ih(n, e) {
  let t = 0;
  for (const s of n) {
    const r = Wn.get(s);
    r && r.kind !== "approximant" && (t += r.dur);
  }
  return Math.max(0, Math.min(t, bh, e));
}
class ur {
  constructor(e, t, s, r) {
    this.ctx = e, this.input = t, this.spectralReady = s, this.gateReady = r, this.renders = new ch(e.sampleRate);
  }
  voices = [];
  unknownSounds = /* @__PURE__ */ new Set();
  beds = /* @__PURE__ */ new Map();
  jitters = /* @__PURE__ */ new Map();
  waves = /* @__PURE__ */ new Map();
  glottals = /* @__PURE__ */ new Map();
  splits = /* @__PURE__ */ new Map();
  isoWave;
  curves = /* @__PURE__ */ new Map();
  reverbs = /* @__PURE__ */ new Map();
  delays = /* @__PURE__ */ new Map();
  lines = /* @__PURE__ */ new Map();
  earlies = /* @__PURE__ */ new Map();
  positions = /* @__PURE__ */ new Map();
  periodic = /* @__PURE__ */ new Map();
  spectralBuses = /* @__PURE__ */ new Map();
  cosWave;
  firKernels = /* @__PURE__ */ new Map();
  bodies = /* @__PURE__ */ new Map();
  cabs = /* @__PURE__ */ new Map();
  cabBuses = /* @__PURE__ */ new Map();
  compBuses = /* @__PURE__ */ new Map();
  curveTables = /* @__PURE__ */ new Map();
  shortLeads = 0;
  /** Host-supplied samples (docs/samples.md Part 4). */
  library;
  pendingSkips = 0;
  sampleBuffers = /* @__PURE__ */ new WeakMap();
  /** Rendered acoustic responses (docs/acoustic_rendering.md). */
  renders;
  acousticBuffers = /* @__PURE__ */ new WeakMap();
  /** Must be called from a user gesture. */
  static async create(e = new AudioContext({ latencyHint: "interactive" })) {
    await e.resume();
    const t = URL.createObjectURL(new Blob([ku], { type: "text/javascript" }));
    try {
      await e.audioWorklet.addModule(t);
    } finally {
      URL.revokeObjectURL(t);
    }
    const s = URL.createObjectURL(new Blob([Mu], { type: "text/javascript" }));
    let r = !0;
    try {
      await e.audioWorklet.addModule(s);
    } catch {
      r = !1;
    } finally {
      URL.revokeObjectURL(s);
    }
    const o = URL.createObjectURL(new Blob([xu], { type: "text/javascript" }));
    let i = !0;
    try {
      await e.audioWorklet.addModule(o);
    } catch {
      i = !1;
    } finally {
      URL.revokeObjectURL(o);
    }
    const a = new AudioWorkletNode(e, "tartlet-safety", {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [2]
    }), c = e.createDynamicsCompressor();
    c.threshold.value = -14, c.ratio.value = 3, c.attack.value = 5e-3, c.release.value = 0.2;
    const l = e.createGain();
    return l.gain.value = 0.7, l.connect(c).connect(a).connect(e.destination), new ur(e, l, r, i);
  }
  get unknown() {
    return this.unknownSounds;
  }
  /** Voices whose latency compensation was cut short by the cap or a late event (TS-85). */
  get shortenedLeads() {
    return this.shortLeads;
  }
  /** Sets the decoded samples this engine plays; names in it win over kit sounds (TS-91). */
  setLibrary(e) {
    this.library = e;
  }
  /** The engine's current sample library, if any. */
  getLibrary() {
    return this.library;
  }
  async decodeWithContext(e) {
    if (typeof this.ctx.decodeAudioData != "function") return null;
    try {
      const t = await this.ctx.decodeAudioData(e.slice(0)), s = Math.min(2, Math.max(1, t.numberOfChannels)), r = Array.from({ length: s }, (o, i) => new Float32Array(t.getChannelData(i)));
      return { sampleRate: t.sampleRate, channels: r };
    } catch {
      return null;
    }
  }
  /**
   * Decodes, resamples to the engine's sample rate, and retunes raw clip bytes, registering the
   * calibrated clip on this engine's sample library under `name`.
   */
  async importClipBytes(e, t, s, r = {}) {
    const o = this.library ?? new Sn();
    return this.library = o, Js(e, t, s, {
      targetSampleRate: this.ctx.sampleRate,
      decodeAudio: (i) => this.decodeWithContext(i),
      ...r,
      library: o
    });
  }
  /**
   * Imports an audio clip from `url` (WAV or any format supported by the AudioContext), resamples
   * it to the engine's sample rate and retunes it for calibrated musical use, and registers it
   * under `name` on this engine's sample library.
   */
  async importClip(e, t, s = {}) {
    const r = this.library ?? new Sn();
    return this.library = r, si(e, t, {
      targetSampleRate: this.ctx.sampleRate,
      decodeAudio: (o) => this.decodeWithContext(o),
      ...s,
      library: r
    });
  }
  /** Events skipped because their sample was still loading. */
  get skippedSamples() {
    return this.pendingSkips;
  }
  /** Notes that used a nearby or generated response while their acoustic render was not ready. */
  get renderSubstitutions() {
    return this.renders.substitutions;
  }
  /** Acoustic renders that failed or produced non-finite samples. */
  get failedRenders() {
    return this.renders.failures;
  }
  play(e, t, s) {
    const r = this.ctx, o = r.currentTime, i = t + S(P(e.nudge, 0), -0.05, 0.25);
    if (!Number.isFinite(i) || i < o - 0.05) return;
    const a = Vr(e), c = js(e.spectral) > 0 && S(P(e.ssend, 0), 0, 1) === 0 && this.spectralReady, l = (a ? ru(a.taps) : 0) / r.sampleRate + (c ? Ws / r.sampleRate : 0), h = Math.min(l, kh, Math.max(0, i - o));
    l > h + 1e-4 && this.shortLeads++;
    const u = Math.max(i - h, o), f = Math.max(0, P(s, 0)) * S(P(e.legato, 1), 0.01, 8), d = S(P(e.velocity, 1), 0, 1), m = S(P(e.gain, 1), 0, 1.5) * d ** S(P(e.velcurve, 1), 0.25, 4);
    if (m <= 0) return;
    const w = e.note, v = w?.kind === "midi" ? P(w.value, NaN) : NaN, E = Me(e.freq), y = this.library, g = typeof e.s != "string" && Number.isFinite(v) ? y?.gmName(Math.round(v)) : void 0, p = typeof e.s == "string" ? e.s : g ?? (Number.isFinite(v) || E !== void 0 ? "triangle" : void 0);
    if (p === void 0) return;
    if (y?.isPending(p) === !0) {
      this.pendingSkips++;
      return;
    }
    const k = y?.get(p);
    let A = p;
    if (!k) {
      const ve = Er(p);
      if (ve.status === "missing") {
        this.unknownSounds.add(p);
        return;
      }
      A = ve.status === "fallback" ? ve.to : p;
    }
    const O = k === void 0, T = O && Yr.has(A), C = O && qn(A), _ = O && hh.has(A), b = O && fh.has(A), M = O && dh.has(A), I = O && ph.has(A);
    if (O && !T && !C && !_ && !b && !M && !I && !uh.has(A)) {
      this.unknownSounds.add(p);
      return;
    }
    const N = C ? S(P(e.dichotic, 0), 0, Jr[1]) : 0, L = {
      beat: T ? S(P(e.binaural, 0), 0, Kr) + S(P(e.irate, 0), 0, Zr) : 0,
      cents: T ? S(P(e.earsh, 0), -100, 100) : 0,
      phase: T ? S(P(e.iphase, 0), 0, 180) : 0,
      harmonics: T && e.earsplit === "harmonics",
      icorr: C ? S(P(e.icorr, 1), 0, 1) : 1,
      dichotic: N > 0 ? Math.max(N, Jr[0]) : 0,
      dichoticq: S(P(e.dichoticq, 10), 1, 50)
    }, B = Nh(L), W = this.bus(e, u, B), H = b || I, ie = S(P(e.attack, _ ? 0.03 : H ? 0.3 : 5e-3), 1e-3, 5), ue = S(P(e.release, _ ? 0.12 : H ? 0.6 : 0.08), 0.01, 8), se = Me(e.mono), me = se === void 0 ? void 0 : String(S(Math.round(se), 0, 64)), Y = me === void 0 ? void 0 : this.lines.get(me);
    Y && Y.voice.end > u && (Y.voice.cut?.(u), Y.voice.end = Math.min(Y.voice.end, u + 0.03));
    const Se = S(P(e.glide, 0), 0, 5), D = k?.kind === "note" && Number.isFinite(v) ? 440 * 2 ** ((v - 69) / 12) : NaN, G = Number.isFinite(D) && Y !== void 0 && Number.isFinite(Y.freq) && Se > 0 ? { from: Y.freq, time: Se } : void 0, U = T || C || _, q = U ? E !== void 0 ? S(E, 1, 2e4) : 440 * 2 ** (((Number.isFinite(v) ? v : 57) - 69) / 12) : NaN, x = U ? this.formantPlan(e, A, _, u, f, Y) : void 0, R = this.effects(e, u, u + Math.max(f, ie), ue, W, x, q), $ = r.createGain();
    $.connect(R.input);
    const z = {
      a: ie,
      d: S(P(e.decay, 0.05), 1e-3, 5),
      s: S(P(e.sustain, 1), 0, 1),
      r: ue
    }, j = Me(e.grain), ee = S(Math.abs(P(e.speed, 1)), 0.125, 8);
    let K;
    if (k)
      K = this.sampleVoice(k, e, z, v, d, G, u, f, m, $);
    else if ((T || C) && j !== void 0 && j > 0)
      K = this.granular(A, e, z, q, u, f, m, $);
    else if (U) {
      const ve = (T || _) && Y !== void 0 && Number.isFinite(Y.freq) && Se > 0 ? Y.freq : void 0, We = ve === void 0 ? void 0 : { from: ve, time: Se };
      K = _ ? this.vocal(A, e, z, q, We, u, f, m, $, W, x) : this.synth(A, e, z, q, L, We, u, f, m, $);
    } else if (b)
      K = this.ambience(A, e, z, u, f, m, $);
    else if (I) {
      const ve = E ?? (Number.isFinite(v) ? 440 * 2 ** ((v - 69) / 12) : void 0);
      K = this.creature(A, e, z, ve, u, f, m, $);
    } else M ? K = this.foley(A, e, u, m, ee, $) : K = this.drum(A, u, m, ee, $);
    if (!K) return;
    const $e = this.voice(
      [...K.sources, ...R.lfos],
      u,
      K.end,
      $,
      K.starts,
      (K.cost ?? K.sources.length) + R.lfos.length + R.cost
    );
    this.admit($e, o), me !== void 0 && this.lines.set(me, {
      voice: $e,
      freq: T || _ ? q : D,
      ...x ? { vowel: x.vowel, bank: x.last } : void 0
    });
  }
  /**
   * The routing shared by one-shot and held voices: the node a voice feeds, already connected
   * through placement, ear stage, cabinet and compressor to the master bus, with its sends.
   */
  bus(e, t, s) {
    const r = this.ctx.createGain(), o = typeof e.cab == "string" && lr.has(e.cab) ? e.cab : void 0, i = S(Math.round(P(e.orbit, 0)), 0, 15), a = Me(e.comp), c = a !== void 0 && a < 0 ? this.compBus(i, e, t) : this.input, l = this.earStage(e, o ? this.cabBus(i, o, c) : c);
    return r.connect(s ? l : this.air(e, this.placer(e, l, t))), this.sends(e, r, t), r;
  }
  /**
   * Starts a held oscillator voice for live playing. It rises through attack and decay to its
   * sustain level and sounds until `noteOff`. Returns undefined for sounds that cannot be held
   * (only oscillators are). Ear mode (binaural, earsh, iphase, earsplit) is fixed at note start.
   */
  noteOn(e, t) {
    const s = this.ctx, r = s.currentTime, o = Math.max(P(t, r), r), i = e.note, a = i?.kind === "midi" ? P(i.value, NaN) : NaN, c = Number.isFinite(a) || Me(e.freq) !== void 0, l = typeof e.s == "string" ? e.s : c ? "triangle" : void 0;
    if (l === void 0) return;
    const h = Er(l);
    if (h.status === "missing") {
      this.unknownSounds.add(l);
      return;
    }
    const u = h.status === "fallback" ? h.to : l;
    if (!Yr.has(u)) return;
    const f = (q) => {
      const x = Me(q.freq);
      if (x !== void 0) return S(x, 1, 2e4);
      const R = q.note, $ = R?.kind === "midi" ? P(R.value, 57) : 57;
      return S(440 * 2 ** (($ - 69) / 12), 1, 2e4);
    }, d = (q) => {
      const x = S(P(q.velocity, 1), 0, 1);
      return S(P(q.gain, 1), 0, 1.5) * x ** S(P(q.velcurve, 1), 0.25, 4) * 0.3;
    }, m = (q) => ({
      beat: S(P(q.binaural, 0), 0, Kr) + S(P(q.irate, 0), 0, Zr),
      k: 2 ** (S(P(q.earsh, 0), -100, 100) / 2400)
    }), w = m(e), v = S(P(e.iphase, 0), 0, 180), E = e.earsplit === "harmonics", y = w.beat > 0 || w.k !== 1 || v > 0 || E, g = S(Math.round(P(e.unison, 1)), 1, 8), p = (q) => ds(g, S(P(q.detune, 12), 0, 100)), k = (q, x, R) => {
      const { beat: $, k: z } = m(q), j = f(q), ee = y ? x === 0 ? j / z - $ / 2 : j * z + $ / 2 : j;
      return S(S(ee, 1, 2e4) * 2 ** ((p(q)[R] ?? 0) / 1200), 1, 2e4);
    }, A = {
      a: S(P(e.attack, 5e-3), 1e-3, 5),
      d: S(P(e.decay, 0.05), 1e-3, 5),
      s: S(P(e.sustain, 1), 0, 1),
      r: S(P(e.release, 0.08), 0.01, 8)
    }, O = this.bus(e, o, y), T = this.effects(e, o, o + A.a + A.d, A.r, O, void 0, f(e)), C = s.createGain();
    C.connect(T.input);
    const _ = d(e), b = yl(o, A, _);
    C.gain.setValueAtTime(0, o);
    for (const [q, x] of b.slice(1)) C.gain.linearRampToValueAtTime(x, q);
    const M = [];
    if (y) {
      const q = s.createChannelMerger(2);
      q.connect(C);
      const x = s.createGain();
      x.connect(q, 0, 0);
      const R = s.createGain();
      if (v > 0) {
        const $ = s.createDelay(1);
        $.delayTime.value = S(v / 360 / k(e, 1, 0), 0, 1), R.connect($).connect(q, 0, 1);
      } else
        R.connect(q, 0, 1);
      M.push(x, R);
    }
    const I = this.waveFor(u, e), N = E ? this.splitPair(u, e) : void 0, L = 1 / Math.sqrt(g), B = [];
    for (let q = 0; q < (y ? 2 : 1); q++)
      for (let x = 0; x < g; x++) {
        const R = s.createOscillator(), $ = N?.[q] ?? I;
        $ ? R.setPeriodicWave($) : R.type = u, R.frequency.value = k(e, q, x);
        const z = s.createGain();
        z.gain.value = L, R.connect(z), z.connect(M[q] ?? C), B.push({ o: R, side: q, idx: x });
      }
    const W = S(P(e.penv, 0), -48, 48);
    if (W !== 0) {
      const q = S(P(e.pdecay, 0.1), 1e-3, 5);
      for (const { o: x } of B)
        x.detune.setValueAtTime(W * 100, o), x.detune.linearRampToValueAtTime(0, o + q);
    }
    const H = [], ie = S(P(e.vib, 0), 0, 30);
    if (ie > 0) {
      const q = s.createOscillator();
      q.frequency.value = ie;
      const x = s.createGain();
      x.gain.value = S(P(e.vibdepth, 0.2), 0, 12) * 100, q.connect(x);
      for (const { o: R } of B) x.connect(R.detune);
      H.push(q);
    }
    const ue = [...B.map((q) => q.o), ...H, ...T.lfos];
    for (const q of ue) q.start(o);
    const se = { ...e };
    let me = _, Y = A.s, Se, D = !1;
    const G = (q) => Se !== void 0 && q >= Se ? me * Y : wl(o, q, A, _), U = {
      end: 1 / 0,
      cost: ue.length + T.cost,
      held: !0,
      stop: () => {
        for (const q of ue) ro(q);
      }
    };
    return this.admit(U, r), {
      update: (q, x) => {
        if (D) return;
        const R = Math.max(P(x, s.currentTime), s.currentTime);
        for (const [j, ee] of Object.entries(q))
          ee === void 0 ? Reflect.deleteProperty(se, j) : se[j] = ee;
        if (["freq", "note", "detune", "binaural", "irate", "earsh"].some((j) => j in q))
          for (const j of B) _r(j.o.frequency, k(se, j.side, j.idx), R, no);
        ["gain", "velocity", "velcurve", "sustain"].some((j) => j in q) && (me = d(se), Y = S(P(se.sustain, 1), 0, 1), Se = R, _r(C.gain, me * Y, R, no));
      },
      noteOff: (q) => {
        if (D) return;
        D = !0;
        const x = Math.max(P(q, s.currentTime), s.currentTime), R = C.gain;
        typeof R.cancelAndHoldAtTime == "function" ? R.cancelAndHoldAtTime(x) : (R.cancelScheduledValues(x), R.setValueAtTime(G(x), x)), R.linearRampToValueAtTime(0, x + A.r);
        const $ = x + A.r + 0.02;
        for (const z of ue)
          try {
            z.stop($);
          } catch {
          }
        U.end = $;
      }
    };
  }
  stopAll() {
    for (const t of this.voices.splice(0)) t.stop();
    this.lines.clear(), this.positions.clear();
    const e = this.ctx.currentTime;
    for (const t of this.delays.values())
      t.feedback.gain.cancelScheduledValues(e), t.feedback.gain.setValueAtTime(0, e);
    for (const t of this.spectralBuses.values()) {
      const s = t.parameters.get("mode");
      s?.cancelScheduledValues(e), s?.setValueAtTime(0, e);
    }
  }
  /** Starts the sources and wraps them as one voice that can be stopped or faded out. */
  voice(e, t, s, r, o, i) {
    for (const a of e) {
      const c = o?.get(a), l = c?.[0] ?? t, h = c?.[1] ?? 0, u = c?.[2];
      h > 0 && a instanceof AudioBufferSourceNode ? a.start(l, h) : a.start(l), a.stop(u !== void 0 ? Math.max(u, l + 5e-3) : Math.max(s, l + 0.01));
    }
    return {
      end: s,
      cost: i ?? e.length,
      stop: () => {
        for (const a of e) ro(a);
      },
      cut: (a) => {
        r.gain.setValueAtTime(1, a), r.gain.linearRampToValueAtTime(0, a + 0.01);
        for (const c of e)
          try {
            c.stop(a + 0.02);
          } catch {
          }
      }
    };
  }
  admit(e, t) {
    for (let r = this.voices.length - 1; r >= 0; r--) (this.voices[r]?.end ?? 0) < t && this.voices.splice(r, 1);
    this.voices.push(e);
    let s = this.voices.reduce((r, o) => r + o.cost, 0);
    for (; s > gh; ) {
      const r = this.voices.findIndex((i) => i.held !== !0);
      if (r < 0 || r >= this.voices.length - 1) break;
      const [o] = this.voices.splice(r, 1);
      if (!o) break;
      o.stop(), s -= o.cost;
    }
  }
  /**
   * The node a voice feeds, already connected to `out`. Any of azimuth, elevation or
   * distance selects HRTF placement; otherwise a stereo panner reads `pan` (TS-40). A placed
   * voice glides from the position of the previous note of the same sound and orbit (TS-71).
   */
  placer(e, t, s) {
    if (!(typeof e.azimuth == "number" || typeof e.elevation == "number" || typeof e.distance == "number")) {
      const w = this.ctx.createStereoPanner();
      return w.pan.value = S(P(e.pan, 0.5), 0, 1) * 2 - 1, w.connect(t), w;
    }
    const o = this.ctx.createPanner();
    o.panningModel = "HRTF", o.distanceModel = "inverse", o.refDistance = 1, o.maxDistance = 50, o.rolloffFactor = 1;
    const i = S(P(e.azimuth, 0), -180, 180) * to, a = S(P(e.elevation, 0), -90, 90) * to, c = S(P(e.distance, 1), 0.5, 50), l = [
      Math.sin(i) * Math.cos(a) * c,
      Math.sin(a) * c,
      -Math.cos(i) * Math.cos(a) * c
    ], h = `${String(S(Math.round(P(e.orbit, 0)), 0, 15))}:${typeof e.s == "string" ? e.s : ""}`, u = this.positions.get(h), f = S(P(e.posglide, 0.05), 0, 2), d = u !== void 0 && f > 0 && s >= u.at && s - u.at < 2 ? u.pos : void 0, m = [o.positionX, o.positionY, o.positionZ];
    for (const [w, v] of m.entries()) {
      const E = l[w] ?? 0;
      if (d) {
        const y = d[w] ?? 0;
        v.value = y, v.setValueAtTime(y, s), v.linearRampToValueAtTime(E, s + f);
      } else
        v.value = E;
    }
    return this.positions.set(h, { pos: l, at: s }), o.connect(t), o;
  }
  /** Air absorption for distant placed voices (TS-70). Returns the node the dry path feeds. */
  air(e, t) {
    const s = Me(e.distance);
    if (s === void 0 || s <= 1) return t;
    const r = this.ctx.createBiquadFilter();
    return r.type = "lowpass", r.frequency.value = _l(S(s, 0.5, 50)), r.Q.value = 0.5, r.connect(t), r;
  }
  /**
   * Interaural time and level differences, per-ear filters, the band split and the ear swap,
   * after any panner (TS-62, TS-64). Returns the node a placed voice feeds; without these
   * controls it is `out` itself.
   */
  earStage(e, t) {
    const s = S(P(e.itd, 0), -ks, ks), r = S(P(e.ild, 0), -Qr, Qr), o = P(e.earswap, 0) >= 0.5, i = [Me(e.lcutoff), Me(e.rcutoff)], a = [Me(e.lhcutoff), Me(e.rhcutoff)], c = e.earsplit === "bands", l = S(P(e.splitfreq, 1e3), 100, 8e3), h = c || [...i, ...a].some((y) => y !== void 0);
    if (s === 0 && r === 0 && !o && !h) return t;
    const u = this.ctx, f = u.createChannelSplitter(2), d = u.createChannelMerger(2), m = 10 ** (r / 20), w = Math.sqrt(2 / (1 + m * m)), v = [w, w * m], E = [Math.max(0, s) / 1e3, Math.max(0, -s) / 1e3];
    for (let y = 0; y < 2; y++) {
      const g = u.createGain();
      g.gain.value = v[y] ?? 1, f.connect(g, y);
      let p = g;
      const k = (C, _, b) => {
        const M = u.createBiquadFilter();
        M.type = C, M.frequency.value = S(_, 20, 2e4), M.Q.value = b, p.connect(M), p = M;
      };
      if (c) {
        const C = y === 0 ? "lowpass" : "highpass";
        k(C, l, Math.SQRT1_2), k(C, l, Math.SQRT1_2);
      }
      const A = i[y];
      A !== void 0 && k("lowpass", A, 0.7);
      const O = a[y];
      O !== void 0 && k("highpass", O, 0.7);
      const T = E[y] ?? 0;
      if (T > 0) {
        const C = u.createDelay(ks / 1e3 + 0.01);
        C.delayTime.value = T, g.connect(C), p = C;
      }
      p.connect(d, 0, o ? 1 - y : y);
    }
    return d.connect(t), f;
  }
  /**
   * Sends to the shared reverb, early reflections and delay of the event's orbit (TS-41, TS-69,
   * TS-70). Distant placed voices send more to the reverb.
   */
  sends(e, t, s) {
    const r = S(Math.round(P(e.orbit, 0)), 0, 15), o = typeof e.space == "string" && xn.has(e.space) ? e.space : void 0, i = th(e), c = typeof e.azimuth == "number" || typeof e.elevation == "number" || typeof e.distance == "number" ? Gl(S(P(e.distance, 1), 0.5, 50)) : 0, l = S(P(e.room, 0) + c, 0, 1);
    if (l > 0) {
      const d = S(P(e.size, 0.3), 0, 1), m = this.ctx.createGain();
      m.gain.value = l, t.connect(m);
      const w = o !== void 0 || i !== null, v = w ? Me(e.spacepre) : void 0, E = w ? Me(e.spacedamp) : void 0, y = v === void 0 ? void 0 : Math.round(S(v, 0, 200) / 10), g = E === void 0 ? void 0 : Math.round(S(E, 0, 1) * 10);
      m.connect(
        i ? this.modelReverb(r, d, i, y, g) : this.reverb(r, d, o, y, g)
      );
      const p = i ? void 0 : this.early(r, d, o ?? "room");
      if (p) {
        const k = this.ctx.createGain();
        k.gain.value = l * 0.6, t.connect(k), k.connect(p);
      }
    }
    const h = S(P(e.delay, 0), 0, 1);
    if (h > 0) {
      const d = this.delayBus(r);
      d.delay.delayTime.setValueAtTime(S(P(e.delaytime, 0.25), 0.01, 2), s), d.feedback.gain.setValueAtTime(S(P(e.delayfeedback, 0.5), 0, 0.95), s);
      const m = this.ctx.createGain();
      m.gain.value = h, t.connect(m), m.connect(d.input);
    }
    const u = S(P(e.ssend, 0), 0, 1), f = ms(e);
    if (u > 0 && f.mode > 0 && this.spectralReady) {
      const d = this.spectralBus(r);
      for (const [w, v] of Object.entries(f)) d.parameters.get(w)?.setValueAtTime(v, s);
      const m = this.ctx.createGain();
      m.gain.value = u, t.connect(m), m.connect(d);
    }
  }
  reverb(e, t, s, r, o) {
    const i = Math.round(t * 10), a = `${String(e)}:${s ?? ""}:${String(i)}:${String(r ?? "")}:${String(o ?? "")}`, c = this.reverbs.get(a);
    if (c) return c;
    if (this.reverbs.size >= Ms) {
      const E = this.reverbs.values().next();
      if (!E.done) return E.value;
    }
    const l = r === void 0 ? 0 : r / 100, h = s ? Math.min(10, Ol(s, i / 10) + l) : 0.4 + i * 0.4, u = {
      ...r !== void 0 ? { predelay: l } : {},
      ...o !== void 0 ? { damping: o / 10 } : {}
    }, f = this.ctx.sampleRate, d = this.ctx.createBuffer(2, Math.max(1, Math.round(h * f)), f), m = s ? [...xn.keys()].indexOf(s) * 131 + 17 : 0;
    for (let E = 0; E < 2; E++) {
      const y = 19088743 + E * 7919 + i + m;
      s ? $l(d.getChannelData(E), f, s, y, u) : vl(d.getChannelData(E), y);
    }
    const w = this.ctx.createConvolver();
    w.buffer = d;
    const v = this.ctx.createGain();
    return v.gain.value = s ? xn.get(s)?.wet ?? 0.5 : 0.5, w.connect(v).connect(this.input), this.reverbs.set(a, w), w;
  }
  /** The reverb of a modelled space, or the matching preset until its render is ready. */
  modelReverb(e, t, s, r, o) {
    const i = this.acousticData("orbit", s);
    if (!i) return this.reverb(e, t, sh(s), r, o);
    const a = Math.round(t * 10), c = `${String(e)}:${i.key}:${String(a)}:${String(r ?? "")}:${String(o ?? "")}`, l = this.reverbs.get(c);
    if (l) return l;
    if (this.reverbs.size >= Ms) {
      const d = this.reverbs.values().next();
      if (!d.done) return d.value;
    }
    const h = rh(i.data, this.ctx.sampleRate, {
      predelay: r === void 0 ? 0 : r / 100,
      ...o !== void 0 ? { damping: o / 10 } : {},
      length: Math.min(1, 0.5 + a / 10)
    }), u = this.ctx.createConvolver();
    u.buffer = this.monoBuffer(h);
    const f = this.ctx.createGain();
    return f.gain.value = 0.5, u.connect(f).connect(this.input), this.reverbs.set(c, u), u;
  }
  /** An exact render, or else a nearby cached one; either miss counts as a substitution. */
  acousticData(e, t) {
    const s = this.renders.lookup(e, t);
    return s || (this.renders.substitutions++, this.renders.nearest(e, t));
  }
  acousticBuffer(e) {
    let t = this.acousticBuffers.get(e.data);
    return t || (t = this.monoBuffer(e.data), this.acousticBuffers.set(e.data, t)), t;
  }
  /** A rendered cavity, or the nearest generated body until it is ready. */
  cavityBuffer(e) {
    const t = this.acousticData("voice", e);
    if (t) return this.acousticBuffer(t);
    const s = nh(e);
    return this.bodyBuffer(s.body, s.size);
  }
  /** A shared early-reflection bus: delayed, filtered, panned taps (TS-70). */
  early(e, t, s) {
    const r = Math.round(t * 10), o = `${String(e)}:${s}:${String(r)}`, i = this.earlies.get(o);
    if (i) return i;
    if (this.earlies.size >= Ms) {
      const h = this.earlies.values().next();
      if (!h.done) return h.value;
    }
    const a = ql(s, r / 10, 739982445 + r);
    if (a.length === 0) return;
    const c = this.ctx, l = c.createGain();
    for (const h of a) {
      const u = c.createDelay(0.6);
      u.delayTime.value = h.delay;
      const f = c.createBiquadFilter();
      f.type = "lowpass", f.frequency.value = h.cutoff;
      const d = c.createGain();
      d.gain.value = h.gain;
      const m = c.createStereoPanner();
      m.pan.value = S(h.pan, -1, 1), l.connect(u).connect(f).connect(d).connect(m).connect(this.input);
    }
    return this.earlies.set(o, l), l;
  }
  delayBus(e) {
    const t = this.delays.get(e);
    if (t) return t;
    const s = this.ctx, r = s.createGain(), o = s.createDelay(2);
    o.delayTime.value = 0.25;
    const i = s.createGain();
    i.gain.value = 0.5;
    const a = s.createBiquadFilter();
    a.type = "lowpass", a.frequency.value = 5e3;
    const c = s.createGain();
    c.gain.value = 0.7, r.connect(o), o.connect(c).connect(this.input), o.connect(a).connect(i).connect(o);
    const l = { input: r, delay: o, feedback: i };
    return this.delays.set(e, l), l;
  }
  /** A spectral processor node; buses persist, per-voice nodes stop once their input is gone. */
  spectralNode(e, t, s) {
    return new AudioWorkletNode(this.ctx, "tartlet-spectral", {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [2],
      channelCount: 2,
      channelCountMode: "explicit",
      channelInterpretation: "speakers",
      parameterData: { ...e },
      processorOptions: { persist: t, seed: s }
    });
  }
  spectralBus(e) {
    const t = this.spectralBuses.get(e);
    if (t) return t;
    if (this.spectralBuses.size >= wh) {
      const r = this.spectralBuses.values().next();
      if (!r.done) return r.value;
    }
    const s = this.spectralNode(ms({}), !0, 1374496523 + e);
    return s.connect(this.input), this.spectralBuses.set(e, s), s;
  }
  monoBuffer(e) {
    const t = this.ctx.createBuffer(1, Math.max(1, e.length), this.ctx.sampleRate);
    return t.copyToChannel(e, 0), t;
  }
  /** A designed FIR kernel, from a small least-recently-used cache (TS-81). */
  firBuffer(e) {
    const t = `${e.design}:${String(e.taps)}:${String(e.freq)}:${String(e.width)}`, s = this.firKernels.get(t);
    if (s)
      return this.firKernels.delete(t), this.firKernels.set(t, s), s;
    const r = this.monoBuffer(su(e.design, e.freq, e.width, e.taps, this.ctx.sampleRate));
    if (this.firKernels.set(t, r), this.firKernels.size > xh) {
      const o = this.firKernels.keys().next();
      o.done || this.firKernels.delete(o.value);
    }
    return r;
  }
  /** A generated body response; sizes are quantised to quarter-octave steps (TS-82). */
  bodyBuffer(e, t) {
    const s = Math.round(Math.log2(t) * 4), r = `${e}:${String(s)}`, o = this.bodies.get(r);
    if (o) return o;
    const i = this.ctx.sampleRate, a = new Float32Array(au(e, i));
    cu(a, i, e, 2 ** (s / 4), 1013904242 + s);
    const c = this.monoBuffer(a);
    return this.bodies.set(r, c), c;
  }
  cabBuffer(e) {
    const t = this.cabs.get(e);
    if (t) return t;
    const s = this.ctx.sampleRate, r = new Float32Array(uu(e, s));
    hu(r, s, e, 528734635);
    const o = this.monoBuffer(r);
    return this.cabs.set(e, o), o;
  }
  /** A cabinet bus per orbit and cabinet, feeding the master bus (TS-83). */
  cabBus(e, t, s) {
    const r = `${String(e)}:${t}:${s === this.input ? "m" : "c"}`, o = this.cabBuses.get(r);
    if (o) return o;
    if (this.cabBuses.size >= Sh) {
      const a = this.cabBuses.values().next();
      if (!a.done) return a.value;
    }
    const i = this.ctx.createConvolver();
    return i.normalize = !1, i.buffer = this.cabBuffer(t), i.connect(s), this.cabBuses.set(r, i), i;
  }
  /** The compressor shared by an orbit; the latest onset sets its settings (TS-87). */
  compBus(e, t, s) {
    let r = this.compBuses.get(e);
    if (!r) {
      if (this.compBuses.size >= Ah) {
        const o = this.compBuses.values().next();
        if (!o.done) return o.value;
      }
      r = this.ctx.createDynamicsCompressor(), r.connect(this.input), this.compBuses.set(e, r);
    }
    return r.threshold.setValueAtTime(S(P(t.comp, -24), -60, 0), s), r.ratio.setValueAtTime(S(P(t.compratio, 4), 1, 20), s), r.knee.setValueAtTime(S(P(t.compknee, 6), 0, 40), s), r.attack.setValueAtTime(S(P(t.compattack, 3e-3), 0, 1), s), r.release.setValueAtTime(S(P(t.comprelease, 0.25), 0, 1), s), r;
  }
  /** A transfer curve table, cached per quantised drive and bias (TS-86). */
  curveFor(e, t, s) {
    const r = `${e}:${String(t)}:${String(s)}`;
    let o = this.curveTables.get(r);
    return o || (o = vu(e, t, s), this.curveTables.set(r, o)), o;
  }
  cosineWave() {
    return this.cosWave || (this.cosWave = this.ctx.createPeriodicWave(new Float32Array([0, 1]), new Float32Array([0, 0]), {
      disableNormalization: !0
    })), this.cosWave;
  }
  /**
   * Single-sideband frequency shift (TS-78): two all-pass chains give the signal and its 90°
   * companion, which are mixed with a cosine and a sine at the shift frequency.
   */
  frequencyShifter(e, t, s) {
    const r = this.ctx, o = r.createGain(), { first: i, second: a } = Bi(), c = (w) => {
      let v = o;
      for (const E of w) {
        const y = r.createIIRFilter([...E.feedforward], [...E.feedback]);
        v.connect(y), v = y;
      }
      return v;
    }, l = Math.abs(e), h = r.createOscillator();
    h.setPeriodicWave(this.cosineWave()), h.frequency.value = l;
    const u = r.createOscillator();
    u.frequency.value = l;
    const f = r.createGain();
    f.gain.value = 0, h.connect(f.gain);
    const d = r.createGain();
    d.gain.value = 0, u.connect(d.gain);
    const m = r.createGain();
    return m.gain.value = Yl(e), c(i).connect(f).connect(t), c(a).connect(d).connect(m).connect(t), s.push(h, u), o;
  }
  curve(e, t) {
    let s = this.curves.get(e);
    return s || (s = t(), this.curves.set(e, s)), s;
  }
  /**
   * The formant track of one note (TS-43, TS-45): the vowel or syllable, voice type, shift and
   * vowel glides. Returns undefined when no formant filter is wanted.
   */
  formantPlan(e, t, s, r, o, i) {
    const a = typeof e.syl == "string" ? e.syl : void 0, c = typeof e.vowel == "string" ? e.vowel : void 0, l = Me(e.talk);
    if (!(s || a !== void 0 || c !== void 0 || l !== void 0 && l > 0)) return;
    const u = s ? 1 : S(l ?? 1, 0, 1);
    if (u <= 0) return;
    const f = typeof e.voicetype == "string" ? e.voicetype.toLowerCase() : void 0, d = S(P(e.formant, 0), -12, 12), m = t === "hum", w = (L) => m ? Il(f, d) : Gi(L, f, d), v = (c !== void 0 ? er(c) : void 0) ?? vh.get(t) ?? "ah", E = a === void 0 ? null : Jn(a);
    let y = [v], g = [], p = [];
    E?.hold === !0 ? y = [i?.vowel ?? v] : E && (y = E.vowels, s && (g = E.onset, p = E.coda));
    const k = y[0] ?? v, A = y[y.length - 1] ?? v, O = s ? Ih(g, r - this.ctx.currentTime) : 0, T = r - O, C = S(P(e.vglide, 0), 0, 5), _ = [], b = g.length > 0 ? Wn.get(g[g.length - 1] ?? "")?.locus : void 0, M = i?.bank;
    b !== void 0 ? _.push({ at: T, glide: 0, bank: w(b) }, { at: r, glide: 0.06, bank: w(k) }) : M && (E?.hold === !0 || C > 0) ? _.push({ at: T, glide: 0, bank: M }, { at: r, glide: Math.max(C, 0.05), bank: w(k) }) : _.push({ at: T, glide: 0, bank: w(k) });
    const I = y.length, N = Math.max(o, 0.05);
    for (let L = 1; L < I; L++)
      _.push({ at: r + L * N / I, glide: Math.max(C, 0.06), bank: w(y[L] ?? v) });
    for (let L = 0; L < _.length - 1; L++) {
      const B = _[L], W = _[L + 1];
      B && W && (B.glide = Math.min(B.glide, Math.max(0, W.at - B.at)));
    }
    return {
      keys: _,
      talk: u,
      makeup: s ? 3 : 2,
      onset: g,
      coda: p,
      lead: O,
      vowel: A,
      last: w(A),
      scale: Nl(f)
    };
  }
  /**
   * The per-voice effects chain, built from the output backwards:
   * source → lpf (+ envelope) → hpf → shape → crush → formants → overtone → ring → tremolo → `sink`.
   */
  effects(e, t, s, r, o, i, a) {
    const c = this.ctx, l = [];
    let h = 0, u = o;
    const f = (D) => {
      D.connect(u), u = D;
    }, d = Me(e.gate);
    if (d !== void 0 && this.gateReady) {
      const D = new AudioWorkletNode(c, "tartlet-gate", {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [2],
        channelCount: 2,
        channelCountMode: "explicit",
        channelInterpretation: "speakers",
        parameterData: { threshold: S(d, -90, 0), release: S(P(e.gaterelease, 0.1), 5e-3, 1) }
      });
      f(D), h += Th;
    }
    const m = S(P(e.occlude, 0), 0, 1);
    if (m > 0) {
      const D = Dl(m), G = c.createGain();
      G.gain.value = D.gain, f(G);
      const U = c.createBiquadFilter();
      U.type = "lowpass", U.frequency.value = D.cutoff, U.Q.value = 0.5, f(U);
    }
    const w = S(P(e.trem, 0), 0, 30);
    if (w > 0) {
      const D = S(P(e.tremdepth, 0.5), 0, 1), G = c.createGain();
      G.gain.value = 1 - D / 2;
      const U = c.createOscillator();
      U.frequency.value = w;
      const q = c.createGain();
      q.gain.value = D / 2, U.connect(q).connect(G.gain), f(G), l.push(U);
    }
    const v = S(P(e.isochronic, 0), 0, 40);
    if (v > 0) {
      const D = S(P(e.isodepth, 1), 0, 1), G = c.createGain();
      G.gain.value = 1 - D / 2;
      const U = c.createOscillator();
      U.setPeriodicWave(this.isochronicWave()), U.frequency.value = v;
      const q = c.createGain();
      q.gain.value = D / 2, U.connect(q).connect(G.gain), f(G), l.push(U);
    }
    js(e.spectral) > 0 && S(P(e.ssend, 0), 0, 1) === 0 && this.spectralReady && (f(this.spectralNode(ms(e), !1, Rh(P(e.dseed, 0)))), h += yh);
    const y = eh(e), g = !y && typeof e.body == "string" && cr.has(e.body) ? e.body : void 0, p = S(P(y ? e.cavmix : e.bodymix, 1), 0, 1);
    let k;
    if (y && p > 0 ? k = this.cavityBuffer(y) : g && p > 0 && (k = this.bodyBuffer(g, S(P(e.bodysize, 1), 0.25, 4))), k) {
      const D = c.createConvolver();
      D.normalize = !1, D.buffer = k;
      const G = c.createGain(), U = c.createGain();
      if (U.gain.value = p, G.connect(D).connect(U).connect(u), p < 1) {
        const q = c.createGain();
        q.gain.value = 1 - p, G.connect(q).connect(u);
      }
      u = G, h += Eh;
    }
    const A = S(P(e.ring, 0), 0, 1);
    if (A > 0) {
      const D = c.createBiquadFilter();
      D.type = "peaking", D.frequency.value = S(2800 * (i?.scale ?? 1), 20, 2e4), D.Q.value = 1.4, D.gain.value = A * 10, f(D);
    }
    const O = Me(e.overtone);
    if (O !== void 0 && Number.isFinite(a)) {
      const D = S(Math.round(O), 4, 16), G = c.createBiquadFilter();
      G.type = "peaking", G.frequency.value = S(a * D, 20, 18e3), G.Q.value = 40, G.gain.value = 20, f(G);
    }
    if (i) {
      const D = c.createGain();
      D.gain.value = i.makeup * i.talk, D.connect(u);
      const G = c.createGain(), U = i.keys[0]?.bank.length ?? 0;
      for (let q = 0; q < U; q++) {
        const x = c.createBiquadFilter();
        x.type = "bandpass";
        const R = c.createGain();
        i.keys.forEach(($, z) => {
          const j = $.bank[q];
          if (!j) return;
          const ee = z > 0 ? i.keys[z - 1]?.bank[q] : void 0;
          if (!ee) {
            x.frequency.value = j[0], x.frequency.setValueAtTime(j[0], $.at), R.gain.setValueAtTime(j[1], $.at), x.Q.setValueAtTime(j[2], $.at);
            return;
          }
          const K = $.at + Math.max($.glide, 5e-3);
          x.frequency.setValueAtTime(ee[0], $.at), x.frequency.exponentialRampToValueAtTime(j[0], K), R.gain.setValueAtTime(ee[1], $.at), R.gain.linearRampToValueAtTime(j[1], K), x.Q.setValueAtTime(ee[2], $.at), x.Q.linearRampToValueAtTime(j[2], K);
        }), G.connect(x).connect(R).connect(D);
      }
      if (i.talk < 1) {
        const q = c.createGain();
        q.gain.value = 1 - i.talk, G.connect(q).connect(u);
      }
      u = G;
    }
    const T = Me(e.crush);
    if (T !== void 0) {
      const D = S(Math.round(T), 1, 16), G = c.createWaveShaper();
      G.curve = this.curve(`crush:${String(D)}`, () => Pl(D)), f(G);
    }
    const C = S(P(e.shape, 0), 0, 1);
    if (C > 0) {
      const D = Math.round(C * 20) / 20, G = c.createWaveShaper();
      G.curve = this.curve(`shape:${String(D)}`, () => Cl(D)), G.oversample = "2x", f(G);
    }
    const _ = gu(e.curve), b = S(P(e.curvemix, 1), 0, 1);
    if (_ !== void 0 && b > 0) {
      const D = Math.round(S(P(e.drive, 0), 0, 24) * 2) / 2, G = Math.round(S(P(e.bias, 0), -0.5, 0.5) * 20) / 20, U = this.curveFor(_, D, G), q = c.createGain(), x = c.createWaveShaper();
      x.curve = U.table, x.oversample = _ === "fold" || _.startsWith("cheby") ? "4x" : "2x";
      const R = c.createGain();
      R.gain.value = U.makeup * b, q.connect(x);
      let $ = x;
      if (U.asymmetric) {
        const z = c.createBiquadFilter();
        z.type = "highpass", z.frequency.value = 10, z.Q.value = 0.7, $.connect(z), $ = z;
      }
      if ($.connect(R).connect(u), b < 1) {
        const z = c.createGain();
        z.gain.value = 1 - b, q.connect(z).connect(u);
      }
      u = q;
    }
    const M = (D, G, U, q = 0) => {
      const x = c.createBiquadFilter();
      x.type = D, x.frequency.value = S(G, 20, 2e4), x.Q.value = U, x.gain.value = q, f(x);
    }, I = S(P(e.ringmod, 0), 0, 4e3);
    if (I > 0) {
      const D = S(P(e.ringmix, 1), 0, 1), G = c.createGain(), U = c.createGain();
      U.gain.value = 0;
      const q = c.createOscillator();
      q.frequency.value = I, q.connect(U.gain);
      const x = c.createGain();
      if (x.gain.value = D, G.connect(U).connect(x).connect(u), D < 1) {
        const R = c.createGain();
        R.gain.value = 1 - D, G.connect(R).connect(u);
      }
      u = G, l.push(q);
    }
    const N = S(P(e.fshift, 0), -2e3, 2e3);
    N !== 0 && (u = this.frequencyShifter(N, u, l));
    const L = S(P(e.tilt, 0), -6, 6);
    if (L !== 0) {
      const D = zl(L), G = c.createGain();
      G.gain.value = 10 ** (D.makeup / 20), f(G);
      for (const U of D.shelves) M("highshelf", U.freq, 0.7, U.gain);
    }
    const B = Me(e.notch);
    B !== void 0 && M("notch", B, S(P(e.notchq, 4), 0.1, 30));
    const W = Me(e.bandf);
    W !== void 0 && M("bandpass", W, S(P(e.bandq, 1), 0.1, 30));
    const H = S(P(e.peak, 0), -18, 12);
    H !== 0 && M("peaking", P(e.peakfreq, 1e3), S(P(e.peakq, 1), 0.1, 18), H);
    const ie = S(P(e.highshelf, 0), -18, 12);
    ie !== 0 && M("highshelf", P(e.hsfreq, 4e3), 0.7, ie);
    const ue = S(P(e.lowshelf, 0), -18, 12);
    ue !== 0 && M("lowshelf", P(e.lsfreq, 200), 0.7, ue);
    const se = Vr(e);
    if (se) {
      const D = c.createConvolver();
      D.normalize = !1, D.buffer = this.firBuffer(se), f(D), h += Mh.get(se.len) ?? 2;
    }
    const me = Me(e.hcutoff);
    if (me !== void 0) {
      const D = c.createBiquadFilter();
      D.type = "highpass", D.frequency.value = S(me, 20, 2e4), D.Q.value = 0.7, f(D);
    }
    const Y = S(P(e.lpenv, 0), -8, 8), Se = Me(e.cutoff);
    if (Se !== void 0 || Y !== 0) {
      const D = c.createBiquadFilter();
      D.type = "lowpass", D.Q.value = S(P(e.resonance, 0.7), 1e-4, 20);
      const G = S(Se ?? 300, 20, 2e4);
      if (Y === 0)
        D.frequency.value = G;
      else {
        const U = {
          a: S(P(e.lpattack, 5e-3), 1e-3, 10),
          d: S(P(e.lpdecay, 0.2), 1e-3, 10),
          s: S(P(e.lpsustain, 0), 0, 1),
          r: S(P(e.lprelease, r), 0.01, 10)
        }, q = (x) => S(G * 2 ** (Y * x), 20, 2e4);
        D.frequency.setValueAtTime(q(0), t);
        for (const [x, R] of mn(t, s - t, U, 1).slice(1))
          D.frequency.exponentialRampToValueAtTime(q(R), x);
      }
      f(D);
    }
    return { input: u, lfos: l, cost: h };
  }
  waveFor(e, t) {
    let s, r = null;
    typeof t.timbre == "string" && (r = Ml(t.timbre), r && (s = `timbre:${t.timbre.toLowerCase()}`));
    const o = Me(t.pw);
    if (!r && e === "square" && o !== void 0) {
      const a = Math.round(S(o, 0.01, 0.99) * 100) / 100;
      a !== 0.5 && (r = Gr(a), s = `pw:${String(a)}`);
    }
    if (!r || s === void 0) return;
    let i = this.waves.get(s);
    return i || (i = this.ctx.createPeriodicWave(r.real, r.imag), this.waves.set(s, i)), i;
  }
  /** The two halves of a voice's partial table for `earsplit("harmonics")` (TS-65). */
  splitPair(e, t) {
    const s = typeof t.timbre == "string" ? t.timbre.toLowerCase() : "", r = s ? Li.get(s) : void 0, o = r ?? qi(e);
    if (!o) return;
    const i = r ? `timbre:${s}` : e;
    let a = this.splits.get(i);
    if (!a) {
      const c = xl(o), l = (h) => this.ctx.createPeriodicWave(h.real, h.imag, { disableNormalization: !0 });
      a = [l(c.left), l(c.right)], this.splits.set(i, a);
    }
    return a;
  }
  isochronicWave() {
    if (!this.isoWave) {
      const e = El();
      this.isoWave = this.ctx.createPeriodicWave(e.real, e.imag);
    }
    return this.isoWave;
  }
  glottal(e) {
    const t = Math.round(S(e, 0, 1) * 10);
    let s = this.glottals.get(t);
    if (!s) {
      const r = Sl(t / 10);
      s = this.ctx.createPeriodicWave(r.real, r.imag), this.glottals.set(t, s);
    }
    return s;
  }
  jitterBed(e) {
    let t = this.jitters.get(e);
    if (!t) {
      const s = this.ctx.sampleRate;
      t = this.ctx.createBuffer(1, s, s), Vs("brown", t.getChannelData(0), 1374496523 + e * 40503), this.jitters.set(e, t);
    }
    return t;
  }
  /**
   * Voices, choirs and whispers (TS-43): a glottal source and breath noise, shaped by the
   * formant plan in the effects chain. Every variation comes from the event's `vseed` (TS-44).
   */
  vocal(e, t, s, r, o, i, a, c, l, h, u) {
    const f = this.ctx, d = Gn(P(t.vseed, 0)), m = () => (d() + 1) / 2, w = e === "whisper", v = e === "choir", E = e === "hum", y = S(P(t.effort, P(t.velocity, 0.6)), 0, 1), g = w ? 1 : S(P(t.breath, E ? 0.03 : 0.08) + (1 - y) * 0.12, 0, 1), p = [], k = /* @__PURE__ */ new Map(), A = On(mn(i, a, s, c * 0.35), _n(t)), O = f.createGain();
    O.gain.setValueAtTime(0, i);
    for (const [b, M] of A.slice(1)) O.gain.linearRampToValueAtTime(M, b);
    O.connect(l);
    let T = (A[A.length - 1]?.[0] ?? i) + 0.02;
    const C = f.createBufferSource();
    C.buffer = this.noiseBed("pink"), C.loop = !0;
    const _ = f.createGain();
    if (_.gain.value = g * (w ? 1.2 : 0.6), C.connect(_).connect(O), p.push(C), k.set(C, [i, m() * 1.9]), !w) {
      const b = f.createGain();
      b.connect(O);
      const M = f.createGain();
      M.gain.value = 1 - g * 0.7, M.connect(b);
      const I = this.glottal(y), N = v ? S(Math.round(P(t.unison, 5)), 1, 16) : S(Math.round(P(t.unison, 1)), 1, 8), L = ds(N, S(P(t.detune, v ? 14 : 12), 0, 100)), B = 1 / Math.sqrt(N), W = S(P(t.scatter, v ? 0.025 : 0), 0, 0.06), H = S(P(t.width, v ? 0.6 : 0), 0, 1), ie = S(P(t.vib, E ? 0 : 5.2), 0, 30), ue = S(P(t.vibdepth, 0.15), 0, 12) * 100, se = S(P(t.vibdel, 0.25), 0, 2), me = S(P(t.penv, 0), -48, 48), Y = S(P(t.scoop, 0), -12, 0) + me, Se = me !== 0 ? S(P(t.pdecay, 0.1), 1e-3, 5) : 0.08, D = ($) => {
        const z = f.createGain();
        return z.gain.setValueAtTime(0, $), z.gain.setValueAtTime(0, $ + se), z.gain.linearRampToValueAtTime(ue, $ + se + 0.3), z;
      }, G = [];
      let U;
      if (ie > 0 && !v) {
        const $ = f.createOscillator();
        $.frequency.value = ie, U = D(i), $.connect(U), p.push($);
      }
      L.forEach(($, z) => {
        const j = i + (N > 1 ? m() * W : 0), ee = $ + (v ? d() * 3 : 0), K = f.createOscillator();
        K.setPeriodicWave(I);
        const $e = 2 ** (ee / 1200), ve = S(r * $e, 1, 2e4);
        if (o ? (K.frequency.setValueAtTime(S(o.from * $e, 1, 2e4), j), K.frequency.exponentialRampToValueAtTime(ve, j + o.time)) : K.frequency.value = ve, Y !== 0 && (K.detune.setValueAtTime(Y * 100, j), K.detune.linearRampToValueAtTime(0, j + Se)), U)
          U.connect(K.detune);
        else if (ie > 0) {
          const je = f.createOscillator(), Ot = ie * (1 + 0.08 * d());
          je.frequency.value = Ot, je.connect(D(j)).connect(K.detune), p.push(je), k.set(je, [j + m() / Ot, 0]);
        }
        const We = f.createGain();
        if (We.gain.value = B, K.connect(We), H > 0 && N > 1) {
          const je = f.createStereoPanner();
          je.pan.value = S((z / (N - 1) - 0.5) * 2 * H, -1, 1), We.connect(je).connect(M);
        } else
          We.connect(M);
        G.push(K), k.set(K, [j, 0]);
      });
      const q = S(P(t.fry, 0), 0, 1);
      if (q > 0) {
        const $ = f.createOscillator();
        $.setPeriodicWave(I), $.frequency.value = S(r / 2, 1, 2e4);
        const z = f.createGain();
        z.gain.value = q * 0.5, $.connect(z).connect(M), G.push($);
      }
      const x = S(P(t.jitter, 0.1), 0, 1), R = S(P(t.shimmer, 0.1), 0, 1);
      if (x > 0 || R > 0) {
        const $ = f.createBufferSource();
        if ($.buffer = this.jitterBed(Math.floor(m() * eo) % eo), $.loop = !0, x > 0) {
          const z = f.createGain();
          z.gain.value = x * 20, $.connect(z);
          for (const j of G) z.connect(j.detune);
        }
        if (R > 0) {
          const z = f.createGain();
          z.gain.value = R * 0.3, $.connect(z).connect(b.gain);
        }
        p.push($), k.set($, [i, m() * 0.9]);
      }
      p.push(...G);
    }
    if (u) {
      const b = this.consonants(u, i, a, c, r, l, h);
      p.push(...b.sources);
      for (const [M, I] of b.starts) k.set(M, I);
      T = Math.max(T, b.end);
    }
    return { sources: p, end: T, starts: k };
  }
  /**
   * Onset consonants end at the beat and start up to LEAD_CAP before it; coda consonants sit
   * at the end of the note (TS-46). Approximants are formant transitions and make no sound here.
   */
  consonants(e, t, s, r, o, i, a) {
    const c = this.ctx, l = [], h = /* @__PURE__ */ new Map();
    let u = t;
    const f = (p, k) => {
      l.push(p), h.set(p, [k, 0]);
    }, d = (p, k, A) => {
      const O = Wn.get(p);
      if (!O || O.kind === "approximant") return;
      const T = Math.max(r * O.gain * 0.5, 2e-4), C = () => {
        const b = c.createBiquadFilter();
        return b.type = O.filter, b.frequency.value = O.f, b.Q.value = O.q, b;
      }, _ = c.createGain();
      if (_.gain.setValueAtTime(0, k), _.connect(O.tract ? i : a), O.kind === "plosive") {
        const b = k + A * 0.6, M = this.noiseSource(1);
        if (M.connect(C()).connect(_), _.gain.setValueAtTime(0, b), _.gain.linearRampToValueAtTime(T, b + 2e-3), _.gain.exponentialRampToValueAtTime(1e-4, b + 0.018), _.gain.setValueAtTime(0, b + 0.02), f(M, b), O.voiced) {
          const I = c.createOscillator();
          I.frequency.value = 140;
          const N = c.createGain();
          N.gain.setValueAtTime(0, k), N.gain.linearRampToValueAtTime(T * 0.3, k + 5e-3), N.gain.setValueAtTime(T * 0.3, b), N.gain.linearRampToValueAtTime(0, b + 5e-3), I.connect(N).connect(a), f(I, k);
        }
        u = Math.max(u, b + 0.03);
        return;
      }
      if (O.kind === "fricative") {
        const b = this.noiseSource(1);
        b.connect(C()).connect(_), f(b, k);
      } else {
        const b = c.createOscillator();
        b.type = "triangle", b.frequency.value = S(Number.isFinite(o) ? o : 220, 60, 1e3), b.connect(C()).connect(_), f(b, k);
      }
      _.gain.linearRampToValueAtTime(T, k + A * 0.3), _.gain.setValueAtTime(T, k + A * 0.7), _.gain.linearRampToValueAtTime(0, k + A), u = Math.max(u, k + A + 0.02);
    }, m = (p) => {
      const k = Wn.get(p);
      return k && k.kind !== "approximant" ? k.dur : 0;
    }, w = e.onset.filter((p) => m(p) > 0), v = w.reduce((p, k) => p + m(k), 0);
    if (v > 0) {
      const p = Math.max(0.25, e.lead / v);
      let k = t - e.lead;
      for (const A of w) {
        const O = m(A) * p;
        d(A, k, O), k += O;
      }
    }
    const E = e.coda.filter((p) => m(p) > 0), y = E.reduce((p, k) => p + m(k), 0);
    let g = Math.max(t + 0.04, t + Math.max(s, 0.05) - y * 0.5);
    for (const p of E)
      d(p, g, m(p)), g += m(p);
    return { sources: l, starts: h, end: u };
  }
  /** Oscillator and noise voices with the full synthesis toolkit (TS-41, TS-42). */
  synth(e, t, s, r, o, i, a, c, l, h) {
    const u = this.ctx, f = qn(e), d = On(mn(a, c, s, l * (f ? 0.25 : 0.3)), _n(t)), m = u.createGain();
    m.gain.setValueAtTime(0, a);
    for (const [N, L] of d.slice(1)) m.gain.linearRampToValueAtTime(L, N);
    m.connect(h);
    const w = (d[d.length - 1]?.[0] ?? a) + 0.02;
    if (qn(e)) {
      if (o.icorr < 1 || o.dichotic > 0) {
        const L = this.noiseEars(e, t, o, m, a);
        return { sources: L.sources, end: w, starts: L.starts };
      }
      const N = u.createBufferSource();
      return N.buffer = this.noiseBed(e), N.loop = !0, N.connect(m), { sources: [N], end: w };
    }
    const v = [], E = [], y = this.waveFor(e, t), g = S(Math.round(P(t.unison, 1)), 1, 8), p = ds(g, S(P(t.detune, 12), 0, 100)), k = 1 / Math.sqrt(g), A = Yi(o), O = o.harmonics ? this.splitPair(e, t) : void 0, T = 2 ** (o.cents / 2400), C = [];
    A ? C.push([S(r / T - o.beat / 2, 1, 2e4), 0], [S(r * T + o.beat / 2, 1, 2e4), 1]) : C.push([r, 0]);
    const _ = [];
    if (A) {
      const N = u.createChannelMerger(2);
      N.connect(m);
      const L = u.createGain();
      L.connect(N, 0, 0);
      const B = u.createGain(), W = C[1]?.[0] ?? r;
      if (o.phase > 0) {
        const H = u.createDelay(1);
        H.delayTime.value = S(o.phase / 360 / W, 0, 1), B.connect(H).connect(N, 0, 1);
      } else
        B.connect(N, 0, 1);
      _.push(L, B);
    }
    for (const [N, L] of C)
      for (const B of p) {
        const W = u.createOscillator(), H = O?.[L] ?? y;
        H ? W.setPeriodicWave(H) : W.type = e;
        const ie = 2 ** (B / 1200), ue = S(N * ie, 1, 2e4);
        i ? (W.frequency.setValueAtTime(S(i.from * (N / r) * ie, 1, 2e4), a), W.frequency.exponentialRampToValueAtTime(ue, a + i.time)) : W.frequency.value = ue;
        const se = u.createGain();
        se.gain.value = k, W.connect(se);
        const me = _[L];
        me ? se.connect(me) : se.connect(m), E.push(W);
      }
    const b = S(P(t.penv, 0), -48, 48);
    if (b !== 0) {
      const N = S(P(t.pdecay, 0.1), 1e-3, 5);
      for (const L of E)
        L.detune.setValueAtTime(b * 100, a), L.detune.linearRampToValueAtTime(0, a + N);
    }
    const M = S(P(t.vib, 0), 0, 30);
    if (M > 0) {
      const N = u.createOscillator();
      N.frequency.value = M;
      const L = u.createGain();
      L.gain.value = S(P(t.vibdepth, 0.2), 0, 12) * 100, N.connect(L);
      for (const B of E) L.connect(B.detune);
      v.push(N);
    }
    const I = S(P(t.fm, 0), 0, 50);
    if (I > 0) {
      const N = S(r * S(P(t.fmh, 1), 0.01, 16), 0.1, 2e4), L = u.createOscillator();
      L.frequency.value = N;
      const B = u.createGain();
      B.gain.value = Math.min(I * N, 2e4), L.connect(B);
      for (const W of E) B.connect(W.frequency);
      v.push(L);
    }
    return v.push(...E), { sources: v, end: w };
  }
  /**
   * Noise heard differently in each ear (TS-64, TS-66): a shared bed mixed with an independent
   * bed per ear by `icorr`, then an all-pass band on the right ear for `dichotic`. Independent
   * beds are distant offsets into the same fixed-seed buffer, chosen by the event's `iseed`.
   */
  noiseEars(e, t, s, r, o) {
    const i = this.ctx, a = this.noiseBed(e), c = a.duration, h = (Gn(P(t.iseed, 0))() + 1) / 2 * c, u = [], f = /* @__PURE__ */ new Map(), d = (y) => {
      const g = i.createBufferSource();
      return g.buffer = a, g.loop = !0, u.push(g), f.set(g, [o, y % c]), g;
    }, m = i.createChannelMerger(2);
    m.connect(r);
    const w = d(h), v = Math.sqrt(s.icorr), E = Math.sqrt(1 - s.icorr);
    for (let y = 0; y < 2; y++) {
      const g = i.createGain(), p = i.createGain();
      if (p.gain.value = v, w.connect(p).connect(g), E > 0) {
        const A = i.createGain();
        A.gain.value = E, d(h + c * (y + 1) / 3).connect(A).connect(g);
      }
      let k = g;
      if (y === 1 && s.dichotic > 0) {
        const A = i.createBiquadFilter();
        A.type = "allpass", A.frequency.value = s.dichotic, A.Q.value = s.dichoticq, k.connect(A), k = A;
      }
      k.connect(m, 0, y);
    }
    return { sources: u, starts: f };
  }
  noiseBed(e) {
    let t = this.beds.get(e);
    if (!t) {
      const s = this.ctx.sampleRate;
      t = this.ctx.createBuffer(1, s * 2, s), Vs(e, t.getChannelData(0), e === "white" ? 625341585 : e === "pink" ? 461845907 : 2146121005), this.beds.set(e, t);
    }
    return t;
  }
  noiseSource(e) {
    const t = this.ctx.createBufferSource();
    return t.buffer = this.noiseBed("white"), t.loop = !0, t.playbackRate.value = e, t;
  }
  /** The synthesized general kit (TS-38). `sp` is the `speed` ratio (TS-41). */
  drum(e, t, s, r, o) {
    switch (e) {
      case "bd":
        return this.kick(t, s, o, r, 150, 45, 0.35);
      case "lt":
        return this.kick(t, s * 0.8, o, r, 160, 90, 0.3);
      case "mt":
        return this.kick(t, s * 0.8, o, r, 220, 130, 0.25);
      case "ht":
        return this.kick(t, s * 0.8, o, r, 300, 180, 0.2);
      case "sd":
        return this.snare(t, s, o, r);
      case "hh":
        return this.hat(t, s, o, r, 0.05, 7e3);
      case "oh":
        return this.hat(t, s, o, r, 0.3, 6500);
      case "cr":
        return this.hat(t, s * 0.8, o, r, 1.2, 5e3);
      case "rd":
        return this.hat(t, s * 0.6, o, r, 0.6, 8e3);
      case "cp":
        return this.clap(t, s, o, r);
      case "rim":
        return this.rim(t, s, o, r);
      default:
        return;
    }
  }
  env(e, t, s) {
    const r = this.ctx.createGain();
    return r.gain.value = 1e-4, r.gain.setValueAtTime(1e-4, e), r.gain.exponentialRampToValueAtTime(Math.max(t, 2e-4), e + 2e-3), r.gain.exponentialRampToValueAtTime(1e-4, e + Math.max(s, 5e-3)), r;
  }
  kick(e, t, s, r, o, i, a) {
    const c = Math.max(5e-3, a / r), l = this.ctx.createOscillator();
    return l.frequency.setValueAtTime(S(o * r, 1, 2e4), e), l.frequency.exponentialRampToValueAtTime(S(i * r, 1, 2e4), e + 0.12 / r), l.connect(this.env(e, t * 0.9, c)).connect(s), { sources: [l], end: e + c + 0.05 };
  }
  snare(e, t, s, r) {
    const o = this.noiseSource(r), i = this.ctx.createBiquadFilter();
    i.type = "bandpass", i.frequency.value = S(1800 * r, 20, 2e4), o.connect(i).connect(this.env(e, t * 0.6, 0.18 / r)).connect(s);
    const a = this.ctx.createOscillator();
    return a.type = "triangle", a.frequency.setValueAtTime(S(190 * r, 1, 2e4), e), a.connect(this.env(e, t * 0.4, 0.08 / r)).connect(s), { sources: [o, a], end: e + Math.max(0.01, 0.2 / r) };
  }
  hat(e, t, s, r, o, i) {
    const a = Math.max(5e-3, o / r), c = this.noiseSource(r), l = this.ctx.createBiquadFilter();
    return l.type = "highpass", l.frequency.value = S(i * r, 20, 2e4), c.connect(l).connect(this.env(e, t * 0.35, a)).connect(s), { sources: [c], end: e + a + 0.01 };
  }
  clap(e, t, s, r) {
    const o = this.noiseSource(r), i = this.ctx.createBiquadFilter();
    i.type = "bandpass", i.frequency.value = S(1200 * r, 20, 2e4), i.Q.value = 1.5;
    const a = this.ctx.createGain(), c = Math.max(t * 0.7, 2e-4);
    a.gain.setValueAtTime(1e-4, e);
    for (const l of [0, 0.012, 0.024])
      a.gain.setValueAtTime(c, e + l / r), a.gain.exponentialRampToValueAtTime(c * 0.1, e + (l + 0.01) / r);
    return a.gain.setValueAtTime(c * 0.7, e + 0.036 / r), a.gain.exponentialRampToValueAtTime(1e-4, e + 0.25 / r), o.connect(i).connect(a).connect(s), { sources: [o], end: e + 0.26 / r };
  }
  rim(e, t, s, r) {
    const o = this.ctx.createOscillator();
    return o.type = "triangle", o.frequency.setValueAtTime(S(1700 * r, 1, 2e4), e), o.connect(this.env(e, t * 0.5, 0.03 / r)).connect(s), { sources: [o], end: e + Math.max(0.01, 0.05 / r) };
  }
  /** A decoded sample as an AudioBuffer; the source resamples files at other rates (TS-92). */
  sampleBuffer(e) {
    const t = this.sampleBuffers.get(e);
    if (t) return t;
    const { wav: s } = e, r = Math.max(1, s.channels[0]?.length ?? 0), o = this.ctx.createBuffer(Math.max(1, s.channels.length), r, s.sampleRate);
    return s.channels.forEach((i, a) => {
      o.copyToChannel(i, a);
    }), this.sampleBuffers.set(e, o), o;
  }
  /** Host samples through the impulse or note interpreter (docs/samples.md Part 4, TS-93). */
  sampleVoice(e, t, s, r, o, i, a, c, l, h) {
    const u = this.ctx, f = P(t.speed, 1), d = Number.isFinite(r) ? r : void 0, m = e.kind === "note" ? Ka(e.takes, {
      ...d !== void 0 ? { note: d } : {},
      velocity: o,
      speed: f,
      rseed: P(t.rseed, 0)
    }) : Ya(e.takes.length, { n: P(t.n, 0), speed: f }), w = m ? e.takes[m.take] : void 0;
    if (!m || !w) return;
    const v = this.sampleBuffer(w), E = u.createBufferSource();
    E.buffer = v;
    const y = m.rate;
    if (i && d !== void 0 && e.kind === "note") {
      const O = S(i.from / (440 * 2 ** ((d - 69) / 12)), 0.125, 8);
      E.playbackRate.setValueAtTime(y * O, a), E.playbackRate.exponentialRampToValueAtTime(y, a + i.time);
    } else
      E.playbackRate.value = y;
    const g = u.createGain();
    E.connect(g).connect(h);
    const p = l * 0.7, k = v.duration / y;
    if (e.kind === "note") {
      w.loop && (E.loop = !0, E.loopStart = w.loop.start / v.sampleRate, E.loopEnd = w.loop.end / v.sampleRate);
      const O = On(mn(a, c, s, p), _n(t));
      g.gain.setValueAtTime(0, a);
      for (const [C, _] of O.slice(1)) g.gain.linearRampToValueAtTime(_, C);
      const T = O[O.length - 1]?.[0] ?? a;
      return { sources: [E], end: (w.loop ? T : Math.min(T, a + k)) + 0.02 };
    }
    if (g.gain.value = p, typeof t.legato != "number") return { sources: [E], end: a + k + 0.01 };
    const A = a + Math.max(5e-3, c);
    return g.gain.setValueAtTime(p, A), g.gain.linearRampToValueAtTime(0, A + s.r), { sources: [E], end: Math.min(a + k, A + s.r) + 0.01 };
  }
  // ---- Textures (TS-73 to TS-76)
  frame(e, t, s, r, o, i) {
    const a = On(mn(s, r, t, o), _n(e)), c = this.ctx.createGain();
    c.gain.setValueAtTime(0, s);
    for (const [u, f] of a.slice(1)) c.gain.linearRampToValueAtTime(f, u);
    c.connect(i);
    const l = (a[a.length - 1]?.[0] ?? s) + 0.02, h = Math.max(0.05, l - s);
    return {
      t: s,
      amp: c,
      end: l,
      span: h,
      points: Math.min(2e3, Math.max(2, Math.ceil(h * 20))),
      rnd: Gn(P(e.tseed, 0)),
      intensity: S(P(e.intensity, 0.5), 0, 1),
      density: Me(e.density),
      sources: [],
      starts: /* @__PURE__ */ new Map()
    };
  }
  /** A looping noise bed starting at a seeded offset, so overlapping notes never phase-cancel. */
  bed(e, t) {
    const s = this.ctx.createBufferSource();
    return s.buffer = this.noiseBed(t), s.loop = !0, e.sources.push(s), e.starts.set(s, [e.t, (e.rnd() + 1) / 2 * 1.9]), s;
  }
  biquad(e, t, s = 0.7) {
    const r = this.ctx.createBiquadFilter();
    return r.type = e, r.frequency.value = S(t, 20, 2e4), r.Q.value = s, r;
  }
  level(e) {
    const t = this.ctx.createGain();
    return t.gain.value = e, t;
  }
  wander(e, t) {
    return Us(Lt(e.rnd), e.points, Math.max(1, Math.min(e.points / 2, e.span * t)));
  }
  /** Procedural ambiences: noise beds plus seeded micro-events (TS-73). */
  ambience(e, t, s, r, o, i, a) {
    const c = this.ctx, l = this.frame(t, s, r, o, i * 0.4, a), h = l.intensity;
    switch (e) {
      case "rain": {
        this.bed(l, "pink").connect(this.biquad("highpass", 700)).connect(this.level(0.5 + 0.5 * h)).connect(l.amp);
        const u = c.createOscillator(), f = this.level(0);
        u.connect(f).connect(l.amp);
        for (const d of ps(Lt(l.rnd), l.span, dt(l, 4 + 40 * h), 240, 0.03)) {
          const m = r + d.at, w = 900 + 2600 * d.v;
          u.frequency.setValueAtTime(w, m), u.frequency.exponentialRampToValueAtTime(w * 1.7, m + 0.018), so(f.gain, m, 0.06 + 0.2 * d.w, 1e-3, 0.02);
        }
        l.sources.push(u);
        break;
      }
      case "wind": {
        const u = dt(l, 0.3 + h), f = this.biquad("bandpass", 600, 1 + 3 * h);
        qt(f.frequency, l, this.wander(l, u), 250, 700 + 1800 * h);
        const d = this.level(0);
        qt(d.gain, l, this.wander(l, u), 0.15, 0.6 + 0.8 * h), this.bed(l, "pink").connect(f).connect(this.level(2)).connect(d).connect(l.amp), this.bed(l, "brown").connect(this.biquad("lowpass", 250)).connect(this.level(0.5)).connect(l.amp);
        break;
      }
      case "fire": {
        this.bed(l, "brown").connect(this.biquad("lowpass", 400)).connect(this.level(0.7)).connect(l.amp), this.bed(l, "white").connect(this.biquad("bandpass", 3e3)).connect(this.level(0.05 + 0.1 * h)).connect(l.amp);
        const u = this.level(0);
        this.bed(l, "white").connect(this.biquad("highpass", 1800)).connect(u).connect(l.amp);
        for (const f of ps(Lt(l.rnd), l.span, dt(l, 2 + 25 * h), 400, 0.012))
          so(u.gain, r + f.at, 0.2 + 0.7 * f.w, 5e-4, 2e-3 + 8e-3 * f.v);
        break;
      }
      case "stream": {
        const u = dt(l, 3 + 4 * h), f = this.bed(l, "white");
        for (let d = 0; d < 3; d++) {
          const m = this.biquad("bandpass", 1e3, 6 + 2 * d);
          qt(m.frequency, l, this.wander(l, u), 300 + 300 * d, 1200 + 900 * d), f.connect(m).connect(this.level(1.5 / (d + 1))).connect(l.amp);
        }
        this.bed(l, "pink").connect(this.biquad("lowpass", 500)).connect(this.level(0.25 + 0.3 * h)).connect(l.amp);
        break;
      }
      case "surf": {
        const u = Bl(Lt(l.rnd), l.points, l.span, dt(l, 0.08 + 0.1 * h)), f = this.biquad("lowpass", 800, 0.5);
        qt(f.frequency, l, u, 300, 1500 + 2500 * h);
        const d = this.level(0);
        qt(d.gain, l, u, 0.15, 1), this.bed(l, "pink").connect(f).connect(d).connect(l.amp);
        break;
      }
      case "crowd": {
        const u = dt(l, 2 + 6 * h), f = this.bed(l, "pink"), d = [
          [350, 2],
          [1e3, 3],
          [2300, 4]
        ];
        for (const [m, w] of d) {
          const v = this.level(0);
          qt(v.gain, l, this.wander(l, u), 0.3, 1.5 + h), f.connect(this.biquad("bandpass", m, w)).connect(v).connect(l.amp);
        }
        break;
      }
    }
    return { sources: l.sources, end: l.end, starts: l.starts };
  }
  /** Creature and machine models (TS-76). `hz` comes from `note` or `freq` when given. */
  creature(e, t, s, r, o, i, a, c) {
    const l = this.ctx, h = this.frame(t, s, o, i, a * 0.4, c), u = h.intensity;
    switch (e) {
      case "bird": {
        const f = l.createOscillator(), d = l.createOscillator(), m = this.level(0);
        d.connect(m).connect(f.frequency);
        const w = this.level(0);
        f.connect(w).connect(h.amp);
        const v = S(r ?? 2600, 200, 1e4);
        for (const E of ps(Lt(h.rnd), h.span, dt(h, 2 + 5 * u), 96, 0.15)) {
          const y = o + E.at, g = 0.05 + 0.1 * E.v, p = S(v * (0.75 + 0.5 * E.w), 200, 12e3), k = S(p * (h.rnd() > 0 ? 1.6 : 0.6), 100, 16e3);
          f.frequency.setValueAtTime(p, y), f.frequency.exponentialRampToValueAtTime(k, y + g), d.frequency.setValueAtTime(p * 0.5, y), d.frequency.exponentialRampToValueAtTime(k * 0.5, y + g), m.gain.setValueAtTime(p * (0.1 + 0.4 * u), y), m.gain.setValueAtTime(0, y + g), w.gain.setValueAtTime(1e-4, y), w.gain.linearRampToValueAtTime(0.6, y + 6e-3), w.gain.linearRampToValueAtTime(0.4, y + g * 0.7), w.gain.exponentialRampToValueAtTime(1e-4, y + g);
        }
        h.sources.push(f, d);
        break;
      }
      case "insect": {
        const f = this.level(0.5), d = l.createOscillator();
        d.frequency.value = 30 + 60 * u, d.connect(this.level(0.5)).connect(f.gain);
        const m = this.level(0.5), w = l.createOscillator();
        w.setPeriodicWave(this.isochronicWave()), w.frequency.value = dt(h, 2.5), w.connect(this.level(0.5)).connect(m.gain), this.bed(h, "white").connect(this.biquad("bandpass", S(r ?? 4500, 500, 12e3), 12)).connect(f).connect(m).connect(this.level(3)).connect(h.amp), h.sources.push(d, w);
        break;
      }
      case "engine": {
        const f = S(r ?? 25 + 40 * u, 5, 400), d = l.createOscillator();
        d.setPeriodicWave(this.pulse(0.1)), qt(d.frequency, h, this.wander(h, dt(h, 0.5)), f * 0.96, f * 1.04);
        const m = [
          [120, 4, 1],
          [380, 5, 0.6],
          [900, 6, 0.3 + 0.4 * u]
        ];
        for (const [w, v, E] of m)
          d.connect(this.biquad("bandpass", w, v)).connect(this.level(E * 2)).connect(h.amp);
        this.bed(h, "brown").connect(this.biquad("lowpass", 180)).connect(this.level(0.4)).connect(h.amp), h.sources.push(d);
        break;
      }
    }
    return { sources: h.sources, end: h.end, starts: h.starts };
  }
  pulse(e) {
    const t = `pw:${String(e)}`;
    let s = this.waves.get(t);
    if (!s) {
      const r = Gr(e);
      s = this.ctx.createPeriodicWave(r.real, r.imag), this.waves.set(t, s);
    }
    return s;
  }
  /** Foley one-shots (TS-74). `sp` is the `speed` ratio; `tseed` varies each hit slightly. */
  foley(e, t, s, r, o, i) {
    const a = this.ctx, c = Gn(P(t.tseed, 0)), l = 1 + 0.06 * c(), h = (u) => S(u * l * o, 1, 2e4);
    switch (e) {
      case "drip": {
        const u = a.createOscillator();
        return u.frequency.setValueAtTime(h(650), s), u.frequency.exponentialRampToValueAtTime(h(1900), s + 0.035 / o), u.connect(this.env(s, r * 0.6, 0.07 / o)).connect(i), { sources: [u], end: s + 0.1 / o };
      }
      case "click": {
        const u = this.noiseSource(o);
        return u.connect(this.biquad("bandpass", h(3500), 1.2)).connect(this.env(s, r * 0.7, 6e-3 / o)).connect(i), { sources: [u], end: s + 0.02 / o };
      }
      case "tick": {
        const u = a.createOscillator();
        u.frequency.value = h(4200), u.connect(this.env(s, r * 0.35, 0.015 / o)).connect(i);
        const f = this.noiseSource(o);
        return f.connect(this.biquad("bandpass", h(7e3), 2)).connect(this.env(s, r * 0.3, 4e-3 / o)).connect(i), { sources: [u, f], end: s + 0.04 / o };
      }
      case "creak": {
        const u = 0.45 / o, f = a.createOscillator();
        f.type = "square";
        const d = h(42);
        f.frequency.setValueCurveAtTime(Ki(Us(Lt(c), 32, 4), d * 0.6, d * 1.5), s, u);
        const m = a.createGain();
        return m.gain.value = 0, m.gain.setValueAtTime(0, s), m.gain.linearRampToValueAtTime(r * 0.45, s + 0.03 / o), m.gain.setValueAtTime(r * 0.45, s + u * 0.7), m.gain.linearRampToValueAtTime(0, s + u), f.connect(this.biquad("bandpass", h(900), 4)).connect(m), f.connect(this.biquad("bandpass", h(2300), 6)).connect(m), m.connect(i), { sources: [f], end: s + u + 0.02 };
      }
      case "step": {
        const u = this.noiseSource(o);
        u.connect(this.biquad("lowpass", h(380))).connect(this.env(s, r * 0.9, 0.09 / o)).connect(i);
        const f = this.noiseSource(o);
        return f.connect(this.biquad("bandpass", h(1800), 1)).connect(this.env(s + 0.03 / o, r * 0.25, 0.04 / o)).connect(i), { sources: [u, f], end: s + 0.16 / o };
      }
      default:
        return;
    }
  }
  /** A cached band-limited buffer of an oscillator at one pitch, the source for grains (TS-75). */
  periodicBuffer(e, t) {
    const s = Math.round(S(t, 20, 8e3) * 4) / 4, r = `${e}:${String(s)}`;
    let o = this.periodic.get(r);
    if (!o) {
      this.periodic.size >= 32 && this.periodic.clear();
      const i = this.ctx.sampleRate, a = Vl(e, s, i, 0.5);
      o = this.ctx.createBuffer(1, a.length, i), o.copyToChannel(a, 0), this.periodic.set(r, o);
    }
    return o;
  }
  /** Granular playback of oscillator and noise sounds (TS-75). Grain positions come from `tseed`. */
  granular(e, t, s, r, o, i, a, c) {
    const l = this.ctx, h = qn(e) ? this.noiseBed(e) : this.periodicBuffer(e, r), u = S(P(t.grain, 50), 5, 500) / 1e3, f = S(P(t.gdensity, 20), 1, 200), d = S(P(t.gjitter, 0.2), 0, 1), m = S(P(t.gpos, 0), 0, 1), w = this.frame(t, s, o, i, a * 0.3, c), v = Fl(Lt(w.rnd), w.span, f, u, m, d, h.duration, mh), E = [], y = /* @__PURE__ */ new Map();
    for (const g of v) {
      const p = o + g.at, k = l.createBufferSource();
      k.buffer = h;
      const A = l.createGain();
      A.gain.value = 0, A.gain.setValueAtTime(0, p), A.gain.linearRampToValueAtTime(1, p + g.len / 2), A.gain.linearRampToValueAtTime(0, p + g.len), k.connect(A).connect(w.amp), E.push(k), y.set(k, [p, g.offset, p + g.len]);
    }
    return { sources: E, end: w.end, starts: y, cost: Math.min(E.length, Math.ceil(u * f) + 1) };
  }
}
function Gn(n) {
  let e = Math.floor(S(n, 0, 1) * 2147483646) + 1 | 0;
  return () => (e ^= e << 13, e ^= e >>> 17, e ^= e << 5, (e >>> 0) / 4294967295 * 2 - 1);
}
function ro(n) {
  try {
    n.stop();
  } catch {
  }
}
function Qi(n) {
  let e;
  n instanceof Map ? e = n.entries() : Array.isArray(n) ? e = n : e = Object.entries(n);
  const t = [];
  for (const [s, r] of e) r !== void 0 && t.push([s, r]);
  return t;
}
const Ph = /* @__PURE__ */ new Set(["[", "]", "<", ">", "{", "}", ",", "*", "/", "!", "@", ":", "(", ")", "?", "%", "|"]), oo = /[A-Za-z0-9#.\-_^']/, Ch = /\s/;
function Oh(n) {
  const e = [], t = [];
  let s = 0, r = !0;
  for (; s < n.length; ) {
    const o = n.charAt(s);
    if (Ch.test(o)) {
      s++, r = !0;
      continue;
    }
    if (o === "~")
      e.push({ kind: "rest", text: o, start: s, end: s + 1, spaceBefore: r }), s++;
    else if (Ph.has(o))
      e.push({ kind: "punct", text: o, start: s, end: s + 1, spaceBefore: r }), s++;
    else if (oo.test(o)) {
      let i = s + 1;
      for (; i < n.length && oo.test(n.charAt(i)); ) i++;
      e.push({ kind: "word", text: n.slice(s, i), start: s, end: i, spaceBefore: r }), s = i;
    } else
      t.push({ id: "E-MINI-CHAR", message: `Unexpected character \`${o}\` in pattern.`, range: [s, s + 1] }), s++;
    r = !1;
  }
  return { tokens: e, diagnostics: t };
}
const It = 1024, io = 32, $h = oe(It), ao = /^\d+$/, Lh = [",", "]", ">", "}", ")", "|"];
function xs(n) {
  const { tokens: e, diagnostics: t } = Oh(n);
  return { ast: new _h(e, t).parseTop(), diagnostics: t };
}
function qh(n) {
  if (n.t !== "seq" || n.steps.length !== 1) return;
  const e = n.steps[0]?.body;
  return e?.t === "atom" ? e.text : void 0;
}
class _h {
  constructor(e, t) {
    this.toks = e, this.diags = t;
  }
  i = 0;
  depth = 0;
  aborted = !1;
  parseTop() {
    const e = this.parseStack(null, void 0), t = this.toks[this.i];
    return t && !this.aborted && (this.err("E-MINI-UNEXPECTED", `Unexpected \`${t.text}\`.`, t), this.i = this.toks.length), e;
  }
  peek() {
    return this.toks[this.i];
  }
  isPunct(e, t) {
    return e !== void 0 && e.kind === "punct" && e.text === t;
  }
  err(e, t, s) {
    this.diags.push({ id: e, message: t, range: [s.start, s.end] });
  }
  overLimit(e) {
    const t = e === void 0 ? null : Ae(e);
    return t !== null && Ks(t, $h);
  }
  parseStack(e, t) {
    const s = [this.parseLayer()];
    for (; !this.aborted && this.isPunct(this.peek(), ","); )
      this.i++, s.push(this.parseLayer());
    return e !== null && !this.aborted && (this.isPunct(this.peek(), e) ? this.i++ : t && this.err("E-MINI-UNCLOSED", `\`${t.text}\` is never closed; expected \`${e}\`.`, t)), s.length === 1 && s[0] ? s[0] : { t: "stack", layers: s };
  }
  /** Sequences separated by `|` form a seeded per-cycle choice (M-25). */
  parseLayer() {
    const e = this.parseSeq(), t = [e];
    let s;
    for (; !this.aborted && this.isPunct(this.peek(), "|"); )
      s ??= this.peek()?.start, this.i++, t.push(this.parseSeq());
    return t.length === 1 ? e : { t: "choice", items: t, at: s ?? 0 };
  }
  parseSeq() {
    const e = [], t = [];
    for (; !this.aborted; ) {
      const s = this.peek();
      if (!s || s.kind === "punct" && Lh.includes(s.text)) break;
      if (this.isPunct(s, "!")) {
        this.i++;
        const o = e[e.length - 1];
        o ? e[e.length - 1] = { ...o, replicate: o.replicate + 1 } : this.err("E-MINI-REPLICATE", "`!` must follow a step.", s);
        continue;
      }
      if (s.kind === "word" && s.text === ".") {
        t.push(e.splice(0)), this.i++;
        continue;
      }
      const r = this.parseStep();
      r && e.push(r);
    }
    return t.length === 0 ? { t: "seq", steps: e } : (t.push(e), {
      t: "seq",
      steps: t.filter((s) => s.length > 0).map((s) => ({ body: { t: "seq", steps: s }, weight: de, replicate: 1, ops: [] }))
    });
  }
  parseStep() {
    const e = this.parseTerm();
    if (!e) return null;
    let t = de, s = 1;
    const r = [];
    for (; !this.aborted; ) {
      const o = this.peek();
      if (!o || o.kind !== "punct" || o.spaceBefore) break;
      if (o.text === "*" || o.text === "/") {
        this.i++;
        const i = this.parseTerm();
        if (!i) {
          this.err("E-MINI-FACTOR", `\`${o.text}\` needs a factor.`, o);
          break;
        }
        i.t === "atom" && this.overLimit(i.text) && this.diags.push({
          id: "E-LIMIT-MULTIPLIER",
          message: `Factor exceeds ${String(It)}.`,
          range: i.range
        }), r.push({ op: o.text === "*" ? "fast" : "slow", by: i });
        continue;
      }
      if (o.text === "!") {
        const i = this.toks[this.i + 1];
        i && i.kind === "word" && !i.spaceBefore && ao.test(i.text) ? (this.i += 2, s = Number(i.text), s > It && (this.err("E-LIMIT-MULTIPLIER", `Replication exceeds ${String(It)}.`, i), s = 1)) : (this.i++, s += 1);
        continue;
      }
      if (o.text === "@") {
        this.i++;
        const i = this.peek(), a = i?.kind === "word" ? Ae(i.text) : null;
        i?.kind === "word" && this.i++, !a || Oe(a, J) ? this.err("E-MINI-WEIGHT", "`@` needs a positive number.", o) : t = a;
        continue;
      }
      if (o.text === "?") {
        this.i++;
        let i;
        const a = this.peek();
        if (a?.kind === "word" && !a.spaceBefore) {
          const c = Ae(a.text);
          if (c) {
            this.i++;
            const l = F(c);
            l < 0 || l > 1 ? this.err("E-MINI-DEGRADE", "`?` amount must be between 0 and 1.", a) : i = l;
          }
        }
        r.push(i === void 0 ? { op: "degrade", at: o.start } : { op: "degrade", amount: i, at: o.start });
        continue;
      }
      if (o.text === "(") {
        const i = this.parseEuclid(o);
        i && r.push(i);
        continue;
      }
      break;
    }
    return { body: e, weight: t, replicate: s, ops: r };
  }
  parseEuclid(e) {
    this.i++;
    const t = this.parseSeq();
    if (!this.isPunct(this.peek(), ",")) {
      for (this.err("E-MINI-EUCLID", "Euclid needs `(k,n)` or `(k,n,r)`.", e); this.peek() && !this.isPunct(this.peek(), ")"); ) this.i++;
      return this.isPunct(this.peek(), ")") && this.i++, null;
    }
    this.i++;
    const s = this.parseSeq();
    let r;
    if (this.isPunct(this.peek(), ",") && (this.i++, r = this.parseSeq()), !this.isPunct(this.peek(), ")"))
      return this.aborted || this.err("E-MINI-UNCLOSED", "`(` is never closed; expected `)`.", e), null;
    this.i++;
    const o = (i) => i.t === "seq" && i.steps.length === 0;
    return o(t) || o(s) || r !== void 0 && o(r) ? (this.err("E-MINI-EUCLID", "Euclid needs `(k,n)` or `(k,n,r)`.", e), null) : (this.overLimit(qh(s)) && this.err("E-LIMIT-MULTIPLIER", `Euclid steps exceed ${String(It)}.`, e), r ? { op: "euclid", k: t, n: s, rot: r } : { op: "euclid", k: t, n: s });
  }
  parsePoly(e) {
    const t = this.parseStack("}", e), s = t.t === "stack" ? t.layers : [t], r = this.peek();
    if (!this.aborted && r && this.isPunct(r, "%") && !r.spaceBefore) {
      this.i++;
      const o = this.parseTerm();
      return o ? (o.t === "atom" && this.overLimit(o.text) && this.diags.push({
        id: "E-LIMIT-MULTIPLIER",
        message: `Steps exceed ${String(It)}.`,
        range: o.range
      }), { t: "poly", layers: s, steps: o }) : (this.err("E-MINI-FACTOR", "`%` needs a step count.", r), { t: "poly", layers: s });
    }
    return { t: "poly", layers: s };
  }
  parseTerm() {
    const e = this.toks[this.i++];
    if (!e) return null;
    if (e.kind === "rest") return { t: "rest", range: [e.start, e.end] };
    if (e.kind === "word") {
      const t = this.peek();
      if (this.isPunct(t, ":") && t && !t.spaceBefore) {
        const s = this.toks[this.i + 1];
        if (s && s.kind === "word" && !s.spaceBefore)
          return this.i += 2, ao.test(s.text) ? { t: "atom", text: e.text, index: Number(s.text), range: [e.start, s.end] } : { t: "atom", text: `${e.text}:${s.text}`, range: [e.start, s.end] };
        this.err("E-MINI-INDEX", "`:` needs a whole-number index.", t), this.i++;
      }
      return { t: "atom", text: e.text, range: [e.start, e.end] };
    }
    if (e.text === "[" || e.text === "<" || e.text === "{") {
      if (++this.depth > io)
        return this.err("E-LIMIT-DEPTH", `Pattern nests deeper than ${String(io)} levels.`, e), this.aborted = !0, this.i = this.toks.length, this.depth--, null;
      const t = e.text === "[" ? this.parseStack("]", e) : e.text === "<" ? Zi(this.parseStack(">", e)) : this.parsePoly(e);
      return this.depth--, t;
    }
    return this.err("E-MINI-UNEXPECTED", `Unexpected \`${e.text}\`.`, e), null;
  }
}
function Zi(n) {
  if (n.t === "stack") return { t: "stack", layers: n.layers.map(Zi) };
  if (n.t !== "seq") return { t: "alt", items: [n] };
  const e = [];
  for (const t of n.steps) {
    const s = t.ops.length === 0;
    for (let r = 0; r < t.replicate; r++)
      e.push(s ? t.body : { t: "seq", steps: [{ ...t, replicate: 1 }] });
  }
  return { t: "alt", items: e };
}
const Gh = /[A-Za-z_$]/, Dh = /[A-Za-z0-9_$]/, co = /(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y, Bh = ["..."], Fh = ["=>"], Vh = new Set("()[]{}.,;:=+-*/<>!?&|%".split(""));
function zh(n) {
  const e = [], t = [], s = [];
  let r = 0, o = !0;
  const i = (a, c, l) => {
    e.push({ kind: a, text: n.slice(c, l), start: c, end: l, nlBefore: o }), o = !1;
  };
  for (; r < n.length; ) {
    const a = n.charAt(r);
    if (a === `
`) {
      o = !0, r++;
      continue;
    }
    if (a === " " || a === "	" || a === "\r") {
      r++;
      continue;
    }
    if (n.startsWith("//", r)) {
      const u = n.indexOf(`
`, r), f = u < 0 ? n.length : u;
      t.push({ start: r, end: f }), r = f;
      continue;
    }
    if (n.startsWith("/*", r)) {
      const u = n.indexOf("*/", r + 2), f = u < 0 ? n.length : u + 2;
      u < 0 && s.push({ id: "E-SYN-UNTERMINATED", message: "Unclosed comment.", range: { start: r, end: f } }), n.slice(r, f).includes(`
`) && (o = !0), t.push({ start: r, end: f }), r = f;
      continue;
    }
    if (a === '"' || a === "'" || a === "`") {
      let u = r + 1, f = !1;
      for (; u < n.length; ) {
        const d = n.charAt(u);
        if (d === "\\") {
          u += 2;
          continue;
        }
        if (d === a) {
          f = !0;
          break;
        }
        if (d === `
` && a !== "`") break;
        a === "`" && d === "$" && n.charAt(u + 1) === "{" && s.push({
          id: "E-LX-INTERP",
          message: "Template interpolation `${…}` is not allowed.",
          range: { start: u, end: u + 2 }
        }), u++;
      }
      f || s.push({ id: "E-SYN-UNTERMINATED", message: "Unterminated string.", range: { start: r, end: u } }), i("str", r, f ? u + 1 : u), r = f ? u + 1 : u;
      continue;
    }
    co.lastIndex = r;
    const c = /[0-9.]/.test(a) ? co.exec(n) : null;
    if (c && !(a === "." && !/[0-9]/.test(n.charAt(r + 1)))) {
      i("num", r, r + c[0].length), r += c[0].length;
      continue;
    }
    if (Gh.test(a)) {
      let u = r + 1;
      for (; u < n.length && Dh.test(n.charAt(u)); ) u++;
      i("ident", r, u), r = u;
      continue;
    }
    const h = Bh.find((u) => n.startsWith(u, r)) ?? Fh.find((u) => n.startsWith(u, r));
    if (h) {
      i("punct", r, r + h.length), r += h.length;
      continue;
    }
    if (Vh.has(a)) {
      i("punct", r, r + 1), r++;
      continue;
    }
    s.push({ id: "E-SYN-CHAR", message: `Unexpected character \`${a}\`.`, range: { start: r, end: r + 1 } }), r++;
  }
  return e.push({ kind: "eof", text: "", start: n.length, end: n.length, nlBefore: !0 }), { tokens: e, comments: t, diagnostics: s };
}
class Le extends Error {
  constructor(e, t, s = "E-SYN-UNEXPECTED") {
    super(t), this.token = e, this.id = s;
  }
}
const Uh = 32, Wh = /* @__PURE__ */ new Set([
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
]), jh = /* @__PURE__ */ new Map([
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
function Es(n) {
  return Wh.has(n) ? "E-LX-CONTROL" : jh.get(n);
}
function Hh(n) {
  const { tokens: e, comments: t, diagnostics: s } = zh(n), r = new Xh(e, s);
  return { source: n, statements: r.program(), comments: t, diagnostics: s };
}
class Xh {
  constructor(e, t) {
    this.toks = e, this.diags = t;
  }
  i = 0;
  depth = 0;
  peek(e = 0) {
    return this.toks[Math.min(this.i + e, this.toks.length - 1)];
  }
  next() {
    const e = this.peek();
    return e.kind !== "eof" && this.i++, e;
  }
  isP(e, t) {
    return e.kind === "punct" && e.text === t;
  }
  expectP(e) {
    const t = this.peek();
    if (!this.isP(t, e))
      throw new Le(
        t,
        `Expected \`${e}\`${t.kind === "eof" ? " before end of input" : `, found \`${t.text}\``}.`
      );
    return this.next();
  }
  r(e, t) {
    return { start: e.start, end: t.end };
  }
  prevEnd() {
    return (this.toks[this.i - 1] ?? this.peek()).end;
  }
  program() {
    const e = [];
    for (; this.peek().kind !== "eof"; ) {
      if (this.isP(this.peek(), ";")) {
        this.i++;
        continue;
      }
      const t = this.peek().start;
      try {
        e.push(this.statement());
      } catch (s) {
        if (!(s instanceof Le)) throw s;
        this.diags.push({ id: s.id, message: s.message, range: { start: s.token.start, end: s.token.end } }), this.recover(s.token), e.push({ k: "error", range: { start: t, end: this.prevEnd() } });
      }
    }
    return e;
  }
  /**
   * Skips to the next token that starts a line at bracket depth 0 and is not a chain
   * continuation, or to a `;` (idea.md §10.2). Brackets opened after the error are balanced,
   * so a whole `for (…) { … }` block is skipped as one unit.
   */
  recover(e) {
    for (this.depth = 0; this.i < this.toks.length - 1 && this.peek() !== e && this.peek().start < e.start; ) this.i++;
    const t = this.i;
    let s = 0;
    for (; ; ) {
      const r = this.peek();
      if (r.kind === "eof" || s === 0 && this.i > t && (this.isP(r, ";") || r.nlBefore && !this.isP(r, "."))) break;
      r.kind === "punct" && "([{".includes(r.text) ? s++ : r.kind === "punct" && ")]}".includes(r.text) && (s = Math.max(0, s - 1)), this.i++;
    }
  }
  endStatement() {
    const e = this.peek();
    if (!(e.kind === "eof" || this.isP(e, ";") || e.nlBefore))
      throw new Le(e, `Unexpected \`${e.text}\` after the end of a statement.`);
  }
  statement() {
    const e = this.peek();
    if (e.kind === "ident" && (e.text === "const" || e.text === "let")) {
      this.next();
      const s = this.next();
      if (s.kind !== "ident") throw new Le(s, "Expected a binding name.");
      this.expectP("=");
      const r = this.expr();
      return this.endStatement(), {
        k: "binding",
        decl: e.text,
        name: s.text,
        nameRange: this.r(s, s),
        expr: r,
        range: this.r(e, r.range)
      };
    }
    if (e.kind === "ident" && this.isP(this.peek(1), ":") && Es(e.text) === void 0) {
      this.next(), this.next();
      const s = this.expr();
      return this.endStatement(), { k: "output", label: e.text, labelRange: this.r(e, e), expr: s, range: this.r(e, s.range) };
    }
    const t = this.expr();
    return this.endStatement(), { k: "expr", expr: t, range: t.range };
  }
  expr() {
    if (++this.depth > Uh) throw new Le(this.peek(), "Expression nests too deeply.", "E-LIMIT-DEPTH");
    try {
      let e = this.mult();
      for (; this.isP(this.peek(), "+") || this.isP(this.peek(), "-"); ) {
        const s = this.next().text, r = this.mult();
        e = { k: "binary", op: s, left: e, right: r, range: this.r(e.range, r.range) };
      }
      const t = this.peek();
      if (this.isP(t, "?"))
        throw new Le(t, "Conditionals are not allowed in a Tartlet document.", "E-LX-CONTROL");
      if (this.isP(t, "="))
        throw new Le(t, "Assignment is allowed only in a fresh `const` or `let` binding.", "E-LX-ASSIGN");
      return e;
    } finally {
      this.depth--;
    }
  }
  mult() {
    let e = this.unary();
    for (; this.isP(this.peek(), "*") || this.isP(this.peek(), "/"); ) {
      const t = this.next().text, s = this.unary();
      e = { k: "binary", op: t, left: e, right: s, range: this.r(e.range, s.range) };
    }
    return e;
  }
  unary() {
    const e = this.peek();
    if (this.isP(e, "-") || this.isP(e, "+")) {
      this.next();
      const t = this.unary();
      return { k: "unary", op: e.text, arg: t, range: this.r(e, t.range) };
    }
    return this.postfix();
  }
  postfix() {
    let e = this.primary();
    for (; ; ) {
      const t = this.peek();
      if (this.isP(t, ".")) {
        this.next();
        const s = this.next();
        if (s.kind !== "ident") throw new Le(s, "Expected a method name after `.`.");
        e = { k: "member", object: e, name: s.text, nameRange: this.r(s, s), range: this.r(e.range, s) };
      } else if (this.isP(t, "(") && !t.nlBefore) {
        const s = this.list("(", ")");
        e = { k: "call", callee: e, args: s.items, range: { start: e.range.start, end: s.end } };
      } else {
        if (this.isP(t, "[") && !t.nlBefore)
          throw new Le(t, "Computed member access `a[b]` is not allowed.", "E-LX-MEMBER");
        return e;
      }
    }
  }
  list(e, t) {
    this.expectP(e);
    const s = [];
    for (; !this.isP(this.peek(), t); ) {
      const o = this.peek();
      if (this.isP(o, "...")) {
        this.next();
        const i = this.expr();
        s.push({ k: "spread", arg: i, range: { start: o.start, end: i.range.end } });
      } else
        s.push(this.expr());
      if (!this.isP(this.peek(), ",")) break;
      this.next();
    }
    const r = this.expectP(t).end;
    return { items: s, end: r };
  }
  /** Whether the bracket group opening at the current token is directly followed by `=>`. */
  arrowAhead() {
    let e = 0;
    for (let t = this.i; t < this.toks.length; t++) {
      const s = this.toks[t];
      if (!s || s.kind === "eof") return !1;
      if (s.kind === "punct") {
        if ("([{".includes(s.text)) e++;
        else if (")]}".includes(s.text) && --e <= 0) {
          const r = this.toks[t + 1];
          return r !== void 0 && this.isP(r, "=>");
        }
      }
    }
    return !1;
  }
  /** Parses `(a, b = 2) =>`. Defaults are expressions; the checker requires them to be constant (TS-48). */
  arrowParams() {
    this.expectP("(");
    const e = [];
    for (; !this.isP(this.peek(), ")"); ) {
      const t = this.next();
      if (t.kind !== "ident") throw new Le(t, "Expected a parameter name.");
      const s = Es(t.text);
      if (s) throw new Le(t, `\`${t.text}\` is not allowed in a Tartlet document.`, s);
      let r;
      if (this.isP(this.peek(), "=") && (this.next(), r = this.expr()), e.push({ name: t.text, range: this.r(t, t), ...r ? { default: r } : void 0 }), !this.isP(this.peek(), ",")) break;
      this.next();
    }
    return this.expectP(")"), this.expectP("=>"), e;
  }
  /** Parses a lambda body after `=>`. Block bodies must be exactly `{ return expr; }`. */
  lambdaRest(e, t) {
    const s = e[0], r = {
      param: s?.name ?? null,
      paramRange: s?.range ?? { start: t, end: t + 1 },
      params: e
    };
    if (this.isP(this.peek(), "{")) {
      const i = this.i;
      try {
        return this.blockLambda(r, t);
      } catch (a) {
        throw a instanceof Le && this.skipBlock(i), a;
      }
    }
    const o = this.expr();
    return { k: "lambda", ...r, body: o, block: !1, range: { start: t, end: o.range.end } };
  }
  /** Moves past the bracket group opened at token index `open`, or to end of input. */
  skipBlock(e) {
    this.i = e;
    let t = 0;
    for (; ; ) {
      const s = this.next();
      if (s.kind === "eof") return;
      if (s.kind === "punct" && "([{".includes(s.text)) t++;
      else if (s.kind === "punct" && ")]}".includes(s.text) && --t <= 0) return;
    }
  }
  blockLambda(e, t) {
    this.next();
    const s = this.peek();
    if (!(s.kind === "ident" && s.text === "return"))
      throw new Le(s, "A function block may contain only a single `return`.", "E-LX-LAMBDA");
    this.next();
    const r = this.expr();
    this.isP(this.peek(), ";") && this.next();
    const o = this.peek();
    if (!this.isP(o, "}"))
      throw new Le(o, "A function block may contain only a single `return`.", "E-LX-LAMBDA");
    return this.next(), { k: "lambda", ...e, body: r, block: !0, range: { start: t, end: o.end } };
  }
  primary() {
    const e = this.peek();
    switch (e.kind) {
      case "num":
        return this.next(), { k: "num", text: e.text, range: this.r(e, e) };
      case "str": {
        this.next();
        const t = e.text.length >= 2 && e.text.endsWith(e.text.charAt(0));
        return {
          k: "str",
          value: e.text.slice(1, t ? -1 : void 0),
          contentStart: e.start + 1,
          quote: e.text.charAt(0),
          range: this.r(e, e)
        };
      }
      case "ident": {
        const t = Es(e.text);
        if (t) throw new Le(e, `\`${e.text}\` is not allowed in a Tartlet document.`, t);
        return e.text === "true" || e.text === "false" ? (this.next(), { k: "bool", value: e.text === "true", range: this.r(e, e) }) : this.isP(this.peek(1), "=>") ? (this.next(), this.next(), this.lambdaRest([{ name: e.text, range: this.r(e, e) }], e.start)) : (this.next(), { k: "ident", name: e.text, range: this.r(e, e) });
      }
      case "punct":
        if (e.text === "(") {
          if (this.arrowAhead()) return this.lambdaRest(this.arrowParams(), e.start);
          this.next();
          const t = this.expr();
          return this.expectP(")"), t;
        }
        if (e.text === "[") {
          const t = this.list("[", "]");
          return { k: "array", items: t.items, range: { start: e.start, end: t.end } };
        }
        throw e.text === "{" ? new Le(e, "Object literals are not supported yet.", "E-NOT-YET") : new Le(e, `Unexpected \`${e.text}\`.`);
      default:
        throw new Le(e, "Unexpected end of input.");
    }
  }
}
function lo(n, e, t) {
  let s = 0;
  for (let r = e; r < t; r++) {
    const o = n.charCodeAt(r);
    o < 128 ? s += 1 : o < 2048 ? s += 2 : o >= 55296 && o < 56320 && r + 1 < t ? (s += 4, r++) : s += 3;
  }
  return s;
}
class hr {
  constructor(e) {
    this.text = e;
    for (let t = 0; t < e.length; t++)
      if (e.charCodeAt(t) === 10) {
        const s = this.starts[this.starts.length - 1] ?? 0;
        this.byteStarts.push((this.byteStarts[this.byteStarts.length - 1] ?? 0) + lo(e, s, t + 1)), this.starts.push(t + 1);
      }
  }
  starts = [0];
  byteStarts = [0];
  position(e) {
    const t = Math.max(0, Math.min(e, this.text.length));
    let s = 0, r = this.starts.length - 1;
    for (; s < r; ) {
      const i = s + r + 1 >> 1;
      (this.starts[i] ?? 0) <= t ? s = i : r = i - 1;
    }
    const o = this.starts[s] ?? 0;
    return { line: s, col: t - o, byte: (this.byteStarts[s] ?? 0) + lo(this.text, o, t) };
  }
  index(e) {
    return (this.starts[e.line] ?? this.text.length) + e.col;
  }
  lineText(e) {
    const t = this.starts[e] ?? this.text.length, s = this.starts[e + 1] ?? this.text.length + 1;
    return this.text.slice(t, s - 1);
  }
}
function Q(...n) {
  let e = 2166136261, t = 2654435769;
  const s = (r) => {
    e = Math.imul(e ^ r, 16777619), t = Math.imul(t ^ r, 1540483477), t ^= t >>> 15;
  };
  for (const r of n) {
    const o = r.length;
    s(o & 255), s(o >>> 8 & 255), s(o >>> 16 & 255);
    for (let i = 0; i < o; i++) {
      const a = r.charCodeAt(i);
      s(a & 255), s(a >>> 8);
    }
  }
  return e = uo(e ^ t), t = uo(t ^ e), ho(e) + ho(t);
}
function uo(n) {
  return n ^= n >>> 16, n = Math.imul(n, 2246822507), n ^= n >>> 13, n = Math.imul(n, 3266489909), n ^= n >>> 16, n >>> 0;
}
function ho(n) {
  return (n >>> 0).toString(16).padStart(8, "0");
}
function Yh(n, e, t) {
  return Q("tartlet-root", n, e, t ?? "default");
}
function et(...n) {
  return parseInt(Q(...n).slice(0, 13), 16) / 4503599627370496;
}
const _e = { kind: "pattern", of: "controls" }, Kh = { kind: "error" }, Qh = /* @__PURE__ */ new Set(["s"]), Dn = /* @__PURE__ */ new Set(["n", "note", "freq"]), fo = /* @__PURE__ */ new Set(["note", "freq"]), Zh = /* @__PURE__ */ new Map([
  ["scale", Dn],
  ["transpose", fo],
  ["octave", fo],
  ["invert", Dn],
  ["sequence", Dn],
  ["rowform", Dn]
]), Jh = /* @__PURE__ */ new Set([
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
]), ef = /* @__PURE__ */ new Set(["none", "harmonics", "bands"]), Ji = new Set(xi), po = new Set(tr), mo = /* @__PURE__ */ new Map([
  ["scomb", "comb"],
  ["sgate", "gate"],
  ["sshift", "shift"]
]), ea = new Set(nr), go = /* @__PURE__ */ new Map([
  ["fir", { names: nr, fallback: "none" }],
  ["firlen", { names: Fc, fallback: "medium" }],
  ["body", { names: Ei, fallback: "none" }],
  ["cab", { names: Vc, fallback: "none" }],
  ["curve", { names: sr, fallback: "none" }],
  ["envcurve", { names: zc, fallback: "lin" }],
  ["cavity", { names: rr, fallback: "none" }],
  ["material", { names: Si, fallback: "wood" }],
  ["spaceshape", { names: Ai, fallback: "box" }],
  ["spacemat", { names: Ti, fallback: "plaster" }]
]), gn = /* @__PURE__ */ new Set(["model"]), bo = /* @__PURE__ */ new Map([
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
  ["spaceshape", { owner: "space", modes: gn }],
  ["spacesize", { owner: "space", modes: gn }],
  ["spaceratio", { owner: "space", modes: gn }],
  ["spacemat", { owner: "space", modes: gn }],
  ["spacesrc", { owner: "space", modes: gn }]
]), Ss = /* @__PURE__ */ new Map([
  ["fir", ea],
  ["body", new Set(Ei)],
  ["space", Ji],
  ["curve", new Set(sr)],
  ["cavity", new Set(rr)]
]), tf = /* @__PURE__ */ new Set(["cavsrc", "cavmic", "spacesrc"]), nf = /* @__PURE__ */ new Set([
  "spaceshape",
  "spacesize",
  "spaceratio",
  "spacemat",
  "spacesrc"
]), sf = new Set(Cc), vo = oe(1), rf = { kind: "function", fn: { kind: "ref", fn: "rev", args: [] } }, of = /* @__PURE__ */ new Set([
  "range",
  "paramRange",
  "nameRange",
  "contentStart",
  "quote",
  "block"
]), Wt = /* @__PURE__ */ new Set([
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
]), St = /* @__PURE__ */ new Set(["__proto__", "constructor", "prototype"]), af = /* @__PURE__ */ new Set([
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
]), cf = /* @__PURE__ */ new Set(["binaural", "isochronic", "irate"]), yo = [3, 30], lf = 150, uf = /* @__PURE__ */ new Set(["iphase", "irate"]), hf = /* @__PURE__ */ new Set(["dichotic", "icorr"]), ff = /* @__PURE__ */ new Set(["comp", "compratio", "compknee", "compattack", "comprelease"]), df = new Set(yi), pf = new Set(wi), mf = new Set(ki), wo = /* @__PURE__ */ new Set([
  ...yi,
  ...wi,
  ...ki,
  ...gi,
  ...Mi
]);
function gf(n) {
  return df.has(n) ? "osc" : pf.has(n) ? "noise" : mf.has(n) ? "drum" : "other";
}
const ko = /* @__PURE__ */ new Set(["sections", "exceptSections", "atStart", "atEnd", "variant"]);
function Bn(n) {
  const e = Math.round(n);
  if (e < 60) return `${String(e)} s`;
  const t = Math.floor(e / 60), s = e % 60;
  return s === 0 ? `${String(t)} min` : `${String(t)} min ${String(s)} s`;
}
function bf(n, e) {
  const t = n.tempoMap;
  return t && t.length > 0 ? Kn(t, n.cps).seconds(e) : e / F(n.cps);
}
function yd(n, e) {
  const t = n.settings.song;
  let s = t ? F(t.cycles) : 0;
  if (!t && e)
    for (const r of Object.values(e)) r !== null && (s = Math.max(s, r));
  return s > 0 ? { cycles: s, seconds: bf(n.settings, s) } : null;
}
const As = { scope: /* @__PURE__ */ new Map() };
class Fn extends Error {
  constructor() {
    super("function expansion limit reached");
  }
}
function Mo(n, e) {
  return `${n}@${String(e.start)}:${String(e.end)}`;
}
function xo(n) {
  return JSON.stringify(n, (e, t) => of.has(e) ? void 0 : t);
}
function vf(n) {
  const e = new hr(n);
  return (t) => e.position(t);
}
function yf(n) {
  let e = 0;
  for (let t = 0; t < n.length; t++) {
    const s = n.charCodeAt(t);
    e += s < 128 ? 1 : s < 2048 ? 2 : s >= 55296 && s < 56320 ? (t++, 4) : 3;
  }
  return e;
}
function Eo(n) {
  let e = n;
  for (; ; )
    if (e.k === "call") e = e.callee;
    else if (e.k === "member") e = e.object;
    else return e;
}
function wf(n) {
  let e = n;
  for (; e.k === "call" && e.callee.k === "member"; ) {
    const t = e.args[0];
    if (e.callee.name === "label" && t?.k === "str") return t.value;
    e = e.callee.object;
  }
}
function nt(n, e) {
  switch (n.t) {
    case "atom":
      e.push(n);
      return;
    case "rest":
      return;
    case "seq":
      for (const t of n.steps) nt(t.body, e);
      return;
    case "stack":
    case "poly":
      for (const t of n.layers) nt(t, e);
      return;
    case "alt":
    case "choice":
      for (const t of n.items) nt(t, e);
      return;
  }
}
function bn(n) {
  if (n.kind === "const") return n.value.t === "num" ? [F(n.value.v)] : [];
  if (n.kind !== "pattern") return [];
  const e = n.node;
  if (e.kind === "pure") return e.value.t === "num" ? [F(e.value.v)] : [];
  if (e.kind !== "mini") return [];
  const t = [];
  return nt(e.ast, t), t.flatMap((s) => {
    const r = Ae(s.text);
    return r ? [F(r)] : [];
  });
}
function vn(n) {
  if (n.kind === "const") return n.value.t === "str" ? [n.value.v] : [];
  if (n.kind !== "pattern") return [];
  const e = n.node;
  if (e.kind === "pure") return e.value.t === "str" ? [e.value.v] : [];
  if (e.kind !== "mini") return [];
  const t = [];
  return nt(e.ast, t), t.map((s) => s.text);
}
function Vn(n) {
  return n.kind === "const" || n.kind === "pattern" && (n.node.kind === "pure" || n.node.kind === "mini");
}
function kf(n, e) {
  const t = { ...Qo, ...e.limits }, s = new hr(n), r = (l) => ({ start: s.position(l.start), end: s.position(l.end) }), o = [];
  if (n.length > t.maxSourceBytes || yf(n) > t.maxSourceBytes) {
    const l = {
      id: "E-LIMIT-SOURCE",
      severity: "error",
      message: `Source exceeds ${String(t.maxSourceBytes)} bytes.`,
      range: r({ start: 0, end: 0 }),
      effect: "program-rejected"
    };
    return {
      program: Mf([l]),
      diagnostics: [l],
      tree: { source: n, statements: [], comments: [], diagnostics: [] }
    };
  }
  const i = Hh(n);
  for (const l of i.diagnostics)
    o.push({ id: l.id, severity: "error", message: l.message, range: r(l.range), effect: "subtree-muted" });
  const a = new xf(e.registry ?? pi, r, o, t);
  return a.run(i), a.checkVocal(), e.catalog && a.checkResources(e.catalog), a.checkAdvisories(), a.checkLength(e.minSeconds), !a.outputs.some((l) => l.status === "ok") && o.some((l) => l.severity === "error") && o.push({
    id: "E-PROGRAM-EMPTY",
    severity: "error",
    message: "Nothing in this document can play.",
    range: r({ start: 0, end: 0 }),
    effect: "program-rejected"
  }), { program: {
    irVersion: "tartlet/1",
    source: { hash: Q(n), length: n.length },
    settings: {
      cps: a.cps,
      ...a.tempoMap ? { tempoMap: a.tempoMap } : void 0,
      ...a.songSettings ? { song: a.songSettings } : void 0,
      ...e.seed !== void 0 ? { seed: e.seed } : void 0,
      meta: /* @__PURE__ */ Object.create(null)
    },
    bindings: a.bindings,
    outputs: a.outputs,
    resources: a.resources,
    ...a.liveParamDecls.length > 0 ? { params: a.liveParamDecls } : void 0,
    ...a.advisories.length > 0 ? { advisories: a.advisories } : void 0,
    diagnostics: o
  }, diagnostics: o, tree: i };
}
function Mf(n) {
  return {
    irVersion: "tartlet/1",
    settings: { cps: oe(1, 2), meta: /* @__PURE__ */ Object.create(null) },
    bindings: [],
    outputs: [],
    resources: [],
    diagnostics: n
  };
}
class xf {
  constructor(e, t, s, r) {
    this.reg = e, this.sr = t, this.diags = s, this.limits = r;
  }
  cps = oe(1, 2);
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
  ctx = As;
  /** IR lambda parameter ids enclosing the node being lowered, used to keep ids unique (TS-51). */
  irParams = [];
  /** Function expansions in progress, innermost last. */
  frames = [];
  /** The definition being checked on its own, if any (TS-50). */
  dry;
  defLabel;
  expandCount = 0;
  /** Set when a constant fold touched a placeholder parameter. */
  taint = !1;
  seenDiags = /* @__PURE__ */ new Set();
  sizes = /* @__PURE__ */ new WeakMap();
  tempoSeen = !1;
  mapSeen = !1;
  outputLabel;
  errored = !1;
  /** The shared timeline from `song(…)` (docs/long_compositions.md). */
  song = void 0;
  songBroken = !1;
  /** Full section names that some `.sections` or `.exceptSections` plays in. */
  songPlayed = /* @__PURE__ */ new Set();
  /** Set when an output statement plays without restricting itself to sections. */
  songEverywhere = !1;
  songUsed = !1;
  /** Length of the longest form in cycles, for W-SONG-SHORT without a song (P6). */
  formCycles = 0;
  run(e) {
    for (const s of e.statements)
      s.k !== "expr" || !this.isSong(s.expr) || (this.resetErrored(), this.resetState(), this.outputLabel = void 0, this.songDirective(s.expr));
    let t = 0;
    for (const s of e.statements) {
      if (this.resetErrored(), this.resetState(), s.k === "error") continue;
      if (s.k === "binding") {
        this.outputLabel = void 0, this.binding(s);
        continue;
      }
      if (this.outputLabel = void 0, s.k === "expr" && this.directive(s.expr)) continue;
      const o = s.k === "output" && s.label !== "$" ? s.label : wf(s.expr);
      if (o !== void 0) {
        if (this.labels.has(o)) {
          this.diag(
            "E-NAME-DUP",
            "error",
            `Output \`${o}\` is already defined (TS-6).`,
            s.k === "output" ? s.labelRange : s.range,
            "output-muted"
          );
          continue;
        }
        this.labels.add(o);
      }
      const i = o ?? `$${String(t++)}`;
      this.outputLabel = i, this.resetSongUsed();
      const a = this.guarded(s.range, () => this.pattern(s.expr, Q("output", i)));
      this.songUsed || (this.songEverywhere = !0);
      const c = this.songOnce(a);
      this.outputs.push({
        id: Q("out", i),
        label: i,
        expr: c,
        status: this.errored ? "muted-error" : "ok"
      });
    }
    this.outputLabel = void 0, this.songReport();
  }
  /** The song as carried by the Program settings. */
  get songSettings() {
    const e = this.song;
    return e ? { cycles: e.total, once: e.once } : void 0;
  }
  /** Deduplicated live parameter declarations recorded across the program. */
  get liveParamDecls() {
    return [...this.liveParams.values()].map((e) => e.decl);
  }
  seconds(e) {
    const t = this.tempoMap;
    return t ? Kn(t, this.cps).seconds(e) : e / F(this.cps);
  }
  /** W-SONG-SHORT when the host set a target length and the piece falls short of it (P6). */
  checkLength(e) {
    if (e === void 0 || !(e > 0) || !this.outputs.some((i) => i.status === "ok")) return;
    this.resetState(), this.outputLabel = void 0;
    const t = this.song, s = t ? F(t.total) : this.formCycles, r = t?.range ?? { start: 0, end: 0 };
    if (s <= 0) {
      this.diag(
        "W-SONG-SHORT",
        "warning",
        `This piece has no song("…") timeline or form, so it is a short loop. Aim for at least ${Bn(e)}.`,
        r,
        "none"
      );
      return;
    }
    const o = this.seconds(s);
    o < e && this.diag(
      "W-SONG-SHORT",
      "warning",
      `This piece lasts ${Bn(o)}, shorter than the target of ${Bn(e)}. Add sections or make them longer.`,
      r,
      "none"
    );
  }
  resetSongUsed() {
    this.songUsed = !1;
  }
  isSong(e) {
    return e.k === "call" && e.callee.k === "ident" && this.reg.lookup(e.callee.name)?.entry.id === "song";
  }
  /** With `song(…, "once")`, every playable track falls silent at the end of the song. */
  songOnce(e) {
    const t = this.song;
    return !t?.once || this.errored ? e : {
      kind: "transform",
      id: Q(e.id, "song-once"),
      range: e.range,
      type: e.type,
      fn: "exit",
      target: e,
      args: [{ kind: "const", value: { t: "num", v: t.total } }]
    };
  }
  songDirective(e) {
    if (this.song || this.songBroken) {
      this.diag("E-NAME-DUP", "error", "A document has at most one `song`.", e.range, "none");
      return;
    }
    const t = e.args[0];
    if (t?.k !== "str") {
      this.songBroken = !0, this.diag(
        "E-ARG-TYPE",
        "error",
        '`song` needs a constant layout string, as in song("intro@4 verse@16 chorus@16").',
        e.range,
        "none"
      );
      return;
    }
    const s = tl(t.value);
    if ("error" in s) {
      this.songBroken = !0, this.diag(
        "E-ARG-GRAMMAR",
        "error",
        s.error.message,
        { start: t.contentStart + s.error.range[0], end: t.contentStart + s.error.range[1] },
        "none"
      );
      return;
    }
    let r = !1;
    const o = e.args[1];
    o?.k === "str" && (o.value === "once" || o.value === "loop") ? r = o.value === "once" : o && this.diag(
      "W-ARG-MODE",
      "warning",
      'The second argument of `song` is "loop" or "once". The song loops.',
      o.range,
      "none"
    );
    let i = J;
    const a = s.sections.map((c) => {
      const l = {
        name: c.name,
        primes: c.primes,
        full: c.name + "'".repeat(c.primes),
        len: c.len,
        lenText: c.lenText,
        start: i,
        textRange: { start: t.contentStart + c.range[0], end: t.contentStart + c.range[1] }
      };
      return i = X(i, c.len), l;
    });
    this.song = { sections: a, total: s.total, once: r, range: e.range };
  }
  /** I-SONG-LENGTH, and W-SONG-UNUSED for sections no track plays in. */
  songReport() {
    const e = this.song;
    if (!e) return;
    this.resetState(), this.outputLabel = void 0;
    const t = this.tempoMap, s = t ? Kn(t, this.cps).seconds(F(e.total)) : F(e.total) / F(this.cps);
    if (this.diag(
      "I-SONG-LENGTH",
      "info",
      `This song lasts ${String(F(e.total))} cycles (${Bn(s)} ${t ? "with the tempo map" : "at the set tempo"}) and then ${e.once ? "ends" : "repeats"}.`,
      e.range,
      "none"
    ), this.songEverywhere || this.outputs.length === 0) return;
    const r = /* @__PURE__ */ new Set();
    for (const o of e.sections)
      this.songPlayed.has(o.full) || r.has(o.full) || (r.add(o.full), this.diag(
        "W-SONG-UNUSED",
        "warning",
        `No track plays in section \`${o.full}\`, so it is silent.`,
        o.textRange,
        "none"
      ));
  }
  songFor(e, t) {
    if (this.song) return this.song;
    this.diag(
      "E-ARG-MISSING",
      "error",
      this.songBroken ? `\`${e}\` uses the song, but the \`song\` directive has errors.` : `\`${e}\` needs a song("…") directive that names the sections, as in song("verse@8 chorus@8").`,
      t,
      "subtree-muted"
    );
  }
  /** A generated `form` over `parts`, with numbered parts in its layout. */
  songForm(e, t, s, r, o, i) {
    return {
      kind: "transform",
      id: e,
      range: this.sr(t),
      type: i,
      fn: "form",
      target: {
        kind: "combine",
        id: Q(s, "song", "parts"),
        range: this.sr(t),
        type: _e,
        op: "stack",
        children: r
      },
      args: [{ kind: "const", value: { t: "str", v: o } }]
    };
  }
  windowsNode(e, t, s, r, o, i) {
    const a = t.map(([c, l]) => `${Ue(c)} ${Ue(l)}`).join(" ");
    return {
      kind: "transform",
      id: r,
      range: this.sr(o),
      type: e.type,
      fn: "inWindows",
      target: e,
      args: [
        { kind: "const", value: { t: "str", v: a } },
        s,
        { kind: "const", value: { t: "num", v: i.once ? J : i.total } }
      ]
    };
  }
  /** `.sections`, `.exceptSections`, `.atStart`, `.atEnd` and `.variant`. */
  songMethod(e, t, s, r, o, i) {
    const a = this.salted(t.id), c = Q(a, e.id), l = this.lowerArgs(e, s, r, a, i);
    if (!l) return this.errorNode("E-ARG-TYPE", r, t);
    if (e.id !== "sections" && e.id !== "exceptSections")
      return this.edgeCall(e.id, t, l, r, o, c, i);
    const h = this.resolve(s[0]);
    if (h === "abstract") return t;
    if (h?.k !== "str")
      return this.reject(
        "E-ARG-TYPE",
        `\`${i}\` needs a constant string of section names, as in ${i}("chorus").`,
        h?.range ?? r,
        r,
        t
      );
    const u = this.songFor(i, o);
    if (!u) return this.errorNode("E-ARG-MISSING", r, t);
    const f = nl(h.value);
    if ("error" in f) return this.grammarError(h, f.error, r);
    const d = (y, g) => g.name === y.name && (y.primes === 0 || g.primes === y.primes);
    let m = !1;
    for (const y of f.names)
      u.sections.some((g) => d(y, g)) || (m = !0, this.diag(
        "E-ARG-MISSING",
        "error",
        `The song has no section \`${y.name}${"'".repeat(y.primes)}\`.`,
        { start: h.contentStart + y.range[0], end: h.contentStart + y.range[1] },
        "subtree-muted"
      ));
    if (m) return this.errorNode("E-ARG-MISSING", r, t);
    const w = e.id === "exceptSections";
    this.songUsed = !0;
    const v = u.sections.map((y) => {
      const g = f.names.some((p) => d(p, y)) !== w;
      return g && this.songPlayed.add(y.full), `#${g ? "0" : "1"}${"'".repeat(y.primes)}@${y.lenText}`;
    }).join(" "), E = {
      kind: "silence",
      id: Q(a, "song", "silence"),
      range: this.sr(r),
      type: _e
    };
    return this.songForm(c, r, a, [t, E], v, t.type);
  }
  edgeCall(e, t, s, r, o, i, a) {
    const c = this.song;
    if (!c)
      return this.diag(
        "W-ARG-UNSUPPORTED",
        "warning",
        `\`${a}\` only works with a song("…") directive; it has no effect here.`,
        { start: o.start, end: r.end },
        "none"
      ), t;
    if (e === "variant") {
      const d = s.filter((w) => w.kind === "function");
      let m = t;
      return d.forEach((w, v) => {
        const E = c.sections.filter((y) => y.primes > 0 && Math.min(y.primes, d.length) - 1 === v).map((y) => [y.start, X(y.start, y.len)]);
        E.length > 0 && (m = this.windowsNode(m, E, w, Q(i, String(v)), r, c));
      }), m;
    }
    const l = s[0], h = s[1], u = l?.kind === "const" && l.value.t === "num" ? l.value.v : null;
    if (u === null || h?.kind !== "function" || !ae(J, u)) return t;
    const f = c.sections.map((d) => {
      const m = Bt(u, d.len), w = X(d.start, d.len);
      return e === "atStart" ? [d.start, X(d.start, m)] : [ce(w, m), w];
    });
    return this.windowsNode(t, f, h, i, r, c);
  }
  /** `bysec("intro:.4 *:.9")`: a form over constant parts, one per distinct value. */
  bysecCall(e, t, s, r, o) {
    if (!this.lowerArgs(e, t, s, r, "bysec")) return this.errorNode("E-ARG-TYPE", s);
    const a = this.resolve(t[0]);
    if (a === "abstract")
      return { kind: "silence", id: Q(r, "silence"), range: this.sr(s), type: _e };
    if (a?.k !== "str")
      return this.reject(
        "E-ARG-TYPE",
        '`bysec` needs a constant string of section values, as in bysec("verse:.6 *:.9").',
        a?.range ?? s,
        s
      );
    const c = this.songFor("bysec", s);
    if (!c) return this.errorNode("E-ARG-MISSING", s);
    const l = sl(a.value);
    if ("error" in l) return this.grammarError(a, l.error, s);
    let h = !1;
    for (const y of l.entries)
      y.name !== "*" && (c.sections.some((g) => g.name === y.name && (y.primes === 0 || g.primes === y.primes)) || (h = !0, this.diag(
        "E-ARG-MISSING",
        "error",
        `The song has no section \`${y.name}${"'".repeat(y.primes)}\`.`,
        { start: a.contentStart + y.range[0], end: a.contentStart + y.range[1] },
        "subtree-muted"
      )));
    if (h) return this.errorNode("E-ARG-MISSING", s);
    const u = l.entries, f = (y) => (u.find((g) => g.name === y.name && g.primes === y.primes) ?? u.find((g) => g.name === y.name && g.primes === 0) ?? u.find((g) => g.name === "*"))?.value ?? "", d = [], m = c.sections.map((y) => {
      const g = f(y);
      let p = d.indexOf(g);
      return p < 0 && (p = d.length, d.push(g)), `#${String(p)}${"'".repeat(y.primes)}@${y.lenText}`;
    }).join(" "), v = { kind: "pattern", of: d.every((y) => y === "" || Ae(y) !== null) ? "number" : "string" }, E = d.map((y, g) => {
      const p = Ae(y);
      return {
        kind: "pure",
        id: Q(r, "bysec", String(g)),
        range: this.sr(s),
        type: v,
        value: p ? { t: "num", v: p } : { t: "str", v: y }
      };
    });
    return this.songForm(o, s, r, E, m, v);
  }
  /**
   * Clears the per-statement error flag. A method call keeps TypeScript from narrowing
   * `errored` to `false` for the rest of the statement.
   */
  resetErrored() {
    this.errored = !1;
  }
  /**
   * Clears the placeholder taint flag before a constant fold. A method call keeps TypeScript
   * from narrowing `taint` to `false`, since `fold` may set it.
   */
  resetTaint() {
    this.taint = !1;
  }
  resetState() {
    this.ctx = As, this.irParams.length = 0, this.frames.length = 0, this.dry = void 0, this.defLabel = void 0, this.expandCount = 0;
  }
  binding(e) {
    if (St.has(e.name) || Wt.has(e.name)) {
      this.diag(
        "E-LX-PROTO",
        "error",
        `\`${e.name}\` cannot be used as a binding name.`,
        e.nameRange,
        "subtree-muted"
      );
      return;
    }
    if (this.bindingIndex.has(e.name) || this.functions.has(e.name)) {
      this.diag("E-NAME-DUP", "error", `\`${e.name}\` is already declared.`, e.nameRange, "subtree-muted");
      return;
    }
    if (this.reg.lookup(e.name)) {
      this.diag(
        "E-NAME-SHADOW",
        "error",
        `\`${e.name}\` is a built-in name. Choose another name.`,
        e.nameRange,
        "subtree-muted"
      );
      return;
    }
    if (e.expr.k === "lambda") {
      this.defineFunction(e.name, e.expr, e.range);
      return;
    }
    const t = this.guarded(e.range, () => this.pattern(e.expr, Q("bind", e.name))), s = Q("binding", e.name);
    this.bindings.push({ id: s, name: e.name, expr: t }), this.bindingExprs.set(s, t), this.bindingIndex.set(e.name, { id: s, errored: this.errored }), t.kind === "pure" && t.value.t === "num" && !this.hasLiveParam(t) && this.constBindings.set(e.name, t.value.v);
  }
  /** Whether a lowered node or any referenced binding contains a live `param(...)` node. */
  hasLiveParam(e, t = 0) {
    if (t > 64) return !1;
    switch (e.kind) {
      case "param":
        return !0;
      case "ref": {
        if (e.binding.startsWith("param:")) return !1;
        const s = this.bindingExprs.get(e.binding);
        return s ? this.hasLiveParam(s, t + 1) : !1;
      }
      case "combine":
        return e.children.some((s) => this.hasLiveParam(s, t + 1));
      case "transform":
        return this.hasLiveParam(e.target, t + 1) || e.args.some(
          (s) => s.kind === "pattern" && this.hasLiveParam(s.node, t + 1) || s.kind === "function" && s.fn.kind === "lambda" && this.hasLiveParam(s.fn.body, t + 1)
        );
      case "control":
        return e.target !== null && this.hasLiveParam(e.target, t + 1) || e.value.kind === "pattern" && this.hasLiveParam(e.value.node, t + 1);
      case "error":
        return e.recovered ? this.hasLiveParam(e.recovered, t + 1) : !1;
      default:
        return !1;
    }
  }
  /** Runs a lowering, turning an exhausted expansion budget into E-LIMIT-EXPAND (TS-52). */
  guarded(e, t) {
    try {
      return t();
    } catch (s) {
      if (!(s instanceof Fn)) throw s;
      return this.frames.length = 0, this.diag(
        "E-LIMIT-EXPAND",
        "error",
        `Function calls here expand to more than ${String(this.limits.maxExpandedNodes)} nodes. Track muted.`,
        e,
        "output-muted"
      ), this.errorNode("E-LIMIT-EXPAND", e);
    }
  }
  // ---- user functions (TS-48 to TS-52)
  /** Checks a definition once, with placeholder parameters, and records it (TS-50). */
  defineFunction(e, t, s) {
    this.defLabel = e;
    const r = {
      name: e,
      lambda: t,
      range: s,
      defHash: Q("fn", xo(t)),
      errored: !1,
      dryKeys: /* @__PURE__ */ new Set()
    }, o = /* @__PURE__ */ new Map(), i = [];
    for (const a of t.params) {
      if (St.has(a.name) || Wt.has(a.name)) {
        this.diag("E-LX-PROTO", "error", `\`${a.name}\` cannot be used as a parameter name.`, a.range, "subtree-muted");
        continue;
      }
      if (o.has(a.name)) {
        this.diag("E-NAME-DUP", "error", `Parameter \`${a.name}\` appears twice.`, a.range, "subtree-muted");
        continue;
      }
      const c = a.default;
      c && c.k !== "str" && c.k !== "bool" && !this.fold(c) && this.diag("E-ARG-TYPE", "error", "A default must be a constant.", c.range, "subtree-muted");
      const l = { n: 0 };
      o.set(a.name, { k: "abstract", used: l }), i.push({ name: a.name, range: a.range, used: l });
    }
    if (this.dry = r, this.guarded(
      s,
      () => this.inCtx({ scope: o, salt: Q("dry", e) }, () => this.pattern(t.body, Q("fn", e)))
    ), this.dry = void 0, r.errored = this.errored, !r.errored)
      for (const a of i)
        a.used.n === 0 && this.diag("W-FN-UNUSED", "warning", `Parameter \`${a.name}\` of \`${e}\` is never used.`, a.range, "none");
    this.functions.set(e, r), this.defLabel = void 0;
  }
  /** Expands a call by lowering the body with its parameters bound (TS-48, TS-49). */
  callUser(e, t, s, r, o, i) {
    if (e.errored)
      return this.diag(
        "E-NAME-ERRORED",
        "error",
        `\`${e.name}\` has errors, so this output is muted.`,
        i,
        "output-muted"
      ), this.errorNode("E-NAME-ERRORED", o);
    const a = e.lambda.params, c = /* @__PURE__ */ new Map();
    let l = 0;
    if (t) {
      const d = a[0];
      if (!d)
        return this.diag(
          "E-ARG-TYPE",
          "error",
          `\`${e.name}\` takes no pattern, so it cannot be called on one. Call it as \`${e.name}()\`.`,
          i,
          "subtree-muted"
        ), this.errorNode("E-ARG-TYPE", o);
      c.set(d.name, t), l = 1;
    }
    let h = 0;
    for (; l < a.length; l++) {
      const d = a[l];
      if (!d) break;
      const m = r[h++];
      if (m) c.set(d.name, m);
      else if (d.default) c.set(d.name, { k: "arg", expr: d.default, ctx: As });
      else
        return this.diag("E-ARG-MISSING", "error", `\`${e.name}\` needs \`${d.name}\`.`, o, "subtree-muted"), this.errorNode("E-ARG-MISSING", o);
    }
    const u = r[h];
    u && this.diag(
      "W-ARG-EXTRA",
      "warning",
      `Extra arguments to \`${e.name}\` are ignored.`,
      u.k === "arg" ? u.expr.range : o,
      "none"
    );
    const f = Q(s, "user", e.name, e.defHash);
    this.frames.push({ def: e, callRange: o });
    try {
      return this.inCtx({ scope: c, salt: f }, () => this.pattern(e.lambda.body, f));
    } finally {
      this.frames.pop();
    }
  }
  /** A user function passed where a function value is expected (`.every(4, chop(3))`). */
  userFnValue(e, t, s, r, o) {
    const i = e.lambda.params[0];
    if (!i)
      return this.diag(
        "E-ARG-FUNCTION",
        "error",
        `\`${e.name}\` takes no pattern, so it cannot be used as a function here.`,
        o,
        "subtree-muted"
      ), null;
    const a = this.freshParam(i.name);
    this.irParams.push(a);
    try {
      const c = this.callUser(e, { k: "param", id: a }, s, t, r, o);
      return { kind: "function", fn: { kind: "lambda", param: a, body: c } };
    } finally {
      this.irParams.pop();
    }
  }
  /** `.apply(f, …args)`: lowers `f` applied to the receiver inline (TS-48). */
  applyCall(e, t, s) {
    const r = this.spreads(t), o = r[0];
    return o ? this.applyTo(
      o,
      this.ctx,
      e,
      r.slice(1).map((i) => this.thunk(i)),
      s
    ) : (this.diag("E-ARG-MISSING", "error", "`.apply` needs a function.", s, "subtree-muted"), this.errorNode("E-ARG-MISSING", s, e));
  }
  applyTo(e, t, s, r, o) {
    let i, a = [];
    if (e.k === "ident" ? i = e : e.k === "call" && e.callee.k === "ident" && (i = e.callee, a = e.args), i) {
      const c = t.scope.get(i.name);
      if (c && e.k === "ident") {
        if (c.k === "arg") return this.applyTo(c.expr, c.ctx, s, r, o);
        if (c.k === "abstract")
          return c.used.n++, s;
      }
      if (c)
        return c.k === "abstract" && c.used.n++, this.reject(
          "E-ARG-FUNCTION",
          e.k === "call" ? `\`${i.name}\` is a parameter. Pass its extra arguments to \`.apply\` instead, as in \`.apply(${i.name}, …)\`.` : `\`${i.name}\` is a pattern, not a function.`,
          i.range,
          o,
          s
        );
      const h = [...this.inCtx(t, () => this.thunks(a)), ...r], u = this.functions.get(i.name);
      if (u) return this.callUser(u, { k: "node", node: s }, s.id, h, o, i.range);
      const f = this.reg.lookup(i.name);
      return f && (f.entry.category === "transform" || f.entry.category === "tonal") && f.entry.id !== "apply" ? this.syntheticMethod(s, i.name, i.range, h, o) : this.reject("E-ARG-FUNCTION", `\`${i.name}\` is not a known transform.`, i.range, o, s);
    }
    if (e.k === "lambda") {
      const c = new Map(t.scope), l = [{ k: "node", node: s }, ...r];
      for (const [u, f] of e.params.entries()) {
        if (St.has(f.name))
          return this.reject("E-LX-PROTO", `\`${f.name}\` cannot be used as a name.`, f.range, o, s);
        const d = l[u];
        if (d) c.set(f.name, d);
        else if (f.default) c.set(f.name, { k: "arg", expr: f.default, ctx: t });
        else return this.reject("E-ARG-MISSING", `The function needs \`${f.name}\`.`, e.range, o, s);
      }
      const h = Q(s.id, "apply", Q(xo(e)));
      return this.inCtx({ scope: c, salt: h }, () => this.pattern(e.body, h));
    }
    return this.reject(
      "E-ARG-FUNCTION",
      "Expected a function such as `rev`, a named function, or `x => x.fast(2)`.",
      e.range,
      o,
      s
    );
  }
  /** Lowers `recv.name(args…)` for a registry transform reached through `.apply`. */
  syntheticMethod(e, t, s, r, o) {
    const i = /* @__PURE__ */ new Map([["#recv", { k: "node", node: e }]]), a = r.map((l, h) => {
      const u = `#arg${String(h)}`;
      return i.set(u, l), { k: "ident", name: u, range: l.k === "arg" ? l.expr.range : o };
    }), c = { k: "member", object: { k: "ident", name: "#recv", range: o }, name: t, nameRange: s, range: o };
    return this.inCtx({ ...this.ctx, scope: i }, () => this.method(c, a, o, e.id));
  }
  lookup(e) {
    return this.ctx.scope.get(e);
  }
  inCtx(e, t) {
    const s = this.ctx;
    this.ctx = e;
    try {
      return t();
    } finally {
      this.ctx = s;
    }
  }
  thunk(e) {
    return { k: "arg", expr: e, ctx: this.ctx };
  }
  thunks(e) {
    return this.spreads(e).map((t) => this.thunk(t));
  }
  /** Salts a base id inside an expansion, so each call has its own ids (TS-49). */
  salted(e) {
    return this.ctx.salt === void 0 ? e : Q(e, "in", this.ctx.salt);
  }
  /** A lambda parameter id not used by any enclosing lambda in the IR (TS-51). */
  freshParam(e) {
    let t = e;
    for (let s = 1; this.irParams.includes(t); s++) t = `${e}$${String(s)}`;
    return t;
  }
  /** Follows argument substitutions, for checks that inspect the source form. */
  resolve(e, t = this.ctx) {
    if (e?.k !== "ident") return e;
    const s = t.scope.get(e.name);
    return s?.k === "arg" ? this.resolve(s.expr, s.ctx) : s?.k === "abstract" ? "abstract" : e;
  }
  sizeOf(e) {
    const t = this.sizes.get(e);
    if (t !== void 0) return t;
    let s = 1;
    const r = (o) => {
      o.kind === "pattern" ? s += this.sizeOf(o.node) : o.kind === "function" && (o.fn.kind === "lambda" ? s += this.sizeOf(o.fn.body) : o.fn.args.forEach(r));
    };
    switch (e.kind) {
      case "combine":
        for (const o of e.children) s += this.sizeOf(o);
        break;
      case "transform":
        s += this.sizeOf(e.target), e.args.forEach(r);
        break;
      case "control":
        e.target && (s += this.sizeOf(e.target)), r(e.value);
        break;
      case "error":
        e.recovered && (s += this.sizeOf(e.recovered));
        break;
    }
    return this.sizes.set(e, s), s;
  }
  /** Counts a reused node against the expansion budget (TS-52). */
  charge(e) {
    if (this.frames.length !== 0 && (this.expandCount += this.sizeOf(e), this.expandCount > this.limits.maxExpandedNodes))
      throw new Fn();
  }
  // ---- diagnostics
  /** Resource diagnostics for every sample name used by an `s` control (idea.md §11.2). */
  checkResources(e) {
    const t = /* @__PURE__ */ new Set(), s = new Set(
      this.resources.flatMap((i) => (i.kind === "wav" || i.kind === "clip") && i.name ? [i.name] : [])
    ), r = this.resources.some((i) => i.kind === "bank"), o = (i, a) => {
      switch (i.kind) {
        case "mini": {
          if (!a) return;
          const c = [];
          nt(i.ast, c);
          for (const l of c) {
            const h = i.textOffset + l.range[0];
            if (t.has(h)) continue;
            t.add(h);
            const u = { start: h, end: i.textOffset + l.range[1] };
            if (s.has(l.text)) continue;
            const f = e.resolve(l.text);
            r && f.status !== "ok" || (f.status === "fallback" ? this.diag(
              "I-RES-FALLBACK",
              "info",
              `\`${l.text}\` is not in the kit, so it plays as \`${f.to}\`.`,
              u,
              "none"
            ) : f.status === "missing" && this.diag(
              "W-RES-MISSING",
              "warning",
              `No sound named \`${l.text}\` is available. It will be silent.`,
              u,
              "none"
            ));
          }
          return;
        }
        case "control":
          i.target && o(i.target, !1), i.value.kind === "pattern" && o(i.value.node, i.control === "s");
          return;
        case "transform":
          o(i.target, !1);
          for (const c of i.args)
            c.kind === "pattern" ? o(c.node, !1) : c.kind === "function" && c.fn.kind === "lambda" && o(c.fn.body, !1);
          return;
        case "combine":
          for (const c of i.children) o(c, a);
          return;
        case "error":
          i.recovered && o(i.recovered, a);
          return;
        default:
          return;
      }
    };
    this.outputLabel = void 0;
    for (const i of this.bindings) o(i.expr, !1);
    for (const i of this.outputs)
      this.outputLabel = i.label, o(i.expr, !1);
    this.outputLabel = void 0;
  }
  /** Syllables, vowels and voice types in constant patterns (W-ARG-PHONEME, W-ARG-VOWEL; TS-45). */
  checkVocal() {
    const e = /* @__PURE__ */ new Set(), t = (o, i) => {
      if (i.kind !== "mini" || !Jh.has(o)) return;
      const a = [];
      nt(i.ast, a);
      for (const c of a) {
        const l = i.textOffset + c.range[0];
        if (e.has(l)) continue;
        e.add(l);
        const h = { start: l, end: i.textOffset + c.range[1] };
        if (o === "syl") {
          if (Jn(c.text) !== null) continue;
          const u = _c(c.text);
          this.diag(
            "W-ARG-PHONEME",
            "warning",
            `\`${c.text}\` is not a syllable in the singing alphabet, so it is sung as \`ah\`.`,
            h,
            "none",
            u === void 0 ? void 0 : [{ title: `Replace with \`${u}\``, edits: [{ range: this.sr(h), text: u }], safe: !1 }]
          );
        } else if (o === "vowel")
          er(c.text) === void 0 && this.diag("W-ARG-VOWEL", "warning", `Unknown vowel \`${c.text}\`; \`ah\` is used.`, h, "none");
        else if (o === "earsplit")
          ef.has(c.text) || this.diag(
            "W-ARG-MODE",
            "warning",
            `Unknown earsplit mode \`${c.text}\`; use none, harmonics or bands. \`none\` is used.`,
            h,
            "none"
          );
        else if (o === "space")
          Ji.has(c.text) || this.diag(
            "W-ARG-MODE",
            "warning",
            `Unknown space \`${c.text}\`; use ${xi.join(", ")}. The plain reverb is used.`,
            h,
            "none"
          );
        else if (o === "spectral")
          po.has(c.text) || this.diag(
            "W-ARG-MODE",
            "warning",
            `Unknown spectral mode \`${c.text}\`; use ${tr.join(", ")}. \`none\` is used.`,
            h,
            "none"
          );
        else if (go.has(o)) {
          const u = go.get(o);
          u && !u.names.includes(c.text) && this.diag(
            "W-ARG-MODE",
            "warning",
            `Unknown ${o} value \`${c.text}\`; use ${u.names.join(", ")}. \`${u.fallback}\` is used.`,
            h,
            "none"
          );
        } else sf.has(c.text.toLowerCase()) || this.diag("W-ARG-VOWEL", "warning", `Unknown voice type \`${c.text}\`; \`tenor\` is used.`, h, "none");
      }
    }, s = (o) => {
      o.kind === "pattern" ? r(o.node) : o.kind === "function" && (o.fn.kind === "lambda" ? r(o.fn.body) : o.fn.args.forEach(s));
    }, r = (o) => {
      switch (o.kind) {
        case "control":
          o.target && r(o.target), o.value.kind === "pattern" && t(o.control, o.value.node), s(o.value);
          return;
        case "transform":
          r(o.target), o.args.forEach(s);
          return;
        case "combine":
          o.children.forEach(r);
          return;
        case "error":
          o.recovered && r(o.recovered);
          return;
        default:
          return;
      }
    };
    this.outputLabel = void 0;
    for (const o of this.bindings) r(o.expr);
    for (const o of this.outputs)
      this.outputLabel = o.label, r(o.expr);
    this.outputLabel = void 0;
  }
  /** Headphone, pulse and mono facts per playable output, for hosts to show warnings (TS-61, TS-68). */
  checkAdvisories() {
    const e = /* @__PURE__ */ new Map(), t = /* @__PURE__ */ new Map();
    for (const s of this.outputs) {
      if (s.status !== "ok") continue;
      const r = [], o = [], i = [], a = [], c = /* @__PURE__ */ new Set(), l = [], h = [], u = /* @__PURE__ */ new Set(), f = /* @__PURE__ */ new Set(), d = { open: !1 }, m = [], w = /* @__PURE__ */ new Map(), v = /* @__PURE__ */ new Set(), E = [], y = { send: !1 }, g = /* @__PURE__ */ new Map(), p = { open: !1 }, k = [], A = /* @__PURE__ */ new Map(), O = /* @__PURE__ */ new Map(), T = { open: !1 }, C = (x) => {
        x.kind === "pattern" ? _(x.node) : x.kind === "function" && (x.fn.kind === "lambda" ? _(x.fn.body) : x.fn.args.forEach(C));
      }, _ = (x) => {
        switch (x.kind) {
          case "control":
            if (af.has(x.control) && r.push(x), cf.has(x.control))
              for (const R of bn(x.value))
                R <= 0 || (i.push(R), R >= yo[0] && R <= yo[1] && o.push(x));
            if (x.control === "s") for (const R of vn(x.value)) c.add(R);
            if (x.control === "iphase" && bn(x.value).some((R) => R >= lf) && a.push(x), (uf.has(x.control) || x.control === "earsplit" && vn(x.value).includes("harmonics")) && l.push(x), hf.has(x.control) && h.push(x), x.control === "spectral")
              if (Vn(x.value)) for (const R of vn(x.value)) f.add(R);
              else d.open = !0;
            if (mo.has(x.control) && m.push(x), Ss.has(x.control))
              if (Vn(x.value)) {
                let R = w.get(x.control);
                R || (R = /* @__PURE__ */ new Set(), w.set(x.control, R));
                for (const $ of vn(x.value)) R.add($);
              } else
                v.add(x.control);
            bo.has(x.control) && E.push(x), x.control === "fir" && (y.fir ??= x), x.control === "spectral" && (y.spectral ??= x), x.control === "ssend" && (y.send = !0), ff.has(x.control) && (Vn(x.value) ? g.set(x.control, bn(x.value).join("|")) : p.open = !0, x.control === "comp" && (p.node ??= x)), x.control === "orbit" && k.push(...bn(x.value).map((R) => Math.round(R))), A.has(x.control) || A.set(x.control, x), nf.has(x.control) && (Vn(x.value) ? O.set(x.control, `${bn(x.value).join("|")}/${vn(x.value).join("|")}`) : T.open = !0), x.target && _(x.target), C(x.value);
            return;
          case "transform":
            _(x.target), x.args.forEach(C);
            return;
          case "combine":
            x.children.forEach(_);
            return;
          case "ref": {
            if (x.binding.startsWith("param:") || u.has(x.binding)) return;
            u.add(x.binding);
            const R = this.bindingExprs.get(x.binding);
            R && _(R);
            return;
          }
          case "error":
            x.recovered && _(x.recovered);
            return;
          default:
            return;
        }
      };
      _(s.expr);
      const b = s.label ?? s.id, M = r[0];
      M && this.advise("I-EXT-HEADPHONES", "This track uses controls that only work on headphones.", M, b);
      const I = o[0];
      I && this.advise("I-EXT-PULSE", "This track pulses at a steady rate between 3 and 30 Hz.", I, b);
      const N = a[0];
      N && this.advise(
        "I-EXT-MONO",
        "The two ears are in opposite phase, so this track nearly cancels on speakers or in mono.",
        N,
        b
      );
      const L = [...w.get("fir") ?? []].some((x) => x !== "none" && ea.has(x)), B = !y.send && [...f].some((x) => x !== "none" && po.has(x)), W = L ? y.fir : B ? y.spectral : void 0;
      W && this.advise(
        "I-DSP-LATENCY",
        "This track uses a filter that delays its sound, so playback starts it a little early to stay in time.",
        W,
        b
      );
      const H = [...c].map(gf), ie = (...x) => H.length > 0 && H.every((R) => x.includes(R));
      if (ie("noise", "drum"))
        for (const x of l)
          this.unsupported(x, "needs an oscillator voice; it has no effect on noise or drums.", b);
      if (ie("osc"))
        for (const x of h)
          this.unsupported(x, "works on noise sounds only; it has no effect on oscillators.", b);
      if (!d.open)
        for (const x of m) {
          const R = mo.get(x.control) ?? "";
          f.has(R) || this.unsupported(x, `only affects spectral("${R}"); it has no effect here.`, b);
        }
      for (const x of E) {
        const R = bo.get(x.control);
        if (!R || v.has(R.owner)) continue;
        const $ = Ss.get(R.owner), z = R.modes;
        [...w.get(R.owner) ?? []].some((K) => z ? z.has(K) : $?.has(K) === !0 && K !== "none") || this.unsupported(
          x,
          z ? `only affects ${[...z].map((K) => `${R.owner}("${K}")`).join(" or ")}; it has no effect here.` : `needs ${R.owner}; it has no effect here.`,
          b
        );
      }
      const ue = (x) => [...w.get(x) ?? []].some((R) => R !== "none" && Ss.get(x)?.has(R) === !0), se = A.get("cavity"), me = A.get("body"), Y = A.get("space"), Se = ue("cavity");
      Se && me && ue("body") && this.unsupported(me, "is replaced by `cavity` on this track; it has no effect.", b), Se && se && this.advise(
        "I-DSP-RENDER",
        "This track plays through a rendered cavity; the first notes may use a generated body while it renders.",
        se,
        b
      );
      const D = w.get("space") ?? /* @__PURE__ */ new Set(), G = D.has("model");
      G && Y && this.advise(
        "I-DSP-RENDER",
        "This track uses a modelled space; the first notes may use a generated space while it renders.",
        Y,
        b
      );
      const U = p.node, q = g.get("comp");
      if (U && !p.open && q !== void 0 && q !== "0") {
        const x = [...g].sort(([R], [$]) => R.localeCompare($)).map(([R, $]) => `${R}=${$}`).join(",");
        for (const R of k.length > 0 ? k : [0]) {
          const $ = e.get(R);
          if ($ === void 0)
            e.set(R, x);
          else if ($ !== x) {
            this.advise(
              "I-DSP-ORBIT",
              `Another track on orbit ${String(R)} sets different compressor settings; the latest onset wins.`,
              U,
              b
            );
            break;
          }
        }
      }
      if (G && Y && D.size === 1 && !T.open && !v.has("space")) {
        const x = [...O].sort(([R], [$]) => R.localeCompare($)).map(([R, $]) => `${R}=${$}`).join(",");
        for (const R of k.length > 0 ? k : [0]) {
          const $ = t.get(R);
          if ($ === void 0)
            t.set(R, x);
          else if ($ !== x) {
            this.advise(
              "I-DSP-ORBIT",
              `Another track on orbit ${String(R)} sets a different space model; the latest onset wins.`,
              Y,
              b
            );
            break;
          }
        }
      }
      !M && i.length === 0 || this.advisories.push({
        output: b,
        headphones: M !== void 0,
        ...i.length > 0 ? { pulse: [Math.min(...i), Math.max(...i)] } : void 0
      });
    }
  }
  advise(e, t, s, r) {
    this.diags.push({ id: e, severity: "info", message: t, range: s.range, effect: "none", output: r });
  }
  unsupported(e, t, s) {
    this.diags.push({
      id: "W-ARG-UNSUPPORTED",
      severity: "warning",
      message: `\`${e.control}\` ${t}`,
      range: e.range,
      effect: "none",
      output: s
    });
  }
  /** Whether a subtree sets any of `ids`. Lambda parameters are assumed to (idea.md §11.1). */
  hasControl(e, t, s = 0) {
    if (s > 64) return !1;
    switch (e.kind) {
      case "control":
        return t.has(e.control) || e.target !== null && this.hasControl(e.target, t, s + 1);
      case "transform":
        return e.fn === "scale" && t.has("note") ? !0 : this.hasControl(e.target, t, s + 1);
      case "combine":
        return e.children.some((r) => this.hasControl(r, t, s + 1));
      case "ref": {
        if (e.binding.startsWith("param:")) return !0;
        const r = this.bindingExprs.get(e.binding);
        return r ? this.hasControl(r, t, s + 1) : !1;
      }
      case "error":
        return e.recovered ? this.hasControl(e.recovered, t, s + 1) : !1;
      default:
        return !1;
    }
  }
  /**
   * Emits a diagnostic. Inside an expansion, a diagnostic in a function body that was already
   * reported at the definition is dropped; any other one is moved to the call site (TS-50).
   */
  diag(e, t, s, r, o, i) {
    t === "error" && o !== "none" && (this.errored = !0);
    let a = r, c = s, l = i;
    const h = [];
    for (let f = this.frames.length - 1; f >= 0; f--) {
      const d = this.frames[f];
      if (!(!d || a.start < d.def.range.start || a.end > d.def.range.end)) {
        if (d.def.dryKeys.has(Mo(e, a))) return;
        h.push({ range: this.sr(a), message: `Inside \`${d.def.name}\`.` }), a = d.callRange, c = `In \`${d.def.name}\`: ${c}`, l = void 0;
      }
    }
    const u = Mo(e, a);
    this.dry && this.dry.dryKeys.add(u), !this.seenDiags.has(u) && (this.seenDiags.add(u), this.diags.push({
      id: e,
      severity: t,
      message: c,
      range: this.sr(a),
      effect: o,
      ...this.outputLabel !== void 0 ? { output: this.outputLabel } : void 0,
      ...this.outputLabel === void 0 && this.defLabel !== void 0 ? { definition: this.defLabel } : void 0,
      ...l ? { fixes: l } : void 0,
      ...h.length > 0 ? { related: h } : void 0
    }));
  }
  errorNode(e, t, s) {
    return {
      kind: "error",
      id: Q("error", e, String(t.start)),
      range: this.sr(t),
      type: Kh,
      diagnostic: e,
      ...s ? { recovered: s } : void 0
    };
  }
  reject(e, t, s, r, o) {
    return this.diag(e, "error", t, s, "subtree-muted"), this.errorNode(e, r, o);
  }
  // ---- directives
  directive(e) {
    if (e.k !== "call" || e.callee.k !== "ident") return !1;
    const t = this.reg.lookup(e.callee.name);
    if (t?.entry.category !== "directive") return !1;
    const s = t.entry.id;
    if (s === "song") return !0;
    if (s === "tempomap")
      return this.tempoDirective(e), !0;
    if (s === "samples" || s === "sample")
      return this.sampleDirective(s, e), !0;
    if (s === "importClip")
      return this.clipDirective(e), !0;
    const r = e.args[0], o = r ? this.fold(r) : null;
    if (!o)
      return this.diag("E-ARG-TYPE", "error", `\`${s}\` needs a constant number.`, e.range, "none"), !0;
    this.tempoSeen ? this.diag("I-TEMPO-OVERRIDE", "info", "A later tempo directive replaces an earlier one (TS-7).", e.range, "none") : this.mapSeen && this.diag(
      "I-TEMPO-OVERRIDE",
      "info",
      "The tempo map overrides this tempo from its first point.",
      e.range,
      "none"
    ), this.tempoSeen = !0;
    let i = s === "setcpm" ? be(o, oe(60)) : o;
    const a = bt(this.limits.cpsRange[0]), c = bt(this.limits.cpsRange[1]), l = Xn(a, Bt(c, i));
    return l !== i && this.diag("W-RANGE", "warning", `Tempo clamped to ${String(F(l))} cps.`, e.range, "none"), i = l, this.cps = i, !0;
  }
  /** `tempomap("0:25 92:25 100:15")`: tempo points carried by the Program (P5). */
  tempoDirective(e) {
    if (this.mapSeen) {
      this.diag("E-NAME-DUP", "error", "A document has at most one `tempomap`.", e.range, "none");
      return;
    }
    this.mapSeen = !0;
    const t = e.args[0];
    if (t?.k !== "str") {
      this.diag(
        "E-ARG-TYPE",
        "error",
        '`tempomap` needs a constant string of cycle:cpm points, as in tempomap("0:120 32:90").',
        e.range,
        "none"
      );
      return;
    }
    const s = ol(t.value);
    if ("error" in s) {
      this.diag(
        "E-ARG-GRAMMAR",
        "error",
        s.error.message,
        { start: t.contentStart + s.error.range[0], end: t.contentStart + s.error.range[1] },
        "none"
      );
      return;
    }
    this.tempoSeen && this.diag(
      "I-TEMPO-OVERRIDE",
      "info",
      "The tempo map overrides the tempo directive from its first point.",
      e.range,
      "none"
    );
    const r = bt(this.limits.cpsRange[0]), o = bt(this.limits.cpsRange[1]);
    this.tempoMap = s.points.map((i) => {
      const a = be(i.cpm, oe(60)), c = Xn(r, Bt(o, a));
      return it(c, a) || this.diag(
        "W-RANGE",
        "warning",
        `Tempo clamped to ${String(F(c) * 60)} cycles per minute.`,
        { start: t.contentStart + i.range[0], end: t.contentStart + i.range[1] },
        "none"
      ), { cycle: i.cycle, cps: c };
    });
  }
  /** `sample(name, path)` and `samples(path)` (docs/samples.md §1, TS-90). Nothing is fetched here. */
  sampleDirective(e, t) {
    const s = (a) => {
      const c = t.args[a];
      return c?.k === "str" ? c : void 0;
    }, r = (a, c) => {
      this.diag(
        "E-RES-PATH",
        "error",
        `\`${a.value}\` is not a ${c}. Use a relative path inside the sample collection, such as "./drums/kick.wav"; absolute paths, URLs and ".." are not allowed.`,
        a.range,
        "none"
      );
    };
    if (e === "samples") {
      const a = s(0);
      if (!a) {
        this.diag("E-ARG-TYPE", "error", "`samples` needs a constant string.", t.range, "none");
        return;
      }
      if (a.value.includes(":")) {
        this.resources.push({ kind: "samples", spec: a.value, range: this.sr(a.range) }), this.diag(
          "I-RES-DECLARED",
          "info",
          "Sample bank declared. It is fetched only if the host allows it.",
          t.range,
          "none"
        );
        return;
      }
      if (!Da(a.value)) {
        r(a, 'bank path (a directory ending in "/" or a ".json" manifest)');
        return;
      }
      this.resources.push({ kind: "bank", spec: a.value, range: this.sr(a.range) }), this.diag(
        "I-RES-DECLARED",
        "info",
        "Sample bank declared. The host loads it from its sample collection.",
        t.range,
        "none"
      );
      return;
    }
    const o = s(0), i = s(1);
    if (!o || !i) {
      this.diag(
        "E-ARG-TYPE",
        "error",
        '`sample` needs a constant name and a constant path, as in sample("kick", "./drums/kick.wav").',
        t.range,
        "none"
      );
      return;
    }
    if (!Qn(o.value)) {
      this.diag(
        "E-ARG-TYPE",
        "error",
        `\`${o.value}\` is not a sound name: start with a letter, then use letters, digits, "_" or "-".`,
        o.range,
        "none"
      );
      return;
    }
    if (!Ko(i.value)) {
      r(i, "path to a .wav file");
      return;
    }
    if (this.resources.some((a) => (a.kind === "wav" || a.kind === "clip") && a.name === o.value)) {
      this.diag("E-NAME-DUP", "error", `The sample \`${o.value}\` is already declared.`, o.range, "none");
      return;
    }
    wo.has(o.value) && this.diag(
      "I-RES-OVERRIDE",
      "info",
      `The sample \`${o.value}\` replaces the built-in kit sound of the same name in this document.`,
      o.range,
      "none"
    ), this.resources.push({ kind: "wav", name: o.value, spec: i.value, range: this.sr(i.range) });
  }
  /** `importClip(name, url, root?)`: declares a URL audio clip to be resampled and retuned at runtime. */
  clipDirective(e) {
    const t = (a) => {
      const c = e.args[a];
      return c?.k === "str" ? c : void 0;
    }, s = t(0), r = t(1);
    if (!s || !r) {
      this.diag(
        "E-ARG-TYPE",
        "error",
        '`importClip` needs a constant name and a constant URL, as in importClip("bell", "https://example.com/bell.wav").',
        e.range,
        "none"
      );
      return;
    }
    if (!Qn(s.value)) {
      this.diag(
        "E-ARG-TYPE",
        "error",
        `\`${s.value}\` is not a sound name: start with a letter, then use letters, digits, "_" or "-".`,
        s.range,
        "none"
      );
      return;
    }
    if (!Ba(r.value)) {
      this.diag(
        "E-RES-PATH",
        "error",
        `\`${r.value}\` is not a valid clip URL. Use an https://, http://, blob:, data:audio/... or relative path.`,
        r.range,
        "none"
      );
      return;
    }
    let o;
    const i = e.args[2];
    if (i !== void 0)
      if (i.k === "str") {
        const a = ss(i.value);
        if (a === null || a < 0 || a > 127) {
          this.diag(
            "E-ARG-TYPE",
            "error",
            `\`${i.value}\` is not a valid note name (for example "c4" or "a4").`,
            i.range,
            "none"
          );
          return;
        }
        o = a;
      } else {
        const a = this.fold(i), c = a ? Math.round(F(a)) : NaN;
        if (!a || !Number.isInteger(c) || c < 0 || c > 127) {
          this.diag(
            "E-ARG-TYPE",
            "error",
            '`importClip` root must be a note name (such as "c4") or MIDI number 0–127.',
            i.range,
            "none"
          );
          return;
        }
        o = c;
      }
    if (this.resources.some((a) => (a.kind === "wav" || a.kind === "clip") && a.name === s.value)) {
      this.diag("E-NAME-DUP", "error", `The sample \`${s.value}\` is already declared.`, s.range, "none");
      return;
    }
    wo.has(s.value) && this.diag(
      "I-RES-OVERRIDE",
      "info",
      `The clip \`${s.value}\` replaces the built-in kit sound of the same name in this document.`,
      s.range,
      "none"
    ), this.resources.push({
      kind: "clip",
      name: s.value,
      spec: r.value,
      ...o !== void 0 ? { root: o } : void 0,
      range: this.sr(r.range)
    });
  }
  // ---- constants
  fold(e) {
    switch (e.k) {
      case "num":
        return Ae(e.text);
      case "ident": {
        const t = this.lookup(e.name);
        if (t?.k === "arg") {
          const { expr: s, ctx: r } = t;
          return this.inCtx(r, () => this.fold(s));
        }
        return t?.k === "abstract" ? (t.used.n++, this.taint = !0, vo) : t ? null : this.constBindings.get(e.name) ?? null;
      }
      case "unary": {
        const t = this.fold(e.arg);
        return t && (e.op === "-" ? on(t) : t);
      }
      case "binary": {
        const t = this.fold(e.left), s = this.fold(e.right);
        return !t || !s ? null : e.op === "/" && Be(s) ? (this.diag("E-ARG-DIVZERO", "error", "Division by zero.", e.range, "subtree-muted"), null) : e.op === "+" ? X(t, s) : e.op === "-" ? ce(t, s) : e.op === "*" ? Pe(t, s) : be(t, s);
      }
      default:
        return null;
    }
  }
  // ---- patterns
  mini(e, t, s) {
    const r = xs(e.value);
    if (r.diagnostics.length > 0) {
      for (const o of r.diagnostics)
        this.diag(
          o.id,
          "error",
          o.message,
          { start: e.contentStart + o.range[0], end: e.contentStart + o.range[1] },
          "output-muted"
        );
      return this.errorNode(r.diagnostics[0]?.id ?? "E-MINI", e.range);
    }
    if (t !== "string") {
      const o = [];
      nt(r.ast, o);
      const i = o.find((a) => a.text.includes(":"));
      if (i) {
        const a = e.contentStart + i.range[0] + i.text.indexOf(":");
        return this.diag(
          "E-MINI-INDEX",
          "error",
          "`:` needs a whole-number index.",
          { start: a, end: a + 1 },
          "output-muted"
        ), this.errorNode("E-MINI-INDEX", e.range);
      }
    }
    return {
      kind: "mini",
      id: s,
      range: this.sr(e.range),
      type: { kind: "pattern", of: t },
      text: e.value,
      textOffset: e.contentStart,
      ast: r.ast,
      valueKind: t
    };
  }
  pattern(e, t) {
    if (this.frames.length > 0 && ++this.expandCount > this.limits.maxExpandedNodes) throw new Fn();
    switch (e.k) {
      case "str":
        return this.mini(e, "string", Q(t, "mini"));
      case "num":
      case "unary":
      case "binary": {
        const s = this.fold(e);
        return s ? {
          kind: "pure",
          id: Q(t, "pure"),
          range: this.sr(e.range),
          type: { kind: "pattern", of: "number" },
          value: { t: "num", v: s }
        } : this.errorNode("E-ARG-TYPE", e.range);
      }
      case "ident":
        return this.ident(e, t);
      case "call": {
        if (e.callee.k === "ident") {
          const s = e.callee.name;
          if (St.has(s))
            return this.reject("E-LX-PROTO", `\`${s}\` cannot be used as a name.`, e.callee.range, e.range);
          if (Wt.has(s))
            return this.reject(
              "E-LX-HOST",
              `\`${s}\` is a host API. Documents cannot reach it.`,
              e.callee.range,
              e.range
            );
          const r = this.lookup(s);
          if (r)
            return r.k === "abstract" && r.used.n++, this.reject(
              "E-LX-CALL",
              `\`${s}\` is a parameter, not a function. Use \`.apply(${s})\` to call a function argument.`,
              e.callee.range,
              e.range
            );
          const o = this.functions.get(s);
          return o ? this.callUser(o, void 0, t, this.thunks(e.args), e.range, e.callee.range) : this.bindingIndex.has(s) ? this.reject("E-LX-CALL", `\`${s}\` is a pattern, not a function.`, e.callee.range, e.range) : this.constructorCall(s, e.callee.range, e.args, e.range, t);
        }
        if (e.callee.k === "member") return this.method(e.callee, e.args, e.range, t);
        break;
      }
      case "member": {
        const s = Eo(e);
        return s.k === "ident" && Wt.has(s.name) ? this.reject("E-LX-HOST", `\`${s.name}\` is a host API. Documents cannot reach it.`, s.range, e.range) : St.has(e.name) ? this.reject("E-LX-PROTO", `\`${e.name}\` cannot be used as a name.`, e.nameRange, e.range) : this.reject("E-LX-MEMBER", `\`.${e.name}\` must be called as a method.`, e.nameRange, e.range);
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
  substPattern(e, t, s) {
    switch (e.k) {
      case "param":
      case "abstract": {
        e.k === "abstract" && e.used.n++;
        const r = e.k === "param" ? e.id : t.name;
        return {
          kind: "ref",
          id: Q(s, "param", t.name),
          range: this.sr(t.range),
          type: _e,
          name: t.name,
          binding: `param:${r}`
        };
      }
      case "arg": {
        const { expr: r, ctx: o } = e;
        return this.inCtx(o, () => this.pattern(r, s));
      }
      case "node":
        return this.charge(e.node), e.node;
    }
  }
  ident(e, t) {
    if (St.has(e.name))
      return this.reject("E-LX-PROTO", `\`${e.name}\` cannot be used as a name.`, e.range, e.range);
    const s = this.lookup(e.name);
    if (s) return this.substPattern(s, e, t);
    if (Wt.has(e.name))
      return this.reject("E-LX-HOST", `\`${e.name}\` is a host API. Documents cannot reach it.`, e.range, e.range);
    const r = this.bindingIndex.get(e.name);
    if (r)
      return r.errored && this.diag(
        "E-NAME-ERRORED",
        "error",
        `\`${e.name}\` has errors, so this output is muted.`,
        e.range,
        "output-muted"
      ), {
        kind: "ref",
        id: Q(t, "ref", e.name),
        range: this.sr(e.range),
        type: _e,
        name: e.name,
        binding: r.id
      };
    if (this.functions.has(e.name))
      return this.reject(
        "E-ARG-TYPE",
        `\`${e.name}\` is a function. Call it, as in \`${e.name}(…)\`, or pass it to a method such as \`.every\`.`,
        e.range,
        e.range
      );
    const o = this.reg.lookup(e.name);
    return o?.entry.id === "run" || o?.entry.id === "irand" ? this.reject("E-ARG-MISSING", `\`${e.name}\` needs a count, as in \`${e.name}(8)\`.`, e.range, e.range) : o?.entry.id === "param" ? this.reject("E-ARG-MISSING", '`param` needs a name, as in `param("cutoff", 800)`.', e.range, e.range) : o?.entry.id === "silence" ? { kind: "silence", id: Q(t, "silence"), range: this.sr(e.range), type: _e } : o?.entry.category === "signal" ? {
      kind: "signal",
      id: Q(t, "signal", o.entry.id),
      range: this.sr(e.range),
      type: { kind: "signal", of: "number" },
      fn: o.entry.id
    } : this.reject("E-NAME-UNDEF", `\`${e.name}\` is not defined.`, e.range, e.range);
  }
  /** Unrolls constant array spreads into ordinary arguments (idea.md §7.3). */
  spreads(e) {
    const t = [];
    for (const s of e) {
      if (s.k !== "spread") {
        t.push(s);
        continue;
      }
      s.arg.k === "array" && s.arg.items.every((r) => r.k !== "spread") ? t.push(...s.arg.items) : this.diag(
        "E-LX-SPREAD",
        "error",
        "Only an array literal can be spread, as in `stack(...[a, b])`.",
        s.range,
        "subtree-muted"
      );
    }
    return t;
  }
  unknown(e, t, s) {
    let r = this.reg.suggest(e);
    for (const o of this.functions.keys()) {
      const i = di(e, o);
      i <= 2 && (!r || i < r.distance) && (r = { name: o, distance: i });
    }
    return r ? {
      message: `Unknown function \`${e}\`. Did you mean \`${r.name}\`?`,
      fixes: [
        {
          title: `Replace with \`${r.name}\``,
          edits: [{ range: this.sr(t), text: r.name }],
          safe: r.distance === 1 && s.end > s.start
        }
      ]
    } : { message: `Unknown function \`${e}\`.` };
  }
  constructorCall(e, t, s, r, o) {
    const i = this.lookupFor(e, s);
    if (!i || i.entry.form === "method" || i.entry.form === "directive") {
      const h = this.unknown(e, t, r);
      return this.diag("E-REG-UNKNOWN", "error", h.message, t, "subtree-muted", h.fixes), this.errorNode("E-REG-UNKNOWN", r);
    }
    this.alias(i, t);
    const a = this.spreads(s), c = i.entry, l = Q(o, c.id);
    if (c.category === "control") {
      const h = a[0], u = c.params[0];
      if (!h || !u)
        return this.diag("E-ARG-MISSING", "error", `\`${e}\` needs a value.`, r, "subtree-muted"), this.errorNode("E-ARG-MISSING", r);
      const f = this.arg(h, u, Q(o, c.id, "0"), c);
      return f ? {
        kind: "control",
        id: l,
        range: this.sr(r),
        type: _e,
        control: c.id,
        ...i.via !== "canonical" ? { alias: i.typed } : void 0,
        target: null,
        value: f
      } : this.errorNode("E-ARG-TYPE", r);
    }
    if (c.id === "run") return this.runCall(a, r, o, l);
    if (c.id === "param") return this.paramCall(a, r, o);
    if (c.id === "irand") {
      const h = this.lowerArgs(c, a, r, o, e);
      if (!h) return this.errorNode("E-ARG-TYPE", r);
      const u = { kind: "signal", of: "number" }, f = {
        kind: "signal",
        id: Q(o, "signal", "rand"),
        range: this.sr(r),
        type: u,
        fn: "rand"
      };
      return { kind: "transform", id: l, range: this.sr(r), type: u, fn: "irand", target: f, args: h };
    }
    if (c.category === "combinator") {
      const h = c.id, u = a.map((f, d) => this.pattern(f, Q(o, c.id, String(d))));
      return { kind: "combine", id: l, range: this.sr(r), type: _e, op: h, children: u };
    }
    return c.category === "generator" ? this.generatorCall(c, e, a, r, o, l) : c.id === "silence" ? { kind: "silence", id: l, range: this.sr(r), type: _e } : (this.diag("E-NOT-YET", "error", `\`${e}\` cannot start a pattern.`, r, "subtree-muted"), this.errorNode("E-NOT-YET", r));
  }
  /** `run(n)` lowers to a fastcat of the constants 0 … n−1 (TS-58). */
  runCall(e, t, s, r) {
    const o = e[0], i = o ? this.fold(o) : null, a = i ? F(i) : NaN, c = this.limits.maxStepMultiplier;
    if (!Number.isInteger(a) || a < 1 || a > c)
      return this.diag(
        "E-ARG-TYPE",
        "error",
        `\`run\` needs a whole number from 1 to ${String(c)}.`,
        o?.range ?? t,
        "subtree-muted"
      ), this.errorNode("E-ARG-TYPE", t);
    const l = e[1];
    if (l && this.diag("W-ARG-EXTRA", "warning", "Extra arguments to `run` are ignored.", l.range, "none"), this.frames.length > 0 && (this.expandCount += a, this.expandCount > this.limits.maxExpandedNodes))
      throw new Fn();
    const h = { kind: "pattern", of: "number" }, u = Array.from({ length: a }, (f, d) => ({
      kind: "pure",
      id: Q(s, "run", String(d)),
      range: this.sr(t),
      type: h,
      value: { t: "num", v: oe(d) }
    }));
    return { kind: "combine", id: r, range: this.sr(t), type: h, op: "fastcat", children: u };
  }
  /** Lowers `param(name, defaultValue?, min?, max?)` into a `LiveParamNode` and records a `LiveParamDecl`. */
  paramCall(e, t, s) {
    const r = e[0];
    if (!r)
      return this.diag(
        "E-ARG-MISSING",
        "error",
        '`param` needs a name, as in `param("cutoff", 800)`.',
        t,
        "subtree-muted"
      ), this.errorNode("E-ARG-MISSING", t);
    const o = this.resolve(r), i = (v, E) => {
      const y = e[v];
      if (!y) return { ok: !0, tainted: !1 };
      this.resetTaint();
      const g = this.fold(y);
      if (!g)
        return this.diag(
          "E-ARG-TYPE",
          "error",
          `\`param\` ${E} must be a constant finite number.`,
          y.range,
          "subtree-muted"
        ), { ok: !1, tainted: !1 };
      const p = F(g);
      return Number.isFinite(p) ? { ok: !0, value: p, tainted: this.taint } : (this.diag("E-ARG-TYPE", "error", `\`param\` ${E} must be a finite number.`, y.range, "subtree-muted"), { ok: !1, tainted: !1 });
    }, a = i(1, "default value"), c = i(2, "min"), l = i(3, "max");
    if (e[4] && this.diag("W-ARG-EXTRA", "warning", "Extra arguments to `param` are ignored.", e[4].range, "none"), o === "abstract")
      return !a.ok || !c.ok || !l.ok ? this.errorNode("E-ARG-TYPE", t) : {
        kind: "param",
        id: Q(s, "param"),
        range: this.sr(t),
        type: { kind: "signal", of: "number" },
        name: "",
        defaultValue: a.value ?? 0,
        ...c.value !== void 0 ? { min: c.value } : void 0,
        ...l.value !== void 0 ? { max: l.value } : void 0
      };
    if (o?.k !== "str")
      return this.diag(
        "E-ARG-TYPE",
        "error",
        "`param` name must be a constant non-empty string.",
        o?.range ?? r.range,
        "subtree-muted"
      ), this.errorNode("E-ARG-TYPE", t);
    const h = o.value;
    if (h.trim().length === 0)
      return this.diag("E-ARG-TYPE", "error", "`param` name must be a non-empty string.", o.range, "subtree-muted"), this.errorNode("E-ARG-TYPE", t);
    if (!a.ok || !c.ok || !l.ok) return this.errorNode("E-ARG-TYPE", t);
    const u = a.value !== void 0;
    let f = a.value ?? 0, d = c.value, m = l.value;
    if (d !== void 0 && m !== void 0 && !c.tainted && !l.tainted && d > m) {
      const v = e[2]?.range ?? t, E = e[3]?.range ?? t;
      return this.diag(
        "E-ARG-TYPE",
        "error",
        `\`param\` min (${String(d)}) must not exceed max (${String(m)}).`,
        { start: v.start, end: E.end },
        "subtree-muted"
      ), this.errorNode("E-ARG-TYPE", t);
    }
    if (!this.dry && !a.tainted && !c.tainted && !l.tainted) {
      const v = this.liveParams.get(h);
      if (v) {
        const E = v.decl.min ?? d, y = v.decl.max ?? m;
        if (v.hasExplicitDefault && u && v.decl.defaultValue !== f || v.decl.min !== void 0 && d !== void 0 && v.decl.min !== d || v.decl.max !== void 0 && m !== void 0 && v.decl.max !== m || E !== void 0 && y !== void 0 && E > y)
          return this.diag(
            "E-NAME-DUP",
            "error",
            `Live parameter \`${h}\` was already declared with different settings.`,
            t,
            "subtree-muted"
          ), this.errorNode("E-NAME-DUP", t);
        const p = v.hasExplicitDefault ? v.decl.defaultValue : f, k = v.hasExplicitDefault || u, A = {
          name: h,
          defaultValue: p,
          ...E !== void 0 ? { min: E } : void 0,
          ...y !== void 0 ? { max: y } : void 0
        };
        this.liveParams.set(h, { decl: A, hasExplicitDefault: k }), f = p, d = E, m = y;
      } else {
        const E = {
          name: h,
          defaultValue: f,
          ...d !== void 0 ? { min: d } : void 0,
          ...m !== void 0 ? { max: m } : void 0
        };
        this.liveParams.set(h, { decl: E, hasExplicitDefault: u });
      }
    }
    return !a.tainted && !c.tainted && !l.tainted && (d !== void 0 && f < d || m !== void 0 && f > m) && this.diag(
      "W-RANGE",
      "warning",
      `\`param\` default value ${String(f)} is outside its min/max range.`,
      e[1]?.range ?? t,
      "none"
    ), {
      kind: "param",
      id: Q(s, "param", h),
      range: this.sr(t),
      type: { kind: "signal", of: "number" },
      name: h,
      defaultValue: f,
      ...d !== void 0 ? { min: d } : void 0,
      ...m !== void 0 ? { max: m } : void 0
    };
  }
  // ---- long-form composition (docs/symphonic.md)
  /** Constant-argument constructors, lowered as transforms on silence like `irand` (TS-58). */
  generatorCall(e, t, s, r, o, i) {
    if (e.id === "bysec") return this.bysecCall(e, s, r, o, i);
    if (e.id === "arrange") return this.arrangeCall(s, r, o, i);
    if (e.id === "env") {
      const u = this.resolve(s[1]);
      if (u !== void 0 && u !== "abstract" && u.k === "str")
        return this.songEnv(s, u, r, o, i);
    }
    if (e.id === "form") return this.formCall(s, r, o, i);
    if (e.id === "row") return this.rowCall(e, s, r, o, i);
    const a = this.lowerArgs(e, s, r, o, t);
    if (!a) return this.errorNode("E-ARG-TYPE", r);
    const c = (u) => {
      const f = this.resolve(s[u]);
      return f !== void 0 && f !== "abstract" && f.k === "str" ? f : void 0;
    };
    if (e.id === "env") {
      const u = c(0), f = u ? Gs(u.value) : void 0;
      if (u && f && "error" in f) return this.grammarError(u, f.error, r);
    }
    if (e.id === "sieve") {
      const u = c(0), f = u ? Ii(u.value) : void 0;
      if (u && f && "error" in f) return this.grammarError(u, f.error, r);
    }
    if (e.id === "ints") {
      const u = c(0);
      u && !Cr.includes(u.value) && this.diag(
        "W-ARG-MODE",
        "warning",
        `Unknown sequence \`${u.value}\`; use ${Cr.join(", ")}. It is silent.`,
        u.range,
        "none"
      );
    }
    if (e.id === "lsys") {
      const u = c(0), f = c(1), d = u ? Ci(u.value) : void 0;
      if (u && d && "error" in d) return this.grammarError(u, d.error, r);
      const m = f ? Oi(f.value) : void 0;
      if (f && m && "error" in m) return this.grammarError(f, m.error, r);
      const w = a[2], v = w?.kind === "const" && w.value.t === "num" ? Math.floor(F(w.value.v)) : void 0;
      if (d && !("error" in d) && m && !("error" in m) && v !== void 0 && $i(d.atoms, m.rules, Math.max(0, Math.min(or, v))) === null)
        return this.diag(
          "E-LIMIT-GROWTH",
          "error",
          `This rewriting system grows past ${String(Ds)} symbols. Use fewer generations. Track muted.`,
          r,
          "output-muted"
        ), this.errorNode("E-LIMIT-GROWTH", r);
    }
    const l = e.id === "env" ? { kind: "signal", of: "number" } : { kind: "pattern", of: e.id === "sieve" ? "bool" : e.id === "lsys" ? "string" : "number" }, h = {
      kind: "silence",
      id: Q(o, "silence"),
      range: this.sr(r),
      type: _e
    };
    return { kind: "transform", id: i, range: this.sr(r), type: l, fn: e.id, target: h, args: a };
  }
  /** A malformed embedded grammar, reported inside its string like mini-notation errors. */
  grammarError(e, t, s) {
    return this.diag(
      "E-ARG-GRAMMAR",
      "error",
      t.message,
      { start: e.contentStart + t.range[0], end: e.contentStart + t.range[1] },
      "output-muted"
    ), this.errorNode("E-ARG-GRAMMAR", s);
  }
  /** `env(points, "section")` and `env(points, "song")` (P2): stretched over sections or the song. */
  songEnv(e, t, s, r, o) {
    if (t.value !== "section" && t.value !== "song")
      return this.reject(
        "E-ARG-TYPE",
        '`env` needs a number of cycles, "section" or "song" after the points.',
        t.range,
        s
      );
    const i = this.resolve(e[0]);
    if (i === void 0 || i === "abstract" || i.k !== "str")
      return this.reject(
        "E-ARG-TYPE",
        '`env` needs a constant string of points, as in env("0 1", "section").',
        e[0]?.range ?? s,
        s
      );
    const a = Gs(i.value);
    if ("error" in a) return this.grammarError(i, a.error, s);
    const c = e[2];
    c && this.diag("W-ARG-EXTRA", "warning", "Extra arguments to `env` are ignored.", c.range, "none");
    const l = this.songFor(`env(…, "${t.value}")`, t.range);
    if (!l) return this.errorNode("E-ARG-MISSING", s);
    const h = i.value, u = { kind: "signal", of: "number" }, f = (v, E, y) => ({
      kind: "transform",
      id: y,
      range: this.sr(s),
      type: u,
      fn: "env",
      target: { kind: "silence", id: Q(r, "silence", E), range: this.sr(s), type: _e },
      args: [
        { kind: "const", value: { t: "str", v: h } },
        { kind: "const", value: { t: "num", v } }
      ]
    });
    if (t.value === "song") return f(l.total, "song", o);
    const d = [], m = l.sections.map((v) => {
      let E = d.findIndex((y) => it(y, v.len));
      return E < 0 && (E = d.length, d.push(v.len)), `#${String(E)}@${v.lenText}`;
    }).join(" "), w = d.map((v, E) => f(v, String(E), Q(r, "env", String(E))));
    return this.songForm(o, s, r, w, m, u);
  }
  /** `form(layout, ...parts)`: the parts are kept as a stack so ids and walks stay ordinary. */
  formCall(e, t, s, r) {
    const o = this.resolve(e[0]);
    if (o === void 0 || o === "abstract" || o.k !== "str")
      return this.diag(
        "E-ARG-TYPE",
        "error",
        '`form` needs a constant layout string first, as in form("A@8 B@4", verse, chorus).',
        e[0]?.range ?? t,
        "subtree-muted"
      ), this.errorNode("E-ARG-TYPE", t);
    const i = Ni(o.value);
    if ("error" in i) return this.grammarError(o, i.error, t);
    const a = e.slice(1), c = a.map((f, d) => this.pattern(f, Q(s, "form", String(d)))), l = Kc, h = /* @__PURE__ */ new Set();
    let u = !1;
    for (const f of i.sections)
      h.add(f.part), !(f.part < c.length) && (u = !0, this.diag(
        "E-ARG-MISSING",
        "error",
        `Section \`${l(f.part)}\` names part ${String(f.part + 1)}, but \`form\` has ${String(c.length)} part${c.length === 1 ? "" : "s"} after the layout.`,
        { start: o.contentStart + f.range[0], end: o.contentStart + f.range[0] + 1 },
        "subtree-muted"
      ));
    return u ? this.errorNode("E-ARG-MISSING", t) : (a.forEach((f, d) => {
      h.has(d) || this.diag(
        "W-FORM-UNUSED",
        "warning",
        `Part \`${l(d)}\` of \`form\` is never named in the layout, so it never plays.`,
        f.range,
        "none"
      );
    }), this.diag(
      "I-FORM-LENGTH",
      "info",
      `This form lasts ${String(F(i.total))} cycles and then repeats.`,
      t,
      "none"
    ), this.formCycles = Math.max(this.formCycles, F(i.total)), {
      kind: "transform",
      id: r,
      range: this.sr(t),
      type: _e,
      fn: "form",
      target: {
        kind: "combine",
        id: Q(s, "form", "parts"),
        range: this.sr(t),
        type: _e,
        op: "stack",
        children: c
      },
      args: [{ kind: "const", value: { t: "str", v: o.value } }]
    });
  }
  /** `arrange(c1, p1, c2, p2, …)`: a form with numbered parts, so parts are not limited to letters (P7). */
  arrangeCall(e, t, s, r) {
    if (e.length === 0 || e.length % 2 !== 0)
      return this.diag(
        "E-ARG-MISSING",
        "error",
        "`arrange` needs pairs of a cycle count and a part, as in arrange(8, verse, 4, chorus).",
        e[e.length - 1]?.range ?? t,
        "subtree-muted"
      ), this.errorNode("E-ARG-MISSING", t);
    if (e.length / 2 > an)
      return this.diag(
        "E-ARG-TYPE",
        "error",
        `\`arrange\` has at most ${String(an)} parts.`,
        t,
        "subtree-muted"
      ), this.errorNode("E-ARG-TYPE", t);
    const o = [], i = [];
    let a = J, c = !1;
    for (let l = 0; l + 1 < e.length; l += 2) {
      const h = e[l], u = e[l + 1];
      if (!h || !u) break;
      const f = this.fold(h);
      if (!f || !ae(J, f)) {
        this.diag(
          "E-ARG-TYPE",
          "error",
          "Each cycle count of `arrange` must be a positive constant.",
          h.range,
          "subtree-muted"
        ), c = !0;
        continue;
      }
      const d = o.length;
      o.push(this.pattern(u, Q(s, "arrange", String(d)))), i.push(`#${String(d)}@${Ue(f)}`), a = X(a, f);
    }
    return c ? this.errorNode("E-ARG-TYPE", t) : (this.diag(
      "I-FORM-LENGTH",
      "info",
      `This arrangement lasts ${String(F(a))} cycles and then repeats.`,
      t,
      "none"
    ), this.formCycles = Math.max(this.formCycles, F(a)), this.songForm(r, t, s, o, i.join(" "), _e));
  }
  /** `row(p)` plays like `n(p)`; a constant row that is not a permutation of 0–11 warns. */
  rowCall(e, t, s, r, o) {
    const i = t[0], a = e.params[0];
    if (!i || !a)
      return this.diag(
        "E-ARG-MISSING",
        "error",
        '`row` needs pitch classes, as in row("0 11 3 4 …").',
        s,
        "subtree-muted"
      ), this.errorNode("E-ARG-MISSING", s);
    const c = this.arg(i, a, Q(r, e.id, "0"), e);
    if (!c) return this.errorNode("E-ARG-TYPE", s);
    const l = this.resolve(i);
    if (l !== void 0 && l !== "abstract" && l.k === "str") {
      const h = xs(l.value);
      if (h.diagnostics.length === 0) {
        const u = [];
        nt(h.ast, u);
        const f = u.map((d) => {
          const m = Ae(d.text);
          return m ? F(m) : NaN;
        });
        ml(f) || this.diag(
          "W-ARG-ROW",
          "warning",
          "This row is not a permutation of the twelve pitch classes 0 to 11. It plays as written.",
          l.range,
          "none"
        );
      }
    }
    return { kind: "control", id: o, range: this.sr(s), type: _e, control: "n", target: null, value: c };
  }
  isForm(e, t) {
    if (t > 64) return !1;
    if (e.kind === "transform") return e.fn === "form";
    if (e.kind === "ref" && !e.binding.startsWith("param:")) {
      const s = this.bindingExprs.get(e.binding);
      return s ? this.isForm(s, t + 1) : !1;
    }
    return !1;
  }
  /** Soft checks on the long-form transforms. */
  symphonicChecks(e, t, s, r) {
    e === "once" && t.length > 0 && this.isForm(s, 0) && this.diag(
      "W-ARG-UNSUPPORTED",
      "warning",
      "`.once()` on a form plays the whole form once; the cycle count is ignored.",
      r,
      "none"
    );
    const o = this.resolve(t[0]);
    if (!(o === void 0 || o === "abstract" || o.k !== "str") && (e === "ringing" && !$r.includes(o.value) && this.diag(
      "W-ARG-MODE",
      "warning",
      `Unknown ringing method \`${o.value}\`; use ${$r.join(", ")}. The pattern plays unchanged.`,
      o.range,
      "none"
    ), e === "rowform")) {
      const i = xs(o.value);
      if (i.diagnostics.length > 0) return;
      const a = [];
      nt(i.ast, a);
      const c = a.find((l) => Pi(l.text) === null);
      c && this.diag(
        "W-ARG-MODE",
        "warning",
        `Unknown row form \`${c.text}\`; use P, I, R or RI and a transposition from 0 to 11, as in "I5". It plays unchanged.`,
        { start: o.contentStart + c.range[0], end: o.contentStart + c.range[1] },
        "none"
      );
    }
  }
  method(e, t, s, r) {
    const o = this.pattern(e.object, r);
    if (St.has(e.name))
      return this.reject("E-LX-PROTO", `\`${e.name}\` cannot be used as a name.`, e.nameRange, s, o);
    const i = this.functions.get(e.name);
    if (i) return this.callUser(i, { k: "node", node: o }, o.id, this.thunks(t), s, e.nameRange);
    const a = this.lookupFor(e.name, t);
    if (!a || a.entry.form === "constructor" || a.entry.form === "directive") {
      const f = this.unknown(e.name, e.nameRange, s);
      return this.reg.lookup(f.fixes?.[0]?.edits[0]?.text ?? "")?.entry.category === "control" ? (this.diag(
        "W-REG-UNKNOWN",
        "warning",
        `${f.message} Control dropped; track plays.`,
        { start: e.nameRange.start, end: s.end },
        "none",
        f.fixes
      ), o) : (this.diag(
        "E-REG-UNKNOWN",
        "error",
        `${f.message} Track muted.`,
        { start: e.nameRange.start, end: s.end },
        "subtree-muted",
        f.fixes
      ), this.errorNode("E-REG-UNKNOWN", s, o));
    }
    if (a.entry.id === "apply") return this.applyCall(o, t, s);
    if (ko.has(a.entry.id))
      return this.alias(a, e.nameRange), this.songMethod(a.entry, o, this.spreads(t), s, e.nameRange, `.${e.name}`);
    this.alias(a, e.nameRange);
    const c = this.spreads(t), l = a.entry, h = this.salted(o.id), u = Q(h, l.id);
    if (l.category === "control") {
      const f = c[0], d = l.params[0];
      if (!f || !d)
        return this.diag("E-ARG-MISSING", "error", `\`.${e.name}\` needs a value.`, s, "subtree-muted"), this.errorNode("E-ARG-MISSING", s, o);
      const m = this.arg(f, d, Q(h, l.id, "0"), l);
      return m ? tf.has(l.id) && m.kind !== "const" ? (this.diag(
        "W-ARG-UNSUPPORTED",
        "warning",
        `\`.${e.name}\` takes a constant only, because each position needs its own render. The default is used.`,
        { start: e.nameRange.start, end: s.end },
        "none"
      ), o) : {
        kind: "control",
        id: u,
        range: this.sr(s),
        type: _e,
        control: l.id,
        ...a.via !== "canonical" ? { alias: a.typed } : void 0,
        target: o,
        value: m
      } : this.errorNode("E-ARG-TYPE", s, o);
    }
    if (l.category === "transform" || l.category === "tonal") {
      const f = Zh.get(l.id);
      if (f && this.hasControl(o, Qh) && !this.hasControl(o, f))
        return this.reject(
          "E-CAP-PITCHED",
          `\`.${e.name}\` needs pitched or numeric events; this track plays samples. Track muted.`,
          e.nameRange,
          s,
          o
        );
      if (l.id === "scale" && c[0] === void 0)
        return this.diag("E-ARG-SCALE", "error", 'Unknown scale. Use a form like "D:minor".', s, "subtree-muted"), this.errorNode("E-ARG-SCALE", s, o);
      const d = this.lowerArgs(l, c, s, h, `.${e.name}`);
      if (!d) return this.errorNode("E-ARG-TYPE", s, o);
      this.symphonicChecks(l.id, c, o, e.nameRange);
      const m = this.song;
      return l.id === "once" && d.length === 0 && m && !this.isForm(o, 0) && d.push({ kind: "const", value: { t: "num", v: m.total } }), l.id === "label" ? o : {
        kind: "transform",
        id: u,
        range: this.sr(s),
        type: o.type,
        fn: l.id,
        target: o,
        args: d
      };
    }
    return this.diag("E-NOT-YET", "error", `\`.${e.name}\` is not supported as a method yet.`, e.nameRange, "subtree-muted"), this.errorNode("E-NOT-YET", s, o);
  }
  /**
   * Looks up a typed name. `ring` names both the vocal control and the change-ringing transform;
   * the transform is chosen only when the first argument is a string, as in `.ring("plainhunt", 4)`.
   */
  lookupFor(e, t) {
    const s = this.reg.lookup(e);
    if (s?.entry.id !== "ringing") return s;
    const r = this.resolve(t[0]);
    if (r !== void 0 && r !== "abstract" && r.k === "str") return s;
    const o = this.reg.get("ring");
    return o ? { entry: o, via: "canonical", typed: e } : s;
  }
  lowerArgs(e, t, s, r, o) {
    const i = [];
    for (const [c, l] of e.params.entries()) {
      const h = t[c], u = Q(r, e.id, String(c));
      if (!h) {
        if (l.optional === !0) continue;
        return this.diag("E-ARG-MISSING", "error", `\`${o}\` needs \`${l.name}\`.`, s, "subtree-muted"), null;
      }
      const f = l.type === "function" ? this.fnArg(h, u) : this.arg(h, l, u, e);
      if (!f) return null;
      i.push(f);
    }
    const a = t[e.params.length];
    return a && this.diag("W-ARG-EXTRA", "warning", `Extra arguments to \`${o}\` are ignored.`, a.range, "none"), i;
  }
  alias(e, t) {
    e.via === "compat" && this.diag(
      "I-REG-ALIAS",
      "info",
      `\`${e.typed}\` is read as \`${e.entry.names[0] ?? e.entry.id}\`. Track plays.`,
      t,
      "none"
    );
  }
  arg(e, t, s, r) {
    if (e.k === "ident") {
      const i = this.lookup(e.name);
      if (i?.k === "arg") {
        const { expr: a, ctx: c } = i;
        return this.inCtx(c, () => this.arg(a, t, s, r));
      }
      if (i?.k === "abstract")
        return t.patternable ? { kind: "pattern", node: this.substPattern(i, e, s) } : (i.used.n++, { kind: "const", value: { t: "num", v: vo } });
    }
    if (r.id === "scale") return this.scaleArg(e, s);
    this.resetTaint();
    const o = this.fold(e);
    if (o) {
      if (t.range && !this.taint) {
        const i = F(o);
        (i < t.range[0] || i > t.range[1]) && this.diag(
          "W-RANGE",
          "warning",
          `\`${r.names[0] ?? r.id}\` value ${String(i)} is outside ${String(t.range[0])}–${String(t.range[1])}; playback clamps it.`,
          e.range,
          "none"
        );
      }
      return { kind: "const", value: { t: "num", v: o } };
    }
    if (e.k === "str") {
      if (!t.patternable)
        return t.type === "number" ? (this.diag("E-ARG-TYPE", "error", `\`${t.name}\` must be a constant number.`, e.range, "subtree-muted"), null) : { kind: "const", value: { t: "str", v: e.value } };
      const i = t.type === "note" || t.type === "sample" || t.type === "number" || t.type === "string" ? t.type : "string";
      return { kind: "pattern", node: this.mini(e, i, Q(s, "mini")) };
    }
    return e.k === "bool" ? { kind: "const", value: { t: "bool", v: e.value } } : t.patternable ? e.k === "lambda" ? (this.diag("E-ARG-TYPE", "error", `\`${t.name}\` is not a function argument.`, e.range, "subtree-muted"), null) : { kind: "pattern", node: this.pattern(e, s) } : (this.diag("E-ARG-TYPE", "error", `\`${t.name}\` must be a constant.`, e.range, "subtree-muted"), null);
  }
  /** The argument of `.scale`: a constant scale, or a pattern of them (P2). */
  scaleArg(e, t) {
    const s = (i) => (this.diag(
      "E-ARG-SCALE",
      "error",
      'Unknown scale. Use a form like "D:minor", or a pattern of them such as "<D:minor F:major>" (write C:whole-tone with a hyphen inside a pattern).',
      i,
      "subtree-muted"
    ), null);
    if (e.k === "str") {
      if (Mn(e.value)) return { kind: "const", value: { t: "str", v: e.value } };
      const i = this.mini(e, "string", Q(t, "mini"));
      if (i.kind !== "mini") return null;
      const a = [];
      nt(i.ast, a);
      const c = a.find((l) => !Mn(l.text));
      return c ? s({ start: e.contentStart + c.range[0], end: e.contentStart + c.range[1] }) : a.length === 0 ? s(e.range) : { kind: "pattern", node: i };
    }
    const r = this.pattern(e, t), o = [];
    return this.scaleValues(r, o, 0), o.some((i) => i !== "" && !Mn(i)) ? s(e.range) : { kind: "pattern", node: r };
  }
  /** Constant values a scale pattern can take; `#` stands for anything that is not a string. */
  scaleValues(e, t, s) {
    if (!(s > 64))
      switch (e.kind) {
        case "pure":
          t.push(e.value.t === "str" ? e.value.v : "#");
          return;
        case "mini": {
          const r = [];
          nt(e.ast, r);
          for (const o of r) t.push(o.text);
          return;
        }
        case "combine":
          for (const r of e.children) this.scaleValues(r, t, s + 1);
          return;
        case "transform":
          this.scaleValues(e.target, t, s + 1);
          return;
        case "control":
        case "signal":
        case "param":
          t.push("#");
          return;
        case "ref": {
          if (e.binding.startsWith("param:")) return;
          const r = this.bindingExprs.get(e.binding);
          r && this.scaleValues(r, t, s + 1);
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
  fnArg(e, t) {
    if (e.k === "ident") {
      const r = this.lookup(e.name);
      if (r?.k === "arg") {
        const { expr: i, ctx: a } = r;
        return this.inCtx(a, () => this.fnArg(i, t));
      }
      if (r?.k === "abstract")
        return r.used.n++, rf;
      if (r)
        return this.diag("E-ARG-FUNCTION", "error", `\`${e.name}\` is a pattern, not a function.`, e.range, "subtree-muted"), null;
      const o = this.functions.get(e.name);
      if (o) return this.userFnValue(o, [], t, e.range, e.range);
    }
    if (e.k === "call" && e.callee.k === "ident") {
      const r = e.callee.name, o = this.lookup(r);
      if (o)
        return o.k === "abstract" && o.used.n++, this.diag(
          "E-LX-CALL",
          "error",
          `\`${r}\` is a parameter, not a function. Use \`.apply(${r})\` to call a function argument.`,
          e.callee.range,
          "subtree-muted"
        ), null;
      const i = this.functions.get(r);
      if (i) return this.userFnValue(i, this.thunks(e.args), t, e.range, e.callee.range);
    }
    const s = (r, o, i, a) => {
      const c = this.reg.lookup(r);
      if (!c || c.entry.category !== "transform" && c.entry.category !== "tonal" || c.entry.id === "apply")
        return this.diag("E-ARG-FUNCTION", "error", `\`${r}\` is not a known transform.`, o, "subtree-muted"), null;
      if (ko.has(c.entry.id))
        return this.diag(
          "E-ARG-FUNCTION",
          "error",
          `\`${r}\` cannot be passed as a function; write it as a lambda, as in \`x => x.${r}(…)\`.`,
          o,
          "subtree-muted"
        ), null;
      this.alias(c, o);
      const l = this.lowerArgs(c.entry, this.spreads(i), a, t, r);
      return l ? { kind: "function", fn: { kind: "ref", fn: c.entry.id, args: l } } : null;
    };
    if (e.k === "ident") return s(e.name, e.range, [], e.range);
    if (e.k === "call" && e.callee.k === "ident") return s(e.callee.name, e.callee.range, e.args, e.range);
    if (e.k === "lambda") {
      const r = e.param, o = Eo(e.body), i = o.k === "ident" && o.name === r, a = e.body.k === "call" && e.body.callee.k === "ident" && o.k === "ident" && !Wt.has(o.name) && (this.reg.lookup(o.name) !== void 0 || this.functions.has(o.name)), c = e.params.length === 1 && e.params[0]?.default === void 0;
      if (r === null || !c || St.has(r) || !(i || a))
        return this.diag(
          "E-LX-LAMBDA",
          "error",
          "A function must take one parameter and transform it, as in `x => x.fast(2)`.",
          e.range,
          "subtree-muted"
        ), null;
      const l = this.freshParam(r), h = new Map(this.ctx.scope);
      h.set(r, { k: "param", id: l }), this.irParams.push(l);
      try {
        const u = this.inCtx({ ...this.ctx, scope: h }, () => this.pattern(e.body, Q(t, "lambda")));
        return { kind: "function", fn: { kind: "lambda", param: l, body: u } };
      } finally {
        this.irParams.pop();
      }
    }
    return this.diag(
      "E-ARG-FUNCTION",
      "error",
      "Expected a function such as `rev` or `x => x.fast(2)`.",
      e.range,
      "subtree-muted"
    ), null;
  }
}
function Ef(n) {
  return n.severity === "info" || n.severity === "warning" && n.effect === "none";
}
function wd(n, e) {
  const t = new hr(n.tree.source), s = n.diagnostics.filter(
    (w) => e?.includeBenign === !0 || !Ef(w) || e?.show?.includes(w.id) === !0
  ), r = n.diagnostics.length - s.length, o = r > 0 ? ` (${String(r)} cosmetic note${r === 1 ? "" : "s"} not shown)` : "";
  if (s.length === 0) return `tartlet: no issues to fix${o}`;
  const i = s.filter((w) => w.id !== "E-NAME-ERRORED"), a = i.length > 0 ? i : s, c = s.length - a.length, l = [`tartlet: ${String(a.length)} issue${a.length === 1 ? "" : "s"} to fix${o}`];
  for (const w of a) {
    const v = w.range.start.line, E = w.output !== void 0 ? `track "${w.output}", ` : w.definition !== void 0 ? `function "${w.definition}", ` : "";
    l.push(
      `  ${w.id}  ${E}line ${String(v + 1)}:`,
      `      ${t.lineText(v).trim()}`,
      `    ${w.message}`
    );
  }
  c > 0 && l.push(
    `  ${String(c)} more track${c === 1 ? " is" : "s are"} muted only because ${c === 1 ? "it uses" : "they use"} a definition listed above.`
  );
  const h = [...new Set(a.map((w) => w.range.start.line + 1))], u = h.length !== 1, f = a.filter((w) => w.definition !== void 0).length, d = f === a.length ? u ? "definitions on lines" : "definition on line" : f === 0 ? u ? "tracks on lines" : "track on line" : u ? "lines" : "line", m = f === 0 ? "tracks" : "lines";
  return l.push(`  Rewrite ONLY the ${d} ${h.join(", ")}; keep all other ${m} unchanged.`), l.join(`
`);
}
class ta extends Error {
  constructor(e) {
    super(`query budget exceeded: ${e}`), this.which = e;
  }
}
const cn = Object.freeze([]), Ct = 1024, Sf = /* @__PURE__ */ new Set(["0", "~", "f", "false", ""]);
function le(n) {
  return { query: n };
}
function pe(n) {
  if (--n.budget.steps < 0) throw new ta("steps");
}
function ke(n, e) {
  return { ...n, span: e };
}
function Ts(n) {
  return typeof n == "boolean" ? n : typeof n == "number" ? n !== 0 : typeof n == "string" ? !Sf.has(n) : rn(n) ? !Be(n) : n != null;
}
function ut(n, e) {
  return {
    whole: n.whole ? rt(n.whole, e) : null,
    part: rt(n.part, e),
    value: n.value,
    provenance: n.provenance
  };
}
function ne() {
  return le(() => []);
}
function mt(n, e = cn) {
  return le((t) => (pe(t), Ye(t.span).map((s) => {
    const r = ge(s.begin);
    return { whole: { begin: r, end: X(r, de) }, part: s, value: n, provenance: t.provenance ? e : cn };
  })));
}
function Rs(n) {
  return le((e) => (pe(e), ae(e.span.begin, e.span.end) ? [{ whole: null, part: e.span, value: n(e.span.begin, e), provenance: cn }] : []));
}
function Ge(n, e) {
  return le((t) => n.query(t).map((s) => ({ ...s, value: e(s.value) })));
}
function De(n) {
  return le((e) => (pe(e), n.flatMap((t) => t.query(e))));
}
function es(n, e, t) {
  if (Oe(t, e)) return ne();
  const s = ce(t, e);
  return le((r) => {
    pe(r);
    const o = [];
    for (const i of Ye(r.span)) {
      const a = ge(i.begin), c = X(a, e), l = at(i, { begin: c, end: X(a, t) });
      if (!l) continue;
      const h = (f) => X(a, be(ce(f, c), s)), u = (f) => X(c, Pe(ce(f, a), s));
      for (const f of n.query(ke(r, rt(l, h)))) o.push(ut(f, u));
    }
    return o;
  });
}
function na(n) {
  const e = n.reduce((r, [, o]) => X(r, o), J);
  if (Oe(e, J)) return ne();
  let t = J;
  const s = [];
  for (const [r, o] of n) {
    const i = be(t, e);
    t = X(t, o), s.push(es(r, i, be(t, e)));
  }
  return De(s);
}
function sa(n) {
  return na(n.map((e) => [e, de]));
}
function ra(n) {
  const e = n.length;
  if (e === 0) return ne();
  const t = oe(e);
  return le((s) => {
    pe(s);
    const r = [];
    for (const o of Ye(s.span)) {
      const i = ge(o.begin), a = ge(be(i, t)), c = F(ce(i, Pe(a, t))), l = n[c];
      if (!l) continue;
      const h = ce(i, a);
      for (const u of l.query(
        ke(
          s,
          rt(o, (f) => ce(f, h))
        )
      ))
        r.push(ut(u, (f) => X(f, h)));
    }
    return r;
  });
}
function Af(n, e) {
  const t = n.length;
  return t === 0 ? ne() : le((s) => {
    pe(s);
    const r = [];
    for (const o of Ye(s.span)) {
      const i = ge(o.begin), a = Math.min(t - 1, Math.floor(et(s.seed, e, Ue(i)) * t)), c = n[a];
      if (c) for (const l of c.query(ke(s, o))) r.push(l);
    }
    return r;
  });
}
function vt(n, e) {
  return Oe(n, J) ? ne() : it(n, de) ? e : le((t) => (pe(t), e.query(
    ke(
      t,
      rt(t.span, (s) => Pe(s, n))
    )
  ).map((s) => ut(s, (r) => be(r, n)))));
}
function Xs(n, e) {
  return Oe(n, J) ? ne() : vt(be(de, n), e);
}
function _t(n, e) {
  return Be(n) ? e : le((t) => (pe(t), e.query(
    ke(
      t,
      rt(t.span, (s) => ce(s, n))
    )
  ).map((s) => ut(s, (r) => X(r, n)))));
}
function So(n, e) {
  return _t(on(n), e);
}
function ts(n) {
  return le((e) => {
    pe(e);
    const t = [];
    for (const s of Ye(e.span)) {
      const r = ge(s.begin), o = X(r, X(r, de)), i = (a) => ({ begin: ce(o, a.end), end: ce(o, a.begin) });
      for (const a of n.query(ke(e, i(s))))
        t.push({
          whole: a.whole ? i(a.whole) : null,
          part: i(a.part),
          value: a.value,
          provenance: a.provenance
        });
    }
    return t;
  });
}
function Tf(n, e, t) {
  if (!(n >= 1)) return t;
  const s = e(t);
  return le((r) => {
    pe(r);
    const o = [];
    for (const i of Ye(r.span)) {
      const c = (F(ge(i.begin)) % n + n) % n === 0 ? s : t;
      for (const l of c.query(ke(r, i))) o.push(l);
    }
    return o;
  });
}
function Rf(n, e, t = !1) {
  if (!Number.isInteger(n) || n <= 1 || n > Ct) return e;
  const s = oe(n);
  return le((r) => {
    pe(r);
    const o = [];
    for (const i of Ye(r.span)) {
      const c = (F(ge(i.begin)) % n + n) % n, l = be(oe(c), s), h = t ? on(l) : l;
      if (Be(h)) {
        for (const u of e.query(ke(r, i))) o.push(u);
        continue;
      }
      for (const u of e.query(
        ke(
          r,
          rt(i, (f) => X(f, h))
        )
      ))
        o.push(ut(u, (f) => ce(f, h)));
    }
    return o;
  });
}
function Nf(n) {
  const e = ts(n);
  return le((t) => {
    pe(t);
    const s = [];
    for (const r of Ye(t.span)) {
      const i = (F(ge(r.begin)) % 2 + 2) % 2 === 1 ? e : n;
      for (const a of i.query(ke(t, r))) s.push(a);
    }
    return s;
  });
}
function If(n, e) {
  const t = Math.floor(F(n));
  if (t <= 0 || t > Ct) return ne();
  if (t === 1) return e;
  const s = oe(t);
  return le((r) => {
    pe(r);
    const o = [];
    for (const i of e.query(r)) {
      if (!i.whole) {
        o.push(i);
        continue;
      }
      const a = i.whole, c = be(ce(a.end, a.begin), s);
      for (let l = 0; l < t; l++) {
        const h = X(a.begin, Pe(c, oe(l))), u = { begin: h, end: X(h, c) }, f = at(u, i.part);
        f && o.push({ ...i, whole: u, part: f });
      }
    }
    return o;
  });
}
function Zt(n, e, t = "", s = !1) {
  return n <= 0 ? s ? ne() : e : le(
    (r) => e.query(r).filter((o) => {
      const i = (o.whole ?? o.part).begin, a = et(r.seed, t, Ue(ge(i)), Ue(i), "0") >= n;
      return s ? !a : a;
    })
  );
}
function Ao(n, e) {
  return le((t) => e.query({ ...t, seed: n }));
}
function To(n, e = !1) {
  const t = n.reduce((s, r) => X(s, r.len), J);
  return n.length === 0 || Oe(t, J) ? ne() : le((s) => {
    pe(s);
    const r = [], { begin: o, end: i } = s.span;
    if (!ae(o, i)) return r;
    let a = e ? J : ge(be(o, t));
    for (; ; ) {
      const c = Pe(a, t);
      if (!ae(c, i)) break;
      pe(s);
      for (const l of n) {
        const h = X(c, l.start), u = { begin: h, end: X(h, l.len) }, f = at(s.span, u);
        if (f)
          for (const d of l.pat.query(
            ke(
              s,
              rt(f, (m) => ce(m, h))
            )
          )) {
            const m = ut(d, (v) => X(v, h)), w = m.whole ? at(m.whole, u) : null;
            m.whole && !w || r.push({ ...m, whole: w });
          }
      }
      if (e) break;
      a = X(a, de);
    }
    return r;
  });
}
function Ns(n, e, t) {
  return le((s) => {
    const r = e !== null && ae(s.span.begin, e) ? e : s.span.begin, o = t !== null && ae(t, s.span.end) ? t : s.span.end;
    if (!ae(r, o)) return [];
    const i = [];
    for (const a of n.query(ke(s, { begin: r, end: o }))) {
      if (!a.whole) {
        i.push(a);
        continue;
      }
      const c = at(a.whole, { begin: e ?? a.whole.begin, end: t ?? a.whole.end });
      c && i.push({ ...a, whole: c });
    }
    return i;
  });
}
function Is(n, e) {
  return Oe(n, J) ? ne() : le((t) => {
    pe(t);
    const s = [];
    for (let r = ge(be(t.span.begin, n)); ; r = X(r, de)) {
      const o = Pe(r, n);
      if (!ae(o, t.span.end)) break;
      pe(t);
      const i = { begin: o, end: X(o, n) }, a = at(i, t.span);
      if (!a) continue;
      const c = e(F(r));
      c !== void 0 && s.push({ whole: i, part: a, value: c, provenance: cn });
    }
    return s;
  });
}
function Pf(n) {
  return le((e) => {
    pe(e);
    const t = [];
    for (const s of Ye(e.span)) {
      const r = F(ge(s.begin));
      for (const o of n(r).query(ke(e, s))) t.push(o);
    }
    return t;
  });
}
function Cf(n, e) {
  return Be(n) ? e : le((t) => {
    pe(t);
    const s = [];
    for (const r of Ye(t.span)) {
      const o = Pe(ge(r.begin), n), i = ce(o, ge(o));
      if (Be(i)) {
        for (const a of e.query(ke(t, r))) s.push(a);
        continue;
      }
      for (const a of e.query(
        ke(
          t,
          rt(r, (c) => ce(c, i))
        )
      ))
        s.push(ut(a, (c) => X(c, i)));
    }
    return s;
  });
}
function Ps(n, e) {
  return le((t) => n.query(t).map((s) => ({ ...s, value: e(s.value, (s.whole ?? s.part).begin) })));
}
function Of(n, e) {
  return Oe(n, J) ? e : it(n, de) ? ts(e) : le((t) => {
    pe(t);
    const s = [];
    let r = t.span.begin;
    for (; ae(r, t.span.end); ) {
      pe(t);
      const o = Pe(ge(be(r, n)), n), i = Bt(X(o, n), t.span.end), a = X(X(o, o), n), c = (l) => ({ begin: ce(a, l.end), end: ce(a, l.begin) });
      for (const l of e.query(ke(t, c({ begin: r, end: i }))))
        s.push({ ...l, whole: l.whole ? c(l.whole) : null, part: c(l.part) });
      r = i;
    }
    return s;
  });
}
function oa(n) {
  return ce(n, ge(n));
}
function Pt(n, e) {
  return le((t) => n.query(t).filter((s) => e((s.whole ?? s.part).begin)));
}
function $f(n, e, t, s) {
  if (!ae(n, e)) return s;
  const r = (o) => {
    const i = oa(o);
    return Oe(n, i) && ae(i, e);
  };
  return De([Pt(t(s), r), Pt(s, (o) => !r(o))]);
}
function Lf(n, e, t, s = !1) {
  if (!Number.isInteger(n) || n < 1 || n > Ct) return t;
  const r = oe(n), o = (i) => {
    const a = ge(i), l = (F(a) % n + n) % n, h = s ? (n - l) % n : l;
    return F(ge(Pe(ce(i, a), r))) === h;
  };
  return De([Pt(e(t), o), Pt(t, (i) => !o(i))]);
}
function rs(n, e, t) {
  const s = e(t);
  return le((r) => {
    pe(r);
    const o = [];
    for (const i of Ye(r.span)) {
      const a = n(ge(i.begin), r) ? s : t;
      for (const c of a.query(ke(r, i))) o.push(c);
    }
    return o;
  });
}
function qf(n, e, t) {
  return n >= 1 ? rs(
    (s) => (F(s) % n + n) % n === n - 1,
    e,
    t
  ) : t;
}
function _f(n) {
  return rs(
    (e) => (F(e) % 2 + 2) % 2 === 1,
    (e) => _t(oe(1, 4), es(e, J, oe(1, 2))),
    n
  );
}
function Gf(n, e, t, s) {
  return n <= 0 ? t : rs((r, o) => et(o.seed, s, Ue(r)) < n, e, t);
}
function Ro(n, e, t) {
  if (!ae(n, e)) return ne();
  const s = ce(e, n);
  return Be(n) && it(s, de) ? t : le((r) => {
    pe(r);
    const o = [];
    for (const i of Ye(r.span)) {
      const a = ge(i.begin), c = (h) => X(X(a, n), Pe(ce(h, a), s)), l = (h) => X(a, be(ce(ce(h, a), n), s));
      for (const h of t.query(ke(r, rt(i, c)))) o.push(ut(h, l));
    }
    return o;
  });
}
function No(n, e) {
  return Oe(n, J) || Qs(n, de) ? e : ae(Pe(n, oe(Ct)), de) ? ne() : le((t) => {
    pe(t);
    const s = [];
    for (const r of Ye(t.span)) {
      const o = ge(r.begin), i = X(o, de);
      for (let a = 0; ; a++) {
        const c = Pe(n, oe(a)), l = X(o, c);
        if (!ae(l, r.end)) break;
        const h = at(r, { begin: l, end: Bt(X(l, n), i) });
        if (h)
          for (const u of e.query(
            ke(
              t,
              rt(h, (f) => ce(f, c))
            )
          ))
            s.push(ut(u, (f) => X(f, c)));
      }
    }
    return s;
  });
}
function Df(n, e) {
  return !Number.isInteger(n) || n < 1 || n > Ct ? e : Hn(vt(oe(n), mt(!0)), e, (t, s) => s);
}
function Io(n, e) {
  return Oe(n, J) ? e : Qs(n, de) ? ne() : le((t) => {
    pe(t);
    const s = [];
    for (const r of e.query(t)) {
      if (!r.whole) {
        s.push(r);
        continue;
      }
      const o = r.whole, i = { begin: X(o.begin, Pe(n, ce(o.end, o.begin))), end: o.end }, a = at(i, r.part);
      a && s.push({ ...r, whole: i, part: a });
    }
    return s;
  });
}
function Po(n, e, t) {
  if (!Number.isInteger(e) || e < 1 || e > Ct || Be(n)) return t;
  const s = oe(e), r = oe(1, 2), o = (a) => !ae(oa(a), r), i = Xs(s, t);
  return vt(s, De([_t(n, Pt(i, o)), Pt(i, (a) => !o(a))]));
}
function Bf(n, e, t, s = !1) {
  if (!Number.isInteger(n) || n <= 1 || n > Ct) return e;
  const r = (o, i) => {
    if (s)
      return Array.from({ length: n }, (c, l) => Math.min(n - 1, Math.floor(et(o, t, i, String(l)) * n)));
    const a = Array.from({ length: n }, (c, l) => l);
    for (let c = n - 1; c > 0; c--) {
      const l = Math.min(c, Math.floor(et(o, t, i, "p", String(c)) * (c + 1))), h = a[c] ?? c;
      a[c] = a[l] ?? l, a[l] = h;
    }
    return a;
  };
  return Ys(n, (o, i) => r(o.seed, Ue(i)), e);
}
function Ys(n, e, t) {
  if (!Number.isInteger(n) || n < 1 || n > Ct) return t;
  const s = oe(n);
  return le((r) => {
    pe(r);
    const o = [];
    for (const i of Ye(r.span)) {
      const a = ge(i.begin), c = e(r, a);
      for (let l = 0; l < n; l++) {
        const h = at(i, { begin: X(a, be(oe(l), s)), end: X(a, be(oe(l + 1), s)) });
        if (!h) continue;
        const u = be(oe((c[l] ?? l) - l), s);
        for (const f of t.query(
          ke(
            r,
            rt(h, (d) => X(d, u))
          )
        ))
          o.push(ut(f, (d) => ce(d, u)));
      }
    }
    return o;
  });
}
function Co(n, e, t) {
  return le((s) => (pe(s), n.query(s).map((r) => {
    const o = r.whole ?? r.part;
    let i;
    for (const a of e.query(ke(s, o)))
      if (Oe(a.part.begin, o.begin) && ae(o.begin, a.part.end)) {
        i = a.value;
        break;
      }
    return { whole: r.whole, part: r.part, value: t(r.value, i), provenance: r.provenance };
  })));
}
function Gt(n, e) {
  return le((t) => {
    pe(t);
    const s = [];
    for (const r of n.query(t)) for (const o of e(r.value).query(ke(t, r.part))) s.push(o);
    return s;
  });
}
function Hn(n, e, t, s) {
  return le((r) => {
    pe(r);
    const o = [];
    for (const i of n.query(r))
      for (const a of e.query(ke(r, i.whole ?? i.part))) {
        if (s && !s(a.value)) continue;
        const c = at(i.part, a.part);
        c && o.push({
          whole: i.whole,
          part: c,
          value: t(i.value, a.value),
          provenance: r.provenance ? [...i.provenance, ...a.provenance] : cn
        });
      }
    return o;
  });
}
function Oo(n, e, t, s) {
  return le((r) => {
    pe(r);
    const o = [];
    for (const i of e.query(r))
      if (!(s && !s(i.value)))
        for (const a of n.query(ke(r, i.whole ?? i.part))) {
          const c = at(i.part, a.part);
          c && o.push({
            whole: i.whole,
            part: c,
            value: t(a.value, i.value),
            provenance: r.provenance ? [...a.provenance, ...i.provenance] : cn
          });
        }
    return o;
  });
}
const Ff = oe(It), kn = (n) => {
  const e = Ae(n.text);
  return e ? mt(e) : ne();
}, Cs = (n) => Math.floor(F(n));
function Vf(n, e) {
  if (e <= 0) return [];
  if (n <= 0) return Array.from({ length: e }, () => !1);
  if (n >= e) return Array.from({ length: e }, () => !0);
  let t = Array.from({ length: n }, () => [!0]), s = Array.from({ length: e - n }, () => [!1]);
  for (; s.length > 1; ) {
    const r = Math.min(t.length, s.length), o = [];
    for (let a = 0; a < r; a++) o.push([...t[a] ?? [], ...s[a] ?? []]);
    const i = t.length > r ? t.slice(r) : s.slice(r);
    t = o, s = i;
  }
  return [...t.flat(), ...s.flat()];
}
function ia(n, e, t, s) {
  if (t <= 0 || t > It) return ne();
  const r = Vf(e, t), o = (s % t + t) % t, i = r.slice(o).concat(r.slice(0, o));
  return sa(i.map((a) => a ? n : ne()));
}
function zf(n) {
  return n.t !== "seq" ? de : n.steps.reduce((e, t) => X(e, Pe(t.weight, oe(t.replicate))), J);
}
function Uf(n, e, t) {
  switch (e.op) {
    case "fast":
    case "slow": {
      const s = Dt(e.by, kn, t);
      return Gt(s, (r) => Be(r) ? ne() : vt(e.op === "fast" ? r : be(de, r), n));
    }
    case "degrade":
      return Zt(e.amount ?? 0.5, n, `${t}?${String(e.at ?? 0)}`);
    case "euclid": {
      const s = Dt(e.k, kn, t), r = Dt(e.n, kn, t), o = e.rot ? Dt(e.rot, kn, t) : mt(J);
      return Gt(
        s,
        (i) => Gt(r, (a) => Gt(o, (c) => ia(n, Cs(i), Cs(a), Cs(c))))
      );
    }
  }
}
function Dt(n, e, t = "") {
  const s = (r) => Dt(r, e, t);
  switch (n.t) {
    case "atom":
      return e(n);
    case "rest":
      return ne();
    case "stack":
      return De(n.layers.map(s));
    case "alt":
      return ra(n.items.map(s));
    case "choice":
      return Af(n.items.map(s), `${t}|${String(n.at ?? 0)}`);
    case "poly": {
      const r = n.layers.map(zf), o = n.layers.map(s), i = n.steps ? Dt(n.steps, kn, t) : mt(r[0] ?? de);
      return Gt(i, (a) => Be(a) || Ks(a, Ff) ? ne() : De(
        o.map((c, l) => {
          const h = r[l] ?? de;
          return Be(h) ? ne() : vt(be(a, h), c);
        })
      ));
    }
    case "seq": {
      const r = [];
      for (const o of n.steps) {
        const i = o.ops.reduce((a, c) => Uf(a, c, t), s(o.body));
        for (let a = 0; a < o.replicate; a++) r.push([i, o.weight]);
      }
      return r.length === 1 && r[0] ? r[0][0] : na(r);
    }
  }
}
const $o = /* @__PURE__ */ new Map(), Wf = [], jf = /* @__PURE__ */ new Map(), jt = [], Lo = 2 * Math.PI, Jt = (n) => F(ce(n, ge(n))), Hf = /* @__PURE__ */ new Map([
  ["sine", (n) => (Math.sin(Lo * F(n)) + 1) / 2],
  ["cosine", (n) => (Math.cos(Lo * F(n)) + 1) / 2],
  ["saw", (n) => Jt(n)],
  ["isaw", (n) => 1 - Jt(n)],
  [
    "tri",
    (n) => {
      const e = Jt(n);
      return e < 0.5 ? 2 * e : 2 - 2 * e;
    }
  ],
  ["square", (n) => Jt(n) < 0.5 ? 0 : 1],
  ["rand", (n, e, t) => et(e.seed, t, "rand", Ue(n))],
  [
    // Smooth noise: one seeded value per cycle boundary, eased in between (TS-56).
    "perlin",
    (n, e, t) => {
      const s = ge(n), r = et(e.seed, t, "perlin", Ue(s)), o = et(e.seed, t, "perlin", Ue(X(s, de))), i = Jt(n);
      return r + (o - r) * i * i * (3 - 2 * i);
    }
  ]
]), Xf = new Set(gi), Yf = new Set(Mi), Kf = /* @__PURE__ */ new Map([
  ["often", 0.75],
  ["rarely", 0.25],
  ["almostNever", 0.1],
  ["almostAlways", 0.9]
]), Qf = /* @__PURE__ */ new Map([
  ["add", (n, e) => n + e],
  ["sub", (n, e) => n - e],
  ["mul", (n, e) => n * e],
  ["div", (n, e) => e === 0 ? n : n / e],
  ["mod", (n, e) => e === 0 ? n : (n % e + e) % e]
]), Zf = 64, Ht = 1024, Os = 16, Jf = 60, $s = 2 ** 31, ed = (n) => (n % $s + $s) % $s, td = 1.3;
function nd(n, e, t) {
  return le(
    (s) => n.query(s).map((r) => {
      const o = r.value, i = typeof o.s == "string" ? o.s : "", a = Xf.has(i) || typeof o.syl == "string", c = typeof o.icorr == "number", l = Yf.has(i) || typeof o.grain == "number", h = typeof o.spectral == "string" && o.spectral !== "none", u = t && (i !== "" || typeof o.note == "object");
      if (!a && !c && !l && !h && !u) return r;
      const f = Ue((r.whole ?? r.part).begin), d = un();
      if (Object.assign(d, o), a) {
        const m = o.note, w = typeof m?.value == "number" ? String(m.value) : "";
        d.vseed = et(s.seed, e, "vseed", f, w, i);
      }
      return c && (d.iseed = et(s.seed, e, "iseed", f, i)), l && (d.tseed = et(s.seed, e, "tseed", f, i)), h && (d.dseed = et(s.seed, e, "dseed", f, i)), u && (d.rseed = et(s.seed, e, "rseed", f, i)), { ...r, value: d };
    })
  );
}
function ln(n) {
  return typeof n == "object" && n !== null && !rn(n);
}
function un() {
  return /* @__PURE__ */ Object.create(null);
}
function tn(n) {
  return rn(n) ? F(n) : n;
}
function Ls(n, e) {
  const t = un();
  if (e === "") return t;
  if (n === "s")
    ln(e) && typeof e.s == "string" ? (t.s = e.s, typeof e.n == "number" && (t.n = e.n)) : typeof e == "string" && (t.s = e);
  else if (n === "note") {
    const s = typeof e == "string" ? ss(e) : tn(e);
    typeof s == "number" && Number.isFinite(s) && (t.note = { kind: "midi", value: s });
  } else
    t[n] = tn(e);
  return t;
}
function qs(n, e) {
  const t = un();
  return ln(n) && Object.assign(t, n), Object.assign(t, e), t;
}
function Nt(n, e, t = !1) {
  if (typeof n == "number") return e(n);
  if (rn(n)) return e(F(n));
  if (!ln(n)) return n;
  const s = un();
  Object.assign(s, n);
  const r = n.note;
  return r?.kind === "midi" && typeof r.value == "number" ? s.note = { kind: "midi", value: e(r.value) } : !t && typeof n.n == "number" && (s.n = e(n.n)), s;
}
function qo(n, e, t, s) {
  return typeof e == "number" ? Nt(n, (r) => t(r, e), s) : n;
}
function yn(n, e, t) {
  if (!ln(n)) return n;
  const s = un();
  Object.assign(s, n);
  const r = n[e];
  return s[e] = (typeof r == "number" ? r : 1) * t, s;
}
function zn(n) {
  return n.v;
}
function re(n) {
  return n?.kind === "const" && n.value.t === "num" ? F(n.value.v) : null;
}
function xe(n) {
  return n?.kind === "const" && n.value.t === "num" ? n.value.v : null;
}
function At(n) {
  return n?.kind === "const" && n.value.t === "str" ? n.value.v : null;
}
function sd(n, e) {
  const t = ln(n) ? n.note : void 0, s = e ?? (t?.kind === "midi" ? Jf : 0);
  return Nt(n, (r) => {
    const o = 2 * s - r;
    return o === 0 ? 0 : o;
  });
}
const _o = (n) => (n % 12 + 12) % 12;
function rd(n) {
  const e = n.indexOf("/");
  if (e < 0) return Ae(n);
  const t = Ae(n.slice(0, e)), s = Ae(n.slice(e + 1));
  return t && s && !Be(s) ? be(t, s) : null;
}
function od(n, e) {
  const t = e?.locate ?? ((g) => ({ line: 0, col: g, byte: g })), s = new Map(n.bindings.map((g) => [g.id, g])), r = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Set(), i = /* @__PURE__ */ new WeakMap(), a = Yh(e?.documentId ?? "", e?.blobIndex ?? "", e?.seed ?? n.settings.seed), c = (g, p) => {
    switch (p) {
      case "note":
        return ss(g.text) ?? void 0;
      case "sample":
        return g.index === void 0 ? { s: g.text } : { s: g.text, n: g.index };
      case "number":
        return Ae(g.text) ?? void 0;
      default:
        return g.text;
    }
  }, l = (g, p, k) => g.kind === "const" ? mt(zn(g.value), p) : g.kind === "pattern" ? h(g.node, k) : ne();
  function h(g, p) {
    switch (g.kind) {
      case "mini":
        return Dt(
          g.ast,
          (k) => {
            const A = c(k, g.valueKind);
            if (A === void 0) return ne();
            const O = [
              {
                node: g.id,
                range: { start: t(g.textOffset + k.range[0]), end: t(g.textOffset + k.range[1]) },
                role: "origin"
              }
            ];
            return mt(A, O);
          },
          g.id
        );
      case "pure":
        return mt(zn(g.value), [{ node: g.id, range: g.range, role: "origin" }]);
      case "signal": {
        const k = Hf.get(g.fn);
        return k ? Rs((A, O) => k(A, O, g.id)) : ne();
      }
      case "param":
        return Rs((k, A) => {
          const O = A.controls.get(g.name);
          let T = typeof O == "number" ? O : rn(O) ? F(O) : typeof O == "string" && O.trim() !== "" ? Number(O) : g.defaultValue;
          return Number.isFinite(T) || (T = g.defaultValue), g.min !== void 0 && T < g.min && (T = g.min), g.max !== void 0 && T > g.max && (T = g.max), T;
        });
      case "silence":
      case "error":
        return ne();
      case "ref": {
        const k = p.get(g.binding);
        if (k) return k;
        const A = r.get(g.binding);
        if (A) return A;
        const O = s.get(g.binding);
        if (!O || o.has(g.binding)) return ne();
        o.add(g.binding);
        const T = h(O.expr, $o);
        return o.delete(g.binding), r.set(g.binding, T), T;
      }
      case "combine": {
        const k = g.children.map((A) => h(A, p));
        return g.op === "stack" ? De(k) : g.op === "slowcat" ? ra(k) : g.op === "fastcat" ? sa(k) : ne();
      }
      case "transform":
        return g.fn === "form" ? u(g, p) : m(g.fn, h(g.target, p), g.args, p, g.id);
      case "control": {
        if (g.value.kind === "const") {
          const A = Ls(g.control, zn(g.value.value));
          return g.target === null ? mt(A, [{ node: g.id, range: g.range, role: "control" }]) : Ge(h(g.target, p), (O) => qs(O, A));
        }
        const k = Ge(
          l(g.value, [{ node: g.id, range: g.range, role: "control" }], p),
          (A) => Ls(g.control, A)
        );
        return g.target === null ? k : Hn(h(g.target, p), k, qs);
      }
    }
  }
  function u(g, p) {
    const k = At(g.args[0]), A = k === null ? null : Ni(k, { numbered: !0 });
    if (!A || "error" in A) return ne();
    const O = g.target.kind === "combine" ? g.target.children.map((b) => h(b, p)) : [];
    let T = J;
    const C = A.sections.map((b) => {
      const M = O[b.part] ?? ne(), N = { pat: b.primes > 0 ? Ao(Q(a, "seed", "'".repeat(b.primes)), M) : M, start: T, len: b.len };
      return T = X(T, b.len), N;
    }), _ = To(C);
    return i.set(_, To(C, !0)), _;
  }
  function f(g, p, k, A) {
    if (g.kind === "ref") return m(g.fn, p, g.args, k, A);
    const O = new Map(k);
    return O.set(`param:${g.param}`, p), h(g.body, O);
  }
  function d(g, p, k) {
    return g ? g.kind === "const" ? g.value.t === "num" ? k(g.value.v) : null : g.kind === "pattern" ? Gt(
      h(g.node, p),
      (A) => rn(A) ? k(A) : typeof A == "number" && Number.isFinite(A) ? k(bt(A)) : ne()
    ) : null : null;
  }
  function m(g, p, k, A, O) {
    const T = k[0], C = `${O}:f`, _ = (b, M) => De([Zt(b, p, O), f(M, Zt(b, p, O, !0), A, C)]);
    switch (g) {
      case "fast":
        return d(T, A, (b) => vt(b, p)) ?? p;
      case "slow":
        return d(T, A, (b) => Be(b) ? ne() : Xs(b, p)) ?? p;
      case "late":
        return d(T, A, (b) => _t(b, p)) ?? p;
      case "early":
        return d(T, A, (b) => So(b, p)) ?? p;
      case "rev":
        return ts(p);
      case "degradeBy":
        return d(T, A, (b) => Zt(F(b), p, O)) ?? p;
      case "undegradeBy":
        return d(T, A, (b) => Zt(F(b), p, O, !0)) ?? p;
      case "degrade":
        return Zt(0.5, p, O);
      case "sometimesBy": {
        const b = re(T), M = k[1];
        return b === null || M?.kind !== "function" ? p : _(b, M.fn);
      }
      case "sometimes":
        return T?.kind === "function" ? _(0.5, T.fn) : p;
      case "often":
      case "rarely":
      case "almostNever":
      case "almostAlways":
        return T?.kind === "function" ? _(Kf.get(g) ?? 0.5, T.fn) : p;
      case "always":
        return T?.kind === "function" ? f(T.fn, p, A, C) : p;
      case "never":
        return p;
      case "someCyclesBy":
      case "someCycles": {
        const b = g === "someCycles" ? 0.5 : re(T), M = g === "someCycles" ? T : k[1];
        return b === null || M?.kind !== "function" ? p : Gf(b, (I) => f(M.fn, I, A, C), p, O);
      }
      case "shuffle":
      case "scramble": {
        const b = re(T);
        return b === null ? p : Bf(Math.floor(b), p, O, g === "scramble");
      }
      case "every": {
        const b = re(T), M = k[1];
        return b === null || M?.kind !== "function" ? p : Tf(Math.floor(b), (I) => f(M.fn, I, A, C), p);
      }
      case "lastOf": {
        const b = re(T), M = k[1];
        return b === null || M?.kind !== "function" ? p : qf(Math.floor(b), (I) => f(M.fn, I, A, C), p);
      }
      case "within": {
        const b = xe(T), M = xe(k[1]), I = k[2];
        return b === null || M === null || I?.kind !== "function" ? p : $f(b, M, (N) => f(I.fn, N, A, C), p);
      }
      case "chunk":
      case "chunkBack": {
        const b = re(T), M = k[1];
        return b === null || M?.kind !== "function" ? p : Lf(Math.floor(b), (I) => f(M.fn, I, A, C), p, g === "chunkBack");
      }
      case "superimpose":
        return T?.kind === "function" ? De([p, f(T.fn, p, A, C)]) : p;
      case "echo": {
        const b = re(T), M = xe(k[1]), I = re(k[2]);
        if (b === null || M === null || I === null) return p;
        const N = Math.min(Math.floor(b), Zf);
        if (N < 1) return p;
        const L = [p];
        for (let B = 1; B < N; B++) {
          const W = I ** B;
          L.push(Ge(_t(Pe(M, oe(B)), p), (H) => yn(H, "gain", W)));
        }
        return De(L);
      }
      case "zoom": {
        const b = xe(T), M = xe(k[1]);
        return b === null || M === null ? p : Ro(b, M, p);
      }
      case "compress": {
        const b = xe(T), M = xe(k[1]);
        return b === null || M === null || ae(b, J) || ae(de, M) || !ae(b, M) ? p : es(p, b, M);
      }
      case "fastGap": {
        const b = xe(T);
        return b === null || ae(b, de) ? p : es(p, J, be(de, b));
      }
      case "linger": {
        const b = xe(T);
        return b === null ? p : No(b, p);
      }
      case "segment": {
        const b = re(T);
        return b === null ? p : Df(Math.floor(b), p);
      }
      case "hurry":
        return d(T, A, (b) => {
          const M = F(b);
          return Ge(vt(b, p), (I) => yn(I, "speed", M));
        }) ?? p;
      case "swingBy": {
        const b = xe(T), M = re(k[1]);
        return b === null || M === null ? p : Po(b, Math.floor(M), p);
      }
      case "swing": {
        const b = re(T);
        return b === null ? p : Po(oe(1, 3), Math.floor(b), p);
      }
      case "brak":
        return _f(p);
      case "press":
        return Io(oe(1, 2), p);
      case "pressBy":
        return d(T, A, (b) => Io(b, p)) ?? p;
      case "iter":
      case "iterBack": {
        const b = re(T);
        return b === null ? p : Rf(Math.floor(b), p, g === "iterBack");
      }
      case "palindrome":
        return Nf(p);
      case "off": {
        const b = k[1];
        return b?.kind !== "function" ? p : d(T, A, (M) => De([p, f(b.fn, _t(M, p), A, C)])) ?? p;
      }
      case "jux": {
        if (T?.kind !== "function") return p;
        const b = (M, I) => Ge(M, (N) => qs(N, Ls("pan", I)));
        return De([b(p, 0), b(f(T.fn, p, A, C), 1)]);
      }
      case "ply":
        return d(T, A, (b) => If(b, p)) ?? p;
      case "struct":
        return T ? Oo(p, l(T, jt, A), (b) => b, Ts) : p;
      case "mask":
        return T ? Hn(p, l(T, jt, A), (b) => b, Ts) : p;
      case "accent":
        return T ? Co(
          p,
          l(T, jt, A),
          (b, M) => M !== void 0 && Ts(M) ? yn(b, "gain", td) : b
        ) : p;
      case "euclid": {
        const b = re(T), M = re(k[1]), I = re(k[2]) ?? 0;
        return b === null || M === null ? p : Oo(p, ia(mt(!0), Math.floor(b), Math.floor(M), Math.floor(I)), (N) => N);
      }
      case "add":
      case "sub":
      case "mul":
      case "div":
      case "mod":
      case "transpose":
      case "octave": {
        if (!T) return p;
        const b = g === "transpose" || g === "octave", M = Qf.get(b ? "add" : g);
        if (!M) return p;
        const I = g === "octave" ? 12 : 1, N = (L) => {
          const B = tn(L);
          return typeof B == "number" ? B * I : B;
        };
        if (T.kind === "const") {
          const L = N(zn(T.value));
          return Ge(p, (B) => qo(B, L, M, b));
        }
        return Hn(p, l(T, jt, A), (L, B) => qo(L, N(B), M, b));
      }
      case "round":
        return Ge(p, (b) => Nt(b, (M) => Math.round(M)));
      case "floor":
        return Ge(p, (b) => Nt(b, (M) => Math.floor(M)));
      case "ceil":
        return Ge(p, (b) => Nt(b, (M) => Math.ceil(M)));
      case "toBipolar":
      case "fromBipolar":
        return Ge(p, (b) => {
          const M = tn(b);
          return typeof M != "number" ? b : g === "toBipolar" ? M * 2 - 1 : (M + 1) / 2;
        });
      case "irand": {
        const b = re(T);
        if (b === null || b < 1) return p;
        const M = Math.floor(b);
        return Ge(p, (I) => {
          const N = tn(I);
          return typeof N == "number" ? Math.min(M - 1, Math.floor(N * M)) : I;
        });
      }
      case "range": {
        const b = re(T), M = re(k[1]);
        return b === null || M === null ? p : Ge(p, (I) => {
          const N = tn(I);
          return typeof N == "number" ? b + N * (M - b) : I;
        });
      }
      case "seed": {
        if (T?.kind !== "const") return p;
        const b = T.value, M = b.t === "num" ? Ue(b.v) : String(b.v);
        return Ao(Q(a, "seed", M), p);
      }
      case "label":
        return p;
      case "scale": {
        if (!T) return p;
        const b = (N, L) => {
          if (!L || !ln(N) || typeof N.n != "number") return N;
          const B = un();
          return Object.assign(B, N), delete B.n, B.note = { kind: "midi", value: Rc(N.n, L) }, B;
        };
        if (T.kind === "const") {
          if (T.value.t !== "str") return p;
          const N = Mn(T.value.v);
          return N ? Ge(p, (L) => b(L, N)) : p;
        }
        const M = /* @__PURE__ */ new Map(), I = (N) => {
          if (typeof N != "string") return null;
          let L = M.get(N);
          return L === void 0 && (L = Mn(N), M.set(N, L)), L;
        };
        return Co(p, l(T, jt, A), (N, L) => b(N, I(L)));
      }
      // ---- long-form transforms and generators (docs/symphonic.md)
      case "once": {
        const b = i.get(p);
        if (b) return b;
        const M = xe(T);
        return Ns(p, null, M !== null && ae(J, M) ? M : de);
      }
      case "inWindows": {
        const b = At(T), M = k[1], I = xe(k[2]) ?? J;
        if (b === null || M?.kind !== "function") return p;
        const N = b.split(/\s+/).filter((H) => H !== "").map(rd);
        if (N.length % 2 !== 0 || N.length > 2 * Ht) return p;
        const L = [];
        for (let H = 0; H + 1 < N.length; H += 2) {
          const ie = N[H], ue = N[H + 1];
          if (!ie || !ue) return p;
          L.push([ie, ue]);
        }
        const B = ae(J, I), W = (H) => {
          const ie = B ? ce(H, Pe(ge(be(H, I)), I)) : H;
          return L.some(([ue, se]) => Oe(ue, ie) && ae(ie, se));
        };
        return De([Pt(f(M.fn, p, A, C), W), Pt(p, (H) => !W(H))]);
      }
      case "during": {
        const b = re(T), M = re(k[1]), I = k[2], N = re(k[3]);
        if (b === null || M === null || I?.kind !== "function") return p;
        const L = N !== null && N > 0 ? N : 0;
        return rs(
          (B) => {
            const W = F(B), H = L > 0 ? (W % L + L) % L : W;
            return H >= b && H < M;
          },
          (B) => f(I.fn, B, A, C),
          p
        );
      }
      case "enter": {
        const b = xe(T);
        return b === null ? p : Ns(p, b, null);
      }
      case "exit": {
        const b = xe(T);
        return b === null ? p : Ns(p, null, b);
      }
      case "fadein": {
        const b = re(T);
        return b === null || b <= 0 ? p : Ps(p, (M, I) => yn(M, "gain", Math.min(1, Math.max(0, F(I) / b))));
      }
      case "fadeout": {
        const b = re(T), M = re(k[1]);
        return b === null || M === null || b <= 0 ? p : Ps(
          p,
          (I, N) => yn(I, "gain", Math.min(1, Math.max(0, 1 - (F(N) - M) / b)))
        );
      }
      case "invert": {
        const b = re(T);
        return Ge(p, (M) => sd(M, b));
      }
      case "retro":
        return Of(xe(T) ?? de, p);
      case "sequence": {
        const b = re(T), M = re(k[1]);
        if (b === null || M === null) return p;
        const I = Math.min(Ht, Math.max(1, Math.floor(M)));
        return Ps(p, (N, L) => {
          const W = (F(ge(L)) % I + I) % I;
          return W === 0 ? N : Nt(N, (H) => H + b * W);
        });
      }
      case "canon": {
        const b = re(T), M = xe(k[1]), I = re(k[2]) ?? 0;
        if (b === null || M === null) return p;
        const N = Math.min(Os, Math.max(1, Math.floor(b))), L = [];
        for (let B = 0; B < N; B++) {
          const W = _t(Pe(M, oe(B)), p);
          L.push(
            I === 0 || B === 0 ? W : Ge(W, (H) => Nt(H, (ie) => ie + I * B))
          );
        }
        return De(L);
      }
      case "prolation": {
        const b = k.slice(0, Os).map((M) => xe(M)).filter((M) => M !== null && ae(J, M)).map((M) => vt(M, p));
        return b.length === 0 ? p : De(b);
      }
      case "fragment": {
        const b = xe(T);
        return b === null ? p : No(b, p);
      }
      case "augment":
        return d(T, A, (b) => Be(b) ? ne() : Xs(b, p)) ?? p;
      case "phase": {
        const b = xe(T);
        return b === null ? p : Cf(b, p);
      }
      case "additive":
      case "subtractive": {
        const b = re(T);
        if (b === null) return p;
        const M = Math.floor(b);
        if (M < 1 || M > Ht) return p;
        const I = /* @__PURE__ */ new Map();
        return Pf((N) => {
          const L = (N % M + M) % M, B = g === "additive" ? L + 1 : M - L;
          let W = I.get(B);
          return W || (W = Ro(J, oe(B, M), p), I.set(B, W)), W;
        });
      }
      case "converge": {
        const b = xe(T);
        if (b === null) return p;
        const M = k.slice(1, 1 + Os).map((I) => xe(I)).filter((I) => I !== null && ae(J, I)).map((I) => So(be(Pe(b, ce(de, I)), I), vt(I, p)));
        return M.length === 0 ? p : De(M);
      }
      case "permute": {
        const b = re(T);
        if (b === null) return p;
        const M = Math.floor(b);
        return M < 2 || M > Ht ? p : d(k[1], A, (I) => {
          const N = pl(M, F(I));
          return Ys(M, () => N, p);
        }) ?? p;
      }
      case "ringing": {
        const b = At(T), M = re(k[1]);
        if (b === null || M === null) return p;
        const I = Math.floor(M);
        return Lr(b, I, 0) === null ? p : Ys(I, (N, L) => (Lr(b, I, F(L)) ?? []).map((B) => B - 1), p);
      }
      case "rowform":
        return T ? Gt(l(T, jt, A), (b) => {
          const M = typeof b == "string" ? Pi(b) : null;
          if (!M) return p;
          const I = M.retro ? ts(p) : p;
          return Ge(I, (N) => Nt(N, (L) => M.invert ? _o(M.t - L) : _o(L + M.t)));
        }) : p;
      case "env": {
        const b = At(T), M = xe(k[1]), I = b === null ? null : Gs(b);
        if (!I || "error" in I || M === null || !ae(J, M)) return ne();
        const N = I.points;
        return Rs((L) => al(N, Jt(be(L, M))));
      }
      case "ints": {
        const b = At(T);
        if (b === null) return ne();
        const M = Math.floor(re(k[1]) ?? 1);
        if (M < 1 || M > Ht) return ne();
        const I = re(k[2]) ?? void 0, N = re(k[3]) ?? void 0;
        return Is(oe(1, M), (L) => dl(b, ed(L), I, N));
      }
      case "sieve": {
        const b = At(T), M = re(k[1]), I = b === null ? null : Ii(b);
        if (!I || "error" in I || M === null) return ne();
        const N = Math.floor(M);
        if (N < 1 || N > Ht) return ne();
        const L = I.sieve;
        return Is(oe(1, N), (B) => Kt(L, B) ? !0 : void 0);
      }
      case "lsys": {
        const b = At(T), M = At(k[1]), I = re(k[2]), N = xe(k[3]) ?? de;
        if (b === null || M === null || I === null || !ae(J, N)) return ne();
        const L = Ci(b), B = Oi(M);
        if ("error" in L || "error" in B) return ne();
        const W = $i(L.atoms, B.rules, Math.max(0, Math.min(or, Math.floor(I))));
        if (!W || W.total <= 0) return ne();
        const H = W.total;
        return Is(be(N, oe(H)), (ie) => {
          const ue = bl(W, (ie % H + H) % H), se = Ae(ue);
          return se ? F(se) : ue;
        });
      }
      default:
        return p;
    }
  }
  const w = /* @__PURE__ */ new Map(), v = /* @__PURE__ */ new Map(), E = /* @__PURE__ */ new Map(), y = n.resources.some((g) => g.kind === "wav" || g.kind === "bank" || g.kind === "clip");
  for (const g of n.outputs)
    g.status === "ok" && (w.set(g.id, nd(h(g.expr, $o), g.id, y)), v.set(g.id, g.label ?? g.id), E.set(g.id, g.expr.range));
  return {
    outputs: w,
    labels: v,
    params: n.params ?? Wf,
    query(g, p) {
      const k = { ...Qo, ...p.limits }, A = p.controls ?? jf, O = [], T = /* @__PURE__ */ new Map(), C = /* @__PURE__ */ new Map();
      for (const [_, b] of w) {
        const M = (I) => {
          const N = E.get(_) ?? { start: t(0), end: t(0) };
          C.set(_, {
            id: "E-LIMIT-DENSITY",
            severity: "error",
            message: I,
            range: N,
            effect: "output-muted",
            output: v.get(_) ?? _
          });
        };
        try {
          const I = b.query({
            span: g,
            seed: a,
            controls: A,
            provenance: p.provenance,
            budget: { steps: k.maxEvalSteps, events: k.maxEventsPerWindow }
          });
          if (I.length > k.maxEventsPerWindow) {
            M(`More than ${String(k.maxEventsPerWindow)} events in one window. Track muted.`);
            continue;
          }
          T.set(_, I), O.push(...I);
        } catch (I) {
          if (!(I instanceof ta)) throw I;
          M("This track needs too much work per window. Track muted.");
        }
      }
      return { events: O, byOutput: T, muted: C };
    }
  };
}
function id(n) {
  const e = n.length;
  for (let t = 1; t <= Math.floor(e / 2); t++) {
    let s = !0;
    for (let r = 0; r + t < e; r++)
      if (n[r] !== n[r + t]) {
        s = !1;
        break;
      }
    if (s) return t;
  }
  return null;
}
function kd(n, e = 4) {
  const t = /* @__PURE__ */ new Map();
  for (const f of n.outputs.keys()) t.set(f, 0);
  const s = /* @__PURE__ */ new Map();
  for (const f of n.outputs.keys()) s.set(f, []);
  const r = /* @__PURE__ */ new Set();
  let o = 0, i = 0, a = 1 / 0, c = -1 / 0;
  for (let f = 0; f < e; f++) {
    const d = n.query({ begin: oe(f), end: oe(f + 1) }, { provenance: !1 });
    for (const w of d.muted.keys()) r.add(w);
    for (const w of n.outputs.keys()) {
      const v = oe(f), E = (d.byOutput.get(w) ?? []).flatMap(
        (y) => y.whole && it(y.whole.begin, y.part.begin) ? [
          JSON.stringify(
            [Ue(ce(y.whole.begin, v)), Ue(ce(y.whole.end, v)), y.value],
            (g, p) => typeof p == "bigint" ? p.toString() : p
          )
        ] : []
      ).sort();
      s.get(w)?.push(E.join(`
`));
    }
    let m = 0;
    for (const [w, v] of d.byOutput)
      for (const E of v) {
        if (!E.whole || !it(E.whole.begin, E.part.begin)) continue;
        m++, t.set(w, (t.get(w) ?? 0) + 1);
        const y = E.value.note;
        typeof y?.value == "number" && (a = Math.min(a, y.value), c = Math.max(c, y.value));
      }
    o += m, i = Math.max(i, m);
  }
  const l = (f) => n.labels.get(f) ?? f, h = [...t].filter(([f, d]) => d === 0 && !r.has(f)).map(([f]) => l(f)), u = /* @__PURE__ */ Object.create(null);
  for (const [f, d] of s) u[l(f)] = id(d);
  return {
    totalEvents: o,
    eventsPerCycle: e > 0 ? o / e : 0,
    maxEventsPerCycle: i,
    silentOutputs: h,
    mutedOutputs: [...r].map(l),
    pitch: a <= c ? { min: a, max: c } : null,
    periods: u,
    ok: o > 0 && h.length === 0 && r.size === 0
  };
}
class ad {
  #e;
  #t = /* @__PURE__ */ new Map();
  check(e) {
    const t = kf(e.source, {
      documentId: e.documentId,
      blobIndex: e.blobIndex,
      ...e.seed !== void 0 ? { seed: e.seed } : void 0
    });
    return this.#e = od(t.program, {
      locate: vf(e.source),
      documentId: e.documentId,
      blobIndex: e.blobIndex
    }), { program: t.program, diagnostics: t.diagnostics };
  }
  /** Replaces the live parameter values used by later queries. They survive re-checks. */
  setParams(e) {
    this.#t = new Map(Qi(e));
  }
  query(e, t) {
    if (!this.#e) return { events: [], muted: [] };
    const s = { provenance: t, controls: this.#t, params: this.#t }, r = this.#e.query(e, s);
    return { events: r.events, muted: [...r.muted] };
  }
}
class ns {
  #e = new ad();
  check(e) {
    try {
      return Promise.resolve(this.#e.check(e));
    } catch (t) {
      return Promise.reject(t instanceof Error ? t : new Error(String(t)));
    }
  }
  query(e, t) {
    try {
      return Promise.resolve(this.#e.query(e, t));
    } catch (s) {
      return Promise.reject(s instanceof Error ? s : new Error(String(s)));
    }
  }
  setParams(e) {
    try {
      return this.#e.setParams(e), Promise.resolve();
    } catch (t) {
      return Promise.reject(t instanceof Error ? t : new Error(String(t)));
    }
  }
  dispose() {
  }
}
class cd {
  constructor(e, t = { check: 5e3, query: 2e3 }) {
    this.factory = e, this.timeouts = t, this.#e = this.#l();
  }
  #e;
  #t = 0;
  #s = /* @__PURE__ */ new Map();
  #i;
  #n;
  #a = !1;
  #c = 0;
  #r = !1;
  #o = !1;
  #l() {
    const e = this.factory();
    return e.addEventListener("message", (t) => {
      this.#p(t.data);
    }), e.addEventListener("error", (t) => {
      t.preventDefault(), this.#f(new Error("The Tartlet worker failed to start or crashed."));
    }), e;
  }
  #p(e) {
    const t = this.#s.get(e.id);
    t && (this.#s.delete(e.id), clearTimeout(t.timer), this.#a = !0, this.#c = 0, e.type === "error" ? t.reject(new Error(e.message)) : t.resolve(e));
  }
  #f(e) {
    this.#e.terminate();
    for (const t of this.#s.values())
      clearTimeout(t.timer), t.reject(e);
    if (this.#s.clear(), !this.#o) {
      if (this.#c++, this.#c >= 3 || !this.#a && this.#c >= 2) {
        this.#r = !0;
        return;
      }
      this.#e = this.#l(), this.#i && this.#h({ type: "check", ...this.#i }, this.timeouts.check).catch(() => {
      }), this.#n && this.#h({ type: "setParams", params: this.#n }, this.timeouts.query).catch(() => {
      });
    }
  }
  #h(e, t) {
    if (this.#r || this.#o) return Promise.reject(new Error("The Tartlet worker is unavailable."));
    const s = ++this.#t;
    return new Promise((r, o) => {
      const i = setTimeout(() => {
        this.#f(new Error("The Tartlet worker exceeded its time budget and was restarted."));
      }, t);
      this.#s.set(s, { resolve: r, reject: o, timer: i }), this.#e.postMessage({ ...e, id: s });
    });
  }
  async check(e) {
    this.#i = e;
    const t = await this.#h({ type: "check", ...e }, this.timeouts.check);
    if (t.type !== "checked") throw new Error("Unexpected worker reply.");
    return { program: t.program, diagnostics: t.diagnostics };
  }
  async query(e, t) {
    const s = await this.#h({ type: "query", begin: e.begin, end: e.end, provenance: t }, this.timeouts.query);
    if (s.type !== "events") throw new Error("Unexpected worker reply.");
    return { events: s.events, muted: s.muted };
  }
  async setParams(e) {
    const t = Qi(e);
    if (this.#n = t, (await this.#h({ type: "setParams", params: t }, this.timeouts.query)).type !== "ok") throw new Error("Unexpected worker reply.");
  }
  dispose() {
    this.#o = !0, this.#e.terminate();
    for (const e of this.#s.values())
      clearTimeout(e.timer), e.reject(new Error("Evaluator disposed."));
    this.#s.clear();
  }
}
const ld = `
  :host {
    --tt-accent: #e8505b;
    --tt-accent-2: #f9a26c;
    --tt-bg: #ffffff;
    --tt-fg: #2a1e1a;
    --tt-muted: #8b7b72;
    --tt-border: #eadfd7;
    --tt-error: #c62839;
    --tt-warning: #b26a00;
    --tt-info: #4f6d8a;
    display: block;
    font: 14px/1.45 system-ui, -apple-system, 'Segoe UI', sans-serif;
    color: var(--tt-fg);
    background: var(--tt-bg);
    border: 1px solid var(--tt-border);
    border-radius: 16px;
    padding: 14px 16px;
  }
  @media (prefers-color-scheme: dark) {
    :host {
      --tt-bg: #221c20;
      --tt-fg: #f4ece6;
      --tt-muted: #a8988f;
      --tt-border: #3a3035;
      --tt-error: #ff6b7a;
      --tt-warning: #f0b45a;
      --tt-info: #8fb3d6;
    }
  }
  .row { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
  button {
    font: inherit; width: 44px; height: 44px; border-radius: 50%;
    border: 1px solid var(--tt-border); background: var(--tt-bg); color: var(--tt-fg);
    cursor: pointer; display: inline-grid; place-items: center;
    transition: transform .12s ease, box-shadow .12s ease, opacity .12s ease;
  }
  button.play {
    width: 52px; height: 52px; font-size: 18px; color: #fff; border: none;
    background: linear-gradient(135deg, var(--tt-accent), var(--tt-accent-2));
    box-shadow: 0 8px 18px -8px var(--tt-accent);
  }
  button:hover:not(:disabled) { transform: translateY(-1px); }
  button:active:not(:disabled) { transform: scale(.96); }
  button:disabled { opacity: .4; cursor: not-allowed; box-shadow: none; }
  button:focus-visible { outline: 3px solid var(--tt-accent-2); outline-offset: 2px; }
  .status { flex: 1 1 12em; font-weight: 600; }
  :host([playing]) .status { color: var(--tt-accent); }
  .meter {
    display: flex; align-items: center; gap: 8px; color: var(--tt-muted);
    font-size: 12px; font-variant-numeric: tabular-nums;
  }
  progress {
    width: 120px; height: 6px; border: none; border-radius: 3px; overflow: hidden;
    appearance: none; background: var(--tt-border); accent-color: var(--tt-accent);
  }
  progress::-webkit-progress-bar { background: var(--tt-border); }
  progress::-webkit-progress-value { background: var(--tt-accent); }
  progress::-moz-progress-bar { background: var(--tt-accent); }
  ul { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 6px; }
  ul:empty { display: none; }
  li {
    padding: 6px 10px; border-radius: 8px; border-left: 3px solid;
    background: color-mix(in srgb, currentColor 8%, transparent);
  }
  li code { font: 600 12px ui-monospace, monospace; margin-right: 6px; }
  .error { color: var(--tt-error); }
  .warning { color: var(--tt-warning); }
  .info { color: var(--tt-info); }
  @media (prefers-reduced-motion: reduce) { button { transition: none; } }
`, ud = 2;
function hd(n) {
  return n instanceof Map;
}
function fd(n) {
  return hd(n) ? [...n] : Object.entries(n);
}
const Ie = (n, e, t) => Math.min(t, Math.max(e, n)), Ce = (n, e) => typeof n == "number" && Number.isFinite(n) ? n : e, _s = (n) => typeof n == "number" && Number.isFinite(n) ? n : void 0;
function dd(n, e, t) {
  let s = t | 0;
  const r = () => (s ^= s << 13, s ^= s >>> 17, s ^= s << 5, (s >>> 0) / 4294967295 * 2 - 1);
  let o = 0, i = 0, a = 0, c = 0;
  for (let l = 0; l < e.length; l++) {
    const h = r();
    n === "white" ? e[l] = h : n === "pink" ? (o = 0.99765 * o + h * 0.099046, i = 0.963 * i + h * 0.2965164, a = 0.57 * a + h * 1.0526913, e[l] = (o + i + a + h * 0.1848) * 0.25) : (c = (c + 0.02 * h) / 1.02, e[l] = c * 3.5);
  }
}
function pd() {
  if (typeof Worker > "u") return new ns();
  try {
    return new cd(() => new Worker(__tartletWorkerBlobUrl("assets/eval-worker-B01eCK1O.js", "(function(){\"use strict\";function fs(r){let e;r instanceof Map?e=r.entries():Array.isArray(r)?e=r:e=Object.entries(r);const t=[];for(const[n,s]of e)s!==void 0&&t.push([n,s]);return t}function ps(r){if(typeof r!=\"object\"||r===null)return!1;const e=r;return typeof e.id!=\"number\"?!1:e.type===\"check\"&&typeof e.source==\"string\"||e.type===\"query\"||e.type===\"setParams\"&&Array.isArray(e.params)}const Vt=2147483647,Kt=0x7fffffffn,Mn=Number.MAX_SAFE_INTEGER,C={n:0,d:1},H={n:1,d:1};function Ne(r){return typeof r.n==\"number\"}function be(r){return r<=Mn&&r>=-Mn}function ms(r,e){for(r=Math.abs(r),e=Math.abs(e);e!==0;){const t=r%e;r=e,e=t}return r}function gs(r,e){for(r<0n&&(r=-r),e<0n&&(e=-e);e!==0n;){const t=r%e;r=e,e=t}return r}function Ce(r,e){if(e===0)throw new RangeError(\"Rational: zero denominator\");if(r===0)return C;e<0&&(r=-r,e=-e);const t=ms(r,e);return t!==1&&(r/=t,e/=t),e<=Vt&&r<=Vt&&r>=-Vt?{n:r,d:e}:{n:BigInt(r),d:BigInt(e)}}function Qe(r,e){if(e===0n)throw new RangeError(\"Rational: zero denominator\");if(r===0n)return C;e<0n&&(r=-r,e=-e);const t=gs(r,e);return t!==1n&&(r/=t,e/=t),e<=Kt&&r<=Kt&&r>=-Kt?{n:Number(r),d:Number(e)}:{n:r,d:e}}function Ge(r){return[BigInt(r.n),BigInt(r.d)]}function q(r,e=1){if(typeof r==\"number\"&&typeof e==\"number\"){if(!Number.isInteger(r)||!Number.isInteger(e))throw new RangeError(\"rat: integer components required\");if(be(r)&&be(e))return Ce(r,e)}return Qe(BigInt(r),BigInt(e))}function ot(r){if(typeof r!=\"object\"||r===null)return!1;const e=r;return typeof e.n==\"number\"&&typeof e.d==\"number\"||typeof e.n==\"bigint\"&&typeof e.d==\"bigint\"}function O(r,e){if(Ne(r)&&Ne(e))if(r.d===e.d){const i=r.n+e.n;if(be(i))return Ce(i,r.d)}else{const i=r.n*e.d,a=e.n*r.d,c=r.d*e.d;if(be(i)&&be(a)&&be(c)&&be(i+a))return Ce(i+a,c)}const[t,n]=Ge(r),[s,o]=Ge(e);return Qe(t*o+s*n,n*o)}function $t(r){return Ne(r)?r.n===0?C:{n:-r.n,d:r.d}:{n:-r.n,d:r.d}}function X(r,e){return O(r,$t(e))}function ce(r,e){if(Ne(r)&&Ne(e)){const i=r.n*e.n,a=r.d*e.d;if(be(i)&&be(a))return Ce(i,a)}const[t,n]=Ge(r),[s,o]=Ge(e);return Qe(t*s,n*o)}function Z(r,e){if(he(e))throw new RangeError(\"Rational: division by zero\");if(Ne(r)&&Ne(e)){const i=r.n*e.d,a=r.d*e.n;if(be(i)&&be(a))return Ce(i,a)}const[t,n]=Ge(r),[s,o]=Ge(e);return Qe(t*o,n*s)}function yt(r,e){if(Ne(r)&&Ne(e)){const c=r.n*e.d,u=e.n*r.d;if(be(c)&&be(u))return c<u?-1:c>u?1:0}const[t,n]=Ge(r),[s,o]=Ge(e),i=t*o,a=s*n;return i<a?-1:i>a?1:0}const vt=(r,e)=>yt(r,e)===0,j=(r,e)=>yt(r,e)<0,ue=(r,e)=>yt(r,e)<=0,Rn=(r,e)=>yt(r,e)>0,Zt=(r,e)=>yt(r,e)>=0,Je=(r,e)=>ue(r,e)?r:e,Qt=(r,e)=>Zt(r,e)?r:e;function he(r){return Ne(r)?r.n===0:r.n===0n}function K(r){if(Ne(r)){const s=r.n%r.d;let o=(r.n-s)/r.d;return s<0&&(o-=1),Ce(o,1)}const[e,t]=Ge(r);let n=e/t;return e%t!==0n&&e<0n&&(n-=1n),Qe(n,1n)}function M(r){return Number(r.n)/Number(r.d)}function we(r){return Ne(r)?r.d===1?String(r.n):`${String(r.n)}/${String(r.d)}`:`${r.n.toString()}/${r.d.toString()}`}function wt(r,e=1e6){if(!Number.isFinite(r))throw new RangeError(\"fromFloat: non-finite\");if(Number.isInteger(r)&&be(r))return Ce(r,1);let t=0,n=1,s=1,o=0,i=r;for(let a=0;a<64;a++){const c=Math.floor(i),u=c*n+t,f=c*o+s;if(f>e||!be(u))break;t=n,n=u,s=o,o=f;const l=i-c;if(l<1e-12)break;i=1/l}return o===0?Ce(Math.round(r),1):Ce(n,o)}const Tn=/^\\d*$/,bs=/^[+-]?\\d+$/;function re(r){let e=r,t=!1;(e.startsWith(\"+\")||e.startsWith(\"-\"))&&(t=e.startsWith(\"-\"),e=e.slice(1));let n=\"0\";const s=e.search(/[eE]/);if(s>=0&&(n=e.slice(s+1),e=e.slice(0,s),!bs.test(n)))return null;const o=e.indexOf(\".\"),i=o>=0?e.slice(0,o):e,a=o>=0?e.slice(o+1):\"\";if(!Tn.test(i)||!Tn.test(a)||i===\"\"&&a===\"\")return null;const c=Number(n)-a.length;if(Math.abs(c)>40)return null;let u=BigInt(i+a||\"0\");return t&&(u=-u),c>=0?Qe(u*10n**BigInt(c),1n):Qe(u,10n**BigInt(-c))}function ye(r){const e=[];let t=r.begin;for(;j(t,r.end);){const n=Je(O(K(t),H),r.end);e.push({begin:t,end:n}),t=n}return e}function Pe(r,e){const t=Qt(r.begin,e.begin),n=Je(r.end,e.end);return j(t,n)?{begin:t,end:n}:null}function Me(r,e){return{begin:e(r.begin),end:e(r.end)}}BigInt(Number.MAX_SAFE_INTEGER);function Ct(r,e){return r.a===r.b?r.a:r.a+(r.b-r.a)*(e-r.c0)/(r.c1-r.c0)}function In(r,e,t){if(r.a===r.b)return(t-e)/r.a;const n=(r.b-r.a)/(r.c1-r.c0);return Math.log(Ct(r,t)/Ct(r,e))/n}function Pn(r,e){const t=M(e),n=[],s=r[0];if(!s)n.push({c0:-1/0,c1:1/0,a:t,b:t});else{n.push({c0:-1/0,c1:M(s.cycle),a:t,b:t});for(let c=0;c+1<r.length;c++){const u=r[c],f=r[c+1];if(!u||!f)continue;const l=M(u.cycle),h=M(f.cycle);h>l&&n.push({c0:l,c1:h,a:M(u.cps),b:M(f.cps)})}const i=r[r.length-1]??s,a=M(i.cps);n.push({c0:M(i.cycle),c1:1/0,a,b:a})}const o=(i,a)=>{let c=0;for(const u of n){const f=Math.max(i,u.c0),l=Math.min(a,u.c1);l>f&&(c+=In(u,f,l))}return c};return{seconds:i=>i>=0?o(0,i):-o(i,0),cycle:i=>{const a=n[0];if(i<=0||!a)return i*(a?.a??t);let c=i,u=0;for(const f of n){if(f.c1<=u)continue;const l=Math.max(u,f.c0),h=Number.isFinite(f.c1)?In(f,l,f.c1):1/0;if(c<=h){const b=Ct(f,l);if(f.a===f.b)return l+c*b;const E=(f.b-f.a)/(f.c1-f.c0);return l+(b*Math.exp(E*c)-b)/E}c-=h,u=f.c1}return u},cps:i=>{for(const a of n)if(i>=a.c0&&i<a.c1)return Ct(a,i);return n[n.length-1]?.a??t}}}const ys=new Set([\"[\",\"]\",\"<\",\">\",\"{\",\"}\",\",\",\"*\",\"/\",\"!\",\"@\",\":\",\"(\",\")\",\"?\",\"%\",\"|\"]),On=/[A-Za-z0-9#.\\-_^']/,vs=/\\s/;function ws(r){const e=[],t=[];let n=0,s=!0;for(;n<r.length;){const o=r.charAt(n);if(vs.test(o)){n++,s=!0;continue}if(o===\"~\")e.push({kind:\"rest\",text:o,start:n,end:n+1,spaceBefore:s}),n++;else if(ys.has(o))e.push({kind:\"punct\",text:o,start:n,end:n+1,spaceBefore:s}),n++;else if(On.test(o)){let i=n+1;for(;i<r.length&&On.test(r.charAt(i));)i++;e.push({kind:\"word\",text:r.slice(n,i),start:n,end:i,spaceBefore:s}),n=i}else t.push({id:\"E-MINI-CHAR\",message:`Unexpected character \\`${o}\\` in pattern.`,range:[n,n+1]}),n++;s=!1}return{tokens:e,diagnostics:t}}const qe=1024,Ln=32,ks=q(qe),$n=/^\\d+$/,Es=[\",\",\"]\",\">\",\"}\",\")\",\"|\"];function Jt(r){const{tokens:e,diagnostics:t}=ws(r);return{ast:new xs(e,t).parseTop(),diagnostics:t}}function Ss(r){if(r.t!==\"seq\"||r.steps.length!==1)return;const e=r.steps[0]?.body;return e?.t===\"atom\"?e.text:void 0}class xs{constructor(e,t){this.toks=e,this.diags=t}i=0;depth=0;aborted=!1;parseTop(){const e=this.parseStack(null,void 0),t=this.toks[this.i];return t&&!this.aborted&&(this.err(\"E-MINI-UNEXPECTED\",`Unexpected \\`${t.text}\\`.`,t),this.i=this.toks.length),e}peek(){return this.toks[this.i]}isPunct(e,t){return e!==void 0&&e.kind===\"punct\"&&e.text===t}err(e,t,n){this.diags.push({id:e,message:t,range:[n.start,n.end]})}overLimit(e){const t=e===void 0?null:re(e);return t!==null&&Rn(t,ks)}parseStack(e,t){const n=[this.parseLayer()];for(;!this.aborted&&this.isPunct(this.peek(),\",\");)this.i++,n.push(this.parseLayer());return e!==null&&!this.aborted&&(this.isPunct(this.peek(),e)?this.i++:t&&this.err(\"E-MINI-UNCLOSED\",`\\`${t.text}\\` is never closed; expected \\`${e}\\`.`,t)),n.length===1&&n[0]?n[0]:{t:\"stack\",layers:n}}parseLayer(){const e=this.parseSeq(),t=[e];let n;for(;!this.aborted&&this.isPunct(this.peek(),\"|\");)n??=this.peek()?.start,this.i++,t.push(this.parseSeq());return t.length===1?e:{t:\"choice\",items:t,at:n??0}}parseSeq(){const e=[],t=[];for(;!this.aborted;){const n=this.peek();if(!n||n.kind===\"punct\"&&Es.includes(n.text))break;if(this.isPunct(n,\"!\")){this.i++;const o=e[e.length-1];o?e[e.length-1]={...o,replicate:o.replicate+1}:this.err(\"E-MINI-REPLICATE\",\"`!` must follow a step.\",n);continue}if(n.kind===\"word\"&&n.text===\".\"){t.push(e.splice(0)),this.i++;continue}const s=this.parseStep();s&&e.push(s)}return t.length===0?{t:\"seq\",steps:e}:(t.push(e),{t:\"seq\",steps:t.filter(n=>n.length>0).map(n=>({body:{t:\"seq\",steps:n},weight:H,replicate:1,ops:[]}))})}parseStep(){const e=this.parseTerm();if(!e)return null;let t=H,n=1;const s=[];for(;!this.aborted;){const o=this.peek();if(!o||o.kind!==\"punct\"||o.spaceBefore)break;if(o.text===\"*\"||o.text===\"/\"){this.i++;const i=this.parseTerm();if(!i){this.err(\"E-MINI-FACTOR\",`\\`${o.text}\\` needs a factor.`,o);break}i.t===\"atom\"&&this.overLimit(i.text)&&this.diags.push({id:\"E-LIMIT-MULTIPLIER\",message:`Factor exceeds ${String(qe)}.`,range:i.range}),s.push({op:o.text===\"*\"?\"fast\":\"slow\",by:i});continue}if(o.text===\"!\"){const i=this.toks[this.i+1];i&&i.kind===\"word\"&&!i.spaceBefore&&$n.test(i.text)?(this.i+=2,n=Number(i.text),n>qe&&(this.err(\"E-LIMIT-MULTIPLIER\",`Replication exceeds ${String(qe)}.`,i),n=1)):(this.i++,n+=1);continue}if(o.text===\"@\"){this.i++;const i=this.peek(),a=i?.kind===\"word\"?re(i.text):null;i?.kind===\"word\"&&this.i++,!a||ue(a,C)?this.err(\"E-MINI-WEIGHT\",\"`@` needs a positive number.\",o):t=a;continue}if(o.text===\"?\"){this.i++;let i;const a=this.peek();if(a?.kind===\"word\"&&!a.spaceBefore){const c=re(a.text);if(c){this.i++;const u=M(c);u<0||u>1?this.err(\"E-MINI-DEGRADE\",\"`?` amount must be between 0 and 1.\",a):i=u}}s.push(i===void 0?{op:\"degrade\",at:o.start}:{op:\"degrade\",amount:i,at:o.start});continue}if(o.text===\"(\"){const i=this.parseEuclid(o);i&&s.push(i);continue}break}return{body:e,weight:t,replicate:n,ops:s}}parseEuclid(e){this.i++;const t=this.parseSeq();if(!this.isPunct(this.peek(),\",\")){for(this.err(\"E-MINI-EUCLID\",\"Euclid needs `(k,n)` or `(k,n,r)`.\",e);this.peek()&&!this.isPunct(this.peek(),\")\");)this.i++;return this.isPunct(this.peek(),\")\")&&this.i++,null}this.i++;const n=this.parseSeq();let s;if(this.isPunct(this.peek(),\",\")&&(this.i++,s=this.parseSeq()),!this.isPunct(this.peek(),\")\"))return this.aborted||this.err(\"E-MINI-UNCLOSED\",\"`(` is never closed; expected `)`.\",e),null;this.i++;const o=i=>i.t===\"seq\"&&i.steps.length===0;return o(t)||o(n)||s!==void 0&&o(s)?(this.err(\"E-MINI-EUCLID\",\"Euclid needs `(k,n)` or `(k,n,r)`.\",e),null):(this.overLimit(Ss(n))&&this.err(\"E-LIMIT-MULTIPLIER\",`Euclid steps exceed ${String(qe)}.`,e),s?{op:\"euclid\",k:t,n,rot:s}:{op:\"euclid\",k:t,n})}parsePoly(e){const t=this.parseStack(\"}\",e),n=t.t===\"stack\"?t.layers:[t],s=this.peek();if(!this.aborted&&s&&this.isPunct(s,\"%\")&&!s.spaceBefore){this.i++;const o=this.parseTerm();return o?(o.t===\"atom\"&&this.overLimit(o.text)&&this.diags.push({id:\"E-LIMIT-MULTIPLIER\",message:`Steps exceed ${String(qe)}.`,range:o.range}),{t:\"poly\",layers:n,steps:o}):(this.err(\"E-MINI-FACTOR\",\"`%` needs a step count.\",s),{t:\"poly\",layers:n})}return{t:\"poly\",layers:n}}parseTerm(){const e=this.toks[this.i++];if(!e)return null;if(e.kind===\"rest\")return{t:\"rest\",range:[e.start,e.end]};if(e.kind===\"word\"){const t=this.peek();if(this.isPunct(t,\":\")&&t&&!t.spaceBefore){const n=this.toks[this.i+1];if(n&&n.kind===\"word\"&&!n.spaceBefore)return this.i+=2,$n.test(n.text)?{t:\"atom\",text:e.text,index:Number(n.text),range:[e.start,n.end]}:{t:\"atom\",text:`${e.text}:${n.text}`,range:[e.start,n.end]};this.err(\"E-MINI-INDEX\",\"`:` needs a whole-number index.\",t),this.i++}return{t:\"atom\",text:e.text,range:[e.start,e.end]}}if(e.text===\"[\"||e.text===\"<\"||e.text===\"{\"){if(++this.depth>Ln)return this.err(\"E-LIMIT-DEPTH\",`Pattern nests deeper than ${String(Ln)} levels.`,e),this.aborted=!0,this.i=this.toks.length,this.depth--,null;const t=e.text===\"[\"?this.parseStack(\"]\",e):e.text===\"<\"?Cn(this.parseStack(\">\",e)):this.parsePoly(e);return this.depth--,t}return this.err(\"E-MINI-UNEXPECTED\",`Unexpected \\`${e.text}\\`.`,e),null}}function Cn(r){if(r.t===\"stack\")return{t:\"stack\",layers:r.layers.map(Cn)};if(r.t!==\"seq\")return{t:\"alt\",items:[r]};const e=[];for(const t of r.steps){const n=t.ops.length===0;for(let s=0;s<t.replicate;s++)e.push(n?t.body:{t:\"seq\",steps:[{...t,replicate:1}]})}return{t:\"alt\",items:e}}const As=/[A-Za-z_$]/,Ns=/[A-Za-z0-9_$]/,Gn=/(?:\\d+\\.?\\d*|\\.\\d+)(?:[eE][+-]?\\d+)?/y,Ms=[\"...\"],Rs=[\"=>\"],Ts=new Set(\"()[]{}.,;:=+-*/<>!?&|%\".split(\"\"));function Is(r){const e=[],t=[],n=[];let s=0,o=!0;const i=(a,c,u)=>{e.push({kind:a,text:r.slice(c,u),start:c,end:u,nlBefore:o}),o=!1};for(;s<r.length;){const a=r.charAt(s);if(a===`\n`){o=!0,s++;continue}if(a===\" \"||a===\"\t\"||a===\"\\r\"){s++;continue}if(r.startsWith(\"//\",s)){const l=r.indexOf(`\n`,s),h=l<0?r.length:l;t.push({start:s,end:h}),s=h;continue}if(r.startsWith(\"/*\",s)){const l=r.indexOf(\"*/\",s+2),h=l<0?r.length:l+2;l<0&&n.push({id:\"E-SYN-UNTERMINATED\",message:\"Unclosed comment.\",range:{start:s,end:h}}),r.slice(s,h).includes(`\n`)&&(o=!0),t.push({start:s,end:h}),s=h;continue}if(a==='\"'||a===\"'\"||a===\"`\"){let l=s+1,h=!1;for(;l<r.length;){const b=r.charAt(l);if(b===\"\\\\\"){l+=2;continue}if(b===a){h=!0;break}if(b===`\n`&&a!==\"`\")break;a===\"`\"&&b===\"$\"&&r.charAt(l+1)===\"{\"&&n.push({id:\"E-LX-INTERP\",message:\"Template interpolation `${…}` is not allowed.\",range:{start:l,end:l+2}}),l++}h||n.push({id:\"E-SYN-UNTERMINATED\",message:\"Unterminated string.\",range:{start:s,end:l}}),i(\"str\",s,h?l+1:l),s=h?l+1:l;continue}Gn.lastIndex=s;const c=/[0-9.]/.test(a)?Gn.exec(r):null;if(c&&!(a===\".\"&&!/[0-9]/.test(r.charAt(s+1)))){i(\"num\",s,s+c[0].length),s+=c[0].length;continue}if(As.test(a)){let l=s+1;for(;l<r.length&&Ns.test(r.charAt(l));)l++;i(\"ident\",s,l),s=l;continue}const f=Ms.find(l=>r.startsWith(l,s))??Rs.find(l=>r.startsWith(l,s));if(f){i(\"punct\",s,s+f.length),s+=f.length;continue}if(Ts.has(a)){i(\"punct\",s,s+1),s++;continue}n.push({id:\"E-SYN-CHAR\",message:`Unexpected character \\`${a}\\`.`,range:{start:s,end:s+1}}),s++}return e.push({kind:\"eof\",text:\"\",start:r.length,end:r.length,nlBefore:!0}),{tokens:e,comments:t,diagnostics:n}}class le extends Error{constructor(e,t,n=\"E-SYN-UNEXPECTED\"){super(t),this.token=e,this.id=n}}const Ps=32,Os=new Set([\"for\",\"while\",\"do\",\"if\",\"else\",\"switch\",\"case\",\"try\",\"catch\",\"finally\",\"throw\",\"return\",\"break\",\"continue\"]),Ls=new Map([[\"import\",\"E-LX-IMPORT\"],[\"export\",\"E-LX-IMPORT\"],[\"function\",\"E-LX-KEYWORD\"],[\"class\",\"E-LX-KEYWORD\"],[\"new\",\"E-LX-KEYWORD\"],[\"async\",\"E-LX-KEYWORD\"],[\"await\",\"E-LX-KEYWORD\"],[\"var\",\"E-LX-KEYWORD\"],[\"yield\",\"E-LX-KEYWORD\"],[\"delete\",\"E-LX-KEYWORD\"],[\"typeof\",\"E-LX-KEYWORD\"],[\"void\",\"E-LX-KEYWORD\"],[\"this\",\"E-LX-KEYWORD\"],[\"super\",\"E-LX-KEYWORD\"],[\"with\",\"E-LX-KEYWORD\"],[\"debugger\",\"E-LX-KEYWORD\"]]);function en(r){return Os.has(r)?\"E-LX-CONTROL\":Ls.get(r)}function $s(r){const{tokens:e,comments:t,diagnostics:n}=Is(r),s=new Cs(e,n);return{source:r,statements:s.program(),comments:t,diagnostics:n}}class Cs{constructor(e,t){this.toks=e,this.diags=t}i=0;depth=0;peek(e=0){return this.toks[Math.min(this.i+e,this.toks.length-1)]}next(){const e=this.peek();return e.kind!==\"eof\"&&this.i++,e}isP(e,t){return e.kind===\"punct\"&&e.text===t}expectP(e){const t=this.peek();if(!this.isP(t,e))throw new le(t,`Expected \\`${e}\\`${t.kind===\"eof\"?\" before end of input\":`, found \\`${t.text}\\``}.`);return this.next()}r(e,t){return{start:e.start,end:t.end}}prevEnd(){return(this.toks[this.i-1]??this.peek()).end}program(){const e=[];for(;this.peek().kind!==\"eof\";){if(this.isP(this.peek(),\";\")){this.i++;continue}const t=this.peek().start;try{e.push(this.statement())}catch(n){if(!(n instanceof le))throw n;this.diags.push({id:n.id,message:n.message,range:{start:n.token.start,end:n.token.end}}),this.recover(n.token),e.push({k:\"error\",range:{start:t,end:this.prevEnd()}})}}return e}recover(e){for(this.depth=0;this.i<this.toks.length-1&&this.peek()!==e&&this.peek().start<e.start;)this.i++;const t=this.i;let n=0;for(;;){const s=this.peek();if(s.kind===\"eof\"||n===0&&this.i>t&&(this.isP(s,\";\")||s.nlBefore&&!this.isP(s,\".\")))break;s.kind===\"punct\"&&\"([{\".includes(s.text)?n++:s.kind===\"punct\"&&\")]}\".includes(s.text)&&(n=Math.max(0,n-1)),this.i++}}endStatement(){const e=this.peek();if(!(e.kind===\"eof\"||this.isP(e,\";\")||e.nlBefore))throw new le(e,`Unexpected \\`${e.text}\\` after the end of a statement.`)}statement(){const e=this.peek();if(e.kind===\"ident\"&&(e.text===\"const\"||e.text===\"let\")){this.next();const n=this.next();if(n.kind!==\"ident\")throw new le(n,\"Expected a binding name.\");this.expectP(\"=\");const s=this.expr();return this.endStatement(),{k:\"binding\",decl:e.text,name:n.text,nameRange:this.r(n,n),expr:s,range:this.r(e,s.range)}}if(e.kind===\"ident\"&&this.isP(this.peek(1),\":\")&&en(e.text)===void 0){this.next(),this.next();const n=this.expr();return this.endStatement(),{k:\"output\",label:e.text,labelRange:this.r(e,e),expr:n,range:this.r(e,n.range)}}const t=this.expr();return this.endStatement(),{k:\"expr\",expr:t,range:t.range}}expr(){if(++this.depth>Ps)throw new le(this.peek(),\"Expression nests too deeply.\",\"E-LIMIT-DEPTH\");try{let e=this.mult();for(;this.isP(this.peek(),\"+\")||this.isP(this.peek(),\"-\");){const n=this.next().text,s=this.mult();e={k:\"binary\",op:n,left:e,right:s,range:this.r(e.range,s.range)}}const t=this.peek();if(this.isP(t,\"?\"))throw new le(t,\"Conditionals are not allowed in a Tartlet document.\",\"E-LX-CONTROL\");if(this.isP(t,\"=\"))throw new le(t,\"Assignment is allowed only in a fresh `const` or `let` binding.\",\"E-LX-ASSIGN\");return e}finally{this.depth--}}mult(){let e=this.unary();for(;this.isP(this.peek(),\"*\")||this.isP(this.peek(),\"/\");){const t=this.next().text,n=this.unary();e={k:\"binary\",op:t,left:e,right:n,range:this.r(e.range,n.range)}}return e}unary(){const e=this.peek();if(this.isP(e,\"-\")||this.isP(e,\"+\")){this.next();const t=this.unary();return{k:\"unary\",op:e.text,arg:t,range:this.r(e,t.range)}}return this.postfix()}postfix(){let e=this.primary();for(;;){const t=this.peek();if(this.isP(t,\".\")){this.next();const n=this.next();if(n.kind!==\"ident\")throw new le(n,\"Expected a method name after `.`.\");e={k:\"member\",object:e,name:n.text,nameRange:this.r(n,n),range:this.r(e.range,n)}}else if(this.isP(t,\"(\")&&!t.nlBefore){const n=this.list(\"(\",\")\");e={k:\"call\",callee:e,args:n.items,range:{start:e.range.start,end:n.end}}}else{if(this.isP(t,\"[\")&&!t.nlBefore)throw new le(t,\"Computed member access `a[b]` is not allowed.\",\"E-LX-MEMBER\");return e}}}list(e,t){this.expectP(e);const n=[];for(;!this.isP(this.peek(),t);){const o=this.peek();if(this.isP(o,\"...\")){this.next();const i=this.expr();n.push({k:\"spread\",arg:i,range:{start:o.start,end:i.range.end}})}else n.push(this.expr());if(!this.isP(this.peek(),\",\"))break;this.next()}const s=this.expectP(t).end;return{items:n,end:s}}arrowAhead(){let e=0;for(let t=this.i;t<this.toks.length;t++){const n=this.toks[t];if(!n||n.kind===\"eof\")return!1;if(n.kind===\"punct\"){if(\"([{\".includes(n.text))e++;else if(\")]}\".includes(n.text)&&--e<=0){const s=this.toks[t+1];return s!==void 0&&this.isP(s,\"=>\")}}}return!1}arrowParams(){this.expectP(\"(\");const e=[];for(;!this.isP(this.peek(),\")\");){const t=this.next();if(t.kind!==\"ident\")throw new le(t,\"Expected a parameter name.\");const n=en(t.text);if(n)throw new le(t,`\\`${t.text}\\` is not allowed in a Tartlet document.`,n);let s;if(this.isP(this.peek(),\"=\")&&(this.next(),s=this.expr()),e.push({name:t.text,range:this.r(t,t),...s?{default:s}:void 0}),!this.isP(this.peek(),\",\"))break;this.next()}return this.expectP(\")\"),this.expectP(\"=>\"),e}lambdaRest(e,t){const n=e[0],s={param:n?.name??null,paramRange:n?.range??{start:t,end:t+1},params:e};if(this.isP(this.peek(),\"{\")){const i=this.i;try{return this.blockLambda(s,t)}catch(a){throw a instanceof le&&this.skipBlock(i),a}}const o=this.expr();return{k:\"lambda\",...s,body:o,block:!1,range:{start:t,end:o.range.end}}}skipBlock(e){this.i=e;let t=0;for(;;){const n=this.next();if(n.kind===\"eof\")return;if(n.kind===\"punct\"&&\"([{\".includes(n.text))t++;else if(n.kind===\"punct\"&&\")]}\".includes(n.text)&&--t<=0)return}}blockLambda(e,t){this.next();const n=this.peek();if(!(n.kind===\"ident\"&&n.text===\"return\"))throw new le(n,\"A function block may contain only a single `return`.\",\"E-LX-LAMBDA\");this.next();const s=this.expr();this.isP(this.peek(),\";\")&&this.next();const o=this.peek();if(!this.isP(o,\"}\"))throw new le(o,\"A function block may contain only a single `return`.\",\"E-LX-LAMBDA\");return this.next(),{k:\"lambda\",...e,body:s,block:!0,range:{start:t,end:o.end}}}primary(){const e=this.peek();switch(e.kind){case\"num\":return this.next(),{k:\"num\",text:e.text,range:this.r(e,e)};case\"str\":{this.next();const t=e.text.length>=2&&e.text.endsWith(e.text.charAt(0));return{k:\"str\",value:e.text.slice(1,t?-1:void 0),contentStart:e.start+1,quote:e.text.charAt(0),range:this.r(e,e)}}case\"ident\":{const t=en(e.text);if(t)throw new le(e,`\\`${e.text}\\` is not allowed in a Tartlet document.`,t);return e.text===\"true\"||e.text===\"false\"?(this.next(),{k:\"bool\",value:e.text===\"true\",range:this.r(e,e)}):this.isP(this.peek(1),\"=>\")?(this.next(),this.next(),this.lambdaRest([{name:e.text,range:this.r(e,e)}],e.start)):(this.next(),{k:\"ident\",name:e.text,range:this.r(e,e)})}case\"punct\":if(e.text===\"(\"){if(this.arrowAhead())return this.lambdaRest(this.arrowParams(),e.start);this.next();const t=this.expr();return this.expectP(\")\"),t}if(e.text===\"[\"){const t=this.list(\"[\",\"]\");return{k:\"array\",items:t.items,range:{start:e.start,end:t.end}}}throw e.text===\"{\"?new le(e,\"Object literals are not supported yet.\",\"E-NOT-YET\"):new le(e,`Unexpected \\`${e.text}\\`.`);default:throw new le(e,\"Unexpected end of input.\")}}}function Dn(r,e,t){let n=0;for(let s=e;s<t;s++){const o=r.charCodeAt(s);o<128?n+=1:o<2048?n+=2:o>=55296&&o<56320&&s+1<t?(n+=4,s++):n+=3}return n}class _n{constructor(e){this.text=e;for(let t=0;t<e.length;t++)if(e.charCodeAt(t)===10){const n=this.starts[this.starts.length-1]??0;this.byteStarts.push((this.byteStarts[this.byteStarts.length-1]??0)+Dn(e,n,t+1)),this.starts.push(t+1)}}starts=[0];byteStarts=[0];position(e){const t=Math.max(0,Math.min(e,this.text.length));let n=0,s=this.starts.length-1;for(;n<s;){const i=n+s+1>>1;(this.starts[i]??0)<=t?n=i:s=i-1}const o=this.starts[n]??0;return{line:n,col:t-o,byte:(this.byteStarts[n]??0)+Dn(this.text,o,t)}}index(e){return(this.starts[e.line]??this.text.length)+e.col}lineText(e){const t=this.starts[e]??this.text.length,n=this.starts[e+1]??this.text.length+1;return this.text.slice(t,n-1)}}const Gs=256,Ds=2048,_s=2*1024*1024,Us=/^[A-Za-z0-9_.-]+$/,zs=/^[A-Za-z][A-Za-z0-9_-]{0,63}$/,Ws=/^[\\x21-\\x7E]+$/,Un=/^[A-Za-z0-9._~:%+-]+$/,qs=/^\\d{1,5}$/,Bs=/^[A-Za-z0-9+/=]+$/,js=/^[A-Za-z0-9.+-]+$/;function zn(r){for(let e=0;e<r.length;e++){const t=r[e];if(t==='\"'||t===\"'\"||t===\"<\"||t===\">\"||t===\"\\\\\")return!0}return!1}function Wn(r){const e=r.toLowerCase(),t=e.startsWith(\"https://\")?r.slice(8):e.startsWith(\"http://\")?r.slice(7):\"\";if(t.length===0||zn(t))return!1;let n=t.length;for(const i of[\"/\",\"?\",\"#\"]){const a=t.indexOf(i);a>=0&&a<n&&(n=a)}const s=t.slice(0,n);if(s.length===0)return!1;const o=s.lastIndexOf(\":\");if(o>=0){const i=s.slice(0,o),a=s.slice(o+1);return i.length>0&&Un.test(i)&&qs.test(a)}return Un.test(s)}function Ys(r){const e=r.slice(5);if(zn(e))return!1;if(e.toLowerCase().startsWith(\"null/\"))return e.length>5;if(!Wn(e))return!1;const t=e.indexOf(\"/\",e.indexOf(\"://\")+3);return t>=0&&t<e.length-1}function Hs(r){if(r.length>_s)return!1;const e=r.indexOf(\",\");if(e<0)return!1;const t=r.slice(5,e).toLowerCase(),n=r.slice(e+1);if(!t.startsWith(\"audio/\")||!t.endsWith(\";base64\")||n.length===0)return!1;const o=t.slice(6,-7).split(\";\",1)[0]??\"\";return js.test(o)&&Bs.test(n)}function tn(r){if(r.length===0||r.length>Gs)return!1;let e=r.startsWith(\"./\")?r.slice(2):r;return e.endsWith(\"/\")&&(e=e.slice(0,-1)),e.length===0?!1:e.split(\"/\").every(t=>Us.test(t)&&t!==\".\"&&t!==\"..\")}function qn(r){return zs.test(r)}function Xs(r){return tn(r)&&(r.endsWith(\"/\")||/\\.json$/i.test(r))}function Fs(r){return tn(r)&&!r.endsWith(\"/\")&&/\\.wav$/i.test(r)}function Vs(r){if(r.length===0)return!1;const e=r.toLowerCase();if(e.startsWith(\"data:\"))return Hs(r);if(r.length>Ds||!Ws.test(r))return!1;if(e.startsWith(\"https://\")||e.startsWith(\"http://\"))return Wn(r);if(e.startsWith(\"blob:\"))return Ys(r);if(r.startsWith(\"//\")||r.includes(\":\"))return!1;const n=(r.startsWith(\"/\")?r.slice(1):r).split(/[?#]/,1)[0]??\"\";return tn(n)&&!n.endsWith(\"/\")}const Bn={maxSourceBytes:65536,maxNestingDepth:32,maxStepMultiplier:1024,cpsRange:[.001,100],maxEvalSteps:2e5,maxEventsPerWindow:2048,maxDenominator:10n**9n,maxExpandedNodes:1e4},De=\"0.0.0\",Ks=\"0.1.0\",jn=\"0.2.0\",J=\"0.3.0\",fe=\"0.4.0\",Zs=\"0.5.0\",it=\"0.6.0\",kt=\"0.7.0\",Qs=\"0.8.0\",Js=\"0.9.0\",eo=\"0.10.0\",to=\"0.11.0\",no=\"0.12.0\",Yn=\"0.13.0\",Hn=\"0.14.0\",ro=\"0.15.0\",Et=\"0.16.0\",so=\"0.17.0\";function S(r,e,t,n,s=Object.create(null)){return{id:r,names:e,...s.compat?{compatAliases:s.compat}:void 0,form:\"both\",params:[{name:\"value\",type:t,patternable:!0,...s.range?{range:s.range}:void 0}],returns:{kind:\"pattern\",of:\"controls\"},level:\"L2\",deterministic:\"pure\",since:s.since??De,description:n,category:\"control\"}}function ke(r,e,t,n,s=\"pure\"){return{id:r,names:e,form:\"method\",params:t,returns:\"same-as-receiver\",level:\"L2\",deterministic:s,since:Ks,description:n,category:\"transform\"}}const St={name:\"pattern\",type:\"pattern-any\",patternable:!0},xt={name:\"factor\",type:\"number\",patternable:!0},nn={name:\"cycles\",type:\"number\",patternable:!0},te={name:\"f\",type:\"function\",patternable:!1},rn={name:\"rhythm\",type:\"string\",patternable:!0},L=(r,e=!1)=>({name:r,type:\"number\",patternable:!1,...e?{optional:e}:void 0});function ve(r,e,t,n,s=\"pure\"){return{...ke(r,e,t,n,s),since:jn}}function sn(r,e,t,n){return{...ke(r,e,t,n),since:J}}function G(r,e,t,n,s=\"pure\"){return{...ke(r,e,t,n,s),level:\"L3\",since:it}}const Be=r=>({name:r,type:\"number\",patternable:!1,range:[0,1]}),Gt={name:\"amount\",type:\"number\",patternable:!0};function Re(r,e,t,n){return{...S(r,[r],e,t,{since:Qs,...n?{range:n}:void 0}),level:\"L3\"}}function _e(r,e,t,n){return{...S(r,[r],e,t,{since:Js,...n?{range:n}:void 0}),level:\"L3\"}}function oe(r,e,t,n){return{...S(r,[r],e,t,{since:eo,...n?{range:n}:void 0}),level:\"L3\"}}function Oe(r,e,t,n){return{...S(r,[r],e,t,{since:to,...n?{range:n}:void 0}),level:\"L3\"}}function Ee(r,e,t,n){return{...S(r,[r],e,t,{since:no,...n?{range:n}:void 0}),level:\"L3\"}}function Se(r,e,t,n){return{...S(r,[r],e,t,{since:ro,...n?{range:n}:void 0}),level:\"L3\"}}function je(r,e){return{id:r,names:[r],form:\"constructor\",params:[],returns:{kind:\"signal\",of:\"number\"},level:\"L2\",deterministic:r===\"rand\"?\"seeded\":\"pure\",since:jn,description:e,category:\"signal\"}}function ae(r,e,t,n=\"pure\"){return{...ke(r,[r],e,t,n),level:\"L3\",since:Hn}}function Ye(r,e,t,n){return{id:r,names:[r],form:\"constructor\",params:e,returns:t,level:\"L3\",deterministic:\"pure\",since:Hn,description:n,category:\"generator\"}}const Ue=(r,e,t,n=!1)=>({name:r,type:\"number\",patternable:!1,range:[e,t],...n?{optional:n}:void 0}),xe=r=>({name:r,type:\"string\",patternable:!1}),Xn=[{name:\"r1\",type:\"number\",patternable:!1},...[\"r2\",\"r3\",\"r4\",\"r5\",\"r6\"].map(r=>({name:r,type:\"number\",patternable:!1,optional:!0}))];function At(r,e,t){return{...ke(r,[r],e,t),level:\"L3\",since:Et}}const oo=[{...te,name:\"f1\"},...[\"f2\",\"f3\",\"f4\",\"f5\",\"f6\"].map(r=>({...te,name:r,optional:!0}))],io=[S(\"s\",[\"s\",\"sound\"],\"sample\",\"Chooses the sound source: a kit name, a sample variant or a built-in oscillator.\"),S(\"note\",[\"note\"],\"note\",\"Sets pitch from note names or MIDI numbers.\"),S(\"n\",[\"n\"],\"number\",\"Sets a number used as a sample variant or as a scale degree.\"),S(\"freq\",[\"freq\"],\"number\",\"Sets pitch directly in hertz.\"),S(\"gain\",[\"gain\"],\"number\",\"Scales loudness. One is unity.\",{range:[0,1.5]}),S(\"velocity\",[\"velocity\"],\"number\",\"Scales loudness per note, between zero and one.\",{range:[0,1]}),S(\"pan\",[\"pan\"],\"number\",\"Stereo position: zero is left, one is right.\",{range:[0,1]}),S(\"speed\",[\"speed\"],\"number\",\"Playback rate for samples.\"),S(\"cutoff\",[\"cutoff\",\"lpf\"],\"number\",\"Low-pass filter frequency in hertz.\",{range:[20,2e4]}),S(\"resonance\",[\"resonance\",\"lpq\"],\"number\",\"Emphasis at the low-pass cutoff.\",{range:[0,30]}),S(\"hcutoff\",[\"hcutoff\",\"hpf\"],\"number\",\"High-pass filter frequency in hertz.\",{range:[20,2e4]}),S(\"attack\",[\"attack\"],\"number\",\"Seconds to rise to full level.\"),S(\"decay\",[\"decay\"],\"number\",\"Seconds to fall from peak to the sustain level.\"),S(\"sustain\",[\"sustain\"],\"number\",\"Held level as a fraction of peak.\"),S(\"release\",[\"release\"],\"number\",\"Seconds to fade out after the note ends.\"),S(\"room\",[\"room\"],\"number\",\"Amount of reverb send.\",{compat:[\"reverb\"],range:[0,1]}),S(\"size\",[\"size\"],\"number\",\"Reverb space size.\"),S(\"delay\",[\"delay\"],\"number\",\"Amount of echo send.\",{range:[0,1]}),S(\"delaytime\",[\"delaytime\"],\"number\",\"Echo spacing, in cycles or seconds depending on the host.\"),S(\"delayfeedback\",[\"delayfeedback\"],\"number\",\"How much each echo feeds the next.\",{compat:[\"feedback\"],range:[0,.98]}),S(\"shape\",[\"shape\"],\"number\",\"Waveshaping distortion amount.\",{range:[0,1]}),S(\"crush\",[\"crush\"],\"number\",\"Bit-depth reduction.\",{range:[1,16]}),S(\"vowel\",[\"vowel\"],\"string\",\"Formant filter vowel: a e i o u, or ae ah aw eh er ih oh oo uh. Unknown vowels are sung as ah.\"),S(\"orbit\",[\"orbit\"],\"number\",\"Effects bus number.\"),S(\"binaural\",[\"binaural\"],\"number\",\"Beat rate in hertz for headphones: the left ear hears the pitch lowered by half this amount, the right ear raised by half.\",{range:[0,40],since:J}),S(\"azimuth\",[\"azimuth\"],\"number\",\"Direction around the listener in degrees: zero is straight ahead, 90 is to the right and -90 to the left.\",{range:[-180,180],since:J}),S(\"elevation\",[\"elevation\"],\"number\",\"Height above or below the listener in degrees.\",{range:[-90,90],since:J}),S(\"distance\",[\"distance\"],\"number\",\"How far the sound is from the listener. One is the reference distance; farther sounds are quieter.\",{range:[.5,50],since:J}),{...S(\"earsh\",[\"earsh\"],\"number\",\"Detunes the ears in opposite directions, in cents: the right ear is raised and the left lowered by half each.\",{range:[-100,100],since:kt}),level:\"L3\"},{...S(\"itd\",[\"itd\"],\"number\",\"Delays one ear by up to 40 milliseconds. Positive values delay the left ear, so the sound leans to the right.\",{range:[-40,40],since:kt}),level:\"L3\"},{...S(\"ild\",[\"ild\"],\"number\",\"Level difference between the ears in decibels. Positive is louder on the right; total loudness stays the same.\",{range:[-12,12],since:kt}),level:\"L3\"},{...S(\"iphase\",[\"iphase\"],\"number\",\"Phase offset between the ears for oscillator voices, in degrees. Near 180 the tone seems to sit inside the head.\",{range:[0,180],since:kt}),level:\"L3\"},{...S(\"earswap\",[\"earswap\"],\"number\",\"Swaps the left and right ears when set to one. Patterned, it makes the sound hop from ear to ear.\",{range:[0,1],since:kt}),level:\"L3\"},Re(\"lcutoff\",\"number\",\"A low-pass filter on the left ear only, in hertz.\",[20,2e4]),Re(\"rcutoff\",\"number\",\"A low-pass filter on the right ear only, in hertz.\",[20,2e4]),Re(\"lhcutoff\",\"number\",\"A high-pass filter on the left ear only, in hertz.\",[20,2e4]),Re(\"rhcutoff\",\"number\",\"A high-pass filter on the right ear only, in hertz.\",[20,2e4]),Re(\"icorr\",\"number\",\"How alike the two ears are for noise sounds: one gives the same noise in both, zero gives unrelated noise in each.\",[0,1]),Re(\"earsplit\",\"string\",'Splits a sound between the ears: \"harmonics\" sends alternate harmonics of an oscillator to each ear, \"bands\" sends the lows left and the highs right, \"none\" turns it off.'),Re(\"splitfreq\",\"number\",'Crossover frequency in hertz for earsplit \"bands\".',[100,8e3]),Re(\"dichotic\",\"number\",\"On noise sounds, shifts the phase of one ear in a narrow band at this frequency, so headphones hear a faint pitch that neither ear hears alone. Zero turns it off.\",[0,2e3]),Re(\"dichoticq\",\"number\",\"How narrow the dichotic band is; higher gives a clearer pitch.\",[1,50]),Re(\"isochronic\",\"number\",\"Pulses the loudness at this rate in hertz. Unlike a binaural beat, it can be heard on speakers too.\",[0,40]),Re(\"isodepth\",\"number\",\"How deep the isochronic pulses are, from zero for none to one for full.\",[0,1]),Re(\"irate\",\"number\",\"Rotates the phase between the ears of an oscillator voice at this rate in hertz, like a slow binaural beat.\",[0,10]),S(\"lpenv\",[\"lpenv\"],\"number\",\"How far the filter envelope moves the low-pass cutoff, in octaves. Negative values sweep downwards.\",{range:[-8,8],since:J}),S(\"lpattack\",[\"lpattack\"],\"number\",\"Seconds for the filter envelope to reach its peak.\",{range:[0,10],since:J}),S(\"lpdecay\",[\"lpdecay\"],\"number\",\"Seconds for the filter envelope to fall to its held level.\",{range:[0,10],since:J}),S(\"lpsustain\",[\"lpsustain\"],\"number\",\"Held level of the filter envelope, from zero to one.\",{range:[0,1],since:J}),S(\"lprelease\",[\"lprelease\"],\"number\",\"Seconds for the filter envelope to settle after the note ends.\",{range:[0,10],since:J}),S(\"penv\",[\"penv\"],\"number\",\"Starting pitch offset in semitones; the pitch then settles back onto the note.\",{range:[-48,48],since:J}),S(\"pdecay\",[\"pdecay\"],\"number\",\"Seconds for the pitch offset to settle.\",{range:[0,5],since:J}),S(\"vib\",[\"vib\"],\"number\",\"Vibrato rate in hertz.\",{compat:[\"vibrato\"],range:[0,30],since:J}),S(\"vibdepth\",[\"vibdepth\"],\"number\",\"Vibrato depth in semitones.\",{range:[0,12],since:J}),S(\"trem\",[\"trem\"],\"number\",\"Tremolo rate in hertz.\",{compat:[\"tremolo\"],range:[0,30],since:J}),S(\"tremdepth\",[\"tremdepth\"],\"number\",\"Tremolo depth, from zero for none to one for full.\",{range:[0,1],since:J}),S(\"fm\",[\"fm\",\"fmi\"],\"number\",\"Frequency-modulation index: how strongly a sine modulator bends the pitch.\",{range:[0,50],since:J}),S(\"fmh\",[\"fmh\"],\"number\",\"Modulator frequency as a multiple of the note frequency.\",{range:[0,16],since:J}),S(\"pw\",[\"pw\"],\"number\",\"Pulse width for square voices; one half is a plain square.\",{range:[0,1],since:J}),S(\"unison\",[\"unison\"],\"number\",\"How many slightly detuned copies of an oscillator voice to stack.\",{range:[1,16],since:J}),S(\"detune\",[\"detune\"],\"number\",\"Total spread of the unison copies, in cents.\",{range:[0,100],since:J}),S(\"timbre\",[\"timbre\"],\"string\",\"A named waveform for oscillator voices: organ, hollow, bright, soft, reed or glass.\",{since:J}),S(\"glide\",[\"glide\"],\"number\",\"Seconds to slide from the previous note of the same mono line.\",{compat:[\"portamento\"],range:[0,5],since:J}),S(\"mono\",[\"mono\"],\"number\",\"A monophonic line number: a new note on the line ends the one before.\",{range:[0,64],since:J}),S(\"voicetype\",[\"voicetype\"],\"string\",\"Voice type that sets the vowel resonances: bass, tenor, alto, soprano or child.\",{since:fe}),S(\"formant\",[\"formant\"],\"number\",\"Moves the vowel resonances by semitones without changing pitch; lower sounds larger.\",{range:[-12,12],since:fe}),S(\"vglide\",[\"vglide\"],\"number\",\"Seconds to slide the vowel from the previous note of the same mono line.\",{range:[0,5],since:fe}),S(\"ring\",[\"ring\"],\"number\",\"Adds a bright resonance near three kilohertz, like a trained singer.\",{range:[0,1],since:fe}),S(\"breath\",[\"breath\"],\"number\",\"How much breath noise is mixed into a voice.\",{range:[0,1],since:fe}),S(\"effort\",[\"effort\"],\"number\",\"Vocal effort: soft voices are darker and breathier, strong ones brighter. Defaults to velocity.\",{range:[0,1],since:fe}),S(\"jitter\",[\"jitter\"],\"number\",\"Small random wobble in the pitch of a voice.\",{range:[0,1],since:fe}),S(\"shimmer\",[\"shimmer\"],\"number\",\"Small random wobble in the loudness of a voice.\",{range:[0,1],since:fe}),S(\"scoop\",[\"scoop\"],\"number\",\"Semitones below the note where a voice starts before rising into it.\",{range:[-12,0],since:fe}),S(\"vibdel\",[\"vibdel\"],\"number\",\"Seconds before vibrato fades in.\",{range:[0,2],since:fe}),S(\"fry\",[\"fry\"],\"number\",\"Adds a rough undertone an octave down, for vocal fry and growls.\",{range:[0,1],since:fe}),S(\"scatter\",[\"scatter\"],\"number\",\"Seconds by which the voices of a choir start apart from each other.\",{range:[0,.06],since:fe}),S(\"width\",[\"width\"],\"number\",\"Stereo spread of the voices in a choir.\",{range:[0,1],since:fe}),S(\"syl\",[\"syl\"],\"string\",'A sung syllable in the phonetic singing alphabet, such as \"la\", \"shee\" or \"mi_a_u\". A lone \"_\" holds the previous vowel.',{since:fe}),S(\"talk\",[\"talk\"],\"number\",\"How strongly a vowel or syllable shapes a non-voice sound, like a talkbox.\",{range:[0,1],since:fe}),S(\"overtone\",[\"overtone\"],\"number\",\"Boosts one harmonic of the note, for overtone-singing whistles.\",{range:[4,16],since:fe}),{...S(\"legato\",[\"legato\",\"clip\"],\"number\",\"How long each note sounds, as a share of its step: below one is detached, above one overlaps.\",{range:[0,8],since:it}),level:\"L3\"},{...S(\"nudge\",[\"nudge\"],\"number\",\"Moves each note by a small number of seconds of real time without changing the pattern; negative is earlier.\",{range:[-.05,.25],since:it}),level:\"L3\"},_e(\"space\",\"string\",\"The kind of space the reverb on this orbit imitates: room, hall, plate, church or outdoor, or model to render it from spaceshape, spacesize and spacemat. room and size still set how much and how long.\"),_e(\"occlude\",\"number\",\"Muffles and softens a sound as if it were behind a wall or in the next room, from zero for none to one for fully hidden.\",[0,1]),_e(\"posglide\",\"number\",\"Seconds a placed sound takes to travel from where the previous note of the same sound and orbit was, so sweeps glide instead of jumping.\",[0,2]),_e(\"intensity\",\"number\",\"How strong an ambience or creature sound is: lighter or heavier rain, calmer or wilder wind, a smaller or bigger fire.\",[0,1]),_e(\"density\",\"number\",\"How many small events per second happen inside an ambience or creature sound: drops, crackles, gusts or chirps.\",[.1,200]),_e(\"grain\",\"number\",\"Grain length in milliseconds. Setting it plays an oscillator or noise sound as a cloud of short overlapping grains.\",[5,500]),_e(\"gdensity\",\"number\",\"How many grains start each second.\",[1,200]),_e(\"gjitter\",\"number\",\"How far the grains wander in time and in source position, from zero for none to one.\",[0,1]),_e(\"gpos\",\"number\",\"Where in the source the grains are read from, from zero for the start to one for the end.\",[0,1]),oe(\"lowshelf\",\"number\",\"Boosts or cuts everything below about 200 Hz, in decibels.\",[-18,12]),oe(\"highshelf\",\"number\",\"Boosts or cuts everything above about 4 kHz, in decibels.\",[-18,12]),oe(\"lsfreq\",\"number\",\"Moves the low shelf to another frequency, in hertz.\",[20,2e4]),oe(\"hsfreq\",\"number\",\"Moves the high shelf to another frequency, in hertz.\",[20,2e4]),oe(\"peak\",\"number\",\"Boosts or cuts a band around peakfreq, in decibels. Zero turns it off.\",[-18,12]),oe(\"peakfreq\",\"number\",\"Centre of the peak band, in hertz.\",[20,2e4]),oe(\"peakq\",\"number\",\"How narrow the peak band is; higher is narrower.\",[.1,18]),oe(\"bandf\",\"number\",\"Keeps only a band around this frequency, in hertz.\",[20,2e4]),oe(\"bandq\",\"number\",\"How narrow the kept band is; higher is narrower.\",[.1,30]),oe(\"notch\",\"number\",\"Removes a narrow band at this frequency, in hertz.\",[20,2e4]),oe(\"notchq\",\"number\",\"How narrow the removed band is; higher is narrower.\",[.1,30]),oe(\"tilt\",\"number\",\"Tilts the whole spectrum around 1 kHz, in decibels per octave: negative is darker, positive brighter.\",[-6,6]),oe(\"fshift\",\"number\",\"Moves every partial up or down by the same number of hertz, so harmonic tones turn bell-like or metallic.\",[-2e3,2e3]),oe(\"ringmod\",\"number\",\"Multiplies the sound by a sine at this frequency, in hertz, for clangorous sidebands. Zero turns it off.\",[0,4e3]),oe(\"ringmix\",\"number\",\"How much of the ring-modulated sound is heard, from zero to one.\",[0,1]),oe(\"spectral\",\"string\",\"A spectral effect: none, freeze, blur, gate, robot, whisper, comb or shift. It works on the spectrum of short slices of the sound.\"),oe(\"samount\",\"number\",\"How strong the spectral effect is, from zero to one.\",[0,1]),oe(\"sgate\",\"number\",'Level in decibels below which spectral(\"gate\") removes parts of the spectrum.',[-90,0]),oe(\"scomb\",\"number\",'Spacing in hertz for spectral(\"comb\"): only the spectrum near multiples of it is kept, so noise turns into a buzz.',[20,2e3]),oe(\"sshift\",\"number\",'Semitones for spectral(\"shift\"), a cheap and smeary pitch shift.',[-24,24]),oe(\"ssend\",\"number\",\"Sends to one spectral effect shared by the orbit instead of giving every note its own.\",[0,1]),Oe(\"fir\",\"string\",\"A linear-phase filter that keeps transients sharp: none, lowpass, highpass, bandpass or bandstop. It delays the sound slightly, so playback starts it early.\"),Oe(\"firfreq\",\"number\",\"Cutoff of the fir filter in hertz, or the centre of its band.\",[20,2e4]),Oe(\"firwidth\",\"number\",\"Width of the fir band in octaves, for bandpass and bandstop.\",[.1,4]),Oe(\"firlen\",\"string\",\"How long the fir filter is: short, medium or long. Longer is steeper but delays the sound more.\"),Oe(\"body\",\"string\",\"Plays the sound through a generated resonant body: box, guitar, violin, tube, can, phone, radio or megaphone. none turns it off.\"),Oe(\"bodysize\",\"number\",\"Scales the body: above one sounds larger and lower, below one smaller and higher.\",[.25,4]),Oe(\"bodymix\",\"number\",\"How much of the body response is heard, from zero to one.\",[0,1]),Oe(\"cab\",\"string\",\"Sends the sound through a generated speaker cabinet shared by the orbit: small, open, closed, combo or stack. none turns it off.\"),Oe(\"spacepre\",\"number\",\"Silence before the reverb tail of a space, in milliseconds.\",[0,200]),Oe(\"spacedamp\",\"number\",\"How quickly the tail of a space darkens, from zero to one.\",[0,1]),Ee(\"curve\",\"string\",\"A transfer curve the sound passes through: none, soft, hard, tanh, tube, fold, rect, half, or cheby2 to cheby7, which turn a loud sine into that harmonic.\"),Ee(\"drive\",\"number\",\"How hard the sound is pushed into the curve, in decibels. Loudness stays level, so more drive changes the colour, not the volume.\",[0,24]),Ee(\"bias\",\"number\",\"Offsets the sound before the curve, adding even harmonics.\",[-.5,.5]),Ee(\"curvemix\",\"number\",\"How much of the curved sound is heard, from zero to one.\",[0,1]),Ee(\"comp\",\"number\",\"Threshold in decibels of a compressor shared by the orbit, which glues its tracks together. Zero turns it off.\",[-60,0]),Ee(\"compratio\",\"number\",\"How strongly the orbit compressor squeezes loud sound.\",[1,20]),Ee(\"compknee\",\"number\",\"How gradually the orbit compressor starts to act, in decibels.\",[0,40]),Ee(\"compattack\",\"number\",\"Seconds the orbit compressor takes to react.\",[0,1]),Ee(\"comprelease\",\"number\",\"Seconds the orbit compressor takes to let go.\",[0,1]),Ee(\"gate\",\"number\",\"Silences the sound whenever it falls below this level, in decibels, for tight noise beds and short tails.\",[-90,0]),Ee(\"gaterelease\",\"number\",\"Seconds the gate takes to close.\",[.005,1]),Ee(\"envcurve\",\"string\",\"Shape of the loudness envelope: lin, exp or log. exp fades fast and then slowly, which sounds natural.\"),Ee(\"velcurve\",\"number\",\"Bends how velocity maps to loudness: above one, soft notes get softer; below one, they get louder.\",[.25,4]),Se(\"cavity\",\"string\",\"Plays the sound through a rendered resonant cavity: box, cylinder, sphere or tube. none turns it off. It replaces body.\"),Se(\"cavsize\",\"number\",\"Largest inside dimension of the cavity, in metres.\",[.05,2]),Se(\"cavratio\",\"number\",\"Ratio of the smaller dimensions of the cavity to the largest.\",[.1,1]),Se(\"material\",\"string\",\"What the cavity walls are made of: spruce, maple, wood, metal, glass, plastic, skin or felt.\"),Se(\"cavhole\",\"number\",\"Size of an opening in the cavity, as a share of one face. Zero is closed; an opening adds an air resonance.\",[0,1]),Se(\"cavsrc\",\"number\",\"Where the sound starts along the cavity, from zero to one. Constant only.\",[0,1]),Se(\"cavmic\",\"number\",\"Where the cavity is heard from, from zero to one. Constant only.\",[0,1]),Se(\"cavmix\",\"number\",\"How much of the cavity response is heard, from zero to one.\",[0,1]),Se(\"spaceshape\",\"string\",'Shape of a modelled space: box, cylinder, dome or corridor. Needs space(\"model\").'),Se(\"spacesize\",\"number\",\"Largest inside dimension of a modelled space, in metres.\",[2,100]),Se(\"spaceratio\",\"number\",\"Ratio of the smaller dimensions of a modelled space to the largest.\",[.1,1]),Se(\"spacemat\",\"string\",\"What a modelled space is made of: concrete, stone, brick, plaster, wood, glass, carpet, curtain or snow.\"),Se(\"spacesrc\",\"number\",\"Distance of the sound from the listener in a modelled space, as a share of its size. Constant only.\",[0,1]),{id:\"stack\",names:[\"stack\"],form:\"both\",params:[{...St,name:\"layers\"}],returns:{kind:\"pattern\",of:\"controls\"},level:\"L2\",deterministic:\"pure\",since:De,description:\"Plays all layers at once.\",category:\"combinator\"},{id:\"slowcat\",names:[\"cat\",\"slowcat\"],form:\"constructor\",params:[{...St,name:\"items\"}],returns:{kind:\"pattern\",of:\"controls\"},level:\"L2\",deterministic:\"pure\",since:De,description:\"Plays one item per cycle, in turn.\",category:\"combinator\"},{id:\"fastcat\",names:[\"seq\",\"fastcat\"],form:\"constructor\",params:[{...St,name:\"items\"}],returns:{kind:\"pattern\",of:\"controls\"},level:\"L2\",deterministic:\"pure\",since:De,description:\"Squeezes all items into each cycle, in order.\",category:\"combinator\"},ke(\"fast\",[\"fast\"],[xt],\"Speeds the pattern up by a factor.\"),ke(\"slow\",[\"slow\"],[xt],\"Stretches the pattern by a factor.\"),ke(\"rev\",[\"rev\"],[],\"Plays every cycle back to front.\"),ke(\"every\",[\"every\",\"firstOf\"],[{name:\"n\",type:\"number\",patternable:!1},{name:\"f\",type:\"function\",patternable:!1}],\"Applies a function on the first cycle of every group of n cycles.\"),ke(\"early\",[\"early\"],[nn],\"Moves the pattern earlier by a number of cycles.\"),ke(\"late\",[\"late\"],[nn],\"Moves the pattern later by a number of cycles.\"),ke(\"degradeBy\",[\"degradeBy\"],[{name:\"amount\",type:\"number\",patternable:!0,range:[0,1]}],\"Removes a seeded random share of events. The share is between zero and one.\",\"seeded\"),ve(\"off\",[\"off\"],[nn,te],\"Layers a copy shifted later in time, with a function applied to the copy.\"),ve(\"jux\",[\"jux\"],[te],\"Plays the pattern on the left and a transformed copy on the right.\"),ve(\"ply\",[\"ply\"],[xt],\"Repeats each event several times within its own duration.\"),ve(\"struct\",[\"struct\"],[rn],\"Takes its rhythm from a pattern of true and false steps and keeps this pattern's values.\"),ve(\"mask\",[\"mask\"],[rn],\"Silences the pattern wherever the mask is false or zero.\"),ve(\"euclid\",[\"euclid\"],[L(\"k\"),L(\"n\"),L(\"rotation\",!0)],\"Keeps the pattern only on the hits of k onsets spread evenly over n steps.\"),ve(\"degrade\",[\"degrade\"],[],\"Removes about half of the events, chosen by a seeded draw.\",\"seeded\"),ve(\"sometimesBy\",[\"sometimesBy\"],[{name:\"amount\",type:\"number\",patternable:!1,range:[0,1]},te],\"Applies a function to a seeded random share of events.\",\"seeded\"),ve(\"sometimes\",[\"sometimes\"],[te],\"Applies a function to about half of the events, chosen by a seeded draw.\",\"seeded\"),ve(\"add\",[\"add\"],[{name:\"amount\",type:\"number\",patternable:!0}],\"Adds a number to notes, degrees or plain numbers.\"),ve(\"transpose\",[\"transpose\"],[{name:\"semitones\",type:\"number\",patternable:!0}],\"Shifts notes by a number of semitones.\"),ve(\"range\",[\"range\"],[L(\"min\"),L(\"max\")],\"Rescales values between zero and one onto a new interval.\"),ve(\"seed\",[\"seed\"],[{name:\"value\",type:\"string\",patternable:!1}],\"Pins the random choices below this point to a named variation.\",\"seeded\"),ve(\"label\",[\"label\"],[{name:\"name\",type:\"string\",patternable:!1}],\"Gives a track a stable name for mixers, diagnostics and diffs.\"),sn(\"iter\",[\"iter\"],[L(\"n\")],\"Starts each cycle one nth further into the pattern, wrapping around after n cycles.\"),sn(\"iterBack\",[\"iterBack\"],[L(\"n\")],\"Like iter, but each cycle starts one nth earlier instead.\"),sn(\"palindrome\",[\"palindrome\"],[],\"Plays forwards, then backwards, on alternating cycles.\"),{...ke(\"apply\",[\"apply\"],[te],\"Hands the pattern to a function, such as a named const function. Further arguments follow the pattern.\"),since:Zs},G(\"within\",[\"within\"],[Be(\"begin\"),Be(\"end\"),te],\"Applies a function, keeping only what it plays between two points of each cycle; the rest of the cycle is left as it was.\"),G(\"chunk\",[\"chunk\"],[L(\"n\"),te],\"Splits each cycle into n parts and applies a function to one of them, moving one part later each cycle.\"),G(\"chunkBack\",[\"chunkBack\"],[L(\"n\"),te],\"Like chunk, but the transformed part moves one part earlier each cycle.\"),G(\"lastOf\",[\"lastOf\"],[L(\"n\"),te],\"Applies a function on the last cycle of every group of n cycles.\"),G(\"zoom\",[\"zoom\"],[L(\"begin\"),L(\"end\")],\"Plays only the stretch of each cycle between begin and end, stretched to fill the whole cycle.\"),G(\"compress\",[\"compress\"],[Be(\"begin\"),Be(\"end\")],\"Squeezes each cycle into the stretch between begin and end, leaving the rest silent.\"),G(\"fastGap\",[\"fastGap\"],[L(\"factor\")],\"Plays each cycle faster by a factor, then rests until the next cycle begins.\"),G(\"linger\",[\"linger\"],[Be(\"fraction\")],\"Repeats the opening fraction of each cycle until the cycle is full.\"),G(\"segment\",[\"segment\"],[L(\"n\")],\"Samples the pattern at n evenly spaced steps per cycle, turning a signal into separate events.\"),G(\"hurry\",[\"hurry\"],[xt],\"Speeds the pattern up and raises sample playback speed by the same factor.\"),G(\"swingBy\",[\"swingBy\"],[L(\"amount\"),L(\"n\")],\"Divides each cycle into n slices and delays the events in the second half of each slice by a share of a slice.\"),G(\"swing\",[\"swing\"],[L(\"n\")],\"A light swing: swingBy with a third of a slice.\"),G(\"brak\",[\"brak\"],[],\"On every other cycle, squeezes the cycle into its middle half for a syncopated break.\"),G(\"press\",[\"press\"],[],\"Moves every event into the second half of its own duration.\"),G(\"pressBy\",[\"pressBy\"],[{name:\"amount\",type:\"number\",patternable:!0,range:[0,1]}],\"Delays the start of every event by a share of its own duration, keeping its end.\"),G(\"superimpose\",[\"superimpose\"],[te],\"Plays the pattern together with a transformed copy of itself.\"),G(\"echo\",[\"echo\"],[L(\"times\"),L(\"time\"),Be(\"feedback\")],\"Adds delayed copies, each one later by the given time and quieter by the feedback factor.\"),G(\"often\",[\"often\"],[te],\"Applies a function to about three quarters of the events, chosen by a seeded draw.\",\"seeded\"),G(\"rarely\",[\"rarely\"],[te],\"Applies a function to about a quarter of the events, chosen by a seeded draw.\",\"seeded\"),G(\"almostNever\",[\"almostNever\"],[te],\"Applies a function to about one event in ten, chosen by a seeded draw.\",\"seeded\"),G(\"almostAlways\",[\"almostAlways\"],[te],\"Applies a function to about nine events in ten, chosen by a seeded draw.\",\"seeded\"),G(\"always\",[\"always\"],[te],\"Applies a function to every event.\"),G(\"never\",[\"never\"],[te],\"Ignores the function and plays the pattern unchanged.\"),G(\"someCyclesBy\",[\"someCyclesBy\"],[Be(\"amount\"),te],\"Decides once per cycle, with a seeded draw, whether to apply a function to the whole cycle.\",\"seeded\"),G(\"someCycles\",[\"someCycles\"],[te],\"Applies a function to about half of the cycles, decided once per cycle by a seeded draw.\",\"seeded\"),G(\"shuffle\",[\"shuffle\"],[L(\"n\")],\"Cuts each cycle into n slices and plays every slice once, in a seeded random order.\",\"seeded\"),G(\"scramble\",[\"scramble\"],[L(\"n\")],\"Cuts each cycle into n slices and fills each slot with a slice picked by a seeded draw, so slices may repeat.\",\"seeded\"),G(\"undegradeBy\",[\"undegradeBy\"],[{name:\"amount\",type:\"number\",patternable:!0,range:[0,1]}],\"Keeps only a seeded random share of the events. The share is between zero and one.\",\"seeded\"),G(\"sub\",[\"sub\"],[Gt],\"Subtracts a number from notes, degrees or plain numbers.\"),G(\"mul\",[\"mul\"],[Gt],\"Multiplies notes, degrees or plain numbers by a number.\"),G(\"div\",[\"div\"],[Gt],\"Divides notes, degrees or plain numbers by a number; zero leaves them unchanged.\"),G(\"mod\",[\"mod\"],[Gt],\"Wraps notes, degrees or plain numbers into the range from zero up to a number.\"),G(\"round\",[\"round\"],[],\"Rounds notes, degrees or plain numbers to the nearest whole number.\"),G(\"floor\",[\"floor\"],[],\"Rounds notes, degrees or plain numbers down to a whole number.\"),G(\"ceil\",[\"ceil\"],[],\"Rounds notes, degrees or plain numbers up to a whole number.\"),G(\"toBipolar\",[\"toBipolar\"],[],\"Maps values between zero and one onto values between minus one and one.\"),G(\"fromBipolar\",[\"fromBipolar\"],[],\"Maps values between minus one and one onto values between zero and one.\"),G(\"octave\",[\"octave\"],[{name:\"octaves\",type:\"number\",patternable:!0}],\"Moves notes up or down by whole octaves.\"),G(\"accent\",[\"accent\"],[rn],\"Makes events louder wherever the rhythm is true at their start.\"),Ye(\"form\",[xe(\"layout\"),{...St,name:\"parts\"}],{kind:\"pattern\",of:\"controls\"},'Plays sections in order, written as letters with lengths in cycles such as \"A@16 B@8\". Each section starts its part from the beginning, and a prime makes a seeded variant.'),Ye(\"env\",[xe(\"points\"),{name:\"cycles\",type:\"number\",patternable:!1}],{kind:\"signal\",of:\"number\"},'A breakpoint envelope over a number of cycles, or over each \"section\" or the whole \"song\": values with @ weights for segment lengths, joined by straight lines, then repeated.'),Ye(\"ints\",[xe(\"name\"),Ue(\"steps\",1,1024,!0),L(\"a\",!0),L(\"b\",!0)],{kind:\"pattern\",of:\"number\"},\"A named integer sequence counted from the start of the piece, a set number of steps per cycle: ruler, thuemorse, norgard, fib, sturm, vdc, prime, collatz or digits.\"),Ye(\"sieve\",[xe(\"expr\"),Ue(\"steps\",1,1024)],{kind:\"pattern\",of:\"bool\"},\"A rhythm from residue classes: m@r keeps the steps that leave remainder r when divided by m; | joins, & intersects and - complements.\"),Ye(\"lsys\",[xe(\"axiom\"),xe(\"rules\"),Ue(\"generations\",0,16),L(\"cycles\",!0)],{kind:\"pattern\",of:\"string\"},'Rewrites an axiom by rules such as \"a=a b, b=a\" for some generations, then spreads the symbols evenly over the given cycles.'),Ye(\"row\",[{name:\"pitches\",type:\"number\",patternable:!0}],{kind:\"pattern\",of:\"controls\"},\"A twelve-tone row of pitch classes from 0 to 11, played like n.\"),{...Ye(\"arrange\",[L(\"cycles\"),{...St,name:\"part\"}],{kind:\"pattern\",of:\"controls\"},\"Plays parts one after another, each for a number of cycles, written as pairs such as arrange(8, verse, 4, chorus), then repeats. Each part starts from its beginning.\"),since:Et},ae(\"once\",[L(\"cycles\",!0)],\"Plays a form once and then nothing. On any other pattern, plays the first cycles (one, or the whole song) and then nothing.\"),ae(\"during\",[L(\"begin\"),L(\"end\"),te,L(\"period\",!0)],\"Applies a function in the cycles from begin up to end, repeating every period cycles when one is given.\"),ae(\"enter\",[L(\"cycle\")],\"Stays silent before the given cycle.\"),ae(\"exit\",[L(\"cycle\")],\"Falls silent from the given cycle on.\"),ae(\"fadein\",[L(\"cycles\")],\"Raises the gain from zero to full over the first cycles of the piece.\"),ae(\"fadeout\",[L(\"cycles\"),L(\"at\")],\"Lowers the gain from full to zero over the given cycles, starting at cycle at.\"),ae(\"invert\",[L(\"axis\",!0)],\"Mirrors degrees, numbers or notes around an axis: zero for degrees and numbers, and middle C for notes unless an axis is given.\"),ae(\"retro\",[L(\"cycles\",!0)],\"Plays each window of the given number of cycles backwards.\"),ae(\"sequence\",[L(\"step\"),Ue(\"copies\",1,1024)],\"Repeats the pattern in groups of cycles, each cycle a step higher than the one before.\"),ae(\"canon\",[Ue(\"voices\",1,16),L(\"delay\"),L(\"interval\",!0)],\"Stacks copies of the pattern, each one later by the delay and higher by the interval.\"),ae(\"prolation\",Xn,\"Stacks copies played at the given speed ratios, as in a mensuration canon.\"),ae(\"fragment\",[Be(\"fraction\")],\"Repeats the opening fraction of each cycle, like linger.\"),ae(\"augment\",[xt],\"Plays the pattern a number of times slower, like slow.\"),ae(\"phase\",[L(\"step\")],\"Delays each cycle by the cycle number times step, wrapped within a cycle, so a copy drifts away from the original and back.\"),ae(\"additive\",[Ue(\"n\",1,1024)],\"Cuts each cycle into n steps and plays one step more each cycle, stretched to fill it.\"),ae(\"subtractive\",[Ue(\"n\",1,1024)],\"Cuts each cycle into n steps and plays one step fewer each cycle, stretched to fill it.\"),ae(\"converge\",[L(\"at\"),...Xn],\"Stacks copies at the given speed ratios that all reach the same point of the pattern at cycle at, like a tempo canon.\"),ae(\"permute\",[Ue(\"n\",2,1024),{name:\"k\",type:\"number\",patternable:!0}],\"Cuts each cycle into n slices and plays them in the order of the k-th permutation.\"),{...ae(\"ringing\",[xe(\"method\"),Ue(\"bells\",3,16)],\"Cuts each cycle into slices and plays them in successive rows of a change-ringing method: plainhunt.\"),names:[\"ring\"]},ae(\"rowform\",[{name:\"form\",type:\"string\",patternable:!0}],\"Turns pitch classes into a row form such as P0, I5, R3 or RI7.\"),{id:\"song\",names:[\"song\"],form:\"directive\",params:[xe(\"layout\"),{name:\"mode\",type:\"string\",patternable:!1,optional:!0}],returns:{kind:\"error\"},level:\"L3\",deterministic:\"pure\",since:Et,description:'Declares the sections of the piece once, such as \"intro@4 verse@16 chorus@16\", so tracks can say where they play. A second argument \"once\" ends the piece after the last section.',category:\"directive\"},{id:\"tempomap\",names:[\"tempomap\"],form:\"directive\",params:[xe(\"points\")],returns:{kind:\"error\"},level:\"L3\",deterministic:\"pure\",since:Et,description:'Changes the tempo over the piece: cycle:cpm points such as \"0:25 92:25 100:15\", joined by straight lines. A repeated cycle makes a step.',category:\"directive\"},At(\"sections\",[xe(\"names\")],\"Plays only in the named song sections, starting from the beginning in each one.\"),At(\"exceptSections\",[xe(\"names\")],\"Plays everywhere except the named song sections, starting from the beginning in each section.\"),At(\"atStart\",[L(\"cycles\"),te],\"Applies a function during the first cycles of every song section, for entrances and pickups.\"),At(\"atEnd\",[L(\"cycles\"),te],\"Applies a function during the last cycles of every song section, for fills.\"),At(\"variant\",oo,\"In a primed song section such as verse', applies the function for its number of primes: the first for one prime, the second for two, and the last beyond that.\"),{...Ye(\"bysec\",[xe(\"map\")],{kind:\"pattern\",of:\"number\"},'A value per song section, written as name:value pairs with an optional *:value default, such as \"intro:.4 *:.9\".'),since:Et},{id:\"run\",names:[\"run\"],form:\"constructor\",params:[L(\"n\")],returns:{kind:\"pattern\",of:\"number\"},level:\"L3\",deterministic:\"pure\",since:it,description:\"Counts from zero up to n minus one, spread evenly over each cycle.\",category:\"constant\"},{id:\"irand\",names:[\"irand\"],form:\"constructor\",params:[L(\"n\")],returns:{kind:\"signal\",of:\"number\"},level:\"L3\",deterministic:\"seeded\",since:it,description:\"A seeded random whole number from zero up to, but not including, n.\",category:\"signal\"},{...je(\"perlin\",\"A seeded value between zero and one that drifts smoothly from cycle to cycle.\"),level:\"L3\",deterministic:\"seeded\",since:it},je(\"sine\",\"A smooth wave from zero up to one and back, once per cycle.\"),je(\"cosine\",\"The smooth wave, started a quarter of a cycle later.\"),je(\"saw\",\"Climbs from zero to one across each cycle.\"),je(\"isaw\",\"Falls from one to zero across each cycle.\"),je(\"tri\",\"Climbs and then falls once per cycle.\"),je(\"square\",\"Zero in the first half of each cycle and one in the second.\"),je(\"rand\",\"A seeded random value between zero and one.\"),{id:\"param\",names:[\"param\"],form:\"constructor\",params:[xe(\"name\"),L(\"fallback\",!0),L(\"min\",!0),L(\"max\",!0)],returns:{kind:\"signal\",of:\"number\"},level:\"L2\",deterministic:\"pure\",since:so,description:\"Reads a named live parameter supplied by the host, with an optional fallback value and min/max range.\",category:\"signal\"},{id:\"scale\",names:[\"scale\"],form:\"method\",params:[{name:\"name\",type:\"string\",patternable:!0}],returns:\"same-as-receiver\",level:\"L2\",deterministic:\"pure\",since:De,description:'Turns `n` degrees into notes of a named scale such as \"D:minor\", or a pattern of scales such as \"<D:minor F:major>\".',category:\"tonal\"},{id:\"silence\",names:[\"silence\"],form:\"constructor\",params:[],returns:{kind:\"pattern\",of:\"controls\"},level:\"L2\",deterministic:\"pure\",since:De,description:\"A pattern with no events.\",category:\"constant\"},{id:\"setcps\",names:[\"setcps\"],form:\"directive\",params:[{name:\"cps\",type:\"number\",patternable:!1}],returns:{kind:\"error\"},level:\"L2\",deterministic:\"pure\",since:De,description:\"Sets tempo in cycles per second.\",category:\"directive\"},{id:\"setcpm\",names:[\"setcpm\"],form:\"directive\",params:[{name:\"cpm\",type:\"number\",patternable:!1}],returns:{kind:\"error\"},level:\"L2\",deterministic:\"pure\",since:De,description:\"Sets tempo in cycles per minute.\",category:\"directive\"},{id:\"samples\",names:[\"samples\"],form:\"directive\",params:[{name:\"bank\",type:\"string\",patternable:!1}],returns:{kind:\"error\"},level:\"L2\",deterministic:\"pure\",since:De,description:\"Declares a sample bank. It is fetched only if the host allows it.\",category:\"directive\"},{id:\"sample\",names:[\"sample\"],form:\"directive\",params:[{name:\"name\",type:\"string\",patternable:!1},{name:\"path\",type:\"string\",patternable:!1}],returns:{kind:\"error\"},level:\"L3\",deterministic:\"pure\",since:Yn,description:\"Binds a WAV file, given by a path relative to the sample collection, to a sound name. The host loads it; the document never fetches anything.\",category:\"directive\"},{id:\"importClip\",names:[\"importClip\"],form:\"directive\",params:[{name:\"name\",type:\"string\",patternable:!1},{name:\"url\",type:\"string\",patternable:!1},{name:\"root\",type:\"note\",patternable:!1,optional:!0}],returns:{kind:\"error\"},level:\"L3\",deterministic:\"pure\",since:Yn,description:\"Imports an audio clip (WAV or browser-decodable audio) from a URL and binds it to a sound name. The runtime resamples and retunes it for calibrated musical use.\",category:\"directive\"}];class ao{#e=new Map;#t=new Map;constructor(e){for(const t of e){this.#t.set(t.id,t),t.names.forEach((n,s)=>this.#e.set(n,{entry:t,via:s===0?\"canonical\":\"alias\",typed:n}));for(const n of t.compatAliases??[])this.#e.set(n,{entry:t,via:\"compat\",typed:n})}}lookup(e){return this.#e.get(e)}get(e){return this.#t.get(e)}entries(){return this.#t.values()}suggest(e){let t,n=!1;for(const s of this.#e.keys()){const o=Fn(e,s);o>2||(!t||o<t.distance?(t={name:s,distance:o},n=!1):o===t.distance&&(n=!0))}return n?void 0:t}}function Fn(r,e){const t=Array.from({length:e.length+1},(n,s)=>s);for(let n=1;n<=r.length;n++){let s=t[0]??0;t[0]=n;for(let o=1;o<=e.length;o++){const i=t[o]??0;t[o]=Math.min(i+1,(t[o-1]??0)+1,s+(r[n-1]===e[o-1]?0:1)),s=i}}return t[e.length]??0}const co=new ao(io),uo=new Map([[\"c\",0],[\"d\",2],[\"e\",4],[\"f\",5],[\"g\",7],[\"a\",9],[\"b\",11]]),lo=/^([a-gA-G])([#sbf]*)(-?\\d+)?$/,ho=/^-?(\\d+\\.?\\d*|\\.\\d+)$/;function Dt(r){if(ho.test(r))return Number(r);const e=lo.exec(r);if(!e)return null;const t=uo.get((e[1]??\"\").toLowerCase());if(t===void 0)return null;let n=0;for(const o of e[2]??\"\")n+=o===\"#\"||o===\"s\"?1:-1;return 12*((e[3]===void 0?3:Number(e[3]))+1)+t+n}const fo=new Map([[\"major\",[0,2,4,5,7,9,11]],[\"ionian\",[0,2,4,5,7,9,11]],[\"minor\",[0,2,3,5,7,8,10]],[\"aeolian\",[0,2,3,5,7,8,10]],[\"dorian\",[0,2,3,5,7,9,10]],[\"phrygian\",[0,1,3,5,7,8,10]],[\"lydian\",[0,2,4,6,7,9,11]],[\"mixolydian\",[0,2,4,5,7,9,10]],[\"locrian\",[0,1,3,5,6,8,10]],[\"harmonic minor\",[0,2,3,5,7,8,11]],[\"melodic minor\",[0,2,3,5,7,9,11]],[\"major pentatonic\",[0,2,4,7,9]],[\"minor pentatonic\",[0,3,5,7,10]],[\"blues\",[0,3,5,6,7,10]],[\"chromatic\",[0,1,2,3,4,5,6,7,8,9,10,11]],[\"whole tone\",[0,2,4,6,8,10]],[\"augmented\",[0,3,4,7,8,11]],[\"diminished\",[0,2,3,5,6,8,9,11]],[\"phrygian dominant\",[0,1,4,5,7,8,10]],[\"lydian dominant\",[0,2,4,6,7,9,10]],[\"hungarian minor\",[0,2,3,6,7,8,11]],[\"hirajoshi\",[0,2,3,7,8]],[\"in sen\",[0,1,5,7,10]],[\"egyptian\",[0,2,5,7,10]]]),Vn=r=>r.toLowerCase().replace(/[\\s_-]+/g,\"\"),po=new Map([...fo].map(([r,e])=>[Vn(r),e]));function Nt(r){const[e=\"\",...t]=r.trim().split(\":\"),n=Dt(e),s=po.get(Vn(t.join(\" \")));return n===null||!s?null:{root:n,intervals:s}}function mo(r,e){const t=e.intervals.length,n=Math.floor(r),s=Math.floor(n/t),o=n-s*t;return e.root+(e.intervals[o]??0)+12*s}const go=[\"a\",\"e\",\"i\",\"o\",\"u\",\"ae\",\"ah\",\"aw\",\"eh\",\"er\",\"ih\",\"oh\",\"oo\",\"uh\"],bo=new Map([[\"ee\",\"i\"],[\"ou\",\"oo\"],[\"ue\",\"oo\"],[\"ai\",\"e\"],[\"oa\",\"oh\"]]),yo=[\"p\",\"t\",\"k\",\"b\",\"d\",\"g\",\"f\",\"s\",\"sh\",\"h\",\"v\",\"z\",\"th\",\"m\",\"n\",\"ng\",\"l\",\"r\",\"w\",\"y\"],vo=[\"bass\",\"tenor\",\"alto\",\"soprano\",\"child\"],Kn=[\"voice\",\"aah\",\"ooh\",\"hum\",\"whisper\",\"choir\"],Zn=16,Qn=2,Jn=new Set(go),er=new Set(yo),wo=/^[a-z_]+$/,ko=\"abcdefghijklmnopqrstuvwxyz\";function tr(r){const e=r.toLowerCase();return Jn.has(e)?e:bo.get(e)}function Eo(r){const e=[];let t=0;for(;t<r.length;){const n=r.slice(t,t+2);if(n.length===2){const o=tr(n);if(o!==void 0){e.push({vowel:!0,p:o}),t+=2;continue}if(er.has(n)){e.push({vowel:!1,p:n}),t+=2;continue}}const s=r.charAt(t);if(Jn.has(s))e.push({vowel:!0,p:s});else if(er.has(s))e.push({vowel:!1,p:s});else return null;t++}return e}function So(r){const e=Eo(r);if(!e)return null;const t=e.findIndex(i=>i.vowel);if(t<0||e.slice(t+1).some(i=>i.vowel))return null;const n=e[t]?.p;if(n===void 0)return null;const s=e.slice(0,t).map(i=>i.p),o=e.slice(t+1).map(i=>i.p);return s.length>Qn||o.length>Qn?null:{onset:s,vowel:n,coda:o}}function on(r){const e=r.toLowerCase();if(e.length===0||e.length>Zn||!wo.test(e))return null;if(e===\"_\")return{hold:!0,onset:[],vowels:[],coda:[]};const t=e.split(\"_\");let n=[],s=[];const o=[];for(const[i,a]of t.entries()){const c=So(a);if(!c)return null;const u=i===t.length-1;if(i>0&&c.onset.length>0||!u&&c.coda.length>0)return null;i===0&&(n=c.onset),u&&(s=c.coda),o.push(c.vowel)}return{hold:!1,onset:n,vowels:o,coda:s}}function xo(r){const e=r.toLowerCase();if(!(e.length===0||e.length>Zn+1)){for(let t=0;t<e.length;t++){const n=e.slice(0,t)+e.slice(t+1);if(n.length>0&&on(n)!==null)return n}for(let t=0;t<e.length;t++)for(const n of ko){const s=e.slice(0,t)+n+e.slice(t+1);if(on(s)!==null)return s}}}const nr=[\"sine\",\"square\",\"triangle\",\"sawtooth\"],rr=[\"white\",\"pink\",\"brown\"],sr=[\"bd\",\"sd\",\"hh\",\"oh\",\"cp\",\"rim\",\"lt\",\"mt\",\"ht\",\"cr\",\"rd\"],Ao=[\"rain\",\"wind\",\"fire\",\"stream\",\"surf\",\"crowd\"],No=[\"drip\",\"click\",\"tick\",\"creak\",\"step\"],Mo=[\"bird\",\"insect\",\"engine\"],or=[...Ao,...No,...Mo],ir=[\"room\",\"hall\",\"plate\",\"church\",\"outdoor\",\"model\"],ar=[\"none\",\"freeze\",\"blur\",\"gate\",\"robot\",\"whisper\",\"comb\",\"shift\"],cr=[\"none\",\"lowpass\",\"highpass\",\"bandpass\",\"bandstop\"],Ro=[\"short\",\"medium\",\"long\"],ur=[\"none\",\"box\",\"guitar\",\"violin\",\"tube\",\"can\",\"phone\",\"radio\",\"megaphone\"],To=[\"none\",\"small\",\"open\",\"closed\",\"combo\",\"stack\"],lr=[\"none\",\"soft\",\"hard\",\"tanh\",\"tube\",\"fold\",\"rect\",\"half\",\"cheby2\",\"cheby3\",\"cheby4\",\"cheby5\",\"cheby6\",\"cheby7\"],Io=[\"lin\",\"exp\",\"log\"],dr=[\"none\",\"box\",\"cylinder\",\"sphere\",\"tube\"],Po=[\"spruce\",\"maple\",\"wood\",\"metal\",\"glass\",\"plastic\",\"skin\",\"felt\"],Oo=[\"box\",\"cylinder\",\"dome\",\"corridor\"],Lo=[\"concrete\",\"stone\",\"brick\",\"plaster\",\"wood\",\"glass\",\"carpet\",\"curtain\",\"snow\"];function Mt(r){return r===\" \"||r===\"\t\"||r===`\n`||r===\"\\r\"}function et(r,e){const t=[];let n=0;for(;n<r.length;){if(Mt(r.charAt(n))){n++;continue}let s=n;for(;s<r.length&&!Mt(r.charAt(s));)s++;t.push({text:r.slice(n,s),start:e+n,end:e+s}),n=s}return t}function Y(r,e,t){return{error:{message:r,range:[e,Math.max(e,t)]}}}const hr=16,$o=32,Co=/^(\\d{1,2})\\.(.+)$/,Go=/^\\*(\\d{1,3})/;class fr extends Error{constructor(e){super(e.message),this.error=e}}function pr(r){let e=0;function t(s,o,i){throw new fr({message:s,range:[o,Math.max(o,i)]})}const n=(s,o)=>{const i=[];for(;;){for(;e<r.length&&Mt(r.charAt(e));)e++;if(e>=r.length)return o!==null&&t(\"`(` is never closed; expected `)*n`.\",o,o+1),i;const a=r.charAt(e);if(a===\")\")return o===null&&t(\"Unexpected `)`.\",e,e+1),i;if(a===\"(\"){const l=e;s>=$o&&t(\"Repeats nest too deeply.\",e,e+1),e++;const h=n(s+1,l);e++;const b=Go.exec(r.slice(e));b||t(\"A group needs a repeat count right after `)`, such as `)*2`.\",e-1,e);const E=Number(b[1]),U=e;e+=b[0].length,E>=2&&E<=hr||t(`A group repeats from 2 to ${String(hr)} times.`,U,e),h.length===0&&t(\"A group needs at least one section.\",l,e);for(const R of h)R.k===\"w\"&&R.ending!==void 0&&R.ending>E&&t(`Ending ${String(R.ending)} never plays: the group repeats ${String(E)} times.`,R.w.start,R.w.end);i.push({k:\"g\",items:h,times:E});continue}let c=e;for(;c<r.length&&!Mt(r.charAt(c))&&r.charAt(c)!==\"(\"&&r.charAt(c)!==\")\";)c++;const u=r.slice(e,c),f=Co.exec(u);if(f){o===null&&t(\"An ending such as `1.name` must be inside a repeated group, as in `(a 1.b 2.c)*2`.\",e,c);const l=Number(f[1]);l<1&&t(\"Endings count from 1.\",e,c);const h=(f[1]??\"\").length+1;i.push({k:\"w\",w:{text:f[2]??\"\",start:e+h,end:c},ending:l})}else i.push({k:\"w\",w:{text:u,start:e,end:c}});e=c}};try{const s=n(0,null),o=[],i=(a,c)=>{for(const u of a){if(u.k===\"g\"){for(let f=1;f<=u.times;f++)i(u.items,f);continue}u.ending!==void 0&&u.ending!==c||(o.length>=at&&t(`A layout has at most ${String(at)} sections once repeats are played out.`,u.w.start,u.w.end),o.push(u.w))}};return i(s,void 0),{words:o}}catch(s){if(s instanceof fr)return{error:s.error};throw s}}const at=256,Do=/^([A-Z]{1,3})('*)(?:@(.+))?$/,_o=/^#(\\d{1,4})('*)(?:@(.+))?$/;function Uo(r){let e=0;for(const t of r)e=e*26+(t.charCodeAt(0)-64);return e-1}function zo(r){let e=Math.floor(r)+1,t=\"\";for(;e>0;){const n=(e-1)%26;t=String.fromCharCode(65+n)+t,e=Math.floor((e-1)/26)}return t}function Wo(r,e){const t=r.indexOf(\"/\");if(t<0||!e)return re(r);const n=re(r.slice(0,t)),s=re(r.slice(t+1));return n&&s&&!he(s)?Z(n,s):null}function mr(r,e){const t=e?.numbered===!0,n=pr(r);if(\"error\"in n)return n;const s=n.words;if(s.length===0)return Y('A form needs at least one section, such as \"A@8\".',0,r.length);const o=[];let i=C;for(const a of s){const c=Do.exec(a.text)??(t?_o.exec(a.text):null);if(!c)return Y(`\\`${a.text}\\` is not a section: use capital letters (A to Z, then AA, AB, …), optional primes and an optional length, such as \"A@8\" or \"B'\".`,a.start,a.end);const u=c[3],f=u===void 0?H:Wo(u,t);if(!f||ue(f,C))return Y(`The length of \\`${a.text}\\` must be a positive number.`,a.start,a.end);const l=c[1]??\"A\";o.push({part:/^\\d/.test(l)?Number(l):Uo(l),primes:(c[2]??\"\").length,len:f,range:[a.start,a.end]}),i=O(i,f)}return{sections:o,total:i}}const qo=/^([a-z][a-z0-9_]*)('*)(?:@(.+))?$/,Bo=/^([a-z][a-z0-9_]*)('*)$/,jo=/^(\\*|[a-z][a-z0-9_]*)('*):(.+)$/;function Yo(r){const e=pr(r);if(\"error\"in e)return e;const t=e.words;if(t.length===0)return Y('A song needs at least one section, such as \"verse@8\".',0,r.length);const n=[];let s=C;for(const o of t){const i=qo.exec(o.text);if(!i)return Y(`\\`${o.text}\\` is not a section: use a lowercase name, optional primes and an optional length, such as \"verse@16\" or \"chorus'\".`,o.start,o.end);const a=i[3]??\"1\",c=re(a);if(!c||ue(c,C))return Y(`The length of \\`${o.text}\\` must be a positive number.`,o.start,o.end);n.push({name:i[1]??\"\",primes:(i[2]??\"\").length,len:c,lenText:a,range:[o.start,o.end]}),s=O(s,c)}return{sections:n,total:s}}function Ho(r){const e=et(r,0);if(e.length===0)return Y('Name at least one section, such as \"chorus\".',0,r.length);if(e.length>at)return Y(\"Too many section names.\",0,r.length);const t=[];for(const n of e){const s=Bo.exec(n.text);if(!s)return Y(`\\`${n.text}\\` is not a section name such as \"verse\" or \"chorus'\".`,n.start,n.end);t.push({name:s[1]??\"\",primes:(s[2]??\"\").length,range:[n.start,n.end]})}return{names:t}}function Xo(r){const e=et(r,0);if(e.length===0)return Y('Give at least one value, such as \"verse:.6 *:.9\".',0,r.length);if(e.length>at+1)return Y(\"Too many section values.\",0,r.length);const t=[],n=new Set;for(const s of e){const o=jo.exec(s.text),i=o?.[1],a=(o?.[2]??\"\").length;if(!o||i===void 0||i===\"*\"&&a>0)return Y(`\\`${s.text}\\` is not a section value such as \"verse:.6\" or \"*:1\".`,s.start,s.end);const c=`${i}${\"'\".repeat(a)}`;if(n.has(c))return Y(`\\`${c}\\` has two values.`,s.start,s.end);n.add(c),t.push({name:i,primes:a,value:o[3]??\"\",range:[s.start,s.end]})}return{entries:t}}const an=256,Fo=/^([^:]+):([^:]+)$/;function Vo(r){const e=et(r,0);if(e.length===0)return Y('A tempo map needs at least one point, such as \"0:120\".',0,r.length);if(e.length>an)return Y(`A tempo map has at most ${String(an)} points.`,e[an]?.start??0,r.length);const t=[];for(const n of e){const s=Fo.exec(n.text),o=s?.[1]===void 0?null:re(s[1]),i=s?.[2]===void 0?null:re(s[2]);if(!o||!i)return Y(`\\`${n.text}\\` is not a point such as \"16:120\": a cycle, a colon and a tempo in cycles per minute.`,n.start,n.end);if(j(o,C))return Y(`The cycle of \\`${n.text}\\` must not be negative.`,n.start,n.end);if(ue(i,C))return Y(`The tempo of \\`${n.text}\\` must be positive.`,n.start,n.end);const a=t[t.length-1];if(a&&j(o,a.cycle))return Y(`\\`${n.text}\\` comes before the point in front of it; list points in order of cycle.`,n.start,n.end);t.push({cycle:o,cpm:i,range:[n.start,n.end]})}return{points:t}}const Ko=/^([^@]+)(?:@(.+))?$/;function cn(r){const e=et(r,0);if(e.length===0)return Y(\"An envelope needs at least one value.\",0,r.length);if(e.length>256)return Y(\"An envelope has at most 256 points.\",0,r.length);const t=[];for(const n of e){const s=Ko.exec(n.text),o=s?.[1]===void 0?null:re(s[1]);if(!s||!o)return Y(`\\`${n.text}\\` is not a value such as \"0.5\" or \"1@3\".`,n.start,n.end);const i=s[2]===void 0?H:re(s[2]);if(!i||ue(i,C))return Y(`The weight of \\`${n.text}\\` must be a positive number.`,n.start,n.end);t.push({value:Number(o.n)/Number(o.d),weight:Number(i.n)/Number(i.d)})}return{points:t}}function Zo(r,e){const t=r.length,n=r[0];if(!n)return 0;let s=0;for(let i=0;i<t-1;i++)s+=r[i]?.weight??0;if(t===1||s<=0)return n.value;let o=Math.min(1,Math.max(0,e))*s;for(let i=0;i<t-1;i++){const a=r[i],c=r[i+1];if(!a||!c)break;if(o<a.weight||i===t-2){const u=a.weight>0?Math.min(1,o/a.weight):1;return a.value+(c.value-a.value)*u}o-=a.weight}return r[t-1]?.value??n.value}class gr extends Error{constructor(e){super(e.message),this.error=e}}function br(r){const e=[];for(let l=0;l<r.length;){const h=r.charAt(l);if(Mt(h)){l++;continue}if(h>=\"0\"&&h<=\"9\"){let b=l+1;for(;b<r.length&&r.charAt(b)>=\"0\"&&r.charAt(b)<=\"9\";)b++;e.push({t:r.slice(l,b),s:l,e:b}),l=b;continue}if(\"@|&-()\".includes(h)){e.push({t:h,s:l,e:l+1}),l++;continue}return Y(`Unexpected \\`${h}\\` in a sieve.`,l,l+1)}if(e.length>256)return Y(\"A sieve has at most 256 symbols.\",0,r.length);let t=0,n=0;const s=l=>l!==void 0&&/^\\d+$/.test(l.t);function o(l,h=e[t]){throw new gr({message:l,range:h?[h.s,h.e]:[Math.max(0,r.length-1),r.length]})}const i=()=>e[t]?.t,a=()=>{let l=c();for(;i()===\"|\";)t++,l={k:\"or\",a:l,b:c()};return l},c=()=>{let l=u();for(;i()===\"&\";)t++,l={k:\"and\",a:l,b:u()};return l},u=()=>{++n>32&&o(\"The sieve nests too deeply.\");try{return i()===\"-\"?(t++,{k:\"not\",a:u()}):f()}finally{n--}},f=()=>{const l=e[t];if(l?.t===\"(\"){t++;const E=a();return i()!==\")\"&&o(\"Expected `)`.\"),t++,E}if(!s(l))return o(\"Expected a residue class such as `3@0`.\");t++,i()!==\"@\"&&o(\"Expected `@` and a remainder, as in `3@0`.\"),t++;const h=e[t];if(!s(h))return o(\"Expected a remainder after `@`.\");t++;const b=Number(l.t);return(b<1||b>1e6)&&o(\"The modulus must be from 1 to 1000000.\",l),{k:\"class\",m:b,r:Number(h.t)%b}};try{const l=a();return t<e.length&&o(`Unexpected \\`${e[t]?.t??\"\"}\\`.`),{sieve:l}}catch(l){if(l instanceof gr)return{error:l.error};throw l}}function ct(r,e){switch(r.k){case\"class\":return(e%r.m+r.m)%r.m===r.r;case\"or\":return ct(r.a,e)||ct(r.b,e);case\"and\":return ct(r.a,e)&&ct(r.b,e);case\"not\":return!ct(r.a,e)}}const yr=[\"ruler\",\"thuemorse\",\"norgard\",\"fib\",\"sturm\",\"vdc\",\"prime\",\"collatz\",\"digits\"],Qo=2**31-1,He=(r,e,t)=>r!==void 0&&Number.isInteger(r)&&r>=e&&r<=t;function Jo(r,e,t){let n=1n,s=r%t,o=e;for(;o>0n;)(o&1n)===1n&&(n=n*s%t),s=s*s%t,o>>=1n;return n}function ei(r){if(r<2)return!1;for(const s of[2,3,5,7,11,13,17,19,23,29,31,37]){if(r===s)return!0;if(r%s===0)return!1}if(r<1369)return!0;const e=BigInt(r);let t=e-1n,n=0;for(;(t&1n)===0n;)t>>=1n,n++;for(const s of[2n,3n,5n,7n]){let o=Jo(s,t,e);if(o===1n||o===e-1n)continue;let i=!0;for(let a=1;a<n;a++)if(o=o*o%e,o===e-1n){i=!1;break}if(i)return!1}return!0}function ti(r,e){let t=0,n=1%e;for(const s of r.toString(2)){const o=t*((2*n-t+e)%e)%e,i=(t*t+n*n)%e;s===\"1\"?(t=i,n=(o+i)%e):(t=o,n=i)}return t}function ni(r,e){let t=r;if(t<e)return t;t-=e;let n=2,s=e;for(;;){const o=s*(e-1)*n;if(t<o){const i=s+Math.floor(t/n),a=t%n;return Math.floor(i/e**(n-1-a))%e}t-=o,s*=e,n++}}function ri(r,e,t,n){if(He(e,0,Qo))switch(r){case\"ruler\":{let s=e+1,o=0;for(;s%2===0;)s/=2,o++;return o}case\"thuemorse\":{let s=e>>>0,o=0;for(;s!==0;)s&=s-1,o++;return o&1}case\"norgard\":{if(e===0)return 0;let s=0;for(const o of e.toString(2))s=o===\"1\"?s+1:0-s;return s}case\"fib\":{const s=t??12;return He(s,1,1e6)?ti(e,s):void 0}case\"sturm\":{const s=t??1,o=n??2;return!He(o,1,1048576)||!He(s,0,o)?void 0:Math.floor((e+1)*s/o)-Math.floor(e*s/o)}case\"vdc\":{const s=t??2;if(!He(s,2,36))return;let o=0,i=1/s,a=e;for(;a>0;)o+=a%s*i,a=Math.floor(a/s),i/=s;return o}case\"prime\":return ei(e)?1:0;case\"collatz\":{let s=e+1,o=0;for(;s!==1&&o<1024;){if(s=s%2===0?s/2:3*s+1,s>2**52)return 1024;o++}return o}case\"digits\":{const s=t??10;return He(s,2,36)?ni(e,s):void 0}default:return}}function vr(r){if(r>18)return 1/0;let e=1;for(let t=2;t<=r;t++)e*=t;return e}function si(r,e){const t=Array.from({length:r},(i,a)=>a);let n=Math.max(0,Math.floor(e));const s=vr(r);Number.isFinite(s)&&(n%=s);const o=[];for(let i=0;i<r;i++){const a=vr(r-1-i),c=Number.isFinite(a)?Math.floor(n/a):0;Number.isFinite(a)&&(n%=a),o.push(t.splice(Math.min(c,t.length-1),1)[0]??0)}return o}const wr=[\"plainhunt\"];function kr(r,e,t){if(r!==\"plainhunt\"||!He(e,3,16))return null;const n=2*e,s=(Math.floor(t)%n+n)%n,o=Array.from({length:e},(i,a)=>a+1);for(let i=0;i<s;i++)for(let a=i%2;a+1<e;a+=2){const c=o[a]??0;o[a]=o[a+1]??0,o[a+1]=c}return o}function oi(r){return r.length===12&&r.every(e=>He(e,0,11))&&new Set(r).size===12}const ii=/^(RI|P|I|R)(\\d{1,2})$/;function Er(r){const e=ii.exec(r);if(!e)return null;const t=Number(e[2]);if(t>11)return null;const n=e[1]??\"P\";return{retro:n.startsWith(\"R\"),invert:n.includes(\"I\"),t}}const un=16,ln=2**20,dn=/^[A-Za-z0-9#._^'-]+$/;function hn(r){return Y(`\\`${r.text}\\` is not a symbol: use letters, digits and . _ # - ^ '.`,r.start,r.end)}function Sr(r){const e=et(r,0);if(e.length===0)return Y(\"The axiom needs at least one symbol.\",0,r.length);for(const t of e)if(!dn.test(t.text))return hn(t);return{atoms:e.map(t=>t.text)}}function xr(r){const e=new Map;if(r.trim()===\"\")return{rules:e};let t=0;for(let n=0;n<=r.length;n++){if(n<r.length&&r.charAt(n)!==\",\")continue;const s=r.slice(t,n),o=s.indexOf(\"|\");if(o>=0)return Y(\"Choosing between rules with `|` is not supported yet.\",t+o,t+o+1);const i=s.indexOf(\"=\");if(i<0)return Y(\"Expected a rule such as `a=a b`.\",t,n);const a=et(s.slice(0,i),t),c=et(s.slice(i+1),t+i+1),u=a[0];if(!u||a.length!==1)return Y(\"A rule rewrites exactly one symbol.\",t,t+i);if(!dn.test(u.text))return hn(u);if(c.length===0)return Y(\"A rule needs at least one symbol after `=`.\",t+i,n);for(const f of c)if(!dn.test(f.text))return hn(f);if(e.has(u.text))return Y(`\\`${u.text}\\` has two rules.`,u.start,u.end);e.set(u.text,c.map(f=>f.text)),t=n+1}return{rules:e}}function Ar(r,e,t){const n=Math.max(0,Math.min(un,Math.floor(t))),s=new Set(r);for(const[u,f]of e){s.add(u);for(const l of f)s.add(l)}const o=ln+1,i=[new Map([...s].map(u=>[u,1]))];for(let u=1;u<=n;u++){const f=i[u-1]??new Map,l=new Map;for(const h of s){const b=e.get(h);if(!b){l.set(h,1);continue}let E=0;for(const U of b)if(E+=f.get(U)??1,E>=o){E=o;break}l.set(h,E)}i.push(l)}const a=i[n]??new Map;let c=0;for(const u of r)c=Math.min(o,c+(a.get(u)??1));return c>ln?null:{axiom:r,rules:e,lens:i,total:c,generations:n}}function ai(r,e){let t=r.generations,n=r.axiom,s=e;for(;;){const o=r.lens[t];let i;for(const c of n){const u=o?.get(c)??1;if(s<u){i=c;break}s-=u}if(i===void 0)return n[n.length-1]??\"\";if(t===0)return i;const a=r.rules.get(i);if(!a)return i;n=a,t--}}function P(...r){let e=2166136261,t=2654435769;const n=s=>{e=Math.imul(e^s,16777619),t=Math.imul(t^s,1540483477),t^=t>>>15};for(const s of r){const o=s.length;n(o&255),n(o>>>8&255),n(o>>>16&255);for(let i=0;i<o;i++){const a=s.charCodeAt(i);n(a&255),n(a>>>8)}}return e=Nr(e^t),t=Nr(t^e),Mr(e)+Mr(t)}function Nr(r){return r^=r>>>16,r=Math.imul(r,2246822507),r^=r>>>13,r=Math.imul(r,3266489909),r^=r>>>16,r>>>0}function Mr(r){return(r>>>0).toString(16).padStart(8,\"0\")}function ci(r,e,t){return P(\"tartlet-root\",r,e,t??\"default\")}function Ae(...r){return parseInt(P(...r).slice(0,13),16)/4503599627370496}const pe={kind:\"pattern\",of:\"controls\"},ui={kind:\"error\"},li=new Set([\"s\"]),_t=new Set([\"n\",\"note\",\"freq\"]),Rr=new Set([\"note\",\"freq\"]),di=new Map([[\"scale\",_t],[\"transpose\",Rr],[\"octave\",Rr],[\"invert\",_t],[\"sequence\",_t],[\"rowform\",_t]]),hi=new Set([\"syl\",\"vowel\",\"voicetype\",\"earsplit\",\"space\",\"spectral\",\"fir\",\"firlen\",\"body\",\"cab\",\"curve\",\"envcurve\",\"cavity\",\"material\",\"spaceshape\",\"spacemat\"]),fi=new Set([\"none\",\"harmonics\",\"bands\"]),Tr=new Set(ir),Ir=new Set(ar),Pr=new Map([[\"scomb\",\"comb\"],[\"sgate\",\"gate\"],[\"sshift\",\"shift\"]]),Or=new Set(cr),Lr=new Map([[\"fir\",{names:cr,fallback:\"none\"}],[\"firlen\",{names:Ro,fallback:\"medium\"}],[\"body\",{names:ur,fallback:\"none\"}],[\"cab\",{names:To,fallback:\"none\"}],[\"curve\",{names:lr,fallback:\"none\"}],[\"envcurve\",{names:Io,fallback:\"lin\"}],[\"cavity\",{names:dr,fallback:\"none\"}],[\"material\",{names:Po,fallback:\"wood\"}],[\"spaceshape\",{names:Oo,fallback:\"box\"}],[\"spacemat\",{names:Lo,fallback:\"plaster\"}]]),Rt=new Set([\"model\"]),$r=new Map([[\"firwidth\",{owner:\"fir\",modes:new Set([\"bandpass\",\"bandstop\"])}],[\"bodysize\",{owner:\"body\"}],[\"bodymix\",{owner:\"body\"}],[\"spacepre\",{owner:\"space\"}],[\"spacedamp\",{owner:\"space\"}],[\"drive\",{owner:\"curve\"}],[\"bias\",{owner:\"curve\"}],[\"curvemix\",{owner:\"curve\"}],[\"cavsize\",{owner:\"cavity\"}],[\"cavratio\",{owner:\"cavity\"}],[\"cavhole\",{owner:\"cavity\"}],[\"cavsrc\",{owner:\"cavity\"}],[\"cavmic\",{owner:\"cavity\"}],[\"cavmix\",{owner:\"cavity\"}],[\"material\",{owner:\"cavity\"}],[\"spaceshape\",{owner:\"space\",modes:Rt}],[\"spacesize\",{owner:\"space\",modes:Rt}],[\"spaceratio\",{owner:\"space\",modes:Rt}],[\"spacemat\",{owner:\"space\",modes:Rt}],[\"spacesrc\",{owner:\"space\",modes:Rt}]]),fn=new Map([[\"fir\",Or],[\"body\",new Set(ur)],[\"space\",Tr],[\"curve\",new Set(lr)],[\"cavity\",new Set(dr)]]),pi=new Set([\"cavsrc\",\"cavmic\",\"spacesrc\"]),mi=new Set([\"spaceshape\",\"spacesize\",\"spaceratio\",\"spacemat\",\"spacesrc\"]),gi=new Set(vo),Cr=q(1),bi={kind:\"function\",fn:{kind:\"ref\",fn:\"rev\",args:[]}},yi=new Set([\"range\",\"paramRange\",\"nameRange\",\"contentStart\",\"quote\",\"block\"]),ut=new Set([\"window\",\"document\",\"globalThis\",\"self\",\"fetch\",\"eval\",\"Function\",\"setTimeout\",\"setInterval\",\"require\",\"XMLHttpRequest\",\"WebSocket\",\"localStorage\",\"sessionStorage\",\"navigator\",\"location\",\"process\",\"Deno\",\"Worker\"]),Xe=new Set([\"__proto__\",\"constructor\",\"prototype\"]),vi=new Set([\"binaural\",\"azimuth\",\"elevation\",\"distance\",\"earsh\",\"itd\",\"ild\",\"iphase\",\"earswap\",\"lcutoff\",\"rcutoff\",\"lhcutoff\",\"rhcutoff\",\"icorr\",\"earsplit\",\"dichotic\",\"irate\"]),wi=new Set([\"binaural\",\"isochronic\",\"irate\"]),Gr=[3,30],ki=150,Ei=new Set([\"iphase\",\"irate\"]),Si=new Set([\"dichotic\",\"icorr\"]),xi=new Set([\"comp\",\"compratio\",\"compknee\",\"compattack\",\"comprelease\"]),Ai=new Set(nr),Ni=new Set(rr),Mi=new Set(sr),Dr=new Set([...nr,...rr,...sr,...Kn,...or]);function Ri(r){return Ai.has(r)?\"osc\":Ni.has(r)?\"noise\":Mi.has(r)?\"drum\":\"other\"}const _r=new Set([\"sections\",\"exceptSections\",\"atStart\",\"atEnd\",\"variant\"]);function Ut(r){const e=Math.round(r);if(e<60)return`${String(e)} s`;const t=Math.floor(e/60),n=e%60;return n===0?`${String(t)} min`:`${String(t)} min ${String(n)} s`}const pn={scope:new Map};class zt extends Error{constructor(){super(\"function expansion limit reached\")}}function Ur(r,e){return`${r}@${String(e.start)}:${String(e.end)}`}function zr(r){return JSON.stringify(r,(e,t)=>yi.has(e)?void 0:t)}function Ti(r){const e=new _n(r);return t=>e.position(t)}function Ii(r){let e=0;for(let t=0;t<r.length;t++){const n=r.charCodeAt(t);e+=n<128?1:n<2048?2:n>=55296&&n<56320?(t++,4):3}return e}function Wr(r){let e=r;for(;;)if(e.k===\"call\")e=e.callee;else if(e.k===\"member\")e=e.object;else return e}function Pi(r){let e=r;for(;e.k===\"call\"&&e.callee.k===\"member\";){const t=e.args[0];if(e.callee.name===\"label\"&&t?.k===\"str\")return t.value;e=e.callee.object}}function Te(r,e){switch(r.t){case\"atom\":e.push(r);return;case\"rest\":return;case\"seq\":for(const t of r.steps)Te(t.body,e);return;case\"stack\":case\"poly\":for(const t of r.layers)Te(t,e);return;case\"alt\":case\"choice\":for(const t of r.items)Te(t,e);return}}function Tt(r){if(r.kind===\"const\")return r.value.t===\"num\"?[M(r.value.v)]:[];if(r.kind!==\"pattern\")return[];const e=r.node;if(e.kind===\"pure\")return e.value.t===\"num\"?[M(e.value.v)]:[];if(e.kind!==\"mini\")return[];const t=[];return Te(e.ast,t),t.flatMap(n=>{const s=re(n.text);return s?[M(s)]:[]})}function It(r){if(r.kind===\"const\")return r.value.t===\"str\"?[r.value.v]:[];if(r.kind!==\"pattern\")return[];const e=r.node;if(e.kind===\"pure\")return e.value.t===\"str\"?[e.value.v]:[];if(e.kind!==\"mini\")return[];const t=[];return Te(e.ast,t),t.map(n=>n.text)}function Wt(r){return r.kind===\"const\"||r.kind===\"pattern\"&&(r.node.kind===\"pure\"||r.node.kind===\"mini\")}function Oi(r,e){const t={...Bn,...e.limits},n=new _n(r),s=u=>({start:n.position(u.start),end:n.position(u.end)}),o=[];if(r.length>t.maxSourceBytes||Ii(r)>t.maxSourceBytes){const u={id:\"E-LIMIT-SOURCE\",severity:\"error\",message:`Source exceeds ${String(t.maxSourceBytes)} bytes.`,range:s({start:0,end:0}),effect:\"program-rejected\"};return{program:Li([u]),diagnostics:[u],tree:{source:r,statements:[],comments:[],diagnostics:[]}}}const i=$s(r);for(const u of i.diagnostics)o.push({id:u.id,severity:\"error\",message:u.message,range:s(u.range),effect:\"subtree-muted\"});const a=new $i(e.registry??co,s,o,t);return a.run(i),a.checkVocal(),e.catalog&&a.checkResources(e.catalog),a.checkAdvisories(),a.checkLength(e.minSeconds),!a.outputs.some(u=>u.status===\"ok\")&&o.some(u=>u.severity===\"error\")&&o.push({id:\"E-PROGRAM-EMPTY\",severity:\"error\",message:\"Nothing in this document can play.\",range:s({start:0,end:0}),effect:\"program-rejected\"}),{program:{irVersion:\"tartlet/1\",source:{hash:P(r),length:r.length},settings:{cps:a.cps,...a.tempoMap?{tempoMap:a.tempoMap}:void 0,...a.songSettings?{song:a.songSettings}:void 0,...e.seed!==void 0?{seed:e.seed}:void 0,meta:Object.create(null)},bindings:a.bindings,outputs:a.outputs,resources:a.resources,...a.liveParamDecls.length>0?{params:a.liveParamDecls}:void 0,...a.advisories.length>0?{advisories:a.advisories}:void 0,diagnostics:o},diagnostics:o,tree:i}}function Li(r){return{irVersion:\"tartlet/1\",settings:{cps:q(1,2),meta:Object.create(null)},bindings:[],outputs:[],resources:[],diagnostics:r}}class $i{constructor(e,t,n,s){this.reg=e,this.sr=t,this.diags=n,this.limits=s}cps=q(1,2);tempoMap=void 0;bindings=[];outputs=[];resources=[];advisories=[];bindingIndex=new Map;bindingExprs=new Map;constBindings=new Map;liveParams=new Map;labels=new Set;functions=new Map;ctx=pn;irParams=[];frames=[];dry;defLabel;expandCount=0;taint=!1;seenDiags=new Set;sizes=new WeakMap;tempoSeen=!1;mapSeen=!1;outputLabel;errored=!1;song=void 0;songBroken=!1;songPlayed=new Set;songEverywhere=!1;songUsed=!1;formCycles=0;run(e){for(const n of e.statements)n.k!==\"expr\"||!this.isSong(n.expr)||(this.resetErrored(),this.resetState(),this.outputLabel=void 0,this.songDirective(n.expr));let t=0;for(const n of e.statements){if(this.resetErrored(),this.resetState(),n.k===\"error\")continue;if(n.k===\"binding\"){this.outputLabel=void 0,this.binding(n);continue}if(this.outputLabel=void 0,n.k===\"expr\"&&this.directive(n.expr))continue;const o=n.k===\"output\"&&n.label!==\"$\"?n.label:Pi(n.expr);if(o!==void 0){if(this.labels.has(o)){this.diag(\"E-NAME-DUP\",\"error\",`Output \\`${o}\\` is already defined (TS-6).`,n.k===\"output\"?n.labelRange:n.range,\"output-muted\");continue}this.labels.add(o)}const i=o??`$${String(t++)}`;this.outputLabel=i,this.resetSongUsed();const a=this.guarded(n.range,()=>this.pattern(n.expr,P(\"output\",i)));this.songUsed||(this.songEverywhere=!0);const c=this.songOnce(a);this.outputs.push({id:P(\"out\",i),label:i,expr:c,status:this.errored?\"muted-error\":\"ok\"})}this.outputLabel=void 0,this.songReport()}get songSettings(){const e=this.song;return e?{cycles:e.total,once:e.once}:void 0}get liveParamDecls(){return[...this.liveParams.values()].map(e=>e.decl)}seconds(e){const t=this.tempoMap;return t?Pn(t,this.cps).seconds(e):e/M(this.cps)}checkLength(e){if(e===void 0||!(e>0)||!this.outputs.some(i=>i.status===\"ok\"))return;this.resetState(),this.outputLabel=void 0;const t=this.song,n=t?M(t.total):this.formCycles,s=t?.range??{start:0,end:0};if(n<=0){this.diag(\"W-SONG-SHORT\",\"warning\",`This piece has no song(\"…\") timeline or form, so it is a short loop. Aim for at least ${Ut(e)}.`,s,\"none\");return}const o=this.seconds(n);o<e&&this.diag(\"W-SONG-SHORT\",\"warning\",`This piece lasts ${Ut(o)}, shorter than the target of ${Ut(e)}. Add sections or make them longer.`,s,\"none\")}resetSongUsed(){this.songUsed=!1}isSong(e){return e.k===\"call\"&&e.callee.k===\"ident\"&&this.reg.lookup(e.callee.name)?.entry.id===\"song\"}songOnce(e){const t=this.song;return!t?.once||this.errored?e:{kind:\"transform\",id:P(e.id,\"song-once\"),range:e.range,type:e.type,fn:\"exit\",target:e,args:[{kind:\"const\",value:{t:\"num\",v:t.total}}]}}songDirective(e){if(this.song||this.songBroken){this.diag(\"E-NAME-DUP\",\"error\",\"A document has at most one `song`.\",e.range,\"none\");return}const t=e.args[0];if(t?.k!==\"str\"){this.songBroken=!0,this.diag(\"E-ARG-TYPE\",\"error\",'`song` needs a constant layout string, as in song(\"intro@4 verse@16 chorus@16\").',e.range,\"none\");return}const n=Yo(t.value);if(\"error\"in n){this.songBroken=!0,this.diag(\"E-ARG-GRAMMAR\",\"error\",n.error.message,{start:t.contentStart+n.error.range[0],end:t.contentStart+n.error.range[1]},\"none\");return}let s=!1;const o=e.args[1];o?.k===\"str\"&&(o.value===\"once\"||o.value===\"loop\")?s=o.value===\"once\":o&&this.diag(\"W-ARG-MODE\",\"warning\",'The second argument of `song` is \"loop\" or \"once\". The song loops.',o.range,\"none\");let i=C;const a=n.sections.map(c=>{const u={name:c.name,primes:c.primes,full:c.name+\"'\".repeat(c.primes),len:c.len,lenText:c.lenText,start:i,textRange:{start:t.contentStart+c.range[0],end:t.contentStart+c.range[1]}};return i=O(i,c.len),u});this.song={sections:a,total:n.total,once:s,range:e.range}}songReport(){const e=this.song;if(!e)return;this.resetState(),this.outputLabel=void 0;const t=this.tempoMap,n=t?Pn(t,this.cps).seconds(M(e.total)):M(e.total)/M(this.cps);if(this.diag(\"I-SONG-LENGTH\",\"info\",`This song lasts ${String(M(e.total))} cycles (${Ut(n)} ${t?\"with the tempo map\":\"at the set tempo\"}) and then ${e.once?\"ends\":\"repeats\"}.`,e.range,\"none\"),this.songEverywhere||this.outputs.length===0)return;const s=new Set;for(const o of e.sections)this.songPlayed.has(o.full)||s.has(o.full)||(s.add(o.full),this.diag(\"W-SONG-UNUSED\",\"warning\",`No track plays in section \\`${o.full}\\`, so it is silent.`,o.textRange,\"none\"))}songFor(e,t){if(this.song)return this.song;this.diag(\"E-ARG-MISSING\",\"error\",this.songBroken?`\\`${e}\\` uses the song, but the \\`song\\` directive has errors.`:`\\`${e}\\` needs a song(\"…\") directive that names the sections, as in song(\"verse@8 chorus@8\").`,t,\"subtree-muted\")}songForm(e,t,n,s,o,i){return{kind:\"transform\",id:e,range:this.sr(t),type:i,fn:\"form\",target:{kind:\"combine\",id:P(n,\"song\",\"parts\"),range:this.sr(t),type:pe,op:\"stack\",children:s},args:[{kind:\"const\",value:{t:\"str\",v:o}}]}}windowsNode(e,t,n,s,o,i){const a=t.map(([c,u])=>`${we(c)} ${we(u)}`).join(\" \");return{kind:\"transform\",id:s,range:this.sr(o),type:e.type,fn:\"inWindows\",target:e,args:[{kind:\"const\",value:{t:\"str\",v:a}},n,{kind:\"const\",value:{t:\"num\",v:i.once?C:i.total}}]}}songMethod(e,t,n,s,o,i){const a=this.salted(t.id),c=P(a,e.id),u=this.lowerArgs(e,n,s,a,i);if(!u)return this.errorNode(\"E-ARG-TYPE\",s,t);if(e.id!==\"sections\"&&e.id!==\"exceptSections\")return this.edgeCall(e.id,t,u,s,o,c,i);const f=this.resolve(n[0]);if(f===\"abstract\")return t;if(f?.k!==\"str\")return this.reject(\"E-ARG-TYPE\",`\\`${i}\\` needs a constant string of section names, as in ${i}(\"chorus\").`,f?.range??s,s,t);const l=this.songFor(i,o);if(!l)return this.errorNode(\"E-ARG-MISSING\",s,t);const h=Ho(f.value);if(\"error\"in h)return this.grammarError(f,h.error,s);const b=(N,g)=>g.name===N.name&&(N.primes===0||g.primes===N.primes);let E=!1;for(const N of h.names)l.sections.some(g=>b(N,g))||(E=!0,this.diag(\"E-ARG-MISSING\",\"error\",`The song has no section \\`${N.name}${\"'\".repeat(N.primes)}\\`.`,{start:f.contentStart+N.range[0],end:f.contentStart+N.range[1]},\"subtree-muted\"));if(E)return this.errorNode(\"E-ARG-MISSING\",s,t);const U=e.id===\"exceptSections\";this.songUsed=!0;const R=l.sections.map(N=>{const g=h.names.some(p=>b(p,N))!==U;return g&&this.songPlayed.add(N.full),`#${g?\"0\":\"1\"}${\"'\".repeat(N.primes)}@${N.lenText}`}).join(\" \"),B={kind:\"silence\",id:P(a,\"song\",\"silence\"),range:this.sr(s),type:pe};return this.songForm(c,s,a,[t,B],R,t.type)}edgeCall(e,t,n,s,o,i,a){const c=this.song;if(!c)return this.diag(\"W-ARG-UNSUPPORTED\",\"warning\",`\\`${a}\\` only works with a song(\"…\") directive; it has no effect here.`,{start:o.start,end:s.end},\"none\"),t;if(e===\"variant\"){const b=n.filter(U=>U.kind===\"function\");let E=t;return b.forEach((U,R)=>{const B=c.sections.filter(N=>N.primes>0&&Math.min(N.primes,b.length)-1===R).map(N=>[N.start,O(N.start,N.len)]);B.length>0&&(E=this.windowsNode(E,B,U,P(i,String(R)),s,c))}),E}const u=n[0],f=n[1],l=u?.kind===\"const\"&&u.value.t===\"num\"?u.value.v:null;if(l===null||f?.kind!==\"function\"||!j(C,l))return t;const h=c.sections.map(b=>{const E=Je(l,b.len),U=O(b.start,b.len);return e===\"atStart\"?[b.start,O(b.start,E)]:[X(U,E),U]});return this.windowsNode(t,h,f,i,s,c)}bysecCall(e,t,n,s,o){if(!this.lowerArgs(e,t,n,s,\"bysec\"))return this.errorNode(\"E-ARG-TYPE\",n);const a=this.resolve(t[0]);if(a===\"abstract\")return{kind:\"silence\",id:P(s,\"silence\"),range:this.sr(n),type:pe};if(a?.k!==\"str\")return this.reject(\"E-ARG-TYPE\",'`bysec` needs a constant string of section values, as in bysec(\"verse:.6 *:.9\").',a?.range??n,n);const c=this.songFor(\"bysec\",n);if(!c)return this.errorNode(\"E-ARG-MISSING\",n);const u=Xo(a.value);if(\"error\"in u)return this.grammarError(a,u.error,n);let f=!1;for(const N of u.entries)N.name!==\"*\"&&(c.sections.some(g=>g.name===N.name&&(N.primes===0||g.primes===N.primes))||(f=!0,this.diag(\"E-ARG-MISSING\",\"error\",`The song has no section \\`${N.name}${\"'\".repeat(N.primes)}\\`.`,{start:a.contentStart+N.range[0],end:a.contentStart+N.range[1]},\"subtree-muted\")));if(f)return this.errorNode(\"E-ARG-MISSING\",n);const l=u.entries,h=N=>(l.find(g=>g.name===N.name&&g.primes===N.primes)??l.find(g=>g.name===N.name&&g.primes===0)??l.find(g=>g.name===\"*\"))?.value??\"\",b=[],E=c.sections.map(N=>{const g=h(N);let p=b.indexOf(g);return p<0&&(p=b.length,b.push(g)),`#${String(p)}${\"'\".repeat(N.primes)}@${N.lenText}`}).join(\" \"),R={kind:\"pattern\",of:b.every(N=>N===\"\"||re(N)!==null)?\"number\":\"string\"},B=b.map((N,g)=>{const p=re(N);return{kind:\"pure\",id:P(s,\"bysec\",String(g)),range:this.sr(n),type:R,value:p?{t:\"num\",v:p}:{t:\"str\",v:N}}});return this.songForm(o,n,s,B,E,R)}resetErrored(){this.errored=!1}resetTaint(){this.taint=!1}resetState(){this.ctx=pn,this.irParams.length=0,this.frames.length=0,this.dry=void 0,this.defLabel=void 0,this.expandCount=0}binding(e){if(Xe.has(e.name)||ut.has(e.name)){this.diag(\"E-LX-PROTO\",\"error\",`\\`${e.name}\\` cannot be used as a binding name.`,e.nameRange,\"subtree-muted\");return}if(this.bindingIndex.has(e.name)||this.functions.has(e.name)){this.diag(\"E-NAME-DUP\",\"error\",`\\`${e.name}\\` is already declared.`,e.nameRange,\"subtree-muted\");return}if(this.reg.lookup(e.name)){this.diag(\"E-NAME-SHADOW\",\"error\",`\\`${e.name}\\` is a built-in name. Choose another name.`,e.nameRange,\"subtree-muted\");return}if(e.expr.k===\"lambda\"){this.defineFunction(e.name,e.expr,e.range);return}const t=this.guarded(e.range,()=>this.pattern(e.expr,P(\"bind\",e.name))),n=P(\"binding\",e.name);this.bindings.push({id:n,name:e.name,expr:t}),this.bindingExprs.set(n,t),this.bindingIndex.set(e.name,{id:n,errored:this.errored}),t.kind===\"pure\"&&t.value.t===\"num\"&&!this.hasLiveParam(t)&&this.constBindings.set(e.name,t.value.v)}hasLiveParam(e,t=0){if(t>64)return!1;switch(e.kind){case\"param\":return!0;case\"ref\":{if(e.binding.startsWith(\"param:\"))return!1;const n=this.bindingExprs.get(e.binding);return n?this.hasLiveParam(n,t+1):!1}case\"combine\":return e.children.some(n=>this.hasLiveParam(n,t+1));case\"transform\":return this.hasLiveParam(e.target,t+1)||e.args.some(n=>n.kind===\"pattern\"&&this.hasLiveParam(n.node,t+1)||n.kind===\"function\"&&n.fn.kind===\"lambda\"&&this.hasLiveParam(n.fn.body,t+1));case\"control\":return e.target!==null&&this.hasLiveParam(e.target,t+1)||e.value.kind===\"pattern\"&&this.hasLiveParam(e.value.node,t+1);case\"error\":return e.recovered?this.hasLiveParam(e.recovered,t+1):!1;default:return!1}}guarded(e,t){try{return t()}catch(n){if(!(n instanceof zt))throw n;return this.frames.length=0,this.diag(\"E-LIMIT-EXPAND\",\"error\",`Function calls here expand to more than ${String(this.limits.maxExpandedNodes)} nodes. Track muted.`,e,\"output-muted\"),this.errorNode(\"E-LIMIT-EXPAND\",e)}}defineFunction(e,t,n){this.defLabel=e;const s={name:e,lambda:t,range:n,defHash:P(\"fn\",zr(t)),errored:!1,dryKeys:new Set},o=new Map,i=[];for(const a of t.params){if(Xe.has(a.name)||ut.has(a.name)){this.diag(\"E-LX-PROTO\",\"error\",`\\`${a.name}\\` cannot be used as a parameter name.`,a.range,\"subtree-muted\");continue}if(o.has(a.name)){this.diag(\"E-NAME-DUP\",\"error\",`Parameter \\`${a.name}\\` appears twice.`,a.range,\"subtree-muted\");continue}const c=a.default;c&&c.k!==\"str\"&&c.k!==\"bool\"&&!this.fold(c)&&this.diag(\"E-ARG-TYPE\",\"error\",\"A default must be a constant.\",c.range,\"subtree-muted\");const u={n:0};o.set(a.name,{k:\"abstract\",used:u}),i.push({name:a.name,range:a.range,used:u})}if(this.dry=s,this.guarded(n,()=>this.inCtx({scope:o,salt:P(\"dry\",e)},()=>this.pattern(t.body,P(\"fn\",e)))),this.dry=void 0,s.errored=this.errored,!s.errored)for(const a of i)a.used.n===0&&this.diag(\"W-FN-UNUSED\",\"warning\",`Parameter \\`${a.name}\\` of \\`${e}\\` is never used.`,a.range,\"none\");this.functions.set(e,s),this.defLabel=void 0}callUser(e,t,n,s,o,i){if(e.errored)return this.diag(\"E-NAME-ERRORED\",\"error\",`\\`${e.name}\\` has errors, so this output is muted.`,i,\"output-muted\"),this.errorNode(\"E-NAME-ERRORED\",o);const a=e.lambda.params,c=new Map;let u=0;if(t){const b=a[0];if(!b)return this.diag(\"E-ARG-TYPE\",\"error\",`\\`${e.name}\\` takes no pattern, so it cannot be called on one. Call it as \\`${e.name}()\\`.`,i,\"subtree-muted\"),this.errorNode(\"E-ARG-TYPE\",o);c.set(b.name,t),u=1}let f=0;for(;u<a.length;u++){const b=a[u];if(!b)break;const E=s[f++];if(E)c.set(b.name,E);else if(b.default)c.set(b.name,{k:\"arg\",expr:b.default,ctx:pn});else return this.diag(\"E-ARG-MISSING\",\"error\",`\\`${e.name}\\` needs \\`${b.name}\\`.`,o,\"subtree-muted\"),this.errorNode(\"E-ARG-MISSING\",o)}const l=s[f];l&&this.diag(\"W-ARG-EXTRA\",\"warning\",`Extra arguments to \\`${e.name}\\` are ignored.`,l.k===\"arg\"?l.expr.range:o,\"none\");const h=P(n,\"user\",e.name,e.defHash);this.frames.push({def:e,callRange:o});try{return this.inCtx({scope:c,salt:h},()=>this.pattern(e.lambda.body,h))}finally{this.frames.pop()}}userFnValue(e,t,n,s,o){const i=e.lambda.params[0];if(!i)return this.diag(\"E-ARG-FUNCTION\",\"error\",`\\`${e.name}\\` takes no pattern, so it cannot be used as a function here.`,o,\"subtree-muted\"),null;const a=this.freshParam(i.name);this.irParams.push(a);try{const c=this.callUser(e,{k:\"param\",id:a},n,t,s,o);return{kind:\"function\",fn:{kind:\"lambda\",param:a,body:c}}}finally{this.irParams.pop()}}applyCall(e,t,n){const s=this.spreads(t),o=s[0];return o?this.applyTo(o,this.ctx,e,s.slice(1).map(i=>this.thunk(i)),n):(this.diag(\"E-ARG-MISSING\",\"error\",\"`.apply` needs a function.\",n,\"subtree-muted\"),this.errorNode(\"E-ARG-MISSING\",n,e))}applyTo(e,t,n,s,o){let i,a=[];if(e.k===\"ident\"?i=e:e.k===\"call\"&&e.callee.k===\"ident\"&&(i=e.callee,a=e.args),i){const c=t.scope.get(i.name);if(c&&e.k===\"ident\"){if(c.k===\"arg\")return this.applyTo(c.expr,c.ctx,n,s,o);if(c.k===\"abstract\")return c.used.n++,n}if(c)return c.k===\"abstract\"&&c.used.n++,this.reject(\"E-ARG-FUNCTION\",e.k===\"call\"?`\\`${i.name}\\` is a parameter. Pass its extra arguments to \\`.apply\\` instead, as in \\`.apply(${i.name}, …)\\`.`:`\\`${i.name}\\` is a pattern, not a function.`,i.range,o,n);const f=[...this.inCtx(t,()=>this.thunks(a)),...s],l=this.functions.get(i.name);if(l)return this.callUser(l,{k:\"node\",node:n},n.id,f,o,i.range);const h=this.reg.lookup(i.name);return h&&(h.entry.category===\"transform\"||h.entry.category===\"tonal\")&&h.entry.id!==\"apply\"?this.syntheticMethod(n,i.name,i.range,f,o):this.reject(\"E-ARG-FUNCTION\",`\\`${i.name}\\` is not a known transform.`,i.range,o,n)}if(e.k===\"lambda\"){const c=new Map(t.scope),u=[{k:\"node\",node:n},...s];for(const[l,h]of e.params.entries()){if(Xe.has(h.name))return this.reject(\"E-LX-PROTO\",`\\`${h.name}\\` cannot be used as a name.`,h.range,o,n);const b=u[l];if(b)c.set(h.name,b);else if(h.default)c.set(h.name,{k:\"arg\",expr:h.default,ctx:t});else return this.reject(\"E-ARG-MISSING\",`The function needs \\`${h.name}\\`.`,e.range,o,n)}const f=P(n.id,\"apply\",P(zr(e)));return this.inCtx({scope:c,salt:f},()=>this.pattern(e.body,f))}return this.reject(\"E-ARG-FUNCTION\",\"Expected a function such as `rev`, a named function, or `x => x.fast(2)`.\",e.range,o,n)}syntheticMethod(e,t,n,s,o){const i=new Map([[\"#recv\",{k:\"node\",node:e}]]),a=s.map((u,f)=>{const l=`#arg${String(f)}`;return i.set(l,u),{k:\"ident\",name:l,range:u.k===\"arg\"?u.expr.range:o}}),c={k:\"member\",object:{k:\"ident\",name:\"#recv\",range:o},name:t,nameRange:n,range:o};return this.inCtx({...this.ctx,scope:i},()=>this.method(c,a,o,e.id))}lookup(e){return this.ctx.scope.get(e)}inCtx(e,t){const n=this.ctx;this.ctx=e;try{return t()}finally{this.ctx=n}}thunk(e){return{k:\"arg\",expr:e,ctx:this.ctx}}thunks(e){return this.spreads(e).map(t=>this.thunk(t))}salted(e){return this.ctx.salt===void 0?e:P(e,\"in\",this.ctx.salt)}freshParam(e){let t=e;for(let n=1;this.irParams.includes(t);n++)t=`${e}$${String(n)}`;return t}resolve(e,t=this.ctx){if(e?.k!==\"ident\")return e;const n=t.scope.get(e.name);return n?.k===\"arg\"?this.resolve(n.expr,n.ctx):n?.k===\"abstract\"?\"abstract\":e}sizeOf(e){const t=this.sizes.get(e);if(t!==void 0)return t;let n=1;const s=o=>{o.kind===\"pattern\"?n+=this.sizeOf(o.node):o.kind===\"function\"&&(o.fn.kind===\"lambda\"?n+=this.sizeOf(o.fn.body):o.fn.args.forEach(s))};switch(e.kind){case\"combine\":for(const o of e.children)n+=this.sizeOf(o);break;case\"transform\":n+=this.sizeOf(e.target),e.args.forEach(s);break;case\"control\":e.target&&(n+=this.sizeOf(e.target)),s(e.value);break;case\"error\":e.recovered&&(n+=this.sizeOf(e.recovered));break}return this.sizes.set(e,n),n}charge(e){if(this.frames.length!==0&&(this.expandCount+=this.sizeOf(e),this.expandCount>this.limits.maxExpandedNodes))throw new zt}checkResources(e){const t=new Set,n=new Set(this.resources.flatMap(i=>(i.kind===\"wav\"||i.kind===\"clip\")&&i.name?[i.name]:[])),s=this.resources.some(i=>i.kind===\"bank\"),o=(i,a)=>{switch(i.kind){case\"mini\":{if(!a)return;const c=[];Te(i.ast,c);for(const u of c){const f=i.textOffset+u.range[0];if(t.has(f))continue;t.add(f);const l={start:f,end:i.textOffset+u.range[1]};if(n.has(u.text))continue;const h=e.resolve(u.text);s&&h.status!==\"ok\"||(h.status===\"fallback\"?this.diag(\"I-RES-FALLBACK\",\"info\",`\\`${u.text}\\` is not in the kit, so it plays as \\`${h.to}\\`.`,l,\"none\"):h.status===\"missing\"&&this.diag(\"W-RES-MISSING\",\"warning\",`No sound named \\`${u.text}\\` is available. It will be silent.`,l,\"none\"))}return}case\"control\":i.target&&o(i.target,!1),i.value.kind===\"pattern\"&&o(i.value.node,i.control===\"s\");return;case\"transform\":o(i.target,!1);for(const c of i.args)c.kind===\"pattern\"?o(c.node,!1):c.kind===\"function\"&&c.fn.kind===\"lambda\"&&o(c.fn.body,!1);return;case\"combine\":for(const c of i.children)o(c,a);return;case\"error\":i.recovered&&o(i.recovered,a);return;default:return}};this.outputLabel=void 0;for(const i of this.bindings)o(i.expr,!1);for(const i of this.outputs)this.outputLabel=i.label,o(i.expr,!1);this.outputLabel=void 0}checkVocal(){const e=new Set,t=(o,i)=>{if(i.kind!==\"mini\"||!hi.has(o))return;const a=[];Te(i.ast,a);for(const c of a){const u=i.textOffset+c.range[0];if(e.has(u))continue;e.add(u);const f={start:u,end:i.textOffset+c.range[1]};if(o===\"syl\"){if(on(c.text)!==null)continue;const l=xo(c.text);this.diag(\"W-ARG-PHONEME\",\"warning\",`\\`${c.text}\\` is not a syllable in the singing alphabet, so it is sung as \\`ah\\`.`,f,\"none\",l===void 0?void 0:[{title:`Replace with \\`${l}\\``,edits:[{range:this.sr(f),text:l}],safe:!1}])}else if(o===\"vowel\")tr(c.text)===void 0&&this.diag(\"W-ARG-VOWEL\",\"warning\",`Unknown vowel \\`${c.text}\\`; \\`ah\\` is used.`,f,\"none\");else if(o===\"earsplit\")fi.has(c.text)||this.diag(\"W-ARG-MODE\",\"warning\",`Unknown earsplit mode \\`${c.text}\\`; use none, harmonics or bands. \\`none\\` is used.`,f,\"none\");else if(o===\"space\")Tr.has(c.text)||this.diag(\"W-ARG-MODE\",\"warning\",`Unknown space \\`${c.text}\\`; use ${ir.join(\", \")}. The plain reverb is used.`,f,\"none\");else if(o===\"spectral\")Ir.has(c.text)||this.diag(\"W-ARG-MODE\",\"warning\",`Unknown spectral mode \\`${c.text}\\`; use ${ar.join(\", \")}. \\`none\\` is used.`,f,\"none\");else if(Lr.has(o)){const l=Lr.get(o);l&&!l.names.includes(c.text)&&this.diag(\"W-ARG-MODE\",\"warning\",`Unknown ${o} value \\`${c.text}\\`; use ${l.names.join(\", \")}. \\`${l.fallback}\\` is used.`,f,\"none\")}else gi.has(c.text.toLowerCase())||this.diag(\"W-ARG-VOWEL\",\"warning\",`Unknown voice type \\`${c.text}\\`; \\`tenor\\` is used.`,f,\"none\")}},n=o=>{o.kind===\"pattern\"?s(o.node):o.kind===\"function\"&&(o.fn.kind===\"lambda\"?s(o.fn.body):o.fn.args.forEach(n))},s=o=>{switch(o.kind){case\"control\":o.target&&s(o.target),o.value.kind===\"pattern\"&&t(o.control,o.value.node),n(o.value);return;case\"transform\":s(o.target),o.args.forEach(n);return;case\"combine\":o.children.forEach(s);return;case\"error\":o.recovered&&s(o.recovered);return;default:return}};this.outputLabel=void 0;for(const o of this.bindings)s(o.expr);for(const o of this.outputs)this.outputLabel=o.label,s(o.expr);this.outputLabel=void 0}checkAdvisories(){const e=new Map,t=new Map;for(const n of this.outputs){if(n.status!==\"ok\")continue;const s=[],o=[],i=[],a=[],c=new Set,u=[],f=[],l=new Set,h=new Set,b={open:!1},E=[],U=new Map,R=new Set,B=[],N={send:!1},g=new Map,p={open:!1},k=[],A=new Map,z=new Map,y={open:!1},se=v=>{v.kind===\"pattern\"?ie(v.node):v.kind===\"function\"&&(v.fn.kind===\"lambda\"?ie(v.fn.body):v.fn.args.forEach(se))},ie=v=>{switch(v.kind){case\"control\":if(vi.has(v.control)&&s.push(v),wi.has(v.control))for(const I of Tt(v.value))I<=0||(i.push(I),I>=Gr[0]&&I<=Gr[1]&&o.push(v));if(v.control===\"s\")for(const I of It(v.value))c.add(I);if(v.control===\"iphase\"&&Tt(v.value).some(I=>I>=ki)&&a.push(v),(Ei.has(v.control)||v.control===\"earsplit\"&&It(v.value).includes(\"harmonics\"))&&u.push(v),Si.has(v.control)&&f.push(v),v.control===\"spectral\")if(Wt(v.value))for(const I of It(v.value))h.add(I);else b.open=!0;if(Pr.has(v.control)&&E.push(v),fn.has(v.control))if(Wt(v.value)){let I=U.get(v.control);I||(I=new Set,U.set(v.control,I));for(const de of It(v.value))I.add(de)}else R.add(v.control);$r.has(v.control)&&B.push(v),v.control===\"fir\"&&(N.fir??=v),v.control===\"spectral\"&&(N.spectral??=v),v.control===\"ssend\"&&(N.send=!0),xi.has(v.control)&&(Wt(v.value)?g.set(v.control,Tt(v.value).join(\"|\")):p.open=!0,v.control===\"comp\"&&(p.node??=v)),v.control===\"orbit\"&&k.push(...Tt(v.value).map(I=>Math.round(I))),A.has(v.control)||A.set(v.control,v),mi.has(v.control)&&(Wt(v.value)?z.set(v.control,`${Tt(v.value).join(\"|\")}/${It(v.value).join(\"|\")}`):y.open=!0),v.target&&ie(v.target),se(v.value);return;case\"transform\":ie(v.target),v.args.forEach(se);return;case\"combine\":v.children.forEach(ie);return;case\"ref\":{if(v.binding.startsWith(\"param:\")||l.has(v.binding))return;l.add(v.binding);const I=this.bindingExprs.get(v.binding);I&&ie(I);return}case\"error\":v.recovered&&ie(v.recovered);return;default:return}};ie(n.expr);const d=n.label??n.id,m=s[0];m&&this.advise(\"I-EXT-HEADPHONES\",\"This track uses controls that only work on headphones.\",m,d);const w=o[0];w&&this.advise(\"I-EXT-PULSE\",\"This track pulses at a steady rate between 3 and 30 Hz.\",w,d);const x=a[0];x&&this.advise(\"I-EXT-MONO\",\"The two ears are in opposite phase, so this track nearly cancels on speakers or in mono.\",x,d);const T=[...U.get(\"fir\")??[]].some(v=>v!==\"none\"&&Or.has(v)),$=!N.send&&[...h].some(v=>v!==\"none\"&&Ir.has(v)),Q=T?N.fir:$?N.spectral:void 0;Q&&this.advise(\"I-DSP-LATENCY\",\"This track uses a filter that delays its sound, so playback starts it a little early to stay in time.\",Q,d);const V=[...c].map(Ri),Ie=(...v)=>V.length>0&&V.every(I=>v.includes(I));if(Ie(\"noise\",\"drum\"))for(const v of u)this.unsupported(v,\"needs an oscillator voice; it has no effect on noise or drums.\",d);if(Ie(\"osc\"))for(const v of f)this.unsupported(v,\"works on noise sounds only; it has no effect on oscillators.\",d);if(!b.open)for(const v of E){const I=Pr.get(v.control)??\"\";h.has(I)||this.unsupported(v,`only affects spectral(\"${I}\"); it has no effect here.`,d)}for(const v of B){const I=$r.get(v.control);if(!I||R.has(I.owner))continue;const de=fn.get(I.owner),Ft=I.modes;[...U.get(I.owner)??[]].some(Lt=>Ft?Ft.has(Lt):de?.has(Lt)===!0&&Lt!==\"none\")||this.unsupported(v,Ft?`only affects ${[...Ft].map(Lt=>`${I.owner}(\"${Lt}\")`).join(\" or \")}; it has no effect here.`:`needs ${I.owner}; it has no effect here.`,d)}const $e=v=>[...U.get(v)??[]].some(I=>I!==\"none\"&&fn.get(v)?.has(I)===!0),st=A.get(\"cavity\"),as=A.get(\"body\"),Xt=A.get(\"space\"),cs=$e(\"cavity\");cs&&as&&$e(\"body\")&&this.unsupported(as,\"is replaced by `cavity` on this track; it has no effect.\",d),cs&&st&&this.advise(\"I-DSP-RENDER\",\"This track plays through a rendered cavity; the first notes may use a generated body while it renders.\",st,d);const us=U.get(\"space\")??new Set,ls=us.has(\"model\");ls&&Xt&&this.advise(\"I-DSP-RENDER\",\"This track uses a modelled space; the first notes may use a generated space while it renders.\",Xt,d);const ds=p.node,hs=g.get(\"comp\");if(ds&&!p.open&&hs!==void 0&&hs!==\"0\"){const v=[...g].sort(([I],[de])=>I.localeCompare(de)).map(([I,de])=>`${I}=${de}`).join(\",\");for(const I of k.length>0?k:[0]){const de=e.get(I);if(de===void 0)e.set(I,v);else if(de!==v){this.advise(\"I-DSP-ORBIT\",`Another track on orbit ${String(I)} sets different compressor settings; the latest onset wins.`,ds,d);break}}}if(ls&&Xt&&us.size===1&&!y.open&&!R.has(\"space\")){const v=[...z].sort(([I],[de])=>I.localeCompare(de)).map(([I,de])=>`${I}=${de}`).join(\",\");for(const I of k.length>0?k:[0]){const de=t.get(I);if(de===void 0)t.set(I,v);else if(de!==v){this.advise(\"I-DSP-ORBIT\",`Another track on orbit ${String(I)} sets a different space model; the latest onset wins.`,Xt,d);break}}}!m&&i.length===0||this.advisories.push({output:d,headphones:m!==void 0,...i.length>0?{pulse:[Math.min(...i),Math.max(...i)]}:void 0})}}advise(e,t,n,s){this.diags.push({id:e,severity:\"info\",message:t,range:n.range,effect:\"none\",output:s})}unsupported(e,t,n){this.diags.push({id:\"W-ARG-UNSUPPORTED\",severity:\"warning\",message:`\\`${e.control}\\` ${t}`,range:e.range,effect:\"none\",output:n})}hasControl(e,t,n=0){if(n>64)return!1;switch(e.kind){case\"control\":return t.has(e.control)||e.target!==null&&this.hasControl(e.target,t,n+1);case\"transform\":return e.fn===\"scale\"&&t.has(\"note\")?!0:this.hasControl(e.target,t,n+1);case\"combine\":return e.children.some(s=>this.hasControl(s,t,n+1));case\"ref\":{if(e.binding.startsWith(\"param:\"))return!0;const s=this.bindingExprs.get(e.binding);return s?this.hasControl(s,t,n+1):!1}case\"error\":return e.recovered?this.hasControl(e.recovered,t,n+1):!1;default:return!1}}diag(e,t,n,s,o,i){t===\"error\"&&o!==\"none\"&&(this.errored=!0);let a=s,c=n,u=i;const f=[];for(let h=this.frames.length-1;h>=0;h--){const b=this.frames[h];if(!(!b||a.start<b.def.range.start||a.end>b.def.range.end)){if(b.def.dryKeys.has(Ur(e,a)))return;f.push({range:this.sr(a),message:`Inside \\`${b.def.name}\\`.`}),a=b.callRange,c=`In \\`${b.def.name}\\`: ${c}`,u=void 0}}const l=Ur(e,a);this.dry&&this.dry.dryKeys.add(l),!this.seenDiags.has(l)&&(this.seenDiags.add(l),this.diags.push({id:e,severity:t,message:c,range:this.sr(a),effect:o,...this.outputLabel!==void 0?{output:this.outputLabel}:void 0,...this.outputLabel===void 0&&this.defLabel!==void 0?{definition:this.defLabel}:void 0,...u?{fixes:u}:void 0,...f.length>0?{related:f}:void 0}))}errorNode(e,t,n){return{kind:\"error\",id:P(\"error\",e,String(t.start)),range:this.sr(t),type:ui,diagnostic:e,...n?{recovered:n}:void 0}}reject(e,t,n,s,o){return this.diag(e,\"error\",t,n,\"subtree-muted\"),this.errorNode(e,s,o)}directive(e){if(e.k!==\"call\"||e.callee.k!==\"ident\")return!1;const t=this.reg.lookup(e.callee.name);if(t?.entry.category!==\"directive\")return!1;const n=t.entry.id;if(n===\"song\")return!0;if(n===\"tempomap\")return this.tempoDirective(e),!0;if(n===\"samples\"||n===\"sample\")return this.sampleDirective(n,e),!0;if(n===\"importClip\")return this.clipDirective(e),!0;const s=e.args[0],o=s?this.fold(s):null;if(!o)return this.diag(\"E-ARG-TYPE\",\"error\",`\\`${n}\\` needs a constant number.`,e.range,\"none\"),!0;this.tempoSeen?this.diag(\"I-TEMPO-OVERRIDE\",\"info\",\"A later tempo directive replaces an earlier one (TS-7).\",e.range,\"none\"):this.mapSeen&&this.diag(\"I-TEMPO-OVERRIDE\",\"info\",\"The tempo map overrides this tempo from its first point.\",e.range,\"none\"),this.tempoSeen=!0;let i=n===\"setcpm\"?Z(o,q(60)):o;const a=wt(this.limits.cpsRange[0]),c=wt(this.limits.cpsRange[1]),u=Qt(a,Je(c,i));return u!==i&&this.diag(\"W-RANGE\",\"warning\",`Tempo clamped to ${String(M(u))} cps.`,e.range,\"none\"),i=u,this.cps=i,!0}tempoDirective(e){if(this.mapSeen){this.diag(\"E-NAME-DUP\",\"error\",\"A document has at most one `tempomap`.\",e.range,\"none\");return}this.mapSeen=!0;const t=e.args[0];if(t?.k!==\"str\"){this.diag(\"E-ARG-TYPE\",\"error\",'`tempomap` needs a constant string of cycle:cpm points, as in tempomap(\"0:120 32:90\").',e.range,\"none\");return}const n=Vo(t.value);if(\"error\"in n){this.diag(\"E-ARG-GRAMMAR\",\"error\",n.error.message,{start:t.contentStart+n.error.range[0],end:t.contentStart+n.error.range[1]},\"none\");return}this.tempoSeen&&this.diag(\"I-TEMPO-OVERRIDE\",\"info\",\"The tempo map overrides the tempo directive from its first point.\",e.range,\"none\");const s=wt(this.limits.cpsRange[0]),o=wt(this.limits.cpsRange[1]);this.tempoMap=n.points.map(i=>{const a=Z(i.cpm,q(60)),c=Qt(s,Je(o,a));return vt(c,a)||this.diag(\"W-RANGE\",\"warning\",`Tempo clamped to ${String(M(c)*60)} cycles per minute.`,{start:t.contentStart+i.range[0],end:t.contentStart+i.range[1]},\"none\"),{cycle:i.cycle,cps:c}})}sampleDirective(e,t){const n=a=>{const c=t.args[a];return c?.k===\"str\"?c:void 0},s=(a,c)=>{this.diag(\"E-RES-PATH\",\"error\",`\\`${a.value}\\` is not a ${c}. Use a relative path inside the sample collection, such as \"./drums/kick.wav\"; absolute paths, URLs and \"..\" are not allowed.`,a.range,\"none\")};if(e===\"samples\"){const a=n(0);if(!a){this.diag(\"E-ARG-TYPE\",\"error\",\"`samples` needs a constant string.\",t.range,\"none\");return}if(a.value.includes(\":\")){this.resources.push({kind:\"samples\",spec:a.value,range:this.sr(a.range)}),this.diag(\"I-RES-DECLARED\",\"info\",\"Sample bank declared. It is fetched only if the host allows it.\",t.range,\"none\");return}if(!Xs(a.value)){s(a,'bank path (a directory ending in \"/\" or a \".json\" manifest)');return}this.resources.push({kind:\"bank\",spec:a.value,range:this.sr(a.range)}),this.diag(\"I-RES-DECLARED\",\"info\",\"Sample bank declared. The host loads it from its sample collection.\",t.range,\"none\");return}const o=n(0),i=n(1);if(!o||!i){this.diag(\"E-ARG-TYPE\",\"error\",'`sample` needs a constant name and a constant path, as in sample(\"kick\", \"./drums/kick.wav\").',t.range,\"none\");return}if(!qn(o.value)){this.diag(\"E-ARG-TYPE\",\"error\",`\\`${o.value}\\` is not a sound name: start with a letter, then use letters, digits, \"_\" or \"-\".`,o.range,\"none\");return}if(!Fs(i.value)){s(i,\"path to a .wav file\");return}if(this.resources.some(a=>(a.kind===\"wav\"||a.kind===\"clip\")&&a.name===o.value)){this.diag(\"E-NAME-DUP\",\"error\",`The sample \\`${o.value}\\` is already declared.`,o.range,\"none\");return}Dr.has(o.value)&&this.diag(\"I-RES-OVERRIDE\",\"info\",`The sample \\`${o.value}\\` replaces the built-in kit sound of the same name in this document.`,o.range,\"none\"),this.resources.push({kind:\"wav\",name:o.value,spec:i.value,range:this.sr(i.range)})}clipDirective(e){const t=a=>{const c=e.args[a];return c?.k===\"str\"?c:void 0},n=t(0),s=t(1);if(!n||!s){this.diag(\"E-ARG-TYPE\",\"error\",'`importClip` needs a constant name and a constant URL, as in importClip(\"bell\", \"https://example.com/bell.wav\").',e.range,\"none\");return}if(!qn(n.value)){this.diag(\"E-ARG-TYPE\",\"error\",`\\`${n.value}\\` is not a sound name: start with a letter, then use letters, digits, \"_\" or \"-\".`,n.range,\"none\");return}if(!Vs(s.value)){this.diag(\"E-RES-PATH\",\"error\",`\\`${s.value}\\` is not a valid clip URL. Use an https://, http://, blob:, data:audio/... or relative path.`,s.range,\"none\");return}let o;const i=e.args[2];if(i!==void 0)if(i.k===\"str\"){const a=Dt(i.value);if(a===null||a<0||a>127){this.diag(\"E-ARG-TYPE\",\"error\",`\\`${i.value}\\` is not a valid note name (for example \"c4\" or \"a4\").`,i.range,\"none\");return}o=a}else{const a=this.fold(i),c=a?Math.round(M(a)):NaN;if(!a||!Number.isInteger(c)||c<0||c>127){this.diag(\"E-ARG-TYPE\",\"error\",'`importClip` root must be a note name (such as \"c4\") or MIDI number 0–127.',i.range,\"none\");return}o=c}if(this.resources.some(a=>(a.kind===\"wav\"||a.kind===\"clip\")&&a.name===n.value)){this.diag(\"E-NAME-DUP\",\"error\",`The sample \\`${n.value}\\` is already declared.`,n.range,\"none\");return}Dr.has(n.value)&&this.diag(\"I-RES-OVERRIDE\",\"info\",`The clip \\`${n.value}\\` replaces the built-in kit sound of the same name in this document.`,n.range,\"none\"),this.resources.push({kind:\"clip\",name:n.value,spec:s.value,...o!==void 0?{root:o}:void 0,range:this.sr(s.range)})}fold(e){switch(e.k){case\"num\":return re(e.text);case\"ident\":{const t=this.lookup(e.name);if(t?.k===\"arg\"){const{expr:n,ctx:s}=t;return this.inCtx(s,()=>this.fold(n))}return t?.k===\"abstract\"?(t.used.n++,this.taint=!0,Cr):t?null:this.constBindings.get(e.name)??null}case\"unary\":{const t=this.fold(e.arg);return t&&(e.op===\"-\"?$t(t):t)}case\"binary\":{const t=this.fold(e.left),n=this.fold(e.right);return!t||!n?null:e.op===\"/\"&&he(n)?(this.diag(\"E-ARG-DIVZERO\",\"error\",\"Division by zero.\",e.range,\"subtree-muted\"),null):e.op===\"+\"?O(t,n):e.op===\"-\"?X(t,n):e.op===\"*\"?ce(t,n):Z(t,n)}default:return null}}mini(e,t,n){const s=Jt(e.value);if(s.diagnostics.length>0){for(const o of s.diagnostics)this.diag(o.id,\"error\",o.message,{start:e.contentStart+o.range[0],end:e.contentStart+o.range[1]},\"output-muted\");return this.errorNode(s.diagnostics[0]?.id??\"E-MINI\",e.range)}if(t!==\"string\"){const o=[];Te(s.ast,o);const i=o.find(a=>a.text.includes(\":\"));if(i){const a=e.contentStart+i.range[0]+i.text.indexOf(\":\");return this.diag(\"E-MINI-INDEX\",\"error\",\"`:` needs a whole-number index.\",{start:a,end:a+1},\"output-muted\"),this.errorNode(\"E-MINI-INDEX\",e.range)}}return{kind:\"mini\",id:n,range:this.sr(e.range),type:{kind:\"pattern\",of:t},text:e.value,textOffset:e.contentStart,ast:s.ast,valueKind:t}}pattern(e,t){if(this.frames.length>0&&++this.expandCount>this.limits.maxExpandedNodes)throw new zt;switch(e.k){case\"str\":return this.mini(e,\"string\",P(t,\"mini\"));case\"num\":case\"unary\":case\"binary\":{const n=this.fold(e);return n?{kind:\"pure\",id:P(t,\"pure\"),range:this.sr(e.range),type:{kind:\"pattern\",of:\"number\"},value:{t:\"num\",v:n}}:this.errorNode(\"E-ARG-TYPE\",e.range)}case\"ident\":return this.ident(e,t);case\"call\":{if(e.callee.k===\"ident\"){const n=e.callee.name;if(Xe.has(n))return this.reject(\"E-LX-PROTO\",`\\`${n}\\` cannot be used as a name.`,e.callee.range,e.range);if(ut.has(n))return this.reject(\"E-LX-HOST\",`\\`${n}\\` is a host API. Documents cannot reach it.`,e.callee.range,e.range);const s=this.lookup(n);if(s)return s.k===\"abstract\"&&s.used.n++,this.reject(\"E-LX-CALL\",`\\`${n}\\` is a parameter, not a function. Use \\`.apply(${n})\\` to call a function argument.`,e.callee.range,e.range);const o=this.functions.get(n);return o?this.callUser(o,void 0,t,this.thunks(e.args),e.range,e.callee.range):this.bindingIndex.has(n)?this.reject(\"E-LX-CALL\",`\\`${n}\\` is a pattern, not a function.`,e.callee.range,e.range):this.constructorCall(n,e.callee.range,e.args,e.range,t)}if(e.callee.k===\"member\")return this.method(e.callee,e.args,e.range,t);break}case\"member\":{const n=Wr(e);return n.k===\"ident\"&&ut.has(n.name)?this.reject(\"E-LX-HOST\",`\\`${n.name}\\` is a host API. Documents cannot reach it.`,n.range,e.range):Xe.has(e.name)?this.reject(\"E-LX-PROTO\",`\\`${e.name}\\` cannot be used as a name.`,e.nameRange,e.range):this.reject(\"E-LX-MEMBER\",`\\`.${e.name}\\` must be called as a method.`,e.nameRange,e.range)}case\"lambda\":return this.reject(\"E-ARG-TYPE\",\"A function cannot be used as a pattern here.\",e.range,e.range);case\"spread\":return this.reject(\"E-LX-SPREAD\",\"A spread is allowed only as a call argument over an array literal.\",e.range,e.range)}return this.reject(\"E-SYN-EXPR\",\"This expression is not a pattern.\",e.range,e.range)}substPattern(e,t,n){switch(e.k){case\"param\":case\"abstract\":{e.k===\"abstract\"&&e.used.n++;const s=e.k===\"param\"?e.id:t.name;return{kind:\"ref\",id:P(n,\"param\",t.name),range:this.sr(t.range),type:pe,name:t.name,binding:`param:${s}`}}case\"arg\":{const{expr:s,ctx:o}=e;return this.inCtx(o,()=>this.pattern(s,n))}case\"node\":return this.charge(e.node),e.node}}ident(e,t){if(Xe.has(e.name))return this.reject(\"E-LX-PROTO\",`\\`${e.name}\\` cannot be used as a name.`,e.range,e.range);const n=this.lookup(e.name);if(n)return this.substPattern(n,e,t);if(ut.has(e.name))return this.reject(\"E-LX-HOST\",`\\`${e.name}\\` is a host API. Documents cannot reach it.`,e.range,e.range);const s=this.bindingIndex.get(e.name);if(s)return s.errored&&this.diag(\"E-NAME-ERRORED\",\"error\",`\\`${e.name}\\` has errors, so this output is muted.`,e.range,\"output-muted\"),{kind:\"ref\",id:P(t,\"ref\",e.name),range:this.sr(e.range),type:pe,name:e.name,binding:s.id};if(this.functions.has(e.name))return this.reject(\"E-ARG-TYPE\",`\\`${e.name}\\` is a function. Call it, as in \\`${e.name}(…)\\`, or pass it to a method such as \\`.every\\`.`,e.range,e.range);const o=this.reg.lookup(e.name);return o?.entry.id===\"run\"||o?.entry.id===\"irand\"?this.reject(\"E-ARG-MISSING\",`\\`${e.name}\\` needs a count, as in \\`${e.name}(8)\\`.`,e.range,e.range):o?.entry.id===\"param\"?this.reject(\"E-ARG-MISSING\",'`param` needs a name, as in `param(\"cutoff\", 800)`.',e.range,e.range):o?.entry.id===\"silence\"?{kind:\"silence\",id:P(t,\"silence\"),range:this.sr(e.range),type:pe}:o?.entry.category===\"signal\"?{kind:\"signal\",id:P(t,\"signal\",o.entry.id),range:this.sr(e.range),type:{kind:\"signal\",of:\"number\"},fn:o.entry.id}:this.reject(\"E-NAME-UNDEF\",`\\`${e.name}\\` is not defined.`,e.range,e.range)}spreads(e){const t=[];for(const n of e){if(n.k!==\"spread\"){t.push(n);continue}n.arg.k===\"array\"&&n.arg.items.every(s=>s.k!==\"spread\")?t.push(...n.arg.items):this.diag(\"E-LX-SPREAD\",\"error\",\"Only an array literal can be spread, as in `stack(...[a, b])`.\",n.range,\"subtree-muted\")}return t}unknown(e,t,n){let s=this.reg.suggest(e);for(const o of this.functions.keys()){const i=Fn(e,o);i<=2&&(!s||i<s.distance)&&(s={name:o,distance:i})}return s?{message:`Unknown function \\`${e}\\`. Did you mean \\`${s.name}\\`?`,fixes:[{title:`Replace with \\`${s.name}\\``,edits:[{range:this.sr(t),text:s.name}],safe:s.distance===1&&n.end>n.start}]}:{message:`Unknown function \\`${e}\\`.`}}constructorCall(e,t,n,s,o){const i=this.lookupFor(e,n);if(!i||i.entry.form===\"method\"||i.entry.form===\"directive\"){const f=this.unknown(e,t,s);return this.diag(\"E-REG-UNKNOWN\",\"error\",f.message,t,\"subtree-muted\",f.fixes),this.errorNode(\"E-REG-UNKNOWN\",s)}this.alias(i,t);const a=this.spreads(n),c=i.entry,u=P(o,c.id);if(c.category===\"control\"){const f=a[0],l=c.params[0];if(!f||!l)return this.diag(\"E-ARG-MISSING\",\"error\",`\\`${e}\\` needs a value.`,s,\"subtree-muted\"),this.errorNode(\"E-ARG-MISSING\",s);const h=this.arg(f,l,P(o,c.id,\"0\"),c);return h?{kind:\"control\",id:u,range:this.sr(s),type:pe,control:c.id,...i.via!==\"canonical\"?{alias:i.typed}:void 0,target:null,value:h}:this.errorNode(\"E-ARG-TYPE\",s)}if(c.id===\"run\")return this.runCall(a,s,o,u);if(c.id===\"param\")return this.paramCall(a,s,o);if(c.id===\"irand\"){const f=this.lowerArgs(c,a,s,o,e);if(!f)return this.errorNode(\"E-ARG-TYPE\",s);const l={kind:\"signal\",of:\"number\"},h={kind:\"signal\",id:P(o,\"signal\",\"rand\"),range:this.sr(s),type:l,fn:\"rand\"};return{kind:\"transform\",id:u,range:this.sr(s),type:l,fn:\"irand\",target:h,args:f}}if(c.category===\"combinator\"){const f=c.id,l=a.map((h,b)=>this.pattern(h,P(o,c.id,String(b))));return{kind:\"combine\",id:u,range:this.sr(s),type:pe,op:f,children:l}}return c.category===\"generator\"?this.generatorCall(c,e,a,s,o,u):c.id===\"silence\"?{kind:\"silence\",id:u,range:this.sr(s),type:pe}:(this.diag(\"E-NOT-YET\",\"error\",`\\`${e}\\` cannot start a pattern.`,s,\"subtree-muted\"),this.errorNode(\"E-NOT-YET\",s))}runCall(e,t,n,s){const o=e[0],i=o?this.fold(o):null,a=i?M(i):NaN,c=this.limits.maxStepMultiplier;if(!Number.isInteger(a)||a<1||a>c)return this.diag(\"E-ARG-TYPE\",\"error\",`\\`run\\` needs a whole number from 1 to ${String(c)}.`,o?.range??t,\"subtree-muted\"),this.errorNode(\"E-ARG-TYPE\",t);const u=e[1];if(u&&this.diag(\"W-ARG-EXTRA\",\"warning\",\"Extra arguments to `run` are ignored.\",u.range,\"none\"),this.frames.length>0&&(this.expandCount+=a,this.expandCount>this.limits.maxExpandedNodes))throw new zt;const f={kind:\"pattern\",of:\"number\"},l=Array.from({length:a},(h,b)=>({kind:\"pure\",id:P(n,\"run\",String(b)),range:this.sr(t),type:f,value:{t:\"num\",v:q(b)}}));return{kind:\"combine\",id:s,range:this.sr(t),type:f,op:\"fastcat\",children:l}}paramCall(e,t,n){const s=e[0];if(!s)return this.diag(\"E-ARG-MISSING\",\"error\",'`param` needs a name, as in `param(\"cutoff\", 800)`.',t,\"subtree-muted\"),this.errorNode(\"E-ARG-MISSING\",t);const o=this.resolve(s),i=(R,B)=>{const N=e[R];if(!N)return{ok:!0,tainted:!1};this.resetTaint();const g=this.fold(N);if(!g)return this.diag(\"E-ARG-TYPE\",\"error\",`\\`param\\` ${B} must be a constant finite number.`,N.range,\"subtree-muted\"),{ok:!1,tainted:!1};const p=M(g);return Number.isFinite(p)?{ok:!0,value:p,tainted:this.taint}:(this.diag(\"E-ARG-TYPE\",\"error\",`\\`param\\` ${B} must be a finite number.`,N.range,\"subtree-muted\"),{ok:!1,tainted:!1})},a=i(1,\"default value\"),c=i(2,\"min\"),u=i(3,\"max\");if(e[4]&&this.diag(\"W-ARG-EXTRA\",\"warning\",\"Extra arguments to `param` are ignored.\",e[4].range,\"none\"),o===\"abstract\")return!a.ok||!c.ok||!u.ok?this.errorNode(\"E-ARG-TYPE\",t):{kind:\"param\",id:P(n,\"param\"),range:this.sr(t),type:{kind:\"signal\",of:\"number\"},name:\"\",defaultValue:a.value??0,...c.value!==void 0?{min:c.value}:void 0,...u.value!==void 0?{max:u.value}:void 0};if(o?.k!==\"str\")return this.diag(\"E-ARG-TYPE\",\"error\",\"`param` name must be a constant non-empty string.\",o?.range??s.range,\"subtree-muted\"),this.errorNode(\"E-ARG-TYPE\",t);const f=o.value;if(f.trim().length===0)return this.diag(\"E-ARG-TYPE\",\"error\",\"`param` name must be a non-empty string.\",o.range,\"subtree-muted\"),this.errorNode(\"E-ARG-TYPE\",t);if(!a.ok||!c.ok||!u.ok)return this.errorNode(\"E-ARG-TYPE\",t);const l=a.value!==void 0;let h=a.value??0,b=c.value,E=u.value;if(b!==void 0&&E!==void 0&&!c.tainted&&!u.tainted&&b>E){const R=e[2]?.range??t,B=e[3]?.range??t;return this.diag(\"E-ARG-TYPE\",\"error\",`\\`param\\` min (${String(b)}) must not exceed max (${String(E)}).`,{start:R.start,end:B.end},\"subtree-muted\"),this.errorNode(\"E-ARG-TYPE\",t)}if(!this.dry&&!a.tainted&&!c.tainted&&!u.tainted){const R=this.liveParams.get(f);if(R){const B=R.decl.min??b,N=R.decl.max??E;if(R.hasExplicitDefault&&l&&R.decl.defaultValue!==h||R.decl.min!==void 0&&b!==void 0&&R.decl.min!==b||R.decl.max!==void 0&&E!==void 0&&R.decl.max!==E||B!==void 0&&N!==void 0&&B>N)return this.diag(\"E-NAME-DUP\",\"error\",`Live parameter \\`${f}\\` was already declared with different settings.`,t,\"subtree-muted\"),this.errorNode(\"E-NAME-DUP\",t);const p=R.hasExplicitDefault?R.decl.defaultValue:h,k=R.hasExplicitDefault||l,A={name:f,defaultValue:p,...B!==void 0?{min:B}:void 0,...N!==void 0?{max:N}:void 0};this.liveParams.set(f,{decl:A,hasExplicitDefault:k}),h=p,b=B,E=N}else{const B={name:f,defaultValue:h,...b!==void 0?{min:b}:void 0,...E!==void 0?{max:E}:void 0};this.liveParams.set(f,{decl:B,hasExplicitDefault:l})}}return!a.tainted&&!c.tainted&&!u.tainted&&(b!==void 0&&h<b||E!==void 0&&h>E)&&this.diag(\"W-RANGE\",\"warning\",`\\`param\\` default value ${String(h)} is outside its min/max range.`,e[1]?.range??t,\"none\"),{kind:\"param\",id:P(n,\"param\",f),range:this.sr(t),type:{kind:\"signal\",of:\"number\"},name:f,defaultValue:h,...b!==void 0?{min:b}:void 0,...E!==void 0?{max:E}:void 0}}generatorCall(e,t,n,s,o,i){if(e.id===\"bysec\")return this.bysecCall(e,n,s,o,i);if(e.id===\"arrange\")return this.arrangeCall(n,s,o,i);if(e.id===\"env\"){const l=this.resolve(n[1]);if(l!==void 0&&l!==\"abstract\"&&l.k===\"str\")return this.songEnv(n,l,s,o,i)}if(e.id===\"form\")return this.formCall(n,s,o,i);if(e.id===\"row\")return this.rowCall(e,n,s,o,i);const a=this.lowerArgs(e,n,s,o,t);if(!a)return this.errorNode(\"E-ARG-TYPE\",s);const c=l=>{const h=this.resolve(n[l]);return h!==void 0&&h!==\"abstract\"&&h.k===\"str\"?h:void 0};if(e.id===\"env\"){const l=c(0),h=l?cn(l.value):void 0;if(l&&h&&\"error\"in h)return this.grammarError(l,h.error,s)}if(e.id===\"sieve\"){const l=c(0),h=l?br(l.value):void 0;if(l&&h&&\"error\"in h)return this.grammarError(l,h.error,s)}if(e.id===\"ints\"){const l=c(0);l&&!yr.includes(l.value)&&this.diag(\"W-ARG-MODE\",\"warning\",`Unknown sequence \\`${l.value}\\`; use ${yr.join(\", \")}. It is silent.`,l.range,\"none\")}if(e.id===\"lsys\"){const l=c(0),h=c(1),b=l?Sr(l.value):void 0;if(l&&b&&\"error\"in b)return this.grammarError(l,b.error,s);const E=h?xr(h.value):void 0;if(h&&E&&\"error\"in E)return this.grammarError(h,E.error,s);const U=a[2],R=U?.kind===\"const\"&&U.value.t===\"num\"?Math.floor(M(U.value.v)):void 0;if(b&&!(\"error\"in b)&&E&&!(\"error\"in E)&&R!==void 0&&Ar(b.atoms,E.rules,Math.max(0,Math.min(un,R)))===null)return this.diag(\"E-LIMIT-GROWTH\",\"error\",`This rewriting system grows past ${String(ln)} symbols. Use fewer generations. Track muted.`,s,\"output-muted\"),this.errorNode(\"E-LIMIT-GROWTH\",s)}const u=e.id===\"env\"?{kind:\"signal\",of:\"number\"}:{kind:\"pattern\",of:e.id===\"sieve\"?\"bool\":e.id===\"lsys\"?\"string\":\"number\"},f={kind:\"silence\",id:P(o,\"silence\"),range:this.sr(s),type:pe};return{kind:\"transform\",id:i,range:this.sr(s),type:u,fn:e.id,target:f,args:a}}grammarError(e,t,n){return this.diag(\"E-ARG-GRAMMAR\",\"error\",t.message,{start:e.contentStart+t.range[0],end:e.contentStart+t.range[1]},\"output-muted\"),this.errorNode(\"E-ARG-GRAMMAR\",n)}songEnv(e,t,n,s,o){if(t.value!==\"section\"&&t.value!==\"song\")return this.reject(\"E-ARG-TYPE\",'`env` needs a number of cycles, \"section\" or \"song\" after the points.',t.range,n);const i=this.resolve(e[0]);if(i===void 0||i===\"abstract\"||i.k!==\"str\")return this.reject(\"E-ARG-TYPE\",'`env` needs a constant string of points, as in env(\"0 1\", \"section\").',e[0]?.range??n,n);const a=cn(i.value);if(\"error\"in a)return this.grammarError(i,a.error,n);const c=e[2];c&&this.diag(\"W-ARG-EXTRA\",\"warning\",\"Extra arguments to `env` are ignored.\",c.range,\"none\");const u=this.songFor(`env(…, \"${t.value}\")`,t.range);if(!u)return this.errorNode(\"E-ARG-MISSING\",n);const f=i.value,l={kind:\"signal\",of:\"number\"},h=(R,B,N)=>({kind:\"transform\",id:N,range:this.sr(n),type:l,fn:\"env\",target:{kind:\"silence\",id:P(s,\"silence\",B),range:this.sr(n),type:pe},args:[{kind:\"const\",value:{t:\"str\",v:f}},{kind:\"const\",value:{t:\"num\",v:R}}]});if(t.value===\"song\")return h(u.total,\"song\",o);const b=[],E=u.sections.map(R=>{let B=b.findIndex(N=>vt(N,R.len));return B<0&&(B=b.length,b.push(R.len)),`#${String(B)}@${R.lenText}`}).join(\" \"),U=b.map((R,B)=>h(R,String(B),P(s,\"env\",String(B))));return this.songForm(o,n,s,U,E,l)}formCall(e,t,n,s){const o=this.resolve(e[0]);if(o===void 0||o===\"abstract\"||o.k!==\"str\")return this.diag(\"E-ARG-TYPE\",\"error\",'`form` needs a constant layout string first, as in form(\"A@8 B@4\", verse, chorus).',e[0]?.range??t,\"subtree-muted\"),this.errorNode(\"E-ARG-TYPE\",t);const i=mr(o.value);if(\"error\"in i)return this.grammarError(o,i.error,t);const a=e.slice(1),c=a.map((h,b)=>this.pattern(h,P(n,\"form\",String(b)))),u=zo,f=new Set;let l=!1;for(const h of i.sections)f.add(h.part),!(h.part<c.length)&&(l=!0,this.diag(\"E-ARG-MISSING\",\"error\",`Section \\`${u(h.part)}\\` names part ${String(h.part+1)}, but \\`form\\` has ${String(c.length)} part${c.length===1?\"\":\"s\"} after the layout.`,{start:o.contentStart+h.range[0],end:o.contentStart+h.range[0]+1},\"subtree-muted\"));return l?this.errorNode(\"E-ARG-MISSING\",t):(a.forEach((h,b)=>{f.has(b)||this.diag(\"W-FORM-UNUSED\",\"warning\",`Part \\`${u(b)}\\` of \\`form\\` is never named in the layout, so it never plays.`,h.range,\"none\")}),this.diag(\"I-FORM-LENGTH\",\"info\",`This form lasts ${String(M(i.total))} cycles and then repeats.`,t,\"none\"),this.formCycles=Math.max(this.formCycles,M(i.total)),{kind:\"transform\",id:s,range:this.sr(t),type:pe,fn:\"form\",target:{kind:\"combine\",id:P(n,\"form\",\"parts\"),range:this.sr(t),type:pe,op:\"stack\",children:c},args:[{kind:\"const\",value:{t:\"str\",v:o.value}}]})}arrangeCall(e,t,n,s){if(e.length===0||e.length%2!==0)return this.diag(\"E-ARG-MISSING\",\"error\",\"`arrange` needs pairs of a cycle count and a part, as in arrange(8, verse, 4, chorus).\",e[e.length-1]?.range??t,\"subtree-muted\"),this.errorNode(\"E-ARG-MISSING\",t);if(e.length/2>at)return this.diag(\"E-ARG-TYPE\",\"error\",`\\`arrange\\` has at most ${String(at)} parts.`,t,\"subtree-muted\"),this.errorNode(\"E-ARG-TYPE\",t);const o=[],i=[];let a=C,c=!1;for(let u=0;u+1<e.length;u+=2){const f=e[u],l=e[u+1];if(!f||!l)break;const h=this.fold(f);if(!h||!j(C,h)){this.diag(\"E-ARG-TYPE\",\"error\",\"Each cycle count of `arrange` must be a positive constant.\",f.range,\"subtree-muted\"),c=!0;continue}const b=o.length;o.push(this.pattern(l,P(n,\"arrange\",String(b)))),i.push(`#${String(b)}@${we(h)}`),a=O(a,h)}return c?this.errorNode(\"E-ARG-TYPE\",t):(this.diag(\"I-FORM-LENGTH\",\"info\",`This arrangement lasts ${String(M(a))} cycles and then repeats.`,t,\"none\"),this.formCycles=Math.max(this.formCycles,M(a)),this.songForm(s,t,n,o,i.join(\" \"),pe))}rowCall(e,t,n,s,o){const i=t[0],a=e.params[0];if(!i||!a)return this.diag(\"E-ARG-MISSING\",\"error\",'`row` needs pitch classes, as in row(\"0 11 3 4 …\").',n,\"subtree-muted\"),this.errorNode(\"E-ARG-MISSING\",n);const c=this.arg(i,a,P(s,e.id,\"0\"),e);if(!c)return this.errorNode(\"E-ARG-TYPE\",n);const u=this.resolve(i);if(u!==void 0&&u!==\"abstract\"&&u.k===\"str\"){const f=Jt(u.value);if(f.diagnostics.length===0){const l=[];Te(f.ast,l);const h=l.map(b=>{const E=re(b.text);return E?M(E):NaN});oi(h)||this.diag(\"W-ARG-ROW\",\"warning\",\"This row is not a permutation of the twelve pitch classes 0 to 11. It plays as written.\",u.range,\"none\")}}return{kind:\"control\",id:o,range:this.sr(n),type:pe,control:\"n\",target:null,value:c}}isForm(e,t){if(t>64)return!1;if(e.kind===\"transform\")return e.fn===\"form\";if(e.kind===\"ref\"&&!e.binding.startsWith(\"param:\")){const n=this.bindingExprs.get(e.binding);return n?this.isForm(n,t+1):!1}return!1}symphonicChecks(e,t,n,s){e===\"once\"&&t.length>0&&this.isForm(n,0)&&this.diag(\"W-ARG-UNSUPPORTED\",\"warning\",\"`.once()` on a form plays the whole form once; the cycle count is ignored.\",s,\"none\");const o=this.resolve(t[0]);if(!(o===void 0||o===\"abstract\"||o.k!==\"str\")&&(e===\"ringing\"&&!wr.includes(o.value)&&this.diag(\"W-ARG-MODE\",\"warning\",`Unknown ringing method \\`${o.value}\\`; use ${wr.join(\", \")}. The pattern plays unchanged.`,o.range,\"none\"),e===\"rowform\")){const i=Jt(o.value);if(i.diagnostics.length>0)return;const a=[];Te(i.ast,a);const c=a.find(u=>Er(u.text)===null);c&&this.diag(\"W-ARG-MODE\",\"warning\",`Unknown row form \\`${c.text}\\`; use P, I, R or RI and a transposition from 0 to 11, as in \"I5\". It plays unchanged.`,{start:o.contentStart+c.range[0],end:o.contentStart+c.range[1]},\"none\")}}method(e,t,n,s){const o=this.pattern(e.object,s);if(Xe.has(e.name))return this.reject(\"E-LX-PROTO\",`\\`${e.name}\\` cannot be used as a name.`,e.nameRange,n,o);const i=this.functions.get(e.name);if(i)return this.callUser(i,{k:\"node\",node:o},o.id,this.thunks(t),n,e.nameRange);const a=this.lookupFor(e.name,t);if(!a||a.entry.form===\"constructor\"||a.entry.form===\"directive\"){const h=this.unknown(e.name,e.nameRange,n);return this.reg.lookup(h.fixes?.[0]?.edits[0]?.text??\"\")?.entry.category===\"control\"?(this.diag(\"W-REG-UNKNOWN\",\"warning\",`${h.message} Control dropped; track plays.`,{start:e.nameRange.start,end:n.end},\"none\",h.fixes),o):(this.diag(\"E-REG-UNKNOWN\",\"error\",`${h.message} Track muted.`,{start:e.nameRange.start,end:n.end},\"subtree-muted\",h.fixes),this.errorNode(\"E-REG-UNKNOWN\",n,o))}if(a.entry.id===\"apply\")return this.applyCall(o,t,n);if(_r.has(a.entry.id))return this.alias(a,e.nameRange),this.songMethod(a.entry,o,this.spreads(t),n,e.nameRange,`.${e.name}`);this.alias(a,e.nameRange);const c=this.spreads(t),u=a.entry,f=this.salted(o.id),l=P(f,u.id);if(u.category===\"control\"){const h=c[0],b=u.params[0];if(!h||!b)return this.diag(\"E-ARG-MISSING\",\"error\",`\\`.${e.name}\\` needs a value.`,n,\"subtree-muted\"),this.errorNode(\"E-ARG-MISSING\",n,o);const E=this.arg(h,b,P(f,u.id,\"0\"),u);return E?pi.has(u.id)&&E.kind!==\"const\"?(this.diag(\"W-ARG-UNSUPPORTED\",\"warning\",`\\`.${e.name}\\` takes a constant only, because each position needs its own render. The default is used.`,{start:e.nameRange.start,end:n.end},\"none\"),o):{kind:\"control\",id:l,range:this.sr(n),type:pe,control:u.id,...a.via!==\"canonical\"?{alias:a.typed}:void 0,target:o,value:E}:this.errorNode(\"E-ARG-TYPE\",n,o)}if(u.category===\"transform\"||u.category===\"tonal\"){const h=di.get(u.id);if(h&&this.hasControl(o,li)&&!this.hasControl(o,h))return this.reject(\"E-CAP-PITCHED\",`\\`.${e.name}\\` needs pitched or numeric events; this track plays samples. Track muted.`,e.nameRange,n,o);if(u.id===\"scale\"&&c[0]===void 0)return this.diag(\"E-ARG-SCALE\",\"error\",'Unknown scale. Use a form like \"D:minor\".',n,\"subtree-muted\"),this.errorNode(\"E-ARG-SCALE\",n,o);const b=this.lowerArgs(u,c,n,f,`.${e.name}`);if(!b)return this.errorNode(\"E-ARG-TYPE\",n,o);this.symphonicChecks(u.id,c,o,e.nameRange);const E=this.song;return u.id===\"once\"&&b.length===0&&E&&!this.isForm(o,0)&&b.push({kind:\"const\",value:{t:\"num\",v:E.total}}),u.id===\"label\"?o:{kind:\"transform\",id:l,range:this.sr(n),type:o.type,fn:u.id,target:o,args:b}}return this.diag(\"E-NOT-YET\",\"error\",`\\`.${e.name}\\` is not supported as a method yet.`,e.nameRange,\"subtree-muted\"),this.errorNode(\"E-NOT-YET\",n,o)}lookupFor(e,t){const n=this.reg.lookup(e);if(n?.entry.id!==\"ringing\")return n;const s=this.resolve(t[0]);if(s!==void 0&&s!==\"abstract\"&&s.k===\"str\")return n;const o=this.reg.get(\"ring\");return o?{entry:o,via:\"canonical\",typed:e}:n}lowerArgs(e,t,n,s,o){const i=[];for(const[c,u]of e.params.entries()){const f=t[c],l=P(s,e.id,String(c));if(!f){if(u.optional===!0)continue;return this.diag(\"E-ARG-MISSING\",\"error\",`\\`${o}\\` needs \\`${u.name}\\`.`,n,\"subtree-muted\"),null}const h=u.type===\"function\"?this.fnArg(f,l):this.arg(f,u,l,e);if(!h)return null;i.push(h)}const a=t[e.params.length];return a&&this.diag(\"W-ARG-EXTRA\",\"warning\",`Extra arguments to \\`${o}\\` are ignored.`,a.range,\"none\"),i}alias(e,t){e.via===\"compat\"&&this.diag(\"I-REG-ALIAS\",\"info\",`\\`${e.typed}\\` is read as \\`${e.entry.names[0]??e.entry.id}\\`. Track plays.`,t,\"none\")}arg(e,t,n,s){if(e.k===\"ident\"){const i=this.lookup(e.name);if(i?.k===\"arg\"){const{expr:a,ctx:c}=i;return this.inCtx(c,()=>this.arg(a,t,n,s))}if(i?.k===\"abstract\")return t.patternable?{kind:\"pattern\",node:this.substPattern(i,e,n)}:(i.used.n++,{kind:\"const\",value:{t:\"num\",v:Cr}})}if(s.id===\"scale\")return this.scaleArg(e,n);this.resetTaint();const o=this.fold(e);if(o){if(t.range&&!this.taint){const i=M(o);(i<t.range[0]||i>t.range[1])&&this.diag(\"W-RANGE\",\"warning\",`\\`${s.names[0]??s.id}\\` value ${String(i)} is outside ${String(t.range[0])}–${String(t.range[1])}; playback clamps it.`,e.range,\"none\")}return{kind:\"const\",value:{t:\"num\",v:o}}}if(e.k===\"str\"){if(!t.patternable)return t.type===\"number\"?(this.diag(\"E-ARG-TYPE\",\"error\",`\\`${t.name}\\` must be a constant number.`,e.range,\"subtree-muted\"),null):{kind:\"const\",value:{t:\"str\",v:e.value}};const i=t.type===\"note\"||t.type===\"sample\"||t.type===\"number\"||t.type===\"string\"?t.type:\"string\";return{kind:\"pattern\",node:this.mini(e,i,P(n,\"mini\"))}}return e.k===\"bool\"?{kind:\"const\",value:{t:\"bool\",v:e.value}}:t.patternable?e.k===\"lambda\"?(this.diag(\"E-ARG-TYPE\",\"error\",`\\`${t.name}\\` is not a function argument.`,e.range,\"subtree-muted\"),null):{kind:\"pattern\",node:this.pattern(e,n)}:(this.diag(\"E-ARG-TYPE\",\"error\",`\\`${t.name}\\` must be a constant.`,e.range,\"subtree-muted\"),null)}scaleArg(e,t){const n=i=>(this.diag(\"E-ARG-SCALE\",\"error\",'Unknown scale. Use a form like \"D:minor\", or a pattern of them such as \"<D:minor F:major>\" (write C:whole-tone with a hyphen inside a pattern).',i,\"subtree-muted\"),null);if(e.k===\"str\"){if(Nt(e.value))return{kind:\"const\",value:{t:\"str\",v:e.value}};const i=this.mini(e,\"string\",P(t,\"mini\"));if(i.kind!==\"mini\")return null;const a=[];Te(i.ast,a);const c=a.find(u=>!Nt(u.text));return c?n({start:e.contentStart+c.range[0],end:e.contentStart+c.range[1]}):a.length===0?n(e.range):{kind:\"pattern\",node:i}}const s=this.pattern(e,t),o=[];return this.scaleValues(s,o,0),o.some(i=>i!==\"\"&&!Nt(i))?n(e.range):{kind:\"pattern\",node:s}}scaleValues(e,t,n){if(!(n>64))switch(e.kind){case\"pure\":t.push(e.value.t===\"str\"?e.value.v:\"#\");return;case\"mini\":{const s=[];Te(e.ast,s);for(const o of s)t.push(o.text);return}case\"combine\":for(const s of e.children)this.scaleValues(s,t,n+1);return;case\"transform\":this.scaleValues(e.target,t,n+1);return;case\"control\":case\"signal\":case\"param\":t.push(\"#\");return;case\"ref\":{if(e.binding.startsWith(\"param:\"))return;const s=this.bindingExprs.get(e.binding);s&&this.scaleValues(s,t,n+1);return}default:return}}fnArg(e,t){if(e.k===\"ident\"){const s=this.lookup(e.name);if(s?.k===\"arg\"){const{expr:i,ctx:a}=s;return this.inCtx(a,()=>this.fnArg(i,t))}if(s?.k===\"abstract\")return s.used.n++,bi;if(s)return this.diag(\"E-ARG-FUNCTION\",\"error\",`\\`${e.name}\\` is a pattern, not a function.`,e.range,\"subtree-muted\"),null;const o=this.functions.get(e.name);if(o)return this.userFnValue(o,[],t,e.range,e.range)}if(e.k===\"call\"&&e.callee.k===\"ident\"){const s=e.callee.name,o=this.lookup(s);if(o)return o.k===\"abstract\"&&o.used.n++,this.diag(\"E-LX-CALL\",\"error\",`\\`${s}\\` is a parameter, not a function. Use \\`.apply(${s})\\` to call a function argument.`,e.callee.range,\"subtree-muted\"),null;const i=this.functions.get(s);if(i)return this.userFnValue(i,this.thunks(e.args),t,e.range,e.callee.range)}const n=(s,o,i,a)=>{const c=this.reg.lookup(s);if(!c||c.entry.category!==\"transform\"&&c.entry.category!==\"tonal\"||c.entry.id===\"apply\")return this.diag(\"E-ARG-FUNCTION\",\"error\",`\\`${s}\\` is not a known transform.`,o,\"subtree-muted\"),null;if(_r.has(c.entry.id))return this.diag(\"E-ARG-FUNCTION\",\"error\",`\\`${s}\\` cannot be passed as a function; write it as a lambda, as in \\`x => x.${s}(…)\\`.`,o,\"subtree-muted\"),null;this.alias(c,o);const u=this.lowerArgs(c.entry,this.spreads(i),a,t,s);return u?{kind:\"function\",fn:{kind:\"ref\",fn:c.entry.id,args:u}}:null};if(e.k===\"ident\")return n(e.name,e.range,[],e.range);if(e.k===\"call\"&&e.callee.k===\"ident\")return n(e.callee.name,e.callee.range,e.args,e.range);if(e.k===\"lambda\"){const s=e.param,o=Wr(e.body),i=o.k===\"ident\"&&o.name===s,a=e.body.k===\"call\"&&e.body.callee.k===\"ident\"&&o.k===\"ident\"&&!ut.has(o.name)&&(this.reg.lookup(o.name)!==void 0||this.functions.has(o.name)),c=e.params.length===1&&e.params[0]?.default===void 0;if(s===null||!c||Xe.has(s)||!(i||a))return this.diag(\"E-LX-LAMBDA\",\"error\",\"A function must take one parameter and transform it, as in `x => x.fast(2)`.\",e.range,\"subtree-muted\"),null;const u=this.freshParam(s),f=new Map(this.ctx.scope);f.set(s,{k:\"param\",id:u}),this.irParams.push(u);try{const l=this.inCtx({...this.ctx,scope:f},()=>this.pattern(e.body,P(t,\"lambda\")));return{kind:\"function\",fn:{kind:\"lambda\",param:u,body:l}}}finally{this.irParams.pop()}}return this.diag(\"E-ARG-FUNCTION\",\"error\",\"Expected a function such as `rev` or `x => x.fast(2)`.\",e.range,\"subtree-muted\"),null}}class qr extends Error{constructor(e){super(`query budget exceeded: ${e}`),this.which=e}}const lt=Object.freeze([]),Fe=1024,Ci=new Set([\"0\",\"~\",\"f\",\"false\",\"\"]);function W(r){return{query:r}}function F(r){if(--r.budget.steps<0)throw new qr(\"steps\")}function ee(r,e){return{...r,span:e}}function mn(r){return typeof r==\"boolean\"?r:typeof r==\"number\"?r!==0:typeof r==\"string\"?!Ci.has(r):ot(r)?!he(r):r!=null}function Le(r,e){return{whole:r.whole?Me(r.whole,e):null,part:Me(r.part,e),value:r.value,provenance:r.provenance}}function D(){return W(()=>[])}function ze(r,e=lt){return W(t=>(F(t),ye(t.span).map(n=>{const s=K(n.begin);return{whole:{begin:s,end:O(s,H)},part:n,value:r,provenance:t.provenance?e:lt}})))}function gn(r){return W(e=>(F(e),j(e.span.begin,e.span.end)?[{whole:null,part:e.span,value:r(e.span.begin,e),provenance:lt}]:[]))}function me(r,e){return W(t=>r.query(t).map(n=>({...n,value:e(n.value)})))}function ge(r){return W(e=>(F(e),r.flatMap(t=>t.query(e))))}function qt(r,e,t){if(ue(t,e))return D();const n=X(t,e);return W(s=>{F(s);const o=[];for(const i of ye(s.span)){const a=K(i.begin),c=O(a,e),u=Pe(i,{begin:c,end:O(a,t)});if(!u)continue;const f=h=>O(a,Z(X(h,c),n)),l=h=>O(c,ce(X(h,a),n));for(const h of r.query(ee(s,Me(u,f))))o.push(Le(h,l))}return o})}function Br(r){const e=r.reduce((s,[,o])=>O(s,o),C);if(ue(e,C))return D();let t=C;const n=[];for(const[s,o]of r){const i=Z(t,e);t=O(t,o),n.push(qt(s,i,Z(t,e)))}return ge(n)}function jr(r){return Br(r.map(e=>[e,H]))}function Yr(r){const e=r.length;if(e===0)return D();const t=q(e);return W(n=>{F(n);const s=[];for(const o of ye(n.span)){const i=K(o.begin),a=K(Z(i,t)),c=M(X(i,ce(a,t))),u=r[c];if(!u)continue;const f=X(i,a);for(const l of u.query(ee(n,Me(o,h=>X(h,f)))))s.push(Le(l,h=>O(h,f)))}return s})}function Gi(r,e){const t=r.length;return t===0?D():W(n=>{F(n);const s=[];for(const o of ye(n.span)){const i=K(o.begin),a=Math.min(t-1,Math.floor(Ae(n.seed,e,we(i))*t)),c=r[a];if(c)for(const u of c.query(ee(n,o)))s.push(u)}return s})}function We(r,e){return ue(r,C)?D():vt(r,H)?e:W(t=>(F(t),e.query(ee(t,Me(t.span,n=>ce(n,r)))).map(n=>Le(n,s=>Z(s,r)))))}function bn(r,e){return ue(r,C)?D():We(Z(H,r),e)}function tt(r,e){return he(r)?e:W(t=>(F(t),e.query(ee(t,Me(t.span,n=>X(n,r)))).map(n=>Le(n,s=>O(s,r)))))}function Hr(r,e){return tt($t(r),e)}function Bt(r){return W(e=>{F(e);const t=[];for(const n of ye(e.span)){const s=K(n.begin),o=O(s,O(s,H)),i=a=>({begin:X(o,a.end),end:X(o,a.begin)});for(const a of r.query(ee(e,i(n))))t.push({whole:a.whole?i(a.whole):null,part:i(a.part),value:a.value,provenance:a.provenance})}return t})}function Di(r,e,t){if(!(r>=1))return t;const n=e(t);return W(s=>{F(s);const o=[];for(const i of ye(s.span)){const c=(M(K(i.begin))%r+r)%r===0?n:t;for(const u of c.query(ee(s,i)))o.push(u)}return o})}function _i(r,e,t=!1){if(!Number.isInteger(r)||r<=1||r>Fe)return e;const n=q(r);return W(s=>{F(s);const o=[];for(const i of ye(s.span)){const c=(M(K(i.begin))%r+r)%r,u=Z(q(c),n),f=t?$t(u):u;if(he(f)){for(const l of e.query(ee(s,i)))o.push(l);continue}for(const l of e.query(ee(s,Me(i,h=>O(h,f)))))o.push(Le(l,h=>X(h,f)))}return o})}function Ui(r){const e=Bt(r);return W(t=>{F(t);const n=[];for(const s of ye(t.span)){const i=(M(K(s.begin))%2+2)%2===1?e:r;for(const a of i.query(ee(t,s)))n.push(a)}return n})}function zi(r,e){const t=Math.floor(M(r));if(t<=0||t>Fe)return D();if(t===1)return e;const n=q(t);return W(s=>{F(s);const o=[];for(const i of e.query(s)){if(!i.whole){o.push(i);continue}const a=i.whole,c=Z(X(a.end,a.begin),n);for(let u=0;u<t;u++){const f=O(a.begin,ce(c,q(u))),l={begin:f,end:O(f,c)},h=Pe(l,i.part);h&&o.push({...i,whole:l,part:h})}}return o})}function dt(r,e,t=\"\",n=!1){return r<=0?n?D():e:W(s=>e.query(s).filter(o=>{const i=(o.whole??o.part).begin,a=Ae(s.seed,t,we(K(i)),we(i),\"0\")>=r;return n?!a:a}))}function Xr(r,e){return W(t=>e.query({...t,seed:r}))}function Fr(r,e=!1){const t=r.reduce((n,s)=>O(n,s.len),C);return r.length===0||ue(t,C)?D():W(n=>{F(n);const s=[],{begin:o,end:i}=n.span;if(!j(o,i))return s;let a=e?C:K(Z(o,t));for(;;){const c=ce(a,t);if(!j(c,i))break;F(n);for(const u of r){const f=O(c,u.start),l={begin:f,end:O(f,u.len)},h=Pe(n.span,l);if(h)for(const b of u.pat.query(ee(n,Me(h,E=>X(E,f))))){const E=Le(b,R=>O(R,f)),U=E.whole?Pe(E.whole,l):null;E.whole&&!U||s.push({...E,whole:U})}}if(e)break;a=O(a,H)}return s})}function yn(r,e,t){return W(n=>{const s=e!==null&&j(n.span.begin,e)?e:n.span.begin,o=t!==null&&j(t,n.span.end)?t:n.span.end;if(!j(s,o))return[];const i=[];for(const a of r.query(ee(n,{begin:s,end:o}))){if(!a.whole){i.push(a);continue}const c=Pe(a.whole,{begin:e??a.whole.begin,end:t??a.whole.end});c&&i.push({...a,whole:c})}return i})}function vn(r,e){return ue(r,C)?D():W(t=>{F(t);const n=[];for(let s=K(Z(t.span.begin,r));;s=O(s,H)){const o=ce(s,r);if(!j(o,t.span.end))break;F(t);const i={begin:o,end:O(o,r)},a=Pe(i,t.span);if(!a)continue;const c=e(M(s));c!==void 0&&n.push({whole:i,part:a,value:c,provenance:lt})}return n})}function Wi(r){return W(e=>{F(e);const t=[];for(const n of ye(e.span)){const s=M(K(n.begin));for(const o of r(s).query(ee(e,n)))t.push(o)}return t})}function qi(r,e){return he(r)?e:W(t=>{F(t);const n=[];for(const s of ye(t.span)){const o=ce(K(s.begin),r),i=X(o,K(o));if(he(i)){for(const a of e.query(ee(t,s)))n.push(a);continue}for(const a of e.query(ee(t,Me(s,c=>X(c,i)))))n.push(Le(a,c=>O(c,i)))}return n})}function wn(r,e){return W(t=>r.query(t).map(n=>({...n,value:e(n.value,(n.whole??n.part).begin)})))}function Bi(r,e){return ue(r,C)?e:vt(r,H)?Bt(e):W(t=>{F(t);const n=[];let s=t.span.begin;for(;j(s,t.span.end);){F(t);const o=ce(K(Z(s,r)),r),i=Je(O(o,r),t.span.end),a=O(O(o,o),r),c=u=>({begin:X(a,u.end),end:X(a,u.begin)});for(const u of e.query(ee(t,c({begin:s,end:i}))))n.push({...u,whole:u.whole?c(u.whole):null,part:c(u.part)});s=i}return n})}function Vr(r){return X(r,K(r))}function Ve(r,e){return W(t=>r.query(t).filter(n=>e((n.whole??n.part).begin)))}function ji(r,e,t,n){if(!j(r,e))return n;const s=o=>{const i=Vr(o);return ue(r,i)&&j(i,e)};return ge([Ve(t(n),s),Ve(n,o=>!s(o))])}function Yi(r,e,t,n=!1){if(!Number.isInteger(r)||r<1||r>Fe)return t;const s=q(r),o=i=>{const a=K(i),u=(M(a)%r+r)%r,f=n?(r-u)%r:u;return M(K(ce(X(i,a),s)))===f};return ge([Ve(e(t),o),Ve(t,i=>!o(i))])}function jt(r,e,t){const n=e(t);return W(s=>{F(s);const o=[];for(const i of ye(s.span)){const a=r(K(i.begin),s)?n:t;for(const c of a.query(ee(s,i)))o.push(c)}return o})}function Hi(r,e,t){return r>=1?jt(n=>(M(n)%r+r)%r===r-1,e,t):t}function Xi(r){return jt(e=>(M(e)%2+2)%2===1,e=>tt(q(1,4),qt(e,C,q(1,2))),r)}function Fi(r,e,t,n){return r<=0?t:jt((s,o)=>Ae(o.seed,n,we(s))<r,e,t)}function Kr(r,e,t){if(!j(r,e))return D();const n=X(e,r);return he(r)&&vt(n,H)?t:W(s=>{F(s);const o=[];for(const i of ye(s.span)){const a=K(i.begin),c=f=>O(O(a,r),ce(X(f,a),n)),u=f=>O(a,Z(X(X(f,a),r),n));for(const f of t.query(ee(s,Me(i,c))))o.push(Le(f,u))}return o})}function Zr(r,e){return ue(r,C)||Zt(r,H)?e:j(ce(r,q(Fe)),H)?D():W(t=>{F(t);const n=[];for(const s of ye(t.span)){const o=K(s.begin),i=O(o,H);for(let a=0;;a++){const c=ce(r,q(a)),u=O(o,c);if(!j(u,s.end))break;const f=Pe(s,{begin:u,end:Je(O(u,r),i)});if(f)for(const l of e.query(ee(t,Me(f,h=>X(h,c)))))n.push(Le(l,h=>O(h,c)))}}return n})}function Vi(r,e){return!Number.isInteger(r)||r<1||r>Fe?e:Yt(We(q(r),ze(!0)),e,(t,n)=>n)}function Qr(r,e){return ue(r,C)?e:Zt(r,H)?D():W(t=>{F(t);const n=[];for(const s of e.query(t)){if(!s.whole){n.push(s);continue}const o=s.whole,i={begin:O(o.begin,ce(r,X(o.end,o.begin))),end:o.end},a=Pe(i,s.part);a&&n.push({...s,whole:i,part:a})}return n})}function Jr(r,e,t){if(!Number.isInteger(e)||e<1||e>Fe||he(r))return t;const n=q(e),s=q(1,2),o=a=>!j(Vr(a),s),i=bn(n,t);return We(n,ge([tt(r,Ve(i,o)),Ve(i,a=>!o(a))]))}function Ki(r,e,t,n=!1){if(!Number.isInteger(r)||r<=1||r>Fe)return e;const s=(o,i)=>{if(n)return Array.from({length:r},(c,u)=>Math.min(r-1,Math.floor(Ae(o,t,i,String(u))*r)));const a=Array.from({length:r},(c,u)=>u);for(let c=r-1;c>0;c--){const u=Math.min(c,Math.floor(Ae(o,t,i,\"p\",String(c))*(c+1))),f=a[c]??c;a[c]=a[u]??u,a[u]=f}return a};return kn(r,(o,i)=>s(o.seed,we(i)),e)}function kn(r,e,t){if(!Number.isInteger(r)||r<1||r>Fe)return t;const n=q(r);return W(s=>{F(s);const o=[];for(const i of ye(s.span)){const a=K(i.begin),c=e(s,a);for(let u=0;u<r;u++){const f=Pe(i,{begin:O(a,Z(q(u),n)),end:O(a,Z(q(u+1),n))});if(!f)continue;const l=Z(q((c[u]??u)-u),n);for(const h of t.query(ee(s,Me(f,b=>O(b,l)))))o.push(Le(h,b=>X(b,l)))}}return o})}function es(r,e,t){return W(n=>(F(n),r.query(n).map(s=>{const o=s.whole??s.part;let i;for(const a of e.query(ee(n,o)))if(ue(a.part.begin,o.begin)&&j(o.begin,a.part.end)){i=a.value;break}return{whole:s.whole,part:s.part,value:t(s.value,i),provenance:s.provenance}})))}function nt(r,e){return W(t=>{F(t);const n=[];for(const s of r.query(t))for(const o of e(s.value).query(ee(t,s.part)))n.push(o);return n})}function Yt(r,e,t,n){return W(s=>{F(s);const o=[];for(const i of r.query(s))for(const a of e.query(ee(s,i.whole??i.part))){if(n&&!n(a.value))continue;const c=Pe(i.part,a.part);c&&o.push({whole:i.whole,part:c,value:t(i.value,a.value),provenance:s.provenance?[...i.provenance,...a.provenance]:lt})}return o})}function ts(r,e,t,n){return W(s=>{F(s);const o=[];for(const i of e.query(s))if(!(n&&!n(i.value)))for(const a of r.query(ee(s,i.whole??i.part))){const c=Pe(i.part,a.part);c&&o.push({whole:i.whole,part:c,value:t(a.value,i.value),provenance:s.provenance?[...a.provenance,...i.provenance]:lt})}return o})}const Zi=q(qe),Pt=r=>{const e=re(r.text);return e?ze(e):D()},En=r=>Math.floor(M(r));function Qi(r,e){if(e<=0)return[];if(r<=0)return Array.from({length:e},()=>!1);if(r>=e)return Array.from({length:e},()=>!0);let t=Array.from({length:r},()=>[!0]),n=Array.from({length:e-r},()=>[!1]);for(;n.length>1;){const s=Math.min(t.length,n.length),o=[];for(let a=0;a<s;a++)o.push([...t[a]??[],...n[a]??[]]);const i=t.length>s?t.slice(s):n.slice(s);t=o,n=i}return[...t.flat(),...n.flat()]}function ns(r,e,t,n){if(t<=0||t>qe)return D();const s=Qi(e,t),o=(n%t+t)%t,i=s.slice(o).concat(s.slice(0,o));return jr(i.map(a=>a?r:D()))}function Ji(r){return r.t!==\"seq\"?H:r.steps.reduce((e,t)=>O(e,ce(t.weight,q(t.replicate))),C)}function ea(r,e,t){switch(e.op){case\"fast\":case\"slow\":{const n=rt(e.by,Pt,t);return nt(n,s=>he(s)?D():We(e.op===\"fast\"?s:Z(H,s),r))}case\"degrade\":return dt(e.amount??.5,r,`${t}?${String(e.at??0)}`);case\"euclid\":{const n=rt(e.k,Pt,t),s=rt(e.n,Pt,t),o=e.rot?rt(e.rot,Pt,t):ze(C);return nt(n,i=>nt(s,a=>nt(o,c=>ns(r,En(i),En(a),En(c)))))}}}function rt(r,e,t=\"\"){const n=s=>rt(s,e,t);switch(r.t){case\"atom\":return e(r);case\"rest\":return D();case\"stack\":return ge(r.layers.map(n));case\"alt\":return Yr(r.items.map(n));case\"choice\":return Gi(r.items.map(n),`${t}|${String(r.at??0)}`);case\"poly\":{const s=r.layers.map(Ji),o=r.layers.map(n),i=r.steps?rt(r.steps,Pt,t):ze(s[0]??H);return nt(i,a=>he(a)||Rn(a,Zi)?D():ge(o.map((c,u)=>{const f=s[u]??H;return he(f)?D():We(Z(a,f),c)})))}case\"seq\":{const s=[];for(const o of r.steps){const i=o.ops.reduce((a,c)=>ea(a,c,t),n(o.body));for(let a=0;a<o.replicate;a++)s.push([i,o.weight])}return s.length===1&&s[0]?s[0][0]:Br(s)}}}const rs=new Map,ta=[],na=new Map,ht=[],ss=2*Math.PI,ft=r=>M(X(r,K(r))),ra=new Map([[\"sine\",r=>(Math.sin(ss*M(r))+1)/2],[\"cosine\",r=>(Math.cos(ss*M(r))+1)/2],[\"saw\",r=>ft(r)],[\"isaw\",r=>1-ft(r)],[\"tri\",r=>{const e=ft(r);return e<.5?2*e:2-2*e}],[\"square\",r=>ft(r)<.5?0:1],[\"rand\",(r,e,t)=>Ae(e.seed,t,\"rand\",we(r))],[\"perlin\",(r,e,t)=>{const n=K(r),s=Ae(e.seed,t,\"perlin\",we(n)),o=Ae(e.seed,t,\"perlin\",we(O(n,H))),i=ft(r);return s+(o-s)*i*i*(3-2*i)}]]),sa=new Set(Kn),oa=new Set(or),ia=new Map([[\"often\",.75],[\"rarely\",.25],[\"almostNever\",.1],[\"almostAlways\",.9]]),aa=new Map([[\"add\",(r,e)=>r+e],[\"sub\",(r,e)=>r-e],[\"mul\",(r,e)=>r*e],[\"div\",(r,e)=>e===0?r:r/e],[\"mod\",(r,e)=>e===0?r:(r%e+e)%e]]),ca=64,pt=1024,Sn=16,ua=60,xn=2**31,la=r=>(r%xn+xn)%xn,da=1.3;function ha(r,e,t){return W(n=>r.query(n).map(s=>{const o=s.value,i=typeof o.s==\"string\"?o.s:\"\",a=sa.has(i)||typeof o.syl==\"string\",c=typeof o.icorr==\"number\",u=oa.has(i)||typeof o.grain==\"number\",f=typeof o.spectral==\"string\"&&o.spectral!==\"none\",l=t&&(i!==\"\"||typeof o.note==\"object\");if(!a&&!c&&!u&&!f&&!l)return s;const h=we((s.whole??s.part).begin),b=gt();if(Object.assign(b,o),a){const E=o.note,U=typeof E?.value==\"number\"?String(E.value):\"\";b.vseed=Ae(n.seed,e,\"vseed\",h,U,i)}return c&&(b.iseed=Ae(n.seed,e,\"iseed\",h,i)),u&&(b.tseed=Ae(n.seed,e,\"tseed\",h,i)),f&&(b.dseed=Ae(n.seed,e,\"dseed\",h,i)),l&&(b.rseed=Ae(n.seed,e,\"rseed\",h,i)),{...s,value:b}}))}function mt(r){return typeof r==\"object\"&&r!==null&&!ot(r)}function gt(){return Object.create(null)}function bt(r){return ot(r)?M(r):r}function An(r,e){const t=gt();if(e===\"\")return t;if(r===\"s\")mt(e)&&typeof e.s==\"string\"?(t.s=e.s,typeof e.n==\"number\"&&(t.n=e.n)):typeof e==\"string\"&&(t.s=e);else if(r===\"note\"){const n=typeof e==\"string\"?Dt(e):bt(e);typeof n==\"number\"&&Number.isFinite(n)&&(t.note={kind:\"midi\",value:n})}else t[r]=bt(e);return t}function Nn(r,e){const t=gt();return mt(r)&&Object.assign(t,r),Object.assign(t,e),t}function Ke(r,e,t=!1){if(typeof r==\"number\")return e(r);if(ot(r))return e(M(r));if(!mt(r))return r;const n=gt();Object.assign(n,r);const s=r.note;return s?.kind===\"midi\"&&typeof s.value==\"number\"?n.note={kind:\"midi\",value:e(s.value)}:!t&&typeof r.n==\"number\"&&(n.n=e(r.n)),n}function os(r,e,t,n){return typeof e==\"number\"?Ke(r,s=>t(s,e),n):r}function Ot(r,e,t){if(!mt(r))return r;const n=gt();Object.assign(n,r);const s=r[e];return n[e]=(typeof s==\"number\"?s:1)*t,n}function Ht(r){return r.v}function _(r){return r?.kind===\"const\"&&r.value.t===\"num\"?M(r.value.v):null}function ne(r){return r?.kind===\"const\"&&r.value.t===\"num\"?r.value.v:null}function Ze(r){return r?.kind===\"const\"&&r.value.t===\"str\"?r.value.v:null}function fa(r,e){const t=mt(r)?r.note:void 0,n=e??(t?.kind===\"midi\"?ua:0);return Ke(r,s=>{const o=2*n-s;return o===0?0:o})}const is=r=>(r%12+12)%12;function pa(r){const e=r.indexOf(\"/\");if(e<0)return re(r);const t=re(r.slice(0,e)),n=re(r.slice(e+1));return t&&n&&!he(n)?Z(t,n):null}function ma(r,e){const t=e?.locate??(g=>({line:0,col:g,byte:g})),n=new Map(r.bindings.map(g=>[g.id,g])),s=new Map,o=new Set,i=new WeakMap,a=ci(e?.documentId??\"\",e?.blobIndex??\"\",e?.seed??r.settings.seed),c=(g,p)=>{switch(p){case\"note\":return Dt(g.text)??void 0;case\"sample\":return g.index===void 0?{s:g.text}:{s:g.text,n:g.index};case\"number\":return re(g.text)??void 0;default:return g.text}},u=(g,p,k)=>g.kind===\"const\"?ze(Ht(g.value),p):g.kind===\"pattern\"?f(g.node,k):D();function f(g,p){switch(g.kind){case\"mini\":return rt(g.ast,k=>{const A=c(k,g.valueKind);if(A===void 0)return D();const z=[{node:g.id,range:{start:t(g.textOffset+k.range[0]),end:t(g.textOffset+k.range[1])},role:\"origin\"}];return ze(A,z)},g.id);case\"pure\":return ze(Ht(g.value),[{node:g.id,range:g.range,role:\"origin\"}]);case\"signal\":{const k=ra.get(g.fn);return k?gn((A,z)=>k(A,z,g.id)):D()}case\"param\":return gn((k,A)=>{const z=A.controls.get(g.name);let y=typeof z==\"number\"?z:ot(z)?M(z):typeof z==\"string\"&&z.trim()!==\"\"?Number(z):g.defaultValue;return Number.isFinite(y)||(y=g.defaultValue),g.min!==void 0&&y<g.min&&(y=g.min),g.max!==void 0&&y>g.max&&(y=g.max),y});case\"silence\":case\"error\":return D();case\"ref\":{const k=p.get(g.binding);if(k)return k;const A=s.get(g.binding);if(A)return A;const z=n.get(g.binding);if(!z||o.has(g.binding))return D();o.add(g.binding);const y=f(z.expr,rs);return o.delete(g.binding),s.set(g.binding,y),y}case\"combine\":{const k=g.children.map(A=>f(A,p));return g.op===\"stack\"?ge(k):g.op===\"slowcat\"?Yr(k):g.op===\"fastcat\"?jr(k):D()}case\"transform\":return g.fn===\"form\"?l(g,p):E(g.fn,f(g.target,p),g.args,p,g.id);case\"control\":{if(g.value.kind===\"const\"){const A=An(g.control,Ht(g.value.value));return g.target===null?ze(A,[{node:g.id,range:g.range,role:\"control\"}]):me(f(g.target,p),z=>Nn(z,A))}const k=me(u(g.value,[{node:g.id,range:g.range,role:\"control\"}],p),A=>An(g.control,A));return g.target===null?k:Yt(f(g.target,p),k,Nn)}}}function l(g,p){const k=Ze(g.args[0]),A=k===null?null:mr(k,{numbered:!0});if(!A||\"error\"in A)return D();const z=g.target.kind===\"combine\"?g.target.children.map(d=>f(d,p)):[];let y=C;const se=A.sections.map(d=>{const m=z[d.part]??D(),x={pat:d.primes>0?Xr(P(a,\"seed\",\"'\".repeat(d.primes)),m):m,start:y,len:d.len};return y=O(y,d.len),x}),ie=Fr(se);return i.set(ie,Fr(se,!0)),ie}function h(g,p,k,A){if(g.kind===\"ref\")return E(g.fn,p,g.args,k,A);const z=new Map(k);return z.set(`param:${g.param}`,p),f(g.body,z)}function b(g,p,k){return g?g.kind===\"const\"?g.value.t===\"num\"?k(g.value.v):null:g.kind===\"pattern\"?nt(f(g.node,p),A=>ot(A)?k(A):typeof A==\"number\"&&Number.isFinite(A)?k(wt(A)):D()):null:null}function E(g,p,k,A,z){const y=k[0],se=`${z}:f`,ie=(d,m)=>ge([dt(d,p,z),h(m,dt(d,p,z,!0),A,se)]);switch(g){case\"fast\":return b(y,A,d=>We(d,p))??p;case\"slow\":return b(y,A,d=>he(d)?D():bn(d,p))??p;case\"late\":return b(y,A,d=>tt(d,p))??p;case\"early\":return b(y,A,d=>Hr(d,p))??p;case\"rev\":return Bt(p);case\"degradeBy\":return b(y,A,d=>dt(M(d),p,z))??p;case\"undegradeBy\":return b(y,A,d=>dt(M(d),p,z,!0))??p;case\"degrade\":return dt(.5,p,z);case\"sometimesBy\":{const d=_(y),m=k[1];return d===null||m?.kind!==\"function\"?p:ie(d,m.fn)}case\"sometimes\":return y?.kind===\"function\"?ie(.5,y.fn):p;case\"often\":case\"rarely\":case\"almostNever\":case\"almostAlways\":return y?.kind===\"function\"?ie(ia.get(g)??.5,y.fn):p;case\"always\":return y?.kind===\"function\"?h(y.fn,p,A,se):p;case\"never\":return p;case\"someCyclesBy\":case\"someCycles\":{const d=g===\"someCycles\"?.5:_(y),m=g===\"someCycles\"?y:k[1];return d===null||m?.kind!==\"function\"?p:Fi(d,w=>h(m.fn,w,A,se),p,z)}case\"shuffle\":case\"scramble\":{const d=_(y);return d===null?p:Ki(Math.floor(d),p,z,g===\"scramble\")}case\"every\":{const d=_(y),m=k[1];return d===null||m?.kind!==\"function\"?p:Di(Math.floor(d),w=>h(m.fn,w,A,se),p)}case\"lastOf\":{const d=_(y),m=k[1];return d===null||m?.kind!==\"function\"?p:Hi(Math.floor(d),w=>h(m.fn,w,A,se),p)}case\"within\":{const d=ne(y),m=ne(k[1]),w=k[2];return d===null||m===null||w?.kind!==\"function\"?p:ji(d,m,x=>h(w.fn,x,A,se),p)}case\"chunk\":case\"chunkBack\":{const d=_(y),m=k[1];return d===null||m?.kind!==\"function\"?p:Yi(Math.floor(d),w=>h(m.fn,w,A,se),p,g===\"chunkBack\")}case\"superimpose\":return y?.kind===\"function\"?ge([p,h(y.fn,p,A,se)]):p;case\"echo\":{const d=_(y),m=ne(k[1]),w=_(k[2]);if(d===null||m===null||w===null)return p;const x=Math.min(Math.floor(d),ca);if(x<1)return p;const T=[p];for(let $=1;$<x;$++){const Q=w**$;T.push(me(tt(ce(m,q($)),p),V=>Ot(V,\"gain\",Q)))}return ge(T)}case\"zoom\":{const d=ne(y),m=ne(k[1]);return d===null||m===null?p:Kr(d,m,p)}case\"compress\":{const d=ne(y),m=ne(k[1]);return d===null||m===null||j(d,C)||j(H,m)||!j(d,m)?p:qt(p,d,m)}case\"fastGap\":{const d=ne(y);return d===null||j(d,H)?p:qt(p,C,Z(H,d))}case\"linger\":{const d=ne(y);return d===null?p:Zr(d,p)}case\"segment\":{const d=_(y);return d===null?p:Vi(Math.floor(d),p)}case\"hurry\":return b(y,A,d=>{const m=M(d);return me(We(d,p),w=>Ot(w,\"speed\",m))})??p;case\"swingBy\":{const d=ne(y),m=_(k[1]);return d===null||m===null?p:Jr(d,Math.floor(m),p)}case\"swing\":{const d=_(y);return d===null?p:Jr(q(1,3),Math.floor(d),p)}case\"brak\":return Xi(p);case\"press\":return Qr(q(1,2),p);case\"pressBy\":return b(y,A,d=>Qr(d,p))??p;case\"iter\":case\"iterBack\":{const d=_(y);return d===null?p:_i(Math.floor(d),p,g===\"iterBack\")}case\"palindrome\":return Ui(p);case\"off\":{const d=k[1];return d?.kind!==\"function\"?p:b(y,A,m=>ge([p,h(d.fn,tt(m,p),A,se)]))??p}case\"jux\":{if(y?.kind!==\"function\")return p;const d=(m,w)=>me(m,x=>Nn(x,An(\"pan\",w)));return ge([d(p,0),d(h(y.fn,p,A,se),1)])}case\"ply\":return b(y,A,d=>zi(d,p))??p;case\"struct\":return y?ts(p,u(y,ht,A),d=>d,mn):p;case\"mask\":return y?Yt(p,u(y,ht,A),d=>d,mn):p;case\"accent\":return y?es(p,u(y,ht,A),(d,m)=>m!==void 0&&mn(m)?Ot(d,\"gain\",da):d):p;case\"euclid\":{const d=_(y),m=_(k[1]),w=_(k[2])??0;return d===null||m===null?p:ts(p,ns(ze(!0),Math.floor(d),Math.floor(m),Math.floor(w)),x=>x)}case\"add\":case\"sub\":case\"mul\":case\"div\":case\"mod\":case\"transpose\":case\"octave\":{if(!y)return p;const d=g===\"transpose\"||g===\"octave\",m=aa.get(d?\"add\":g);if(!m)return p;const w=g===\"octave\"?12:1,x=T=>{const $=bt(T);return typeof $==\"number\"?$*w:$};if(y.kind===\"const\"){const T=x(Ht(y.value));return me(p,$=>os($,T,m,d))}return Yt(p,u(y,ht,A),(T,$)=>os(T,x($),m,d))}case\"round\":return me(p,d=>Ke(d,m=>Math.round(m)));case\"floor\":return me(p,d=>Ke(d,m=>Math.floor(m)));case\"ceil\":return me(p,d=>Ke(d,m=>Math.ceil(m)));case\"toBipolar\":case\"fromBipolar\":return me(p,d=>{const m=bt(d);return typeof m!=\"number\"?d:g===\"toBipolar\"?m*2-1:(m+1)/2});case\"irand\":{const d=_(y);if(d===null||d<1)return p;const m=Math.floor(d);return me(p,w=>{const x=bt(w);return typeof x==\"number\"?Math.min(m-1,Math.floor(x*m)):w})}case\"range\":{const d=_(y),m=_(k[1]);return d===null||m===null?p:me(p,w=>{const x=bt(w);return typeof x==\"number\"?d+x*(m-d):w})}case\"seed\":{if(y?.kind!==\"const\")return p;const d=y.value,m=d.t===\"num\"?we(d.v):String(d.v);return Xr(P(a,\"seed\",m),p)}case\"label\":return p;case\"scale\":{if(!y)return p;const d=(x,T)=>{if(!T||!mt(x)||typeof x.n!=\"number\")return x;const $=gt();return Object.assign($,x),delete $.n,$.note={kind:\"midi\",value:mo(x.n,T)},$};if(y.kind===\"const\"){if(y.value.t!==\"str\")return p;const x=Nt(y.value.v);return x?me(p,T=>d(T,x)):p}const m=new Map,w=x=>{if(typeof x!=\"string\")return null;let T=m.get(x);return T===void 0&&(T=Nt(x),m.set(x,T)),T};return es(p,u(y,ht,A),(x,T)=>d(x,w(T)))}case\"once\":{const d=i.get(p);if(d)return d;const m=ne(y);return yn(p,null,m!==null&&j(C,m)?m:H)}case\"inWindows\":{const d=Ze(y),m=k[1],w=ne(k[2])??C;if(d===null||m?.kind!==\"function\")return p;const x=d.split(/\\s+/).filter(V=>V!==\"\").map(pa);if(x.length%2!==0||x.length>2*pt)return p;const T=[];for(let V=0;V+1<x.length;V+=2){const Ie=x[V],$e=x[V+1];if(!Ie||!$e)return p;T.push([Ie,$e])}const $=j(C,w),Q=V=>{const Ie=$?X(V,ce(K(Z(V,w)),w)):V;return T.some(([$e,st])=>ue($e,Ie)&&j(Ie,st))};return ge([Ve(h(m.fn,p,A,se),Q),Ve(p,V=>!Q(V))])}case\"during\":{const d=_(y),m=_(k[1]),w=k[2],x=_(k[3]);if(d===null||m===null||w?.kind!==\"function\")return p;const T=x!==null&&x>0?x:0;return jt($=>{const Q=M($),V=T>0?(Q%T+T)%T:Q;return V>=d&&V<m},$=>h(w.fn,$,A,se),p)}case\"enter\":{const d=ne(y);return d===null?p:yn(p,d,null)}case\"exit\":{const d=ne(y);return d===null?p:yn(p,null,d)}case\"fadein\":{const d=_(y);return d===null||d<=0?p:wn(p,(m,w)=>Ot(m,\"gain\",Math.min(1,Math.max(0,M(w)/d))))}case\"fadeout\":{const d=_(y),m=_(k[1]);return d===null||m===null||d<=0?p:wn(p,(w,x)=>Ot(w,\"gain\",Math.min(1,Math.max(0,1-(M(x)-m)/d))))}case\"invert\":{const d=_(y);return me(p,m=>fa(m,d))}case\"retro\":return Bi(ne(y)??H,p);case\"sequence\":{const d=_(y),m=_(k[1]);if(d===null||m===null)return p;const w=Math.min(pt,Math.max(1,Math.floor(m)));return wn(p,(x,T)=>{const Q=(M(K(T))%w+w)%w;return Q===0?x:Ke(x,V=>V+d*Q)})}case\"canon\":{const d=_(y),m=ne(k[1]),w=_(k[2])??0;if(d===null||m===null)return p;const x=Math.min(Sn,Math.max(1,Math.floor(d))),T=[];for(let $=0;$<x;$++){const Q=tt(ce(m,q($)),p);T.push(w===0||$===0?Q:me(Q,V=>Ke(V,Ie=>Ie+w*$)))}return ge(T)}case\"prolation\":{const d=k.slice(0,Sn).map(m=>ne(m)).filter(m=>m!==null&&j(C,m)).map(m=>We(m,p));return d.length===0?p:ge(d)}case\"fragment\":{const d=ne(y);return d===null?p:Zr(d,p)}case\"augment\":return b(y,A,d=>he(d)?D():bn(d,p))??p;case\"phase\":{const d=ne(y);return d===null?p:qi(d,p)}case\"additive\":case\"subtractive\":{const d=_(y);if(d===null)return p;const m=Math.floor(d);if(m<1||m>pt)return p;const w=new Map;return Wi(x=>{const T=(x%m+m)%m,$=g===\"additive\"?T+1:m-T;let Q=w.get($);return Q||(Q=Kr(C,q($,m),p),w.set($,Q)),Q})}case\"converge\":{const d=ne(y);if(d===null)return p;const m=k.slice(1,1+Sn).map(w=>ne(w)).filter(w=>w!==null&&j(C,w)).map(w=>Hr(Z(ce(d,X(H,w)),w),We(w,p)));return m.length===0?p:ge(m)}case\"permute\":{const d=_(y);if(d===null)return p;const m=Math.floor(d);return m<2||m>pt?p:b(k[1],A,w=>{const x=si(m,M(w));return kn(m,()=>x,p)})??p}case\"ringing\":{const d=Ze(y),m=_(k[1]);if(d===null||m===null)return p;const w=Math.floor(m);return kr(d,w,0)===null?p:kn(w,(x,T)=>(kr(d,w,M(T))??[]).map($=>$-1),p)}case\"rowform\":return y?nt(u(y,ht,A),d=>{const m=typeof d==\"string\"?Er(d):null;if(!m)return p;const w=m.retro?Bt(p):p;return me(w,x=>Ke(x,T=>m.invert?is(m.t-T):is(T+m.t)))}):p;case\"env\":{const d=Ze(y),m=ne(k[1]),w=d===null?null:cn(d);if(!w||\"error\"in w||m===null||!j(C,m))return D();const x=w.points;return gn(T=>Zo(x,ft(Z(T,m))))}case\"ints\":{const d=Ze(y);if(d===null)return D();const m=Math.floor(_(k[1])??1);if(m<1||m>pt)return D();const w=_(k[2])??void 0,x=_(k[3])??void 0;return vn(q(1,m),T=>ri(d,la(T),w,x))}case\"sieve\":{const d=Ze(y),m=_(k[1]),w=d===null?null:br(d);if(!w||\"error\"in w||m===null)return D();const x=Math.floor(m);if(x<1||x>pt)return D();const T=w.sieve;return vn(q(1,x),$=>ct(T,$)?!0:void 0)}case\"lsys\":{const d=Ze(y),m=Ze(k[1]),w=_(k[2]),x=ne(k[3])??H;if(d===null||m===null||w===null||!j(C,x))return D();const T=Sr(d),$=xr(m);if(\"error\"in T||\"error\"in $)return D();const Q=Ar(T.atoms,$.rules,Math.max(0,Math.min(un,Math.floor(w))));if(!Q||Q.total<=0)return D();const V=Q.total;return vn(Z(x,q(V)),Ie=>{const $e=ai(Q,(Ie%V+V)%V),st=re($e);return st?M(st):$e})}default:return p}}const U=new Map,R=new Map,B=new Map,N=r.resources.some(g=>g.kind===\"wav\"||g.kind===\"bank\"||g.kind===\"clip\");for(const g of r.outputs)g.status===\"ok\"&&(U.set(g.id,ha(f(g.expr,rs),g.id,N)),R.set(g.id,g.label??g.id),B.set(g.id,g.expr.range));return{outputs:U,labels:R,params:r.params??ta,query(g,p){const k={...Bn,...p.limits},A=p.controls??na,z=[],y=new Map,se=new Map;for(const[ie,d]of U){const m=w=>{const x=B.get(ie)??{start:t(0),end:t(0)};se.set(ie,{id:\"E-LIMIT-DENSITY\",severity:\"error\",message:w,range:x,effect:\"output-muted\",output:R.get(ie)??ie})};try{const w=d.query({span:g,seed:a,controls:A,provenance:p.provenance,budget:{steps:k.maxEvalSteps,events:k.maxEventsPerWindow}});if(w.length>k.maxEventsPerWindow){m(`More than ${String(k.maxEventsPerWindow)} events in one window. Track muted.`);continue}y.set(ie,w),z.push(...w)}catch(w){if(!(w instanceof qr))throw w;m(\"This track needs too much work per window. Track muted.\")}}return{events:z,byOutput:y,muted:se}}}}class ga{#e;#t=new Map;check(e){const t=Oi(e.source,{documentId:e.documentId,blobIndex:e.blobIndex,...e.seed!==void 0?{seed:e.seed}:void 0});return this.#e=ma(t.program,{locate:Ti(e.source),documentId:e.documentId,blobIndex:e.blobIndex}),{program:t.program,diagnostics:t.diagnostics}}setParams(e){this.#t=new Map(fs(e))}query(e,t){if(!this.#e)return{events:[],muted:[]};const n={provenance:t,controls:this.#t,params:this.#t},s=this.#e.query(e,n);return{events:s.events,muted:[...s.muted]}}}function ba(r){const e=new ga;r.addEventListener(\"message\",t=>{const n=t.data;if(!ps(n))return;let s;try{n.type===\"check\"?s={id:n.id,type:\"checked\",...e.check(n)}:n.type===\"query\"?s={id:n.id,type:\"events\",...e.query({begin:n.begin,end:n.end},n.provenance)}:(e.setParams(n.params),s={id:n.id,type:\"ok\"})}catch(o){s={id:n.id,type:\"error\",message:o instanceof Error?o.message:String(o)}}r.postMessage(s)})}ba(self)})();\n"), { type: "module" }));
  } catch {
    return new ns();
  }
}
class md extends HTMLElement {
  #e;
  #t;
  #s = 0;
  #i = pd();
  #n;
  #a;
  #c = 0;
  #r = /* @__PURE__ */ new Map();
  #o = /* @__PURE__ */ new Map();
  #l = /* @__PURE__ */ new Map();
  #p = 0;
  #f;
  #h;
  #v = /* @__PURE__ */ new Map();
  /**
   * Host hook for samples (docs/samples.md §1.3): bytes for a path relative to the host's root,
   * or null. Set it before `source`. Without it, `sample-base` is used.
   */
  resolveSample = void 0;
  /**
   * Host hook for URL clip imports (`importClip(name, url)`): bytes for a clip URL, or null.
   * Without it, `fetch(new URL(url, document.baseURI))` is used.
   */
  resolveClip = void 0;
  #u = new Sn();
  #S = /* @__PURE__ */ new Map();
  #A = "";
  #M = [];
  #y = 0;
  #m = document.createElement("span");
  #T = document.createElement("ul");
  #d = document.createElement("button");
  #g = document.createElement("button");
  #b = document.createElement("progress");
  #k = document.createElement("span");
  constructor() {
    super();
    const e = this.attachShadow({ mode: "open" }), t = new CSSStyleSheet();
    t.replaceSync(ld), e.adoptedStyleSheets = [t];
    const s = document.createElement("div");
    s.className = "row", this.#d.className = "play", this.#d.textContent = "▶", this.#d.setAttribute("aria-label", "Play"), this.#d.disabled = !0, this.#g.textContent = "■", this.#g.setAttribute("aria-label", "Stop"), this.#g.disabled = !0, this.#m.className = "status", this.#m.setAttribute("aria-live", "polite"), this.#m.textContent = "Checking…", this.#b.max = 1, this.#b.value = 0, this.#b.setAttribute("aria-label", "Position in cycle"), this.#k.textContent = "cycle 0";
    const r = document.createElement("div");
    r.className = "meter", r.append(this.#b, this.#k), this.#d.addEventListener("click", () => {
      this.play();
    }), this.#g.addEventListener("click", () => {
      this.stop();
    }), s.append(this.#d, this.#g, this.#m, r), e.append(s, this.#T);
  }
  connectedCallback() {
    this.#e === void 0 && (this.source = this.textContent);
  }
  disconnectedCallback() {
    this.stop();
  }
  get source() {
    return this.#e ?? "";
  }
  /** Checking has no side effects and plays no audio (idea.md §13.2). */
  set source(e) {
    this.#e = e;
    const t = ++this.#s;
    this.#$(e, t);
  }
  get program() {
    return this.#t?.program;
  }
  get diagnostics() {
    return [...this.#t?.diagnostics ?? [], ...this.#M];
  }
  /** True while the transport is running. */
  get playing() {
    return this.#a?.running ?? !1;
  }
  /** The active decoded sample and calibrated clip library. */
  get library() {
    return this.#u;
  }
  /**
   * Imports an audio clip from `url`, resamples and retunes it for calibrated musical use, and
   * keeps it registered on this player across source updates.
   */
  async importClip(e, t, s = {}) {
    const r = this.#I(), o = this.#P(), i = await si(e, t, {
      targetSampleRate: this.#n?.ctx.sampleRate ?? 48e3,
      fetchBytes: r,
      ...o ? { decodeAudio: o } : void 0,
      ...s,
      library: this.#u
    });
    return this.#S.set(e, i), this.#n?.setLibrary(this.#u), this.dispatchEvent(new CustomEvent("clipschange", { detail: { library: this.#u } })), i;
  }
  /** Current live parameter overrides. */
  get params() {
    return new Map(this.#r);
  }
  /** Sets a single live parameter, forwarding it to the evaluator, scheduler, and active live voices. */
  setParam(e, t) {
    this.#r.set(e, t), this.#x();
    const s = { [e]: t };
    for (const r of this.#o.values()) r.update(s);
  }
  /** Merges multiple live parameters, forwarding updates to the evaluator, scheduler, and active live voices. */
  setParams(e) {
    const t = {};
    let s = !1;
    for (const [r, o] of fd(e))
      o === void 0 ? this.#r.delete(r) : this.#r.set(r, o), t[r] = o, s = !0;
    if (this.#x(), s)
      for (const r of this.#o.values()) r.update(t);
  }
  /** Starts or retriggers a held live voice identified by `id`. Must be called from a user gesture. */
  async noteOn(e, t) {
    const s = Symbol(e), r = this.#p;
    this.#l.set(e, s);
    const o = await this.#O();
    if (!o || r !== this.#p || this.#l.get(e) !== s)
      return this.#l.get(e) === s && this.#l.delete(e), !1;
    this.#l.delete(e);
    const i = this.#o.get(e);
    i && (this.#o.delete(e), i.release());
    const a = {};
    for (const [l, h] of this.#r) a[l] = h;
    for (const [l, h] of Object.entries(t))
      h === void 0 ? Reflect.deleteProperty(a, l) : a[l] = h;
    const c = this.#B(o, a);
    return c ? (this.#o.set(e, c), !0) : !1;
  }
  /** Updates controls on an active held voice, optionally gliding over `glideSeconds`. */
  updateVoice(e, t, s) {
    this.#o.get(e)?.update(t, s);
  }
  /** Releases a single held live voice identified by `id`. */
  noteOff(e) {
    this.#l.delete(e);
    const t = this.#o.get(e);
    t && (this.#o.delete(e), t.release());
  }
  /** Releases all currently held live voices. */
  releaseAll() {
    this.#p++, this.#l.clear();
    for (const e of this.#o.values()) e.release();
    this.#o.clear();
  }
  #x() {
    const e = new Map(this.#r);
    this.#i.setParams(e).catch((t) => {
      console.warn(t);
    }), this.#a?.setControls(e);
  }
  async #$(e, t) {
    const s = this.getAttribute("seed"), r = {
      source: e,
      documentId: this.getAttribute("document-id") ?? "inline",
      blobIndex: this.getAttribute("blob-index") ?? "0",
      ...s ? { seed: s } : void 0
    };
    let o;
    try {
      o = await this.#i.check(r);
    } catch (i) {
      if (this.#i instanceof ns) {
        console.error(i);
        return;
      }
      console.warn("Tartlet worker unavailable; evaluating on this thread instead.", i), this.#i.dispose(), this.#i = new ns(), this.#r.size > 0 && this.#x(), o = await this.#i.check(r);
    }
    t === this.#s && (this.#t = o, this.#a?.setTempo(o.program.settings.cps, o.program.settings.tempoMap ?? []), this.#a?.running ? this.#E() : this.#w(), this.dispatchEvent(new CustomEvent("diagnostics", { detail: this.diagnostics })), this.#_(o.program.resources));
  }
  /** Must be called from a user gesture. */
  async play() {
    const e = this.#t;
    if (!e || this.#a?.running) return;
    const t = { advisories: e.program.advisories ?? [] };
    if (!this.dispatchEvent(new CustomEvent("beforeplay", { cancelable: !0, detail: t }))) return;
    const s = await this.#O();
    s && (this.#a = new oc({
      query: async (r) => (await this.#i.query(r, !1)).events,
      onEvent: (r, o, i) => {
        s.play(r.value, o, i);
      },
      onError: (r) => {
        console.warn(r);
      },
      now: () => s.ctx.currentTime,
      cps: e.program.settings.cps,
      tempo: e.program.settings.tempoMap ?? []
    }), this.#r.size > 0 && this.#a.setControls(this.#r), this.#a.start(), this.#m.textContent = `Playing${this.#N()}`, this.#d.disabled = !0, this.#g.disabled = !1, this.toggleAttribute("playing", !0), cancelAnimationFrame(this.#c), this.#c = requestAnimationFrame(this.#R), this.dispatchEvent(new CustomEvent("statechange", { detail: { playing: !0 } })));
  }
  stop() {
    const e = this.playing;
    this.releaseAll(), this.#a?.stop(), this.#a = void 0, this.#n?.stopAll(), cancelAnimationFrame(this.#c), this.#b.value = 0, this.#k.textContent = "cycle 0", this.#g.disabled = !0, this.removeAttribute("playing"), this.#t && this.#w(), e && this.dispatchEvent(new CustomEvent("statechange", { detail: { playing: !1 } }));
  }
  #R = () => {
    const e = this.#a;
    if (!e?.running) return;
    const t = this.#t?.program.settings.song, s = this.#n;
    if (t?.once === !0 && s && s.ctx.currentTime > Xt(e.mapping, t.cycles) + ud) {
      this.stop();
      return;
    }
    const r = Math.max(0, e.position()), o = Math.floor(r);
    this.#k.textContent = `cycle ${String(o)}`, this.#b.value = r - o, this.#c = requestAnimationFrame(this.#R);
  };
  #w() {
    const e = this.#t;
    if (!e) return;
    const t = e.program.outputs.filter((s) => s.status === "ok").length;
    this.#m.textContent = `Ready: ${String(t)} of ${String(e.program.outputs.length)} tracks playable${this.#N()}${this.#L()}`, this.#d.disabled = t === 0, this.#E();
  }
  /** A status suffix when some output depends on headphones (TS-61). */
  #N() {
    return this.#t?.program.advisories?.some((e) => e.headphones) === !0 ? " · Best on headphones" : "";
  }
  #L() {
    return this.#y > 0 ? ` · Loading ${String(this.#y)} sample${this.#y === 1 ? "" : "s"}…` : "";
  }
  /** A fetcher confined to `sample-base` on this origin, or the host hook (TS-91). */
  #q(e) {
    const t = this.resolveSample;
    if (t) return t;
    if (e === null) return;
    let s;
    try {
      s = new URL(e, document.baseURI);
    } catch {
      return;
    }
    return async (r) => {
      const o = new URL(r, s);
      if (o.origin !== location.origin || !o.href.startsWith(s.href)) return null;
      try {
        const i = await fetch(o);
        return i.ok ? await i.arrayBuffer() : null;
      } catch {
        return null;
      }
    };
  }
  /** A fetcher for `importClip(name, url)` resources: host hook or `fetch` resolved against the document. */
  #I() {
    const e = this.resolveClip;
    return e || (async (t) => {
      let s;
      try {
        s = new URL(t, document.baseURI);
      } catch {
        return null;
      }
      if (s.protocol !== "https:" && s.protocol !== "http:" && s.protocol !== "blob:" && s.protocol !== "data:")
        return null;
      try {
        const r = await fetch(s);
        return r.ok ? await r.arrayBuffer() : null;
      } catch {
        return null;
      }
    });
  }
  #P() {
    const e = this.#n?.ctx;
    if (!(!e || typeof e.decodeAudioData != "function"))
      return async (t) => {
        try {
          const s = await e.decodeAudioData(t.slice(0)), r = Math.min(2, Math.max(1, s.numberOfChannels)), o = Array.from({ length: r }, (i, a) => new Float32Array(s.getChannelData(a)));
          return { sampleRate: s.sampleRate, channels: o };
        } catch {
          return null;
        }
      };
  }
  async #_(e) {
    const t = ni(e), s = this.getAttribute("sample-base"), r = JSON.stringify([
      s,
      t.map((m) => [m.kind, m.name ?? "", m.spec, m.root ?? "", m.range.start.line])
    ]);
    if (r === this.#A) return;
    this.#A = r;
    const o = new Sn();
    for (const m of this.#S.values()) o.set(m);
    this.#u = o, this.#n?.setLibrary(o);
    const i = (m) => ({
      id: m.id,
      severity: m.severity,
      message: m.message,
      range: m.resource.range,
      effect: "none"
    }), a = this.#q(s), c = t.filter((m) => m.kind === "clip"), l = t.filter((m) => m.kind !== "clip"), h = !a && l.length > 0 ? l.map(
      (m) => i({
        id: "W-RES-MISSING",
        severity: "warning",
        message: "This page does not load samples, so this sample is silent.",
        resource: m
      })
    ) : [], u = a ? t : c;
    if (u.length === 0) {
      this.#C(h), this.dispatchEvent(new CustomEvent("clipschange", { detail: { library: this.#u } }));
      return;
    }
    this.#y = u.length, this.playing || this.#w();
    const f = this.#P(), { diagnostics: d } = await sc(u, a ?? (() => Promise.resolve(null)), {
      library: o,
      targetSampleRate: this.#n?.ctx.sampleRate ?? 48e3,
      fetchUrl: this.#I(),
      ...f ? { decodeAudio: f } : void 0
    });
    this.#u === o && (this.#y = 0, this.#C([...h, ...d.map(i)]), this.dispatchEvent(new CustomEvent("clipschange", { detail: { library: this.#u } })));
  }
  #C(e) {
    if (e.length === 0 && this.#M.length === 0) {
      this.playing || this.#w();
      return;
    }
    this.#M = e, this.playing ? this.#E() : this.#w(), this.dispatchEvent(new CustomEvent("diagnostics", { detail: this.diagnostics }));
  }
  #E() {
    this.#t && this.#T.replaceChildren(
      ...this.diagnostics.map((t) => {
        const s = document.createElement("li");
        s.className = t.severity;
        const r = document.createElement("code");
        return r.textContent = t.id, s.append(r, `line ${String(t.range.start.line + 1)}: ${t.message}`), s;
      })
    );
  }
  async #O() {
    if (this.#n) {
      if (this.#n.setLibrary(this.#u), this.#n.ctx.state === "suspended")
        try {
          await this.#n.ctx.resume();
        } catch (e) {
          console.error(e);
          return;
        }
      return this.#n;
    }
    try {
      return this.#n = await ur.create(), this.#n.setLibrary(this.#u), this.#n;
    } catch (e) {
      this.#m.textContent = "Audio is unavailable here, so playback is refused without the safety chain.", console.error(e);
      return;
    }
  }
  #G(e) {
    if (this.#f && this.#h === e.ctx) return this.#f;
    const t = e.ctx, s = t.createGain();
    if (s.gain.value = 0.7, typeof t.createDynamicsCompressor == "function") {
      const r = t.createDynamicsCompressor();
      r.threshold.value = -14, r.ratio.value = 3, r.attack.value = 5e-3, r.release.value = 0.2, s.connect(r).connect(t.destination);
    } else
      s.connect(t.destination);
    return this.#f = s, this.#h = t, this.#v.clear(), s;
  }
  #D(e, t) {
    const s = this.#v.get(t);
    if (s) return s;
    const r = e.sampleRate, o = e.createBuffer(1, r * 2, r), i = t === "white" ? 625341585 : t === "pink" ? 461845907 : 2146121005;
    return dd(t, o.getChannelData(0), i), this.#v.set(t, o), o;
  }
  #B(e, t) {
    const s = t.note, r = s?.kind === "midi" ? Ce(s.value, NaN) : NaN, o = _s(t.freq), i = typeof t.s == "string" ? t.s : Number.isFinite(r) || o !== void 0 ? "triangle" : void 0;
    if (i === void 0) return;
    const a = (C) => {
      const _ = _s(C.freq);
      if (_ !== void 0) return Ie(_, 1, 2e4);
      const b = C.note, M = b?.kind === "midi" ? Ce(b.value, 57) : 57;
      return Ie(440 * 2 ** ((M - 69) / 12), 1, 2e4);
    }, c = (C) => {
      const _ = Ie(Ce(C.velocity, 1), 0, 1), b = Ie(Ce(C.gain, 1), 0, 1.5), M = Ie(Ce(C.velcurve, 1), 0.25, 4);
      return b * _ ** M * 0.3;
    }, l = e.ctx, h = l.currentTime, u = Ie(Ce(t.attack, 5e-3), 1e-3, 5), f = Ie(Ce(t.decay, 0.05), 1e-3, 5), d = Ie(Ce(t.sustain, 1), 0, 1), m = c(t), w = l.createGain();
    w.gain.setValueAtTime(0, h), w.gain.linearRampToValueAtTime(m, h + u), w.gain.linearRampToValueAtTime(m * d, h + u + f);
    const v = l.createBiquadFilter();
    v.type = "lowpass", v.frequency.value = Ie(Ce(t.cutoff, 2e4), 20, 2e4), v.Q.value = Ie(Ce(t.resonance, 0.7), 1e-4, 20);
    const E = l.createBiquadFilter();
    E.type = "highpass", E.frequency.value = Ie(Ce(t.hcutoff, 20), 20, 2e4), E.Q.value = 0.7;
    const y = l.createStereoPanner();
    y.pan.value = Ie(Ce(t.pan, 0.5), 0, 1) * 2 - 1;
    const g = i === "white" || i === "pink" || i === "brown" ? i : void 0;
    let p, k;
    if (g) {
      const C = l.createBufferSource();
      C.buffer = this.#D(l, g), C.loop = !0, p = C;
    } else {
      k = l.createOscillator(), k.type = i === "sine" || i === "triangle" || i === "sawtooth" || i === "square" ? i : "triangle", k.frequency.value = a(t);
      const C = _s(t.detune);
      C !== void 0 && (k.detune.value = Ie(C, -1200, 1200)), p = k;
    }
    p.connect(w).connect(v).connect(E).connect(y).connect(this.#G(e)), p.start(h);
    let A = !1;
    const O = { ...t }, T = (C, _, b, M = !1) => {
      const I = l.currentTime;
      if (C.cancelScheduledValues(I), b > 0) {
        const N = C.value;
        C.setValueAtTime(M ? Math.max(1e-4, N) : N, I), M && _ > 0 ? C.exponentialRampToValueAtTime(_, I + b) : C.linearRampToValueAtTime(_, I + b);
      } else
        C.setValueAtTime(_, I);
    };
    return {
      controls: O,
      update: (C, _) => {
        if (A) return;
        const b = Object.entries(C);
        if (b.length === 0) return;
        for (const [I, N] of b)
          N === void 0 ? Reflect.deleteProperty(O, I) : O[I] = N;
        const M = _ !== void 0 && Number.isFinite(_) ? Math.max(0, _) : 0;
        if (k) {
          if ("s" in C && typeof O.s == "string") {
            const I = O.s;
            (I === "sine" || I === "triangle" || I === "sawtooth" || I === "square") && (k.type = I);
          }
          ("freq" in C || "note" in C) && T(k.frequency, a(O), M, !0), "detune" in C && T(k.detune, Ie(Ce(O.detune, 0), -1200, 1200), M);
        }
        ("gain" in C || "velocity" in C || "velcurve" in C || "sustain" in C) && T(w.gain, c(O) * Ie(Ce(O.sustain, 1), 0, 1), M), "cutoff" in C && T(v.frequency, Ie(Ce(O.cutoff, 2e4), 20, 2e4), M, !0), "resonance" in C && T(v.Q, Ie(Ce(O.resonance, 0.7), 1e-4, 20), M), "hcutoff" in C && T(E.frequency, Ie(Ce(O.hcutoff, 20), 20, 2e4), M, !0), "pan" in C && T(y.pan, Ie(Ce(O.pan, 0.5), 0, 1) * 2 - 1, M);
      },
      release: () => {
        if (A) return;
        A = !0;
        const C = l.currentTime, _ = Ie(Ce(O.release, 0.08), 0.01, 8);
        w.gain.cancelScheduledValues(C), w.gain.setValueAtTime(w.gain.value, C), w.gain.linearRampToValueAtTime(0, C + _);
        try {
          p.stop(C + _ + 0.02);
        } catch {
        }
        p.onended = () => {
          p.disconnect(), w.disconnect(), v.disconnect(), E.disconnect(), y.disconnect();
        };
      }
    };
  }
}
function Md() {
  customElements.get("tartlet-player") || customElements.define("tartlet-player", md);
}
export {
  ur as AudioEngine,
  Sn as SampleLibrary,
  oc as Scheduler,
  md as TartletPlayerElement,
  kf as check,
  od as compile,
  lc as createCatalog,
  Xt as cycleToTime,
  Md as defineTartletPlayer,
  it as eq,
  Bn as formatDuration,
  si as loadClipFromUrl,
  sc as loadSamples,
  vf as locator,
  gd as midiToNoteName,
  Ae as parseDecimal,
  yd as pieceLength,
  oe as rat,
  wd as repairPayload,
  ni as sampleResources,
  kd as sanity,
  ce as sub,
  vd as systemPrompt,
  bd as toJson,
  F as toNumber
};
