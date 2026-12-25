import * as THREE from 'three';
import { FacePatch } from './patch.js';
import { HairSet, KIND, rng, normal, resample } from './store.js';
import { HairDraw } from './render.js';
import { Ground } from './ground.js';
import { Lay } from './lay.js';
import { Ink } from './ink.js';

/*
 * Brows and lashes as single hairs. They take the place of the strips in client.glb, begin with exactly the same shape,
 * and stay on her face in every part of the game:
 *
 *   const s = await strandsOf(look);            // the same object every time for this client; hides the delivered strips
 *   s.brows, s.lashes                           // sets of hairs (store.js), s.patch = the skin round her eyes (patch.js)
 *   s.untidy(seed)                              // the hairs that grew where they should not
 *   const d = s.snapshot(); s.restore(d)        // plain data
 */
const all = new WeakMap();
export async function strandsOf(look) { const key = look.client; if (!all.has(key)) all.set(key, new Strands(look)); return all.get(key); }

const KB = 8, KL = 12, FIELDS = ['alive', 'seen', 'gloss', 'fat', 'left', 'pore', 'bump', 'half', 'shade', 'ang', 'rise', 'fix'];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** The delivered strips, hair by hair: { C: centre line, half: thickest, col } in the space of the mesh; `also`: names of face shapes to read as well, as a second line D. */
function read(mesh, also = null, full = null) {
  const extra = also?.map(n => full?.morphAttributes.position?.[mesh.morphTargetDictionary?.[n]]).filter(Boolean) || [];
  const g = mesh?.geometry, P = g?.attributes.position, A = g?.attributes.aHair, Cc = g?.attributes.color, m = [].concat(mesh?.material)[0]; if (!P || !A) return []; const out = [], c0 = m.color;
  for (let k = 0, n = P.count / 2; k < n;) { const C = [], D = [], w = []; let q = k, col = [0, 0, 0]; for (;;) { C.push([P.getX(q * 2), P.getY(q * 2), P.getZ(q * 2)]); if (extra.length) D.push([0, 1, 2].map(c => C.at(-1)[c] + extra.reduce((v, M) => v + M.getComponent(q * 2, c), 0))); w.push(A.getY(q * 2)); if (Cc) for (let c = 0; c < 3; c++) col[c] += Cc.getComponent(q * 2, c); if (!(A.getW(q * 2) > 0.5)) break; q++; }
    if (C.length > 2) out.push({ C, D: D.length ? D : C, half: Math.max(...w), col: Cc ? col.map((v, c) => v / C.length * c0.getComponent?.(c) || v / C.length * [c0.r, c0.g, c0.b][c]) : [c0.r, c0.g, c0.b] }); k = q + 1; }
  return out;
}

export class Strands {
  constructor(look) {
    this.look = look; const C = this.C = look._.C, mesh = this.mesh = C.skinMesh; this.patch = new FacePatch(look); this.old = [...C.meshes(C.parts.brows), ...C.meshes(C.parts.lashes)];
    const B = C.meshes(C.parts.brows)[0], L = C.meshes(C.parts.lashes)[0]; this.brows = new HairSet(KB, 4096); this.lashes = new HairSet(KL, 2048, 3); this.readBrows(read(B)); this.main = this.brows.n; this.readLashes(read(L, ['eyeBlinkLeft', 'eyeBlinkRight'], C.deform.find(d => d.mesh === L)?.points.geometry || L?.geometry));
    this.ok = this.brows.n > 50 && this.lashes.n > 20 && !!C.skin?.deform; if (!this.ok) { console.warn('strands: the brows and lashes in the file are not built as expected; the delivered ones stay'); return; }
    this.lash0 = this.lashes.n; this.added = []; this.parent = new Int32Array(this.lashes.max).fill(-1); this.swing = new Float32Array(this.lashes.max); this.swingV = new Float32Array(this.lashes.max); this.pull = new Float32Array(this.lashes.max); this.based = new Map(); this.roll = new Float32Array(this.lashes.max); this.moving = new Set(); this.arch(); this.style = 0; this.lay = new Lay(this); this.down(); this.ground = new Ground(C); const D = this.ground.U; this.drawB = new HairDraw(this.brows, D, { weight: 1.65, order: 4, shine: 0.42, tone: 0.60, name: 'strands_brows' }); this.drawL = new HairDraw(this.lashes, D, { weight: 1.9, order: 5, lash: true, shine: 0.30, tone: 0.6, name: 'strands_lashes' });
    for (const d of [this.drawB, this.drawL]) mesh.add(d.group); this.brows.putAll(this.patch); this.lashes.putAll(this.patch); for (const h of [this.brows, this.lashes]) h.born = this.birth(h);
    // her own strips leave the picture, and the work of moving them too; ours joins the once-a-frame list of the look, photo included
    this.kept = C.deform.filter(d => this.old.includes(d.mesh)); for (const d of this.kept) C.deform.splice(C.deform.indexOf(d), 1); for (const o of this.old) o.visible = false; this.tick = { update: () => this.update() }; C.deform.push(this.tick);
  }
  update() { const sun = this.look.lighting.keyDirection, D = this.mesh.morphTargetDictionary, F = this.mesh.morphTargetInfluences, shut = this.shut = [F[D.eyeBlinkLeft] || 0, F[D.eyeBlinkRight] || 0]; this.ground.link(); for (const d of [this.drawB, this.drawL]) d.update(this.mesh, this.C.eyes.eyes, sun, shut); }

  // ---- frames, the same as in render.js
  /** Follicle frame on the resting face: root p and axes t, b, n as rows, from the smooth normal and the first side of the triangle. */
  frameAt(t, b) { const P = this.patch, p = [0, 0, 0], n = [0, 0, 0]; P.at(t, b, p, n, true); const a = P.tri[t * 3] * 3, c = P.tri[t * 3 + 1] * 3, e = [0, 1, 2].map(k => P.rest[c + k] - P.rest[a + k]); return { p, f: axes(e, n) }; }
  local(p, f, x) { const d = [x[0] - p[0], x[1] - p[1], x[2] - p[2]]; return [0, 3, 6].map(o => d[0] * f[o] + d[1] * f[o + 1] + d[2] * f[o + 2]); }

  readBrows(list) {
    const P = this.patch, S = this.brows, r = rng(77), o = { b: [0, 0, 0], p: [0, 0, 0], n: [0, 0, 0] };
    for (const h of list) {
      const near = P.nearest(...h.C[0]); if (!near) continue; const { p, f } = this.frameAt(near.t, near.b), pts = resample(h.C, KB), now = [];
      pts.forEach(q => { const l = this.local(p, f, q), on = P.land(q[0], q[1], o); now.push(...l, on ? Math.max(0, (q[0] - o.p[0]) * o.n[0] + (q[1] - o.p[1]) * o.n[1] + (q[2] - o.p[2]) * o.n[2]) : 0); });
      S.add({ t: near.t, b: near.b, root: p, frame: f, home: now, now, kind: KIND.brow, side: p[0] > 0 ? 0 : 1, len: pts.length_, rnd: r(), ...vary(h, r) });
    }
  }

