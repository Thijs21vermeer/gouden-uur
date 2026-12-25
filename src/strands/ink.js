import * as THREE from 'three';
import { veil, FADED } from '../look/veil.js';
import { GROUND } from './ground.js';

/*
 * Pigment in her skin: every microbladed stroke is a line of its own, a tenth of a millimetre wide, that hangs on the triangles
 * of her face and moves along with it. It takes light from the skin under it (multiplied), so pores, shine and shadow stay hers.
 * The strokes are hers from then on: they are kept in S.snapshot() and stay when the treatment closes.
 *
 *   S.ink.add({ p: [x0, y0, x1, y1, ...KP points on the resting face], w: [KP widths 0..1], half (m), dens, fresh 0..1, seed, blur, pig, side, tint: [r, g, b] })
 */
export const KP = 12;
const COLS = 16, ROW = 2 + KP * 3, KEEP = 9 + KP * 3;

/** Lines on the skin, drawn as ribbons that are never thinner than a pixel, only paler. `light`: chalk on the skin instead of pigment in it. */
export class Ribbons {
  constructor(S, { max = 256, light = false, order = 3.2, name = 'ink' } = {}) {
    this.S = S; this.max = max; const rows = Math.ceil(max / COLS); this.data = new Float32Array(ROW * COLS * rows * 4); this.tex = new THREE.DataTexture(this.data, ROW * COLS, rows, THREE.RGBAFormat, THREE.FloatType); this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter; this.tex.generateMipmaps = false; this.tex.needsUpdate = true;
    const U = this.U = { ...S.ground.U, tInk: { value: this.tex }, uView: { value: new THREE.Vector2(1, 1) }, uShow: { value: 1 } }, p = [], I = []; for (let k = 0; k < KP; k++) { p.push(-1, k, 0, 1, k, 0); if (k + 1 < KP) I.push(k * 2, k * 2 + 3, k * 2 + 1, k * 2, k * 2 + 2, k * 2 + 3); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(I); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e3); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, uniforms: {}, blending: THREE.CustomBlending, blendSrc: light ? THREE.SrcAlphaFactor : THREE.DstColorFactor, blendDst: light ? THREE.OneMinusSrcAlphaFactor : THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: `#define K ${KP}
uniform highp sampler2D tInk; uniform vec2 uView; varying vec4 vI, vT; varying vec3 vS;
${GROUND}
vec4 cell( int i ) { return texelFetch( tInk, ivec2( ( gl_InstanceID % ${COLS} ) * ${ROW} + i, gl_InstanceID / ${COLS} ), 0 ); }
vec3 spot( int k ) { k = clamp( k, 0, K - 1 ); vec4 a = cell( 2 + k * 3 ), b = cell( 3 + k * 3 ); vec3 w = vec3( b.xy, 1.0 - b.x - b.y ), n = normalize( skinAt( tShapeN, a.x ) * w.x + skinAt( tShapeN, a.y ) * w.y + skinAt( tShapeN, a.z ) * w.z ); return skinAt( tShapeP, a.x ) * w.x + skinAt( tShapeP, a.y ) * w.y + skinAt( tShapeP, a.z ) * w.z + pushed( cell( 4 + k * 3 ).xyz, n ); }
void main() {
	int ring = int( position.y + 0.5 ); vec4 c1 = cell( 1 ); vec3 transformed = spot( ring ), way = spot( ring + 1 ) - spot( ring - 1 );
	vec4 mv = modelViewMatrix * vec4( transformed, 1.0 ); vec3 run3 = normalize( mat3( modelViewMatrix ) * way + vec3( 1e-9 ) ); gl_Position = projectionMatrix * mv; vec4 ahead = projectionMatrix * ( mv + vec4( run3 * 0.0005, 0.0 ) );
	vec2 run = ( ahead.xy / ahead.w - gl_Position.xy / gl_Position.w ) * uView; run /= max( length( run ), 1e-5 ); float px = projectionMatrix[ 1 ][ 1 ] * uView.y * 0.5 / - mv.z, real = c1.x * cell( 2 + ring * 3 ).w * px, wide = max( real * ( 2.6 + 2.0 * c1.w ), 0.7 ) + 0.8;
	vec4 near = projectionMatrix * ( mv + vec4( 0.0, 0.0, 0.00036, 0.0 ) ); gl_Position.z = near.z / near.w * gl_Position.w; gl_Position.xy += vec2( - run.y, run.x ) * position.x * wide * 2.0 / uView * gl_Position.w;
	vT = cell( 0 ); vI = vec4( position.x * wide, real, position.y / float( K - 1 ) * c1.z, c1.w ); vS = vec3( c1.y, px, 0.0 ); if ( vT.a <= 0.001 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
	#include <fog_vertex>
}`,
      fragmentShader: `varying vec4 vI, vT; varying vec3 vS; uniform float uShow;
float h1( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float vn( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h1( i ), h1( i + vec2( 1, 0 ) ), f.x ), mix( h1( i + vec2( 0, 1 ) ), h1( i + 1.0 ), f.x ), f.y ); }
void main() {
	vec3 outgoingLight = vec3( 0.0 ); vec4 diffuseColor = vec4( 1.0 ); float d = abs( vI.x ), w = vI.y, soft = 0.55 + w * ( 0.28 + 1.1 * vI.w );
	float core = smoothstep( max( w, 0.5 ) + soft, max( w, 0.5 ) - soft, d ) * min( 1.0, w * 2.0 );
	${light ? 'float grain = mix( 0.55, 1.0, smoothstep( 0.25, 0.65, vn( vec2( vI.z * 9000.0, vI.x / vS.y * 14000.0 ) + vS.x * 17.0 ) ) ); diffuseColor.a = core * grain * vT.a * uShow;'
      : `// the needles leave a row of tiny points, so no stroke takes the pigment evenly; a little of it spreads in the skin beside the line
	float near = smoothstep( 1.0, 2.5, w ), a1 = vn( vec2( vI.z * 5200.0 + vS.x * 31.0, 0.5 ) ), a2 = vn( vec2( vI.z * 14000.0, vI.x / vS.y * 15000.0 ) + vS.x * 13.0 ), hr = max( w * ( 2.1 + 1.6 * vI.w ), 0.6 );
	float grain = mix( 0.90, 0.80 + 0.20 * a1 + 0.10 * a2, near ), halo = exp( - d * d / ( hr * hr * 0.40 ) ) * min( 1.0, w * 3.5 ) * ( 0.22 + 0.16 * vI.w ); diffuseColor.a = clamp( max( core * grain * ( 1.0 - 0.35 * vI.w ), halo ) * vT.a, 0.0, 1.0 ) * uShow;`}
	#include <opaque_fragment>
	gl_FragColor = ${light ? 'vec4( vT.rgb, diffuseColor.a )' : 'vec4( mix( vec3( 1.0 ), vT.rgb, diffuseColor.a ), 1.0 )'};
}` });
    m.onBeforeCompile = s => { Object.assign(s.uniforms, U); veil(s, FADED); }; m.customProgramCacheKey = () => 'skin-ink' + light; m.forceSinglePass = true; const v4 = new THREE.Vector4();
    this.mesh = new THREE.Mesh(g, m); this.mesh.name = name; this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.raycast = () => {}; this.mesh.onBeforeRender = r => { r.getCurrentViewport(v4); U.uView.value.set(v4.z, v4.w); m.uniformsNeedUpdate = true; }; this.o = { t: 0, b: [0, 0, 0], p: [0, 0, 0], n: [0, 0, 1] };
  }
  /** Writes line i. s as above; alpha: how strong. */
  put(i, s, alpha) {
    const D = this.data, P = this.S.patch, o = this.o; let e = ((i / COLS | 0) * COLS + i % COLS) * ROW * 4, l = 0; for (let k = 1; k < KP; k++) l += Math.hypot(s.p[k * 2] - s.p[k * 2 - 2], s.p[k * 2 + 1] - s.p[k * 2 - 1]);
    D[e] = s.tint[0]; D[e + 1] = s.tint[1]; D[e + 2] = s.tint[2]; D[e + 3] = alpha; D[e + 4] = s.half; D[e + 5] = s.seed; D[e + 6] = l; D[e + 7] = s.blur || 0; e += 8;
    for (let k = 0; k < KP; k++, e += 12) { if (!P.land(s.p[k * 2], s.p[k * 2 + 1], o)) { if (!k) { D[e - 8 + 3] = 0; break; } for (let q = 0; q < 12; q++) D[e + q] = D[e - 12 + q]; continue; } const t = o.t * 3; D[e] = P.ids[P.tri[t]]; D[e + 1] = P.ids[P.tri[t + 1]]; D[e + 2] = P.ids[P.tri[t + 2]]; D[e + 3] = s.w[k]; D[e + 4] = o.b[0]; D[e + 5] = o.b[1]; D[e + 8] = o.p[0]; D[e + 9] = o.p[1]; D[e + 10] = o.p[2]; }
    this.tex.needsUpdate = true;
  }
  strength(i, a) { this.data[((i / COLS | 0) * COLS + i % COLS) * ROW * 4 + 3] = a; this.tex.needsUpdate = true; }
  set count(n) { this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.tex.dispose(); }
}

