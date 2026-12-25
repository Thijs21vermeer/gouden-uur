import * as THREE from 'three';

/*
 * What everything that stands or lies on her skin needs to know: where the skin is now. Shape, bones and closed lids come from
 * the textures of src/look/deform.js; fingers that press and strips that pull come from the dents of src/look/layers.js, once
 * a treatment has made those (until then this costs nothing). Positions are in the space of the skin mesh.
 */
export const GROUND = /* glsl */`
uniform highp sampler2D tShapeP, tShapeN; uniform vec4 uPushA[ 6 ], uPushB[ 6 ], uPushC[ 6 ]; uniform int uPushes; uniform mat3 uPushTurn; uniform float uPushUnit;
vec3 skinAt( sampler2D t, float id ) { int i = int( id + 0.5 ); return texelFetch( t, ivec2( i % 256, i / 256 ), 0 ).xyz; }
// the same rule as ridge, dentAt and skinDrag in src/look/layers.glsl.js: change them together, or hairs and wax sink into her skin
float pushRidge( vec3 q, vec3 m, float R ) { float l = length( m ); if ( l < 1.0e-5 ) return 0.0; m /= l; float s = dot( q, m ), e = ( s - R * 0.98 ) / ( R * 0.36 ); return l * 0.85 * exp( - e * e - ( dot( q, q ) - s * s ) / ( R * R * 0.95 ) ); }
vec3 pushed( vec3 p, vec3 up ) {
	if ( uPushes == 0 ) return vec3( 0.0 ); float h = 0.0; vec3 m = vec3( 0.0 );
	for ( int i = 0; i < 6; i ++ ) {
		if ( i >= uPushes ) break; vec3 q = p - uPushA[ i ].xyz; h += pushRidge( q, uPushC[ i ].xyz, uPushA[ i ].w ); q -= clamp( dot( q, uPushB[ i ].xyz ), - uPushB[ i ].w, uPushB[ i ].w ) * uPushB[ i ].xyz; float r = length( q ), R = uPushA[ i ].w, d = uPushC[ i ].w;
		m += uPushC[ i ].xyz * exp( - r * r / ( R * R * 1.56 ) );
		if ( d <= 0.0 ) { h -= d * exp( - r * r / ( R * R ) ); continue; }
		float x = r / sqrt( d * R ); if ( x > 5.0 ) continue; float g = x < 1.0 ? d - r * r / ( 2.0 * R ) : d * 0.3183 * ( ( 2.0 - x * x ) * asin( 1.0 / x ) + sqrt( x * x - 1.0 ) );
		h += - g * ( 1.0 - smoothstep( 1.8, 4.8, x ) ) + d * 0.08 * smoothstep( 1.2, 2.2, x ) * ( 1.0 - smoothstep( 2.2, 4.6, x ) );
	}
	return ( up * h + uPushTurn * m ) * uPushUnit;
}
`;
const V4 = () => Array.from({ length: 6 }, () => new THREE.Vector4());
/** One set of uniforms per client; `link` looks every frame whether there are dents already. */
export class Ground {
  constructor(C) { this.C = C; const D = C.skin.deform.uniforms; this.U = { tShapeP: D.tShapeP, tShapeN: D.tShapeN, uPushA: { value: V4() }, uPushB: { value: V4() }, uPushC: { value: V4() }, uPushes: { value: 0 }, uPushTurn: { value: new THREE.Matrix3() }, uPushUnit: { value: 1 } }; }
  link() { const L = this.C.layers; if (!L) return; const u = L.U, U = this.U; if (this.on === L) { U.uPushes.value = u.uDents.value; U.uPushUnit.value = u.uUnit.value; return; } this.on = L; U.uPushA.value = u.uDentA.value; U.uPushB.value = u.uDentB.value; U.uPushC.value = u.uDentC.value; U.uPushTurn.value = u.uRestToMesh.value; this.link(); }
  /** The same on the processor: how far the skin at rest point p (normal n) is pushed or pulled now, in head space. Adds to `out`. */
  push(p, n, out) {
    const L = this.C.layers; if (!L) return out; let h = 0; for (const s of L.dents) { if (Math.abs(s.depth) < 1e-7 && s.move.lengthSq() < 1e-12) continue; let x = p[0] - s.at.x, y = p[1] - s.at.y, z = p[2] - s.at.z; const l = s.move.length(); if (l > 1e-5) { const f = (x * s.move.x + y * s.move.y + z * s.move.z) / l, e = (f - s.radius * 0.98) / (s.radius * 0.36); h += l * 0.85 * Math.exp(-e * e - (x * x + y * y + z * z - f * f) / (s.radius * s.radius * 0.95)); } const a = Math.min(s.length, Math.max(-s.length, x * s.axis.x + y * s.axis.y + z * s.axis.z)); x -= a * s.axis.x; y -= a * s.axis.y; z -= a * s.axis.z; const r2 = x * x + y * y + z * z, R = s.radius, d = s.depth, e = Math.exp(-r2 / (R * R * 1.56)); out[0] += s.move.x * e; out[1] += s.move.y * e; out[2] += s.move.z * e;
      if (d <= 0) { h -= d * Math.exp(-r2 / (R * R)); continue; } const w = Math.sqrt(r2) / Math.sqrt(d * R); if (w > 5) continue; const f = (a0, b0) => { const t = Math.min(1, Math.max(0, (w - a0) / (b0 - a0))); return t * t * (3 - 2 * t); }, g = w < 1 ? d - r2 / (2 * R) : d * 0.3183 * ((2 - w * w) * Math.asin(1 / w) + Math.sqrt(w * w - 1)); h += -g * (1 - f(1.8, 4.8)) + d * 0.08 * f(1.2, 2.2) * (1 - f(2.2, 4.6)); }
    out[0] += n[0] * h; out[1] += n[1] * h; out[2] += n[2] * h; return out;
  }
}
