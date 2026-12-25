// Small signal-processing toolbox used to synthesise every sound of the salon.
// Pure JavaScript on Float32Arrays, so it runs in a worker, on the main thread and in node.

export const SR = 48000;
const TAU = Math.PI * 2;

/** Repeatable random numbers: the same seed always gives the same sound. */
export class Rng {
  constructor(seed = 1) { this.s = (seed * 2654435761) >>> 0 || 1; this.spare = null; for (let i = 0; i < 4; i++) this.f(); }
  f() {
    this.s = (this.s + 0x6D2B79F5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  r(a, b) { return a + (b - a) * this.f(); }
  int(a, b) { return Math.floor(this.r(a, b + 1)); }
  g() {
    if (this.spare !== null) { const v = this.spare; this.spare = null; return v; }
    const u = Math.sqrt(-2 * Math.log(1 - this.f())), a = TAU * this.f();
    this.spare = u * Math.sin(a);
    return u * Math.cos(a);
  }
  /** Log-normal: mostly small values, now and then a big one, like real crackle. Capped so no single tick sticks out. */
  ln(sigma) { return Math.exp(sigma * Math.min(2, this.g())); }
  exp(mean) { return -mean * Math.log(1 - this.f()); }
  pick(a) { return a[Math.floor(this.f() * a.length)]; }
  sign() { return this.f() < 0.5 ? -1 : 1; }
}

export const db = (d) => Math.pow(10, d / 20);
export const secs = (s) => Math.round(s * SR);
export const make = (s) => new Float32Array(secs(s));
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

// ---------------------------------------------------------------- sources

export function white(n, rng, amp = 1) {
  const o = new Float32Array(n);
  for (let i = 0; i < n; i++) o[i] = (rng.f() * 2 - 1) * amp;
  return o;
}

/** Pink noise (Kellet filter). With ring=true the end runs into the start without a seam. */
export function pink(n, rng, ring = false) {
  const w = white(n, rng), o = new Float32Array(n);
  let a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0;
  for (let pass = ring ? 0 : 1; pass < 2; pass++) {
    for (let i = 0; i < n; i++) {
      const x = w[i];
      a = 0.99886 * a + x * 0.0555179; b = 0.99332 * b + x * 0.0750759; c = 0.969 * c + x * 0.153852;
      d = 0.8665 * d + x * 0.3104856; e = 0.55 * e + x * 0.5329522; f = -0.7616 * f - x * 0.016898;
      o[i] = (a + b + c + d + e + f + g + x * 0.5362) * 0.2;
      g = x * 0.115926;
    }
  }
  return o;
}

/** Slow random movement with mean 0 and deviation 1; used for wind, pressure and hand unevenness. */
export function drift(n, rng, fc, ring = false) {
  // Generated on a coarse grid and interpolated: cheap and free of high-frequency residue.
  const step = Math.max(1, Math.floor(SR / (fc * 16)));
  const m = Math.max(8, Math.ceil(n / step));
  const g = new Float32Array(m);
  for (let i = 0; i < m; i++) g[i] = rng.g();
  const k = 1 - Math.exp(-TAU * fc * step / SR);
  let y1 = 0, y2 = 0;
  for (let p = ring ? 0 : 1; p < 2; p++) for (let i = 0; i < m; i++) { y1 += (g[i] - y1) * k; y2 += (y1 - y2) * k; if (p) g[i] = y2; else if (i === m - 1) { /* state kept for the second pass */ } }
  let mean = 0; for (let i = 0; i < m; i++) mean += g[i]; mean /= m;
  let v = 0; for (let i = 0; i < m; i++) v += (g[i] - mean) ** 2; v = Math.sqrt(v / m) || 1;
  for (let i = 0; i < m; i++) g[i] = (g[i] - mean) / v;
  const o = new Float32Array(n), scale = ring ? m / n : (m - 1) / n;
  for (let i = 0; i < n; i++) {
    const x = i * scale, j = Math.floor(x), t = x - j;
    const p0 = g[ring ? (j - 1 + m) % m : Math.max(0, j - 1)], p1 = g[j % m];
    const p2 = g[ring ? (j + 1) % m : Math.min(m - 1, j + 1)], p3 = g[ring ? (j + 2) % m : Math.min(m - 1, j + 2)];
    o[i] = p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
  }
  return o;
}

// ---------------------------------------------------------------- filters

function coeffs(type, f, q, gain) {
  const w = TAU * clamp(f, 5, SR * 0.49) / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q);
  let b0, b1, b2, a0, a1, a2;
  if (type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'hp') { b1 = -(1 + c); b0 = b2 = -b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else {
    const A = Math.pow(10, gain / 40);
    if (type === 'pk') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
    else {
      const s = 2 * Math.sqrt(A) * al, h = type === 'hs' ? 1 : -1;
      b0 = A * ((A + 1) + h * (A - 1) * c + s); b1 = -2 * h * A * ((A - 1) + h * (A + 1) * c); b2 = A * ((A + 1) + h * (A - 1) * c - s);
      a0 = (A + 1) - h * (A - 1) * c + s; a1 = 2 * h * ((A - 1) - h * (A + 1) * c); a2 = (A + 1) - h * (A - 1) * c - s;
    }
  }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}

/** Second-order filter in place. ring=true warms the filter up on the end of the loop first. */
export function filt(x, type, f, q = 0.707, gain = 0, ring = false) {
  const [b0, b1, b2, a1, a2] = coeffs(type, f, q, gain), n = x.length;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  if (ring) {
    for (let i = Math.max(0, n - secs(0.4)); i < n; i++) {
      const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = v; y2 = y1; y1 = y;
    }
  }
  for (let i = 0; i < n; i++) {
    const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y;
  }
  return x;
}

export const filtered = (x, ...a) => filt(Float32Array.from(x), ...a);

/** Band-pass whose centre moves: freq(t, u) in Hz, t in seconds, u from 0 to 1. */
export function sweep(x, freq, q = 1, mode = 'bp') {
  const n = x.length, o = new Float32Array(n), k = 1 / q;
  let ic1 = 0, ic2 = 0, a1 = 0, a2 = 0, a3 = 0;
  for (let i = 0; i < n; i++) {
    if ((i & 15) === 0) {
      const g = Math.tan(Math.PI * clamp(freq(i / SR, i / n), 20, SR * 0.45) / SR);
      a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
    }
    const v3 = x[i] - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
    o[i] = mode === 'bp' ? k * v1 : mode === 'lp' ? v2 : x[i] - k * v1 - v2;
  }
  return o;
}

// ---------------------------------------------------------------- mixing and shaping

/** Adds b into a, starting at time t (seconds). With ring=true it wraps past the end. */
export function mix(a, b, gain = 1, t = 0, ring = false) {
  const s = Math.round(t * SR), n = a.length;
  if (ring) { for (let i = 0; i < b.length; i++) a[(((s + i) % n) + n) % n] += b[i] * gain; return a; }
  const from = Math.max(0, -s), to = Math.min(b.length, n - s);
  for (let i = from; i < to; i++) a[s + i] += b[i] * gain;
  return a;
}
export function gainBy(x, fn) { const n = x.length; for (let i = 0; i < n; i++) x[i] *= fn(i / SR, i / n, i); return x; }
export function scale(x, g) { for (let i = 0; i < x.length; i++) x[i] *= g; return x; }
export function modulate(x, m, depth, floor = 0) { for (let i = 0; i < x.length; i++) x[i] *= Math.max(floor, 1 + depth * m[i]); return x; }

/** Straight-line envelope through [time, value] points, eased so corners do not click. */
export function env(points) {
  let j = 0;
  return (t) => {
    if (t <= points[0][0]) { j = 0; return points[0][1]; }
    if (t < points[j][0]) j = 0;
    while (j < points.length - 1 && t > points[j + 1][0]) j++;
    if (j >= points.length - 1) return points[points.length - 1][1];
    const [ta, a] = points[j], [tb, b] = points[j + 1];
    return a + (b - a) * smooth((t - ta) / (tb - ta || 1e-9));
  };
}

export function fade(x, inS = 0.002, outS = 0.01) {
  const a = Math.min(secs(inS), x.length >> 1), b = Math.min(secs(outS), x.length >> 1), n = x.length;
  for (let i = 0; i < a; i++) x[i] *= smooth(i / a);
  for (let i = 0; i < b; i++) x[n - 1 - i] *= smooth(i / b);
  return x;
}

export function peak(x) { let p = 0; for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > p) p = v; } return p; }
export function rms(x) { let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i]; return Math.sqrt(s / (x.length || 1)); }
/** Brings a layer to deviation 1 so that layer gains mean what they say. */
export function unit(x) { const r = rms(x); return r > 1e-12 ? scale(x, 1 / r) : x; }

