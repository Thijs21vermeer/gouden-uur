// The light of the loupe lamp on her skin and in her eyes, without a lamp in the scene and without a shadow. Stands on its own: finish.js is not needed.
//   import { ringLight } from '../../assets/beauty/ringlight.js';
//   const ring = ringLight(stations.getObjectByName('loupe_head'), [skinMaterial, ...eyeMaterials]);   // once, before the shaders are made ready
//   ring.set(1).update();      // 0 to 1: how bright; call update() again after the lamp has moved
import * as THREE from 'three';

/** The ring of the loupe lamp as real light without a shadow: a soft even glow from its middle, and its reflection as a ring, sharp in a wet eye and soft on skin. */
export function ringLight(head, materials, { colour = [1, .95, .88], glow = .20, shine = 9 } = {}) {
  head.parent?.parent?.traverse(o => { if (o.isMesh) o.castShadow = false; });      // the arm and the ring throw no shadow on her
  const U = { uRingC: { value: new THREE.Vector3() }, uRingN: { value: new THREE.Vector3(0, -1, 0) }, uRingK: { value: 0 } }, q = new THREE.Quaternion(), f = v => v.toFixed(3);
  const HEAD = `uniform vec3 uRingC, uRingN; uniform float uRingK, uRingS;
vec3 beautyRing( vec3 at, vec3 n, vec3 nCoat, float rough, vec3 seen ) {
	vec3 body = seen * 1.4 / ( ( seen.r + seen.g + seen.b ) / 3. + .22 );      // lifts what is there: dark stays dark, colour stays colour, shadows gain most
	vec3 c = ( viewMatrix * vec4( uRingC, 1. ) ).xyz, N = normalize( ( viewMatrix * vec4( uRingN, 0. ) ).xyz ), l = c - at; float d2 = dot( l, l ); vec3 L = l / sqrt( d2 );
	float facing = smoothstep( -.05, .55, dot( - L, N ) ), wrap = saturate( ( dot( n, L ) + .22 ) / 1.22 );
	vec3 light = body * wrap * wrap * facing * ${f(glow)} * .09 / ( d2 + .03 );
	vec3 v = normalize( at ), R = reflect( v, nCoat ); float den = dot( R, N ), t = dot( l, N ) / min( den, -1e-3 );
	if ( den < 0. && t > 0. ) { float off = abs( length( at + R * t - c ) - .080 ), soft = .0035 + t * rough * rough * 1.6, F = .04 + .96 * pow( 1. - saturate( dot( - v, nCoat ) ), 5. ); light += ( 1. - smoothstep( .013 - soft * .3, .013 + soft, off ) ) * .013 / ( .013 + soft ) * F * uRingS; }
	return light * vec3( ${colour.map(f).join(', ')} ) * uRingK;
}
void main() {`;
  for (const m of new Set(materials)) {
    const was = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m);
    m.onBeforeCompile = function (s, r) {
      was?.call(this, s, r); Object.assign(s.uniforms, U, { uRingS: { value: m.userData.ringShine ?? shine } });   // userData.ringShine: 0 for eyes, a ring in the pupil looks like the lens of a camera

      s.fragmentShader = s.fragmentShader.replace('void main() {', HEAD).replace('#include <tonemapping_fragment>', `
	#ifdef USE_CLEARCOAT
		gl_FragColor.rgb += beautyRing( - vViewPosition, normal, clearcoatNormal, max( material.clearcoatRoughness, .06 ), gl_FragColor.rgb );
	#else
		gl_FragColor.rgb += beautyRing( - vViewPosition, normal, normal, max( roughnessFactor, .06 ), gl_FragColor.rgb );
	#endif
	#include <tonemapping_fragment>`);
    };
    m.customProgramCacheKey = () => (key?.() ?? '') + '|ring'; m.needsUpdate = true;
  }
  const ring = {
    set(k) { U.uRingK.value = k; return ring; },
    update() { head.updateWorldMatrix(true, false); U.uRingC.value.set(.140, -.010, 0).applyMatrix4(head.matrixWorld); U.uRingN.value.set(0, -1, 0).applyQuaternion(head.getWorldQuaternion(q)); return ring; },
  };
  return ring.update();
}
