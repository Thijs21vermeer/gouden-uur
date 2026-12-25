/*
 * The spots on the face of somebody who walks about: the same kinds, on the same places, as in the treatment (treatments/huid/soorten.js), so she walks in with what the player will find on the bed.
 * There every spot has its own fine piece of skin (look/layers.js); here, seen from further away, they are only drawn: colour, a little relief and shine, in the shader of her skin.
 *
 *   const p = new Puistjes(); p.zet({ id, geometry, bind, mid, gap, na }); p.patch(shader)
 *   na: null, or per spot what was done to it: [steps, open, empty] as in Plek.save(). What was squeezed out stays behind as a soft pink mark, as it does on the bed.
 */
import * as THREE from 'three';
import { SOORTEN, PLEKKEN } from '../treatments/huid/soorten.js';

const MAX = 12, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), v4 = () => Array.from({ length: MAX }, () => new THREE.Vector4());

export class Puistjes {
  constructor() { this.U = { uPuA: { value: v4() }, uPuN: { value: v4() }, uPuK: { value: v4() }, uPuC: { value: v4() }, uPuS: { value: 0 } }; }

  zet({ id, geometry: g, bind, mid, gap, na = null }) {
    // the front of her head, in the pose of the file
    const P = g.attributes.position, N = g.attributes.normal, ix = g.index.array, T = [], a = V(), b = V(), c = V(); for (let t = 0; t < ix.length; t += 3) { a.fromBufferAttribute(P, ix[t]).applyMatrix4(bind); if (a.z < mid.z - 0.09 || a.y < mid.y - 0.16 || a.y > mid.y + 0.09) continue; b.fromBufferAttribute(P, ix[t + 1]).applyMatrix4(bind); c.fromBufferAttribute(P, ix[t + 2]).applyMatrix4(bind); T.push([a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, ix[t], ix[t + 1], ix[t + 2]]); }
    /** From the front straight onto her face: { z, u, v, t } */
    const van = (x, y) => { let r = null; for (const t of T) { const d = (t[4] - t[7]) * (t[0] - t[6]) + (t[6] - t[3]) * (t[1] - t[7]); if (d < 1e-14) continue; const p = ((t[4] - t[7]) * (x - t[6]) + (t[6] - t[3]) * (y - t[7])) / d, q = ((t[7] - t[1]) * (x - t[6]) + (t[0] - t[6]) * (y - t[7])) / d; if (p < -1e-6 || q < -1e-6 || p + q > 1.000001) continue; const z = t[2] * p + t[5] * q + t[8] * (1 - p - q); if (!r || z > r.z) r = { z, p, q, t }; } return r; };
    const U = this.U, nm = new THREE.Matrix3().setFromMatrix4(bind), kl = new THREE.Color(); let n = 0;
    for (const [i, [soort, px, py, maat]] of (PLEKKEN[id] || PLEKKEN['*']).entries()) {
      const K = SOORTEN[soort], L = K.look, x = mid.x + px * gap, hoog = yy => van(x, mid.y + yy * gap); let y = py;
      for (let q = -1, was = null; q > py - 0.055 && py < -1.2; q -= 0.04) { const h = hoog(q); if (was && (!h || was.z - h.z > 0.10 * gap)) { y = q + 0.22; break; } was = h; }   // as in huid/index.js: with a short chin up to the edge of her jaw
      const h = hoog(y); if (!h || n >= MAX) continue; const s = na?.[i], weg = s && (s[2] || s[1] || s[0] >= K.keten.length); if (weg && L.red < 0.3) continue;   // a blackhead or a pearl that is out leaves nothing that is seen from here
      a.fromBufferAttribute(N, h.t[9]).multiplyScalar(h.p).addScaledVector(b.fromBufferAttribute(N, h.t[10]), h.q).addScaledVector(c.fromBufferAttribute(N, h.t[11]), 1 - h.p - h.q).applyMatrix3(nm).normalize(); kl.set(L.core);
      U.uPuA.value[n].set(x, mid.y + y * gap, h.z, L.radius * maat); U.uPuN.value[n].set(a.x, a.y, a.z, L.height * maat * (weg ? 0.35 : 1)); U.uPuK.value[n].set((L.head || 0) * maat, weg ? 0 : L.dome || 0, weg ? 0.12 + 0.42 * L.red : L.red, weg ? 0 : L.open || 0); U.uPuC.value[n].set(kl.r, kl.g, kl.b, (weg ? 0 : L.deep || 0) + (L.hole || 0.0004) * maat); n++;
    }
    U.uPuS.value = n; return n;
  }

