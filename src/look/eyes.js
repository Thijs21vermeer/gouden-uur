import { veil, SHADED } from './veil.js';
import * as THREE from 'three';
import { Pass, makeRT } from './util.js';

/*
 * Eyes. One mesh per eye: a globe with a real corneal bulge. The view ray is refracted at the cornea and
 * followed to the iris plane inside, so the iris sits visibly deeper than the surface. Lids are known to the
 * shader as two curves that follow every blink and smile: they give the shadow under the upper lid and the
 * wet line along the lower one.
 */

const IRIS = /* glsl */`
in vec2 vUv; out vec4 o; uniform vec3 uA, uB, uC, uD; uniform float uSeed;
float h1(float n){ return fract(sin(n*91.345+uSeed)*47453.5453); }
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453); }
float vn(vec2 p,float py){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float a=mod(i.y,py),b=mod(i.y+1.,py);
  return mix(mix(h2(vec2(i.x,a)),h2(vec2(i.x+1.,a)),f.x),mix(h2(vec2(i.x,b)),h2(vec2(i.x+1.,b)),f.x),f.y); }
float fib(float r,float a,float n,float w){ return vn(vec2(r*w+3.,a*n+.10*sin(r*7.+a*40.)),n); }
void main(){ vec2 p=vUv*2.-1.; float r=length(p), a=atan(p.y,p.x)/6.2831853+.5;
  float w=a+.0016*sin(r*17.+vn(vec2(1.,a*17.),17.)*9.);
  float f1=fib(r,w,230.,2.2), f2=fib(r,w,120.,1.6), f3=fib(r,w,470.,3.4), f4=fib(r,w,38.,1.3);
  float ridge=pow(1.-abs(2.*f1-1.),2.2)*.5+pow(1.-abs(2.*f2-1.),2.)*.42+f3*.26;
  float col=.47+.035*sin(a*62.8318+2.*f4*6.)+.05*(f4-.5);                       // the collarette, never round
  float inner=1.-smoothstep(col-.03,col+.07,r);
  float crypt=smoothstep(.62,.9,vn(vec2(r*7.,a*22.),22.))*smoothstep(.45,.6,r)*(1.-smoothstep(.8,.95,r));
  float furrow=smoothstep(.04,.0,abs(r-.74-.012*sin(a*25.13)))*.18+smoothstep(.03,.0,abs(r-.84-.01*sin(a*18.85+1.)))*.14;
  vec3 c=mix(uB,uA,clamp(ridge*.86+.12,0.,1.));
  c=mix(c,uC*(.65+.6*ridge),inner*(.72+.28*f4)*.85);
  c=mix(c,uC*.9,.16*smoothstep(.55,.85,f4)*(1.-smoothstep(.6,.9,r)));             // flecks of the warm colour outwards
  c*=1.-.62*crypt; c*=1.-furrow; c*=.80+.36*ridge; c*=.84+.32*vn(vec2(r*2.6,a*9.),9.);
  c=mix(c,uD,.92*smoothstep(.66,.95,r+.05*(f4-.5)+.02*(f2-.5)));                               // dark limbal ring
  o=vec4(sqrt(max(c,0.)), ridge*.7-crypt*.5+.2-inner*.1); }`;

const SCLERA = /* glsl */`
in vec2 vUv; out vec4 o; uniform float uSeed;
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }
float fb(vec2 p){ return vn(p)*.5+vn(p*2.1+3.)*.27+vn(p*4.3+7.)*.15+vn(p*8.9+1.)*.08; }
void main(){ vec2 p=vUv*2.-1.; float r=length(p), a=atan(p.y,p.x);
  float v=0.;
  for(int k=0;k<3;k++){ float s=float(k); vec2 q=vec2(a*(2.6+s*2.2)+s*4.,r*(1.4+s*.8)); q+=(vec2(fb(q*1.7+s),fb(q*1.7+9.+s))-.5)*1.9;
    float n=abs(fb(q*1.6)-.5); v+=(1.-smoothstep(.0,.016-.004*s,n))*(.75-.2*s); }
  v*=smoothstep(.5,.95,r)*(.35+.9*fb(p*2.+5.));                                    // vessels stay away from the iris
  o=vec4(clamp(v,0.,1.), fb(p*5.), fb(p*26.), 1.); }`;

