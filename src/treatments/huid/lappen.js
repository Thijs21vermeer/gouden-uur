// Soft flat things that lie on her skin and take its shape: cotton pad, plaster, cloth, compress. Head rest space, metres.
// The model touches the skin with the side that looks along -Z; here +Z is away from the skin.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), MEE = 0.8;

const LUCHT = 0.0003, N0 = 37, HOOG = 0.55;
/** From which side a ray along -Z meets triangle t: above 0 from outside. */
function kant(U, t, Z) { const I = U.index, P = U.pos, a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; return (uy * vz - uz * vy) * Z.x + (uz * vx - ux * vz) * Z.y + (ux * vy - uy * vx) * Z.z; }
export class Lap {
  /** node: a tool from tools_huid.glb. scale: smaller than the model. r: over which radius it follows the skin. */
  constructor(node, { scale = 1, r = 0.012, skip = null } = {}) {
    this.group = new THREE.Group(); this.group.name = 'lap_' + node.name; this.group.matrixAutoUpdate = false; this.group.visible = false; this.r = r; this.U = { uBend: { value: V() }, uTilt: { value: new THREE.Vector2() }, uDruk: { value: 0 }, uDrukR: { value: 0.0075 }, uVinger: { value: new THREE.Vector2() }, uKrul: { value: new THREE.Vector4( 1, 0, 0, 1 ) }, uVlek: { value: Array.from({ length: 5 }, () => new THREE.Vector4()) } }; this.vl = 0; this.goal = new Float64Array(5); this.X = V(); this.Y = V(); this.Z = V(); this.at = V(); this.p = V();
    node.updateWorldMatrix(true, true); const inv = node.matrixWorld.clone().invert(), M = new THREE.Matrix4(), nm = new THREE.Matrix3();
    node.traverse(o => {
      if (!o.isMesh || skip?.test(o.name)) return; M.multiplyMatrices(inv, o.matrixWorld).premultiply(new THREE.Matrix4().makeScale(scale, scale, scale)); nm.getNormalMatrix(M); const g = o.geometry.clone(), P = g.attributes.position, N = g.attributes.normal, p = new Float32Array(P.count * 3), n = new Float32Array(P.count * 3), v = V(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M).toArray(p, i * 3); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(n, i * 3); } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.boundingSphere = g.boundingBox = null; for (let i = 0; i < p.length; i += 3) this.half = Math.max(this.half || 0, Math.hypot(p[i], p[i + 1])); g.morphAttributes = {};
      const m = new THREE.Mesh(g, this.soft(o.material)); m.name = o.name; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.group.add(m);
    });
  }
  soft(from) {
    const m = from.clone(), was = from.onBeforeCompile, key = from.customProgramCacheKey?.() ?? '', U = this.U; m.onBeforeCompile = (s, r) => {
      was?.call(from, s, r); Object.assign(s.uniforms, U); const H = `uniform vec3 uBend; uniform vec2 uTilt; uniform float uDruk, uDrukR; uniform vec2 uVinger; uniform vec4 uKrul;   // vinger: where it is pressed; krul: which way the free edge comes up, how far, half its width
float lapT( vec2 q ) { return max( 0.0, dot( q, uKrul.xy ) / uKrul.w + 0.15 + 0.22 * sin( dot( q, vec2( - uKrul.y, uKrul.x ) ) / uKrul.w * 2.3 + 0.6 ) ) / 1.15; }
float lapH( vec2 q ) { float t = lapT( q ); return dot( uBend, vec3( q.x * q.x, q.x * q.y, q.y * q.y ) ) + dot( uTilt, q ) + uKrul.z * t * t; }
vec2 lapG( vec2 q ) { return vec2( 2.0 * uBend.x * q.x + uBend.y * q.y, uBend.y * q.x + 2.0 * uBend.z * q.y ) + uTilt + uKrul.xy * 2.0 * uKrul.z * lapT( q ) / ( 1.15 * uKrul.w ); }`;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + H).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
	{ vec2 q = position.xy, w = q - uVinger; float e = uDruk * exp( - dot( w, w ) / ( uDrukR * uDrukR ) ); vec2 g = lapG( q ) + 2.0 * w / ( uDrukR * uDrukR ) * e * position.z; objectNormal = normalize( vec3( objectNormal.xy - g * objectNormal.z, objectNormal.z ) ); }`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n	{ vec2 w = position.xy - uVinger; transformed.z *= 1.0 - uDruk * exp( - dot( w, w ) / ( uDrukR * uDrukR ) ); } transformed.z += lapH( position.xy );').replace('#include <project_vertex>', '#include <project_vertex>\n	gl_Position = projectionMatrix * ( mvPosition + vec4( normalize( - mvPosition.xyz ) * 0.0008, 0.0 ) );   // her face moves a hair under it: the thin edge never goes under');
      // blood that it soaked up: deepest underneath, and what comes through the cotton
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLap;').replace('#include <project_vertex>', 'vLap = position;\n#include <project_vertex>');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vLap; uniform vec4 uVlek[ 5 ];
float vh2( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); } float vn2( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( vh2( i ), vh2( i + vec2( 1, 0 ) ), f.x ), mix( vh2( i + vec2( 0, 1 ) ), vh2( i + 1.0 ), f.x ), f.y ); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
	{ float vr = 0.0, vz = 0.0; for ( int i = 0; i < 5; i ++ ) { vec4 v = uVlek[ i ]; if ( v.w <= 0.0 ) continue; float d = length( vLap.xy - v.xy ) / v.z + 0.55 * ( vn2( vLap.xy * 1500.0 + float( i ) * 9.0 ) - 0.5 ) + 0.30 * ( vn2( vLap.xy * 5200.0 ) - 0.5 ); vr = max( vr, v.w * ( 1.0 - smoothstep( 0.62, 1.05, d ) ) ); vz = max( vz, v.w * 0.45 * ( 1.0 - smoothstep( 0.8, 1.7, d ) ) ); }
	vr *= gl_FrontFacing ? 1.0 : 1.0; diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.93, 0.60, 0.56 ), vz ); diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.50, 0.035, 0.035 ), min( 1.0, vr ) ); }`);
    }; m.customProgramCacheKey = () => key + '-lap4'; return m;
  }
  /** A stain: at (head rest space; null: in the middle), radius in metres, how much. A place that has one already grows. */
  vlek(at, r, k) {
    const L = this.U.uVlek.value, p = this.p; let x = 0, y = 0; if (at) { p.subVectors(at, this.at); x = p.dot(this.X); y = p.dot(this.Y); const l = Math.hypot(x, y), H = (this.half || 0.009) * 0.86; if (l > H) { x *= H / l; y *= H / l; } }
    const R = r * 1.35 + 0.0006, w = L.find(v => v.w > 0 && Math.hypot(v.x - x, v.y - y) < Math.max(v.z, R) * 0.8); if (w) { w.w = Math.min(1, w.w + k * 1.6); w.z = Math.min(0.0062, Math.max(w.z, R) + k * 0.0009); return; } const v = L[this.vl++ % L.length]; v.set(x, y, R, Math.min(1, 0.25 + k * 1.6));
  }
  /** A fresh one. */
  schoon() { for (const v of this.U.uVlek.value) v.set(0, 0, 0, 0); this.vl = 0; }
  /** Lays it at a point on her skin. S: her skin; right: direction of its x; off: metres above the skin; soft: 0 at once, 1 slowly.
   *  It lies on the highest skin under it, with LUCHT between, so no wing of the nose comes through. It is only there while it is over her skin and the view stands still;
   *  mee: how far the look on her face moves the skin here. With too little skin under it, it stays flat; it never bends further than MEE. */
  leg(S, point, normal, right, off = 0, soft = 0, mee = null) {
    const { X, Y, Z, at, p } = this, r = this.r, H = this.half, U = S.surface, van = Math.max(0.012, H), B = this.U.uBend.value, T = this.U.uTilt.value; at.copy(point); Z.copy(normal).normalize(); X.copy(right).addScaledVector(Z, -right.dot(Z)).normalize(); Y.crossVectors(Z, X);
    // which way the picture turns: while the camera flies there is nothing to lie on
    const nu = performance.now(), dt = (nu - (this.toen ?? nu)) / 1000; this.toen = nu; { const w = this.kant && dt > 0.001 && dt < 0.2 ? this.kant.distanceTo(right) / dt : 0; this.draai = Math.max(w, (this.draai || 0) * Math.exp(-dt / 0.06)); (this.kant ||= V()).copy(right); }
    // from outside straight down to her skin: how high it is under the pad. First roughly, and the pad tilts to the mean slope of her skin there; then precisely
    const h = this._h ||= new Float64Array(N0 * 3); let n = 0, vak = 0, mid = null; for (const N1 of [13, N0]) {
      n = vak = 0; mid = null; for (let i = 0; i < N1; i++) { const a = i * 2.399963, R = i ? H * Math.sqrt(i / (N1 - 1)) : 0, x = Math.cos(a) * R, y = Math.sin(a) * R; p.copy(at).addScaledVector(X, x).addScaledVector(Y, y).addScaledVector(Z, van); const c = U.cast(p.x, p.y, p.z, -Z.x, -Z.y, -Z.z); if (!c) continue; p.addScaledVector(Z, -c[0]); const e = kant(U, c[1], Z) < 0 ? van : van - c[0] + S.lift(p) + (mee && N1 === N0 ? this.los(U, c, mee) : 0);   // hit from within: she is higher here than the ray began
         if (!i) mid = e; h[n * 3] = x; h[n * 3 + 1] = y; h[n * 3 + 2] = Math.max(e, -0.6 * H); n++; if (R > 0.4 * H) vak |= 1 << ((x > 0 ? 1 : 0) + (y > 0 ? 2 : 0)); }
      if (N1 < N0 && n > 6) { let mx = 0, my = 0, mh = 0, xx = 0, xy = 0, yy = 0, xh = 0, yh = 0; for (let i = 0; i < n; i++) { mx += h[i * 3]; my += h[i * 3 + 1]; mh += h[i * 3 + 2]; } mx /= n; my /= n; mh /= n; for (let i = 0; i < n; i++) { const x = h[i * 3] - mx, y = h[i * 3 + 1] - my, z = h[i * 3 + 2] - mh; xx += x * x; xy += x * y; yy += y * y; xh += x * z; yh += y * z; } const D = xx * yy - xy * xy; let gx = D > 1e-16 ? (xh * yy - yh * xy) / D : 0, gy = D > 1e-16 ? (yh * xx - xh * xy) / D : 0; const l = Math.hypot(gx, gy); if (l > 1) { gx /= l; gy /= l; }
        Z.addScaledVector(X, -gx).addScaledVector(Y, -gy).normalize(); if (this.stand && this.group.visible) Z.lerp(this.stand, soft * 0.8).normalize(); (this.stand ||= V()).copy(Z); X.copy(right).addScaledVector(Z, -right.dot(Z)).normalize(); Y.crossVectors(Z, X); }
    }
    const weg = mid === null || Math.abs(mid) > 0.007 || (off > 0.002 && this.draai > (this.group.visible ? 0.12 : 0.05)), s = n > 15 && vak === 15 ? this.vlak(h, n) : null, g = this.goal; if (weg || !s) g.fill(0); else for (let j = 0; j < 5; j++) g[j] += (s[j] / (j < 3 ? r * r : r) - g[j]) * (1 - soft);
    const dicht = Math.min(1, Math.max(0, 1 - off / 0.006)); B.set(g[0], g[1], g[2]).multiplyScalar(0.35 + 0.65 * dicht); T.set(g[3], g[4]).multiplyScalar(dicht);
    let op = 0; if (!weg) for (let i = 0; i < n; i++) { const x = h[i * 3], y = h[i * 3 + 1]; op = Math.max(op, h[i * 3 + 2] + LUCHT - off - (B.x * x * x + B.y * x * y + B.z * y * y + T.x * x + T.y * y)); }
    // where it would have to float this high there is no room for a pad: right in the corner of her nose
    this.op = op > (this.op || 0) ? op : op + ((this.op || 0) - op) * Math.exp(-dt / 0.05); this.group.matrix.makeBasis(X, Y, Z).setPosition(p.copy(at).addScaledVector(Z, off + this.op)); this.group.matrixWorldNeedsUpdate = true; this.group.visible = !weg && op <= HOOG * H; return this;
  }
  /** So much higher than the middle this place comes by the look on her face. */
  los(U, c, mee) { const t = U.hit(c[1], c[2], c[3]); return U.toRest(t.point, this._q ||= V()).sub(t.rest).sub(mee).dot(this.Z); }
  /** The bent plane that fits these heights best: five numbers, in parts of r, or null. */
  vlak(h, n) {
    const r = this.r, K = 6, A = Array.from({ length: K }, () => new Float64Array(K + 1)); for (let i = 0; i < n; i++) { const x = h[i * 3] / r, y = h[i * 3 + 1] / r, f = [x * x, x * y, y * y, x, y, 1]; for (let j = 0; j < K; j++) { for (let k = 0; k < K; k++) A[j][k] += f[j] * f[k]; A[j][K] += f[j] * h[i * 3 + 2]; } }
    for (let j = 0; j < 5; j++) A[j][j] += 0.05; for (let j = 0; j < K; j++) for (let k = j + 1; k < K; k++) { const f = A[k][j] / A[j][j]; for (let q = j; q <= K; q++) A[k][q] -= f * A[j][q]; } const s = new Float64Array(K); for (let j = K - 1; j >= 0; j--) { let v = A[j][K]; for (let k = j + 1; k < K; k++) v -= A[j][k] * s[k]; s[j] = v / A[j][j]; }
    const R = this.half / r; let top = 0; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2831853, x = Math.cos(a) * R, y = Math.sin(a) * R; top = Math.max(top, Math.abs(s[0] * x * x + s[1] * x * y + s[2] * y * y + s[3] * x + s[4] * y)); } if (!Number.isFinite(top)) return null; if (top > MEE * this.half) for (let j = 0; j < 5; j++) s[j] *= MEE * this.half / top; return s;
  }
  /** For good: every point of it goes along with her real skin, round chin and jaw too. It bridges small hollows and never lies under the skin.
   *  surface: Surface of the skin, lift(p): how much higher she is there; off: metres above the skin. point, normal: where the spot is now, with the look on her face; rest, restN: where it is on her face at rest. */
  plak(surface, lift, point, normal, right, off = 0.0001, rest = point, restN = normal) {
    // the shape it had in the box, for when it has to be laid again
    this.group.traverse(o => { if (!o.isMesh) return; const g = o.geometry; if (o.userData.doos) for (const k of ['position', 'normal']) { g.attributes[k].array.set(o.userData.doos[k]); g.attributes[k].needsUpdate = true; } else o.userData.doos = { position: g.attributes.position.array.slice(), normal: g.attributes.normal.array.slice() }; });
    this.mal = { surface, lift, right: right.clone(), off, C: [], h: null, was: null };
    const { X, Y, Z, at, p } = this, N = 17, R = this.half * 1.02; Z.copy(normal).normalize(); X.copy(right).addScaledVector(Z, -right.dot(Z)).normalize(); Y.crossVectors(Z, X); at.copy(point);
    const st = 2 * R / (N - 1), h = new Float64Array(N * N).fill(NaN), van = 0.02, ID = (i, j) => Math.min(N - 1, Math.max(0, j)) * N + Math.min(N - 1, Math.max(0, i));
    const q = V(), Q = new THREE.Quaternion().setFromUnitVectors(Z, V().copy(restN).normalize()), RX = X.clone().applyQuaternion(Q), RY = Y.clone().applyQuaternion(Q), RZ = Z.clone().applyQuaternion(Q); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = i * st - R, y = j * st - R; let a = x, b = y, d = NaN; for (let n = 0; n < 3; n++) { p.copy(rest).addScaledVector(RX, a).addScaledVector(RY, b).addScaledVector(RZ, van); const c = surface.cast(p.x, p.y, p.z, -RZ.x, -RZ.y, -RZ.z); if (!c) { d = NaN; break; } const t = surface.hit(c[1], c[2], c[3]); surface.toRest(t.point, q).sub(at); d = q.dot(Z) + lift(t.rest); a += x - q.dot(X); b += y - q.dot(Y); } if (Math.abs(d) <= 0.25 * R + 0.9 * Math.hypot(x, y)) h[j * N + i] = d; }
    // past the edge of what the rays reach it goes on as it went
    for (let n = 0; n < N && h.some(Number.isNaN); n++) { const w = h.slice(); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { if (!Number.isNaN(w[j * N + i])) continue; let s = 0, m = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= N || v >= N || Number.isNaN(w[v * N + u])) continue; const q = w[ID(u + a, v + b)]; s += w[v * N + u] + (Number.isNaN(q) ? 0 : Math.max(-st, Math.min(0, w[v * N + u] - q))); m++; } if (m) h[j * N + i] = s / m; } } for (let k = 0; k < h.length; k++) if (Number.isNaN(h[k])) h[k] = 0;
    const a = h.slice(); for (let n = 0; n < 4; n++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; a[k] = Math.max(h[k], a[k] + ((a[ID(i - 1, j)] + a[ID(i + 1, j)] + a[ID(i, j - 1)] + a[ID(i, j + 1)]) / 4 - a[k]) * 0.6); }
    const gx = new Float64Array(N * N), gy = new Float64Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const l = Math.max(0, i - 1), r = Math.min(N - 1, i + 1), o = Math.max(0, j - 1), b = Math.min(N - 1, j + 1); gx[j * N + i] = (a[j * N + r] - a[j * N + l]) / ((r - l) * st); gy[j * N + i] = (a[b * N + i] - a[o * N + i]) / ((b - o) * st); }
    const lees = (T, x, y) => { const u = Math.min(N - 1.001, Math.max(0, (x + R) / st)), v = Math.min(N - 1.001, Math.max(0, (y + R) / st)), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * N + i; return (T[k] * (1 - f) + T[k + 1] * f) * (1 - g) + (T[k + N] * (1 - f) + T[k + N + 1] * f) * g; };
    this.group.traverse(o => { if (!o.isMesh) return; const A = o.geometry.attributes.position, B = o.geometry.attributes.normal; for (let i = 0; i < A.count; i++) { const x = A.getX(i), y = A.getY(i), z = A.getZ(i) + off, dx = lees(gx, x, y), dy = lees(gy, x, y), l = 1 / Math.hypot(dx, dy, 1); A.setXYZ(i, x - dx * l * z, y - dy * l * z, lees(a, x, y) + l * z); const nz = B.getZ(i), nx = B.getX(i) - dx * nz, ny = B.getY(i) - dy * nz, m = 1 / (Math.hypot(nx, ny, nz) || 1); B.setXYZ(i, nx * m, ny * m, nz * m); } A.needsUpdate = B.needsUpdate = true; });
    { const M = this.mal; for (let i = 0; i < 13; i++) { const a = i * 2.399963, r = i ? this.half * Math.sqrt(i / 12) : 0; p.copy(rest).addScaledVector(RX, Math.cos(a) * r).addScaledVector(RY, Math.sin(a) * r).addScaledVector(RZ, van); const c = surface.cast(p.x, p.y, p.z, -RZ.x, -RZ.y, -RZ.z); if (c) M.C.push(c.slice ? c.slice() : [...c]); } }
    this.vast = true; this.U.uBend.value.set(0, 0, 0); this.U.uTilt.value.set(0, 0); this.U.uDruk.value = 0; this.U.uKrul.value.z = 0; this.group.matrix.makeBasis(X, Y, Z).setPosition(at); this.group.matrixWorldNeedsUpdate = true; this.group.visible = true; return this;
  }
  /** Her face moves on under a plaster: a grimace that ends changes the shape of chin or forehead. Until her skin is still again it is lifted a hair, and then laid anew. */
  zit(point, normal, rest, restN) {
    const M = this.mal; if (!M?.C.length) return this.mee(point); const q = this._q ||= V(), Z = this.Z, h = M.C.map(c => M.surface.toRest(M.surface.hit(c[1], c[2], c[3]).point, q).sub(point).dot(Z)); M.h ||= h.slice(); let op = 0, los = 0, gaat = 0; for (let i = 0; i < h.length; i++) { const d = h[i] - M.h[i]; op = Math.max(op, d); los = Math.max(los, Math.abs(d)); if (M.was) gaat = Math.max(gaat, Math.abs(h[i] - M.was[i])); } M.was = h; M.stil = gaat < 6e-6 ? (M.stil || 0) + 1 : 0;
    if (los > 0.00007 && M.stil > 6) return this.plak(M.surface, M.lift, point, normal, M.right, M.off, rest, restN); this.mee(this.p.copy(point).addScaledVector(Z, op));
  }
  /** The same bend at another place: when her skin moves along. */
  mee(point) { this.group.matrix.setPosition(point); this.group.matrixWorldNeedsUpdate = true; }
  druk(v) { this.U.uDruk.value = v; }
  /** Soft, not a disc: pressed at x, y (its own axes) and free at the other side, where the edge comes up by `op` metres. */
  krul(x, y, dx, dy, op, half) { this.U.uVinger.value.set(x, y); const l = Math.hypot(dx, dy) || 1; this.U.uKrul.value.set(dx / l, dy / l, op, half); }
  hide() { this.group.visible = false; }
  dispose() { this.group.removeFromParent(); this.group.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); }
}
