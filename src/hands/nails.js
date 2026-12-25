import * as THREE from 'three';
import { HAND_AO } from './skin.js';
import { LAMP_GLSL, lampUniforms } from './lamps.js';
import { NOISE } from './bake.js';
import { Cuticle } from './cuticle.js';
const seeded = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/*
 * One nail: a thin curved plate on the finger, grown here point by point, because its length and outline change while it is
 * filed. All sizes in millimetres. `edge` holds, for every place across the nail, how far it reaches beyond the bed.
 */
export const COLS = 57, ROWS = 64; const LOW = 14, RIM = 5;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Outline of the free edge: across u = -1..1, length in mm beyond the bed. */
export const SHAPES = {
  natuurlijk: (u, l) => l - (l + 1.5) * Math.pow(Math.abs(u), 2.3) * (0.78 + 0.22 * u * u),
  vierkant: (u, l) => { const c = Math.max(0, (Math.abs(u) - 0.90) / 0.10); return l - 0.55 * c * c; },
  amandel: (u, l) => (l + 0.8) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.05)), 0.72) - 0.8,
  stiletto: (u, l) => { const a = Math.abs(u); return l * (1 - Math.sqrt(a * a + 0.0036) + 0.0) * 1.02; },
  coffin: (u, l) => { const k = 0.40, a = Math.abs(u), s = l * (1 - a) / (1 - k), r = 0.35; return -Math.log(Math.exp(-l / r) + Math.exp(-s / r)) * r; }
};
export const LUNULA = [0, 1.05, 0.80, 0.72, 0.5, 0.15];

