import * as THREE from 'three';
import { veil, FADED } from '../look/veil.js';
import { HEAD, COLS } from './store.js';
import { GROUND } from './ground.js';

/*
 * Three draws per set, all from the same texture of hairs:
 *   shade  what a hair does to the skin: its soft shadow, and the follicle it stands in (multiplied into the skin)
 *   core   the middle of hairs that are wider than a pixel, solid, so that hairs hide each other in the right order
 *   edge   everything finer: soft, blended, at least one pixel wide and as much more see-through as it is wider than the real hair
 * Every hair stands on the moving skin (textures of src/look/deform.js), so it blinks, frowns and sighs along.
 */
const COMMON = (K, lash, loose) => /* glsl */`
#define K ${K}
#define S ${HEAD + K * (lash ? 3 : 1)}
float hShut = 0.0;
uniform highp sampler2D tHair; uniform float uLit; uniform vec3 uEye[ 2 ]; uniform vec2 uShut; uniform vec2 uView; uniform vec3 uSun;
vec4 hs( int i ) { return texelFetch( tHair, ivec2( ( gl_InstanceID % ${COLS} ) * S + i, gl_InstanceID / ${COLS} ), 0 ); }
${loose ? '' : GROUND}
vec3 hRoot, hT, hB, hN; vec4 h0, h1, h2, h3, h4, h5;
void hairFrame() {
	h0 = hs( 0 ); h1 = hs( 1 ); h3 = hs( 3 ); h4 = hs( 4 ); h5 = hs( 5 );
	${loose ? 'hRoot = vec3( 0.0 ); hT = vec3( 1.0, 0.0, 0.0 ); hB = vec3( 0.0, 1.0, 0.0 ); hN = vec3( 0.0, 0.0, 1.0 );' : `vec3 b = vec3( h1.xy, 1.0 - h1.x - h1.y ), A = skinAt( tShapeP, h0.x ), B = skinAt( tShapeP, h0.y );
	hRoot = A * b.x + B * b.y + skinAt( tShapeP, h0.z ) * b.z;
	${lash ? `h2 = hs( 2 ); vec3 c = vec3( h3.w, h5.y, 1.0 - h3.w - h5.y ), Q = skinAt( tShapeP, h2.x ) * c.x + skinAt( tShapeP, h2.y ) * c.y + skinAt( tShapeP, h2.z ) * c.z;
	bool left = distance( hRoot, uEye[ 0 ] ) < distance( hRoot, uEye[ 1 ] ); vec3 E = left ? uEye[ 0 ] : uEye[ 1 ]; hN = normalize( hRoot - E ); hT = ( Q - hRoot ) * h2.w; hShut = left ? uShut.x : uShut.y;`
    : `hN = normalize( skinAt( tShapeN, h0.x ) * b.x + skinAt( tShapeN, h0.y ) * b.y + skinAt( tShapeN, h0.z ) * b.z ); hT = B - A;`}
	hT = normalize( hT - hN * dot( hT, hN ) ); hB = cross( hN, hT ); hRoot += pushed( hs( 6 ).xyz, hN );`}
}
vec4 raw2( int k, int shape ) { return hs( HEADS + K * shape + clamp( k, 0, K - 1 ) ); }
vec4 raw( int k ) { return hs( HEADS + clamp( k, 0, K - 1 ) ); }
// every lash turns about its own root
vec3 hairAt( int k ) { vec3 p = raw( k ).xyz; ${lash ? `p = mix( p, raw2( k, 1 ).xyz, hShut ); float a = h5.z * hShut, c = cos( a ), s = sin( a ); p.yz = vec2( c * p.y - s * p.z, s * p.y + c * p.z );` : ''} return hRoot + hT * p.x + hB * p.y + hN * p.z; }
float taper( float t ) { return ${lash ? 'pow( max( 0.0, 1.0 - pow( t, 1.8 ) ), 0.9 )' : 'mix( 0.86, 1.0, smoothstep( 0.0, 0.22, t ) ) * pow( max( 0.0, 1.0 - pow( t, 2.4 ) ), 0.75 ) * ( h0.w > 0.5 && h0.w < 1.5 ? 1.0 - 0.45 * smoothstep( 0.35, 1.0, t ) : 1.0 )'}; }
`.replaceAll('HEADS', String(HEAD));

