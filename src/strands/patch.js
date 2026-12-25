import * as THREE from 'three';
import { LID } from '../look/eyes.js';

/*
 * The skin round her eyes, as the processor knows it: the triangles between forehead and cheekbone, with every face shape.
 * The picture gets its shape from the graphics card (src/look/deform.js); this copy answers questions: where does the
 * pointer touch, where is this follicle now, how does the skin run on from here. Rest space = the head as it was delivered,
 * looking along +Z; `head` (look.client.headMatrix) brings it to the room.
 */
export class FacePatch {
  constructor(look) {
    const C = look._.C, mesh = this.mesh = C.skinMesh, g = mesh.geometry, P = g.attributes.position, N = g.attributes.normal, idx = g.index.array, bind = mesh.isSkinnedMesh ? mesh.bindMatrix : new THREE.Matrix4(), v = new THREE.Vector3();
    this.look = look; this.head = look.client.headMatrix; const eyes = C.eyes.eyes.map(e => ({ k: e.k, c: e.node.userData.centre.clone() })); this.eyes = { L: eyes.find(e => e.k === 'L').c, R: eyes.find(e => e.k === 'R').c }; this.mid = this.eyes.L.clone().add(this.eyes.R).multiplyScalar(0.5); this.radius = C.eyes.radius;
    const m = this.mid, near = new Uint8Array(P.count); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(bind); if (Math.abs(v.x) < 0.082 && v.y > m.y - 0.05 && v.y < m.y + 0.085 && v.z > m.z - 0.062) near[i] = 1; }
    const own = this.own = new Int32Array(P.count).fill(-1), ids = [], tri = []; for (let f = 0; f < idx.length; f += 3) { const [a, b, c] = [idx[f], idx[f + 1], idx[f + 2]]; if (!(near[a] && near[b] && near[c])) continue; for (const q of [a, b, c]) if (own[q] < 0) { own[q] = ids.length; ids.push(q); } tri.push(own[a], own[b], own[c]); }
    const n = this.n = ids.length; this.ids = Int32Array.from(ids); this.tri = Int32Array.from(tri); this.nt = tri.length / 3;
    this.rest = new Float32Array(n * 3); this.restN = new Float32Array(n * 3); for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, ids[i]).applyMatrix4(bind).toArray(this.rest, i * 3); v.fromBufferAttribute(N, ids[i]).transformDirection(bind).toArray(this.restN, i * 3); }
    this.pos = this.rest.slice(); this.nor = this.restN.slice();
    // the shapes were moved to the pass on the graphics card; it still holds them
    const full = C.skin?.deform?.points.geometry || g, mp = full.morphAttributes.position || [], mn = full.morphAttributes.normal || []; this.inf = mesh.morphTargetInfluences || []; this.shapes = mp.map((A, k) => { const d = new Float32Array(n * 3), e = new Float32Array(n * 3); let big = 0; for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { d[i * 3 + c] = A.getComponent(ids[i], c); big = Math.max(big, Math.abs(d[i * 3 + c])); if (mn[k]) e[i * 3 + c] = mn[k].getComponent(ids[i], c); } return big > 2e-5 ? [k, d, e] : null; }).filter(Boolean);
    this.was = new Float32Array(this.shapes.length); this.lidded = []; for (let i = 0; i < n; i++) for (const s of ['L', 'R']) { const d = v.fromArray(this.rest, i * 3).distanceTo(this.eyes[s]); if (d < this.radius * 1.5) { this.lidded.push([i, s, d]); break; } }
    const F = new THREE.Vector3(0, 0, 1); this.calm = this.rest.slice(); this.overEye(this.calm, [F, F]); this.shut = this.shaped({ eyeBlinkLeft: 1, eyeBlinkRight: 1 }, F); this.version = 0; this.buckets();   // calm: the resting face with the lids round the eyeball, as it is drawn
  }

  /** Follows the face: call before asking for anything `now`. Cheap when nothing moved. */
  update() {
    let moved = false; this.shapes.forEach(([k], q) => { const w = this.inf[k] || 0; if (Math.abs(w - this.was[q]) > 1e-4) { this.was[q] = w; moved = true; } }); if (!moved) return false;
    const { pos, nor, rest, restN, n } = this; pos.set(rest); nor.set(restN); this.shapes.forEach(([, d, e], q) => { const w = this.was[q]; if (w) for (let i = 0; i < n * 3; i++) { pos[i] += d[i] * w; nor[i] += e[i] * w; } });
    this.overEye(pos, LID.uEyeG.value); this.version++; this.moved = true; return true;
  }
  /** The still face with some shapes on it, for example with closed eyes. */
  shaped(want, F) { const D = this.mesh.morphTargetDictionary || {}, out = this.rest.slice(); this.shapes.forEach(([k, d]) => { for (const n in want) if (D[n] === k) for (let i = 0; i < out.length; i++) out[i] += d[i] * want[n]; }); this.overEye(out, [F, F]); return out; }
  /** Lids slide over the globe: the same rule as lidShader in src/look/eyes.js. */
  overEye(pos, G) {
    const R = this.radius; for (const [i, s, l0] of this.lidded) { const c = this.eyes[s], x = pos[i * 3] - c.x, y = pos[i * 3 + 1] - c.y, z = pos[i * 3 + 2] - c.z, l = Math.hypot(x, y, z); if (l > R * 1.25 || l0 < R * 0.985 || z < 0) continue; const e = G[s === 'L' ? 0 : 1], co = (x * e.x + y * e.y + z * e.z) / l, q = 0.19554 * (co * co - 1) + 0.42903, k = co > 0.8 && q > 0 ? 0.4422 * co + Math.sqrt(q) : 0, need = R * Math.max(1, k) + Math.min(0.0005, Math.max(0.0001, l0 - R)); if (l < need) { const f = need / l; pos[i * 3] = c.x + x * f; pos[i * 3 + 1] = c.y + y * f; pos[i * 3 + 2] = c.z + z * f; } }
  }

  // ---- looking down the Z axis at the resting face: which triangle lies under (x, y)
  buckets() {
    const { rest, tri, nt } = this, S = this.cell = 0.0025, x0 = this.x0 = -0.085, y0 = this.y0 = this.mid.y - 0.055, W = this.gw = Math.ceil(0.17 / S), H = this.gh = Math.ceil(0.145 / S); const B = Array.from({ length: W * H }, () => []);
    for (let t = 0; t < nt; t++) { const [a, b, c] = [tri[t * 3] * 3, tri[t * 3 + 1] * 3, tri[t * 3 + 2] * 3], ax = rest[a], ay = rest[a + 1], bx = rest[b], by = rest[b + 1], cx = rest[c], cy = rest[c + 1]; if ((bx - ax) * (cy - ay) - (by - ay) * (cx - ax) <= 1e-12) continue;   // only what faces the front
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - x0) / S)), i1 = Math.min(W - 1, Math.floor((Math.max(ax, bx, cx) - x0) / S)), j0 = Math.max(0, Math.floor((Math.min(ay, by, cy) - y0) / S)), j1 = Math.min(H - 1, Math.floor((Math.max(ay, by, cy) - y0) / S)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) B[j * W + i].push(t); }
    this.grid = B.map(l => Int32Array.from(l));
  }
  /** The front-most point of the resting skin at (x, y): fills o = { t, b: [3], p: [3], n: [3] } and says whether there is any. */
  land(x, y, o) {
    const i = Math.floor((x - this.x0) / this.cell), j = Math.floor((y - this.y0) / this.cell); if (!(i >= 0 && j >= 0 && i < this.gw && j < this.gh)) return false; const { rest: R, tri: T } = this; let best = -1e9, bt = -1, b0 = 0, b1 = 0, b2 = 0;
    for (const t of this.grid[j * this.gw + i]) { const a = T[t * 3] * 3, b = T[t * 3 + 1] * 3, c = T[t * 3 + 2] * 3, ax = R[a], ay = R[a + 1], ux = R[b] - ax, uy = R[b + 1] - ay, vx = R[c] - ax, vy = R[c + 1] - ay, d = ux * vy - uy * vx, px = x - ax, py = y - ay, q = (px * vy - py * vx) / d, r = (ux * py - uy * px) / d; if (q < -1e-4 || r < -1e-4 || q + r > 1.0001) continue; const z = R[a + 2] * (1 - q - r) + R[b + 2] * q + R[c + 2] * r; if (z > best) { best = z; bt = t; b0 = 1 - q - r; b1 = q; b2 = r; } }
    if (bt < 0) return false; o.t = bt; o.b[0] = b0; o.b[1] = b1; o.b[2] = b2; this.at(bt, o.b, o.p, o.n, true); return true;
  }
  /** Place and smooth normal on triangle t. `still`: of the resting face, otherwise as it is now. */
  at(t, b, p, n, still = false) {
    const P = still === 'calm' ? this.calm : still === 'shut' ? this.shut : still ? this.rest : this.pos, N = still ? this.restN : this.nor, T = this.tri, a = T[t * 3] * 3, c = T[t * 3 + 1] * 3, e = T[t * 3 + 2] * 3; for (let k = 0; k < 3; k++) { p[k] = P[a + k] * b[0] + P[c + k] * b[1] + P[e + k] * b[2]; if (n) n[k] = N[a + k] * b[0] + N[c + k] * b[1] + N[e + k] * b[2]; }
    if (n) { const l = Math.hypot(n[0], n[1], n[2]) || 1; n[0] /= l; n[1] /= l; n[2] /= l; } return p;
  }
  /** The nearest point of the resting skin to a point; the way of the triangle is `t`, `b`. */
  nearest(x, y, z, reach = 0.004, pose = 'rest') {
    const R = this[pose], T = this.tri; const cells = (this._c ??= {})[pose] ??= (() => { const S = 0.003, m = new Map(); for (let t = 0; t < this.nt; t++) { const q = [0, 1, 2].map(k => T[t * 3 + k] * 3), lo = [0, 1, 2].map(k => Math.floor(Math.min(...q.map(i => R[i + k])) / S)), hi = [0, 1, 2].map(k => Math.floor(Math.max(...q.map(i => R[i + k])) / S)); for (let a = lo[0]; a <= hi[0]; a++) for (let b = lo[1]; b <= hi[1]; b++) for (let c = lo[2]; c <= hi[2]; c++) { const key = a * 4e6 + b * 2e3 + c; let l = m.get(key); if (!l) m.set(key, l = []); l.push(t); } } return { S, m }; })();
    const { S, m } = cells, e = Math.ceil(reach / S), i = Math.floor(x / S), j = Math.floor(y / S), k = Math.floor(z / S), seen = new Set(); let best = 1e9, bt = -1, bb = [1, 0, 0]; const A = this._A ??= new THREE.Vector3(), B = this._B ??= new THREE.Vector3(), Q = this._Q ??= new THREE.Vector3(), I = this._I ??= new THREE.Triangle(), O = this._O ??= new THREE.Vector3(); Q.set(x, y, z);
    for (let r = 0; r <= e && (bt < 0 || r < 2); r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let c = -r; c <= r; c++) { if (Math.max(Math.abs(a), Math.abs(b), Math.abs(c)) !== r) continue; const l = m.get((i + a) * 4e6 + (j + b) * 2e3 + k + c); if (l) for (const t of l) { if (seen.has(t)) continue; seen.add(t); I.a.fromArray(R, T[t * 3] * 3); I.b.fromArray(R, T[t * 3 + 1] * 3); I.c.fromArray(R, T[t * 3 + 2] * 3); I.closestPointToPoint(Q, A); const d = A.distanceToSquared(Q); if (d < best) { best = d; bt = t; I.getBarycoord(A, O); bb = [O.x, O.y, O.z]; } } }
    return bt < 0 ? null : { t: bt, b: bb, d: Math.sqrt(best), p: [0, 1, 2].map(k => R[T[bt * 3] * 3 + k] * bb[0] + R[T[bt * 3 + 1] * 3 + k] * bb[1] + R[T[bt * 3 + 2] * 3 + k] * bb[2]) };
  }
  /** Pointer ray in the room against the skin as it is now: { point, normal, t, b, rest } or null. */
  raycast(ray) {
    this.update(); const inv = this._inv ??= new THREE.Matrix4(); inv.copy(this.head).invert(); const r = (this._ray ??= new THREE.Ray()).copy(ray).applyMatrix4(inv), { pos: P, tri: T } = this, o = r.origin, d = r.direction; let best = 1e9, bt = -1, bu = 0, bv = 0;
    for (let t = 0; t < this.nt; t++) { const a = T[t * 3] * 3, b = T[t * 3 + 1] * 3, c = T[t * 3 + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], hx = d.y * vz - d.z * vy, hy = d.z * vx - d.x * vz, hz = d.x * vy - d.y * vx, det = ux * hx + uy * hy + uz * hz; if (det < 1e-14) continue; const f = 1 / det, sx = o.x - P[a], sy = o.y - P[a + 1], sz = o.z - P[a + 2], u = f * (sx * hx + sy * hy + sz * hz); if (u < 0 || u > 1) continue; const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = f * (d.x * qx + d.y * qy + d.z * qz); if (v < 0 || u + v > 1) continue; const w = f * (vx * qx + vy * qy + vz * qz); if (w > 1e-4 && w < best) { best = w; bt = t; bu = u; bv = v; } }
    if (bt < 0) return null; const b = [1 - bu - bv, bu, bv], p = [0, 0, 0], n = [0, 0, 0], q = [0, 0, 0]; this.at(bt, b, p, n); this.at(bt, b, q, null, true); return { point: new THREE.Vector3(...p).applyMatrix4(this.head), normal: new THREE.Vector3(...n).transformDirection(this.head), t: bt, b, rest: new THREE.Vector3(...q), distance: best };
  }
  /** Where a spot of the resting skin (triangle, bary) is in the room now, with a frame: x along her left, z out of the skin. */
  place(t, b, out) {
    this.update(); const p = [0, 0, 0], n = [0, 0, 0]; this.at(t, b, p, n); const P = (out?.p || new THREE.Vector3()).fromArray(p).applyMatrix4(this.head), N = (out?.n || new THREE.Vector3()).fromArray(n).transformDirection(this.head); return { p: P, n: N };
  }
}