export class Nail {
  constructor({ hand, f, frame, bone, inverse, s }) {
    this.hand = hand; this.f = f; const F = this.frame = frame; this.R = F.R * 1000; this.RL = F.RL * 1000; this.L = F.L * 1000; this.W = this.R * Math.asin(Math.min(0.98, F.w / 2 / F.R)); this.y0 = -this.L / 2; this.yf = this.L / 2;
    this.node = new THREE.Group(); this.node.name = 'nail_' + f; const m = new THREE.Matrix4().makeBasis(F.x, F.y, F.z).setPosition(F.o); m.premultiply(inverse); m.decompose(this.node.position, this.node.quaternion, this.node.scale); this.node.scale.setScalar(0.001); bone.add(this.node);
    const rnd = seeded(f * 97 + (s.seed || 0) * 31 + 3), wild = this.wild = s.nail?.neglect ?? 0; this.bumps = Array.from({ length: 5 }, () => [rnd() * 2 - 1, 0.05 + rnd() * 0.16, (rnd() - 0.62) * 0.55 * wild]); this.length = 1.6; this.kind = 'natuurlijk'; this.edge = new Float32Array(COLS); this.gel = 0; this.build(); this.reshape(this.kind, (s.nail?.length ?? [0, 1.5, 1.5, 1.6, 1.5, 1.3][f]) * (1 + wild * (rnd() * 1.25 - 0.45)), wild);
    const tone = s.tone, dark = hand.dark || 0, bed = [0, 1, 2].map(i => tone[i] * [0.60, 0.50, 0.50][i] + [0.70, 0.40, 0.365][i] * 0.48 * (1 - 0.35 * dark));
    this.U = { ...lampUniforms, ...['uCapA', 'uCapB', 'uCaps', 'uFloor', 'uFloorCol'].reduce((o, k) => (o[k] = hand.skin.U[k], o), {}), uBed: { value: new THREE.Color(...bed) }, uSize: { value: new THREE.Vector4(this.W, this.L, LUNULA[f] * (s.nail?.lunula ?? 1), f + (s.seed || 0) * 7) }, uState: { value: new THREE.Vector4(0, 0, wild * 0.16, 0) }, uWild: { value: wild }, uSkinTone: { value: new THREE.Color(...tone) } };   // state: buffed, dusty, old stain, oil
    this.plate = new THREE.Mesh(this.geometry, this.material()); this.plate.name = 'nail_' + f; this.plate.castShadow = this.plate.receiveShadow = true; this.node.add(this.plate);
    this.cuticle = new Cuticle(this, { rand: seeded(f * 17 + (s.seed || 0) * 131 + 5), grown: s.nail?.cuticle ?? 0.45 + 0.55 * wild, dry: s.nail?.dry ?? 0.2 + 0.7 * wild });
  }
  /** Place in the nail's own space (mm) for a point across `xa` (measured over the curve), along `y`, `h` above the plate. */
  at(xa, y, h, out = new THREE.Vector3()) { const t = xa / this.R, r = this.R + h; return out.set(Math.sin(t) * r, y, Math.cos(t) * r - this.R - this.sag(y)); }
  sag(y) { const b = this.yf - 1; if (y <= b) return y * y / (2 * this.RL); const d = y - b; return b * b / (2 * this.RL) + d * b / this.RL + d * d / 260; }
  /** The other way round: { x, y, h } of a point in the nail's space. */
  locate(p, out = {}) { const z = p.z + this.sag(p.y) + this.R; out.x = Math.atan2(p.x, z) * this.R; out.y = p.y; out.h = Math.hypot(p.x, z) - this.R; return out; }
  colU(j) { const t = j / (COLS - 1) * 2 - 1; return Math.sign(t) * (1 - Math.pow(1 - Math.abs(t), 1.35)); }      // closer together at the sides
  reach(u) { const x = (clamp(u, -1, 1) + 1) / 2; let lo = 0, hi = COLS - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if ((this.us[m] + 1) / 2 <= x) lo = m; else hi = m; } const a = this.us[lo], b = this.us[hi], k = (clamp(u, -1, 1) - a) / (b - a); return this.edge[lo] * (1 - k) + this.edge[hi] * k; }
  reshape(kind = this.kind, length = this.length, wild = 0) { this.kind = kind; this.length = length; for (let j = 0; j < COLS; j++) this.edge[j] = Math.max(-1.7, SHAPES[kind](this.us[j], length) + (wild ? this.bumps.reduce((a, b) => a + b[2] * Math.exp(-(((this.us[j] - b[0]) / b[1]) ** 2)), 0) + wild * 0.022 * Math.sin(this.us[j] * 23 + this.f) : 0)); this.grow(); }
  build() {
    this.us = Float32Array.from({ length: COLS }, (_, j) => this.colU(j)); const top = COLS * ROWS, low = COLS * LOW, rimN = (COLS + 2 * 12) * RIM, n = top + low + rimN; this.count = { top, low, rim: rimN };
    const g = this.geometry = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aNail', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const ix = []; const quad = (a, b, c, d) => ix.push(a, b, d, b, c, d); for (let i = 0; i < ROWS - 1; i++) for (let j = 0; j < COLS - 1; j++) quad(i * COLS + j, i * COLS + j + 1, (i + 1) * COLS + j + 1, (i + 1) * COLS + j);
    for (let i = 0; i < LOW - 1; i++) for (let j = 0; j < COLS - 1; j++) quad(top + i * COLS + j + 1, top + i * COLS + j, top + (i + 1) * COLS + j, top + (i + 1) * COLS + j + 1);
    const S = COLS + 24, r0 = top + low; for (let i = 0; i < S - 1; i++) for (let k = 0; k < RIM - 1; k++) quad(r0 + i * RIM + k + 1, r0 + (i + 1) * RIM + k + 1, r0 + (i + 1) * RIM + k, r0 + i * RIM + k); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 6, 0), 30);
  }
  /** thickness of the plate, and how much gel lies on it, at a place */
  thick(u, y) { const free = smooth(this.yf - 2, this.yf + 6, y); return 0.42 + this.gel * (0.28 - 0.16 * free); }
  rise(u, y) { if (!this.gel) return 0; const k = (y - this.y0) / (this.yf + this.length - this.y0); return this.gel * (0.62 * Math.pow(Math.sin(Math.PI * clamp(k * 0.86 + 0.03)), 1.3) * (1 - 0.55 * u * u)) * smooth(this.y0 + 0.2, this.y0 + 2.4, y); }
  margin(y) { return 0.55 * (1 - smooth(this.yf - 4.2, this.yf - 1.2, y)); }
  point(j, t, down, out) { const u = this.us[j], yA = this.y0 - 1.3, yE = this.yf + this.edge[j], y = yA + (yE - yA) * t, m = this.margin(y), r = this.W * 0.9 + m, q = clamp(y - yA + 0.25, 0, r), xa = u * (this.W + m - r + Math.sqrt(r * r - (r - q) * (r - q))) * (1 - 0.055 * smooth(this.yf - 2.5, this.yf + 1.5, y)); out.u = u; out.y = y; out.xa = xa; return this.at(xa, y, this.rise(u, y) - (down ? this.thick(u, y) : 0), out.p ??= new THREE.Vector3()); }
  rowT(i) { const t = i / (ROWS - 1); return t; }
  /** Works the plate out again after a change of length, outline or thickness. */
  grow() {
    const g = this.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, A = g.attributes.aNail.array, o = {}, { top, low } = this.count; let k = 0;
    for (let i = 0; i < ROWS; i++) for (let j = 0; j < COLS; j++, k++) { const p = this.point(j, this.rowT(i), false, o); P[k * 3] = p.x; P[k * 3 + 1] = p.y; P[k * 3 + 2] = p.z; A[k * 3] = o.xa; A[k * 3 + 1] = o.y; A[k * 3 + 2] = 1; }
    for (let i = 0; i < LOW; i++) for (let j = 0; j < COLS; j++, k++) { const a = this.yf - 3.2, t0 = (a - this.y0 + 1.3) / (this.yf + this.edge[j] - this.y0 + 1.3), t = t0 + (1 - t0) * i / (LOW - 1), p = this.point(j, t, true, o); P[k * 3] = p.x; P[k * 3 + 1] = p.y; P[k * 3 + 2] = p.z; A[k * 3] = o.xa; A[k * 3 + 1] = o.y; A[k * 3 + 2] = 0; }
    const nor = (a, b, c, d, out) => { // from the neighbours in the grid
      const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[d * 3] - P[c * 3], vy = P[d * 3 + 1] - P[c * 3 + 1], vz = P[d * 3 + 2] - P[c * 3 + 2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; out[0] = x / l; out[1] = y / l; out[2] = z / l; }, q = [0, 0, 0];
    for (const [r0, rows, sg] of [[0, ROWS, 1], [top, LOW, -1]]) for (let i = 0; i < rows; i++) for (let j = 0; j < COLS; j++) { const v = r0 + i * COLS + j; nor(r0 + i * COLS + Math.max(j - 1, 0), r0 + i * COLS + Math.min(j + 1, COLS - 1), r0 + Math.max(i - 1, 0) * COLS + j, r0 + Math.min(i + 1, rows - 1) * COLS + j, q); N[v * 3] = q[0] * sg; N[v * 3 + 1] = q[1] * sg; N[v * 3 + 2] = q[2] * sg; }
    // the free edge: a small round between top and underside, up one side, along the edge and down the other
    const S = COLS + 24, rimAt = i => i < 12 ? [0, i / 12] : i >= COLS + 12 ? [COLS - 1, 1 - (i - COLS - 11) / 12] : [i - 12, 1], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), out = new THREE.Vector3(), up = new THREE.Vector3(), T = (j, s) => { const q0 = (this.yf - 3.1 - this.y0 + 1.3) / (this.yf + this.edge[j] - this.y0 + 1.3); return q0 + (1 - q0) * s; };
    const mid = i => { const [j, s] = rimAt(clamp(i, 0, S - 1)), t = T(j, s); a.copy(this.point(j, t, false, o)); b.copy(this.point(j, t, true, o)); return o; }, M = []; for (let i = 0; i < S; i++) { mid(i); M.push([a.x, a.y, a.z, b.x, b.y, b.z, o.xa, o.y]); }
    for (let i = 0; i < S; i++) { const m = M[i], p = M[Math.max(i - 1, 0)], n = M[Math.min(i + 1, S - 1)]; up.set(m[0] - m[3], m[1] - m[4], m[2] - m[5]); const th = up.length(); up.normalize(); d.set(n[0] - p[0], n[1] - p[1], n[2] - p[2]).normalize(); out.crossVectors(up, d).negate().normalize(); if (d.lengthSq() < 0.5) out.set(0, 1, 0);
      for (let r = 0; r < RIM; r++, k++) { const w = Math.PI * r / (RIM - 1), cs = Math.cos(w), sn = Math.sin(w); c.set((m[0] + m[3]) / 2, (m[1] + m[4]) / 2, (m[2] + m[5]) / 2).addScaledVector(up, cs * th / 2).addScaledVector(out, sn * Math.min(th * 0.42, 0.2)); P[k * 3] = c.x; P[k * 3 + 1] = c.y; P[k * 3 + 2] = c.z; N[k * 3] = up.x * cs + out.x * sn; N[k * 3 + 1] = up.y * cs + out.y * sn; N[k * 3 + 2] = up.z * cs + out.z * sn; A[k * 3] = m[6]; A[k * 3 + 1] = m[7]; A[k * 3 + 2] = 0.5; } }
    for (const n of ['position', 'normal', 'aNail']) g.attributes[n].needsUpdate = true; this.version = (this.version || 0) + 1;
  }
  material() {
    const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.34, ior: 1.54, side: THREE.FrontSide }); m.customProgramCacheKey = () => 'hand-nail'; m.onBeforeCompile = sh => nailShader(sh, this.U); return m;
  }
  /** The same nail as a loose tip of milky plastic. stick: { value: Vector2(how far the gel holds it, in mm along the nail; how far it lies in the folds 0..1) } */
  tipMaterial(stick) {
    const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.34, ior: 1.54, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }); m.customProgramCacheKey = () => 'hand-nail-tip';
    m.onBeforeCompile = sh => { nailShader(sh, this.U); sh.uniforms.uStick = stick; const put = (a, b) => { if (!sh.fragmentShader.includes(a)) console.warn('nail tip: shader text not found', a); sh.fragmentShader = sh.fragmentShader.replace(a, b); };
      put('void main() {', 'uniform vec2 uStick;\nvoid main() {');
      put('float fAo = foldAo( np );', /* glsl */`float fAo = mix( 1.0, foldAo( np ), uStick.y );
	{ float w = np.y + 1.5 * uu * uu + 0.38 * vn( vec3( np * 0.9, seed + 12.0 ) ) - uStick.x, holds = 1.0 - smoothstep( - 0.30, 0.30, w ), ring = exp( - w * w / 0.10 );      // where the gel has pushed the air out the nail shines through
		vec3 milk = mix( vec3( 0.74, 0.655, 0.60 ), uSkinTone, 0.18 ) * ( 1.0 + 0.025 * vn( vec3( np * 0.5, seed + 7.0 ) ) ); milk = mix( milk, vec3( 0.86, 0.82, 0.79 ), ring * 0.55 * step( 0.001, uStick.y ) );
		diffuseColor.rgb = mix( milk, diffuseColor.rgb, holds ); }`); }; return m;
  }
  update() { }
  dispose() { this.cuticle.dispose(); this.geometry.dispose(); this.plate.material.dispose(); }
}