  readLashes(list) {
    const P = this.patch, S = this.lashes, r = rng(78), rows = { upper0: [], lower0: [], upper1: [], lower1: [] };
    for (const h of list) { const near = P.nearest(...h.C[0]); if (!near) continue; const s = h.C[0][0] > 0 ? 0 : 1, up = h.C[h.C.length - 1][1] > h.C[0][1]; const p = [0, 0, 0], ps = [0, 0, 0]; P.at(near.t, near.b, p, null, 'calm'); P.at(near.t, near.b, ps, null, 'shut'); rows[(up ? 'upper' : 'lower') + s].push({ h, near, p, ps, s, up }); }
    for (const k in rows) { const R = rows[k]; R.sort((a, b) => a.p[0] - b.p[0]); R.forEach((x, i) => {
      const far = Math.min(R.length - 1, i + 5), two = far - i >= 3 ? R[far] : R[Math.max(0, i - 5)], sign = two.p[0] >= x.p[0] ? 1 : -1; const f = this.lashFrame(x.p, two.p, sign, x.s), fs = this.lashFrame(x.ps, two.ps, sign, x.s), pts = resample(x.h.C, KL), now = pts.flatMap(q => [...this.local(x.p, f, q), 0]), shut = resample(x.h.D, KL).map(q => this.local(x.ps, fs, q));
      const i2 = S.add({ t: x.near.t, b: x.near.b, t2: two.near.t, b2: two.near.b, sign, root: x.p, frame: f, home: now, now, kind: x.up ? KIND.upper : KIND.lower, side: x.s, half: x.h.half, len: pts.length_, col: x.h.col, rnd: r(), shade: x.up ? 1 : 0.7, u: x.s ? i / Math.max(1, R.length - 1) : 1 - i / Math.max(1, R.length - 1) }); if (i2 >= 0) this.closed(i2, shut, x.ps, fs); }); }   // u: 0 at the outer corner .. 1 at the nose
  }
  /** Gives lash i its shape with closed eyes: points in the frame of the closed lid. Takes the turn about the root out of it, and finds the skin under it. */
  closed(i, pts, root, f) {
    const S = this.lashes, o = i * KL * 4; let c = 0, s = 0; for (let k = 1; k < KL; k++) { const y = S.home[o + k * 4 + 1], z = S.home[o + k * 4 + 2], [, Y, Z] = pts[k]; c += y * Y + z * Z; s += y * Z - z * Y; } const a = S.turn[i] = Math.atan2(s, c), C = Math.cos(a), D = Math.sin(a);
    pts.forEach(([x, y, z], k) => { S.homeS.set([x, C * y + D * z, -D * y + C * z, 0], o + k * 4); }); S.nowS.set(S.homeS.subarray(o, o + KL * 4), o); this.feet(i, root, f);
  }
  /** The skin (of the closed eye) under each point of lash i, for its shade. */
  feet(i, root, f) {
    const S = this.lashes, P = this.patch, o = i * KL * 4, a = S.turn[i], C = Math.cos(a), D = Math.sin(a); if (!f) { root = [0, 0, 0]; const q = [0, 0, 0]; P.at(S.t[i], S.b.subarray(i * 3, i * 3 + 3), root, null, 'shut'); P.at(S.t2[i], S.b2.subarray(i * 3, i * 3 + 3), q, null, 'shut'); f = this.lashFrame(root, q, S.sign[i], S.side[i]); }
    let last = null; for (let k = 0; k < KL; k++) { const x = S.nowS[o + k * 4], y0 = S.nowS[o + k * 4 + 1], z0 = S.nowS[o + k * 4 + 2], y = C * y0 - D * z0, z = D * y0 + C * z0, w = [0, 1, 2].map(q => root[q] + x * f[q] + y * f[q + 3] + z * f[q + 6]), hit = P.nearest(...w, 0.006, 'shut'); if (hit) last = [...this.local(root, f, hit.p), hit.d]; S.foot.set(last || [x, y, z, 0.02], o + k * 4); }
  }
  /** Lashes stand on the lid: out of the eyeball, and along the edge. When the lid slides over the eye they turn with it. */
  lashFrame(p, two, sign, side) { const c = this.patch.eyes[side ? 'R' : 'L'], n = [p[0] - c.x, p[1] - c.y, p[2] - c.z], l = Math.hypot(...n); return axes([0, 1, 2].map(k => (two[k] - p[k]) * sign), n.map(v => v / l)); }

  // ---- the brow as a shape: middle line and half width, from her own hairs
  arch() {
    this.shape = [0, 1].map(s => {
      const S = this.brows, pts = []; for (let i = 0; i < this.main; i++) if (S.side[i] === s) pts.push([Math.abs(S.root[i * 3]), S.root[i * 3 + 1]]); pts.sort((a, b) => a[0] - b[0]); const q = f => pts[Math.floor(f * (pts.length - 1))][0], x0 = q(0.02), x1 = q(0.985), N = 13, lo = [], hi = [];
      for (let k = 0; k < N; k++) { const x = x0 + (x1 - x0) * k / (N - 1), w = Math.max(0.0022, (x1 - x0) / N * 0.7), y = pts.filter(p => Math.abs(p[0] - x) < w).map(p => p[1]).sort((a, b) => a - b); lo.push(y.length ? y[Math.floor(y.length * 0.06)] : NaN); hi.push(y.length ? y[Math.floor((y.length - 1) * 0.94)] : NaN); }
      const smooth = a => { a = a.map((v, i) => Number.isFinite(v) ? v : a.find((w, j) => j > i && Number.isFinite(w)) ?? a.findLast(Number.isFinite)); return a.map((v, i) => (a[Math.max(0, i - 1)] + 2 * v + a[Math.min(N - 1, i + 1)]) / 4); }; return { x0, x1, lo: smooth(lo), hi: smooth(hi) };
    });
    { const [a, b] = this.shape, mean = (A, B) => A.map((v, i) => (v + B[i]) / 2); this.shape.push({ x0: (a.x0 + b.x0) / 2, x1: (a.x1 + b.x1) / 2, lo: mean(a.lo, b.lo), hi: mean(a.hi, b.hi) }); }   // 2: the mean of both, for a line that is the same on both sides
    const S = this.brows; for (let i = 0; i < S.n; i++) { const [u, q] = this.where(S.side[i], S.root[i * 3], S.root[i * 3 + 1]); S.u[i] = u; S.q[i] = q; }
  }
  edge(side, u) { const s = this.shape[side], f = Math.min(0.9999, Math.max(0, u)) * (s.lo.length - 1), i = Math.floor(f), w = f - i, n = s.lo.length - 1, cr = A => { const b = A[i], c = A[i + 1], a = i ? A[i - 1] : 2 * b - c, d = i + 2 <= n ? A[i + 2] : 2 * c - b; return 0.5 * (2 * b + (c - a) * w + (2 * a - 5 * b + 4 * c - d) * w * w + (3 * b - a - 3 * c + d) * w * w * w); }; return [cr(s.lo), cr(s.hi)]; }
  /** Place in the brow: u 0 at the nose .. 1 at the tail, q -1 lower edge .. +1 upper edge. */
  where(side, x, y) { const s = this.shape[side], u = (Math.abs(x) - s.x0) / (s.x1 - s.x0), [a, b] = this.edge(side, u); return [u, (y - (a + b) / 2) / Math.max(1e-4, (b - a) / 2)]; }
  /** The way hairs lie at a place in the brow, as an angle in the XY plane of the face (her own side), read from the hairs that stand near. */
  lie(side, x, y) { const S = this.brows, K = KB; let dx = 0, dy = 0, w = 0; for (let i = 0; i < this.main; i++) { if (S.side[i] !== side) continue; const a = S.root[i * 3] - x, b = S.root[i * 3 + 1] - y, d = Math.exp(-(a * a + b * b) / (0.0035 ** 2)); if (d < 1e-4) continue; const f = i * 9, e = (i * K + K - 1) * 4, hx = S.home[e], hy = S.home[e + 1], F = S.frame; dx += d * (hx * F[f] + hy * F[f + 3]); dy += d * (hx * F[f + 1] + hy * F[f + 4]); w += d; } return w > 1e-6 ? Math.atan2(dy, dx * (side ? -1 : 1)) : null; }

