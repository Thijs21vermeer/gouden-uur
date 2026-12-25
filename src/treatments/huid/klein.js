// The two things that are not cream: a hard little pearl that jumps out and rolls, and a hair that was rolled up under the skin.
// Head rest space, metres. Both fit in ctx.feel.keep(): step(dt), dispose().
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// the hops of the pearl: seconds, from and to (share of the whole way), how high in metres, how loud it lands; then it rolls on for ROL seconds
const HOPS = [[0.27, 0, 0.52, 0.0078, 1], [0.13, 0.52, 0.66, 0.0014, 0.5], [0.07, 0.66, 0.72, 0.0004, 0.25]], ROL = 1.1;
export class Parel {
  constructor({ surface, gravity, radius }) {
    Object.assign(this, { surface, gravity, r: radius }); this.weg = []; this.t = 0; this.lang = 0; this.tikken = 0; this.mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 24), new THREE.MeshPhysicalMaterial({ color: 0xfff4e0, roughness: 0.24, clearcoat: 0.8, clearcoatRoughness: 0.12, sheen: 0.4, sheenColor: new THREE.Color(0xffe9d6) })); this.mesh.name = 'huid_parel'; this.mesh.castShadow = true; this.mesh.visible = false; this.n = 0;
  }
  /**
   * It jumps: one high hop, two small ones, and then it rolls to rest. The way is laid out over her skin beforehand and only depends on the time,
   * so it is the same at every frame rate and it always ends on her skin, less than 20 mm away. dir: where it goes, as seen from her skin.
   */
  spring(at, dir, rand, normal = dir) {
    const N = V().copy(normal).normalize(), g = this.gravity, T = V().copy(dir).addScaledVector(N, -dir.dot(N)); if (T.lengthSq() > 1e-8) T.normalize(); T.addScaledVector(V().copy(g).addScaledVector(N, -g.dot(N)).multiplyScalar(1 / 9.8), 0.9); T.x += (rand() - 0.5) * 0.3; T.y += (rand() - 0.5) * 0.3; T.addScaledVector(N, -T.dot(N)); if (T.lengthSq() < 1e-6) T.set(0, -1, 0); T.normalize(); const zij = V().crossVectors(N, T), bocht = (rand() - 0.5) * 0.5;
    const weg = this.weg = [], q = V().copy(at), n = V().copy(N), STUK = 0.0006; let S = this.surface(q, 0.012); if (S && Math.abs(S.d) < 0.006) { q.addScaledVector(S.normal, -S.d); n.copy(S.normal); } weg.push({ p: q.clone(), n: n.clone() });
    for (let i = 1; i * STUK < 0.0186; i++) { const k = i * STUK / 0.0186, t = V().copy(T).addScaledVector(zij, bocht * k * k * 2); t.addScaledVector(n, -t.dot(n)).normalize(); q.addScaledVector(t, STUK); S = this.surface(q, 0.008); if (!S || Math.abs(S.d) > 0.0016 || S.normal.dot(n) < 0.80) break; q.addScaledVector(S.normal, -S.d); n.copy(S.normal); weg.push({ p: q.clone(), n: n.clone() }); }
    this.lang = (weg.length - 1) * STUK; this.t = 0; this.tikken = 0; this.weggaand = null; this.n = 1; this.awake = true; this.mesh.visible = true; this.zet(0);
  }
  /** Where it is after t seconds: how far along its way, 0..1, and how high over the skin. */
  static baan(t) { let a = 0; for (const [duur, s0, s1, hoog] of HOPS) { if (t < a + duur) { const u = (t - a) / duur; return [s0 + (s1 - s0) * u, hoog * 4 * u * (1 - u), 0]; } a += duur; } const u = clamp((t - a) / ROL); return [0.72 + 0.28 * (1 - (1 - u) ** 3), 0, u]; }
  zet(t) {
    const [s, h] = Parel.baan(t), W = this.weg, x = s * (W.length - 1), i = Math.min(W.length - 1, x | 0), k = Math.min(W.length - 1, i + 1), f = x - i, m = this.mesh.position, n = (this.nn ||= V()).copy(W[i].n).lerp(W[k].n, f).normalize(); m.copy(W[i].p).lerp(W[k].p, f); const S = this.surface(m, 0.008); m.addScaledVector(n, h + this.r * 0.94 - (S ? clamp(S.d, -0.004, 0.004) : 0));   // her skin may have moved since
  }
  /** While it is pressed it already looks out of the opening: deep is how far it still sits in her. */
  kijk(at, out, deep) { const m = this.mesh; m.visible = true; this.awake = false; m.position.copy(at).addScaledVector(out, -this.r * deep); }
  /**
   * When the pad comes to calm her skin, the pearl gets going again by itself: slowly at first, down her face and over the edge, where it falls on the towel.
   * This too is a fixed way in time: the distance after t seconds is 0.5 a t t.
   */
  rol() {
    if (!this.n || this.weggaand) return; const A = this.surface(this.mesh.position, 0.012); if (!A) return this.clear(); const g = this.gravity.clone().normalize(), STUK = 0.0008, n = A.normal.clone(), q = V().copy(this.mesh.position).addScaledVector(n, -A.d), W = [{ p: q.clone(), n: n.clone() }], t = V(), oud = V(Math.sign(q.x) || 1, -0.5, 0);
    for (let i = 0; i < 100; i++) { t.copy(g).addScaledVector(n, -g.dot(n)).addScaledVector(oud, 0.35); t.addScaledVector(n, -t.dot(n)); if (t.lengthSq() < 1e-6) break; t.normalize(); oud.copy(t); q.addScaledVector(t, STUK); const S = this.surface(q, 0.008); if (!S || Math.abs(S.d) > 0.0022 || S.normal.dot(n) < 0.70 || -S.normal.dot(g) < 0.10) break; q.addScaledVector(S.normal, -S.d); n.copy(S.normal); W.push({ p: q.clone(), n: n.clone() }); }
    this.weg = W; this.weggaand = { t: 0, lang: (W.length - 1) * STUK, los: oud.clone(), p: null }; this.awake = true;
  }
  rolStap(dt) {
    const R = this.weggaand, a = 0.11, W = this.weg, m = this.mesh.position; R.t += dt; const s = 0.5 * a * R.t * R.t; if (s < R.lang) { const x = s / R.lang * (W.length - 1), i = x | 0, k = Math.min(W.length - 1, i + 1), f = x - i, n = (this.nn ||= V()).copy(W[i].n).lerp(W[k].n, f).normalize(); m.copy(W[i].p).lerp(W[k].p, f); const S = this.surface(m, 0.008); m.addScaledVector(n, this.r * 0.94 - (S ? clamp(S.d, -0.004, 0.004) : 0)); return; }
    if (!R.p) { R.p = m.clone(); R.t0 = Math.sqrt(2 * R.lang / a); R.v = R.los.multiplyScalar(a * R.t0); } const f = R.t - R.t0; m.copy(R.p).addScaledVector(R.v, f).addScaledVector(this.gravity, 0.5 * f * f); if (f > 0.16) { this.tik?.(0.2); this.clear(); }
  }
  step(dt) {
    if (!this.awake) return; if (this.weggaand) return this.rolStap(dt); const was = this.t; this.t += dt; let a = 0; for (const [duur, , , , klap] of HOPS) { a += duur; if (was < a && this.t >= a) { this.tikken++; this.tik?.(klap); } } this.zet(this.t);
  }
  /** Taken along by a cloth. */
  push(c, radius) { if (!this.n || this.mesh.position.distanceTo(c) > radius) return 0; this.clear(); return 1; }
  clear() { this.n = 0; this.mesh.visible = false; this.awake = false; this.weggaand = null; }
  save() { return this.n && !this.weggaand ? this.mesh.position.toArray() : null; }
  load(d) { if (!d) return this.clear(); this.weggaand = null; this.n = 1; this.mesh.visible = true; const q = V().fromArray(d), S = this.surface(q, 0.012), n = S ? S.normal.clone() : V(0, 0, 1); if (S) q.addScaledVector(n, -S.d); this.weg = [{ p: q, n }]; this.t = 99; this.awake = true; this.zet(99); }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

