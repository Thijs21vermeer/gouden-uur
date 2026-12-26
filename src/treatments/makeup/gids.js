// Places on a face, said in the lines of that face (m.land, look/makeup.js), and what is done with them: the soft guide the player may follow, and the hand that puts a ready look on by itself.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** The point at share u of a list of points; past the ends it goes on in the direction of the end. */
export function langs(A, u) {
  if (A.length === 1) return A[0].clone(); const l = [0]; for (let i = 1; i < A.length; i++) l.push(l[i - 1] + A[i].distanceTo(A[i - 1])); const T = l[l.length - 1], s = u * T;
  if (s < 0) { const d = A[0].clone().sub(A[Math.min(2, A.length - 1)]).normalize(); return A[0].clone().addScaledVector(d, -s); } if (s > T) { const n = A.length - 1, d = A[n].clone().sub(A[Math.max(0, n - 2)]).normalize(); return A[n].clone().addScaledVector(d, s - T); } let i = 1; while (i < A.length - 1 && l[i] < s) i++; return A[i - 1].clone().lerp(A[i], (s - l[i - 1]) / Math.max(1e-9, l[i] - l[i - 1]));
}
const reeks = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

/** The face as a map. Every function gives a point in head rest space, close to the skin; q: 'L' (her left, +X) or 'R'. */
const OGEN = [];   // the middle of both eyes, in head rest space
export function kaart(land, touch) {
  OGEN.length = 0; for (const q of ['L', 'R']) { const l = land['lash_' + q]; OGEN.push(l[Math.floor(l.length / 2)].clone()); }
  const at = touch.at, bot = {}, been = q => (bot[q] ??= [langs(land['bone_' + q], -0.55), langs(land['bone_' + q], -0.28), ...land['bone_' + q], langs(land['bone_' + q], 1.12)]), B = q => ({ lash: land['lash_' + q], low: land['lashLow_' + q], crease: land['crease_' + q], bt: land['browTop_' + q], bl: land['browLow_' + q], get bone() { return been(q); }, jaw: land['jaw_' + q] });
  const K = {
    land,
    /** around the eye: u 0 at the inner corner, 1 at the outer one, further on past it; v 0 the lash line, 1 the crease, 2 just under the brow, -1 a finger under the lower lashes */
    oog(q, u, v) {
      const O = B(q), a = langs(O.lash, u); if (v >= 0) { if (v <= 1) return a.lerp(langs(O.crease, u), v); const c = langs(O.crease, u); return c.lerp(langs(O.bl, clamp(u * 0.92 + 0.06, -0.2, 1.25)), (v - 1) * 0.86); }
      const l = langs(O.low, clamp(u, 0, 1)), uit = u > 1 || u < 0 ? langs(O.low, u) : l; return uit.add(V(0, 0.011 * v, 0));
    },
    /** a wing: from the outer corner along the line of the lower lashes, up towards the tail of the brow. s: how far, in metres */
    vleugel(q, s, op = 0) { const O = B(q), n = O.lash.length, e = O.lash[n - 1].clone().lerp(O.low[O.low.length - 1], 0.35), r = O.bl[O.bl.length - 1].clone().sub(e).normalize(), t = O.low[O.low.length - 1].clone().sub(O.low[Math.max(0, O.low.length - 5)]).normalize(), d = t.multiplyScalar(0.55).add(r.multiplyScalar(0.62 + op)).normalize(); return e.addScaledVector(d, s); },
    /** along the cheekbone, u 0 near the nose to 1 at the ear; d metres under it (above it when negative) */
    wang(q, u, d = 0) { const p = langs(B(q).bone, u); p.y -= d; return p; },
    kaak(q, u, d = 0) { const p = langs(B(q).jaw, u); p.y += d; return p; },
    brauw(q, u, v = 0.5) { return langs(B(q).bl, u).lerp(langs(B(q).bt, u), v); },
    /** over the forehead: x from -1 to 1 between the ends of the brows, h 0 just above the brows to 1 at the hair */
    voorhoofd(x, h) { const q = x >= 0 ? 'L' : 'R', p = langs(B(q).bt, clamp(Math.abs(x), 0, 1)); if (Math.abs(x) < 0.2) p.x *= Math.abs(x) / 0.2; p.y += 0.006 + h * 0.042; return touch.onto(V(p.x, p.y, 0.2)); },
    /** the nose: x metres aside, y 0 at the root between the eyes to 1 at the tip */
    neus(x, y) { const a = at.brow_L.y - 0.004, b = at.nose.y; return touch.onto(V(x, a + (b - a) * y, 0.2)); },
    kin(x = 0, y = 0) { const l = land.lipLow, m = l[Math.floor(l.length / 2)], c = touch.at.chin; return touch.onto(V(x, (c ? c.y : m.y - 0.022) + y, 0.2)); },
    /** the lips: u 0 her right corner to 1 her left; upper or lower; v 0 at the outer edge, 1 where they meet */
    lip(boven, u, v) { return langs(boven ? land.lipUp : land.lipLow, u).lerp(langs(boven ? land.lipUpIn : land.lipLowIn, u), v); },
    vrij: (x, y) => touch.onto(V(x, y, 0.2)), spiegel: p => V(-p.x, p.y, p.z), reeks
  };
  return K;
}