  /**
   * One new hair on the brow or beside it. `ang`: direction on her own side of the face, 0 = to the temple, 90 degrees = up;
   * bend: how much it turns on its way; lift: how far it stands off the skin (m, along its length).
   */
  sprout(side, x, y, { ang, len, bend = 0, lift = [0, 0.00012, 0.0002, 0.0003], half, col, kind, seen = 1, shade = 1, r }) {
    const P = this.patch, o = { b: [0, 0, 0], p: [0, 0, 0], n: [0, 0, 0] }, sg = side ? -1 : 1; if (!P.land(x, y, o)) return -1; const root = { t: o.t, b: [...o.b] }, { p, f } = this.frameAt(o.t, o.b), now = []; let qx = x, qy = y, a = ang; const N = KB, ds = len / (N - 1);
    for (let k = 0; k < N; k++) { if (!P.land(qx, qy, o)) return -1; const u = k / (N - 1) * (lift.length - 1), i = Math.min(lift.length - 2, Math.floor(u)), h = lift[i] + (lift[i + 1] - lift[i]) * (u - i), at = o.p.map((v, c) => v + o.n[c] * (k ? h : -0.00005)); now.push(...this.local(p, f, at), k ? Math.max(0, h) : 0);
      // a step along the skin, not along the picture: where the face turns away the step in x and y is shorter
      let dx = Math.cos(a) * sg, dy = Math.sin(a), dz = -(dx * o.n[0] + dy * o.n[1]) / Math.max(0.25, o.n[2]); const l = Math.hypot(dx, dy, dz); qx += dx / l * ds; qy += dy / l * ds; a += bend / (N - 1); }
    const i = this.brows.add({ t: root.t, b: root.b, root: p, frame: f, home: now, now, kind, side, half, len, col, rnd: r(), seen, shade }); if (i >= 0) [this.brows.u[i], this.brows.q[i]] = this.where(side, x, y); return i;
  }

  /** The finest down between brow, lid and forehead: hardly to be seen, but skin without it looks like plastic up close. */
  down() {
    const r = rng(4242), S = this.brows, dark = [0, 1, 2].map(c => { let v = 0; for (let i = 0; i < this.main; i++) v += S.col[i * 3 + c]; return v / this.main; }), lum = (dark[0] + dark[1] + dark[2]) / 3, tone = dark.map((v, c) => Math.min(0.6, v * 0.5 + [0.30, 0.215, 0.15][c] * (lum < 0.02 ? 0.35 : 1))); this.tone = dark;
    for (const s of [0, 1]) { const sh = this.shape[s]; for (let k = 0; k < 620; k++) { const u = -0.24 + 1.42 * r(), x = sh.x0 + u * (sh.x1 - sh.x0), [a, b] = this.edge(s, u), y = r() < 0.45 ? a - 0.0075 * Math.pow(r(), 0.9) : b + 0.0125 * Math.pow(r(), 1.15) - 0.001; if (x < 0.0012) continue;
      const ang = (u < 0.12 ? 1.25 - u * 2 : 0.55 - u * 0.75) + normal(r) * 0.32; this.sprout(s, x * (s ? -1 : 1), y, { ang, len: 0.0012 + 0.0022 * r(), bend: normal(r) * 0.35, lift: [0, 0.00018, 0.0003, 0.00036], half: 0.0000060 + 0.000004 * r(), col: tone.map(v => v * (0.8 + 0.4 * r())), kind: KIND.down, seen: lum < 0.02 ? 0.42 : lum < 0.05 ? 0.5 : 0.62, shade: 0.08, r }); } }
    // between the hairs of the brow itself as well, pale and thin: nobody sees them until they are dyed
    const r2 = rng(777), pale = dark.map((v, c) => Math.min(0.55, v * 0.55 + [0.27, 0.185, 0.125][c] * (lum < 0.02 ? 0.35 : 1))); let thick = 0; for (let i = 0; i < this.main; i++) thick += S.half[i] / this.main;
    for (const s of [0, 1]) { const sh = this.shape[s]; for (let k = 0; k < 330; k++) { const f = k < 120, u = f ? -0.11 + 0.17 * (r2() + r2()) : 0.02 + 0.98 * r2(), x = sh.x0 + u * (sh.x1 - sh.x0), [a, b] = this.edge(s, u), q = 0.42 + (r2() - 0.42) * Math.min(1, Math.max(0.35, 1 + u * 5)); if (x < 0.002) continue;   // the first ones thin out toward the nose, long and short together
      this.sprout(s, x * (s ? -1 : 1), a - 0.0001 + (b - a + 0.0004) * q, { ang: this.grown0(s, u, q * 2 - 1) + normal(r2) * 0.13, len: f ? 0.0019 + 0.0037 * r2() * Math.min(1, 0.75 + u * 2.5) : 0.0030 + 0.0026 * r2(), bend: normal(r2) * 0.2 - 0.12, lift: [0, 0.00012, 0.00024, 0.00030], half: thick * (0.34 + 0.16 * r2()), col: pale.map(v => v * (0.85 + 0.3 * r2())), kind: KIND.down, seen: 0.26, shade: 0.05, r: r2 }); } }
  }
  /** The course of the brow at u, as an angle on her own side of the face. */
  slope(side, u) { const sh = this.shape[side], h = 0.05, v = Math.min(1 - h, Math.max(h, u)), m = w => { const [a, b] = this.edge(side, w); return (a + b) / 2; }; return Math.atan2(m(v + h) - m(v - h), 2 * h * (sh.x1 - sh.x0)); }
  /** The way the fine hairs grow by themselves: steep, all rows alike. Never change it: kept visits are read against it. */
  grown0(side, u, q = 0) { return this.slope(side, u) + table(GROWN, u) - 0.09 * Math.min(1.2, Math.max(-1.2, q)); }
  /**
   * How the hair at (u, q) lies in a brow that is done beautifully, as an angle on her own side of the face. Only the first few millimetres at the nose stand
   * up; further on the lower rows go up and outward and the upper rows outward and a little down, so that they meet in the middle. A hair is long: it follows the course a little further on.
   * Along the tail the upper rows lie beside the edge, so that neither tips nor roots stand out; the highest hairs over the arch lie down into the others. up: 0..1 lifted (laminated).
   */
  fair(side, u, q = 0, up = 0) { q = Math.min(1.1, Math.max(-1.1, q)); const w = Math.min(1, Math.max(0, (u - 0.02) / 0.22)), row = (0.08 + 0.30 * w * w * (3 - 2 * w)) * (q > 0 ? 1 - 0.75 * Math.min(1, Math.max(0, (u - 0.42) / 0.25)) : 1); const top = 0.6 * Math.min(0.3, Math.max(0, q - 0.75)) * w * Math.min(1, Math.max(0, (0.75 - u) / 0.15)); return this.slope(side, u + 0.055) + (table(FLAT, u) - row * q - top) * (1 - up) + (table(LIFTED, u) - 0.08 * q) * up; }
  /** A place a little past the end of the tail: there the last hairs point, so that the brow closes in one fine tip. On her own side of the face. */
  tip(side) { const c = (this.tips ??= [])[side]; if (c) return c; const v = this.last(side), sh = this.shape[side], [a, b] = this.edge(side, v), g = this.slope(side, v); return this.tips[side] = [sh.x0 + v * (sh.x1 - sh.x0) + 0.0020 * Math.cos(g), (a + b) / 2 + 0.0020 * Math.sin(g)]; }
  /** The way from the upper edge at u to the upper edge a hair's length l (m) further on: a hair that lies so has its root and its tip equally deep under the edge. */
  /** Where along the brow the tail ends: 1, or sooner when she measured it shorter (tailCut, metres). */
  last(side) { const sh = this.shape[side]; return 1 - (this.tailCut || 0) / (sh.x1 - sh.x0); }
  brim(side, u, l) { const sh = this.shape[side], L = sh.x1 - sh.x0, v = u + l / L, y = this.edge(side, u)[1]; if (v <= this.last(side)) return Math.atan2(this.edge(side, v)[1] - y, l); const E = this.tip(side), x = sh.x0 + u * L; return Math.atan2(E[1] - y, Math.max(0.0008, E[0] - x)); }
  /** Which hairs go together in one fine group (gel): per hair the way from its root to the middle of its group, and the place of that along the brow. */
  groups() {
    if (this.grp) return this.grp; const S = this.brows, G = new Map(), g = this.grp = new Float32Array(S.max * 3).fill(NaN); for (let i = 0; i < this.main; i++) { const s = S.side[i], L = this.shape[s].x1 - this.shape[s].x0, row = S.q[i] + 0.35 * Math.sin(S.u[i] * L * 2600) > 0 ? 1 : 0, key = s * 1e4 + row * 1e3 + Math.floor(S.u[i] * L / 0.00135 + row * 0.5); if (!G.has(key)) G.set(key, []); G.get(key).push(i); }
    for (const l of G.values()) { let x = 0, y = 0, u = 0; for (const i of l) { x += S.root[i * 3] / l.length; y += S.root[i * 3 + 1] / l.length; u += S.u[i] / l.length; } for (const i of l) g.set([Math.abs(x) - Math.abs(S.root[i * 3]), y - S.root[i * 3 + 1], u], i * 3); } return g;
  }

