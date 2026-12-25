// What does the pointer touch on her? The moving shape of her face lives on the graphics card (src/look/deform.js), so this
// keeps a copy of its own that follows the same face shapes and bones: closed lids are touched as closed lids.
// Everything is worked out in the space of her head at rest (metres, y up, her left is +X, face towards +Z): a thing that is
// given a place there stays on the same spot of the skin however she moves, sits or lies.
import * as THREE from 'three';
import { Bvh } from './bvh.js';

const V = () => new THREE.Vector3();
/** A mesh as it is now: base shape, the face shapes that are on, and the bones. */
class Shape {
  constructor(mesh, deform, bones, headInv) {
    this.mesh = mesh; this.bones = bones; const g = mesh.geometry, src = deform?.points.geometry || g, P = g.attributes.position, n = this.n = P.count, B = mesh.isSkinnedMesh ? mesh.bindMatrix : mesh.matrixWorld, v = V(); this.base = new Float32Array(n * 3); for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(B); this.base.set([v.x, v.y, v.z], i * 3); }
    this.now = Float32Array.from(this.base); this.morphs = src.morphAttributes.position || []; this.turn = new THREE.Matrix3().setFromMatrix4(B); this.sparse = []; this.w = new Float32Array(this.morphs.length);
    // vertices that hang on more than the head alone: the neck
    this.loose = []; const J = g.attributes.skinIndex, W = g.attributes.skinWeight; if (mesh.isSkinnedMesh && J && W) { this.inv = mesh.skeleton.boneInverses; const list = mesh.skeleton.bones, h = list.indexOf(bones.head); for (let i = 0; i < n; i++) { let head = 0; for (let k = 0; k < 4; k++) if (J.getComponent(i, k) === h) head += W.getComponent(i, k); if (head < 0.999) this.loose.push(i); } this.J = J; this.W = W; this.M = list.map(() => new THREE.Matrix4()); }
    void headInv;
  }
  only(k) { // a face shape moves a part of the vertices: remember which
    let s = this.sparse[k]; if (s) return s; const A = this.morphs[k], idx = [], d = [], v = V(); for (let i = 0; i < A.count; i++) { v.fromBufferAttribute(A, i); if (Math.abs(v.x) + Math.abs(v.y) + Math.abs(v.z) < 2e-5) continue; v.applyMatrix3(this.turn); idx.push(i); d.push(v.x, v.y, v.z); } return (this.sparse[k] = { idx: Uint32Array.from(idx), d: Float32Array.from(d) });
  }
  changed() { const f = this.mesh.morphTargetInfluences; let s = 0; if (f) for (let k = 0; k < this.w.length; k++) s = Math.max(s, Math.abs(f[k] - this.w[k])); return s; }
  update(headInv) {
    const p = this.now, f = this.mesh.morphTargetInfluences; p.set(this.base); if (f) for (let k = 0; k < this.w.length; k++) { const w = this.w[k] = f[k]; if (w < 0.004) continue; const { idx, d } = this.only(k); for (let j = 0; j < idx.length; j++) { const i = idx[j] * 3, q = j * 3; p[i] += d[q] * w; p[i + 1] += d[q + 1] * w; p[i + 2] += d[q + 2] * w; } }
    if (this.loose.length) { const L = this.mesh.skeleton.bones; L.forEach((b, k) => this.M[k].multiplyMatrices(b.matrixWorld, this.inv[k]).premultiply(headInv)); for (const i of this.loose) { let x = 0, y = 0, z = 0; const a = p[i * 3], b = p[i * 3 + 1], c = p[i * 3 + 2]; for (let k = 0; k < 4; k++) { const w = this.W.getComponent(i, k); if (!w) continue; const e = this.M[this.J.getComponent(i, k)].elements; x += w * (e[0] * a + e[4] * b + e[8] * c + e[12]); y += w * (e[1] * a + e[5] * b + e[9] * c + e[13]); z += w * (e[2] * a + e[6] * b + e[10] * c + e[14]); } p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; } }
  }
}

