import * as THREE from 'three';
import { KP, Ribbons } from '../../strands/ink.js';
import { PenHand, handle } from './penhand.js';

/*
 * Microblading: thin brows get fuller with strokes as fine as a hair, drawn one by one in the skin. The order of the salon: numbing cream,
 * wait, wipe, choose the pigment, dip the pen, draw, wipe and look, once more pigment over it if she wants, balm.
 * What stays lives in S.ink (src/strands/ink.js). All the rest here (cream, smears, the cup, a drop of blood, the chalk marks) goes away with the step.
 */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/** Real tones, all a little cool: warm ones turn red in the skin after a while, and pure black turns blue. */
export const PIGMENTS = {
  lichtblond: { name: 'Lichtblond', colour: '#b3946a' }, asblond: { name: 'Asblond', colour: '#8d7a66' }, lichtbruin: { name: 'Lichtbruin', colour: '#7a5a41' },
  middenbruin: { name: 'Middenbruin', colour: '#5f422f' }, donkerbruin: { name: 'Donkerbruin', colour: '#443024' }, zachtzwart: { name: 'Zacht zwart', colour: '#2d2725' }
};
const IDS = Object.keys(PIGMENTS), CELL = 0.0005, REACH = 0.00048, FULL = 0.72, UNDER = 0.0007, LONG = 0.0102, SHORT = 0.0012, BINS = 24, TOOLS = ['verdoof', 'pen', 'masker', 'balsem'];

/**
 * o: from the treatment: { ctx, S, wax, skin, face, feel, audio, ui, main }, the shape { outside, edge, spot }, the paste layer { paste, cover, free: may lie everywhere },
 * nudge, world (head to room), side(): the brow in view, after(seconds, f), model(name): a loose copy of a tool.
 */