  /** Hairs that grew outside the brow since the last visit: below it, above it, towards the temple and between the two. `much` 0..2. */
  untidy(seed = 1, much = 1, again = false) {
    if (this.strays) { // `again`: a kept visit that had others gets those back
      if (!again || (this.grown[0] === seed && this.grown[1] === much)) return this.strays; const S = this.brows; for (const i of this.strays) { for (const k of ['gloss', 'fat', 'pore', 'bump', 'ang', 'rise', 'fix']) S[k][i] = 0; S.alive[i] = 0; S.put(i, this.patch); } S.n -= this.strays.length; this.strays = null; this.lay.all();
    }
    const r = rng(seed * 7919 + 13), out = this.strays = [], S = this.brows, half = (() => { let v = 0; for (let i = 0; i < this.main; i++) v += S.half[i]; return v / this.main; })(), own = this.main, dens = much * Math.min(1.35, Math.max(0.75, own / 1050));
    const plant = (s, x, y, o) => { const pick = Math.floor(r() * this.main), c = [0, 1, 2].map(k => S.col[pick * 3 + k] * (o.pale || 1) * (0.85 + 0.35 * r())); const i = this.sprout(s, x * (s ? -1 : 1), y, { half: half * o.w * (0.75 + 0.5 * r()), len: o.len, ang: o.ang, bend: o.bend, col: c, kind: KIND.stray, lift: [0, 0.00010, 0.00022, 0.00034 + 0.0004 * r() * r()], r }); if (i >= 0) { S.put(i, this.patch); out.push(i); } };
    for (const s of [0, 1]) { const sh = this.shape[s], L = sh.x1 - sh.x0;
      for (let k = 0, n = Math.round(62 * dens); k < n; k++) { const u = 0.10 + 0.96 * Math.pow(r(), 0.85), [a] = this.edge(s, u), away = 0.0004 + 0.0062 * Math.pow(r(), 1.7) * (0.5 + 0.7 * Math.min(1, u * 1.6)), near = 1 - away / 0.0068, lie = this.lie(s, (sh.x0 + u * L) * (s ? -1 : 1), a) ?? 0.2; plant(s, sh.x0 + u * L, a - away, { ang: lie * 0.7 - 0.10 - 0.25 * r() + normal(r) * 0.24, len: 0.0026 + 0.0030 * r() + 0.0010 * near, bend: normal(r) * 0.40 - 0.1, w: 0.55 + 0.38 * near, pale: 1 + 0.8 * (1 - near) }); }
      for (let k = 0, n = Math.round(26 * dens); k < n; k++) { const u = 0.04 + 0.98 * r(), [, b] = this.edge(s, u), away = 0.0003 + 0.0040 * Math.pow(r(), 1.8), near = 1 - away / 0.0045, lie = this.lie(s, (sh.x0 + u * L) * (s ? -1 : 1), b) ?? 0; plant(s, sh.x0 + u * L, b + away, { ang: lie + 0.10 * r() + normal(r) * 0.22, len: 0.0024 + 0.0026 * r(), bend: normal(r) * 0.35 - 0.15, w: 0.45 + 0.35 * near, pale: 1.2 + 0.7 * (1 - near) }); }
      for (let k = 0, n = Math.round(12 * dens); k < n; k++) { const x = Math.max(0.0015, sh.x0 * (0.10 + 0.84 * Math.pow(r(), 0.55))), [a, b] = this.edge(s, 0); plant(s, x, a - 0.0015 + (b - a + 0.004) * r(), { ang: 1.30 + 0.25 * (1 - x / sh.x0) + normal(r) * 0.17, len: (0.0020 + 0.0026 * r()) * (0.65 + 0.35 * x / sh.x0), bend: -0.15 + normal(r) * 0.22, w: (0.42 + 0.35 * r()) * (0.6 + 0.4 * x / sh.x0), pale: 1.3 }); }
      for (let k = 0, n = Math.round(9 * dens); k < n; k++) { const u = 1.0 + 0.16 * r(), [a, b] = this.edge(s, 1); plant(s, sh.x0 + u * L, (a + b) / 2 - (u - 1) * L * 0.65 + normal(r) * 0.0016, { ang: -0.75 + normal(r) * 0.3, len: 0.0022 + 0.0022 * r(), bend: normal(r) * 0.3, w: 0.5 + 0.3 * r(), pale: 1.25 }); } }
    this.grown = [seed, much]; const m = FIELDS.length + 3, row = new Float32Array(m); for (const i of out) S.born.set(this.row(S, i, row), i * m);
    return out;
  }

  /** Brow hair i changed: write it to the picture. */
  put(i) { this.brows.put(i, this.patch); }