/*
 * Lids slide over the globe. A blink stored as a face shape moves every point along a straight line, halfway that line
 * runs through the eyeball. Whatever lies outside the eye at rest is kept outside it, corneal bulge included.
 */
export const LID = { uEyeC: { value: [new THREE.Vector3(0, -9, 0), new THREE.Vector3(0, -9, 0)] }, uEyeG: { value: [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, 1)] }, uEyeR: { value: 0.012 } };
export function lidShader(s) {
  Object.assign(s.uniforms, LID);
  s.vertexShader = s.vertexShader.replace('void main() {', `uniform vec3 uEyeC[ 2 ]; uniform vec3 uEyeG[ 2 ]; uniform float uEyeR;
vec3 overEye( vec3 rest, vec3 p ) {
	for ( int i = 0; i < 2; i ++ ) {
		vec3 d = p - uEyeC[ i ]; float l = length( d ), l0 = distance( rest, uEyeC[ i ] );
		if ( l > uEyeR * 1.25 || l0 < uEyeR * 0.985 || l0 > uEyeR * 1.5 || d.z < 0.0 ) continue;
		vec3 n = d / l; float c = dot( n, uEyeG[ i ] ), q = 0.19554 * ( c * c - 1.0 ) + 0.42903, k = c > 0.8 && q > 0.0 ? 0.4422 * c + sqrt( q ) : 0.0;
		float need = uEyeR * max( 1.0, k ) + clamp( l0 - uEyeR, 0.0001, 0.0005 ); if ( l < need ) p = uEyeC[ i ] + n * need;
	}
	return p;
}
void main() {`).replace('#include <morphtarget_vertex>', '#include <morphtarget_vertex>\n\ttransformed = overEye( position, transformed );');
}

const N = 9;
/** Globe with corneal bulge, looking along +Z, unit radius. */
function eyeGeometry() {
  const prof = [], rL = 0.492, zL = Math.sqrt(1 - rL * rL), Rc = 0.655, c = zL - Math.sqrt(Rc * Rc - rL * rL) + 0.004, rows = 72, seg = 72;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows, th = t < 0.55 ? t / 0.55 * 0.62 : 0.62 + (t - 0.55) / 0.45 * (2.2 - 0.62);
    const dz = Math.cos(th), dr = Math.sin(th);
    const b = c * dz, k = b + Math.sqrt(b * b - c * c + Rc * Rc);              // distance to the corneal sphere along this ray
    const d = k - 1, s = 0.012, rad = 1 + (d > s ? d : d < -s ? 0 : (d + s) * (d + s) / (4 * s));
    prof.push([dr * rad, dz * rad]);
  }
  const pos = [], nor = [], idx = [];
  for (let i = 0; i <= rows; i++) {
    const a = prof[Math.max(0, i - 1)], b = prof[Math.min(rows, i + 1)]; let nr = -(b[1] - a[1]), nz = b[0] - a[0]; const l = Math.hypot(nr, nz) || 1; nr /= l; nz /= l; if (i === 0) { nr = 0; nz = 1; }
    for (let j = 0; j <= seg; j++) { const p = j / seg * Math.PI * 2, C = Math.cos(p), S = Math.sin(p); pos.push(prof[i][0] * C, prof[i][0] * S, prof[i][1]); nor.push(nr * C, nr * S, nz); }
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); return g;
}