/** Soft ceiling: leaves quiet material alone and rounds off the highest spikes. */
export function soften(x, limit) {
  const knee = limit * 0.6;
  for (let i = 0; i < x.length; i++) {
    const a = Math.abs(x[i]);
    if (a > knee) x[i] = Math.sign(x[i]) * (knee + (limit - knee) * Math.tanh((a - knee) / (limit - knee)));
  }
  return x;
}

// ---------------------------------------------------------------- physical building blocks

/** One ringing resonance: a decaying sine that starts from zero. t60 in seconds. */
export function mode(o, t, f, amp, t60, ring = false, bend = 0) {
  if (f > SR * 0.46 || amp === 0) return o;
  const start = Math.round(t * SR), len = Math.round(t60 * 1.25 * SR), n = o.length, r = Math.exp(-6.9078 / (t60 * SR));
  if (bend === 0) {
    const w = TAU * f / SR, c = 2 * r * Math.cos(w), r2 = r * r;
    let y1 = 0, y2 = -amp * Math.sin(w) / r; // gives sin(w n) r^n, so the very first sample is 0
    for (let i = 0; i < len; i++) {
      let y = 0;
      if (i > 0) { y = c * y1 - r2 * y2; y2 = y1; y1 = y; }
      const p = start + i;
      if (ring) o[((p % n) + n) % n] += y; else if (p >= 0 && p < n) o[p] += y;
    }
    return o;
  }
  let ph = 0, e = amp;
  for (let i = 0; i < len; i++) {
    const p = start + i, v = e * Math.sin(ph);
    ph += TAU * f * (1 + bend * i / len) / SR; e *= r;
    if (ring) o[((p % n) + n) % n] += v; else if (p >= 0 && p < n) o[p] += v;
  }
  return o;
}

