/*
 * Clothes of the people who walk about. The cloth and its cut come from her own files; what they miss when she stands and walks is made here: folds that belong to a sleeve, a trouser leg or the front of a shirt, deeper
 * when an elbow or a knee bends, trousers that fall straight instead of following the calf, and a border of a jumper that runs straight round the hips.
 * The same sum gives the shape (points) and the light (every dot of the screen), so the folds are there from the side as well.
 *
 *   const k = kleding({ mesh, P, id, m })        mesh: the clothing (SkinnedMesh), P: where her joints are, m: its material     k.U.uBuig.value: how far elbows and knees are bent (left, right, left, right), 0..1
 */
import * as THREE from 'three';

// how wide the hem of the trousers is against the knee; `slap`: how easily the cloth folds; `grof`: size of the folds; `rand`: the hem of a jumper (1 = ribbed border, 2 = plain); `knip`: her cloth is thin and lies in waves, a double hem comes through it: cut off straight this far (metres) above its lowest edge, and then it is single; `hemd`: an open cardigan, the vest shows
const KNIP = { yasmin: { hemd: true, pijp: .84, slap: .8, grof: 1.25 }, amara: { pijp: 1.24, slap: 1, grof: 1.05, knip: .026 }, noor: { hemd: true, pijp: .98, slap: .8, grof: 1.25 }, elif: { pijp: .86, slap: .85, grof: 1.2, rand: 1 }, zola: { pijp: 1.12, slap: .8, grof: 1.1, rand: 2 }, meilin: { pijp: 1.2, slap: .8, grof: 1.1, rand: 2 }, daan: { pijp: 1, slap: .9, grof: 1.2, rand: 1 }, omar: { pijp: 1, slap: .95, grof: 1.1, rand: 2 }, kwame: { pijp: 1, slap: .95, grof: 1.1, rand: 2 }, sven: { pijp: 1.04, slap: .8, grof: 1.1, rand: 2 }, hiro: { pijp: 1.02, slap: 1, grof: 1.2, rand: 1 }, ingrid: { pijp: 1.05, slap: 1.1, grof: .9 }, priya: { pijp: .84, slap: .85, grof: 1.2, rand: 1 }, sofia: { hemd: true, pijp: 1.08, slap: .8, grof: 1.25 }, lotte: { pijp: .92, slap: .85, grof: 1.2, rand: 1 }, fenna: { pijp: .96, slap: 1.15, grof: .9 } };

