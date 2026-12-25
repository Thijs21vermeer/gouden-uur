// Short hair as a map of her scalp: for every half millimetre of skin the length (mm) that clippers have left there. Strokes are drawn into this map, and everything
// that shows short hair reads it: the drawn strands (hair.js), the dense short hairs and the shade of the roots on the skin (stoppels.js), the judge (game/fade.js).
// Clippers only ever take hair away, so every stroke is a minimum: going over a spot twice never makes it longer.
import * as THREE from 'three';
import { clamp, smooth } from './math.js';

export const N = 1024, OPEN = 40, WIDE = 2.75, TILE = N / 16;            // texels, mm from where hair counts as not clipped, how far down from the crown the map reaches (radians)
const enc = l => l >= OPEN ? 255 : Math.min(254, Math.round(255 * Math.sqrt(l / OPEN))), DEC = Float32Array.from({ length: 256 }, (_, i) => (i === 255 ? 1e3 : OPEN * (i / 255) ** 2));
// Equal steps of `tone` look equally big to the eye: from bald to 1.5 mm is as much as from 1.5 to 4.5 mm.
export const tone = l => Math.log(1 + Math.min(l, OPEN) / 1.5), untone = t => 1.5 * (Math.exp(t) - 1);
export const GLSL = /* glsl */`uniform sampler2D tKort; uniform vec3 uKc; uniform float uKt;
vec2 kortUv(vec3 p) { vec3 d = normalize(p - uKc); return .5 + d.xz * (acos(clamp(d.y, -1., 1.)) * uKt / max(length(d.xz), 1e-4)); }
float kortAt(vec3 p) { float v = textureLod(tKort, kortUv(p), 0.).r; return v * v * ${OPEN}.; }   // mm; ${OPEN} = not clipped
`;