/** A struck object: list of [ratio or Hz, level dB, t60]. Every strike differs a little. */
export function strike(o, t, modes, amp, rng, { spread = 0.012, levels = 2.5, base = 1, ring = false } = {}) {
  for (const [f, d, t60] of modes) mode(o, t, f * base * (1 + spread * rng.g()), amp * db(d + levels * rng.g()), t60 * rng.r(0.85, 1.15), ring);
  return o;
}

/** A very short burst of noise: one hair parting, one bristle slipping, one crumb falling. */
export function grain(o, t, tau, amp, rng, ring = false) {
  const n = o.length, start = Math.round(t * SR), k = Math.exp(-1 / (tau * SR)), len = Math.min(Math.ceil(tau * SR * 7), secs(0.05));
  let e = amp;
  for (let i = 0; i < len; i++) {
    const p = start + i, v = e * (rng.f() * 2 - 1) * (i < 2 ? 0.6 : 1);
    e *= k;
    if (ring) o[((p % n) + n) % n] += v; else if (p >= 0 && p < n) o[p] += v;
  }
  return o;
}

/** Air bubble in water (Minnaert): the smaller the bubble the higher and shorter; the pitch rises as it surfaces. */
export function bubble(o, t, f, amp, rng, rise = 0.12, ring = false) {
  const r = 3 / f, d = 0.13 / r + 0.0072 * Math.pow(r, -1.5);
  const len = Math.min(Math.ceil(6 / d * SR), secs(0.16)), n = o.length, start = Math.round(t * SR), k = Math.exp(-d / SR), at = Math.max(4, SR / f * 0.5);
  let ph = rng.f() < 0.5 ? 0 : Math.PI, e = amp;
  for (let i = 0; i < len; i++) {
    const p = start + i, v = e * Math.sin(ph) * (i < at ? i / at : 1);
    ph += TAU * f * (1 + 0.6 * rise * Math.min(3, d * i / SR)) / SR; e *= k;
    if (ring) o[((p % n) + n) % n] += v; else if (p >= 0 && p < n) o[p] += v;
  }
  return o;
}

