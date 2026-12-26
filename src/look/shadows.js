import * as THREE from 'three';
import { AANRAAK } from '../tel/telefoon.js';

let done = false;
// How often the shadow map is asked, per pixel and per light: to find how far the shadow has travelled, and for its soft edge. On a phone a pixel is so small that half of it cannot be told apart, and it was the dearest thing in the picture.
export const SEEK = AANRAAK ? 4 : 6, TAPS = AANRAAK ? 9 : 18;
/**
 * Contact-hardening soft shadows for every built-in material (and any other shader that uses
 * three's shadow chunk). light.shadow.radius carries the size of the light: penumbra width in
 * shadow-map UV per unit of shadow-map depth. Use lightRadius() to compute it.
 */
export function patchShadows() {
  if (done) return; done = true;
  const src = THREE.ShaderChunk.shadowmap_pars_fragment;
  const from = src.indexOf('float getShadow('), to = src.indexOf('vec2 cubeToUV(');
  if (from < 0 || to < 0) { console.warn('look: shadow chunk not recognised, using the standard filter'); return; }
  const fn = /* glsl */`
	float lookShadowDepth( sampler2D m, vec2 uv ) { return unpackRGBAToDepth( texture2D( m, uv ) ); }
	#ifndef LOOK_SHADOW_TAPS
		#define LOOK_SHADOW_TAPS ${TAPS}
	#endif
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		shadowCoord.xyz /= shadowCoord.w;
		shadowCoord.z += shadowBias;
		vec2 e = min( shadowCoord.xy, 1.0 - shadowCoord.xy );
		float edge = min( e.x, e.y );
		if ( edge <= 0.0 || shadowCoord.z > 1.0 ) return 1.0;
		float texel = 1.0 / shadowMapSize.x;
		float a = 6.2831853 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
		vec2 first = vec2( cos( a ), sin( a ) ), w = first; const mat2 turn = mat2( - 0.7373688, 0.6754903, - 0.6754903, - 0.7373688 );   // the golden angle: each tap one turn further, without a sine per tap
		float search = clamp( shadowRadius * 0.05, texel * 2.0, 0.045 );
		float sum = 0.0, n = 0.0;
		for ( int i = 0; i < ${SEEK}; i ++ ) {
			float r = sqrt( ( float( i ) + 0.5 ) / ${SEEK}.0 ) * search;
			float d = lookShadowDepth( shadowMap, shadowCoord.xy + r * w ); w = turn * w;
			if ( d < shadowCoord.z - r * 0.3 ) { sum += d; n += 1.0; }
		}
		if ( n < 0.5 ) return 1.0;
		float pen = clamp( ( shadowCoord.z - sum / n ) * shadowRadius, texel * 1.1, 0.045 );
		float lit = 0.0; w = first;
		for ( int i = 0; i < LOOK_SHADOW_TAPS; i ++ ) {
			float r = sqrt( ( float( i ) + 0.5 ) / float( LOOK_SHADOW_TAPS ) ) * pen;
			float d = lookShadowDepth( shadowMap, shadowCoord.xy + r * w ); w = turn * w;
			lit += step( shadowCoord.z - r * 0.3, d );
		}
		lit /= float( LOOK_SHADOW_TAPS );
		return mix( 1.0, lit, shadowIntensity * smoothstep( 0.0, 0.03, edge ) );
	}
	`;
  THREE.ShaderChunk.shadowmap_pars_fragment = src.slice(0, from) + fn + src.slice(to);
  // a surface that faces away from the light gets none of it anyway, so its shadow need not be looked up
  const lights = THREE.ShaderChunk.lights_fragment_begin, plain = '( directLight.visible && receiveShadow )';
  if (lights.includes(plain)) THREE.ShaderChunk.lights_fragment_begin = '#define LOOK_FACES dot( geometryNormal, directLight.direction ) > 0.0\n' + lights.replaceAll(plain, '( directLight.visible && receiveShadow && LOOK_FACES )');
}
/** width and depth: size of the orthographic shadow box in metres; angle: angular diameter of the source in degrees. */
export const lightRadius = (width, depth, angle) => depth * Math.tan(THREE.MathUtils.degToRad(angle) / 2) / width;