export function microblading(o) {
  const { ctx, S, wax, skin, face, feel, audio, ui, outside, edge, spot, paste, cover, nudge, main, world } = o, B = S.brows, P = S.patch, look = ctx.look, ink = S.ink, base = new THREE.Color(ctx.who?.look?.skin || '#e9b99a'), deep = smooth(0.62, 0.36, base.getHSL({}, THREE.SRGBColorSpace).l), two = f => (f(0) + f(1)) / 2;
  const chalk = new Ribbons(S, { max: 160, light: true, order: 5, name: 'brow_marks' }); chalk.count = 0; S.mesh.add(chalk.mesh);
  let on = false, hand = null, live = null, load = 0, dip = 0, t = 0, marks = [], thin = [[], []], covered = [0, 0], creamed = [0, 0], numb = [0, 0], smeared = [0, 0], laid = [0, 0], soaked = [0, 0], shone = [0, 0], balm = new Uint8Array(BINS * 2), dipped = 0, felt = false, layer = 0, drop = null, bled = 0, heavy = 0, last = V(0, 1, 0);

  // ---- colour: what the pigment takes from the light of her own skin
  const lum = c => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b, own = (() => { const c = new THREE.Color(0, 0, 0); let n = 0; for (let i = 0; i < main; i++) if (B.alive[i] && B.seen[i] > 0.3) { c.r += B.col[i * 3]; c.g += B.col[i * 3 + 1]; c.b += B.col[i * 3 + 2]; n++; } return n ? c.multiplyScalar(1 / n) : c; })();
  // as dark as her own hairs or one tone lighter: a stroke lies in the skin and looks heavier than a hair
  const suits = (() => { const l = Math.cbrt(lum(own) * 0.42);   // as her hairs look when they lie together
    return l < 0.215 ? 'zachtzwart' : l < 0.285 ? 'donkerbruin' : l < 0.355 ? 'middenbruin' : l < 0.44 ? 'lichtbruin' : l < 0.54 ? 'asblond' : 'lichtblond'; })(); let pig = suits;
  const tintOf = id => { const c = new THREE.Color(PIGMENTS[id].colour); return [[c.r * (id === 'asblond' ? 0.94 : 1.12), base.r], [c.g * 0.96, base.g], [c.b * (id === 'asblond' ? 0.86 : 0.74), base.b]].map(([a, b]) => clamp(a * 0.50 / Math.max(b, 0.02), 0.04, 0.86)); };
  const wet = () => { const T = tintOf(pig), c = new THREE.Color(PIGMENTS[pig].colour); return { dim: T.map(v => -Math.log(0.30 + 0.70 * v) / 0.000045), body: [c.r * 0.62, c.g * 0.50, c.b * 0.40].map(v => v * (1 - 0.75 * deep)) }; };
  const recolour = () => { const c = new THREE.Color(PIGMENTS[pig].colour).multiplyScalar(0.62), pen = look._.tools.find?.('microblade_pen')?.getObjectByName('pen_ink'); cupInk.material.color.copy(c); if (pen) pen.material.color.copy(c); if (wax.type === 'inkt') wax.kind('inkt', wet()); };

  // ---- where the brow is thin, and how the hairs run there
  /** Metres outside the brow for a stroke. Along the top it stays a little lower than the line, or it would lie there by itself. */
  // along the bottom a little over it: that is where a brow gets its body
  const beyond = (x, y) => outside(x, y) + 0.0008 * smooth(-0.2, 0.5, qOf(x, y)) - UNDER * smooth(-0.3, -0.9, qOf(x, y));
  const uOf = (s, x) => (Math.abs(x) - S.shape[s].x0) / (S.shape[s].x1 - S.shape[s].x0), qOf = (x, y) => { const e = edge(x, 0.003); return e ? clamp((y - (e[0] + e[1]) / 2) / Math.max(4e-4, (e[1] - e[0]) / 2), -1.1, 1.1) : 0; };
  /** The way a stroke runs at (x, y), on her own side: 0 = to the temple, up = positive. Flatter at the end, up at the nose, as her hairs. */
  const grows = (s, x, y) => S.fair(s, clamp(uOf(s, x), 0, 1), qOf(x, y), 0);
  function look4thin() {
    const cells = [[], []], near = new Map(), key = (x, y) => Math.round(x / CELL) * 4096 + Math.round(y / CELL); for (let x = -0.066; x < 0.066; x += CELL) { const e = edge(x); if (e) for (let y = e[0] - UNDER; y < e[1]; y += CELL) if (beyond(x, y) < -0.00030 && uOf(x < 0 ? 1 : 0, x) > 0.015) { const c = { x, y, d: 0, on: false }; cells[x < 0 ? 1 : 0].push(c); } }
    for (let i = 0; i < B.n; i++) { if (!B.alive[i] || B.seen[i] < 0.3 || B.kind[i] > 1) continue; const l = B.len[i] * B.left[i], w = B.half[i] * 2 * l / 6; for (let k = 0; k < 6; k++) { const p = S.lay.at(i, B.ang[i], (k + 0.5) / 6 * B.left[i]), q = key(p[0], p[1]); near.set(q, (near.get(q) || 0) + w); } }
    thin = cells.map(l => { for (const c of l) { const i = Math.round(c.x / CELL), j = Math.round(c.y / CELL); let d = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const v = near.get((i + a) * 4096 + j + b); if (v) d += v * Math.exp(-(a * a + b * b) / 2.6); } c.d = d; } const D = l.map(c => c.d).sort((a, b) => a - b), most = D[Math.floor(D.length * 0.84)] || 0; return l.filter(c => c.d <= most); });
    recount(); mark();
  }
  const toLine = (p, x, y) => { let b = 1e9; for (let k = 0; k + 1 < KP; k++) { const ax = p[k * 2], ay = p[k * 2 + 1], dx = p[k * 2 + 2] - ax, dy = p[k * 2 + 3] - ay, f = clamp(((x - ax) * dx + (y - ay) * dy) / Math.max(1e-14, dx * dx + dy * dy)), d = Math.hypot(ax + dx * f - x, ay + dy * f - y); if (d < b) b = d; } return b; };
  const box = p => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let k = 0; k < KP; k++) { a = Math.min(a, p[k * 2]); c = Math.max(c, p[k * 2]); b = Math.min(b, p[k * 2 + 1]); d = Math.max(d, p[k * 2 + 1]); } return [a - REACH, b - REACH, c + REACH, d + REACH]; };
  const covers = s => { const m = box(s.p); for (const c of thin[s.side]) if (!c.on && c.x > m[0] && c.x < m[2] && c.y > m[1] && c.y < m[3] && toLine(s.p, c.x, c.y) < REACH) c.on = true; }, share = s => (thin[s].length ? thin[s].reduce((n, c) => n + c.on, 0) / thin[s].length : 0);
  function recount() { for (const l of thin) for (const c of l) c.on = false; for (const s of ink.list) covers(s); covered = [share(0), share(1)]; }
  const count = s => ink.list.reduce((n, q) => n + (q.side === s), 0);
  /** Chalk marks: one short line for every stroke that could be there, thick where it begins and thin where it ends, the way the hairs run. */
  function mark(more) {
    const again = more === undefined; if (again) marks = []; const seed = again ? 7 : 31 + marks.length; let r = seed; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (const s of again ? [0, 1] : [more]) { const sg = s ? -1 : 1, sh = S.shape[s], open = thin[s].map(c => ({ x: c.x, y: c.y, v: again || !c.on ? 1 : 0 })), L = sh.x1 - sh.x0, row = [-0.98, -0.52, -0.06, 0.42]; for (let k = 0; k < 60; k++) for (const [n, q0] of row.entries()) {
      const x0 = sh.x0 - 0.001 + (k + n * 0.27 + 0.3 * rnd()) * 0.00116, u = (x0 - sh.x0) / L; if (u > 0.985) continue; const e = edge(sg * x0, 0); if (!e) continue; let x = x0, y = (e[0] + e[1]) / 2 + q0 * (e[1] - e[0]) / 2, l = (0.0052 + 0.0016 * smooth(0, 0.3, u) - 0.0012 * smooth(0.75, 1, u)) * (0.92 + 0.16 * rnd()); const C = [[x, y]]; for (let i = 0; i < 24; i++) { const a = grows(s, sg * x, y); x += Math.cos(a) * l / 24; y += Math.sin(a) * l / 24; if (beyond(sg * x, y) > 0) break; C.push([x, y]); } if (C.length < 15) continue;
      const p = resample2(C.map(([a, b]) => [sg * a, b])), m = box(p), at = open.filter(c => c.x > m[0] && c.x < m[2] && c.y > m[1] && c.y < m[3] && toLine(p, c.x, c.y) < REACH), fresh = at.filter(c => c.v); if (fresh.length < (again ? 7 : 5) || fresh.length < at.length * (again ? 0.56 : 0.34)) continue; for (const c of at) c.v = 0; const w = Array.from({ length: KP }, (_, i) => 1.15 - 0.85 * i / (KP - 1)); w[0] = 0.5; marks.push({ p, w, side: s, half: 0.000060, seed: rnd() * 9, blur: 0, tint: [0.96, 0.93, 0.87], a: 0, on: true });
    } }
    marks = marks.slice(0, chalk.max); marks.forEach((m, i) => chalk.put(i, m, m.a)); chalk.count = marks.length; if (again) settle();
  }
  /** Which marks are done: a stroke lies over most of it. */
  const ready = s => clamp(covered[s] >= 0.62 && marks.length && !marks.some(m => m.side === s && m.on) ? 1 : covered[s] / FULL);
  function settle() { for (const m of marks) { let n = 0; for (let k = 1; k < KP; k += 2) if (ink.list.some(s => s.side === m.side && Math.abs(s.p[0] - m.p[0]) < 0.014 && toLine(s.p, m.p[k * 2], m.p[k * 2 + 1]) < 0.00072)) n++; m.on = n < 4; }
    for (const s of [0, 1]) if (covered[s] > 0.2 && covered[s] < 0.62 && !marks.some(m => m.side === s && m.on)) mark(s); }
  /** KP points evenly along a way of [x, y], as one soft line: a hand shakes, a stroke does not. */
  function resample2(C, soft = 0) {
    const at = (A, n) => { const L = [0]; for (let i = 1; i < A.length; i++) L.push(L[i - 1] + Math.hypot(A[i][0] - A[i - 1][0], A[i][1] - A[i - 1][1])); const O = []; for (let m = 0, i = 0; m < n; m++) { const w = m / (n - 1) * L.at(-1); while (i < A.length - 2 && L[i + 1] < w) i++; const u = clamp((w - L[i]) / Math.max(1e-12, L[i + 1] - L[i])); O.push([A[i][0] + (A[i + 1][0] - A[i][0]) * u, A[i][1] + (A[i + 1][1] - A[i][1]) * u]); } return O; };
    let Q = at(C, KP * 2); for (let r = 0; r < soft; r++) Q = Q.map((p, i) => (i && i < Q.length - 1 ? [0, 1].map(c => (Q[i - 1][c] + 2 * p[c] + Q[i + 1][c]) / 4) : p)); return at(Q, KP).flat();
  }

  // ---- the cup: it stands on her forehead, just above the brow she works on
  const cup = o.model('pigment_cup'), cupInk = cup.getObjectByName('cup_ink'); cup.visible = false; ctx.onHead.add(cup); const cupAt = V(), side = () => o.side();
  const placeCup = () => { const s = side(), sg = s ? -1 : 1, x = sg * (S.shape[s].x0 + 0.0045), e = S.edge(s, 0.1), q = { b: [0, 0, 0], p: [0, 0, 0], n: [0, 0, 1] }; if (!P.land(x, e[1] + 0.0125, q)) return; const w = ctx.touch.onto(V(q.p[0], q.p[1], 0.2)), n = V(...q.n).normalize(); cup.scale.setScalar(0.86); cup.position.copy(w).addScaledVector(n, -0.0003); cup.quaternion.setFromUnitVectors(V(0, 0, 1), n); cupAt.copy(w).addScaledVector(n, 0.0040); };
  const atCup = c => cup.visible && c.ray.distanceToPoint(world(cupAt.clone())) < 0.0068;
  // ---- one drop of blood, as small as the point of a pin
  const bead = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshPhysicalMaterial({ color: '#7a0d0a', roughness: 0.10, clearcoat: 1, clearcoatRoughness: 0.04, transparent: true })); bead.visible = false; bead.renderOrder = 6; ctx.onHead.add(bead);
  const bleed = (x, y) => { drop = { x, y, t: -0.5, r: 0.00016 + 0.00007 * ctx.rand(), gone: 0 }; bled++; };

  const on3 = (x, y) => { const q = { b: [0, 0, 0], p: [0, 0, 0], n: [0, 0, 1] }; return P.land(x, y, q) ? V(...q.p) : V(x, y, P.eyes.L.z); };

  // ---- the pen
  /** What a stroke of the hand becomes: as long as it is, thin at both ends, never twice the same. C: the way of the pen. */
  const shape = (q, C) => {
    const l = q.long, k0 = 0.35 + 0.2 * q.rnd; q.p = resample2(C, 3); const n = KP - 1, dx = q.p[n * 2] - q.p[0], dy = q.p[n * 2 + 1] - q.p[1], bow = q.bow * smooth(0.002, 0.006, l); for (let k = 1; k < n; k++) { const f = k / n, b = 4 * f * (1 - f) * bow * (1 + 0.3 * (f - 0.5)); q.p[k * 2] -= dy * b; q.p[k * 2 + 1] += dx * b; }
    for (let k = 0; k < KP; k++) { const f = k / n; q.w[k] = (k0 + (1 - k0) * smooth(0, 0.14, f)) * Math.pow(Math.max(0, 1 - Math.pow(f, 3.2)), 0.6) * (1 + 0.10 * Math.sin(f * 7 + q.seed * 5)) + 0.10 * (1 - f); }
  };
  const begin = (x, y, s, k, many) => {
    const seed = ctx.rand() * 60, rnd = ctx.rand(), dens = clamp(0.40 + load * 3, 0, 1) * (0.86 + 0.14 * ctx.rand()); return { seed, rnd, side: s, k, pig: IDS.indexOf(pig), tint: tintOf(pig), half: 0.000088 + 0.000024 * rnd, dens, fresh: 1, blur: 0, bow: (s ? 1 : -1) * (0.030 + 0.045 * ctx.rand()) * (ctx.rand() < 0.12 ? -0.6 : 1), long: 0, p: new Array(KP * 2).fill(0), w: new Array(KP).fill(0), x, y, reach: many ? 0.88 + 0.24 * ctx.rand() : 1, off: [0, 0], turn: 0 };
  };
  const wipeable = h => { const q = wax.index(h.x, h.y); return q >= 0 && wax.free[q] > 0.2; };
  const pen = {
    down(c) {
      live = null; if (atCup(c)) { dip = 0.45; load = 1; dipped = 1; feel.tick('soft'); audio.play('lash_dip', { intensity: 0.7, position: world(cupAt.clone()) }); return true; }
      const h = spot(c); if (!h) return false; const out = outside(h.x, h.y); if (out > 0.012 || !wipeable(h)) return false; if (wax.type === 'creme' && wax.volume > 2e-9) { nudge('Veeg eerst de crème weg met het watje.'); return true; } if (out > 0.0022) { nudge('Blijf in de wenkbrauw. Daar horen de streepjes.'); return true; }
      if (load <= 0.015) { nudge(dipped ? 'Het pennetje is leeg. Doop het even in het potje.' : 'Doop het pennetje eerst in het potje met pigment.'); feel.shine(world(cupAt.clone()), 0.009); return true; } if (ink.full) { nudge('Zo is het vol genoeg.'); return true; }
      if (wax.type !== 'inkt') { wax.clear(); wax.kind('inkt', wet()); } o.free(); const s = h.x >= 0 ? 0 : 1, four = c.set.hoe === 'vier', g0 = grows(s, h.x, h.y), sg = s ? -1 : 1; live = { s, C: [[h.x, h.y]], list: [], done: false, seed: ctx.rand() * 60, over: 0 };
      for (const k of four ? [0, 1, -1, 2] : [0]) { const q = begin(h.x, h.y, s, k, four); if (k) { const d = k * (0.00112 + 0.00022 * (ctx.rand() - 0.5)), a = g0 - Math.PI / 2, x = h.x + sg * Math.cos(a) * d + (ctx.rand() - 0.5) * 0.0003, y = h.y + Math.sin(a) * d + (ctx.rand() - 0.5) * 0.0005; if (beyond(x, y) > 0.0002 || !wipeable({ x, y }) || ink.list.some(e => e.side === s && Math.abs(e.p[0] - x) < 0.011 && toLine(e.p, x + sg * Math.cos(g0) * 0.002, y + Math.sin(g0) * 0.002) < 0.00036)) continue; q.off = [x - h.x, y - h.y]; q.turn = sg * wrap(grows(s, x, y) - g0) * 0.8 + (ctx.rand() - 0.5) * 0.07; } live.list.push(q); }
      if (numb[s] < 0.6 && !felt) { felt = true; ui.say('Au, dat voel ik wel. Misschien eerst wat verdovende crème?', 3.4); } const pain = 1 - numb[s]; face.both('browDown', 0.03 + 0.16 * pain, 0.1); face.both('eyeSquint', 0.06 + 0.30 * pain, 0.1); return true;
    },
    move(c) {
      if (!live) return; const h = spot(c); if (!h) return; const L = live, C = L.C, was = C.at(-1), x = was[0] + (h.x - was[0]) * 0.7, y = was[1] + (h.y - was[1]) * 0.7, d = Math.hypot(x - was[0], y - was[1]); skin.dents[3].set({ point: { rest: h.rest }, radius: 0.0030, depth: 0.00028 + 0.00012 * Math.min(1, c.speed * 8) }); if (L.done || d < 0.00008) { audio.loop('brow_brush', false); return; } if (outside(x, y) > 0.0030) return;
      C.push([x, y]); const long = (L.long = (L.long || 0) + d); last.lerp(V(x - was[0], y - was[1]).normalize(), 0.35).normalize(); if (long < 0.0004) return;
      for (const q of L.list) { const co = Math.cos(q.turn), si = Math.sin(q.turn), W = C.map(([a, b]) => { const u = (a - C[0][0]) * q.reach, v = (b - C[0][1]) * q.reach; return [C[0][0] + q.off[0] + u * co - v * si, C[0][1] + q.off[1] + u * si + v * co]; }); q.long = long * q.reach; if (q.k) { const n = W.findIndex(([a, b], i) => i > 1 && beyond(a, b) > 0.0001); if (n > 0 && W.length - n > 0) { if (n < 4 && q.i === undefined) continue; W.length = Math.max(3, n); q.long *= n / C.length; } } shape(q, W); if (q.i === undefined) q.i = ink.add(q); else ink.put(q.i); }
      for (const q of L.list) { const e = KP * 2 - 2, X = q.p[e], Y = q.p[e + 1]; for (let k = 0; k < 3; k++) { const a = ctx.rand() * 6.28, f = 0.0007 * Math.sqrt(ctx.rand()); wax.film(X + Math.cos(a) * f, Y + Math.sin(a) * f, 0.00035 + 0.00055 * ctx.rand() * ctx.rand(), 0.000018 + 0.000030 * ctx.rand(), L.seed, 0.45); } } audio.loop('brow_brush', true, { intensity: clamp(0.16 + c.speed * 5, 0, 0.55), position: h.point }); if ((L.beat = (L.beat || 0) + d) > 0.0012) { L.beat = 0; feel.tick('soft'); }
      if (long >= LONG) { L.done = true; audio.loop('brow_brush', false); }   // longer than a hair is no hair
    },
    up() {
      audio.loop('brow_brush', false); skin.dents[3].off(); face.rest(0.4); const L = live; live = null; if (!L) return; const s = L.s; if ((L.long || 0) < SHORT) { while (L.list.some(q => q.i !== undefined)) { L.list.find(q => q.i === ink.list.length - 1).i = undefined; ink.pop(); } nudge('Trek een streepje, met de haartjes mee.'); return; }
      // a line of the row that the edge of the brow cut off to a stub is no hair
      if (L.list.some(q => q.k && q.i !== undefined && q.long < 0.0030)) { const keep = L.list.filter(q => q.i !== undefined && (!q.k || q.long >= 0.0030)); while (L.list.some(q => q.i !== undefined)) { L.list.find(q => q.i === ink.list.length - 1).i = undefined; ink.pop(); } L.list = keep; for (const q of keep) q.i = ink.add(q); }
      let sore = 0; for (const q of L.list) { if (q.i === undefined) continue; const m = q.p[KP], y = q.p[KP + 1]; let n = 0; for (const e of ink.list) if (e !== q && e.side === s && !L.list.includes(e) && Math.abs(e.p[0] - q.p[0]) < 0.012 && toLine(e.p, m, y) < 0.00045) n++; const most = L.list.length > 1 ? 3 : 2; if (n >= most) { q.blur = clamp((n - most + 1) * 0.28); sore += n - most + 1; ink.put(q.i); } covers(q); }   // too much in one spot: the pigment runs in the skin, the strokes lose their edge, and it is sore
      covered[s] = share(s); smeared[s] = 1; load = Math.max(0, load - (L.list.length > 1 ? 0.135 : 0.075)); settle(); const pt = L.list[0].p, at = (k, r, a) => skin.paint('red', { rest: on3(pt[k * 2], pt[k * 2 + 1]) }, r, a, { hardness: 0.05, mode: 'add' }); for (const k of [2, 6, 10]) at(k, 0.0040 + 0.0008 * L.list.length, (0.05 + 0.018 * L.list.length + 0.05 * Math.min(3, sore)) * (1 - 0.25 * deep)); skin.fade('red', 90);
      if (sore && heavy < 2) { heavy++; nudge('Hier zit genoeg. Zoek een plekje waar het nog dun is.'); } if (bled < 2 && !drop && (ctx.rand() < 0.05 + 0.12 * Math.min(1, sore) || (!bled && count(s) >= 13))) bleed(pt[(3 + Math.floor(ctx.rand() * 5)) * 2], pt[(3 + Math.floor(ctx.rand() * 5)) * 2 + 1]); feel.tick('click');
      if (load <= 0.015) ui.label('Het pennetje is leeg', null, 1.6, 'leeg');
    }
  };
  // ---- a second layer over the strokes: they take up a little more
  const brush = paste('inkt', wet, null, 0.00015), balmLook = (h, c) => { const s = h.x >= 0 ? 0 : 1, u = uOf(s, h.x), e = edge(h.x, 0.004); if (!e || h.y < e[0] - 0.004 || h.y > e[1] + 0.004) return; const w = 0.0050 / (S.shape[s].x1 - S.shape[s].x0) * BINS; for (let k = 0; k < BINS; k++) if (Math.abs((u * BINS) - k - 0.5) < w) balm[s * BINS + k] = 1; };
  const masker = { down(c) { if (!ink.list.length) { nudge('Trek eerst een paar streepjes.'); return !!spot(c); } if (wax.type === 'creme' && wax.volume > 2e-9) { nudge('Veeg eerst de crème weg met het watje.'); return true; } if (layer !== 1) { layer = 1; laid = [0, 0]; soaked = [0, 0]; } return brush.down(c); }, move: c => brush.move(c), up: c => brush.up(c) };
  const bud = {
    down(c) { const h = spot(c); if (!h) return false; if (wax.volume > 2e-9) { nudge('Veeg eerst met het watje schoon.'); return true; } this.on = true; this.move(c); return true; },
    move(c) { const h = spot(c); if (!h || !this.on) return; if (outside(h.x, h.y) < 0.006) { skin.paint('oil', { rest: h.rest }, 0.0046, Math.min(0.30, 0.05 + c.moved * 50), { hardness: 0.1, from: c.prev }); skin.paint('red', { rest: h.rest }, 0.0050, Math.min(0.03, c.moved * 3), { mode: 'wipe', hardness: 0.1 }); skin.fade('oil', 75); balmLook(h); } skin.dents[3].set({ point: { rest: h.rest }, radius: 0.0045, depth: 0.00045 }); audio.loop('brow_gel', c.speed > 0.01, { intensity: clamp(0.15 + c.speed * 3, 0, 0.5), position: h.point }); },
    up() { this.on = false; audio.loop('brow_gel', false); skin.dents[3].off(); }
  };
  const hands = { verdoof: paste('creme', null, null, 0.00055), pen, masker, balsem: bud };

  // ---- the tasks
  const LESS = 3e-10, clean = s => wax.type !== 'inkt' && wax.type !== 'creme' ? 1 : wax.vol[s] < LESS ? 1 : 0, left = s => (wax.vol[s] < LESS ? 1 : clamp(1 - wax.vol[s] / Math.max(LESS * 4, most[s])) * 0.99), most = [0, 0], balmed = s => { let n = 0; for (let k = 0; k < BINS; k++) n += balm[s * BINS + k]; return clamp(n / (BINS * 0.88)); };
  const need = () => ctx.asked('blad').length > 0, wants = q => Object.defineProperty(q, 'opt', { get: () => !need(), enumerable: true, configurable: true });
  const tasks = per => [
    wants(per({ id: 'creme', text: 'Smeer verdovende crème op beide wenkbrauwen.', tool: 'verdoof', each: s => { if (wax.type === 'creme') creamed[s] = Math.max(creamed[s], clamp(cover(s) / 0.86)); return numb[s] >= 0.85 || dipped ? 1 : creamed[s]; } })),
    wants({ id: 'werkt', text: () => 'Laat de crème even werken. ' + Math.round(clamp(two(s => numb[s]) / 0.85) * 100) + '%', goal: () => (dipped ? 1 : two(s => creamed[s]) < 1 ? 0 : wax.type !== 'creme' || wax.volume < 2e-9 ? 1 : clamp(Math.min(...numb) / 0.85)) }),
    wants(per({ id: 'eraf', text: 'Veeg de crème eraf met het watje.', tool: 'watje', each: s => (dipped ? 1 : creamed[s] < 1 || creamed[1 - s] < 1 ? 0 : wax.type === 'creme' ? left(s) : 1) })),
    wants({ id: 'doop', text: 'Kies een kleur en doop het pennetje in het potje.', tool: 'pen', goal: () => dipped }),
    wants(per({ id: 'streep', text: () => (dipped && load <= 0.015 ? 'Het pennetje is leeg. Doop het even in het potje.' : covered[side()] < 0.12 ? 'Trek streepjes op de dunne plekken, met de haartjes mee.' : covered[side()] < FULL * 0.72 ? 'Mooi. Nog meer streepjes, waar het lijntje licht is.' : 'Nog een paar streepjes, dan is deze vol.'), tool: 'pen', each: ready })),
    wants(per({ id: 'dep', text: 'Veeg het natte pigment weg. Kijk hoe vol het wordt.', tool: 'watje', each: s => (ready(s) < 1 || !count(s) ? 0 : layer === 1 ? 1 : left(s)) })),
    { id: 'laagje', opt: true, get tool() { return layer === 1 && two(s => soaked[s]) >= 1 ? 'watje' : 'masker'; }, text: () => (two(s => laid[s]) < 1 ? 'Strijk nog een dun laagje pigment over de streepjes.' : two(s => soaked[s]) < 1 ? 'Laat het laagje even intrekken.' : 'Veeg het laagje weg.'), goal: () => (layer === 2 || (hand !== 'masker' && layer !== 1 && (balmed(0) > 0 || balmed(1) > 0 || two(ready) >= 1)) ? 1 : layer !== 1 ? 0 : 0.4 * two(s => laid[s]) + 0.3 * two(s => soaked[s]) + 0.29 * (two(s => soaked[s]) >= 1 ? two(left) : 0)) },
    wants(per({ id: 'balsem', text: () => (layer ? 'Tot slot een dun laagje balsem, met het wattenstaafje.' : 'Dun laagje balsem erop. Meer kleur? Neem dan eerst nog een laagje pigment.'), tool: 'balsem', each: balmed }))
  ];
  const tools = pose => ({
    verdoof: { name: 'Verdovende crème', icon: 'kwast', model: 'tint_brush', radius: 0.0036, pose: pose({ steep: 0.5 }) },
    pen: { name: 'Microblade-pen', icon: '<path d="M25 4l3 3-13 13-3-3zM12 17l3 3-3 3-3-3z"/><path d="M9 20l-4 5M10.500 21.500l-4 5M12 23l-3 4.500"/>', model: 'microblade_pen', pose: held, settings: { kleur: { name: 'Pigment', def: suits, options: IDS.map(id => ({ id, name: PIGMENTS[id].name, colour: PIGMENTS[id].colour })) }, hoe: { name: 'Streepjes', options: [{ id: 'een', name: 'Per haartje' }, { id: 'vier', name: 'Rijtje van 4' }] } }, wheel: 'hoe' },
    masker: { name: 'Laagje pigment', icon: 'kwast', model: 'tint_brush', radius: 0.0036, pose: pose({ steep: 0.5 }) },
    balsem: { name: 'Balsem', icon: '<path d="M8 24L24 8"/><ellipse cx="25.500" cy="6.500" rx="4.200" ry="2.400" transform="rotate(-45 25.500 6.500)"/><ellipse cx="6.500" cy="25.500" rx="4.200" ry="2.400" transform="rotate(-45 6.500 25.500)"/>', model: 'cotton_bud', radius: 0.0044, pose: pose({ steep: 0.42 }) }
  });
  /** Held as a pen, the row of needles along the stroke. Into the cup when it is dipped. The slope follows softly: the hand hangs on it. */
  const tilt = {};
  function held(c) {
    const M = look.camera.matrixWorld, right = V().setFromMatrixColumn(M, 0), up = V().setFromMatrixColumn(M, 1), n = c.hit ? c.hit.normal.clone() : V().setFromMatrixColumn(M, 2), over = !live && atCup(c), into = dip > 0 || over, way = right.clone().multiplyScalar(last.x).addScaledVector(up, last.y); let p = c.hit ? c.hit.point.clone() : c.ray.at(0.15, V()), k = 0;
    if (into) { const a = V(0, 0, 1).applyQuaternion(cup.quaternion).transformDirection(ctx.touch.matrix ?? look.client.headMatrix); k = dip > 0 ? Math.sin(clamp(dip / 0.45) * Math.PI) : 0; p = world(cupAt.clone()).clone().addScaledVector(a, 0.0062 - 0.0066 * k); n.copy(a); }
    const want = handle(look.camera, n, into ? 0.48 : undefined), now = performance.now(), k2 = 1 - Math.exp(-(now - (tilt.at || 0)) / (into ? 70 : 130)); tilt.at = now; tilt.v ? tilt.v.lerp(want, k2).normalize() : (tilt.v = want);
    // in the cup the needles go to the far side: so the pen stays clear of the rim and the hand does not hang over it
    if (into) p.addScaledVector(tilt.v.clone().addScaledVector(n, -tilt.v.dot(n)).normalize(), -0.0018 * k);
    return { point: into ? p : p.addScaledVector(n, live ? 0.00002 : 0.0024), dir: tilt.v.clone().negate(), up: way, action: live ? 1 : 0 };
  }

  // ---- the hand round it: fetched when the step begins, the pen can work without it until then
  let mitt = null, asked = false; const fetchHand = () => { if (asked) return; asked = true; PenHand.make(ctx).then(h => { if (ctx.signal.aborted) return h.dispose(); mitt = api.mitt = h; }).catch(e => { asked = false; ctx.warn?.('pen hand', e); }); };

  const api = {
    hands, tasks, tools, chalk, PIGMENTS, TOOLS, get n() { return ink.list.length; }, get marks() { return marks; }, get thin() { return thin; }, get load() { return load; }, get drop() { return drop; }, get suits() { return suits; }, get covered() { return covered; }, cupAt: () => world(cupAt.clone()), get numb() { return numb; }, count,
    /** For looking at many clients: all marks drawn at once, a little uneven as a hand does. */
    quick(share2 = 1, id = suits) { pig = id; load = 1; dipped = 1; for (const m of marks) { if (ctx.rand() > share2) continue; const q = begin(0, 0, m.side, 0, false), j = () => (ctx.rand() - 0.5) * 0.0005, a = [j(), j()], z = [j(), j()]; q.fresh = 0.35; q.long = 0.006; const C = []; for (let k = 0; k < KP; k++) C.push([m.p[k * 2] + a[0] + (z[0] - a[0]) * k / KP, m.p[k * 2 + 1] + a[1] + (z[1] - a[1]) * k / KP]); shape(q, C); ink.add(q); } recount(); settle(); },
    enter() { on = true; fetchHand(); look4thin(); placeCup(); recolour(); }, leave() { on = false; live = null; pen.up(); bud.up(); smeared = [0, 0]; if (layer === 1) layer = two(q => soaked[q]) >= 1 ? 2 : 0; drop = null; bead.visible = false; cup.visible = false; chalk.count = 0; dip = 0; for (const s of ink.list) s.fresh = Math.min(s.fresh, 0.35); ink.list.forEach((s, i) => ink.draw.strength(i, ink.alpha(s))); }, hush() { chalk.count = 0; cup.visible = false; bead.visible = false; if (wax.type === 'creme' || wax.type === 'inkt') { wax.clear(); smeared = [0, 0]; } },
    pick(tool) { hand = tool; }, setting(tool, k, v) { if (tool === 'pen' && k === 'kleur' && PIGMENTS[v]) { pig = v; if (dipped && load > 0) load = 0; recolour(); return true; } },
    /** The cotton goes over it: the wet pigment goes, the strokes stay and are a little lighter than when they were just drawn. */
    wipe(h, r, k) {
      if (!on) return; if (drop && Math.hypot(drop.x - h.x, drop.y - h.y) < r) drop.gone = 1; ink.list.forEach((s, i) => { if (s.fresh > 0.351 && Math.hypot(s.p[KP] - h.x, s.p[KP + 1] - h.y) < r * 1.1) { s.fresh = 0.35 + (s.fresh - 0.35) * Math.exp(-k); ink.draw.strength(i, ink.alpha(s)); } });
      for (const s of [0, 1]) if (smeared[s] && wax.type === 'inkt' && wax.vol[s] > 0 && wax.vol[s] < LESS) { wax.clearSide(s); wax.upload(); feel.tick('click'); smeared[s] = 0; if (layer === 1 && soaked[s] >= 1) layer2(); if (ready(s) >= 1 && !shone[s]) { shone[s] = 1; reveal(s); } }
      if (wax.type === 'creme') for (const s of [0, 1]) if (wax.vol[s] > 0 && wax.vol[s] < LESS) { wax.clearSide(s); wax.upload(); feel.tick('click'); }
    },
    update(dt) {
      t += dt; if (dip > 0) dip -= dt; if (wax.type === 'creme') for (const s of [0, 1]) if (creamed[s] >= 1 && wax.vol[s] > LESS) numb[s] = Math.min(1, numb[s] + dt / 5.5); for (const s of [0, 1]) most[s] = wax.vol[s] > LESS ? Math.max(most[s], wax.vol[s]) : wax.vol[s] ? most[s] : 0;
      if (layer === 1) for (const s of [0, 1]) { if (wax.type === 'inkt') laid[s] = Math.max(laid[s], clamp(cover(s, 0.00006) / 0.80)); if (laid[s] >= 1 && soaked[s] < 1) { soaked[s] = Math.min(1, soaked[s] + dt / 3.2); smeared[s] = 1; ink.list.forEach((q, i) => { if (q.side === s && !q.twice) { q.dens = Math.min(1.14, q.dens + dt / 3.2 * 0.15); ink.draw.strength(i, ink.alpha(q)); } }); } }
      if (!on) return; const show = hand === 'pen' || hand === 'masker'; cup.visible = show; if (show) { if (cup.userData.s !== side() || (cup.userData.t = (cup.userData.t || 0) + dt) > 0.5) { cup.userData.s = side(); cup.userData.t = 0; } placeCup(); } const need3 = hand === 'pen' && dipped, pulse = 0.86 + 0.14 * Math.sin(t * 2.6); chalk.U.uShow.value = pulse; let any = false; marks.forEach((m, i) => { const g = need3 && m.on ? 0.62 : 0, a = m.a + (g - m.a) * (1 - Math.exp(-dt / 0.16)); if (Math.abs(a - m.a) > 1e-4) { m.a = Math.abs(a - g) < 0.004 ? g : a; chalk.strength(i, m.a); } any ||= m.a > 0.004; }); chalk.count = any ? marks.length : 0;
      const pi = look._.tools.name === 'microblade_pen' && look._.tools.holder.getObjectByName('pen_ink'); if (pi) { const k = Math.cbrt(clamp(load)); pi.visible = load > 0.01; pi.scale.set(0.5 + 0.5 * k, 0.7 + 0.3 * k, 0.4 + 0.6 * k); }
      if (drop) { drop.t += dt; if (drop.gone) drop.gone += dt * 6; const k = smooth(0, 1.6, drop.t) * (drop.gone ? Math.max(0, 2 - drop.gone) : 1), w = ctx.touch.onto(V(drop.x, drop.y, 0.2)); bead.visible = k > 0.02; bead.position.copy(w); bead.scale.set(drop.r * k, drop.r * k, drop.r * k * 0.8); if (drop.gone && k <= 0.02) { drop = null; bead.visible = false; } }
    },
    save() { return { load, pig, creamed: [...creamed], numb: [...numb], smeared: [...smeared], laid: [...laid], soaked: [...soaked], shone: [...shone], balm: Array.from(balm), dipped, layer, bled, felt, heavy }; },
    restore(d) {
      live = null; drop = null; bead.visible = false; dip = 0; load = d?.load ?? 0; pig = PIGMENTS[d?.pig] ? d.pig : suits; creamed = [...(d?.creamed || [0, 0])]; numb = [...(d?.numb || [0, 0])]; smeared = [...(d?.smeared || [0, 0])]; laid = [...(d?.laid || [0, 0])]; soaked = [...(d?.soaked || [0, 0])]; shone = [...(d?.shone || [0, 0])]; balm = Uint8Array.from(d?.balm || new Uint8Array(BINS * 2)); dipped = d?.dipped || 0; layer = d?.layer || 0; bled = d?.bled || 0; felt = !!d?.felt; heavy = d?.heavy || 0;
      if (on || ink.list.length) look4thin(); recolour();
    },
    facts() { const n = [count(0), count(1)]; if (ink.list.length && !thin[0].length && !thin[1].length) look4thin(); const use = new Map(); for (const s of ink.list) use.set(s.pig, (use.get(s.pig) || 0) + 1); const top = [...use].sort((a, b) => b[1] - a[1])[0]; return { n, dekking: n[0] + n[1] ? covered.map(v => +v.toFixed(3)) : [0, 0], pigment: top ? IDS[top[0]] : null }; },
    summary() { const f = this.facts(), k = f.dekking.map(v => clamp(v / 0.62)), lo = Math.min(...k), hi = Math.max(...k); return ink.list.length ? { key: 'microblading', good: clamp(0.55 + 0.45 * lo), text: 'Je ziet niet wat haar is en wat een streepje', did: 'voller gemaakt met fijne haarstreepjes', ...(lo < 0.45 && hi - lo > 0.25 ? { left: 'streepjes in de andere wenkbrauw' } : {}) } : null; },
    dispose() { this.leave(); mitt?.dispose(); mitt = null; chalk.dispose(); for (const g of [cup, bead]) { g.removeFromParent(); g.traverse(m => { m.geometry?.dispose(); }); } bead.material.dispose(); cupInk.material.dispose(); }
  };
  function layer2() { if (!smeared[0] && !smeared[1]) { layer = 2; for (const q of ink.list) q.twice = true; } }
  /** The moment it is done for: the wet pigment is gone, and there is a full brow. */
  function reveal(s) { const sg = s ? -1 : 1, x = sg * (S.shape[s].x0 + S.shape[s].x1) / 2, e = S.edge(s, 0.5); feel.tick('pop'); feel.shine(world(V(x, (e[0] + e[1]) / 2, P.eyes.L.z + 0.012)), 0.026); face.both('mouthSmile', 0.18, 0.5); o.after(2.2, () => face.rest(0.8)); }
  recolour(); return api;
}