  // ---- combing
  /** The shape of brow hair i again: as it grew, turned aside by `ang`, standing up by `rise`; it goes on lying on the skin. */
  shapeBrow(i) {
    const S = this.brows, P = this.patch, o = i * KB * 4, d = S.ang[i], up = S.rise[i], F = S.frame, f = i * 9, r = i * 3; if (Math.abs(d) < 1e-3 && up < 1e-3) { S.now.set(S.home.subarray(o, o + KB * 4), o); S.put(i, P); return; }
    const q = this._o ??= { b: [0, 0, 0], p: [0, 0, 0], n: [0, 0, 0] }, L = S.len[i]; for (let k = 1; k < KB; k++) {
      const t = k / (KB - 1), h = S.home[o + k * 4 + 3], [X, Y] = this.lay.bow(i, d, t), wx = S.root[r] + F[f] * X + F[f + 3] * Y, wy = S.root[r + 1] + F[f + 1] * X + F[f + 4] * Y;
      const hh = Math.max(h, 0.00005) + up * L * 0.42 * Math.pow(t, 1.35), pull = 1 - 0.16 * up * t; if (P.land(S.root[r] + (wx - S.root[r]) * pull, S.root[r + 1] + (wy - S.root[r + 1]) * pull, q)) { const l = this.local([S.root[r], S.root[r + 1], S.root[r + 2]], F.subarray(f, f + 9), [q.p[0] + q.n[0] * hh, q.p[1] + q.n[1] * hh, q.p[2] + q.n[2] * hh]); S.now.set([...l, hh], o + k * 4); } else S.now.set([X, Y, S.home[o + k * 4 + 2], hh], o + k * 4);
    } S.put(i, P);
  }
  /**
   * A brush or a finger goes over the brow at rest point p (Vector3) in direction dx, dy (as seen from the front), reach r. A stroke along the brow lays the
   * hairs neatly along it, flat on the skin; with hand = 1 any other stroke takes them along (up = up, `up`: how far they come off the skin then).
   * force 0..1 per call; each(i, weight, k) hears of every hair that is touched, k 1 = laid neatly, 0 = follows the hand.
   */
  comb(p, dx, dy, r, force, { rise = 0.02, up = 0.24, hand = 0, each = null, kinds = 1, group = 0, through = 0 } = {}) {
    const S = this.brows, L = this.lay, l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; let n = 0; for (let i = 0; i < S.n; i++) {
      if (!S.alive[i] || S.seen[i] <= 0 || S.kind[i] > kinds) continue; const q = i * 3; if (Math.abs(S.root[q] - p.x) > r + 0.012 || Math.abs(S.root[q + 1] - p.y) > r + 0.012) continue; const o = (i * KB + (KB >> 1)) * 4, F = S.frame, f = i * 9, mx = S.root[q] + (S.now[o] * F[f] + S.now[o + 1] * F[f + 3]) * 1.2, my = S.root[q + 1] + (S.now[o] * F[f + 1] + S.now[o + 1] * F[f + 4]) * 1.2, d = Math.hypot(mx - p.x, my - p.y) / r; if (d > 1) continue;
      let w = force * (1 - d * d) * (1 - 0.94 * S.fix[i] * (1 - through)); n++; const a = group ? L.tuft(i, group) : L.under(i, Math.atan2(dy, dx * (S.side[i] ? -1 : 1)), hand), k = group ? 1 : L.k; if (hand && L.against) w *= 0.35; each?.(i, w, k); if (w <= 0) continue;
      S.ang[i] += (a - S.ang[i]) * w; S.rise[i] += ((rise * k + up * (1 - k)) * (0.5 + S.rnd[i]) - S.rise[i]) * w; this.shapeBrow(i);
    } return n;
  }
  /** Every frame: what fades by itself after pulling (open follicles, goose flesh). */
  heal(dt, slow = 9) { const S = this.brows; if (!this.sore) return; let any = false; for (let i = 0; i < S.n; i++) if (S.pore[i] > 0 || S.bump[i] > 0) { S.pore[i] = Math.max(0, S.pore[i] - dt / slow * (0.35 + S.pore[i] * 0.9)); S.bump[i] = Math.max(0, S.bump[i] - dt / slow * 1.3 * (0.35 + S.bump[i] * 0.9)); S.put(i, this.patch); any = any || S.pore[i] > 0; } this.sore = any; }
  /** Hair i comes out with its root. */
  pluck(i, { pore = 1, bump = 1 } = {}) { const S = this.brows; if (!S.alive[i]) return; S.alive[i] = 0; const small = S.kind[i] === KIND.down ? 0.35 : 1; S.pore[i] = pore * small * (0.7 + 0.3 * S.rnd[i]); S.bump[i] = bump * small * (S.rnd[i] < 0.42 ? 0 : 0.10 + 0.42 * S.rnd[i]); S.put(i, this.patch); this.sore = true; }

