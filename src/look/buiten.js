import * as THREE from 'three';

/*
 * The canal outside: the nodes view_* of salon.glb (made by blender/buiten). Everything has its own light in it, so nothing here is lit; what stands far away is a rendered picture at its real place, what
 * stands on the own quay is real. It is drawn after the room, in the order of ORDE, and lies behind everything in depth: only what the windows and the open street door leave free costs anything.
 * A little lives by itself: the water, the leaves, a canal cruiser and somebody on a bike. They follow the clock, no matter who draws the picture.
 */
const LICHT = 3.7;                              // how bright outside is in the picture, one number for all of it
const ORDE = { lucht: -60, ver: -59, fietser: -58, bomen: -57, water: -56, kade: -55, boot: -54, grond: -53, dicht: -52, blad: -51 };
const BOOT = { y: 20, van: -95, tot: 34, v: 1.7, wacht: 95 }, FIETS = { van: -72, tot: 27, v: 4.3, wacht: 41 };   // along the canal in metres, metres a second, seconds until the next one
const U = { uT: { value: 0 }, uBoot: { value: -99 }, uBootK: { value: 0 }, uFiets: { value: -99 }, uFietsF: { value: 0 }, uFietsK: { value: 1 }, tGolf: { value: null } };

/** For tests: seconds to put the clock of outside forward. */
export const klok = { bij: 0 };

