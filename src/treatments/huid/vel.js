// The dried mask as one sheet that comes off her face: a net over her face, rows from forehead to chin. Behind the front line it has
// left the skin, turns over and runs to the hand; before it the skin itself still shows the mask (layers.glsl.js, uPeel). Head rest space, metres.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const WIDE = 1.28;

const COMMON = /* glsl */`
float vh( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float vn3( vec3 x ) { vec3 i = floor( x ), f = x - i; f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( mix( vh( i ), vh( i + vec3( 1, 0, 0 ) ), f.x ), mix( vh( i + vec3( 0, 1, 0 ) ), vh( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( vh( i + vec3( 0, 0, 1 ) ), vh( i + vec3( 1, 0, 1 ) ), f.x ), mix( vh( i + vec3( 0, 1, 1 ) ), vh( i + 1.0 ), f.x ), f.y ), f.z ); }`;

/** Rubbery film: outside the brush strokes, inside the print of her skin with what it took along. */
export function velMaterial(U) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.3, side: THREE.DoubleSide, transparent: true, depthWrite: true });
  m.userData.door = { value: 0 };   // held up: how much light comes through
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uDoor: m.userData.door, tLayAB: U.tLayAB, uMaskDry: U.uMaskDry, uMaskKind: U.uMaskKind });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aUv; attribute vec3 aRest; varying vec3 vUvV; varying vec3 vRestV;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUvV = aUv; vRestV = aRest;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform highp sampler2DArray tLayAB; uniform vec3 uMaskDry; uniform vec4 uMaskKind; uniform float uDoor; varying vec3 vUvV; varying vec3 vRestV;${COMMON}
float dik( vec2 uv, vec2 a, vec2 b ) { return textureGrad( tLayAB, vec3( uv, 1.0 ), a, b ).g; }
float binnen( vec3 p ) { return 0.00011 * vn3( p * 1450.0 ) + 0.00006 * vn3( p * 3300.0 ) + 0.00035 * vn3( p * 240.0 ); }`)
      .replace('#include <map_fragment>', `
	vec2 ux = dFdx( vUvV.xy ), uy = dFdy( vUvV.xy ); vec3 rx = dFdx( vRestV ), ry = dFdy( vRestV ); float dk = dik( vUvV.xy, ux, uy ) * vUvV.z, rand = smoothstep( 0.05, 0.16, dk ); if ( rand < 0.02 ) discard; bool in1 = ! gl_FrontFacing;
	vec3 vc = uMaskDry * ( 0.94 + 0.12 * vn3( vRestV * 2100.0 ) ); float dun = 1.0 - smoothstep( 0.14, 0.62, dk );
	if ( in1 ) { // what it took along: dust from the pores, tiny white threads, the odd hair
		float n1 = vn3( vRestV * 1450.0 ), n2 = vn3( vRestV * 760.0 + 5.0 ), t = smoothstep( 0.72, 0.86, n1 ) * smoothstep( 0.35, 0.7, n2 ); vc = mix( vc * 1.22 + 0.010, vec3( 0.74, 0.66, 0.50 ), t * 0.62 ); vc = mix( vc, vec3( 0.52, 0.43, 0.33 ), 0.10 * smoothstep( 0.45, 0.8, vn3( vRestV * 130.0 ) ) ); }
	diffuseColor.rgb = vc; diffuseColor.a = rand * mix( 1.0, 0.72, dun * ( 1.0 - uMaskKind.z ) );`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = in1 ? 0.60 : 0.44;')
      .replace('#include <normal_fragment_maps>', `
	{ vec3 g0 = normal, sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ), r1 = cross( sy, g0 ), r2 = cross( g0, sx ); float dt = dot( sx, r1 ), a0, a1, a2;
		if ( in1 ) { a0 = - binnen( vRestV ); a1 = - binnen( vRestV + rx ); a2 = - binnen( vRestV + ry ); } else { a0 = uMaskKind.x * dk; a1 = uMaskKind.x * dik( vUvV.xy + ux, ux, uy ); a2 = uMaskKind.x * dik( vUvV.xy + uy, ux, uy ); }
		vec3 gr = sign( dt ) * ( clamp( a1 - a0, -3.0e-4, 3.0e-4 ) * r1 + clamp( a2 - a0, -3.0e-4, 3.0e-4 ) * r2 ); normal = normalize( abs( dt ) * g0 - gr ); }`)
      .replace('#include <clearcoat_normal_fragment_maps>', 'clearcoatNormal = normalize( mix( clearcoatNormal, normal, 0.85 ) );')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n	material.specularColor = mix( vec3( 0.04 ), uMaskDry * 1.25, uMaskKind.z * ( in1 ? 0.5 : 1.0 ) ); material.clearcoat *= in1 ? 0.25 : 1.0;')
      // light falls through the thin rubber
      .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * ( 0.16 + 0.30 * dun ) * ( 1.0 - uMaskKind.z ) * dot( reflectedLight.indirectDiffuse, vec3( 0.333 ) ) / max( dot( diffuseColor.rgb, vec3( 0.333 ) ), 0.03 );\n	if ( uDoor > 0.0 ) outgoingLight += uDoor * pow( diffuseColor.rgb, vec3( 1.25 ) ) * vec3( 1.0, 0.88, 0.78 ) * ( 0.18 + 1.25 * dun ) * dot( reflectedLight.indirectDiffuse, vec3( 0.333 ) ) / max( dot( diffuseColor.rgb, vec3( 0.333 ) ), 0.03 );\n#include <opaque_fragment>');
  }; m.customProgramCacheKey = () => 'huid-vel-2'; return m;
}
function velDepth(U) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); m.onBeforeCompile = s => {
    s.uniforms.tLayAB = U.tLayAB; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aUv; varying vec3 vUvV;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUvV = aUv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform highp sampler2DArray tLayAB; varying vec3 vUvV;').replace('#include <map_fragment>', 'if ( texture( tLayAB, vec3( vUvV.xy, 1.0 ) ).g * vUvV.z < 0.10 ) discard;');
  }; m.customProgramCacheKey = () => 'huid-vel-diep'; return m;
}

export class Vel {
  /** net: another sheet than the mask, { NX, NY, B, N, uv, wijd, material, diep }: points and normals on her skin, row by row in the direction it is pulled off. */
  constructor(skin, net = null, guard = []) {
    this.skin = skin; if (net) { Object.assign(this, { NX: net.NX, NY: net.NY, wijd: net.wijd, B: net.B, N: net.N, y0: 0, y1: 1, ax: 0, az: 0, bow: 0 }); return this.bouw(net.uv, net.material, net.diep, net.naam); } const NX = this.NX = 72, NY = this.NY = 116; this.wijd = WIDE; this.zin = -1; const S = skin.surface, U = skin.U, g = S.gap, R = skin.skin.reg; this.ax = S.mid.x; this.az = S.mid.z - 1.15 * g; this.bow = 0.010; this.y0 = S.mid.y + 1.06 * g; this.y1 = S.mid.y - 2.10 * g; this.dy = (this.y1 - this.y0) / (NY - 1);
    const n = NX * NY, B = this.B = new Float32Array(n * 3), N = this.N = new Float32Array(n * 3), uv = new Float32Array(n * 3), ok = new Uint8Array(n), { index, pos, nor } = S;
    for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
      const a = this.hoek(i), y = this.y0 + j * this.dy + this.bow * a * a, dx = Math.sin(a), dz = Math.cos(a), k = j * NX + i, h = S.cast(this.ax + dx * 0.26, y, this.az + dz * 0.26, -dx, 0, -dz, 0.25); if (!h) continue; ok[k] = 1; const [, t, u, v] = h, tri = [index[t * 3], index[t * 3 + 1], index[t * 3 + 2]], bar = [1 - u - v, u, v];
      for (let c = 0; c < 3; c++) for (let q = 0; q < 3; q++) { B[k * 3 + c] += pos[tri[q] * 3 + c] * bar[q]; N[k * 3 + c] += nor[tri[q] * 3 + c] * bar[q]; } let ux = 0, uy = 0; for (let q = 0; q < 3; q++) { ux += S.uv[tri[q] * 2] * bar[q]; uy += S.uv[tri[q] * 2 + 1] * bar[q]; } uv[k * 3] = ux * R.x + R.z; uv[k * 3 + 1] = uy * R.y + R.w; uv[k * 3 + 2] = 1;
    }
    for (let k = 0; k < n; k++) if (!ok[k]) { const i = k % NX, j = k / NX | 0, a = this.hoek(i), r = 0.075; B[k * 3] = this.ax + Math.sin(a) * r; B[k * 3 + 1] = this.y0 + j * this.dy + this.bow * a * a; B[k * 3 + 2] = this.az + Math.cos(a) * r; N[k * 3] = Math.sin(a); N[k * 3 + 2] = Math.cos(a); }
    // a triangle whose corners lie on different pieces of the texture would smear: such points are left out
    for (let k = 0; k < n; k++) { const i = k % NX, near = q => q < 0 || q >= n || !uv[q * 3 + 2] || Math.hypot(uv[k * 3] - uv[q * 3], uv[k * 3 + 1] - uv[q * 3 + 1]) < 0.004 + 7 * Math.hypot(B[k * 3] - B[q * 3], B[k * 3 + 1] - B[q * 3 + 1], B[k * 3 + 2] - B[q * 3 + 2]); if ((i && !near(k - 1)) || (i < NX - 1 && !near(k + 1)) || !near(k - NX) || !near(k + NX)) uv[k * 3 + 2] = 0; }
    // well inside the openings for eyes, brows and lips, and far outside her face, there is no sheet at all
    this.gat = new Uint8Array(n); for (let k = 0; k < n; k++) for (const q of guard) { const l = Math.hypot((B[k * 3] - q.c.x) / q.r.x, (B[k * 3 + 1] - q.c.y) / q.r.y, (B[k * 3 + 2] - q.c.z) / q.r.z); if (q.out ? l > 1.04 : l < 0.965) this.gat[k] = 1; }
    // at rest her eyes are open and the net falls through the slit: there it is seen from the direction it came from
    for (const q of guard.slice(0, 2)) { const cx = q.c.x - this.ax, cz = q.c.z - this.az, r = Math.hypot(cx, cz), a0 = Math.atan2(cx, cz); for (let k = 0; k < n; k++) { const a = this.hoek(k % NX), y = this.y0 + (k / NX | 0) * this.dy + this.bow * a * a; if (Math.hypot((a - a0) * r / q.r.x, (y - q.c.y) / q.r.y) < 0.78) this.gat[k] = 1; } }
    this.bouw(uv, velMaterial(U), velDepth(U), 'huid_masker');
  }
  bouw(uv, material, diep, naam) {
    const { NX, NY, B } = this, n = NX * NY;
    // arc length along each column
    const A = this.A = new Float32Array(n); for (let i = 0; i < NX; i++) for (let j = 1; j < NY; j++) { const k = (j * NX + i) * 3, l = k - NX * 3; A[j * NX + i] = A[(j - 1) * NX + i] + Math.min(this.dy ? Math.abs(this.dy) * 2.2 : 1, Math.hypot(B[k] - B[l], B[k + 1] - B[l + 1], B[k + 2] - B[l + 2])); }
    const geo = this.geo = new THREE.BufferGeometry(), ix = []; for (let j = 0; j + 1 < NY; j++) for (let i = 0; i + 1 < NX; i++) { const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1; if (this.gat && this.gat[a] + this.gat[b] + this.gat[c] + this.gat[d] > 3) { ix.push(a, a, a, a, a, a); continue; } if (this.zin < 0) ix.push(a, c, b, b, c, d); else ix.push(a, b, c, b, d, c); }
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('aUv', new THREE.BufferAttribute(uv.slice(), 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('aRest', new THREE.BufferAttribute(B.slice(), 3).setUsage(THREE.DynamicDrawUsage)); this.uv0 = uv; this.rij = -1; geo.setIndex(ix); geo.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(geo, material); this.mesh.name = naam; this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; if (diep) this.mesh.customDepthMaterial = diep; this.mesh.visible = false; this.mesh.renderOrder = 3;
    this.eind = V(); this.richt = V(0, 0, 1); this.front = V(); this.uit = V(0, 0, 1); this.F = 0; this.t = 0; this.T = V(); this.P = V();
  }
  hoek(i) { return (i / (this.NX - 1) * 2 - 1) * this.wijd; }
  /** Height of the front line, for a share 0..1 of the whole. */
  hoogte(f) { return this.y0 + (this.y1 - this.y0) * f; }
  /**
   * The sheet with this share pulled off. turn: how far it has folded over (radians), los: how tightly it turns (metres), rek: how much it is
   * stretched, knijp: how much it is gathered at the hand, 0..1; mee: a shift of everything that is loose (when it is off).
   * hand: the fingers hold it this far from the front line (metres along the sheet); what is more hangs over them, along zw (gravity). kreuk: how crumpled that is.
   * opzij: the fingers hold it this far to the side of the middle. los2: { k, H, pak, X, Y, Z, plat, zwaai }: once it is off it is held up at its upper edge, k 0..1, at the point H (the fingers sit at H + pak), with these directions for right, up and towards us.
   */
  leg({ f, turn = 2.5, los = 0.011, rek = 0, knijp = 0.8, mee = null, wind = 0, hand = 9, opzij = 0, zw = null, kreuk = 1, los2 = null }) {
    this.F = f; const { B, N, A, geo, NX, NY } = this, P = geo.attributes.position.array, G = geo.attributes.normal.array, y = clamp(f) * (NY - 1), J = Math.min(NY - 2, y | 0), e = y - J; if (f <= 0.002) { this.mesh.visible = false; return; } this.mesh.visible = true;
    // the middle of the front line gives the sheet its common direction; every column follows its own skin a little
    const mi = NX >> 1, T0 = V(), N0 = V(), P0 = V(), at = (arr, j, i, out) => { const k = (j * NX + i) * 3, l = k + NX * 3; return out.set(arr[k] + (arr[l] - arr[k]) * e, arr[k + 1] + (arr[l + 1] - arr[k + 1]) * e, arr[k + 2] + (arr[l + 2] - arr[k + 2]) * e); }; const pf = V(), nf = V(), tf = V(), q = V();
    const slope = (i, out) => { const u = Math.min(NY - 1, J + 7) * NX + i, d = Math.max(0, J - 6) * NX + i; return out.set(B[u * 3] - B[d * 3], B[u * 3 + 1] - B[d * 3 + 1], B[u * 3 + 2] - B[d * 3 + 2]).normalize(); };
    let w = 0; const br = Math.round(NX * 0.2), stap = Math.max(1, br * 2 / 7 | 0); for (let i = mi - br; i <= mi + br; i += stap) { T0.add(slope(i, q)); N0.add(at(N, J, i, q)); P0.add(at(B, J, i, q)); w++; } P0.multiplyScalar(1 / w); T0.normalize(); N0.addScaledVector(T0, -N0.dot(T0)).normalize(); const X0 = V().crossVectors(T0, N0).normalize(); this.front.copy(P0); this.uit.copy(N0); this.T.copy(T0);
    const rows = J + 1, Lm = (A[J * NX + mi] + (A[(J + 1) * NX + mi] - A[J * NX + mi]) * e) * (1 + rek), pull = sm(0.004, 0.05, Lm);
    // the line that the middle of the sheet follows, from the front line to the hand
    const uh = Math.min(hand, Lm), vrij = u => turn * (1 - Math.exp(-u / los)) + 0.10 * wind * Math.sin(u * 55 - this.t * 7) * sm(0.01, 0.06, u) - (zw ? 0 : 0.35 * sm(0.05, 0.16, u)), gh = vrij(uh); let gG = gh; if (zw) { gG = Math.atan2(zw.dot(N0), -zw.dot(T0)); while (gG < gh) gG += 6.2831853; }
    const angle = u => u <= uh || !zw ? vrij(u) : gh + (gG - gh) * (1 - Math.exp(-(u - uh) / 0.010)) + kreuk * 0.75 * Math.sin((u - uh) / 0.0080 + 0.6 * Math.sin((u - uh) * 60)) * sm(0, 0.02, u - uh);
    const M = 64, mid = this.mid ||= new Float32Array((M + 1) * 3), du = Lm / M; let mx = P0.x, my = P0.y, mz = P0.z; mid[0] = mx; mid[1] = my; mid[2] = mz; const sh = Math.min(M, Math.max(1, Math.round(uh / du))); for (let s = 1; s <= M; s++) { const g = angle((s - 0.5) * du), cs = -Math.cos(g) * du, sn = Math.sin(g) * du; mx += T0.x * cs + N0.x * sn; my += T0.y * cs + N0.y * sn; mz += T0.z * cs + N0.z * sn; mid[s * 3] = mx; mid[s * 3 + 1] = my; mid[s * 3 + 2] = mz; if (s === sh) this.eind.set(mx, my, mz); } const gE = angle(uh); if (opzij) this.eind.addScaledVector(X0, opzij); this.richt.copy(T0).multiplyScalar(-Math.cos(gE)).addScaledVector(N0, Math.sin(gE)).normalize(); if (mee) this.eind.add(mee); this.rand(J, e);
    // everything that depends only on the way along the sheet comes from tables
    const Q = 512, far = Lm * 1.5 + 0.02, qk = Q / far, C = this.tc ||= new Float32Array(Q + 1), S = this.ts ||= new Float32Array(Q + 1), K = this.tk ||= new Float32Array(Q + 1), O = this.to ||= new Float32Array(Q + 1); for (let k = 0; k <= Q; k++) { const u = k / qk, g = angle(u); C[k] = Math.cos(g); S[k] = Math.sin(g); K[k] = knijp * pull * (u <= uh ? sm(zw ? 0.05 : 0.22, 1.0, clamp(u / Math.max(uh, 1e-4))) : 1 - 0.50 * sm(0, 0.10, u - uh)); O[k] = sm(0, 0.03, u); }
    const X = mee ? mee.x : 0, Y = mee ? mee.y : 0, Z = mee ? mee.z : 0, Lk = M / Math.max(Lm, 1e-4);
    for (let i = 0; i < NX; i++) {
      const hk = this.hoek(i), k0 = J * NX + i, ver = zw ? Math.min(1, (hk / this.wijd) ** 2) : 0, minder = 1 - 0.38 * ver, zak = 0.030 * ver; at(B, J, i, pf); at(N, J, i, nf); slope(i, tf).lerp(T0, 0.55).normalize(); nf.lerp(N0, 0.30); nf.addScaledVector(tf, -nf.dot(tf)).normalize(); pf.addScaledVector(nf, 0.00025); const Af = A[k0] + (A[k0 + NX] - A[k0]) * e, zij = pf.dot(X0) - P0.dot(X0), wig = 0.16 * Math.sin(hk * 5 + 1.3), golf = 0.0042 * Math.sin(hk * 8.5 + 0.7) + 0.0024 * Math.sin(hk * 17 + 2.1), tx = tf.x, ty = tf.y, tz = tf.z, nx = nf.x, ny = nf.y, nz = nf.z; let x = pf.x, y1 = pf.y, z = pf.z, u = 0;
      { const k = (k0 + NX) * 3; P[k] = x + X; P[k + 1] = y1 + Y; P[k + 2] = z + Z; }
      for (let j = J; j >= 0; j--) {
        const k = (j * NX + i) * 3, L = (Af - A[j * NX + i]) * (1 + rek), ds = L > u ? L - u : 0, q0 = Math.min(Q, (u + ds * 0.5) * qk | 0), d = wig * O[q0], c0 = C[q0], s0 = S[q0]; u = L; const cs = -(c0 - s0 * d) * ds, sn = (s0 + c0 * d) * ds; x += tx * cs + nx * sn; y1 += ty * cs + ny * sn; z += tz * cs + nz * sn;
        // towards the hand it is gathered, and gets folds
        const q1 = Math.min(Q, L * qk | 0), kn = K[q1] * minder; if (kn < 1e-3) { P[k] = x + X; P[k + 1] = y1 + Y; P[k + 2] = z + Z; continue; }
        const m = Math.min(M, L * Lk), m0 = Math.min(M - 1, m | 0), mf = m - m0, r = m0 * 3, sg = S[q1], cg = C[q1], h = m / M, smal = zij * (1 - 0.93 * kn) + opzij * Math.min(1, kn * 1.15), hf = zw ? sm(0.55, 1, L / uh) * (1 - sm(uh, uh + 0.05, L)) : h > 0.75 ? sm(0.75, 1, h) : 0, fold = golf * (zw ? 2.6 : 1) * kn * (1.2 - 0.75 * hf), kh = Math.min(1, kn / 0.55), kk = kh * kh * (3 - 2 * kh);
        const gx = mid[r] + (mid[r + 3] - mid[r]) * mf + X0.x * smal + (T0.x * sg + N0.x * cg) * fold, gy = mid[r + 1] + (mid[r + 4] - mid[r + 1]) * mf + X0.y * smal + (T0.y * sg + N0.y * cg) * fold, gz = mid[r + 2] + (mid[r + 5] - mid[r + 2]) * mf + X0.z * smal + (T0.z * sg + N0.z * cg) * fold;
        const zk = zak * kk; P[k] = x + (gx - x) * kk + X + (zw ? zw.x * zk : 0); P[k + 1] = y1 + (gy - y1) * kk + Y + (zw ? zw.y * zk : 0); P[k + 2] = z + (gz - z) * kk + Z + (zw ? zw.z * zk : 0);
      }
    }
    if (los2) this.ophouden(los2, rows);
    const zin = this.zin || 1; for (let j = 0; j <= rows; j++) for (let i = 0, j0 = j * NX, jd = (j ? j - 1 : 0) * NX, ju = (j < rows ? j + 1 : rows) * NX; i < NX; i++) { const l = (j0 + (i ? i - 1 : 0)) * 3, r = (j0 + (i < NX - 1 ? i + 1 : i)) * 3, d = (jd + i) * 3, u = (ju + i) * 3, ax = P[r] - P[l], ay = P[r + 1] - P[l + 1], az = P[r + 2] - P[l + 2], bx = P[u] - P[d], by = P[u + 1] - P[d + 1], bz = P[u + 2] - P[d + 2], x = ay * bz - az * by, y2 = az * bx - ax * bz, z = ax * by - ay * bx, q = zin / (Math.sqrt(x * x + y2 * y2 + z * z) || 1), k = (j0 + i) * 3; G[k] = x * q; G[k + 1] = y2 * q; G[k + 2] = z * q; }
    geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true; geo.setDrawRange(0, rows * (NX - 1) * 6);
    this.skin.U.uPeel.value.set(this.ax, this.az, this.bow, this.hoogte(f) + (zin < 0 ? 10 : 0));
  }
  /** Held up to look at: it keeps something of the shape of her face, hangs from its upper edge and swings out. */
  ophouden({ k, H, pak = null, X, Y, Z, plat = 0.55, zwaai = 0 }, rows) {
    const { B, geo, NX } = this, P = geo.attributes.position.array, b = ((NX >> 1)) * 3, bx = B[b], by = B[b + 1], bz = B[b + 2] - 0.012;
    for (let j = 0; j <= rows; j++) for (let i = 0; i < NX; i++) {
      const q = (j * NX + i) * 3, a = Math.abs(this.hoek(i) / this.wijd), x = (B[q] - bx) * (1.10 - 0.10 * a) + Math.sign(this.hoek(i)) * 0.018 * a * a, y = B[q + 1] - by, d = -y, z = (B[q + 2] - bz) * plat + 0.0035 * Math.sin(d * 42 + a * 3 - this.t * 5) * clamp(d / 0.1) * (0.4 + Math.abs(zwaai)) + zwaai * d * d * 3.2, kk = clamp(k * 1.25 - 0.25 * clamp(d / 0.2)), e = kk * kk * (3 - 2 * kk);
      P[q] += (H.x + X.x * x + Y.x * y + Z.x * z - P[q]) * e; P[q + 1] += (H.y + X.y * x + Y.y * y + Z.y * z - P[q + 1]) * e; P[q + 2] += (H.z + X.z * x + Y.z * y + Z.z * z - P[q + 2]) * e;
    } this.eind.lerp(pak ? pak.add(H) : H, k * k * (3 - 2 * k));
  }
  /** The last row lies on the front line, between two rows of the net: its place on the texture too. */
  rand(J, e) {
    const { geo, uv0, B, NX } = this, U = geo.attributes.aUv, R = geo.attributes.aRest; if (this.rij >= 0) for (let k = this.rij * NX * 3, m = k + NX * 3; k < m; k++) { U.array[k] = uv0[k]; R.array[k] = B[k]; }
    const o = (J + 1) * NX * 3, l = J * NX * 3; for (let k = 0; k < NX * 3; k++) { R.array[o + k] = B[l + k] + (B[o + k] - B[l + k]) * e; if (k % 3 < 2) U.array[o + k] = uv0[l + k] + (uv0[o + k] - uv0[l + k]) * e; else U.array[o + k] = Math.min(uv0[l + k], uv0[o + k]); } this.rij = J + 1; U.needsUpdate = R.needsUpdate = true;
  }
  weg() { this.mesh.visible = false; if (this.mesh.material.userData.door) this.mesh.material.userData.door.value = 0; this.geo.setDrawRange(0, 0); this.F = 0; this.skin.U.uPeel.value.w = -1e3; }
  dispose() { this.weg(); this.mesh.removeFromParent(); this.geo.dispose(); this.mesh.material.dispose(); this.mesh.customDepthMaterial?.dispose(); }
}