  // ---- lashes: bent, combed, rolled up, and new ones on them. Fields: ang = lifted (0..1), rise = where it was combed to (sideways), fix = set
  /** Segments of a lash turned: dir(k, d) may change the unit direction d ([x, y, z]) of piece k. */
  bend(H, o, out, dir, long = 1) { const p = [H[o], H[o + 1], H[o + 2]]; out[o] = p[0]; out[o + 1] = p[1]; out[o + 2] = p[2]; for (let k = 1; k < KL; k++) { const a = o + k * 4, d = [H[a] - H[a - 4], H[a + 1] - H[a - 3], H[a + 2] - H[a - 2]], l = Math.hypot(...d) || 1e-9; for (let c = 0; c < 3; c++) d[c] /= l; dir((k - 0.5) / (KL - 1), d, k); const m = Math.hypot(...d) || 1; for (let c = 0; c < 3; c++) { p[c] += d[c] / m * l * long; out[a + c] = p[c]; } } }
  /** Which way it curls in its own y, z plane: +1 or -1, seen from its first piece. */
  curl(H, o) { const a = o + 8, e = o + (KL - 1) * 4, y0 = H[a + 1] - H[o + 1], z0 = H[a + 2] - H[o + 2], y1 = H[e + 1] - H[o + 1], z1 = H[e + 2] - H[o + 2]; return y0 * z1 - z0 * y1 >= 0 ? 1 : -1; }
  // ---- the lash lift: the whole row lies over one shield, so the whole row gets one curl. It rises as steep as the lid above it leaves room for
  /** How far the skin comes forward at (x, y) of the still face, eyes open ('calm') or closed ('shut'); -1 where there is none. */
  front(x, y, pose) {
    const P = this.patch, R = P[pose], T = P.tri, C = 0.002, key = (i, j) => (i + 2000) * 8192 + j + 2000, side = (t, f) => { const a = T[t * 3] * 3, b = T[t * 3 + 1] * 3, c = T[t * 3 + 2] * 3; return f(R[a], R[a + 1], R[a + 2], R[b], R[b + 1], R[b + 2], R[c], R[c + 1], R[c + 2]); };
    const G = (this.fronts ??= {})[pose] ??= (() => { const m = new Map(); for (let t = 0; t < P.nt; t++) side(t, (ax, ay, az, bx, by, bz, cx, cy) => { if ((bx - ax) * (cy - ay) - (by - ay) * (cx - ax) <= 1e-12) return; for (let i = Math.floor(Math.min(ax, bx, cx) / C); i <= Math.floor(Math.max(ax, bx, cx) / C); i++) for (let j = Math.floor(Math.min(ay, by, cy) / C); j <= Math.floor(Math.max(ay, by, cy) / C); j++) { const k = key(i, j); m.has(k) ? m.get(k).push(t) : m.set(k, [t]); } }); return m; })();
    let best = -1; for (const t of G.get(key(Math.floor(x / C), Math.floor(y / C))) || []) side(t, (ax, ay, az, bx, by, bz, cx, cy, cz) => { const ux = bx - ax, uy = by - ay, vx = cx - ax, vy = cy - ay, d = ux * vy - uy * vx, q = ((x - ax) * vy - (y - ay) * vx) / d, r = (ux * (y - ay) - uy * (x - ax)) / d; if (q > -1e-4 && r > -1e-4 && q + r < 1.0001) best = Math.max(best, az * (1 - q - r) + bz * q + cz * r); }); return best;
  }
  /** The curl lash i got from the lift: { open, shut: direction of every piece in its own frame, long }, or null when it was not lifted. ang holds how strong, with a little of its own. */
  liftOf(i) { const S = this.lashes, a = S.ang[i]; if (!a || S.kind[i] !== KIND.upper) return null; const x = a / (0.92 + 0.16 * S.rnd[i]), c = x < 0.7 ? 0 : x < 1 ? 1 : 2; return ((this.lifts ??= [])[S.side[i] * 3 + c] ??= this.liftRow(S.side[i], c)).get(i) || null; }
  /** Works out the curl of row `s` once; c: 0 soft, 1 nice, 2 strong. */
  liftRow(s, c) {
    const S = this.lashes, P = this.patch, N = KL - 1, top = [0.98, 1.22, 1.42][c], give = [0.55, 0.85, 1][c], M = new Map(), R = [];
    for (let i = 0; i < this.lash0; i++) if (S.kind[i] === KIND.upper && S.side[i] === s) { const root = pose => { const p = [0, 0, 0], q = [0, 0, 0]; P.at(S.t[i], S.b.subarray(i * 3, i * 3 + 3), p, null, pose); P.at(S.t2[i], S.b2.subarray(i * 3, i * 3 + 3), q, null, pose); return { p, f: this.lashFrame(p, q, S.sign[i], s) }; }, { p, f } = root('calm'), h = i * KL * 4, D = [], all = [0, 0, 0]; for (let k = 1; k < KL; k++) { const l = [0, 1, 2].map(e => S.home[h + k * 4 + e] - S.home[h + k * 4 - 4 + e]), d = [0, 1, 2].map(e => l[0] * f[e] + l[1] * f[3 + e] + l[2] * f[6 + e]); D.push(Math.atan2(d[1], Math.hypot(d[0], d[2]))); d.forEach((v, e) => { all[e] += v; }); } R.push({ i, p, f, D, az: Math.atan2(all[0], all[2]), L: S.len[i], shut: root('shut') }); }
    R.sort((a, b) => Math.abs(a.p[0]) - Math.abs(b.p[0])); const n = R.length, soft = (A, w) => A.map((_, k) => { let v = 0, m = 0; for (let j = Math.max(0, k - 3 * w); j <= Math.min(n - 1, k + 3 * w); j++) { const g = Math.exp(-((j - k) ** 2) / (2 * w * w)); v += g * A[j]; m += g; } return v / m; }), low = (A, w) => A.map((_, k) => Math.min(...A.slice(Math.max(0, k - w), k + w + 1)));
    const L = soft(R.map(r => r.L), 6), az = soft(R.map(r => r.az), 5), base = Array.from({ length: N }, (_, k) => soft(R.map(r => r.D[k]), 6)), lerp = (k, t) => { const x = Math.min(N - 1, Math.max(0, t * N - 0.5)), j = Math.min(N - 2, Math.floor(x)); return base[j][k] + (base[j + 1][k] - base[j][k]) * (x - j); };
    const aim = (a, h) => { const x = Math.sin(a), z = Math.cos(a), y = Math.sin(h), g = Math.cos(h), d = [x * g + 0.55 * x * y, y, z * g], m = Math.hypot(...d); return d.map(v => v / m); }, pitch = (k, t, a0, a1, w) => lerp(k, t) + a0 + Math.max(0, a1 - a0 - lerp(k, 1)) * (1 - (1 - Math.min(1, Math.max(0, (t - w) / (1 - w)))) ** 1.4);   // w: first forward, past a full lid, and only then up
    // walks along a lash and says whether it stays in front of the skin; right at the root it comes out of the edge of the lid, there it may touch
    const free = (p, len, dir, pose) => { const q = [...p], ds = len / N; for (let k = 0; k < N; k++) { const d = dir(k); for (let e = 0; e < 3; e++) q[e] += d[e] * ds; const m = (k + 1) * ds; if (m > 0.0006 && q[2] < this.front(q[0], q[1], pose) - 0.0002 + 0.0007 * Math.min(1, (m - 0.0006) / 0.0012)) return false; } return true; };
    const A0 = [], A1 = [], AW = []; for (let k = 0; k < n; k++) { let best = -1, b0 = 0, b1 = lerp(k, 1), bw = 0; for (const w of [0, 0.15, 0.3, 0.45]) for (let u = 0; u < 7; u++) for (let v = 0; v < 8; v++) { const a0 = u / 6 * 0.62 * give, a1 = lerp(k, 1) + a0 + (Math.max(0, top - lerp(k, 1) - a0)) * v / 7, dir = j => aim(az[k], pitch(k, (j + 0.5) / N * 1.2, a0, a1, w)); let y = -0.4 * w; for (let j = 0; j < N; j++) y += dir(j)[1]; if (y > best && free(R[k].p, L[k] * 1.2, dir, 'calm')) { best = y; b0 = a0; b1 = a1; bw = w; } } A0.push(b0); A1.push(b1); AW.push(bw); }
    const a0 = soft(low(A0, 1), 5), a1 = soft(low(A1, 1), 5), wait = soft(AW, 5), len = R.map((r, k) => r.L * 1.09 + 0.35 * Math.max(0, L[k] - r.L)), mine = (k, q) => j => { const t = (j + 0.5) / N * len[k] / L[k]; return aim(az[k] + 0.25 * (R[k].az - az[k]), lerp(k, t) + q * (pitch(k, t, a0[k], a1[k], wait[k]) - lerp(k, t)) + (S.rnd[R[k].i] - 0.5) * 0.10 * Math.min(1, t)); };
    // a root that lies behind a fold in the corner has no free way at all: it goes along with its neighbours
    const room = R.map((r, k) => { let q = c ? 1 : 0.7; while (q > -0.6 && !free(r.p, len[k], mine(k, q), 'calm')) q -= 0.06; return q > -0.6 ? q : 1; }), even = soft(low(room, 2), 3);
    // closed eyes: the same lash on the lid that came down; it only gives way where it would lie in the skin
    const open = R.map((r, k) => { const U = new Float32Array(N * 3), dir = mine(k, Math.min(even[k], room[k])); for (let j = 0; j < N; j++) { const d = dir(j); for (let e = 0; e < 3; e++) U[j * 3 + e] = d[0] * r.f[e * 3] + d[1] * r.f[e * 3 + 1] + d[2] * r.f[e * 3 + 2]; } return U; }), turned = (U, a) => { const C = Math.cos(a), Z = Math.sin(a), o = new Float32Array(U.length); for (let j = 0; j < U.length; j += 3) { o[j] = U[j]; o[j + 1] = C * U[j + 1] - Z * U[j + 2]; o[j + 2] = Z * U[j + 1] + C * U[j + 2]; } return o; };
    const back = R.map((r, k) => { let a = 0; for (; a < 0.9; a += 0.06) { const W = turned(open[k], S.turn[r.i] + a), f = r.shut.f; if (free(r.shut.p, len[k], j => [0, 1, 2].map(e => W[j * 3] * f[e] + W[j * 3 + 1] * f[3 + e] + W[j * 3 + 2] * f[6 + e]), 'shut')) break; } return -a; }), give2 = soft(low(back, 2), 3);
    R.forEach((r, k) => M.set(r.i, { open: open[k], shut: turned(open[k], -give2[k]), long: len[k] / r.L })); return M;
  }
  shapeLash(i) {
    const S = this.lashes, o = i * KL * 4, w = this.swing[i] + S.rise[i], up = this.liftOf(i), r = this.roll[i];
    for (const [H, N, shut] of [[S.home, S.now, false], [S.homeS, S.nowS, true]]) {
      const T = shut && r > 0 ? this.rollTo?.get(i) : null; this.bend(H, o, N, (t, d, k) => { if (up) for (let c = 0, U = shut ? up.shut : up.open; c < 3; c++) d[c] = U[(k - 1) * 3 + c]; d[0] += w * (0.55 + 0.9 * t); if (T) { const q = (k - 1) * 3, u = Math.min(1, Math.max(0, r * 1.5 - t * 0.5)), v = u * u * (3 - 2 * u); for (let c = 0; c < 3; c++) d[c] = d[c] * (1 - v) + T[q + c] * v; d[2] += 2.4 * v * (1 - v); } }, up ? up.long : 1);
    } S.put(i, this.patch); if (i < this.lash0) this.follow(i);
  }
  /** Every frame: lashes that were touched swing back like springs. */
  sway(dt) { const S = this.lashes, D = Math.min(dt, 0.02), n = Math.max(1, Math.ceil(dt / 0.006)); for (const i of [...this.moving]) { const L = S.len[i], w0 = 92 * Math.sqrt(0.008 / Math.max(0.003, L)); let x = this.swing[i], v = this.swingV[i]; for (let k = 0; k < n; k++) { const h = Math.min(D, dt / n); v += (-w0 * w0 * (x - this.pull[i]) - 2 * 0.20 * w0 * v) * h; x += v * h; } if (!(Math.abs(x) < 3)) { x = this.pull[i]; v = 0; } this.swing[i] = x; this.swingV[i] = v; if (Math.abs(x - this.pull[i]) < 0.002 && Math.abs(v) < 0.05) { this.swing[i] = this.pull[i]; this.swingV[i] = 0; this.moving.delete(i); } this.shapeLash(i); for (const j of this.on?.get(i) || []) { this.swing[j] = this.swing[i]; this.shapeLash(j); } } }
  /** Pushes a lash aside to x (and holds it there until pull is 0 again), or gives it a flick. */
  nudgeLash(i, x, v = 0) { if (i >= this.lash0) return; this.pull[i] = x; this.swingV[i] += v; this.moving.add(i); }
  /** Points of a lash in head space as they are now; H/HS: another shape in its frame. */
  lashPoints(i, H = this.lashes.now, HS = this.lashes.nowS, o = i * KL * 4) {
    const S = this.lashes, P = this.patch, p = [0, 0, 0], q = [0, 0, 0]; P.update(); P.at(S.t[i], S.b.subarray(i * 3, i * 3 + 3), p); P.at(S.t2[i], S.b2.subarray(i * 3, i * 3 + 3), q); const f = this.lashFrame(p, q, S.sign[i], S.side[i]), k0 = this.shut?.[S.side[i]] ?? 0, a = S.turn[i] * k0, c = Math.cos(a), s = Math.sin(a), out = []; for (let k = 0; k < KL; k++) { const e = o + k * 4, l = [0, 1, 2].map(j => H[e + j] + (HS[e + j] - H[e + j]) * k0), y = c * l[1] - s * l[2], z = s * l[1] + c * l[2]; out.push([0, 1, 2].map(j => p[j] + l[0] * f[j] + y * f[3 + j] + z * f[6 + j])); } out.frame = f; return out;
  }
  /** Lash i as the lift left it, at rest: [open eyes, closed eyes, where it begins in those]. */
  lifted(i) {
    const S = this.lashes, o = i * KL * 4, up = this.liftOf(i); if (!up) return [S.home, S.homeS, o];
    return [...[[S.home, up.open], [S.homeS, up.shut]].map(([H, U]) => { const out = new Float32Array(o + KL * 4); this.bend(H, o, out, (t, d, k) => { for (let c = 0; c < 3; c++) d[c] = U[(k - 1) * 3 + c]; }, up.long); return out.subarray(o); }), 0];
  }
  /** The lash under them was lifted, or came back lifted from a kept visit: the new ones on it go along. */
  follow(i) {
    const S = this.lashes, kids = this.on?.get(i); if (!kids || this.based.get(i) === S.ang[i]) return; this.based.set(i, S.ang[i]);
    for (const n of kids) { const a = this.added[n - this.lash0]; if (!a) continue; const { H, HS } = this.newCurve(i, { len: a[1], curl: a[2], side: a[3] }), o = n * KL * 4; S.home.set(H, o); S.homeS.set(HS, o); S.nowS.set(HS, o); this.feet(n); this.shapeLash(n); }
  }
  /** The curve of a new lash on lash i, in the frame of i, for open and for closed eyes. len in m; curl: radians it turns; side: fan angle; from: where on the lash it is glued (m). */
  newCurve(i, { len, curl, side = 0, from = 0.0009 }) {
    const S = this.lashes, own = i * KL * 4, [open, closed, o] = this.lifted(i); curl *= 1 - 0.08 * Math.min(1, S.ang[i]); const make = (H, out, was) => { const g = this.curl(was, own), at = Math.min(0.5, from / S.len[i]) * (KL - 1), k0 = Math.floor(at), u = at - k0, p = [0, 1, 2].map(c => H[o + k0 * 4 + c] + (H[o + k0 * 4 + 4 + c] - H[o + k0 * 4 + c]) * u), d0 = [0, 1, 2].map(c => H[o + 12 + c] - H[o + c]), l0 = Math.hypot(...d0) || 1, ds = len / (KL - 1); for (let c = 0; c < 3; c++) d0[c] /= l0; const q = [...p]; for (let k = 0; k < KL; k++) { out.set([...q, 0], k * 4); const t = (k + 0.5) / (KL - 1), a = g * curl * (0.10 * t + 0.90 * Math.pow(t, 1.35)), c = Math.cos(a), s = Math.sin(a), d = [d0[0] + side * (0.6 + 0.5 * t), c * d0[1] - s * d0[2], s * d0[1] + c * d0[2]], m = Math.hypot(...d); for (let e = 0; e < 3; e++) q[e] += d[e] / m * ds; } return out; };
    return { H: make(open, new Float32Array(KL * 4), S.home), HS: make(closed, new Float32Array(KL * 4), S.homeS) };
  }
  /** A new lash on lash i; it stays there, swings along and is kept in snapshot(). Gives its number. */
  grow(i, o) {
    const S = this.lashes, { H, HS } = this.newCurve(i, o), c = o.col || [0.0052, 0.0046, 0.0044], b = i * 3; const n = S.add({ t: S.t[i], b: S.b.slice(b, b + 3), t2: S.t2[i], b2: S.b2.slice(b, b + 3), sign: S.sign[i], root: S.root.slice(b, b + 3), frame: S.frame.slice(i * 9, i * 9 + 9), home: H, now: H, kind: KIND.added, side: S.side[i], half: o.half ?? 0.00004, len: o.len, col: c, rnd: o.rnd ?? 0.5, shade: 0.8, u: S.u[i], gloss: 0.12 }); if (n < 0) return -1;
    S.turn[n] = S.turn[i]; S.homeS.set(HS, n * KL * 4); S.nowS.set(HS, n * KL * 4); this.feet(n); this.parent[n] = i; this.on ??= new Map(); if (!this.on.has(i)) this.on.set(i, []); this.on.get(i).push(n); this.based.set(i, S.ang[i]); this.swing[n] = this.swing[i]; S.rise[n] = S.rise[i]; this.shapeLash(n); const m = FIELDS.length + 3; S.born.set(this.row(S, n, new Float32Array(m)), n * m); this.added.push([i, o.len, o.curl, o.side || 0, o.half ?? 0.00004, o.rnd ?? 0.5, ...c]); return n;
  }
  /** Takes all new lashes off again. */
  bare() { const S = this.lashes; for (let i = this.lash0; i < S.n; i++) { S.seen[i] = 0; S.put(i, this.patch); this.parent[i] = -1; for (const A of ['ang', 'rise', 'fix', 'gloss', 'fat']) S[A][i] = 0; } S.n = this.lash0; this.on = new Map(); this.based.clear(); this.added = []; this.moving.clear(); }

