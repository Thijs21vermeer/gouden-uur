import { veil, SHADED } from './veil.js';
import * as THREE from 'three';
import { Pass, makeRT } from './util.js';
import { lidShader } from './eyes.js';
import { AANRAAK } from '../tel/telefoon.js';
import { Relief, RELIEF_HEAD, RELIEF_NORMAL } from './relief.js';

/*
 * Skin.
 * 1. Once, at load: occlusion, bent normals, translucency and texel size are measured on the GPU and
 *    stored in the head's own texture space.
 * 2. Every frame: the light falling on the skin is drawn into that texture space, then blurred with the
 *    measured diffusion profile of skin (red travels millimetres, blue hardly at all). Main view and
 *    mirror share the result, so subsurface light costs the same however many views there are.
 * 3. In each view: sharp light + blurred light, two specular lobes with pores, translucent ears.
 */

export const UV_LAYER = 29, BAKE_LAYER = 28;
const BLUR = /* glsl */`
in vec2 vUv; out vec4 o; uniform sampler2D tE, tInfo; uniform vec2 uDir, uPix; uniform float uSigma, uFilled;
// tInfo.a: 1 = skin, 0.6 = rim around a texture island, filled from its neighbours so no seam shows
void main(){ vec4 info=texelFetch(tInfo,ivec2(gl_FragCoord.xy*vec2(textureSize(tInfo,0))*uPix),0);
  if(info.a<.5){ o=vec4(0.,0.,0.,1.); return; }
  float mpu = dot(info.gb, abs(uDir));                       // metres per texture unit along this axis
  vec2 st = uDir * clamp(uSigma/max(mpu,1e-4), 0., .02);
  const float W[4]=float[4](1.,.7261,.2780,.0561); const float X[4]=float[4](0.,.8,1.6,2.4);
  bool real = info.a>.8 || uFilled>.5;
  vec4 s=vec4(0.); float w=0.;
  if(real){ s=texture(tE,vUv); w=1.;
    for(int i=1;i<4;i++)for(int k=-1;k<=1;k+=2){ vec2 q=vUv+st*X[i]*float(k); float c=step(uFilled>.5?.5:.8,texture(tInfo,q).a)*W[i]; s+=texture(tE,q)*c; w+=c; } }
  else for(int r=1;r<=4&&w<.5;r++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 q=vUv+vec2(x,y)*float(r)*uPix; float c=step(.95,texture(tInfo,q).a); s+=texture(tE,q)*c; w+=c; }
  o=s/max(w,1e-4); }`;

