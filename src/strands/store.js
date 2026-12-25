import * as THREE from 'three';

/*
 * One hair = one row of numbers. A set holds many of them and the texture the graphics card reads: where it stands in the
 * skin (three corners of a triangle, weights), its shape as K points in the frame of its own follicle, and how it looks.
 *
 * Texels per hair:  0  corner ids a, b, c, kind          1  weights of a and b, half the thickness (m), length (m)
 *                   2  second anchor (lashes): ids, sign  3  colour (linear rgb), weight a of the second anchor
 *                   4  seen 0..1, gloss, random, extra thickness (mascara)
 *                   5  part of the grown hair that is left (cut hairs end blunt), weight b of the second anchor (brows have none: there 3.w and 5.y say how much it lights up, and from where on), pore 0..1 (lashes: how far it turns when the eye shuts), shade under it 0..1
 *                   6  root on the resting face (x, y, z), raised follicle 0..1 (brows)
 *                   7+ x, y, z in the follicle's frame, height above the skin
 *                   ang, rise, fix are not in the texture: how far a brow hair is combed aside (radians), stands up (0..1) and is set (0..1)
 *                   lashes have two more shapes: with closed eyes (turned back by that angle, so that it only has to turn), and the skin right under that
 */
export const HEAD = 7, COLS = 64;
export const KIND = { brow: 0, stray: 1, down: 2, upper: 3, lower: 4, added: 5 };
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const normal = r => Math.sqrt(-2 * Math.log(1 - r() * 0.999999)) * Math.cos(6.2831853 * r());

export class HairSet {
  constructor(K, max, shapes = 1) {
    this.K = K; this.shapes = shapes; this.S = HEAD + K * shapes; this.max = max; this.n = 0; const rows = Math.ceil(max / COLS); this.data = new Float32Array(this.S * COLS * rows * 4);
    this.tex = new THREE.DataTexture(this.data, this.S * COLS, rows, THREE.RGBAFormat, THREE.FloatType); this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter; this.tex.generateMipmaps = false; this.tex.needsUpdate = true;
    const F = (c = 1) => new Float32Array(max * c), I = (c = 1) => new Int32Array(max * c), B = () => new Uint8Array(max);
    // t, b: triangle of the patch; frame: rest frame of the follicle; home: the shape it was born with; now: the shape it has
    Object.assign(this, { t: I(), b: F(3), t2: I(), b2: F(3), sign: F(), root: F(3), frame: F(9), home: F(K * 4), now: F(K * 4), kind: B(), side: B(), half: F(), len: F(), col: F(3), seen: F().fill(1), gloss: F(), rnd: F(), fat: F(), left: F().fill(1), pore: F(), bump: F(), ang: F(), rise: F(), fix: F(), shade: F().fill(1), alive: B().fill(1), u: F(), q: F(), turn: F(), ...(shapes > 1 ? { homeS: F(K * 4), nowS: F(K * 4), foot: F(K * 4) } : {}) });
    this.dirty = true;
  }
  /** A new hair; returns its number, or -1 when the set is full. */
  add(o) { if (this.n >= this.max) return -1; const i = this.n++; for (const k in o) { const A = this[k], v = o[k]; if (typeof v === 'number') A[i] = v; else { const c = A.length / this.max; for (let q = 0; q < c; q++) A[i * c + q] = v[q]; } } this.alive[i] = 1; this.seen[i] = o.seen ?? 1; this.left[i] = o.left ?? 1; this.shade[i] = o.shade ?? 1; this.dirty = true; return i; }
  /** Writes hair i to the texture. */
  put(i, patch) {
    const D = this.data, K = this.K, s = ((i / COLS | 0) * COLS * this.S + (i % COLS) * this.S) * 4, T = patch?.tri, V = patch?.ids, t = this.t[i] * 3, e = this.t2[i] * 3;
    if (T) { D[s] = V[T[t]]; D[s + 1] = V[T[t + 1]]; D[s + 2] = V[T[t + 2]]; D[s + 8] = V[T[e]]; D[s + 9] = V[T[e + 1]]; D[s + 10] = V[T[e + 2]]; } D[s + 3] = this.kind[i]; D[s + 4] = this.b[i * 3]; D[s + 5] = this.b[i * 3 + 1]; D[s + 6] = this.half[i]; D[s + 7] = this.len[i];
    D[s + 11] = this.sign[i]; D[s + 12] = this.col[i * 3]; D[s + 13] = this.col[i * 3 + 1]; D[s + 14] = this.col[i * 3 + 2]; D[s + 15] = this.b2[i * 3];
    D[s + 16] = this.alive[i] ? this.seen[i] : 0; D[s + 17] = this.gloss[i]; D[s + 18] = this.rnd[i]; D[s + 19] = this.fat[i]; D[s + 20] = this.left[i]; D[s + 21] = this.b2[i * 3 + 1]; D[s + 22] = this.shapes > 1 ? this.turn[i] : this.pore[i]; D[s + 23] = this.shade[i]; D[s + 24] = this.root[i * 3]; D[s + 25] = this.root[i * 3 + 1]; D[s + 26] = this.root[i * 3 + 2]; D[s + 27] = this.bump[i];
    if (this.shapes > 1 || this.left[i] >= 1) D.set(this.now.subarray(i * K * 4, (i + 1) * K * 4), s + 28); else for (let k = 0, o = i * K * 4; k < K; k++) { // cut: the same curve, only as far as it goes
      const f = k * this.left[i], j = Math.min(K - 2, Math.floor(f)), u = f - j; for (let c = 0; c < 4; c++) D[s + 28 + k * 4 + c] = this.now[o + j * 4 + c] * (1 - u) + this.now[o + j * 4 + 4 + c] * u; }
    if (this.shapes > 1) { D.set(this.nowS.subarray(i * K * 4, (i + 1) * K * 4), s + 28 + K * 4); D.set(this.foot.subarray(i * K * 4, (i + 1) * K * 4), s + 28 + K * 8); } this.dirty = true;
  }
  putAll(patch) { for (let i = 0; i < this.n; i++) this.put(i, patch); }
  upload() { if (this.dirty) { this.tex.needsUpdate = true; this.dirty = false; } }
  dispose() { this.tex.dispose(); }
}

/** Points of a curve again, but M of them, evenly spread along its length. C: array of [x, y, z]. */
export function resample(C, M) {
  const at = f => { const n = C.length - 1, i = Math.min(n - 1, Math.max(0, Math.floor(f))), u = f - i, g = k => C[Math.min(n, Math.max(0, k))], [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; return [0, 1, 2].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)); };
  const N = 48, P = Array.from({ length: N + 1 }, (_, i) => at(i / N * (C.length - 1))), L = [0]; for (let i = 1; i <= N; i++) L.push(L[i - 1] + Math.hypot(...P[i].map((v, k) => v - P[i - 1][k])));
  const out = []; for (let m = 0, i = 0; m < M; m++) { const w = m / (M - 1) * L[N]; while (i < N - 1 && L[i + 1] < w) i++; const u = (w - L[i]) / Math.max(1e-12, L[i + 1] - L[i]); out.push(P[i].map((v, k) => v + (P[i + 1][k] - v) * Math.min(1, u))); } out.length_ = L[N]; return out;
}