  /** The material for a camera only: in the light on her skin (drawn at 512) they are too small to see. */
  patch(s) {
    Object.assign(s.uniforms, this.U); const rep = (at, by) => { if (!s.fragmentShader.includes(at)) console.warn('puistjes: no place for ' + at); s.fragmentShader = s.fragmentShader.replace(at, () => by + '\n\t' + at); };
    s.fragmentShader = s.fragmentShader.replace('void main() {', () => `uniform vec4 uPuA[ ${MAX} ], uPuN[ ${MAX} ], uPuK[ ${MAX} ], uPuC[ ${MAX} ]; uniform int uPuS;\nvoid main() {`);
    rep('//@ALBEDO', /* glsl */`float puH = 0.0, puG = 0.0;
	if ( uPuS > 0 && skinIn > 0.5 && fq.y > - 2.6 && fq.z > - 1.4 ) {
		float px = length( fwidth( vRest ) ) * 0.7, rood = 0.0; vec3 kern = vec3( 0.0 );
		for ( int i = 0; i < ${MAX}; i ++ ) {
			if ( i >= uPuS ) break; vec4 A = uPuA[ i ], N = uPuN[ i ], K = uPuK[ i ], C = uPuC[ i ]; vec3 q = vRest - A.xyz; if ( dot( q, q ) > A.w * A.w * 12.0 ) continue;
			// never a circle
			q -= dot( q, N.xyz ) * N.xyz; float an = float( i ) * 2.4, w = 0.10 * sin( q.x * 2.1 / A.w + an ) * sin( q.y * 2.6 / A.w + an * 1.7 ) + 0.06 * sin( ( q.x + q.y ) * 4.3 / A.w + an * 3.1 ), r = length( q ), x = r / ( A.w * ( 1.0 + w ) ), m = max( 0.0, 1.0 - x * x );
			float vlam = K.z * ( exp( - x * x * 1.5 ) + 0.38 * exp( - x * x * 0.42 ) ), deep = floor( C.w * 100.0 ) * 0.01, gat = C.w - deep; puH += N.w * m * m; puG = max( puG, K.z * m );
			skinAlb *= mix( vec3( 1.0 ), vec3( 0.86, 0.70, 0.78 ), deep * exp( - x * x * 1.8 ) );
			if ( K.y > 0.0 ) { // the cap: thin skin over what is in it, with a red rim
				float rc = K.x * ( 1.0 + 1.6 * w ), dun = min( 1.0, rc / max( px, 1.0e-6 ) ), k = smoothstep( rc * 1.06 + px, rc * 0.30 - px * 0.3, r ) * min( 1.0, K.y * 1.4 ) * dun, z = ( r - rc * 1.10 ) / ( rc * 0.20 + px ), t = clamp( 1.0 - r * r / ( rc * rc * 1.12 ), 0.0, 1.0 );
				skinAlb *= mix( vec3( 1.0 ), vec3( 0.95, 0.66, 0.60 ), exp( - z * z ) * min( 1.0, K.y * 1.4 ) * 0.55 * dun ); vlam *= 1.0 - k; skinAlb = mix( skinAlb, C.rgb * mix( vec3( 0.90, 0.64, 0.52 ), vec3( 0.88, 0.85, 0.80 ), smoothstep( 0.25, 0.98, k ) ), k * 0.84 ); puH += K.y * rc * 0.54 * t * t * ( 2.2 - 1.2 * t ); puG = max( puG, k );
			}
			if ( K.w > 0.0 ) { float hr = max( gat, px ), f = gat / hr; skinAlb = mix( skinAlb, C.rgb, smoothstep( hr * 1.2, hr * 0.6, r ) * K.w * f * f ); }
			rood = max( rood, vlam );
		}
		vec3 bloed = mix( vec3( 1.02, 0.50, 0.45 ), vec3( 0.98, 0.74, 0.70 ), smoothstep( 0.30, 0.08, dot( skinAlb, vec3( 0.333 ) ) ) ); skinAlb *= pow( bloed, vec3( min( rood * 0.82, 1.1 ) ) );
	}`);
    rep('//@NORMAL', /* glsl */`if ( uPuS > 0 ) {
		vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ), r1 = cross( sy, normal ), r2 = cross( normal, sx ); float fd = dot( sx, r1 );
		vec3 puD = clamp( dFdx( puH ), - 0.002, 0.002 ) * r1 + clamp( dFdy( puH ), - 0.002, 0.002 ) * r2; if ( abs( fd ) > 1.0e-12 && puH > 0.0 ) normal = normalize( abs( fd ) * normal - sign( fd ) * puD * smoothstep( 0.05, 0.35, abs( dot( normal, normalize( vViewPosition ) ) ) ) );
	}`);
    rep('//@ROUGH', 'roughnessFactor = mix( roughnessFactor, 0.34, 0.55 * puG );');
  }
}
