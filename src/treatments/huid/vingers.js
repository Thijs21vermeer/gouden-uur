// The player's gloved hands on her skin: two index fingers that press from both sides, or one hand with something in it.
// The hands themselves are src/hands/gloves.js; here is only where they go and what the matter has to flow around.
import * as THREE from 'three';
import { createGloves } from '../../hands/gloves.js';
import { GRIPS } from '../../hands/grips.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// What the glove itself does with `squeeze` (gloves.js, place): it goes this deep, and at 1 the tips are this far from the middle.
const DIP = 0.0009, DICHT = 0.0031;

// The index fingers come a little steeper than in 'twee' and 'vinger': they stay out of the picture and out of her face.
GRIPS.knijp = { ...GRIPS.twee, lean: 0.45, from: [0.80, 0.50, 0.72] };
GRIPS.dep = { ...GRIPS.vinger, touch: 'pad', from: [0.50, 0.62, 1.05] };

// Where the arm runs off in the plane of the skin, seen from `right`: a tool lies like this in the hand, a finger like that (grips.js, gloves.js).
const LOOP = { tool: Math.atan2(-0.69, 0.72), dep: Math.atan2(-0.62, 0.50) };
// From which side of the picture a hand may come: 0 is the right edge, -90 the lower edge, -180 the left edge.
const KANT = [-45, -62, -28, -80, -98, -116, -134, -152].map(v => v * Math.PI / 180), RX = 36, RY = 22;

/** Bends a handle at the neck, about X: the part near the skin stays as it is. */
function buig(g, m, hoek, z0 = 0.009, z1 = 0.022) {
  const o = g.clone(), P = g.attributes.position, N = g.attributes.normal, p = new Float32Array(P.count * 3), n = new Float32Array(P.count * 3), v = V(), y0 = 0.0005; m.updateMatrix(); const inv = m.matrix.clone().invert(), nm = new THREE.Matrix3().getNormalMatrix(m.matrix), ni = new THREE.Matrix3().getNormalMatrix(inv);
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrix); const s = Math.min(1, Math.max(0, (v.z - z0) / (z1 - z0))), a = -hoek * s * s * (3 - 2 * s), c = Math.cos(a), q = Math.sin(a), y = v.y - y0, z = v.z - z0; v.set(v.x, y0 + y * c - z * q, z0 + y * q + z * c).applyMatrix4(inv).toArray(p, i * 3); v.fromBufferAttribute(N, i).applyMatrix3(nm); v.set(v.x, v.y * c - v.z * q, v.y * q + v.z * c).applyMatrix3(ni).normalize().toArray(n, i * 3); }
  o.setAttribute('position', new THREE.BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.BufferAttribute(n, 3)); return o;
}