  // ---- keeping: only the hairs that are no longer as they were
  row(S, i, out) { FIELDS.forEach((k, c) => { out[c] = S[k][i]; }); for (let c = 0; c < 3; c++) out[FIELDS.length + c] = S.col[i * 3 + c]; return out; }
  birth(S) { const m = FIELDS.length + 3, A = new Float32Array(S.max * m), r = new Float32Array(m); for (let i = 0; i < S.n; i++) A.set(this.row(S, i, r), i * m); return A; }
  /** Pigment that was put in the skin of her brows (ink.js). Made when somebody asks for it. */
  get ink() { return this._ink ??= new Ink(this); }
  snapshot() { const m = FIELDS.length + 3, r = new Float32Array(m), pack = S => { const o = []; for (let i = 0; i < S.n; i++) { this.row(S, i, r); let same = true; for (let c = 0; c < m && same; c++) same = Math.abs(r[c] - S.born[i * m + c]) < 1e-9; if (!same) o.push(i, ...r); } return Float32Array.from(o); }; return { v: 1, style: this.style, added: Float32Array.from(this.added.flat()), untidy: this.grown || null, brows: pack(this.brows), lashes: pack(this.lashes), ink: this._ink?.save() ?? null }; }
  /** Puts her brows and lashes back as they were in snapshot d; without d: as she came in. */
  restore(d) {
    if (!this.ok) return; if ((!d || d.ink !== undefined) && (this._ink || d?.ink)) this.ink.load(d?.ink); if (d) this.style = d.style || 0; if (d?.untidy) this.untidy(...d.untidy, true); this.pull.fill(0); this.swing.fill(0); this.swingV.fill(0); this.roll.fill(0); const A9 = d?.added || [], same = A9.length === this.added.length * 9 && this.added.every((a, k) => Math.abs(a[0] - A9[k * 9]) < 0.5 && Math.abs(a[1] - A9[k * 9 + 1]) < 1e-6); if (!same) { this.bare(); for (let k = 0; k + 9 <= A9.length; k += 9) this.grow(Math.round(A9[k]), { len: A9[k + 1], curl: A9[k + 2], side: A9[k + 3], half: A9[k + 4], rnd: A9[k + 5], col: [A9[k + 6], A9[k + 7], A9[k + 8]] }); } const m = FIELDS.length + 3; for (const [S, list] of [[this.brows, d?.brows], [this.lashes, d?.lashes]]) {
      const set = (i, A, o) => { const turned = S.ang[i] || S.rise[i]; FIELDS.forEach((k, c) => { S[k][i] = A[o + c]; }); for (let c = 0; c < 3; c++) S.col[i * 3 + c] = A[o + FIELDS.length + c]; if (S === this.brows ? turned || S.ang[i] || S.rise[i] : true) S === this.brows ? this.shapeBrow(i) : this.shapeLash(i); }; for (let i = 0; i < S.n; i++) set(i, S.born, i * m); if (list) for (let k = 0; k + m < list.length + 0.5; k += m + 1) if (list[k] < S.n) set(list[k], list, k + 1); S.putAll(this.patch); } this.sore = true;
  }

