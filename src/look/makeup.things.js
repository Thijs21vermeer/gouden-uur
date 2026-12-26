import * as THREE from 'three';
/*
 * What is glued on her skin: rhinestones, half pearls and scraps of gold leaf. Every piece hangs on three points of her face (the same way as the finer mesh in deform.js), so it goes along with each smile and
 * with her lids. One draw per shape. A stone is cut glass on a silver back: what you see in it is the room, thrown back by the facets underneath.
 */
const MOST = 260, TAU = Math.PI * 2;
/** Outline of a stone, across = 1. */
const LINE = {
  rond: t => [0.5 * Math.sin(t), 0.5 * Math.cos(t)], druppel: t => [0.37 * Math.sin(t) * Math.pow(Math.abs(Math.sin(t / 2)), 1.3), 0.5 * Math.cos(t)],
  ster: (t, i) => { const r = i % 2 ? 0.225 : 0.5; return [r * Math.sin(t), r * Math.cos(t)]; }, hart: t => { const s = Math.sin(t), x = 16 * s * s * s, y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); return [x / 33, (y + 2.5) / 33]; }
};
const cut = kind => {
  const f = LINE[kind], n = kind === 'ster' ? 10 : kind === 'rond' ? 16 : 20, half = kind === 'rond' ? 0.5 : 0, P = [], ring = (s, z, o) => Array.from({ length: n }, (_, i) => { const [x, y] = f((i + o) / n * TAU, i); return [x * s, y * s, z]; }), R = kind === 'ster' ? [ring(1, -0.03, 0), ring(1, 0.07, 0), ring(0.30, 0.235, 0)] : [ring(1, -0.03, 0), ring(1, 0.055, 0), ring(0.80, 0.19, half), ring(0.55, 0.27, half * 2)];
  for (let k = 0; k + 1 < R.length; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = R[k], b = R[k + 1]; P.push(...a[i], ...b[i], ...a[j], ...a[j], ...b[i], ...b[j]); }
  const T = R.at(-1), z = T[0][2] + (kind === 'ster' ? 0.03 : 0); for (let i = 0; i < n; i++) P.push(...T[i], 0, 0, z, ...T[(i + 1) % n]); return P;
};
const ball = () => { const g = new THREE.SphereGeometry(0.5, 28, 14, 0, TAU, 0, Math.PI * 0.62), q = g.toNonIndexed(), P = [], A = q.attributes.position; for (let i = 0; i < A.count; i++) P.push(A.getX(i), -A.getZ(i), A.getY(i) * 0.92 + 0.06); return P; };
const scrap = () => { const P = [], n = 14, k = 4, at = (r, i) => { const a = i / n * TAU, q = r / k * 0.5; return [Math.sin(a) * q, Math.cos(a) * q, 0]; }; for (let r = 0; r < k; r++) for (let i = 0; i < n; i++) { P.push(...at(r, i), ...at(r + 1, i + 1), ...at(r + 1, i)); if (r) P.push(...at(r, i), ...at(r, i + 1), ...at(r + 1, i + 1)); } return P; };