/** Shader text shared by the skin seen by a camera and the skin drawn in texture space. */
function patchSkin(shader, U, uvPass, deform, layers, fine, makeup, baard) {
  Object.assign(shader.uniforms, U); if (fine) deform.patchFine(shader); else if (deform) deform.patch(shader); else lidShader(shader);
  shader.vertexShader = shader.vertexShader
    .replace('void main() {', `varying vec2 vSkinUv; varying vec3 vRest; varying vec3 vRestN; uniform vec4 uReg;
void main() {`).replace('#include <project_vertex>', '//@SHAPE\n#include <project_vertex>')
    .replace('#include <fog_vertex>', /* glsl */`#include <fog_vertex>
	vSkinUv = uv * uReg.xy + uReg.zw;
	#ifdef USE_SKINNING
		vRest = ( bindMatrix * vec4( position, 1.0 ) ).xyz; vRestN = mat3( bindMatrix ) * normal;
	#else
		vRest = position; vRestN = normal;
	#endif
	#ifdef LOOK_UVPASS
		gl_Position = vec4( vSkinUv * 2.0 - 1.0, 0.0, 1.0 );
	#endif`);

  let phys = THREE.ShaderChunk.lights_physical_pars_fragment;
  // second lobe: a tight oily highlight on top of the broad one
  phys = phys.replace('float D = D_GGX( alpha, dotNH );\n\t#endif', `float D = mix( D_GGX( pow2( min( 1.0, roughness * 1.18 ) ), dotNH ), D_GGX( pow2( roughness * 0.62 ), dotNH ), uLobe );
	#endif`);
  // flesh blurs the light: the smallest relief hardly shows in red, half in blue
  const lambert = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );'; if (!phys.includes(lambert)) console.warn('look: diffuse light of skin not recognised');
  phys = phys.replace(lambert, 'reflectedLight.directDiffuse += directLight.color * saturate( dot( skinSoft, directLight.direction ) - vec3( 0.24, 0.52, 0.70 ) * dot( skinMicro, directLight.direction ) ) * BRDF_Lambert( material.diffuseColor );');
  let begin = THREE.ShaderChunk.lights_fragment_begin;
  begin = begin.replace(/directLight\.color \*= \( directLight\.visible && receiveShadow( && LOOK_FACES)? \) \? getShadow\( directionalShadowMap\[ i \][^;]*;/, /* glsl */`
		#if UNROLLED_LOOP_INDEX == 0 && ! defined( LOOK_UVPASS )
			if ( skinIn > 0.5 ) lookSh[ i ] = texture2D( tNarrow, vSkinUv ).a; else
		#endif
		lookSh[ i ] = dot( vRestView, directLight.direction ) < - 0.22 ? 0.0 : getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] );
		{
			// light that enters behind and leaves here: only where the flesh is thin and nothing else is in the way
			float back = saturate( 0.25 - dot( vRestView, directLight.direction ) );
			if ( back > 0.0 && skinThin > 0.02 ) {
				float open = getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, 1.0, directionalLightShadow.shadowBias - 0.026 / uShadowDepth, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] );
				skinThrough += directLight.color * back * open * skinThin;
			}
		}
		lookSh[ i ] = mix( lookSh[ i ], 1.0, holte * uHolte.y ); directLight.color *= lookSh[ i ];`);

  shader.fragmentShader = shader.fragmentShader
    .replace('#include <lights_physical_pars_fragment>', 'uniform float uLobe; vec3 skinSoft, skinMicro = vec3( 0.0 );\n' + phys)
    .replace('void main() {', /* glsl */`
varying vec2 vSkinUv; varying vec3 vRest; varying vec3 vRestN;
//@HEAD
uniform sampler2D tNarrow, tWide; uniform highp sampler2DArray tMaps;
uniform mat3 uHeadRot; uniform vec3 uEyeMid; uniform float uEyeGap, uPore, uFlush, uShadowDepth, uThrough, uSpec, uOil, uAlbedo, uDebug; uniform vec2 uBlink;
uniform vec3 uTint;
float lookSh[ 4 ];
vec3 skinThrough = vec3( 0.0 );
float gsum( vec3 q, vec3 c, float r ) { q -= c; return exp( - dot( q, q ) / ( r * r ) ); }
${RELIEF_HEAD}void main() {
	lookSh[ 0 ] = lookSh[ 1 ] = lookSh[ 2 ] = lookSh[ 3 ] = 1.0;
	vec4 skinInfo = texture( tMaps, vec3( vSkinUv, 1.0 ) );
	float skinIn = step( 0.0, min( min( vSkinUv.x, vSkinUv.y ), min( 1.0 - vSkinUv.x, 1.0 - vSkinUv.y ) ) ) * step( 0.5, skinInfo.a );
	#ifdef LOOK_UVPASS
		{ vec3 sn = normalize( vNormal ); if ( max( dot( sn, normalize( vViewPosition ) ), dot( sn, normalize( uSeeB + vViewPosition ) ) ) < uSkip ) { gl_FragColor = vec4( 0.0 ); return; } }
	#endif
	float skinThin = skinIn * skinInfo.r;
	vec3 fq = ( vRest - uEyeMid ) / uEyeGap;
	// what lay in the fold under an open lid lies in the light when the eye is shut: measured apart, one eye at a time
	float lidShut = fq.x > 0.0 ? uBlink.x : uBlink.y; fq.x = abs( fq.x ); lidShut *= saturate( 1.6 * gsum( fq, vec3( 0.5, 0.05, 0.15 ), 0.42 ) );
	// the hollow between brow and lid: with the eye shut it lies open to the light
	float holte = ( vRest.x > uEyeMid.x ? uShut.x : uShut.y ) * smoothstep( 1.30, 0.62, length( ( fq.xy - vec2( 0.46, 0.17 ) ) / vec2( 0.44, 0.25 ) ) ) * smoothstep( - 0.10, 0.0, fq.y ) * smoothstep( - 0.35, - 0.1, fq.z );
	vec4 skinBent = vec4( vRestN, 1.0 );
	if ( skinIn > 0.5 ) { skinBent = texture( tMaps, vec3( vSkinUv, 0.0 ) ); if ( lidShut > 0.002 ) skinBent = mix( skinBent, texture( tMaps, vec3( vSkinUv, 2.0 ) ), lidShut ); }
	// only ears and nose are thin enough to glow
	skinThin *= max( smoothstep( 1.02, 1.20, fq.x ) * smoothstep( - 1.75, - 1.45, fq.y ) * smoothstep( 1.0, 0.7, fq.y ), gsum( fq, vec3( 0.0, - 0.80, 0.55 ), 0.40 ) * 0.45 );`)
    .replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
	vec3 skinAlb = diffuseColor.rgb;
	float chroma = ( skinAlb.r - skinAlb.g ) / max( skinAlb.r, 1e-3 );
	float mouthBox = smoothstep( 1.0, 0.45, length( ( fq - vec3( 0.0, - 1.12, 0.35 ) ) / vec3( 0.72, 0.42, 0.75 ) ) );
	float lips = mouthBox * smoothstep( uLip.x, uLip.y, chroma );
	#ifdef USE_MAP
	{
		// warm key light evens skin out; the photo's own redness and pallor (lids, nose, knuckles of the cheek) get their contrast back
		vec3 broad = textureLod( map, vMapUv, uBroad ).rgb * diffuse; vec3 own = clamp( skinAlb / max( broad, vec3( 0.02 ) ), vec3( 0.55 ), vec3( 1.6 ) );
		// not around the mouth (the lips would bleach the skin beside them), half around the eyes (deep red reads as tired)
		float calm = max( smoothstep( 1.0, 0.7, length( ( fq - vec3( 0.0, - 1.12, 0.35 ) ) / vec3( 1.0, 0.66, 0.95 ) ) ), 0.75 * gsum( fq, vec3( 0.5, 0.04, 0.2 ), 0.36 ) );
		skinAlb *= pow( own, vec3( uLife * ( 1.0 - saturate( calm ) ) - 0.55 * lidShut ) );   // a shut lid is stretched thin: its folds no longer hold the purple
	}
	#endif
	{
		float bl = sin( fq.x * 5.1 + 1.3 * sin( fq.y * 4.3 ) ) * sin( fq.y * 6.7 + 1.7 * sin( fq.z * 5.0 + ( vRest.x > 0.0 ? 1.0 : 2.6 ) ) );
		skinAlb *= vec3( 1.0 + 0.007 * bl, 1.0 - 0.007 * bl, 1.0 - 0.010 * bl );
		float cheeks = gsum( fq, vec3( 0.86, - 0.74, 0.12 ), 0.42 ) + 0.6 * gsum( fq, vec3( 0.0, - 0.66, 0.62 ), 0.26 );
		skinAlb *= mix( vec3( 1.0 ), vec3( 1.05, 0.80, 0.78 ), saturate( cheeks * uFlush + uFlush * 0.12 ) );
		skinAlb *= uTint * uAlbedo;
	}
	//@ALBEDO
	diffuseColor.rgb = vec3( 1.0 );`)
    .replace('uniform vec3 uTint;', 'uniform vec3 uTint, uSeeB; uniform float uBlush; uniform vec3 uHolte; uniform vec2 uShut; uniform vec2 uLip; uniform float uSkip; uniform float uLife, uBroad;')
    .replace('#include <normal_fragment_begin>', /* glsl */`
	float faceDirection = 1.0;
	vec3 normal = normalize( vNormal );
	#if defined( USE_NORMALMAP_TANGENTSPACE )
		#ifdef USE_TANGENT
			mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
		#else
			mat3 tbn = getTangentFrame( - vViewPosition, normal, vNormalMapUv );
			#ifdef LOOK_UVPASS
				if ( ! gl_FrontFacing ) { tbn[ 0 ] = - tbn[ 0 ]; tbn[ 1 ] = - tbn[ 1 ]; }
			#endif
		#endif
	#endif
	vec3 nonPerturbedNormal = normal;
	vec3 vRestView = normal;`)
    .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
${RELIEF_NORMAL}
	// the soft light of a shut eye: the hollow is lit like the brow bone above it, only its relief and its shine stay its own
	skinSoft = normalize( mix( skinSoft, normalize( mat3( viewMatrix ) * ( uHeadRot * vec3( ( vRest.x > uEyeMid.x ? 1.0 : - 1.0 ) * 0.26, 0.16, 0.95 ) ) ), holte * uHolte.z ) );
	//@NORMAL`)
    .replace('#include <lights_physical_fragment>', /* glsl */`
	{
		float tz = gsum( fq, vec3( 0.0, 0.75, 0.3 ), 0.6 ) * 0.7 + gsum( fq, vec3( 0.0, - 0.55, 0.6 ), 0.34 ) + 0.5 * gsum( fq, vec3( 0.0, - 1.75, 0.2 ), 0.3 );
		roughnessFactor = clamp( roughnessFactor * ( 1.0 - 0.16 * tz * uOil ) + poreRough * 0.12, 0.26, 0.92 ); roughnessFactor = pow( pow( roughnessFactor, 4.0 ) + min( 1.5 * rVar, 0.2 ), 0.25 );
		roughnessFactor = mix( roughnessFactor, 0.34, lips * 0.75 );
		//@ROUGH
	}
	#include <lights_physical_fragment>
	material.specularColor *= uSpec * mix( 0.35, 1.0, cavity ) * ( 1.0 + 0.35 * lips );
	//@COAT`)
    .replace('#include <lights_fragment_begin>', begin)
    .replace('#include <lights_fragment_maps>', /* glsl */`
	float skinAo = mix( skinBent.a, 1.0, holte * uHolte.x );
	#if defined( USE_ENVMAP )
	{
		vec3 bentView = normalize( mat3( viewMatrix ) * ( uHeadRot * skinBent.xyz ) );
		vec3 nIrr = normalize( mix( skinSoft, bentView, 0.45 * ( 1.0 - skinAo ) + 0.15 ) );
		iblIrradiance += getIBLIrradiance( nIrr );
		// occluded skin is lit by neighbouring skin, so it goes warm, never grey
		vec3 A = 2.0404 * skinAlb - 0.3324, B = - 4.7951 * skinAlb + 0.6417, C = 2.7552 * skinAlb + 0.6903;
		vec3 aoC = max( vec3( skinAo ), ( ( skinAo * A + B ) * skinAo + C ) * skinAo );
		aoC = mix( vec3( skinAo ), aoC, 0.62 - 0.34 * gsum( fq, vec3( 0.5, 0.10, 0.2 ), 0.40 ) ) * mix( vec3( 1.02, 0.95, 0.95 ), vec3( 1.0 ), skinAo );
		// deep inside a nostril or ear, light that came through the flesh is all there is: dark red, not black
		vec3 cave = iblIrradiance * vec3( 0.17, 0.045, 0.03 ) * pow( 1.0 - skinAo, 3.0 ) * ( 1.0 - 0.9 * saturate( 1.6 * gsum( fq, vec3( 0.5, 0.0, 0.15 ), 0.30 ) ) );   // but not under the upper lid: a red line over the eye
		iblIrradiance = iblIrradiance * aoC + cave; irradiance *= aoC;
		#ifndef LOOK_UVPASS
			float so = computeSpecularOcclusion( saturate( dot( geometryNormal, geometryViewDir ) ), skinAo, material.roughness );
			vec3 rv = reflect( - geometryViewDir, geometryNormal );
			so *= smoothstep( - 0.35, 0.25, dot( rv, bentView ) - ( 1.0 - skinAo ) * 0.45 );
			radiance += mix( getIBLRadiance( geometryViewDir, geometryNormal, min( 1.0, material.roughness * 1.18 ) ), getIBLRadiance( geometryViewDir, geometryNormal, material.roughness * 0.62 ), uLobe ) * so;
			#ifdef USE_CLEARCOAT
				clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness ) * mix( so, 1.0, 0.35 );
			#endif
		#endif
	}
	#endif`)
    .replace('#include <aomap_fragment>', '')
    .replace('vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;', /* glsl */`
	vec3 sharp = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	#ifdef LOOK_UVPASS
		gl_FragColor = vec4( sharp, lookSh[ 0 ] ); return;
	#endif
	vec3 wS = vec3( 0.333, 0.791, 0.993 ), wN = vec3( 0.231, 0.205, 0.007 ), wW = vec3( 0.436, 0.004, 0.0 );
	vec3 narrow = texture2D( tNarrow, vSkinUv ).rgb, spread = skinIn > 0.5 ? wS * sharp + wN * narrow + wW * texture2D( tWide, vSkinUv ).rgb : sharp;
	// the spread light is a few frames older than the light itself: where a lamp has just arrived the red would still be missing, and she would look blue there
	if ( skinIn > 0.5 ) spread = mix( spread, sharp * vec3( 1.0, 0.94, 0.90 ), smoothstep( 0.60, 0.25, dot( narrow, vec3( 0.333 ) ) / max( dot( sharp, vec3( 0.333 ) ), 1.0e-4 ) ) );
	// red light wanders furthest, so narrow shade (the crease of the lid, the inner corner of the eye) fills up with orange: keep it to a blush
	{ float most = spread.g * uBlush; spread.r = min( spread.r, most ) + 0.22 * max( 0.0, spread.r - most ); }
	//@SPREAD
	vec3 through = skinThrough * RECIPROCAL_PI * uThrough * vec3( 1.0, 0.24, 0.10 ) * mix( 0.06, 1.0, smoothstep( 0.38, 0.78, skinAo ) );
	vec3 totalDiffuse = skinAlb * spread + sqrt( skinAlb ) * through;
	{	// the down on her cheeks catches light at the outline
		float edge = pow( 1.0 - saturate( dot( nonPerturbedNormal, geometryViewDir ) ), 3.5 );
		totalDiffuse += sqrt( skinAlb ) * spread * edge * 0.42 * ( 1.0 - lips ) * smoothstep( 0.15, 0.7, skinAo );
	}
	//@FINISH
	if ( uDebug > 0.5 ) { totalDiffuse = uDebug < 1.5 ? spread : uDebug < 2.5 ? vec3( skinAo ) : uDebug < 3.5 ? vec3( skinThin ) : uDebug < 4.5 ? vec3( lips ) : uDebug < 5.5 ? vec3( lookSh[ 0 ] ) : skinAlb; }`);
  if (baard && !uvPass) baard.patch(shader);   // the shade of a beard (baard.js) lies under everything that is put on the skin
  if (makeup && !uvPass) { makeup.patch(shader); baard?.naMaak(shader); }   // first, so that it comes after what the layers put in the same places
  if (layers) layers.patch(shader, { uvPass, fine });
  if (!uvPass) veil(shader, SHADED, 'uVeilSkin');
  if (!uvPass) shader.fragmentShader = shader.fragmentShader.replace('#include <dithering_fragment>', `if ( uDebug > 8.5 ) gl_FragColor = vec4( notFinite( normal ) ? 1.0 : 0.0, notFinite( sharp ) ? 1.0 : 0.0, notFinite( totalSpecular ) ? 1.0 : 0.0, 1.0 ) * 0.5; if ( uDebug > 9.5 ) gl_FragColor = vec4( notFinite( radiance ) ? 0.5 : 0.0, notFinite( spread ) ? 0.5 : 0.0, notFinite( through ) || notFinite( skinAlb ) ? 0.5 : 0.0, 1.0 );`);
  if (uvPass) shader.fragmentShader = shader.fragmentShader.replace('vec3 totalSpecular =', '#ifndef LOOK_UVPASS\n\tvec3 totalSpecular =').replace('#include <dithering_fragment>', '#include <dithering_fragment>\n#endif');
}

