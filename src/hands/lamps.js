import * as THREE from 'three';
/*
 * What shiny things mirror. The baked environment is too coarse for wet polish at 5 cm, so the lamps and the window over the
 * table are worked out exactly: flat, evenly lit shapes with a crisp edge, met by the mirrored line of sight. Shared by
 * nails, polish, gloves, stones and steel at the table.
 */
export const LAMPS = 4;
export const lampUniforms = { uLampC: { value: [] }, uLampU: { value: [] }, uLampV: { value: [] }, uLampI: { value: [] } };
for (let i = 0; i < LAMPS; i++) { lampUniforms.uLampC.value.push(new THREE.Vector3(0, 9, 0)); lampUniforms.uLampU.value.push(new THREE.Vector3(1, 0, 0)); lampUniforms.uLampV.value.push(new THREE.Vector3(0, 0, 1)); lampUniforms.uLampI.value.push(new THREE.Vector4(0, 0, 0, 0)); }
const list = [];
/** lamps: [{ centre, u, v (half sizes as vectors, world), colour [r,g,b], bars: 0 or number of window bars }] */
export function setLamps(lamps) { list.length = 0; list.push(...lamps); }
export const lampsNow = () => list;
/** Once per picture, before drawing. */
export function placeLamps(camera) {
  const m = camera.matrixWorldInverse, U = lampUniforms; for (let i = 0; i < LAMPS; i++) { const l = list[i]; if (!l) { U.uLampI.value[i].set(0, 0, 0, 0); continue; } U.uLampC.value[i].copy(l.centre).applyMatrix4(m); U.uLampU.value[i].copy(l.u).transformDirection(m).multiplyScalar(l.u.length()); U.uLampV.value[i].copy(l.v).transformDirection(m).multiplyScalar(l.v.length()); const k = l.power ?? 1; U.uLampI.value[i].set(l.colour[0] * k, l.colour[1] * k, l.colour[2] * k, l.bars || 0); }
}
export const LAMP_GLSL = /* glsl */`
uniform vec3 uLampC[ ${LAMPS} ]; uniform vec3 uLampU[ ${LAMPS} ]; uniform vec3 uLampV[ ${LAMPS} ]; uniform vec4 uLampI[ ${LAMPS} ];
/** light of the lamps along the mirrored direction r from p; rough widens the edge */
vec3 lampLight( vec3 p, vec3 r, float rough ) {
	vec3 sum = vec3( 0.0 ); float a2 = max( rough * rough, 0.0008 );
	for ( int i = 0; i < ${LAMPS}; i ++ ) { if ( uLampI[ i ].r + uLampI[ i ].g <= 0.0 ) continue;
		vec3 U = uLampU[ i ], V = uLampV[ i ], n = normalize( cross( U, V ) ), c = uLampC[ i ] - p; float dn = dot( r, n ); if ( abs( dn ) < 1e-3 ) continue; float t = dot( c, n ) / dn; if ( t <= 0.0 ) continue;
		vec3 h = r * t - c; float lu = length( U ), lv = length( V ), x = dot( h, U ) / lu, y = dot( h, V ) / lv, w = t * a2 * 2.4 + 0.002 * t + ( i == 1 ? 0.13 : 0.0 );   // the window has curtains: a soft edge
		// a rectangle with rounded corners, softened by the roughness
		vec2 q = abs( vec2( x, y ) ) - vec2( lu, lv ) + min( lu, lv ) * 0.12; float d = length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - min( lu, lv ) * 0.12; float k = 1.0 - smoothstep( - w, w, d );
		if ( uLampI[ i ].a > 0.5 ) { float b = abs( fract( ( y / lv * 0.5 + 0.5 ) * uLampI[ i ].a ) - 0.5 ) * 2.0 * lv / uLampI[ i ].a, b2 = abs( x ); k *= smoothstep( - w, w, min( lv / uLampI[ i ].a - b, b2 ) - lu * 0.035 ); }
		// a wide lobe loses strength when the lamp is smaller than the lobe
		k *= min( 1.0, ( lu * lv ) / ( ( lu + w ) * ( lv + w ) ) * 1.6 );
		#ifdef LAMP_MINOR
		if ( i != 1 ) k *= LAMP_MINOR;   // on polish the window is the one clear highlight
		#endif
		sum += uLampI[ i ].rgb * k; }
	return sum; }`;