const SPEC = lash => /* glsl */`
varying vec4 vFine; varying vec4 vHair; varying vec3 vRun; varying vec4 vMore; uniform float uShine, uTone; uniform float uLit; vec3 hairLit = vec3( 0.0 ); float hWide, hAcross;
// light on a hair: a white glint off the outside, tilted to the root, and a warm one that went through it, tilted to the tip
void hairLight( vec3 L, vec3 C, vec3 V ) {
	vec3 T = normalize( vRun ); float a = dot( T, L ), b = dot( T, V ), ci = sqrt( max( 0.0, 1.0 - a * a ) );
	float wet = vMore.x, m1 = exp( - pow( ( a + b - 0.09${lash ? '' : ' + ( vMore.y - 0.5 ) * 0.22'} ) / mix( 0.17, ${lash ? '0.10' : '0.055'}, wet ), 2.0 ) ), m2 = exp( - pow( ( a + b + 0.17 ) / 0.27, 2.0 ) );
	vec3 U = normalize( V - T * b ), S1 = cross( T, U ), Nc = normalize( S1 * hAcross + U * sqrt( max( 0.0, 1.0 - hAcross * hAcross ) ) ), H = L + V; H -= T * dot( T, H ); H /= max( length( H ), 1e-4 );
	float line = pow( saturate( dot( Nc, H ) ), 14.0 ) * 2.6, side = saturate( dot( U, normalize( L - T * a ) ) * 0.5 + 0.5 );
	hairLit += C * ci * uShine * ( 1.0 + 1.7 * hWide ) * ( ${lash ? 'vec3( 0.050 + 0.16 * wet ) * m1 * mix( 0.8, line, hWide )' : `// single glints, one hair here and one there, with a little of the colour of the hair: all of them together would be a grey veil
		( mix( vec3( 0.55, 0.47, 0.40 ), vec3( 0.20, 0.14, 0.10 ), smoothstep( 0.1, 0.5, wet ) ) + 1.6 * sqrt( vHair.rgb ) ) * ( 0.030 + 0.05 * wet + 1.5 * pow( wet, 3.0 ) ) * m1 * mix( mix( 0.40, 0.20, wet ), line, hWide ) * mix( 0.8, 0.22 + 2.2 * pow( fract( vMore.y * 17.31 ), 3.0 ), smoothstep( 0.1, 0.5, wet ) )`} * side + sqrt( vHair.rgb ) * 0.085 * m2 * mix( 1.0, 0.45 + 0.9 * abs( hAcross ), hWide ) );
}
void main() {`;

/** The ribbon every hair is drawn with: x = side, y = ring. The shade gets one more square for the follicle (y = 100). */
function strip(K, pore) {
  const p = [], i = []; for (let k = 0; k < K; k++) { p.push(-1, k, 0, 1, k, 0); if (k + 1 < K) i.push(k * 2, k * 2 + 3, k * 2 + 1, k * 2, k * 2 + 2, k * 2 + 3); }
  if (pore) { const o = K * 2; for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.push(x, 100, z); i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e3); return g;
}

