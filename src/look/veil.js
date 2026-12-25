import * as THREE from 'three';

/**
 * How much hair hangs between her face and the viewer. Strands are about a pixel wide with gaps as wide beside them, so
 * through the thin edge of the hair a dark brow, the lashes and lit skin stood out as loose dashes. The hair module keeps
 * its density in a small 3D texture for its own light; the same texture tells, per corner of the face, how much of it is
 * still to be seen. Brows and lashes fade by that, and skin and eyes sink into the shade between the strands.
 * Works for every camera, so in both mirrors too. Without hair, or when the hair module changes, nothing is veiled.
 */
const none = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1); none.needsUpdate = true;
export const VEIL = {
  tVeil: { value: none }, uVeilMin: { value: new THREE.Vector3() }, uVeilInv: { value: new THREE.Vector3(1, 1, 1) }, uVeilM: { value: new THREE.Matrix4() }, uVeilK: { value: 0 },
  // where the look through the hair starts (m from the face), and from which to which depth of hair something disappears. The
  // texture has cells of 13 mm: close to the skin it cannot tell hair in front of a brow from hair beside it, 3 cm away it can.
  uVeilDark: { value: new THREE.Vector3(0.030, 0.05, 0.20) }, uVeilSkin: { value: new THREE.Vector3(0.005, 0.05, 0.90) }
};

const VERTEX = /* glsl */`
uniform highp sampler3D tVeil; uniform vec3 uVeilMin, uVeilInv, uVeilDark, uVeilSkin; uniform float uVeilK; uniform mat4 uVeilM; varying float vVeil;
float lookVeil( vec3 w, vec3 range ) {
	if ( uVeilK <= 0.0 ) return 0.0;
	vec3 p = ( uVeilM * vec4( w, 1.0 ) ).xyz, d = normalize( ( uVeilM * vec4( cameraPosition, 1.0 ) ).xyz - p ); float s = 0.0, t = range.x, h = 0.008;
	for ( int i = 0; i < 8; i ++ ) { vec3 q = ( p + d * t - uVeilMin ) * uVeilInv; if ( all( greaterThan( q, vec3( 0.0 ) ) ) && all( lessThan( q, vec3( 1.0 ) ) ) ) s += textureLod( tVeil, q, 0.0 ).r * h; t += h * 1.15; h *= 1.3; }
	return smoothstep( range.y, range.z, s * uVeilK );
}
void main() {`;

/** Adds `vVeil` (0 = in the open, 1 = behind the hair) to a standard material. `use`: what the fragment shader does with it; `range`: uVeilDark or uVeilSkin. */
export function veil(shader, use, range = 'uVeilDark') {
  Object.assign(shader.uniforms, VEIL);
  shader.vertexShader = shader.vertexShader.replace('void main() {', VERTEX).replace('#include <fog_vertex>', '#include <fog_vertex>\n\tvVeil = lookVeil( ( modelMatrix * vec4( transformed, 1.0 ) ).xyz, ' + range + ' );');
  shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'varying float vVeil;\nvoid main() {').replace('#include <opaque_fragment>', use + '\n#include <opaque_fragment>');
}
// the shade between strands: little light, and what there is came through hair
export const SHADED = 'outgoingLight *= mix( vec3( 1.0 ), vec3( 0.40, 0.31, 0.25 ), vVeil );', FADED = 'diffuseColor.a *= 1.0 - vVeil;';

let hair = null, seen = -1;
/** Once per frame, after everything has its place. */
/** The hair mesh, once it is there. */
export const hairMesh = () => (hair?.parent ? hair : null);
export function updateVeil(scene) {
  VEIL.uVeilK.value = 0;
  if (hair && !hair.parent) { hair = null; seen = -1; VEIL.tVeil.value = none; }   // the previous client left: let go of her hair, and look for the hair of the next one
  if (!hair?.parent) { if (scene.children.length === seen) return; seen = scene.children.length; hair = scene.getObjectByName('hair') || null; }   // looked for again only when something joined the scene
  const u = hair?.material?.uniforms; if (!hair?.visible || !u?.tVol?.value || !u.uVMin || !u.uVInv || !(u.uSigma?.value > 0)) return;
  VEIL.tVeil.value = u.tVol.value; VEIL.uVeilMin.value.copy(u.uVMin.value); VEIL.uVeilInv.value.copy(u.uVInv.value); VEIL.uVeilM.value.copy(hair.matrixWorld).invert(); VEIL.uVeilK.value = u.uSigma.value;
}