export class Kort {
  constructor(sc, smp) {
    this.sc = sc; this.c = [0, smp.centre[1] - 0.03, smp.centre[2] + 0.014]; this.len = null; this.on = false; this.version = 0; this.kept = null; this.deep = 0.00105;
    const d = new Uint8Array(4).fill(255); this.tex = new THREE.DataTexture(d, 2, 2, THREE.RedFormat, THREE.UnsignedByteType); this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.tex.unpackAlignment = 1; this.tex.needsUpdate = true;
    this.u = { tKort: { value: this.tex }, uKc: { value: new THREE.Vector3().fromArray(this.c) }, uKt: { value: 0.5 / WIDE } };
  }
  uv(x, y, z, o) { const c = this.c; x -= c[0]; y -= c[1]; z -= c[2]; const h = Math.hypot(x, z), r = Math.atan2(h, y) / WIDE * 0.5 / Math.max(h, 1e-6); o[0] = (0.5 + x * r) * N - 0.5; o[1] = (0.5 + z * r) * N - 0.5; return o; }
  // Lays the map out over her head once: where on the skin every texel lies, how much hair grows there, how far it is from the hairline.
  build() {
    if (this.len) return; const { sc } = this, n = sc.count, U = new Float32Array(n * 2), o = [0, 0], P = this.pos = new Float32Array(N * N * 3), D = this.den = new Uint8Array(N * N), has = this.has = new Uint8Array(N * N), S = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) S[i * 3 + c] = sc.pos[i * 3 + c] + sc.nor[i * 3 + c] * this.deep; this.uv(S[i * 3], S[i * 3 + 1], S[i * 3 + 2], o); U[i * 2] = o[0]; U[i * 2 + 1] = o[1]; }
    const I = sc.idx; for (let t = 0; t < I.length; t += 3) {
      const a = I[t], b = I[t + 1], c = I[t + 2], ax = U[a * 2], ay = U[a * 2 + 1], bx = U[b * 2] - ax, by = U[b * 2 + 1] - ay, cx = U[c * 2] - ax, cy = U[c * 2 + 1] - ay, q = bx * cy - by * cx; if (Math.abs(q) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(0, bx, cx) + ax)), x1 = Math.min(N - 1, Math.ceil(Math.max(0, bx, cx) + ax)), y0 = Math.max(0, Math.floor(Math.min(0, by, cy) + ay)), y1 = Math.min(N - 1, Math.ceil(Math.max(0, by, cy) + ay)); if (x1 - x0 > 200 || y1 - y0 > 200) continue;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const X = x - ax, Y = y - ay, u = (X * cy - Y * cx) / q, v = (bx * Y - by * X) / q, w = 1 - u - v; if (u < -0.02 || v < -0.02 || w < -0.02) continue; const k = y * N + x; for (let e = 0; e < 3; e++) P[k * 3 + e] = S[a * 3 + e] * w + S[b * 3 + e] * u + S[c * 3 + e] * v; D[k] = Math.round(255 * clamp(sc.den[a] * w + sc.den[b] * u + sc.den[c] * v, 0, 1)); has[k] = 1; }
    }
    // a few texels more all round, so that the edge of the scalp is never half clipped
    for (let r = 0; r < 4; r++) { const add = []; for (let y = 1; y < N - 1; y++) for (let x = 1, k = y * N + 1; x < N - 1; x++, k++) if (!has[k]) { const j = has[k - 1] ? k - 1 : has[k + 1] ? k + 1 : has[k - N] ? k - N : has[k + N] ? k + N : -1; if (j >= 0) add.push(k, j); } for (let i = 0; i < add.length; i += 2) { const k = add[i], j = add[i + 1]; has[k] = 1; D[k] = D[j]; for (let e = 0; e < 3; e++) P[k * 3 + e] = P[j * 3 + e]; } }
    // tiles of 16 by 16 texels with a ball round each: a stroke only looks at the tiles it can reach
    const B = this.balls = new Float32Array(TILE * TILE * 4).fill(-1); for (let t = 0; t < TILE * TILE; t++) { const X = t % TILE * 16, Y = Math.floor(t / TILE) * 16, lo = [9, 9, 9], hi = [-9, -9, -9]; for (let y = Y; y < Y + 16; y++) for (let x = X; x < X + 16; x++) { const k = y * N + x; if (has[k]) for (let e = 0; e < 3; e++) { const v = P[k * 3 + e]; if (v < lo[e]) lo[e] = v; if (v > hi[e]) hi[e] = v; } } if (hi[0] > -9) B.set([(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2], t * 4); }
    this.len = new Float32Array(N * N).fill(1e3); this.bytes = new Uint8Array(N * N).fill(255);
    const T = new THREE.DataTexture(this.bytes, N, N, THREE.RedFormat, THREE.UnsignedByteType); T.minFilter = T.magFilter = THREE.LinearFilter; T.generateMipmaps = false; T.unpackAlignment = 1; T.needsUpdate = true; this.tex.dispose(); this.tex = this.u.tKort.value = T;
  }
  // What may stay at a place on the skin (mm); 1000 = not clipped.
  at(x, y, z) {
    if (!this.on) return 1e3; const o = this.uv(x, y, z, this.o ??= [0, 0]), i = Math.floor(o[0]), j = Math.floor(o[1]); if (i < 0 || j < 0 || i > N - 2 || j > N - 2) return 1e3; const f = o[0] - i, g = o[1] - j, L = this.len, k = j * N + i, a = L[k], b = L[k + 1], c = L[k + N], d = L[k + N + 1];
    const m = Math.min(a, b, c, d); if (m >= OPEN) return 1e3; const q = v => (v >= OPEN ? OPEN : v); return (q(a) * (1 - f) + q(b) * f) * (1 - g) + (q(c) * (1 - f) + q(d) * f) * g;
  }
  // The texels within R metres of p: f(index, x, y, z seen from p) gives the length that may stay (mm), or a number below 0 to leave it alone.
  each(p, R, f) {
    this.build(); const { pos: P, has, len: L, bytes: B, balls: Q } = this, R2 = R * R; let n = 0;
    for (let t = 0; t < TILE * TILE; t++) { const q = Q[t * 4 + 3]; if (q < 0 || (Q[t * 4] - p.x) ** 2 + (Q[t * 4 + 1] - p.y) ** 2 + (Q[t * 4 + 2] - p.z) ** 2 > (R + q) ** 2) continue; const X = t % TILE * 16, Y0 = Math.floor(t / TILE) * 16; for (let y = Y0; y < Y0 + 16; y++) for (let k = y * N + X, e = k + 16; k < e; k++) { if (!has[k]) continue; const x = P[k * 3] - p.x, Y = P[k * 3 + 1] - p.y, z = P[k * 3 + 2] - p.z; if (x * x + Y * Y + z * z > R2) continue; const a = f(k, x, Y, z); if (a < 0 || a >= L[k] - 0.01) continue; L[k] = a; B[k] = enc(a); n++; } }
    if (n) this.changed(); return n;
  }
  changed() { this.on = true; this.version++; this.kept = null; this.tex.needsUpdate = true; }
  // One place of a pass with the clippers: even over the whole width of the blade, softer ahead of it, where the clippers are rocked away from her head.
  clip(p, d, W, G, mm, { half = 0.023, front = 0.010, back = 0.012 } = {}) {
    const f0 = tone(mm), soft = mm < 0.2 ? 0.16 : 0.2; return this.each(p, 0.038, (k, x, y, z) => {
      if (Math.abs(x * G.x + y * G.y + z * G.z) > 0.028) return -1; const s = Math.abs(x * W.x + y * W.y + z * W.z), a = x * d.x + y * d.y + z * d.z; if (s > half + 0.0025 || a < -back - 0.003 || a > front + 0.016) return -1;
      const out = Math.max(0, a - front) * 1e3 * soft + Math.max(0, s - half) * 1e3 * 0.9 + Math.max(0, -back - a) * 1e3 * 0.8; return out ? Math.min(OPEN, untone(f0 + out)) : mm;
    });
  }
  // Blending: every stroke brings the longer side of a border closer to a slope that the eye cannot find a step in. The short side stays as it is.
  blend(p, d, W, G, { r = 0.026, slope = 0.047, k = 0.34 } = {}) {
    this.build(); const C = 0.002, H = 24, n = H * 2 + 1, E = this.E ??= new Float32Array(n * n), Q = this.Q ??= new Float32Array(n * n), { len: L, den, has } = this, o = [0, 0], top = tone(OPEN), one = slope * C * 1e3, dia = one * Math.SQRT2; let lo = top;
    const c = this.c, R0 = Math.hypot(p.x - c[0], p.y - c[1], p.z - c[2]);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = (i - H) * C, b = (j - H) * C, sag = (a * a + b * b) / (2 * Math.max(0.07, R0)); this.uv(p.x + d.x * a + W.x * b - G.x * sag, p.y + d.y * a + W.y * b - G.y * sag, p.z + d.z * a + W.z * b - G.z * sag, o); const x = Math.round(o[0]), y = Math.round(o[1]); let v = top; if (x >= 0 && y >= 0 && x < N && y < N) { const q = y * N + x; if (has[q] && den[q] > 40 && L[q] < OPEN) v = tone(L[q]); } E[j * n + i] = v; if (v < lo) lo = v; }
    if (lo > top - 0.05) return 0;
    for (let j = 0, q = 0; j < n; j++) for (let i = 0; i < n; i++, q++) { let v = E[q]; if (i) v = Math.min(v, E[q - 1] + one); if (j) { v = Math.min(v, E[q - n] + one); if (i) v = Math.min(v, E[q - n - 1] + dia); if (i < n - 1) v = Math.min(v, E[q - n + 1] + dia); } E[q] = v; }
    for (let j = n - 1, q = n * n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--, q--) { let v = E[q]; if (i < n - 1) v = Math.min(v, E[q + 1] + one); if (j < n - 1) { v = Math.min(v, E[q + n] + one); if (i < n - 1) v = Math.min(v, E[q + n + 1] + dia); if (i) v = Math.min(v, E[q + n - 1] + dia); } E[q] = v; }
    for (let r = 0; r < 2; r++) { for (let j = 0, q = 0; j < n; j++) for (let i = 0; i < n; i++, q++) Q[q] = 0.25 * E[i ? q - 1 : q] + 0.5 * E[q] + 0.25 * E[i < n - 1 ? q + 1 : q]; for (let j = 0, q = 0; j < n; j++) for (let i = 0; i < n; i++, q++) E[q] = 0.25 * Q[j ? q - n : q] + 0.5 * Q[q] + 0.25 * Q[j < n - 1 ? q + n : q]; }
    return this.each(p, r, (m, x, y, z) => {
      if (Math.abs(x * G.x + y * G.y + z * G.z) > 0.02) return -1; const a = (x * d.x + y * d.y + z * d.z) / C + H, b = (x * W.x + y * W.y + z * W.z) / C + H, i = clamp(Math.floor(a), 0, n - 2), j = clamp(Math.floor(b), 0, n - 2), f = clamp(a - i, 0, 1), g = clamp(b - j, 0, 1), q = j * n + i, want = (E[q] * (1 - f) + E[q + 1] * f) * (1 - g) + (E[q + n] * (1 - f) + E[q + n + 1] * f) * g;
      const now = L[m] >= OPEN ? top : tone(L[m]); if (want > now - 0.004) return -1; if (want > top - 0.03) return -1; const w = k * (1 - smooth(0.45, 1, Math.hypot(x, y, z) / r)); return untone(now + (want - now) * w);
    });
  }
  // How far every texel lies inside the hairline (m), as one flowing line: small bays and tufts are smoothed away, as a trimmer does.
  edge() {
    if (this.rim) return this.rim; this.build(); const { has, den, pos: P } = this, F = new Float32Array(N * N), T = new Float32Array(N * N), out = this.rim = new Float32Array(N * N); for (let k = 0; k < F.length; k++) F[k] = has[k] && den[k] > 88 ? 1 : 0;
    // distance to the bare side in steps of the map, each step measured on the skin
    const D = new Float32Array(N * N).fill(0); for (let k = 0; k < F.length; k++) D[k] = F[k] ? 1 : 0; const st = (a, b) => (has[a] && has[b] ? Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]) : 0.0005);
    for (let k = 0; k < F.length; k++) if (F[k]) { let m = D[k]; for (const q of [k - 1, k - N, k - N - 1, k - N + 1]) { const v = D[q] ?? 0; if (v < m) m = Math.min(m, v + st(k, q)); } D[k] = m; } for (let k = F.length - 1; k >= 0; k--) if (F[k]) { let m = D[k]; for (const q of [k + 1, k + N, k + N + 1, k + N - 1]) { const v = D[q] ?? 0; if (v < m) m = Math.min(m, v + st(k, q)); } D[k] = m; }
    for (let k = 0; k < F.length; k++) F[k] = Math.min(D[k], 0.02); for (let r = 0; r < 3; r++) { const B = 5; for (let y = 0; y < N; y++) { let s = 0; for (let x = -B; x < N; x++) { if (x + B < N) s += F[y * N + x + B]; if (x - B - 1 >= 0) s -= F[y * N + x - B - 1]; if (x >= 0) T[y * N + x] = s / (2 * B + 1); } } for (let x = 0; x < N; x++) { let s = 0; for (let y = -B; y < N; y++) { if (y + B < N) s += T[(y + B) * N + x]; if (y - B - 1 >= 0) s -= T[(y - B - 1) * N + x]; if (y >= 0) F[y * N + x] = s / (2 * B + 1); } } }
    out.set(F); return out;
  }
  // The trimmer along the hairline: everything outside a clean line `inset` inside her own hairline goes, down to the skin.
  line(p, r = 0.016, inset = 0.0045) { const E = this.edge(); return this.each(p, r, k => (E[k] < inset ? 0 : -1)); }
  // For undo and for a kept visit: one byte for every texel, null as long as nothing was clipped.
  save() { return this.on ? this.kept ??= this.bytes.slice() : null; }
  load(b) { if (!b || b.length !== N * N) { if (this.on) { this.len.fill(1e3); this.bytes.fill(255); this.changed(); this.on = false; } return; } this.build(); this.bytes.set(b); for (let k = 0; k < b.length; k++) this.len[k] = DEC[b[k]]; this.changed(); this.kept = b; }
  dispose() { this.tex.dispose(); }
}
