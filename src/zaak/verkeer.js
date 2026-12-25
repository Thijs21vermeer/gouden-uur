// Who goes where, and when. The clients know of each other, of the player and of the furniture: nobody walks through anybody or anything.
//   const v = new Verkeer(zaak)                      reads zaak.ruimte.dingen, zaak.mensen, zaak.loper, zaak.deur and the floor of plekken.js
//   await v.ga(M, [x, z], { tempo, eind, via })      M walks there: true on arrival. She stays seated, slows down, waits, goes round or steps aside when somebody is in the way
//   v.stap(dt)   once per step, before the bodies move       v.lijven   [{ id, x, z, r }] where everybody is now       v.kan(a, b, zonder)   is there a way, with everybody as they sit and stand
//
// A walk of mens.js is known from beginning to end before the first step (Mens.proef). So a new walk is laid next to the walks and the bodies that are already there, moment by moment, and only
// taken when it stays clear of them. What cannot be known, the player, is looked at again seven times a second.
import { Ruimte } from './lopen.js';

const RUIM = 0.30, WENS = 0.42, LIJF = 0.30, OM = LIJF - RUIM + 0.012, LAAG = 0.065, NAUW = 0.255, C = 0.07, D = Math.PI / 180, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));   // hard limit to furniture, what she likes to keep, half of a person, size of a cell

const achter = (x, z) => x > -5.9 && x < -3.0 && z > 0.27;   // behind the counter: no place for a client
const blad = (x, z) => z > -3.11 ? Math.hypot(x + 6.66, z + 3.11) - 1.08 : 9, zwaai = (x, z) => blad(x, z) < 0.30;   // where the street door swings: only for who goes through it

export class Verkeer {
  constructor(zaak) { this.z = zaak; this.taken = new Map(); this.lijven = []; this.t = 0; this.teken = ''; this.kaart = null; this.sp = { x: 0, z: 0, vx: 0, vz: 0 }; this.poort = { kant: 0, wie: new Set() }; }