const PLOOI = `
uniform vec4 uBuig; uniform vec2 uSlap;
vec3 plHak( ivec3 i ) { uvec3 q = uvec3( i ) * uvec3( 1597334673U, 3812015801U, 2798796415U ); uint n = q.x ^ q.y ^ q.z; q = n * uvec3( 1597334673U, 3812015801U, 2798796415U ); return vec3( q ) * ( 2.0 / 4294967295.0 ) - 1.0; }
float plRuis( vec3 p ) {
	vec3 i = floor( p ), f = p - i, u = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 ); ivec3 I = ivec3( i ); const ivec2 e = ivec2( 0, 1 );
	#define PL( o ) dot( plHak( I + o ), f - vec3( o ) )
	return mix( mix( mix( PL( e.xxx ), PL( e.yxx ), u.x ), mix( PL( e.xyx ), PL( e.yyx ), u.x ), u.y ), mix( mix( PL( e.xxy ), PL( e.yxy ), u.x ), mix( PL( e.xyy ), PL( e.yyy ), u.x ), u.y ), u.z );
}
/** round on top, sharp in between, as cloth that is pushed together */
float plKreuk( vec3 p ) { float n = plRuis( p ); return min( sqrt( n * n + 0.0016 ) * 2.4, 1.0 ); }
/** q: place on the limb (sideways, along it from elbow or knee downward, forward), d: how much arm, leg, body; w: which side. x: height of the fold in metres, y: how deep in one (0..1) */
vec2 plooi( vec3 q, vec4 d ) {
	float som = d.x + d.y + d.z; if ( som < 0.004 ) return vec2( 0.0, 1.0 );
	float g = uSlap.y, a = q.y, zij = d.w > 0.0 ? 1.0 : 0.0, amp, k; vec3 p; vec3 o = vec3( d.w * 7.3, 0.0, 0.0 );
	float w = plRuis( q * 9.0 / g + o ) * 0.030;
	if ( d.x > d.y && d.x > d.z ) {
		float b = mix( uBuig.y, uBuig.x, zij ), el = exp( - a * a / 0.0042 );
		amp = ( 0.0022 + 0.0062 * el * ( 0.45 + b ) * ( 0.75 + smoothstep( - 0.02, 0.03, q.z ) * 0.5 ) + 0.0030 * smoothstep( 0.06, 0.18, a ) + 0.0014 * smoothstep( - 0.10, - 0.20, a ) ) * d.x;
		p = vec3( q.x * 11.0, ( a + q.z * 0.55 * clamp( ( a + 0.02 ) * 14.0, - 1.0, 1.0 ) + q.x * d.w * 0.35 + w ) * 27.0, q.z * 11.0 ) / vec3( 1.0, g, 1.0 );
	} else if ( d.y > d.z ) {
		float b = mix( uBuig.w, uBuig.z, zij ), kn = exp( - a * a / 0.0075 ), in_ = - q.x * d.w, kr = smoothstep( - 0.22, - 0.36, a );
		amp = ( 0.0013 + 0.0060 * kn * ( 0.35 + b ) * ( 0.55 + 0.45 * smoothstep( 0.01, - 0.03, q.z ) ) + 0.0062 * smoothstep( 0.17, 0.33, a ) + 0.0040 * kr * smoothstep( - 0.06, 0.05, in_ ) ) * d.y;
		p = vec3( q.x * 8.0, ( a + kr * in_ * 1.1 + q.z * 0.30 + w ) * mix( 19.0, 25.0, smoothstep( 0.1, 0.3, a ) ), q.z * 8.0 );
	} else {
		float zd = smoothstep( 0.05, 0.13, abs( q.x ) ), on = smoothstep( 0.20, 0.03, a );
		amp = ( 0.0012 + 0.0034 * zd * smoothstep( 0.42, 0.18, a ) + 0.0022 * on ) * d.z;
		p = vec3( q.x * 8.0, ( a - abs( q.x ) * 0.75 + w * 1.4 ) * 15.0, q.z * 8.0 ) / vec3( 1.0, g, 1.0 );
	}
	k = plKreuk( p + o ); k = mix( k, plKreuk( p * 1.9 + 3.7 + o ), 0.22 );
	return vec2( k * amp * uSlap.x, 1.0 - ( 1.0 - smoothstep( 0.0, 0.42, k ) ) * min( amp * 95.0, 0.62 ) );
}
`;

