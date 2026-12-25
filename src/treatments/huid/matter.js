// What comes out of a spot: soft cream with a little weight. A small firm plug first, then cream that swells as it leaves the mouth,
// stands up, curls over, lies down on her skin and on itself, and stays there until it is wiped away.
// Fits in ctx.feel.keep(): step(dt), dispose(). All places in head rest space, metres.
import * as THREE from 'three';
import { Klont } from './klont.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }, ss = t => t * t * (3 - 2 * t), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (a, b, x) => ss(clamp((x - a) / (b - a)));
/** Smooth noise 0..1, round in the second direction with `n` steps. */
export function noise(x, a, n, seed = 0) { const i = Math.floor(x), f = ss(x - i), p = a * n, j = Math.floor(p), g = ss(p - j), J = k => (k % n + n) % n; const m = (u, v, t) => u + (v - u) * t; return m(m(h3(i, J(j), seed), h3(i + 1, J(j), seed), f), m(h3(i, J(j + 1), seed), h3(i + 1, J(j + 1), seed), f), g); }

let FLOOR = null;
const PLUG = new THREE.Color(0.80, 0.58, 0.30);

export class Matter {
  /** surface(p, far) => { point, normal, d } | null with d the height above the skin as it stands now. plug: metres of firm stuff at the front. */
  constructor({ surface, gravity, material, radius = 0.0013, max = 60, weight = 0.13, stiff = 0.34, creep = 0.35, wander = 0.4, lumps = 0.05, firm = 0.10, grip = 0.80, plug = 0.0022, swell = 0.62, tint = null, helling = 0.6, hecht = 0.6, week = 1, eind = 0, afstand = 0, lees = 0, kern = 0.88, geel = 0, seed = Math.random() * 99 }) {
    Object.assign(this, { surface, gravity, r0: radius, max, weight, stiff, creep, wander, lumps, firm, grip, plug, swell, helling, hecht, eind, afstand, lees, kern, geel, seed }); this.knak = new Uint8Array(max); this.nieuw = -1; this.af = V(); this.tint = tint ? new THREE.Color(...tint) : PLUG; this.len = radius * 0.92; this.A = new Float32Array(max * 3); this.vastT = new Uint8Array(max); this.mee = new Uint8Array(max); this.uit = new Float32Array(max * 3); this.doel = new Float32Array(max * 3); this.pad = V(); this.padN = V(0, 0, 1); this.n = 0; const f = k => new Float32Array(max * k); this.p = f(3); this.o = f(3); this.b = f(3); this.r = f(1); this.s = f(1); this.on = new Uint8Array(max); this.N = f(3); this.total = 0; this.tail = 0; this.turn = seed; this.solids = []; this.awake = false; this.still = 0; this.root = null;
    this.week = week; this.zacht = f(1); this.klont = new Klont({ surface, material, r0: radius }); this.mesh = this.klont.mesh; { const u = this.mesh.updateMatrixWorld; this.mesh.updateMatrixWorld = f => { if (this.vuil) this.giet(); u.call(this.mesh, f); }; } this.floor(max); this.q = V(); this.dir = V(0, 0, 1);
  }
  /** The soft dark line where it lies on or hangs just above the skin: too small for the shadow map of the salon. */
  floor(max) {
    const A = 7, g = new THREE.BufferGeometry(), ix = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * A * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(max * A * 4), 4).setUsage(THREE.DynamicDrawUsage)); for (let i = 0; i + 1 < max; i++) for (let j = 0; j + 1 < A; j++) { const a = i * A + j, b = a + A; ix.push(a, a + 1, b, a + 1, b + 1, b); } g.setIndex(ix); g.setDrawRange(0, 0);
    this.under = new THREE.Mesh(g, FLOOR ||= new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); this.under.frustumCulled = false; this.under.renderOrder = 2; this.under.name = 'huid_stof_schaduw'; this.mesh.add(this.under); this.foot = new Float32Array(max * 4);
  }
  drawFloor() { this.vuil = true; }
  vloer() {
    const { n, p, r, foot, N } = this, A = 7, g = this.under.geometry, P = g.attributes.position.array, C = g.attributes.color.array, t = V(), u = V(), w = V(); if (n < 3) { g.setDrawRange(0, 0); return; }
    for (let i = 0; i < n; i++) {
      const a = i * 3, b = Math.min(n - 1, i + 1) * 3, c = Math.max(0, i - 1) * 3, d = foot[i * 4 + 3], q = r[i]; t.set(p[b] - p[c], p[b + 1] - p[c + 1], p[b + 2] - p[c + 2]); u.set(N[a], N[a + 1], N[a + 2]); w.crossVectors(u, t); if (w.lengthSq() < 1e-14) w.set(1, 0, 0); w.normalize(); const up = clamp((d - q * 0.7) / (q * 5)), wide = q * (1.55 + 2.4 * up), dark = 0.62 * (1 - 0.72 * this.zacht[i]) * (1 - up) ** 2 * (i === 0 || i === n - 1 ? 0 : 1);
      for (let j = 0; j < A; j++) { const s = j / (A - 1) * 2 - 1, k = (i * A + j) * 3, m = (i * A + j) * 4, e = 1 - Math.abs(s); P[k] = foot[i * 4] + w.x * s * wide + u.x * 6e-5; P[k + 1] = foot[i * 4 + 1] + w.y * s * wide + u.y * 6e-5; P[k + 2] = foot[i * 4 + 2] + w.z * s * wide + u.z * 6e-5; C[m] = 0.16; C[m + 1] = 0.030; C[m + 2] = 0.015; C[m + 3] = dark * e * e * (3 - 2 * e); }
    } g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; g.setDrawRange(0, (n - 1) * (A - 1) * 6);
  }
  get length() { return this.n > 1 ? (this.n - 2) * this.len + this.tail : 0; }
  add(x, y, z, r) { const i = this.n++, a = i * 3; this.p[a] = this.o[a] = x; this.p[a + 1] = this.o[a + 1] = y; this.p[a + 2] = this.o[a + 2] = z; this.r[i] = r; this.b[a] = this.b[a + 1] = this.b[a + 2] = 0; this.s[i] = this.total; this.on[i] = 0; this.mee[i] = 0; this.vastT[i] = 0; this.zacht[i] = 0; this.knak[i] = 0; const f = i * 4; this.foot[f] = x; this.foot[f + 1] = y; this.foot[f + 2] = z; this.foot[f + 3] = 1; }
  /** `metres` more comes out of the mouth, in this direction and this thick. */
  feed(mouth, dir, metres, radius = this.r0) {
    if (this.vast) { const t = this.total; this.clear(); this.total = t; } this.root = (this.root ||= V()).copy(mouth); if (this.n >= this.max - 1) return false; this.total += metres; { const e = this.nieuw >= 0 ? (this.total - this.nieuw) / (this.r0 * 4.5) : 1; if (e < 1) radius *= (0.36 + 0.64 * ss(e)) * (0.86 + 0.28 * noise(this.total * 5200, 0, 3, this.seed)); }   // a new end is thin and uneven, not a round sausage this.turn += metres * 620 * (0.4 + noise(this.total * 400, 0, 5, this.seed));
    const u = this.q.set(Math.abs(dir.x) < 0.8 ? 1 : 0, Math.abs(dir.x) < 0.8 ? 0 : 1, 0).cross(dir).normalize(), w = V().crossVectors(dir, u), k = this.wander * (0.25 + 0.75 * sm(this.plug, this.plug + 0.005, this.total)); this.dir.copy(dir).addScaledVector(u, Math.cos(this.turn) * k).addScaledVector(w, Math.sin(this.turn) * k).addScaledVector(this.af.copy(this.gravity).addScaledVector(dir, -this.gravity.dot(dir)).multiplyScalar(this.helling / 9.8), 1).normalize();
    if (!this.n) { this.add(mouth.x, mouth.y, mouth.z, radius); this.add(mouth.x, mouth.y, mouth.z, radius); this.tail = 0; } this.tail += metres;
    while (this.tail >= this.len && this.n < this.max) { this.tail -= this.len; const a = (this.n - 1) * 3, d = this.dir, t = this.tail; for (const [c, x, y] of [[0, mouth.x, d.x], [1, mouth.y, d.y], [2, mouth.z, d.z]]) this.p[a + c] = this.o[a + c] = x + y * t; this.add(mouth.x, mouth.y, mouth.z, radius); }
    this.r[this.n - 1] = radius; this.s[this.n - 1] = this.total; this.wake(); return true;
  }
  /** The thread breaks off just in front of the mouth: what is out falls, a new end follows. */
  breek() { const n = this.n; if (!this.root || n < 8) return; const i = n - 3; if (this.knak[i - 1] || this.knak[i - 2] || this.knak[i - 3]) return; this.knak[i] = 1; this.nieuw = this.total; for (const [k, f] of [[i - 3, 0.95], [i - 2, 0.78], [i - 1, 0.52], [i, 0.22], [i + 1, 0.26], [i + 2, 0.40]]) this.r[k] *= f; }
  cut() { this.root = null; const n = this.n; if (n > 6) { this.r[n - 1] *= 0.22; this.r[n - 2] *= 0.42; this.r[n - 3] *= 0.66; this.r[n - 4] *= 0.86; } this.wake(); }
  wake() { if (this.vast) return; this.awake = true; this.still = 0; this.rust = 0; }
  step(dt) {
    if (!this.awake || this.n < 2) return; if (this.vast) { if (this.dekt) this.volg(dt); this.draw(); this.drawFloor(); return; } this.rest = Math.min(0.038, (this.rest || 0) + dt); const h = 1 / 240, sub = Math.floor(this.rest / h); this.rest -= sub * h; if (!sub) { if (this.root) this.draw(); return; } const { p, o, b, n, on, r, zacht: Z, knak: B, kern } = this, keep = Math.exp(-24 * h), g = this.gravity, G = [g.x, g.y, g.z].map(x => x * this.weight * h * h), creep = 1 - Math.exp(-h / this.creep), snel = 0.0009 * (1 - sm(0.7, 2.0, this.rust || 0)), naar = this.weight * this.gravity.length() * this.hecht * h * h; let moved = 0;   // naar: it is drawn to her skin a little, also where she hangs over
    for (let s = 0; s < sub; s++) {
      for (let a = 0; a < n * 3; a++) { const i = a / 3 | 0, x = p[a], v = (x - o[a]) * keep * (on[i] ? 0.1 : 1); o[a] = x; p[a] = x + v + G[a % 3] - this.N[a] * naar * (1 + 2.5 * Z[i]); }
      for (let it = 0; it < 9; it++) {
        if (this.root) { const e = (n - 1) * 3, R = this.root, d = this.dir; p[e] = R.x; p[e + 1] = R.y; p[e + 2] = R.z; if (n > 2) { const t = this.tail; let hx = d.x, hy = d.y, hz = d.z; if (n > 4) { const x = p[e - 9] - R.x, y = p[e - 8] - R.y, z = p[e - 7] - R.z, l = Math.sqrt(x * x + y * y + z * z) || 1; hx += x / l * 0.9; hy += y / l * 0.9; hz += z / l * 0.9; const m = Math.sqrt(hx * hx + hy * hy + hz * hz) || 1; hx /= m; hy /= m; hz /= m; } for (const [c, x, y] of [[0, R.x, hx], [1, R.y, hy], [2, R.z, hz]]) p[e - 3 + c] += (x + y * t - p[e - 3 + c]) * 0.6; } }
        for (let i = 1; i + 1 < n; i++) { if (B[i] || B[i - 1]) continue; const a = i * 3, k = this.stiff * (this.root && i === n - 2 ? 0.2 : 1) * (1 - 0.85 * Z[i]); for (let c = 0; c < 3; c++) { const e = (p[a - 3 + c] - 2 * p[a + c] + p[a + 3 + c] - b[a + c]) * k; p[a + c] += e * 0.5; p[a - 3 + c] -= e * 0.25; p[a + 3 + c] -= e * 0.25; } }
        for (let i = 0; i + 1 < n; i++) { if (B[i]) continue; const a = i * 3, L = i === n - 2 && this.root ? Math.max(this.tail, 1e-5) : this.len, x = p[a + 3] - p[a], y = p[a + 4] - p[a + 1], z = p[a + 5] - p[a + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-9, f = (d - L) / d * 0.5; p[a] += x * f; p[a + 1] += y * f; p[a + 2] += z * f; p[a + 3] -= x * f; p[a + 4] -= y * f; p[a + 5] -= z * f; }
        // fingers in the way: it lies over them
        if (it % 3 === 2) for (const S of this.solids) for (let i = 0; i < n - (this.root ? 2 : 0); i++) { const a = i * 3, ex = S.b.x - S.a.x, ey = S.b.y - S.a.y, ez = S.b.z - S.a.z, w = S.r + r[i] * 0.85; let x = p[a] - S.a.x, y = p[a + 1] - S.a.y, z = p[a + 2] - S.a.z; const t = clamp((x * ex + y * ey + z * ez) / (ex * ex + ey * ey + ez * ez)); x -= ex * t; y -= ey * t; z -= ez * t; const q = x * x + y * y + z * z; if (q > w * w || q < 1e-14) continue; const d = Math.sqrt(q), f = (w - d) / d; p[a] += x * f; p[a + 1] += y * f; p[a + 2] += z * f; for (let c = 0; c < 3; c++) o[a + c] += (p[a + c] - o[a + c]) * 0.7; }
        if (it === 4 && s % 2) for (let i = 0; i < n; i++) for (let j = i + 3; j < n; j++) { const a = i * 3, e = j * 3, x = p[e] - p[a], y = p[e + 1] - p[a + 1], z = p[e + 2] - p[a + 2], w = (r[i] + r[j]) * kern * (1 - 0.40 * Math.min(Z[i], Z[j])), q = x * x + y * y + z * z; if (q > w * w || q < 1e-14) continue; const d = Math.sqrt(q), f = (w - d) / d * 0.45; p[a] -= x * f; p[a + 1] -= y * f; p[a + 2] -= z * f; p[e] += x * f; p[e + 1] += y * f; p[e + 2] += z * f; if (on[i] && !on[j]) on[j] = 2; else if (on[j] && !on[i]) on[i] = 2; }
      }
      // nothing goes faster than cream can
      for (let i = 0; i < n; i++) { const a = i * 3, x = p[a] - o[a], y = p[a + 1] - o[a + 1], z = p[a + 2] - o[a + 2], q = x * x + y * y + z * z; if (q > snel * snel) { const f = snel / Math.sqrt(q); p[a] = o[a] + x * f; p[a + 1] = o[a + 1] + y * f; p[a + 2] = o[a + 2] + z * f; } }
      // like cream it carries a small bend; bent further it gives way slowly and keeps the new shape
      const Y = this.firm * this.len; for (let i = 1; i + 1 < n; i++) { if (B[i] || B[i - 1]) continue; const a = i * 3, x = p[a - 3] - 2 * p[a] + p[a + 3] - b[a], y = p[a - 2] - 2 * p[a + 1] + p[a + 4] - b[a + 1], z = p[a - 1] - 2 * p[a + 2] + p[a + 5] - b[a + 2], m = Math.sqrt(x * x + y * y + z * z); if (m <= Y) continue; const f = (m - Y) / m * creep; b[a] += x * f; b[a + 1] += y * f; b[a + 2] += z * f; }
      // where it lies it sticks: it only moves on when it is pushed
      const free = this.root ? 2 : 0, C = this.N, Q = this.A, T = this.vastT, M = this.root, vrij = Math.max(this.r0 * 4.2, 0.0022) ** 2; for (let i = 0; i < n - free; i++) {
        const a = i * 3; if (!on[i] || M && (p[a] - M.x) ** 2 + (p[a + 1] - M.y) ** 2 + (p[a + 2] - M.z) ** 2 < vrij) { if (T[i]) T[i]--; continue; } if (!T[i]) { Q[a] = p[a]; Q[a + 1] = p[a + 1]; Q[a + 2] = p[a + 2]; } T[i] = 8;   // round the mouth it is wet: there it slides
        const x = p[a] - Q[a], y = p[a + 1] - Q[a + 1], z = p[a + 2] - Q[a + 2], u = x * C[a] + y * C[a + 1] + z * C[a + 2], X = x - u * C[a], Y1 = y - u * C[a + 1], Z = z - u * C[a + 2], d = Math.sqrt(X * X + Y1 * Y1 + Z * Z), give = Math.max(0, d - r[i] * 0.45) / (d || 1) * (1 - this.grip); Q[a] += X * give; Q[a + 1] += Y1 * give; Q[a + 2] += Z * give; const k = (on[i] === 2 ? 0.6 : 1) * (1 - give); p[a] -= X * k; p[a + 1] -= Y1 * k; p[a + 2] -= Z * k;
      }
      // what comes after pushes the heap away from the mouth, down over the wet skin: the thread stays in sight
      if (M && this.afstand) { const d = this.dir, gl = this.af.copy(g).addScaledVector(d, -g.dot(d)), R = this.afstand, vers = Math.ceil(0.0045 / this.len); if (gl.lengthSq() < 1e-6) gl.set(0, -1, 0); gl.normalize(); for (let i = 0; i < n - vers; i++) { if (!on[i]) continue; const a = i * 3, x = p[a] - M.x, y = p[a + 1] - M.y, z = p[a + 2] - M.z, langs = x * gl.x + y * gl.y + z * gl.z, ver = Math.sqrt(x * x + y * y + z * z), f = clamp((R - Math.min(langs, ver)) / R) * 0.0075 * h; if (!f) continue; for (const [c, q] of [[0, gl.x], [1, gl.y], [2, gl.z]]) { p[a + c] += q * f; o[a + c] += q * f; Q[a + c] += q * f; } } }
      if (this.dekt) this.volg(h);
      if (s === sub - 1) for (let i = 0; i < n; i++) { const a = i * 3, S = this.surface(this.q.set(p[a], p[a + 1], p[a + 2]), 0.014), w = r[i] * 0.78 * (1 - 0.35 * Z[i]); this.on[i] = 0; if (!S) { this.foot[i * 4 + 3] = 1; continue; } for (let c = 0; c < 3; c++) { const m = S.normal.getComponent(c); this.N[a + c] = m; this.foot[i * 4 + c] = p[a + c] - m * S.d; } this.foot[i * 4 + 3] = S.d; if (i >= n - (this.root ? 2 : 0)) continue; if (S.d < w) { const f = w - S.d; p[a] += S.normal.x * f; p[a + 1] += S.normal.y * f; p[a + 2] += S.normal.z * f; } if (S.d < w * 1.25) this.on[i] = 1; else if (this.vastT[i] && S.d < w * 3.5) { const f = (S.d - w) * 0.5; p[a] -= S.normal.x * f; p[a + 1] -= S.normal.y * f; p[a + 2] -= S.normal.z * f; this.on[i] = 1; } }   // it is sticky: what has touched her stays on her
    }
    // what lies on her, or on itself, goes soft within half a second and sinks together; the plug stays as it is
    let week = false; for (let i = 0; i < n; i++) { const oud = this.lees ? 0.12 + 0.88 * sm(this.lees, this.lees * 2.4, this.total - this.s[i]) : 1, top = this.week * oud * (1 - 0.9 * this.plugAt(this.s[i])); if ((this.vastT[i] || on[i]) && Z[i] < top - 1e-3) { Z[i] += (top - Z[i]) * (1 - Math.exp(-dt / 0.26)); week = true; } }
    if (!this.root && !this.dekt) { let ver = 0; for (let i = 0; i < n; i++) if (this.foot[i * 4 + 3] >= 1) ver++; if (ver === n) this.weg = (this.weg || 0) + dt; else this.weg = 0; if (this.weg > 0.5) { this.weg = 0; this.clear(); return; } }   // it fell off her
    for (let a = 0; a < n * 3; a++) moved = Math.max(moved, Math.abs(p[a] - o[a])); this.still = !this.root && !this.dekt && (moved < 3e-6 || this.rust > 2.0) && !week ? this.still + dt : 0; this.rust = this.root || this.dekt || this.solids.length ? 0 : (this.rust || 0) + dt; if (this.still > 0.4) this.awake = false; this.draw(); this.drawFloor();
  }
  draw() { if (this.n < 2) { this.mesh.geometry.setDrawRange(0, 0); this.under.geometry.setDrawRange(0, 0); return; } this.vuil = true; }
  /** Poured once for every picture, right before it is drawn, however many small steps went before. */
  giet() { this.vuil = false; if (this.n > 1) { this.klont.teken(this); this.vloer(); } }
  /** How firm it is at S metres from the front: 1 the plug, 0 the cream. And how dense: the last bit is almost only moisture. */
  plugAt(S) { return this.plug ? 1 - sm(this.plug * 0.65, this.plug * 1.35, S) : 0; }
  dichtAt(S) { return this.eind ? 1 - 0.62 * sm(this.eind * 0.72, this.eind, S) : 1; }
  /** Colour along the thread: what has sat there longest is yellow and dry, then it is cream. */
  geelAt(S) { return this.geel ? 0.85 * (1 - sm(this.plug * 0.8, this.plug + this.geel, S)) : 0; }
  /** What still lies loose on her skin, not on a cloth. */
  get los() { let k = 0; for (let i = 0; i < this.n; i++) if (!this.mee[i] && this.r[i] > 0) k++; return k; }
  /** A cloth of radius R with its middle at c goes over it: what it meets sticks to its edge and goes along, in full sight. Returns how many new pieces it has. */
  dek(c, normal, R, voor = null) {
    this.pad.copy(c); this.padN.copy(normal); let k = 0; if (voor) this.voor = (this.voor ||= V()).copy(voor); const { p, r, uit, doel, seed } = this, N = this.padN, u = V(Math.abs(N.x) < 0.8 ? 1 : 0, Math.abs(N.x) < 0.8 ? 0 : 1, 0).cross(N).normalize();
    for (let i = 0; i < this.n; i++) {
      if (this.mee[i] || r[i] <= 0) continue; const a = i * 3, x = p[a] - c.x, y = p[a + 1] - c.y, z = p[a + 2] - c.z, h = x * N.x + y * N.y + z * N.z; if (Math.abs(h) > 0.006) continue; let X = x - h * N.x, Y = y - h * N.y, Z = z - h * N.z; const l = Math.sqrt(X * X + Y * Y + Z * Z); if (l > R) continue;
      if (l < R * 0.25) { X += u.x * R * 0.2; Y += u.y * R * 0.2; Z += u.z * R * 0.2; } if (voor) { const s = R * (0.75 + 0.5 * noise(i * 0.5, 0, 3, seed + 2)); X += voor.x * s; Y += voor.y * s; Z += voor.z * s; } const L = Math.sqrt(X * X + Y * Y + Z * Z) || 1, q = R * (0.80 + 0.26 * noise(i * 0.9, 0, 3, seed + 5)) / L, H = this.r0 * (0.9 + 1.9 * noise(i * 0.7, 0, 3, seed + 8)); this.mee[i] = 1; k++; uit[a] = x; uit[a + 1] = y; uit[a + 2] = z; doel[a] = X * q + N.x * H; doel[a + 1] = Y * q + N.y * H; doel[a + 2] = Z * q + N.z * H;
    } if (k) { this.dekt = true; this.root = null; this.awake = true; this.still = 0; } return k;
  }
  /** The pieces on the cloth keep their place on it; what hangs on them comes along when it is pulled, until all of it is on the cloth. */
  volg(h) {
    const { p, o, uit, doel, mee, n, pad, padN: N, len } = this, e = 1 - Math.exp(-h / 0.05), P = [pad.x, pad.y, pad.z], ver = (a, b) => Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]);
    for (let i = 0; i < n; i++) {
      const a = i * 3; if (!mee[i]) {
        const l = i && mee[i - 1] ? i - 1 : i + 1 < n && mee[i + 1] ? i + 1 : -1; if (l < 0) continue; this.vastT[i] = 0; if (ver(a, l * 3) < len * 1.5) continue; mee[i] = 1; const w = 0.85 + 0.3 * noise(i * 0.8, 0, 3, this.seed + 6);
        for (let c = 0; c < 3; c++) { uit[a + c] = p[a + c] - P[c]; doel[a + c] = doel[l * 3 + c] * w; } const m = this.r0 * (0.7 + 2.1 * noise(i * 0.7, 0, 3, this.seed + 8)), k = doel[a] * N.x + doel[a + 1] * N.y + doel[a + 2] * N.z; doel[a] += N.x * (m - k); doel[a + 1] += N.y * (m - k); doel[a + 2] += N.z * (m - k);
      }
      for (let c = 0; c < 3; c++) { uit[a + c] += (doel[a + c] - uit[a + c]) * e; p[a + c] = o[a + c] = P[c] + uit[a + c]; }
    }
  }
  /** The cloth goes away, with all that is on it. */
  schoon() { if (!this.dekt) return; this.dekt = false; let k = 0; for (let i = 0; i < this.n; i++) if (this.mee[i]) { this.r[i] = 0; this.mee[i] = 0; } else if (this.r[i] > 0) k++; if (!k) this.clear(); else { this.vast = true; this.awake = false; this.draw(); this.drawFloor(); } }
  clear() { this.nieuw = -1; this.n = 0; this.vast = this.dekt = false; this.root = null; this.total = this.tail = 0; this.awake = false; this.draw(); }
  save() { return this.n ? { n: this.n, p: this.p.slice(0, this.n * 3), r: this.r.slice(0, this.n).map((x, i) => (this.mee[i] ? 0 : x)), s: this.s.slice(0, this.n), k: this.knak.slice(0, this.n), z: this.zacht.slice(0, this.n), tail: this.tail, total: this.total, seed: this.seed } : null; }
  load(d) { if (!d) return this.clear(); this.n = d.n; this.p.set(d.p); this.o.set(d.p); this.r.set(d.r); this.s.set(d.s); this.zacht.fill(0); if (d.z) this.zacht.set(d.z); this.knak.fill(0); if (d.k) this.knak.set(d.k); this.tail = d.tail; this.total = d.total; this.seed = d.seed; this.root = null; this.vast = d.r.some(x => x <= 0); this.dekt = false; this.mee.fill(0); this.vastT.fill(0); for (let i = 1; i + 1 < this.n; i++) for (let c = 0; c < 3; c++) { const a = i * 3 + c; this.b[a] = this.p[a - 3] - 2 * this.p[a] + this.p[a + 3]; } this.wake(); this.draw(); this.drawFloor(); }
  dispose() { this.klont.dispose(); this.under.geometry.dispose(); }
}
