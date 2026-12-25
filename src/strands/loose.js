import * as THREE from 'three';
import { HairSet, resample } from './store.js';
import { HairDraw } from './render.js';

/*
 * Hairs that are no longer in her skin: between the tweezers, on their way down, or lying there until somebody wipes them off.
 * All in head space; hang `mesh` in ctx.onHead.
 */
const K = 8, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** The curve of hair i of a set, now, on the resting face: K points [x, y, z], from its root; only the part from `a` to `b` (0..1 of what grew). */
export function curveOf(S, i, a = 0, b = 1) { const F = S.frame, o = i * 9, r = i * 3, C = []; for (let k = 0; k < S.K; k++) { const e = (i * S.K + k) * 4, x = S.now[e], y = S.now[e + 1], z = S.now[e + 2]; C.push([0, 1, 2].map(c => S.root[r + c] + F[o + c] * x + F[o + 3 + c] * y + F[o + 6 + c] * z)); } if (a <= 0 && b >= 1) return resample(C, K); const at = f => { f *= C.length - 1; const n = Math.min(C.length - 2, Math.floor(f)), u = f - n; return C[n].map((v, c) => v + (C[n + 1][c] - v) * u); }; return resample(Array.from({ length: K }, (_, k) => at(a + (b - a) * k / (K - 1))), K); }

export class Loose {
  constructor(strands, max = 256) { this.S = strands; this.set = new HairSet(K, max); this.list = []; this.empty = []; this.draw = new HairDraw(this.set, {}, { loose: true, weight: 1.65, order: 7, shine: 0.45, tone: 0.62, name: 'loose_hairs' }); this.mesh = new THREE.Group(); this.mesh.add(this.draw.group); this._o = { b: [0, 0, 0], p: [0, 0, 0], n: [0, 0, 1] }; }
  /** A hair in the hand; o: { half, col, rnd }. */
  take(pts, o) { let i = this.empty.pop(); if (i === undefined) i = this.set.add({ len: 0.004, half: 2e-5, col: [0, 0, 0] }); if (i < 0) { const old = this.list.find(h => h.how === 'lie') || this.list[0]; this.remove(old); i = this.empty.pop(); } const h = { i, pts, how: 'held', v: V(), t: 0, rnd: o.rnd ?? 0.5 }; Object.assign(this.set, {}); this.set.half[i] = o.half; this.set.col.set(o.col, i * 3); this.set.rnd[i] = h.rnd; this.set.len[i] = pts.reduce((l, p, k) => l + (k ? Math.hypot(...p.map((v, c) => v - pts[k - 1][c])) : 0), 0); this.set.seen[i] = o.seen ?? 1; this.set.alive[i] = 1; this.list.push(h); this.shape(h); return h; }
  shape(h) { h.pts.forEach((p, k) => this.set.now.set([p[0], p[1], p[2], 0], (h.i * K + k) * 4)); this.set.put(h.i, null); }
  remove(h) { this.set.alive[h.i] = 0; this.set.put(h.i, null); this.empty.push(h.i); this.list.splice(this.list.indexOf(h), 1); }
  drop(h, v = null) { h.how = 'fall'; h.t = 0; if (v) h.v.copy(v); }
  /** g: which way is down in head space. A hair weighs nothing: it floats down, and stays where it first touches her. */
  step(dt, g) {
    for (const h of [...this.list]) { if (h.how !== 'fall' && h.how !== 'gone') continue; h.t += dt; if (h.how === 'gone') { this.set.seen[h.i] = Math.max(0, 1 - h.t / 0.25); this.set.put(h.i, null); if (h.t > 0.25) this.remove(h); continue; }
      const G = g.clone().normalize().multiplyScalar(0.10).add(V(0.012 * Math.sin(h.t * 17 + h.rnd * 40), 0, -0.055)); h.v.lerp(G, 1 - Math.exp(-dt / 0.07)); let down = 0, off = 0; const o = this._o; h.pts.forEach((p, k) => { const turn = 0.0018 * Math.sin(h.t * 13 + h.rnd * 30) * (k / (K - 1) - 0.5); for (let c = 0; c < 3; c++) p[c] += h.v.getComponent(c) * dt + (c === 1 ? turn * dt * 20 : 0); if (this.S.patch.land(p[0], p[1], o)) { const z = o.p[2] + 0.00006 / Math.max(0.3, o.n[2]); if (p[2] <= z) { p[2] = z; down++; } } else off++; });
      this.shape(h); if (down >= K - 1) { h.how = 'lie'; if (this.spot && !this.spot(h.pts[4][0], h.pts[4][1])) { h.how = 'gone'; h.t = 0; } } else if (off > 4 || h.t > 1.6) { h.how = 'gone'; h.t = 0; } }
    this.draw.update(this.mesh, this.S.C.eyes.eyes, this.S.look.lighting.keyDirection, [0, 0]);
  }
  /** Takes away what lies within r of rest point p; says how many. */
  wipe(p, r) { let n = 0; for (const h of [...this.list]) if (h.how === 'lie' && Math.hypot(h.pts[4][0] - p.x, h.pts[4][1] - p.y) < r) { h.how = 'gone'; h.t = 0.1; n++; } return n; }
  get lying() { return this.list.reduce((n, h) => n + (h.how === 'lie' || h.how === 'fall'), 0); }
  save() { const o = []; for (const h of this.list) if (h.how === 'lie' || h.how === 'fall') o.push(this.set.half[h.i], ...this.set.col.subarray(h.i * 3, h.i * 3 + 3), h.rnd, ...h.pts.flat()); return Float32Array.from(o); }
  load(A) { for (const h of [...this.list]) this.remove(h); const m = 5 + K * 3; for (let k = 0; A && k + m <= A.length; k += m) { const p = []; for (let q = 0; q < K; q++) p.push([A[k + 5 + q * 3], A[k + 6 + q * 3], A[k + 7 + q * 3]]); this.take(p, { half: A[k], col: [A[k + 1], A[k + 2], A[k + 3]], rnd: A[k + 4] }).how = 'lie'; } }
  dispose() { this.mesh.removeFromParent(); this.draw.dispose(); this.set.dispose(); }
}
