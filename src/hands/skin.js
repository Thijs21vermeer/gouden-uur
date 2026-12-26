import * as THREE from 'three';
import { Pass, makeRT } from '../look/util.js';
import { AANRAAK } from '../tel/telefoon.js';

/*
 * Skin of the hands. The same idea as src/look/skin.js: light is drawn into the hand's own texture space once per picture and
 * spread there with the diffusion of real skin (red wanders millimetres, blue hardly at all), after that every view adds the
 * sharp part, two layers of shine and the fine relief. What the face does with a measured table (light kept away by other
 * parts) is worked out here from the bones, because fingers move: `HAND_AO` knows seventeen capsules and the cushion.
 */
export const SKIN_LAYER = 27;
export const CAPS = 20;

/** How much light the fingers, the palm and what lies under the hand take away. Also used on the cushion and on tools. */
export const HAND_AO = /* glsl */`
uniform vec4 uCapA[ ${CAPS} ]; uniform vec3 uCapB[ ${CAPS} ]; uniform int uCaps; uniform vec4 uFloor; uniform vec3 uFloorCol;
float handAo( vec3 p, vec3 n ) {
	float o = 1.0;
	for ( int i = 0; i < ${CAPS}; i ++ ) { if ( i >= uCaps ) break;
		vec3 a = uCapA[ i ].xyz, ba = uCapB[ i ] - a, pa = p - a; float r = uCapA[ i ].w, h = clamp( dot( pa, ba ) / dot( ba, ba ), 0.0, 1.0 ); vec3 d = pa - h * ba; float l = max( length( d ), r * 1.001 );
		float c = dot( - d, n ) / l, s = r / l; if ( c <= - s ) continue;
		// a ball seen from here, cut off softly by the horizon
		float k = c > s ? c * s * s : pow( max( ( c + s ) * 0.5, 0.0 ), 2.0 ) * s; o *= 1.0 - min( k * 1.12, 0.92 );
	} return o; }
float floorAo( vec3 p, vec3 n ) { float h = max( dot( uFloor.xyz, p ) + uFloor.w, 0.0 ); return 1.0 - 0.5 * ( 1.0 - dot( n, uFloor.xyz ) ) * exp( - h * 26.0 ); }
`;

const RELIEF = /* glsl */`in vec2 vUv; out vec4 o; uniform vec2 uT;
vec2 h2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
vec3 cell(vec2 uv,float n){ vec2 p=uv*n,i=floor(p),f=p-i; vec3 r=vec3(9.,9.,0.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),k=mod(i+g,n),c=h2(k)*.9+.05; float d=length(g+c-f); if(d<r.x){ r.y=r.x; r.x=d; r.z=h2(k+17.).x; } else r.y=min(r.y,d); } return r; }
float vn(vec2 uv,float n){ vec2 p=uv*n,i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  #define H(a) h2(mod(i+a,n)).x
  return mix(mix(H(vec2(0)),H(vec2(1,0)),f.x),mix(H(vec2(0,1)),H(vec2(1)),f.x),f.y); }
float height(vec2 uv){ vec2 w=uv+.010*vec2(vn(uv,18.)-.5,vn(uv+.37,18.)-.5); vec3 a=cell(w,34.), b=cell(w+.31,71.); return smoothstep(.0,.30,a.y-a.x)*.5+smoothstep(.0,.35,b.y-b.x)*.28+(a.z-.5)*.22+(vn(uv,128.)-.5)*.35+(vn(uv,60.)-.5)*.3; }
void main(){ vec2 t=uT; float c=height(vUv), dx=height(vUv+vec2(t.x,0.))-height(vUv-vec2(t.x,0.)), dy=height(vUv+vec2(0.,t.y))-height(vUv-vec2(0.,t.y)); o=vec4(clamp(vec2(dx,dy)*1.6*.5+.5,0.,1.),clamp(c*.7+.1,0.,1.),vn(vUv,23.)*.5+vn(vUv,90.)*.5); }`;

