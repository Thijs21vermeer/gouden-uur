// Small things the game itself puts in the scene: the golden comb line, sectioning clips and sheets of foil.
import * as THREE from 'three';

export class Props {
  constructor(scene) {
    this.scene = scene; this.head = new THREE.Group(); this.head.matrixAutoUpdate = false; scene.add(this.head);   // moves along with her head
    const gold = (o, color = '#ffdf9a') => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthTest: false, depthWrite: false, toneMapped: false, fog: false });
    const bar = (o, r, ord) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 8, 1).rotateZ(Math.PI / 2), gold(o)); m.renderOrder = ord; m.visible = false; m.frustumCulled = false; scene.add(m); const e = new THREE.Mesh(m.geometry, gold(.42, '#2a0f18')); e.scale.set(1, 2.6, 2.6); e.renderOrder = ord - .5; e.frustumCulled = false; m.add(e); return m; };   // a dark edge keeps the line readable on blond hair
    this.guide = bar(.95, .001, 40); this.line = bar(.98, .0011, 41); this.done = bar(1, .0018, 42); this.done.material.color.set('#fffaf0');
    this.items = []; this.q = new THREE.Quaternion(); this.x = new THREE.Vector3(1, 0, 0); this.d = new THREE.Vector3();
    this.clipMat = new THREE.MeshStandardMaterial({ color: '#5a2c17', roughness: .28, metalness: .05 }); this.steel = new THREE.MeshStandardMaterial({ color: '#cfc8bf', roughness: .25, metalness: .9 });
    this.foilMat = new THREE.MeshStandardMaterial({ color: '#dcdde0', roughness: .32, metalness: .92, side: THREE.DoubleSide });
    const c = new THREE.Group(), jaw = s => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(.0042, .062, 4, 10), this.clipMat); m.scale.z = .45; m.rotation.z = Math.PI / 2 + s * .05; m.position.y = s * .0034; return m; }; c.add(jaw(1), jaw(-1)); const sp = new THREE.Mesh(new THREE.CylinderGeometry(.0028, .0028, .007, 12).rotateX(Math.PI / 2), this.steel); sp.position.x = .024; c.add(sp); this.clipProto = c;
  }
  bar(m, a, b) { this.d.copy(b).sub(a); const l = this.d.length(); m.visible = l > 1e-4; if (!m.visible) return; m.userData.ends = [a.clone(), b.clone()]; m.position.copy(a).addScaledVector(this.d, .5); m.scale.set(l, this.dik || 1, this.dik || 1); m.quaternion.setFromUnitVectors(this.x, this.d.divideScalar(l)); }
  // The golden outline of a round shape: a string of short rods, with a dark one behind each so that it shows on any hair. null hides it.
  outline(pts) {
    if (!pts?.length) { if (this.ring) this.ring.gold.visible = this.ring.dark.visible = false; return; }
    if (!this.ring) { const mk = (r, c, o, n) => { const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(r, r, 1, 6, 1).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthTest: false, depthWrite: false, toneMapped: false, fog: false }), 80); m.renderOrder = n; m.frustumCulled = false; this.scene.add(m); return m; }; this.ring = { gold: mk(.00105, '#ffdf9a', .95, 40), dark: mk(.0025, '#2a0f18', .3, 39.5) }; }
    const { gold, dark } = this.ring, m = this.m4 ||= new THREE.Matrix4(), s = this.s3 ||= new THREE.Vector3(), c = this.c3 ||= new THREE.Vector3(); let n = 0; for (let i = 1; i < pts.length && n < 80; i++) { this.d.copy(pts[i]).sub(pts[i - 1]); const l = this.d.length(); if (l < 1e-5) continue; c.copy(pts[i - 1]).addScaledVector(this.d, .5); this.q.setFromUnitVectors(this.x, this.d.divideScalar(l)); m.compose(c, this.q, s.set(l * 1.04, 1, 1)); gold.setMatrixAt(n, m); dark.setMatrixAt(n++, m); }
    for (const o of [gold, dark]) { o.count = n; o.instanceMatrix.needsUpdate = true; o.visible = true; }
  }
  hideLines() { this.guide.visible = this.line.visible = this.done.visible = false; }
  put(kind, id, p, out, data) {
    if (kind === 'foil') { const o = new THREE.Mesh(this.sheet(data), this.foilMat); o.castShadow = o.receiveShadow = true; this.head.add(o); this.items.push({ kind, id, o, p: p.toArray(), out: out.toArray(), data }); return o; }
    const o = this.clipProto.clone(); o.position.copy(p).addScaledVector(out, .006); const up = new THREE.Vector3(0, 1, 0), z = out.clone().normalize(), x = up.clone().cross(z).normalize(); if (x.lengthSq() < .1) x.set(1, 0, 0); const y = z.clone().cross(x); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); o.rotateZ(.35); this.head.add(o); this.items.push({ kind, id, o, p: p.toArray(), out: out.toArray(), data }); return o;
  }
  clip(id, p, out) { this.put('clip', id, p, out); }
  // A fresh sheet unrolls from the root down. `done` is called when it is folded shut.
  unroll(done) { const i = this.items.at(-1), a = i?.o.geometry?.attributes.position; if (i?.kind !== 'foil' || !a) return; let hi = -9, lo = 9; for (let k = 1; k < a.array.length; k += 3) { hi = Math.max(hi, a.array[k]); lo = Math.min(lo, a.array[k]); } (this.rolls ||= []).push({ i, a, was: a.array.slice(), hi, lo, t0: performance.now(), done }); this.rollOn(); }
  // What is not laid down yet is still a small roll at the front of the sheet: thick at first, gone when all of it lies.
  rollOn() {
    if (!this.rolls?.length) return; const q = [0, 0];
    this.rolls = this.rolls.filter(r => {
      if (!this.items.includes(r.i)) return false; const L = r.i.data.pts, o = r.i.out, mid = y => { let k = 1; while (k < L.length - 1 && L[k][1] > y) k++; const a = L[k - 1], b = L[k], f = Math.min(1, Math.max(0, (a[1] - y) / (a[1] - b[1] || 1e-6))); q[0] = a[0] + (b[0] - a[0]) * f; q[1] = a[2] + (b[2] - a[2]) * f; return q; };
      const k = Math.min(1, (performance.now() - r.t0) / 420), e = .05 + .95 * k * (2 - k), y = r.hi - (r.hi - r.lo) * e, A = r.a.array, W = r.was, R = .0035 + .0075 * (1 - e), [mx, mz] = mid(y);
      for (let n = 0; n < A.length; n += 3) { const h = W[n + 1]; if (h >= y || k === 1) { A[n] = W[n]; A[n + 1] = h; A[n + 2] = W[n + 2]; continue; } const c = mid(h), a = (y - h) / R, d = R * (1 - Math.cos(a)); A[n] = mx + W[n] - c[0] + o[0] * d; A[n + 1] = y - R * Math.sin(a); A[n + 2] = mz + W[n + 2] - c[1] + o[2] * d; }
      r.a.needsUpdate = true; if (k < 1) return true; r.done?.(); return false;
    });
  }
  // is there a foil round the lock at this point already?
  foiled(point, width) { const q = point.clone().applyMatrix4(this.head.matrix.clone().invert()), l = new THREE.Line3(), n = new THREE.Vector3(); for (const i of this.items) if (i.kind === 'foil') for (let k = 1; k < i.data.pts.length; k++) { l.start.fromArray(i.data.pts[k - 1]); l.end.fromArray(i.data.pts[k]); if (l.closestPointToPoint(q, true, n).distanceTo(q) < ((Array.isArray(i.data.w) ? Math.max(...i.data.w) : i.data.w) + width) * .5) return true; } return false; }
  // A sheet of foil round one lock: it follows the lock from just below the root, lies on top of the hair around it, and is folded at the sides and the bottom.
  // When she bows or turns her head, her hair stays on her back. A foil lies on that hair: it moves as far as its lock has moved since it was laid.
  lead() {
    for (const i of this.items) {
      const D = i.data, u = i.o.geometry?.userData.u; if (!D?.rest || !u || this.rolls?.some(r => r.i === i)) continue; const now = this.way?.(D.g, D.arcs), n = D.arcs.length; if (!now) continue;
      const a = i.o.geometry.attributes.position, s = i.lead ||= { base: a.array.slice(), d: new Float32Array(n * 3), put: new Float32Array(n * 3), e: new Float32Array(n * 3) }; let far = 0;
      for (let k = 0; k < n; k++) for (let e = 0; e < 3; e++) { const at = q => now[Math.max(0, Math.min(n - 1, q)) * 3 + e] - D.rest[Math.max(0, Math.min(n - 1, q)) * 3 + e], v = (at(k - 1) + 2 * at(k) + at(k + 1)) / 4; s.d[k * 3 + e] += (Math.max(-.12, Math.min(.12, v)) - s.d[k * 3 + e]) * .3; far = Math.max(far, Math.abs(s.d[k * 3 + e] - s.put[k * 3 + e])); }
      if (far < .0008) continue; s.put.set(s.d); const A = a.array; for (let v = 0, q = 0; v < u.length; v++, q += 3) { const x = u[v] * (n - 1), j = Math.min(n - 2, x | 0), f = x - j; for (let e = 0; e < 3; e++) A[q + e] = s.base[q + e] + s.d[j * 3 + e] * (1 - f) + s.d[j * 3 + 3 + e] * f; } a.needsUpdate = true;
    }
  }
  foil(line, width, centre) {
    if (!line || line.length < 3 || this.items.filter(i => i.kind === 'foil').length > 39) return; const back = this.head.matrix.clone().invert(), v = p => p.clone().applyMatrix4(back), c = v(centre), pts = []; let d = 0;
    for (let i = 0; i < line.length; i++) { const p = v(line[i].p); if (i) d += p.distanceTo(v(line[i - 1].p)); if (d < .022) continue; if (d > .5) break; pts.push([p.x, p.y, p.z]); } if (pts.length < 2) return; this.put('foil', null, v(line[0].p), v(line[0].p).sub(c).normalize(), { pts, w: width + .022, c: c.toArray(), seed: (this.sheets = (this.sheets || 0) + 1) });
  }
  // the same, but fitted round a slice from hair.slice(): as wide as the painted hair, just on top of it
  packet({ pts, width, g, arcs, rest }, centre) { if (this.items.filter(i => i.kind === 'foil').length > 39) return; const c = centre.clone().applyMatrix4(this.head.matrix.clone().invert()); this.put('foil', null, pts[0], pts[0].clone().sub(c).normalize(), { pts: pts.map(p => p.toArray()), w: width.map(w => w + .007), c: c.toArray(), ...(rest ? { g, arcs, rest } : null), seed: (this.sheets = (this.sheets || 0) + 1) }); }
  // Real models from tools.glb. find(name) gives the original, which stays where it is.
  use(find) {
    const own = n => { try { const o = find(n); return o && !o.userData.standin ? o : null; } catch { return null; } }, f = own('foil_packet'), k = own('clip');
    if (f) { const P = [], N = [], U = [], I = [], v = new THREE.Vector3(), up = f.parent; let mat = null; f.updateMatrixWorld(true); const inv = f.matrixWorld.clone().invert(), m4 = new THREE.Matrix4(), n3 = new THREE.Matrix3(); f.traverse(m => { if (!m.isMesh) return; const g = m.geometry, a = g.attributes, at = P.length / 3; m4.multiplyMatrices(inv, m.matrixWorld); n3.getNormalMatrix(m4); mat ||= m.material; for (let i = 0; i < a.position.count; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(m4); P.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, i).applyMatrix3(n3).normalize(); N.push(v.x, v.y, v.z); U.push(a.uv ? a.uv.getX(i) : 0, a.uv ? a.uv.getY(i) : 0); } const x = g.index; for (let i = 0; i < (x ? x.count : a.position.count); i++) I.push(at + (x ? x.getX(i) : i)); }); void up;
      let W = 0, L = 0; for (let i = 0; i < P.length; i += 3) { W = Math.max(W, Math.abs(P[i])); L = Math.max(L, -P[i + 1]); } if (L > .02 && mat) { this.model = { P, N, U, I, W, L }; this.foilMat = mat.clone(); this.foilMat.side = THREE.DoubleSide; this.foilMat.roughness = Math.max(.34, mat.roughness ?? 0); } }
    if (k) { const c = k.clone(true), g = new THREE.Group(); c.visible = true; c.position.set(0, 0, 0); c.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0))); g.add(c); g.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); this.clipProto = g; this.realClip = true; }
  }
  // the hair module puts its own simple clips in the scene and moves them along: they get the real model as their shape
  dress() {
    if (!this.realClip) return; const h = this.head.matrix.elements; for (const o of this.scene.children) {
      if (o.name !== 'sectionClip') continue; const u = o.userData; if (!u.model) { u.model = this.clipProto.clone(true); o.children.forEach(c => { c.visible = false; }); o.add(u.model); u.model.position.z = -.0145; u.model.rotation.set(0, .175, 0, 'ZYX'); }   // the jaws sit in the rolled-up hair (its top is 1 cm below the module's clip), the handle follows her head
      const e = o.matrix.elements; if (!u.turned && (e[12] || e[14])) { u.turned = true; if (e[0] * h[8] + e[1] * h[9] + e[2] * h[10] > -.1) u.model.rotation.z = Math.PI; }   // the handle points to the back, never over her face
    }
  }
  // foil_packet from tools.glb, bent along the lock; a long lock gets two or three, one below the other
  wrap({ pts, w, c, seed = 1 }) {
    const M = this.model, path = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3().fromArray(p))), len = path.getLength(), n = Math.max(1, Math.round(len / .19)), R = 40, T = [], mid = new THREE.Vector3().fromArray(c), [w0, w1] = Array.isArray(w) ? w : [w, w * 1.3];
    for (let i = 0; i <= R; i++) { const u = i / R, p = path.getPointAt(u), t = path.getTangentAt(u), o = p.clone().sub(mid); if (p.y < mid.y) o.y *= .25; o.addScaledVector(t, -o.dot(t)).normalize(); T.push({ p, t, o, s: new THREE.Vector3().crossVectors(o, t).normalize() }); }
    const V = M.P.length / 3, pos = new Float32Array(V * n * 3), nor = new Float32Array(V * n * 3), uv = new Float32Array(V * n * 2), along = new Float32Array(V * n), idx = new Uint32Array(M.I.length * n), q = new THREE.Vector3(), r = new THREE.Vector3();
    for (let k = 0; k < n; k++) { for (let i = 0; i < V; i++) { const x = M.P[i * 3], y = M.P[i * 3 + 1], z = M.P[i * 3 + 2], u = Math.min(1, Math.max(0, (k - .04 * k + -y / M.L * 1.04) / n)), a = u * R, j = Math.min(R - 1, Math.floor(a)), f = a - j, A = T[j], B = T[j + 1], X = x / M.W * (w0 + (w1 - w0) * u) / 2, xx = x / M.W, yy = (k - y / M.L) * 15, bump = Math.sin(yy * 5.1 + 2.3 * Math.sin(xx * 3.1 + seed) + seed) * Math.sin(xx * 4.3 + yy * 1.7 + seed * 2.1) * .0011 + Math.sin(yy * 11.7 - xx * 6.1 + seed * 3.7) * Math.sin(yy * 3.3 + xx * 9.7) * .0006, H = z + .0035 + (n - k) * .0012 + bump * (1 - xx * xx * .6), nx = M.N[i * 3], ny = M.N[i * 3 + 1], nz = M.N[i * 3 + 2], e = (k * V + i) * 3; along[k * V + i] = u;
      q.set(0, 0, 0).addScaledVector(A.p, 1 - f).addScaledVector(B.p, f).addScaledVector(A.s, X * (1 - f)).addScaledVector(B.s, X * f).addScaledVector(A.o, H * (1 - f)).addScaledVector(B.o, H * f); pos[e] = q.x; pos[e + 1] = q.y; pos[e + 2] = q.z; r.set(0, 0, 0).addScaledVector(A.s, nx).addScaledVector(A.t, -ny).addScaledVector(A.o, nz).normalize(); nor[e] = r.x; nor[e + 1] = r.y; nor[e + 2] = r.z; uv[(k * V + i) * 2] = M.U[i * 2]; uv[(k * V + i) * 2 + 1] = M.U[i * 2 + 1]; } for (let i = 0; i < M.I.length; i++) idx[k * M.I.length + i] = M.I[i] + k * V; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); this.crease(g, nor); g.userData.u = along; return g;
  }
  // light on the crinkles: the new slope of the sheet, but the side it faces stays that of the model
  crease(g, was) { g.computeVertexNormals(); const a = g.attributes.normal.array; for (let i = 0; i < a.length; i += 3) if (a[i] * was[i] + a[i + 1] * was[i + 1] + a[i + 2] * was[i + 2] < 0) { a[i] *= -1; a[i + 1] *= -1; a[i + 2] *= -1; } }
  sheet(data) {
    if (this.model) return this.wrap(data); const { pts, c, seed } = data, w = Array.isArray(data.w) ? data.w[0] : data.w;
    const path = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3().fromArray(p))), len = path.getLength(), N = Math.max(20, Math.round(len * 190)), C = 11, pos = [], idx = [], p = new THREE.Vector3(), t = new THREE.Vector3(), o = new THREE.Vector3(), s = new THREE.Vector3(), mid = new THREE.Vector3().fromArray(c), n = (a, b) => { const q = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453; return (q - Math.floor(q)) * 2 - 1; };
    for (let i = 0; i <= N; i++) { const u = i / N; path.getPointAt(u, p); path.getTangentAt(u, t); o.copy(p).sub(mid); if (p.y < mid.y) o.y *= .25; o.addScaledVector(t, -o.dot(t)).normalize(); s.crossVectors(t, o).normalize(); for (let j = 0; j <= C; j++) { const x = j / C * 2 - 1, fold = Math.max(0, Math.abs(x) - .82) / .18, h = .0125 - .004 * x * x + .00075 * n(i, j) + .0012 * Math.sin(u * len * 60 + x * 2 + seed) - fold * .0045 + (u > .97 ? (u - .97) * .1 : 0); const q = p.clone().addScaledVector(s, x * w / 2 * (1 + .3 * u * u) + (j && j < C ? .0011 * n(j, i + 9) : 0)).addScaledVector(o, h).addScaledVector(t, i && i < N ? .0013 * n(i + 5, j + 3) : 0); pos.push(q.x, q.y, q.z); if (i < N && j < C) { const a = i * (C + 1) + j; idx.push(a, a + C + 1, a + 1, a + 1, a + C + 1, a + C + 2); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = g.toNonIndexed(); g.dispose(); f.computeVertexNormals(); return f;   // flat facets: that is how crinkled foil catches the light
  }
  remove(f) { this.items = this.items.filter(i => { if (!f(i)) return true; this.head.remove(i.o); if (i.kind === 'foil') i.o.geometry.dispose(); return false; }); }
  save() { return this.items.map(({ kind, id, p, out, data }) => ({ kind, id, p, out, data })); }
  load(l) { this.remove(() => true); const v = a => new THREE.Vector3().fromArray(a); l.forEach(i => this.put(i.kind, i.id, v(i.p), v(i.out), i.data)); }
  // under a towel nothing of it may stick out: her own clips and foils, and the clips of the hair module
  shown(on) { this.head.visible = on; if (!on) this.hideLines(); for (const o of this.scene.children) if (o.name === 'sectionClip') { if (!on) { o.userData.was = o.visible; o.visible = false; } else if (o.userData.was !== undefined) { o.visible = o.userData.was; delete o.userData.was; } } }
  dispose() { this.remove(() => true); for (const o of [this.head, this.guide, this.line, this.done, this.ring?.gold, this.ring?.dark]) if (o) { this.scene.remove(o); o.geometry?.dispose(); o.material?.dispose?.(); } }
  follow(m) { this.dress(); this.rollOn(); this.lead(); if (m) { this.head.matrix.copy(m); this.head.matrixWorldNeedsUpdate = true; } }
}
