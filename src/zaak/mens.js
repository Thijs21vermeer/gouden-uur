// The people of the salon on their feet: walk, stand, sit down, stand up, look, talk. One file, one interface (ZAAK.md section 5):
//
//   const m = await loadMens({ who, renderer, assets });  scene.add(m.object)
//   await m.loop([[x, z], ...], { tempo, kijk });  await m.zit({ p: [x, z], kijk: 90, zit: .45 });  await m.sta();
//   m.wijk(player, .55) every frame: they walk round that point or wait; m.plaats(x, z, degrees); m.kijk(vector3 | null); m.mood('happy', .8); m.zeg(true); m.update(dt); m.box; m.lengte; m.dispose()
//
// Nothing is recorded. A walk is planned before it starts: the line over the floor, the speed, and every footfall. The feet stand still where they were planted, the hips
// travel over them, the knees follow (two bones, one solution), and the rest of the body answers the hips. Angles come from ordinary gait knowledge: heel strike with the toes
// 22 degrees up, flat after 7% of the cycle, heel off at 32%, toe off at 62%, the pelvis lowest when both feet are down, shoulders turning against the hips.
// Her hair is the hair of the chair, bent along with head, neck and chest: haren.js.
import * as THREE from 'three';
import { GLTFLoader } from '../look/uitpak.js';
import { Haren, haarVan, kan } from './haren.js';
import { Uiterlijk, haalGezicht } from './uiterlijk.js';
import { AANRAAK } from '../tel/telefoon.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), RAD = Math.PI / 180, TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, wrap = a => a - TAU * Math.round(a / TAU), frac = x => x - Math.floor(x);
const curve = (K, x) => { let i = 1; while (i < K.length - 1 && K[i][0] < x) i++; const [a, u] = K[i - 1], [b, v] = K[i], t = clamp((x - a) / (b - a)); return u + (v - u) * t * t * (3 - 2 * t); };
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), rot = (o, y, x, z = 0) => o.setFromEuler(E.set(x * RAD, y * RAD, z * RAD, 'YZX')), E = new THREE.Euler(), Z1 = Z, LOS = { n: 'los', krul: 3, duim: 24 };

// ---------- who walks how ----------
// v: metres per second on a salon floor; stap: length of a step as a share of her leg at 1.1 m/s (slower: shorter and fewer steps, as people do); heup: sway of the hips; arm: swing of the arms; rug: how far the back leans forward (degrees, minus = upright and back);
// breed: half the distance between the feet; veer: spring in the step; om: how much she looks round; lach: her resting face
export const MANIER = {
  fenna:  { v: 1.08, stap: .78, heup: 1.00, arm: 1.05, rug: 1.0, breed: .048, veer: 1.05, om: 1.1, lach: .22 },   // teacher, likes to talk
  yasmin: { v: .94, stap: .77, heup: 1.05, arm: .80, rug: 1.5, breed: .046, veer: .85, om: 1.2, lach: .14 },      // musician, dreamy
  amara:  { v: 1.20, stap: .83, heup: .95, arm: .90, rug: -1.5, breed: .046, veer: .90, om: .7, lach: .10 },      // lawyer, upright
  noor:   { v: 1.05, stap: .78, heup: .85, arm: 1.10, rug: 2.0, breed: .050, veer: 1.10, om: 1.6, lach: .20 },    // student, curious
  elif:   { v: 1.16, stap: .80, heup: .90, arm: 1.10, rug: 1.0, breed: .052, veer: .95, om: .8, lach: .12 },      // barista, straightforward
  zola:   { v: .95, stap: .78, heup: 1.35, arm: .85, rug: -2.0, breed: .048, veer: .80, om: .7, lach: .22 },      // singer, warm and calm
  meilin: { v: 1.10, stap: .77, heup: .75, arm: .75, rug: -1.0, breed: .042, veer: .80, om: .8, lach: .10 },      // architect, precise
  daan:   { v: 1.10, stap: .80, heup: .55, arm: 1.00, rug: 2.5, breed: .066, veer: .90, om: .9, lach: .08 },      // cook, down to earth
  ingrid: { v: .86, stap: .71, heup: .70, arm: .75, rug: 2.5, breed: .056, veer: .70, om: 1.0, lach: .18 },       // retired teacher, 63
  priya:  { v: 1.06, stap: .79, heup: .90, arm: .90, rug: .0, breed: .048, veer: .85, om: .8, lach: .18 },        // doctor, caring
  sofia:  { v: 1.12, stap: .80, heup: 1.25, arm: 1.20, rug: -3.0, breed: .042, veer: 1.10, om: 1.1, lach: .26 },  // dancer
  omar:   { v: 1.02, stap: .78, heup: .55, arm: 1.05, rug: 2.0, breed: .070, veer: 1.00, om: 1.2, lach: .24 },    // nurse on the children's ward, friendly
  kwame:  { v: 1.06, stap: .82, heup: .50, arm: .85, rug: -2.0, breed: .062, veer: .80, om: .6, lach: .14 },     // pilot, straight back, no hurry
  sven:   { v: 1.00, stap: .86, heup: .45, arm: .80, rug: 1.5, breed: .064, veer: .75, om: 1.3, lach: .16 },     // forest ranger, long calm steps, looks at everything
  hiro:   { v: .98, stap: .76, heup: .50, arm: .75, rug: 4.0, breed: .056, veer: .90, om: 1.0, lach: .06 },      // draws comics, a little bent
  lotte:  { v: 1.00, stap: .76, heup: 1.00, arm: 1.10, rug: 1.0, breed: .052, veer: 1.20, om: 1.1, lach: .30 },   // baker, laughs easily
};
const MOODS = {
  happy: { smile: .55, squint: .16, browUp: .08 }, delighted: { smile: .85, squint: .30, browUp: .30, jaw: .05 }, neutral: {}, content: { smile: .32, squint: .08 }, curious: { browUp: .42, smile: .12 }, surprised: { browUp: .75, jaw: .10 },
  nervous: { browUp: .38, press: .35, frown: .10 }, unsure: { browUp: .28, press: .28 }, sad: { frown: .40, browUp: .30 }, relaxed: { smile: .22, squint: .10 }, annoyed: { browDown: .45, press: .30 },
};

// ---------- the gait: one foot, p from heel strike (0) to the next one (1) ----------
const OFF = .62, STEEK = [[0, 22], [.075, 0], [.31, 0], [.40, -10], [.50, -30], [.58, -51], [.62, -60], [.66, -64], [.72, -50], [.79, -20], [.86, 3], [.93, 19], [1, 22]];   // degrees, toes up is plus
// arm: shoulder and elbow against the phase of the leg on the same side
const schouder = p => -Math.cos((p - .03) * TAU), elleboog = p => .5 - .5 * Math.cos((p - .08) * TAU);

/** The line over the floor: corners rounded off, a point every 2 cm. */
function lijn(P) {
  const q = [P[0]]; for (const p of P.slice(1)) if (Math.hypot(p[0] - q.at(-1)[0], p[1] - q.at(-1)[1]) > .03) q.push(p); if (q.length < 2) return null;
  const R = [q[0]]; for (let i = 1; i < q.length - 1; i++) {
    const a = q[i - 1], b = q[i], c = q[i + 1], u = Math.hypot(b[0] - a[0], b[1] - a[1]), v = Math.hypot(c[0] - b[0], c[1] - b[1]), r = Math.min(.50, u * .48, v * .48), s = [b[0] + (a[0] - b[0]) / u * r, b[1] + (a[1] - b[1]) / u * r], e = [b[0] + (c[0] - b[0]) / v * r, b[1] + (c[1] - b[1]) / v * r];
    for (let k = 0; k <= 12; k++) { const t = k / 12, m = 1 - t; R.push([m * m * s[0] + 2 * m * t * b[0] + t * t * e[0], m * m * s[1] + 2 * m * t * b[1] + t * t * e[1]]); }
  } R.push(q.at(-1));
  const L = [0]; for (let i = 1; i < R.length; i++) L.push(L[i - 1] + Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1])); const S = L.at(-1), n = Math.max(2, Math.ceil(S / .02)), x = [], z = []; let j = 0;
  for (let i = 0; i <= n; i++) { const s = S * i / n; while (j < L.length - 2 && L[j + 1] < s) j++; const t = clamp((s - L[j]) / Math.max(L[j + 1] - L[j], 1e-6)); x.push(lerp(R[j][0], R[j + 1][0], t)); z.push(lerp(R[j][1], R[j + 1][1], t)); }
  const yaw = []; for (let i = 0; i <= n; i++) { const a = Math.max(0, i - 2), b = Math.min(n, i + 2), y = Math.atan2(x[b] - x[a], z[b] - z[a]); yaw.push(i ? yaw[i - 1] + wrap(y - yaw[i - 1]) : y); }
  const bocht = yaw.map((y, i) => Math.abs(yaw[Math.min(n, i + 8)] - yaw[Math.max(0, i - 4)]) / (S / n * 12)); return { S, n, x, z, yaw, bocht };
}

