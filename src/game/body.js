// Where is she? The simple shapes from her colliders.json (ellipsoids fitted to her head, neck and shoulders), used to keep the tools outside her.
// A tool is a row of balls along its length, measured once from its own model. clear() slides and turns the tool until none of them is inside her.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), v = V(), q = new THREE.Quaternion(), GAP = .004;
export class Body {
  constructor(colliders) {
    this.list = (colliders || []).filter(c => c?.center && c.radii).map(c => { const r = V().fromArray(c.radii), i = new THREE.Quaternion().fromArray(c.quaternion || [0, 0, 0, 1]).invert(); return { c: V().fromArray(c.center), r, i, big: Math.max(r.x, r.y, r.z), head: c.bone === 'head' }; });
    this.inv = new THREE.Matrix4(); this.moved = false; this.shapes = new Map();
  }
  // m: how her head has moved since the colliders were made
  follow(m) { if (m) { this.inv.copy(m).invert(); this.moved = true; } }
  // Her clothes: how far the cape (or without it her jumper) reaches out, per direction and height. Measured once from the model; seen from above it is one round shape, so a table is enough.
  wear(name, mesh, axis) {
    this.cloths ||= {}; if (this.cloths[name] === undefined) { this.cloths[name] = null; try {
      const A = 48, H = 34, y0 = .62, dy = .018, R = new Float32Array(A * H), g = mesh.geometry, P = g.attributes.position, I = g.index, a = V(), b = V(), c = V(), m = mesh.matrixWorld, put = q => { const h = Math.floor((q.y - y0) / dy); if (h < 0 || h >= H) return; const x = q.x - axis.x, z = q.z - axis.z, k = h * A + (Math.floor((Math.atan2(x, z) / (Math.PI * 2) + 1) * A) % A), r = Math.hypot(x, z); if (r > R[k]) R[k] = r; }; mesh.updateWorldMatrix(true, false);
      for (let i = 0; i < I.count; i += 3) { a.fromBufferAttribute(P, I.getX(i)).applyMatrix4(m); b.fromBufferAttribute(P, I.getX(i + 1)).applyMatrix4(m); c.fromBufferAttribute(P, I.getX(i + 2)).applyMatrix4(m); put(a); put(b); put(c); a.add(b).multiplyScalar(.5); put(a); a.lerp(c, .4); put(a); }
      for (let pass = 0; pass < 3; pass++) { const S = R.slice(); for (let h = 0; h < H; h++) for (let i = 0; i < A; i++) if (!S[h * A + i]) { const l = S[h * A + (i + A - 1) % A], r = S[h * A + (i + 1) % A]; if (l && r) R[h * A + i] = (l + r) / 2; else if (l || r) R[h * A + i] = l || r; } }
      this.cloths[name] = { R, A, H, y0, dy, axis: axis.clone() };
    } catch { /* then only the simple shapes */ } }
    this.cloth = this.cloths[name];
  }
  clothDist(p) {
    const T = this.cloth; if (!T) return 1; const fy = (p.y - T.y0) / T.dy - .5; if (fy < 0 || fy >= T.H - 1) return 1; const x = p.x - T.axis.x, z = p.z - T.axis.z, fa = ((Math.atan2(x, z) - (this.turn || 0)) / (Math.PI * 2) + 2) * T.A - .5, h = Math.floor(fy), i = Math.floor(fa), u = fy - h, w = fa - i, at = (y, k) => T.R[y * T.A + ((k % T.A) + T.A) % T.A];
    const a = at(h, i) * (1 - w) + at(h, i + 1) * w, b = at(h + 1, i) * (1 - w) + at(h + 1, i + 1) * w; if (!a || !b) return 1; const slope = (b - a) / T.dy; return (Math.hypot(x, z) - (a * (1 - u) + b * u)) / Math.sqrt(1 + Math.min(9, slope * slope));
  }
  // the first place in front of her on the way from the eye to p; p itself when nothing is in between
  front(eye, p) { const d = p.clone().sub(eye), l = d.length(); if (l < .1) return p; d.divideScalar(l); const q = V(); for (let t = Math.max(.1, l - .45); t < l; t += .012) { q.copy(eye).addScaledVector(d, t); if (this.dist(q) < .014) return q.clone().addScaledVector(d, -.012); } return p; }
  // about how far a point is from her; negative = inside
  dist(p) {
    let d = 1; const h = this.h ||= V(); h.copy(p); if (this.moved) h.applyMatrix4(this.inv);
    for (const e of this.list) { v.copy(e.head ? h : p).sub(e.c); if (v.lengthSq() > (e.big + d) ** 2) continue; v.applyQuaternion(e.i); const a = Math.hypot(v.x / e.r.x, v.y / e.r.y, v.z / e.r.z), b = Math.hypot(v.x / e.r.x ** 2, v.y / e.r.y ** 2, v.z / e.r.z ** 2), k = b > 1e-6 ? a * (a - 1) / b : -Math.min(e.r.x, e.r.y, e.r.z); if (k < d) d = k; }
    const k = this.clothDist(p); return k < d ? k : d;
  }
  away(p, out) { const e = .004, c = p.clone(), a = k => { c.copy(p); c[k] += e; const x = this.dist(c); c[k] -= 2 * e; return x - this.dist(c); }; out.set(a('x'), a('y'), a('z')); if (out.lengthSq() < 1e-12) out.set(0, 0, 1); return out.normalize(); }
  // the row of balls: [along, side, up, radius] in the space of the tool (working point at 0, pointing along +Z)
  shape(name, model) {
    if (this.shapes.has(name)) return this.shapes.get(name); let out = [[-.02, 0, 0, .006], [-.06, 0, 0, .008], [-.1, 0, 0, .01], [-.14, 0, 0, .01]];
    if (model) try {
      const bins = new Map(), inv = new THREE.Matrix4(), m = new THREE.Matrix4(), p = V(), f = model.userData?.flip ? -1 : 1; model.updateWorldMatrix(true, true); inv.copy(model.matrixWorld).invert();
      model.traverse(o => { if (!o.isMesh || o.isInstancedMesh || /hose|cord|cable|slang|snoer/i.test(o.name)) return; const a = o.geometry.attributes.position, st = Math.max(1, Math.floor(a.count / 4000)); m.multiplyMatrices(inv, o.matrixWorld); for (let i = 0; i < a.count; i += st) { p.fromBufferAttribute(a, i).applyMatrix4(m); const x = p.x * f, z = p.z * f, k = Math.round(z / .018); if (z < -.3) continue; const b = bins.get(k) || bins.set(k, [1, -1, 1, -1, z]).get(k); b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], p.y); b[3] = Math.max(b[3], p.y); } });
      const l = [...bins.entries()].sort((a, b) => a[0] - b[0]).flatMap(([k, b]) => { const w = (b[1] - b[0]) / 2, h = (b[3] - b[2]) / 2, r = Math.max(.002, Math.min(w, h)), cx = (b[0] + b[1]) / 2, cy = (b[2] + b[3]) / 2, z = k * .018, wide = Math.max(w, h) - r; return wide < .012 ? [[z, cx, cy, r]] : (w > h ? [[z, cx - wide, cy, r], [z, cx, cy, r], [z, cx + wide, cy, r]] : [[z, cx, cy - wide, r], [z, cx, cy, r], [z, cx, cy + wide, r]]); });
      if (l.length > 1) out = l;
    } catch { /* then the simple row */ }
    this.shapes.set(name, out); return out;
  }
  // p = working point, dir = where the tool points, up = its top side; changed in place. deep: how far the business end may sink in (a comb touches her skin)
  clear(p, dir, up, balls, deep = 0) {
    if (!this.list.length) return false; const c = V(), n = V(), x = V(), y = V(), arm = V(), to = V(); let hit = false;
    for (let k = 0; k < 9; k++) {
      dir.normalize(); x.crossVectors(up, dir).normalize(); y.crossVectors(dir, x); let worst = -.0004, at = null;
      for (const b of balls) { c.copy(p).addScaledVector(dir, b[0]).addScaledVector(x, b[1]).addScaledVector(y, b[2]); const d = this.dist(c) - b[3] - GAP + (Math.abs(b[0]) < .03 ? deep : 0); if (d < worst) { worst = d; at = b; } }
      if (!at) break; hit = true; c.copy(p).addScaledVector(dir, at[0]).addScaledVector(x, at[1]).addScaledVector(y, at[2]); this.away(c, n); arm.copy(c).sub(p);
      // the far end turns away from her round the working point; what lies near the working point moves the whole tool
      if (arm.length() > .045 && k < 6) { to.copy(arm).addScaledVector(n, -worst * 1.15); q.setFromUnitVectors(arm.normalize(), to.normalize()); dir.applyQuaternion(q); up.applyQuaternion(q); p.addScaledVector(n, -worst * .25); } else p.addScaledVector(n, -worst);
    }
    return hit;
  }
}
