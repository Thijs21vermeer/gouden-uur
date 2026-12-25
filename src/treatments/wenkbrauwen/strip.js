import * as THREE from 'three';
import { HairSet, resample } from '../../strands/store.js';
import { HairDraw } from '../../strands/render.js';
import { KINDS } from './wax.js';

/*
 * The strip of muslin: it comes down on the wax, is rubbed on, lifts her skin while the player pulls, and lets go from the free
 * end to the other in one sweep. What it takes along sits on its back: the wax, and every hair in the place where it stood.
 * All in head space (the resting face), so its mesh hangs in ctx.onHead.
 *   s runs along the strip, 0 at the nose .. L at the free end; w across it. `front`: how far it still sticks, from 0.
 */
const NS = 66, NW = 22, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, TAB = 0.0095;
const noise = (() => { const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); }; return (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b - 0.5; }; })();

const CLOTH = /* glsl */`
varying vec2 vC, vQ; varying vec4 vT; uniform sampler2D tPrint; uniform vec2 uSizeC; uniform vec3 uSoak; uniform float uSeedC; uniform vec3 uDimC;
float ch( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float cn( vec2 p ) { vec2 i = floor( p ), f = p - i; f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( ch( i ), ch( i + vec2( 1, 0 ) ), f.x ), mix( ch( i + vec2( 0, 1 ) ), ch( i + 1.0 ), f.x ), f.y ); }
// wax that was drawn out: long ridges in the way of the pull, wandering a little
vec2 ridgeAt( vec2 p ) { return p + vec2( uSeedC * 0.01, 0.0016 * ( cn( p * vec2( 95.0, 60.0 ) + uSeedC ) - 0.5 ) ); }
// woven threads: x = height, y = how much of a hole there is between them
vec2 weave( vec2 m ) { vec2 q = m / 0.00036; q += 0.28 * vec2( cn( q.yx * vec2( 0.13, 0.9 ) + 3.0 ), cn( q * vec2( 0.13, 0.9 ) + 9.0 ) ); vec2 c = floor( q ), f = q - c - 0.5; float over = mod( c.x + c.y, 2.0 ) * 2.0 - 1.0, wa = 0.40 + 0.09 * cn( vec2( c.y * 3.7, q.x * 0.5 ) ), wb = 0.40 + 0.09 * cn( vec2( c.x * 5.1, q.y * 0.5 ) );
	float a = sqrt( max( 0.0, 1.0 - ( f.y * f.y ) / ( wa * wa ) ) ) * ( 0.75 + 0.25 * over * cos( f.x * 3.14 ) ), b = sqrt( max( 0.0, 1.0 - ( f.x * f.x ) / ( wb * wb ) ) ) * ( 0.75 - 0.25 * over * cos( f.y * 3.14 ) ); return vec2( max( a, b ), step( max( a, b ), 0.001 ) ); }
`;