  /** Back to the strips of the file. */
  dispose() { if (!this.ok) return; const D = this.C.deform; D.splice(D.indexOf(this.tick), 1); D.push(...this.kept); for (const o of this.old) o.visible = true; this._ink?.dispose(); this._ink = null; for (const d of [this.drawB, this.drawL]) d.dispose(); this.brows.dispose(); this.lashes.dispose(); all.delete(this.look.client); }
}

/** No two brow hairs are alike: thicker and thinner, some redder or greyer, a few nearly without colour. Together they keep the colour of the whole. */
function vary(h, r) { const w = r(), k = 1 + normal(r) * 0.17, warm = normal(r) * 0.10, grey = r() < 0.05 ? 0.55 : 0.10 * r(), clear = w < 0.035, l = (h.col[0] + h.col[1] + h.col[2]) / 3, c = h.col.map((v, i) => { v *= 1 + (i === 0 ? warm : i === 2 ? -warm : 0); v = v + (l * [1.25, 1.05, 0.9][i] - v) * grey; return v * (0.84 + 0.30 * r() ) * (clear ? 3.2 : 1); }); return { half: h.half * Math.min(1.42, Math.max(0.62, k)) * (clear ? 0.8 : 1), col: c, seen: clear ? 0.55 : 1, shade: clear ? 0.4 : 1 }; }

/** Angles along the brow, from the nose (0) to the end of the tail (1). */
const GROWN = [[-0.1, 1.32], [0.03, 1.24], [0.12, 1.06], [0.28, 0.80], [0.48, 0.62], [0.68, 0.46], [0.85, 0.27], [1.05, 0.08]], FLAT = [[-0.1, 1.28], [0.02, 1.12], [0.09, 0.80], [0.20, 0.52], [0.42, 0.40], [0.62, 0.22], [0.78, 0.07], [0.90, 0.03], [1.05, 0.0]], LIFTED = [[-0.1, 1.42], [0.03, 1.34], [0.18, 1.12], [0.42, 0.88], [0.66, 0.56], [0.82, 0.30], [1.05, 0.08]];
const table = (T, u) => { let k = 0; while (k < T.length - 2 && u > T[k + 1][0]) k++; const t = Math.min(1, Math.max(0, (u - T[k][0]) / (T[k + 1][0] - T[k][0]))); return T[k][1] + (T[k + 1][1] - T[k][1]) * t; };

/** Three axes as rows: along e, across, and n. */
export function axes(e, n) { const d = e[0] * n[0] + e[1] * n[1] + e[2] * n[2], t = [e[0] - n[0] * d, e[1] - n[1] * d, e[2] - n[2] * d], l = Math.hypot(...t) || 1; t[0] /= l; t[1] /= l; t[2] /= l; return [...t, n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0], ...n]; }
