// Pigment model. Every strand has 8 segments from root to tip. Colour is stored as absorption, so
// bleaching runs dark brown -> orange -> yellow -> pale, and dye can only add to what is there.
import { clamp, lerp, smooth, noise3 } from './math.js';

export const K = 8;
export const NATURAL = {                                   // linear RGB of the hair fibre itself
  black: [0.012, 0.010, 0.009], darkBrown: [0.045, 0.026, 0.016], brown: [0.095, 0.050, 0.027], lightBrown: [0.20, 0.115, 0.060],
  darkBlonde: [0.32, 0.205, 0.105], blonde: [0.52, 0.365, 0.195], platinum: [0.76, 0.665, 0.50], copper: [0.34, 0.095, 0.028], auburn: [0.15, 0.040, 0.019],
  grey: [0.42, 0.41, 0.395], white: [0.80, 0.785, 0.75],
};
const EXP = [2.5, 1.55, 1.0], AMAX = 5;
export class Pigment {
  constructor(max, rows) {
    this.rows = rows; this.max = max; const n = 256 * rows * K; this.n = n;
    this.base = new Float32Array(max * 3); this.rootK = new Float32Array(max);
    this.lift = new Uint8Array(n); this.dye = new Uint8Array(n * 3); this.wet = new Uint8Array(n * 4); this.bleach = new Uint8Array(n); this.done = new Uint8Array(n); this.prog = new Uint8Array(n); this.treated = new Uint8Array(n);
    this.col = new Uint8Array(n * 4); this.paste = new Uint8Array(n * 4); this.dirty = true;
  }
  seg(s, k) { return ((s >> 8) * K + k) * 256 + (s & 255); }
  reset(rgb, rand, root, grey = 0, spread = 1, baby = null, pale = 0.62) {
    for (const a of ['lift', 'dye', 'wet', 'bleach', 'done', 'prog', 'treated', 'paste']) this[a].fill(0);
    for (let s = 0; s < this.max; s++) {
      const a = rand[s * 6], b = rand[s * 6 + 1], c = rand[s * 6 + 4], X = root[s * 3], Y = root[s * 3 + 1], Z = root[s * 3 + 2], pt = noise3(X * 48, Y * 48, Z * 48), fine = noise3(X * 170 + 7, Y * 170, Z * 170), light = clamp((rgb[1] - 0.06) / 0.25, 0, 1);
      let m = 1 + spread * ((a - 0.5) * lerp(0.34, 0.46, light) + pt * lerp(0.12, 0.30, light) + fine * lerp(0.08, 0.19, light) - (b > 0.86 ? 0.2 * light : 0)), w = spread * (b - 0.5) * 0.16; const g = c < grey;
      for (let k = 0; k < 3; k++) {
        const v = g ? NATURAL.white[k] * (0.85 + 0.2 * a) : rgb[k]; this.base[s * 3 + k] = Math.max(0.03, -Math.log(clamp(v, 0.004, 0.97)) * (g ? 1 : m) + (k === 0 ? -w : k === 2 ? w : 0) * 0.5);
      }
      this.rootK[s] = lerp(0.10, 0.42, light) + lerp(0.10, 0.30, light) * b + 0.12 * light * pt; this.tipK = lerp(0.13, 0.24, light);
      if (baby?.[s]) { this.rootK[s] = 0; for (let k = 0; k < 3; k++) this.base[s * 3 + k] *= pale; }   // baby hairs at the hairline are lighter; black coils keep their colour there, or the edge looks grey
    }
    this.bakeAll();
  }
  bakeSeg(s, k) {
    const i = this.seg(s, k), t = (k + 0.5) / K, L = 1 - this.lift[i] / 255, m = (1 + this.rootK[s] * (1 - smooth(0, 0.42, t))) * (1 - (this.tipK ?? 0.13) * smooth(0.35, 1, t)), b = this.base;
    for (let c = 0; c < 3; c++) {
      const sg = b[s * 3 + c] * m * Math.pow(L, EXP[c]) + this.dye[i * 3 + c] / 255 * AMAX;
      this.col[i * 4 + c] = Math.sqrt(Math.exp(-sg)) * 255 + 0.5;
    }
    this.col[i * 4 + 3] = 255;
    const w = this.wet[i * 4 + 3], bl = this.bleach[i];
    if (bl > w) { this.paste[i * 4] = 216; this.paste[i * 4 + 1] = 222; this.paste[i * 4 + 2] = 236; this.paste[i * 4 + 3] = bl; }
    else { for (let c = 0; c < 4; c++) this.paste[i * 4 + c] = this.wet[i * 4 + c]; }
    this.dirty = true;
  }
  bakeAll() { for (let s = 0; s < this.max; s++) for (let k = 0; k < K; k++) this.bakeSeg(s, k); }
  paint(s, k, rgb, amount) {
    const i = this.seg(s, k), a = this.wet[i * 4 + 3] / 255, b = Math.min(1, a + amount), f = a > 0 ? clamp(amount / (b + 1e-4), 0.05, 1) : 1;
    for (let c = 0; c < 3; c++) this.wet[i * 4 + c] = lerp(this.wet[i * 4 + c], Math.sqrt(clamp(rgb[c], 0, 1)) * 255, f);
    this.wet[i * 4 + 3] = b * 255; if (amount > 0.01) this.prog[i] = 0; this.bakeSeg(s, k);
  }
  paintBleach(s, k, amount) { const i = this.seg(s, k); this.bleach[i] = Math.min(255, this.bleach[i] + amount * 255); this.prog[i] = 0; this.bakeSeg(s, k); }
  // Lets everything that is painted on work in: f is the share of the full developing time that passes.
  develop(s, k, f) {
    const i = this.seg(s, k), w = this.wet[i * 4 + 3] / 255, bl = this.bleach[i] / 255; if (w < 0.02 && bl < 0.02) return false;
    const p0 = this.prog[i] / 255, p1 = Math.min(1, p0 + f); if (p1 <= p0) return true; const d = p1 - p0, rest = d / (1 - p0 + 1e-6); this.prog[i] = p1 * 255;
    if (bl > 0.02) {
      const goal = Math.min(0.97, this.lift[i] / 255 + (0.72 * bl) * (1 - p0)); this.lift[i] = lerp(this.lift[i], goal * 255, rest);
      for (let c = 0; c < 3; c++) this.dye[i * 3 + c] *= 1 - 0.75 * bl * d;
    }
    if (w > 0.02) {
      const L0 = this.lift[i] / 255; this.lift[i] = Math.max(this.lift[i], lerp(L0, Math.max(L0, 0.2), w * rest) * 255);
      const L = 1 - this.lift[i] / 255;
      for (let c = 0; c < 3; c++) {
        const v = this.wet[i * 4 + c] / 255, want = -Math.log(clamp(v * v, 0.008, 0.98)), have = this.base[s * 3 + c] * Math.pow(L, EXP[c]), goal = Math.min(AMAX, Math.max(0, want - have) + 0.16 * want);
        this.dye[i * 3 + c] = lerp(this.dye[i * 3 + c], goal / AMAX * 255, w * rest);
      }
    }
    this.treated[i] = 1; this.bakeSeg(s, k); return true;
  }
  wash(s, k, f) {
    const i = this.seg(s, k), w = this.wet[i * 4 + 3], b = this.bleach[i]; if (!w && !b) return false;
    if (this.prog[i] < 30) this.develop(s, k, 0.12);        // rinsed at once: only a faint stain stays
    this.wet[i * 4 + 3] = w * (1 - f) < 6 ? 0 : w * (1 - f); this.bleach[i] = b * (1 - f) < 6 ? 0 : b * (1 - f); this.bakeSeg(s, k); return true;
  }
}