export class Vingers {
  static async maak(ctx) { return new Vingers(ctx, await createGloves({ renderer: ctx.look.renderer, scene: ctx.stage })); }
  constructor(ctx, gloves) {
    this.o = V(); this.w = 1; this.phi = null; this.kaal = false; this.vak = new Uint8Array(RX * RY); this.meet = { rust: 0, werk: 0, plek: 0, eind: 0, kaal: 0, n: 0 }; this.ctx = ctx; this.g = gloves; this.p = V(); this.uit = 0; this.heeft = null; this.kast = {}; this.solids = []; this.caps = []; gloves.hide();
    for (const h of [gloves.R, gloves.L]) for (const c of h.caps) if (/^f2_[23]$/.test(c.bone.name)) this.caps.push({ h, c, s: { a: V(), b: V(), r: c.r * 0.78 } });
  }
  get aan() { return this.g.visible; }
  /** Two fingers. point, normal, right: world. gap: metres from the middle to each tip, deep: metres into the skin, off: metres above it, k: how hard, 0..1. */
  druk(point, normal, right, { gap, deep, off = 0, k, glide = 0.02 }) {
    const s = Math.min(0.9, Math.max(0, k)), dip = DIP * s - 0.0012 * (1 - Math.min(1, s * 12)); this.neem(null); this.g.show('knijp'); this.p.copy(point).addScaledVector(normal, off - deep + dip); this.g.place(this.p, normal, s, { right, spread: (gap - DICHT * s) / (1 - s), glide }); this.uit = 0;
  }
  /** One finger with something soft under it. */
  dep(point, normal, right, k, glide = 0.03) { this.neem(null); this.g.show('dep'); this.zet(point, normal, k, LOOP.dep, { glide }); }
  /** Something in the hand. o: model node, pose, r (half the thickness of the handle), ver (metres further back than the grip itself), lean, bocht (radians: the neck is bent this far, so that the working end lies flat). */
  neem(naam, o) {
    if (this.heeft === naam) return; this.heeft = naam; this.armen = null; if (!naam) { this.g.hold(null); return; } let t = this.kast[naam];
    if (!t) {
      const node = o.node.clone(true); node.position.set(0, 0, 0); node.quaternion.identity(); node.visible = true; if (o.bocht) node.traverse(m => { if (m.isMesh) m.geometry = buig(m.geometry, m, o.bocht); }); node.traverse(m => { m.visible = true; m.frustumCulled = false; if (m.isMesh) m.castShadow = true; });
      t = this.kast[naam] = new THREE.Group(); t.add(node); const b = o.bocht || 0, ver = o.ver || 0; node.position.set(0, -Math.sin(b) * ver, -Math.cos(b) * ver - (o.schuif || 0)); const l = o.lean, D = V(-Math.sin(l) * 0.72, Math.sin(l) * 0.69, -Math.cos(l)).normalize(), Y = V(0.5, 0, 0.8); Y.addScaledVector(D, -Y.dot(D)).normalize(); const G = new THREE.Matrix4().makeBasis(V().crossVectors(Y, D), Y, D), w = V(0.72, -0.69, 0).normalize(), z = o.plat ? w : D.clone().negate(), y = o.plat ? V(0, 0, 1) : V().crossVectors(z, V(1, 0, 0)).normalize(); t.ver = ver ? V(0, -Math.sin(b) * ver, -Math.cos(b) * ver) : null; t.quaternion.setFromRotationMatrix(G.invert().multiply(new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z)));
      t.armen = ['a', 'b'].map(k => { let r = null; node.traverse(m => { if (m.name.endsWith('_arm_' + k)) r = m; }); return r; }).filter(Boolean);
    }
    this.armen = t.armen; this.g.hold(t, o.r);
  }
  /** The tool in the hand, its working point at `point`; with o.ons the hand also looks for the side where it hides least of her face. dicht: tweezers closed, 0..1. */
  tool(naam, o, point, normal, right, k, { glide = 0.02, dicht = 0 } = {}) {
    this.neem(naam, o); this.gez = o.ons || 0; this.g.show(o.pose);
    this.armen?.forEach((a, i) => { a.rotation.y = (i ? -1 : 1) * 0.02147 * dicht; }); this.zet(point, normal, k, LOOP.tool, { glide, lean: o.lean }, !!o.ver); }
  // ---- in the picture. The skin does not know what the camera sees: on a slanted cheek the arm would run right past the lens. So the side it comes
  // from is chosen on the screen: the right, lower or left edge, where hand and arm cover least and never the place that is being worked on.
  /** `right` for the hand, so that its arm runs to angle phi on the screen. */
  naar(phi, loop, n) { const M = this.ctx.look.camera.matrixWorld, A = V().setFromMatrixColumn(M, 0).multiplyScalar(Math.cos(phi)).addScaledVector(V().setFromMatrixColumn(M, 1), Math.sin(phi)); A.addScaledVector(n, -A.dot(n)); if (A.lengthSq() < 0.01) return V().setFromMatrixColumn(M, 0); return A.normalize().applyAxisAngle(n, -loop); }
  /** langs: the tool is held further back (o.ver) than its grip, so that the hand itself stays out of the picture. */
  zet(point, normal, k, loop, opt, langs = false) {
    const g = this.g, n = V().copy(normal).normalize(), doe = phi => { const right = this.naar(phi, loop, n); g.place(point, n, k, { right, ...opt }); if (!langs || !g.R.goal || !g.R.grip) return; const t = this.kast[this.heeft], o = g.R.grip, e = V().copy(t.ver).applyQuaternion(t.quaternion).multiply(o.scale).applyQuaternion(o.quaternion).multiply(g.R.object.scale).applyQuaternion(g.R.goal.q); g.place(V().copy(point).sub(e), n, k, { right, ...opt }); };
    const h = g.R, vast = h.goal && h.object && h.caps?.length; if (vast && (this.phi === null || this.t - (this.gekozen ?? -1) > 0.12)) {
      const was = h.object.visible, P = h.object.position.clone(), Q = h.object.quaternion.clone(), M = new THREE.Matrix4(); let best = null, min = 1e9; this.gekozen = this.t;
      for (const f of KANT) { doe(f); M.compose(h.goal.p, h.goal.q, h.object.scale); const o = this.dekt([h], () => M, point, loop === LOOP.dep), c = o.vlak + (o.plek ? 0.6 : 0) + (o.eind ? 1 : 0) + (this.gez ? 0.55 * o.gez : 0) + 0.05 * Math.abs(f - KANT[0]) - (f === this.keus ? 0.03 : 0); if (c < min) { min = c; best = f; } }
      if (this.phi === null || !was) this.phi = best; this.keus = best; h.object.visible = was; h.object.position.copy(P); h.object.quaternion.copy(Q);
    }
    if (this.phi === null) this.phi = KANT[0]; doe(this.phi);
  }
  /** What a hand would cover: vlak (part of the picture), plek (does it lie over the place of work), eind (is the arm cut off in view). waar: its matrix. */
  dekt(handen, waar, point, vinger) {
    const C = this.ctx.look.camera, W = C.matrixWorldInverse, tan = Math.tan((C.fov || 26) * Math.PI / 360), asp = C.aspect || 1.6, G = this.vak.fill(0), a = V(), b = V(), p = V(), pt = V().copy(point).applyMatrix4(W), pu = pt.x / -pt.z / tan, pv = pt.y / -pt.z / tan, pr = 0.0035 / -pt.z / tan; let plek = false, eind = false;
    for (const h of handen) {
      const inv = new THREE.Matrix4().copy(h.object.matrixWorld).invert(), M = waar(h), arm = h.shape?.joints?.e, L = h.caps.map(c => ({ a: a.copy(c.a).applyMatrix4(c.bone.matrixWorld).applyMatrix4(inv).clone(), b: b.copy(c.b).applyMatrix4(c.bone.matrixWorld).applyMatrix4(inv).clone(), r: c.r, tip: /^f2_[23]$/.test(c.bone.name) })); if (arm) L.push({ a: V(), b: arm.clone().normalize().multiplyScalar(0.6), r: 0.038, arm: true });
      for (const c of L) {
        a.copy(c.a).applyMatrix4(M).applyMatrix4(W); b.copy(c.b).applyMatrix4(M).applyMatrix4(W); const n = Math.max(2, Math.ceil(a.distanceTo(b) / 0.007)); let binnen = false, door = false;
        for (let i = 0; i <= n; i++) { p.lerpVectors(a, b, i / n); const z = -p.z; if (z < 0.022) { door = true; if (binnen) eind = true; binnen = false; continue; } const u = p.x / z / tan, v = p.y / z / tan, r = c.r / z / tan; binnen = Math.abs(u) < asp + r * 0.3 && Math.abs(v) < 1 + r * 0.3; if (!binnen) continue; if (i === n && c.arm) eind = true;
          if (!(vinger && c.tip) && Math.hypot(u - pu, v - pv) < r + pr && z < -pt.z + 0.004) plek = true;
          const x0 = Math.max(0, Math.floor(((u - r) / asp + 1) / 2 * RX)), x1 = Math.min(RX - 1, Math.floor(((u + r) / asp + 1) / 2 * RX)), y0 = Math.max(0, Math.floor((v - r + 1) / 2 * RY)), y1 = Math.min(RY - 1, Math.floor((v + r + 1) / 2 * RY)); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const du = ((x + 0.5) / RX * 2 - 1) * asp - u, dv = (y + 0.5) / RY * 2 - 1 - v; if (du * du + dv * dv < r * r) G[y * RX + x] = 1; } }
      }
    }
    let k = 0; for (const x of G) k += x; let gez = 0; if (this.gez) { const U = this.ctx.client.skin.surface, m = U.toWorld(V(U.mid.x, U.mid.y - 0.35 * U.gap, U.mid.z)).applyMatrix4(W), q = -m.z * tan, mu = m.x / q, mv = m.y / q, ru = 1.05 * U.gap / q, rv = 1.55 * U.gap / q; let n = 0; for (let y = 0; y < RY; y++) for (let x = 0; x < RX; x++) { const du = (((x + 0.5) / RX * 2 - 1) * asp - mu) / ru, dv = ((y + 0.5) / RY * 2 - 1 - mv) / rv; if (du * du + dv * dv < 1) { n++; gez += G[y * RX + x]; } } gez /= n || 1; }
    return { vlak: k / G.length, plek, eind, gez };   // gez: part of her face
  }
  /** Thumb and index finger hold the edge of something thin at a world point: it sits at the fingertips, for the index finger reaches past the thumb. n: towards the viewer, right: to the right in the picture. */
  knijp(w, n, right) {
    if (this.heeft !== 'rand') { this.heeft = 'rand'; this.armen = null; this.g.hold(null, 0.0011); } this.g.show('pincet'); const l = 0.55, rx = V().copy(right).addScaledVector(n, -right.dot(n)).normalize(), up = V().crossVectors(n, rx), D = V().copy(n).multiplyScalar(-Math.cos(l)).addScaledVector(rx, -Math.sin(l) * 0.72).addScaledVector(up, Math.sin(l) * 0.69).normalize(); this.g.place(V().copy(w).addScaledVector(D, 0.0365).addScaledVector(rx, 0.0080).addScaledVector(up, -0.0015), n, 1, { right, glide: 0.012, lean: l });
  }
  /** The mask brush: its hairs lie down under pressure (k), and carry this much paint. */
  haren(k, lading, kleur) {
    const t = this.kast.kwast; if (!t) return; if (!t.haar) { t.traverse(m => { if (/bristles/.test(m.name) && m.morphTargetInfluences) t.haar = m; }); const g = new THREE.SphereGeometry(1, 28, 18), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), w = 1 + 0.16 * Math.sin(x * 9 + z * 4) + 0.10 * Math.sin(y * 13 + x * 5); P.setXYZ(i, x * w, y * w, z * (z < 0 ? 0.7 : 1.5)); } g.computeVertexNormals(); const n = t.children[0]; t.klodder = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.12 })); t.klodder.castShadow = true; t.klodder.position.set(0, 0, 0.0034); n.add(t.klodder); }
    if (t.haar) { const D = t.haar.morphTargetDictionary || {}, I = t.haar.morphTargetInfluences; if ('bend' in D) I[D.bend] = 0.8 * k; if ('splay' in D) I[D.splay] = 0.55 * k; } const s = 0.35 + 0.65 * lading; t.klodder.scale.set(0.0072 * (0.75 + 0.25 * s), 0.0030 * s * (1 - 0.35 * k), 0.0046 * s); t.klodder.material.color.setRGB(...kleur.nat); t.klodder.material.metalness = kleur.metaal * 0.5;
  }
  /** Everything the hand may ever hold, for one frame in the picture: so its programs and pictures are there before the first touch. */
  warm(aan, wat, waar) {
    if (!aan) { this._warm?.removeFromParent(); this._warm = null; return; } const g = this._warm = new THREE.Group(); for (const [naam, o] of wat) { this.neem(naam, o); const t = this.kast[naam]; if (naam === 'kwast') this.haren(0, 1, { nat: [0.8, 0.4, 0.4], metaal: 0.4 }); const c = t.clone(true); c.position.copy(waar); g.add(c); } this.neem(null); this.ctx.stage.add(g);
  }
  weg() { if (this.g.visible) this.g.hide(); this.solids.length = 0; this.o.set(0, 0, 0); this.w = 1; this.phi = null; this.kaal = false; for (const h of [this.g.R, this.g.L]) if (h) h._o = null; }
  /** werkt: the button is down. rust: for how long the pointer has been still. A hand that does nothing, or while the view moves, goes back out of the picture. */
  update(dt, werkt = true, rust = 0, punt = null) {
    const C = this.ctx.look.camera, H = [this.g.R, this.g.L].filter(h => h?.object); this.t = (this.t || 0) + dt; for (const h of H) if (h._o) { if (h.object.visible) h.object.position.sub(h._o); h._o = null; }
    if (this.phi !== null && this.keus !== undefined) this.phi += (this.keus - this.phi) * (1 - Math.exp(-dt / 0.10));
    const c = this._c ||= { p: V().setFromMatrixPosition(C.matrixWorld), z: V().setFromMatrixColumn(C.matrixWorld, 2), v: 0 }, p = V().setFromMatrixPosition(C.matrixWorld), z = V().setFromMatrixColumn(C.matrixWorld, 2); c.v = Math.max((p.distanceTo(c.p) + 0.2 * z.distanceTo(c.z)) / Math.max(dt, 0.004), c.v * Math.exp(-dt / 0.05)); c.p.copy(p); c.z.copy(z);
    this.g.update(dt, C); const U = this.ctx.client.skin.surface; this.solids.length = 0; const doel = werkt ? 0 : c.v > 0.05 || rust > 0.4 ? 1 : 0; this.w += (doel - this.w) * (1 - Math.exp(-dt / (doel ? 0.09 : 0.05))); if (this.w < 0.005) this.w = 0; this.o.set(0, 0, 0); if (!this.g.visible) return;
    if (this.w > 0) { const phi = this.phi ?? KANT[0], ver = this.w * (0.05 + 0.62 * p.distanceTo(H[0].object.position)); this.o.setFromMatrixColumn(C.matrixWorld, 0).multiplyScalar(Math.cos(phi) * ver).addScaledVector(V().setFromMatrixColumn(C.matrixWorld, 1), Math.sin(phi) * ver); for (const h of H) if (h.object.visible) { if (this.w > 0.97) { h.object.visible = false; continue; } h._o = this.o.clone(); h.object.position.add(h._o); h.object.updateMatrixWorld(true); h.shade?.(C); } }
    // too much in the way after all: then only the tool, or only the pad
    const zien = H.filter(h => h.object.visible && h.caps?.length), wat = this.g.name; if (zien.length && wat !== 'pincet_rand' && punt) { const d = this.dekt(zien, h => h.object.matrixWorld, punt, wat === 'dep' || wat === 'knijp'); this.dek = d; if (wat !== 'knijp') this.kaal = d.eind || d.plek || d.vlak > (this.kaal ? 0.15 : 0.18); const m = this.meet; m.n++; if (this.kaal) m.kaal++; else { const k = werkt ? 'werk' : 'rust'; m[k] = Math.max(m[k], d.vlak); if (d.plek) m.plek++; if (d.eind) m.eind++; } } else { this.dek = null; if (!punt) this.kaal = false; }
    if (H[0].mesh) H[0].mesh.visible = !this.kaal; if (!this.g.visible || this.kaal) return;
    for (const { h, c, s } of this.caps) { if (!h.object.visible) continue; U.toRest(s.a.copy(c.a).applyMatrix4(c.bone.matrixWorld), s.a); U.toRest(s.b.copy(c.b).applyMatrix4(c.bone.matrixWorld), s.b); this.solids.push(s); }
  }
  dispose() { this.g.dispose(); }
}