  // ---- the floor ----------------------------------------------------------------------------------------------------
  /** Everything that stands, with the doors as they are when somebody passes: open. The mouldings on the wall take 3 cm of the room. The hands pass over what is low (a seat, the coffee table), so there she may come nearer. Made again when a thing has moved or was bought. */
  veld() {
    const z = this.z, L = z.ruimte.dingen.filter(o => !/^deur/.test(o.id)), key = L.map(o => `${o.id}${o.x.toFixed(2)},${o.z.toFixed(2)}${o.uit ? '-' : ''}`).join(); if (key === this.teken) return this.kaart; this.teken = key;
    const H = z.halM, floor = [...z.ruimte.vloer], doors = []; if (H?.STOEP) floor.push(H.STOEP); const d = z.deur; if (d?.as) { const was = d.hoek; let a = d.wijd; if (a == null) { d.open(1); a = d.wijd = d.side * d.hoek; d.open(z.deurK || 0); } doors.push({ id: 'blad', x: d.as.x + Math.sin(a) * d.side * d.breed / 2, z: d.as.z + Math.cos(a) * d.side * d.breed / 2, b: 0.06, d: d.breed, draai: a / D }); }
    for (const b of H?.BOTS || []) if (b.deur === 'straat') doors.push({ id: 'straatblad', x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2, b: b.x1 - b.x0, d: b.z1 - b.z0 });
    if (d) doors.push({ id: 'post', x: -2.47, z: -0.93, r: 0.06 });   // she comes along the wall and turns into the doorway: a little wider round the post, for her hand
    const T = L.filter(o => !o.uit).map(o => (o.id === 'balie' ? { ...o, b: o.b + 0.06, d: o.d + 0.06 } : o)), laag = o => o.h < 0.6 || /^(bank|fauteuil|tafel)/.test(o.id), rand = z.ruimte.rand - 0.03, A = new Ruimte(floor, [...T.filter(o => !laag(o)), ...doors], rand), B = new Ruimte(floor, T.filter(laag), rand), R = { kader: A.kader, vrij: (x, z) => Math.min(A.vrij(x, z), B.vrij(x, z) + LAAG) }, [x0, z0, x1, z1] = R.kader, W = Math.ceil((x1 - x0) / C) + 1, N = Math.ceil((z1 - z0) / C) + 1; return (this.kaart = { R, x0, z0, W, N, v: new Float32Array(W * N).fill(NaN) });
  }
  /** Work the floor out beforehand, so that the first walk does not have to. */
  warm() { const K = this.veld(); for (let n = 0; n < K.v.length; n++) if (K.v[n] !== K.v[n]) K.v[n] = K.R.vrij(K.x0 + (n % K.W) * C, K.z0 + Math.floor(n / K.W) * C); }
  /** Room round a point: metres to the nearest thing. */
  vrij(x, z) {
    const K = this.kaart || this.veld(), u = clamp((x - K.x0) / C, 0, K.W - 1.001), v = clamp((z - K.z0) / C, 0, K.N - 1.001), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, at = n => { const q = K.v[n]; return q === q ? q : (K.v[n] = K.R.vrij(K.x0 + (n % K.W) * C, K.z0 + Math.floor(n / K.W) * C)); }, n = j * K.W + i;
    return (at(n) * (1 - f) + at(n + 1) * f) * (1 - g) + (at(n + K.W) * (1 - f) + at(n + K.W + 1) * f) * g;
  }
  /** A flowing line from a to b over the floor, clear of the things and of the round bodies `om`; null when there is none. eerst: the way she is going already, [dx, dz]; vrij: another measure of the room, for the player, who is thinner and has no hands. */
  pad(a, b, om = [], { eerst = null, r = RUIM, klant = false, vrij = null } = {}) {
    const K = this.veld(), { W, N, x0, z0 } = K, size = W * N, nr = om.length, ox = new Float64Array(nr), oz = new Float64Array(nr), or = new Float64Array(nr); om.forEach((o, i) => { ox[i] = o.x; oz[i] = o.z; or[i] = o.r; });
    const mijn = klant && !achter(...a) && !achter(...b), langs = klant && !zwaai(...a) && !zwaai(...b) && a[1] > -3.11 && b[1] > -3.11, free = (x, z) => { let d = mijn && achter(x, z) ? -1 : vrij ? vrij(x, z) : this.vrij(x, z); if (langs) d = Math.min(d, blad(x, z)); for (let i = 0; i < nr; i++) { const u = x - ox[i], v = z - oz[i], q = or[i] + d; if (u * u + v * v < q * q) d = Math.sqrt(u * u + v * v) - or[i]; } return d; };
    if (this._n !== size) { this._n = size; this._k = new Float32Array(size); this._f = new Int32Array(size); this._r = new Float32Array(size); this._h = new Float32Array(size * 4); this._i = new Int32Array(size * 4); } const cost = this._k.fill(Infinity), from = this._f.fill(-1), seen = this._r.fill(NaN), hc = this._h, hi = this._i; let len = 0;
    const X = n => x0 + (n % W) * C, Z = n => z0 + ((n / W) | 0) * C, room = n => { let v = seen[n]; if (v !== v) seen[n] = v = free(X(n), Z(n)); return v; };
    const push = (n, c) => { if (len >= hc.length) return; let k = len++; while (k) { const p = (k - 1) >> 1; if (hc[p] <= c) break; hc[k] = hc[p]; hi[k] = hi[p]; k = p; } hc[k] = c; hi[k] = n; }, pop = () => { const n = hi[0], c = hc[--len], m = hi[len]; let k = 0; for (;;) { let s = 2 * k + 1; if (s >= len) break; if (s + 1 < len && hc[s + 1] < hc[s]) s++; if (c <= hc[s]) break; hc[k] = hc[s]; hi[k] = hi[s]; k = s; } hc[k] = c; hi[k] = m; return n; };
    // near a seat, a counter or the chair she stands closer to things than she would walk past them
    const fa = Math.max(free(a[0], a[1]) - 0.03, 0.02), fb0 = free(b[0], b[1]), fb = Math.max(fb0 - 0.03, 0.03), limit = (x, z) => { let q = r; const da = Math.hypot(x - a[0], z - a[1]), db = Math.hypot(x - b[0], z - b[1]); if (da < 0.45) q = Math.min(q, fa + da * 0.25); if (db < 0.45) q = Math.min(q, fb + db * 0.25); return q; }; if (fb0 < 0.04) return null;
    const h = n => Math.hypot(X(n) - b[0], Z(n) - b[1]), ci = Math.round((a[0] - x0) / C), cj = Math.round((a[1] - z0) / C); for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const u = ci + i, v = cj + j; if (u < 0 || v < 0 || u >= W || v >= N) continue; const n = v * W + u, l = Math.hypot(X(n) - a[0], Z(n) - a[1]); if (room(n) >= limit(X(n), Z(n))) { cost[n] = l; push(n, l + h(n)); } }
    let end = -1; while (len) {
      const n = pop(), g = cost[n]; if (seen[n] < -90) continue; if (h(n) < C * 0.75) { end = n; break; } const i = n % W, j = (n / W) | 0;
      for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { if (!u && !v) continue; const p = i + u, q = j + v; if (p < 0 || q < 0 || p >= W || q >= N) continue; const m = q * W + p, f = room(m); if (f < r && f < limit(X(m), Z(m))) continue; const w = g + (u && v ? 1.4142 : 1) * C * (1 + 1.8 * clamp(1 - f / 0.44)); if (w < cost[m] - 1e-6) { cost[m] = w; from[m] = n; push(m, w + h(m)); } }
      seen[n] = -99;
    } if (end < 0) return r === RUIM ? this.pad(a, b, om.map(o => ({ x: o.x, z: o.z, r: o.r + RUIM - NAUW })), { eerst, r: NAUW, klant }) : null;   // between the sofa and the counter there is just room for one
    let L = []; for (let n = end; n >= 0; n = from[n]) L.push([X(n), Z(n)]); L.reverse(); L[0] = [a[0], a[1]]; if (L.length < 2) L.push([b[0], b[1]]); else L[L.length - 1] = [b[0], b[1]];
    // the line of a person: straight where it can be, wide round a corner. First the corners that need not be there go, then a string of beads that pull each other straight and that the things push away
    const see = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.ceil(l / 0.09); for (let i = 1; i < n; i++) { const x = p[0] + (q[0] - p[0]) * i / n, z = p[1] + (q[1] - p[1]) * i / n; if (free(x, z) < Math.min(limit(x, z) + 0.12, WENS)) return false; } return true; };
    { const o = [L[0]]; let i = 0; while (i < L.length - 1) { let k = i + 1; for (let s = L.length - 1 - i; s > 1; s = s >> 1) { if (see(L[i], L[i + s])) { k = i + s; break; } } o.push(L[k]); i = k; } L = o; }
    { const o = [L[0]]; for (let i = 1; i < L.length; i++) { const [px, pz] = L[i - 1], dx = L[i][0] - px, dz = L[i][1] - pz, n = Math.max(1, Math.round(Math.hypot(dx, dz) / 0.09)); for (let k = 1; k <= n; k++) o.push([px + dx * k / n, pz + dz * k / n]); } L = o; }
    const vast = eerst && L.length > 6 ? 2 : 0, n = L.length; if (vast) { L[1] = [a[0] + eerst[0] * 0.08, a[1] + eerst[1] * 0.08]; L[2] = [a[0] + eerst[0] * 0.17, a[1] + eerst[1] * 0.17]; } const e = 0.03, away = (p, s) => { const gx = free(p[0] + e, p[1]) - free(p[0] - e, p[1]), gz = free(p[0], p[1] + e) - free(p[0], p[1] - e), g = Math.hypot(gx, gz); if (g > 1e-5) { p[0] += gx / g * s; p[1] += gz / g * s; } };
    for (let k = 0; k < 48; k++) { for (let q = 1 + vast; q < n - 1; q++) { const i = k & 1 ? n - 1 - q + vast : q, p = L[i]; p[0] += ((L[i - 1][0] + L[i + 1][0]) / 2 - p[0]) * 0.9; p[1] += ((L[i - 1][1] + L[i + 1][1]) / 2 - p[1]) * 0.9; } if (k % 3 !== 2) continue; for (let i = 1 + vast; i < n - 1; i++) { const p = L[i], c = free(p[0], p[1]); if (c >= WENS) continue; const want = Math.min(WENS, limit(p[0], p[1]) + 0.155); if (c < want) away(p, Math.min(0.045, (want - c) * 0.6)); } }
    for (let i = 1 + vast; i < n - 1; i++) for (let k = 0; k < 6 && free(L[i][0], L[i][1]) < limit(L[i][0], L[i][1]) + 0.035; k++) away(L[i], 0.015); return L.slice(1);
  }

  // ---- the people ---------------------------------------------------------------------------------------------------
  /** The bodies of everybody but M: { id, van(t) -> [{ x, z, r }], loopt }. The player goes on for a moment the way he goes now, then stands. */
  anderen(M) {
    const o = []; for (const q of this.z.mensen.values()) { if (q === M || q.m.schaduw || !q.m.object.visible) continue; const b = q.m.baan, still = q.m.lijven; o.push({ id: q.id, M: q, loopt: !!b, van: b ? t => { const i = Math.min(b.n - 1, Math.floor((b.t + t) / b.D)); return [{ x: b.x[i], z: b.z[i], r: LIJF }]; } : () => still }); }
    const L = this.z.loper; if (L?.p && !this.z.zonderSpeler) { const p = L.p, { vx, vz } = this.sp, v = Math.hypot(vx, vz), r = LIJF + 0.02; o.push({ id: 'speler', loopt: v > 0.2, van: t => { const s = Math.min(t, 1.2), q = { x: p.x + vx * s, z: p.z + vz * s, r }; return t < 0.4 && v > 0.2 ? [q, { x: p.x, z: p.z, r }] : [q]; } }); } return o;
  }
  /** The first moment at which this walk comes too close to somebody: { t, id, M } or null. later: she starts that much later. tot: how far to look ahead (s). */
  botsing(plan, om, { later = 0, tot = 60, van = 0 } = {}) {
    const n = plan.n, D1 = plan.D, end = Math.min(tot, Math.max((n - 1) * D1 - van, ...om.map(o => (o.loopt && o.M?.m.baan ? (o.M.m.baan.n - 1) * D1 - o.M.m.baan.t - later : 0))) + 0.1);
    for (const o of om) { let was = 9; for (const d of o.van(later)) was = Math.min(was, Math.hypot(plan.x[Math.min(n - 1, Math.floor(van / D1))] - d.x, plan.z[Math.min(n - 1, Math.floor(van / D1))] - d.z) - d.r - LIJF); o.nu = was >= 0 ? 0 : was > -0.045 ? Math.max(was - 0.012, -0.045) : was - 0.002; }
    for (let t = 0; t <= end; t += 0.066) { const i = Math.min(n - 1, Math.floor((van + t) / D1)), x = plan.x[i], z = plan.z[i]; for (const o of om) for (const d of o.van(later + t)) if (Math.hypot(x - d.x, z - d.z) - d.r - LIJF < o.nu) return { t, id: o.id, M: o.M, x, z }; } return null;
  }
  /** Is somebody in the green doorway, or will she be there in a moment? */
  doorgang() { const X = this.z.deur?.as?.x ?? -2.38; for (const M of this.z.mensen.values()) { const p = M.m.stand || M.m.object.position, T = this.taken.get(M), b = M.m.baan, near = (x, z) => Math.abs(x - X) < 1 && z > -1.35 && z < 0.4; if (near(p.x, p.z) && (b || M.druk)) return true; if (b) for (let i = b.i; i < b.n; i += 12) if (near(b.x[i], b.z[i]) && Math.abs(b.x[i] - X) < 0.3) return true; if (T?.lijn && T.staat !== 'loopt' && (p.x < X) !== (T.naar[0] < X)) return true; } return false; }
  kan(a, b, zonder = null, extra = []) { return !!this.pad(a, b, [...this.anderen(zonder).filter(o => o.id !== 'speler').flatMap(o => o.van(99)), ...extra].map(d => ({ x: d.x, z: d.z, r: d.r + OM })), { klant: true }); }

  // ---- the green doorway: people pass it one way at a time, the others stay clear of it -------------------------------
  get dorpel() { return this.z.hal ? this.z.deur?.as?.x ?? -2.38 : null; }
  kruist(T, x) { const X = this.dorpel; return X != null && (x < X) !== (T.naar[0] < X) ? Math.sign(T.naar[0] - X) : 0; }
  /** May she go through now? */
  mag(T, x) { const k = this.kruist(T, x), P = this.poort; for (const q of P.wie) { const s = q.M.m.stand; if (this.taken.get(q.M) !== q || (s.x - this.dorpel) * q.kant > 0.75) P.wie.delete(q); } return !k || !P.wie.size || P.wie.has(T) || P.kant === k; }
  neemPoort(T, x) { const k = this.kruist(T, x); if (k) { T.kant = k; this.poort.kant = k; this.poort.wie.add(T); } }
  inPoort(x, z) { return Math.abs(x - this.dorpel) < 1.15 && z > -1.25 && z < 0.45; }

  // ---- one walk -----------------------------------------------------------------------------------------------------
  ga(M, naar, { tempo = 1, eind = null, na = null } = {}) {
    const old = this.taken.get(M); if (old) { this.taken.delete(M); old.klaar(false); } if (!M.m.proef) return M.m.loop([naar], { tempo, eind });
    return new Promise(klaar => { this.taken.set(M, { M, naar, tempo, eind, klaar, staat: M.m.zittend ? 'zit' : 'klaar', wacht: 0, kijk: 0, na }); });
  }
  weg(M) { const T = this.taken.get(M); if (T) { this.taken.delete(M); T.klaar(false); } }
  /** Who is waiting for whom: { id } of the one in the way, or null. */
  opHoudt(M) { const T = this.taken.get(M); return T && T.wacht > 0 ? T.door || null : null; }

  /** The best walk from here, now: { plan, deel } (deel: only a part of the way, then wait again), or null: stay where you are. */
  kies(T, vanaf = null, later = 0) {
    const { M } = T, m = M.m, om = this.anderen(M), S = vanaf || m.stand, a = [S.x, S.z], v = vanaf ? 0 : S.v, eerst = v > 0.25 ? [Math.sin(S.yaw), Math.cos(S.yaw)] : null, still = om.filter(o => !o.loopt), rond = l => l.flatMap(o => o.van(0)).map(d => ({ x: d.x, z: d.z, r: d.r + OM })), discs = rond(still), mk = (l, o = {}) => m.proef(l, { tempo: T.tempo, eind: T.eind, ...o }, vanaf); T.door = null;
    if (vanaf) for (const o of om) for (const d of [...o.van(0), ...o.van(later)]) if (Math.hypot(a[0] - d.x, a[1] - d.z) < LIJF + d.r - 0.04) { T.door = o.M || o.id; T.lijn = [[a[0], a[1]], T.naar]; return null; }   // nobody gets up into somebody
    const mag = this.mag(T, a[0]); if (!mag && vanaf) { T.door = [...this.poort.wie][0].M; return null; }
    let line = this.pad(a, T.naar, discs, { eerst, klant: true }), dicht = false; if (!line && still.some(o => o.id === 'speler')) { line = this.pad(a, T.naar, rond(still.filter(o => o.id !== 'speler')), { eerst, klant: true }); T.door = 'speler'; dicht = true; } if (!line) { line = this.pad(a, T.naar, [], { eerst, klant: true }); T.door ||= still.find(o => o.M)?.M || 'speler'; dicht = true; if (!line) return null; } T.lijn = line;
    if (!mag) { T.door = [...this.poort.wie][0].M; let s = 0, q = a; for (const p of line) { if (this.inPoort(p[0], p[1])) break; s += Math.hypot(p[0] - q[0], p[1] - q[1]); q = p; } const w = this.ruimbaan(T); for (s -= 0.05; s > Math.max(0.3, v * v / 2.4 + 0.08); s -= 0.25) { const l = this.stuk(a, line, s); if (!l || w(...l.at(-1)) < 0.52) continue; const p = mk(l, { eind: null }); if (p && !this.botsing(p, om)) return { plan: p, deel: true }; } return null; }
    const plan = mk(line); if (!plan) return { af: true }; const c = this.botsing(plan, om, { later }); if (!c) return { plan }; T.door = c.M || c.id; const O = [];
    if (!dicht) {
      const sweep = om.filter(o => o.loopt).flatMap(o => { const l = []; for (let t = later; t < later + 5; t += 0.4) for (const d of o.van(t)) l.push({ x: d.x, z: d.z, r: d.r + OM }); return l; }), round = this.pad(a, T.naar, [...discs, ...sweep], { eerst, klant: true }); if (round) { const p = mk(round); if (p && !this.botsing(p, om, { later })) O.push({ plan: p, duur: p.n * p.D }); }
      for (const f of [0.8, 0.62]) { const p = mk(line, { tempo: T.tempo * f }); if (p && !this.botsing(p, om, { later })) { O.push({ plan: p, duur: p.n * p.D }); break; } }
      if (v < 0.1) for (let d = 0.3; d < 7; d += 0.3) if (!this.botsing(plan, om, { later: later + d })) { O.push({ wacht: d, duur: d + plan.n * plan.D }); break; }
    }
    O.sort((p, q) => p.duur - q.duur); const best = O[0]; if (best?.plan) return best; if (vanaf && !dicht) return null; if (best?.wacht < 1.3) return null;
    // as far as she can go without being in anybody's way
    const upto = (() => { let s = 0, i1 = Math.min(plan.n - 1, Math.floor(c.t / plan.D)); for (let i = 1; i <= i1; i++) s += Math.hypot(plan.x[i] - plan.x[i - 1], plan.z[i] - plan.z[i - 1]); return s; })();
    const w = this.ruimbaan(T); let rest = null; for (const less of [0.22, 0.6, 1.1, 1.8, 2.6]) { const s = upto - less; if (s < Math.max(0.35, v * v / 2.4 + 0.08)) break; const l = this.stuk(a, line, s), p = l && mk(l, { eind: null }); if (!p || this.botsing(p, om, { later })) continue; if (w(...l.at(-1)) > 0.5) return { plan: p, deel: true }; rest ||= { plan: p, deel: true }; } return v > 0.3 ? rest : null;
  }
  stuk(a, line, s) { const o = []; let p = a; for (const q of line) { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d >= s) { if (s > 0.02) o.push([p[0] + (q[0] - p[0]) * s / d, p[1] + (q[1] - p[1]) * s / d]); return o.length ? o : null; } s -= d; o.push(q); p = q; } return o; }
  /** How far is a spot from the ways that others need: who walks, who has the doorway, who waits for this one, and the player on his way? (x, z) -> metres */
  ruimbaan(T, extra = []) {
    const S = T.M.m.stand, L = [...extra], ro = this.z.loper?.route, sp = this.sp; for (const q of this.taken.values()) if (q !== T && q.lijn && (q.staat === 'loopt' || q.door === T.M || this.poort.wie.has(q))) L.push([[q.M.m.stand.x, q.M.m.stand.z], ...q.lijn]); if (ro?.L && !this.z.zonderSpeler && Math.hypot(sp.x - S.x, sp.z - S.z) < 1.6) L.push([[sp.x, sp.z], ...ro.L.slice(ro.i || 0)]);
    const P = []; for (const l of L) for (let i = 0; i < l.length; i++) { P.push(l[i]); if (i) { const [ax, az] = l[i - 1], dx = l[i][0] - ax, dz = l[i][1] - az, n = Math.floor(Math.hypot(dx, dz) / 0.15); for (let k = 1; k <= n; k++) P.push([ax + dx * k / (n + 1), az + dz * k / (n + 1)]); } }
    return (x, z) => { let d = 9; for (const q of P) d = Math.min(d, Math.hypot(x - q[0], z - q[1])); return d; };
  }
  /** Hardly on her way and already too close: which way does she shift her feet? On if there is room, else back from who comes and from what stands there. */
  wijk(S, om, weg) {
    const hier = this.vrij(S.x, S.z), D2 = om.flatMap(o => [...o.van(0), ...o.van(0.5)].map(d => ({ x: d.x, z: d.z, r: d.r, speler: !o.M }))), goed = ([x, z]) => { const px = S.x + x * 0.05, pz = S.z + z * 0.05; const v = this.vrij(px, pz); let q = 0.1, straf = v < RUIM + 0.03 && v < hier - 0.005 ? 9 : 0; for (const d of D2) { const l = Math.hypot(px - d.x, pz - d.z), k = l - d.r - LIJF; if (!d.speler && k < 0.02 && l < Math.hypot(S.x - d.x, S.z - d.z) - 0.003) straf += 5; q = Math.min(q, k); } return q - straf; };
    let best = weg, k = goed(weg) + 0.01; for (let i = 0; i < 8; i++) { const u = [Math.sin(i * Math.PI / 4), Math.cos(i * Math.PI / 4)], q = goed(u); if (q > k) { k = q; best = u; } } return best;
  }
  /** Somebody who only stands there while another cannot pass steps aside for her, and goes back when she is gone. */
  vraag(T) {
    const z = this.z, s = T.M.m.zittend ? T.M.m.opPunt : T.M.m.stand, L = [[s.x, s.z], ...T.lijn], P = []; for (let i = 1; i < L.length; i++) { const [ax, az] = L[i - 1], dx = L[i][0] - ax, dz = L[i][1] - az, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.12)); for (let k = 0; k <= n; k++) P.push([ax + dx * k / n, az + dz * k / n]); }
    const ver = (x, y) => { let d = 9; for (const q of P) d = Math.min(d, Math.hypot(x - q[0], y - q[1])); return d; }; let q = null, dq = 0.62; for (const o of z.mensen.values()) { if (o === T.M || !o.op || o.op === 'kassa' || o.wijkt || o.aan || o.m.zittend || this.taken.has(o) || !o.m.proef) continue; const d = ver(o.m.stand.x, o.m.stand.z); if (d < dq) { dq = d; q = o; } } if (!q) return;
    const S = q.m.stand, t = { x: S.x, z: S.z, yaw: S.yaw }, om = this.anderen(q).flatMap(o => o.van(0)).map(d => ({ x: d.x, z: d.z, r: d.r + OM })); let spot = null;
    for (const r of [0.45, 0.7, 1.0, 1.4, 1.9]) { for (let k = 0; k < 14 && !spot; k++) { const x = S.x + Math.cos(k * Math.PI / 7) * r, y = S.z + Math.sin(k * Math.PI / 7) * r; if (this.vrij(x, y) >= RUIM + 0.03 && !achter(x, y) && !zwaai(x, y) && y > -2.75 && ver(x, y) > 0.63 && this.pad([S.x, S.z], [x, y], om, { klant: true })) spot = [x, y]; } if (spot) break; } if (!spot) return;
    q.wijkt = true; (async () => { await this.ga(q, spot, { tempo: 0.9 }); for (let i = 0; i < 30 && !z.closed && !q.naar && !q.weg && this.taken.get(T.M) === T && Math.min(T.wacht || 0, 1) + (Math.hypot(T.M.m.stand.x - t.x, T.M.m.stand.z - t.z) < 1.8 ? 1 : 0) > 0; i++) await z.even(0.4); if (!z.closed && !q.naar && !q.weg && !this.taken.has(q)) await this.ga(q, [t.x, t.z], { eind: t.yaw / D }); })().finally(() => { q.wijkt = false; });
  }
  /** Out of the way of somebody who cannot pass: the nearest spot that leaves the line free. */
  opzij(T) {
    const { M } = T, S = M.m.stand, om = this.anderen(M), sp = this.sp, far = this.ruimbaan(T, T.door === 'speler' && T.wacht > 5 ? [[[sp.x, sp.z], [S.x + (S.x - sp.x) * 0.25, S.z + (S.z - sp.z) * 0.25]]] : []); if (far(S.x, S.z) > 0.52) return null;
    for (const r of [0.35, 0.55, 0.8, 1.1, 1.5, 2.0]) for (let k = 0; k < 14; k++) { const x = S.x + Math.cos(k * Math.PI / 7) * r, z = S.z + Math.sin(k * Math.PI / 7) * r; if (this.vrij(x, z) < RUIM + 0.04 || achter(x, z) || zwaai(x, z) || z < -2.75 && S.z > -2.9 || far(x, z) < 0.54) continue; if (!this.pad([x, z], T.naar, [], { klant: true })) continue; const l = this.pad([S.x, S.z], [x, z], om.flatMap(o => o.van(0)).map(d => ({ x: d.x, z: d.z, r: d.r + OM })), { klant: true }), p = l && M.m.proef(l, { tempo: 0.8 * T.tempo }); if (p && !this.botsing(p, om, { tot: p.n * p.D })) return p; } return null;
  }

  stap(dt) {
    this.t += dt; this.beurt = 1; const p = this.z.loper?.p, s = this.sp; if (p && dt > 0) { const k = 1 - Math.exp(-dt / 0.08), f = Math.hypot(p.x - s.x, p.z - s.z) > 0.5 ? 0 : 1 / dt; s.vx += ((p.x - s.x) * f - s.vx) * k; s.vz += ((p.z - s.z) * f - s.vz) * k; s.x = p.x; s.z = p.z; }   // how the player really moves, pushed or not
    for (const T of [...this.taken.values()]) this.een(T, dt);
  }
  /** After the bodies have moved: where is everybody? Whoever walks into the player who suddenly steps in front of her pushes him softly aside. */
  tel(dt) {
    const L = this.lijven; L.length = 0; for (const M of this.z.mensen.values()) if (M.m.object.visible) { const l = M.m.lijven || [{ x: M.m.object.position.x, z: M.m.object.position.z, r: LIJF }], n = M.vast > 1.2 && M.m.zittend ? 1 : l.length; for (let i = 0; i < n; i++) L.push({ id: M.id, x: l[i].x, z: l[i].z, r: l.length > 1 && i ? l[i].r - 0.05 * i : l[i].r - (M.vast > 1.2 ? 0.06 : 0) }); }   // knees are drawn in for somebody who squeezes past, and altogether for a player who stands wedged in front of a seat; who asks to pass makes herself small
    const lo = this.z.loper, p = lo?.p; if (!p || this.z.zonderSpeler || this.z.stilte) return; for (let n = 0; n < 2; n++) for (const b of L) { const dx = p.x - b.x, dz = p.z - b.z, l = Math.hypot(dx, dz), m = b.r + 0.205; if (l >= m || l < 1e-3) continue; const s = Math.max(Math.min(m - l, 1.3 * dt), b.r + 0.145 - l), o = { x: p.x, z: p.z }; p.x += dx / l * s; p.z += dz / l * s; if (!this.z.ruimte.duw(p)) Object.assign(p, o); }
  }
  af(T) { this.taken.delete(T.M); T.klaar(true); }
  een(T, dt) {
    const { M } = T, m = M.m; if (T.staat === 'op') return;   // getting up
    if (T.staat === 'loopt') {
      const b = m.baan; if (!b || b.plan !== T.plan) { if (T.deel) { T.staat = 'klaar'; T.wacht = 0.01; T.kijk = 0.1; } else return this.af(T); } else {
        const s = m.stand, near = Math.hypot(this.sp.x - s.x, this.sp.z - s.z) < 0.95 && !this.z.zonderSpeler; if ((T.kijk -= dt * (near ? 3 : 1)) > 0) return; T.kijk = 0.14; const om = this.anderen(M), c = this.botsing(T.plan, om, { van: b.t, tot: 2.4 }); if (!c || T.deel && c.t > 1.2 && c.id === 'speler' && !om.at(-1).loopt) return; if (this.t < (T.rem || 0)) return;
        if (!this.beurt) { T.kijk = 0; return; } this.beurt = 0; const k = this.kies(T); if (k?.af) return; if (k) { this.neem(T, k); return; } T.door = c.M || c.id;
        // nothing better: stop, as short as somebody can
        const S = m.stand, i = b.i, j = Math.min(b.n - 1, i + 30), hx = b.x[j] - S.x, hz = b.z[j] - S.z, h = Math.hypot(hx, hz); T.rem = this.t + 0.5; { const s = S.v > 0.12 && h > 0.06 ? Math.min(h, Math.max(0.06, Math.min(S.v * S.v / 5 + 0.05, S.v * c.t - 0.03))) : 0.045, weg = h > 0.06 ? [hx / h, hz / h] : [Math.sin(S.yaw), Math.cos(S.yaw)], [ux, uz] = s > 0.045 ? weg : this.wijk(S, om, weg), p = m.proef([[S.x + ux * s, S.z + uz * s]], { tempo: T.tempo }); if (p) this.neem(T, { plan: p, deel: true }); } return;
      }
    }
    if (this.t < (T.even || 0)) return; if (T.wacht) { T.wacht += dt; T.duur = (T.duur || 0) + dt; } if ((T.kijk -= dt) > 0 || !this.beurt) return; T.kijk = 0.2; this.beurt = 0;   // one walk is worked out per picture
    if (T.staat === 'zit') { const from = m.opPunt, k = this.kies(T, from, m.opDuur); if (!k?.plan && !k?.af) { T.wacht ||= 0.01; if (T.wacht > 0.5) this.aankijken(T); if (T.wacht > 2 && T.lijn && (T.vraag ?? -9) < this.t - 2.5) { T.vraag = this.t; this.vraag(T); } return; } T.staat = 'op'; T.wacht = 0; this.neemPoort(T, from.x); m.sta().then(() => { if (this.taken.get(M) === T) { T.staat = 'klaar'; T.kijk = 0; } }); return; }
    const k = this.kies(T); if (k?.af) return this.af(T); if (k?.plan && (!k.deel || (T.vorig ?? -9) < this.t - 1.5)) { if (k.deel) T.vorig = this.t; this.neem(T, k); return; } T.wacht ||= 0.01; if (T.wacht > 0.3) this.aankijken(T);
    if (T.wacht > 2 && T.lijn && (T.vraag ?? -9) < this.t - 2.5) { T.vraag = this.t; this.vraag(T); }
    if (T.wacht > (T.door === 'speler' ? 5 : 1.4) && (T.opzij ?? -9) < this.t - 3) { T.opzij = this.t; const p = this.opzij(T); if (p) { this.neem(T, { plan: p, deel: true }); T.even = this.t + p.n * p.D + (T.door === 'speler' ? 1.6 : 0.8); } }
  }
  neem(T, { plan, deel = false }) { const s = T.M.m.stand, e = plan.n - 1; if (!deel || this.kruist(T, s.x) && this.inPoort(plan.x[e], plan.z[e])) this.neemPoort(T, s.x); T.plan = plan; T.deel = deel; T.staat = 'loopt'; T.kijk = 0.14; if (!deel) { T.wacht = 0; if (T.gekeken) { T.gekeken = false; T.M.m.kijk(null); } } T.M.m.volg(plan); }
  /** You look at who you are waiting for. */
  aankijken(T) { const w = T.door; if (!w || T.gekeken) return; T.gekeken = true; T.M.m.kijk(w === 'speler' ? this.z.camera?.position : w.m.hoofdpunt || null); }
}
