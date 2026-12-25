import * as THREE from 'three';
import { GROUND } from '../../strands/ground.js';

/*
 * Warm wax on her skin: a layer with a thickness at every quarter of a millimetre, that is laid down by the spatula, levels
 * out by its own weight, cools, and is taken away by a strip. Lengths in metres, positions on the resting face seen from the front.
 */
export const CELL = 0.00025;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const KINDS = {
  honing: { name: 'Honing', colour: '#c9791c', dim: [95, 720, 2700], body: [0.80, 0.34, 0.045], cloud: 260 },
  roos: { name: 'Roos', colour: '#d98f93', dim: [260, 900, 800], body: [0.86, 0.40, 0.38], cloud: 1900 },
  verf: { name: 'Verf', hidden: true, colour: '#3a2418', dim: [1500, 2300, 3300], body: [0.040, 0.020, 0.011], cloud: 3900, rough: 0.40, coat: 0.42 },
  lotion: { name: 'Lotion', hidden: true, colour: '#f3efe8', dim: [40, 55, 80], body: [0.80, 0.77, 0.71], cloud: 1500, rough: 0.22, coat: 0.7 },
  creme: { name: 'Verdovende crème', hidden: true, colour: '#fbf8f1', dim: [420, 470, 560], body: [0.86, 0.84, 0.79], cloud: 5200, rough: 0.34, coat: 0.45 },
  inkt: { name: 'Pigment', hidden: true, colour: '#4a3324', dim: [16000, 21000, 26000], body: [0.05, 0.028, 0.017], cloud: 5200, rough: 0.30, coat: 0.5, lift: 0.00034 },
  gel: { name: 'Gel', hidden: true, colour: '#ffffff', dim: [15, 15, 20], body: [0.6, 0.6, 0.6], cloud: 40, rough: 0.12, coat: 1 },
  azuur: { name: 'Azuur', colour: '#4d8fb0', dim: [1500, 420, 190], body: [0.09, 0.36, 0.55], cloud: 700 }
};