// how long the eyes are really shut: 0 while she blinks, slowly to 1 when they stay shut (she lies on the bed), so a blink never changes the light
function shut(mesh, o) {
  const F = mesh.morphTargetInfluences, D = mesh.morphTargetDictionary, now = performance.now() / 1000, dt = Math.min(0.1, now - o.at); if (dt <= 0 || !F || !D) return o.v;
  o.at = now; for (let i = 0; i < 2; i++) { const b = F[i ? D.eyeBlinkRight : D.eyeBlinkLeft] || 0, k = i ? 'y' : 'x'; if (b < 0.85) o.since[i] = now; const to = now - o.since[i] > 0.45 ? 1 : 0; o.v[k] += (to - o.v[k]) * Math.min(1, dt * (to ? 2.5 : 9)); }
  return o.v;
}

export class SkinSystem {
  constructor({ renderer, scene, mesh, headCentre, eyes, shadowDepth, size = 1024, relief = null }) {
    this.renderer = renderer; this.scene = scene; this.mesh = mesh;
    const geo = mesh.geometry, src = [].concat(mesh.material)[0];
    this.region(geo, mesh, headCentre);
    const S = size;
    const w = this.aspect >= 1 ? S : Math.round(S * Math.max(0.5, this.aspect)), h = this.aspect >= 1 ? Math.round(S / Math.min(2, this.aspect)) : S;
    this.w = w; this.h = h; this.pix = new THREE.Vector2(1 / w, 1 / h); this.pix2 = new THREE.Vector2(1 / (w >> 1), 1 / (h >> 1));
    this.rtE = makeRT(w, h); this.rtTmp = makeRT(w, h); this.rtN = makeRT(w, h);
    this.rtW0 = makeRT(w >> 1, h >> 1); this.rtW = makeRT(w >> 1, h >> 1);
    this.relief = relief || new Relief(renderer, 1.1);   // several people share one (zaak/uiterlijk.js)
    const mid = eyes ? eyes.mid : headCentre.clone().add(new THREE.Vector3(0, 0, 0.07));
    const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;
    const thick = src.thicknessMap || src.userData?.thicknessMap || null;
    this.thick = thick;
    this.U = {
      uReg: { value: this.reg }, tNarrow: { value: this.rtN.texture }, tWide: { value: this.rtW.texture }, tMaps: { value: null },
      tRelief: { value: this.relief.texture }, uSkinLook: { value: new THREE.Vector4(1.25, 0.8, 0.6, 0.4) }, uHeadRot: { value: new THREE.Matrix3() },
      uEyeMid: { value: mid.clone() }, uEyeGap: { value: eyes ? eyes.gap : 0.06 }, uPore: { value: 1 }, uFlush: { value: 0.26 }, uShadowDepth: { value: shadowDepth },
      uThrough: { value: 1.5 }, uSpec: { value: 1.0 }, uLobe: { value: 0.32 }, uOil: { value: 1 }, uTint: { value: new THREE.Color(1.0, 1.05, 1.11) }, uAlbedo: { value: 1 }, uLife: { value: 0.06 }, uBlush: { value: 1.45 }, uHolte: { value: new THREE.Vector3(0.7, 0.6, 0.9) }, uShut: { get value() { return shut(mesh, this); }, v: new THREE.Vector2(), at: 0, since: [0, 0] }, uSeeB: { value: new THREE.Vector3() }, uSkip: { value: -0.3 }, uBroad: { value: Math.log2((src.map?.image?.width || 2048) / 24) }, uLip: { value: new THREE.Vector2(0.52, 0.66) }, uDebug: { value: 0 }, uBlink: { get value() { const F = mesh.morphTargetInfluences, D = mesh.morphTargetDictionary; return F && D ? this.v.set(F[D.eyeBlinkLeft] || 0, F[D.eyeBlinkRight] || 0) : this.v; }, v: new THREE.Vector2() }
    };
    const make = (uvPass, fine = false) => {
      const m = new THREE.MeshPhysicalMaterial({
        color: src.color ?? 0xffffff, map: src.map || null, normalMap: src.normalMap || null, roughnessMap: src.roughnessMap || null,
        roughness: src.roughnessMap ? 1 : 0.5, metalness: 0, ior: 1.42, shadowSide: THREE.FrontSide, side: uvPass ? THREE.DoubleSide : THREE.FrontSide
      });
      if (src.normalScale) m.normalScale.copy(src.normalScale);
      if (!m.map) { m.map = white; m.color.setRGB(0.62, 0.40, 0.29); }
      if (uvPass) { m.defines = { ...m.defines, LOOK_UVPASS: 1, LOOK_SHADOW_TAPS: AANRAAK ? 8 : 16 }; m.depthTest = m.depthWrite = false; m.blending = THREE.NoBlending; }
      m.onBeforeCompile = s => patchSkin(s, this.U, uvPass, this.deform, this.layers, fine, this.makeup, this.baard); m.customProgramCacheKey = () => 'look-skin' + uvPass + fine + !!this.layers + (this.makeup && !uvPass ? 'mak' : '') + (this.baard && !uvPass ? 'brd' : '');
      if (fine) this.dress(m, uvPass); return m;
    }; this.make = make;
    this.material = make(false); this.uvMaterial = make(true); this.source = src;
    mesh.material = this.material; mesh.receiveShadow = mesh.castShadow = true; mesh.frustumCulled = false;
    // the same mesh, drawn a second time in texture space
    const twin = mesh.isSkinnedMesh ? new THREE.SkinnedMesh(geo, this.uvMaterial) : new THREE.Mesh(geo, this.uvMaterial);
    if (mesh.isSkinnedMesh) twin.bind(mesh.skeleton, mesh.bindMatrix);
    twin.morphTargetInfluences = mesh.morphTargetInfluences; twin.morphTargetDictionary = mesh.morphTargetDictionary;
    twin.frustumCulled = false; twin.receiveShadow = true; twin.castShadow = false; twin.layers.set(UV_LAYER); twin.name = 'skin_texture_space';
    (mesh.parent || scene).add(twin); twin.matrix.copy(mesh.matrix); twin.position.copy(mesh.position); twin.quaternion.copy(mesh.quaternion); twin.scale.copy(mesh.scale);
    this.twin = twin;
    this.uvCam = new THREE.PerspectiveCamera(40, 1, 0.05, 20); this.uvCam.layers.set(UV_LAYER);
    this.blur = new Pass(BLUR, { tE: null, tInfo: null, uDir: new THREE.Vector2(), uSigma: 0.0006, uFilled: 0, uPix: new THREE.Vector2(1, 1) });
  }

