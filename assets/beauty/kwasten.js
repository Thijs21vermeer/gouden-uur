// The make-up tools after loading: thousands of real hairs on every brush, colour on what works, stones that sparkle.
//   import { kwasten } from '../../../assets/beauty/kwasten.js';  const K = await kwasten(gltf.scene, scene, { fewer: AANRAAK });
//   K.zet('kwast_blos', { colour, load: 0..1, press: 0..1, drag: Vector3 | null, wet: 0..1 });   every frame, or when something changes
// A hair is one curved line of twelve triangles that turns to the camera on the card, so a powder brush of nine thousand hairs costs one draw call and nothing in the file.
// press: the hairs meet the skin (the plane y = 0 of the tool), bend away and spread. drag: speed of the stroke in the space of the tool (m/s), the tips stay behind.
import * as THREE from 'three';
import { finish } from './finish.js';

const lin = h => new THREE.Color(h), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), at = (l, u) => { const x = clamp(u) * (l.length - 1), i = Math.min(l.length - 2, Math.floor(x)); return l[i] + (l[i + 1] - l[i]) * (x - i); };
const SEG = 6;
let strip; const strook = () => { if (strip) return strip; const p = [], i = []; for (let k = 0; k <= SEG; k++) p.push(k / SEG, -1, 0, k / SEG, 1, 0); for (let k = 0; k < SEG; k++) { const a = k * 2; i.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } return (strip = { p: new Float32Array(p), i }); };

/** The hairs of one brush as bezier lines: from the sleeve to the tip, inside the shape in its extras. */
function tuft(h, few) {
  const n = Math.round(h.n * (few ? 0.55 : 1)), dik = h.r * (few ? 1.3 : 1), A = new Float32Array(n * 3), B = new Float32Array(n * 3), C = new Float32Array(n * 3), D = new Float32Array(n * 3), E = new Float32Array(n * 4); let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, N = () => (R() + R() + R() - 1.5) * 0.9;
  for (let i = 0; i < n; i++) {
    // most hairs lie at the outside, where they are seen; the dark core fills the inside
    const q = Math.sqrt(R() < 0.52 ? 0.66 + 0.34 * R() : R()), th = R() * Math.PI * 2, s = Math.sin(th), c = Math.cos(th), kr = h.krul * 0.045 * h.L, wx = N() * kr, wz = N() * kr, kort = R() < 0.12 ? 0.86 + 0.10 * R() : 1 - 0.035 * R() * R(), end = Math.max(0.2, (1 - h.dome * q ** h.pw - h.slant * (0.5 + 0.5 * q * s)) * kort);
    const P = (t, w) => { const u = t * end; return [q * s * at(h.bx, u) + wx * w, h.L * (1 - u), q * c * at(h.bz, u) + wz * w]; }, p0 = P(-0.0, 0), p1 = P(1 / 3, 0.25), p2 = P(2 / 3, 0.6), p3 = P(1, 1); p0[1] += 0.0012;
    // through these four points: the two handles of the bezier in between
    for (let k = 0; k < 3; k++) { A[i * 3 + k] = p0[k]; B[i * 3 + k] = (-5 * p0[k] + 18 * p1[k] - 9 * p2[k] + 2 * p3[k]) / 6; C[i * 3 + k] = (2 * p0[k] - 9 * p1[k] + 18 * p2[k] - 5 * p3[k]) / 6; D[i * 3 + k] = p3[k]; }
    E[i * 4] = q; E[i * 4 + 1] = 0.72 + 0.42 * R(); E[i * 4 + 2] = R(); E[i * 4 + 3] = dik * (0.8 + 0.45 * R());
  }
  const r = Math.max(...h.bx, ...h.bz); return lijnen(n, A, B, C, D, E, new THREE.Sphere(new THREE.Vector3(0, h.L / 2, 0), h.L * 0.6 + r * 1.4));
}
function lijnen(n, A, B, C, D, E, bol) {
  const S = strook(), g = new THREE.InstancedBufferGeometry(); g.instanceCount = n; g.setAttribute('position', new THREE.BufferAttribute(S.p, 3)); g.setIndex(S.i); for (const [k, a, m] of [['hA', A, 3], ['hB', B, 3], ['hC', C, 3], ['hD', D, 3], ['hE', E, 4]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(a, m));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(S.p.length), 3)); g.boundingSphere = bol; return g;
}