/** The parts of her texture that hang together: the face is one of them, the socket behind an open eye another. Worked out once for each head: which part every corner belongs to. */
const EILAND = new WeakMap(), eiland = S => {
  let e = EILAND.get(S); if (e) return e; const I = S.index, p = new Int32Array(S.pos.length / 3); for (let i = 0; i < p.length; i++) p[i] = i; const f = i => { while (p[i] !== i) i = p[i] = p[p[i]]; return i; };
  for (let k = 0; k < I.length; k += 3) { p[f(I[k])] = f(I[k + 1]); p[f(I[k + 2])] = f(I[k + 1]); } for (let i = 0; i < p.length; i++) p[i] = f(i); const n = new Map(); for (const i of p) n.set(i, (n.get(i) || 0) + 1); e = { p, hoofd: [...n].reduce((a, b) => (b[1] > a[1] ? b : a))[0] }; EILAND.set(S, e); return e;
};
/** Is this the socket behind an open eye? A line through it would jump over her cheek. */
export const kas = (h, S) => { if (!OGEN.some(o => o.distanceTo(h.rest) < 0.050)) return false; if (!h.tri) return h.uv.y > 0.45; /* a touch knows no corners, but the socket lies low in the texture */ const e = eiland(S); return e.p[h.tri[0]] !== e.hoofd; };
/** Hits on the skin along a line of points, every `stap` metres: what look/makeup.js wants. Nothing where there is no skin near. */
export function overHuid(look, P, stap = 0.0016, far = 0.022) {
  const S = look.client.skin.surface, uit = [], v = V(); let was = null; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[Math.min(P.length - 1, i + 1)], n = i === P.length - 1 ? 1 : Math.max(1, Math.ceil(a.distanceTo(b) / stap)); for (let k = 0; k < n; k++) { const h = S.nearest(v.copy(a).lerp(b, k / n), far); if (h && !kas(h, S) && (!was || h.rest.distanceTo(was.rest) > stap * 0.35)) uit.push(was = h); } } return uit;
}

/**
 * The guide: soft light lies on her skin where the colour of this step belongs, and disappears where the player has been.
 *   g.zet([{ hits, r }])   g.gedaan(point in head space, radius)   g.deel -> 0..1   g.tik(dt)   g.weg()
 */