/** Small waves as slopes, the same on every side: a picture that repeats. */
function golven(n = 128) {
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, X = new Float32Array(n * n), Y = new Float32Array(n * n), d = new Uint8Array(n * n * 4); let e = 0;
  for (let w = 0; w < 46; w++) {
    const k = 2 + 22 * r() ** 1.5, a = r() * 6.2832, kx = Math.round(k * Math.cos(a)), ky = Math.round(k * Math.sin(a)), p = r() * 6.2832, h = (0.5 + r()) * Math.hypot(kx, ky) ** -0.25; if (!kx && !ky) continue;
    const l = Math.hypot(kx, ky); for (let j = 0, i = 0; j < n; j++) for (let q = 0; q < n; q++, i++) { const c = h * Math.cos((q * kx + j * ky) / n * 6.2832 + p); X[i] += c * kx / l; Y[i] += c * ky / l; }
  }
  for (let i = 0; i < n * n; i++) e += X[i] ** 2 + Y[i] ** 2; e = 127 / (3.2 * Math.sqrt(e / n / n / 2)); for (let i = 0; i < n * n; i++) { d[i * 4] = 128 + X[i] * e; d[i * 4 + 1] = 128 + Y[i] * e; d[i * 4 + 2] = 128; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

const EIGEN = { water: 1, boot: 1, fietser: 1, bomen: 1, blad: 1 };
/** A material that gives off what is painted on it. soort: a key of ORDE; maal: what the picture was divided by. */
function verf(m, soort, maal, K) {
  const dicht = soort === 'grond' || soort === 'dicht' || soort === 'blad', kl = soort === 'dicht', o = new THREE.MeshBasicMaterial({ name: m.name, map: m.emissiveMap, transparent: true, depthWrite: dicht, fog: false, side: THREE.DoubleSide, forceSinglePass: true, vertexColors: m.vertexColors });
  o.color.setScalar(maal * LICHT); if (soort === 'lucht' || soort === 'water' || soort === 'grond' || kl) o.blending = THREE.NoBlending;
  if (soort === 'grond') { o.lightMap = m.aoMap; o.lightMapIntensity = 1; }
  if (soort === 'blad') { o.alphaTest = 0.42; o.alphaToCoverage = true; o.blending = THREE.CustomBlending; o.blendSrc = THREE.OneFactor; o.blendDst = THREE.ZeroFactor; o.blendSrcAlpha = THREE.ZeroFactor; o.blendDstAlpha = THREE.OneFactor; }   // the picture keeps its own alpha
  o.userData.look = o.userData.noFill = 1;
  o.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); let v = s.vertexShader, f = s.fragmentShader; const vb = (a, b) => { v = v.replace(a, b); }, fb = (a, b) => { f = f.replace(a, b); };
    // depth: behind the room and the hall, and among each other still in the right order
    vb('#include <project_vertex>', `#include <project_vertex>\n\tgl_Position.z = ${dicht ? '0.99990 * gl_Position.w - 0.0042' : '0.99995 * gl_Position.w'};`);
    fb('#include <color_fragment>', '#ifdef USE_COLOR\n\tdiffuseColor.rgb *= vColor.rgb * vColor.rgb;\n#elif defined( USE_COLOR_ALPHA )\n\tdiffuseColor.rgb *= vColor.rgb * vColor.rgb;\n#endif');
    if (soort === 'grond') fb('lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI', `lightMapTexel.rgb * lightMapTexel.rgb * ${K.KG.toFixed(2)}`);
    if (EIGEN[soort]) vb('#include <common>', '#include <common>\nuniform float uT, uBoot, uFiets, uFietsK;');
    if (soort === 'boot') { vb('#include <begin_vertex>', '#include <begin_vertex>\n\ttransformed.x += uBoot; transformed.y += 0.02 * sin( uT * 0.9 );'); fb('#include <common>', '#include <common>\nuniform float uBootK;'); fb('#include <map_fragment>', '#include <map_fragment>\n\tdiffuseColor.a *= uBootK;'); }
    if (soort === 'fietser') { vb('#include <begin_vertex>', '#include <begin_vertex>\n\ttransformed.x = transformed.x * uFietsK + uFiets;'); fb('#include <common>', '#include <common>\nuniform float uFietsF;'); fb('#include <map_fragment>', '\tdiffuseColor *= texture2D( map, vec2( ( clamp( vMapUv.x, 0.004, 0.996 ) + uFietsF ) * 0.125, vMapUv.y ) );'); }
    if (soort === 'bomen') { fb('#include <common>', '#include <common>\nuniform float uT;'); fb('#include <map_fragment>', /* glsl */`
	{ vec2 q = vMapUv; float w = smoothstep( 0.72, 0.30, q.y ), p = q.x * 40.0 + q.y * 23.0; q += w * vec2( 0.0007, 0.0010 ) * vec2( sin( uT * 1.3 + p ) + 0.6 * sin( uT * 2.9 + p * 2.3 ), sin( uT * 1.7 + p * 1.6 ) ); diffuseColor *= texture2D( map, q ); }`); }
    if (soort === 'blad') vb('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
	{ vec3 q = ( modelMatrix * instanceMatrix * vec4( transformed, 1.0 ) ).xyz; float g = 0.6 + 0.4 * sin( uT * 0.37 + q.x * 0.2 ); transformed += g * vec3( 0.0012, 0.0009, 0.0012 ) * vec3( sin( uT * 1.5 + q.x * 2.1 + q.y ), sin( uT * 2.2 + q.z * 2.7 ), sin( uT * 1.8 + q.z * 1.9 + q.y * 1.3 ) ); }`);
    if (soort === 'water') {
      vb('#include <common>', '#include <common>\nvarying vec3 vW;'); vb('#include <project_vertex>', '#include <project_vertex>\n\tvW = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
      fb('#include <common>', `#include <common>\nvarying vec3 vW; uniform sampler2D tGolf; uniform float uT, uBoot, uBootK;`);
      // looks up what the water mirrors: a picture of the whole other side, seen from the quay, put back at its real distance; and the bridge and the cruiser, which are not in it
      fb('#include <map_fragment>', /* glsl */`
	{
		vec3 V = normalize( vW - cameraPosition ); float d = distance( vW, cameraPosition ); vec2 p = vW.xz;
		vec2 g = texture2D( tGolf, p / 7.3 + uT * vec2( 0.013, 0.008 ) ).xy + 0.8 * texture2D( tGolf, vec2( p.y, - p.x ) / 2.9 + uT * vec2( - 0.021, 0.026 ) ).xy + 0.9 * texture2D( tGolf, vec2( p.x + p.y, p.y - p.x ) / 27.0 + uT * vec2( 0.004, - 0.006 ) ).xy - 2.7 * 0.502;
		g *= 0.105 * ( 0.55 + 0.45 * smoothstep( 0.35, 0.65, texture2D( tGolf, p / 61.0 + uT * 0.0015 ).x ) ); vec3 n = normalize( vec3( - g.x, 1.0, - g.y ) ), R = reflect( V, n ); R.y = abs( R.y ) + 0.004;
		vec3 A = vec3( vW.x, vW.y, - vW.z ), D = vec3( R.x, R.y, - R.z ); float tn = D.z > 0.01 ? ( 33.5 - A.z ) / D.z : 400.0, to = D.x > 0.01 ? ( 28.5 - A.x ) / D.x : 400.0, t = min( tn > 0.0 ? tn : 400.0, to > 0.0 ? to : 400.0 );
		vec3 Q = A + D * t; vec2 q = Q.xz - vec2( - 1.0, 1.0 ); float az = degrees( atan( q.x, q.y ) );
		vec3 c = texture2D( map, vec2( clamp( ( az + 80.0 ) / 245.0, 0.002, 0.998 ), clamp( 1.0 - ( Q.y + 1.5 ) / length( q ) / 0.8, 0.004, 0.996 ) ), 1.0 ).rgb;
		// the bridge
		float tb = abs( D.z ) > 0.01 ? ( ( D.z > 0.0 ? 3.7 : 8.3 ) - A.z ) / D.z : - 1.0, bx = A.x + D.x * tb, bh = A.y + D.y * tb, dek = - 0.05 + 1.15 * sin( 3.1416 * clamp( ( bx - 7.7 ) / 18.0, 0.0, 1.0 ) );
		float brug = tb > 0.0 ? smoothstep( 7.5, 7.9, bx ) * smoothstep( 25.9, 25.5, bx ) * smoothstep( dek + 0.12, dek - 0.12, bh ) : 0.0; if ( A.z > 3.7 && A.z < 8.3 && A.x > 7.7 ) brug = 1.0;
		c = mix( c, vec3( 0.026, 0.017, 0.012 ), brug * 0.94 );
		// the cruiser
		float ts = abs( D.z ) > 0.01 ? ( ${BOOT.y.toFixed(1)} - A.z ) / D.z : - 1.0, sx = A.x + D.x * ts - uBoot, sh = A.y + D.y * ts + 1.55; if ( ts > 0.0 ) { float in_ = smoothstep( 9.6, 8.2, abs( sx ) ) * smoothstep( 2.5, 1.9, sh ) * uBootK; c = mix( c, mix( vec3( 0.012, 0.015, 0.02 ), mix( vec3( 0.07, 0.078, 0.085 ), vec3( 0.17, 0.155, 0.135 ), smoothstep( 1.6, 2.1, sh ) ), smoothstep( 0.75, 1.1, sh ) ), in_ * 0.9 ); }
		float mu = clamp( dot( - V, n ), 0.0, 1.0 ), F = 0.02 + 0.98 * pow( 1.0 - mu, 5.0 );
		diffuseColor.rgb = diffuse * mix( vec3( 0.0135, 0.0145, 0.0085 ), c, F );
		float haze = 0.92 * ( 1.0 - exp( - pow( max( d - 25.0, 0.0 ) / 300.0, 1.3 ) ) ); diffuseColor.rgb = mix( diffuseColor.rgb, diffuse / ${K.KS.toFixed(2)} * vec3( 1.0, 0.86, 0.68 ), haze ); diffuseColor.a = 1.0;
	}`);
    }
    s.vertexShader = v; s.fragmentShader = f;
  };
  o.customProgramCacheKey = () => 'buiten-' + soort; return o;
}