const FRAME = /* glsl */`uniform highp sampler2D tShapeP, tShapeN; attribute vec3 aTri, aBar, aTint; attribute vec4 aPut; varying vec3 vTint, vLoc, vX, vY, vZ; varying float vSeed; vec3 thP, thN, thX, thY;
void thing() {
	ivec3 k = ivec3( aTri + 0.5 ); ivec2 a = ivec2( k.x % 256, k.x / 256 ), b = ivec2( k.y % 256, k.y / 256 ), c = ivec2( k.z % 256, k.z / 256 );
	vec3 p0 = texelFetch( tShapeP, a, 0 ).xyz, p1 = texelFetch( tShapeP, b, 0 ).xyz, p2 = texelFetch( tShapeP, c, 0 ).xyz, n0 = normalize( texelFetch( tShapeN, a, 0 ).xyz ), n1 = normalize( texelFetch( tShapeN, b, 0 ).xyz ), n2 = normalize( texelFetch( tShapeN, c, 0 ).xyz );
	thP = p0 * aBar.x + p1 * aBar.y + p2 * aBar.z; thN = normalize( n0 * aBar.x + n1 * aBar.y + n2 * aBar.z ); thP -= 0.7 * ( aBar.x * dot( thP - p0, n0 ) * n0 + aBar.y * dot( thP - p1, n1 ) * n1 + aBar.z * dot( thP - p2, n2 ) * n2 );
	vec3 e = p1 - p0; e = normalize( e - thN * dot( e, thN ) ); thX = e * cos( aPut.y ) + cross( thN, e ) * sin( aPut.y ); thY = cross( thN, thX ); vTint = aTint; vLoc = position; vSeed = aPut.z;
}
`;
const PLACE = {
  steen: 'vec3 transformed = thP + ( thX * position.x + thY * position.y + thN * position.z ) * aPut.x;',
  parel: 'vec3 transformed = thP + ( thX * position.x + thY * position.y + thN * position.z ) * aPut.x;',
  // torn and crumpled: every scrap its own edge and folds; it lies round the curve of her face
  folie: `float an = atan( position.x, position.y ), rr = length( position.xy ) * 2.0; float edge = 0.72 + 0.17 * sin( an * 2.0 + vSeed * 7.0 ) + 0.13 * sin( an * 3.0 + vSeed * 13.0 ) + 0.09 * sin( an * 7.0 + vSeed * 29.0 ); vec2 q = position.xy * edge * vec2( 1.0, 0.8 + 0.4 * fract( vSeed * 5.0 ) );
	float fold = 0.007 * sin( q.x * 17.0 + q.y * 9.0 + vSeed * 40.0 ) + 0.006 * sin( q.y * 27.0 - q.x * 13.0 + vSeed * 21.0 ) + 0.003 * sin( q.x * 43.0 + vSeed * 11.0 ); vec3 transformed = thP + ( thX * q.x + thY * q.y ) * aPut.x + thN * ( 0.00010 + ( fold + 0.012 ) * aPut.x * 0.6 - dot( q, q ) * aPut.x * aPut.x / 0.11 );`,
  schaduw: 'vec3 transformed = thP + ( thX * position.x + thY * position.y ) * aPut.x + thN * 0.00006;'
};
const GLASS = /* glsl */`#include <emissivemap_fragment>
	{ // down through the facet, against the silver back, and out again
		vec3 V = normalize( vViewPosition ), rd = refract( - V, normal, 0.65 ), l = vec3( dot( rd, vX ), dot( rd, vY ), dot( rd, vZ ) ), seen = vec3( 0.0 ); l.z = min( l.z, - 0.2 );
		vec3 q = vLoc + l * ( ( vLoc.z + 0.42 * ( 1.0 - 1.4 * length( vLoc.xy ) ) ) / - l.z ); float r = length( q.xy ), K = r > 0.23 ? 16.0 : 8.0, w = ( floor( atan( q.y, q.x ) / 6.28318 * K ) + 0.5 ) / K * 6.28318; vec3 pn = normalize( vec3( - cos( w ), - sin( w ), r > 0.23 ? 1.02 : 1.35 ) );
		vec3 o = reflect( l, pn ); if ( o.z < 0.12 ) o = reflect( o, normalize( vec3( cos( w ) * 0.8, sin( w ) * 0.8, 1.0 ) ) ); o.z = abs( o.z ) + 0.05;
		for ( int i = 0; i < 2; i ++ ) { vec3 d = normalize( vec3( o.xy * ( i == 0 ? 1.34 : 1.52 ), o.z ) ), D = normalize( vX * d.x + vY * d.y + vZ * d.z ), got = vec3( 0.0 );
			#ifdef USE_ENVMAP
				got += getIBLRadiance( D, D, 0.06 ) * 1.5;
			#endif
			#if NUM_DIR_LIGHTS > 0
				for ( int j = 0; j < NUM_DIR_LIGHTS; j ++ ) got += directionalLights[ j ].color * ( pow( saturate( dot( D, directionalLights[ j ].direction ) ), 90.0 ) * 1.8 );
			#endif
			seen += got * ( i == 0 ? vec3( 1.0, 0.55, 0.12 ) : vec3( 0.0, 0.45, 0.88 ) ); }
		// its own colour glows in it, and now and then a facet catches the lamp full on: which one changes with every move of her head
		seen = seen * vTint * ( 0.62 + 0.45 * smoothstep( - 0.03, 0.06, vLoc.z ) );
		#ifdef USE_ENVMAP
			seen += vTint * getIBLRadiance( vZ, vZ, 1.0 ) * 0.42;
		#endif
		#if NUM_DIR_LIGHTS > 0
			for ( int j = 0; j < 3; j ++ ) { float a = vSeed * 41.0 + float( j ) * 2.1 + vLoc.z, t = 0.16 + 0.20 * fract( vSeed * 17.0 + float( j ) * 0.37 ); vec3 fN = normalize( vZ + t * ( vX * cos( a ) + vY * sin( a ) ) ); vec2 at = vec2( cos( a ), sin( a ) ) * 0.2; float hit = pow( saturate( dot( reflect( - V, fN ), directionalLights[ 0 ].direction ) ), 70.0 ); vec2 d = ( vLoc.xy - at ) / 0.17; float glow = exp( - dot( d, d ) ) + 0.5 * exp( - abs( d.x * d.y ) * 14.0 - 0.35 * dot( d, d ) ); seen += mix( vec3( 1.0 ), vTint, 0.15 ) * directionalLights[ 0 ].color * hit * glow * 1.6; }
		#endif
		totalEmissiveRadiance += seen;
	}`;
