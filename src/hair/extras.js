// Things that belong to the hair but are not strands on the head: cut locks, foam, drips, scalp shade, section clips.
import { TEL, byRows, needRows } from './render.js';
import * as THREE from 'three';
import { HEAD, SHADE } from './shaders.js'; import { edgeDistance } from './scalp.js';
import { clamp, smooth, hash1, makeRng } from './math.js';

const PTS = 8, PER_ROW = 64, ROWS = 48;
// A cut hair is eight points, drawn as a smooth line with a wave or curl around it. Its radius belongs to the lock (l3.w; below zero while the hair is still springing into shape),
// its turns to the hair (whole part of aInfo.y, in eighths of a radian). The fourth number of a point says how far it lies on something, and on what slope; there the curl is flattened.
// Fallen.where() has the same sums: change both or neither.
const FALL_VS = SHADE + /* glsl */`
precision highp sampler2D; uniform sampler2D tFall, tLock; uniform vec2 uRes; uniform float uMinPx, uWidth, uRows; in vec4 aCol; in vec2 aInfo; out vec3 vCol; out vec2 vA; flat out float vH; out vec2 vF;
vec3 rot(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec4 pt(int j) { return texelFetch(tFall, ivec2((gl_InstanceID % ${PER_ROW}) * ${PTS} + j, gl_InstanceID / ${PER_ROW}), 0); }
vec4 lies(float w) { float c = floor(w * 16384. + .5), m = floor(c / 1024.); c -= m * 1024.; float z = floor(c / 32.); vec2 h = vec2(c - z * 32., z) / 15.5 - 1.; return vec4(h.x, sqrt(max(0., 1. - dot(h, h))), h.y, 1.) * (m / 15.); }
void main() {
  int L = int(aInfo.x); vec4 l0 = texelFetch(tLock, ivec2(0, L), 0), q = texelFetch(tLock, ivec2(1, L), 0), l2 = texelFetch(tLock, ivec2(2, L), 0), l3 = texelFetch(tLock, ivec2(3, L), 0);
  float x = min(1., position.y / (uRows - 1.)), X = x * ${(PTS - 1).toFixed(1)}, fi = min(floor(X), ${(PTS - 2).toFixed(1)}), f = X - fi, f2 = f * f, f3 = f2 * f; int i = int(fi);
  vec4 B = pt(i), C = pt(i + 1); vec3 b = B.xyz, c_ = C.xyz, a = i > 0 ? pt(i - 1).xyz : 2. * b - c_, d = i < ${PTS - 2} ? pt(i + 2).xyz : 2. * c_ - b;
  vec3 p = .5 * (2. * b + (c_ - a) * f + (2. * a - 5. * b + 4. * c_ - d) * f2 + (3. * b - a - 3. * c_ + d) * f3), g = .5 * (c_ - a + 2. * (2. * a - 5. * b + 4. * c_ - d) * f + 3. * (3. * b - a - 3. * c_ + d) * f2);
  float r = abs(l3.w);
  if (r > 0.) {
    float n = floor(aInfo.y), y = aInfo.y - n, w = min(n / 8., .8 * (uRows - 1.)), h = y * 6.2831853 + w * (x - .5), k = r * (.7 + .6 * fract(y * 5.77)); vec3 u = normalize(pt(${PTS - 1}).xyz - pt(0).xyz + vec3(1e-7)), e = abs(u.z) > .9 ? vec3(1, 0, 0) : vec3(0, 0, 1), T = normalize(g + vec3(1e-7));
    vec3 A = normalize(e - T * dot(e, T)), D = cross(T, A), o = k * (cos(h) * A + sin(h) * D), v = k * w / ${(PTS - 1).toFixed(1)} * (cos(h) * D - sin(h) * A); vec4 s = mix(lies(B.w), lies(C.w), f); if (s.w > 0.) { vec3 m = normalize(s.xyz); o -= m * dot(o, m) * .88 * s.w; v -= m * dot(v, m) * .88 * s.w; } p += o; g += v;
  }
  p = rot(q, p); g = rot(q, g); float t = x - .5; p += l3.xyz * t * t; g += l3.xyz * t * ${(2 / (PTS - 1)).toFixed(6)};
  p -= l2.xyz * dot(p, l2.xyz) * (1. - l2.w); g -= l2.xyz * dot(g, l2.xyz) * (1. - l2.w); vec3 c = l0.xyz + p + l2.xyz * (1. - l2.w) * (.0006 + .003 * fract(aInfo.y * 7.31)), T = normalize(g + vec3(1e-7));
  vec4 v = viewMatrix * vec4(c, 1.), k = projectionMatrix * v, k2 = projectionMatrix * (v + vec4(mat3(viewMatrix) * T * .002, 0.)); vec2 dr = (k2.xy / k2.w - k.xy / k.w) * uRes; dr = length(dr) > 1e-5 ? normalize(dr) : vec2(0, 1);
  float px = uWidth * aCol.a * 4. * projectionMatrix[1][1] * .5 * uRes.y / k.w * l0.w, wp = max(px, uMinPx); k.xy += vec2(-dr.y, dr.x) * position.x * wp / uRes * k.w; gl_Position = k;
  vec3 V = normalize(cameraPosition - c), alb = aCol.rgb * aCol.rgb, N = normalize(mix(V - T * dot(V, T), vec3(0, 1, 0), .6)); vec3 col = sqrt(alb) * alb * ambient(N) * .55;
  for (int j = 0; j < 3; j++) if (uLcol[j].r + uLcol[j].g > 0.) col += hairLobes(T, V, uLdirW[j], N, alb, .5, uArea[j], .85) * uLcol[j] * .4;
  vCol = col; vA = vec2(px / wp, position.x); vH = fract(aInfo.y * 3.17); vF = vec2(0);
}`;
// How far a point lies on something (0..1) and the slope there, as one number between 0 and 1: the game writes these numbers in 16 bits.
const lying = (m, x, z) => (Math.round(clamp(m, 0, 1) * 15) * 1024 + clamp(Math.round((z + 1) * 15.5), 0, 31) * 32 + clamp(Math.round((x + 1) * 15.5), 0, 31)) / 16384, LAID = 15 / 16;