export class HairDraw {
  /** @param set HairSet  @param deform uniforms { tShapeP, tShapeN }  @param look { weight, order, lash, shine } */
  constructor(set, deform, { weight = 1.65, order = 4, lash = false, loose = false, shine = 1, tone = 1, name = 'strands' } = {}) {
    this.set = set; const K = set.K, U = this.U = { tHair: { value: set.tex }, ...deform, uEye: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uShut: { value: new THREE.Vector2() }, uTone: { value: tone }, uView: { value: new THREE.Vector2(1, 1) }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uShine: { value: shine }, uLit: { value: 1 }, uShade: { value: lash ? 0.7 : 1.25 }, uDeep: { value: 0 } };   // uDeep: 1 = dark skin, there a raised follicle is warmer and darker, not pink
    this.group = new THREE.Group(); this.group.name = name; const v4 = new THREE.Vector4(), see = r => { r.getCurrentViewport(v4); U.uView.value.set(v4.z, v4.w); }; this.meshes = [];
    const make = (geo, m, o) => { const x = new THREE.Mesh(geo, m); x.frustumCulled = false; x.renderOrder = o; x.onBeforeRender = r => { see(r); m.uniformsNeedUpdate = true; }; x.raycast = () => {}; this.group.add(x); this.meshes.push(x); return x; };
    const g = strip(K, false), hair = core => {
      const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0, envMapIntensity: 0.3, side: THREE.DoubleSide, transparent: !core, depthWrite: core }); m.forceSinglePass = true;
      m.onBeforeCompile = s => {
        Object.assign(s.uniforms, U);
        s.vertexShader = s.vertexShader.replace('void main() {', COMMON(K, lash, loose) + 'varying vec4 vFine; varying vec4 vHair; varying vec3 vRun; varying vec4 vMore;\nvoid main() {\n\thairFrame(); int ring = int( position.y + 0.5 );')
          .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = hN;').replace('#include <begin_vertex>', `vec3 transformed = hairAt( ring ), along = hairAt( ring + 1 ) - hairAt( ring - 1 );`)
          .replace('#include <project_vertex>', `#include <project_vertex>
	{
		float t = position.y / float( K - 1 ), grown = t * h5.x; vRun = normalize( mat3( modelViewMatrix ) * along + vec3( 1e-9 ) );
		vec4 ahead = projectionMatrix * ( mvPosition + vec4( vRun * 0.0005, 0.0 ) );
		vec2 run = ( ahead.xy / ahead.w - gl_Position.xy / gl_Position.w ) * uView; run /= max( length( run ), 1e-5 );
		float real = h1.z * ( taper( grown )${lash ? '' : ' * ( h5.x < 0.995 ? pow( max( 0.0, 1.0 - pow( t, 4.0 ) ), 0.7 ) : 1.0 )'} + h4.w * ${lash ? '( 0.35 + 0.65 * smoothstep( 1.0, 0.75, t ) ) * smoothstep( 0.0, 0.18, t )' : '( 1.0 - t )'} ) * projectionMatrix[ 1 ][ 1 ] * uView.y * 0.5 / - mvPosition.z, half1 = max( real, 0.5 );${lash || loose ? '' : ' { float on = h3.w * uLit * smoothstep( h5.y - 0.10, h5.y + 0.06, t ); real = mix( real, max( real * 1.35, 0.9 ), on ); half1 = max( real, 0.5 ); }'}
		// a hair lies on the skin; a hair's breadth towards the viewer keeps its soft edge out of it
		vec4 near = projectionMatrix * ( mvPosition + vec4( 0.0, 0.0, 0.00022${lash ? ' + ( h0.w > 3.5 && h0.w < 4.5 ? 0.0 : 0.0020 * smoothstep( 0.8, 1.0, hShut ) )' : ''}, 0.0 ) ); gl_Position.z = near.z / near.w * gl_Position.w;${lash ? '   // eyes shut: the upper lashes always lie on the lower lid, also where a smile or a full cheek lifts it' : ''}
		gl_Position.xy += vec2( - run.y, run.x ) * position.x * ( half1 + 0.5 ) * 2.0 / uView * gl_Position.w;
		vFine = vec4( position.x * ( half1 + 0.5 ), real, t, grown ); vHair = vec4( h3.rgb, h4.x ); vMore = vec4( h4.y, h4.z, h4.w, ${lash || loose ? '0.0' : 'h3.w * smoothstep( h5.y - 0.10, h5.y + 0.06, t )'} );   // lit: what the player has to take away
		if ( h4.x <= 0.001 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
	}`);
        s.fragmentShader = s.fragmentShader.replace('void main() {', SPEC(lash)).replace('#include <map_fragment>', `
	hWide = smoothstep( 0.8, 2.2, vFine.y ); hAcross = clamp( vFine.x / max( vFine.y, 0.5 ), - 1.0, 1.0 );
	{ // darker where it comes out of the skin, paler and a little see-through at the end; and never the same along its length
		float t = vFine.z; diffuseColor.rgb = vHair.rgb * uTone * mix( ${lash ? '0.9, 1.15' : '0.82, 1.28'}, smoothstep( 0.05, 1.0, vFine.w ) ) * ( 1.0 + 0.10 * sin( t * 9.0 + vMore.y * 40.0 ) )${lash ? '' : ' * ( 1.0 - 0.14 * smoothstep( 0.24, 0.55, vMore.x ) )'};
		diffuseColor.rgb *= mix( 1.0, 0.62 + 0.46 * sqrt( 1.0 - hAcross * hAcross ), hWide );
		diffuseColor.a = vHair.a * clamp( max( vFine.y, 0.5 ) + 0.5 - abs( vFine.x ), 0.0, 1.0 ) * min( 1.0, vFine.y * 2.0 * ${weight.toFixed(2)} ) * smoothstep( 0.0, 0.035, t );
		if ( diffuseColor.a < 0.002 ) discard; }`)
          .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;')
          .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(/RE_Direct\( directLight, [^;]*;/g, m2 => m2 + '\n\t\t\thairLight( directLight.direction, directLight.color, geometryViewDir );'))
          .replace('#include <opaque_fragment>', `outgoingLight += hairLit - reflectedLight.directSpecular - 0.75 * reflectedLight.indirectSpecular;   // a hair has its own glint, not that of a flat surface\n${lash || loose ? '' : 'outgoingLight = mix( outgoingLight, vec3( 1.25, 0.74, 0.16 ), 0.92 * uLit * vMore.w );'}
#include <opaque_fragment>`);
        veil(s, FADED + (core ? '\n\tif ( diffuseColor.a < 0.985 ) discard; diffuseColor.a = 1.0;' : '\n\tif ( diffuseColor.a >= 0.985 || diffuseColor.a < 0.002 ) discard;'));
      }; m.customProgramCacheKey = () => 'strand2' + K + lash + loose + weight + core; return m;
    };
    this.core = make(g, hair(true), 0); this.edge = make(g, hair(false), order); this.core.receiveShadow = this.edge.receiveShadow = true;
    if (loose) return;
    // ---- what it does to the skin
    const sm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: {},
      vertexShader: `${COMMON(K, lash, loose)} varying vec4 vS; varying vec2 vQ; varying vec3 vUp;
void main() {
	hairFrame(); vec3 transformed; vS = vec4( 0.0 ); vUp = vec3( 0.0 ); vQ = position.xz; float sun = max( dot( uSun, hN ), 0.42 ); vec3 drift = - ( uSun - hN * dot( uSun, hN ) ) / sun;
	if ( position.y > 50.0 ) { ${lash ? 'h5.z = 0.0; h5.w = 0.6;' : ''} vec4 h6 = hs( 6 ); float r = 0.00016 + 0.0010 * max( h5.z, h6.w ); transformed = hRoot + ( hT * position.x + hB * position.z ) * r + hN * 0.00002; vec4 mv = modelViewMatrix * vec4( transformed, 1.0 ); mv.z += 0.00012; gl_Position = projectionMatrix * mv; vS = vec4( 1.0, h5.z, r, h4.x * h5.w ); vUp = vec3( dot( uSun, hT ), dot( uSun, hB ), h6.w ); if ( h5.z <= 0.001 && h6.w <= 0.001 && h4.x * h5.w <= 0.001 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); }
	else {
		int ring = int( position.y + 0.5 ); float t = position.y / float( K - 1 ), high = max( 0.0, raw( ring ).w ); ${lash ? `
		#define onSkin( k ) ( hRoot + hT * raw2( k, 2 ).x + hB * raw2( k, 2 ).y + hN * raw2( k, 2 ).z + drift * min( raw2( k, 2 ).w, 0.0020 ) )
		high = raw2( ring, 2 ).w; transformed = onSkin( ring ); vec3 n0 = onSkin( ring + 1 ), n1 = onSkin( ring - 1 );` : `vec3 p0 = hairAt( ring ); transformed = p0 + ( drift * min( high, 0.0012 ) - hN * high );
		vec3 n0 = hairAt( ring + 1 ) + ( drift * min( raw( ring + 1 ).w, 0.0012 ) - hN * raw( ring + 1 ).w ), n1 = hairAt( ring - 1 ) + ( drift * min( raw( ring - 1 ).w, 0.0012 ) - hN * raw( ring - 1 ).w );`}
		vec4 mv = modelViewMatrix * vec4( transformed, 1.0 ); vec3 run3 = normalize( mat3( modelViewMatrix ) * ( n0 - n1 ) + vec3( 1e-9 ) ); gl_Position = projectionMatrix * mv; vec4 ahead = projectionMatrix * ( mv + vec4( run3 * 0.0005, 0.0 ) );
		vec2 run = ( ahead.xy / ahead.w - gl_Position.xy / gl_Position.w ) * uView; run /= max( length( run ), 1e-5 ); float px = projectionMatrix[ 1 ][ 1 ] * uView.y * 0.5 / - mv.z, thick = h1.z * taper( t * h5.x ), wide = ( thick * 1.15 + high * 0.30 + 0.00003 ) * px, half1 = max( wide, 0.7 );
		vec4 near = projectionMatrix * ( mv + vec4( 0.0, 0.0, 0.00016, 0.0 ) ); gl_Position.z = near.z / near.w * gl_Position.w; gl_Position.xy += vec2( - run.y, run.x ) * position.x * half1 * 2.0 / uView * gl_Position.w;
		vS = vec4( 0.0, h4.x * h5.w * ${lash ? 'smoothstep( 0.75, 1.0, hShut ) * exp( - high * 700.0 ) *' : ''} min( 1.0, thick * px * 1.5 / half1 ) * smoothstep( 1.0, 0.7, t ), t, 0.0 ); if ( h4.x * h5.w <= 0.001 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
	}
	#include <fog_vertex>
}`,
      fragmentShader: `varying vec4 vS; varying vec2 vQ; varying vec3 vUp; uniform float uShade, uDeep;
void main() {
	vec3 outgoingLight; vec4 diffuseColor = vec4( 1.0 ); vec3 f = vec3( 1.0 );
	if ( vS.x > 0.5 ) { float d = length( vQ ) * vS.z / 0.00016; if ( length( vQ ) > 1.0 ) discard; float hole = smoothstep( 1.0, 0.15, d ) * max( vS.w * 0.42 * uShade, vS.y * 0.55 ), halo = exp( - d * d * 0.16 ) * smoothstep( 1.0, 0.7, length( vQ ) ) * vS.y; f = mix( vec3( 1.0 ), mix( vec3( 0.40, 0.25, 0.21 ), vec3( 0.44, 0.35, 0.31 ), uDeep ), hole ) * mix( vec3( 1.0 ), mix( vec3( 0.97, 0.66, 0.62 ), vec3( 0.84, 0.69, 0.63 ), uDeep ), halo * 0.8 );
		// goose flesh: a small round hill, light on the side of the sun and dark behind it
		if ( vUp.z > 0.0 ) { vec2 q = vQ * vS.z / 0.00042; float hill = exp( - dot( q, q ) ); f *= 1.0 + vUp.z * hill * ( 0.62 * dot( q, vUp.xy ) * 1.7 + 0.05 ); } }
	else { float a = vS.y * exp( - vQ.x * vQ.x * 2.6 ) * smoothstep( 1.0, 0.75, abs( vQ.x ) ) * uShade; f = mix( vec3( 1.0 ), vec3( 0.52, 0.36, 0.30 ), a * 0.80 ); }
	#include <opaque_fragment>
	gl_FragColor = vec4( mix( vec3( 1.0 ), f, diffuseColor.a ), 1.0 );
}`
    });
    sm.onBeforeCompile = s => { Object.assign(s.uniforms, U); veil(s, FADED); }; sm.customProgramCacheKey = () => 'strand-shade' + K + lash; sm.forceSinglePass = true; sm.toneMapped = false; this.shade = make(strip(K, !lash), sm, order - 0.5);
  }
  /** Once a frame, after the bones have moved. */
  update(mesh, eyes, sun, shut) {
    const n = this.set.n; for (const m of this.meshes) m.geometry.instanceCount = n; this.group.visible = n > 0; this.set.upload(); const inv = (this._i ??= new THREE.Matrix4()).copy(mesh.matrixWorld).invert();
    eyes.forEach((e, i) => this.U.uEye.value[i].setFromMatrixPosition(e.node.matrixWorld).applyMatrix4(inv)); this.U.uShut.value.set(shut[0], shut[1]); this.U.uSun.value.copy(sun).transformDirection(inv);
  }
  dispose() { for (const m of this.meshes) { m.geometry.dispose(); m.material.dispose(); } this.group.removeFromParent(); }
}
