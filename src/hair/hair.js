// Hair system for the salon game. See CONTRACT.md. Everything that comes in or goes out is in world metres.
//
//   const hair = await createHair({ renderer, scene, scalp, colliders, style, quality });
//   each frame:  hair.setHeadMotion(headMatrix[, chestMatrix]); hair.update(dt); renderer.render(scene, camera);
//
// Blade: { a, b, normal, reach }: a -> b is the cutting edge, normal is the normal of the cutting plane, and the
// blade reaches `reach` metres to both sides of the edge within that plane. Angles are degrees, lengths metres,
// colours are linear RGB triples 0..1, a THREE.Color, or a name from hair.colours.
import { makeTwists } from './twist.js';
import { Way, wander, drawn, toPart, findPart, NODES, SOFT, BROW } from './way.js';
import * as THREE from 'three';
import { clamp, lerp, smooth, makeRng, noise3, hash1 } from './math.js';
import { SdfGrid, unionDistance, carveMesh } from './sdf.js';
import { readScalp, sampleScalp, edgeDistance } from './scalp.js';
import { SHORT, isShort, aim } from './stand.js';
import { TYPES, groomGuide, wetFall, sideAt, soften, rejoin, gatherLocks, defaultPart } from './groom.js';
import { GuideSim } from './sim.js';
import { Shell, findBody, bodyFields, gridTexture, neckFollower } from './shell.js';
import { Strands } from './strands.js';
import { Pigment, NATURAL, K } from './colour.js';
import { HairRenderer, TEL } from './render.js';
import { Fallen, Drips, ScalpShade, makeClip } from './extras.js'; import { Foam, LATHER } from './foam.js';
import { HAIR_FS } from './shaders.js';
import { Kort, OPEN } from './kort.js'; import { Stoppels } from './stoppels.js';

export const ZONES = ['fringe', 'top', 'crown', 'left', 'right', 'back', 'nape'];
const QUALITY = { low: { G: 900, k: 0.45 }, medium: { G: 1200, k: 0.7 }, high: { G: 1500, k: 1 }, ultra: { G: 1700, k: 1.18 } };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), tick = () => new Promise(r => setTimeout(r));
/** A moment for the pictures and shaders that are arriving meanwhile; a timer would take 4 ms each time. */
const gap = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });


