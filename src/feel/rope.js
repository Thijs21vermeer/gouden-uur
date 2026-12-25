// A soft string with weight that comes out of a spot, bends, folds over, lands on her and stays there: matter for the skin,
// a curl of cuticle, a coiled hair. It lives in the space of the group it is given (use ctx.onHead: head rest space).
//   const r = new Rope({ surface, radius: .0006, material, curl: .0017, weight: .05 });  group.add(r.mesh)
//   curl: radius of its loops in metres, 0 = straight; weight: 1 = hangs like a wet thread, .05 = soft matter this thin; stick: what touches her stays there
//   r.feed(mouth, direction, metres, radius)   new matter pushes out what was there      r.cut()   it falls loose
//   r.step(dt)   every frame while awake       r.pull(point, dt)  the free end follows a pair of tweezers
//   r.wipe(point, radius) takes away what lies there and gives back how much, 0..1        r.save() / r.load(d)
import * as THREE from 'three';
const V = () => new THREE.Vector3();
export class Rope {
  /** surface(p, far) => { point, normal, d } or null.  gravity: in the space of the group (metres per second squared). */
  constructor({ surface = null, material, radius = 0.0006, max = 90, sides = 10, gravity = new THREE.Vector3(0, -9.8, 0), bend = 0.55, damp = 26, friction = 0.8, gap = 1.5, curl = 0.0017, weight = 0.04, stick = true } = {}) {
    Object.assign(this, { surface, r0: radius, max, sides, gravity, bend, damp, friction, gap, curl, weight, stick }); this.turn = Math.random() * 6.28; this.b = new Float32Array(max * 3); this.p = new Float32Array(max * 3); this.o = new Float32Array(max * 3); this.r = new Float32Array(max); this.n = 0; this.len = radius * gap; this.tail = 0; this.root = null; this.awake = false; this.still = 0; this.touch = new Uint8Array(max);
    const g = new THREE.BufferGeometry(), S = sides, vn = max * S + 2; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vn * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(vn * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(vn * 2), 2)); const ix = []; for (let i = 0; i + 1 < max; i++) for (let j = 0; j < S; j++) { const a = i * S + j, b = i * S + (j + 1) % S, c = a + S, d = b + S; ix.push(a, b, c, b, d, c); } const uv = g.attributes.uv; for (let i = 0; i < max; i++) for (let j = 0; j < S; j++) uv.setXY(i * S + j, j / S, i * 0.25);
    g.setIndex(ix); this.capAt = ix.length; g.setDrawRange(0, 0); this.mesh = new THREE.Mesh(g, material || new THREE.MeshPhysicalMaterial({ color: '#efe3b8', roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.35 })); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.name = 'feel_rope';
  }
  // node 0 is the free end, the last node sits in the mouth
  feed(mouth, dir, metres, radius = this.r0) {
    this.root = (this.root ||= V()).copy(mouth); this.dir = (this.dir ||= V()).copy(dir).normalize(); if (!this.n) { this.push(mouth, radius * 0.72); this.push(mouth, radius); this.tail = 0; } this.tail += metres; this.speed = metres;
    while (this.tail >= this.len && this.n < this.max) { this.tail -= this.len; const l = (this.n - 1) * 3; for (let c = 0; c < 3; c++) this.p[l + c] = this.o[l + c] = mouth.getComponent(c) + this.dir.getComponent(c) * (this.len + this.tail); this.push(mouth, radius); } this.r[this.n - 1] = radius; if (this.n > 1) this.r[this.n - 2] += (radius - this.r[this.n - 2]) * 0.3; this.wake(); return this.n < this.max;
  }
  push(p, r) { const i = this.n++; for (let c = 0; c < 3; c++) this.p[i * 3 + c] = this.o[i * 3 + c] = p.getComponent(c) + (Math.random() - 0.5) * 2e-5; this.r[i] = r * (0.93 + Math.random() * 0.14); this.touch[i] = 0;
    // the axis it curls round: a slow walk, so that no two strings fall the same way
    const d = this.dir, u = this._bu ??= V(), w = this._bw ??= V(); if (d) { u.set(Math.abs(d.y) < 0.9 ? 0 : 1, Math.abs(d.y) < 0.9 ? 1 : 0, 0).cross(d).normalize(); w.crossVectors(d, u); this.turn += (Math.random() - 0.42) * 0.22; const c = Math.cos(this.turn), s = Math.sin(this.turn); for (let k = 0; k < 3; k++) this.b[i * 3 + k] = u.getComponent(k) * c + w.getComponent(k) * s + d.getComponent(k) * 0.35; } }
  /** Nothing more comes. It stays on the skin where it came out; cut(true) lets it fall. */
  cut(fall = !this.stick) { this.glue = !fall && this.root && this.n ? this.root.clone() : null; this.root = null; this.wake(); }
  wake() { this.awake = true; this.still = 0; this.calm = 0; }
  get length() { return Math.max(0, this.n - 1) * this.len + this.tail; }
  pull(point) { if (point && !this.root) this.glue = null; this.hand = point ? (this.hand || V()).copy(point) : null; this.wake(); }
  step(dt) {
    if (!this.awake || this.n < 2) return; const sub = 3, h = Math.min(dt, 0.033) / sub, { p, o, n } = this, G = this.gravity, loose = !this.root && !this.hand, set = loose && this.stick ? Math.max(0, 1 - (this.calm = (this.calm || 0) + dt) / 1.6) : 1, keep = Math.exp(-this.damp * h) * set, q = this._q ??= V(); let moved = 0;
    for (let s = 0; s < sub; s++) {
      for (let i = 0; i < n; i++) { const a = i * 3, t = this.touch[i], k = t ? (this.stick && !this.hand ? 0.05 : 1 - this.friction) : 1, W = t && this.stick ? this.weight * 0.05 : this.weight * set; for (let c = 0; c < 3; c++) { const x = p[a + c], v = (x - o[a + c]) * keep * k; o[a + c] = x; p[a + c] = x + v + G.getComponent(c) * W * h * h; moved = Math.max(moved, Math.abs(v)); } }
      for (let it = 0; it < 6; it++) {
        if (this.root) { const a = (n - 1) * 3; for (let c = 0; c < 3; c++) p[a + c] = this.root.getComponent(c); if (n > 2) for (let c = 0; c < 3; c++) p[a - 3 + c] += (this.root.getComponent(c) + this.dir.getComponent(c) * Math.max(this.tail, this.len * 0.3) - p[a - 3 + c]) * 0.75; } else if (this.glue) { const a = (n - 1) * 3; for (let c = 0; c < 3; c++) p[a + c] = this.glue.getComponent(c); } if (this.hand) for (let c = 0; c < 3; c++) p[c] += (this.hand.getComponent(c) - p[c]) * 0.6;
        for (let i = 0; i + 1 < n; i++) this.link(i, i + 1, i === n - 2 && this.root ? Math.max(this.tail, this.len * 0.25) : this.len, 0.9); for (let i = 0; i + 2 < n; i++) this.link(i, i + 2, this.len * 1.92, this.bend * 0.35, true);
        // it wants to curl
        if (this.curl) { const L = this.len * this.len / this.curl * 0.5, K = 0.32 * set, B = this.b, N = this.nn; for (let i = 1; i + 1 < n; i++) { const a = i * 3; let bx = B[a], by = B[a + 1], bz = B[a + 2]; if (this.touch[i] && N) { const s = bx * N[a] + by * N[a + 1] + bz * N[a + 2] < 0 ? -1 : 1; bx = N[a] * s; by = N[a + 1] * s; bz = N[a + 2] * s; } const tx = (p[a + 3] - p[a - 3]) / (2 * this.len), ty = (p[a + 4] - p[a - 2]) / (2 * this.len), tz = (p[a + 5] - p[a - 1]) / (2 * this.len), cx = (ty * bz - tz * by) * L, cy = (tz * bx - tx * bz) * L, cz = (tx * by - ty * bx) * L; const ex = ((p[a + 3] + p[a - 3]) * 0.5 + cx - p[a]) * K, ey = ((p[a + 4] + p[a - 2]) * 0.5 + cy - p[a + 1]) * K, ez = ((p[a + 5] + p[a - 1]) * 0.5 + cz - p[a + 2]) * K; p[a] += ex; p[a + 1] += ey; p[a + 2] += ez; p[a - 3] -= ex * 0.5; p[a - 2] -= ey * 0.5; p[a - 1] -= ez * 0.5; p[a + 3] -= ex * 0.5; p[a + 4] -= ey * 0.5; p[a + 5] -= ez * 0.5; } }
        // it does not pass through itself: neighbours further along keep their distance
        if (it === 3) for (let i = 0; i < n; i++) for (let j = i + 4; j < n; j++) { const a = i * 3, b = j * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], need = (this.r[i] + this.r[j]) * 0.92, d2 = dx * dx + dy * dy + dz * dz; if (d2 >= need * need || d2 < 1e-14) continue; const d = Math.sqrt(d2), f = (need - d) / d * 0.5; p[a] -= dx * f; p[a + 1] -= dy * f; p[a + 2] -= dz * f; p[b] += dx * f; p[b + 1] += dy * f; p[b + 2] += dz * f; }
      }
      if (this.surface && s === sub - 1) for (let i = 0; i < n - (this.root ? 2 : 0); i++) { const a = i * 3, r = this.r[i]; q.set(p[a], p[a + 1], p[a + 2]); const S = this.surface(q, 0.012); this.touch[i] = 0; if (!S) continue; (this.nn ||= new Float32Array(this.max * 3)).set([S.normal.x, S.normal.y, S.normal.z], a); if (S.d < r * 0.86) { const f = r * 0.86 - S.d; p[a] += S.normal.x * f; p[a + 1] += S.normal.y * f; p[a + 2] += S.normal.z * f; this.touch[i] = 1; } else if (S.d < r * 1.15) this.touch[i] = 1; }
    }
    this.still = loose && (moved < 2.5e-6 || set <= 0) ? this.still + dt : 0; if (this.still > 0.5) this.awake = false; this.draw();
  }
  link(i, j, l, k, far) { const p = this.p, a = i * 3, b = j * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9; if (far && d > l) return; const f = (d - l) / d * 0.5 * k; p[a] += dx * f; p[a + 1] += dy * f; p[a + 2] += dz * f; p[b] -= dx * f; p[b + 1] -= dy * f; p[b + 2] -= dz * f; }
  draw() {
    const { p, r, n, sides: S } = this, g = this.mesh.geometry, P = g.attributes.position.array, N = g.attributes.normal.array; if (n < 2) { g.setDrawRange(0, 0); return; } const t = this._t ??= V(), u = this._u ??= V(), w = this._w ??= V(), was = this._was ??= V(), ax = this._ax ??= V(); let first = true;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3; t.set(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]); if (t.lengthSq() < 1e-16) t.copy(was); t.normalize(); if (first) { u.set(Math.abs(t.x) < 0.8 ? 1 : 0, Math.abs(t.x) < 0.8 ? 0 : 1, 0).cross(t).normalize(); first = false; } else { ax.crossVectors(was, t); const s = ax.length(); if (s > 1e-6) u.applyAxisAngle(ax.divideScalar(s), Math.asin(Math.min(1, s))); u.addScaledVector(t, -u.dot(t)).normalize(); } was.copy(t); w.crossVectors(t, u);
      // round ends, and never the same thickness twice
      const end = Math.min(1, i / 2.2 + 0.18), R = r[i] * Math.sqrt(1 - (1 - end) * (1 - end)); for (let j = 0; j < S; j++) { const q = j / S * 6.2831853, c = Math.cos(q), s = Math.sin(q), k = (i * S + j) * 3, x = u.x * c + w.x * s, y = u.y * c + w.y * s, z = u.z * c + w.z * s; P[k] = p[i * 3] + x * R; P[k + 1] = p[i * 3 + 1] + y * R; P[k + 2] = p[i * 3 + 2] + z * R; N[k] = x; N[k + 1] = y; N[k + 2] = z; }
    } g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; g.setDrawRange(0, (n - 1) * S * 6);
  }
  wipe(c, radius) { let hit = 0; const p = this.p; for (let i = 0; i < this.n; i++) if ((p[i * 3] - c.x) ** 2 + (p[i * 3 + 1] - c.y) ** 2 + (p[i * 3 + 2] - c.z) ** 2 < radius * radius) hit++; const f = this.n ? hit / this.n : 0; if (f > 0.34) { this.n = 0; this.root = this.glue = null; this.draw(); return 1; } if (hit) this.wake(); return f; }
  save() { return { n: this.n, p: this.p.slice(0, this.n * 3), r: this.r.slice(0, this.n), tail: this.tail, glue: this.glue?.toArray() || null }; }
  load(d) { this.n = d.n; this.p.set(d.p); this.o.set(d.p); this.r.set(d.r); this.tail = d.tail; this.root = this.hand = null; this.glue = d.glue ? new THREE.Vector3(...d.glue) : null; this.draw(); this.awake = false; return this; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); }
}