  /** From now on her skin can carry layers and spots (layers.js). */
  dress(m, uvPass) { m.defines = { ...m.defines, LOOK_LAYERS: 1 }; if (!uvPass) { m.clearcoat = 1; m.clearcoatRoughness = 0.1; } m.needsUpdate = true; }
  useLayers(layers) { this.layers = layers; this.dress(this.material, false); this.dress(this.uvMaterial, true); this.fineMaterial = this.make(false, true); this.fineUv = this.make(true, true); }
  /** Make-up (makeup.js) on her skin, or null to take it out of the shader again. */
  useMakeup(m) { this.makeup = m; for (const x of [this.material, this.fineMaterial]) if (x) { if (!this.layers) { x.clearcoat = m ? 1 : 0; x.clearcoatRoughness = 0.1; } x.needsUpdate = true; } }
  /** The finer mesh of her face, drawn beside the rest of her skin and a second time in texture space. */
  useFine(layers, geometry) {
    this.baard?.kleed(geometry);
    if (!this.fineMesh) {
      const add = (mat, name) => { const m = new THREE.Mesh(geometry, mat); m.name = name; m.frustumCulled = false; m.receiveShadow = true; (this.mesh.parent || this.scene).add(m); m.position.copy(this.mesh.position); m.quaternion.copy(this.mesh.quaternion); m.scale.copy(this.mesh.scale); m.updateMatrixWorld(true); return m; };
      this.fineMesh = add(this.fineMaterial, 'skin_fine'); this.fineTwin = add(this.fineUv, 'skin_fine_texture_space'); this.fineTwin.layers.set(UV_LAYER); this.fineTwin.castShadow = false; this.fineMesh.castShadow = true;
      const d = this.fineMesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.onBeforeCompile = s => layers.patchDepth(s); d.customProgramCacheKey = () => 'look-fine-depth';
    } else { const old = this.fineMesh.geometry; this.fineMesh.geometry = this.fineTwin.geometry = geometry; old.dispose(); }
  }