export class TouchMap {
  constructor(look) {
    const C = look._.C, client = look.client; this.head = client.headMatrix; this.inv = new THREE.Matrix4().copy(this.head).invert(); this.extra = []; this.age = 9; this.ok = !!C.skinMesh; if (!this.ok) return; const deformOf = m => C.deform.find(d => d.mesh === m), one = o => o && C.meshes(o)[0];
    const skin = this.skin = new Shape(C.skinMesh, deformOf(C.skinMesh), C.bones), g = C.skinMesh.geometry, all = g.index.array; this.uv = g.attributes.uv;
    // head, neck and shoulders only
    const idx = []; for (let t = 0; t < all.length; t += 3) if (skin.base[all[t] * 3 + 1] > 0.98) idx.push(all[t], all[t + 1], all[t + 2]); this.idx = idx; skin.update(this.inv); this.tree = new Bvh(skin.now, idx);
    const key = new Map(), weld = this.weld = new Uint32Array(skin.n); for (let i = 0; i < skin.n; i++) { const k = [0, 1, 2].map(c => Math.round(skin.base[i * 3 + c] * 2e5)).join(); if (!key.has(k)) key.set(k, i); weld[i] = key.get(k); } this.nor = new Float32Array(skin.n * 3); this.normals();
    const L = one(C.parts.lashes), B = one(C.parts.brows); this.lash = L && new Shape(L, deformOf(L), C.bones); this.brow = B && new Shape(B, deformOf(B), C.bones); this.lash?.update(this.inv); this.brow?.update(this.inv); this.marks(C);
  }
  // fixed points of this face, in head rest space: for zones and for the camera
  marks(C) {
    const eye = {}; for (const e of C.eyes?.eyes || []) eye[e.k] = e.node.userData.centre.clone(); eye.L ??= new THREE.Vector3(0.031, 1.255, 0.075); eye.R ??= new THREE.Vector3(-0.031, 1.255, 0.075); const mid = eye.L.clone().add(eye.R).multiplyScalar(0.5), m = this.at = { eye_L: eye.L, eye_R: eye.R, eyes: mid };
    const far = (y0, y1, x = 0.006) => { let b = null; for (let i = 0; i < this.skin.n; i++) { const X = this.skin.base[i * 3], Y = this.skin.base[i * 3 + 1], Z = this.skin.base[i * 3 + 2]; if (Math.abs(X) < x && Y > y0 && Y < y1 && (!b || Z > b.z)) b = new THREE.Vector3(X, Y, Z); } return b; };
    m.nose = far(mid.y - 0.06, mid.y - 0.015) || new THREE.Vector3(0, mid.y - 0.035, 0.12); m.chin = far(mid.y - 0.125, mid.y - 0.095) || new THREE.Vector3(0, mid.y - 0.11, 0.09); const T = C.meshes(C.parts.teeth_upper)[0]; m.lip = new THREE.Vector3(0, T ? new THREE.Box3().setFromBufferAttribute(T.geometry.attributes.position).min.y + 0.008 : mid.y - 0.065, 0.1);
    for (const s of ['L', 'R']) { const q = s === 'L' ? 1 : -1; let n = 0, c = new THREE.Vector3(); if (this.brow) for (let i = 0; i < this.brow.n; i++) if (this.brow.base[i * 3] * q > 0.004) { n++; c.x += this.brow.base[i * 3]; c.y += this.brow.base[i * 3 + 1]; c.z += this.brow.base[i * 3 + 2]; } m['brow_' + s] = n ? c.divideScalar(n) : eye[s].clone().add(new THREE.Vector3(0, 0.022, 0.008)); m['cheek_' + s] = this.onto(new THREE.Vector3(q * 0.046, mid.y - 0.042, 0.2)); m['under_eye_' + s] = this.onto(new THREE.Vector3(eye[s].x, mid.y - 0.018, 0.2)); m['lid_' + s] = this.onto(new THREE.Vector3(eye[s].x, mid.y + 0.009, 0.2)); }
    m.forehead = this.onto(new THREE.Vector3(0, m.brow_L.y + 0.032, 0.2)); m.face = new THREE.Vector3(0, mid.y - 0.022, mid.z); m.lip = this.onto(m.lip.clone().setZ(0.2));
  }
  onto(p) { const h = this.tree.ray(p.x, p.y, p.z, 0, 0, -1); return h ? new THREE.Vector3(p.x, p.y, p.z - h.t) : p.setZ(0.08); }
  /** forehead, nose, cheek_L/R, chin, under_eye_L/R, lip, brow_L/R, lid_L/R, neck: the names of BEAUTY.md, measured on this face. */
  zone(p) {
    const m = this.at, s = p.x >= 0 ? 'L' : 'R', e = m['eye_' + s], dx = Math.abs(p.x - e.x), dy = p.y - e.y, b = m['brow_' + s]; if (p.y < m.chin.y - 0.02 || (p.z < 0.02 && p.y < m.lip.y)) return 'neck'; if (Math.abs(p.y - b.y) < 0.007 && Math.abs(p.x - b.x) < 0.028) return 'brow_' + s; if (dx < 0.02 && dy > -0.004 && dy < 0.014) return 'lid_' + s; if (dx < 0.021 && dy <= -0.004 && dy > -0.024 && Math.abs(p.x) > 0.012) return 'under_eye_' + s;
    if (p.y > b.y) return 'forehead'; if (Math.abs(p.x) < 0.0165 && p.y > m.nose.y - 0.016) return 'nose'; if (Math.abs(p.x) < 0.028 && Math.abs(p.y - m.lip.y) < 0.013) return 'lip'; if (p.y < m.lip.y - 0.013 && Math.abs(p.x) < 0.035) return 'chin'; return 'cheek_' + s;
  }
  normals() {
    const { idx, weld, nor } = this, p = this.skin.now; nor.fill(0); for (let t = 0; t < idx.length; t += 3) { const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (let k = 0; k < 3; k++) { const w = weld[idx[t + k]] * 3; nor[w] += x; nor[w + 1] += y; nor[w + 2] += z; } }
  }
  /** Follow her face. Cheap when nothing moved; the copy is renewed at most fifteen times a second. */
  follow(dt) { if (!this.ok) return; this.inv.copy(this.head).invert(); this.age += dt; if (this.age < 0.066 || !(this.skin.changed() > 0.02 || this.age > 0.6)) return; this.age = 0; this.skin.update(this.inv); this.tree.refit(); this.normals(); this.lash?.update(this.inv); this.brow?.update(this.inv); }
  /** The same at once, for a treatment that just closed her eyes. */
  fresh() { this.age = 9; this.follow(0); }
  world(p, out = V()) { return out.copy(p).applyMatrix4(this.head); }
  make(h, x, y, z) {
    const { idx, uv, weld, nor } = this, a = idx[h.tri * 3], b = idx[h.tri * 3 + 1], c = idx[h.tri * 3 + 2], w = 1 - h.u - h.v, rest = new THREE.Vector3(x, y, z), n = new THREE.Vector3(...[0, 1, 2].map(k => nor[weld[a] * 3 + k])).normalize().multiplyScalar(w), t = V(); for (const [i, f] of [[b, h.u], [c, h.v]]) n.addScaledVector(t.fromArray(nor, weld[i] * 3).normalize(), f); n.normalize();
    return { point: this.world(rest), normal: n.clone().transformDirection(this.head), uv: uv ? new THREE.Vector2(uv.getX(a) * w + uv.getX(b) * h.u + uv.getX(c) * h.v, uv.getY(a) * w + uv.getY(b) * h.u + uv.getY(c) * h.v) : null, part: 'skin', bone: y < 1.10 ? 'neck' : 'head', rest, restNormal: n, zone: this.zone(rest) };
  }
  /** More to touch than skin: a mesh of your own ({ mesh, part, bone }) or a function (ray, skinHit) => hit or null. Gives back a function that takes it away. */
  add(o) { this.extra.push(o); return () => { this.extra = this.extra.filter(x => x !== o); }; }
  near2(shape, x, y, z, far) { const p = shape.now; let b = far * far, k = -1; for (let i = 0; i < shape.n; i++) { const d = (p[i * 3] - x) ** 2 + (p[i * 3 + 1] - y) ** 2 + (p[i * 3 + 2] - z) ** 2; if (d < b) { b = d; k = i; } } return k; }
  /** { point, normal, uv, part, bone, rest, restNormal, zone, distance } of what the ray touches first, or null. */
  pick(ray) {
    if (!this.ok) return null; const o = this._o ??= V(), d = this._d ??= V(); o.copy(ray.origin).applyMatrix4(this.inv); d.copy(ray.direction).transformDirection(this.inv); const h = this.tree.ray(o.x, o.y, o.z, d.x, d.y, d.z, 3); let hit = null;
    if (h) { hit = this.make(h, o.x + d.x * h.t, o.y + d.y * h.t, o.z + d.z * h.t); hit.distance = h.t; const s = hit.rest.x >= 0 ? 'L' : 'R'; if (this.brow && this.near2(this.brow, hit.rest.x, hit.rest.y, hit.rest.z, 0.0025) >= 0) hit.part = 'brow_' + s; }
    // lashes stand free of the skin: the nearest one within a millimetre and a half of the ray
    if (this.lash) { const p = this.lash.now; let b = 2.2e-6, k = -1, T = 0; for (let i = 0; i < this.lash.n; i++) { const x = p[i * 3] - o.x, y = p[i * 3 + 1] - o.y, z = p[i * 3 + 2] - o.z, t = x * d.x + y * d.y + z * d.z, q = x * x + y * y + z * z - t * t; if (q < b && t > 0) { b = q; k = i; T = t; } } if (k >= 0 && (!hit || T < hit.distance + 0.002)) { const rest = new THREE.Vector3().fromArray(p, k * 3), n = d.clone().negate(); hit = { point: this.world(rest), normal: n.clone().transformDirection(this.head), uv: hit?.uv || null, part: 'lash_' + (rest.x >= 0 ? 'L' : 'R'), bone: 'head', rest, restNormal: n, zone: 'lid_' + (rest.x >= 0 ? 'L' : 'R'), distance: T }; } }
    for (const e of this.extra) { let q = null; if (typeof e === 'function') q = e(ray, hit); else if (e.mesh?.visible !== false) { const rc = this._rc ??= new THREE.Raycaster(); rc.ray.copy(ray); const r = rc.intersectObject(e.mesh, true)[0]; if (r) { const n = r.face ? r.face.normal.clone().transformDirection(r.object.matrixWorld) : ray.direction.clone().negate(); q = { point: r.point, normal: n, uv: r.uv || null, part: typeof e.part === 'function' ? e.part(r) : e.part || r.object.name, bone: e.bone || null, distance: r.distance, object: r.object, instance: r.instanceId }; } } if (q && (!hit || q.distance == null || q.distance <= hit.distance + 1e-4)) { q.rest ??= q.point.clone().applyMatrix4(this.inv); q.restNormal ??= q.normal.clone().transformDirection(this.inv); hit = q; } }
    return hit;
  }
  /** Nearest skin to a point in head rest space, within `far` metres: { point, normal, d } with d below 0 inside her, or null. For things that lie on her or fall on her. */
  skinNear(p, far = 0.03, out = { point: V(), normal: V(), d: 0 }) {
    if (!this.ok) return null; const q = this._q ??= new Float32Array(3), h = this.tree.near(p.x, p.y, p.z, far, q); if (!h) return null; const { idx, weld, nor } = this, t = this._t ??= V(); out.normal.set(0, 0, 0); for (const [k, f] of [[0, 1 - h.u - h.v], [1, h.u], [2, h.v]]) out.normal.addScaledVector(t.fromArray(nor, weld[idx[h.tri * 3 + k]] * 3).normalize(), f); out.normal.normalize(); out.point.fromArray(q); out.d = t.copy(p).sub(out.point).dot(out.normal) < 0 ? -h.d : h.d; return out;
  }
}