/** Plans a walk in time steps of 1/60 s: where the hips are, which way she faces, the phase of the gait, and every footfall. */
function plan({ x, z, yaw, v = 0, fase = null, voeten, eerst }, punten, { snel, stap, breed, staan, eind = null, vast = false }) {
  const D = 1 / 60, L = lijn([[x, z], ...punten]), px = [x], pz = [z], py = [yaw], pv = [v]; if (!L && eind == null) return null;
  let s = 0, u = v, t = 0, h = yaw, w = 0; const begin = L ? L.yaw[0] : yaw, d0 = wrap(begin - yaw), draai = v < .1 && !vast ? (Math.abs(d0) > .75 || !L ? Math.abs(d0) / 2.1 + .25 : 0) : 0, y0 = yaw, dv = vast ? wrap(eind - yaw) : 0, e1 = eind != null && L && !vast && L.S > .5 ? clamp(wrap(eind - L.yaw.at(-1)), -2, 2) * .8 : 0;
  if (L) while (s < L.S - 1e-3 && t < 90) {
    t += D; const i = Math.min(L.n, Math.round(s / L.S * L.n)), rest = L.S - s, wacht = draai && t < draai * .72, vm = snel / (1 + .30 * Math.min(3, L.bocht[i])) * (.55 + .45 * ss(0, .9, L.S)) * 1, vb = vast ? Math.min(.55 * snel, 1.4 * L.S / Math.max(.1, Math.abs(dv))) : vm, goal = wacht ? 0 : Math.min(vb, Math.sqrt(2 * .95 * rest) + .03);
    u += clamp(goal - u, -3 * D, 1.55 * D); if (!wacht) u = Math.max(u, .04); s = Math.min(L.S, s + u * D); const f = s / L.S * L.n, k = Math.min(L.n - 1, Math.floor(f)), g = f - k;
    const want = vast ? y0 + dv * ss(0, .8, s / L.S) : draai && t < draai ? y0 + d0 * ss(0, draai, t) : h + wrap(L.yaw[Math.min(L.n, Math.round(f + 7))] + e1 * ss(L.S - .6, L.S - .05, s) - h); if (vast || draai && t < draai) { w = (want - h) / D; h = want; } else { w += ((want - h) * 60 - 15 * w) * D; h += w * D; }
    px.push(lerp(L.x[k], L.x[k + 1], g)); pz.push(lerp(L.z[k], L.z[k + 1], g)); py.push(h); pv.push(u);
  }
  const last = eind == null ? h : h + wrap(eind - h), dy = last - h, T = Math.abs(dy) / 2.0 + (Math.abs(dy) > .02 ? .3 : 0); for (let q = D; q < T; q += D) { px.push(px.at(-1)); pz.push(pz.at(-1)); py.push(h + dy * ss(0, T, q)); pv.push(0); }
  const stil = px.length; for (let k = 0; k < 14; k++) { px.push(px.at(-1)); pz.push(pz.at(-1)); py.push(last); pv.push(0); }
  // soft start, soft stop, soft turns: everything flows
  const zacht = (A, r, voor) => { const n = A.length, o = new Array(n), at = i => i < 0 ? A[0] + i * voor : A[Math.min(n - 1, i)]; for (let i = 0; i < n; i++) { let a = 0, m = 0; for (let k = -r; k <= r; k++) { const c = 1 + Math.cos(Math.PI * k / (r + 1)); a += c * at(i + k); m += c; } o[i] = a / m; } return o; };
  const dir = [Math.sin(yaw) * v * D, Math.cos(yaw) * v * D], gx = zacht(px, 12, dir[0]), gz = zacht(pz, 12, dir[1]), gy = zacht(py, 9, 0), n = gx.length; for (const [A, a0] of [[gx, x], [gz, z], [gy, yaw]]) { const e = A[0] - a0; for (let i = 0; i < Math.min(n, 40); i++) A[i] -= e * (1 - ss(0, 40, i)); }
  // phase: steps get shorter as she goes slower; turning on the spot takes steps too
  const f = [fase ?? .595], spd = [v], G = [fase == null ? 0 : 1]; let na = 0;
  for (let i = 1; i < n + 150; i++) {
    const a = Math.min(n - 1, i), b = Math.min(n - 1, i - 1), vv = Math.hypot(gx[a] - gx[b], gz[a] - gz[b]) / D, om = Math.abs(gy[a] - gy[b]) / D, dw = vv > .05 ? Math.abs(Math.sin(wrap(Math.atan2(gx[a] - gx[b], gz[a] - gz[b]) - gy[a]) / 2)) : 0, sl = stap * Math.sqrt(clamp(vv / snel, .16, 1.15)) * (1 - .5 * dw); let r = Math.max(vv / (2 * sl), om / 1.75); if (i > stil - 10 || r < .55) r = Math.max(r, i < 6 && fase == null ? .5 : .95);
    f.push(f[i - 1] + Math.min(r, 1.25) * D); spd.push(vv); G.push(Math.min(1, Math.max(vv / snel, Math.min(.42, om / 3)))); if (i > stil && ++na > 95) break;
  }
  const N = f.length, tijd = (q, van = 0) => { for (let i = Math.max(1, van); i < N; i++) if (f[i] >= q) return (i - 1 + (q - f[i - 1]) / Math.max(f[i] - f[i - 1], 1e-9)) * D; return null; }, plek = (t0, sg) => {
    const i = Math.min(n - 1, Math.round(t0 / D)), g = ss(.15, .8, G[Math.min(N - 1, i)] ?? 0), y = gy[i], h = sg * lerp(staan, breed, i >= n - 14 ? 0 : g); return { x: gx[i] + Math.cos(y) * h, z: gz[i] - Math.sin(y) * h, yaw: y };
  };
  const gang = { L: [], R: [] }, einde = [stil * D];
  for (const k of ['L', 'R']) {
    const sg = k === 'L' ? 1 : -1, off = k === eerst ? 0 : .5; let nu = voeten[k].staat, c = Math.floor(f[0] + off); const bezig = voeten[k].zwaai;
    if (bezig) { const p = frac(f[0] + off), r = Math.max(.6, (f[3] - f[0]) / (3 * D)), t1 = tijd(c + 1 - off); if (p > OFF && t1 != null) { const to = plek(tijd(c + 1 + .25 - off) ?? N * D, sg); gang[k].push({ t0: -(p - OFF) / r, t1, van: bezig.van, naar: to, g: bezig.g, h0: bezig.h0 }); nu = to; einde.push(t1); c++; } }
    for (; ; c++) {
      const t0 = tijd(c + OFF - off, 0); if (t0 == null || f[0] + off > c + OFF) { if (t0 == null) break; continue; } const t1 = tijd(c + 1 - off); if (t1 == null) break; const to = plek(tijd(c + 1 + .25 - off) ?? N * D, sg), far = Math.hypot(to.x - nu.x, to.z - nu.z);
      if (far < .018 && Math.abs(wrap(to.yaw - nu.yaw)) < .07) { if (t0 > stil * D) break; continue; }
      gang[k].push({ t0, t1, van: nu, naar: to, g: clamp(far / (stap * 1.75), .12, 1), h0: null }); nu = to; einde.push(t1);
    }
  }
  return { D, n, x: gx, z: gz, yaw: gy, f, G, off: { [eerst]: 0, [eerst === 'L' ? 'R' : 'L']: .5 }, gang, duur: Math.max(...einde) + .20, spd };
}