const BLUR = /* glsl */`in vec2 vUv; out vec4 o; uniform sampler2D tE,tM; uniform vec2 uStep; uniform float uFill;
void main(){ float m=texture(tM,vUv).r; const float W[4]=float[4](1.,.7261,.2780,.0561), X[4]=float[4](0.,.8,1.6,2.4);
  if(m<.02) { o=vec4(0.,0.,0.,1.); if(uFill>.5){ vec4 s=vec4(0.); float w=0.; vec2 px=1./vec2(textureSize(tE,0)); for(int r=1;r<=3&&w<.5;r++) for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 q=vUv+vec2(x,y)*float(r)*px; float c=step(.5,texture(tM,q).r); s+=texture(tE,q)*c; w+=c; } if(w>0.) o=s/w; } return; }
  vec4 s=texture(tE,vUv); float w=1.; for(int i=1;i<4;i++)for(int k=-1;k<=1;k+=2){ vec2 q=vUv+uStep*X[i]*float(k); float c=smoothstep(.3,.9,texture(tM,q).r)*W[i]; s+=texture(tE,q)*c; w+=c; } o=s/w; }`;

function patch(shader, U, uvPass, gloss) {
  Object.assign(shader.uniforms, U);
  shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying vec2 vSkinUv; varying vec3 vRest;\nvoid main() {').replace('#include <fog_vertex>', /* glsl */`#include <fog_vertex>
	vSkinUv = uv; vRest = position;
	#ifdef HAND_UVPASS
		gl_Position = vec4( uv * 2.0 - 1.0, 0.0, 1.0 );
	#endif`);
  // two lobes: a broad one from the horny layer, a tight one from sweat and oil
  const phys = THREE.ShaderChunk.lights_physical_pars_fragment.replace('float D = D_GGX( alpha, dotNH );\n\t#endif', 'float D = mix( D_GGX( pow2( min( 1.0, roughness * 1.18 ) ), dotNH ), D_GGX( pow2( roughness * 0.60 ), dotNH ), uLobe );\n\t#endif');
  // At grazing angles a soft shadow map always sees its own surface; the cosine has taken that light away by then, so the map
  // fades out there. `wrapN` and `wrapW` are the spread light by rule of thumb, for the narrow strip along the edge of the
  // flat pieces where the spread light of the texture misses its neighbour on the other piece.
  const begin = THREE.ShaderChunk.lights_fragment_begin.replace(/directLight\.color \*= \( directLight\.visible && receiveShadow( && LOOK_FACES)? \) \? (getShadow\( directionalShadowMap\[ i \][^;]*) : 1\.0;/, (m, a, get) => `{
			float lookNl = dot( nonPerturbedNormal, directLight.direction ), sh = 1.0; if ( directLight.visible && receiveShadow && lookNl > 0.02 ) sh = mix( 1.0, ${get}, smoothstep( 0.03, 0.34, lookNl ) );
			directLight.color *= sh; }`).replace(/(RE_Direct\( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight \);\s*\}\s*#pragma unroll_loop_end\s*#endif\s*#if \( NUM_RECT)/, `{ float nl = dot( nonPerturbedNormal, directLight.direction ); wrapN += directLight.color * pow2( saturate( ( nl + 0.10 ) / 1.10 ) ) * 1.06; wrapW += directLight.color * pow2( saturate( ( nl + 0.34 ) / 1.34 ) ) * 1.10; }
		$1`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <lights_fragment_begin>', begin)
    .replace('#include <lights_physical_pars_fragment>', 'uniform float uLobe;\n' + phys)
    .replace('void main() {', /* glsl */`
varying vec2 vSkinUv; varying vec3 vRest;
vec3 wrapN = vec3( 0.0 ), wrapW = vec3( 0.0 );
uniform sampler2D tNarrow, tWide, tInner, tDetail, tTint, tRelief, tWork; uniform vec3 uTone; uniform vec4 uMix, uRelief; uniform float uSpec, uWet, uDebug;
${HAND_AO}
void main() {
	vec4 skinD = texture2D( tDetail, vSkinUv ), skinT = texture2D( tTint, vSkinUv ), skinW = texture2D( tWork, vSkinUv );
	#ifndef HAND_UVPASS
		vec4 f1 = texture2D( tRelief, vSkinUv * uRelief.z ), f2 = texture2D( tRelief, vSkinUv.yx * uRelief.z * 2.87 + 0.31 ); float fine = f1.b * 0.65 + f2.b * 0.35, grain = f1.a;
	#endif`)
    .replace('#include <map_fragment>', /* glsl */`
	vec3 skinAlb; float skinPalm = skinD.a;
	{ float red = ( skinT.r - 0.5 ) * 2.857, pig = ( skinT.g - 0.5 ) * 2.857, vein = skinT.b;
		skinAlb = uTone * exp( - red * uMix.x * vec3( 0.030, 0.29, 0.205 ) - pig * uMix.y * vec3( 0.15, 0.26, 0.40 ) );
		skinAlb *= mix( vec3( 1.0 ), vec3( 0.70, 0.895, 0.975 ), vein * uMix.z );
		skinAlb *= mix( vec3( 0.80, 0.66, 0.60 ), vec3( 1.0 ), smoothstep( 0.0, 0.62, skinD.b ) );        // light that is caught in a fold comes out redder
		skinAlb = mix( skinAlb, skinAlb * mix( vec3( 1.75, 1.95, 2.05 ), vec3( 1.03, 1.03, 1.17 ), uMix.w ), skinPalm );
		// work: r pressed (blood pushed away), g flushed, b dust or dry flakes, a oil
		skinAlb = mix( skinAlb, skinAlb * vec3( 1.10, 1.24, 1.20 ), skinW.r * 0.8 ); skinAlb *= mix( vec3( 1.0 ), vec3( 0.99, 0.80, 0.79 ), skinW.g );
		skinAlb = mix( skinAlb, vec3( 0.80, 0.76, 0.71 ), skinW.b * 0.75 );
	}
	diffuseColor.rgb = vec3( 1.0 );`)
    .replace('#include <normal_fragment_begin>', /* glsl */`
	float faceDirection = 1.0; vec3 normal = normalize( vNormal ), nonPerturbedNormal = normal;
	{	// slopes from the two relief maps, set upright with the directions in which the texture runs on screen
		vec3 e0 = dFdx( - vViewPosition ), e1 = dFdy( - vViewPosition ); vec2 s0 = dFdx( vSkinUv ), s1 = dFdy( vSkinUv ); vec3 q1 = cross( e1, normal ), q0 = cross( normal, e0 );
		vec3 T = q1 * s0.x + q0 * s1.x, B = q1 * s0.y + q0 * s1.y; float d = max( dot( T, T ), dot( B, B ) ); d = d == 0.0 ? 0.0 : inversesqrt( d ); T *= d; B *= d;
		#ifdef HAND_UVPASS
			if ( ! gl_FrontFacing ) { T = - T; B = - B; }
		#endif
		vec2 g = ( skinD.rg - 0.50196 ) * 2.0; g /= sqrt( max( 1.0 - dot( g, g ), 0.2 ) ); g *= uRelief.x;
		#ifndef HAND_UVPASS
			g += ( ( f1.rg - 0.50196 ) * 1.0 + ( f2.gr - 0.50196 ) * 0.55 ) * uRelief.y * ( 1.0 - 0.35 * skinPalm );
		#endif
		normal = normalize( normal - T * g.x - B * g.y );
	}`)
    .replace('#include <normal_fragment_maps>', '')
    .replace('#include <roughnessmap_fragment>', /* glsl */`float roughnessFactor = roughness;
	#ifndef HAND_UVPASS
		roughnessFactor = clamp( roughnessFactor + ( grain - 0.5 ) * 0.16 - 0.05 * skinPalm + ( 0.5 - skinD.b ) * 0.10 + skinW.b * 0.25 - skinW.a * 0.26, 0.16, 0.95 );
	#endif`)
    .replace('#include <lights_physical_fragment>', /* glsl */`#include <lights_physical_fragment>
	#ifndef HAND_UVPASS
		material.specularColor *= uSpec * mix( 0.45, 1.0, smoothstep( 0.05, 0.65, skinD.b ) ) * mix( 0.62, 1.15, smoothstep( 0.15, 0.7, fine ) ) * ( 1.0 + skinW.a * 0.8 );
	#endif`)
    .replace('#include <lights_fragment_maps>', /* glsl */`
	vec3 vp = - vViewPosition; 
	#if defined( HAND_AO_TEX ) && ! defined( HAND_UVPASS )
		float aoH = texture2D( tNarrow, vSkinUv ).a;   // worked out once in the texture pass, spread over half a millimetre
	#else
		float aoH = handAo( vp, nonPerturbedNormal );
	#endif
	float aoF = floorAo( vp, nonPerturbedNormal ), skinAo = aoH * aoF * mix( 0.72, 1.0, smoothstep( 0.0, 0.6, skinD.b ) );
	#if defined( USE_ENVMAP )
	{
		iblIrradiance += getIBLIrradiance( normalize( mix( geometryNormal, nonPerturbedNormal, 0.35 ) ) );
		vec3 A = 2.0404 * skinAlb - 0.3324, B = - 4.7951 * skinAlb + 0.6417, C = 2.7552 * skinAlb + 0.6903, aoC = max( vec3( skinAo ), ( ( skinAo * A + B ) * skinAo + C ) * skinAo );
		iblIrradiance = iblIrradiance * mix( vec3( skinAo ), aoC, 0.45 ) + getIBLIrradiance( uFloor.xyz ) * ( 1.0 - aoF ) * uFloorCol * ( 0.25 + 0.75 * smoothstep( 0.0, 0.012, dot( uFloor.xyz, vp ) + uFloor.w ) ) * mix( 0.45, 1.0, aoH ); irradiance *= skinAo;
		#ifndef HAND_UVPASS
			float so = computeSpecularOcclusion( saturate( dot( geometryNormal, geometryViewDir ) ), skinAo, material.roughness );
			radiance += mix( getIBLRadiance( geometryViewDir, geometryNormal, min( 1.0, material.roughness * 1.18 ) ), getIBLRadiance( geometryViewDir, geometryNormal, material.roughness * 0.60 ), uLobe ) * so;
		#endif
	}
	#endif`)
    .replace('#include <aomap_fragment>', '')
    .replace('vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;', /* glsl */`
	vec3 sharp = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	#ifdef HAND_UVPASS
		gl_FragColor = vec4( sharp, aoH ); return;
	#endif
	vec3 wS = vec3( 0.400, 0.790, 0.975 ), wN = vec3( 0.260, 0.200, 0.025 ), wW = vec3( 0.340, 0.010, 0.0 );
	float inner = smoothstep( 0.56, 0.96, texture2D( tInner, vSkinUv ).r ); vec3 even = reflectedLight.indirectDiffuse, lN = even + wrapN * RECIPROCAL_PI, lW = even + wrapW * RECIPROCAL_PI;
	vec3 spread = wS * sharp + wN * mix( lN, texture2D( tNarrow, vSkinUv ).rgb, inner ) + wW * mix( lW, texture2D( tWide, vSkinUv ).rgb, inner );
	vec3 totalDiffuse = skinAlb * spread;
	{ float edge = pow( 1.0 - saturate( dot( nonPerturbedNormal, geometryViewDir ) ), 4.0 ); totalDiffuse += sqrt( skinAlb ) * spread * edge * 0.20 * ( 1.0 - skinPalm ) * skinAo; }
	if ( uDebug > 0.5 ) { totalDiffuse = uDebug < 1.5 ? spread : uDebug < 2.5 ? vec3( skinAo ) : uDebug < 3.5 ? skinAlb : uDebug < 4.5 ? skinD.rgb : skinT.rgb; if ( uDebug > 1.5 ) reflectedLight.directSpecular = reflectedLight.indirectSpecular = vec3( 0.0 ); }`);
  if (uvPass) shader.fragmentShader = shader.fragmentShader.replace('vec3 totalSpecular =', '#ifndef HAND_UVPASS\n\tvec3 totalSpecular =').replace('#include <dithering_fragment>', '#include <dithering_fragment>\n#endif');
}

// One relief map for all hands on one renderer; it goes when the last of them closes. Nothing at module level may keep a renderer alive: that would keep the whole salon of an earlier visit.
const reliefs = new WeakMap();
function freeRelief(renderer) { const R = reliefs.get(renderer); if (R && --R.users <= 0) { reliefs.delete(renderer); R.t.dispose(); } }
function reliefMap(renderer) {
  const has = reliefs.get(renderer); if (has) { has.users++; return has.t.texture; } const t = makeRT(1024, 1024, { type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 });
  const p = new Pass(RELIEF, { uT: new THREE.Vector2(1 / 1024, 1 / 1024) }), old = renderer.getRenderTarget(); p.render(renderer, t); p.dispose(); renderer.setRenderTarget(old); reliefs.set(renderer, { t, users: 1 }); return t.texture;
}

/** Skin material and the light that spreads in it, for one hand. */
export class HandSkin {
  constructor({ renderer, scene, mesh, maps, wide, size = 1024 }) {
    this.renderer = renderer; this.scene = scene; this.mesh = mesh; this.split = true; this.size = size; this.wide = wide;
    this.E = makeRT(size, size); this.T = makeRT(size, size); this.N = makeRT(size, size); this.W0 = makeRT(size >> 1, size >> 1); this.W = makeRT(size >> 1, size >> 1); this.M = makeRT(size, size, { type: THREE.UnsignedByteType }); this.I = makeRT(size, size, { type: THREE.UnsignedByteType });
    const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true; const pad = n => Array.from({ length: CAPS }, () => new n(0, -9, 0, 0.001));
    this.U = {
      tNarrow: { value: this.N.texture }, tWide: { value: this.W.texture }, tInner: { value: this.I.texture }, tDetail: { value: maps.detail.texture }, tTint: { value: maps.tint.texture }, tRelief: { value: reliefMap(renderer) }, tWork: { value: blank },
      uTone: { value: new THREE.Color(0.55, 0.34, 0.24) }, uMix: { value: new THREE.Vector4(1, 0.5, 0.6, 0) }, uRelief: { value: new THREE.Vector4(1, 0.55, wide / 0.0085, 0) }, uSpec: { value: 1.05 }, uLobe: { value: 0.30 }, uWet: { value: 0 }, uDebug: { value: 0 },
      uCapA: { value: pad(THREE.Vector4) }, uCapB: { value: pad(THREE.Vector3) }, uCaps: { value: 0 }, uFloor: { value: new THREE.Vector4(0, 1, 0, 9) }, uFloorCol: { value: new THREE.Color(0.25, 0.22, 0.2) }
    };
    const make = uvPass => { const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.50, metalness: 0, ior: 1.42, side: uvPass ? THREE.DoubleSide : THREE.FrontSide, shadowSide: THREE.FrontSide }); m.defines.USE_UV = ''; if (!uvPass) m.defines.HAND_AO_TEX = 1; if (uvPass) { m.defines.HAND_UVPASS = 1; m.defines.LOOK_SHADOW_TAPS = AANRAAK ? 6 : 12; m.depthTest = m.depthWrite = false; m.blending = THREE.NoBlending; } m.onBeforeCompile = s => patch(s, this.U, uvPass); m.customProgramCacheKey = () => 'hand-skin' + uvPass; return m; };
    this.material = make(false); this.uvMaterial = make(true); mesh.material = this.material; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
    const twin = this.twin = new THREE.SkinnedMesh(mesh.geometry, this.uvMaterial); twin.bind(mesh.skeleton, mesh.bindMatrix); twin.frustumCulled = false; twin.receiveShadow = true; twin.layers.set(SKIN_LAYER); twin.name = mesh.name + '_texture_space'; mesh.parent.add(twin);
    this.cam = new THREE.PerspectiveCamera(40, 1, 0.05, 20); this.cam.layers.set(SKIN_LAYER);
    this.blur = new Pass(BLUR, { tE: null, tM: null, uStep: new THREE.Vector2(), uFill: 0 }); this.mask();
  }
  /** Which texels hold skin. */
  mask() {
    const r = this.renderer, m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, vertexShader: 'void main(){ gl_Position = vec4( uv * 2.0 - 1.0, 0.0, 1.0 ); }', fragmentShader: 'out vec4 o; void main(){ o = vec4( 1.0 ); }' }), s = new THREE.Scene(), g = new THREE.Mesh(this.mesh.geometry, m); g.frustumCulled = false; s.add(g);
    const old = r.getRenderTarget(), c = r.getClearColor(new THREE.Color()), a = r.getClearAlpha(); r.setClearColor(0, 0); r.setRenderTarget(this.M); r.clear(); r.render(s, new THREE.Camera()); m.dispose();
    // how far inside its piece a texel lies: 0.5 at the edge, 1 from five millimetres on
    const T = makeRT(this.size, this.size, { type: THREE.UnsignedByteType }), p = new Pass(`in vec2 vUv; out vec4 o; uniform sampler2D tM; uniform vec2 uD; void main(){ float s=0.,w=0.; for(int i=-10;i<=10;i++){ float k=exp(-float(i*i)*.02); s+=texture(tM,vUv+uD*float(i)).r*k; w+=k; } o=vec4(s/w); }`, { tM: null, uD: new THREE.Vector2() });
    p.render(r, T, { tM: this.M.texture, uD: new THREE.Vector2(0.0052 / 10 / this.wide, 0) }); p.render(r, this.I, { tM: T.texture, uD: new THREE.Vector2(0, 0.0052 / 10 / this.wide) }); T.dispose(); p.dispose(); r.setRenderTarget(old); r.setClearColor(c, a);
  }
  /** Lights that do not carry the layer of the texture-space camera are not seen by it. */
  lights(list) { for (const l of list) { l.layers.enable(SKIN_LAYER); l.target?.layers.enable(SKIN_LAYER); } }
  /**
   * Once per picture, before the scene is drawn and after the shadow maps are there. The spread light does not depend on where one looks from and changes slowly, so the work
   * goes round in three pictures: one half of the texture, the other half, the blurs. Another camera (a photo), the first picture and a long pause get all of it at once.
   */
  update(camera) {
    const now = performance.now(), whole = !this.split || camera !== this._cam || now - (this._at ?? -1e9) > 250; if (!whole && AANRAAK && this.rests()) { this._at = now; return; }
    const k = whole ? -1 : (this._k = ((this._k ?? 2) + 1) % 3); this._cam = camera; this._at = now; if (whole) this._k = 2;
    const r = this.renderer, auto = r.autoClear, old = r.getRenderTarget(), sm = r.shadowMap.needsUpdate; this.cam.position.setFromMatrixPosition(camera.matrixWorld); this.cam.quaternion.setFromRotationMatrix(camera.matrixWorld); this.cam.updateMatrixWorld();
    const c = r.getClearColor(this._c ??= new THREE.Color()), a = r.getClearAlpha(), bg = this.scene.background; r.setClearColor(0, 0); r.autoClear = true; this.scene.background = null; if (k !== 2) { const h = this.size >> 1; this.E.scissorTest = !whole; this.E.scissor.set(k === 1 ? h : 0, 0, whole ? this.size : h, this.size); r.setRenderTarget(this.E); r.render(this.scene, this.cam); } this.scene.background = bg; r.autoClear = false; r.setClearColor(c, a);
    if (whole || k === 2) { const M = this.M.texture, s = m => m / this.wide, st = (x, y) => (this._s ??= new THREE.Vector2()).set(x, y);
    this.blur.render(r, this.T, { tE: this.E.texture, tM: M, uStep: st(s(0.00062), 0), uFill: 0 }); this.blur.render(r, this.N, { tE: this.T.texture, uStep: st(0, s(0.00062)), uFill: 1 });
    this.blur.render(r, this.W0, { tE: this.N.texture, uStep: st(s(0.0019), 0), uFill: 0 }); this.blur.render(r, this.W, { tE: this.W0.texture, uStep: st(0, s(0.0019)), uFill: 1 }); }
    r.setRenderTarget(old); r.autoClear = auto;
  }
  /**
   * On a phone the light in a hand that lies still is left alone: this was half of all the work, and nobody can see it. While she moves the round takes six pictures instead of three;
   * at rest it goes round once more, for the shadow of what has just come to rest, and after that now and then.
   */
  rests() {
    let s = 0; const B = this.mesh.skeleton.bones, S = this._r ??= { last: 0, n: 0, odd: 0 }; for (let i = 0; i < B.length; i++) { const e = B[i].matrixWorld.elements; s += (e[0] + e[5] * 1.7 + e[10] * 2.3 + (e[12] + e[13] * 1.3 + e[14] * 1.9) * 40) * (i + 1); }
    const moved = Math.abs(s - S.last) > 0.004 * B.length; S.last = s; S.n = moved ? 0 : S.n + 1; S.odd ^= 1; if (this._k !== 2) return !!S.odd; return S.n > 9 ? S.n % 45 !== 0 : !!S.odd;   // never stop halfway a round
  }
  dispose() { if (this.gone) return; this.gone = true; freeRelief(this.renderer); this.U.tWork.value?.isDataTexture && this.U.tWork.value.dispose(); for (const t of [this.E, this.T, this.N, this.W0, this.W, this.M, this.I]) t.dispose(); this.material.dispose(); this.uvMaterial.dispose(); this.blur.dispose(); this.twin.removeFromParent(); }
}