const DEFORM = `
uniform vec3 uSleep, uTint; uniform float uDruk, uLen, uLading, uNat;
// what the skin does to the hairs: everything under the plane y = 0 is pushed up to it and slides outward; the tips stay behind in the stroke
vec3 buig( vec3 p, float t, float r ) {
  float w = t * t; p.xz += uSleep.xz * w * ( .35 + .65 * t ); p.y += dot( uSleep.xz, uSleep.xz ) * w * .9 / uLen;
  float diep = uDruk * uLen * .26, y = p.y - diep * ( 1. - ( 1. - t ) * ( 1. - t ) * .55 ) * smoothstep( 0., .55, t ), onder = max( 0., .0003 + .0010 * r - y );
  vec2 uit = p.xz + vec2( 1e-5 ); p.xz += normalize( uit ) * onder * .75 * smoothstep( .0, .004, length( uit ) ) + uSleep.xz * onder * 8.; p.y = y + onder; p.y += diep; return p;
}`;
/** The bristles of a wire brush (mascara, brows): through the wire, in a double spiral. */
function spiraal(h, few) {
  const n = Math.round(h.n * (few ? 0.6 : 1)), A = new Float32Array(n * 3), B = new Float32Array(n * 3), C = new Float32Array(n * 3), D = new Float32Array(n * 3), E = new Float32Array(n * 4); let seed = 11; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, N = () => (R() + R() + R() - 1.5) * 0.9;
  for (let i = 0; i < n; i++) {
    const t = clamp((i + N() * 0.7) / n), a = t * h.turns * Math.PI * 2 + (i % 2) * Math.PI + N() * 0.16, r = h.r * at(h.prof, t) * (0.92 + 0.12 * R()), s = Math.sin(a), c = Math.cos(a), y = h.y0 + 0.0007 + t * h.L, e = N() * 0.10 * r, f = N() * 0.10 * r, P = u => [s * r * u + c * e * u * u, y + (h.back * r + f) * u * u, c * r * u - s * e * u * u], l = [P(0.05), P(0.36), P(0.68), P(1)];
    for (let k = 0; k < 3; k++) { A[i * 3 + k] = l[0][k]; B[i * 3 + k] = l[1][k]; C[i * 3 + k] = l[2][k]; D[i * 3 + k] = l[3][k]; } E[i * 4] = 1; E[i * 4 + 1] = 0.7 + 0.5 * R(); E[i * 4 + 2] = R(); E[i * 4 + 3] = h.dik * (few ? 1.25 : 1) * (0.85 + 0.4 * R());
  }
  return lijnen(n, A, B, C, D, E, new THREE.Sphere(new THREE.Vector3(0, h.y0 + h.L / 2, 0), h.L * 0.6 + h.r));
}
/** three's own material, so that lamps, shadows and the light of the room stay right; only the shape of the hair is ours. */
function hairStuff(h, U, draad = 0) {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.46, metalness: 0, side: THREE.DoubleSide }), k = h.kleur.map(lin); m.name = 'kwasthaar'; Object.assign(U, { uK0: { value: k[0] }, uK1: { value: k[1] }, uK2: { value: k[2] } });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 hA, hB, hC, hD; attribute vec4 hE; varying vec4 vH; varying float vHoog; varying vec3 vBol, vLijn; ${DEFORM}
      vec3 lijn( float t ) { float u = 1. - t; return u * u * u * hA + 3. * u * u * t * hB + 3. * u * t * t * hC + t * t * t * hD; }`)
      .replace('#include <beginnormal_vertex>', `
        float hT = position.x; vec3 hP = buig( lijn( hT ), hT, hE.z ), hQ = buig( lijn( min( 1., hT + .06 ) ), min( 1., hT + .06 ), hE.z ), hO = buig( lijn( hT - .06 ), max( 0., hT - .06 ), hE.z ), hTa = normalize( hQ - hO + vec3( 0., 1e-7, 0. ) );
        vec3 hOog = ( inverse( modelViewMatrix ) * vec4( 0., 0., 0., 1. ) ).xyz, hZij = normalize( cross( hTa, hOog - hP ) ), objectNormal = normalize( cross( hZij, hTa ) );
        vBol = normalize( normalMatrix * vec3( hP.x, ${draad === 3 ? '( hP.y - .004 ) * 2.' : draad ? '0.' : '( uLen * .55 - hP.y ) * .35'}, hP.z ) ); vLijn = normalize( normalMatrix * hZij );`)
      .replace('#include <begin_vertex>', `
        vec4 hMv = modelViewMatrix * vec4( hP, 1. ); float hPix = -hMv.z / ( projectionMatrix[1][1] * 900. ), hW = hE.w * mix( 1.15, .30, smoothstep( .55, 1., hT ) );
        vec3 transformed = hP + hZij * position.y * max( hW, hPix * .62 ); vH = vec4( hT, hE.x, hE.y, position.y ); vHoog = hA.y;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vH; varying float vHoog; varying vec3 vBol, vLijn; uniform vec3 uK0, uK1, uK2, uTint; uniform float uLading, uNat, uHoog;`)
      .replace('#include <map_fragment>', `
        vec3 hK = vH.x < .5 ? mix( uK0, uK1, vH.x * 2. ) : mix( uK1, uK2, smoothstep( 0., 1., vH.x * 2. - 1. ) ); hK *= vH.z * mix( 1., .82, abs( vH.w ) );
        float hOp = uLading * smoothstep( mix( .74, .40, uLading ), 1., vH.x + ( vH.z - .93 ) * .30 ); hK = mix( hK, uTint * ( .80 + .25 * vH.z ), min( .94, hOp ) );
        float hDicht = mix( .20, 1., smoothstep( 0., .42, vH.x ) ) * mix( .50, 1., smoothstep( .35, .98, vH.y ) ); hK *= mix( hDicht, 1., smoothstep( .80, 1., vH.x ) * .75 );
        ${draad ? 'hOp = uLading; hK = mix( uK0, uK2, vH.x * .5 ) * vH.z * mix( .55, 1., smoothstep( .1, .9, vH.x ) );' : ''} ${draad === 3 ? 'hOp = uLading * smoothstep( uHoog * 1.2, uHoog * .2, vHoog ) * .9; hK = mix( uK1 * vH.z, uTint, hOp );' : ''} ${draad === 2 ? 'hK = mix( hK, uTint * vH.z * mix( .6, 1.1, vH.x ), .92 );' : ''} diffuseColor.rgb = hK;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( mix( .44, .88, hOp ), .16, uNat * smoothstep( .45, .8, vH.x ) );')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize( mix( normalize( vBol ), normal, .42 ) + vLijn * vH.w * .62 );');
  };
  m.customProgramCacheKey = () => 'kwasthaar' + draad; return m;
}
/** The dark core inside bends along. */
function kernStuff(m, U) { m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${DEFORM}`).replace('#include <begin_vertex>', 'vec3 transformed = buig( position, clamp( 1. - position.y / uLen, 0., 1. ), .5 );').replace('uTint;', 'uTint; varying float vT;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vT = 1. - position.y / uLen;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTint; uniform float uLading; varying float vT;').replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix( diffuseColor.rgb, uTint * .7, min( .9, uLading * smoothstep( .55, 1., vT ) ) );'); }; m.customProgramCacheKey = () => 'kwastkern'; return m; }

/** Loose fibres standing out of a soft surface (puff, cotton): otherwise its edge is a hard line. */
function dons(mesh, n, lang, dik) {
  const p = mesh.geometry.attributes.position, q = mesh.geometry.attributes.normal, ix = mesh.geometry.index, T = ix.count / 3, som = new Float32Array(T), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Vector3(), z = new THREE.Vector3(); let t = 0; for (let i = 0; i < T; i++) { a.fromBufferAttribute(p, ix.getX(i * 3)); b.fromBufferAttribute(p, ix.getX(i * 3 + 1)); c.fromBufferAttribute(p, ix.getX(i * 3 + 2)); som[i] = t += b.sub(a).cross(c.sub(a)).length(); }
  const A = new Float32Array(n * 3), B = new Float32Array(n * 3), C = new Float32Array(n * 3), D = new Float32Array(n * 3), E = new Float32Array(n * 4); let seed = 5; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    const w = R() * t; let lo = 0, hi = T - 1; while (lo < hi) { const k = (lo + hi) >> 1; som[k] < w ? lo = k + 1 : hi = k; } let u = R(), v = R(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const i0 = ix.getX(lo * 3), i1 = ix.getX(lo * 3 + 1), i2 = ix.getX(lo * 3 + 2);
    a.fromBufferAttribute(p, i0).multiplyScalar(1 - u - v).addScaledVector(b.fromBufferAttribute(p, i1), u).addScaledVector(b.fromBufferAttribute(p, i2), v); m.fromBufferAttribute(q, i0).add(b.fromBufferAttribute(q, i1)).add(b.fromBufferAttribute(q, i2)).normalize(); const l = lang * (0.35 + 0.65 * R()); z.set(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(l * 1.5);
    const P = (f, g, h) => [a.x + m.x * l * f + z.x * g + z.y * h, a.y + m.y * l * f + z.y * g + z.z * h, a.z + m.z * l * f + z.z * g + z.x * h], L = [P(-0.05, 0, 0), P(0.45, 0.15, 0.1), P(0.75, 0.55, -0.15), P(0.85, 1, 0.1)]; for (let k = 0; k < 3; k++) { A[i * 3 + k] = L[0][k]; B[i * 3 + k] = L[1][k]; C[i * 3 + k] = L[2][k]; D[i * 3 + k] = L[3][k]; } E[i * 4] = 1; E[i * 4 + 1] = 0.9 + 0.14 * R(); E[i * 4 + 2] = R(); E[i * 4 + 3] = dik * (0.7 + 0.5 * R());
  }
  mesh.geometry.computeBoundingSphere(); return lijnen(n, A, B, C, D, E, mesh.geometry.boundingSphere.clone());
}
const PLUIS = { poederdons: [5200, 0.0016, 0.000028], watje: [2600, 0.0016, 0.000016], wattenstaaf: [1500, 0.0009, 0.000013] };
/** Short soft fibres on a sponge, a puff or cotton: without them the edge is a hard line. The stain of the colour sits where it touches her. */
const VLEK = { schuim: 0.013, dons: 0.007, watten: 0.0035 };
function vlekStuff(m, U, hoog) {
  U.uHoog.value = hoog; m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPl; uniform float uDruk, uLen;').replace('#include <begin_vertex>', 'vec3 transformed = position; vPl = position; { float o = max( 0., uDruk * uLen - position.y ); transformed.y += o * .96; transformed.xz *= 1. + o * 9.; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPl; uniform vec3 uTint; uniform float uLading, uHoog, uNat;').replace('#include <color_fragment>', `#include <color_fragment>
      float vR = sin( vPl.x * 1900. + sin( vPl.z * 1300. ) * 1.7 ) * sin( vPl.z * 1700. + sin( vPl.x * 900. ) * 2. ), vV = uLading * smoothstep( uHoog * ( 1.15 + .22 * vR ), uHoog * .15, vPl.y ) * ( .86 + .10 * vR ); diffuseColor.rgb = mix( diffuseColor.rgb, uTint * mix( .55, 1., dot( diffuseColor.rgb, vec3( .5 ) ) ), min( .95, vV ) );`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix( roughnessFactor, .38, uNat * vV );'); }; m.customProgramCacheKey = () => 'kwastvlek'; return m;
}
/** Cut glass with foil behind it: what falls in comes back from the facets at the back, in its own colours. */
function steenStuff(m, env, k) {
  m.envMap = env; m.envMapIntensity = k * 1.5; m.metalness = 1; m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSt;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vSt = position * 700.;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSt;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 kijk = normalize( vViewPosition ), in1 = refract( -kijk, normal, 1. / 1.55 ); float a = atan( vSt.x, vSt.z ), f = floor( a * 2.546 + ( length( vSt.xz ) > .55 ? .5 : 0. ) ); vec3 nb = normalize( ( viewMatrix * vec4( sin( f * .3927 ) * .75, .72, cos( f * .3927 ) * .75, 0. ) ).xyz );
        vec3 terug = reflect( in1, nb ); vec3 l0 = getIBLRadiance( kijk, normalize( terug + kijk ), .06 ), l1 = getIBLRadiance( kijk, normalize( terug + kijk + nb * .10 ), .06 ); reflectedLight.indirectSpecular += vec3( l0.r, mix( l0.g, l1.g, .5 ), l1.b ) * diffuseColor.rgb * .85; }`); }; m.customProgramCacheKey = () => 'kwaststeen'; return m;
}