export class Gids {
  constructor(look) {
    this.look = look; this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { uT: { value: 0 }, uK: { value: 0 }, uC: { value: new THREE.Color('#ffdc9a') } }, vertexShader: 'attribute float a; attribute float s; varying float vA; varying float vS; void main() { vA = a; vS = s; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float uT, uK; uniform vec3 uC; varying float vA; varying float vS; void main() { float w = 0.78 + 0.22 * sin(vS * 260.0 - uT * 2.6); gl_FragColor = vec4(uC * 0.85, vA * w * uK); }' });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.mesh.name = 'gids'; this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 7; this.P = []; this.doel = 0; this.t = 9; this.sleutel = null;
  }
  get deel() { return this.P.length ? this.P.reduce((n, p) => n + p.vol, 0) / this.P.length : 0; }
  zet(L, sleutel) {
    if (sleutel === this.sleutel) return; this.sleutel = sleutel; this.P = []; if (!L?.length) { this.doel = 0; return; } const S = this.look.client.skin.surface, D = 6, I = [], v = V(); this.V = []; this.a0 = []; const len = []; this.len = len;
    for (const { hits, r } of L) {
      if (hits.length < 2) { if (hits.length === 1) hits.push(hits[0]); else continue; } const m = hits.length, half = hits[m >> 1].rest, buren = L.reduce((n, q) => n + (q.hits !== hits && q.hits.some(o => o.rest.distanceTo(half) < r * 1.2)), 0), dik = clamp(Math.min(0.62 * Math.pow(0.0025 / Math.max(r, 0.0025), 0.88), 0.60 / (1 + 0.8 * buren)), 0.13, 0.62) * (this.look.touch.zone(half) === 'lip' ? 0.5 : 1) /* yellow on the red of the lips soon looks sick */; let s = 0, rij = null;   /* wide ribbons lie over each other: each of them thinner */ hits.forEach((h, i) => {
        const t = hits[Math.min(m - 1, i + 1)].rest.clone().sub(hits[Math.max(0, i - 1)].rest); if (t.lengthSq() < 1e-12) t.set(1, 0, 0); t.normalize(); const z = V().crossVectors(h.restNormal, t).normalize(), nu = this.V.length, eind = Math.min(1, (i + 0.4) / 2, (m - 1 - i + 0.4) / 2), p = { h, r, vol: 0, van: nu }; if (i) s += h.rest.distanceTo(hits[i - 1].rest);
        for (let j = 0; j <= D; j++) { const f = j / D * 2 - 1, q = S.nearest(v.copy(h.rest).addScaledVector(z, f * r * (0.55 + 0.45 * eind)), 0.02) || h; this.V.push(q); this.a0.push(Math.pow(Math.max(0, 1 - f * f), 0.7) * (0.35 + 0.65 * eind) * dik); len.push(s); } if (rij != null) for (let j = 0; j < D; j++) I.push(rij + j, rij + j + 1, nu + j, rij + j + 1, nu + j + 1, nu + j); rij = nu; this.P.push(p);
      });
    }
    const g = this.mesh.geometry, n = this.V.length; this.mesh.geometry = new THREE.BufferGeometry(); g.dispose(); const G = this.mesh.geometry; G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); G.setAttribute('a', new THREE.BufferAttribute(Float32Array.from(this.a0), 1)); G.setAttribute('s', new THREE.BufferAttribute(Float32Array.from(len), 1)); G.setIndex(I); this.D = D; this.doel = 1; this.mat.uniforms.uK.value = 0; this.leg();
  }
  /** where a hit of the still face is now, in head space: also on a lid that has closed */
  nu(h, out = V()) { const p = this.look.touch.skin.now, [a, b, c] = h.tri, [u, v, w] = h.bar; return out.set(p[a * 3] * u + p[b * 3] * v + p[c * 3] * w, p[a * 3 + 1] * u + p[b * 3 + 1] * v + p[c * 3 + 1] * w, p[a * 3 + 2] * u + p[b * 3 + 2] * v + p[c * 3 + 2] * w); }
  leg() { const A = this.mesh.geometry.attributes.position, q = V(); this.V?.forEach((h, i) => { this.nu(h, q).addScaledVector(h.restNormal, 0.00035); A.setXYZ(i, q.x, q.y, q.z); }); A.needsUpdate = true; }
  gedaan(p, r, ruim = 0) { if (!this.P.length) return; const A = this.mesh.geometry.attributes.a, q = V(), D = this.D, t = performance.now(), van = this.wasP && t - this.wasT < 120 && this.wasP.distanceTo(p) < 0.02 ? this.wasP.clone() : null; let nieuw = false; (this.wasP ||= V()).copy(p); this.wasT = t; const pad = van && p.clone().sub(van), lang = pad ? pad.lengthSq() : 0;   /* a quick stroke comes in as a few points: the way between them was drawn too */ for (const P of this.P) { if (P.vol >= 1) continue; this.nu(P.h, q); let d = q.distanceTo(p); if (lang > 1e-10) d = Math.min(d, Math.sqrt(Math.max(0, q.sub(van).lengthSq() - 2 * clamp(q.dot(pad) / lang) * q.dot(pad) + clamp(q.dot(pad) / lang) ** 2 * lang))); if (d < Math.max(P.r * 0.62 + r * 0.8, ruim)) { P.vol = Math.min(1, P.vol + (P.r < 0.003 ? 1 : 0.5));   /* a thin line is there after one stroke, a wide patch is gone over */ for (let j = 0; j <= D; j++) A.setX(P.van + j, this.a0[P.van + j] * (1 - P.vol)); nieuw = true; } } if (nieuw) A.needsUpdate = true; }
  tik(dt) { const U = this.mat.uniforms; U.uT.value += dt; const d = this.doel * (1 - Math.max(0, (this.deel - 0.8) / 0.2)); U.uK.value += (d - U.uK.value) * (1 - Math.exp(-dt / 0.25)); this.mesh.visible = U.uK.value > 0.01; if (this.mesh.visible && (this.t += dt) > 0.07) { this.t = 0; this.leg(); } }
  weg() { this.doel = 0; this.P = []; this.sleutel = null; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mat.dispose(); }
}