export class Strip {
  /** place: { x, y, ax, ay, long, wide } from Wax.patchAt; ax, ay points to the temple. */
  constructor(T, place) {
    const { S, wax, ctx } = T; this.T = T; this.place = place; this.S = S; this.wax = wax; const sg = place.x >= 0 ? 1 : -1; let { ax, ay } = place; if (ax * sg < 0) { ax = -ax; ay = -ay; } this.side = sg > 0 ? 0 : 1;
    const L = this.L = clamp(place.long * 1.16 + 0.003 + TAB, 0.020, 0.062), at0 = [], W = this.W = clamp(this.follow(place, ax, ay, L, wax, at0) + 0.0042, 0.0115, 0.020); this.n = NS * NW; const n = this.n, F = c => new Float32Array(n * c); Object.assign(this, { t: new Int32Array(n), b: F(3), rest: F(3), nor: F(3), base: F(3), up: F(3), out: F(3), on: F(3), press: F(1), under: F(1), wave: F(1), take: F(1) });
    // spread it over the resting skin, in real lengths, so that the weave does not stretch
    const P = S.patch, o = { b: [0, 0, 0], p: [0, 0, 0], n: [0, 0, 1] }, ds = L / (NS - 1), dw = W / (NW - 1), step = (x, y, dx, dy) => { if (!P.land(x, y, o)) return null; const z = -(dx * o.n[0] + dy * o.n[1]) / Math.max(0.3, o.n[2]), l = Math.hypot(dx, dy) / Math.hypot(dx, dy, z); return [x + dx * l, y + dy * l]; };
    const mid = Array(NS), i0 = Math.round((NS - 1) * (L - TAB) / 2 / L); mid[i0] = [place.x, place.y]; for (let i = i0 + 1; i < NS; i++) mid[i] = step(...mid[i - 1], ax * ds, ay * ds) || [mid[i - 1][0] + ax * ds, mid[i - 1][1] + ay * ds]; for (let i = i0 - 1; i >= 0; i--) mid[i] = step(...mid[i + 1], -ax * ds, -ay * ds) || [mid[i + 1][0] - ax * ds, mid[i + 1][1] - ay * ds];
    // muslin gives a little: the strip follows the arch of the wax
    for (let i = 0; i < NS; i++) { const m = at0[i]; mid[i] = [mid[i][0] - ay * m, mid[i][1] + ax * m]; }
    // across it is straight cloth: over a hollow it hangs free, on a ridge it lies on the skin
    const free = this.free = F(1), over = this.over = F(3), flat = this.flat = F(3), X = V(), Y = V(), nn = V(), aa = V(), bb = V(); for (let i = 0; i < NS; i++) {
      P.land(...mid[i], o); X.fromArray(o.p); const c0 = X.clone(); nn.fromArray(o.n); const m0 = mid[Math.max(0, i - 1)], m1 = mid[Math.min(NS - 1, i + 1)]; aa.set(m1[0] - m0[0], m1[1] - m0[1], 0); aa.z = -(aa.x * nn.x + aa.y * nn.y) / Math.max(0.3, nn.z); aa.normalize(); bb.crossVectors(nn, aa).normalize(); if (-ay * bb.x + ax * bb.y < 0) bb.negate();
      for (const sg of [-1, 1]) { X.copy(c0); const m = nn.clone(), d = V(); for (let h = 0; h < NW / 2; h++) {
        const k = sg < 0 ? NW / 2 - 1 - h : NW / 2 + h, q = i * NW + k, w = (k / (NW - 1) - 0.5) * W; d.copy(bb).multiplyScalar(sg).addScaledVector(m, -sg * bb.dot(m)).normalize(); X.addScaledVector(d, h ? dw : dw / 2);
        if (P.land(X.x, X.y, o)) { this.t[q] = o.t; this.b.set(o.b, q * 3); X.fromArray(o.p); m.fromArray(o.n); } else this.t[q] = -1; X.toArray(this.rest, q * 3); m.toArray(this.nor, q * 3); nn.toArray(flat, q * 3);
        Y.copy(c0).addScaledVector(bb, w).addScaledVector(nn, -w * w * 7).sub(X); free[q] = Math.max(0, Y.dot(nn)); if (free[q] > 0) Y.toArray(over, q * 3); } }
    }
    for (let r = 0; r < 6; r++) for (const [A, m] of [[free, 1], [over, 3], [flat, 3]]) { const c = A.slice(); for (let q = 0; q < n; q++) { const i = q / NW | 0, k = q % NW; for (let e = 0; e < m; e++) { const g = (a, b) => c[(clamp(a, 0, NS - 1) * NW + clamp(b, 0, NW - 1)) * m + e]; A[q * m + e] = (g(i - 1, k) + g(i + 1, k) + 2 * g(i, k)) / 4; } } }
    this.seed = ctx.rand() * 50; for (let q = 0; q < n; q++) { const i = q / NW | 0, k = q % NW, s = i * ds, w = k * dw; this.under[q] = wax.at(this.rest[q * 3], this.rest[q * 3 + 1]); this.wave[q] = 0.0016 * noise(s / 0.009 + this.seed, w / 0.012) + 0.0009 * noise(s / 0.004, w / 0.007 + this.seed) + 0.0007; }
    // folds that come in where it is rubbed: short, thin, across the way of the hand
    this.creases = Array.from({ length: 9 }, () => ({ s: 0.004 + ctx.rand() * (L - TAB - 0.006), w: (ctx.rand() - 0.5) * W * 0.7, a: 1.2 + (ctx.rand() - 0.5) * 1.1, l: 0.0025 + 0.004 * ctx.rand(), h: 0.00010 + 0.00014 * ctx.rand() }));
    this.stage = 'lay'; this.laid = performance.now(); this.age = 0; this.front = L - TAB; this.k = 0; this.shake = 0; this.dir = V(); this.hairs = null; this.dirty = true; this.taken = 0; this.mesh = this.build(); this.need = (() => { let v = 0; for (let q = 0; q < n; q++) if (this.under[q] > 5e-5) v++; return Math.max(20, v); })();
  }
  /** How far the middle of the wax lies beside the straight line, for every row; gives the widest place of it. */
  follow(place, ax, ay, L, wax, out) {
    const ds = L / (NS - 1), i0 = Math.round((NS - 1) * (L - TAB) / 2 / L), lo = [], hi = []; for (let i = 0; i < NS; i++) { const s = (i - i0) * ds * 0.96; let a = null, b = null; for (let w = -0.014; w <= 0.014; w += 0.00025) if (wax.at(place.x + ax * s - ay * w, place.y + ay * s + ax * w) > 5e-5) { a ??= w; b = w; } lo.push(a); hi.push(b); }
    let m = lo.map((a, i) => (a === null ? null : (a + hi[i]) / 2)); const first = m.findIndex(v => v !== null); if (first < 0) { for (let i = 0; i < NS; i++) out.push(0); return place.wide; } let last = m[first]; m = m.map(v => (last = v ?? last)); for (let r = 0; r < 40; r++) m = m.map((v, i) => (m[Math.max(0, i - 1)] + 2 * v + m[Math.min(NS - 1, i + 1)]) / 4); let wide = 0; m.forEach((v, i) => { out.push(v * 0.9); if (lo[i] !== null) wide = Math.max(wide, 2 * Math.abs(lo[i] - v * 0.9), 2 * Math.abs(hi[i] - v * 0.9)); }); return wide;
  }
  build() {
    const K = KINDS[this.wax.type], I = [], C = [], UV = []; for (let i = 0; i < NS; i++) for (let k = 0; k < NW; k++) { C.push(i / (NS - 1) * this.L, k / (NW - 1) * this.W); if (i + 1 < NS && k + 1 < NW) { const a = i * NW + k; I.push(a, a + NW, a + NW + 1, a, a + NW + 1, a + 1); } }
    const X = this.wax; this.print = new THREE.DataTexture(X.half.slice(), X.W, X.H, THREE.RedFormat, THREE.HalfFloatType); this.print.minFilter = this.print.magFilter = THREE.LinearFilter; this.print.needsUpdate = true; for (let q = 0; q < this.n; q++) UV.push((this.rest[q * 3] - X.x0) / 0.00025 / X.W, (this.rest[q * 3 + 1] - X.y0) / 0.00025 / X.H);
    const geo = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n * 3), 3)); g.setAttribute('aCloth', new THREE.Float32BufferAttribute(C, 2)); g.setAttribute('aPrint', new THREE.Float32BufferAttribute(UV, 2)); g.setAttribute('aSoak', new THREE.BufferAttribute(new Float32Array(this.n * 4), 4)); g.setIndex(I); g.boundingSphere = new THREE.Sphere(V(), 1e3); return g; };
    const U = this.U = { uSizeC: { value: new THREE.Vector2(this.L, this.W) }, uSoak: { value: new THREE.Color(...K.body) }, uSeedC: { value: this.seed }, tPrint: { value: this.print }, uDimC: { value: new THREE.Vector3(...K.dim) } }, patch = (m, back) => { m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec2 aCloth, aPrint; attribute vec4 aSoak; varying vec2 vC, vQ; varying vec4 vT;\nvoid main() {\n\tvC = aCloth; vQ = aPrint; vT = aSoak;').replace('#include <project_vertex>', back ? '#include <project_vertex>' : '#include <project_vertex>\n\t{ vec4 qz = projectionMatrix * ( mvPosition + vec4( 0.0, 0.0, 0.0022 * aSoak.y, 0.0 ) ); gl_Position.z = qz.z / qz.w * gl_Position.w; }');
      s.fragmentShader = s.fragmentShader.replace('void main() {', CLOTH + 'void main() {').replace('#include <map_fragment>', back ? `
	vec2 rp = ridgeAt( vC ); float lumps = cn( rp * vec2( 42.0, 620.0 ) ) * 0.55 + cn( rp * vec2( 85.0, 1900.0 ) + 7.0 ) * 0.30 + 0.075, thick = texture2D( tPrint, vQ ).r * vT.x; thick *= smoothstep( 0.02, 0.10, thick - 0.05 * lumps ); if ( thick < 0.02 ) discard;
	diffuseColor.rgb = vec3( 0.86, 0.81, 0.72 ) * exp( - uDimC * 0.001 * 2.1 * ( thick + 0.06 ) * mix( 0.80, 1.22, lumps ) );` : `
	vec2 e = min( vC, uSizeC - vC ); float fray = 0.00016 + 0.00030 * cn( vec2( ( e.x < e.y ? vC.y : vC.x ) * 5200.0, e.x < e.y ? 1.0 : 7.0 ) ); if ( min( e.x, e.y ) < fray ) discard;
	float px = length( fwidth( vC ) ), fine = 1.0 - smoothstep( 0.00012, 0.00030, px ); vec2 wv = mix( vec2( 0.72, 0.0 ), weave( vC ), fine ); float soak = smoothstep( 0.03, 0.26, texture2D( tPrint, vQ ).r + 0.05 * ( cn( vC * 1400.0 ) - 0.5 ) ) * vT.x;
	if ( wv.y > 0.5 && soak < 0.25 && fine > 0.7 ) discard;
	vec3 dry = vec3( 0.83, 0.79, 0.71 ) * ( 0.66 + 0.40 * wv.x ) * ( 0.93 + 0.14 * cn( vC * 1500.0 ) ), wetC = mix( vec3( 0.52, 0.40, 0.25 ), uSoak, 0.55 ) * ( 0.62 + 0.42 * wv.x ); diffuseColor.rgb = mix( dry, wetC, soak * 0.9 );`)
        .replace('#include <normal_fragment_begin>', back ? 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ), nonPerturbedNormal = normal;' : 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); if ( dot( normal, vViewPosition ) < 0.0 ) normal = - normal; vec3 nonPerturbedNormal = normal;')
        .replace('#include <roughnessmap_fragment>', back ? 'float roughnessFactor = roughness;' : 'float roughnessFactor = mix( 0.95, 0.42, soak );')
        .replace('#include <normal_fragment_maps>', back ? `{ vec2 E = vec2( 0.00006, 0.0 ); 
	#define LUMP( p ) ( cn( ridgeAt( p ) * vec2( 42.0, 620.0 ) ) * 0.00022 + cn( ridgeAt( p ) * vec2( 85.0, 1900.0 ) + 7.0 ) * 0.000055 + cn( ridgeAt( p ) * vec2( 160.0, 4300.0 ) + 3.0 ) * 0.000012 )
	vec3 px3 = dFdx( - vViewPosition ), py3 = dFdy( - vViewPosition ); vec2 cx = dFdx( vC ), cy = dFdy( vC ); float det = cx.x * cy.y - cx.y * cy.x; vec3 Ts = ( px3 * cy.y - py3 * cx.y ) / det, Tw = ( py3 * cx.x - px3 * cy.x ) / det; float h0 = LUMP( vC ); vec2 g = vec2( LUMP( vC + E.xy ) - h0, LUMP( vC + E.yx ) - h0 ) / E.x; vec2 qx = dFdx( vQ ), qy = dFdy( vQ ), qs = ( qx * cy.y - qy * cx.y ) / det * 0.0002, qw = ( qy * cx.x - qx * cy.x ) / det * 0.0002; g += clamp( vec2( texture2D( tPrint, vQ + qs ).r - texture2D( tPrint, vQ - qs ).r, texture2D( tPrint, vQ + qw ).r - texture2D( tPrint, vQ - qw ).r ) * 0.001 / 0.0004, -0.9, 0.9 ); normal = normalize( normal - normalize( Ts ) * g.x - normalize( Tw ) * g.y ); }` : `if ( fine > 0.0 ) { vec2 E = vec2( 0.00004, 0.0 ); vec3 px3 = dFdx( - vViewPosition ), py3 = dFdy( - vViewPosition ); vec2 cx = dFdx( vC ), cy = dFdy( vC ); float det = cx.x * cy.y - cx.y * cy.x; vec3 Ts = ( px3 * cy.y - py3 * cx.y ) / det, Tw = ( py3 * cx.x - px3 * cy.x ) / det; vec2 g = vec2( weave( vC + E.xy ).x - weave( vC - E.xy ).x, weave( vC + E.yx ).x - weave( vC - E.yx ).x ) * 0.55 * fine * ( 1.0 - 0.55 * soak ); normal = normalize( normal - ( normalize( Ts ) * g.x + normalize( Tw ) * g.y ) * ( gl_FrontFacing ? 1.0 : 1.0 ) ); }`);
      if (back) s.fragmentShader = s.fragmentShader.replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal = normal;').replace('#include <clearcoat_normal_fragment_maps>', 'clearcoatNormal = normal;');
    }; m.customProgramCacheKey = () => 'strip' + back; return m; };
    const g = new THREE.Group(); g.name = 'wax_strip'; this.cloth = new THREE.Mesh(geo(), patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, side: THREE.DoubleSide }), false)); this.back = new THREE.Mesh(this.cloth.geometry.clone(), patch(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.30, clearcoat: 1, clearcoatRoughness: 0.07, side: THREE.DoubleSide }), true)); this.back.geometry.boundingSphere = this.cloth.geometry.boundingSphere;
    this.cloth.castShadow = true; for (const m of [this.cloth, this.back]) { m.frustumCulled = false; m.receiveShadow = true; m.raycast = () => {}; g.add(m); } this.back.visible = false; return g;
  }
  /** Which place of the strip lies at rest point p? { s, w, q, d }: q the nearest node, d its distance. */
  /** How far vertex q lies along the strip. */
  find1(q) { return (q / NW | 0) / (NS - 1) * this.L; }
  find(p) { let b = 1e9, q = 0; for (let i = 0; i < this.n; i++) { const d = (this.rest[i * 3] - p.x) ** 2 + (this.rest[i * 3 + 1] - p.y) ** 2 + (this.rest[i * 3 + 2] - p.z) ** 2; if (d < b) { b = d; q = i; } } return { q, s: (q / NW | 0) / (NS - 1) * this.L, w: (q % NW) / (NW - 1) * this.W, d: Math.sqrt(b) }; }
  /** Rub at rest point p with a finger of radius r; amount per call. */
  rub(p, r, a) { let on = false; for (let q = 0; q < this.n; q++) { const d = Math.hypot(this.rest[q * 3] - p.x, this.rest[q * 3 + 1] - p.y, this.rest[q * 3 + 2] - p.z) / r; if (d < 1.25) { const f = (1 - this.press[q]) * a * smooth(1.25, 0.4, d); this.press[q] += f; if (this.under[q] > 0) this.wax.squash(this.rest[q * 3], this.rest[q * 3 + 1], 1 - 0.4 * f); on = true; } } if (on) this.dirty = true; return on; }
  /** Rubbed well enough: what was skipped sticks as well. */
  settle() { for (let q = 0; q < this.n; q++) if (this.under[q] > 0 || this.press[q] > 0.3) this.press[q] = Math.max(this.press[q], 0.92); this.dirty = true; }
  /** She let go before it came loose and goes on rubbing: it lies on her skin again. */
  relay() { if (this.stage !== 'pull') return; this.stage = 'on'; this.front = this.L - TAB; this.k = 0; this.shake = 0; this.back.visible = false; const D = this.T.skin.dents; D[4].off(); D[5].off(); if (this.draw) { this.draw.group.removeFromParent(); this.draw.dispose(); this.hairs.dispose(); this.draw = this.hairs = null; } this.list = null; this.dirty = true; }
  /** 0..1: how much of the wax under it is stuck to the cloth. */
  get stuck() { let v = 0; for (let q = 0; q < this.n; q++) if (this.under[q] > 5e-5 && this.press[q] > 0.55) v++; return Math.min(1, v / this.need / 0.9); }

  // ---- the shape
  /** Skin under every node as it is now, with fingers and pulling in it. */
  ground() {
    const P = this.S.patch, G = this.S.ground, p = [0, 0, 0], n = [0, 0, 0], r = [0, 0, 0]; P.update(); for (let q = 0; q < this.n; q++) { if (this.t[q] >= 0) P.at(this.t[q], this.b.subarray(q * 3, q * 3 + 3), p, n); else for (let c = 0; c < 3; c++) { p[c] = this.rest[q * 3 + c]; n[c] = this.nor[q * 3 + c]; } for (let c = 0; c < 3; c++) r[c] = this.rest[q * 3 + c]; G.push(r, n, p); this.base.set(p, q * 3); this.up.set(n, q * 3); }
  }
  shape() {
    this.ground(); const { out, on, base, up, press, under, wave, L, W } = this, ds = L / (NS - 1), fall = (performance.now() - this.laid) / 380, lay = this.stage === 'lay' || (this.stage === 'on' && fall < 1) ? smooth(0, 1, fall) : 1;
    // lying part
    for (let i = 0; i < NS; i++) for (let k = 0; k < NW; k++) { const q = i * NW + k, s = i * ds, p = press[q]; const hug = p * (under[q] > 5e-5 ? 1 : smooth(0.0022, 0.0008, this.free[q])); const hang = 1 - hug; let gap = (0.0011 + wave[q]) * hang + Math.max(under[q] * (1 - 0.4 * p) + 0.00022, 0.00060) * hug; if (this.stage !== 'pull' && this.stage !== 'rip') gap += smooth(L - TAB, L, s) * 0.0035 * smooth(0.5, 1, this.stuckNow || 0);
      // rubbed down here and still loose there: it creases in between
      if (i > 0 && i < NS - 1 && k > 0 && k < NW - 1) { const g = Math.abs(press[q + NW] - press[q - NW]) + Math.abs(press[q + 1] - press[q - 1]); gap += Math.min(0.0009, g * 0.0011) * (0.5 + noise(s / 0.0021 + this.seed, k * 0.31)) * (1 - p * 0.6); }
      for (const c of this.creases) { const x = s - c.s, y = (k / (NW - 1) - 0.5) * W - c.w, a = x * Math.cos(c.a) + y * Math.sin(c.a), b = -x * Math.sin(c.a) + y * Math.cos(c.a); if (Math.abs(a) < c.l * 1.5 && Math.abs(b) < 0.0011) gap += c.h * p * 1.6 * Math.exp(-(b * b) / 6.4e-8 - (a * a) / (c.l * c.l * 0.5)); }
      gap += (1 - lay) * (0.012 + 0.030 * Math.max(0, s / L - lay * 0.7)); for (let c = 0; c < 3; c++) out[q * 3 + c] = base[q * 3 + c] + this.over[q * 3 + c] * hang + (up[q * 3 + c] * hug + this.flat[q * 3 + c] * hang) * gap; }
    // the part that is loose from the skin: it bends away at the front and goes on straight to the hand
    if (this.stage === 'pull' || this.stage === 'rip') {
      const f = this.front / ds, i0 = Math.min(NS - 2, Math.max(0, Math.floor(f))), u = clamp(f - i0), R = this.bend, top = this.angle, P = V(), Q = V(), a = V(), n = V(), b = V(), pull = this.dir, trem = this.shake * 0.00012 * Math.sin(this.age * 260);
      for (let k = 0; k < NW; k++) { const q0 = i0 * NW + k, q1 = q0 + NW; P.fromArray(out, q0 * 3).lerp(Q.fromArray(out, q1 * 3), u); n.fromArray(this.flat, q0 * 3).lerp(Q.fromArray(this.flat, q1 * 3), u).normalize(); const mc = NW >> 1; a.fromArray(base, (i0 + 1) * NW * 3 + mc * 3).sub(Q.fromArray(base, (Math.max(0, i0 - 3) * NW + mc) * 3)).normalize(); a.addScaledVector(n, -a.dot(n)).normalize(); b.crossVectors(n, a);
        let th = 0, prev = this.front; Q.copy(P); for (let i = i0 + 1; i < NS; i++) { const s = i * ds, e = s - prev; th = Math.min(top, (s - this.front) / R); const c = Math.cos(th), d = Math.sin(th), side = clamp((s - this.front) / 0.02) * pull.x; Q.addScaledVector(a, c * e).addScaledVector(n, d * e).addScaledVector(b, side * e); prev = s; const w = (k / (NW - 1) - 0.5), curl = w * w * 0.0016 * smooth(0, 0.01, s - this.front); Q.toArray(out, (i * NW + k) * 3); for (let c2 = 0; c2 < 3; c2++) out[(i * NW + k) * 3 + c2] += (-a.getComponent(c2) * d + n.getComponent(c2) * c) * (curl + trem); } }
    }
    if (this.stage === 'show' || this.stage === 'gone') this.fly();
    this.normals(on, out); this.write();
  }
  /** In the hand of the player: the back turned to the camera, a little curved, hanging in the air above the brow. */
  fly() {
    const { out, L, W } = this, t = this.age, H = this.S.patch.head, cam = this.T.ctx.look.camera, inv = (this._i ??= new THREE.Matrix4()).copy(H).invert(), m = (this._c ??= new THREE.Matrix4()).multiplyMatrices(inv, cam.matrixWorld), X = V().setFromMatrixColumn(m, 0), Y = V().setFromMatrixColumn(m, 1), Z = V().setFromMatrixColumn(m, 2), C = V().setFromMatrixPosition(m), tall = Math.tan(cam.fov * Math.PI / 360) * 2, D = this.far = (this.reach ??= C.distanceTo(V().fromArray(this.rest, (Math.floor(NS * 0.4) * NW + 10) * 3))) * 0.80, go = this.stage === 'gone' ? smooth(0, 0.45, this.away) : 0;
    const sway = 0.05 * Math.sin(t * 2.1) * Math.exp(-t * 0.5), sg = this.side ? 1 : -1; C.addScaledVector(Z, -D).addScaledVector(Y, tall * D * (0.262 + 0.7 * go)).addScaledVector(X, tall * D * 0.12 * sg); const tilt = 0.10 * sg + sway, ex = X.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(Y, Math.sin(tilt)), ey = Y.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(X, -Math.sin(tilt)), show = smooth(0.30, 0.75, t), yaw = show * 0.34 * Math.sin((t - 0.42) * 1.75 - 0.75) * (this.side ? -1 : 1), roll = show * 0.20 * Math.sin((t - 0.42) * 1.75 + 0.5), k0 = smooth(0, 0.42, t), lift = Math.sin(k0 * 3.14) * 0.010, from = this.last, flip = this.side ? -1 : 1;
    ex.multiplyScalar(Math.cos(yaw)).addScaledVector(Z, Math.sin(yaw)); ey.multiplyScalar(Math.cos(roll)).addScaledVector(Z, Math.sin(roll));
    for (let i = 0; i < NS; i++) for (let k = 0; k < NW; k++) { const q = (i * NW + k) * 3, s = (i / (NS - 1) - 0.5) * L * flip, w = -(k / (NW - 1) - 0.5) * W * flip * (this.side ? -1 : 1) , c = (s * s) * 14 * (1 + 0.6 * Math.sin(t * 2.1) * Math.exp(-t)) + w * w * 9 + 0.0006 * noise(i * 0.13 + this.seed, k * 0.2); for (let a = 0; a < 3; a++) { const to = C.getComponent(a) + ex.getComponent(a) * s + ey.getComponent(a) * w - Z.getComponent(a) * c; out[q + a] = from[q + a] + (to - from[q + a]) * k0 + Z.getComponent(a) * lift; } }
  }
  normals(N, P) { const g = (i, k, c) => P[(clamp(i, 0, NS - 1) * NW + clamp(k, 0, NW - 1)) * 3 + c]; for (let i = 0; i < NS; i++) for (let k = 0; k < NW; k++) { const ax = g(i + 1, k, 0) - g(i - 1, k, 0), ay = g(i + 1, k, 1) - g(i - 1, k, 1), az = g(i + 1, k, 2) - g(i - 1, k, 2), bx = g(i, k + 1, 0) - g(i, k - 1, 0), by = g(i, k + 1, 1) - g(i, k - 1, 1), bz = g(i, k + 1, 2) - g(i, k - 1, 2); let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z) || 1, q = (i * NW + k) * 3; N[q] = x / l; N[q + 1] = y / l; N[q + 2] = z / l; } if (this.hand === undefined) { let v = 0; for (let q = 0; q < this.n * 3; q++) v += N[q] * this.up[q]; this.hand = v < 0 ? -1 : 1; } if (this.hand < 0) for (let q = 0; q < N.length; q++) N[q] = -N[q]; }
  write() {
    const a = this.cloth.geometry.attributes, b = this.back.geometry.attributes, { out, on, press, under, take, n } = this; a.position.array.set(out); a.normal.array.set(on); const off = 0.00006; for (let q = 0; q < n; q++) { const w = this.back.visible ? take[q] : 0; for (let c = 0; c < 3; c++) { b.position.array[q * 3 + c] = out[q * 3 + c] - on[q * 3 + c] * (off + w * 0.9); b.normal.array[q * 3 + c] = -on[q * 3 + c]; } a.aSoak.array[q * 4] = smooth(0.25, 0.95, press[q]); a.aSoak.array[q * 4 + 1] = this.stage === 'show' || this.stage === 'gone' ? 0 : this.stage === 'lay' || this.stage === 'on' ? 1 : clamp((this.front - 0.0006 - (q / NW | 0) / (NS - 1) * this.L) / 0.0016); b.aSoak.array[q * 4] = this.back.visible ? 0.25 + 0.75 * press[q] : 0; }
    for (const x of [a, b]) { x.position.needsUpdate = x.normal.needsUpdate = x.aSoak.needsUpdate = true; }
  }

  // ---- pulling
  /** Everything that stands in stuck wax will come along: finds those hairs once, before the pull. */
  catch() {
    const S = this.S, B = S.brows, P = S.patch, list = [], { L, W } = this, v = V(), K = 6; this.missed = 0; for (let i = 0; i < B.n; i++) { if (!B.alive[i] || B.seen[i] <= 0) continue; v.fromArray(B.root, i * 3); if (this.T.keep?.(i)) continue; const f = this.find(v); if (f.d > 0.0012 || this.wax.at(v.x, v.y) < 0.00007) continue; if (this.press[f.q] < 0.45) { if (B.kind[i] < 2) this.missed++; continue; } list.push({ i, f }); }
    const set = this.hairs = new HairSet(K, Math.max(64, list.length)), ds = L / (NS - 1), dw = W / (NW - 1); this.list = list.map(({ i, f }) => {
      // its curve on the skin, told in the measure of the strip
      const C = []; for (let k = 0; k < B.K; k++) { const x = B.now[(i * B.K + k) * 4], y = B.now[(i * B.K + k) * 4 + 1], z = B.now[(i * B.K + k) * 4 + 2], F = B.frame, o = i * 9; v.set(B.root[i * 3] + F[o] * x + F[o + 3] * y + F[o + 6] * z, B.root[i * 3 + 1] + F[o + 1] * x + F[o + 4] * y + F[o + 7] * z, B.root[i * 3 + 2] + F[o + 2] * x + F[o + 5] * y + F[o + 8] * z); const g = this.find(v), q = g.q, qi = Math.min(NS - 2, q / NW | 0) * NW + q % NW, qk = (q / NW | 0) * NW + Math.min(NW - 2, q % NW), e = (a, b) => [0, 1, 2].map(c => this.rest[b * 3 + c] - this.rest[a * 3 + c]), a = e(qi, qi + NW), b = e(qk, qk + 1), d = [v.x - this.rest[q * 3], v.y - this.rest[q * 3 + 1], v.z - this.rest[q * 3 + 2]], dot = (p, r) => p[0] * r[0] + p[1] * r[1] + p[2] * r[2]; C.push([clamp(g.s + clamp(dot(d, a) / dot(a, a), -1, 1) * ds, 0, L), clamp(g.w + clamp(dot(d, b) / dot(b, b), -1, 1) * dw, 0, W), 0]); }
      const c = resample(C, K), r = B.rnd[i], out = 0.00045 + 0.0009 * r * (B.kind[i] === 2 ? 0.5 : 1); return { i, s: f.s, c: c.map(([s, w], k) => [s, w, [out, out * 0.62, out * 0.22, 0.00006, 0.00005, 0.00004][k] + 0.00005 * Math.sin(r * 90 + k)]), done: false, len: c.length_ };
    });
    this.draw = new HairDraw(set, {}, { loose: true, weight: 1.65, order: 7, shine: 0.45, tone: 0.62, name: 'strip_hairs' }); this.mesh.add(this.draw.group); this.list.forEach((h, k) => { set.add({ half: B.half[h.i] * (B.kind[h.i] === 2 ? 1.5 : 1.12), len: h.len, col: [0, 1, 2].map(c => B.col[h.i * 3 + c]), rnd: B.rnd[h.i], seen: 0, kind: B.kind[h.i] }); void k; }); this.main = this.list.filter(h => B.kind[h.i] !== 2).length;
  }
  begin() { if (!this.list) this.catch(); this.stage = 'pull'; this.age = 0; this.front = this.L - TAB; this.back.visible = true; this.take.set(this.under.map((u, q) => u * (0.25 + 0.75 * this.press[q]))); }
  /** k 0..1: how far it gives, strain 0..1. side: where the hand goes, -1..1. */
  pull(k, strain, side = 0) { this.k = k; this.shake = strain; this.dir.x += (clamp(side, -1, 1) * 0.25 - this.dir.x) * 0.2; this.angle = 0.5 + 1.75 * k; this.bend = 0.0055 - 0.0030 * k; this.front = this.L - TAB - 0.0022 * k; const D = this.T.skin.dents, c = this.edge(this.front - 0.0006), lift = -(0.0034 * Math.pow(k, 1.25)); this.tent(c, lift, k); void D; }
  /** The line where cloth and skin part, on the resting face: middle point, way across, normal, way of the pull (to the nose). */
  edge(s) { const i = clamp(Math.round(s / this.L * (NS - 1)), 1, NS - 2), at = (a, b) => V().fromArray(this.rest, (a * NW + b) * 3), m = Math.floor(NW / 2), p = at(i, m); return { p, across: at(i, NW - 1).sub(at(i, 0)).normalize(), n: V().fromArray(this.nor, (i * NW + m) * 3), back: at(i - 1, m).sub(at(i + 1, m)).normalize() }; }
  tent(c, lift, k) { const D = this.T.skin.dents, r = 0.0064; D[4].set({ point: { rest: c.p }, radius: r, depth: lift, axis: c.across, length: Math.max(0, this.W / 2 - r * 0.8), move: c.back.clone().multiplyScalar(0.0016 * k) }); D[5].set({ point: { rest: c.p.clone().addScaledVector(c.back, 0.004) }, radius: 0.015, depth: lift * 0.42, axis: c.across, length: 0.002, move: c.back.clone().multiplyScalar(0.0016 * k) }); }
  release() { this.stage = 'rip'; this.age = 0; this.from = this.front; this.time = 0.17 + 0.0032 * (this.from * 1000); this.painted = this.L; this.shake = 0; }
  slip() { this.stage = 'pull'; }

  /** Gives true when it is over and can go. */
  step(dt) {
    this.age += dt; const T = this.T, D = T.skin.dents; if (this.stage === 'lay') { if (performance.now() - this.laid > 400) { this.stage = 'on'; } this.stuckNow = 0; }
    if (this.stage === 'on') this.stuckNow = this.stuck;
    if (this.stage === 'rip') {
      // slow for a hair's breadth, then faster and faster to the other end
      const u = clamp(this.age / this.time), e = u * u * (0.55 + 0.45 * u); this.front = this.from * (1 - e); this.angle = 2.25 + 0.45 * smooth(0, 0.5, u); this.bend = 0.0028; const c = this.edge(Math.max(0.0004, this.front)), k = 1 - 0.45 * u; this.tent(c, -0.0034 * k * (0.9 + 0.2 * Math.sin(this.age * 90)), k); this.passed(this.front);
      if (u >= 1) { this.stage = 'show'; this.age = 0; this.last = this.out.slice(); this.shook = c; T.ripped(this); }
    }
    if (this.stage === 'show' || this.stage === 'gone') { const t = this.age; if (t < 0.6 && this.shook) { const a = 0.0013 * Math.exp(-t * 11) * Math.cos(t * 62); this.tent(this.shook, -a, Math.abs(a) * 500); } else if (this.shook) { D[4].off(); D[5].off(); this.shook = null; } if (this.stage === 'gone') this.away += dt; }
    const v = this.S.patch.version, live = this.stage !== 'on' || this.dirty || performance.now() - this.laid < 450 || v !== this.seenV || (this.stuckNow !== this.stuckWas) || T.skin.dents[3].depth > 0 || this.quiet < 2; this.quiet = this.stage !== 'on' || this.dirty || T.skin.dents[3].depth > 0 ? 0 : (this.quiet || 0) + 1; this.S.patch.update(); this.seenV = this.S.patch.version; this.stuckWas = this.stuckNow; if (live) { this.dirty = false; this.shape(); this.place3(); } return this.stage === 'gone' && this.away > 0.5;
  }
  put() { if (this.stage === 'show') { this.stage = 'gone'; this.away = 0; } }
  /** The front went past s: hairs come out, wax leaves the skin, the skin turns pink. */
  passed(s) {
    const B = this.S.brows, T = this.T; for (const h of this.list) if (!h.done && h.s >= s) { h.done = true; T.pulled(h.i); this.taken++; }
    while (this.painted > s) { this.painted -= 0.0016; const at = this.painted; if (at < -0.002) break; const i = clamp(Math.round(at / this.L * (NS - 1)), 0, NS - 1); for (let k = 0; k < NW; k++) { const q = i * NW + k; const x = this.rest[q * 3], y = this.rest[q * 3 + 1]; this.lift(x, y, this.press[q] < 0.4); } if (at >= 0) for (let k = 2; k < NW; k += 4) if (this.under[i * NW + k] > 5e-5 && this.press[i * NW + k] > 0.3) T.flush(V().fromArray(this.rest, (i * NW + k) * 3)); } void B;
  }
  /** Takes the wax off round a place, all but a crumb here and there; `poor`: it was not rubbed there, a few more drops stay. It always comes off whole. */
  lift(x, y, poor = false) { const X = this.wax, W = X.W, r = 5; const i0 = Math.floor((x - X.x0) / 0.00025), j0 = Math.floor((y - X.y0) / 0.00025); for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) { const q = j * W + i; if (q < 0 || q >= X.h.length || !X.h[q]) continue; const crumb = noise(i * 0.31 + this.seed * 7, j * 0.31) > (poor ? 0.26 : 0.40) ? 0.42 : 0; X.h[q] = crumb && X.h[q] > 0.00009 ? Math.min(X.h[q], poor ? 0.00022 : 0.00012) * (X.mark?.[q] ? 1 : crumb) : 0; X.warm[q] = 0; } X.dirty = true; X.stir(); }
  /** Hairs on its back go where the cloth goes. */
  place3() {
    if (!this.draw) return; const { hairs: H, out, on, L, W } = this, K = H.K, p = [0, 0, 0], n = [0, 0, 0]; this.list.forEach((h, j) => { const seen = h.done ? 1 : 0; H.seen[j] = seen; if (seen) h.c.forEach(([s, w, up], k) => { const a = clamp(s / L * (NS - 1), 0, NS - 1.001), b = clamp(w / W * (NW - 1), 0, NW - 1.001), i = Math.floor(a), m = Math.floor(b), u = a - i, v = b - m, q = i * NW + m; for (let c = 0; c < 3; c++) { const f = (A, o) => A[o * 3 + c]; p[c] = (f(out, q) * (1 - v) + f(out, q + 1) * v) * (1 - u) + (f(out, q + NW) * (1 - v) + f(out, q + NW + 1) * v) * u; n[c] = (f(on, q) * (1 - v) + f(on, q + 1) * v) * (1 - u) + (f(on, q + NW) * (1 - v) + f(on, q + NW + 1) * v) * u; } const t = this.take[q] * 0.9 + 0.00006; H.now.set([p[0] - n[0] * (t + up), p[1] - n[1] * (t + up), p[2] - n[2] * (t + up), 0], (j * K + k) * 4); }); H.put(j, null); });
    this.draw.update(this.mesh, this.S.C.eyes.eyes, this.S.look.lighting.keyDirection, [0, 0]);
  }
  dispose() { const D = this.T.skin.dents; D[4].off(); D[5].off(); this.mesh.removeFromParent(); for (const m of [this.cloth, this.back]) { m.geometry.dispose(); m.material.dispose(); } this.print.dispose(); this.draw?.dispose(); this.hairs?.dispose(); }
}