export class Ink {
  constructor(S) { this.S = S; this.list = []; this.draw = new Ribbons(S, { max: 480, name: 'brow_ink' }); this.draw.count = 0; S.drawB.group.add(this.draw.mesh); }
  get full() { return this.list.length >= this.draw.max; }
  /** Fresh pigment is a little darker than what stays. */
  alpha(s) { return Math.min(1, s.dens * (0.86 + 0.14 * s.fresh)); }
  add(s) { if (this.full) return -1; this.list.push(s); this.draw.count = this.list.length; this.put(this.list.length - 1); return this.list.length - 1; }
  put(i) { this.draw.put(i, this.list[i], this.alpha(this.list[i])); }
  pop() { this.list.pop(); this.draw.count = this.list.length; }
  save() { if (!this.list.length) return null; const o = new Float32Array(this.list.length * KEEP); this.list.forEach((s, i) => o.set([...s.tint, s.half, s.dens, s.fresh, s.seed, s.blur, s.pig, ...s.p, ...s.w], i * KEEP)); return o; }
  load(d) {
    this.list = []; for (let e = 0; d && e + KEEP <= d.length; e += KEEP) this.list.push({ tint: [d[e], d[e + 1], d[e + 2]], half: d[e + 3], dens: d[e + 4], fresh: d[e + 5], seed: d[e + 6], blur: d[e + 7], pig: Math.round(d[e + 8]), side: d[e + 9] >= 0 ? 0 : 1, p: Array.from(d.subarray ? d.subarray(e + 9, e + 9 + KP * 2) : d.slice(e + 9, e + 9 + KP * 2)), w: Array.from(d.slice(e + 9 + KP * 2, e + KEEP)) });
    this.draw.count = this.list.length; this.list.forEach((_, i) => this.put(i));
  }
  dispose() { this.draw.dispose(); this.list = []; }
}