export function kleding({ mesh, P, id, m }) {
  const K = KNIP[id] || KNIP.fenna, g = mesh.geometry, n = g.attributes.position.count, pos = new Float32Array(n * 3), uv = g.attributes.uv, J = g.attributes.skinIndex, W = g.attributes.skinWeight, bn = mesh.skeleton.bones.map(b => b.name), plek = new Float32Array(n * 3), deel = new Float32Array(n * 4), u = new THREE.Vector3(), v = new THREE.Vector3(), ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < n; i++) { u.fromBufferAttribute(g.attributes.position, i); pos.set([u.x, u.y, u.z], i * 3); }
  // which piece of clothing a point is on follows from its place on the sheet of cloth
  const stuk = Uint8Array.from({ length: n }, (_, i) => { const x = uv.getX(i), y = uv.getY(i); return x > .715 && y > .72 ? 3 : x > .225 && x < .714 && y > .643 ? 2 : x > .225 && y > .48 && y < .643 ? 3 : 1; });   // 1 top, 2 trousers, 3 shoes, buttons, borders

  let zoom = []; for (let i = 0; i < n; i++) if (stuk[i] === 1) { let a = 0; for (let q = 0; q < 4; q++) if (/^(arm|fore|hand)/.test(bn[J.getComponent(i, q)])) a += W.getComponent(i, q); if (a < .02) zoom.push(pos[i * 3 + 1]); deel[i * 4] = a; } zoom.sort((a, b) => a - b); const y0 = zoom[Math.floor(zoom.length * .015)] ?? .8;
  // ---- which way is out: along some hems the light was worked out for the wrong side
  const uit = new Float32Array(n).fill(1), as = (i, o) => { const s = pos[i * 3] >= 0 ? 'L' : 'R', been = stuk[i] === 2 && pos[i * 3 + 1] < P.thighL.y - .12, arm = stuk[i] === 1 && deel[i * 4] > .5; o.fromArray(pos, i * 3); if (!been && !arm) return o.set(o.x, 0, o.z - P.pelvis.z); const [a, b, c] = (been ? ['thigh', 'shin', 'foot'] : ['arm', 'fore', 'hand']).map(k => P[k + s]), [p, q] = o.y > b.y ? [a, b] : [b, c], d = v.copy(q).sub(p).normalize(), l = d.dot(o) - d.dot(p); return o.sub(p).addScaledVector(d, -l); }, N = g.attributes.normal;
  for (let i = 0; i < n; i++) if (stuk[i] !== 3 && (stuk[i] === 2 || deel[i * 4] > .5 || pos[i * 3 + 1] < y0 + .3)) { as(i, u); if (u.x * N.getX(i) + u.y * N.getY(i) + u.z * N.getZ(i) < 0) uit[i] = -1; }
  // ---- hems are double; the inner layer lies so close that with folds it would come through: further in. Of that layer the faces look inward
  const telt = new Int16Array(n); { const ix = g.index.array, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); for (let t = 0; t < ix.length; t += 3) { a.fromArray(pos, ix[t] * 3); b.fromArray(pos, ix[t + 1] * 3).sub(a); c.fromArray(pos, ix[t + 2] * 3).sub(a); b.cross(c); for (let q = 0; q < 3; q++) telt[ix[t + q]] += b.dot(c.fromBufferAttribute(N, ix[t + q])) >= 0 ? 1 : -1; }
    for (let i = 0; i < n; i++) { if (stuk[i] === 3 || telt[i] >= 0 && uit[i] > 0) continue; if (telt[i] < 0 && uit[i] < 0) { telt[i] = 1; N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i)); uit[i] = 1; continue; } const d = stuk[i] === 1 ? deel[i * 4] > .5 ? 0 : .0034 : .002; for (let q = 0; q < 3; q++) pos[i * 3 + q] -= N.getComponent(i, q) * uit[i] * d; } }
  // ---- the vest lies on the skin: a little off it, or the neck comes through its edge
  if (K.hemd) for (let i = 0; i < n; i++) { const x = uv.getX(i), y = uv.getY(i); if (stuk[i] === 3 && x > .225 && x < .43 && y > .48 && y < .643 && pos[i * 3 + 1] > y0 + .13) for (let q = 0; q < 3; q++) pos[i * 3 + q] += N.getComponent(i, q) * .0035; }
  // ---- a new hem: what hangs lower goes, the points just under the line come up to it, and the inner layer, which hung on to the rest by that edge only, falls off
  if (K.knip) {
    const ix = g.index.array, lijn = x => y0 + K.knip + .32 * x * x, romp = i => stuk[i] === 1 && deel[i * 4] < .3 || stuk[i] === 3 && pos[i * 3 + 1] > y0 - .08 && deel[i * 4] < .3 && Math.abs(pos[i * 3]) < .24, laag = i => pos[i * 3 + 1] < lijn(pos[i * 3]), l = [], op = new Set(), las = new Map(), vader = new Int32Array(n), wie = i => { while (vader[i] !== i) i = vader[i] = vader[vader[i]]; return i; };
    for (let i = 0; i < n; i++) { const k = [0, 1, 2].map(q => Math.round(pos[i * 3 + q] * 5e3)).join(); vader[i] = las.get(k) ?? i; if (vader[i] === i) las.set(k, i); }
    for (let t = 0; t < ix.length; t += 3) { const T = [ix[t], ix[t + 1], ix[t + 2]]; if (T.every(romp)) { const o = T.filter(laag); if (o.length === 3) continue; if (T.every(i => pos[i * 3 + 1] < y0 + .14)) o.forEach(i => op.add(i)); else if (o.length) continue; } l.push(...T); if (romp(T[0])) for (const q of [1, 2]) vader[wie(T[q])] = wie(T[0]); }
    for (const i of op) pos[i * 3 + 1] = lijn(pos[i * 3]); const hoog = new Map(), diep = new Map(); for (const i of l) if (romp(i)) { const w = wie(i), y = pos[i * 3 + 1]; hoog.set(w, Math.max(hoog.get(w) ?? 0, y)); diep.set(w, Math.min(diep.get(w) ?? 9, y - lijn(pos[i * 3]))); }
    const r = []; for (let t = 0; t < l.length; t += 3) if (!romp(l[t]) || hoog.get(wie(l[t])) > y0 + .12 || diep.get(wie(l[t])) > .004) r.push(l[t], l[t + 1], l[t + 2]); g.setIndex(r);
  }
  // ---- what nobody sees goes: the vest under the top, the inner layer of the cuffs
  { const ix = g.index.array, l = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), vest = i => { const x = uv.getX(i), y = uv.getY(i); return x > .225 && x < .43 && y > .48 && y < .643 && pos[i * 3 + 1] < y0 + .13; };
    for (let t = 0; t < ix.length; t += 3) { const i = ix[t]; if (stuk[i] === 3 && vest(i) && vest(ix[t + 1]) && vest(ix[t + 2])) continue; if (stuk[i] === 1 && deel[i * 4] > .5) { a.fromArray(pos, i * 3); b.fromArray(pos, ix[t + 1] * 3).sub(a); c.fromArray(pos, ix[t + 2] * 3).sub(a); b.cross(c); if (b.dot(as(i, u)) < 0) continue; } l.push(i, ix[t + 1], ix[t + 2]); } g.setIndex(l);
    // what is left of a cuff looks out all round: light that points into the sleeve made dark notches along its edge
    const G = new Float32Array(n * 3); for (let t = 0; t < l.length; t += 3) { if (stuk[l[t]] !== 1 || deel[l[t] * 4] <= .5) continue; a.fromArray(pos, l[t] * 3); b.fromArray(pos, l[t + 1] * 3).sub(a); c.fromArray(pos, l[t + 2] * 3).sub(a); b.cross(c); for (let q = 0; q < 3; q++) { const o = l[t + q] * 3; G[o] += b.x; G[o + 1] += b.y; G[o + 2] += b.z; } }
    for (let i = 0; i < n; i++) if (stuk[i] === 1 && deel[i * 4] > .5) { a.fromArray(G, i * 3); if (a.lengthSq() < 1e-16) continue; a.normalize(); as(i, u).normalize(); if (a.dot(u) < 0) a.negate(); b.set(N.getX(i), N.getY(i), N.getZ(i)); if (uit[i] < 0 || b.dot(a) < .35) { b.copy(a).addScaledVector(u, .5).normalize(); N.setXYZ(i, b.x, b.y, b.z); } uit[i] = 1; } }
  // ---- the waist of the trousers goes on under the top, or one would look into them from below, and stays clear of its hem
  { let top = 0, x = 0, z = 0, m_ = 0; for (let i = 0; i < n; i++) if (stuk[i] === 2) top = Math.max(top, pos[i * 3 + 1]); for (let i = 0; i < n; i++) if (stuk[i] === 2 && pos[i * 3 + 1] > top - .06) { x += pos[i * 3]; z += pos[i * 3 + 2]; m_++; } x /= m_; z /= m_; for (let i = 0; i < n; i++) if (stuk[i] === 2) { const k = ss(top - .075, top - .012, pos[i * 3 + 1]); const f = Math.max(.10 * k, .055 * ss(y0 - .035, y0 + .012, pos[i * 3 + 1])); pos[i * 3] += (x - pos[i * 3]) * f; pos[i * 3 + 1] += .05 * k; pos[i * 3 + 2] += (z - pos[i * 3 + 2]) * f; }
    for (let i = 0; i < n; i++) if (stuk[i] !== 2 && deel[i * 4] < .05 && pos[i * 3 + 1] > y0 - .03 && pos[i * 3 + 1] < y0 + .06) { const f = 1 + .022 * ss(y0 + .06, y0 + .015, pos[i * 3 + 1]); pos[i * 3] = x + (pos[i * 3] - x) * f; pos[i * 3 + 2] = z + (pos[i * 3 + 2] - z) * f; } }
  // ---- and it stays inside the top all round: how wide the top is there, measured per direction and height on its own cloth
  { let x = 0, z = 0, m_ = 0, top = 0; for (let i = 0; i < n; i++) if (stuk[i] === 1 && deel[i * 4] < .05 && pos[i * 3 + 1] < y0 + .2) { x += pos[i * 3]; z += pos[i * 3 + 2]; m_++; } x /= m_; z /= m_; for (let i = 0; i < n; i++) if (stuk[i] === 2) top = Math.max(top, pos[i * 3 + 1]);
    const NA = 60, H = .01, laag = y0 - .06, NH = Math.ceil((top + .04 - laag) / H), wijd = new Float32Array(NA * NH).fill(9), hoek = (a, b) => Math.floor((Math.atan2(a, b) / (2 * Math.PI) + 1) * NA) % NA, ix = g.index.array;
    for (let t = 0; t < ix.length; t += 3) { const A = ix[t] * 3, B = ix[t + 1] * 3, C = ix[t + 2] * 3; if (stuk[ix[t]] !== 1 || deel[ix[t] * 4] > .05 || Math.min(pos[A + 1], pos[B + 1], pos[C + 1]) > top + .04) continue;
      for (let q = 0; q <= 5; q++) for (let r = 0; r <= 5 - q; r++) { const f = q / 5, h = r / 5, k = 1 - f - h, X = pos[A] * k + pos[B] * f + pos[C] * h - x, Y = pos[A + 1] * k + pos[B + 1] * f + pos[C + 1] * h, Z = pos[A + 2] * k + pos[B + 2] * f + pos[C + 2] * h - z, e = Math.floor((Y - laag) / H); if (e < 0 || e >= NH) continue; const o = e * NA + hoek(X, Z); wijd[o] = Math.min(wijd[o], Math.hypot(X, Z)); } }
    for (let i = 0; i < n; i++) if (stuk[i] === 2) { const e = Math.floor((pos[i * 3 + 1] - laag) / H); if (e < 1) continue; const X = pos[i * 3] - x, Z = pos[i * 3 + 2] - z, h = hoek(X, Z), r = Math.hypot(X, Z); let m = 9; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const E = e + a; if (E >= 0 && E < NH) m = Math.min(m, wijd[E * NA + (h + b + NA) % NA]); } if (m > 8) continue; const f = Math.min(1, Math.max(.3, (m - .009) / r)); pos[i * 3] = x + X * f; pos[i * 3 + 2] = z + Z * f; } }

  // ---- trousers: from the knee down each ring as wide as the cut wants it
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    const y0 = P['shin' + k].y, y1 = P['foot' + k].y, N = 26, mid = Array.from({ length: N }, () => [9, -9, 9, -9]), at = i => (y0 + .04 - pos[i * 3 + 1]) / (y0 + .04 - y1 + .06) * (N - 1), mijn = [], ix = g.index.array; for (let i = 0; i < n; i++) if (stuk[i] === 2 && pos[i * 3] * s > 0 && at(i) >= 0) mijn.push(i);
    for (let t = 0; t < ix.length; t += 3) for (let e = 0; e < 3; e++) { const i = ix[t + e], j = ix[t + (e + 1) % 3]; if (stuk[i] !== 2 || pos[i * 3] * s < 0) continue; const a = at(i), b = at(j); for (let q = Math.max(0, Math.ceil(Math.min(a, b))); q <= Math.min(N - 1, Math.max(a, b)); q++) { const f = a === b ? 0 : (q - a) / (b - a), x = pos[i * 3] + (pos[j * 3] - pos[i * 3]) * f, z = pos[i * 3 + 2] + (pos[j * 3 + 2] - pos[i * 3 + 2]) * f, o = mid[q]; o[0] = Math.min(o[0], x); o[1] = Math.max(o[1], x); o[2] = Math.min(o[2], z); o[3] = Math.max(o[3], z); } }
    for (let i = 1; i < N; i++) if (mid[i][0] > 8 || mid[i][1] - mid[i][0] < .04) mid[i] = mid[i - 1]; const C = mid.map(o => [(o[0] + o[1]) / 2, (o[2] + o[3]) / 2, (o[1] - o[0] + o[3] - o[2]) / 4]), Rk = C[2][2], F = C.map((c, i) => { const t = i / (N - 1); return Math.max(1, Rk * (1 + (K.pijp - 1) * ss(0, 1, t)) / c[2]); }); for (let q = 0; q < 4; q++) for (let i = 1; i < N - 1; i++) F[i] = Math.max(F[i], (F[i - 1] + F[i] + F[i + 1]) / 3);
    for (const i of mijn) { const t = Math.min(N - 1.001, at(i)), a = Math.floor(t), f = t - a, h = q => C[a][q] * (1 - f) + C[a + 1][q] * f, w = 1 + ((F[a] * (1 - f) + F[a + 1] * f) - 1) * ss(0, 3, t); pos[i * 3] = h(0) + (pos[i * 3] - h(0)) * w; pos[i * 3 + 2] = h(1) + (pos[i * 3 + 2] - h(1)) * w; }
  }
  // ---- where on the limb every point is
  for (let i = 0; i < n; i++) {
    const s = pos[i * 3] >= 0 ? 1 : -1, k = s > 0 ? 'L' : 'R', arm = deel[i * 4]; deel[i * 4 + 3] = s; u.fromArray(pos, i * 3); if (stuk[i] === 3) { deel[i * 4] = 0; const x = uv.getX(i), y = uv.getY(i); if (x < .7 && y > .48 && y < .645 && u.y < y0 + .34 && u.z > 0 && Math.abs(u.x) < .08) pos[i * 3 + 2] += x > .43 && x < .487 ? .0035 : .0014; continue; }   // buttons lie on top of it
    if (stuk[i] === 2 || arm > .5) {
      const been = stuk[i] === 2, a = P[(been ? 'thigh' : 'arm') + k], b = P[(been ? 'shin' : 'fore') + k], c = P[(been ? 'foot' : 'hand') + k], o = u.clone().sub(b), d2 = c.clone().sub(b).normalize(), d1 = v.copy(b).sub(a).normalize(), mix = ss(-.05, .05, d2.dot(o)), as = d1.multiplyScalar(1 - mix).addScaledVector(d2, mix).normalize(), l = as.dot(o), r = o.addScaledVector(as, -l); plek.set([r.x, l, r.z], i * 3);
      if (been) { deel[i * 4] = 0; deel[i * 4 + 1] = ss(y0 + .05, y0 - .03, u.y) * (1 - ss(.060, .024, Math.abs(u.x)) * ss(P.thighL.y - .20, P.thighL.y - .11, u.y)); } else deel[i * 4] = ss(.5, .95, arm) * ss(-.24, -.14, l) * (1 - .6 * ss(-.045, -.01, l - b.distanceTo(c)));
    } else { plek.set([u.x, u.y - y0, u.z], i * 3); deel[i * 4] = 0; deel[i * 4 + 2] = ss(.35, .05, arm) * ss(.40, .26, u.y - y0) * ss(-.002, .03, u.y - y0) * (1 - ss(.055, .03, Math.abs(u.x)) * ss(0, .03, u.z)); deel[i * 4 + 3] = 2; }
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aPlek', new THREE.BufferAttribute(plek, 3)); g.setAttribute('aUit', new THREE.BufferAttribute(uit, 1)); g.setAttribute('aDeel', new THREE.BufferAttribute(deel, 4));

  const U = { uBuig: { value: new THREE.Vector4(.1, .1, 0, 0) }, uSlap: { value: new THREE.Vector2(K.slap, K.grof) }, uRand: { value: new THREE.Vector2(K.rand || 0, .058) } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); const C = THREE.ShaderChunk, gr = t => t.replace(/texture2D\( (\w+), v\w+Uv \)/g, 'textureGrad( $1, kUv, kDx, kDy )');
    s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec3 aPlek; attribute vec4 aDeel; attribute float aUit; varying vec3 vPlek; varying vec4 vDeel;' + PLOOI + 'void main() {\n\tvPlek = aPlek; vDeel = aDeel;').replace('#include <begin_vertex>', '#include <begin_vertex>\n\ttransformed += normal * aUit * plooi( aPlek, aDeel ).x;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vPlek; varying vec4 vDeel; uniform vec2 uRand;' + PLOOI + 'void main() {').replace('#include <map_fragment>', `vec2 kUv = vMapUv, kDx = dFdx( vMapUv ), kDy = dFdy( vMapUv ); float kRand = 0.0;
	// the border of a jumper was painted for somebody who sits; standing it would run in waves
	if ( uRand.x > 0.5 && vMapUv.y > 0.366 && vMapUv.y < 0.478 ) {
		bool romp = abs( vDeel.w ) > 1.5; if ( uRand.x > 1.5 ) kUv.y -= 0.115;
		else if ( romp ) { if ( vPlek.y < uRand.y ) kUv.y = 0.4585 + 0.004 * sin( vMapUv.y * 400.0 ); else kUv.y -= 0.115; }
		if ( romp && uRand.x < 1.5 ) kRand = exp( - pow( ( vPlek.y - uRand.y ) / 0.0017, 2.0 ) );
	}
	vec2 kPl = plooi( vPlek, vDeel );
	${gr(C.map_fragment)}
	diffuseColor.rgb *= kPl.y * ( 1.0 - 0.38 * kRand );`).replace('#include <normal_fragment_maps>', gr(C.normal_fragment_maps) + `
	{
		vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ), r1 = cross( sy, normal ), r2 = cross( normal, sx ); float fd = dot( sx, r1 ) * faceDirection;
		vec3 kijk = normalize( vViewPosition ); vec3 gd = sign( fd ) * smoothstep( 0.02, 0.30, abs( dot( normal, kijk ) ) ) * ( dFdx( kPl.x ) * r1 + dFdy( kPl.x ) * r2 ); normal = normalize( max( abs( fd ), 1e-9 ) * normal - gd );
		// the edge of a seam or a cuff that looks away would mirror the window as if it were polished
		normal = normalize( normal + kijk * max( 0.0, 0.22 - dot( normal, kijk ) ) );
	}`);
  }; m.customProgramCacheKey = () => 'mens-kleding'; return { U };
}