/** Shared by the bare nail and by the polish: place on the nail, shade of hand and folds, mirrored lamps instead of point-like glints. */
export const NAIL_PARS = /* glsl */`
varying vec3 vNail; uniform vec4 uSize;
${HAND_AO}
${LAMP_GLSL}
float nailSd( vec2 p ) { float W = uSize.x, r = W * 0.9; vec2 e = vec2( abs( p.x ) - ( W - r ), ( - uSize.y * 0.5 + r ) - p.y ); return length( max( e, 0.0 ) ) + min( max( e.x, e.y ), 0.0 ) - r; }
/** shade in the groove along the skin folds: 0 dark .. 1 free */
float foldAo( vec2 p ) { float d = - nailSd( p ), open = smoothstep( uSize.y * 0.5 - 3.5, uSize.y * 0.5 + 0.3, p.y ); return mix( 0.30 + 0.70 * smoothstep( - 0.15, 1.25, d ), 1.0, open ); }`;
export function shinyLights(shader, keep = '0.0') {
  shader.fragmentShader = shader.fragmentShader.replace('vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;', /* glsl */`
	reflectedLight.directSpecular *= ${keep};
	{ vec3 rr = reflect( - geometryViewDir, geometryNormal ); float fr = F_Schlick( material.specularF90 * 0.0 + 0.045, 1.0, saturate( dot( geometryNormal, geometryViewDir ) ) );
		reflectedLight.directSpecular += lampLight( - vViewPosition, rr, material.roughness ) * fr * shinyOcc; }
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;`);
}
function nailShader(sh, U) {
  Object.assign(sh.uniforms, U);
  sh.vertexShader = sh.vertexShader.replace('void main() {', 'attribute vec3 aNail; varying vec3 vNail;\nvoid main() { vNail = aNail;');
  sh.fragmentShader = sh.fragmentShader.replace('void main() {', `${NAIL_PARS}\nuniform vec3 uBed, uSkinTone; uniform vec4 uState; uniform float uWild; float shinyOcc = 1.0;\n${NOISE}\nvoid main() { vec2 np = vNail.xy; float seed = uSize.w;`)
    .replace('#include <map_fragment>', /* glsl */`
	float L2 = uSize.y * 0.5, uu = np.x / uSize.x, line = L2 - 0.10 - 1.8 * pow( abs( uu ), 2.4 ) + 0.10 * vn( vec3( np.x * 0.7, seed, 2.0 ) ), e = np.y - line, freeE = smoothstep( - 0.42, 0.50, e ), under = 1.0 - smoothstep( 0.2, 0.8, vNail.z );
	vec3 bed = uBed; vec2 nq = mat2( 0.83, 0.56, -0.56, 0.83 ) * np; bed *= 1.0 + 0.06 * vn( vec3( nq * 0.36, seed ) ) + 0.022 * vn( vec3( nq * 1.1, seed + 4.0 ) );
	bed *= mix( vec3( 1.0 ), vec3( 1.02, 0.90, 0.89 ), smoothstep( 0.45, 1.0, abs( uu ) ) * 0.7 + 0.5 * smoothstep( - 3.6, - 0.9, e ) );           // fuller of blood at the sides and towards the edge
	bed = mix( bed, bed * vec3( 1.10, 1.17, 1.13 ), exp( - pow( ( e + 0.62 ) / 0.42, 2.0 ) ) * 0.75 );                                         // the thin pale band before the free edge
	vec2 lp = vec2( np.x / ( uSize.x * ( 0.50 + 0.16 * uSize.z ) ), ( np.y + L2 + 0.10 ) / ( 0.7 + 2.35 * uSize.z ) ); float lun = ( 1.0 - smoothstep( 0.80, 1.08, length( lp ) + 0.03 * vn( vec3( np * 0.9, seed ) ) ) ) * smoothstep( 0.05, 0.3, uSize.z );
	bed = mix( bed, bed * vec3( 1.10, 1.27, 1.25 ) + 0.02, lun * 0.80 );
	bed *= 1.0 + 0.012 * vn( vec3( np.x * 2.3 + nq.y * 0.1, np.y * 0.09, seed ) );
	// the free edge is horn that lets light through: over the finger its colour shines through, beyond it the light behind
	float past = smoothstep( 0.2, 2.4, e ); vec3 horn = mix( vec3( 0.70, 0.645, 0.60 ), uSkinTone * vec3( 1.02, 0.98, 0.98 ), 0.42 - 0.26 * past ); horn *= 1.0 + 0.035 * vn( vec3( np.x * 2.4, np.y * 0.5, seed + 9.0 ) ) + 0.03 * vn( vec3( np.x * 7.0, np.y, seed ) );
	diffuseColor.rgb = mix( bed, horn, freeE ); diffuseColor.rgb = mix( diffuseColor.rgb, horn * vec3( 0.95, 0.88, 0.82 ), under * freeE );
	diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.99, 0.90, 0.68 ), uState.z * ( 0.8 + 0.3 * vn( vec3( np * 0.7, seed + 3.0 ) ) ) );
	float dust = uState.y * ( 0.22 + 0.78 * smoothstep( - 2.5, 2.0, e ) ) * smoothstep( - 0.25, 0.75, vn( vec3( np * 6.0, seed + 6.0 ) ) * 0.5 + vn( vec3( np * 17.0, seed ) ) * 0.8 + uState.y ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.80, 0.77, 0.73 ), dust * 0.72 );   // filing dust: a thin veil of grains, most of it at the free edge
	float fAo = foldAo( np );`)
    .replace('#include <roughnessmap_fragment>', /* glsl */`float roughnessFactor = mix( 0.10 + 0.07 * uWild, 0.06, uState.x ) + 0.010 * vn( vec3( np * vec2( 1.2, 0.5 ), seed + 2.0 ) ) * ( 1.0 - uState.x ) + dust * 0.4 - uState.w * 0.2; roughnessFactor = clamp( roughnessFactor, 0.06, 0.95 );`)
    .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
	{	// fine ridges along the nail, and a very slight waviness
		vec3 e0 = dFdx( - vViewPosition ), e1 = dFdy( - vViewPosition ); vec2 s0 = dFdx( np ), s1 = dFdy( np ); vec3 q1 = cross( e1, normal ), q0 = cross( normal, e0 ), T = q1 * s0.x + q0 * s1.x, B = q1 * s0.y + q0 * s1.y; float d = max( dot( T, T ), dot( B, B ) ); d = d == 0.0 ? 0.0 : inversesqrt( d );
		float e = 0.05, r0 = vn( vec3( ( np.x + e ) * 2.1, np.y * 0.05, seed ) ) - vn( vec3( ( np.x - e ) * 2.1, np.y * 0.05, seed ) ), r1 = vn( vec3( ( np.x + e ) * 5.3, np.y * 0.12, seed + 5.0 ) ) - vn( vec3( ( np.x - e ) * 5.3, np.y * 0.12, seed + 5.0 ) );
		vec2 g = vec2( ( r0 * 0.0085 + r1 * 0.0055 ) * ( 1.0 + 2.2 * uWild ) * mix( 1.0, 0.15, uState.x ), ( vn( vec3( np * 0.8, seed ) + vec3( 0.0, 0.1, 0.0 ) ) - vn( vec3( np * 0.8, seed ) - vec3( 0.0, 0.1, 0.0 ) ) ) * 0.004 ); normal = normalize( normal - ( T * g.x + B * g.y ) * d * vNail.z ); }`)
    .replace('#include <lights_fragment_maps>', /* glsl */`#include <lights_fragment_maps>
	{ vec3 vp = - vViewPosition; float a = handAo( vp, geometryNormal ) * floorAo( vp, geometryNormal ); a = max( a, 0.62 * ( 1.0 - smoothstep( 0.35, 0.95, vNail.z ) ) ); vec3 warm = mix( vec3( 1.0, 0.86, 0.82 ), vec3( 1.0 ), fAo ); vec3 thru = getIBLIrradiance( - geometryNormal ) * freeE * vec3( 0.34, 0.30, 0.25 ); iblIrradiance += thru;
		iblIrradiance *= a * fAo * warm; irradiance *= a * fAo * warm; shinyOcc = smoothstep( 0.30, 0.62, fAo ) * mix( 0.35, 1.0, a ); radiance *= shinyOcc; reflectedLight.directDiffuse *= mix( 0.55, 1.0, fAo ) * warm; }`);
  shinyLights(sh);
}