const PEARL = /* glsl */`#include <color_fragment>
	{ vec3 V = normalize( vViewPosition ); float f = 1.0 - saturate( dot( normalize( vNormal ), V ) ); diffuseColor.rgb = vTint * mix( vec3( 1.0 ), mix( vec3( 1.0, 0.86, 0.88 ), vec3( 0.84, 0.95, 0.96 ), smoothstep( 0.35, 0.8, f ) ), smoothstep( 0.1, 0.6, f ) ) * ( 1.0 - 0.45 * smoothstep( 0.16, - 0.02, vLoc.z ) ); }`;

export class Things {
  constructor(mk) {
    this.mk = mk; this.list = []; this.group = new THREE.Group(); this.group.name = 'makeup_things'; mk.mesh.add(this.group); this.sets = {}; const G = new THREE.MeshPhysicalMaterial({ color: '#000000', roughness: 0.03, ior: 1.6, flatShading: true, envMapIntensity: 1.1 }), P = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.34, clearcoat: 0.9, clearcoatRoughness: 0.08 }), F = new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: 1, roughness: 0.27, envMapIntensity: 1.5, flatShading: true, side: THREE.DoubleSide }), S = new THREE.MeshBasicMaterial({ color: '#2a0d06', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.dress(G, 'steen', f => f.replace('#include <emissivemap_fragment>', GLASS)); this.dress(P, 'parel', f => f.replace('#include <color_fragment>', PEARL)); this.dress(F, 'folie', f => f.replace('#include <color_fragment>', '#include <color_fragment>\n\tdiffuseColor.rgb = vTint * ( 0.86 + 0.28 * fract( sin( dot( floor( vLoc.xy * 9.0 ), vec2( 12.9, 78.2 ) ) + vSeed ) * 437.5 ) );')); this.dress(S, 'schaduw', f => f.replace('#include <color_fragment>', '#include <color_fragment>\n\t{ float d = length( vLoc.xy ); diffuseColor.a = 0.42 * smoothstep( 0.62, 0.42, d ); }'));
    for (const k of Object.keys(LINE)) this.make(k, cut(k), G); this.make('parel', ball(), P); this.make('snipper', scrap(), F); this.make('schaduw', [-0.7, -0.7, 0, 0.7, -0.7, 0, 0.7, 0.7, 0, -0.7, -0.7, 0, 0.7, 0.7, 0, -0.7, 0.7, 0], S).renderOrder = 1; this.mats = [G, P, F, S];
  }
  dress(m, kind, frag) {
    const D = this.mk.deform; m.onBeforeCompile = s => {
      Object.assign(s.uniforms, D.uniforms); let v = s.vertexShader.replace('void main() {', FRAME + 'void main() {\n\tthing();').replace('#include <beginnormal_vertex>', `vec3 objectNormal = ${kind === 'parel' ? 'thX * normal.x + thY * normal.y + thN * normal.z' : 'thN'};`).replace('#include <begin_vertex>', PLACE[kind] + '\n\tvX = normalize( normalMatrix * thX ); vY = normalize( normalMatrix * thY ); vZ = normalize( normalMatrix * thN );');
      s.vertexShader = v; s.fragmentShader = frag(s.fragmentShader.replace('void main() {', 'varying vec3 vTint, vLoc, vX, vY, vZ; varying float vSeed;\nvoid main() {'));
    }; m.customProgramCacheKey = () => 'look-mak-' + kind;
  }
  make(name, P, mat) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (name === 'parel') { const N = P.map((v, i) => (i % 3 === 2 ? (v - 0.06) / 0.92 : v) * 2); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); } else g.computeVertexNormals();
    for (const [k, n] of [['aTri', 3], ['aBar', 3], ['aPut', 4], ['aTint', 3]]) { const a = new THREE.InstancedBufferAttribute(new Float32Array(MOST * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = 0; const m = new THREE.Mesh(g, mat); m.name = 'makeup_' + name; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; m.raycast = () => {}; this.group.add(m); return this.sets[name] = m;
  }
  /** Everything into the attributes again; a few hundred numbers at most. */
  lay() {
    const { mk } = this, n = {}, c = new THREE.Color(), N = new THREE.Vector3(), Y = new THREE.Vector3(), X = new THREE.Vector3(), T = new THREE.Vector3(), B = new THREE.Vector3(); for (const k in this.sets) n[k] = 0;
    for (const t of this.list) {
      const r = mk.tri(t.u, t.v); if (!r) continue; const I = [0, 1, 2].map(k => mk.index[r.t * 3 + k]); mk.mixed(mk.nor, r, N).normalize(); T.fromArray(mk.open, I[1] * 3).sub(X.fromArray(mk.open, I[0] * 3)); T.addScaledVector(N, -T.dot(N)).normalize(); B.crossVectors(N, T); Y.set(0, 1, 0).addScaledVector(N, -N.y); if (Y.lengthSq() < 0.02) Y.set(0, 0, 1).addScaledVector(N, -N.z); Y.normalize(); X.crossVectors(Y, N); const a = Math.atan2(X.dot(B), X.dot(T)) - (t.turn || 0); c.set(t.colour || '#ffffff');
      const name = t.product === 'folie' ? 'snipper' : t.product === 'pareltje' ? 'parel' : LINE[t.shape] ? t.shape : 'rond'; for (const k of t.product === 'folie' ? [name] : [name, 'schaduw']) { const i = n[k], A = this.sets[k].geometry.attributes; if (i >= MOST) continue; n[k]++; A.aTri.setXYZ(i, ...I); A.aBar.setXYZ(i, ...r.b); A.aPut.setXYZW(i, t.size, a, t.seed, 0); A.aTint.setXYZ(i, c.r, c.g, c.b); }
    }
    for (const k in this.sets) { const g = this.sets[k].geometry; g.instanceCount = n[k]; this.sets[k].visible = n[k] > 0 || !this.shown; if (n[k]) for (const a of ['aTri', 'aBar', 'aPut', 'aTint']) g.attributes[a].needsUpdate = true; }
  }
  set(l) { this.list = l; this.lay(); }
  place(o, uv, id) { this.set([...this.list, { id, product: o.product, shape: o.shape, colour: '#' + new THREE.Color(o.colour ?? '#ffffff').getHexString(), u: uv[0], v: uv[1], turn: o.turn || 0, size: o.size || 0.003, seed: Math.round(Math.random() * 1000) / 1000 }]); }
  near(uv, extra = 0.0015) { const { mk } = this, p = mk.point(uv[0], uv[1]), q = new THREE.Vector3(); let best = 1e9, id = null; if (p) for (const t of this.list) { const d = mk.point(t.u, t.v, q) ? q.distanceTo(p) - t.size / 2 : 1e9; if (d < extra && d < best) { best = d; id = t.id; } } return id; }
  shift(id, uv) { this.set(this.list.map(t => (t.id === id ? { ...t, u: uv[0], v: uv[1] } : t))); }
  take(id) { this.set(this.list.filter(t => t.id !== id)); }
  dispose() { this.group.removeFromParent(); for (const k in this.sets) this.sets[k].geometry.dispose(); for (const m of this.mats) m.dispose(); }
}