function eyeMaterial(U) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.17, ior: 1.376 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vP; varying vec3 vCam; varying mat3 vToView;\nvoid main() {')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
	vP = position; vCam = ( inverse( modelMatrix ) * vec4( cameraPosition, 1.0 ) ).xyz; mat3 mv = mat3( modelViewMatrix ); vToView = mat3( normalize( mv[0] ), normalize( mv[1] ), normalize( mv[2] ) );`);
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', /* glsl */`
varying vec3 vP; varying vec3 vCam; varying mat3 vToView;
uniform sampler2D tIris, tSclera; uniform float uPupil, uRedness; uniform vec3 uUpper[ ${N} ]; uniform vec3 uLower[ ${N} ];
uniform vec4 uPanelC; uniform vec3 uPanelU, uPanelV; uniform vec4 uFill; uniform vec3 uKeyEye; uniform float uSide;
// signed angle-like distance from the lid edge: positive inside the opening
float lidDist( vec3 d, vec3 L[ ${N} ], float s ) {
	float best = 9.0, sg = 1.0;
	for ( int i = 0; i < ${N - 1}; i ++ ) { vec3 a = L[ i ], b = L[ i + 1 ], ab = b - a; float t = clamp( dot( d - a, ab ) / dot( ab, ab ), 0.0, 1.0 ); vec3 q = a + ab * t; float l = distance( d, q ); if ( l < best ) { best = l; sg = ( q.y - d.y ) * s > 0.0 ? 1.0 : - 1.0; } }
	return best * sg;
}
float panel( vec3 o, vec3 r, vec3 c, vec3 u, vec3 v, float soft ) {
	vec3 n = cross( u, v ); float den = dot( r, n ); float t = dot( c - o, n ) / den; if ( t < 0.0 ) return 0.0;
	vec3 h = o + r * t - c; vec2 q = abs( vec2( dot( h, u ) / dot( u, u ), dot( h, v ) / dot( v, v ) ) );
	q = max( q - 0.82, 0.0 ) / 0.18; return 1.0 - smoothstep( 1.0 - soft, 1.0, length( q ) );
}
void main() {`)
      .replace('#include <map_fragment>', /* glsl */`
	vec3 P = vP, V = normalize( vCam - vP ), Ng = normalize( vP );
	const float rI = 0.492, zI = 0.862;
	vec3 Nc = Ng;
	{ float rr = length( P.xy ); if ( rr < 0.53 && P.z > 0.0 ) { vec3 cn = normalize( P - vec3( 0.0, 0.0, 0.443 ) ); Nc = normalize( mix( cn, Ng, smoothstep( 0.44, 0.53, rr ) ) ); } }
	vec3 T = refract( - V, Nc, 1.0 / 1.376 );
	float t = ( zI - P.z ) / min( T.z, - 0.02 );
	vec3 Q = P + T * max( t, 0.0 ); vec2 iq = Q.xy / rI; float ir = length( iq );
	float inFront = step( zI, P.z ) ;
	vec4 sc = texture2D( tSclera, P.xy * 0.5 + 0.5 );
	float side = P.x * uSide;                                                 // +1 towards the nose
	vec3 sclera = vec3( 0.80, 0.752, 0.715 ) * ( 0.94 + 0.10 * sc.g );
	sclera = mix( sclera, vec3( 0.72, 0.30, 0.24 ), sc.r * 0.42 * uRedness );
	sclera = mix( sclera, vec3( 0.80, 0.50, 0.43 ), smoothstep( 0.50, 1.0, abs( P.x ) ) * 0.26 + smoothstep( 0.55, 0.95, side ) * 0.25 );
	sclera *= mix( vec3( 0.52, 0.56, 0.60 ), vec3( 1.0 ), smoothstep( 0.475, 0.63, length( P.xy ) ) );      // darkening around the iris edge
	float edge = 0.10 * ( sc.b - 0.5 );
	float isIris = inFront * ( 1.0 - smoothstep( 0.89, 1.085, ir + edge * 0.5 ) );
	// pupil opens by sliding the fibres outwards
	float rp = uPupil, rho = ir < rp ? ir / rp * 0.30 : 0.30 + ( ir - rp ) / ( 1.0 - rp ) * 0.70;
	vec2 iuv = iq / max( ir, 1e-4 ) * rho * 0.5 + 0.5;
	vec4 ti = texture2D( tIris, iuv ); vec3 iris = ti.rgb * ti.rgb;
	float pupil = smoothstep( rp + 0.035, rp - 0.02, ir + ( ti.a - 0.4 ) * 0.035 );
	iris *= mix( 1.0, 0.45, smoothstep( rp + 0.16, rp, ir ) );
	iris = mix( iris, vec3( 0.0035, 0.003, 0.003 ), pupil );
	// light entering the cornea gathers on the far side of the iris
	vec2 kd = normalize( uKeyEye.xy + 1e-4 ); float caustic = 0.62 + 0.95 * smoothstep( - 0.9, 0.95, dot( iq, - kd ) ) * saturate( uKeyEye.z + 0.25 );
	iris *= caustic;
	diffuseColor.rgb = mix( sclera, iris, isIris );
	vec3 dirP = normalize( P );
	float up = lidDist( dirP, uUpper, 1.0 ), lo = lidDist( dirP, uLower, - 1.0 );
	float lidAo = mix( 0.10, 1.0, smoothstep( - 0.02, 0.44, up ) ) * mix( 0.42, 1.0, smoothstep( - 0.03, 0.20, lo ) );
	vec3 lidTint = pow( vec3( lidAo ), vec3( 0.82, 1.08, 1.16 ) );`)
      .replace('#include <normal_fragment_maps>', /* glsl */`
	{
		vec3 nI = normalize( vec3( - iq * 0.30, 1.0 ) + 0.9 * vec3( texture2D( tIris, iuv + vec2( 0.004, 0.0 ) ).a - ti.a, texture2D( tIris, iuv + vec2( 0.0, 0.004 ) ).a - ti.a, 0.0 ) * - 1.0 );
		vec3 nS = normalize( Ng + 0.05 * ( vec3( sc.b, sc.g, 0.5 ) - 0.5 ) );
		normal = normalize( vToView * mix( nS, nI, isIris ) );
	}`)
      .replace('#include <clearcoat_normal_fragment_begin>', /* glsl */`
	vec3 clearcoatNormal;
	{
		vec3 w = Nc + 0.012 * ( vec3( sc.g, sc.b, 0.5 ) - 0.5 ) * ( 1.0 - isIris );
				clearcoatNormal = normalize( vToView * normalize( w ) );
	}`)
      .replace('#include <lights_physical_fragment>', `roughnessFactor = mix( 0.42, 0.75, isIris );
	#include <lights_physical_fragment>
	material.specularColor *= ( 1.0 - isIris ) * 0.6;`)
      .replace('#include <aomap_fragment>', /* glsl */`
	{
		// sclera scatters light: soften its terminator
		vec3 soft = diffuseColor.rgb * ( reflectedLight.indirectDiffuse / max( diffuseColor.rgb, vec3( 1e-3 ) ) );
		reflectedLight.directDiffuse *= lidTint; reflectedLight.indirectDiffuse *= lidTint;
		reflectedLight.directSpecular *= lidAo; reflectedLight.indirectSpecular *= lidAo;
		clearcoatSpecularIndirect *= mix( 0.10, 1.0, smoothstep( 0.02, 0.30, up ) ) * mix( 0.45, 1.0, smoothstep( 0.0, 0.07, lo ) );
		vec3 R = reflect( - V, normalize( transpose( vToView ) * clearcoatNormal ) );
		float vis = smoothstep( 0.0, 0.07, up ) * smoothstep( 0.02, 0.09, lo );
		float hl = panel( P, R, uPanelC.xyz, uPanelU, uPanelV, 0.35 ) * uPanelC.w;
		float f = smoothstep( uFill.w, 1.0, dot( R, uFill.xyz ) );
		clearcoatSpecularDirect = clearcoatSpecularDirect * 0.25 * vis + vec3( 1.0, 0.985, 0.96 ) * ( hl + f * f * 26.0 * step( uFill.w, 0.9999 ) * mix( 0.12, 1.0, smoothstep( 0.22, 0.62, up + lo ) ) ) * vis;
		// tear film piled up against the lower lid: a thin broken line of light
		float men = smoothstep( 0.030, 0.0, abs( lo - 0.030 ) ) * ( 0.45 + 0.55 * sc.g ) * smoothstep( 0.85, 0.2, abs( P.x ) );
		clearcoatSpecularDirect += men * 0.20 * ( clearcoatSpecularIndirect * 6.0 + saturate( uKeyEye.z ) * 0.8 );
	}`);
    veil(s, SHADED, 'uVeilSkin');   // the same shade as the skin beside it: behind a thin fringe her eyes stay eyes
  };
  m.customProgramCacheKey = () => 'look-eye';
  return m;
}

export class EyeSystem {
  /**
   * @param nodes  { L, R } bones/nodes whose origin is the eyeball centre and that look along +Z
   * @param radius eyeball radius in metres
   */
  constructor({ renderer, nodes, radius, iris = {}, skin }) {
    this.radius = radius; this.skin = skin; this.pupil = 0.36; this.eyes = [];
    const col = { a: [0.212, 0.280, 0.288], b: [0.052, 0.081, 0.092], c: [0.28, 0.195, 0.100], d: [0.013, 0.020, 0.027], ...iris };
    const v = a => new THREE.Vector3(...a);
    const mip = { type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 };
    const pI = new Pass(IRIS, { uA: v(col.a), uB: v(col.b), uC: v(col.c), uD: v(col.d), uSeed: 1.3 }), pS = new Pass(SCLERA, { uSeed: 4.1 });
    const geo = eyeGeometry(), dir = [];
    /** Other eyes for another client: paint({ a: ridge colour, b: colour between, c: warm ring, d: dark rim }), linear RGB. */
    this.paint = c => this.irises?.forEach(f => f({ ...col, ...c }));
    for (const k of ['L', 'R']) {
      const node = nodes[k]; if (!node) continue;
      const iTex = makeRT(1024, 1024, mip), sTex = makeRT(1024, 1024, mip);
      pI.render(renderer, iTex, { uSeed: k === 'L' ? 1.3 : 6.7 }); (this.irises ??= []).push(c => pI.render(renderer, iTex, { uSeed: k === 'L' ? 1.3 : 6.7, uA: v(c.a), uB: v(c.b), uC: v(c.c), uD: v(c.d) })); pS.render(renderer, sTex, { uSeed: k === 'L' ? 4.1 : 9.2 });
      const arr = s => Array.from({ length: N }, (_, i) => new THREE.Vector3((i / (N - 1) - 0.5) * 1.6, s * 0.4, 0.7));
      const U = {
        tIris: { value: iTex.texture }, tSclera: { value: sTex.texture }, uPupil: { value: this.pupil }, uRedness: { value: 1 }, uUpper: { value: arr(1) }, uLower: { value: arr(-1) },
        uPanelC: { value: new THREE.Vector4(0, 0, 1, 0) }, uPanelU: { value: new THREE.Vector3(1, 0, 0) }, uPanelV: { value: new THREE.Vector3(0, 1, 0) }, uFill: { value: new THREE.Vector4(0, 0, 1, 1) },
        uKeyEye: { value: new THREE.Vector3(0, 0, 1) }, uSide: { value: k === 'L' ? -1 : 1 }
      };
      const mesh = new THREE.Mesh(geo, eyeMaterial(U)); mesh.scale.setScalar(radius); mesh.name = 'look_eye_' + k; mesh.receiveShadow = true; mesh.castShadow = false;
      node.add(mesh);
      const e = { k, node, mesh, U, lids: null }; this.eyes.push(e);
      mesh.onBeforeRender = (r, s, cam) => this.aim(e, cam);
    }
    pI.dispose(); pS.dispose(); renderer.setRenderTarget(null);
  }

  /** Lid edges from the skin mesh: per column across the eye, the lowest vertex above and the highest below. */
  findLids(skin, headInv) {
    const g = skin.geometry, p = g.attributes.position, bm = skin.isSkinnedMesh ? skin.bindMatrix : new THREE.Matrix4(), v = new THREE.Vector3(), R = this.radius;
    const dict = skin.morphTargetDictionary || {}, morphs = g.morphAttributes.position || [];
    for (const e of this.eyes) {
      const c = new THREE.Vector3().setFromMatrixPosition(e.node.matrixWorld), cand = [];
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(bm).sub(c); const l = v.length();
        if (l < R * 0.97 || l > R * 1.32 || v.z < R * 0.3) continue; cand.push({ i, d: v.clone().divideScalar(l), l: l / R });
      }
      if (cand.length < 12) continue;
      // corners of the eye: where the blink stops moving things is hard to read, so use columns of the opening itself
      const cols = [];
      for (let k = -14; k <= 14; k++) {
        const x = k / 14 * 0.98, near = cand.filter(q => Math.abs(q.d.x - x) < 0.055); if (near.length < 2) continue;
        near.sort((a, b) => a.d.y - b.d.y); let best = null;
        for (let j = 0; j + 1 < near.length; j++) { const gap = near[j + 1].d.y - near[j].d.y, mid = (near[j + 1].d.y + near[j].d.y) / 2; if (Math.abs(mid) < 0.5 && (!best || gap > best.gap)) best = { gap, lo: near[j], up: near[j + 1], x }; }
        if (best && best.gap > 0.12) cols.push(best);
      }
      if (cols.length < 5) continue;
      cols.sort((a, b) => a.x - b.x);
      const pick = (s) => Array.from({ length: N }, (_, i) => cols[Math.round(i / (N - 1) * (cols.length - 1))][s].i);
      const up = pick('up'), lo = pick('lo');
      const act = Object.keys(dict).filter(n => /eye|cheekSquint|brow/i.test(n)).map(n => dict[n]).filter(k => morphs[k]);
      const read = i => ({ base: new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(bm).sub(c), d: act.map(k => new THREE.Vector3().fromBufferAttribute(morphs[k], i)) });
      e.lids = { up: up.map(read), lo: lo.map(read), act }; e.openX = [cols[0].x, cols.at(-1).x];
    }
  }

  /** Lid curves in the turning eye's own space. */
  updateLids(influences) {
    const v = this._v ??= new THREE.Vector3(), q = this._q ??= new THREE.Quaternion();
    this.eyes.forEach((e, i) => { const u = e.node.userData; if (u.centre) LID.uEyeC.value[i].copy(u.centre); LID.uEyeG.value[i].set(0, 0, 1); if (u.gaze) LID.uEyeG.value[i].applyQuaternion(u.gaze); }); LID.uEyeR.value = this.radius;
    for (const e of this.eyes) {
      e.U.uPupil.value = this.pupil; if (!e.lids) continue;
      q.copy(e.node.userData.gaze || e.node.quaternion).invert();
      for (const [s, u] of [['up', e.U.uUpper], ['lo', e.U.uLower]]) e.lids[s].forEach((L, i) => {
        v.copy(L.base); for (let k = 0; k < e.lids.act.length; k++) { const w = influences[e.lids.act[k]]; if (w) v.addScaledVector(L.d[k], w); }
        u.value[i].copy(v).applyQuaternion(q).normalize();
      });
    }
  }

  setLight(keyDir, panel) { this.keyDir = keyDir; this.panel = panel; }

  /** Per view: put the light panel into eye space and make sure something always glints on the cornea. */
  aim(e, cam) {
    const inv = (this._m ??= new THREE.Matrix4()).copy(e.mesh.matrixWorld).invert(), t = this._t ??= new THREE.Vector3(), V = this._V ??= new THREE.Vector3(), H = this._H ??= new THREE.Vector3();
    const U = e.U, P = this.panel; if (!P) return;
    t.copy(P.centre).applyMatrix4(inv); U.uPanelC.value.set(t.x, t.y, t.z, P.strength);
    U.uPanelU.value.copy(P.u).transformDirection(inv).multiplyScalar(P.u.length() / this.radius); U.uPanelV.value.copy(P.v).transformDirection(inv).multiplyScalar(P.v.length() / this.radius);
    U.uKeyEye.value.copy(this.keyDir).transformDirection(inv);
    V.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(inv).normalize();
    t.normalize(); H.copy(V).add(t).normalize();
    const off = Math.acos(Math.min(1, H.z)), seen = V.z > 0.05;
    // highlight of the real light falls outside the cornea: let a softer room light take over
    const w = seen ? THREE.MathUtils.smoothstep(off, 0.40, 0.62) : 0;
    const G = this._G ??= new THREE.Vector3(); G.set(0.0, 0.24, 1).normalize(); G.lerp(V, 0.18).normalize();
    const F = G.multiplyScalar(2 * V.dot(G)).sub(V).normalize();
    U.uFill.value.set(F.x, F.y, F.z, w > 0.01 ? 0.985 + 0.014 * (1 - w) : 1);
    e.mesh.material.uniformsNeedUpdate = true;
  }
}