export class Fallen {
  constructor(hr, fs, body, maxPieces = 9600, maxLocks = 1400) {
    this.hr = hr; this.max = maxPieces; this.maxLocks = maxLocks; const rows = Math.ceil(maxPieces / PER_ROW); this.pos = new Float32Array(PER_ROW * PTS * rows * 4); this.lk = new Float32Array(4 * maxLocks * 4);
    this.st = new Float32Array(maxLocks * 14); this.col = new Uint8Array(maxPieces * 4); this.info = new Float32Array(maxPieces * 2); this.len = new Float32Array(maxPieces); this.low = new Uint8Array(maxPieces); this.gap = new Float32Array(maxPieces); this.beat = this.busy = 0; this.turns = 1; this.n = 0; this.locks = 0; this.rnd = makeRng(99); this.body = body; this.sweepT = 0;
    const mk = (d, w, h) => { const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };
    this.tP = mk(this.pos, PER_ROW * PTS, rows); this.tL = mk(this.lk, 4, maxLocks); if (TEL) { byRows(this.tP); byRows(this.tL); } const u = hr.u;
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: HEAD + FALL_VS, fragmentShader: fs, side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { tFall: { value: this.tP }, tLock: { value: this.tL }, uRes: u.uRes, uMinPx: u.uMinPx, uWidth: u.uWidth, uRows: { value: 12 }, uLdirW: u.uLdirW, uLcol: u.uLcol, uAmb: u.uAmb, uArea: u.uArea, uSheen: u.uSheen, uDither: u.uDither, uExposureFix: u.uExposureFix } });
    const g = this.geo = new THREE.InstancedBufferGeometry(), v = new Float32Array(ROWS * 6), ix = []; for (let j = 0; j < ROWS; j++) { v.set([-1, j, 0, 1, j, 0], j * 6); if (j < ROWS - 1) ix.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(v, 3)); g.setIndex(ix); this.aCol = new THREE.InstancedBufferAttribute(this.col, 4, true); this.aInfo = new THREE.InstancedBufferAttribute(this.info, 2); g.setAttribute('aCol', this.aCol); g.setAttribute('aInfo', this.aInfo); g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.name = 'cutHair'; this.mesh.frustumCulled = false; this.mesh.raycast = () => {}; const v4 = new THREE.Vector4(); this.mesh.onBeforeRender = r => { if (TEL) { needRows(r, this.tP, Math.ceil(this.n / PER_ROW)); needRows(r, this.tL, this.locks); } r.getCurrentViewport(v4); u.uRes.value.set(v4.z, v4.w); u.uMinPx.value = 1; this.mat.uniforms.uRows.value = this.rows(); this.mat.uniformsNeedUpdate = true; }; hr.scene.add(this.mesh);
  }
  // Points along each hair: enough for its turns, fewer when very many lie about.
  rows() { const m = this.wound ? clamp(Math.floor(3e5 / Math.max(1, this.n)), 28, ROWS) : 12; if (m !== this.drawn) { this.drawn = m; this.geo.setDrawRange(0, (m - 1) * 6); } return m; }
  // pieces: [{ pts: Float32Array(24) world, col:[r,g,b] 0..255, w, r, turn }]
  spawn(pieces, count) {
    if (!pieces.length) return -1; if (this.locks >= this.maxLocks || this.n + pieces.length > this.max) this.drop(Math.ceil(this.locks * 0.25) || 1); if (this.n + pieces.length > this.max) pieces.length = Math.max(0, this.max - this.n);
    const L = this.locks++, o = L * 14, st = this.st; let cx = 0, cy = 0, cz = 0, ax = 0, ay = 0, az = 0;
    for (const p of pieces) { for (let j = 0; j < PTS; j++) { cx += p.pts[j * 3]; cy += p.pts[j * 3 + 1]; cz += p.pts[j * 3 + 2]; } ax += p.pts[21] - p.pts[0]; ay += p.pts[22] - p.pts[1]; az += p.pts[23] - p.pts[2]; }
    let rad = 0; for (const p of pieces) rad += (p.r || 0) / pieces.length; const wound = rad > 0.0009, own = this.rnd(), near = wound ? 0.16 + 0.5 * smooth(0.005, 0.003, rad) : 0.14; if (wound) this.wound = true;   // hairs of one lock bend alike, small coils each go their own way
    const m = 1 / (pieces.length * PTS); cx *= m; cy *= m; cz *= m; const al = Math.hypot(ax, ay, az) || 1, r = this.rnd;
    for (const p of pieces) { const i = this.n++, row = Math.floor(i / PER_ROW), b = (row * PER_ROW * PTS + (i % PER_ROW) * PTS) * 4; for (let j = 0; j < PTS; j++) { this.pos[b + j * 4] = p.pts[j * 3] - cx; this.pos[b + j * 4 + 1] = p.pts[j * 3 + 1] - cy; this.pos[b + j * 4 + 2] = p.pts[j * 3 + 2] - cz; this.pos[b + j * 4 + 3] = 0; } this.col.set([p.col[0], p.col[1], p.col[2], clamp(p.w * 64, 1, 255)], i * 4); this.info[i * 2] = L; const y = own + near * (r() - 0.5); this.info[i * 2 + 1] = Math.min(400, Math.round(8 * (wound ? p.turn * (0.9 + 0.2 * r()) : 0.9 + 1.7 * r()))) + Math.min(0.999, y - Math.floor(y)); this.gap[i] = 0; }
    const c0 = this.centre, out = 0.12 + 0.2 * r(), dx = c0 ? cx - c0[0] : 0, dz = c0 ? cz - c0[2] : 1, dl = Math.hypot(dx, dz) || 1, len0 = al / pieces.length, sp = 9 * Math.min(1, (0.05 / (len0 + 0.01)) ** 1.5), wob = 0.5 * Math.min(1, 0.12 / (len0 + 0.01));   // away from her head; long locks drop upright, small ones tumble
    st.set([dx / dl * out + (r() - 0.5) * wob, -0.05, dz / dl * out + (r() - 0.5) * wob, (r() - 0.5) * sp, (r() - 0.5) * sp, (r() - 0.5) * sp, 0, ax / al, ay / al, az / al, count, al / pieces.length, 0, 0], o);
    this.lk.set([cx, cy, cz, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, wound ? rad : -1e-6], L * 16); this.geo.instanceCount = this.n; this.tP.needsUpdate = this.tL.needsUpdate = this.aCol.needsUpdate = this.aInfo.needsUpdate = true; return L;
  }
  drop(k) {                                               // forget the oldest locks to make room
    let first = 0; while (first < this.n && this.info[first * 2] < k) first++; const m = this.n - first;
    for (let i = 0; i < m; i++) { const s = i + first, a = (Math.floor(s / PER_ROW) * PER_ROW + s % PER_ROW) * PTS * 4, b = (Math.floor(i / PER_ROW) * PER_ROW + i % PER_ROW) * PTS * 4; this.pos.copyWithin(b, a, a + PTS * 4); }
    this.col.copyWithin(0, first * 4, this.n * 4); this.len.copyWithin(0, first, this.n); this.low.copyWithin(0, first, this.n); this.info.copyWithin(0, first * 2, this.n * 2); for (let i = 0; i < m; i++) this.info[i * 2] -= k;
    this.st.copyWithin(0, k * 14, this.locks * 14); this.lk.copyWithin(0, k * 16, this.locks * 16); this.n = m; this.locks -= k; this.gap.fill(0); this.tP.needsUpdate = this.tL.needsUpdate = this.aCol.needsUpdate = this.aInfo.needsUpdate = true; this.geo.instanceCount = m;
  }
  // state 4 settling hair by hair
  // state 0 falling, 1 lying on the cape or body (moves with the chair), 2 on the floor, 3 being swept
  update(dt, chest, chestInv) { if (!this.locks) return; const n = clamp(Math.ceil(dt / 0.024), 1, 3), h = Math.min(dt, 0.1) / n; for (let i = 0; i < n && this.locks; i++) this.step(h, chest, chestInv); }
  step(dt, chest, chestInv) {
    const st = this.st, lk = this.lk, e = chest.elements, v = Fallen.v, q = Fallen.q, q2 = Fallen.q2, n = Fallen.n; let moved = this.sweepT > 0; this.beat = (this.beat + 1) % 12; this.turns = clamp(Math.ceil(this.busy / (TEL ? 600 : 1300)), 1, 4); this.busy = 0;
    const turn = this.lastChest ? (this.delta.copy(chest).multiply(this.lastInv), this.delta) : (this.delta = new THREE.Matrix4(), this.lastChest = new THREE.Matrix4(), this.lastInv = new THREE.Matrix4(), this.delta), turned = !chest.equals(this.lastChest); this.stir = turned ? 0.01 : 0; this.lastChest.copy(chest); this.lastInv.copy(chest).invert();
    const seat = this.still, stayed = seat && turned ? (this.lastSeat ? (this.moveS ??= new THREE.Matrix4()).copy(seat).multiply(this.lastSeat) : null) : null; if (seat) (this.lastSeat ??= new THREE.Matrix4()).copy(seat).invert();
    for (let L = 0; L < this.locks; L++) {
      const o = L * 14, k = L * 16; if (st[o + 6] === 2 || st[o + 6] === 3) continue; if (st[o + 6] === 4) { this.drape(L, dt, chest, chestInv); moved = true; continue; } v.set(lk[k], lk[k + 1], lk[k + 2]);
      if (st[o + 6] === 1) { if (turned) { let T = turn; if (stayed) { n.copy(v).applyMatrix4(chestInv); const f = n.y < 0.99 ? this.shell.follow(n.x, n.y, n.z) : 1; if (f < 1) { T = this.mixT ??= new THREE.Matrix4(); for (let c = 0; c < 16; c++) T.elements[c] = turn.elements[c] * f + stayed.elements[c] * (1 - f); } } v.applyMatrix4(T); q.set(lk[k + 4], lk[k + 5], lk[k + 6], lk[k + 7]).premultiply(q2.setFromRotationMatrix(T)).normalize(); n.set(lk[k + 8], lk[k + 9], lk[k + 10]).transformDirection(T); lk.set([v.x, v.y, v.z], k); lk.set([q.x, q.y, q.z, q.w, n.x, n.y, n.z], k + 4); moved = true; } if (st[o + 12] > 1) continue; }
      moved = true; const len = st[o + 11], drag = 2.6 + 0.02 / (len + 0.01);
      if (st[o + 6] === 0) { st[o + 1] -= 9.81 * dt; for (let c = 0; c < 3; c++) st[o + c] *= Math.exp(-drag * dt); const t = st[o + 13] += dt; if (lk[k + 15] < 0) lk[k + 15] = -Math.min(0.012, 0.16 * len) * smooth(0, 0.25, t); st[o] += Math.sin(t * 7 + L) * 0.5 * dt; st[o + 2] += Math.cos(t * 6 + L * 2) * 0.5 * dt; v.x += st[o] * dt; v.y += st[o + 1] * dt; v.z += st[o + 2] * dt; }
      q.set(lk[k + 4], lk[k + 5], lk[k + 6], lk[k + 7]); const w = Math.hypot(st[o + 3], st[o + 4], st[o + 5]); if (w > 1e-3 && st[o + 6] === 0) { q2.setFromAxisAngle(n.set(st[o + 3] / w, st[o + 4] / w, st[o + 5] / w), w * dt); q.premultiply(q2); }
      if (st[o + 6] === 0) {                                // a falling lock feels with both ends too, on clothes, face and neck
        const ax = Fallen.t.set(st[o + 7], st[o + 8], st[o + 9]).applyQuaternion(q), hl = len * 0.45; let hitEnd = false; for (const e1 of [-hl, 0, hl]) {
          n.copy(v).addScaledVector(ax, e1); if (n.y > 1.5) continue; const sd = this.skinAt(n.x, n.y, n.z);
          if (sd < 0.005) { const g = this.skinSlope(n.x, n.y, n.z), c = Math.min(0.02, 0.005 - sd); v.x += g[0] * c; v.y += g[1] * c; v.z += g[2] * c; const vn = st[o] * g[0] + st[o + 1] * g[1] + st[o + 2] * g[2]; if (vn < 0.12) { const k1 = 0.12 - vn; st[o] += g[0] * k1; st[o + 1] += Math.min(0, g[1] * k1); st[o + 2] += g[2] * k1; } n.copy(v).addScaledVector(ax, e1); }
          if (e1 && (this.seat(n.applyMatrix4(chestInv)), this.body.dist(n.x, n.y, n.z) < 0.004)) { hitEnd = true; break; }
        }
        if (hitEnd) { lk[k] = v.x; lk[k + 1] = v.y; lk[k + 2] = v.z; lk[k + 4] = q.x; lk[k + 5] = q.y; lk[k + 6] = q.z; lk[k + 7] = q.w; this.loosen(L, 1); continue; }
      }
      this.seat(n.copy(v).applyMatrix4(chestInv)); const d = this.body.sample(n.x, n.y, n.z); let nx = 0, ny = 1, nz = 0, touch = 0;
      if (d < 0.006) { n.set(this.body.gx, this.body.gy, this.body.gz).transformDirection(chest); nx = n.x; ny = n.y; nz = n.z; v.addScaledVector(n, 0.006 - d); touch = 1; } else if (v.y < 0.006) { v.y = 0.006; touch = 2; }
      if (touch && st[o + 6] === 0) { lk[k] = v.x; lk[k + 1] = v.y; lk[k + 2] = v.z; this.loosen(L, touch); moved = true; continue; }
      if (touch) {
        const vn = st[o] * nx + st[o + 1] * ny + st[o + 2] * nz; if (vn < 0) { st[o] -= vn * nx; st[o + 1] -= vn * ny; st[o + 2] -= vn * nz; } const f = Math.exp(-(touch === 2 ? 14 : 5 * Math.max(0, ny) + 1) * dt); st[o] *= f; st[o + 1] *= f; st[o + 2] *= f; for (let c = 3; c < 6; c++) st[o + c] *= 0.8;
        n.set(st[o + 7], st[o + 8], st[o + 9]).applyQuaternion(q); const along = n.dot(v.constructor === THREE.Vector3 ? Fallen.t.set(nx, ny, nz) : Fallen.t); Fallen.m.copy(n).addScaledVector(Fallen.t, -along).normalize(); if (Fallen.m.lengthSq() > 0.5) { q2.setFromUnitVectors(n, Fallen.m); const id = Fallen.id.identity(); q.premultiply(id.slerp(q2, Math.min(1, dt * 14))); }
        const s = lk[k + 11] = Math.max(0.14, lk[k + 11] * Math.exp(-dt * 7)); lk[k + 8] = nx; lk[k + 9] = ny; lk[k + 10] = nz; st[o + 12] += dt; const sp = Math.hypot(st[o], st[o + 1], st[o + 2]);
        if (touch === 2 && s < 0.16 && st[o + 12] > 0.5) st[o + 6] = 2; if (touch === 1) { if (ny > 0.62 && sp < 0.25 && s < 0.3) { st[o + 6] = 1; if (s < 0.16) st[o + 12] = 2; } else if (st[o + 6] === 1 && ny <= 0.55) st[o + 6] = 0; }
      }
      const b = st[o + 6] === 0 && !touch ? -0.05 * Math.min(1, len * 6) : 0; for (let c = 0; c < 3; c++) lk[k + 12 + c] += (st[o + c] * b - lk[k + 12 + c]) * 0.2;
      lk[k] = v.x; lk[k + 1] = v.y; lk[k + 2] = v.z; lk[k + 4] = q.x; lk[k + 5] = q.y; lk[k + 6] = q.z; lk[k + 7] = q.w;
    }
    if (this.sweepT > 0) {
      this.sweepT -= dt; for (let L = 0; L < this.locks; L++) if (st[L * 14 + 6] === 3) { const k = L * 16; lk[k] += this.sweepDir[0] * dt; lk[k + 2] += this.sweepDir[1] * dt; lk[k + 3] = clamp(this.sweepT * 3, 0, 1); }
      if (this.sweepT <= 0) this.removeSwept();
    }
    if (moved) this.tL.needsUpdate = true;
  }
  skinSlope(x, y, z) { const e = 0.003, gx = this.skinAt(x + e, y, z) - this.skinAt(x - e, y, z), gy = this.skinAt(x, y + e, z) - this.skinAt(x, y - e, z), gz = this.skinAt(x, y, z + e) - this.skinAt(x, y, z - e), l = 1 / (Math.sqrt(gx * gx + gy * gy + gz * gz) + 1e-9); return [gx * l, gy * l, gz * l]; }
  skinAt(x, y, z) { const h = this.headInv, s = this.shell; if (!h || !s) return 1; return s.skinD(h[0] * x + h[4] * y + h[8] * z + h[12], h[1] * x + h[5] * y + h[9] * z + h[13], h[2] * x + h[6] * y + h[10] * z + h[14]); }
  seat(n) { const s = this.shell; if (!s?.stay || n.y >= 0.99) return n; const b = s.seat(n.x, n.y, n.z); return n.set(b[0], b[1], b[2]); }   // the lap keeps still
  range(L) { let a = 0, b = this.n; while (a < b) { const m = (a + b) >> 1; if (this.info[m * 2] < L) a = m + 1; else b = m; } let e = a; while (e < this.n && this.info[e * 2] === L) e++; return [a, e]; }
  loosen(L, touch, plain) {                                      // bakes turn and bend into the hairs, so they can settle one by one
    const k = L * 16, o = L * 14, lk = this.lk, q = Fallen.q.set(lk[k + 4], lk[k + 5], lk[k + 6], lk[k + 7]), v = Fallen.v, [a, e] = this.range(L);
    for (let i = a; i < e; i++) { const ya = plain ? 0 : (hash1(i * 5 + 2) - 0.5) * (touch === 2 ? 0.9 : 0.35), cy = Math.cos(ya), sy = Math.sin(ya), bn = plain ? 0 : (hash1(L * 3 + 1) - 0.3) * 0.05 + (hash1(i * 5 + 3) - 0.5) * 0.03; for (let j = 0; j < PTS; j++) { const b = (i * PTS + j) * 4, t = j / (PTS - 1) - 0.5; v.set(this.pos[b], this.pos[b + 1], this.pos[b + 2]).applyQuaternion(q); { const X = v.x * cy - v.z * sy, Z = v.x * sy + v.z * cy; v.x = X + bn * (t * t - 0.08) * 2; v.z = Z + bn * (t * t - 0.08); } this.pos[b] = v.x + lk[k + 12] * t * t; this.pos[b + 1] = v.y + lk[k + 13] * t * t; this.pos[b + 2] = v.z + lk[k + 14] * t * t; } }
    const c = this.len; this.low.fill(0, a, e); for (let i = a; i < e; i++) { let s = 0; for (let b = i * PTS * 4 + 4; b < (i + 1) * PTS * 4; b += 4) s += Math.hypot(this.pos[b] - this.pos[b - 4], this.pos[b + 1] - this.pos[b - 3], this.pos[b + 2] - this.pos[b - 2]); c[i] = s / (PTS - 1); }
    lk.set([0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0], k + 4); this.gap.fill(0, a, e); this.st[o + 6] = 4; this.st[o + 12] = 0; this.st[o + 9] = touch; this.st[o] *= 0.3; this.st[o + 2] *= 0.3; this.tP.needsUpdate = true;
  }
  drape(L, dt, chest, chestInv) {
    const k = L * 16, o = L * 14, lk = this.lk, st = this.st, P = this.pos, [a, e] = this.range(L), B = this.body, C = chestInv.elements, F = chest.elements, X0 = lk[k], Y0 = lk[k + 1], Z0 = lk[k + 2]; st[o + 12] += dt; const age = st[o + 12], off = st[o + 9] === 3; let fall = Math.min(0.02, (0.25 + 5 * age) * dt); const ax = F[12], az = F[14], w = Fallen.w, D = Fallen.near, sh = this.shell, stays = !!sh?.stay, c0 = C[0], c1 = C[1], c2 = C[2], c4 = C[4], c5 = C[5], c6 = C[6], c8 = C[8], c9 = C[9], c10 = C[10], c12 = C[12], c13 = C[13], c14 = C[14], at = (x, y, z) => { let X = c0 * x + c4 * y + c8 * z + c12, Y = c1 * x + c5 * y + c9 * z + c13, Z = c2 * x + c6 * y + c10 * z + c14; if (stays && Y < 0.99) { const b = sh.seat(X, Y, Z); X = b[0]; Y = b[1]; Z = b[2]; } w.x = X; w.y = Y; w.z = Z; return B.dist(X, Y, Z); }; let far = 0, air = 0, floor = 0; const low = this.low, grip = off ? 0.95 : hash1(L * 23 + 3) < 0.45 ? 0.3 : 0.8;   // some locks stay lying on the cloth, others slide off
    st[o] *= 0.9; st[o + 2] *= 0.9;
    // Many hairs at once: they take turns, each with a longer step. What lies on the floor is done.
    const turns = this.turns, beat = this.beat, fall1 = fall, dx1 = st[o] * dt, dz1 = st[o + 2] * dt, w1 = (hash1(L * 17 + 5) - 0.5) * 0.7, w2 = (hash1(L * 19 + 8) - 0.35) * 0.7, free = fall1 * 1.9 + Math.hypot(dx1, dz1), gap = this.gap, wide = Math.abs(lk[k + 15]); if (turns > 1) { fall = Math.min(0.05, fall * turns); dt *= turns; }
    for (let i = a; i < e; i++) {
      if (low[i] === 1) { floor++; continue; }
      if (!off && gap[i] > free + 0.02) {                   // nothing near: it simply falls on, every picture, until it has used up the room it had
        const x1 = dx1 + (w1 + (hash1(i * 7 + 4) - 0.5) * 0.45) * fall1, z1 = dz1 + (w2 + (hash1(i * 7 + 6) - 0.5) * 0.45) * fall1; for (let b = i * PTS * 4, n = b + PTS * 4; b < n; b += 4) { P[b] += x1; P[b + 1] -= fall1; P[b + 2] += z1; } gap[i] -= free + this.stir; air++; continue;
      } this.busy++; if (turns > 1 && (i + beat) % turns) { if (low[i] === 2) air++; continue; }
      const h = 0.0012 + 0.006 * hash1(i * 3 + 1), hc = h + 0.0018, b0 = i * PTS * 4, wx = (w1 + (hash1(i * 7 + 4) - 0.5) * 0.45) * fall, wz = (w2 + (hash1(i * 7 + 6) - 0.5) * 0.45) * fall; let on = 0, up = 0, sx = 0, sz = 0, room = 1; if (off) { const m = b0 + (PTS >> 1) * 4, dx = P[m] + X0 - ax, dz = P[m + 2] + Z0 - az, r = Math.hypot(dx, dz) || 1, R = 0.36 + 0.24 * hash1(i * 11 + 2); if (r < R) { const v1 = Math.min(1.1, (R - r) * 9) * dt; sx = dx / r * v1; sz = dz / r * v1; } }
      for (let j = 0; j < PTS; j++) {
        const b = b0 + j * 4; let x = P[b] + X0 + st[o] * dt + sx, y = P[b + 1] + Y0 - fall, z = P[b + 2] + Z0 + st[o + 2] * dt + sz; const d = D[j] = at(x, y, z); room = Math.min(room, y - h, d < 1 || y < 0.2 ? d : Math.max(0.03, y - 1.18), y > 1.5 ? y - 1.5 : y > 0.98 ? 0.06 : 1);   // beyond the grid of her clothes nothing is known but the way down to it
        if (d > 0.02 && y > h) { x += wx; z += wz; } if (d < hc + 0.002 && !off) on = 1; if (d < hc) {
          B.sample(w.x, w.y, w.z); let c = Math.min(0.04, hc - d); const gx = F[0] * B.gx + F[4] * B.gy + F[8] * B.gz, gy = F[1] * B.gx + F[5] * B.gy + F[9] * B.gz, gz = F[2] * B.gx + F[6] * B.gy + F[10] * B.gz;
          if (gy > grip) { x += (P[b] + X0 - x) * 0.92; y += (P[b + 1] + Y0 - y) * 0.92; z += (P[b + 2] + Z0 - z) * 0.92; c = clamp(hc - at(x, y, z), 0, 0.04); }   // cloth holds it
          x += gx * c; y += gy * c; z += gz * c; if (gy < grip) { const sl = (grip + 0.05 - gy) * fall * 0.7; x += gx * sl; z += gz * sl; }
        }
        if (y > 0.98 && y < 1.5) { const sd = this.skinAt(x, y, z); if (sd < d) D[j] = sd; room = Math.min(room, sd); if (sd < h) { const g = this.skinSlope(x, y, z), c = Math.min(0.02, h - sd); x += g[0] * c; y += g[1] * c; z += g[2] * c; if (age > 1.5) on = 1; } }
        if (y < h) y = h; if (y > 0.03) up = 1; P[b] = x - X0; P[b + 1] = y - Y0; P[b + 2] = z - Z0;
      }
      gap[i] = on || !up ? 0 : room; low[i] = up ? on ? 0 : 2 : 1; if (!up) floor++; else if (!on) air++;   // 0 on her, 1 on the floor, 2 in the air
      const len = this.len[i]; for (let pass = 0; pass < 3; pass++) for (let j = 1; j < PTS; j++) { const b = b0 + j * 4; let dx = P[b] - P[b - 4], dy = P[b + 1] - P[b - 3], dz = P[b + 2] - P[b - 2]; const l = Math.hypot(dx, dy, dz) + 1e-9, f = (l - len) / l * 0.5; dx *= f; dy *= f; dz *= f; P[b] -= dx; P[b + 1] -= dy; P[b + 2] -= dz; P[b - 4] += dx; P[b - 3] += dy; P[b - 2] += dz; far = Math.max(far, Math.abs(f)); }
      for (let j = 0, b = b0; j < PTS; j++, b += 4) if (D[j] < 0.03) for (let t = 0; t < 2; t++) {
        const x = P[b] + X0, y = P[b + 1] + Y0, z = P[b + 2] + Z0, d = at(x, y, z); let c = hc * 0.8 - d; if (c > 0) { B.sample(w.x, w.y, w.z); c = Math.min(c, 0.05); P[b] += (F[0] * B.gx + F[4] * B.gy + F[8] * B.gz) * c; P[b + 1] += (F[1] * B.gx + F[5] * B.gy + F[9] * B.gz) * c; P[b + 2] += (F[2] * B.gx + F[6] * B.gy + F[10] * B.gz) * c; }
        else { c = y > 0.98 && y < 1.5 ? h * 0.8 - this.skinAt(x, y, z) : 0; if (c > 0) { const g = this.skinSlope(x, y, z); c = Math.min(c, 0.03); P[b] += g[0] * c; P[b + 1] += g[1] * c; P[b + 2] += g[2] * c; } else break; }
      }
    }
    this.tP.needsUpdate = true; if (wide > 0) this.flatten(a, e, X0, Y0, Z0, wide, dt / turns, F, at, w, turns); if (age < 0.9 || (air && age < 6)) return;
    if (floor && floor < e - a && this.locks < this.maxLocks) this.split(L, a, e, low); this.rest(L); if (this.info[(e - 1) * 2] !== L) this.rest(L + 1);
  }
  // Where a hair lies on something, its curl or wave lies flat along it; how far and on what slope is kept with each point (see lying()).
  flatten(a, e, X0, Y0, Z0, wide, dt, F, at, w, turns) {
    const P = this.pos, B = this.body, low = this.low, gap = this.gap, reach = 0.009 + 1.3 * wide, up = Math.max(1, Math.round(dt * turns * 150)), down = Math.max(1, Math.round(dt * turns * 40));
    for (let i = a; i < e; i++) {
      const b0 = i * PTS * 4; if (gap[i] > reach) { if (P[b0 + 3] === 0) continue; } else if (turns > 1 && low[i] !== 1 && (i + this.beat) % turns) continue; if (low[i] === 1 && P[b0 + 3] >= LAID) continue;
      for (let j = 0, b = b0; j < PTS; j++, b += 4) {
        const x = P[b] + X0, y = P[b + 1] + Y0, z = P[b + 2] + Z0, was = Math.round(P[b + 3] * 16384), m = was >> 10; let nx = ((was & 31) / 15.5) - 1, nz = ((was >> 5 & 31) / 15.5) - 1, t = false;
        if (y < reach) { nx = nz = 0; t = true; } else if (at(x, y, z) < reach) { B.sample(w.x, w.y, w.z); nx = F[0] * B.gx + F[4] * B.gy + F[8] * B.gz; nz = F[2] * B.gx + F[6] * B.gy + F[10] * B.gz; t = true; }
        else if (y > 0.98 && y < 1.5 && this.skinAt(x, y, z) < reach) { const g = this.skinSlope(x, y, z); nx = g[0]; nz = g[2]; t = true; }
        P[b + 3] = !t && !m ? 0 : lying((t ? Math.min(15, m + up) : Math.max(0, m - down)) / 15, nx, nz);
      }
    }
  }
  // Point x (0..1) along piece i as it is drawn, in the world: the same sums as in the shader above.
  where(i, x, out) {
    const P = this.pos, lk = this.lk, k = this.info[i * 2] * 16, b0 = i * PTS * 4, yy = this.info[i * 2 + 1], X = x * (PTS - 1), j = Math.min(Math.floor(X), PTS - 2), f = X - j, f2 = f * f, f3 = f2 * f, q = Fallen.q.set(lk[k + 4], lk[k + 5], lk[k + 6], lk[k + 7]), B = b0 + j * 4, p = [0, 0, 0], g = [0, 0, 0];
    for (let c = 0; c < 3; c++) { const b = P[B + c], d = P[B + 4 + c], a = j > 0 ? P[B - 4 + c] : 2 * b - d, e = j < PTS - 2 ? P[B + 8 + c] : 2 * d - b; p[c] = 0.5 * (2 * b + (d - a) * f + (2 * a - 5 * b + 4 * d - e) * f2 + (3 * b - a - 3 * d + e) * f3); g[c] = 0.5 * (d - a + 2 * (2 * a - 5 * b + 4 * d - e) * f + 3 * (3 * b - a - 3 * d + e) * f2); }
    const r = Math.abs(lk[k + 15]); if (r > 0) {
      const n = Math.floor(yy), y = yy - n, w = Math.min(n / 8, 0.8 * (this.rows() - 1)), h = y * 6.2831853 + w * (x - 0.5), s1 = y * 5.77, kk = r * (0.7 + 0.6 * (s1 - Math.floor(s1))), E = b0 + (PTS - 1) * 4, uz = P[E + 2] - P[b0 + 2], ul = Math.hypot(P[E] - P[b0], P[E + 1] - P[b0 + 1], uz) || 1, e = Math.abs(uz / ul) > 0.9 ? [1, 0, 0] : [0, 0, 1];
      let l = 1 / (Math.hypot(g[0], g[1], g[2]) || 1); const T = g.map(v => v * l), et = e[0] * T[0] + e[2] * T[2], A = e.map((v, c) => v - T[c] * et); l = 1 / Math.hypot(A[0], A[1], A[2]); for (let c = 0; c < 3; c++) A[c] *= l; const D = [T[1] * A[2] - T[2] * A[1], T[2] * A[0] - T[0] * A[2], T[0] * A[1] - T[1] * A[0]], O = A.map((v, c) => kk * (Math.cos(h) * v + Math.sin(h) * D[c])), S = [0, 0, 0, 0];
      for (const [at, m] of [[B + 3, 1 - f], [B + 7, f]]) { const c = Math.round(P[at] * 16384), t = (c >> 10) / 15 * m, hx = (c & 31) / 15.5 - 1, hz = (c >> 5 & 31) / 15.5 - 1; S[0] += hx * t; S[1] += Math.sqrt(Math.max(0, 1 - hx * hx - hz * hz)) * t; S[2] += hz * t; S[3] += t; }
      if (S[3] > 0) { const l2 = 1 / Math.hypot(S[0], S[1], S[2]), d = (O[0] * S[0] + O[1] * S[1] + O[2] * S[2]) * l2 * l2 * 0.88 * S[3]; for (let c = 0; c < 3; c++) O[c] -= S[c] * d; } for (let c = 0; c < 3; c++) p[c] += O[c];
    }
    const t = x - 0.5, v = out.set(p[0], p[1], p[2]).applyQuaternion(q); v.x += lk[k + 12] * t * t; v.y += lk[k + 13] * t * t; v.z += lk[k + 14] * t * t; const sq = 1 - lk[k + 11], h = (v.x * lk[k + 8] + v.y * lk[k + 9] + v.z * lk[k + 10]) * sq, s7 = yy * 7.31, up = sq * (0.0006 + 0.003 * (s7 - Math.floor(s7))) - h; v.x += lk[k + 8] * up + lk[k]; v.y += lk[k + 9] * up + lk[k + 1]; v.z += lk[k + 10] * up + lk[k + 2]; return v;
  }
  // Lies still from now on: on the floor (2) or on her clothes, where it turns along with the chair (1). The lock's own place becomes the middle of its hairs.
  rest(L) {
    const k = L * 16, o = L * 14, lk = this.lk, P = this.pos, [a, e] = this.range(L), c = [0, 0, 0], m = 1 / (Math.max(1, e - a) * PTS); for (let b = a * PTS * 4; b < e * PTS * 4; b += 4) for (let q = 0; q < 3; q++) c[q] += P[b + q] * m; for (let b = a * PTS * 4; b < e * PTS * 4; b += 4) for (let q = 0; q < 3; q++) P[b + q] -= c[q];
    for (let q = 0; q < 3; q++) lk[k + q] += c[q]; this.st[o + 6] = this.low[a] === 1 ? 2 : 1; this.st[o + 12] = 2; lk[k + 8] = 0; lk[k + 9] = 1; lk[k + 10] = 0; this.tP.needsUpdate = this.tL.needsUpdate = true;
  }
  // One part of the lock lies on the floor and the rest on her clothes: from now on these are two locks.
  split(L, a, e, low) {
    const w = PTS * 4, order = []; for (let i = a; i < e; i++) if (low[i] !== 1) order.push(i); const mid = a + order.length; for (let i = a; i < e; i++) if (low[i] === 1) order.push(i); const pos = this.pos.slice(a * w, e * w), col = this.col.slice(a * 4, e * 4), len = this.len.slice(a, e), rn = order.map(i => this.info[i * 2 + 1]);
    order.forEach((i, n) => { const t = a + n, f = i - a; this.pos.set(pos.subarray(f * w, f * w + w), t * w); this.col.set(col.subarray(f * 4, f * 4 + 4), t * 4); this.len[t] = len[f]; this.info[t * 2 + 1] = rn[n]; low[t] = t < mid ? 0 : 1; });
    this.gap.fill(0, a, e); for (let i = mid; i < this.n; i++) this.info[i * 2]++; this.st.copyWithin((L + 1) * 14, L * 14, this.locks * 14); this.lk.copyWithin((L + 1) * 16, L * 16, this.locks * 16); this.locks++; const all = this.st[L * 14 + 10], share = (mid - a) / (e - a); this.st[L * 14 + 10] = all * share; this.st[(L + 1) * 14 + 10] = all * (1 - share); this.aCol.needsUpdate = this.aInfo.needsUpdate = true;
  }
  // Everything that lies on her or on the cape slides off and falls to the floor around the chair.
  shakeOff() {
    let strands = 0, locks = 0; for (let L = 0; L < this.locks; L++) { const o = L * 14, k = L * 16, t = this.st[o + 6]; if (t !== 1 && t !== 4) continue; const low = t === 1 && this.lk[k + 1] < 0.05; if (low) continue; if (t === 1) this.loosen(L, 1, true); this.st[o + 9] = 3; this.st[o + 12] = 0.03; strands += this.st[o + 10]; locks++; } if (locks) this.tL.needsUpdate = true; return { strands: Math.round(strands), locks };
  }
  sweep(pos, radius) {
    let strands = 0, locks = 0; for (let L = 0; L < this.locks; L++) { const k = L * 16; if (this.st[L * 14 + 6] === 3 || (pos && ((pos.y < 0.3 && this.st[L * 14 + 6] !== 2) || !this.within(L, pos, radius)))) continue; this.st[L * 14 + 6] = 3; this.st[L * 14 + 12] = 0; strands += this.st[L * 14 + 10]; locks++; }
    if (locks) { this.sweepT = 0.45; this.sweepDir = [0.8, 0.5]; } return { strands: Math.round(strands), locks, left: this.locks - locks };
  }
  // Does a fair share of this lock lie within reach of the broom?
  within(L, pos, radius) { const k = L * 16; if (this.st[L * 14 + 6] === 2 && Math.hypot(this.lk[k] - pos.x, this.lk[k + 2] - pos.z) < radius) return true;   // the middle of a lock that lies still
    const q = Fallen.q.set(this.lk[k + 4], this.lk[k + 5], this.lk[k + 6], this.lk[k + 7]), v = Fallen.v, [a, e] = this.range(L), r2 = radius * radius, st = Math.max(1, (e - a) >> 3); let n = 0, all = 0; for (let i = a; i < e; i += st) { const b = (i * PTS + (PTS >> 1)) * 4; v.set(this.pos[b], this.pos[b + 1], this.pos[b + 2]).applyQuaternion(q); if ((v.x + this.lk[k] - pos.x) ** 2 + (v.z + this.lk[k + 2] - pos.z) ** 2 < r2) n++; all++; } return n >= all * 0.3 && n > 0; }
  removeSwept() {
    const map = new Int32Array(this.locks).fill(-1); let l = 0, m = 0; for (let L = 0; L < this.locks; L++) if (this.st[L * 14 + 6] !== 3) { this.st.copyWithin(l * 14, L * 14, L * 14 + 14); this.lk.copyWithin(l * 16, L * 16, L * 16 + 16); map[L] = l++; }
    for (let i = 0; i < this.n; i++) { const t = map[this.info[i * 2]]; if (t < 0) continue; const a = i * PTS * 4, b = m * PTS * 4; if (a !== b) this.pos.copyWithin(b, a, a + PTS * 4); this.col.copyWithin(m * 4, i * 4, i * 4 + 4); this.len[m] = this.len[i]; this.low[m] = this.low[i]; this.info[m * 2] = t; this.info[m * 2 + 1] = this.info[i * 2 + 1]; m++; }
    this.n = m; this.locks = l; this.gap.fill(0); this.geo.instanceCount = m; this.tP.needsUpdate = this.tL.needsUpdate = this.aCol.needsUpdate = this.aInfo.needsUpdate = true;
  }
  save() { this.savedAt = this.saved?.(); return { n: this.n, locks: this.locks, pos: this.pos.slice(0, this.n * PTS * 4), lk: this.lk.slice(0, this.locks * 16), st: this.st.slice(0, this.locks * 14), col: this.col.slice(0, this.n * 4), info: this.info.slice(0, this.n * 2), r: this.rnd.get(), len: this.len.slice(0, this.n), low: this.low.slice(0, this.n), gap: this.gap.slice(0, this.n), beat: [this.beat, this.busy, this.turns], sweepT: this.sweepT, sweepDir: this.sweepDir?.slice() }; }
  load(s) { if (this.savedAt != null) this.loaded?.(this.savedAt); this.gap.fill(0); if (s.gap) this.gap.set(s.gap); this.n = s.n; this.locks = s.locks; this.pos.set(s.pos); this.lk.set(s.lk); this.st.set(s.st); this.col.set(s.col); this.info.set(s.info); this.rnd.set(s.r); this.sweepT = s.sweepT; this.sweepDir = s.sweepDir?.slice(); this.len.set(s.len); this.low.set(s.low); [this.beat, this.busy, this.turns] = s.beat; this.wound = false; for (let L = 0; L < s.locks; L++) if (s.lk[L * 16 + 15] > 0) this.wound = true; this.geo.instanceCount = this.n; this.tP.needsUpdate = this.tL.needsUpdate = this.aCol.needsUpdate = this.aInfo.needsUpdate = true; }
  dispose() { this.mesh.removeFromParent(); this.geo.dispose(); this.mat.dispose(); this.tP.dispose(); this.tL.dispose(); }
}
Fallen.v = new THREE.Vector3(); Fallen.w = new THREE.Vector3(); Fallen.near = new Float64Array(PTS); Fallen.n = new THREE.Vector3(); Fallen.t = new THREE.Vector3(); Fallen.m = new THREE.Vector3(); Fallen.q = new THREE.Quaternion(); Fallen.q2 = new THREE.Quaternion(); Fallen.id = new THREE.Quaternion();