const SOORT = [[/lucht/, 'lucht'], [/^view_(back|side)_low/, 'water'], [/bomen/, 'bomen'], [/kade/, 'kade'], [/grond/, 'grond'], [/boot/, 'boot'], [/fietser/, 'fietser'], [/loof/, 'blad'], [/^view_(back|side)$/, 'ver'], [/./, 'dicht']];
const loop = (t, B) => { const L = (B.tot - B.van) / B.v, n = Math.floor(t / (L + B.wacht)), r = t - n * (L + B.wacht); return { n, on: r < L, x: B.van + r * B.v }; };

/** Dresses the view_* nodes of the salon. Gives false when the file still has the old view. */
export function buiten(group) {
  const back = group.getObjectByName('view_back'), K = back?.userData; if (!K?.KG) return false;
  U.tGolf.value ||= golven(); const nodes = group.children.filter(o => /^view_/.test(o.name)), klaar = new Map(), vormen = new Map(), S = new THREE.Vector2(); let lucht = null; group.updateMatrixWorld(true);
  for (const n of nodes) {
    const soort = SOORT.find(([r]) => r.test(n.name))[1]; n.traverse(o => {
      if (!o.isMesh) return; const key = o.material.uuid + soort; if (!klaar.has(key)) { const m = o.material, t = !!m.emissiveMap; klaar.set(key, verf(m, soort, { lucht: K.KL, water: K.KS, grond: 1, dicht: t ? K.KT : K.K, blad: K.K * 2 }[soort] || K.K, K)); }
      o.material = klaar.get(key); o.renderOrder = ORDE[soort]; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; if (soort === 'lucht') lucht = o;
      if (soort === 'dicht' || soort === 'blad') (vormen.get(o.geometry) || vormen.set(o.geometry, []).get(o.geometry)).push(o);
    });
  }
  // the same bike, lamp post or tree at many places: one call
  const terug = new THREE.Matrix4().copy(group.matrixWorld).invert(); for (const [g, l] of vormen) {
    const I = new THREE.InstancedMesh(g, l[0].material, l.length), M = new THREE.Matrix4(); l.forEach((o, i) => I.setMatrixAt(i, M.multiplyMatrices(terug, o.matrixWorld))); I.name = l[0].name; I.renderOrder = l[0].renderOrder; I.frustumCulled = false; for (const o of l) o.removeFromParent(); group.add(I);
  }
  for (const n of nodes) if (!n.isMesh && n.parent) { let leeg = true; n.traverse(o => { if (o.isMesh) leeg = false; }); if (leeg) n.removeFromParent(); }
  if (lucht) lucht.onBeforeRender = () => {      // the first of them to be drawn
    const t = performance.now() / 1000 + klok.bij; if (t - U.uT.value < 0.004 && t > U.uT.value) return; U.uT.value = t;
    const b = loop(t + 163, BOOT); U.uBoot.value = b.on ? b.x : -300; U.uBootK.value = THREE.MathUtils.smoothstep(BOOT.tot - b.x, 0, 7);
    const f = loop(t + 14, FIETS), heen = f.n % 2 === 0; U.uFietsK.value = heen ? 1 : -1; U.uFiets.value = !f.on ? -300 : heen ? f.x : FIETS.tot + FIETS.van - f.x; U.uFietsF.value = Math.floor(t * 8.8) % 8;
  };
  return true;
}