  /** Texture rectangle that holds head and neck; the shoulders keep plain shading. */
  region(geo, mesh, c) {
    const p = geo.attributes.position, uv = geo.attributes.uv, v = new THREE.Vector3(), m = mesh.isSkinnedMesh ? mesh.bindMatrix : new THREE.Matrix4();
    let a = 1e9, b = 1e9, A = -1e9, B = -1e9;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m); if (v.y < c.y - 0.22 || Math.abs(v.x - c.x) > 0.17) continue;
      const x = uv.getX(i), y = uv.getY(i); a = Math.min(a, x); A = Math.max(A, x); b = Math.min(b, y); B = Math.max(B, y);
    }
    if (A <= a) { a = b = 0; A = B = 1; }
    const px = (A - a) * 0.01, py = (B - b) * 0.01; a -= px; A += px; b -= py; B += py;
    this.reg = new THREE.Vector4(1 / (A - a), 1 / (B - b), -a / (A - a), -b / (B - b)); this.aspect = (A - a) / (B - b);
  }

  /** Occlusion, bent normal, translucency and texel size, by looking at the client from many directions. */
  bake(occluders, directions = 72) {
    const F = this.mesh.morphTargetInfluences, D = this.mesh.morphTargetDictionary, lids = ['eyeBlinkLeft', 'eyeBlinkRight'].map(n => D?.[n]), can = F && lids.every(i => i !== undefined);
    if (can) { const was = lids.map(i => F[i]); lids.forEach(i => { F[i] = 1; }); this.measure(occluders, Math.round(directions * 0.75), true); lids.forEach((i, k) => { F[i] = was[k]; }); } else this.shutMap = null;
    this.measure(occluders, directions);
  }
  measure(occluders, directions, shut = false) {
    const r = this.renderer, { w, h } = this, D = 1024;
    const depth = new THREE.DepthTexture(D, D, THREE.FloatType); depth.minFilter = depth.magFilter = THREE.NearestFilter;
    const rtD = makeRT(D, D, { type: THREE.UnsignedByteType, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); rtD.depthTexture = depth;
    // an iPhone cannot add up in full numbers; half ones are exact enough for some seventy looks
    const acc = new THREE.WebGLRenderTarget(w, h, { count: 2, type: r.getContext().getExtension('EXT_float_blend') ? THREE.FloatType : THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const lidded = s => { lidShader(s); return s; }, mat = new THREE.ShaderMaterial(lidded({
      glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: { uReg: { value: this.reg }, uVP: { value: new THREE.Matrix4() }, uL: { value: new THREE.Vector3() }, tD: { value: depth }, uRange: { value: 1.6 }, uFirst: { value: 0 } },
      vertexShader: `#include <common>
        #include <morphtarget_pars_vertex>
        #include <skinning_pars_vertex>
        uniform vec4 uReg; out vec3 vP, vN; out vec2 vR;
        void main() {
          #include <beginnormal_vertex>
          #include <morphinstance_vertex>
          #include <morphnormal_vertex>
          #include <skinbase_vertex>
          #include <skinnormal_vertex>
          #include <begin_vertex>
          #include <morphtarget_vertex>
          #include <skinning_vertex>
          vP=(modelMatrix*vec4(transformed,1.)).xyz; vN=mat3(modelMatrix)*objectNormal; vR=uv*uReg.xy+uReg.zw; gl_Position=vec4(vR*2.-1.,0.,1.); }`,
      fragmentShader: `layout(location=0) out vec4 a; layout(location=1) out vec4 b; in vec3 vP, vN; in vec2 vR; uniform mat4 uVP; uniform vec3 uL; uniform sampler2D tD; uniform float uRange, uFirst;
        void main(){ vec3 n=normalize(vN); float c=dot(n,uL);
          vec4 q=uVP*vec4(vP+n*.0011,1.); vec3 s=q.xyz/q.w*.5+.5; float d=texture(tD,s.xy).r; float gap=(s.z-d)*uRange;
          float vis=smoothstep(.0022,.0008,gap);
          vec4 q2=uVP*vec4(vP-n*.0004,1.); vec3 s2=q2.xyz/q2.w*.5+.5; float thick=max(0.,(s2.z-texture(tD,s2.xy).r)*uRange);
          a=vec4(uL*vis*max(c,0.),vis*max(c,0.));
          float back=max(-c,0.);
          b=vec4(back*exp(-thick/.0045),max(c,0.),0.,0.);
          if(uFirst>.5){ a=vec4(0.); b=vec4(0.,0.,length(dFdx(vP))/max(length(dFdx(vR)),1e-7),length(dFdy(vP))/max(length(dFdy(vR)),1e-7)); } }`
    }));
    const cam = new THREE.OrthographicCamera(-0.3, 0.3, 0.3, -0.3, 0.01, 1.61); cam.layers.set(BAKE_LAYER);
    const old = { over: this.scene.overrideMaterial, auto: r.autoClear, env: this.scene.environment, bg: this.scene.background, tw: this.twin.material, sm: r.shadowMap.autoUpdate };
    const depthMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false }); depthMat.onBeforeCompile = lidShader;
    const list = occluders.filter(Boolean), kept = list.map(o => o.visible); list.forEach(o => { o.layers.enable(BAKE_LAYER); });
    this.scene.updateMatrixWorld(true);
    const centre = new THREE.Vector3(0, 1.21, 0.01), uvCam = this.uvCam;
    r.shadowMap.autoUpdate = false; r.autoClear = false; this.scene.background = null; this.twin.material = mat;
    r.setRenderTarget(acc); r.setClearColor(0, 0); r.clear();
    mat.uniforms.uFirst.value = 1; this.scene.overrideMaterial = null; r.render(this.scene, uvCam); mat.uniforms.uFirst.value = 0;
    for (let i = 0; i < directions; i++) {
      // a spiral over the whole sphere: light also comes up from cape and counter
      const y = 1 - 2 * (i + 0.5) / directions, rr = Math.sqrt(1 - y * y), t = i * 2.3999632;
      const L = mat.uniforms.uL.value.set(rr * Math.cos(t), y, rr * Math.sin(t));
      cam.up.set(0, 1, 0); if (Math.abs(y) > 0.95) cam.up.set(0, 0, 1);
      cam.position.copy(centre).addScaledVector(L, 0.8); cam.lookAt(centre); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      mat.uniforms.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      this.scene.overrideMaterial = depthMat; r.setRenderTarget(rtD); r.clear(); r.render(this.scene, cam);
      this.scene.overrideMaterial = null; r.setRenderTarget(acc); r.render(this.scene, uvCam);
    }
    const fin = (body) => new Pass(`in vec2 vUv; out vec4 o; uniform sampler2D tA,tB,tThick; uniform float uHasThick; uniform vec4 uReg;
      void main(){ vec4 a=vec4(0.),b=vec4(0.); ivec2 p=ivec2(gl_FragCoord.xy), z=textureSize(tA,0); float real=0.;
        for(int r=0;r<=4;r++){ for(int y=-r;y<=r;y++)for(int x=-r;x<=r;x++){ if(max(abs(x),abs(y))!=r) continue; ivec2 q=clamp(p+ivec2(x,y),ivec2(0),z-1); vec4 B=texelFetch(tB,q,0); if(B.z>0.){ a+=texelFetch(tA,q,0); b+=B; real+=1.; } } if(real>0.) break; }
        if(real<.5){ o=vec4(0.); return; } a/=real; b/=real; ${body} }`, { tA: acc.textures[0], tB: acc.textures[1], tThick: this.thick, uHasThick: this.thick ? 1 : 0, uReg: this.reg });
    this.rtBent = makeRT(w, h); this.rtInfo = makeRT(w, h);
    const p1 = fin('float ao=clamp(a.a/max(b.y,1e-4),0.,1.); o=vec4(length(a.rgb)>1e-5?normalize(a.rgb):vec3(0.,1.,0.),ao);');
    const p2 = fin(`float th=uHasThick>.5?texture(tThick,(vUv-uReg.zw)/uReg.xy).g*.8:0.; o=vec4(max(th,clamp(b.x/max(b.y,1e-4)*2.6,0.,1.)),b.z,b.w,texelFetch(tB,p,0).z>0.?1.:.6);`);
    p1.render(r, this.rtBent); p2.render(r, this.rtInfo);
    // take the grain out of the measured occlusion
    for (let k = 0; k < 2; k++) {
      this.blur.render(r, this.rtTmp, { tE: this.rtBent.texture, tInfo: this.rtInfo.texture, uSigma: 0.0009, uDir: new THREE.Vector2(1, 0), uFilled: 1, uPix: this.pix });
      this.blur.render(r, this.rtBent, { tE: this.rtTmp.texture, uDir: new THREE.Vector2(0, 1) });
    }
    if (shut) { this.shutMap = this.rtBent; this.rtInfo.dispose(); } else {
    // all of it in one array texture: the graphics card has sixteen texture places and the skin needs them all
    const maps = this.rtMaps ??= new THREE.WebGLArrayRenderTarget(w, h, 3, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, colorSpace: THREE.NoColorSpace, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }), copy = new Pass('in vec2 vUv; out vec4 o; uniform sampler2D tA; void main(){ o = texture( tA, vUv ); }', { tA: null });
    [this.rtBent, this.rtInfo, this.shutMap || this.rtBent].forEach((t, i) => { copy.uniforms.tA.value = t.texture; r.setRenderTarget(maps, i); r.render(copy.scene, copy.cam); }); copy.dispose(); this.U.tMaps.value = maps.texture; this.rtBent.dispose(); this.shutMap?.dispose(); this.shutMap = null;
    }
    this.scene.overrideMaterial = old.over; r.autoClear = old.auto; this.scene.background = old.bg; this.twin.material = old.tw; r.shadowMap.autoUpdate = old.sm;
    list.forEach((o, i) => { o.layers.disable(BAKE_LAYER); });
    p1.dispose(); p2.dispose(); mat.dispose(); depthMat.dispose(); rtD.dispose(); depth.dispose(); acc.dispose(); r.setRenderTarget(null);
    this.baked = true;
  }

  /** Light on the skin in texture space, then diffusion. Call once per frame, after the shadow map is up to date. */
  /** `second`: eye of the mirrored camera when the mirror is in sight. Skin that neither of them can see is skipped, unless `all`. */
  update(viewCamera, second = null, all = false, apart = false) {
    const r = this.renderer, auto = r.autoClear; this.U.uSkip.value = all ? -2 : -0.3; if (second) this.U.uSeeB.value.copy(second).applyMatrix4(viewCamera.matrixWorldInverse); else this.U.uSeeB.value.set(0, 0, 0);
    this.uvCam.position.setFromMatrixPosition(viewCamera.matrixWorld); this.uvCam.quaternion.copy(viewCamera.quaternion); this.uvCam.updateMatrixWorld();
    r.autoClear = false; r.setRenderTarget(this.rtE); r.render(this.scene, this.uvCam); r.autoClear = auto; this.due = apart; if (!apart) this.finish();
  }
  /** The spreading of that light. On a phone in the next picture, so that no single picture takes longer than the others: that is what the eye sees as a stutter. */
  finish() {
    const r = this.renderer, auto = r.autoClear; r.autoClear = false; this.due = false; const X = this._x ??= new THREE.Vector2(1, 0), Y = this._y ??= new THREE.Vector2(0, 1), I = this.rtInfo.texture;
    this.blur.render(r, this.rtTmp, { tE: this.rtE.texture, tInfo: I, uSigma: 0.00065, uDir: X, uFilled: 0, uPix: this.pix });
    this.blur.render(r, this.rtN, { tE: this.rtTmp.texture, uDir: Y, uFilled: 1 });
    this.blur.render(r, this.rtW0, { tE: this.rtN.texture, uSigma: 0.0021, uDir: X, uPix: this.pix2 });
    this.blur.render(r, this.rtW, { tE: this.rtW0.texture, uDir: Y });
    r.autoClear = auto;
  }
}