export class Drips {
  constructor(scene, max = 160) {
    this.max = max; this.d = new Float32Array(max * 7); this.n = 0; this.mat = new THREE.MeshStandardMaterial({ color: 0xdfe9f0, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.62 }); this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), this.mat, max); this.mesh.name = 'drips'; this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.raycast = () => {}; scene.add(this.mesh); this.m = new THREE.Matrix4(); this.r = makeRng(12); this.carry = 0;
  }
  update(dt, sim, strands, head, body, chestInv) {
    let wet = 0; const { G, M } = sim; if ((this.age = (this.age || 0) + 1) % 10 === 0 || this.wet === undefined) { for (let g = 0; g < G; g += 5) { const i = Math.max(1, sim.live[g] - 4); wet += Math.max(0, sim.wet[g * M + i] - 0.55); } this.wet = wet / (G / 5); if (sim.L < 0.14) { let l = 0; for (let g = 0; g < G; g += 5) l += sim.mean[g]; this.wet *= Math.min(1, Math.max(0.04, (l / (G / 5) - 0.025) / 0.07)); } }
    this.carry += this.wet * 130 * dt; const v = new THREE.Vector3();
    while (this.carry > 1) { this.carry--; if (this.n >= this.max) continue; for (let t = 0; t < 12; t++) { const g = Math.floor(this.r() * G), i = Math.max(1, Math.min(M - 1, Math.round(sim.uOf(sim.mean[g])))), j = g * M + i; if (sim.wet[j] < 0.55 || sim.mode[g] === 2) continue; v.set(sim.p[j * 3], sim.p[j * 3 + 1], sim.p[j * 3 + 2]).applyMatrix4(head); this.d.set([v.x, v.y, v.z, 0, 0, 0, 0.0007 + this.r() * 0.0007], this.n++ * 7); break; } }
    let k = 0; for (let i = 0; i < this.n; i++) { const o = i * 7, d = this.d; d[o + 4] -= 9.81 * dt; d[o + 1] += d[o + 4] * dt; v.set(d[o], d[o + 1], d[o + 2]).applyMatrix4(chestInv); if (d[o + 1] < 0 || body.dist(v.x, v.y, v.z) < 0) continue; if (k !== i) d.copyWithin(k * 7, o, o + 7); const s = d[k * 7 + 6], st = 1 + Math.min(3, -d[k * 7 + 4] * 1.4); this.m.makeScale(s, s * st, s).setPosition(d[k * 7], d[k * 7 + 1], d[k * 7 + 2]); this.mesh.setMatrixAt(k++, this.m); }
    if (k || this.n) this.mesh.instanceMatrix.needsUpdate = true; this.n = k; this.mesh.count = k;
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mat.dispose(); }
}
// Thin layer over the skin where hair grows: roots and shade between the strands, open along the parting.
export class ScalpShade {                                   // the roots seen between the hairs: always the colour, wetness and foam of the hair that grows right there
  constructor(scene, sc, offset) {
    const N = sc.count, g = new THREE.BufferGeometry(), p = new Float32Array(N * 3), d = new Float32Array(N); for (let i = 0; i < N; i++) { d[i] = sc.den[i]; for (let c = 0; c < 3; c++) p[i * 3 + c] = sc.pos[i * 3 + c] + sc.nor[i * 3 + c] * offset; }
    this.pos = sc.pos; this.den = sc.den; this.tint = new THREE.BufferAttribute(new Float32Array(N * 3), 3); this.state = new THREE.BufferAttribute(new Float32Array(N * 2), 2); this.tint.setUsage(THREE.DynamicDrawUsage); this.state.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(sc.nor, 3)); g.setAttribute('den', new THREE.BufferAttribute(d, 1)); g.setAttribute('rim', new THREE.BufferAttribute(edgeDistance(sc, sc.pos, N), 1)); g.setAttribute('tint', this.tint); g.setAttribute('state', this.state); g.setIndex(new THREE.BufferAttribute(sc.idx, 1));
    this.u = { uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uFill: { value: 0.9 }, uGap: { value: 0.72 }, uCrisp: { value: 0 }, uDeep: { value: 1 }, uShine: { value: 1 }, uPw: { value: new Array(24).fill(0) }, uPo: { value: new Array(24).fill(1) } };   // uDeep: below 1 between thick curls, where little light reaches the skin; uShine the same for the gloss of wet skin
    this.mat = new THREE.MeshStandardMaterial({ roughness: 0.75, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    this.mat.onBeforeCompile = s => { Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float den, rim; attribute vec3 tint; attribute vec2 state; varying float vDen, vRim; varying vec3 vP, vTint; varying vec2 vSt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDen = den; vRim = rim; vP = position; vTint = tint; vSt = state;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying float vDen, vRim; varying vec3 vP, vTint; varying vec2 vSt; uniform vec3 uA, uB; uniform float uCrisp, uFill, uGap, uDeep, uShine, uPw[24], uPo[24]; float hs(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float r = 0.; for (int k = 0; k < 8; k++) { vec3 o = vec3(k & 1, (k >> 1) & 1, k >> 2), m = mix(1. - f, f, o); r += hs(i + o) * m.x * m.y * m.z; } return r; }
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }`).replace('#include <map_fragment>', `
vec3 ab = uB - uA, va = vP - uA; ab.y *= 1. - step(.01, uCrisp); va.y *= 1. - step(.01, uCrisp); float abl = length(ab), tr = dot(va, ab) / (abl * abl), tt = clamp(tr, 0., 1.); vec3 off = va - ab * tt; float pf = tt * 23., gap = uGap; int pi = int(min(22., floor(pf))); pf -= float(pi); off -= vec3(-ab.z, 0., ab.x) / max(1e-5, length(ab.xz)) * mix(uPw[pi], uPw[pi + 1], pf); gap *= mix(uPo[pi], uPo[pi + 1], pf); float pd = length(off), sf = step(.01, uCrisp) * min(1., (1. - uCrisp) * 2.5);   // sf: the soft line she comes in with: thinner, uneven, and gone at the crown
  float r2 = n3(vP * 260. + 7.);
// fine strands that run away from the parting: straight across along it, fanning out at both ends
vec3 al = ab / abl, sd = normalize(cross(vec3(0, 1, 0), al)); float sx = dot(off, sd), across = tt * abl + atan(dot(off, al), abs(sx) + .004) * .024, side = sx > 0. ? 3.7 : 0., px = max(fwidth(across), 1e-6);
float l1 = vn(vec2(across * 1900. + side, pd * 34.)), l2 = vn(vec2(across * 800. + side * 2., pd * 16. + 5.)), line = mix(.5, l1, clamp(.00035 / px, 0., 1.)) * .62 + mix(.5, l2, clamp(.0009 / px, 0., 1.)) * .38;
float ed, lather = smoothstep(.06, .5, vSt.y * (1. + .6 * (r2 - .5))), wet = smoothstep(.1, .8, vSt.x); ed = clamp(min(vRim / .012, vDen * 1.15), 0., 1.); diffuseColor.rgb = mix(vTint * mix(mix(.92, .34, smoothstep(.45, 1., ed)), 1.12, smoothstep(.22, .78, line)) * mix(1., uDeep, smoothstep(.3, .9, ed)), vec3(.78, .77, .75) * (.62 + .38 * line), lather * .72);
// the hairline: over 12 mm ever fewer and finer hairs, no line where it stops; without the dark of the roots, which would make brown specks on light skin
ed = smoothstep(0., 1., ed * 1.1 + ((r2 - .5) * .35 + (line - .5) * .9) * 4. * ed * (1. - ed));
diffuseColor.a *= ed * uFill * mix(.86, 1., r2) * (1. - gap * (1. - .6 * sf * smoothstep(.36, .62, n3(vP * 85. + 3.))) * (1. - sf * smoothstep(.62, .98, tt)) * (1. - smoothstep(mix(.0006, .0005, uCrisp) - .0004 * sf, mix(.0022, .0015, uCrisp) - .0008 * sf, pd + (r2 - .5) * (mix(.0010, .0005, uCrisp) + .0008 * sf))));   // roots and their shadows between the hairs`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .42, wet * (1. - lather));').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= uShine; material.specularF90 *= uShine;'); };
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.name = 'scalpShade'; this.mesh.matrixAutoUpdate = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 1; this.mesh.raycast = () => {}; scene.add(this.mesh);
  }
  part(part) { this.u.uCrisp.value = +part.crisp || 0; this.u.uA.value.fromArray(part.a); this.u.uB.value.fromArray(part.b); for (let i = 0; i < 24; i++) { this.u.uPw.value[i] = part.w?.[i] ?? 0; this.u.uPo.value[i] = part.open?.[i] ?? 1; } }
  // Which strands and which guide hair grow nearest to every corner of the scalp.
  link(root, n, guides, G) {
    const N = this.den.length, P = this.pos, on = []; for (let i = 0; i < N; i++) if (this.den[i] > 0.12) on.push(i); this.on = Uint32Array.from(on); this.near = new Uint32Array(on.length * 5); this.guide = new Uint16Array(on.length); const S = 0.008, grid = new Map(), key = (x, y, z) => (Math.floor(x / S) + 512) * 1048576 + (Math.floor(y / S) + 512) * 1024 + Math.floor(z / S) + 512;
    for (let s = 0; s < n; s++) { const k = key(root[s * 3], root[s * 3 + 1], root[s * 3 + 2]); (grid.get(k) ?? grid.set(k, []).get(k)).push(s); }
    on.forEach((i, e) => { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], best = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) for (const s of grid.get(key(x + a * S, y + b * S, z + c * S)) || []) best.push([(root[s * 3] - x) ** 2 + (root[s * 3 + 1] - y) ** 2 + (root[s * 3 + 2] - z) ** 2, s]);
      if (!best.length) for (let s = 0; s < n; s += 7) best.push([(root[s * 3] - x) ** 2 + (root[s * 3 + 1] - y) ** 2 + (root[s * 3 + 2] - z) ** 2, s]); best.sort((a, b) => a[0] - b[0]); for (let c = 0; c < 5; c++) this.near[e * 5 + c] = best[Math.min(c, best.length - 1)][1];
      let d = 1e9, g0 = 0; for (let g = 0; g < G; g++) { const q = (guides[g * 3] - x) ** 2 + (guides[g * 3 + 1] - y) ** 2 + (guides[g * 3 + 2] - z) ** 2; if (q < d) { d = q; g0 = g; } } this.guide[e] = g0; });
  }
  refresh(pigment, sim) {
    if (!this.on) return; const { on, near, guide } = this, T = this.tint.array, U = this.state.array, { col, paste } = pigment, M = sim.M, C = [0, 0, 0];
    for (let e = 0; e < on.length; e++) {
      C[0] = C[1] = C[2] = 0; for (let k = 0; k < 5; k++) { const i = pigment.seg(near[e * 5 + k], 0) * 4, a = smooth(0.08, 0.55, paste[i + 3] / 255) * 0.9; for (let c = 0; c < 3; c++) C[c] += (col[i + c] / 255) ** 2 * (1 - a) + (paste[i + c] / 255) ** 2 * a; }
      const o = guide[e] * M, wet = (sim.wet[o + 1] + sim.wet[o + 3]) / 2, i = on[e], dark = (1 - 0.22 * wet) / 5; for (let c = 0; c < 3; c++) T[i * 3 + c] = 5 * dark * (C[c] / 5) ** (1 + 0.45 * wet); U[i * 2] = wet; U[i * 2 + 1] = (sim.foam[o + 1] + sim.foam[o + 2] + sim.foam[o + 4]) / 3;
    }
    this.tint.needsUpdate = this.state.needsUpdate = true;
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mat.dispose(); }
}
export function makeClip() {                                // a plain duck-bill section clip, 8 cm long
  const g = new THREE.Group(), m = new THREE.MeshPhysicalMaterial({ color: 0x1b1b1f, roughness: 0.28, clearcoat: 0.6 }), steel = new THREE.MeshStandardMaterial({ color: 0xc9ccd0, metalness: 1, roughness: 0.25 });
  for (const s of [1, -1]) { const sh = new THREE.Shape(); sh.moveTo(0, -0.006); sh.quadraticCurveTo(0.05, -0.007, 0.072, -0.0012); sh.quadraticCurveTo(0.074, 0, 0.072, 0.0012); sh.quadraticCurveTo(0.05, 0.007, 0, 0.006); sh.closePath(); const b = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.0016, bevelEnabled: true, bevelSize: 0.0006, bevelThickness: 0.0006, bevelSegments: 2, curveSegments: 10 }), m); b.position.set(-0.03, 0, s > 0 ? 0.004 : -0.004); b.rotation.y = s * -0.05; b.castShadow = true; g.add(b); }
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.013, 12), steel); pin.position.set(-0.024, 0, 0.001); g.add(pin); g.name = 'sectionClip'; return g;
}
