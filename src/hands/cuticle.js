import * as THREE from 'three';
import { NAIL_PARS, shinyLights } from './nails.js';
import { NOISE } from './bake.js';

/*
 * The cuticle: the thin, dry seam of skin that lies on the nail along the fold. A strip of its own, because it is softened,
 * pushed back and trimmed. For every place along the seam: `wide` how far it lies on the nail (mm), `push` 0..1 rolled back,
 * `gone` 0..1 cut away, `soft` 0..1 softened, `lift` mm that the edge has come loose, `heap` 0..1 bunched up before the pusher.
 * Under it, on the nail, lies a thin pale film: `veil` 0..1 for every place, until it is scraped off.
 */
export const SEAM = 128; const M = 24, K = 9; const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export class Cuticle {
  constructor(nail, { rand = Math.random, grown = 0.6, dry = 0.4 } = {}) {
    this.nail = nail; const { W, L } = nail, r = this.r = W * 0.9; this.S = L * 0.40; this.len = 2 * this.S + Math.PI * r + 2 * (W - r); this.dry = dry;
    for (const k of ['wide', 'push', 'gone', 'soft', 'lift', 'rag', 'heap', 'veil', 'film']) this[k] = new Float32Array(SEAM);
    // width: widest in the middle of the arc, none along the sides, a few bits that stick out
    const wave = (x, s) => Math.sin(x * 2.3 + s) * 0.5 + Math.sin(x * 5.1 + s * 2.7) * 0.3 + Math.sin(x * 11.7 + s * 4.1) * 0.2, s = rand() * 9, bits = Array.from({ length: 3 }, () => [0.25 + rand() * 0.5, 0.012 + rand() * 0.02, rand()]);
    for (let i = 0; i < SEAM; i++) { const t = i / (SEAM - 1), mid = sm(0.02, 0.34, t) * sm(0.98, 0.66, t); this.wide[i] = 0.10 + mid * (0.36 + 0.80 * grown) * (1 + 0.16 * wave(t * 9, s)) + bits.reduce((a, b) => a + b[2] * 0.22 * dry * Math.exp(-(((t - b[0]) / b[1]) ** 2)), 0) * mid; this.rag[i] = rand(); this.veil[i] = 1; }
    for (let i = 0; i < SEAM; i++) { const t = i / (SEAM - 1); this.film[i] = sm(0.03, 0.22, t) * sm(0.97, 0.78, t) * (0.30 + 0.22 * wave(t * 13 + 4, s * 1.7) + 0.9 * grown); }   // how far the film reaches on the nail, mm; wider than the skin over it as soon as that is pushed back
    const g = this.geometry = new THREE.BufferGeometry(), n = SEAM * M; for (const k of ['position', 'normal', 'aNail', 'aCut', 'aRoll']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const ix = []; for (let i = 0; i < SEAM - 1; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j; ix.push(a, a + M, a + 1, a + 1, a + M, a + M + 1); } g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 20);
    this.U = { ...nail.U, uSoft: { value: 0 }, uDry: { value: dry } }; this.mesh = new THREE.Mesh(g, this.material()); this.mesh.name = 'cuticle_' + nail.f; this.mesh.receiveShadow = true; this.mesh.renderOrder = 3; nail.node.add(this.mesh);
    { const q = this.sheet = new THREE.BufferGeometry(), N = SEAM * K; for (const k of ['position', 'normal', 'aNail', 'aCut']) q.setAttribute(k, new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage)); const jx = []; for (let i = 0; i < SEAM - 1; i++) for (let j = 0; j < K - 1; j++) { const a = i * K + j; jx.push(a, a + K, a + 1, a + 1, a + K, a + K + 1); } q.setIndex(jx); q.boundingSphere = g.boundingSphere; this.skin = new THREE.Mesh(q, this.filmMaterial()); this.skin.name = 'cuticle_film_' + nail.f; this.skin.receiveShadow = true; this.skin.renderOrder = 2.5; nail.node.add(this.skin); }
    this.grow();
  }
  /** place on the outline of the nail for t = 0..1, and the direction outwards */
  outline(t, o = {}) { const { W, y0 } = this.nail, r = this.r, S = this.S, q = Math.PI * r / 2, f = 2 * (W - r); let s = t * this.len; const c = y0 + r;
    if (s < S) { o.x = -W; o.y = c + S - s; o.nx = -1; o.ny = 0; return o; } s -= S; if (s < q) { const a = s / r; o.nx = -Math.cos(a); o.ny = -Math.sin(a); o.x = -(W - r) + o.nx * r; o.y = c + o.ny * r; return o; } s -= q; if (s < f) { o.x = -(W - r) + s; o.y = y0; o.nx = 0; o.ny = -1; return o; } s -= f; if (s < q) { const a = s / r; o.nx = Math.sin(a); o.ny = -Math.cos(a); o.x = W - r + o.nx * r; o.y = c + o.ny * r; return o; } s -= q; o.x = W; o.y = c + s; o.nx = 1; o.ny = 0; return o; }
  /** nearest place along the seam (0..1) and how far inside the nail, for a point in nail millimetres */
  near(x, y) { let best = 1e9, bi = 0; const o = {}; for (let i = 0; i < SEAM; i++) { this.outline(i / (SEAM - 1), o); const d = (o.x - x) ** 2 + (o.y - y) ** 2; if (d < best) { best = d; bi = i; } } this.outline(bi / (SEAM - 1), o); return { i: bi, t: bi / (SEAM - 1), d: Math.sqrt(best), inside: (o.x - x) * o.nx + (o.y - y) * o.ny }; }
  /** how far the seam lies on the nail now, mm */
  reach(i) { return (this.wide[i] * (1 - 0.80 * this.push[i]) + 0.10 * this.push[i]) * (1 - this.gone[i]); }
  grow() {
    const g = this.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, A = g.attributes.aNail.array, C = g.attributes.aCut.array, Q = g.attributes.aRoll.array, o = {}, p = new THREE.Vector3(); let k = 0;
    for (let i = 0; i < SEAM; i++) { this.outline(i / (SEAM - 1), o); const w = this.reach(i), heap = this.heap[i], t = i / (SEAM - 1), taper = sm(0.03, 0.20, t) * sm(0.97, 0.80, t), roll = taper * Math.max(sm(0.25, 0.9, this.push[i]) * (1 - this.gone[i]) * 0.8, heap), H = taper * (0.27 * sm(0.25, 0.9, this.push[i]) * (1 - this.gone[i]) * (0.90 + 0.10 * Math.sin(t * 31 + this.S) + 0.08 * Math.sin(t * 57)) + 0.44 * heap), ra = 0.32 + 0.26 * heap, outer = 0.62 + 1.15 * roll, end = Math.min(1, Math.min(i, SEAM - 1 - i) / 6);
      for (let j = 0; j < M; j++, k++) { const e = j / (M - 1), d = outer - (outer + w) * e, body = Math.pow(1 - e, 0.8) * (1 - sm(0.62, outer + 0.01, d)), s = d + w, c = (s - ra) / ra, bead = Math.sqrt(Math.max(0, 1 - Math.min(1, c * c))) * (c > 0 ? 0.42 + 0.58 * (1 - c) : 1), h = (0.02 + (0.10 + 0.07 * this.soft[i]) * body + H * Math.max(bead, c > 0 ? 0.62 * (1 - sm(0.1, 3.6, c)) : 0) + this.lift[i] * e * e) * (0.25 + 0.75 * end) + (1 - end) * -0.02; const x = o.x + o.nx * d, y = o.y + o.ny * d; this.nail.at(x, y, h, p); P[k * 3] = p.x; P[k * 3 + 1] = p.y; P[k * 3 + 2] = p.z; A[k * 3] = x; A[k * 3 + 1] = y; A[k * 3 + 2] = 1; C[k * 3] = e; C[k * 3 + 1] = i / (SEAM - 1) * this.len; C[k * 3 + 2] = w; Q[k * 3] = roll; Q[k * 3 + 1] = heap; Q[k * 3 + 2] = s; } }
    for (let i = 0; i < SEAM; i++) for (let j = 0; j < M; j++) { const v = i * M + j, a = Math.max(i - 1, 0) * M + j, b = Math.min(i + 1, SEAM - 1) * M + j, c = i * M + Math.max(j - 1, 0), d = i * M + Math.min(j + 1, M - 1), ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[d * 3] - P[c * 3], vy = P[d * 3 + 1] - P[c * 3 + 1], vz = P[d * 3 + 2] - P[c * 3 + 2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = (Math.hypot(x, y, z) || 1) * (z < 0 ? -1 : 1); N[v * 3] = x / l; N[v * 3 + 1] = y / l; N[v * 3 + 2] = z / l; }
    for (const n of ['position', 'normal', 'aNail', 'aCut', 'aRoll']) g.attributes[n].needsUpdate = true;
    this.lay();
  }
  /** the film on the nail: from under the edge of the skin to where it ends */
  lay() {
    const g = this.sheet, P = g.attributes.position.array, N = g.attributes.normal.array, A = g.attributes.aNail.array, C = g.attributes.aCut.array, o = {}, p = new THREE.Vector3(), R = this.nail.R; let k = 0, any = 0;
    for (let i = 0; i < SEAM; i++) { this.outline(i / (SEAM - 1), o); const a = Math.max(0.02, this.reach(i) - 0.22), b = Math.max(a + 0.01, this.film[i]); any = Math.max(any, this.veil[i]); for (let j = 0; j < K; j++, k++) { const e = j / (K - 1), d = a + (b - a) * e, x = o.x - o.nx * d, y = o.y - o.ny * d; this.nail.at(x, y, 0.014, p); P[k * 3] = p.x; P[k * 3 + 1] = p.y; P[k * 3 + 2] = p.z; const t = x / R; N[k * 3] = Math.sin(t); N[k * 3 + 1] = y / this.nail.RL; N[k * 3 + 2] = Math.cos(t); A[k * 3] = x; A[k * 3 + 1] = y; A[k * 3 + 2] = 1; C[k * 3] = d / Math.max(0.2, b); C[k * 3 + 1] = i / (SEAM - 1) * this.len; C[k * 3 + 2] = this.veil[i] * sm(0.10, 0.40, b); } }
    for (const n of ['position', 'normal', 'aNail', 'aCut']) g.attributes[n].needsUpdate = true; this.skin.visible = any > 0.01;
  }
  filmMaterial() {
    const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.6, ior: 1.45, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3 }); m.customProgramCacheKey = () => 'hand-cuticle-film';
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, this.U); sh.vertexShader = sh.vertexShader.replace('void main() {', 'attribute vec3 aNail, aCut; varying vec3 vNail, vCut;\nvoid main() { vNail = aNail; vCut = aCut;');
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', `${NAIL_PARS}\nvarying vec3 vCut; uniform vec3 uSkinTone; uniform float uSoft; float shinyOcc = 1.0;\n${NOISE}\nvoid main() { float seed = uSize.w; vec2 np = vNail.xy;`)
        .replace('#include <map_fragment>', /* glsl */`
	float mm = vCut.y, e = vCut.x, big = vn( vec3( np * 0.95, seed + 2.0 ) ), mid = vn( vec3( np * 2.7, seed + 5.0 ) ), fin = vn( vec3( np * 7.5, seed + 8.0 ) ), grain = big * 0.45 + mid * 0.35 + fin * 0.22;
	float edge = 1.0 - smoothstep( 0.80, 0.93, e + grain * 0.24 ), left = smoothstep( 0.0, 0.16, vCut.z * 1.35 - 0.30 - grain * 0.42 ), thickF = clamp( 0.62 + grain * 0.75 + 0.35 * smoothstep( 0.55, 0.85, e ), 0.12, 1.0 );   // thickest at its edge, torn, thin in places
	diffuseColor.rgb = mix( uSkinTone * vec3( 1.0, 0.95, 0.92 ), vec3( 0.80, 0.755, 0.71 ), 0.72 ) * ( 1.0 + 0.07 * fin ); diffuseColor.a = edge * left * mix( 0.38, 0.86, thickF ) * mix( 1.0, 0.82, uSoft );`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( 0.62, 0.40, uSoft );')
        .replace('#include <normal_fragment_maps>', /* glsl */`{ float hh = grain * 0.030 + edge * 0.035 + left * 0.02; vec3 e0 = dFdx( - vViewPosition ) * 1000.0, e1 = dFdy( - vViewPosition ) * 1000.0, r1 = cross( e1, normal ), r2 = cross( normal, e0 ); float det = dot( e0, r1 ); normal = normalize( abs( det ) * normal - sign( det ) * ( dFdx( hh ) * r1 + dFdy( hh ) * r2 ) ); }`)
        .replace('#include <lights_fragment_maps>', /* glsl */`#include <lights_fragment_maps>
	{ vec3 vp = - vViewPosition; float a = handAo( vp, geometryNormal ) * floorAo( vp, geometryNormal ) * mix( 0.6, 1.0, foldAo( np ) ); iblIrradiance *= a; irradiance *= a; shinyOcc = 0.35 * a; radiance *= shinyOcc; }`); shinyLights(sh); }; return m;
  }
  material() {
    const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.5, ior: 1.45, transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'hand-cuticle';
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, this.U);
      sh.vertexShader = sh.vertexShader.replace('void main() {', 'attribute vec3 aNail, aCut, aRoll; varying vec3 vNail, vCut, vRoll;\nvoid main() { vNail = aNail; vCut = aCut; vRoll = aRoll;');
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', `${NAIL_PARS}\nvarying vec3 vCut, vRoll; uniform vec3 uSkinTone; uniform float uSoft, uDry; float shinyOcc = 1.0;\n${NOISE}\nvoid main() { float seed = uSize.w;`)
        .replace('#include <map_fragment>', /* glsl */`
	float e = vCut.x, mm = vCut.y, on = vCut.z - vRoll.z, rag = vn( vec3( mm * 0.9, seed, 1.0 ) ) * 0.6 + vn( vec3( mm * 3.3, e, seed ) ) * 0.4 + vn( vec3( mm * 11.0, e * 2.0, seed ) ) * 0.12, clump = smoothstep( -0.30, 0.42, vn( vec3( mm * 0.41, seed * 1.7, 5.0 ) ) + 0.5 * vn( vec3( mm * 1.27, seed, 9.0 ) ) ), dryK = uDry * ( 1.0 - uSoft ) * ( 0.22 + 1.0 * clump );   // dry in some places, smooth in others
	float fringe = 1.0 - smoothstep( 0.78, 0.99, e + rag * ( 0.05 + 0.17 * clump ) ); vec3 flesh = uSkinTone * vec3( 1.02, 0.84, 0.82 );
	diffuseColor.rgb = mix( flesh, mix( uSkinTone, vec3( 0.80, 0.70, 0.62 ), 0.30 ) , smoothstep( 0.42, 0.95, e ) * ( 0.45 + 0.55 * dryK ) );
	float bend = vn( vec3( mm * 0.8, on * 0.9, seed + 6.0 ) ) * 0.9, flake = vn( vec3( mm * 1.1 + bend, on * 1.7 - bend, seed ) ) * 0.6 + vn( vec3( mm * 3.1 - bend * 2.0, on * 4.3 + bend, seed + 3.0 ) ) * 0.3 + vn( vec3( mm * 7.9 + bend * 3.0, on * 6.1, seed + 2.0 ) ) * 0.25; diffuseColor.rgb = mix( diffuseColor.rgb, uSkinTone * 0.45 + vec3( 0.42, 0.385, 0.35 ), dryK * smoothstep( - 0.35, 0.75, flake + smoothstep( 0.35, 1.0, e ) * 0.55 ) * 0.62 );
	diffuseColor.a = fringe * mix( 0.95, 0.50, smoothstep( 0.45, 1.0, e ) ) * smoothstep( 0.09, 0.26, vCut.z ) * smoothstep( 0.0, 0.16, e );
	float bead = smoothstep( 0.05, 0.55, vRoll.x ), crease = vn( vec3( mm * 2.6 + bend, on * 0.7, seed + 11.0 ) ) * 0.75 + vn( vec3( mm * 5.1, on * 1.2 + bend, seed + 13.0 ) ) * 0.25; // rolled up: living skin, a little pinker behind, paler and tighter where it is pushed
	vec3 full = uSkinTone * vec3( 1.05, 1.08, 1.20 ) * mix( vec3( 1.03, 0.90, 0.875 ), vec3( 1.10, 1.02, 0.985 ), clamp( vRoll.y * 1.1 + 0.25 * smoothstep( 0.25, 0.0, vRoll.z ), 0.0, 1.0 ) ) * ( 1.0 + 0.045 * crease ); full = mix( full, uSkinTone * 0.5 + vec3( 0.36, 0.33, 0.30 ), dryK * 0.5 * smoothstep( 0.35, 0.05, vRoll.z ) );
	diffuseColor.rgb = mix( diffuseColor.rgb, full, bead ); diffuseColor.a = mix( diffuseColor.a, smoothstep( 0.0, 0.42, e ) * ( 1.0 - smoothstep( 0.965, 0.995, e + 0.012 * rag ) ) * smoothstep( 0.02, 0.10, vCut.z ), bead );`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( 0.46, 0.24, uSoft ) + 0.1 * dryK;')
        .replace('#include <normal_fragment_maps>', /* glsl */`{ float hh = vn( vec3( mm * 3.0, on * 3.4, seed + 8.0 ) ) * 0.020 + vn( vec3( mm * 9.0, on * 9.0, seed ) ) * 0.006 + bead * crease * 0.022; vec3 e0 = dFdx( - vViewPosition ) * 1000.0, e1 = dFdy( - vViewPosition ) * 1000.0, r1 = cross( e1, normal ), r2 = cross( normal, e0 ); float det = dot( e0, r1 ); normal = normalize( abs( det ) * normal - sign( det ) * ( dFdx( hh ) * r1 + dFdy( hh ) * r2 ) ); }`)
        .replace('#include <lights_fragment_maps>', /* glsl */`#include <lights_fragment_maps>
	{ vec3 vp = - vViewPosition; float a = handAo( vp, geometryNormal ) * floorAo( vp, geometryNormal ); iblIrradiance *= a; irradiance *= a; shinyOcc = 0.6 * a; radiance *= shinyOcc; }`); shinyLights(sh); }; return m;
  }
  dispose() { this.sheet.dispose(); this.skin.material.dispose(); this.skin.removeFromParent(); this.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}