export async function kwasten(root, scene, { fewer = false } = {}) {
  await finish(root, scene); const map = new Map(); let env = null, k = 1; root.traverse(o => { for (const m of [].concat(o.material || [])) if (m.envMap && !env) { env = m.envMap; k = m.envMapIntensity; } });
  for (const t of root.children.length === 1 && !root.children[0].isMesh && root.children[0].children.length > 9 ? root.children[0].children : root.children) {
    const U = { uSleep: { value: new THREE.Vector3() }, uDruk: { value: 0 }, uLen: { value: 0.02 }, uLading: { value: 0 }, uNat: { value: 0 }, uHoog: { value: 0.01 }, uTint: { value: new THREE.Color('#b5485a') } }, T = { t, U, own: [], doel: new THREE.Vector3() }, h = t.userData.haar; map.set(t.name, T); if (h) U.uLen.value = h.L;
    const zacht = []; t.traverse(o => {
      if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; const n = o.material.name;
      if (/^pigment/.test(n)) { o.material = n === 'pigment_steen' && env ? steenStuff(o.material.clone(), env, k) : o.material.clone(); if (/glitter|folie|parel/.test(n) && env) { o.material.envMap = env; o.material.envMapIntensity = k; } T.own.push(o); }
      else if (/^haar/.test(n) && h) o.material = kernStuff(o.material.clone(), U); else if (VLEK[n]) { U.uLen.value = { schuim: 0.010, dons: 0.004, watten: 0.0012 }[n]; o.material = vlekStuff(o.material.clone(), U, t.name === 'wattenstaaf' ? 0.007 : VLEK[n]); }
      if (/glas|goud|letters/.test(n)) o.castShadow = false; if (PLUIS[t.name] && /dons|watten/.test(n)) zacht.push(o);
    });
    if (h) { const g = new THREE.Mesh(tuft(h, fewer), hairStuff(h, U)); g.name = t.name + '_haren'; g.castShadow = false; g.receiveShadow = true; t.add(g); T.haren = g; }
    for (const o of zacht) { const [n, l, d] = PLUIS[t.name], c = o.material.color.getStyle(), g = new THREE.Mesh(dons(o, Math.round(n * (fewer ? 0.5 : 1)), l, d), hairStuff({ kleur: [c, c, c] }, U, 3)); g.name = t.name + '_pluis'; g.castShadow = false; g.receiveShadow = true; t.add(g); T.pluis = g; }
    if (t.userData.spoel) { const s = t.userData.spoel, g = new THREE.Mesh(spiraal(s, fewer), hairStuff({ kleur: s.nat ? ['#0a0809', '#0d0a0b', '#171213'] : ['#141012', '#1d1719', '#3a2f30'] }, s.nat ? U : { ...U, uDruk: { value: 0 }, uSleep: { value: new THREE.Vector3() } }, s.nat ? 2 : 1)); g.name = t.name + '_borstel'; g.castShadow = false; g.receiveShadow = true; t.add(g); T.borstel = g; if (s.nat) { U.uLen.value = s.r; U.uDruk = { value: 0 }; g.material = hairStuff({ kleur: ['#0a0809', '#0d0a0b', '#171213'] }, { ...U, uSleep: { value: new THREE.Vector3() } }, 2); U.uTint.value.set('#0d0a0b'); } }
  }
  const K = {
    map, vind: n => map.get(n)?.t || null,
    /** What a tool looks like now. For a palette: colours = one colour for each pan. */
    zet(n, { colour, load, press, drag, wet, colours, rough, metal } = {}) {
      const T = map.get(n); if (!T) return; const U = T.U; if (colour !== undefined) { U.uTint.value.set(colour); if (!colours) for (const o of T.own) o.material.color.copy(U.uTint.value); } if (load !== undefined) U.uLading.value = clamp(load); if (press !== undefined) U.uDruk.value = clamp(press); if (wet !== undefined) U.uNat.value = clamp(wet);
      if (drag !== undefined) { if (drag) T.doel.copy(drag).multiplyScalar(-0.030 * Math.sqrt(U.uLen.value / 0.03)).clampLength(0, U.uLen.value * 0.20); else T.doel.set(0, 0, 0); U.uSleep.value.lerp(T.doel, 0.22); }
      if (rough !== undefined) for (const o of T.own) o.material.roughness = rough; if (metal !== undefined) for (const o of T.own) o.material.metalness = metal;
      if (colours) for (const o of T.own) { const i = +(/pan_(\d+)$/.exec(o.name)?.[1] || 0) - 1, c = colours[i]; if (!c) continue; o.material.color.set(c.colour || c); if (c.metal !== undefined) { o.material.metalness = c.metal; o.material.roughness = c.rough ?? 0.34; } else if (c.rough !== undefined) o.material.roughness = c.rough; }
    },
    /** Hang a mask over the sheet: white is open. */
    sjabloon(mask) { const T = map.get('sjabloon'); T?.t.traverse(o => { if (o.isMesh) { o.material.alphaMap = mask; o.material.needsUpdate = true; } }); },
    dispose() { for (const T of map.values()) { for (const g of [T.haren, T.borstel, T.pluis]) { g?.geometry.dispose(); g?.material.dispose(); } for (const o of T.own) o.material.dispose(); } map.clear(); }
  };
  return K;
}