// ---------- loading ----------
const loader = new GLTFLoader();
/** vrij(x, z): may somebody stand here? (as in plekken.js, which is asked when nothing is given) */
export async function loadMens({ who, renderer, assets = new URL('../../assets/', import.meta.url).href, hair, huid = null, fijn = null, lak = null, verf = null, seed, vrij }) {
  vrij ??= await import('./plekken.js').then(p => p.vrij, () => null) ?? (() => true);
  const id = who.id ?? who, dir = `${assets}clients/${id}/`, [gltf, gezichtje, plat, fijnNu] = await Promise.all([loader.loadAsync(dir + 'mens.glb'), haalGezicht(who.urls?.client ?? assets + (id === 'fenna' ? 'client.glb' : `clients/${id}/client.glb`)), haarVan(kan(hair) ? hair : dir + 'mens_haar.bin').catch(() => null), fijn ?? fetch(dir + 'mens_fijn.bin').then(r => r.ok ? r.arrayBuffer() : null).then(b => b && new Uint8Array(b, 0, 2)[0] === 0x1f ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b).catch(() => null)]);
  const root = gltf.scene.getObjectByName('mens'), info = root.userData, M = { ...MANIER.fenna, ...MANIER[id] }, object = new THREE.Group(); object.name = 'mens_' + id; object.add(root); root.position.set(0, 0, 0);
  let zaad = seed ?? [...id].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7); const rnd = () => { zaad = zaad + 0x6D2B79F5 | 0; let t = Math.imul(zaad ^ zaad >>> 15, 1 | zaad); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // ---- bones: in the file they all stand straight, so a turn in the space of the body is simply a turn
  const B = {}, P = {}, mesh = {}; root.updateMatrixWorld(true); root.traverse(o => { if (o.isBone) { B[o.name] = o; P[o.name] = o.position.clone(); for (let q = o.parent; q && q !== root; q = q.parent) P[o.name].add(q.position); } else if (o.isMesh) mesh[o.name] = o; });
  const len = (a, b) => P[a].distanceTo(P[b]), dirOf = (a, b) => P[b].clone().sub(P[a]).normalize(), W = Object.fromEntries(Object.keys(B).map(k => [k, Q()])), tmp = V(), tmp2 = V(), tmp3 = V(), q1 = Q(), q2 = Q(), m4 = new THREE.Matrix4(), m5 = new THREE.Matrix4();
  const been = len('thighL', 'shinL') + len('shinL', 'footL'), voet = { h: P.footL.y, hiel: info.hiel ?? .055, bal: P.toeL.z - P.footL.z, teen: info.teen ?? .075 }, stap = M.stap * been;
  // turn a bone so that it stands as `w` in the space of the body
  const zet = (n, w) => { W[n].copy(w); const p = B[n].parent; B[n].quaternion.copy(p.isBone ? q1.copy(W[p.name]).invert().multiply(w) : w); }, los = (n, l) => { B[n].quaternion.copy(l); W[n].copy(W[B[n].parent.name]).multiply(l); };
  const waar = (n, o) => { const p = B[n].parent.name; return o.copy(P[n]).sub(P[p]).applyQuaternion(W[p]).add(at[p]); }, at = Object.fromEntries(Object.keys(B).map(k => [k, V()])), plaats = n => waar(n, at[n]);
  const basis = (o, d, h) => { tmp3.crossVectors(d, h).normalize(); tmp2.crossVectors(tmp3, d).normalize(); return o.makeBasis(d, tmp2, tmp3); };
  const bot = {}; for (const k of ['L', 'R']) for (const [a, b] of [['thigh', 'shin'], ['shin', 'foot'], ['arm', 'fore'], ['fore', 'hand']]) { const d = dirOf(a + k, b + k); bot[a + k] = { l: len(a + k, b + k), inv: basis(new THREE.Matrix4(), d, /arm|fore/.test(a) ? V(-1, 0, 0) : X).clone().invert() }; }
  const richt = (n, d, h) => { m4.copy(basis(m5, d, h)).multiply(bot[n].inv); zet(n, q2.setFromRotationMatrix(m4)); };
  /** two bones from joint `a` to point `doel`; `kant`: the side the middle joint goes to */
  function twee(a, b, doel, kant) {
    plaats(a); const A = at[a], l1 = bot[a].l, l2 = bot[b].l, d = tmpA.copy(doel).sub(A), r = Math.min(d.length(), (l1 + l2) * .9995); d.normalize(); const h = tmpB.crossVectors(kant, d).normalize(), c = clamp((l1 * l1 + r * r - l2 * l2) / (2 * l1 * r), -1, 1), s = Math.sqrt(1 - c * c), side = tmpC.crossVectors(d, h).normalize();
    const u = tmpD.copy(d).multiplyScalar(c).addScaledVector(side, s), K = tmpE.copy(A).addScaledVector(u, l1); richt(a, u, h); at[b].copy(K); richt(b, tmpF.copy(A).addScaledVector(d, r).sub(K).normalize(), h); return Math.PI - Math.acos(clamp((l1 * l1 + l2 * l2 - r * r) / (2 * l1 * l2), -1, 1));
  }
  const tmpA = V(), tmpB = V(), tmpC = V(), tmpD = V(), tmpE = V(), tmpF = V();

  // ---- what she looks like: uiterlijk.js (skin, eyes, clothes) and haren.js; the face shapes work on everything that has them
  const kleur = { uHaar: { value: new THREE.Color(0) }, uDek: { value: 0 } }, uit = new Uiterlijk({ renderer, g: gezichtje, mesh, P, B, info, object, kleur, huid, baard: who.beard, fijn: fijnNu, lak, verf, aniso: Math.min(AANRAAK ? 4 : 8, renderer?.capabilities?.getMaxAnisotropy?.() ?? 4) }); await uit.klaar();
  const morph = n => { const l = []; for (const m of Object.values(mesh)) { const i = m.morphTargetDictionary?.[n]; if (i != null) l.push([m.morphTargetInfluences, i]); } return v => { for (const [a, i] of l) a[i] = v; }; }, vorm = Object.fromEntries(['blink', 'smile', 'jaw', 'browUp', 'browDown', 'lookDown', 'lookUp', 'squint', 'funnel', 'press', 'frown', 'zit'].map(n => [n, morph(n)]));
  let haar = null; const zetHaar = async v => { const a = v && !v.kop ? kan(v) ? await haarVan(v) : null : v; if (uit.weg) return; haar?.dispose(); haar = null; if (a) { haar = new Haren(renderer, a, { stoel: info.stoel, hoofd: P.head, nek: P.neck, borst: P.chest }); object.add(haar.mesh); kleur.uHaar.value.setRGB(...a.kop.wortel); } kleur.uDek.value = a ? 1 : 0; }; zetHaar(plat || null);

  // ---- state
  const S = { x: 0, z: 0, yaw: 0, v: 0, t: 0, plan: null, pt: 0, klaar: null, fase: 0, g: 0, kant: rnd() < .5 ? 1 : -1, kantNu: 0, kantT: 2 + rnd() * 5, zit: 0, zt: null, dood: false };
  const staan = Math.max(M.breed + .022, Math.abs(P.footL.x) * .96), voeten = {}; const zetNeer = () => { for (const [k, sg] of [['L', 1], ['R', -1]]) voeten[k] = { staat: { x: S.x + Math.cos(S.yaw) * sg * staan, z: S.z - Math.sin(S.yaw) * sg * staan, yaw: S.yaw }, zwaai: null, strike: -9 }; }; zetNeer();
  const gezicht = { doel: null, blik: [0, 0], ogen: [0, 0], hoofd: [0, 0, 0, 0], borst: [0, 0], rond: 1, naar: [0, 0], knip: 1 + rnd() * 3, kt: 9, mood: {}, moodNu: {}, zeg: false, zt: 0, mond: [0, 0], md: [0, 0] };

  // ---- one foot at this moment -> ankle in the space of the body, and the turn of foot and toes
  const punt = { L: { a: V(), q: Q(), tq: Q(), hoek: 0, vast: true }, R: { a: V(), q: Q(), tq: Q(), hoek: 0, vast: true } };
  // The sole as it really is: a shoe rolls over its heel without slipping, and in front it hinges in the ball of the foot while the toes stay where they are. Worked out once, per half degree.
  const punt0 = (m, i, u) => { const b = m.geometry.attributes.skinIndex.getX(i); return u.fromBufferAttribute(m.geometry.attributes.position, i).applyMatrix4(m.bindMatrix).applyMatrix4(m.skeleton.boneInverses[b]).add(P[m.skeleton.bones[b].name]); };   // where a point of the skin or cloth is while she stands
  const zool = {}; { const c = mesh.clothing, g = c.geometry, sp = g.attributes.position, sw = g.attributes.skinWeight, si = g.attributes.skinIndex, bn = c.skeleton.bones.map(b => b.name), u = V();
    for (const k of ['L', 'R']) {
      const F = [], N = [], ay = P['foot' + k].y, az = P['foot' + k].z, ty = P['toe' + k].y, tz = P['toe' + k].z; for (let i = 0; i < sp.count; i++) { let f = 0, t = 0; for (let j = 0; j < 4; j++) { const n = bn[si.getComponent(i, j)], w = sw.getComponent(i, j); if (n === 'foot' + k) f += w; if (n === 'toe' + k) t += w; } if (f + t < .9) continue; punt0(c, i, u); if (u.y > .03) continue; if (f > .5) F.push([u.y - ay, u.z - az]); if (t > .4) N.push([u.y - ty, u.z - tz]); }
      const wiel = [[ay, 0]]; let y = ay, z = 0; for (let q = 1; q <= 60; q++) { const a0 = -(q - 1) * .5 * RAD, a1 = -q * .5 * RAD; let lo = 9, pz = 0; for (const [fy, fz] of F) { const h = Math.cos(a1) * fy - Math.sin(a1) * fz; if (h < lo) { lo = h; pz = Math.sin(a0) * fy + Math.cos(a0) * fz - (Math.sin(a1) * fy + Math.cos(a1) * fz); } } y = -lo; z += pz; wiel.push([y, z]); }
      zool[k] = { F: hol(F), N: hol(N), wiel, ay, dy: ay - ty, dz: tz - az, ty };
    } }
  function hol(A) { const o = new Map(); for (let q = -90; q <= 90; q += 3) { const a = q * RAD; let lo = 9, b = null; for (const e of A) { const h = Math.cos(a) * e[0] - Math.sin(a) * e[1]; if (h < lo) { lo = h; b = e; } } if (b) o.set(b, 1); } return [...o.keys()]; }
  function enkel(k, pl, th, o) { // planted with the foot at th degrees
    const Z = zool[k]; let yy, zz; if (th > 0) { const q = Math.min(59.99, th * 2), i = Math.floor(q), f = q - i; yy = lerp(Z.wiel[i][0], Z.wiel[i + 1][0], f); zz = lerp(Z.wiel[i][1], Z.wiel[i + 1][1], f); } else { const a = -th * RAD, c = Math.cos(a), s = Math.sin(a); yy = Z.ty + c * Z.dy + s * Z.dz; zz = Z.dz + s * Z.dy - c * Z.dz; }
    o.set(pl.x + Math.sin(pl.yaw) * zz, yy, pl.z + Math.cos(pl.yaw) * zz); return o;
  }
  const laag = (k, th, bend) => { const Z = zool[k], a = -th * RAD, s = Math.sin(a), c = Math.cos(a), b = -(th + bend) * RAD, sb = Math.sin(b), cb = Math.cos(b), j = -c * Z.dy - s * Z.dz; let lo = 9; for (const [y, z] of Z.F) lo = Math.min(lo, c * y - s * z); for (const [y, z] of Z.N) lo = Math.min(lo, j + cb * y - sb * z); return -lo; };
  function voetNu(k, t) {
    const o = punt[k], pl = S.plan; let st = voeten[k].staat, ev = null, vorig = null, volgend = null; if (pl) { for (const e of pl.gang[k]) { if (t >= e.t1) { st = e.naar; vorig = e; } else if (t >= e.t0) { ev = e; break; } else { volgend = e; break; } } }
    const w = voeten[k]; w.nu = st; w.ev = ev; let th = 0, bend = 0, yaw = st.yaw;
    if (ev) {
      const u = clamp((t - ev.t0) / (ev.t1 - ev.t0)), g = ev.g, p = OFF + (1 - OFF) * u, amp = lerp(.30, 1, g); th = curve(STEEK, p) * (p < .8 ? amp : lerp(.15, 1, g)); const t0 = -58 * amp, t1 = 22 * lerp(.15, 1, g); bend = Math.max(0, -th) * (1 - ss(0, .30, u));
      enkel(k, ev.van, t0, tmpA); enkel(k, ev.naar, t1, tmpB); const m = lerp(.9, 1.15, g), f = u * u * (3 - 2 * u) * (1 - .0) + m * u * (1 - u) * (1 - u) - .25 * g * u * u * (1 - u); o.a.lerpVectors(tmpA, tmpB, clamp(f)); yaw = ev.van.yaw + wrap(ev.naar.yaw - ev.van.yaw) * ss(.1, .85, u); o.a.y = laag(k, th, bend) + (.012 + .016 * g) * Math.sin(Math.PI * u) ** 1.2; o.vast = false;
    } else {
      const D1 = .60; if (vorig) { const q = (t - vorig.t1) / D1; if (q < .16) th = Math.max(th, 22 * lerp(.15, 1, vorig.g) * (1 - ss(0, .125, q))); } if (volgend) { const q = 1 - (volgend.t0 - t) / (volgend.g > .3 ? D1 : .42); if (q > .5) th = Math.min(th, curve(STEEK, OFF * clamp(q)) * lerp(.30, 1, volgend.g)); }
      bend = Math.max(0, -th); enkel(k, st, th, o.a); o.vast = true; o.bal = th <= 0; }
    o.th = th; o.yaw = yaw; const dx = o.a.x - S.x, dz = o.a.z - S.z, c = Math.cos(S.yaw), s = Math.sin(S.yaw); o.w ??= V(); o.w.copy(o.a); o.a.set(c * dx - s * dz, o.a.y, s * dx + c * dz); rot(o.q, wrap(yaw - S.yaw) / RAD, -th); rot(o.tq, 0, -bend); return o;
  }

  // ---- the whole body, from the hips up and down
  const heup = V(), Qp = Q(), Qc = Q(), Qd = Q(), kant = V(), q1b = Q(), zelfde = Q(), palm = Object.fromEntries([['L', 1], ['R', -1]].map(([k, sg]) => [k, basis(new THREE.Matrix4(), V(0, -1, 0), V(-sg, 0, 0)).clone().invert()])), greepje = () => ({ p: V(), q: Q(), k: V() }), G0 = greepje(), G1 = greepje(), los0 = greepje(), nu0 = { x: 0, z: 0, y: P.pelvis.y, yaw: 0, tilt: 2, rug: M.rug, rol: 0, hoofd: 0, draai: 0, w: 0 };
  S.hand = { L: { van: LOS, naar: LOS, u: 1, T: 1, hoog: 0, uit: greepje() }, R: { van: LOS, naar: LOS, u: 1, T: 1, hoog: 0, uit: greepje() } };
  /** Where a hand is: the wrist, the turn of the hand and the side the elbow goes to, in the space of the body. los: hanging; schoot: on her own thigh; samen: together in the lap; punt: on something in the room; lijf: somewhere on her own body. */
  function greep(k, s, o) {
    const sg = k === 'L' ? 1 : -1; if (s.n === 'los') { o.p.copy(los0.p); o.q.copy(los0.q); o.k.copy(los0.k); return; } if (s.n === 'vast') { o.p.copy(s.p); o.q.copy(s.q); o.k.copy(s.k); return; }
    const v = tmpA, h = tmpB, up = tmpC; o.k.set(sg * .62, -.45, -.70);
    if (s.n === 'schoot' || s.n === 'samen') {
      const th = at['thigh' + k], kn = at['shin' + k], d = tmpD.copy(kn).sub(th), l = d.length(); d.normalize(); up.set(sg * .06, 1, 0); up.addScaledVector(d, -up.dot(d)).normalize();
      if (s.n === 'schoot') { const f = s.f ?? clamp(.52 + (S.zt?.nu.rug ?? 0) * .0075, .38, .56); o.p.copy(th).addScaledVector(d, l * f).addScaledVector(up, dijDik + (.56 - f) * dijTaps + (s.op ?? handDik + .006)); o.p.x += sg * (s.uit ?? .014); v.copy(d).add(tmpE.set(-sg * (s.in ?? .34), -.06, 0)).normalize(); h.copy(up).negate(); }
      else { o.p.copy(th).addScaledVector(d, l * .30).addScaledVector(up, dijDik * .74 + handDik + .002 + (k === s.op ? .026 : 0)); o.p.x = sg * (k === s.op ? .062 : .070) + (s.zij ?? 0); o.p.z += k === s.op ? .012 : 0; v.set(-sg * .86, -.10, .42).normalize(); h.set(-sg * .10, -.93, -.18).normalize(); o.k.set(sg * .8, -.45, -.4); }
    } else if (s.n === 'punt') { const c = Math.cos(S.yaw), q = Math.sin(S.yaw), dx = s.p[0] - S.x, dz = s.p[2] - S.z, y = (s.kijk ?? 0) - S.yaw; o.p.set(c * dx - q * dz, s.p[1], q * dx + c * dz); v.set(Math.sin(y), s.af ?? -.12, Math.cos(y)).normalize(); h.set(-sg * (s.kantel ?? .12), -1, 0).normalize(); if (s.k) o.k.set(sg * s.k[0], s.k[1], s.k[2]); }
    else { const b = s.b; o.p.set(sg * s.p[0], s.p[1], s.p[2]).sub(P[b]).applyQuaternion(W[b]).add(at[b]); v.set(sg * s.v[0], s.v[1], s.v[2]).normalize().applyQuaternion(W[b]); h.set(sg * s.h[0], s.h[1], s.h[2]).normalize().applyQuaternion(W[b]); if (s.k) o.k.set(sg * s.k[0], s.k[1], s.k[2]); o.k.applyQuaternion(W[b]); }
    m4.copy(basis(m5, v, h)).multiply(palm[k]); o.q.setFromRotationMatrix(m4);
  }
  /** A hand goes somewhere else, in T seconds, with a small arc. */
  const pak = (k, naar, T = .8, hoog = .04) => { const H = S.hand[k]; if (H.naar === naar) return; H.van = H.u < 1 ? { n: 'vast', p: H.uit.p.clone(), q: H.uit.q.clone(), k: H.uit.k.clone() } : H.naar; H.naar = naar; H.u = 0; H.T = T; H.hoog = hoog; }, laat = (T = .5) => { for (const k of ['L', 'R']) pak(k, LOS, T, .02); };
  function houding(dt) {
    const t = S.t, pl = S.plan, i = pl ? S.pt / pl.D : 0, ip = Math.floor(i), fr = i - ip, take = (A, n = A.length) => lerp(A[Math.min(n - 1, ip)], A[Math.min(n - 1, ip + 1)], fr), Z = S.zt, z = Z?.nu;
    if (pl) { const nx = take(pl.x), nz = take(pl.z); S.v = take(pl.spd); S.x = nx; S.z = nz; S.yaw = take(pl.yaw); S.fase = take(pl.f); S.gDoel = take(pl.G); } else { S.gDoel = 0; S.v = 0; } S.g += (S.gDoel - S.g) * (1 - Math.exp(-dt * 7)); const g = S.g, pL = frac(S.fase + (pl ? pl.off.L : 0));
    if (Z) { stuur(dt); S.yaw = z.yaw; S.x = z.x - Math.sin(z.yaw) * P.pelvis.z; S.z = z.z - Math.cos(z.yaw) * P.pelvis.z; }
    object.position.x = S.x; object.position.z = S.z; object.rotation.y = S.yaw; for (const k of ['L', 'R']) if (Z) voetZit(k); else voetNu(k, S.pt);
    // standing: the weight goes from one leg to the other now and then, breathing never stops
    if (!pl && !Z && (S.kantT -= dt) < 0) { S.kantT = 4 + rnd() * 8; S.kant = -S.kant * (.65 + .5 * rnd()); if (Math.abs(S.kant) < .5) S.kant = Math.sign(S.kant) * .8; } S.kantNu += (S.kant * (pl || Z ? 0 : 1) - S.kantNu) * (1 - Math.exp(-dt * (pl || Z ? 4 : 1.7)));
    const adem = Math.sin(t * TAU / 4.1), wieg = S.kantNu, c1 = Math.cos((pL - .31) * TAU), idle = 1 - g, fijn = Math.sin(t * .83) * .5 + Math.sin(t * 1.37 + 2) * .5, zw = z ? z.w : 0;
    const yaw = z ? z.draai + .5 * fijn * zw : -5.0 * M.heup ** .5 * g * Math.cos((pL - .02) * TAU) + 2.2 * wieg * idle, roll = z ? z.rol + .35 * Math.sin(t * .51) * zw : 3.8 * M.heup * g * Math.cos((pL - .16) * TAU) + 3.4 * M.heup ** .5 * wieg * idle, tilt = z ? z.tilt : 2 + 2.2 * g;
    if (z) heup.set(0, z.y, P.pelvis.z); else heup.set(.023 * M.heup ** .4 * g * c1 + .034 * wieg * idle + .0015 * fijn, P.pelvis.y - .004 - .010 * Math.abs(wieg) * idle - g * (.019 + .0145 * M.veer * Math.cos((pL - .055) * 2 * TAU)), P.pelvis.z + .008 * g * Math.sin((pL - .1) * 2 * TAU));
    rot(Qp, yaw, tilt, roll);
    // never further than the legs can reach
    if (!Z || Z.B && zw < .999 || Z?.sta) for (const k of ['L', 'R']) { const o = punt[k], f = o.vast ? 1 : Z ? 0 : ss(.90, 1, frac(S.fase + (pl?.off[k] ?? 0))); if (!f) continue; tmpA.copy(P['thigh' + k]).sub(P.pelvis).applyQuaternion(Qp); const dx = o.a.x - heup.x - tmpA.x, dz = o.a.z - heup.z - tmpA.z, top = o.a.y + Math.sqrt(Math.max(.05, (been * .9965) ** 2 - dx * dx - dz * dz)) - tmpA.y, over = heup.y - top; if (over > -.012) heup.y -= f * (over < .012 ? (over + .012) ** 2 / .048 : over); }
    B.pelvis.position.copy(heup); at.pelvis.copy(heup); zet('pelvis', Qp); const hurk = z ? clamp((P.pelvis.y - heup.y) / .16) : 0;
    let buig = 0; for (const k of ['L', 'R']) {
      const sg = k === 'L' ? 1 : -1, o = punt[k], ky = (yaw * .4 * (1 - hurk) + sg * lerp(3, 5, hurk)) * RAD + (z ? z.draai * RAD * .5 : 0) + clamp(wrap(o.yaw - S.yaw), -1.2, 1.2) * .6; plaats('thigh' + k); kant.set(Math.sin(ky), .9 * hurk, Math.cos(ky)); const kn = twee('thigh' + k, 'shin' + k, o.a, kant.normalize()); o.knie = kn / RAD; plaats('foot' + k); zet('foot' + k, o.q); los('toe' + k, o.tq);
      tmpA.set(0, 0, 1).applyQuaternion(Qp); tmpB.copy(at['shin' + k]).sub(at['thigh' + k]).normalize(); o.heup = Math.acos(clamp(-tmpB.dot(tmpC.set(0, 1, 0).applyQuaternion(Qp)), -1, 1)) / RAD * Math.sign(tmpB.dot(tmpA)); buig += Math.max(0, o.heup) / 2;
    }
    vorm.zit(ss(28, 72, buig));
    // back: the shoulders turn against the hips and stay level
    const schY = 5.2 * M.arm ** .5 * g * Math.cos((pL - .04) * TAU) + gezicht.borst[0] * (z ? 1 - .8 * ss(20, 45, -z.rug) : 1), dY = (schY - (z ? 0 : yaw)) / 3, dR = (-roll * (z ? .75 : .92) + (1.1 * M.heup * g * c1 * -1)) / 3, romp = z ? z.rug + .3 * adem * zw : M.rug + 3.4 * g + .8 + tilt * .15, rug = romp - tilt, sp = [.34, .36, .30];
    ['spine1', 'spine2', 'chest'].forEach((n, j) => { plaats(n); los(n, rot(q2, dY, rug * sp[j] + (j ? -.45 * adem : .25 * adem) + gezicht.borst[1] * .3, dR)); }); Qc.copy(W.chest);
    // head: steady in space, whatever the shoulders do
    const H = gezicht.hoofd; S.hoofdP = z ? z.hoofd : 0; rot(Qd, H[0], -H[1] + 1.5 * g * Math.sin((pL - .1) * 2 * TAU) * .4, H[2] ?? 0); if (z) Qd.premultiply(q2.setFromAxisAngle(X, z.hoofd * RAD)); q2.copy(Qc).invert().multiply(Qd); plaats('neck'); los('neck', q1b.copy(zelfde).slerp(q2, .42)); plaats('head'); zet('head', Qd);
    for (const k of ['L', 'R']) { const n = mesh['eye_' + k]; if (n) rot(n.quaternion, gezicht.ogen[0], -gezicht.ogen[1]); }
    // arms: they hang and swing, unless a hand has something to do
    const buk = z ? romp : 0; for (const k of ['L', 'R']) {
      const sg = k === 'L' ? 1 : -1, p = frac(pL + (k === 'L' ? 0 : .5)), sw = schouder(p), a = M.arm * g, HD = S.hand[k]; plaats('clav' + k); los('clav' + k, rot(q2, 0, 0, sg * .5 * adem));
      const f = 2 + 1.0 * fijn * idle + a * (-2.5 + 17.5 * sw), e = 7 * idle + g * (9 + 15 * M.arm * elleboog(p)), binnen = 3 * idle + 5 * g, uit = lerp(uitStaan, uitLoop, g) + 1.6 * Math.max(0, -sg * wieg) * idle; plaats('arm' + k); los('arm' + k, rot(q2, -sg * 3 * g * Math.max(0, sw), -f - (z ? buk * .8 : Math.abs(rug) > 3 ? rug * .4 : 0), sg * (uit - binnen))); plaats('fore' + k); los('fore' + k, rot(q2, sg * (3 - 4 * g * elleboog(p)), -e, sg * binnen * .9)); plaats('hand' + k); los('hand' + k, rot(q2, 0, 3 - 5 * g * sw * .6, 0));
      if (HD.u < 1) HD.u = Math.min(1, HD.u + dt / HD.T); if (HD.naar !== LOS || HD.u < 1) {
        los0.p.copy(at['hand' + k]); los0.q.copy(W['hand' + k]); tmpA.copy(at['hand' + k]).sub(at['arm' + k]).normalize(); tmpB.copy(at['fore' + k]).sub(at['arm' + k]); los0.k.copy(tmpB).addScaledVector(tmpA, -tmpB.dot(tmpA)).normalize(); const o = HD.uit, u = HD.u, m = u * u * (3 - 2 * u); greep(k, HD.naar, G1); if (u < 1) { greep(k, HD.van, G0); o.p.lerpVectors(G0.p, G1.p, m); o.p.y += HD.hoog * Math.sin(Math.PI * u); o.p.z += HD.hoog * .5 * Math.sin(Math.PI * u); o.q.copy(G0.q).slerp(G1.q, m); o.k.lerpVectors(G0.k, G1.k, m).normalize(); } else { o.p.copy(G1.p); o.q.copy(G1.q); o.k.copy(G1.k); }
        twee('arm' + k, 'fore' + k, o.p, tmpF.copy(o.k)); plaats('hand' + k); zet('hand' + k, o.q); }
      const krul = lerp(krulVan(HD.van), krulVan(HD.naar), HD.u); los('ving' + k, rot(q2, 0, 0, sg * krul)); los('top' + k, rot(q2, 0, 0, sg * krul * 1.3)); los('duim' + k, q2.setFromAxisAngle(sg > 0 ? DUIML : DUIMR, lerp(duimVan(HD.van), duimVan(HD.naar), HD.u) * RAD));
    }
  }
  const handDik = (P.handL.y - P.vingL.y) * .46;   // the palm lies on what it rests on, not in it
  const DUIML = V(1, 0, 1).normalize(), DUIMR = V(1, 0, -1).normalize(), krulVan = s => -(s.krul ?? 0), duimVan = s => s.duim ?? Math.min(16, (s.krul ?? 0) * .8), dijMaat = (bij, anders) => { let d = 0; const c = mesh.clothing, u = V(), bn = c.skeleton.bones.map(b => b.name), si = c.geometry.attributes.skinIndex; for (let i = 0; i < si.count; i++) { if (bn[si.getX(i)] !== 'thighL') continue; punt0(c, i, u); if (Math.abs((P.thighL.y - u.y) / (P.thighL.y - P.shinL.y) - bij) < .06 && Math.abs(u.x - P.thighL.x) < .035) d = Math.max(d, u.z - P.thighL.z); } return d || anders; }, dijDik = dijMaat(.56, .108), dijTaps = clamp((dijMaat(.36, .118) - dijDik) / .20, 0, .2);   // the thigh is thicker nearer the hip

  // ---- sitting and lying: the body goes from one posture to the next, along numbers that flow; the feet and the hands go one by one
  const stroom = (K, t) => { const n = K.length; if (n < 2 || t <= K[0][0]) return K[0][1]; if (t >= K[n - 1][0]) return K[n - 1][1]; let i = 1; while (K[i][0] < t) i++; const sl = j => { if (j < 1 || j > n - 2) return 0; const p = (K[j][1] - K[j - 1][1]) / (K[j][0] - K[j - 1][0]), q = (K[j + 1][1] - K[j][1]) / (K[j + 1][0] - K[j][0]); return p * q <= 0 ? 0 : 2 * p * q / (p + q); }, [a, u] = K[i - 1], [b, v] = K[i], h = b - a, s = (t - a) / h, s2 = s * s, s3 = s2 * s; return u * (2 * s3 - 3 * s2 + 1) + h * sl(i - 1) * (s3 - 2 * s2 + s) + v * (3 * s2 - 2 * s3) + h * sl(i) * (s3 - s2); };
  /** keys: [[seconds, { x, z, y, yaw, tilt, rug, rol, hoofd, draai, w }], ...]; voet, hand: { L: [{ t0, t1, naar }], R: [...] } */
  function beweeg(keys, { voet = {}, hand = {}, duur, klaar = null, sta = false } = {}) {
    const Z = S.zt, K = {}; for (const c in Z.nu) { K[c] = [[0, Z.nu[c]]]; for (const [t, v] of keys) if (v[c] != null && t > K[c].at(-1)[0]) K[c].push([t, v[c]]); } const T = duur ?? keys.at(-1)[0]; Z.M = { K, t: 0, T, voet: { L: [...(voet.L || [])], R: [...(voet.R || [])] }, hand: { L: [...(hand.L || [])], R: [...(hand.R || [])] }, klaar }; Z.sta = sta;
  }
  function stuur(dt) {
    const Z = S.zt, B = Z.M; if (!B) { if (Z.rust && (Z.T -= dt) < 0) verzit(); return; } B.t = Math.min(B.T, B.t + dt); for (const c in B.K) Z.nu[c] = stroom(B.K[c], B.t); for (const k of ['L', 'R']) while (B.hand[k].length && B.t >= B.hand[k][0].t0) { const e = B.hand[k].shift(); pak(k, e.naar, e.t1 - e.t0, e.hoog); }
    if (B.t >= B.T) { Z.M = null; for (const k of ['L', 'R']) { const l = B.voet[k].at(-1); if (l) Z.voet[k] = l.naar; } Z.af = B.klaar; }
  }
  function voetZit(k) { // the feet of somebody who sits: on the floor, on the rest, or through the air
    const Z = S.zt, o = punt[k]; let st = Z.voet[k], ev = null; if (Z.M) for (const e of Z.M.voet[k]) { if (Z.M.t >= e.t1) st = e.naar; else if (Z.M.t >= e.t0) { ev = e; ev.van ||= st; break; } else break; }
    let th = st.th || 0, yaw = st.yaw, uit = st.uit || 0; if (ev) { const n = ev.naar, v = ev.van, u = (Z.M.t - ev.t0) / (ev.t1 - ev.t0), e = ev.hoogst === 'eerst' ? ss(.16, 1, u) : ev.hoogst === 'laatst' ? ss(0, .84, u) : ss(0, 1, u), y = ev.hoogst === 'eerst' ? ss(0, .62, u) : ev.hoogst === 'laatst' ? ss(.38, 1, u) : e; o.a.set(lerp(v.x, n.x, e), lerp(v.y, n.y, y) + (ev.hoog ?? .05) * Math.sin(Math.PI * u) ** 1.3, lerp(v.z, n.z, e)); th = lerp(v.th || 0, n.th || 0, e) - (ev.af ?? 10) * Math.sin(Math.PI * u); yaw = v.yaw + wrap(n.yaw - v.yaw) * e; uit = lerp(v.uit || 0, n.uit || 0, e); } else o.a.set(st.x, st.y, st.z);
    o.th = th; o.yaw = yaw; o.vast = !ev && !st.los; const dx = o.a.x - S.x, dz = o.a.z - S.z, c = Math.cos(S.yaw), s = Math.sin(S.yaw); o.w ??= V(); o.w.copy(o.a); o.a.set(c * dx - s * dz, o.a.y, s * dx + c * dz); rot(o.q, wrap(yaw - S.yaw) / RAD, 0); if (uit) o.q.multiply(q2.setFromAxisAngle(Z1, (k === 'L' ? -1 : 1) * uit * RAD)); o.q.multiply(q2.setFromAxisAngle(X, -th * RAD)); o.tq.identity(); return o;
  }
  /** Everything about one seat for this body, in the room. B: where she stands before it, E: seated upright, where the hips touch down; R: at rest. */
  function zetel(q) {
    const a = (q.kijk ?? 0) * RAD, ax = (y, p = q.p) => (fw, si = 0) => [p[0] + Math.sin(y) * fw + Math.cos(y) * si, p[1] + Math.cos(y) * fw - Math.sin(y) * si], w = ax(a), dij = bot.thighL.l, y = (q.zit ?? .45) + info.zit - (q.zink ?? .02), hx = P.thighL.x, ay = P.footL.y, foot = (A, yaw, sg, fw, si, h = 0, x = {}) => { const [x0, z0] = A(fw, sg * si); return { x: x0, z: z0, y: ay + h, yaw: yaw + sg * (x.open ?? .10), th: x.th || 0, uit: x.uit || 0 }; }, both = f => ({ L: f(1), R: f(-1) });
    const op = (x, z, yaw) => ({ x, z, yaw }), pel = (A, fw, si = 0) => { const [x, z] = A(fw, si); return { x, z }; }; const o = { q, a, y };
    if (q.lig) { // on her back: the head where it lies during a treatment, everything else hangs from that
      const L = q.lig, i = q.in, dik = clamp((schouderDik - .092) * 1.1 + .006, 0, .045), c = i.kijk * RAD, C = ax(c, i.zit), tr = -L.romp, tl = tr - 7, v = V(0, 0, 0), add = (n, m, d) => v.add(tmpA.copy(P[n]).sub(P[m]).applyQuaternion(rot(q2, 0, d))); add('spine1', 'pelvis', tl); add('spine2', 'spine1', tl + (tr - tl) * .34); add('chest', 'spine2', tl + (tr - tl) * .7); add('neck', 'chest', tr); add('head', 'neck', lerp(tr, -L.hoofd, .42));
      const hips = [L.p[0] - Math.sin(a) * v.z, L.p[1] - v.y + dik, L.p[2] - Math.cos(a) * v.z], w2 = ax(a, [hips[0], hips[2]]), ver = bot.thighL.l + bot.shinL.l; o.B = op(i.sta[0], i.sta[1], c); o.E = { ...pel(C, 0), y: y + .004, yaw: c, tilt: -4, rug: 6, rol: 0, hoofd: 4, draai: 0, w: 1 }; o.R = { x: hips[0], z: hips[2], y: hips[1], yaw: c + wrap(a - c), tilt: tl, rug: tr, rol: 0, hoofd: -L.hoofd, draai: 0, w: 1 };
      o.voetR = both(sg => { const [x, z] = w2(ver * .975, sg * .085); return { x, z, y: L.voet + .052, yaw: o.R.yaw, th: 62, uit: 20, los: true }; }); o.handR = both(() => HAND.buik); o.anders = [{ hand: both(() => HAND.buik) }, { hand: both(() => HAND.naast) }, { hand: { L: HAND.buik, R: HAND.naast } }]; o.steun = { n: 'punt', p: [...L.steun], kijk: L.steunKijk * RAD, af: -.05, k: [.5, -.2, -.85] }; o.lig = true;
    } else {
      const terug = -(q.achter ?? .14) + rugDik - .006, voor = q.rand ?? .35, hip = Math.max(terug, voor - .015 - dij), leun = q.helling ?? 9, knie = hip + dij * .98, enkel = q.voet ? q.voet.d : Math.max(voor + .105, knie + .06), breed = q.voet ? .078 : hx + .008;
      o.R = { ...pel(w, hip), y, yaw: a, tilt: -(leun * .75 + 8), rug: -leun, rol: 0, hoofd: -leun * .22, draai: 0, w: 1 }; o.voetR = both(sg => foot(w, a, sg, enkel, breed, q.voet?.h ?? 0, { th: q.voet?.th ?? 0, open: q.voet ? .06 : .12 }));
      if (q.in) { const c = q.in.kijk * RAD, C = ax(c, q.in.zit); o.B = op(q.in.sta[0], q.in.sta[1], c); o.E = { ...pel(C, 0), y: y + .006, yaw: c, tilt: -5, rug: 5, rol: 0, hoofd: 3, draai: 0, w: 1 }; o.R.yaw = c + wrap(a - c); }
      else { const [x, z] = w(Math.max(voor + .085, knie - .02)); o.B = op(x, z, a); o.E = { ...o.R, ...pel(w, hip + .035), y: y + .006, tilt: -7, rug: 5, hoofd: 3 }; }
      const arm = q.arm && both(sg => { const [x, z] = w(q.arm.d, sg * q.arm.b); return { n: 'punt', p: [x, q.arm.h + .034, z], kijk: a + sg * .05, af: -.22, kantel: 0, k: [.55, -.55, -.62], krul: 16 }; }); o.arm = arm; const rust = [{ hand: both(() => HAND.schoot) }, { hand: both(() => HAND.samenL) }, { hand: both(() => HAND.samenR), rol: 1.5 }];
      if (arm) rust.unshift({ hand: arm }, { hand: arm }, { hand: { L: arm.L, R: HAND.schoot }, rol: -1.6 }, { hand: { L: HAND.schoot, R: arm.R }, rol: 1.6 });
      if (!q.voet) { const kruis = s => ({ [s]: foot(w, a, s === 'L' ? 1 : -1, enkel + .105, -.030, 0, { open: .22, th: 0 }), [s === 'L' ? 'R' : 'L']: foot(w, a, s === 'L' ? -1 : 1, enkel + .015, -.018, 0, { open: .16 }) }); rust.push({ hand: both(() => HAND.samenL), voet: kruis('L') }, { hand: both(() => HAND.schoot), voet: kruis('R') }, { hand: both(() => HAND.schoot), voet: both(sg => foot(w, a, sg, enkel + (sg > 0 ? .08 : -.01), breed + .012)) }, { hand: both(() => HAND.samenR), rug: 9, voet: both(sg => foot(w, a, sg, enkel - .02, breed)) }); }
      o.anders = rust; o.handR = rust[0].hand;
    } o.voetB = both(sg => ({ x: o.B.x + Math.cos(o.B.yaw) * sg * staan, z: o.B.z - Math.sin(o.B.yaw) * sg * staan, y: ay, yaw: o.B.yaw })); return o;
  }
  const HAND = { schoot: { n: 'schoot', krul: 8 }, samenL: { n: 'samen', op: 'L', krul: 14 }, samenR: { n: 'samen', op: 'R', krul: 14 }, buik: { n: 'lijf', b: 'spine1', p: [.085, P.spine1.y + .03, .135], v: [-.93, -.10, .10], h: [0, .05, -1], k: [1, -.25, -.25], krul: 8 }, naast: { n: 'lijf', b: 'pelvis', p: [.235, P.pelvis.y - .03, -.055], v: [-.05, -1, .02], h: [-.55, 0, -.8], k: [.6, 0, -.8], krul: 14 }, voorL: { n: 'lijf', b: 'pelvis', p: [.052, P.pelvis.y - .035, .165], v: [-.80, -.55, .10], h: [-.05, .05, -1], k: [.85, -.2, -.45], krul: 20 }, voorR: { n: 'lijf', b: 'pelvis', p: [.060, P.pelvis.y - .010, .140], v: [-.72, -.66, .10], h: [-.05, .05, -1], k: [.85, -.2, -.45], krul: 20 } };
  const rugDik = (() => { let d = .11; const c = mesh.clothing, u = V(), bn = c.skeleton.bones.map(b => b.name), si = c.geometry.attributes.skinIndex; for (let i = 0; i < si.count; i++) { if (!/pelvis|spine|thigh/.test(bn[si.getX(i)])) continue; punt0(c, i, u); if (Math.abs(u.y - P.pelvis.y) < .05) d = Math.max(d, P.pelvis.z - u.z); } return d; })();
  const schouderDik = (() => { let d = 0; const c = mesh.clothing, u = V(), bn = c.skeleton.bones.map(b => b.name), si = c.geometry.attributes.skinIndex, y0 = lerp(P.chest.y, P.neck.y, .45); for (let i = 0; i < si.count; i++) { if (!/chest|spine|clav/.test(bn[si.getX(i)])) continue; punt0(c, i, u); if (Math.abs(u.y - y0) < .09 && Math.abs(u.x) < .08) d = Math.max(d, P.head.z - u.z); } return d || .125; })();
  /** From standing in front of the seat to rest. */
  function gaZitten(o, klaar) {
    const T = 1.55 / M.v ** .35, s = { x: S.x + Math.sin(S.yaw) * heup.z + Math.cos(S.yaw) * heup.x, z: S.z + Math.cos(S.yaw) * heup.z - Math.sin(S.yaw) * heup.x, y: heup.y }, E = o.E, R = o.R, mid = (f, g) => ({ x: lerp(s.x, E.x, f), z: lerp(s.z, E.z, f), y: lerp(s.y, E.y, g) }), yaw0 = S.yaw + wrap(E.yaw - S.yaw), turn = yaw0 - E.yaw;
    const e = new THREE.Euler().setFromQuaternion(W.pelvis, 'YZX'), c = new THREE.Euler().setFromQuaternion(W.chest, 'YZX'); S.zt = { o, nu: { ...nu0, ...s, yaw: S.yaw, tilt: e.x / RAD, rol: e.z / RAD, draai: e.y / RAD, rug: c.x / RAD, w: 0 }, M: null, voet: Object.fromEntries(['L', 'R'].map(k => { const v = voeten[k].nu ?? voeten[k].staat; return [k, { x: v.x, z: v.z, y: P.footL.y, yaw: v.yaw }]; })), rust: false, B: true, T: 5 }; S.zit = 1; S.plan = null;
    const keys = [[.16 * T, { w: .4, yaw: S.yaw, rug: 9, hoofd: 5, rol: 0 }], [.36 * T, { ...mid(.40, .13), draai: 0, w: 1 }], [.52 * T, { rug: 33, tilt: 24, hoofd: 13 }], [.64 * T, mid(.83, .64)], [.90 * T, { ...mid(1, 1.012), yaw: yaw0 }], [T, { ...mid(1, 1), tilt: E.tilt, rug: E.rug, hoofd: E.hoofd }]], hand = { L: [], R: [] }, voet = { L: [], R: [] }, on = (k, t0, t1, naar, x) => hand[k].push({ t0, t1, naar, ...x }), st = (k, t0, t1, naar, x) => voet[k].push({ t0, t1, naar, ...x }), g = v => ({ ...v, yaw: v.yaw + turn }); let D = T;
    if (o.lig) { // sits on the side, turns with the legs coming up, and lies back
      const af = wrap(R.yaw - E.yaw) > 0 ? 'L' : 'R', na = af === 'L' ? 'R' : 'L'; on(na, .40 * T, .95 * T, o.steun); on(af, .5 * T, T, HAND.schoot); const m = f => ({ x: lerp(E.x, R.x, f), z: lerp(E.z, R.z, f), y: lerp(E.y, R.y, f) });
      keys.push([T + .25, { ...m(.04), yaw: yaw0, rug: 2, tilt: -8 }], [T + .85, { ...m(.45), rug: -24, tilt: -30, hoofd: -6, yaw: g(E).yaw + wrap(R.yaw - E.yaw) * .55 }], [T + 1.45, { ...m(.86), rug: -30, tilt: -40, hoofd: -12, yaw: g(R).yaw }], [T + 2.35, { ...m(1), rug: R.rug, tilt: R.tilt, hoofd: R.hoofd + 6 }], [T + 2.65, { hoofd: R.hoofd }]);
      st(af, T + .15, T + 1.15, o.voetR[af], { hoog: .10, hoogst: 'eerst' }); st(na, T + .32, T + 1.42, o.voetR[na], { hoog: .11, hoogst: 'eerst' }); on(na, T + 1.35, T + 2.35, o.handR[na], { hoog: .10 }); on(af, T + 1.2, T + 2.3, o.handR[af], { hoog: .06 }); D = T + 2.7;
    } else if (o.q.in) { // a chair with a footrest: from the corner, then round, one foot after the other
      const af = wrap(R.yaw - E.yaw) > 0 ? 'L' : 'R', na = af === 'L' ? 'R' : 'L'; on(na, .42 * T, .95 * T, o.arm?.[na] ?? HAND.schoot); on(af, .5 * T, T, HAND.schoot);
      keys.push([T + .15, { yaw: yaw0, rug: 4 }], [T + .85, { x: lerp(E.x, R.x, .75), z: lerp(E.z, R.z, .7), y: E.y + .012, yaw: g(R).yaw, rug: 7, tilt: -6 }], [T + 1.45, { ...R, yaw: g(R).yaw }]); st(af, T + .06, T + .66, o.voetR[af], { hoog: .10 }); st(na, T + .52, T + 1.12, o.voetR[na], { hoog: .12 }); on(af, T + .45, T + 1.05, o.handR[af]); on(na, T + .9, T + 1.4, o.handR[na], { hoog: .02 }); D = T + 1.5;
    } else { for (const k of ['L', 'R']) { on(k, (k === 'L' ? .56 : .62) * T, T + .15, o.handR[k]); } keys.push([T + .12, { rug: 4 }], [T + .85, { ...R, yaw: g(R).yaw }]); st('R', T + .25, T + .60, o.voetR.R, { hoog: .025, af: 4 }); st('L', T + .45, T + .82, o.voetR.L, { hoog: .025, af: 4 }); D = T + .9; }
    beweeg(keys, { hand, voet, duur: D, klaar: () => { S.zt.rust = true; S.zt.B = false; S.zt.T = 6 + rnd() * 8; klaar?.(); } });
  }
  /** On her feet again: the same way back. */
  function gaStaan(klaar) {
    const Z = S.zt, o = Z.o, n = Z.nu, E = { ...o.E }, R = o.R, hand = { L: [], R: [] }, voet = { L: [], R: [] }, on = (k, t0, t1, naar, x) => hand[k].push({ t0, t1, naar, ...x }), st = (k, t0, t1, naar, x) => voet[k].push({ t0, t1, naar, ...x }), T = 1.45 / M.v ** .35, keys = []; E.yaw = n.yaw + wrap(E.yaw - n.yaw); let D = 0; Z.rust = false;
    const seated = Math.hypot(n.x - E.x, n.z - E.z) < .06 && Math.abs(E.yaw - n.yaw) < .1; if (o.lig && !seated) {
      const af = wrap(E.yaw - n.yaw) > 0 ? 'L' : 'R', na = af === 'L' ? 'R' : 'L', m = f => ({ x: lerp(R.x, E.x, f), z: lerp(R.z, E.z, f), y: lerp(R.y, E.y, f) }); keys.push([.30, { hoofd: R.hoofd + 12, rug: R.rug + 4 }], [.95, { ...m(.12), rug: -24, tilt: -34, hoofd: -4, yaw: n.yaw }], [1.55, { ...m(.6), rug: -14, tilt: -22, yaw: lerp(n.yaw, E.yaw, .62), hoofd: 2 }], [2.15, { ...m(1), rug: 5, tilt: -5, yaw: E.yaw, hoofd: 6 }]);
      on(af, .35, 1.0, o.steun, { hoog: .06 }); on(na, .3, 1.2, HAND.schoot); st(af, .80, 1.85, o.voetB[af], { hoog: .10, hoogst: 'laatst' }); st(na, .95, 2.05, o.voetB[na], { hoog: .10, hoogst: 'laatst' }); D = 2.25;
    } else if (o.q.in && !seated) {
      const af = wrap(E.yaw - n.yaw) > 0 ? 'L' : 'R', na = af === 'L' ? 'R' : 'L'; keys.push([.35, { rug: 2, tilt: -8, hoofd: 4, rol: 0 }], [.95, { x: E.x, z: E.z, y: E.y + .01, yaw: E.yaw, rug: 7, tilt: -4 }]); st(af, .22, .74, o.voetB[af], { hoog: .10 }); st(na, .58, 1.10, o.voetB[na], { hoog: .11 }); if (o.arm) on(af, .05, .5, o.arm[af]); on(na, .3, .9, HAND.schoot); D = 1.02;
    } else { keys.push([.42, { x: E.x, z: E.z, y: E.y, yaw: E.yaw, rug: 8, tilt: -4, rol: 0, hoofd: 4 }]); st('L', .05, .38, o.voetB.L, { hoog: .025, af: 4 }); st('R', .22, .55, o.voetB.R, { hoog: .025, af: 4 }); D = .34; if (o.arm) for (const k of ['L', 'R']) on(k, .02, .4, o.arm[k]); }
    const q = o.B, top = { x: q.x + Math.sin(q.yaw) * P.pelvis.z, z: q.z + Math.cos(q.yaw) * P.pelvis.z, y: P.pelvis.y - .004 }, mid = (f, g) => ({ x: lerp(E.x, top.x, f), z: lerp(E.z, top.z, f), y: lerp(E.y, top.y, g) });
    keys.push([D + .34 * T, { ...mid(.10, .0), rug: 31, tilt: 20, hoofd: 12, yaw: E.yaw }], [D + .52 * T, { ...mid(.46, .20) }], [D + .72 * T, { ...mid(.86, .66), rug: 20, tilt: 15 }], [D + .92 * T, { ...mid(.99, .97), w: .4 }], [D + T, { ...mid(1, 1), rug: M.rug + .3, tilt: 2, hoofd: 0, rol: 0, draai: 0, w: 0 }]); for (const k of ['L', 'R']) on(k, D + .40 * T, D + .86 * T, LOS);
    beweeg(keys, { hand, voet, duur: D + T, sta: true, klaar: () => { const Q = S.zt; S.x = q.x; S.z = q.z; S.yaw = q.yaw; S.zt = null; S.zit = 0; S.kantNu = 0; S.kantT = 1.5 + rnd() * 3; for (const k of ['L', 'R']) { const v = Q.voet[k]; voeten[k] = { staat: { x: v.x, z: v.z, yaw: v.yaw }, nu: { x: v.x, z: v.z, yaw: v.yaw }, zwaai: null, strike: -9 }; } klaar?.(); } });
  }
  const opDuur = () => { const o = S.zt?.o, T = 1.45 / M.v ** .35; return !o ? 0 : T + (o.lig ? 2.25 : o.q.in ? 1.02 : .34); };
  /** Seated for a while: another way to sit. */
  function verzit() { const Z = S.zt, o = Z.o, l = o.anders, v = l[Math.floor(rnd() * l.length)], T = 1.1 + rnd() * .6, voet = {}, hand = {}; Z.T = 7 + rnd() * 11; const to = v.voet || o.voetR; for (const [k, d] of [['L', 0], ['R', .22]]) { if (!o.lig && Math.hypot(to[k].x - Z.voet[k].x, to[k].z - Z.voet[k].z) > .02) voet[k] = [{ t0: d, t1: d + .62, naar: to[k], hoog: .03, af: 6 }]; hand[k] = [{ t0: d + .05, t1: d + .95, naar: v.hand[k], hoog: .035 }]; } beweeg([[T, { rug: o.R.rug + (v.rug || (rnd() * 3 - 1.5)), rol: (v.rol || 0) + rnd() * 1.4 - .7, draai: o.lig ? 0 : rnd() * 5 - 2.5 }]], { voet, hand, duur: Math.max(T, 1.25) }); }
  const ruimte = (() => { // how far the hands hang from the hips
    const c = mesh.clothing, g = c.geometry, bn = c.skeleton.bones.map(b => b.name), h = mesh.skin, hg = h.geometry, hb = h.skeleton.bones.map(b => b.name), u = V(), y0 = P.handL.y; let heupX = 0, handX = 9; for (let i = 0; i < g.attributes.position.count; i++) { if (!/^(pelvis|spine1|thigh)/.test(bn[g.attributes.skinIndex.getX(i)])) continue; punt0(c, i, u); if (u.y > y0 - .16 && u.y < y0 + .05) heupX = Math.max(heupX, Math.abs(u.x)); }
    for (let i = 0; i < hg.attributes.position.count; i++) if (/^(hand|ving|duim|top)/.test(hb[hg.attributes.skinIndex.getX(i)])) { punt0(h, i, u); handX = Math.min(handX, Math.abs(u.x)); } const lang = P.armL.y - P.handL.y + .08; return n => Math.max(0, Math.asin(clamp((n - (handX - heupX)) / lang, 0, .4)) / RAD); })(), uitStaan = ruimte(.0), uitLoop = ruimte(.022); info.uit = [uitStaan, uitLoop];

  // ---- face
  function kijkRond(dt) {
    const G = gezicht, t = S.t; let y, p;
    if (G.doel) { tmpA.copy(G.doel.isObject3D ? G.doel.getWorldPosition(tmpB) : G.doel); object.worldToLocal(tmpA).sub(at.head); if (S.hoofdP) tmpA.applyAxisAngle(X, -S.hoofdP * RAD); tmpA.y -= .05; y = Math.atan2(tmpA.x, tmpA.z) / RAD; p = Math.atan2(tmpA.y, Math.hypot(tmpA.x, tmpA.z)) / RAD; if (Math.abs(y) > 100) y = Math.sign(y) * 60; }
    else { if ((G.rond -= dt) < 0) { const far = S.plan ? .45 : 1; G.rond = (S.plan ? 1.2 : 1.6) + rnd() * 3.6 / M.om; G.naar = rnd() < .35 ? [0, 0] : [(rnd() * 2 - 1) * 46 * M.om ** .5 * far, (rnd() - .55) * 15]; } [y, p] = G.naar; const pl = S.plan; if (pl) { p -= 3; y = y * .6 + clamp(wrap(pl.yaw[Math.min(pl.n - 1, Math.floor((S.pt + .6) / pl.D))] - S.yaw) / RAD * .9, -55, 55); } else if (S.zt?.o.lig) { y *= .18; p = 2; } }
    const was = G.blik; if (Math.abs(y - was[0]) > 14 && G.knip > .25 && rnd() < .5) G.knip = .02; G.blik = [y, p]; const hy = clamp(y * (G.doel ? .80 : .72), -68, 68), hp = clamp(p * .6, -26, 20), veer = (i, to, w) => { const x = G.hoofd[i], v = G['v' + i] ?? 0, a = w * w * (to - x) - 2 * w * v; G['v' + i] = v + a * dt; G.hoofd[i] = x + G['v' + i] * dt; }; const n = Math.min(3, Math.ceil(dt * 60)), d0 = dt; dt = d0 / n; for (let i = 0; i < n; i++) { veer(0, hy, 5.2); veer(1, hp + 1.2 * Math.sin(t * .6) * .4, 5.2); veer(2, -hy * .06 + Math.sin(t * .41 + 1) * .8, 3); } dt = d0;
    G.borst[0] += (clamp(y * .17, -14, 14) * (S.plan ? .3 : 1) - G.borst[0]) * (1 - Math.exp(-dt * 2.4)); const k = 1 - Math.exp(-dt * 28); G.ogen[0] += (clamp(y - G.hoofd[0], -30, 30) - G.ogen[0]) * k; G.ogen[1] += (clamp(p - G.hoofd[1], -24, 18) - G.ogen[1]) * k;
    // blinking, mood, talking
    if ((G.knip -= dt) < 0) { G.knip = 2 + rnd() * 4.2; G.kt = 0; } G.kt += dt; const kn = G.kt < .07 ? ss(0, .07, G.kt) : 1 - ss(.10, .24, G.kt); const m = { smile: M.lach, ...G.mood }; for (const q of ['smile', 'browUp', 'browDown', 'squint', 'press', 'frown', 'jaw']) { const to = m[q] ?? 0; G.moodNu[q] = (G.moodNu[q] ?? 0) + (to - (G.moodNu[q] ?? 0)) * (1 - Math.exp(-dt * 3.2)); }
    if (G.zeg) { if ((G.zt -= dt) < 0) { G.zt = .075 + rnd() * .11; G.md = rnd() < .18 ? [0, 0] : [.06 + rnd() * .26, rnd() * .5]; } } else G.md = [0, 0]; for (let i = 0; i < 2; i++) G.mond[i] += (G.md[i] - G.mond[i]) * (1 - Math.exp(-dt * 22)); const now = G.moodNu, praat = G.zeg ? .75 : 1;
    const slaap = S.zt?.o.lig && S.zt.rust && !G.doel ? 1 : 0; G.slaap = (G.slaap ?? 0) + (slaap - (G.slaap ?? 0)) * (1 - Math.exp(-dt * (slaap ? 1.1 : 5))); vorm.blink(Math.max(kn, .13, G.slaap)); vorm.lookDown(clamp(-G.ogen[1] / 26) * (1 - kn)); vorm.lookUp(clamp(G.ogen[1] / 26) * (1 - kn)); vorm.smile(now.smile * praat); vorm.jaw(clamp(now.jaw + G.mond[0])); vorm.funnel(G.mond[1] * (G.zeg ? 1 : clamp(G.mond[0] * 8))); vorm.browUp(now.browUp + (G.zeg ? .12 * Math.max(0, Math.sin(t * 2.3)) : 0)); vorm.browDown(now.browDown); vorm.squint(now.squint * (1 - kn)); vorm.press(now.press * (1 - clamp(G.mond[0] * 5))); vorm.frown(now.frown);
  }

  // ---- what she can do
  const box = new THREE.Box3(), nu = () => ({ x: S.x, z: S.z, yaw: S.yaw, v: S.v, fase: null, eerst: S.kantNu > 0 ? 'R' : 'L' });
  /** A walk from here along these points, worked out from beginning to end, not taken yet. vanaf: { x, z, yaw } when she is not standing there yet. */
  function ontwerp(l, { tempo = 1, eind = null, vast = false } = {}, vanaf = null) {
    const oud = vanaf ? null : S.plan, st = vanaf ? { x: vanaf.x, z: vanaf.z, yaw: vanaf.yaw, v: 0, fase: null, eerst: 'L' } : nu(), vt = {}, a = l.find(p => Math.hypot(p[0] - st.x, p[1] - st.z) > .03);
    for (const k of ['L', 'R']) { const w = voeten[k], sg = k === 'L' ? 1 : -1; vt[k] = vanaf ? { staat: { x: st.x + Math.cos(st.yaw) * sg * staan, z: st.z - Math.sin(st.yaw) * sg * staan, yaw: st.yaw }, zwaai: null } : { staat: w.ev ? w.ev.van : w.nu ?? w.staat, zwaai: w.ev }; }
    if (oud && (S.v > .12 || vt.L.zwaai || vt.R.zwaai)) { st.fase = frac(S.fase); st.eerst = Object.keys(oud.off).find(k => !oud.off[k]); } else { st.v = 0; if (a && !vast) { const d = wrap(Math.atan2(a[0] - st.x, a[1] - st.z) - st.yaw); if (Math.abs(d) > .3) st.eerst = d > 0 ? 'L' : 'R'; } }
    const p = plan({ ...st, voeten: vt }, l, { snel: M.v * tempo, stap: stap * Math.sqrt(M.v * tempo / 1.1), breed: M.breed, staan, eind, vast }); if (p) p.vt = vt; return p;
  }
  function neem(p) { S.klaar?.(false); S.klaar = null; if (!p) { S.plan = null; return Promise.resolve(true); } for (const k of ['L', 'R']) voeten[k] = { staat: p.vt[k].staat, zwaai: null }; S.vers = false; S.plan = p; S.pt = 0; return new Promise(r => { S.klaar = r; }); }
  const punten = l => l.map(p => Array.isArray(p) ? p : [p.x, p.z]), graden = e => (e == null ? null : e * RAD), stilstaan = () => new Promise(r => { S.op ? S.op.push(r) : (S.op = [r]); });
  const api = {
    object, lengte: info.lengte, box, id, manier: M, hoofdpunt: new THREE.Vector3(),
    /** walk along these points ([x, z] or vectors). tempo: 1 = her own pace. eind: which way to face at the end (degrees, as in plekken.js). False when another walk took over. */
    async loop(points, { tempo = 1, eind = null } = {}) { if (S.zit) await api.sta(); return neem(ontwerp(punten(points), { tempo, eind: graden(eind) })); },
    /** the same in two steps, for verkeer.js: work it out and look at it (x, z, yaw per 1/60 s), then take it. Takes over in the middle of another walk. */
    proef: (l, { tempo = 1, eind = null } = {}, vanaf = null) => ontwerp(l, { tempo, eind: graden(eind) }, vanaf), volg: p => neem(p),
    get stand() { return S; }, get baan() { const p = S.plan; return p && { plan: p, x: p.x, z: p.z, n: p.n, D: p.D, t: S.pt, i: Math.min(p.n - 1, Math.floor(S.pt / p.D)) }; },
    /** where her body is, seen from above: hips, and knees and feet when she sits */
    get lijven() { const Z = S.zt; if (!Z) return [{ x: S.x, z: S.z, r: .24 }]; const a = punt.L.w, b = punt.R.w, fx = (a.x + b.x) / 2, fz = (a.z + b.z) / 2; return [{ x: S.x, z: S.z, r: .24 }, { x: lerp(S.x, fx, .55), z: lerp(S.z, fz, .55), r: .21 }, { x: fx, z: fz, r: .19 }]; },
    /** where she will stand when she has got up, and how long that takes */
    get opPunt() { return S.zt?.o.B ?? S; }, get opDuur() { return opDuur(); }, voorPunt: plek => zetel(plek).B,
    /** put her somewhere without walking */
    plaats(x, z, kijk = 0) { S.plan = null; S.klaar?.(false); S.klaar = null; S.x = x; S.z = z; S.yaw = kijk * RAD; S.zit = 0; S.zt = null; S.v = S.g = 0; S.vers = true; S.op = null; for (const H of Object.values(S.hand)) { H.van = H.naar = LOS; H.u = 1; } zetNeer(); api.update(1e-4); },
    /** Sit down on a seat of plekken.js, or lie down on the bed. She stands in front of it (voorPunt); from further off she first walks up to it. op: already there, at once: 'rust', or 'rand': upright on the edge. */
    zit(plek, op = null) {
      if (S.zit) return Promise.resolve(true); const o = zetel(plek); if (op || S.vers && Math.hypot(plek.p[0] - S.x, plek.p[1] - S.z) < .6) {
        const N = op === 'rand' ? o.E : o.R; S.plan = null; S.zt = { o, nu: { ...nu0, ...N, w: 1 }, M: null, voet: op === 'rand' ? { ...o.voetB } : { ...o.voetR }, rust: op !== 'rand', B: false, T: 3 + rnd() * 6 }; S.zit = 1; S.vers = false; S.g = 0; for (const k of ['L', 'R']) { const H = S.hand[k]; H.van = H.naar = op === 'rand' ? HAND.schoot : o.handR[k]; H.u = 1; } gezicht.slaap = o.lig && op !== 'rand' ? 1 : 0; api.update(1e-4); api.update(1e-4); return Promise.resolve(true); }
      return new Promise(klaar => { const ga = () => gaZitten(o, () => klaar(true)), dicht = Math.hypot(o.B.x - S.x, o.B.z - S.z), scheef = Math.abs(wrap(o.B.yaw - S.yaw)); if (dicht < .03 && scheef < .06) return ga(); neem(ontwerp([[o.B.x, o.B.z]], { eind: o.B.yaw, vast: dicht < .6 })).then(ok => (ok ? ga() : klaar(false))); });
    },
    async sta() { if (!S.zit) return true; if (S.zt.M && !S.zt.rust) await stilstaan(); if (!S.zit) return true; await new Promise(r => gaStaan(r)); return true; },
    kijk(v) { gezicht.doel = v || null; }, mood(n, v = 1) { const m = MOODS[n] ?? {}; gezicht.mood = Object.fromEntries(Object.entries(m).map(([k, x]) => [k, x * v])); if (gezicht.mood.smile != null) gezicht.mood.smile = Math.max(M.lach, gezicht.mood.smile); }, zeg(on) { gezicht.zeg = !!on; }, haar: zetHaar,
    get bezig() { return !!S.plan || !!S.zt?.M && !S.zt.rust; }, get zittend() { return !!S.zit; }, get ligt() { return !!S.zt?.o.lig; },
    update(dt) {
      if (S.dood) return; dt = Math.min(dt, .1); S.t += dt; if (S.plan) { S.pt += dt; if (S.pt >= S.plan.duur) { S.pt = S.plan.duur; houding(dt); for (const k of ['L', 'R']) voeten[k] = { staat: voeten[k].nu, zwaai: null }; S.plan = null; S.v = 0; const r = S.klaar; S.klaar = null; r?.(true); } }
      // somebody who waits on her feet does something with her hands
      if (S.plan || S.zt) { if (S.plan && S.hand.L.naar !== LOS) laat(.45); S.stil = 2 + rnd() * 3; } else if ((S.stil -= dt) < 0) { S.stil = 6 + rnd() * 9; const r = rnd(); if (r < .5) { pak('L', HAND.voorL, .9, .03); pak('R', HAND.voorR, 1.0, .03); } else laat(.8); }
      kijkRond(dt); houding(dt); if (S.zt?.af) { const f = S.zt.af; S.zt.af = null; f(); if (S.op) { const l = S.op; S.op = null; for (const r of l) r(); } }
      object.updateMatrixWorld(true); haar?.update(dt, { W, at, P, S }); uit.update(haar); api.hoofdpunt.copy(at.head).applyMatrix4(object.matrixWorld); const r = .34; box.min.set(S.x - r, 0, S.z - r); box.max.set(S.x + r, S.zit ? api.hoofdpunt.y + .22 : info.lengte, S.z + r); if (S.zit) for (const v of [api.hoofdpunt, punt.L.w, punt.R.w]) { box.expandByPoint(tmpA.set(v.x - .13, .1, v.z - .13)); box.expandByPoint(tmpA.set(v.x + .13, .1, v.z + .13)); }
    },
    dispose() { S.dood = true; S.klaar?.(false); haar?.dispose(); uit.dispose(); object.removeFromParent(); root.traverse(o => { if (!o.isMesh) return; o.geometry.dispose(); o.skeleton?.dispose(); for (const v of Object.values(o.material)) if (v?.isTexture) { v.image?.close?.(); v.dispose(); } o.material.dispose(); }); },
    _: { S, B, P, W, at, mesh, voeten, punt, gezicht, voet, been, plan, info, houding, vorm, zool, punt0, zetel, pak, HAND, uit, get haar() { return haar; } }
  };
  api.update(1e-4); return api;
}

// ---------- hair: haren.js ----------
export { haarUitSpel, pakHaar } from './haren.js';