/** A hair between the pore and the tweezers. It comes out in curls, is pulled straight, and curls up again when it is free. */
export class Haar {
  constructor({ length, colour = 0x3a2a20, radius = 0.00007 }) {
    this.L = length; this.r = radius; this.n = 0; this.krul = 1; this.t = 0; const N = this.N = 96, K = 6, g = new THREE.BufferGeometry(), ix = []; for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(N * K * 3), 3).setUsage(THREE.DynamicDrawUsage)); for (let i = 0; i + 1 < N; i++) for (let j = 0; j < K; j++) { const a = i * K + j, b = i * K + (j + 1) % K; ix.push(a, b, a + K, b, b + K, a + K); } g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.38, sheen: 0.3 })); this.mesh.name = 'huid_haar'; this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.mesh.visible = false; this.K = K;
  }
  /** from the pore (or the loose end) to the tweezers; out: metres that are out; tight 0..1. */
  toon(from, to, normal, out, tight) {
    const { N, K } = this, g = this.mesh.geometry, P = g.attributes.position.array, B = g.attributes.normal.array, d = V().subVectors(to, from), D = d.length(), dir = D > 1e-6 ? d.clone().divideScalar(D) : normal.clone(), u = V(Math.abs(dir.x) < 0.8 ? 1 : 0, Math.abs(dir.x) < 0.8 ? 0 : 1, 0).cross(dir).normalize(), w = V().crossVectors(dir, u); const over = Math.max(0, out - D), turns = 2.6, R = Math.min(0.0030, Math.sqrt(Math.max(0, out * out - D * D)) / (turns * 6.2831853)) * (1 - 0.55 * tight); this.n = 1; this.mesh.visible = true; const pt = (s, o) => { const a = s * turns * 6.2831853 + 0.7, e = Math.sin(Math.PI * clamp(s)) ** 0.6; return o.copy(from).addScaledVector(d, s).addScaledVector(u, Math.cos(a) * R * e).addScaledVector(w, Math.sin(a) * R * e).addScaledVector(normal, -over * 0.10 * Math.sin(Math.PI * s)); };
    const p = V(), q = V(), t = V(), a = V(), b = V(); for (let i = 0; i < N; i++) { const s = i / (N - 1); pt(s, p); pt(s + 0.002, q); t.subVectors(q, p).normalize(); a.crossVectors(t, normal); if (a.lengthSq() < 1e-8) a.copy(u); a.normalize(); b.crossVectors(t, a); const r = this.r * (0.35 + 0.65 * Math.min(1, s * 6)); for (let j = 0; j < K; j++) { const c = j / K * 6.2831853, x = Math.cos(c), y = Math.sin(c), k = (i * K + j) * 3; for (const [m, e] of [[0, 'x'], [1, 'y'], [2, 'z']]) { const v = a[e] * x + b[e] * y; B[k + m] = v; P[k + m] = p[e] + v * r; } } } g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  }
  step() {}
  push() { return 0; }
  clear() { this.n = 0; this.mesh.visible = false; }
  save() { return null; }
  load() { this.clear(); }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
