// The cuts of a barber: how long the hair is on top, at the sides and in the nape, how it lies, and which style that is.
// Nothing here changes any hair. The steps (steps.js), the reaction of the client (clients/common.js) and the demands (salon/eisen.js) all look with the same eyes.
import * as F from './fade.js';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mid = l => (l.length ? l.sort((a, b) => a - b)[l.length >> 1] : 0);
const inner = g => (g.hair?.raw ?? g.hair)?._ ?? null;

/** Where a place on the head belongs: 'top', 'side', 'nape' or null in between. x, y, z from the middle of the head. */
export const partOf = (x, y, z) => (y + 0.12 * Math.max(0, z) > 0.058 ? 'top' : z < -0.045 && y < -0.045 ? 'nape' : Math.abs(x) > 0.045 && y < 0.022 && z > -0.05 ? 'side' : null);

/** Lengths in cm (half of the hair is longer) and how much of each part is short enough already. want: { top, side, nape } in cm. */
export function lengths(g, want = {}) {
  const I = inner(g); if (!I) return null; const T = I.strands, c = I.sim.centre, l = { top: [], side: [], nape: [] }, R = T.root;
  const ear = want.nape == null || want.nape > 1.5, tuft = (want.side ?? 1) + 3; let n = 0, left = 0;   // locks that the clippers missed: far longer than the sides, below the line where the top begins (a mullet keeps them behind)
  for (let s = 0; s < T.count; s += 5) { if (T.fine?.[s]) continue; const x = R[s * 3] - c[0], y = R[s * 3 + 1] - c[1], z = R[s * 3 + 2] - c[2], p = partOf(x, y, z), m = T.cut(s) * 100; if (p) l[p].push(m); if (y < 0.015 && (!ear || (Math.abs(x) > 0.045 && z > -0.03))) { n++; if (m > tuft) left++; } }
  const done = {}; for (const k in l) { const m = k === 'nape' && want.nape <= 1.5 ? Math.max(want.nape, want.side ?? 0) : want[k]; done[k] = m == null || !l[k].length ? null : l[k].filter(x => x < m + Math.max(0.25, m * 0.22)).length / l[k].length; }
  return { top: mid(l.top), side: mid(l.side), nape: mid(l.nape), done, rest: n ? left / n : 0 };
}

/** How the hair on top lies: means over the front and the top of her head. stand: how high the front stands (cm); x, z: where it goes; apart: away from the middle on both sides. */
export function lies(g) {
  const I = inner(g); if (!I) return null; const S = I.sim, c = S.centre, r = S.r, M = S.M, o = { stand: 0, x: 0, z: 0, apart: 0, hold: 0, mess: 0, form: 0 }; let n = 0, f = 0, h = 0;
  for (let k = 0; k < S.G; k++) {
    if (S.mode[k] === 2 || S.mean[k] < 0.02) continue; const a = k * M * 3, x = r[a] - c[0], y = r[a + 1] - c[1], z = r[a + 2] - c[2]; if (y + 0.12 * Math.max(0, z) < 0.058 || z < -0.05) continue;
    let i = 1; while (i < M - 1 && S.a[i] < Math.min(0.05, S.mean[k] * 0.8)) i++; const X = r[a + i * 3] - r[a], Y = r[a + i * 3 + 1] - r[a + 1], Z = r[a + i * 3 + 2] - r[a + 2], l = 1 / (Math.hypot(X, Y, Z) || 1); n++;
    o.x += X * l; o.z += Z * l; o.form += S.way.form[k]; o.mess += S.way.mess[k]; o.hold += Math.max(S.way.wax[k], S.hold[k * M + 4]); if (Math.abs(x) > 0.008) { h++; o.apart += X * l * Math.sign(x); } if (z > 0.035) { f++; let d = 0; for (let j = 1; j < M && S.a[j] <= S.mean[k]; j += 2) d = Math.max(d, Math.min(S.a[j], S.head.sample(r[a + j * 3], r[a + j * 3 + 1], r[a + j * 3 + 2]))); o.stand += d * 100; }
  }
  if (!n) return { ...o, n: 0 }; for (const k of ['x', 'z', 'form', 'mess', 'hold']) o[k] /= n; o.apart /= h || 1; o.stand /= f || 1; o.n = n; const P = I.S.part; o.line = P ? ((P.a[0] + P.b[0]) / 2 - c[0]) * 100 : 0; return o;
}