/** Stick-slip: friction that catches and lets go. rate(u) in catches per second; returns the bare pulses. */
export function stickSlip(seconds, rate, rng, { jitter = 0.18, tau = 0.0003, sigma = 0.4, amp = () => 1 } = {}) {
  const o = make(seconds);
  let t = rng.r(0, 0.01);
  while (t < seconds) {
    const u = t / seconds;
    grain(o, t, tau * rng.r(0.7, 1.4), amp(u) * rng.ln(sigma), rng);
    t += Math.max(0.0008, (1 / rate(u)) * (1 + jitter * rng.g()));
  }
  return o;
}

/** Sum of band-passes: gives dry pulses the colour of the object they are part of. [Hz, Q, dB] */
export function body(x, bands, ring = false) {
  const o = new Float32Array(x.length);
  for (const [f, q, d] of bands) mix(o, filtered(x, 'bp', f, q, 0, ring), db(d));
  return o;
}

// ---------------------------------------------------------------- loudness

/** K-weighting (ITU-R BS.1770 at 48 kHz): makes the meter hear roughly the way people do. */
export function kWeight(x) {
  const o = new Float32Array(x.length);
  let a1 = 0, a2 = 0, b1 = 0, b2 = 0, c1 = 0, c2 = 0, d1 = 0, d2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i];
    const y = 1.53512485958697 * v - 2.69169618940638 * a1 + 1.19839281085285 * a2 + 1.69065929318241 * b1 - 0.73248077421585 * b2;
    a2 = a1; a1 = v; b2 = b1; b1 = y;
    const z = y - 2 * c1 + c2 + 1.99004745483398 * d1 - 0.99007225036621 * d2;
    c2 = c1; c1 = y; d2 = d1; d1 = z; o[i] = z;
  }
  return o;
}

/** Loudest stretch of `window` seconds, in LUFS-like dB; channels are added in power. */
export function loudness(channels, window = 0.1) {
  const n = channels[0].length, w = Math.max(1, Math.min(n, secs(window))), acc = new Float64Array(n + 1);
  for (const c of channels) { const k = kWeight(c); for (let i = 0; i < n; i++) acc[i + 1] += k[i] * k[i]; }
  for (let i = 0; i < n; i++) acc[i + 1] += acc[i];
  let best = 0;
  const hop = Math.max(1, w >> 3);
  for (let i = 0; i + w <= n; i += hop) best = Math.max(best, acc[i + w] - acc[i]);
  return -0.691 + 10 * Math.log10(best / w + 1e-12);
}
export function averageLoudness(channels) {
  let s = 0; const n = channels[0].length;
  for (const c of channels) { const k = kWeight(c); for (let i = 0; i < n; i++) s += k[i] * k[i]; }
  return -0.691 + 10 * Math.log10(s / n + 1e-12);
}