export async function createHair({ renderer, scene, scalp, colliders = [], style = {}, quality = 'high', seed = 11, scalpOffset = 0.0022, clipMeshes = true, look, body: bodyMeshes, fields: fieldFile }) {
  const Q = QUALITY[quality] || QUALITY.high, M = 24, NMAX = Math.min(48000, Math.round(38000 * Q.k * 1.12));
  const sc = readScalp(scalp), headList = colliders.filter(c => c.bone === 'head' || c.frame === 'head'), bodyList = colliders.filter(c => !headList.includes(c));
  // --- collision fields: head moves with the head, neck and chest stay with the chair ---
  const box = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]; for (let i = 0; i < sc.count; i++) for (let c = 0; c < 3; c++) { box[0][c] = Math.min(box[0][c], sc.pos[i * 3 + c]); box[1][c] = Math.max(box[1][c], sc.pos[i * 3 + c]); }
  const top = box[1][1], real = bodyMeshes === false ? null : findBody(scene, bodyMeshes); let fields = null, head, body;
  if (real) try { fields = await bodyFields(real, look?.client?.headMatrix, tick, fieldFile); } catch (e) { console.warn('hair: could not read the client, using simple shapes', e); }
  if (fields?.skin && fields.clothing) { head = fields.skin; body = Object.assign(new SdfGrid([0, 0, 0], [0.01, 0.01, 0.01], 0.01), fields.clothing); }   // the client herself
  else {                                                  // no client yet: ellipsoids and capsules
    fields = null; head = new SdfGrid([box[0][0] - 0.06, top - 0.30, box[0][2] - 0.06], [box[1][0] + 0.06, top + 0.06, box[1][2] + 0.07], 0.0065); head.fill(headList.length ? unionDistance(headList, 0.02) : () => 1); carveMesh(head, sc.pos, sc.nor, sc.count, 0.035); await tick();
    body = new SdfGrid([-0.34, 0.62, -0.30], [0.34, 1.24, 0.30], 0.012); body.fill(bodyList.length ? unionDistance(bodyList, 0.03) : () => 1); await tick();
  }
  const shell = new Shell(head, body, fields ? 1 : 0), neckOf = neckFollower(real?.skin, look?.client?.headMatrix, shell), still = fields ? look?._?.C?.hold?.uniforms?.uStill?.value : null;   // `still`: where her lap is, which does not move along with her chest
  const smp = sampleScalp(sc, Q.G, NMAX, seed); await tick();
  const sim = new GuideSim({ G: Q.G, M, guides: smp.guides, centre: smp.centre, head, body, seed }), strands = new Strands(sim, smp, NMAX, seed), pigment = new Pigment(NMAX, strands.rows), hr = new HairRenderer({ renderer, scene, sim, strands, pigment, quality });
  const way = sim.way = new Way(sim); sim.partV = new Float32Array(sim.G).fill(1); sim.partH = new Float32Array(sim.G); const G = Q.G, shade = new ScalpShade(scene, sc, scalpOffset), fallen = new Fallen(hr, HAIR_FS, body), foamMesh = new Foam(scene, smp.centre, top), drips = new Drips(scene); hr.u.uNape.value = smp.centre[1] + LATHER.nape; hr.u.uAxis.value.set(smp.centre[0], box[0][1] + 0.55 * (top - box[0][1]), smp.centre[2] - 0.005);
  shade.link(strands.root, Math.min(9000, NMAX), sim.root, G);
  const kort = new Kort(sc, smp), stubble = new Stoppels({ scene, hr, strands, shade, kort, smp, curls: () => S.T.lock > 0.6 });   // hair that clippers have made short
  const rnd = makeRng(seed + 77), S = { type: 'straight', T: TYPES.straight, part: null, ctx: null, headM: new THREE.Matrix4(), headI: new THREE.Matrix4(), chestM: new THREE.Matrix4(), chestI: new THREE.Matrix4(), sections: new Map(), nextId: 1, preview: 0, blade: null, dev: null, foamOn: false, time: 0, thick: 0.5, style: {}, pull: new Float32Array(G), tenT: new Float32Array(G), painted: false };
  const cpu = { sim: 0, pack: 0, gpuSubmit: 0, total: 0, n: 0 }, defPart = defaultPart(sc, smp.centre), newPart = defaultPart(sc, smp.centre, 0.013), tmp = V(), tmp2 = V(), tmp3 = V();
  sim.faceBox = { z: smp.centre[2] + 0.03, y: defPart.a[1] - 0.006, w: 0.058 }; sim.pull = S.pull; sim.tenT = S.tenT; sim.shell = strands.shell = fallen.shell = shell; fallen.still = still; fallen.centre = [smp.centre[0], smp.centre[1], smp.centre[2]]; hr.setShell(shell);
  // Cape on or off: the hair lies on what she really wears.
  const worn = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; }; let caped = false;
  const dress = () => { const on = !!fields?.cape && worn(real.cape); if (on === caped) return; finish(); caped = on; const f = on ? fields.cape : fields.clothing; gridTexture(f); Object.assign(body, f); hr.setShell(shell); sim.wakeAll(0.6); if (on) sim.drape(); };

  // ---------- small helpers ----------
  const toHead = (v, o = V()) => o.copy(v).applyMatrix4(S.headI), dirHead = (v, o = V()) => o.copy(v).transformDirection(S.headI), toWorld = (v, o = V()) => o.copy(v).applyMatrix4(S.headM), dirWorld = (v, o = V()) => o.copy(v).transformDirection(S.headM);
  const rgbOf = c => { if (c == null) return NATURAL.brown; if (typeof c === 'string') { if (NATURAL[c]) return NATURAL[c]; const k = new THREE.Color(c); return [k.r, k.g, k.b]; } if (typeof c === 'number') { const k = new THREE.Color(c); return [k.r, k.g, k.b]; } return c.isColor ? [c.r, c.g, c.b] : Array.from(c); };
  const n = g => strands.start[g + 1] - strands.start[g], count = set => { let s = 0; for (const g of set) s += n(g); return s; };
  const idOf = s => s && typeof s === 'object' ? (s.section ?? s.id ?? null) : s;
  // Calls f(guide, point, index, weight 0..1) for every guide point within r of a head-space position.
  const near = (p, r, f, o = {}) => {
    const P = sim.p, r2 = r * r, hit = new Set(); for (let g = 0; g < G; g++) { if (sim.mode[g] === 2 && !o.clipped) continue; const L = Math.min(M, sim.live[g] - 1); let any = false; for (let i = 0; i < L; i++) { const k = (g * M + i) * 3, dx = P[k] - p.x, dy = P[k + 1] - p.y, dz = P[k + 2] - p.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 < r2) { f(g, i, g * M + i, 1 - smooth(0.35, 1, Math.sqrt(d2) / r)); any = true; } } if (any) hit.add(g); } return hit;
  };
  const uploadS = all => { hr.upload(all !== false); hr.volDirty = true; };
  const touch = (set, act) => { for (const g of set) { sim.wake(g, act); sim.dirty[g] = 1; sim.tries[g] = 0; sim.top[g] = 0; } if (set.size) sim.anyDirty = S.shadeOld = true; };
  // Keeps the remembered shape at true length after a styling action changed it.
  const tidyRest = g => { const r = sim.r, o = g * M; for (let i = 1; i < M; i++) { const k = (o + i) * 3; let x = r[k] - r[k - 3], y = r[k + 1] - r[k - 2], z = r[k + 2] - r[k - 1]; const l = sim.seg[o + i] / (Math.hypot(x, y, z) || 1); r[k] = r[k - 3] + x * l; r[k + 1] = r[k - 2] + y * l; r[k + 2] = r[k - 1] + z * l; } };
  const foamCheck = () => { let f = 0; for (let j = 0; j < G * M; j += 3) f = Math.max(f, sim.foam[j]); S.foamOn = f > 0.05; };
  const avgOver = (set, arr) => { let s = 0, c = 0; for (const g of set) for (let i = 1; i < sim.live[g] - 2; i++) { s += arr[g * M + i]; c++; } return c ? s / c : 0; };
  // Fetches strand s of a guide with its colour segments near a head-space point.
  const eachSegment = (p, r, f) => {
    const P = sim.p, r2 = r * r; let changed = 0; for (let g = 0; g < G; g++) {
      if (sim.mode[g] === 2) continue; const o = g * M; let hit = false; for (let i = 0; i < sim.live[g]; i++) { const k = (o + i) * 3; if ((P[k] - p.x) ** 2 + (P[k + 1] - p.y) ** 2 + (P[k + 2] - p.z) ** 2 < (r + 0.03) ** 2) { hit = true; break; } } if (!hit) continue;
      for (let k = 0; k < K; k++) {
        const a = (k + 0.5) / K * sim.L, u = sim.uOf(a), i = Math.min(M - 2, Math.floor(u)), t = u - i, q = (o + i) * 3, x = P[q] + (P[q + 3] - P[q]) * t - p.x, y = P[q + 1] + (P[q + 4] - P[q + 1]) * t - p.y, z = P[q + 2] + (P[q + 5] - P[q + 2]) * t - p.z, sl = sim.L / K * 0.5, d2 = Math.max(0, Math.sqrt(x * x + y * y + z * z) - sl * 0.6); if (d2 * d2 > r2) continue;
        const w = 1 - smooth(0.4, 1, d2 / r); for (let e = strands.start[g]; e < strands.start[g + 1]; e++) { const s = strands.list[e]; if (strands.cut(s) < k / K * sim.L) continue; f(s, k, w, g); }
      } changed += n(g);
    } return changed;
  };

  // ---------- style ----------
  // type: straight | wavy | curly | coily; length: metres of stretched hair; thickness 0 (fine) .. 1 (thick)
  function setStyle(...a) { const w = styling(...a); for (;;) { const r = w.next(); if (r.done) return r.value; } }
  /** The same work, with a place to breathe after every step in which the hair comes to rest. */
  function* styling(type = 'straight', length, thickness = 0.5, colour = 'brown', extra = {}) {
    if (!TYPES[type] && typeof type === 'string') type = 'straight'; if (typeof type === 'object') { const o = type; return yield* styling(o.type, o.length, o.thickness, o.colour ?? o.color, o); }
    const T = { ...(TYPES[type] || TYPES.straight) }; S.heat = 0; length = clamp(length ?? T.length, 0.03, 0.8); thickness = clamp(thickness, 0, 1); S.type = type; S.T = T; S.thick = thickness; S.style = { type, length, thickness, colour, ...extra };
    const full = lerp(0.62, 1.4, thickness), cnt = Math.min(NMAX, Math.round(T.N * Q.k * lerp(0.86, 1.1, thickness))), L = length * (T.lock < 0.6 && extra.hem !== false ? 1.17 : 1.06); strands.type = T; { const k = 0.6 + 0.8 * thickness; shell.rest = [0.0012, 0.0022 * k, 0.0006, 0.0018 * k]; hr.setShell(shell); } strands.frizzK = extra.frizz ?? 1; S.frizz = strands.frizzK;
    swings.clear(); sim.push = null; for (const s of S.sections.values()) s.mesh?.removeFromParent(); S.sections.clear(); S.dev = null; S.painted = false; sim.mode.fill(0); sim.top.fill(0); strands.thin.fill(0); sim.sect.fill(0); S.pull.fill(0); S.tenT.fill(0); sim.tension.fill(0); sim.air.fill(0); sim.act.fill(0); strands.flag.fill(0); hr.flagTex.needsUpdate = true; kort.load(null); strands.assign();
    for (const a of ['wet', 'foam', 'hold', 'oil']) sim[a].fill(0); sim.tangle.fill(0); sim.vol.fill(1); S.part = wander({ a: [...(extra.part?.a ?? newPart.a)], b: [...(extra.part?.b ?? newPart.b)] }, seed); way.clear();
    sim.setMaterial(L, T, 1); sim.buildLocks(T.lockSize, T.lock > 0.6 && T.stand < 0.9 ? S.part : null); const R = strands.rand, r2 = makeRng(seed + 3);
    for (let g = 0; g < G; g++) { const ld = sim.leader[g], lr = R[ld * 6 + 1], lq = R[ld * 6 + 2]; sim.hand[g] = T.lock > 0.6 ? 1 : sideAt(sim.root[g * 3], sim.root[g * 3 + 2], S.part);   /* ringlets all turn the same way: two that turn against each other read as a braid */ sim.phi0[g] = sim.lockPhase[g] * (T.lock > 0.6 ? 1 : 0.6) + (r2() - 0.5) * (T.lock > 0.6 ? 0.25 : 0.5); for (let i = 0; i < M; i++) { const j = g * M + i; sim.curl[j] = T.q * (T.lock > 0.6 ? 0.93 + 0.08 * lr : 0.6 + 0.65 * lr) * (T.lock > 0.6 ? smooth(-0.01, T.ramp * 1.6, sim.a[i]) : 1); sim.omega[j] = T.omega * (T.lock > 0.6 ? 0.76 + 0.5 * lq : 0.82 + 0.36 * lq) * (1 + 0.24 * noise3(ld * 3.7, sim.a[i] * 28, 4)); sim.lockc[j] = T.lock; } sim.liveLen[g] = L; sim.mean[g] = sim.meanS[g] = L * 0.9; sim.live[g] = M; }
    const young = T.stand < 0.9, rimS = young ? (S.rimS ??= edgeDistance(sc, strands.root, NMAX)) : null; S.curl0 = sim.curl.slice(); S.omega0 = sim.omega.slice();
    for (let s = 0; s < NMAX; s++) {
      const k = s * 4, q = s * 6, bb = strands.baby[s]; strands.s3.set([R[q] * 6.2831, R[q + 1], R[q + 2], (R[q + 3] > 0.965 ? 0.35 + R[q + 4] * 0.65 : R[q + 3] > 0.86 ? 0.12 * R[q + 4] : 0) * (T.lock > 0.6 ? 0.4 : 1)], k);
      strands.s2.set([strands.root[s * 3], strands.root[s * 3 + 1], strands.root[s * 3 + 2], (0.72 + 0.5 * R[q + 1]) * lerp(0.8, 1.2, thickness)], k);
      let len = L * (1 - 0.03 * R[q + 2] - 0.09 * R[q + 4] ** 4); const baby = (bb > 0.25 && R[q + 5] < bb * 0.3) || (strands.den[s] < 0.25 && R[q + 5] < 0.3);
      strands.s2[k + 3] *= 0.55 + 0.45 * smooth(0.12, 0.6, strands.den[s]);   // finer hair towards the hairline
      if (strands.fine[s]) { const inner = smooth(0.05, 0.6, strands.den[s]); len = Math.min(len, lerp(0.007, 0.018, inner) + lerp(0.012, 0.034, inner) * R[q + 4] * R[q + 4]); strands.s2[k + 3] = (0.72 + 0.5 * R[q + 1]) * lerp(0.42, 0.66, inner) * lerp(0.7, 1, R[q + 5]); strands.s3[k + 2] *= 0.35; strands.s3[k + 3] = 0.05 + 0.4 * R[q + 2] * R[q + 2]; }
      else if (baby) { len = Math.min(len, 0.012 + 0.036 * R[q + 4]); strands.s2[k + 3] *= 0.55; strands.s3[k + 3] = 0.12 + 0.3 * R[q + 2]; } else if (R[q + 5] > 0.972) { len *= 0.12 + 0.4 * R[q + 4]; strands.s2[k + 3] *= 0.75; strands.s3[k + 3] = (0.25 + 0.6 * R[q + 2]) * (T.lock > 0.6 ? 0.22 : 1); }
      else if (extra.fringe && (strands.zone[s] === 0 || sim.zone[strands.s0[k]] === 0)) len = Math.min(len, 0.085 + 0.012 * R[q + 2]);
      if (young && !strands.fine[s] && rimS[s] < 0.010 && strands.root[s * 3 + 2] > smp.centre[2] && strands.root[s * 3 + 1] > smp.centre[1] - 0.04) {   // the first millimetres of the hairline: fine, short and light hairs, fuller and longer inwards
        const e = rimS[s], u = hash1(s * 7 + 3), v = hash1(s * 13 + 5), inner = smooth(0, 0.010, e); if (u > 0.12 + 0.88 * inner) { len = Math.min(len, lerp(0.014, 0.034, inner) + lerp(0.02, 0.034, inner) * v); strands.s2[k + 3] *= lerp(0.42, 0.62, inner); strands.s3[k + 3] = 0.15 + 0.45 * v; strands.s3[k + 2] *= 0.5; } else strands.s2[k + 3] *= lerp(0.62, 1, inner); }
      strands.s0[k + 3] = len;
    }
    S.first = { s0: Float32Array.from({ length: NMAX }, (_, s) => strands.s0[s * 4 + 3]), w: Float32Array.from({ length: NMAX }, (_, s) => strands.s2[s * 4 + 3]), s3: strands.s3.slice() };   // the hair as it grows, for carry()
    strands.setCount(cnt); if (T.stand < 0.9 && !extra.fringe) softLine(T.lock >= 0.6); S.ctx = { type: T, style: extra, part: S.part, centre: smp.centre, fullness: full, under: fields ? 0.0008 : 0.0022 };
    for (let g = 0; g < G; g++) sim.shape(g); if (T.stand > 0.9) wetFall(sim, S.ctx); else sim.fall = null; if (T.stand < 0.9 && !extra.fringe) for (let g = 0; g < G; g++) way.natural(g, sideAt(sim.root[g * 3], sim.root[g * 3 + 2], S.part), smp.centre, S.part, T.lock >= 0.6); if (T.lock < 0.6 && !extra.fringe) way.temples(smp.centre); for (let g = 0; g < G; g++) groomGuide(sim, g, S.ctx); gatherLocks(sim, T); for (let g = 0; g < G; g++) sim.pickSide(g); sim.p.set(sim.r); sim.q.set(sim.r); strands.recount();
    yield* settle(T.stand > 0.9 ? 20 : 80, 1); hem(length, extra); if (extra.man) grown(extra.man); strands.recount(); for (let g = 0; g < G; g++) sim.meanS[g] = sim.mean[g]; yield* settle(T.stand > 0.9 ? 20 : 90, 0.86, true); bindPart();
    if (extra.tangles !== 0) addTangles(extra.tangles ?? 0.22);
    pigment.reset(rgbOf(colour), R, strands.root, extra.grey ?? (colour === 'grey' ? 0.35 : 0), extra.variation ?? 1, strands.fine, young ? 0.62 : 0.92); hr.configure(T, cnt, 0.00015 * T.width * lerp(0.85, 1.2, thickness), strands.frizzK); hr.volDirty = true; foamCheck(); uploadS(); shadeColour(); sim.dirty.fill(1); sim.anyDirty = true; sim.pack(); return { strands: cnt };
  }
  // Everyone comes in with a clean line: soft, a little irregular, less strict than one just drawn with the comb. (The locks were shared out by the older line, so kept visits find theirs again.)
  function softLine(curls) { const a = V().fromArray(S.part.a), b = V().fromArray(S.part.b); toHairline(a, b, []); if (curls) S.part = { ...S.part, crisp: SOFT }; else { S.part = wander({ a: a.toArray(), b: b.toArray() }, seed, 0.0015); S.part.crisp = SOFT; } }
  function* settle(steps, calm, finish) { sim.gHead = [0, -1, 0]; sim.calm = calm; sim.unroll = S.T.lock < 0.6 ? 0.09 : 0.02; for (let g = 0; g < G; g++) sim.wake(g, 1); for (let i = 0; i < steps; i++) { for (let g = 0; g < G; g++) sim.act[g] = S.T.stand > 0.9 ? 0.3 : 1; sim.step(); yield; } sim.calm = 1; sim.unroll = 0; if (finish) { for (let g = 0; g < G; g++) { sim.act[g] = 0; const o = g * M * 3; for (let i = 0; i < M; i++) if (sim.rFollow[i] > 0) for (let c = 0; c < 3; c++) sim.r[o + i * 3 + c] = sim.p[o + i * 3 + c]; } sim.q.set(sim.p); if (S.T.stand < 0.9) { if (S.T.lock > 0.6) rejoin(sim); for (let n = 0; n < 2; n++) { for (let g = 0; g < G; g++) soften(sim, g); for (let i = 0; i < 6; i++) { sim.act.fill(0.2); sim.step(); yield; } } sim.act.fill(0); sim.q.set(sim.p); } } }
  // Natural hem: one old cut line, a little uneven. Worked out from lengths and not from where the tips happen to lie: how much
  // hair each root needs to come down past the jaw, plus the same free length for all. Always close to the length asked for.
  // How far each guide stands from the hairline (m). An afro is rounded off there: the hairs along the edge are shorter.
  let rim = null; const rimOf = () => rim ??= edgeDistance(sc, sim.root, G);
  function hem(length, extra) {
    if (extra.hem === false) return; const R = strands.rand, n = strands.count, need = new Float32Array(G), soft = new Float32Array(G).fill(1), EDGE = S.T.edge ?? 0.45, own = [], round = S.T.stand > 0.9, low = Math.max(length * (round ? 0.66 : 0.84), length - 0.08), blend = (s, a) => { const k = s * 4, w = strands.s1, x = w[k], y = w[k + 1]; return a[strands.s0[k]] * x + a[strands.s0[k + 1]] * y + a[strands.s0[k + 2]] * Math.max(0, 1 - x - y); };
    if (round) {                                          // rounded outline: `need` is how far out each guide lies against an even ball
      const cx = smp.centre[0], cy = smp.centre[1] + 0.012, cz = smp.centre[2] - 0.004, rx = 0.085 + length * 0.33, ry = 0.095 + length * 0.36, rz = 0.10 + length * 0.33, at = (g, f) => { let i = 1; for (; i < M; i++) { const k = (g * M + i) * 3, Z = (sim.p[k + 2] - cz) / (sim.p[k + 2] > cz ? rz * 0.93 : rz); if (Math.hypot((sim.p[k] - cx) / rx, (sim.p[k + 1] - cy) / ry, Z) > f) break; } return i >= M ? sim.L : (sim.a[i - 1] + sim.a[i]) / 2; };
      let lo = 0.5, hi = 2.5; const mid = new Float32Array(G); for (let t = 0; t < 14; t++) { const f = (lo + hi) / 2; for (let g = 0; g < G; g++) mid[g] = at(g, f); if (mid.slice().sort()[G >> 1] < length * 0.98) lo = f; else hi = f; } for (let g = 0; g < G; g++) need[g] = at(g, hi);
      const d = rimOf(); for (let g = 0; g < G; g++) soft[g] = lerp(EDGE, 1, smooth(0.002, 0.038, d[g]));
    } else { const yr = smp.centre[1] - 0.11; for (let g = 0; g < G; g++) { const o = g * M * 3 + 1; let i = 1; while (i < M - 1 && sim.p[o + i * 3] > yr) i++; const y0 = sim.p[o + i * 3 - 3], y1 = sim.p[o + i * 3]; need[g] = i === 1 && y0 <= yr ? y0 - yr : lerp(sim.a[i - 1], sim.a[i], clamp((y0 - yr) / (y0 - y1 + 1e-6), 0, 1)); } }
    const curls = S.T.lock > 0.6 && !round, y0 = smp.centre[1], layer = s => { const l = sim.leader[strands.s0[s * 4]]; return lerp(1.05, 0.86, smooth(0.0, 0.07, strands.s2[s * 4 + 1] - y0)) * (1 - 0.13 * R[l * 6 + 5]); };   // curls: shorter on top, and every ringlet ends at its own height
    const full = s => strands.s0[s * 4 + 3] > sim.L * 0.72; for (let s = 0; s < n; s += 3) if (full(s)) own.push(blend(s, need)); own.sort((a, b) => a - b); const free = round ? 0 : length * 1.02 - (own[own.length >> 1] ?? 0);
    for (let s = 0; s < strands.max; s++) if (full(s)) { const k = s * 4 + 3, L = strands.s0[k], want = clamp(blend(s, need) + free, low, sim.L * 0.985); strands.s0[k] = Math.min(sim.L, lerp(L, want, round ? 1 : S.T.hem)) * (1 - 0.025 * R[s * 6 + 2] - (round ? 0.05 * R[s * 6 + 3] : 0.05 * R[s * 6 + 4] ** 5)) * (curls ? layer(s) : round ? blend(s, soft) : 1); }
    if (!round && S.T.lock < 0.6 && length < 0.1) {   // a short cut tapers towards the nape, so it ends above the collar
      const Y = s => strands.root[s * 3 + 1]; let lo = 1e9; for (let s = 0; s < n; s++) if (strands.root[s * 3 + 2] < smp.centre[2]) lo = Math.min(lo, Y(s));
      for (let s = 0; s < strands.max; s++) strands.s0[s * 4 + 3] *= lerp(1, lerp(0.4, 1, smooth(0.004, 0.066, Y(s) - lo)), smooth(0.01, -0.02, strands.root[s * 3 + 2] - smp.centre[2]));
    }
  }
  // Grown out short hair: long on top, shorter at the sides, its own length in the nape. { top, side, nape } in metres.
  function grown({ top, side, nape }) {
    const c = smp.centre, R = strands.root; for (let s = 0; s < strands.max; s++) { const y = R[s * 3 + 1] - c[1], z = R[s * 3 + 2] - c[2], k = s * 4 + 3, u = hash1(s * 11 + 7), low = lerp(side, nape, smooth(-0.015, -0.055, z) * smooth(0.035, -0.02, y)), want = lerp(low, top, smooth(0.012, 0.062, y + 0.12 * Math.max(0, z))); strands.s0[k] = Math.min(strands.s0[k], want * (1.04 - 0.2 * u * u)); }
  }
  function addTangles(k) { for (let g = 0; g < G; g++) { const l = sim.leader[g], a = strands.rand[l * 6 + 1], b = strands.rand[g * 6 + 2]; for (let i = 0; i < M; i++) { const t = sim.a[i] / sim.L; sim.tangle[g * M + i] = clamp(k * (a > 0.45 ? 1.2 : 0.35) * smooth(0.25, 0.8, t) * (0.6 + 0.6 * b), 0, 1); } sim.dirty[g] = 1; } sim.anyDirty = true; }
  const lineWidth = () => { shade.u.uGap.value = S.T.lock > 0.6 ? (S.T.stand > 0.9 ? (S.part.crisp === true ? 0.8 : 0) : S.part.crisp ? lerp(0.1, 1, smooth(0.3, 1, +S.part.crisp)) : 0.2) : S.part.crisp ? lerp(0.7, 1, +S.part.crisp) : 0.72; };
  function shadeColour() { S.shadeAt = 0; shade.part(S.part); shade.refresh(pigment, sim); lineWidth(); shade.u.uDeep.value = S.T.arch ? 0.27 : 1; shade.u.uFill.value = S.T.arch ? 0.97 : 0.9; shade.u.uShine.value = S.T.stand > 0.9 ? 0.15 : S.T.arch ? 0.3 : 0.45; }   // the scalp between the strands follows the hair that grows there

  // Works out ahead how these guides will hang once they are at rest, on cape and shoulders too, and keeps that as the shape they are drawn to.
  // keep: metres from the root that take the new groomed shape; beyond that the lengths simply hang.
  function rehang(set, steps = 50, keep = 0) {
    const { p, q, r, seg } = sim, n = M * 3, list = [...set], P0 = new Float32Array(list.length * n), Q0 = new Float32Array(list.length * n), sl = sim.sleep.slice(), was = { act: sim.act.slice(), pull: S.pull.slice(), ten: sim.tension.slice(), air: sim.air.slice(), winds: sim.winds.splice(0), calm: sim.calm, time: sim.time, unroll: sim.unroll, awake: sim.awake, tilt: sim.sleepTilt, lean: sim.lean };
    sim.sleep.fill(1); list.forEach((g, e) => { sim.pickSide(g);
      const o = g * M, k0 = o * 3; P0.set(p.subarray(k0, k0 + n), e * n); Q0.set(q.subarray(k0, k0 + n), e * n); sim.tension[g] = S.pull[g] = sim.air[g] = 0; sim.shape(g); sim.sleep[g] = 0; sim.still[g] = 0; sim.act[g] = 1;
      for (let i = 1; i < M; i++) { const k = (o + i) * 3, w = keep ? smooth(keep * 0.55, keep, sim.a[i]) : 0; let x = r[k] - r[k - 3], y = r[k + 1] - r[k - 2], z = r[k + 2] - r[k - 1], l = 1 / (Math.hypot(x, y, z) || 1); x = x * l * (1 - w) + sim.gHead[0] * w; y = y * l * (1 - w) + sim.gHead[1] * w; z = z * l * (1 - w) + sim.gHead[2] * w; l = seg[o + i] / (Math.hypot(x, y, z) || 1); p[k] = p[k - 3] + x * l; p[k + 1] = p[k - 2] + y * l; p[k + 2] = p[k - 1] + z * l; }
      q.set(p.subarray(k0, k0 + n), k0);
    });
    if (keep) for (const g of list) { const o = g * n; for (let k = o; k < o + n; k++) r[k] = p[k]; }
    sim.calm = 0.86; sim.unroll = S.T.lock < 0.6 ? 0.06 : 0.02; for (let e = 0; e < steps; e++) { for (const g of list) sim.act[g] = 1; sim.step(); }
    list.forEach((g, e) => { const k0 = g * n; r.set(p.subarray(k0, k0 + n), k0); p.set(P0.subarray(e * n, (e + 1) * n), k0); q.set(Q0.subarray(e * n, (e + 1) * n), k0); unfold(g); });
    sim.sleep.set(sl); sim.act.set(was.act); S.pull.set(was.pull); sim.tension.set(was.ten); sim.air.set(was.air); sim.winds.push(...was.winds); Object.assign(sim, { calm: was.calm, time: was.time, unroll: was.unroll, awake: was.awake, sleepTilt: was.tilt, lean: was.lean }); for (const g of list) sim.shape(g);
  }

  // A lock that is lifted or let go swings there in an arc, away from the head, and never folds up on the way.
  const swings = new Map(), N3 = M * 3;
  const dirsOf = (src, g) => { const o = g * N3, D = new Float32Array(N3); for (let i = 1; i < M; i++) { const k = o + i * 3, x = src[k] - src[k - 3], y = src[k + 1] - src[k - 2], z = src[k + 2] - src[k - 1], l = 1 / (Math.hypot(x, y, z) || 1); D[i * 3] = x * l; D[i * 3 + 1] = y * l; D[i * 3 + 2] = z * l; } return D; };
  // via: the line the whole lock follows first; each hair finds its own place from there
  function swing(g, B, sec, end, via) { swings.set(g, { A: dirsOf(sim.p, g), B, C: via || B, two: !!via, t: 0, sec, end, lag: end ? 0.7 : 0.25 }); sim.mode[g] = 1; const o = g * N3; for (let k = o; k < o + N3; k++) sim.h[k] = sim.p[k]; }
  // A lock falls as one bundle, left and right of the parting apart.
  function letFall(guides) {
    const dirs = new Map(guides.map(g => [g, dirsOf(sim.r, g)])); for (const side of [1, -1]) {
      const l = guides.filter(g => (sim.sideS[g] > 0 ? 1 : -1) === side); if (!l.length) continue; const m = [0, 0, 0]; for (const g of l) { const D = dirs.get(g); for (let i = 3; i < 10; i++) for (let c = 0; c < 3; c++) m[c] += D[i * 3 + c]; }
      let best = l[0], top = -1e9; for (const g of l) { const D = dirs.get(g); let d = 0; for (let i = 3; i < 10; i++) d += D[i * 3] * m[0] + D[i * 3 + 1] * m[1] + D[i * 3 + 2] * m[2]; if (d > top) { top = d; best = g; } } for (const g of l) swing(g, dirs.get(g), 0.6, true, dirs.get(best));
    }
  }
  function swingStep(dt) {
    for (const [g, w] of swings) {
      if (sim.mode[g] !== 1) { swings.delete(g); continue; } w.t += dt / w.sec; const { A, B, C } = w, o = g * N3, nx = sim.nor[g * 3], ny = sim.nor[g * 3 + 1], nz = sim.nor[g * 3 + 2]; let x = sim.root[g * 3], y = sim.root[g * 3 + 1], z = sim.root[g * 3 + 2]; sim.h[o] = x; sim.h[o + 1] = y; sim.h[o + 2] = z;
      for (let i = 1; i < M; i++) {
        const k = i * 3, T = w.t * (1 + w.lag) - w.lag * i / M, u = w.two ? smooth(0, 0.72, T) : smooth(0, 1, T), v = 1 - u, a0 = A[k], a1 = A[k + 1], a2 = A[k + 2], b0 = C[k], b1 = C[k + 1], b2 = C[k + 2], c = 2 * u * v * (1 - a0 * b0 - a1 * b1 - a2 * b2); let dx = v * a0 + u * b0 + c * nx, dy = v * a1 + u * b1 + c * ny, dz = v * a2 + u * b2 + c * nz, l = 1 / (Math.hypot(dx, dy, dz) || 1);
        if (w.two) { const e = smooth(0.4, 1, T), f = 1 - e; dx *= l; dy *= l; dz *= l; const q = e * f * (1 - dx * B[k] - dy * B[k + 1] - dz * B[k + 2]); dx = f * dx + e * B[k] + q * nx; dy = f * dy + e * B[k + 1] + q * ny; dz = f * dz + e * B[k + 2] + q * nz; l = 1 / (Math.hypot(dx, dy, dz) || 1); }
        l *= sim.seg[g * M + i]; sim.h[o + k] = x += dx * l; sim.h[o + k + 1] = y += dy * l; sim.h[o + k + 2] = z += dz * l;
      }
      sim.wake(g, 0.5); if (w.t >= (w.end ? 1.12 : 3)) { swings.delete(g); if (w.end) { sim.mode[g] = 0; S.pull[g] = 0.25; sim.wake(g, 1); } }
    }
  }

  // ---------- parting: no strand is ever blended across it ----------
  const SP = {}, sideOf = (x, y, z) => { const { a, b } = S.part, ux = b[0] - a[0], uz = b[2] - a[2], l2 = ux * ux + uz * uz, t = ((x - a[0]) * ux + (z - a[2]) * uz) / l2; if (S.part.w) { const q = toPart(S.part, x, z, SP); return { side: q.off > 0 ? -1 : 1, off: Math.abs(q.off), t, open: q.open }; } return { side: (x - a[0]) * uz - (z - a[2]) * ux > 0 ? 1 : -1, off: Math.abs((x - a[0]) * uz - (z - a[2]) * ux) / Math.sqrt(l2), t, open: 1 }; };
  const CLEAN = 0.0012, clear = () => CLEAN * (S.T.lock > 0.6 && S.part.crisp ? 1 + 2 * smooth(SOFT, 1, +S.part.crisp) : 1);   // thick curls need a wider line to be seen
  // Blown hair gets its height at the sides and the crown; beside the parting it rises at once but not far, so no groove shows in the outline. Visits kept by older versions stay as they were.
  function partForm() { const w = S.part.w && S.T.stand < 0.9, R = sim.root; for (let g = 0; g < G; g++) { const q = w && R[g * 3 + 1] > smp.centre[1] + 0.02 ? sideOf(R[g * 3], R[g * 3 + 1], R[g * 3 + 2]) : null, on = q ? smooth(-0.25, -0.02, q.t) * (1 - smooth(1, 1.3, q.t)) * q.open : 0; sim.partV[g] = q ? 1 - on * 0.92 * (1 - smooth(0.015, 0.09, q.off)) : 1; sim.partH[g] = q ? on * (1 - smooth(0.010, 0.030, q.off)) * smooth(0.62, 0.88, sim.nor[g * 3 + 1]) : 0; } }
  function bindPart() {
    strands.assign(); partForm(); if (S.T.stand > 0.9 && S.part.crisp !== true) { strands.setCount(strands.count); return; } const R = sim.root, gs = new Int8Array(G); for (let g = 0; g < G; g++) gs[g] = way.fore[g] > 0.3 ? -sim.sideS[g] : sideOf(R[g * 3], R[g * 3 + 1], R[g * 3 + 2]).side; const cand = [], fore = []; for (let g = 0; g < G; g++) { const q = sideOf(R[g * 3], R[g * 3 + 1], R[g * 3 + 2]); if (q.off < 0.03 && q.t > -0.35 && q.t < 1.05 && R[g * 3 + 1] > smp.centre[1]) cand.push(g); if (R[g * 3 + 2] > smp.centre[2] + 0.02 && R[g * 3 + 1] > smp.centre[1] - 0.02) fore.push(g); }
    for (let s = 0; s < strands.max; s++) {
      const x = strands.root[s * 3], y = strands.root[s * 3 + 1], z = strands.root[s * 3 + 2]; { const k = s * 4; strands.s2[k] = x; strands.s2[k + 1] = y; strands.s2[k + 2] = z; } if (y < smp.centre[1]) continue; const q = sideOf(x, y, z);
      if (S.part.crisp && q.off < 3 * clear() && q.t > -0.08 && q.t < 1 && q.open > 0.5) { const { a, b } = S.part, ux = b[0] - a[0], uz = b[2] - a[2], m = -q.side * clear() * S.part.crisp ** 2 * (1 - q.off / (3 * clear())) / Math.hypot(ux, uz), k = s * 4; strands.s2[k] -= uz * m; strands.s2[k + 2] += ux * m; }   // a drawn parting: the roots stand clear of the line, a millimetre on each side
      { const e = s * 4, a = strands.s0[e], b = strands.s0[e + 1], c = strands.s0[e + 2]; if (way.fore[a] > 0.3 || way.fore[b] > 0.3 || way.fore[c] > 0.3) {   // over her forehead no strand hangs between a lock that goes left and one that goes right
        if (gs[a] === gs[b] && gs[b] === gs[c]) continue; const sd = q.off > 0.002 ? q.side : gs[a], n = [[0, 1e9], [0, 1e9], [0, 1e9]]; for (const g of fore) { if (gs[g] !== sd) continue; const d = (R[g * 3] - x) ** 2 + (R[g * 3 + 1] - y) ** 2 + (R[g * 3 + 2] - z) ** 2; if (d < n[2][1]) { n[2] = [g, d]; n.sort((m, o) => m[1] - o[1]); } }
        if (n[2][1] < 1) strands.bind(s, n[0][0], n[1][0], n[2][0], 1 / (n[0][1] + 1e-6), 1 / (n[1][1] + 1e-6), 1 / (n[2][1] + 1e-6)); continue; } }
      if (q.off > 0.014 || q.t < -0.35 || q.t > 1.0 || q.open < 0.5) continue; if (q.off < (S.part.crisp ? 0.007 * (1 - S.part.crisp) : S.T.arch ? 0.013 : S.part.w ? 0.0062 : 0.0042) * strands.rand[s * 6 + 4]) q.side = -q.side;
      const k = s * 4; if (gs[strands.s0[k]] === q.side && gs[strands.s0[k + 1]] === q.side && gs[strands.s0[k + 2]] === q.side) continue; const b = [[0, 1e9], [0, 1e9], [0, 1e9]]; for (const g of cand) { if (gs[g] !== q.side) continue; const d = (R[g * 3] - x) ** 2 + (R[g * 3 + 1] - y) ** 2 + (R[g * 3 + 2] - z) ** 2; if (d < b[2][1]) { b[2] = [g, d]; b.sort((m, o) => m[1] - o[1]); } }
      if (b[2][1] > 1) continue; strands.bind(s, b[0][0], b[1][0], b[2][0], 1 / (b[0][1] + 1e-6), 1 / (b[1][1] + 1e-6), 1 / (b[2][1] + 1e-6));
    } strands.setCount(strands.count);
  }
  // A line that was started a little behind the hairline runs on to it: a parting never begins in the middle of the hair.
  function toHairline(a, b, seen) { const ux = a.x - b.x, uz = a.z - b.z, l = Math.hypot(ux, uz), R = strands.root; let far = 0; for (let s = 0; s < strands.max; s++) { const x = R[s * 3] - a.x, z = R[s * 3 + 2] - a.z, f = (x * ux + z * uz) / l; if (f > far && f < 0.06 && R[s * 3 + 1] > smp.centre[1] && Math.abs(x * uz - z * ux) / l < 0.005) far = f; } if (far < 0.004) return; a.x += ux / l * far; a.z += uz / l * far; seen.unshift(a.clone()); }
  const shortTop = () => { let n = 0, k = 0; for (let g = 0; g < G; g += 3) if (sim.root[g * 3 + 1] > smp.centre[1] + 0.05) { k++; if (isShort(sim, g)) n++; } return n > k * 0.5; };
  function part(given) {
    const pts = Array.isArray(given) ? given : given.points ?? [given.a ?? given.from, given.b ?? given.to], a = toHead(pts[0]), b = toHead(pts[pts.length - 1]); if (a.distanceTo(b) < 0.02) return { strands: 0 }; const seen = pts.map(p => toHead(p).clone()), set = new Set();
    if (Math.abs(a.x - b.x) > 0.06 && Math.abs(a.x - b.x) > 1.4 * Math.abs(a.z - b.z)) { for (const g of way.across(seen, smp.centre)) set.add(g); way.stop(); lay(set); if (S.T.stand < 0.9) rehang(set, 50, 0.1); for (const g of set) S.pull[g] = 0.7; touch(set, 1); line(); return { strands: count(set) }; }   // from ear to ear
    if (a.z < b.z) { const c = a.clone(); a.copy(b); b.copy(c); seen.reverse(); } toHairline(a, b, seen); S.part = S.ctx.part = wander({ a: a.toArray(), b: b.toArray() }, seed, 0.0006); S.part.crisp = shortTop() ? 0.6 : true; if (seen.length > 2) drawn(S.part, seen);
    for (let g = 0; g < G; g++) { if (sim.mode[g]) continue; const q = sideOf(sim.root[g * 3], sim.root[g * 3 + 1], sim.root[g * 3 + 2]); if (q.off < (isShort(sim, g) ? 0.12 : 0.085) && q.t > -0.6 && q.t < 1.5 && sim.root[g * 3 + 1] > smp.centre[1] - 0.01) { if (isShort(sim, g)) { way.model(g, V(), 1, { way: Math.abs(a.x + b.x) / 2 - smp.centre[0] > 0.016 || smp.centre[0] - (a.x + b.x) / 2 > 0.016 ? 'opzij' : 'gordijn', side: sideAt(sim.root[g * 3], sim.root[g * 3 + 2], { a: a.toArray(), b: b.toArray() }) }, wetAt(g), 0); way.span(g); sim.face[g] = 1; set.add(g); continue; } way.clear(g); if (S.T.stand < 0.9 && sim.face[g]) way.natural(g, sideAt(sim.root[g * 3], sim.root[g * 3 + 2], S.part), smp.centre, S.part, S.T.lock >= 0.6); set.add(g); } } way.stop(); if (S.T.lock < 0.6) way.temples(smp.centre, new Set([...set].filter(g => sim.face[g] && !way.form[g]))); for (const g of set) groomGuide(sim, g, S.ctx); gatherLocks(sim, S.T, set); if (S.T.stand < 0.9) { const free = [...set].filter(g => !way.form[g]); if (free.length) rehang(free, 50, 0.1); } for (const g of set) S.pull[g] = 0.7;
    touch(set, 1); bindPart(); strands.recount(); uploadS(); shade.part(S.part); lineWidth(); return { strands: count(set) };
  }

  // ---------- combing and holding ----------
  const FRINGE = 0.13;                                     // longer hair always falls beside the face again, however it was combed (m)
  const longest = g => { let m = 0; for (let e = strands.start[g]; e < strands.start[g + 1]; e++) m = Math.max(m, strands.s0[strands.list[e] * 4 + 3]); return m; }, mayHang = g => sim.mean[g] <= FRINGE && longest(g) <= FRINGE + 0.03;
  // Pulls hair along from -> to. Returns resistance 0..1 (tangles under the comb) for sound and feel.
  // o: { way, side, mess } for a comb that is set to a direction, see stand.js. To the side: the side the hand goes to. byHand (the round brush): the way follows from the hand.
  function meant(o, from, to) {
    if (!o || (!o.byHand && o.way !== 'opzij')) return o; const d = toHead(to).sub(toHead(from)); if (d.lengthSq() < 1e-8) return o; d.normalize(); const way = o.byHand ? (Math.abs(d.x) > 0.6 ? 'opzij' : d.z > 0.45 ? 'voren' : 'omhoog') : o.way; if (way !== 'opzij') return { ...o, way };
    if (Math.abs(d.x) > 0.3) S.toSide = Math.sign(d.x); const px = (S.part.a[0] + S.part.b[0]) / 2 - smp.centre[0], side = o.side || S.toSide || (px > 0 ? -1 : 1), P = S.part; return { ...o, way, side, sideOf: P.crisp && Math.abs(px) > 0.012 && px * side < 0 ? g => sideAt(sim.root[g * 3], sim.root[g * 3 + 2], P) : null };   // with a drawn side parting the hair beyond the line keeps its own side
  }
  function comb(from, to, radius = 0.03, strength = 0.8, o) {
    o = meant(o, from, to);
    const n = Math.min(12, Math.ceil(from.distanceTo(to) / 0.014 - 0.01)); if (n < 2) return combStep(from, to, radius, strength, null, o);   // a long stroke goes through the hair in small steps, or it would push the lengths into folds
    const a = from.clone(), b = V(), all = new Set(); let r = null, res = 0, tg = 0; for (let i = 1; i <= n; i++) { b.lerpVectors(from, to, i / n); r = combStep(a, b, radius, 1 - (1 - strength) ** (1.6 / Math.sqrt(n)), all, o); res = Math.max(res, r.resistance); tg = Math.max(tg, r.tangles); a.copy(b); } return { strands: count(all), resistance: res, tangles: tg };
  }
  function combStep(from, to, radius, strength, all, o) {
    const a = toHead(from), b = toHead(to), d = tmp.subVectors(b, a), len = d.length(), set = new Set(); if (len < 1e-5) return { strands: 0, resistance: 0, tangles: 0 }; const mx = Math.min(len, 0.05); d.multiplyScalar(1 / len); const sink = S.T.stand > 0.9 ? 1 : 1 - smooth(-0.05, 0.35, d.y);   /* lengths that are only lifted on the way up are not meant to stay there: they fall back smooth */ let ta = 0, tn = 0; const P = sim.p, dry = S.T.q > 0.5;
    for (let g = 0; g < G; g++) {
      if (sim.mode[g]) continue; let any = false; for (let i = 1; i < sim.live[g]; i++) {
        const j = g * M + i, k = j * 3, x = P[k] - a.x, y = P[k + 1] - a.y, z = P[k + 2] - a.z, t = clamp(x * d.x + y * d.y + z * d.z, 0, len), e = Math.hypot(x - d.x * t, y - d.y * t, z - d.z * t); if (e > radius) continue; const w = (1 - smooth(0.55, 1, e / radius)) * strength * (o?.way ? 0.3 : 1); any = true;
        ta += sim.tangle[j]; tn++; const f = w * Math.min(mx, len - t + 0.35 * mx) * 0.9; P[k] += d.x * f; P[k + 1] += d.y * f; P[k + 2] += d.z * f; sim.q[k] = P[k] - d.x * f * 0.12; sim.q[k + 1] = P[k + 1] - d.y * f * 0.12; sim.q[k + 2] = P[k + 2] - d.z * f * 0.12;
        sim.tangle[j] = Math.max(0, sim.tangle[j] - w * (0.10 + 3.2 * len)); sim.hold[j] *= 1 - 0.3 * w; if (dry && !(o?.keep && S.T.lock > 0.6) && sim.wet[j] < 0.3) { sim.lockc[j] = Math.max(0.35, sim.lockc[j] * (1 - 0.06 * w)); }
      }
      if (any) { set.add(g); if (!sim.face[g] && !mayHang(g)) sim.face[g] = 1; if (o?.way ? o.way === 'voren' && mayHang(g) : d.z > 0.35 && b.z > smp.centre[2] + 0.05 && Math.abs(b.x) < 0.05 && mayHang(g)) sim.face[g] = 0; else if (o?.way) sim.face[g] = 1; let ax = sim.root[g * 3], ay = sim.root[g * 3 + 1], az = sim.root[g * 3 + 2]; for (let i = 1; i < M; i++) { const j = g * M + i, k = j * 3; let x = P[k] - ax, y = P[k + 1] - ay, z = P[k + 2] - az; const l = sim.seg[j] / (Math.hypot(x, y, z) || 1); P[k] = ax += x * l; P[k + 1] = ay += y * l; P[k + 2] = az += z * l; const f = (S.T.stand > 0.9 ? 0.16 * (1 - smooth(0.05, 0.4, sim.wet[j])) : 0.55) * strength; if (!way.fresh.has(g)) for (let c = 0; c < 3; c++) sim.r[k + c] += (P[k + c] - sim.r[k + c]) * f * sink; } if (way.fresh.has(g)) continue; if (sink < 0.9) S.pull[g] = Math.max(S.pull[g], 0.5); tidyRest(g); if (S.T.stand < 0.9) { sim.pickSide(g); clearFace(g); unfold(g); } }
    }
    { const laid = way.stroke(a, b, d, len, radius, strength, S.time, S.T.lock > 0.6, wetAt, o); for (const g of laid) set.add(g); }
    for (const g of set) hit.add(g); touch(set, 0.85); if (all) for (const g of set) all.add(g); const tg = tn ? ta / tn : 0; return { strands: count(set), resistance: clamp(tg * 1.4, 0, 1), tangles: tg };
  }
  // Combed at the root: the resting line is laid anew along the path of the comb. During the stroke a few guides a frame; once the comb has left, their lengths are hung over shoulders and cape and the parting is looked up again.
  // Long hairs that got caught on her chest or shoulder while the comb went by swing back to where they belong.
  const hit = new Set(); let hitAt = 0; function comeHome() { if (!hit.size || way.fresh.size || way.todo.size || S.time - way.time < 0.45 || S.time < hitAt) return; const { p, r } = sim; for (const g of hit) { if (sim.mode[g] || S.pull[g] > 0.05) continue; hit.delete(g); if (way.form[g]) continue; const o = g * M; let far = 0; for (let i = 6; i < sim.live[g] - 2; i++) { const k = (o + i) * 3; far = Math.max(far, (p[k] - r[k]) ** 2 + (p[k + 1] - r[k + 1]) ** 2 + (p[k + 2] - r[k + 2]) ** 2); } if (far > 9e-4) swing(g, dirsOf(r, g), 0.55, true); } }
  const wetAt = g => sim.wet[g * M + 2]; let lined = false;
  function lay(list) { const keep = S.ctx.keepFace; S.ctx.keepFace = true; for (const g of list) groomGuide(sim, g, S.ctx); S.ctx.keepFace = keep; if (S.T.stand < 0.9) { gatherLocks(sim, S.T, list); for (const g of list) sim.pickSide(g); } }
  function follow(all) {
    if (way.todo.size) { const t0 = performance.now(), list = []; for (const g of way.todo) { list.push(g); way.todo.delete(g); if (list.length % 24 === 0) { lay(list.splice(0)); if (!all && performance.now() - t0 > 2.2) break; } } if (list.length) lay(list); for (const g of way.fresh) if (!sim.mode[g]) { S.pull[g] = Math.max(S.pull[g], 0.12); sim.wake(g, 0.5); } if (!all) return; }
    if (!way.fresh.size) { if (lined && way.at && S.time - way.time > 0.14) { lined = false; line(); } return; } if (!all && S.time - way.time < 0.14) return;
    if (!lined) tieFore(); const t0 = performance.now(); lined = true; do { const list = []; for (const g of way.fresh) { way.fresh.delete(g); if (!sim.mode[g]) list.push(g); if (list.length >= 16) break; } if (list.length) { const on = list.filter(g => !way.form[g] && way.carryOn(g)); if (on.length) lay(on); if (S.T.stand < 0.9) { const free = list.filter(g => !way.form[g]); if (free.length) rehang(free, 36); } else wetFall(sim, S.ctx, list); for (const g of list) { S.pull[g] = 0.6; sim.wake(g, 0.4); sim.act[g] = 0.4; } } } while (way.fresh.size && (all || performance.now() - t0 < 1.5)); if (all && lined) { lined = false; line(); }
  }
  // The parting goes where the hair now falls apart.
  let foreWas = 0; const foreNow = () => { let n = 0; for (let g = 0; g < G; g++) if (way.fore[g] > 0.3) n += g + 1; return n; };
  function tieFore() { if (S.T.stand > 0.9) return; const now = foreNow(); if (now === foreWas) return; foreWas = now; bindPart(); strands.recount(); uploadS(); }
  function line() { if (S.T.stand > 0.9) return; const q = findPart(sim, S.part, smp.centre); tieFore(); if (!q) return; if (q) S.part = S.ctx.part = q; bindPart(); strands.recount(); uploadS(); shade.part(S.part); lineWidth(); }
  // The remembered line of long hair runs beside the face, also when the comb came down in front of it.
  function clearFace(g) {
    const fb = sim.faceBox, y0 = fb.y - BROW * way.fore[g], r = sim.r, o = g * M; if (!sim.face[g]) return; let any = false; for (let i = 1; i < M; i++) { const k = (o + i) * 3; let X = r[k], Y = r[k + 1], Z = r[k + 2]; if (Z > fb.z && Y < y0) { const u = Math.min(1, (Z - fb.z) / 0.05) * Math.min(1, (y0 - Y) / 0.02), sd = sim.faceS[g], w0 = fb.w * u - sd * X; if (w0 > 0) { X += sd * w0; any = true; } const zl = smp.centre[2] + 0.118; if (Z > zl && Y < fb.y - 0.02 && Y > fb.y - 0.17) { Z = zl; any = true; } } if (!any) continue; const x = r[k - 3], y = r[k - 2], z = r[k - 1], dx = X - x, dy = Y - y, dz = Z - z, l = sim.seg[o + i] / (Math.hypot(dx, dy, dz) || 1); r[k] = x + dx * l; r[k + 1] = y + dy * l; r[k + 2] = z + dz * l; }
  }
  // Combed hair never remembers a fold: a piece that turns more than about 40 degrees from the one before hangs on in its direction, a little more downwards.
  function unfold(g) {
    const r = sim.r, o = g * M; let ux = 0, uy = -1, uz = 0, px = r[o * 3], py = r[o * 3 + 1], pz = r[o * 3 + 2]; for (let i = 1; i < M; i++) {
      const k = (o + i) * 3, s = sim.seg[o + i] || 1e-6, X = r[k], Y = r[k + 1], Z = r[k + 2]; let x = X - px, y = Y - py, z = Z - pz; px = X; py = Y; pz = Z; const l = 1 / (Math.hypot(x, y, z) || 1); x *= l; y *= l; z *= l;
      if (i > 4 && sim.a[i] > way.zone[g] && x * ux + y * uy + z * uz < 0.77) { x = 0.62 * ux; y = 0.62 * uy - 0.38; z = 0.62 * uz; const m = 1 / (Math.hypot(x, y, z) || 1); x *= m; y *= m; z *= m; } r[k] = r[k - 3] + x * s; r[k + 1] = r[k - 2] + y * s; r[k + 2] = r[k - 1] + z * s; ux = x; uy = y; uz = z;
    }
  }
  // A hair that got folded (by a gust, a comb, a lock that fell on it) while its remembered line is smooth is drawn back to it. A few hairs a frame; a hair that folds again and again lies on something and is left alone.
  // A curl that stays lying across the top of her head, its tip hardly lower than its root, slides down beside the nearest curl on its side that does hang. Three times at most: after that it lies on something.
  const spanOf = g => { let s = 0; for (let j = g * M + 1, e = g * M + sim.live[g] - 3; j <= e; j++) s += sim.seg[j]; return s; };   // length as it hangs, curled up
  const dropOf = g => (sim.root[g * 3 + 1] - sim.p[(g * M + sim.live[g] - 3) * 3 + 1]) / (spanOf(g) || 1);
  function offTop(g) {
    const { top, live, a, root, leader } = sim, e = live[g] - 3, n = top[g] % 40, busy = l => sim.mode[l] || S.pull[l] > 0 || sim.air[l] > 0.1; if (way.zone[g] > 0.06 || top[g] >= 120 || e < 6 || a[e] < 0.13 || spanOf(g) < 0.13) return;   // shorter curls cannot reach over the edge of the crown: they belong on top
    if (busy(g) || dropOf(g) > 0.2) { top[g] -= n; return; } if (n < 2) { top[g]++; return; }
    let best = -1, bd = 1e9; for (let l = 0; l < G; l++) { if (busy(l) || leader[l] === leader[g] || sim.sideS[l] !== sim.sideS[g] || live[l] < 9 || a[live[l] - 3] < 0.6 * a[e]) continue; const d = (root[l * 3] - root[g * 3]) ** 2 + (root[l * 3 + 1] - root[g * 3 + 1]) ** 2 + (root[l * 3 + 2] - root[g * 3 + 2]) ** 2; if (d < bd && dropOf(l) > 0.55) { bd = d; best = l; } }
    // the whole lock goes at once: one that goes alone is drawn back by the others
    for (let l = 0; l < G; l++) if (leader[l] === leader[g] && sim.sideS[l] === sim.sideS[g] && !busy(l) && (l === g || dropOf(l) < 0.35)) { top[l] = Math.min(120, top[l] - top[l] % 40 + 40); if (best >= 0) slideTo(l, best); }
  }
  // Over the scalp to the root of curl b first, then along it.
  function slideTo(g, best) {
    const { root, r, seg, p: P } = sim, D = new Float32Array(N3), o = g * M, b = best * M, R = g * 3, B = best * 3, c0 = smp.centre, far = Math.hypot(root[R] - root[B], root[R + 1] - root[B + 1], root[R + 2] - root[B + 2]), rad = k => Math.hypot(root[k] - c0[0], root[k + 1] - c0[1], root[k + 2] - c0[2]), rg = rad(R), rb = rad(B), at = [0, 0, 0]; let px = root[R], py = root[R + 1], pz = root[R + 2], s = 0, e1 = 1, s1 = 0;
    for (let i = 1; i < M; i++) {
      s += seg[o + i]; if (s < far) { const t = s / far; let m = 0; for (let c = 0; c < 3; c++) { at[c] = root[R + c] + (root[B + c] - root[R + c]) * t - c0[c]; m += at[c] * at[c]; } m = (rg + (rb - rg) * t + 0.012 * Math.min(1, s / 0.015)) / Math.sqrt(m); for (let c = 0; c < 3; c++) at[c] = c0[c] + at[c] * m; }
      else { while (e1 < M - 1 && s1 + seg[b + e1] < s - far) s1 += seg[b + e1++]; const t = clamp((s - far - s1) / (seg[b + e1] || 1e-6), 0, 1); for (let c = 0; c < 3; c++) { const k = (b + e1) * 3 + c; at[c] = P[k - 3] + (P[k] - P[k - 3]) * t; } }
      const x = at[0] - px, y = at[1] - py, z = at[2] - pz, l = 1 / (Math.hypot(x, y, z) || 1); D[i * 3] = x * l; D[i * 3 + 1] = y * l; D[i * 3 + 2] = z * l; px += x * l * seg[o + i]; py += y * l * seg[o + i]; pz += z * l * seg[o + i]; const k = (o + i) * 3; r[k] = px; r[k + 1] = py; r[k + 2] = pz;
    } swing(g, D, 0.6, true);
  }
  // Straight or wavy hair of which the tip lies stuck on her shoulder while the rest arches through the air, far off her head: after a second it lies down beside the nearest hair that does hang.
  const farOff = new Uint8Array(G), archOf = g => { const P = sim.p, y0 = sim.centre[1] - 0.05; let m = 0; for (let i = 3, k = (g * M + 3) * 3; i < sim.live[g] - 1 && P[k + 1] > y0; i++, k += 3) { const d = head.dist(P[k], P[k + 1], P[k + 2]); if (d < 0.9 && d > m) m = d; } return m; };
  function offHead(g) {
    const { live, a, root, leader } = sim, e = live[g] - 3, busy = l => sim.mode[l] || S.pull[l] > 0 || sim.air[l] > 0.1; if (S.T.lock >= 0.6 || S.T.stand > 0.2 || e < 8 || a[e] < 0.18 || busy(g) || archOf(g) < 0.07) { farOff[g] = 0; return; } if (++farOff[g] < 3 || sim.tries[g] > 4) return; farOff[g] = 0; sim.tries[g]++;
    let best = -1, bd = 1e9; for (let l = 0; l < G; l++) { if (l === g || busy(l) || sim.sideS[l] !== sim.sideS[g] || live[l] < 9 || a[live[l] - 3] < 0.6 * a[e]) continue; const d = (root[l * 3] - root[g * 3]) ** 2 + (root[l * 3 + 1] - root[g * 3 + 1]) ** 2 + (root[l * 3 + 2] - root[g * 3 + 2]) ** 2; if (d < bd && archOf(l) < 0.045) { bd = d; best = l; } } if (best >= 0) for (let l = 0; l < G; l++) if (l === g || (leader[l] === leader[g] && sim.sideS[l] === sim.sideS[g] && !busy(l) && archOf(l) > 0.045)) { farOff[l] = 0; slideTo(l, best); }   // the whole lock, as in offTop
  }
  function mend() {
    const { p, r } = sim, cos = (A, k) => { const x = A[k] - A[k - 3], y = A[k + 1] - A[k - 2], z = A[k + 2] - A[k - 1], u = A[k + 3] - A[k], v = A[k + 4] - A[k + 1], w = A[k + 5] - A[k + 2]; return (x * u + y * v + z * w) / Math.sqrt((x * x + y * y + z * z) * (u * u + v * v + w * w) + 1e-18); };
    const now = Math.round(sim.time * 60); if (sim.lean > 0.02) { S.mendT = now; return; } for (let t = Math.max(S.mendT ?? now, now - 5); t < now; t++) for (let g = t % 20; g < G; g += 20) { offTop(g); offHead(g); if (sim.mode[g] || S.pull[g] > 0 || sim.air[g] > 0.7 || sim.tries[g] > 4) continue; const o = g * M, L = sim.live[g] - 2; for (let i = 5; i < L; i++) { const k = (o + i) * 3; if (cos(p, k) > 0.6 || cos(r, k) < 0.76) continue; sim.tries[g]++; S.pull[g] = 0.5; sim.wake(g, 1); break; } } S.mendT = now;
  }
  const makeSection = guides => { const id = S.nextId++; S.sections.set(id, { id, guides, state: 'free' }); return id; };
  // A free section covering one zone (name or number), or a patch: { point, width, height, direction? }.
  function autoSection(zone) {
    let list = []; if (zone && typeof zone === 'object' && zone.point) {
      const p = toHead(zone.point), w = Math.min(zone.width ?? 0.05, 0.09) / 2, h = (zone.height ?? 0.025) / 2; let bg = -1, bd = 1e9; const P = sim.p, foot = zone.foot; if (foot) for (let g = 0; g < G; g++) { if (sim.mode[g]) continue; const d = (sim.root[g * 3] - foot.x) ** 2 + (sim.root[g * 3 + 1] - foot.y) ** 2 + (sim.root[g * 3 + 2] - foot.z) ** 2; if (d < bd) { bd = d; bg = g; } } else for (let g = 0; g < G; g++) { if (sim.mode[g]) continue; for (let i = 0; i < sim.live[g] - 2; i++) { const k = (g * M + i) * 3, d = (P[k] - p.x) ** 2 + (P[k + 1] - p.y) ** 2 + (P[k + 2] - p.z) ** 2; if (d < bd) { bd = d; bg = g; } } } if (bg < 0) return null;
      const c = V().fromArray(sim.root, bg * 3), nn = V().fromArray(sim.nor, bg * 3), up = V(0, 1, 0).addScaledVector(nn, -nn.y); if (up.lengthSq() < 0.05) up.set(0, 0, 1).addScaledVector(nn, -nn.z); up.normalize(); const sd = V().crossVectors(up, nn);
      for (let g = 0; g < G; g++) { if (sim.mode[g]) continue; tmp.fromArray(sim.root, g * 3).sub(c); if (Math.abs(tmp.dot(sd)) < w && Math.abs(tmp.dot(up)) < h && Math.abs(tmp.dot(nn)) < 0.04) list.push(g); }
    } else { const z = typeof zone === 'number' ? zone : ZONES.indexOf(zone); for (let g = 0; g < G; g++) if (sim.zone[g] === z && !sim.mode[g]) list.push(g); }
    return list.length ? makeSection(list) : null;
  }
  const resolve = s => { if (s && typeof s === 'object' && s.point && !(s.section ?? s.id)) s = autoSection(s); else if (typeof s === 'string' && ZONES.includes(s)) s = autoSection(s); return S.sections.get(idOf(s)); };
  function frameOf(sec) {
    const c = V(), nn = V(), f = V(); for (const g of sec.guides) { c.add(tmp.fromArray(sim.root, g * 3)); nn.add(tmp.fromArray(sim.nor, g * 3)); f.add(tmp.fromArray(sim.r, (g * M + 7) * 3).sub(tmp2.fromArray(sim.root, g * 3))); } c.multiplyScalar(1 / sec.guides.length); nn.normalize(); if (S.T.stand < 0.9 && sec.guides.every(g => sim.zone[g] === 0)) f.set(-nn.x * 0.4, -0.55, 1); f.addScaledVector(nn, -f.dot(nn)); if (f.lengthSq() < 1e-8) f.set(0, -1, 0).addScaledVector(nn, nn.y); f.normalize(); return { c, n: nn, f, w: V().crossVectors(f, nn).normalize() };
  }
  // Holds a combed section as a flat ribbon. angle: 0 = the way it falls, 90 = straight out from the scalp (degrees).
  function lift(section, angle = 45) {
    const sec = resolve(section); if (!sec) return { strands: 0, section: null, id: null }; const F = frameOf(sec), th = clamp(angle, 0, 180) * Math.PI / 180, d = F.f.clone().multiplyScalar(Math.cos(th)).addScaledVector(F.n, Math.sin(Math.max(0.1, th))).normalize(), t = V().crossVectors(d, F.w).normalize(); let wide = 0;
    for (const g of sec.guides) wide = Math.max(wide, Math.abs(tmp.fromArray(sim.root, g * 3).sub(F.c).dot(F.w))); const front = S.T.stand < 0.9 && sec.guides.every(g => sim.zone[g] === 0), fan = front ? 0 : clamp((wide - 0.035) / 0.05, 0, 1) * 0.5, tight = 1 - Math.min(1, 0.036 / (wide + 1e-6));
    for (const g of sec.guides) {
      const rt = V().fromArray(sim.root, g * 3), rel = rt.clone().sub(F.c), nn = tmp2.fromArray(sim.nor, g * 3), dl = V().copy(F.f).multiplyScalar(Math.cos(th)).addScaledVector(nn, Math.sin(Math.max(0.1, th))).normalize(); dl.addScaledVector(t, -dl.dot(t)).normalize().lerp(d, 1 - fan).normalize(); const tg = rel.dot(t), tw = rel.dot(F.w) * tight, jit = (rnd() - 0.5) * 0.0016; S.tenT[g] = 1; sim.tension[g] = Math.max(sim.tension[g], 0.4); sim.shape(g); let s = 0; const o = g * M;
      for (let i = 0; i < M; i++) { if (i) s += (sim.a[i] - sim.a[i - 1]); const e = smooth(0, 0.055, s); tmp.copy(rt).addScaledVector(dl, s).addScaledVector(t, (-tg + jit) * e).addScaledVector(F.w, -tw * smooth(0.01, 0.12, s)); tmp.toArray(sim.h, (o + i) * 3); }
      if (S.T.stand < 0.9) swing(g, dirsOf(sim.h, g), 0.26, false); sim.mode[g] = 1; sim.sect[g] = sec.id; sim.wake(g, 0.5); for (let i = 1; i < M; i++) sim.tangle[o + i] *= 0.35;
    }
    if (sec.mesh) { sec.mesh.removeFromParent(); sec.mesh = null; } setFlag(sec, 0); sec.state = 'lifted'; sec.frame = { c: F.c, d, w: F.w, t, wide }; sec.angle = angle; return { strands: count(sec.guides), section: sec.id, id: sec.id, centre: toWorld(F.c), direction: dirWorld(d), across: dirWorld(F.w), flatNormal: dirWorld(t), width: 2 * (wide * (1 - tight) + 0.004) };
  }
  const twists = makeTwists({ sim, S, centre: smp.centre, autoSection, touch, count, toWorld, toHead }), twist = o => twists.twist(o) ?? { strands: 0, id: null, section: null };
  // Twisting out: the hair keeps the wave of the twist, in bigger and clearer curls.
  function untwist(section) { const sec = S.sections.get(idOf(section)); if (!sec) return { strands: 0 }; const gs = sec.guides; release(sec.id); for (const g of gs) for (let i = 0; i < M; i++) { const j = g * M + i; sim.omega[j] = Math.min(sim.omega[j], S.omega0[j] * 0.66); sim.lockc[j] = 0.95; } touch(gs, 1); twists.changed(); return { strands: count(gs) }; }
  const setFlag = (sec, v) => { for (const g of sec.guides) for (let e = strands.start[g]; e < strands.start[g + 1]; e++) strands.flag[strands.list[e]] = v; hr.flagTex.needsUpdate = true; };
  // Lets a lifted section fall back.
  function release(section) { const sec = S.sections.get(idOf(section)); if (!sec) return { strands: 0 }; for (const g of sec.guides) { sim.mode[g] = 0; sim.sect[g] = 0; S.tenT[g] = 0; } const free = sec.guides.filter(g => !way.form[g]); for (const g of sec.guides) if (way.form[g]) { way.todo.add(g); S.pull[g] = 0.35; sim.wake(g, 1); }   /* short hair goes back into its model */ if (S.T.stand < 0.9) { if (free.length) { rehang(free, 40); letFall(free); } } else for (const g of free) { S.pull[g] = 0.35; sim.wake(g, 1); } sec.mesh?.removeFromParent(); sec.mesh = null; setFlag(sec, 0); S.sections.delete(sec.id); return { strands: count(sec.guides) }; }
  // Twists a section into a small coil under a clip. Clipped hair cannot be cut, wetted or coloured.
  function clip(section) {
    const sec = resolve(section); if (!sec) return { strands: 0, section: null, id: null }; const F = frameOf(sec), C = F.c.clone().addScaledVector(F.n, 0.017).addScaledVector(F.f, 0.012), a = F.w, b = F.f;
    for (const g of sec.guides) {
      const rt = V().fromArray(sim.root, g * 3), o = g * M, rr = Math.sqrt(rnd()) * 0.0065, ra = rnd() * 6.28, t0 = rt.distanceTo(C); S.tenT[g] = 0.85; sim.shape(g); let s = 0; const start = rt.clone().sub(C), th0 = Math.atan2(start.dot(b), start.dot(a)); let th = th0;
      for (let i = 0; i < M; i++) {
        if (i) s += sim.seg[o + i]; const e = smooth(0, t0 * 1.05, s), turns = Math.max(0, s - t0 * 0.8), rad = 0.0135 + 0.012 * Math.min(1, turns / 0.45); if (i) th += sim.seg[o + i] / rad * e;
        tmp.copy(C).addScaledVector(a, Math.cos(th) * rad + Math.cos(ra) * rr).addScaledVector(b, Math.sin(th) * rad * 0.8 + Math.sin(ra) * rr).addScaledVector(F.n, 0.006 * Math.sin(th * 0.5 + ra) + 0.010 * Math.min(1, turns / 0.4)); tmp2.copy(rt).lerp(C, Math.min(1, s / (t0 + 1e-6))).addScaledVector(F.n, 0.006 * Math.sin(Math.PI * Math.min(1, s / (t0 + 1e-6)))); tmp3.lerpVectors(tmp2, tmp, e).toArray(sim.h, (o + i) * 3);
      } sim.mode[g] = 2; sim.sect[g] = sec.id; sim.wake(g, 0.5);
    }
    setFlag(sec, 1); sec.state = 'clipped'; const pos = C.clone().addScaledVector(F.n, 0.026); if (clipMeshes) { sec.mesh ??= makeClip(); sec.mesh.matrixAutoUpdate = false; sec.local = new THREE.Matrix4().makeBasis(F.w.clone().addScaledVector(F.f, 0.5).normalize(), F.n.clone().cross(F.w.clone().addScaledVector(F.f, 0.5).normalize()).normalize(), F.n).setPosition(pos); scene.add(sec.mesh); }
    return { strands: count(sec.guides), section: sec.id, id: sec.id, position: toWorld(pos), normal: dirWorld(F.n), direction: dirWorld(F.w) };
  }
  const unclip = section => { const sec = S.sections.get(idOf(section)); if (!sec || sec.state !== 'clipped') return { strands: 0 }; const r = release(section); if (S.T.stand >= 0.9) for (const g of sec.guides) S.pull[g] = 0.8; return r; };
  // Fingertips on the scalp: the roots shift a few millimetres along with `move` (m, world), the lengths keep hanging. strength 0..1.
  function rub(position, move, radius = 0.06, strength = 0.6) {
    const d = tmp2.copy(move).transformDirection(S.headI).multiplyScalar(Math.min(0.006, move.length())), w0 = clamp(strength, 0, 1), set = near(toHead(position), radius, (g, i, j, w) => { const a = sim.a[i]; if (!i || a > 0.09 || sim.mode[g]) return; const f = w * w0 * smooth(0, 0.02, a) * (1 - smooth(0.04, 0.09, a)), k = j * 3, o = g * 3; for (let c = 0; c < 3; c++) { const m = (d.getComponent(c) + sim.nor[o + c] * 0.0007) * f; sim.p[k + c] += m; sim.q[k + c] += m; } });
    touch(set, 0.12); return { strands: count(set) };
  }

  // ---------- cutting ----------
  let pic = 1;   // counts the pictures; also goes up when something else moves the hair
  const bladeOf = b => { const A = toHead(b.a), B = toHead(b.b), N = dirHead(b.normal).normalize(), c = A.clone().add(B).multiplyScalar(0.5), u = B.clone().sub(A), hu = u.length() / 2; u.addScaledVector(N, -u.dot(N)).normalize(); return { c, u, n: N, v: V().crossVectors(N, u), hu, hv: b.reach ?? 0.03 }; };
  // Guides whose hair may touch the blade (widened by curl and strand spread). Within one picture nothing moves, so the box round each guide is kept for the next snip.
  const box6 = new Float32Array(G * 6), boxM = new Float32Array(G); let boxAt = 0;
  function boxes() {
    if (boxAt === pic) return; boxAt = pic; const P = sim.p; for (let g = 0; g < G; g++) { let x0 = 9, x1 = -9, y0 = 9, y1 = -9, z0 = 9, z1 = -9, m = 0, sl = 0; for (let i = 0, o = g * M, k = o * 3; i < M; i++, o++, k += 3) { const x = P[k], y = P[k + 1], z = P[k + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; if (sim.rad[o] > m) m = sim.rad[o]; if (sim.seg[o] > sl) sl = sim.seg[o]; } const j = g * 6; box6[j] = (x0 + x1) / 2; box6[j + 1] = (y0 + y1) / 2; box6[j + 2] = (z0 + z1) / 2; box6[j + 3] = (x1 - x0) / 2; box6[j + 4] = (y1 - y0) / 2; box6[j + 5] = (z1 - z0) / 2; boxM[g] = m + sl + 1e-4; }
  }
  function bladeGuides(R, spread = 0.014) {
    boxes(); const out = [], P = sim.p, c = R.c, n = R.n, u = R.u, v = R.v, off = (j, a, r) => Math.abs((box6[j] - c.x) * a.x + (box6[j + 1] - c.y) * a.y + (box6[j + 2] - c.z) * a.z) > box6[j + 3] * Math.abs(a.x) + box6[j + 4] * Math.abs(a.y) + box6[j + 5] * Math.abs(a.z) + r; for (let g = 0; g < G; g++) {
      if (sim.mode[g] === 2) continue; { const j = g * 6, r = spread + boxM[g]; if (off(j, n, r) || off(j, u, R.hu + r) || off(j, v, R.hv + r)) continue; }
      const L = Math.min(M, sim.live[g]); let d0 = 0, hit = false; for (let i = 0; i < L; i++) { const k = (g * M + i) * 3, x = P[k] - c.x, y = P[k + 1] - c.y, z = P[k + 2] - c.z, d = x * n.x + y * n.y + z * n.z, m = spread + sim.rad[g * M + i]; if (i && (Math.abs(d) < m || (d < 0) !== (d0 < 0))) { const sl = sim.seg[g * M + i]; if (Math.abs(x * u.x + y * u.y + z * u.z) < R.hu + m + sl && Math.abs(x * v.x + y * v.y + z * v.z) < R.hv + m + sl) { hit = true; break; } } d0 = d; } if (hit) out.push(g);
    } return out;
  }
  // One cut asks this for thousands of hairs, so what belongs to a guide is worked out once per cut: between which bounds each piece of it lies, seen from the blade.
  // A piece is drawn as a curve through four points, so the bounds are those of the four.
  const SEG = M - 1, gb = new Float64Array(G * SEG * 6), gR = new Float64Array(G), gT = new Float64Array(G), gL = new Float64Array(G), gSeen = new Uint32Array(G), c1 = new Float64Array(M * 3); let cutNo = 0, epoch = 0, spent = 0;
  const scissors = (ep = 0) => { cutNo++; epoch = ep; strands.hold(true); };
  function bounds(X, B, o) { for (let i = 0; i < SEG; i++, o += 6) for (let c = 0; c < 3; c++) { const j = i * 3 + c, a = X[i ? j - 3 : j], b = X[j], d = X[j + 3], e = X[i < M - 2 ? j + 6 : j + 3]; B[o + c * 2] = Math.min(a, b, d, e); B[o + c * 2 + 1] = Math.max(a, b, d, e); } }
  function seen(X, o, R) { const c = R.c, n = R.n, u = R.u, v = R.v; for (let i = 0; i < M; i++, o += 3) { const x = X[o] - c.x, y = X[o + 1] - c.y, z = X[o + 2] - c.z, k = i * 3; c1[k] = x * n.x + y * n.y + z * n.z; c1[k + 1] = x * u.x + y * u.y + z * u.z; c1[k + 2] = x * v.x + y * v.y + z * v.z; } }
  function seeGuide(g, R) { let rad = 0, tg = 0; for (let i = 1, o = g * M + 1; i < M; i++, o++) { rad = Math.max(rad, sim.rad[o]); tg = Math.max(tg, sim.tangle[o]); } gR[g] = rad; gT[g] = tg; gL[g] = 0; if (S.T.lie) { let m = 0; for (let i = 0, o = g * M * 4 + 2; i < M; i++, o += 4) if (sim.texA[o] > m) m = sim.texA[o]; gL[g] = S.T.lie * Math.floor(m) / 63 * 0.0056; } gSeen[g] = cutNo; seen(sim.p, g * M * 3, R); bounds(c1, gb, g * SEG * 6); }
  // How far a hair can lie from the blend of its guides: its own root, its curl, its frizz, and a push away from skin or cloth.
  const strays = (s, d, rad, tg, lie) => { const r2 = strands.s3[s * 4 + 2], r3 = strands.s3[s * 4 + 3], T = S.T; return d + rad + lie + (T.sway ?? 0) + T.lockR * Math.sqrt(r2) + 1.9 * (T.frizz * strands.frizzK * (0.3 + 1.7 * r2 * r2) + 0.013 * Math.min(1, tg)) + 0.016 * (1 - Math.exp(-r3 * sim.L * 8)); };
  // Can this hair pass the blade at all? It hangs between its three guides, so when those all pass by, there is no need to work it out. If not, then its own blend of the three decides.
  // `spent` counts roughly how long all of this takes, in microseconds on a quiet MacBook. Within one picture nothing hangs differently, so where a hair passes is remembered for the next snip (lkP).
  const lkAt = new Uint32Array(NMAX), lkP = new Float32Array(NMAX * 4), keepLook = (s, x, y, z, room) => { const k = s * 4; lkAt[s] = epoch; lkP[k] = x; lkP[k + 1] = y; lkP[k + 2] = z; lkP[k + 3] = room; };
  function mayCross(s, R) {
    const k = s * 4, cx = R.c.x, cy = R.c.y, cz = R.c.z, n = R.n, u = R.u, v = R.v; if (epoch && lkAt[s] === epoch) { const x = lkP[k] - cx, y = lkP[k + 1] - cy, z = lkP[k + 2] - cz, h = Math.abs(x * n.x + y * n.y + z * n.z), m = lkP[k + 3] + 3 * h; if (h < 0.006 && (Math.abs(x * u.x + y * u.y + z * u.z) > R.hu + m || Math.abs(x * v.x + y * v.y + z * v.z) > R.hv + m)) { spent += 0.03; return false; } } spent += 0.2;
    const a = strands.s0[k], b = strands.s0[k + 1], c = strands.s0[k + 2]; if (gSeen[a] !== cutNo) seeGuide(a, R); if (gSeen[b] !== cutNo) seeGuide(b, R); if (gSeen[c] !== cutNo) seeGuide(c, R);
    const P = sim.p, M3 = M * 3, x = strands.s2[k], y = strands.s2[k + 1], z = strands.s2[k + 2], far = o => (P[o] - x) ** 2 + (P[o + 1] - y) ** 2 + (P[o + 2] - z) ** 2, own = strays(s, 0.008, Math.max(gR[a], gR[b], gR[c]), gT[a], gL[a]), end = strands.s0[k + 3] * 1.11; let W = own + Math.sqrt(Math.max(far(a * M3), far(b * M3), far(c * M3))), hu = R.hu + W, hv = R.hv + W, from = -1, to = -1, df = -1, dl = -1, once = true;
    for (let i = 0, A = a * SEG * 6, B = b * SEG * 6, C = c * SEG * 6; i < SEG && sim.a[i] <= end; i++, A += 6, B += 6, C += 6) {
      if ((gb[A] > W && gb[B] > W && gb[C] > W) || (gb[A + 1] < -W && gb[B + 1] < -W && gb[C + 1] < -W)) continue; if (df < 0) df = i; else if (dl !== i - 1) once = false; dl = i; if ((gb[A + 2] > hu && gb[B + 2] > hu && gb[C + 2] > hu) || (gb[A + 3] < -hu && gb[B + 3] < -hu && gb[C + 3] < -hu)) continue; if ((gb[A + 4] > hv && gb[B + 4] > hv && gb[C + 4] > hv) || (gb[A + 5] < -hv && gb[B + 5] < -hv && gb[C + 5] < -hv)) continue; if (from < 0) from = i; to = i;
    } if (from < 0) return false; spent += 0.6;
    strands.mix(s); const w = strands.e.w, A = a * M3, B = b * M3, C = c * M3, dx = P[A] * w[0] + P[B] * w[1] + P[C] * w[2] - x, dy = P[A + 1] * w[0] + P[B + 1] * w[1] + P[C + 1] * w[2] - y, dz = P[A + 2] * w[0] + P[B + 2] * w[1] + P[C + 2] * w[2] - z, D = Math.sqrt(dx * dx + dy * dy + dz * dz); W = own + D; if (!near4(Math.max(0, df - 1), Math.min(M - 1, dl + 2), from, to, R, W)) return false;
    // Still possible. Look once where it really hangs near the blade, and which way it runs: that tells within a few millimetres where it passes. Hair that lies flat along the blade or bends there is worked out in full.
    from = near4.a; to = near4.b; let i = from, m = 1e9; const sg = c1[from * 3 + 3] < c1[from * 3]; for (let j = df, q = df * 3; j <= dl; j++, q += 3) { const p = c1[q], r = c1[q + 3]; if ((r < p) !== sg) { if (j >= from && j <= to) return true; once = false; } if (j < from || j > to) continue; const d = (p < 0) !== (r < 0) ? 0 : Math.min(Math.abs(p), Math.abs(r)); if (d < m) { m = d; i = j; } }
    const q = i * 3, L0 = sim.a[i + 1] - sim.a[i], dd = c1[q + 3] - c1[q], du = c1[q + 4] - c1[q + 1], dw = c1[q + 5] - c1[q + 2], len = Math.sqrt(dd * dd + du * du + dw * dw); if (Math.abs(dd) < 0.45 * len) return true;
    let turn = 0; for (let j = Math.max(0, from - 1); j <= Math.min(SEG - 1, to + 1); j++) { const f = j * 3; if (j < df - 1 || j > dl + 1) continue; const x = c1[f + 3] - c1[f], y = c1[f + 4] - c1[f + 1], z = c1[f + 5] - c1[f + 2], l = Math.sqrt(x * x + y * y + z * z) + 1e-9; turn = Math.max(turn, 1 - (x * dd + y * du + z * dw) / (l * len)); } turn = Math.sqrt(2 * turn);
    const o = strands.o, e = strands.e, t = clamp(c1[q] / (c1[q] - c1[q + 3]), 0, 1); e.k[0] = e.k[1] = e.k[2] = e.k[3] = 1; strands.frame(); strands.at(sim.a[i] + L0 * t); const x1 = o[0] - cx, y1 = o[1] - cy, z1 = o[2] - cz, d1 = x1 * n.x + y1 * n.y + z1 * n.z, k1 = -d1 / dd, gap = Math.abs(k1) * len, r2 = strands.s3[k + 2], T = S.T, U = x1 * u.x + y1 * u.y + z1 * u.z + du * k1, Vv = x1 * v.x + y1 * v.y + z1 * v.z + dw * k1;
    const curl = Math.max(gR[a], gR[b], gR[c]) + gL[a] + (T.sway ?? 0) + T.lockR * Math.sqrt(r2) + 1.9 * (T.frizz * strands.frizzK * (0.3 + 1.7 * r2 * r2) + 0.013 * Math.min(1, gT[a])), room = (0.004 + 0.35 * gap + 0.4 * curl + turn * (own - 0.008 + D)) * (S.tight ?? 1);
    if (epoch && once && gap < 0.03) keepLook(s, cx + u.x * U + v.x * Vv, cy + u.y * U + v.y * Vv, cz + u.z * U + v.z * Vv, room); return Math.abs(U) < R.hu + room && Math.abs(Vv) < R.hv + room;
  }
  // Does the blended line come within W of the blade, somewhere in pieces `from` to `to`? The first and last such piece stay behind in near4.a and near4.b.
  function near4(i0, i1, from, to, R, W) {
    const Q = strands.Q, c = R.c, n = R.n, u = R.u, v = R.v, hu = R.hu + W, hv = R.hv + W; strands.blend(i0, i1); for (let i = i0, k = i0 * 3; i <= i1; i++, k += 3) { const x = Q[k] - c.x, y = Q[k + 1] - c.y, z = Q[k + 2] - c.z; c1[k] = x * n.x + y * n.y + z * n.z; c1[k + 1] = x * u.x + y * u.y + z * u.z; c1[k + 2] = x * v.x + y * v.y + z * v.z; }
    let a = -1, b = -1; for (let i = from; i <= to; i++) { const j = i * 3, p = i ? j - 3 : j, q = j + 3, r = i < M - 2 ? j + 6 : q; let m = W; if ((c1[j] > m && c1[q] > m && c1[p] > m && c1[r] > m) || (c1[j] < -m && c1[q] < -m && c1[p] < -m && c1[r] < -m)) continue; m = hu; if ((c1[j + 1] > m && c1[q + 1] > m && c1[p + 1] > m && c1[r + 1] > m) || (c1[j + 1] < -m && c1[q + 1] < -m && c1[p + 1] < -m && c1[r + 1] < -m)) continue; m = hv; if ((c1[j + 2] > m && c1[q + 2] > m && c1[p + 2] > m && c1[r + 2] > m) || (c1[j + 2] < -m && c1[q + 2] < -m && c1[p + 2] < -m && c1[r + 2] < -m)) continue; if (a < 0) a = i; b = i; }
    near4.a = a; near4.b = b; return a >= 0;
  }
  // First place where the prepared strand passes the blade rectangle, exact to a hundredth of a millimetre; -1 if none.
  const cd = new Float64Array(M);
  function crossing(R) {
    // First roughly, along the blended guides. `wide` is the farthest this hair can lie from them; only that close to the blade is the real line worked out.
    const e = strands.e, o = strands.o, P = S.T.P, cx = R.c.x, cy = R.c.y, cz = R.c.z, nx = R.n.x, ny = R.n.y, nz = R.n.z, ux = R.u.x, uy = R.u.y, uz = R.u.z, vx = R.v.x, vy = R.v.y, vz = R.v.z, side = () => (o[0] - cx) * nx + (o[1] - cy) * ny + (o[2] - cz) * nz; let rad = 0, tg = 0, lie = 0; const ga = e.id[0] * M, gb = e.id[1] * M, gc = e.id[2] * M; for (let i = 1; i < M; i++) { rad = Math.max(rad, sim.rad[ga + i], sim.rad[gb + i], sim.rad[gc + i]); tg = Math.max(tg, sim.tangle[ga + i]); if (S.T.lie) lie = Math.max(lie, Math.floor(sim.texA[(ga + i) * 4 + 2])); } lie *= (S.T.lie ?? 0) / 63 * 0.0056;
    const e4 = e.s * 4, r2 = strands.s3[e4 + 2], r3 = strands.s3[e4 + 3], wide = Math.min(0.034, 2 * (lie + Math.abs(e.d[0]) + Math.hypot(e.d[1], e.d[2]) + rad + (S.T.sway ?? 0) + S.T.lockR * Math.sqrt(r2) + 1.9 * (S.T.frizz * strands.frizzK * (0.3 + 1.7 * r2 * r2) + 0.013 * Math.min(1, tg)) + 0.016 * (1 - Math.exp(-r3 * sim.L * 8))) + 0.003);
    { let q = 0; while (q < SEG - 1 && sim.a[q + 1] <= e.cut * 1.11) q++; if (!near4(0, M - 1, 0, q, R, strays(e.s, Math.sqrt(e.d[0] ** 2 + e.d[1] ** 2 + e.d[2] ** 2), rad, tg, lie) + 0.008)) return -1; } const from = near4.a, to = near4.b + 1; for (let i = 0; i < M; i++) cd[i] = c1[i * 3];
    const rough = a => { const x = (M - 1) * Math.pow(Math.min(1, a / sim.L), 1 / 1.35), i = Math.min(M - 2, x | 0); return cd[i] + (cd[i + 1] - cd[i]) * (x - i); }, dist = a => { const r = rough(a); if (Math.abs(r) > wide) return r; strands.at(a); return side(); };
    // Only between the first and the last guide point near the blade can the hair pass it: start just before, stop just after.
    let j0 = 0, j1 = P - 1; { const T = S.T.pow, cut = e.cut, k = e.k, lo = sim.a[from] / Math.max(1, k[0], k[1], k[2], k[3]), hi = to < M - 1 ? sim.a[to] / Math.min(1, k[0], k[1], k[2], k[3]) : Infinity; if (lo >= cut) return -1; if (lo > 0) j0 = Math.max(0, Math.floor((P - 1) * Math.pow(lo / cut, 1 / T)) - 1); if (hi < cut) j1 = Math.min(P - 1, Math.ceil((P - 1) * Math.pow(hi / cut, 1 / T)) + 1); }
    const far = a => { const r = rough(a); if (Math.abs(r) > wide) return 1e9; const x = o[0] - cx, y = o[1] - cy, z = o[2] - cz; return Math.max(Math.abs(x * ux + y * uy + z * uz) - R.hu, Math.abs(x * vx + y * vy + z * vz) - R.hv); };
    let a0 = j0 ? strands.sampleA(j0) : 0, d0 = dist(a0);
    for (let j = j0 + 1; j <= j1; j++) {
      const a1 = strands.sampleA(j), d1 = dist(a1); if ((d0 < 0) !== (d1 < 0) && !(far(a1) < 1e8 && far(a1) > 1.2 * (a1 - a0) + 0.002)) {
        let lo = a0, hi = a1, dl = d0, dh = d1, m = lo, last = 0; for (let k = 0; k < 24 && hi - lo > 2e-6; k++) { m = k < 14 ? lo + (hi - lo) * clamp(dl / (dl - dh), 0.02, 0.98) : (lo + hi) / 2; strands.at(m); const d = side(); if (Math.abs(d) < 5e-5) break; if ((d < 0) === (d0 < 0)) { lo = m; dl = d; if (last === 1) dh /= 2; last = 1; } else { hi = m; dh = d; if (last === 2) dl /= 2; last = 2; } }
        if (m === a0) strands.at(m); const x = o[0] - cx, y = o[1] - cy, z = o[2] - cz; if (Math.abs(x * ux + y * uy + z * uz) <= R.hu && Math.abs(x * vx + y * vy + z * vz) <= R.hv) return m;
      } a0 = a1; d0 = d1;
    } return -1;
  }
  // The frizz near a tip depends on where the tip is, so the end of a freshly cut hair is walked back onto the blade.
  function onBlade(R, a, old) {
    const e = strands.e, o = strands.o, f = x => { e.cut = x; strands.at(x); return (o[0] - R.c.x) * R.n.x + (o[1] - R.c.y) * R.n.y + (o[2] - R.c.z) * R.n.z; }, d0 = f(a); if (Math.abs(d0) < 2e-4) { e.cut = old; return a; }
    { let x0 = a, y0 = d0, x1 = Math.max(0.001, a - 0.0004), y1 = f(x1); for (let n = 0; n < 6; n++) { if (Math.abs(y1) < 6e-5) { e.cut = old; return x1; } const x = x1 - y1 * (x1 - x0) / (y1 - y0 || 1e-9); if (!(Math.abs(x - a) < 0.008) || x < 0.001 || x > old) break; x0 = x1; y0 = y1; x1 = x; y1 = f(x); } }
    let best = a, bd = Math.abs(d0); for (let n = 1; n <= 24; n++) { const x = a + (n & 1 ? 1 : -1) * Math.ceil(n / 2) * 0.0005; if (x < 0.001 || x > old) continue; const d = f(x); if (Math.abs(d) < bd) { bd = Math.abs(d); best = x; } if (bd < 2e-4) break; }
    let h = 0.00025; for (let n = 0; n < 8 && bd > 2e-5; n++, h /= 2) for (const x of [best - h, best + h]) { if (x < 0.001 || x > old) continue; const d = Math.abs(f(x)); if (d < bd) { bd = d; best = x; } } e.cut = old; return best;
  }
  // What falls: eight points of the hair between the blade and its old end. A curl has too many turns for that: then it is the line it winds around, how wide it winds (r) and how many turns (turn, in radians).
  function pieceOf(s, a0, a1) {
    const pts = new Float32Array(24), g = strands.s0[s * 4], j0 = g * M + clamp(Math.floor(sim.uOf((a0 + a1) / 2)), 1, M - 2), r = sim.rad[j0], w = Math.abs(sim.phi[j0 + 1] - sim.phi[j0]) / (sim.a[j0 - g * M + 1] - sim.a[j0 - g * M]), curl = r > 0.0009 && r * w > 0.25, Q = strands.Q, h = strands.rand;
    for (let j = 0; j < 8; j++) { const a = lerp(a0, a1, j / 7); if (curl) { const x = Math.min(M - 1.001, sim.uOf(a)), i = x | 0, f = x - i, k = i * 3; tmp.set(lerp(Q[k], Q[k + 3], f) + (h[s * 6 + 2] - 0.5) * 0.003, lerp(Q[k + 1], Q[k + 4], f), lerp(Q[k + 2], Q[k + 5], f) + (h[s * 6 + 3] - 0.5) * 0.003); } else { const o = strands.at(a); tmp.set(o[0], o[1], o[2]); } tmp.applyMatrix4(S.headM).toArray(pts, j * 3); }
    const i = pigment.seg(s, clamp(Math.floor((a0 + a1) / 2 / sim.L * K), 0, K - 1)) * 4; return { pts, col: [pigment.col[i], pigment.col[i + 1], pigment.col[i + 2]], w: 1, r: curl ? r : 0, turn: curl ? w * (a1 - a0) : 0 };
  }
  // Shortening in three parts: open a bill, cut hairs, close the bill (what comes off falls, and the guides hear how long they are now). The one place where hair gets shorter.
  const MANY = TEL ? 22 : 34;   // pieces of one lock that are shown falling; on a phone fewer hairs are drawn, so fewer fall, each a little wider
  const bill = (part = 1) => ({ num: 0, sum: 0, mx: 0, part, changed: new Set(), groups: new Map() });   // part: how many hairs each counted one stands for
  function snipOff(t, g, s, old, a, keep, had) {   // keep: share of the cut pieces that is shown falling, 0 for none; had: how many of each lock already fell in this snip, when it takes several pictures
    const off = old - a; t.num++; t.sum += off; t.mx = Math.max(t.mx, off); t.changed.add(g); const L = sim.leader[g]; if (!t.groups.has(L)) t.groups.set(L, { n: 0, list: [] }); const q = t.groups.get(L); q.n++; if (strands.e.s !== s) strands.prep(s); if (off > (S.dust ? 0.0008 : 0.003) && keep && !fell[s] && (keep < 1 ? rnd() < keep : (had ? had.get(L) ?? 0 : q.list.length) < MANY ? true : rnd() < 0.15 * MANY / 34)) { q.list.push(pieceOf(s, a, S.dust ? Math.min(old, a + S.dust * (0.5 + rnd())) : old)); had?.set(L, (had.get(L) ?? 0) + 1); spent += 4; } strands.s0[s * 4 + 3] = Math.max(0.0008, a); if (strands.s2[s * 4 + 3] < 10) strands.s2[s * 4 + 3] += 10;
  }
  function settleBill(t, keep = 1, jolt = true, near = null) {   // near: for guides that still wait, about where they end from now on
    if (!t.changed.size) return { strands: 0, cm: 0, totalCm: 0, maxCm: 0, locks: 0 }; let locks = 0; for (const q of t.groups.values()) { if (!q.list.length) continue; const n = q.n * t.part, w = keep < 1 ? 1 : clamp(n / q.list.length, 1, TEL ? 3.9 : 3.5); for (const p of q.list) p.w = w; if (fallen.spawn(q.list, n) >= 0) locks++; }
    const mark = new Uint8Array(G), all = new Set(); for (const g of t.changed) { mark[g] = 1; for (let e = strands.start[g]; e < strands.start[g + 1]; e++) { const k = strands.list[e] * 4; mark[strands.s0[k + 1]] = 1; mark[strands.s0[k + 2]] = 1; } } for (let g = 0; g < G; g++) if (mark[g]) all.add(g); strands.recount(all); touch(all, 0); if (jolt) for (const g of t.changed) if (!sim.mode[g]) { const e = near && near[g] >= 0 ? Math.min(sim.live[g] - 4, Math.ceil(sim.uOf(near[g])) - 1) : sim.live[g] - 4; sim.q[(g * M + Math.max(2, e)) * 3 + 1] -= 0.0012; } uploadS(false); return { strands: t.num, cm: t.sum / Math.max(1, t.num) * 100, totalCm: t.sum * 100, maxCm: t.mx * 100, locks };
  }
  function shorten(guides, lengthFor, keep = 1) {
    const t = bill(); strands.e.s = -1; strands.hold(true); for (const g of guides) for (let e = strands.start[g]; e < strands.start[g + 1]; e++) { const s = strands.list[e]; if (strands.flag[s]) continue; const old = strands.s0[s * 4 + 3], a = lengthFor(s, old, g); if (a < 0 || a >= old - 2e-5) continue; snipOff(t, g, s, old, a, keep); } strands.hold(false); return settleBill(t, keep);
  }
  const fray = (a, rag) => rag && a >= 0 ? Math.max(0.004, a - rnd() * rnd() * rag) : a;   // ragged: ends up to `rag` shorter, each its own bit
  const passes = (s, R, old) => { if (!mayCross(s, R)) return -1; spent += 2.2; strands.prep(s); const a = crossing(R); return a > 0 ? onBlade(R, a, old) : a; };

  // ---------- a cut in several pictures ----------
  // To work out exactly where thousands of hairs pass the blade takes longer than one picture lasts. So a fixed amount is done per picture and the rest waits in `queue`, with a copy of how the hair hung
  // at that moment. Until its turn comes a hair is shown cut where its guides pass the blade. What comes out in the end is the same, hair by hair, as when all is done at once (finish()).
  // Every hair is worked out once per stroke. Where its guides pass the blade says within a centimetre where the hair does, so a snip only takes the hairs that hang there (`sure`: this cutting plane has
  // them already) and not all hair of every guide that comes near. What a phone never draws gets the length that its guides say. `pace`: milliseconds per unit of `spent` on this machine.
  const BUDGET = TEL ? 4 : 5, queue = [], sure = new Uint32Array(NMAX), flat = { n: V(), d: 0, id: 1 }, gE = new Float32Array(G); let pace = TEL ? 0.004 : 0.002, open = null, openAt = 0, busyPic = false; const spare = [], exact = new Float32Array(NMAX), waits = new Uint16Array(NMAX), HUNG = ['p', 'n1', 'texA', 'texN', 'phi', 'rad', 'tangle'], gA = new Float32Array(G), gP = new Float32Array(G), fell = new Uint8Array(NMAX); let cuts = 0; strands.waits = waits; strands.exact = exact;
  // The game trims a few ends by itself and then puts the clippings back as they were: what still waits from that trim must not fall later on either.
  fallen.saved = () => cuts; fallen.loaded = no => { for (const q of queue) if (q.no > no) q.quiet = true; };
  const share = () => (TEL ? strands.count / hr.cap : 1);
  function freeze() {                                     // how everything hangs now
    const f = spare.pop() || { sim: Object.fromEntries(HUNG.map(k => [k, new Float32Array(sim[k].length)])) }; for (const k of HUNG) f.sim[k].set(sim[k]); f.shell = { C: shell.C.slice(), N: shell.N.slice(), stay: shell.stay ? shell.stay.slice() : null, shift: shell.shift }; f.headM = S.headM.clone(); return f;
  }
  const hang = f => { for (const k of HUNG) { const o = sim[k]; sim[k] = f.sim[k]; f.sim[k] = o; } for (const k in f.shell) { const o = shell[k]; shell[k] = f.shell[k]; f.shell[k] = o; } const m = S.headM; S.headM = f.headM; f.headM = m; };   // back in time; once more, and it is now again
  function work(limit) {
    if (!queue.length || spent >= limit) return; const t = open ?? bill(share()); strands.e.s = -1;
    while (queue.length && spent < limit) {
      const q = queue[0], R = q.R; if (q.hung) hang(q.hung); scissors(q.pic);
      for (; q.at < q.n && spent < limit; q.at++) {
        const w = q.list[q.at], s = w < 0 ? ~w : w, k = s * 4 + 3, g = strands.s0[s * 4], shown = strands.s0[k], old = exact[s]; waits[s]--; strands.s0[k] = old; const a = fray(passes(s, w < 0 ? q.wide : R, old), q.rag); if (a >= 0 && a < old - 2e-5) { snipOff(t, g, s, old, a, q.quiet ? 0 : 1, q.had); lkAt[s] = 0; sure[s] = q.id; } else if (w < 0 && sure[s] === q.id) sure[s] = 0;
        const now = exact[s] = strands.s0[k], see = waits[s] ? Math.min(now, shown) : now; if (see !== shown || now !== old) t.changed.add(g); strands.s0[k] = see; if (!waits[s]) fell[s] = 0;
      }
      strands.hold(false); if (q.hung) hang(q.hung); if (q.at >= q.n) { queue.shift(); if (q.hung && !queue.some(o => o.hung === q.hung)) spare.push(q.hung); }
    } epoch = 0; if (TEL && queue.length && ++openAt < 3) { open = t; return; }   // each bill makes the card work out all points and light again: on a phone every third picture will do
    open = null; openAt = 0; if (t.changed.size) settleBill(t, 1, false);
  }
  function finish() { if (queue.length) work(Infinity); flat.id++; pic++; spent = 0; }
  function forget() { queue.length = 0; open = null; openAt = 0; flat.id++; waits.fill(0); fell.fill(0); pic++; }   // other hair altogether
  // Before anything moves: this picture's share of the work, and a copy of how it hangs now for what is left of it.
  function beforeMove() { if (queue.length) { const u = spent, t0 = performance.now(), most = clamp(BUDGET / pace, 500, 9000); if (!busyPic) work(Math.max(most, u + most * 0.4)); busyPic = true; const d = spent - u; if (d > 200) pace += (clamp((performance.now() - t0) / d, 2e-4, 0.03) - pace) * 0.2; let f = null; for (const q of queue) if (!q.hung) q.hung = (f ??= freeze()); } pic++; }
  // Where each guide passes the blade, for hairs that have to wait. The place counts, not only the height: beside the blade nothing is cut.
  // gA: how far along the guide, gP: how far to the side of the middle of the blade, gE: how far one of its hairs can be from there.
  function guess(g, R) { const c = R.c, n = R.n, P = sim.p; gA[g] = -1; let d0 = 0; for (let i = 0; i < sim.live[g]; i++) { const k = (g * M + i) * 3, x = P[k] - c.x, y = P[k + 1] - c.y, z = P[k + 2] - c.z, d = x * n.x + y * n.y + z * n.z; if (i && (d < 0) !== (d0 < 0)) { const t = d0 / (d0 - d), X = x - (P[k] - P[k - 3]) * (1 - t), Y = y - (P[k + 1] - P[k - 2]) * (1 - t), Z = z - (P[k + 2] - P[k - 1]) * (1 - t); if (Math.abs(X * R.v.x + Y * R.v.y + Z * R.v.z) < R.hv) { gA[g] = sim.a[i - 1] + (sim.a[i] - sim.a[i - 1]) * t; gP[g] = X * R.u.x + Y * R.u.y + Z * R.u.z; gE[g] = 0.008 + 1.3 * Math.max(sim.rad[g * M + i], sim.rad[g * M + i - 1]) + 0.013 * Math.min(1, sim.tangle[g * M + i]); return; } } d0 = d; } }
  function cut(blade, opt = {}) {
    const R = bladeOf(blade), sec = opt.section != null ? idOf(opt.section) : null, rag = blade.ragged ?? opt.ragged ?? 0; S.preview = 0; if (sec != null) finish(); if (sec != null && opt.even) {   // short hair between the fingers: every hair gets its length from its own root, however the lock is held
      scissors(); return shorten(S.sections.get(sec)?.guides ?? [], (s, old) => { const x = (strands.root[s * 3] - R.c.x) * R.u.x + (strands.root[s * 3 + 1] - R.c.y) * R.u.y + (strands.root[s * 3 + 2] - R.c.z) * R.u.z; if ((x < -R.hu && !opt.lo) || (x > R.hu && !opt.hi)) return -1; const a = opt.even * (0.965 + 0.055 * strands.rand[s * 6 + 3]); return a < old - 1e-3 ? a : -1; }); }
    let gs = bladeGuides(R); if (sec != null) gs = gs.filter(g => sim.sect[g] === sec);
    if (sec != null || opt.now) { if (opt.now) finish(); scissors(); return shorten(gs, (s, old) => fray(passes(s, R, old), rag)); }
    { const d = R.c.dot(R.n); if (!(flat.n.dot(R.n) > 0.9995 && Math.abs(flat.d - d) < 0.002)) flat.id++; flat.n.copy(R.n); flat.d = d; }
    gs = gs.sort((a, b) => sim.leader[a] - sim.leader[b] || a - b);   // lock by lock, so that a lock falls as one
    const t = bill(share()), id = flat.id, drawn = TEL ? hr.cap : NMAX, list = []; let E = 0; gA.fill(-2); strands.e.s = -1; strands.hold(true);
    for (const g of gs) { guess(g, R); for (let e = strands.start[g]; e < strands.start[g + 1]; e++) {
      const s = strands.list[e]; if (strands.flag[s] || sure[s] === id) continue; const k = s * 4, old = strands.s0[k + 3], b = strands.s0[k + 1], c = strands.s0[k + 2]; if (gA[b] === -2) guess(b, R); if (gA[c] === -2) guess(c, R);
      const A = gA[g], B = gA[b], C = gA[c]; if (A < 0 && B < 0 && C < 0) continue; let a = -1, here = false;
      if (A < 0) { if (s >= drawn || Math.min(B < 0 ? 9 : Math.abs(gP[b]) - gE[b], C < 0 ? 9 : Math.abs(gP[c]) - gE[c]) > R.hu) continue; }   // only its neighbours pass the blade: look
      else {
        const wa = strands.s1[k] + 1e-3, wb = B >= 0 ? strands.s1[k + 1] : 0, wc = C >= 0 ? Math.max(0, 1 - strands.s1[k] - strands.s1[k + 1]) : 0, m = 1 / (wa + wb + wc), off = Math.abs((gP[g] * wa + gP[b] * wb + gP[c] * wc) * m), x = gE[g]; a = (A * wa + B * wb + C * wc) * m;
        if (off > R.hu + x || a > old + x) continue; here = off <= R.hu && a <= old - 0.002; if (x > E) E = x;
      }
      if (s >= drawn) { if (!here) continue; a = fray(a, rag); sure[s] = id; if (strands.s2[k + 3] < 10) strands.s2[k + 3] += 10; }
      else { if (!waits[s]) exact[s] = old; waits[s]++; list.push(here ? ~s : s); if (!here) continue; sure[s] = id;
        // of every lock a few hairs fall at once, so that what is cut off never just vanishes; the others follow with their exact length
        if (old - a > 0.003 && !fell[s]) { const L = sim.leader[g]; let q = t.groups.get(L); if (!q) t.groups.set(L, q = { n: 0, list: [] }); if (q.list.length < (spent < 3000 ? 6 : 2)) { strands.prep(s); q.list.push(pieceOf(s, a, old)); q.n += 2; fell[s] = 1; spent += 7; } } }
      strands.s0[k + 3] = Math.max(0.0008, a); t.changed.add(g); t.num++; t.sum += old - a; t.mx = Math.max(t.mx, old - a);
    } } strands.hold(false); spent += 300 + 0.02 * list.length; if (!list.length) return settleBill(t, 1, true, gA);
    const q = { R, wide: { ...R, hu: R.hu + E, hv: R.hv + E }, rag, list, n: list.length, at: 0, pic, hung: null, no: ++cuts, quiet: false, id, had: new Map([...t.groups].map(([L, q]) => [L, q.list.length])) };
    if (t.num || queue.length) { queue.push(q); return settleBill(t, 1, true, gA); }
    // nothing that would clearly come off, only ends that lie on the blade: look at once, so that the answer is right
    strands.e.s = -1; scissors(); for (const w of list) { const s = w < 0 ? ~w : w, old = exact[s]; waits[s]--; const a = fray(passes(s, R, old), rag); if (a >= 0 && a < old - 2e-5) { snipOff(t, strands.s0[s * 4], s, old, a, 1); sure[s] = id; } } strands.hold(false); return settleBill(t);
  }
  // Thinning shears take weight out of the lengths. A stroke calls this every couple of centimetres, so every call takes a little: with 30 % one stroke
  // shortens about a fifth of the lock. Each hair goes once at most, in the lower two thirds of its length, and six out of ten always stay as they are.
  const THINMOST = 0.4;
  function thin(blade, fraction = 0.3) {
    const R = bladeOf(blade), gs = bladeGuides(R), done = strands.thin, f = 0.45 * clamp(fraction, 0, 1), odds = new Float32Array(G);
    for (const g of gs) { let n = 0, t = 0; for (let e = strands.start[g]; e < strands.start[g + 1]; e++) { n++; t += done[strands.list[e]]; } const have = n ? t / n : 1; odds[g] = f * Math.max(0, THINMOST - have) / (1 - Math.min(0.99, have)); }
    scissors(); return shorten(gs, (s, old, g) => { if (done[s] || rnd() > odds[g] || !mayCross(s, R)) return -1; strands.prep(s); const c = crossing(R), a = c - 0.025 * rnd(); if (c < 0 || a < Math.max(0.35 * old, Math.min(0.09, 0.7 * old))) return -1; done[s] = 1; return a; }, 0.3);
  }
  // Clippers: 4.6 cm wide head moving along `direction` over the skin; everything under it ends guardLength from the scalp. What is left stands in the map of kort.js, half a millimetre fine,
  // and the drawn strands follow that map. way: 'overloop' blends the border between two lengths instead, 'lijn' trims a clean edge along her own hairline.
  function clipper(position, direction, guardLength = 0.006, way = 'scheren') {
    const did = (n, r) => { if (n && !r.strands) r.strands = 1; return r; };   // also when only the finest hairs got shorter there is something to undo
    const p = toHead(position), dv = dirHead(direction), e = head.sample(p.x, p.y, p.z), N = V(head.gx, head.gy, head.gz); if (!(Math.abs(e) < 0.12)) return { strands: 0, cm: 0, totalCm: 0, maxCm: 0, locks: 0 }; p.addScaledVector(N, -e); dv.addScaledVector(N, -dv.dot(N)); if (dv.lengthSq() < 1e-6) dv.set(0, 1, 0).addScaledVector(N, -N.y); dv.normalize(); const W = V().crossVectors(dv, N);
    if (way === 'overloop') { return did(kort.blend(p, dv, W, N), kortCut(p, 0.034, 0.008, { dv, W, guard: 0.004, part: 0.34 })); } if (way === 'lijn') { if (e > 0.022) return { strands: 0, cm: 0, totalCm: 0, maxCm: 0, locks: 0 }; return did(kort.line(p), kortCut(p, 0.022, 0.006)); }   // the trimmer lies on the skin: round a full afro, far from it, it only shapes
    const mm = guardLength * 1000, n = kort.clip(p, dv, W, N, mm); return did(n, kortCut(p, 0.044, clamp(mm / 1000 * 1.5, 0.006, 0.02), { dv, W, guard: Math.max(guardLength, 0.003) }));
  }
  // The drawn strands within R of p take over what the map says at their root. dust: the clippings that fall are no longer than about this (m).
  // over: hair of a short cut that hangs into the blade from above ends there too (part: only this share of it, for a soft edge); long hair, and hair that comes from much higher up, is held aside: it has to be clipped up or combed away first.
  const want = new Float32Array(NMAX);
  function kortCut(p, R, dust = 0.008, over = null) {
    const r = strands.root, h = strands.rand, set = new Set(), in_ = [], R2 = R * R; want.fill(-1); S.under = 0;
    for (let s = 0; s < strands.count; s++) { const k = s * 3, x = r[k] - p.x, y = r[k + 1] - p.y, z = r[k + 2] - p.z; if (x * x + y * y + z * z > R2) continue; const L = kort.at(r[k], r[k + 1], r[k + 2]); if (L >= OPEN) continue; want[s] = (L * (0.96 + 0.08 * h[s * 6 + 1])) / 1000 + kort.deep; in_.push(s); set.add(strands.s0[s * 4]); }
    const own = new Float32Array(over ? G : 0), P = sim.p; if (over) for (let g = 0; g < G; g++) { if (sim.mode[g] === 2) continue; for (let i = 1; i < sim.live[g]; i++) { const q = (g * M + i) * 3, x = P[q] - p.x, y = P[q + 1] - p.y, z = P[q + 2] - p.z; if (x * x + y * y + z * z > 0.0036) continue; const mg = 0.007 + sim.rad[g * M + i] + sim.seg[g * M + i] * 0.6; if (Math.abs(x * over.W.x + y * over.W.y + z * over.W.z) < 0.023 + mg && Math.abs(x * over.dv.x + y * over.dv.y + z * over.dv.z) < 0.012 + mg && head.dist(P[q], P[q + 1], P[q + 2]) > over.guard) { const e = g * M * 3; own[g] = Math.min(sim.a[i], Math.hypot(P[q] - P[e], P[q + 1] - P[e + 1], P[q + 2] - P[e + 2]) * 1.05); if (sim.liveLen[g] >= 0.12) { if (own[g] > 0.03) S.under++; } else if (own[g] > 0.004) set.add(g); break; } } }
    scissors(); S.dust = dust; const res = shorten(set, (s, old) => {
      if (want[s] >= 0) return want[s]; const a = over ? own[strands.s0[s * 4]] : 0; if (!a || old > 0.12 || old < 0.012 || h[s * 6 + 3] < smooth(0.024, 0.046, a)) return -1; if (over.part && rnd() > over.part) return -1; const lo = Math.max(0.010, a) + (over.part ? 0.012 : 0.007) * h[s * 6 + 4]; return old - lo < 0.003 ? -1 : over.part ? lerp(old, lo, 0.45) : lo;
    }); S.dust = 0; if (in_.length) { for (const s of in_) thinOut(s, (want[s] - kort.deep) * 1000); uploadS(false); } return res;
  }
  // Below a centimetre the dense short hairs of stoppels.js take the place of a drawn strand, one by one.
  function thinOut(s, L) { const k = s * 4 + 3, h = strands.rand[s * 6 + 4]; if (L < OPEN) strands.s2[k] = 10 + S.first.w[s] * clamp((L - (8 + 7 * h)) / 1.5, 0, 1); }
  // ---------- a short haircut ----------
  // Short hair lies along the head, so an outline does not tell how short it gets. Here every root has a length that may stay: `top` (metres) on the crown, softly shorter towards the ears and the nape.
  // What a stroke takes (crop) and what still counts as left (cropLeft) come from the same sum, so nothing is ever asked that a stroke cannot do. plan: { side, nape } as a share of the top; edge: the clippers' neat rim.
  let cropY = null; const cropSpan = () => { if (cropY && cropY.G === G && cropY.r === sim.root[1]) return cropY; let lo = 9, hi = -9; for (let g = 0; g < G; g++) { const y = sim.root[g * 3 + 1]; lo = Math.min(lo, y); hi = Math.max(hi, y); } return (cropY = { G, r: sim.root[1], lo, hi }); };
  function cropShare(y, top, plan) { const { lo, hi } = cropSpan(), t = (y - lo) / (hi - lo), f = t < 0.35 ? lerp(plan.nape, plan.side, smooth(0, 0.35, t)) : lerp(plan.side, 1, smooth(0.35, 0.78, t)); return lerp(f, 1, 0.55 * clamp((top - 0.02) / 0.03, 0, 1)); }
  const cropStay = (s, top, plan) => top * cropShare(strands.root[s * 3 + 1], top, plan) * (0.96 + 0.08 * strands.rand[s * 6 + 1]);
  function crop(position, radius, top, plan, edge = 0) {
    const p = toHead(position), P = sim.p, r2 = radius * radius, set = []; for (let g = 0; g < G; g++) { if (sim.mode[g] === 2) continue; for (let i = 0; i < sim.live[g]; i++) { const k = (g * M + i) * 3; if ((P[k] - p.x) ** 2 + (P[k + 1] - p.y) ** 2 + (P[k + 2] - p.z) ** 2 < r2) { set.push(g); break; } } }
    scissors(); const { lo, hi } = cropSpan(), at = y => top * cropShare(y, top, plan) * (edge ? lerp(1 - edge, 1, smooth(0, 0.3, (y - lo) / (hi - lo))) : 1);
    if (kort.on || Math.min(at(p.y - radius), at(p.y + radius)) < 0.013) kort.each(p, radius, (k, x, y) => { const l = at(p.y + y) * 1000; return l < OPEN ? l : -1; });   // a very short cut is short hair like that of the clippers
    const res = shorten(set, (s, old) => { let a = cropStay(s, top, plan); if (edge) a *= lerp(1 - edge, 1, smooth(0, 0.3, (strands.root[s * 3 + 1] - lo) / (hi - lo))); return old > a + 0.0015 ? a : -1; }); if (kort.on) kortCut(p, radius); return res;
  }
  // How many hairs are still longer than that, in twelve directions round the head; and how even it is: per part of the head the average difference with the plan, in metres.
  function cropLeft(top, plan) {
    const bins = new Float64Array(12), B = Array.from({ length: 36 }, () => [0, 0]), c = sim.centre, { lo, hi } = cropSpan(); let n = 0, all = 0;
    for (let s = 0; s < strands.count; s++) { if (strands.flag[s] || sim.mode[strands.s0[s * 4]] === 2) continue; const k = s * 3, q = (Math.round(Math.atan2(strands.root[k] - c[0], strands.root[k + 2] - c[2]) / (Math.PI / 6)) + 12) % 12, d = strands.s0[s * 4 + 3] - cropStay(s, top, plan), b = B[q * 3 + Math.min(2, Math.floor((strands.root[k + 1] - lo) / (hi - lo) * 3))]; all++; b[0]++; b[1] += clamp(d, -0.01, 0.05); if (d > 0.004) { n++; bins[q]++; } }
    return { n, all, bins: [...bins], parts: B.filter(b => b[0] > 60).map(b => b[1] / b[0]) };
  }
  // the length of the hair on top: nine out of ten hairs are not longer
  function cropTop() { const { lo, hi } = cropSpan(), l = []; for (let s = 0; s < strands.count; s += 3) if (strands.root[s * 3 + 1] > lo + 0.8 * (hi - lo)) l.push(strands.s0[s * 4 + 3]); l.sort((a, b) => a - b); return l[Math.floor(l.length * 0.9)] || 0; }
  function previewCut(blade) {
    if (!blade) { S.preview = 0; S.blade = null; return { strands: 0 }; } const R = bladeOf(blade), u = hr.u; u.uBc.value.copy(R.c); u.uBu.value.copy(R.u); u.uBn.value.copy(R.n); u.uBv.value.copy(R.v); u.uBh.value.set(R.hu, R.hv); S.preview = 1; S.blade = R; hr.previewDirty = true; let c = 0, cm = 0, mx = 0; const P = sim.p, all = [];
    for (const g of bladeGuides(R, 0.002)) { let d0 = -1; for (let i = 0; i < sim.live[g]; i++) { const k = (g * M + i) * 3, d = (P[k] - R.c.x) * R.n.x + (P[k + 1] - R.c.y) * R.n.y + (P[k + 2] - R.c.z) * R.n.z; if (i && (d < 0) !== (d0 < 0)) { const w = strands.pass[g * M + i], off = Math.max(0, sim.mean[g] - sim.a[i]); c += w; cm += w * off; mx = Math.max(mx, off); if (off > 0.001) all.push([off, w]); break; } d0 = d; } }
    all.sort((a, b) => a[0] - b[0]); const sum = all.reduce((a, q) => a + q[1], 0), at = f => { let a = 0; for (const q of all) if ((a += q[1]) >= sum * f) return q[0] * 100; return 0; }; return { strands: Math.round(c), cm: c ? cm / c * 100 : 0, typicalCm: at(0.5), highCm: at(0.8), maxCm: mx * 100 };
  }
  const sweep = (position, radius = 0.2) => fallen.sweep(position, radius);
  // The cape comes off: every loose lock slides off her and falls to the floor around the chair.
  const shakeOff = () => fallen.shakeOff();

  // ---------- water, foam, air, heat, product ----------
  // Short hair in a model sinks when it gets wet and comes up again when it dries.
  const laidWet = new Float32Array(G); function relay(set, all) { for (const g of set) if (way.form[g] && (all || Math.abs(sim.wet[g * M + 3] - laidWet[g]) > 0.12)) { laidWet[g] = sim.wet[g * M + 3]; way.todo.add(g); } }
  // Paste or pomade, worked in with the fingers: grip, separate strands and a model that stays. shine: 0 for a matte paste, 1 for pomade.
  function wax(position, radius = 0.05, amount = 0.3, shine = 0) {
    const much = new Float32Array(G), set = near(toHead(position), radius, (g, i, j, w) => { const a = amount * w; if (w > much[g]) much[g] = w; sim.hold[j] = Math.min(0.9, sim.hold[j] + 0.6 * a); if (S.T.lock < 0.6) sim.lockc[j] = Math.max(sim.lockc[j], Math.min(lerp(0.42, 0.3, shine), sim.lockc[j] + 0.8 * a) * smooth(0.004, 0.03, sim.a[i])); sim.oil[j] = shine > 0 ? Math.max(sim.oil[j], Math.min(0.85 * shine, sim.oil[j] + 0.7 * a * shine)) : sim.oil[j] * (1 - 0.4 * a); });
    for (const g of set) { const a = amount * much[g]; way.wax[g] = Math.min(1, way.wax[g] + a * 0.9); way.matte[g] += (1 - shine - way.matte[g]) * Math.min(1, a * 2.5); if (way.form[g]) { way.mess[g] = lerp(way.mess[g], Math.max(way.mess[g], 0.3 * (1 - shine)) * (1 - 0.5 * shine), Math.min(1, a * 1.5)); S.pull[g] = Math.max(S.pull[g], 0.12); } }
    relay(set, true); touch(set, 0.05); return { strands: count(set), hold: avgOver(set, sim.hold) };
  }
  function wet(position, radius = 0.06, amount = 0.2) {
    const set = near(toHead(position), radius, (g, i, j, w) => { const a = amount * w; for (let e = i, f = 1; e < sim.live[g]; e++, f *= 0.86) { const q = g * M + e; sim.wet[q] = Math.min(1, sim.wet[q] + a * f * 0.6); } sim.hold[j] *= 1 - 0.5 * a; const b = Math.min(1, a * 1.2); sim.curl[j] += (S.curl0[j] - sim.curl[j]) * b; sim.omega[j] += (S.omega0[j] - sim.omega[j]) * b; sim.lockc[j] += (S.T.lock - sim.lockc[j]) * b; }); relay(set); touch(set, 0.9); return { strands: count(set), wetness: avgOver(set, sim.wet) };
  }
  function lather(position, radius = 0.05, amount = 0.2) { const set = near(toHead(position), radius, (g, i, j, w) => { sim.foam[j] = Math.min(1, sim.foam[j] + amount * w * (0.25 + 0.75 * smooth(0.15, 0.6, sim.wet[j]))); sim.wet[j] = Math.max(sim.wet[j], 0.35 * w); sim.tangle[j] = Math.min(1, sim.tangle[j] + 0.02 * amount * w); }); touch(set, 0.3); if (set.size) S.foamOn = true; return { strands: count(set), foam: avgOver(set, sim.foam) }; }
  // Clean water: takes off foam, paste and product. This is also what finishes a colour.
  function rinse(position, radius = 0.06, amount = 0.3) {
    const p = toHead(position), set = near(p, radius, (g, i, j, w) => { const a = amount * w; for (let e = i, f = 1; e < M; e++, f *= 0.88) { const q = g * M + e; sim.wet[q] = Math.min(1, sim.wet[q] + a * f); sim.foam[q] = Math.max(0, sim.foam[q] - a * f * 0.9 - (sim.foam[q] < 0.08 ? 0.05 : 0)); } sim.hold[j] *= 1 - a; sim.oil[j] *= 1 - 0.6 * a; if (way.wax[g] > 0) { way.wax[g] *= 1 - 0.5 * a; if (S.T.lock < 0.6) sim.lockc[j] *= 1 - 0.5 * a; } }); relay(set); let dye = 0; if (S.painted) { eachSegment(p, radius * 1.15, (s, k, w) => { for (let e = k; e < K; e++) if (pigment.wash(s, e, amount * w * (e === k ? 1 : 0.5))) dye++; }); if (dye) shadeColour(); } touch(set, 0.8); foamCheck(); return { strands: count(set), foam: avgOver(set, sim.foam), pasteLeft: S.painted ? pasteLeft() : 0 };
  }
  const pasteLeft = () => { let a = 0, c = 0; for (let s = 0; s < strands.count; s += 7) for (let k = 0; k < K; k++) { a += pigment.paste[pigment.seg(s, k) * 4 + 3] > 20 ? 1 : 0; c++; } if (!a) S.painted = S.dev !== null; return a / c; };
  function towel(position, radius = 0.06) { const set = near(toHead(position), radius, (g, i, j, w) => { sim.wet[j] -= Math.max(0, sim.wet[j] - 0.42) * 0.22 * w; sim.foam[j] *= 1 - 0.3 * w; sim.tangle[j] = Math.min(1, sim.tangle[j] + 0.012 * w); const k = j * 3, r = 0.0022 * w; for (let c = 0; c < 3; c++) sim.p[k + c] += (rnd() - 0.5) * r; }); touch(set, 0.7); foamCheck(); return { strands: count(set), wetness: avgOver(set, sim.wet) }; }
  // Air stream from `position` along `direction`; power 0..1. Drying against the fall of the hair builds volume.
  function dry(position, direction, radius = 0.05, power = 0.7, dt = 1 / 60) {
    const p = toHead(position), d = dirHead(direction), set = new Set(), P = sim.p; sim.winds.length = Math.min(sim.winds.length, 0); sim.winds.push({ x: p.x, y: p.y, z: p.z, dx: d.x, dy: d.y, dz: d.z, r: radius, power, life: 0.07 });
    for (let g = 0; g < G; g++) { if (sim.mode[g] === 2) continue; let any = 0; for (let i = 0; i < sim.live[g]; i++) { const j = g * M + i, k = j * 3, x = P[k] - p.x, y = P[k + 1] - p.y, z = P[k + 2] - p.z, al = x * d.x + y * d.y + z * d.z; if (al < -0.03 || al > 0.4) continue; const wd = radius * (0.8 + al * 2.2), e2 = x * x + y * y + z * z - al * al; if (e2 > wd * wd) continue; const w = (1 - e2 / (wd * wd)) * (1 - al * 1.8) * power; if (w <= 0) continue; const was = sim.wet[j]; sim.wet[j] = Math.max(0, was - dt * w * 0.85); any += w; } if (any) { set.add(g); sim.air[g] = Math.max(sim.air[g], Math.min(1, power * 2.5)); const o = g * 3, up = -(d.x * sim.nor[o] + d.y * sim.nor[o + 1] + d.z * sim.nor[o + 2]), w0 = sim.wet[g * M + 4]; if (w0 < 0.7) sim.vol[g] = clamp(sim.vol[g] + dt * 0.22 * power * (d.y > 0.15 ? 1.5 : up > 0.75 ? 0.1 : up < 0.3 ? 0.8 : 0.3), 0.6, Math.max(sim.vol[g], S.type === 'curly' ? 1.2 : 1.5)); if (way.form[g] && d.y > 0.12) way.up[g] = Math.max(way.up[g], Math.min(0.5, way.up[g] + dt * 0.25 * power)); } }
    relay(set); touch(set, 1); return { strands: count(set), wetness: avgOver(set, sim.wet) };
  }
  // Volume at the roots: the hair stands further off her head there and carries the rest. The root is lifted straight off the skin and never further than the
  // height its lock has earned, so it cannot be pushed over and fall across her face.
  const brushed = { at: V(), time: -9 };
  function brushOut(position, direction, radius = 0.045, o) {
    void direction; if (!o?.still) { const b = toHead(position).clone(), a = brushed.at.clone(), d = b.clone().sub(a), len = d.length(), on = S.time - brushed.time < 0.3 && len < 0.17; if (on && len > 0.0015) { const n = Math.ceil(len / 0.014 - 0.01), step = d.multiplyScalar(1 / n), dir = step.clone().multiplyScalar(n / len); for (let q = 0; q < n; q++) { const e = a.clone().add(step); for (const g of way.stroke(a, e, dir, len / n, radius, 0.5, S.time, S.T.lock > 0.6, wetAt, o)) way.rise[g] = Math.max(way.rise[g] * lerp(0.4, 1, sim.partV[g]), Math.min(0.55, 0.3 + 0.2 * (sim.vol[g] - 1)) * lerp(0.15, 1, sim.partV[g])); a.copy(e); } } if (!on || len > 0.0015) { brushed.at.copy(b); brushed.time = S.time; } }   // the round brush leaves its path in the hair like the comb, with more height; a fast stroke goes through the hair in small steps
    const top = S.type === 'curly' ? 1.35 : 2.8, much = new Float32Array(G), { p, r, a, lay, vol, nor } = sim;
    const set = near(toHead(position), radius * 1.6, (g, i, j, w) => { sim.tangle[j] *= 1 - 0.25 * w; const keep = o?.keep && S.T.lock > 0.6; if (!keep) sim.lockc[j] = Math.max(0.1 * S.T.lock, sim.lockc[j] * (1 - 0.08 * w)); if (sim.curl[j] > 0.4 && !keep) sim.curl[j] *= 1 - 0.012 * w; if (w > much[g]) much[g] = w; });
    for (const g of set) {
      if (way.form[g]) { if (vol[g] < top) vol[g] = Math.min(top, vol[g] + 0.09 * much[g]); continue; }   // the brush has laid it already
      const w = much[g], o = g * M, ld = sim.leader[g], pv = sim.partV[g], ph = sim.partH[g]; if (set.has(ld) && sim.sideS[ld] === sim.sideS[g]) vol[g] += (vol[ld] - vol[g]) * 0.25;   // a lock rises as one
      { const cap = 1 + (top - 1) * (1 - 0.85 * way.fore[g]); if (vol[g] < cap) vol[g] = Math.min(cap, vol[g] + 0.09 * w); } if (!sim.face[g] && !mayHang(g)) { sim.face[g] = 1; sim.pickSide(g); clearFace(g); }
      for (let i = 1; i < M && a[i] < 0.09; i++) { const k = (o + i) * 3, want = Math.min(lay[o + i] * (vol[g] > 1 ? 1 + (vol[g] - 1) * pv : vol[g]) + (ph && vol[g] > 1 ? (vol[g] - 1) * ph * 0.004 * smooth(0, 0.010, a[i]) : 0), a[i] * (0.6 + 0.3 * ph)), up = Math.min(0.004 * w, want - head.dist(r[k], r[k + 1], r[k + 2])), now = Math.min(0.004 * w, want - head.dist(p[k], p[k + 1], p[k + 2])); for (let c = 0; c < 3; c++) { if (up > 0) r[k + c] += nor[g * 3 + c] * up; if (now > 0) p[k + c] += nor[g * 3 + c] * now; } }
      tidyRest(g);
    }
    touch(set, 0.6); return { strands: count(set) };
  }
  // Curling iron: hair near it takes the shape of the barrel. Needs about 1.5 s per spot; wet hair hardly takes it.
  // Ironed curls need rounder strands (more points) and hairs that turn together.
  function setHeat(on) { if (!!S.heat === on || S.T.stand > 0.9) return; const B = TYPES[S.type], T = S.T; S.heat = on ? 1 : 0; S.heatT = { flat: on ? Math.max(B.flat, B.q < 0.2 ? 0.9 : 0.7) : B.flat, rib: on ? Math.max(B.rib ?? 0, 1.5) : B.rib ?? 0, coh: on ? Math.max(B.coh, 0.95) : B.coh, lockR: on ? Math.max(B.lockR, 0.0034) : B.lockR }; const P = on ? Math.max(B.P, 48) : B.P; if (P !== T.P) { T.P = P; hr.configure(T, strands.count, hr.u.uWidth.value, strands.frizzK); if (S.preview) hr.previewDirty = true; } S.heatAt = S.time + 1; }
  function heatStep(dt) { const T = S.T, h = S.heatT; if (h) { const f = Math.min(1, dt * 7); let far = 0; for (const k of ['flat', 'coh', 'lockR', 'rib']) { T[k] = (T[k] ?? 0) + (h[k] - (T[k] ?? 0)) * f; if (Math.abs(h[k] - T[k]) < 1e-4) T[k] = h[k]; else far = 1; } hr.u.uFlat.value = T.flat; hr.u.uCoh.value = T.coh; hr.u.uRib.value = T.rib; hr.u.uLockR.value = T.lockR; hr.dirty = true; if (!far) S.heatT = null; } if (S.heat && S.time > S.heatAt) { S.heatAt = S.time + 1; let any = false; for (let j = 5; j < G * M && !any; j += 3) any = sim.curl[j] > 0.3 && sim.curl[j] - S.curl0[j] > 0.08; if (!any) setHeat(false); } }
  function curl(position, radius = 0.035, barrelRadius = 0.0125, dt = 1 / 60) { setHeat(true); const lead = new Map(), om = 0.74 / Math.max(0.005, barrelRadius), R = strands.rand, set = near(toHead(position), radius, (g, i, j, w) => { const f = Math.min(1, dt * 2.6 * w * (1 - 0.8 * sim.wet[j])), fade = smooth(0.02, 0.07, sim.a[i]); const l = sim.leader[g], ot = om * (0.92 + 0.16 * R[l * 6 + 1]); sim.omega[j] += (ot - sim.omega[j]) * Math.min(1, f * 2 + (fade > 0 ? 1 - smooth(0.05, 0.16, sim.curl[j]) : 0)); sim.curl[j] += (0.76 * fade - sim.curl[j]) * f * fade; sim.lockc[j] += (0.82 - sim.lockc[j]) * f * fade; sim.wet[j] = Math.max(0, sim.wet[j] - dt * 0.4 * w); }); for (const g of set) { const l = sim.leader[g]; if (!lead.has(l)) lead.set(l, sim.phi0[l]); sim.phi0[g] += (lead.get(l) - sim.phi0[g]) * Math.min(1, dt * 5); } touch(set, 0.6); return { strands: count(set), curl: avgOver(set, sim.curl) }; }
  function straighten(position, radius = 0.03, dt = 1 / 60) { const set = near(toHead(position), radius, (g, i, j, w) => { const f = Math.min(1, dt * 3.6 * w * (1 - 0.6 * sim.wet[j])); sim.curl[j] += (0.03 - sim.curl[j]) * f; sim.tangle[j] *= 1 - f; sim.lockc[j] *= 1 - f; sim.oil[j] = Math.max(sim.oil[j], 0.35 * f + sim.oil[j] * (1 - f)); sim.wet[j] = Math.max(0, sim.wet[j] - dt * 0.7 * w); }); for (const g of set) sim.vol[g] += (0.85 - sim.vol[g]) * dt * 0.8; touch(set, 0.6); return { strands: count(set), curl: avgOver(set, sim.curl) }; }
  function spray(position, radius = 0.06) { const set = near(toHead(position), radius, (g, i, j, w) => { if (sim.hold[j] < 0.02 && !way.form[g]) for (let c = 0; c < 3; c++) sim.r[j * 3 + c] = sim.p[j * 3 + c]; sim.hold[j] = Math.min(1, sim.hold[j] + 0.045 * w); sim.wet[j] = Math.min(1, sim.wet[j] + 0.004 * w); }); for (const g of set) { if (!way.form[g]) tidyRest(g); sim.act[g] = Math.min(sim.act[g], 0.2); } relay(set, true); touch(set, 0.05); return { strands: count(set), hold: avgOver(set, sim.hold) }; }
  function oil(position, radius = 0.05) { const set = near(toHead(position), radius, (g, i, j, w) => { sim.oil[j] = Math.min(0.98, sim.oil[j] + 0.05 * w); sim.tangle[j] *= 1 - 0.03 * w; }); touch(set, 0.05); return { strands: count(set), shine: avgOver(set, sim.oil) }; }

  // ---------- colour ----------
  // fromTip: share of the strand, counted from its end, that takes the paint (0.4 = balayage on the lower 40%); 0 or 1 = everything.
  const tipMask = (s, k, t) => !t || t >= 1 ? 1 : smooth(1 - t - 0.12, 1 - t + 0.16, (k + 0.5) / K * sim.L / strands.cut(s) + (strands.rand[s * 6 + 1] - 0.5) * 0.16);
  function colour(position, radius = 0.03, rgb = [0.4, 0.05, 0.04], strength = 0.5, fromTip = 0) { const c = rgbOf(rgb); S.painted = true; const st = eachSegment(toHead(position), radius, (s, k, w) => { const m = w * tipMask(s, k, fromTip); if (m > 0.02) pigment.paint(s, k, c, strength * m); }); return { strands: st }; }
  function bleach(position, radius = 0.03, strength = 0.5, fromTip = 0) { S.painted = true; const st = eachSegment(toHead(position), radius, (s, k, w) => { const m = w * tipMask(s, k, fromTip); if (m > 0.02) pigment.paintBleach(s, k, strength * m); }); return { strands: st }; }
  // Lets paint work in. share: part of the full developing time (1 = done); plays out over `seconds`.
  function develop(share = 1, seconds = 1.6) { const list = []; for (let s = 0; s < strands.count; s++) for (let k = 0; k < K; k++) if (pigment.paste[pigment.seg(s, k) * 4 + 3] > 5) list.push(s * K + k); if (!list.length) return { strands: 0 }; S.dev = { list, left: clamp(share, 0, 1), rate: clamp(share, 0, 1) / Math.max(0.05, seconds), carry: 0 }; return { strands: new Set(list.map(e => Math.floor(e / K))).size }; }

  // ---------- looking and measuring ----------
  // wide: skin beside her hair counts too (metres from the nearest root): clippers start under the hairline and run on round her ear
  function pick(raycaster, wide = 0.0144) {
    const o = toHead(raycaster.ray.origin), d = dirHead(raycaster.ray.direction), P = sim.p; let th = 1e9; for (let t = 0.02; t < 3; t += 0.004) { const e = head.dist(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t); if (e < 0.0005) { th = t; break; } if (e < 1) t += Math.max(0, e - 0.004) * 0.8; else t += 0.006; } let best = 1e9, bg = -1, bi = 0, bf = 0; const reach = 0.0075 + 0.4 * S.T.lockR;
    for (let g = 0; g < G; g++) for (let i = 0, L = Math.min(M - 1, sim.live[g] - 3); i < L; i++) { if (!strands.pass[g * M + i + 1] && i > 0) break; const k = (g * M + i) * 3, x = P[k] - o.x, y = P[k + 1] - o.y, z = P[k + 2] - o.z, t = x * d.x + y * d.y + z * d.z; if (t < 0.02 || t > best + 0.04 || t > th + 0.03) continue; const sl = sim.seg[g * M + i + 1], q2 = x * x + y * y + z * z - t * t; if (q2 > (reach + sl) ** 2) continue; const ux = P[k + 3] - P[k], uy = P[k + 4] - P[k + 1], uz = P[k + 5] - P[k + 2], ud = ux * d.x + uy * d.y + uz * d.z, px = ux - ud * d.x, py = uy - ud * d.y, pz = uz - ud * d.z, f = clamp(-((x - t * d.x) * px + (y - t * d.y) * py + (z - t * d.z) * pz) / (px * px + py * py + pz * pz + 1e-12), 0, 1), X = x + ux * f, Y = y + uy * f, Z = z + uz * f, T = X * d.x + Y * d.y + Z * d.z, e = X * X + Y * Y + Z * Z - T * T; const w = T + Math.sqrt(Math.max(0, e)) * 0.7; if (e < reach * reach && w < best && T < th + 0.012) { best = w; bg = g; bi = i; bf = f; } }
    let t = best, pt; if (bg < 0) { if (th > 1e8) return null; pt = V(o.x + d.x * th, o.y + d.y * th, o.z + d.z * th); let bd = wide ** 2; for (let g = 0; g < G; g++) { const e = (sim.root[g * 3] - pt.x) ** 2 + (sim.root[g * 3 + 1] - pt.y) ** 2 + (sim.root[g * 3 + 2] - pt.z) ** 2; if (e < bd) { bd = e; bg = g; } } if (bg < 0) return null; t = th; bi = 0; }
    else { const k = (bg * M + bi) * 3; pt = V(lerp(P[k], P[k + 3], bf), lerp(P[k + 1], P[k + 4], bf), lerp(P[k + 2], P[k + 5], bf)); }
    const k = (bg * M + bi) * 3, dir = V(P[k + 3] - P[k], P[k + 4] - P[k + 1], P[k + 5] - P[k + 2]).normalize(), e = head.sample(pt.x, pt.y, pt.z), nn = e < 0.9 ? V(head.gx, head.gy, head.gz) : pt.clone().sub(hr.u.uAxis.value).setY(0).normalize(); if (nn.dot(d) > -0.1) nn.addScaledVector(d, -0.3 - nn.dot(d)).normalize(); const w = toWorld(pt);
    return { point: w, skin: th < 1e8 ? toWorld(V(o.x + d.x * th, o.y + d.y * th, o.z + d.z * th)) : null, normal: dirWorld(nn), strandDirection: dirWorld(dir), section: sim.sect[bg] || null, zone: ZONES[sim.zone[bg]], zoneIndex: sim.zone[bg], distance: raycaster.ray.origin.distanceTo(w), fromRoot: lerp(sim.a[bi], sim.a[Math.min(M - 1, bi + 1)], bf), wetness: sim.wet[bg * M + bi], tangle: sim.tangle[bg * M + bi], guide: bg };
  }
  // Points along the lock that was picked, root to end, in world metres; t runs from 0 to 1.
  function strandPoints(h) { const g = typeof h === 'number' ? h : h?.guide; if (g == null || g < 0 || g >= G) return []; const L = sim.mean[g], out = []; for (let i = 0; i < sim.live[g]; i++) { const t = sim.a[i] / L; out.push({ p: toWorld(V().fromArray(sim.p, (g * M + i) * 3)), t: Math.min(1, t) }); if (t >= 1) break; } return out; }
  // Lengths in cm (stretched hair), symmetry 0..1, edge evenness in mm of scatter, volume in cm, shares 0..1.
  function measure() {
    const zones = {}, acc = ZONES.map(() => ({ n: 0, s: 0, mn: 1e9, mx: 0, list: [] })), lr = [[0, 0, 0], [0, 0, 0]]; for (let s = 0; s < strands.count; s++) { const L = strands.cut(s); if (strands.fine[s] || (strands.s3[s * 4 + 3] > 0.2 && strands.s2[s * 4 + 3] < 10)) continue; const z = acc[strands.zone[s]]; z.n++; z.s += L; z.mx = Math.max(z.mx, L); if (s % 5 === 0) z.list.push(L); const x = strands.root[s * 3] - smp.centre[0]; if (Math.abs(x) > 0.012 && strands.zone[s] >= 1) { const q = lr[x > 0 ? 0 : 1]; q[0]++; q[1] += L; } }
    acc.forEach((z, i) => { if (!z.n) return; z.list.sort((a, b) => a - b); zones[ZONES[i]] = { mean: z.s / z.n * 100, min: z.list[Math.floor(z.list.length * 0.05)] * 100, max: z.mx * 100, strands: z.n }; });
    // hem: height of the lowest hair around the head, in 24 directions
    const bins = Array.from({ length: 24 }, () => []), P = sim.p; let vol = 0, vn = 0, wetS = 0, tan = 0, sn = 0, lay = new Float32Array(G); for (let g = 0; g < G; g++) { if (sim.mode[g]) continue; for (let i = 2; i < sim.live[g] - 2; i++) { const j = g * M + i, k = j * 3; wetS += sim.wet[j]; tan += sim.tangle[j]; sn++; const e = head.dist(P[k], P[k + 1], P[k + 2]); if (e < 0.12) lay[g] = Math.max(lay[g], e); } if (sim.zone[g] === 0 && S.style.fringe) continue; const i = clamp(Math.round(sim.uOf(sim.mean[g])), 1, M - 1), k = (g * M + i) * 3, an = Math.atan2(P[k] - smp.centre[0], P[k + 2] - smp.centre[2]); bins[clamp(Math.floor((an / 6.2832 + 0.5) * 24), 0, 23)].push(P[k + 1]); }
    const up = Array.from(lay).filter(v => v > 0).sort((a, b) => a - b); vol = up.length ? up[Math.floor(up.length * 0.8)] : 0; const hemY = bins.map(b => { if (b.length < 8) return null; b.sort((x, y) => x - y); return b[Math.floor(b.length * 0.1)]; }); const smoothed = hemY.map((v, i) => { if (v == null) return null; let a = 0, c = 0; for (let e = -2; e <= 2; e++) { const q = hemY[(i + e + 24) % 24]; if (q != null) { a += q; c++; } } return a / c; }); let ev = 0, en = 0; hemY.forEach((v, i) => { if (v != null) { ev += (v - smoothed[i]) ** 2; en++; } }); let sy = 0, yn = 0; for (let i = 0; i < 12; i++) { const a = hemY[i], b = hemY[23 - i]; if (a != null && b != null) { sy += Math.abs(a - b); yn++; } }
    const ml = lr[0][1] / (lr[0][0] || 1), mr = lr[1][1] / (lr[1][0] || 1); let tr = 0, pa = 0, c = 0; for (let s = 0; s < strands.count; s += 5) for (let k = 0; k < K; k++) { if (k / K * sim.L > strands.cut(s)) break; const i = pigment.seg(s, k); tr += pigment.treated[i]; pa += pigment.paste[i * 4 + 3] > 40 ? 1 : 0; c++; }
    return { zones, leftCm: ml * 100, rightCm: mr * 100, symmetry: clamp(1 - Math.abs(ml - mr) / Math.max(ml, mr, 1e-4) * 4, 0, 1), hemDifferenceCm: yn ? sy / yn * 100 : 0, edgeScatterMm: en ? Math.sqrt(ev / en) * 1000 : 0, evenness: en ? Math.exp(-Math.sqrt(ev / en) / 0.012) : 1, volumeCm: vol * 100, colourCoverage: c ? tr / c : 0, pasteCoverage: c ? pa / c : 0, wetness: sn ? wetS / sn : 0, tangles: sn ? tan / sn : 0 };
  }
  // Cheap answers for the game, to ask several times a second.
  // Water and foam in the hair right now, averages 0..1.
  function now() { let w = 0, f = 0, c = 0; for (let g = 0; g < G; g += 3) for (let i = 2; i < sim.live[g] - 2; i += 2) { const j = g * M + i; w += sim.wet[j]; f += sim.foam[j]; c++; } return { wet: c ? w / c : 0, foam: c ? f / c : 0 }; }
  // The hanging end of every lock that is neither held nor clipped: height in the world (m), direction round her head axis (radians, atan2(x, z) in the world) and zone number.
  function tips() { const c = toWorld(V(smp.centre[0], smp.centre[1], smp.centre[2])), out = [], P = sim.p; for (let g = 0; g < G; g++) { if (sim.mode[g]) continue; let i = 1; while (i < M - 1 && sim.a[i] < sim.mean[g]) i++; const k = (g * M + i) * 3, f = clamp((sim.mean[g] - sim.a[i - 1]) / (sim.a[i] - sim.a[i - 1] || 1), 0, 1); tmp.set(lerp(P[k - 3], P[k], f), lerp(P[k - 2], P[k + 1], f), lerp(P[k - 1], P[k + 2], f)).applyMatrix4(S.headM); out.push({ y: tmp.y, azimuth: Math.atan2(tmp.x - c.x, tmp.z - c.z), zone: sim.zone[g] }); } return out; }
  // Share of the hair that carries paint, counted where the hair hangs: eight sides of her head (0 = in front of her face, then every 45 degrees towards her left ear) and the crown. null = hardly any hair there.
  function coverage() {
    const N = 8, has = new Float64Array(N + 1), all = new Float64Array(N + 1), P = sim.p; let clipped = false; for (let s = 0; s < strands.count; s += 11) { const g = strands.s0[s * 4]; if (sim.mode[g] === 2) { clipped = true; continue; } for (let k = 0; k < K; k++) { const a = (k + 0.5) / K * sim.L; if (a > strands.cut(s)) break; const j = (g * M + Math.min(M - 1, Math.round(sim.uOf(a)))) * 3, x = P[j] - smp.centre[0], z = P[j + 2] - smp.centre[2], q = Math.hypot(x, z) < 0.045 ? N : (Math.round(Math.atan2(x, z) / 6.28318531 * N) + N) % N; all[q]++; if (pigment.paste[pigment.seg(s, k) * 4 + 3] > 40) has[q]++; } }
    const r = q => all[q] < 60 ? null : has[q] / all[q]; return { sides: Array.from({ length: N }, (_, q) => r(q)), top: r(N), clipped };
  }
  // Average hair colour, sRGB 0..1.
  function meanColour() { const c = [0, 0, 0]; let e = 0; for (let s = 0; s < strands.count; s += 23) for (let k = 0; k < K; k++) { if (k / K * sim.L > strands.cut(s)) break; const i = pigment.seg(s, k) * 4; for (let q = 0; q < 3; q++) c[q] += (pigment.col[i + q] / 255) ** 2; e++; } return c.map(v => { v /= e || 1; return v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055; }); }
  // How far the hair sticks out from the head axis (m) at world height y, seen from a level direction (head towards viewer); null when nothing hangs there.
  function reach(y, direction) {
    const c = toWorld(V(smp.centre[0], smp.centre[1], smp.centre[2])), l = Math.hypot(direction.x, direction.z) || 1, X = direction.x / l, Z = direction.z / l, e = S.headM.elements, P = sim.p, d = []; for (let g = 0; g < G; g++) { if (sim.mode[g] === 2) continue; for (let i = 2; i < sim.live[g]; i++) { const k = (g * M + i) * 3, a = P[k], b = P[k + 1], h = P[k + 2]; if (Math.abs(e[1] * a + e[5] * b + e[9] * h + e[13] - y) > 0.016) continue; const x = e[0] * a + e[4] * b + e[8] * h + e[12] - c.x, z = e[2] * a + e[6] * b + e[10] * h + e[14] - c.z; if (Math.abs(x * Z - z * X) > 0.09) continue; const r = x * X + z * Z; if (r > 0) d.push(r); } }
    if (d.length < 6) return null; d.sort((a, b) => a - b); return d[Math.floor(d.length * 0.85)];
  }
  // ---------- undo ----------
  const SIM = ['air', 'face', 'sideS', 'faceS', 'tries', 'p', 'q', 'r', 'h', 'n1', 'bow', 'seg', 'lay', 'wet', 'foam', 'tangle', 'hold', 'oil', 'curl', 'omega', 'lockc', 'phi', 'rad', 'act', 'vol', 'tension', 'mean', 'meanS', 'phi0', 'liveLen', 'live', 'mode', 'sect', 'still', 'sleep', 'texP', 'texN', 'texA'], STR = ['s0', 's1', 's2', 's3', 'flag'], PIG = ['lift', 'dye', 'wet', 'bleach', 'done', 'prog', 'treated', 'col', 'paste'];
  function snapshot() { follow(true); const o = { mendT: S.mendT, style: S.style, sim: {}, str: {}, pig: {}, pull: S.pull.slice(), tenT: S.tenT.slice(), part: structuredClone(S.part), time: sim.time, acc: sim.acc, rnd: rnd.get(), srnd: sim.rnd.get(), fallen: fallen.save(), next: S.nextId, dev: S.dev && { ...S.dev, list: S.dev.list }, painted: S.painted, heat: { on: S.heat, T: { ...S.T }, to: S.heatT && { ...S.heatT }, left: (S.heatAt ?? 0) - S.time }, winds: sim.winds.map(w => ({ ...w })), tilt: sim.sleepTilt, lean: sim.lean, sections: [...S.sections.values()].map(s => ({ id: s.id, guides: s.guides, state: s.state, local: s.local?.clone(), frame: s.frame, angle: s.angle })) }; for (const k of SIM) o.sim[k] = sim[k].slice(); for (const [g, w] of swings) if (w.end) { o.sim.mode[g] = 0; o.pull[g] = 0.4; }   // a lock on its way down: simply let go
     o.more = { top: sim.top.slice(), thin: strands.thin.slice(), lie: sim.lie.slice(), way: way.save(), kort: kort.save() };   // newer lists stand apart: the game refuses a kept visit whose lists under sim, str and pig are not the same as now
     for (const k of STR) o.str[k] = strands[k].slice(); for (const k of PIG) o.pig[k] = pigment[k].slice(); return o; }
  // A visit kept by an older version can have grown on another head, with another number of hairs or with the fine hairs in other places. What that hair has been through
  // (length, water, colour, shape) is then carried over to the hair she has now: every guide and every strand takes it from the nearest old one. Hair that is still in its place stays as it was.
  function carry(o) {
    const B = S.T, old = o.heat.T, P = o.sim.p, E = o.str.s2, k3 = M * 3, n0 = Math.min(NMAX, Math.round((old.N ?? B.N) * Q.k * lerp(0.86, 1.1, o.style.thickness))), R = strands.root, moved = new Uint8Array(NMAX); let far = 0, some = 0; const near0 = o.part.crisp ? 2 * CLEAN : 1e-6;   // beside a clean line the roots were set aside a little: they are still in their place
    for (let g = 0; g < G; g++) far = Math.max(far, Math.abs(P[g * k3] - sim.root[g * 3]), Math.abs(P[g * k3 + 1] - sim.root[g * 3 + 1]), Math.abs(P[g * k3 + 2] - sim.root[g * 3 + 2])); const head = far > 3e-4;
    for (let s = 0; s < NMAX; s++) if (head || (s >= n0 && s < strands.count) || Math.abs(E[s * 4] - R[s * 3]) + Math.abs(E[s * 4 + 1] - R[s * 3 + 1]) + Math.abs(E[s * 4 + 2] - R[s * 3 + 2]) > near0) { moved[s] = 1; some++; }
    const wave = old.omega && B.omega && old.omega !== B.omega ? B.omega / old.omega : 1; if (wave !== 1) for (let j = 0; j < G * M; j++) sim.omega[j] *= wave; if (!some && wave === 1) return false;
    // from a place on this head to the same place on the old one
    const c0 = [0, 0, 0], c1 = [0, 0, 0], d0 = [0, 0, 0], d1 = [0, 0, 0]; for (let g = 0; g < G; g++) for (let c = 0; c < 3; c++) { c0[c] += P[g * k3 + c] / G; c1[c] += sim.root[g * 3 + c] / G; } for (let g = 0; g < G; g++) for (let c = 0; c < 3; c++) { d0[c] += (P[g * k3 + c] - c0[c]) ** 2; d1[c] += (sim.root[g * 3 + c] - c1[c]) ** 2; }
    const f = head ? [0, 1, 2].map(c => Math.sqrt(d0[c] / d1[c])) : [1, 1, 1], back = (v, c) => (head ? c0[c] + (v - c1[c]) * f[c] : v), fore = (v, c) => (head ? c1[c] + (v - c0[c]) / f[c] : v);
    if (head) {
      const from = new Int32Array(G); for (let g = 0; g < G; g++) { const x = back(sim.root[g * 3], 0), y = back(sim.root[g * 3 + 1], 1), z = back(sim.root[g * 3 + 2], 2); let m = 1e9; for (let e = 0; e < G; e++) { const d = (P[e * k3] - x) ** 2 + (P[e * k3 + 1] - y) ** 2 + (P[e * k3 + 2] - z) ** 2; if (d < m) { m = d; from[g] = e; } } }
      const part = (a, b, n) => { const w = b.slice(); for (let g = 0; g < G; g++) a.set(w.subarray(from[g] * n, from[g] * n + n), g * n); };
      for (const k of SIM) if (!/^(n1|tex|bow|sleep|still)/.test(k)) part(sim[k], sim[k], sim[k].length / G); part(sim.top, sim.top, 1); part(S.pull, o.pull, 1); part(S.tenT, o.tenT, 1); for (const k of ['dir', 'k', 'rise', 'zone', 'quick', 'own', 'loose', 'aft', 'form', 'up', 'mess', 'wax', 'matte', 'fore']) part(way[k], way[k], way[k].length / G); sim.bow.fill(0);
      for (const k of ['p', 'q', 'r', 'h']) for (let g = 0; g < G; g++) for (let c = 0; c < 3; c++) { const by = sim.root[g * 3 + c] - P[from[g] * k3 + c]; for (let i = 0; i < M; i++) sim[k][g * k3 + i * 3 + c] += by; }
      for (const q of S.sections.values()) { const was = new Set(q.guides); q.guides = []; for (let g = 0; g < G; g++) if (was.has(from[g])) q.guides.push(g); } for (const e of ['a', 'b']) S.part[e] = S.part[e].map(fore);
    }
    // strands: the nearest one that kept its place and is no fine hair of the hairline
    const cell = 0.006, grid = new Map(), key = (a, b, c) => (a + 512) * 1048576 + (b + 512) * 1024 + c + 512, at = v => Math.floor(v / cell); for (let s = 0; s < n0; s++) { if (strands.fine[s]) continue; const k = key(at(E[s * 4]), at(E[s * 4 + 1]), at(E[s * 4 + 2])); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(s); }
    const near = s => { const x = back(R[s * 3], 0), y = back(R[s * 3 + 1], 1), z = back(R[s * 3 + 2], 2), a = at(x), b = at(y), c = at(z); let m = 1e9, w = -1; for (let e = 1; e < 6 && w < 0; e++) for (let i = -e; i <= e; i++) for (let j = -e; j <= e; j++) for (let l = -e; l <= e; l++) for (const q of grid.get(key(a + i, b + j, c + l)) ?? []) { const d = (E[q * 4] - x) ** 2 + (E[q * 4 + 1] - y) ** 2 + (E[q * 4 + 2] - z) ** 2; if (d < m) { m = d; w = q; } } return w; };
    const own = {}, now = S.first; for (const k of PIG) own[k] = o.pig[k]; for (let s = 0; s < NMAX; s++) if (moved[s]) {
      const w = near(s), k = s * 4; strands.s2.set(R.subarray(s * 3, s * 3 + 3), k); if (w < 0) continue; const cut = o.str.s0[w * 4 + 3];
      if (strands.fine[s]) { strands.s0[k + 3] = Math.min(now.s0[s], cut); strands.s2[k + 3] = now.w[s]; strands.s3.set(now.s3.subarray(k, k + 4), k); } else { strands.s0[k + 3] = cut; strands.s2[k + 3] = E[w * 4 + 3]; strands.s3.set(now.s3.subarray(k, k + 3), k); strands.s3[k + 3] = o.str.s3[w * 4 + 3]; }
      strands.flag[s] = o.str.flag[w]; const thin = o.more?.thin ?? o.str.thin; if (thin) strands.thin[s] = thin[w]; for (let e = 0; e < K; e++) { const i = pigment.seg(s, e), j = pigment.seg(w, e); for (const q of PIG) { const n = own[q].length / pigment.n; for (let c = 0; c < n; c++) pigment[q][i * n + c] = own[q][j * n + c]; } pigment.bakeSeg(s, e); }
    }
    bindPart(); if (!head) { for (let s = 0; s < NMAX; s++) if (!moved[s]) { const k = s * 4; for (let c = 0; c < 3; c++) strands.s0[k + c] = o.str.s0[k + c]; for (let c = 0; c < 4; c++) strands.s1[k + c] = o.str.s1[k + c]; } strands.setCount(strands.count); }   // hair in its own place keeps hanging where it hung, also when this version shares out the hairs along the parting in another way
    if (S.dev) { S.dev.list = []; for (let s = 0; s < strands.count; s++) for (let e = 0; e < K; e++) if (pigment.paste[pigment.seg(s, e) * 4 + 3] > 5) S.dev.list.push(s * K + e); }
    strands.recount(); for (let g = 0; g < G; g++) sim.shape(g); if (head) { sim.wakeAll(0.3); for (let i = 0; i < 40; i++) { sim.act.fill(0.3); sim.step(); } sim.q.set(sim.p); } sim.dirty.fill(1); sim.anyDirty = true; return true;
  }
  function restore(o) {
    swings.clear(); twists.forget();
    if (o.style !== S.style) { if (o.style.type !== S.style.type || o.style.length !== S.style.length || o.style.colour !== S.style.colour || o.style.thickness !== S.style.thickness) setStyle(o.style); S.style = o.style; } for (const k of SIM) if (o.sim[k]) sim[k].set(o.sim[k]); else sim[k].fill(0); for (const k of STR) if (o.str[k]) strands[k].set(o.str[k]); else strands[k].fill(0);
    { const top = o.more?.top ?? o.sim.top, thin = o.more?.thin ?? o.str.thin; if (top) sim.top.set(top); else sim.top.fill(0); if (!o.part.crisp) sim.top.fill(120); /* curls of an older visit stay where they lay, until they are touched */ if (thin) strands.thin.set(thin); else strands.thin.fill(0); if (o.more?.lie) sim.lie.set(o.more.lie); else sim.lie.fill(0); { const was = way.k.some(v => v > 0); way.load(o.more?.way); if (S.T.stand > 0.9 && (was || way.k.some(v => v > 0))) wetFall(sim, S.ctx); } lined = false; hit.clear(); kort.load(o.more?.kort); }   // a visit kept by an older version lacks these
    for (const k of PIG) pigment[k].set(o.pig[k]); S.pull.set(o.pull); S.tenT.set(o.tenT); S.part = S.ctx.part = structuredClone(o.part); partForm(); sim.time = o.time; sim.acc = o.acc; rnd.set(o.rnd); sim.rnd.set(o.srnd); fallen.load(o.fallen); S.nextId = o.next; S.dev = o.dev && { ...o.dev }; S.painted = o.painted; sim.winds = o.winds.map(w => ({ ...w })); sim.sleepTilt = o.tilt; sim.lean = o.lean;
    for (const s of S.sections.values()) s.mesh?.removeFromParent(); S.sections.clear(); for (const s of o.sections) { const q = { ...s, local: s.local?.clone() }; if (q.state === 'clipped' && clipMeshes) { q.mesh = makeClip(); q.mesh.matrixAutoUpdate = false; scene.add(q.mesh); } S.sections.set(q.id, q); }
    { const P = S.T.P, B = TYPES[S.type], hot = o.heat.on || o.heat.to; Object.assign(S.T, B); if (hot) for (const k of ['flat', 'rib', 'coh', 'lockR', 'P']) if (o.heat.T[k] != null) S.T[k] = o.heat.T[k];   /* only heat changes these; the rest is how this version draws such hair */ S.heat = o.heat.on; S.heatT = o.heat.to && { ...o.heat.to }; S.heatAt = S.time + o.heat.left; if (P !== S.T.P) hr.configure(S.T, strands.count, hr.u.uWidth.value, strands.frizzK); hr.u.uFlat.value = S.T.flat; hr.u.uCoh.value = S.T.coh; hr.u.uRib.value = S.T.rib ?? 0; hr.u.uLockR.value = S.T.lockR; } strands.setCount(strands.count); if (!carry(o)) { const ll = sim.liveLen.slice(), me = sim.mean.slice(), lv = sim.live.slice(); strands.recount(); sim.liveLen.set(ll); sim.mean.set(me); sim.live.set(lv); } hr.flagTex.needsUpdate = true; pigment.dirty = true; S.preview = 0; S.forceUpload = true; uploadS(); foamCheck(); shadeColour();
    S.slideK = Math.floor(sim.time * 4); S.mendT = o.mendT; foamMesh.again = true; return { strands: strands.count };
  }

  // ---------- every frame ----------
  function setHeadMotion(headMatrix, chestMatrix) { beforeMove();
    const m = headMatrix.isMatrix4 ? headMatrix : headMatrix.head; chestMatrix ??= headMatrix.chest; if (!S.headM.equals(m)) { const inv = tmpM.copy(m).invert(), delta = tmpD.multiplyMatrices(inv, S.headM), e = delta.elements, rot = Math.hypot(e[1], e[2], e[6]), mv = Math.hypot(e[12] + e[0] * smp.centre[0] + e[4] * smp.centre[1] + e[8] * smp.centre[2] - smp.centre[0], e[13] + e[1] * smp.centre[0] + e[5] * smp.centre[1] + e[9] * smp.centre[2] - smp.centre[1], e[14] + e[2] * smp.centre[0] + e[6] * smp.centre[1] + e[10] * smp.centre[2] - smp.centre[2]); if (rot > 0.0025 || mv > 0.0007) { sim.wakeAll(0); sim.lull.fill(0); sim.inertia(e, 0.55); } S.headM.copy(m); S.headI.copy(inv); }
    if (chestMatrix) S.chestM.copy(chestMatrix); else { const e = S.headM.elements, y = Math.atan2(e[8], e[10]); S.chestM.makeRotationY(y); } S.chestI.copy(S.chestM).invert(); const g = tmp.set(0, -1, 0).transformDirection(S.headI); sim.gHead[0] = g.x; sim.gHead[1] = g.y; sim.gHead[2] = g.z; const b = tmpD.multiplyMatrices(S.chestI, S.headM).elements; sim.toBody = shell.C = [b[0], b[1], b[2], b[4], b[5], b[6], b[8], b[9], b[10], b[12], b[13], b[14]]; shell.N = neckOf(S.headM, S.chestM); shell.measureShift(); if (still) { const k = tmpD.copy(still).invert().multiply(S.chestM).elements; shell.stay = [k[0], k[1], k[2], k[4], k[5], k[6], k[8], k[9], k[10], k[12], k[13], k[14]]; }
    // A slow turn never looks like a movement from one frame to the next, so what counts is how far her shoulders have shifted under sleeping hair.
    const B = shell.C, W = S.settledB ??= B.slice(); let far = 0; for (const x of [-0.13, 0.13]) for (const z of [-0.07, 0.06]) { let d = 0; for (let c = 0; c < 3; c++) d += ((B[c] - W[c]) * x + (B[3 + c] - W[3 + c]) * 1.04 + (B[6 + c] - W[6 + c]) * z + B[9 + c] - W[9 + c]) ** 2; far = Math.max(far, d); }
    if (far > 9e-6) { S.settledB = B.slice(); for (let g = 0; g < G; g++) if (sim.sleep[g] && sim.p[(g * M + Math.max(1, sim.live[g] - 3)) * 3 + 1] < 1.2) sim.wake(g, 0); }
  }
  const tmpM = new THREE.Matrix4(), tmpD = new THREE.Matrix4(), avg = (k, v) => { cpu[k] += (v - cpu[k]) * (cpu.n < 30 ? 0.2 : 0.03); };
  // Lather slides slowly down the hair, four small steps a second; a third stays where it was rubbed in.
  function slideFoam() { const { foam, a, live } = sim; for (let g = 0; g < G; g++) { const o = g * M; let any = false; for (let i = Math.min(live[g], M) - 3; i > 0; i--) { const f = foam[o + i]; if (f < 0.06) continue; const m = Math.min(f * 0.2, f * 0.00026 / (a[i + 1] - a[i]), 1 - foam[o + i + 1]); if (m <= 0) continue; foam[o + i] -= m * 0.66; foam[o + i + 1] += m; any = true; } if (any) sim.dirty[g] = 1; } sim.anyDirty = true; }
  function update(dt) {
    const t0 = performance.now(); dt = Math.min(dt || 0, 0.1); if (queue.length && (S.heat || S.heatT)) finish(); beforeMove(); if (fields?.cape) dress(); S.time += dt; hr.u.uTime.value = S.time; for (let g = 0; g < G; g++) { if (S.pull[g] > 0) S.pull[g] = Math.max(0, S.pull[g] - dt); const d = S.tenT[g] - sim.tension[g]; if (d) sim.tension[g] = Math.abs(d) < 0.004 ? S.tenT[g] : sim.tension[g] + d * Math.min(1, dt * 9); }
    if (S.dev) { const d = S.dev, f = Math.min(d.left, d.rate * dt); d.carry += f; d.left -= f; if (d.carry > 0.06 || d.left <= 0) { for (const e of d.list) pigment.develop(Math.floor(e / K), e % K, d.carry); d.carry = 0; shadeColour(); } if (d.left <= 0) S.dev = null; }
    if (S.heat || S.heatT) heatStep(dt); if (swings.size) swingStep(dt); follow(); if (S.T.stand < 0.9) { comeHome(); mend(); } twists.step(); sim.update(dt); if (S.foamOn) { const k = Math.floor(sim.time * 4); if (k !== S.slideK) { S.slideK = k; slideFoam(); } } const t1 = performance.now(), changed = S.forceUpload ? (sim.pack(), 'all') : sim.pack(); S.forceUpload = false; const t2 = performance.now(); if (S.preview && changed) hr.previewDirty = true; hr.u.uPrev.value += ((S.preview ? 1 : 0) - hr.u.uPrev.value) * Math.min(1, dt * 14); if (!S.preview && hr.u.uPrev.value < 0.02) hr.u.uPrev.value = 0;
    if (pigment.dirty) S.shadeOld = true; hr.update(S.headM, changed); if (++S.shadeAt > (S.shadeOld || S.dev ? 4 : 45)) { S.shadeOld = false; S.shadeAt = 0; shade.refresh(pigment, sim); } shade.mesh.matrix.copy(S.headM); shade.mesh.matrixWorldNeedsUpdate = true; stubble.update(S.headM); fallen.headInv = S.headI.elements; fallen.update(dt, S.chestM, S.chestI); if (S.foamOn || foamMesh.on || foamMesh.stage) { foamMesh.on ||= S.foamOn; foamMesh.update(sim, S.headM, changed || (!S.foamOn && foamMesh.on), S.foamOn); } drips.update(dt, sim, strands, S.headM, body, S.chestI); for (const s of S.sections.values()) if (s.mesh && s.local) { s.mesh.matrix.multiplyMatrices(S.headM, s.local); s.mesh.matrixWorldNeedsUpdate = true; }
    const t3 = performance.now(); avg('sim', t1 - t0); avg('pack', t2 - t1); avg('gpuSubmit', t3 - t2); avg('total', t3 - t0); cpu.n++; spent = 0; busyPic = false; pic++;
  }
  const med = a => { if (!a?.length) return null; const s = [...a].sort((x, y) => x - y); return { median: s[s.length >> 1], p95: s[Math.floor(s.length * 0.95)], n: s.length }; };
  const stats = () => ({ cpuMs: { simulate: cpu.sim, pack: cpu.pack, submit: cpu.gpuSubmit, total: cpu.total }, gpuMs: { draw: med(hr.gpu?.draw), prepare: med(hr.gpu?.sim) }, strands: hr.drawn ?? strands.count, strandsTotal: strands.count, guides: G, pointsPerStrand: S.T.P, triangles: (hr.drawn ?? 0) * (S.T.P - 1) * 2, awakeGuides: sim.awake, fallenLocks: fallen.locks, fallenStrands: fallen.n });
  function dispose() { hr.dispose(); fallen.dispose(); foamMesh.dispose(); drips.dispose(); shade.dispose(); stubble.dispose(); kort.dispose(); for (const s of S.sections.values()) s.mesh?.removeFromParent(); for (const f of new Set([fields?.skin, fields?.clothing, fields?.cape, head, body])) if (f?.tex) { f.tex.dispose(); f.tex = null; } }

  setHeadMotion(new THREE.Matrix4()); { const w = styling(style.type ?? 'straight', style.length, style.thickness, style.colour ?? style.color, style); for (let t = performance.now(); !w.next().done;) if (performance.now() - t > 24) { await gap(); t = performance.now(); } } await tick();
  const api = { update, clippersReady: () => stubble.ready(), setStyle, setHeadMotion, comb, part, lift, release, rub, clip, unclip, autoSection, twist, untwist, previewCut, cut, thin, clipper, over: () => S.under || 0, crop, cropLeft, cropTop, cropShare, sweep, wet, lather, rinse, towel, dry, brushOut, curl, straighten, spray, oil, wax, colour, color: colour, bleach, develop, measure, now, tips, coverage, meanColour, reach, shakeOff, snapshot, restore, stats, pick, strandPoints, busy: () => queue.length > 0, dispose, setDetail: f => hr.setDetail(clamp(f, 0.2, 1)), refreshLights: () => { hr.lightAge = 1e9; hr.envSeen = undefined; }, addTangles: k => addTangles(k), colours: NATURAL, zones: ZONES, types: Object.keys(TYPES), get sections() { return [...S.sections.values()].map(s => ({ id: s.id, state: s.state, strands: count(s.guides) })); }, object: hr.mesh, _: { sim, strands, pigment, hr, fallen, head, body, shell, fields, S, smp, crossing, bladeOf, scissors, mayCross, onBlade, bladeGuides, queue, finish, kort, stubble, foamMesh, LATHER } };
  // Whatever changes the hair, or writes it down, first waits for the cuts that are still being worked out.
  for (const k of ['comb', 'part', 'lift', 'release', 'rub', 'clip', 'unclip', 'autoSection', 'thin', 'clipper', 'crop', 'wet', 'lather', 'rinse', 'towel', 'dry', 'brushOut', 'curl', 'straighten', 'spray', 'oil', 'wax', 'colour', 'color', 'bleach', 'develop', 'snapshot', 'addTangles']) { const f = api[k]; api[k] = (...a) => { finish(); return f(...a); }; }
  for (const k of ['setStyle', 'restore']) { const f = api[k]; api[k] = (...a) => { forget(); return f(...a); }; }
  api.finish = finish; return api;
}