/** 0..1: how much of the hair on top hangs down over the sides, where the clipper has to go. */
export function hangs(g) {
  const I = inner(g); if (!I) return 0; const S = I.sim, c = S.centre, M = S.M; let n = 0, h = 0;
  for (let q = 0; q < S.G; q++) { const o = q * M * 3; if (S.root[q * 3 + 1] - c[1] < 0.03 || S.mode[q] === 2 || S.mean[q] < 0.02) continue; n++; for (let j = 2; j < M && S.a[j] <= S.mean[q]; j++) if (S.p[o + j * 3 + 1] - c[1] < 0.018 && S.p[o + j * 3 + 2] - c[2] > -0.06) { h++; break; } }
  return n ? h / n : 0;
}

/** The clipper's own look at a fade (fade.js), or as much of it as can be seen without. */
export function fade(g, L) {
  try { const f = F.fadeState?.(g); if (f) return f; } catch { /* the clipper cannot tell yet */ }
  const I = inner(g); if (!I) return null; const T = I.strands, c = I.sim.centre, R = T.root; let n = 0, b = 0; for (let s = 0; s < T.count; s += 7) { const x = R[s * 3] - c[0], y = R[s * 3 + 1] - c[1], z = R[s * 3 + 2] - c[2]; if ((Math.abs(x) > 0.05 && y < -0.005 && z > -0.05) || (z < -0.045 && y < -0.065)) { n++; if (T.cut(s) < 0.0016) b++; } }
  return { bald: n ? b / n : 0, smooth: 1, height: null, even: 1, top: (L?.top ?? 0) * 10, side: (L?.side ?? 0) * 10, nape: (L?.nape ?? 0) * 10, guess: true };
}

/** 0..1: how much it looks like a style. L: lengths(), D: lies() */
const LIKE = {
  kuif: (L, D) => smooth(1.35, 2.05, D.stand) * smooth(0.05, -0.25, D.z) * smooth(0.55, 0.25, Math.abs(D.x)),
  midden: (L, D) => smooth(0.12, 0.36, D.apart) * smooth(0.26, 0.13, Math.abs(D.x)) * smooth(1.9, 1.1, Math.abs(D.line)),
  opzij: (L, D) => smooth(0.13, 0.26, Math.abs(D.x)),
  achter: (L, D) => smooth(-0.35, -0.7, D.z) * smooth(2.2, 1.6, D.stand),
  voren: (L, D) => smooth(0.15, 0.5, D.z),
  buzz: L => smooth(2.0, 1.45, L.top) * smooth(1.0, 0.5, Math.abs(L.top - L.side)),
  mullet: (L, D) => smooth(1.5, 3.2, L.nape - L.side) * smooth(2, 3.2, L.top - L.side) * (0.5 + 0.5 * D.form),
};
export const STYLES = Object.keys(LIKE);
export const like = (k, L, D) => (LIKE[k] && L && D ? LIKE[k](L, D) : 0);

/** Everything at once, for a wish: { stijl, top, side, nape, fade }. Small enough to be kept with the game. */
export function look(g, W = {}) {
  const L = lengths(g, W), D = lies(g); if (!L || !D) return null; const f = fade(g, L), all = Object.fromEntries(STYLES.map(k => [k, +like(k, L, D).toFixed(2)])), r = v => Math.round(v * 100) / 100;
  return { top: r(L.top), side: r(L.side), nape: r(L.nape), done: L.done, rest: r(L.rest), bald: r(f?.bald ?? 0), smooth: r(f?.smooth ?? 0), least: r(f?.least ?? 0), bare: W.fade ? r(F.bareOf(g, W.fade)) : 0, even: r(f?.even ?? 0), height: f?.height ?? null, guess: !!f?.guess, stand: r(D.stand), x: r(D.x), z: r(D.z), hold: r(D.hold), hang: r(hangs(g)), mess: r(D.mess), like: all, lijkt: W.stijl ? all[W.stijl] ?? 1 : 0 };   // 'natuur': her own curls, only the sides count
}
/** Which style is it, if any? For the card at the end. */
export const called = g => { const L = lengths(g), D = lies(g); if (!L || !D) return null; if (like('buzz', L, D) > 0.7) return 'buzz'; if (D.form < 0.5) return null; if (like('mullet', L, D) > 0.7) return 'mullet'; let best = null, top = 0.6; for (const k of ['kuif', 'midden', 'opzij', 'achter', 'voren']) { const v = like(k, L, D); if (v > top) { top = v; best = k; } } return best; };