export class Wax {
  constructor(S) {
    this.S = S; const P = S.patch, sh = S.shape, lo = Math.min(...sh.flatMap(s => s.lo)), hi = Math.max(...sh.flatMap(s => s.hi));
    const W = this.W = 520, y0 = this.y0 = lo - 0.0135, H = this.H = Math.ceil((hi + 0.0125 - y0) / CELL / 4) * 4, n = W * H; this.x0 = -W / 2 * CELL; this.h = new Float32Array(n); this.warm = new Float32Array(n); this.next = new Float32Array(n); this.free = new Float32Array(n); this.guard = new Float32Array(n).fill(1); this.half = new Uint16Array(n);
    this.tex = new THREE.DataTexture(this.half, W, H, THREE.RedFormat, THREE.HalfFloatType); this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.tex.needsUpdate = true; this.box = null; this.volume = 0; this.vol = [0, 0];
    // where wax may lie: skin that looks forward enough, and not on the moving lid
    const top = [0, 1].map(s => { const L = S.lashes, p = []; for (let i = 0; i < L.n; i++) if (L.kind[i] === 3 && L.side[i] === s) p.push([L.root[i * 3], L.root[i * 3 + 1]]); return p; }), o = { b: [0, 0, 0], p: [0, 0, 0], n: [0, 0, 0] };
    // how far above the row of lashes a place is; past the ends of the row simply how far from its last lash, so the limit is round and has no steps
    const lash = (s, x, y) => { let b = 1e9, w = -1, d = 1e9; for (const [a, c] of top[s]) { const e = Math.abs(a - x); if (e < b) { b = e; w = c; } d = Math.min(d, Math.hypot(a - x, c - y)); } return w < 0 ? 1 : b < 0.0012 && y < w ? 0 : d; };
    const G = 2, gw = Math.floor((W - 1) / G) + 1, gh = Math.floor((H - 1) / G) + 1, T = [], B = [], R = [], N = [], U = [], ok = new Uint8Array(gw * gh);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      const x = this.x0 + (i * G + 0.5) * CELL, y = y0 + (j * G + 0.5) * CELL, on = P.land(x, y, o); let f = 0;
      if (on) { const c = P.tri, t = o.t * 3, l = lash(x > 0 ? 0 : 1, x, y); T.push(P.ids[c[t]], P.ids[c[t + 1]], P.ids[c[t + 2]]); B.push(...o.b); R.push(...o.p); N.push(...o.n); f = smooth(0.30, 0.42, o.n[2]) * smooth(0.0082, 0.0102, l); ok[j * gw + i] = f > 0 ? 1 : 0; } else { T.push(0, 0, 0); B.push(1, 0, 0); R.push(0, 0, 0); N.push(0, 0, 1); }
      U.push((i * G + 0.5) / W, (j * G + 0.5) / H); for (let b = 0; b < G; b++) for (let a = 0; a < G; a++) { const q = (j * G + b) * W + i * G + a; if (q < n && i * G + a < W) this.free[q] = f; }
    }
    const I = []; for (let j = 0; j + 1 < gh; j++) for (let i = 0; i + 1 < gw; i++) { const a = j * gw + i; if (ok[a] && ok[a + 1] && ok[a + gw] && ok[a + gw + 1]) I.push(a, a + 1, a + gw + 1, a, a + gw + 1, a + gw); }
    const g = this.geo = new THREE.BufferGeometry(); for (const [k, a, c] of [['position', R, 3], ['normal', N, 3], ['uv', U, 2], ['aTri', T, 3], ['aBar', B, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, c)); g.setIndex(I); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e3);
    this.draw(); this.kind('honing');
  }
  index(x, y) { const i = Math.floor((x - this.x0) / CELL), j = Math.floor((y - this.y0) / CELL); return i < 0 || j < 0 || i >= this.W || j >= this.H ? -1 : j * this.W + i; }
  /** Thickness at a place (m), without steps. */
  at(x, y) { const u = (x - this.x0) / CELL - 0.5, v = (y - this.y0) / CELL - 0.5, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= this.W - 1 || j >= this.H - 1) return 0; const a = u - i, b = v - j, q = j * this.W + i, h = this.h; return (h[q] * (1 - a) + h[q + 1] * a) * (1 - b) + (h[q + this.W] * (1 - a) + h[q + this.W + 1] * a) * b; }
  grow(x0, y0, x1, y1) { const m = 3, W = this.W, H = this.H, b = [Math.max(1, Math.floor((x0 - this.x0) / CELL) - m), Math.max(1, Math.floor((y0 - this.y0) / CELL) - m), Math.min(W - 2, Math.ceil((x1 - this.x0) / CELL) + m), Math.min(H - 2, Math.ceil((y1 - this.y0) / CELL) + m)], c = this.box; this.box = c ? [Math.min(b[0], c[0]), Math.min(b[1], c[1]), Math.max(b[2], c[2]), Math.max(b[3], c[3])] : b; this.dirty = true; }
  /** f(x, y): metres outside the shape of the brow (below 0: in it). Keeps the wax off the brow with a clean edge; null: free. */
  setGuide(f) { const { W, H } = this; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) this.guard[j * W + i] = f ? smooth(0.0001, 0.0007, f(this.x0 + (i + 0.5) * CELL, this.y0 + (j + 0.5) * CELL)) : 1; }

  /**
   * For a paste that is brushed into the brow: it stays where there are hairs, thicker on every hair, thin and uneven at the edge,
   * and it runs out where the hairs do. curves: per hair the points [x, y]; keep(x, y): 0..1, how much it may lie there at all.
   */
  setHairs(curves, keep) {
    const { W, H } = this, n = W * H, a = new Float32Array(n), b = new Float32Array(n), t = new Float32Array(n);
    const pass = (A, r) => { blur2(A, 1, W, W, H, r); blur2(A, W, H, 1, W, r); }, blur2 = (A, st, ln, d, m, r) => { for (let q = 0; q < m; q++) { let s = 0; const o = q * d; for (let i = 0; i <= r; i++) s += i < ln ? A[o + i * st] : 0; for (let i = 0; i < ln; i++) { t[o + i * st] = s / (2 * r + 1); const u = i + r + 1, v = i - r; s += (u < ln ? A[o + u * st] : 0) - (v >= 0 ? A[o + v * st] : 0); } } A.set(t); };
    for (const c of curves) for (let k = 0; k + 1 < c.length; k++) { const l = Math.ceil(Math.hypot(c[k + 1][0] - c[k][0], c[k + 1][1] - c[k][1]) / CELL * 1.5); for (let e = 0; e < l; e++) { const f = e / l, q = this.index(c[k][0] + (c[k + 1][0] - c[k][0]) * f, c[k][1] + (c[k + 1][1] - c[k][1]) * f); if (q >= 0) a[q] += 1; } }
    b.set(a); pass(a, 3); pass(a, 3); pass(a, 2); pass(b, 1); let top = []; for (let q = 0; q < n; q += 7) if (a[q] > 0.02) top.push(a[q]); top.sort((x, y) => x - y); const full = top[Math.floor(top.length * 0.62)] || 1, g = this.guard, h2 = (x, y) => Math.sin(x * 1.9 + Math.sin(y * 1.3) * 1.7) * Math.sin(y * 2.3 + Math.sin(x * 0.9) * 1.4);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const q = j * W + i, d = a[q] / full; if (d < 0.05) { g[q] = 0; continue; } const x = this.x0 + (i + 0.5) * CELL, y = this.y0 + (j + 0.5) * CELL, w = d + 0.12 * h2(x * 1100, y * 1300) + 0.09 * h2(x * 2900 + 3, y * 2700); g[q] = smooth(0.16, 0.62, w) * keep(x, y) * Math.min(1.25, 0.62 + 0.52 * Math.min(1.3, b[q] / Math.max(0.12, full * 1.1))); if (g[q] < 0.06) g[q] = 0; }
  }

  /** A round drop. Gives the volume that stayed (m3). */
  drop(x, y, r, high) { let v = 0; const { W } = this; for (let j = Math.floor((y - r - this.y0) / CELL); j <= (y + r - this.y0) / CELL; j++) for (let i = Math.floor((x - r - this.x0) / CELL); i <= (x + r - this.x0) / CELL; i++) { if (i < 1 || j < 1 || i >= W - 1 || j >= this.H - 1) continue; const q = j * W + i, d = Math.hypot(this.x0 + (i + 0.5) * CELL - x, this.y0 + (j + 0.5) * CELL - y) / r, f = d < 1 ? Math.sqrt(1 - d * d) * Math.min(1, (1 - d) * r / CELL / 1.5) * high * this.free[q] * this.guard[q] : 0; if (f > this.h[q]) { v += f - this.h[q]; this.h[q] = f; } if (f > 0) this.warm[q] = 1; } this.grow(x - r, y - r, x + r, y + r); return v * CELL * CELL; }
  /**
   * The blade goes from a to b ([x, y]). It leaves a layer `thick`, with small ridges at its ends and streaks along the way; what is
   * more than that it takes along. load: what lies on it (m3). Gives the new load.
   */
  spread(a, b, { wide = 0.0085, thick = 0.0005, load = 1e-7, seed = 0 }) {
    let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy); if (l < 1e-6) return load; dx /= l; dy /= l; const R = wide / 2, { W, H, h } = this, x0 = Math.min(a[0], b[0]) - R, x1 = Math.max(a[0], b[0]) + R, y0 = Math.min(a[1], b[1]) - R, y1 = Math.max(a[1], b[1]) + R; let vol = load / (CELL * CELL); const full = clamp(load / 1.6e-8);
    for (let j = Math.max(1, Math.floor((y0 - this.y0) / CELL)); j <= Math.min(H - 2, (y1 - this.y0) / CELL); j++) for (let i = Math.max(1, Math.floor((x0 - this.x0) / CELL)); i <= Math.min(W - 2, (x1 - this.x0) / CELL); i++) {
      const px = this.x0 + (i + 0.5) * CELL - a[0], py = this.y0 + (j + 0.5) * CELL - a[1], s = px * dx + py * dy, u = (px * dy - py * dx) / R; if (s < -CELL * 1.5 || s > l + CELL * 0.5 || Math.abs(u) >= 1) continue; const q = j * W + i, k = this.free[q] * this.guard[q] * clamp((1 - Math.abs(u)) * R / CELL / 1.6); if (k <= 0) continue;
      const streak = 1 + 0.20 * Math.sin(u * 19 + seed) + 0.13 * Math.sin(u * 41 + seed * 2.7) + 0.07 * Math.sin(u * 83 + s * 900 + seed), edge = Math.pow(1 - Math.pow(Math.abs(u), 5), 0.5), ridge = 0.45 * Math.exp(-(((Math.abs(u) - 0.86) / 0.07) ** 2)), c = thick * (edge * streak + ridge) * k, d = c * full - h[q];
      if (d > 0) { const g = Math.min(d, Math.max(0, vol)); h[q] += g; vol -= g; if (g > 0) this.warm[q] = 1; } else if (h[q] > c) { const g = (h[q] - c) * 0.9 * this.warm[q]; h[q] -= g; vol += g; this.warm[q] = Math.max(this.warm[q], 0.8); }
    }
    this.grow(x0, y0, x1, y1); return Math.max(0, vol * CELL * CELL);
  }
  /** The blade is lifted: the end it leaves is round, not cut off straight. at: where, way: [dx, dy] it was going. */
  lift(at, way, wide) { const R = wide / 2, l = Math.hypot(way[0], way[1]) || 1, dx = way[0] / l, dy = way[1] / l, { W, H, h } = this; for (let j = Math.max(1, Math.floor((at[1] - R * 1.5 - this.y0) / CELL)); j <= Math.min(H - 2, (at[1] + R * 1.5 - this.y0) / CELL); j++) for (let i = Math.max(1, Math.floor((at[0] - R * 1.5 - this.x0) / CELL)); i <= Math.min(W - 2, (at[0] + R * 1.5 - this.x0) / CELL); i++) { const x = this.x0 + (i + 0.5) * CELL - at[0], y = this.y0 + (j + 0.5) * CELL - at[1], s = x * dx + y * dy, u = (x * dy - y * dx) / R, q = j * W + i; if (!h[q] || s < -R || s > CELL * 2 || Math.abs(u) > 1.02) continue; const end = -R * 0.85 * (1 - Math.sqrt(Math.max(0, 1 - u * u))) + R * 0.05 * Math.sin(u * 7 + at[0] * 9000); h[q] *= smooth(CELL, -CELL * 2.5, s - end); if (h[q] < 8e-6) h[q] = 0; } this.dirty = true; }
  /** A dab of something as thin as water colour, uneven and without an edge; it never gets thicker than `high`. */
  film(x, y, r, high, seed = 0, k = 0.6) { const { W, h } = this; for (let j = Math.max(1, Math.floor((y - r - this.y0) / CELL)); j <= Math.min(this.H - 2, (y + r - this.y0) / CELL); j++) for (let i = Math.max(1, Math.floor((x - r - this.x0) / CELL)); i <= Math.min(W - 2, (x + r - this.x0) / CELL); i++) { const q = j * W + i, X = this.x0 + (i + 0.5) * CELL, Y = this.y0 + (j + 0.5) * CELL, d = ((X - x) ** 2 + (Y - y) ** 2) / (r * r); if (d >= 1 || this.free[q] <= 0) continue; const n = 0.62 + 0.38 * Math.sin(X * 3100 + Math.sin(Y * 2300 + seed) * 1.7) * Math.sin(Y * 3700 + Math.sin(X * 1900) * 1.4 + seed), t = high * n * (1 - d) * this.free[q]; if (h[q] < t) h[q] += (t - h[q]) * k; } this.grow(x - r, y - r, x + r, y + r); }
  /** A thin thread that falls down on it or on the skin. */
  line(a, b, r) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / CELL) + 1; for (let k = 0; k <= n; k++) this.drop(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, r, r * 0.8); }
  /** Levels out: a thick liquid that is slowed down by the skin it lies on. Its edge stays round and in its place. */
  flow(dt) {
    if (!this.box || !this.alive) return; const { W, h, next, warm, free, guard } = this, [i0, j0, i1, j1] = this.box, K = 0.42 * dt / (CELL * CELL), N = [-1, 1, -W, W]; let most = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const q = j * W + i, a = h[q], w = warm[q]; let s = 0; for (let k = 0; k < 4; k++) { const e = q + N[k], b = h[e]; if (a === 0 && b === 0) continue; const m = (a + b) * 0.5; if (free[q] * free[e] <= 0) continue; s += Math.min(0.2, K * m * m * Math.max(w, warm[e])) * Math.min(1, guard[q], guard[e]) * (a === 0 || b === 0 ? 0.45 : 1) * (b - a); }
      next[q] = Math.max(0, a + s); if (s > 0 && !w) warm[q] = 0.5; most = Math.max(most, Math.abs(s));
    }
    const cool = Math.exp(-dt / 4.5); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = j * W + i; h[q] = next[q] < 2e-6 ? 0 : next[q]; warm[q] *= cool; } this.dirty = true; if (most < 2e-9) this.alive = false;
  }
  upload() { if (!this.dirty) return; this.dirty = false; const { h, half, W } = this, f = THREE.DataUtils.toHalfFloat, [i0, j0, i1, j1] = this.box || [0, 0, W - 1, this.H - 1]; let v = 0, r = 0; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = j * W + i, a = h[q]; v += a; if (i < W / 2) r += a; half[q] = a > 0 ? f(a * 1000) : 0; } this.volume = v * CELL * CELL; this.vol = [(v - r) * CELL * CELL, r * CELL * CELL]; this.tex.needsUpdate = true; this.group.visible = v > 0; }   // in millimetres: half floats are finest there
  update(dt) { if (this.stirred) { this.alive = true; this.stirred = false; } this.flow(Math.min(dt, 0.034)); this.upload(); this.U.uSunRest.value.copy(this.S.look.lighting.keyDirection).transformDirection((this._m ??= new THREE.Matrix4()).copy(this.S.patch.head).invert()); }
  /** Takes off round (x, y) with radius r: share k of what is thinner than `most`. Gives what went (m3). */
  wipe(x, y, r, k, most = 1) { let v = 0; const { W } = this; for (let j = Math.max(1, Math.floor((y - r - this.y0) / CELL)); j <= Math.min(this.H - 2, (y + r - this.y0) / CELL); j++) for (let i = Math.max(1, Math.floor((x - r - this.x0) / CELL)); i <= Math.min(W - 2, (x + r - this.x0) / CELL); i++) { const q = j * W + i, a = this.h[q]; if (!a || a > most) continue; const d = Math.hypot(this.x0 + (i + 0.5) * CELL - x, this.y0 + (j + 0.5) * CELL - y) / r; if (d > 1) continue; const b = a * Math.exp(-k * (1 - d * d)); this.h[q] = b < 8e-6 ? 0 : b; v += a - this.h[q]; } if (v) this.dirty = true; return v * CELL * CELL; }
  /** Pressed flat a little, round a place. */
  squash(x, y, k) { const i = Math.round((x - this.x0) / CELL - 0.5), j = Math.round((y - this.y0) / CELL - 0.5); for (let b = -1; b <= 2; b++) for (let a = -1; a <= 1; a++) { const q = (j + b) * this.W + i + a; if (this.h[q] > 0) this.h[q] *= 1 - (1 - k) * 0.75; } this.dirty = true; }
  stir() { this.stirred = true; }

  /** The patch of wax that hangs together with the place (x, y): { x, y, ax, ay (its long way), long, wide, n } or null. */
  patchAt(x, y, reach = 0.034) {
    const { W, H, h } = this; let start = -1; for (let r = 0; r < 16 && start < 0; r += 2) for (let a = 0; a < 6.28; a += 0.5) { const q = this.index(x + r * CELL * Math.cos(a), y + r * CELL * Math.sin(a)); if (q >= 0 && h[q] > 6e-5) { start = q; break; } } if (start < 0) return null;
    const seen = this._seen ??= new Uint8Array(W * H); seen.fill(0); const st = [start], X = []; seen[start] = 1; while (st.length) { const q = st.pop(), i = q % W, j = q / W | 0, px = this.x0 + (i + 0.5) * CELL, py = this.y0 + (j + 0.5) * CELL; if (Math.hypot(px - x, py - y) > reach) continue; X.push(px, py); for (const e of [q - 1, q + 1, q - W, q + W, q - 2, q + 2, q - 2 * W, q + 2 * W]) if (e >= 0 && e < W * H && !seen[e] && h[e] > 6e-5) { seen[e] = 1; st.push(e); } }
    const n = X.length / 2; if (n < 60) return null; let mx = 0, my = 0, xx = 0, xy = 0, yy = 0; for (let k = 0; k < n; k++) { mx += X[k * 2]; my += X[k * 2 + 1]; } mx /= n; my /= n; for (let k = 0; k < n; k++) { const a = X[k * 2] - mx, b = X[k * 2 + 1] - my; xx += a * a; xy += a * b; yy += b * b; } const t = 0.5 * Math.atan2(2 * xy, xx - yy); let ax = Math.cos(t), ay = Math.sin(t); if (Math.abs(ax) < 0.5) { ax = 1; ay = 0; }
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (let k = 0; k < n; k++) { const a = X[k * 2] - mx, b = X[k * 2 + 1] - my, s = a * ax + b * ay, w = -a * ay + b * ax; if (s < a0) a0 = s; if (s > a1) a1 = s; if (w < b0) b0 = w; if (w > b1) b1 = w; } const sm = (a0 + a1) / 2, wm = (b0 + b1) / 2; return { x: mx + ax * sm - ay * wm, y: my + ay * sm + ax * wm, ax, ay, long: a1 - a0, wide: b1 - b0, n };
  }
  /** Everything off on one side (the last crumbs, under the cotton pad). */
  clearSide(s) { const { W, H, h } = this; for (let j = 0; j < H; j++) h.fill(0, j * W + (s ? 0 : W / 2), j * W + (s ? W / 2 : W)); this.dirty = true; }
  clear() { this.h.fill(0); this.warm.fill(0); this.half.fill(0); this.box = null; this.dirty = true; this.upload(); }
  kind(k, own = null) { const K = { rough: 0.16, coat: 1, ...(KINDS[k] || KINDS.honing), ...own }; this.gloss.roughness = K.rough; this.gloss.clearcoat = Math.max(0.01, K.coat); this.type = KINDS[k] ? k : 'honing'; this.U.uDim.value.set(...K.dim); this.U.uBody.value.setRGB(...K.body); this.U.uCloud.value = K.cloud; this.U.uLift.value = K.lift || 0; }

  // ---- the picture: first what the wax takes from the light that comes back from the skin, then its own body and its gloss
  draw() {
    const U = this.U = { ...this.S.ground.U, tWax: { value: this.tex }, uWaxSize: { value: new THREE.Vector2(this.W, this.H) }, uDim: { value: new THREE.Vector3() }, uBody: { value: new THREE.Color() }, uCloud: { value: 300 }, uLift: { value: 0 }, uSunRest: { value: new THREE.Vector3(0, 1, 0) } };
    const VERT = `${GROUND}
attribute vec3 aTri, aBar; uniform sampler2D tWax; varying vec2 vW; varying vec3 vWN, vWP; vec3 wN, wP;
void waxPlace() { wP = skinAt( tShapeP, aTri.x ) * aBar.x + skinAt( tShapeP, aTri.y ) * aBar.y + skinAt( tShapeP, aTri.z ) * aBar.z; wN = normalize( skinAt( tShapeN, aTri.x ) * aBar.x + skinAt( tShapeN, aTri.y ) * aBar.y + skinAt( tShapeN, aTri.z ) * aBar.z ); wP += pushed( position, wN ) + wN * textureLod( tWax, uv, 0.0 ).r * 0.001; vW = uv; vWN = normal; vWP = position; }
`, FRAG = `uniform sampler2D tWax; uniform vec2 uWaxSize; uniform vec3 uDim, uBody; uniform float uCloud; varying vec2 vW; varying vec3 vWN, vWP;
// thickness in mm and its slope, smooth in every direction (cubic B-spline)
vec4 bw( float f ) { float g = 1.0 - f; return vec4( g * g * g, 4.0 - 6.0 * f * f + 3.0 * f * f * f, 1.0 + 3.0 * f + 3.0 * f * f - 3.0 * f * f * f, f * f * f ) / 6.0; }
vec4 bd( float f ) { float g = 1.0 - f; return vec4( - g * g, - 4.0 * f + 3.0 * f * f, 1.0 + 2.0 * f - 3.0 * f * f, f * f ) / 2.0; }
vec3 waxAt( vec2 uv ) {
	vec2 p = uv * uWaxSize - 0.5, i = floor( p ), f = p - i; vec4 wx = bw( f.x ), wy = bw( f.y ), dx = bd( f.x ), dy = bd( f.y ); vec3 s = vec3( 0.0 ); ivec2 q = ivec2( i ), top = ivec2( uWaxSize ) - 1;
	for ( int b = 0; b < 4; b ++ ) for ( int a = 0; a < 4; a ++ ) { float h = texelFetch( tWax, clamp( q + ivec2( a - 1, b - 1 ), ivec2( 0 ), top ), 0 ).r; s += h * vec3( wx[ a ] * wy[ b ], dx[ a ] * wy[ b ], wx[ a ] * dy[ b ] ); }
	return vec3( s.x, s.yz / ${(CELL * 1000).toFixed(3)} );
}
float wh( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
// small bubbles that stayed in it: x = dark ring, y = bright side
vec2 bubbles( vec2 mm, float h ) {
	vec2 r = vec2( 0.0 ); for ( int k = 0; k < 2; k ++ ) { float s = k == 0 ? 0.9 : 1.7; vec2 g = mm * s + float( k ) * 17.3 + 200.0, c = floor( g ), o = vec2( wh( c ), wh( c + 7.7 ) ) * 0.6 + 0.2, d = ( g - c - o ) / s; float z = wh( c + 3.1 ), R = mix( 0.045, 0.11, z * z ), l = length( d ) / R, on = step( 0.80, wh( c + 11.9 ) ) * smoothstep( R * 1.2, R * 2.6, h );
		r.x += on * smoothstep( 0.55, 0.95, l ) * smoothstep( 1.12, 0.98, l ); r.y += on * smoothstep( 0.42, 0.1, length( d / R - vec2( 0.38, 0.42 ) ) ); } return r;
}
`;
    this.vert = VERT; const absorb = new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, toneMapped: false,
      vertexShader: `${VERT} varying float vSee; uniform float uLift; void main() { waxPlace(); vec4 mv = modelViewMatrix * vec4( wP, 1.0 ); vSee = dot( normalize( - mv.xyz ), normalize( normalMatrix * wN ) ); mv.z += 0.00005 + uLift; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `${FRAG} uniform vec3 uSunRest; varying float vSee;
void main() {
	vec3 w = waxAt( vW ); vec2 sun = uSunRest.xy / max( 0.5, uSunRest.z ) * 0.0011 / vec2( ${(this.W * CELL).toFixed(5)}, ${(this.H * CELL).toFixed(5)} );
	float shade = max( 0.0, textureLod( tWax, vW + sun * 0.45, 0.0 ).r * 0.6 + textureLod( tWax, vW + sun, 0.0 ).r * 0.4 - w.x ) * 0.55, far = w.x / max( 0.42, vSee ); if ( w.x < 0.004 && shade < 0.004 ) discard;
	vec2 b = bubbles( vWP.xy * 1000.0, w.x ); vec3 T = exp( - uDim * 0.001 * far ) * ( 1.0 - 0.35 * b.x ) * ( 1.0 - 0.24 * smoothstep( 0.0, 0.10, w.x ) * smoothstep( 0.22, 0.06, w.x ) );
	gl_FragColor = vec4( T * mix( vec3( 1.0 ), vec3( 0.62, 0.45, 0.36 ), clamp( shade, 0.0, 0.8 ) ), 1.0 );
}` });
    const gloss = this.gloss = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.045, ior: 1.48, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, envMapIntensity: 1.15 });
    gloss.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('void main() {', () => VERT + 'uniform float uLift;\nvoid main() {\n\twaxPlace();').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = wN;').replace('#include <begin_vertex>', 'vec3 transformed = wP;').replace('#include <project_vertex>', '#include <project_vertex>\n\t{ vec4 q = projectionMatrix * ( mvPosition + vec4( 0.0, 0.0, 0.00006 + uLift, 0.0 ) ); gl_Position.z = q.z / q.w * gl_Position.w; }');
      s.fragmentShader = s.fragmentShader.replace('void main() {', () => FRAG + 'uniform mat3 uPushTurn; uniform mat3 normalMatrix;\nvoid main() {\n\tvec3 wax = waxAt( vW ); if ( wax.x < 0.005 ) discard; float edgeA = smoothstep( 0.005, 0.030, wax.x ); vec2 bub = bubbles( vWP.xy * 1000.0, wax.x );')
        .replace('#include <map_fragment>', 'diffuseColor.rgb = uBody; diffuseColor.a = ( 1.0 - exp( - wax.x * 0.001 * uCloud ) ) * edgeA;')
        .replace('#include <normal_fragment_begin>', `float faceDirection = 1.0; vec3 n0 = normalize( vWN ), tx = vec3( 1.0, 0.0, - n0.x / max( 0.3, n0.z ) ), ty = vec3( 0.0, 1.0, - n0.y / max( 0.3, n0.z ) );
	vec2 sl = wax.yz * min( 1.0, 1.5 / max( 1e-3, length( wax.yz ) ) ); vec3 dn = normalize( cross( tx + n0 * sl.x, ty + n0 * sl.y ) ), turnN = normalize( normalMatrix * uPushTurn * dn ), stillN = normalize( normalMatrix * uPushTurn * n0 ), normal = normalize( normalize( vNormal ) + ( turnN - stillN ) ), nonPerturbedNormal = normalize( vNormal );`)
        .replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal = normal;')
        .replace('#include <opaque_fragment>', '{ vec3 body = totalDiffuse * diffuseColor.a, shine = outgoingLight - totalDiffuse * ( 1.0 - material.clearcoat * Fcc ); gl_FragColor = vec4( body + max( vec3( 0.0 ), shine ) * edgeA + uBody * bub.y * 0.35, diffuseColor.a ); }');
    }; gloss.customProgramCacheKey = () => 'brow-wax';
    this.group = new THREE.Group(); this.group.name = 'brow_wax'; this.group.visible = false; const mk = (m, o) => { const x = new THREE.Mesh(this.geo, m); x.frustumCulled = false; x.renderOrder = o; x.raycast = () => {}; this.group.add(x); return x; }; mk(absorb, 5.2); mk(gloss, 5.4).receiveShadow = true; this.S.mesh.add(this.group);
  }
  save() { const o = [], h = this.h; for (let q = 0; q < h.length; q++) if (h[q] > 0) { let e = q; while (e < h.length && h[e] > 0) e++; o.push(q, e - q); for (let k = q; k < e; k++) o.push(Math.round(h[k] * 1e6)); q = e; } return { kind: this.type, h: Float32Array.from(o) }; }
  load(d) { this.clear(); if (!d) return; this.kind(d.kind); if (!d.h.length) return; for (let k = 0; k < d.h.length;) { const q = d.h[k++], n = d.h[k++]; for (let e = 0; e < n; e++) this.h[q + e] = d.h[k++] * 1e-6; } this.box = [1, 1, this.W - 2, this.H - 2]; this.dirty = true; this.upload(); }
  dispose() { this.group.removeFromParent(); for (const m of this.group.children) m.material.dispose(); this.geo.dispose(); this.tex.dispose(); }
}

/** Threads that hang between the spatula and the wax: they get longer and thinner, sag, and break. */
export class Threads {
  constructor(parent, n = 6) {
    this.R = 26; this.Q = 7; const g = new THREE.BufferGeometry(), nv = n * this.R * this.Q, I = []; for (let t = 0; t < n; t++) for (let i = 0; i + 1 < this.R; i++) for (let k = 0; k < this.Q; k++) { const o = t * this.R * this.Q, a = o + i * this.Q + k, b = o + i * this.Q + (k + 1) % this.Q; I.push(a, b, b + this.Q, a, b + this.Q, a + this.Q); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nv * 3), 3)); g.setIndex(I); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e3); this.mat = new THREE.MeshPhysicalMaterial({ color: '#d98a2a', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.86, envMapIntensity: 1.2 });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false; parent.add(this.mesh); this.list = Array.from({ length: n }, () => null);
  }
  /** a: on the skin, in head space; off: how far beside the tip it hangs. vol: how much wax is in it, far: how long it gets. */
  start(a, off, vol, far) { const k = this.list.findIndex(x => !x); if (k >= 0) this.list[k] = { a: a.clone(), off: off.clone(), b: a.clone(), vol, far, t: 0, broken: 0 }; }
  /** tip: the end of the spatula in head space, or null when it is gone. fell(thread) when one breaks. */
  step(dt, tip, gravity, fell) {
    let any = false; const P = this.mesh.geometry.attributes.position, N = this.mesh.geometry.attributes.normal, { R, Q } = this, v = new THREE.Vector3(), t = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3(), g = gravity.clone().normalize(), at = (s, sag, x, p) => p.copy(s.a).lerp(s.b, x).addScaledVector(g, sag * 4 * x * (1 - x));
    this.list.forEach((s, q) => {
      const o = q * R * Q; if (s) { s.t += dt; if (!s.broken && tip) s.b.copy(tip).add(s.off); if (!s.broken && (s.a.distanceTo(s.b) > s.far || s.t > 1.6 || !tip)) { s.broken = 1e-3; s.cut = 0.35 + 0.3 * Math.random(); fell?.(s); } else if (s.broken) { s.broken += dt / 0.13; if (s.broken >= 1) s = this.list[q] = null; } } if (!s) { for (let i = 0; i < R * Q; i++) P.setXYZ(o + i, 0, 0, 0); return; }
      any = true; const L = s.a.distanceTo(s.b), mid = Math.max(0.000012, Math.sqrt(s.vol / Math.max(L, 0.002) / 3.14) * 0.62), sag = Math.min(0.004, 0.16 * L * Math.min(1, s.t * 1.5)), e = s.broken;
      for (let i = 0; i < R; i++) {
        let f = i / (R - 1), r = mid * (1 + 3.4 * Math.exp(-f * 16) + 2.6 * Math.exp(-(1 - f) * 16)) * (1 + 0.10 * Math.sin(f * 31 + q)); if (e) { const low = f < s.cut, c = low ? s.cut * (1 - e) : 1 - (1 - s.cut) * (1 - e); f = low ? f / s.cut * c : c + (f - s.cut) / (1 - s.cut) * (1 - c); r *= smooth(0, 0.3, (low ? (c - f) / Math.max(1e-3, c) : (f - c) / Math.max(1e-3, 1 - c)) + 0.05) * (1 + e); }
        at(s, sag, f, v); at(s, sag, f + 0.01, t).sub(v).normalize(); u.set(0.3, 0.2, 1).cross(t).normalize(); w.crossVectors(t, u); for (let k = 0; k < Q; k++) { const a = k / Q * 6.2832, c = Math.cos(a), d = Math.sin(a), nx = u.x * c + w.x * d, ny = u.y * c + w.y * d, nz = u.z * c + w.z * d; P.setXYZ(o + i * Q + k, v.x + nx * r, v.y + ny * r, v.z + nz * r); N.setXYZ(o + i * Q + k, nx, ny, nz); }
      }
    }); this.mesh.visible = any; if (any) { P.needsUpdate = N.needsUpdate = true; }
  }
  clear() { this.list.fill(null); this.mesh.visible = false; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mat.dispose(); }
}
