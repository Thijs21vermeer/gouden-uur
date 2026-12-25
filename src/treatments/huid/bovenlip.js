// The upper lip: fine hairs that some clients have there, and waxing them away. Powder, warm wax in the direction of the hairs, a strip that comes
// off quickly and flat along her skin, tweezers for what is left, and a cool pad. Wax, strip, tweezers and the single hairs are those of the brows.
import * as THREE from 'three';
import { Deel, V, clamp, to, sm } from './deel.js';
import { FacePatch } from '../../strands/patch.js';
import { Ground } from '../../strands/ground.js';
import { HairSet, rng, normal } from '../../strands/store.js';
import { HairDraw } from '../../strands/render.js';
import { Loose } from '../../strands/loose.js';
import { faceOf } from '../../strands/face.js';
import { axes } from '../../strands/index.js';
import { Wax, Threads, KINDS } from '../wenkbrauwen/wax.js';
import { Strip } from '../wenkbrauwen/strip.js';
import { tweezers } from '../wenkbrauwen/pincet.js';

/** Who has hairs there. n: per side, dons: soft down between them, lang: millimetres, dik: millimetres, kleur: linear rgb, zacht: how much shadow they give, zien: how much of the light a hair stops (fine hair lets some through). */
export const LIP = {
  elif: { n: 138, dons: 110, lang: [3.0, 5.8], dik: [0.030, 0.045], kleur: [0.066, 0.040, 0.026], zacht: 0.5, zien: 0.74 },
  priya: { n: 150, dons: 120, lang: [3.0, 6.2], dik: [0.031, 0.047], kleur: [0.038, 0.025, 0.018], zacht: 0.5, zien: 0.78, poeder: 0.42 },
  yasmin: { n: 144, dons: 116, lang: [3.0, 6.0], dik: [0.030, 0.046], kleur: [0.050, 0.031, 0.021], zacht: 0.5, zien: 0.76, poeder: 0.7 },
  sofia: { n: 120, dons: 110, lang: [3.0, 5.4], dik: [0.030, 0.043], kleur: [0.085, 0.051, 0.032], zacht: 0.45, zien: 0.72, poeder: 0.7 },
  ingrid: { n: 104, dons: 90, lang: [3.0, 4.4], dik: [0.038, 0.054], kleur: [0.58, 0.55, 0.50], zacht: 0.42, zien: 0.95 }
};
/** Is this step there for her? */
export const heeftLip = who => !!LIP[who?.id];

// Where the red of the upper lip begins, in the picture of her skin: the same for everybody, for the faces share that picture. [u, v], v goes down.
const RAND = [[0.3925, 0.4010], [0.3951, 0.3995], [0.4001, 0.3952], [0.4051, 0.3885], [0.4101, 0.3845], [0.4151, 0.3795], [0.4201, 0.3755], [0.4301, 0.3728], [0.4401, 0.3695], [0.4501, 0.3668], [0.4601, 0.3645], [0.4701, 0.3613], [0.4801, 0.3608], [0.4901, 0.3623], [0.5001, 0.3625], [0.5101, 0.3620], [0.5201, 0.3608], [0.5301, 0.3608], [0.5401, 0.3638], [0.5501, 0.3662], [0.5601, 0.3695], [0.5701, 0.3732], [0.5801, 0.3770], [0.5851, 0.3787], [0.5901, 0.3845], [0.5951, 0.3902], [0.6001, 0.3985], [0.6035, 0.4010]];
const rand = u => { if (u < RAND[0][0] || u > RAND[RAND.length - 1][0]) return 9; let k = 0; while (k < RAND.length - 2 && u > RAND[k + 1][0]) k++; const [a, b] = [RAND[k], RAND[k + 1]]; return a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0]); };
const tabel = (T, x) => { let k = 0; while (k < T.length - 2 && x > T[k + 1][0]) k++; const t = clamp((x - T[k][0]) / (T[k + 1][0] - T[k][0])); return T[k][1] + (T[k + 1][1] - T[k][1]) * t; };
// from the middle (0) to the corner of her mouth (1): how many stand there, and which way they lie (degrees: 0 outwards, -90 down)
const DICHT = [[0, 0.10], [0.12, 0.16], [0.28, 0.34], [0.50, 0.62], [0.72, 0.92], [0.90, 1], [1.00, 0.70], [1.12, 0.12], [1.18, 0]], WEG = [[0, -76], [0.20, -64], [0.45, -46], [0.70, -30], [0.92, -24], [1.18, -34]];

const alle = new WeakMap();
/** Her upper lip, the same one for as long as she is here; null when there is nothing on it. */
export function lipVan(look, who) { const P = LIP[who?.id], key = look?.client; if (!P || !key || !look._?.C?.skinMesh) return null; let l = alle.get(key); if (!l) alle.set(key, l = new Lip(look, P, who.id)); return l; }

const NW = 22;   // points across a strip, see strip.js
const M0 = 0.0005, MN = 180;   // half a millimetre, from 45 mm left to 45 mm right
class Lip {
  constructor(look, P, id) {
    this.look = look; this.P = P; const C = this.C = look._.C, mesh = this.mesh = C.skinMesh, oog = C.eyes.eyes.map(e => ({ k: e.k, c: e.node.userData.centre })), gap = this.gap = Math.abs(oog[0].c.x - oog[1].c.x);
    // the patch of the brows looks round the middle between the eyes: here that middle is laid lower, on her mouth
    this.patch = new FacePatch({ client: { headMatrix: look.client.headMatrix }, _: { C: Object.create(C, { eyes: { value: { radius: 0, eyes: oog.map(e => ({ k: e.k, node: { userData: { centre: e.c.clone().setY(e.c.y - 1.22 * gap) } } })) } } }) } });
    this.ground = new Ground(C); this.meet(oog); const r = this.r = rng([...id].reduce((s, c) => s * 31 + c.charCodeAt(0) | 0, 11)); this.brows = new HairSet(8, 2 * (P.n + P.dons) + 8); for (const k of [0, 1]) { this.zaai(k, P.n, 1); this.zaai(k, P.dons, 2); } this.brows.putAll(this.patch);
    this.lashes = { n: 0, kind: [], side: [], root: [] }; this.shape = [0, 1].map(() => ({ lo: [this.laag], hi: [this.hoogst] })); this.tel = [0, 1].map(k => { let n = 0; for (let i = 0; i < this.brows.n; i++) n += this.brows.kind[i] === 1 && this.brows.side[i] === k; return n; });
    this.draw = new HairDraw(this.brows, this.ground.U, { weight: 1.05, order: 4, shine: 0.38, tone: 0.60, name: 'lip_hairs' }); mesh.add(this.draw.group); C.deform.push({ update: () => { if (!this.over) return; this.ground.link(); this.draw.update(mesh, C.eyes.eyes, look.lighting.keyDirection, [0, 0]); } }); this.over = this.brows.n; this.sore = false;
  }
  /** Finds the edge of her lip, its corners and how far it is to her nose: tables over x. */
  meet(oog) {
    const P = this.patch, uv = this.mesh.geometry.attributes.uv, o = { b: [0, 0, 0], p: [0, 0, 0], n: [0, 0, 1] }, mx = this.mx = (oog[0].c.x + oog[1].c.x) / 2, my = (oog[0].c.y + oog[1].c.y) / 2, g = this.gap, U = () => { const t = o.t * 3; let u = 0, v = 0; for (let c = 0; c < 3; c++) { const i = P.ids[P.tri[t + c]]; u += uv.getX(i) * o.b[c]; v += uv.getY(i) * o.b[c]; } return [u, v]; };
    const lo = Array(MN + 1).fill(NaN), hi = Array(MN + 1).fill(NaN); let a = MN, b = 0;
    for (let i = 0; i <= MN; i++) { const x = mx + (i - MN / 2) * M0; for (let y = my - 0.62 * g; y > my - 1.35 * g; y -= 0.0002) { if (!P.land(x, y, o)) continue; const [u, v] = U(); if (v > 0.345 && v < 0.43 && v > rand(u)) { lo[i] = y; a = Math.min(a, i); b = Math.max(b, i); break; } } }
    const glad = (T, n) => { for (let k = 0; k < n; k++) { const c = T.slice(); for (let i = 0; i <= MN; i++) T[i] = (c[Math.max(0, i - 1)] + 2 * c[i] + c[Math.min(MN, i + 1)]) / 4; } };
    let was = lo[a]; for (let i = a; i <= b; i++) was = lo[i] = Number.isNaN(lo[i]) ? was : lo[i]; for (let i = 0; i <= MN; i++) if (i < a || i > b) { const q = i < a ? a : b; lo[i] = lo[q] - 0.30 * Math.abs(i - q) * M0; } glad(lo, 8);
    for (let i = 0; i <= MN; i++) { const x = mx + (i - MN / 2) * M0; let z = null, y = lo[i]; for (; y < lo[i] + 0.0135; y += 0.00025) { if (!P.land(x, y, o)) break; if (y > lo[i] + 0.0035 && (o.n[1] < -0.60 || (z !== null && o.p[2] - z > 0.0009))) break; z = o.p[2]; } hi[i] = y; } glad(hi, 10);
    this.lo = lo; this.hi = hi; this.hoek = [(b - MN / 2) * M0, (MN / 2 - a) * M0]; this.laag = Math.min(...lo.slice(a, b + 1)); this.hoogst = Math.max(...hi.slice(a, b + 1));
  }
  lees(T, x) { const f = clamp((x - this.mx) / M0 + MN / 2, 0, MN - 0.001), i = f | 0; return T[i] + (T[i + 1] - T[i]) * (f - i); }
  /** The edge of her lip and the place where her nose begins, at x. */
  lijn(x) { return this.lees(this.lo, x); }
  top(x) { return this.lees(this.hi, x); }
  kant(x) { return x >= this.mx ? 0 : 1; }
  /** 0 in the middle, 1 at the corner of her mouth. */
  deel(x) { return Math.abs(x - this.mx) / this.hoek[this.kant(x)]; }
  /** Metres inside the strip of skin where wax may lie (above 0). */
  binnen(x, y) { return Math.min(y - this.lijn(x) - 0.0006, this.top(x) - 0.0008 - y, (1.26 - this.deel(x)) * this.hoek[this.kant(x)]); }

  /** n hairs on one side. kind 1: fine and dark, 2: down. */
  zaai(k, n, kind) {
    const { P, r, patch } = this, sg = k ? -1 : 1, H = this.hoek[k]; let g = 0; for (let q = 0; q < n * 60 && g < n; q++) {
      const a = r() * 1.18, h = kind === 1 ? r() * 0.0105 - 0.0008 : r() * 0.0125 - 0.0008, x = this.mx + sg * a * H, lo = this.lijn(x), y = lo + h; if (y < lo + 0.0007 || y > this.top(x) - 0.0010) continue; const hoog = Math.min(this.top(x) - lo, 0.0105) * (1 - 0.55 * sm(0.78, 1.12, a)), f = h / Math.max(0.004, hoog), dicht = tabel(DICHT, a) * (1 - 0.88 * sm(0.35, 1.05, f)) * (0.40 + 0.60 * sm(0.0006, 0.0022, h)); if (r() > (kind === 1 ? dicht : 0.25 + 0.75 * dicht)) continue;
      const w = r(), maat = 0.70 + 0.30 * sm(0.15, 0.80, a), len = (P.lang[0] + (P.lang[1] - P.lang[0]) * Math.pow(r(), 1.25)) * maat * (kind === 1 ? 1 : 0.42) * 1e-3, half = (P.dik[0] + (P.dik[1] - P.dik[0]) * r()) * 0.5e-3 * (kind === 1 ? 0.86 + 0.14 * maat : 0.55), hoek = (tabel(WEG, a) + normal(r) * (kind === 1 ? 13 : 18)) * 0.0174533, l = P.kleur, m = (l[0] + l[1] + l[2]) / 3, licht = (kind === 1 ? 1 : 2.4) * (0.75 + 0.55 * r()), warm = 1 + 0.16 * normal(r);
      const op = (0.10 + 0.30 * r()) * 1e-3, i = this.haar(patch, x, y, k, kind, len, half, [l[0] * warm * licht, l[1] * licht, (l[2] + (m - l[2]) * 0.1) * licht], hoek, [0, 0.7 * op, 1.0 * op, 0.95 * op, 0.75 * op, 0.55 * op], normal(r) * 0.28, w); if (i >= 0) g++; }
  }
  /** One hair from (x, y), lying down on her skin; it turns along the edge of her lip instead of hanging over it. */
  haar(P, x, y, side, kind, len, half, col, ang, lift, bend, rnd) {
    const o = { b: [0, 0, 0], p: [0, 0, 0], n: [0, 0, 1] }, sg = side ? -1 : 1, K = 8, ds = len / (K - 1), N = 4; if (!P.land(x, y, o)) return -1; const wt = o.t, wb = [...o.b], p = [0, 0, 0], n = [0, 0, 0]; P.at(wt, wb, p, n, true); const A = P.tri[wt * 3] * 3, B = P.tri[wt * 3 + 1] * 3, f = axes([0, 1, 2].map(c => P.rest[B + c] - P.rest[A + c]), n), now = []; let qx = x, qy = y, a = ang; const over = 0.0009 * rnd * rnd - 0.0002;
    for (let k = 0; k < K; k++) {
      if (!P.land(qx, qy, o)) return -1; const u = k / (K - 1) * (lift.length - 1), i = Math.min(lift.length - 2, Math.floor(u)), h = lift[i] + (lift[i + 1] - lift[i]) * (u - i), d = o.p.map((v, c) => v + o.n[c] * (k ? h : -0.00005) - p[c]); for (const e of [0, 3, 6]) now.push(d[0] * f[e] + d[1] * f[e + 1] + d[2] * f[e + 2]); now.push(k ? h : 0);
      for (let s = 0; s < N && k < K - 1; s++) { const vrij = qy - this.lijn(qx) + over, helling = Math.atan2(this.lijn(qx + sg * 0.001) - this.lijn(qx), 0.001); a += (Math.max(a, helling) - a) * sm(0.0016, 0.0002, vrij); let dx = Math.cos(a) * sg, dy = Math.sin(a), dz = -(dx * o.n[0] + dy * o.n[1]) / Math.max(0.25, o.n[2]); const l = Math.hypot(dx, dy, dz); qx += dx / l * ds / N; qy += dy / l * ds / N; a += bend / (K - 1) / N; }
    }
    return this.brows.add({ t: wt, b: wb, root: p, frame: f, home: now, now, kind, side, half, len, col, rnd, gloss: 0, shade: this.P.zacht * (kind === 1 ? 1 : 0.35), seen: this.zien(kind, rnd) });
  }
  zien(kind, rnd) { return this.P.zien * (kind === 1 ? 0.66 + 0.44 * rnd : 0.62); }
  put(i) { this.brows.put(i, this.patch); }
  pluck(i, { pore = 1, bump = 1 } = {}) { const S = this.brows; if (!S.alive[i]) return; S.alive[i] = 0; const small = S.kind[i] === 2 ? 0.3 : 0.8; S.pore[i] = pore * small * (0.6 + 0.4 * S.rnd[i]); S.bump[i] = bump * small * (S.rnd[i] < 0.5 ? 0 : 0.08 + 0.34 * S.rnd[i]); this.put(i); this.sore = true; }
  heal(dt, slow = 14) { const S = this.brows; if (!this.sore) return; let any = false; for (let i = 0; i < S.n; i++) if (S.pore[i] > 0 || S.bump[i] > 0) { S.pore[i] = Math.max(0, S.pore[i] - dt / slow * (0.35 + S.pore[i] * 0.9)); S.bump[i] = Math.max(0, S.bump[i] - dt / slow * 1.3 * (0.35 + S.bump[i] * 0.9)); this.put(i); any = any || S.pore[i] > 0; } this.sore = any; }
  /** Pressed down (0..1) under wax, or free again. */
  plat(i, k) { const S = this.brows, o = i * 32; for (let q = 1; q < 8; q++) { const e = o + q * 4, h = S.home[e + 3]; S.now[e + 2] = S.home[e + 2] - h * k * 0.75; S.now[e + 3] = h * (1 - 0.75 * k); } this.put(i); }
  /** Share of the hairs that is gone, on one side; without a side: the worst of the two. The down does not count, but it goes along. */
  weg(k) { if (k === undefined) return Math.min(this.weg(0), this.weg(1)); const S = this.brows; let n = 0; for (let i = 0; i < S.n; i++) n += S.kind[i] === 1 && S.side[i] === k && !S.alive[i]; return n / Math.max(1, this.tel[k]); }
  get staan() { const S = this.brows; let n = 0; for (let i = 0; i < S.n; i++) n += S.kind[i] === 1 && S.alive[i]; return n; }
  save() { const S = this.brows, l = []; for (let i = 0; i < S.n; i++) if (!S.alive[i]) l.push(i); return l; }
  load(l) { const S = this.brows, w = new Set(l || []); for (let i = 0; i < S.n; i++) { S.alive[i] = w.has(i) ? 0 : 1; S.seen[i] = this.zien(S.kind[i], S.rnd[i]); S.pore[i] = S.bump[i] = 0; this.plat(i, 0); } this.sore = false; }
}
/** What belongs to her, when she comes in or comes back: d = what save() of the step gave, or null. */
/** Small cells over the whole upper lip: where powder and the cool pad have been, and how red it gets there. */
function vakken(L) { const l = []; const o = { b: [0, 0, 0], p: [0, 0, 0], n: [0, 0, 1] }; for (let x = L.mx - 0.040; x < L.mx + 0.040; x += 0.0022) for (let y = L.lijn(x) + 0.0012; y < L.top(x) - 0.0012; y += 0.0022) if (L.deel(x) < 1.06 && L.patch.land(x, y, o)) l.push({ p: V(...o.p), k: L.kant(x), poeder: 0, koel: 0, r: (1 - sm(0.0040, 0.0095, y - L.lijn(x))) * sm(-0.25, 0.45, L.deel(x)) * (1 - sm(0.62, 1.10, L.deel(x))) }); return l; }
const veeg = (S, v) => S.paint('tint', v.p, 0.0042, 1, { mode: 'wipe', colour: POEDER, hardness: 0.6 });
/** Powder is only for the work: when her skin is put back from an earlier visit, it goes. Call it after her skin is restored. */
export function lipSchoon(look, who, skin, d) { const L = d?.poeder?.some(x => x) && lipVan(look, who); if (L) vakken(L).forEach((v, i) => { if (d.poeder[i]) veeg(skin, v); }); }
export function lipTerug(look, who, d) { const L = lipVan(look, who); if (L) L.load(d?.weg); return L; }

// what is held in the hand
export const SPATEL = { model: 'wax_spatula', pose: 'spatel', r: 0.0026, lean: 0.92, plat: true, ver: 0.030 }, PINCET = { model: 'tweezers_fine', pose: 'pincet', r: 0.0042, lean: 0.80, ver: 0.020 };
const VOL = 1.15e-7, POEDER = [0.80, 0.70, 0.62], KETEN = [{ id: 'hars', name: 'Hars', tool: 'liphars' }, { id: 'strip', name: 'Strip', tool: 'lipstrip' }, { id: 'wrijf', name: 'Aanwrijven', tool: 'lipstrip' }, { id: 'trek', name: 'Trekken', tool: 'lipstrip' }];
const ZEG = ['Strijk warme hars boven haar lip, van het midden naar de hoek.', 'Leg de strip op de hars.', 'Wrijf de strip goed vast, naar de hoek toe.', 'Pak het losse eind en trek in één keer naar het midden, plat langs haar huid.'];
const GOED = 0.62;   // so much of one side gone with the strip: the rest is for the tweezers

/** A strip for the upper lip is cut narrower than one for a brow: it stays off her nose and off the red of her lip. */
class Strook extends Strip {
  follow(...a) { return Math.min(0.0076, super.follow(...a)); }
  /** A hair that stands just beside the wax still lies in it with its length: that one comes along too. */
  catch() { const w = this.wax, u = this.side ? -1 : 1, P = [[0, 0], [0.0012, 0], [0.0008, 0.0010], [0.0008, -0.0010]]; Object.defineProperty(this, 'wax', { configurable: true, writable: true, value: { at: (x, y) => Math.max(...P.map(p => w.at(x + u * p[0], y + p[1]))) } }); try { super.catch(); } finally { Object.defineProperty(this, 'wax', { configurable: true, writable: true, value: w }); } }
  /** On her right side the strip has to turn over as well, so that we see the side with the wax and the hairs. */
  fly() { if (!this.side) return super.fly(); const n = this.n, rij = n / NW; if (!this.om) { this.om = true; this.last = this.draai(this.last, rij); } super.fly(); this.out.set(this.draai(this.out, rij)); }
  draai(A, rij) { const B = new Float32Array(A.length); for (let i = 0; i < rij; i++) for (let k = 0; k < NW; k++) for (let c = 0; c < 3; c++) B[(i * NW + k) * 3 + c] = A[(i * NW + NW - 1 - k) * 3 + c]; return B; }
}

export class Bovenlip extends Deel {
  constructor(H, lip) {
    super(H); const { ctx } = H, L = this.L = lip, B = L.brows; this.droog = false; this.klaar = false; this.begon = false; this.later = []; this.ruk = 0; this.gezegd = new Set(); this.rood = [0, 0]; this.tegen = [0, 0]; this.mee = [0, 0]; this.face = faceOf(ctx.look); this.kleur = 'honing';
    this.wax = new Wax(L); this.draden = new Threads(ctx.onHead); this.loose = new Loose(L); ctx.onHead.add(this.loose.mesh); this.loose.spot = (x, y) => L.binnen(x, y) > -0.006; this.gids = null; this.leid(0);
    this.T = { S: L, wax: this.wax, ctx, skin: this.S, pulled: i => L.pluck(i), keep: () => false, flush: p => this.S.paint('red', { rest: p }, 0.0046, 0.34, { hardness: 0.0, mode: 'max' }), ripped: s => this.los(s) };
    // the places on her lip: how much powder and how much coolness each has had
    this.vak = vakken(L);
    const zelf = this, touch = Object.create(ctx.touch, { tip: { get: () => zelf.punt } }); this.pincet = tweezers({ ctx: Object.create(ctx, { touch: { value: touch } }), S: L, skin: this.S, loose: this.loose, face: this.face, outside: () => 0.001, spot: c => L.patch.raycast(c.ray), many: () => L.staan > 12, onPluck: () => { this.rood[0] = Math.max(this.rood[0], 0.18); this.rood[1] = Math.max(this.rood[1], 0.18); this.begon = true; if (!L.staan) { ctx.ui.label('Alles is weg', null, 1.6, 'huid'); ctx.feel.tick('click'); } } });
    this.geplukt = 0; void B;
  }
  get warmHars() { return this.wax.volume; }
  /** Wax lies only on the side she works on, never on the lip and never against the nose. */
  leid(k) { if (this.gids === k) return; this.gids = k; const L = this.L, sg = k ? -1 : 1; this.wax.setGuide((x, y) => Math.min(L.binnen(x, y), sg * (x - L.mx) + 0.0012)); }
  dek(w) { return this.vak.reduce((n, v) => n + (v[w] > 0.5), 0) / Math.max(1, this.vak.length); }
  bezigStrip() { return this.strip && ['lay', 'on', 'pull', 'rip'].includes(this.strip.stage); }
  /** Where we are in waxing: 0 wax, 1 strip, 2 rub, 3 pull. */
  fase() { const s = this.strip; if (s && (s.stage === 'lay' || s.stage === 'on')) return s.stuck < 0.8 ? 2 : 3; if (s?.stage === 'pull' || s?.stage === 'rip') return 3; return this.vers && this.wax.volume > 1.0e-8 && !this.lepel ? 1 : 0; }
  zijde(k) { const w = clamp(this.L.weg(k) / GOED); return this.strip && this.strip.side === k && !['show', 'gone'].includes(this.strip.stage) ? Math.min(0.99, w) : w; }
  step() {
    const L = this.L, f = this.fase(), af = [0, 1].filter(k => this.zijde(k) >= 1); return { id: 'bovenlip', name: 'Bovenlip', cam: 'gezicht', shine: 0.02, tool: null, tools: ['lippoeder', 'liphars', 'lipstrip', 'lippincet', 'lipkoel'], tasks: [
      { id: 'poeder', text: 'Dep haar bovenlip droog met een beetje poeder.', tool: 'lippoeder', goal: () => this.droog ? 1 : clamp(this.dek('poeder') / 0.74) * 0.99 },
      { id: 'harsen', text: () => { const q = this.fase(); return q === 0 && [0, 1].filter(k => this.zijde(k) >= 1).length === 1 ? 'Nu de andere kant. Weer van het midden naar de hoek.' : ZEG[q]; }, get tool() { return KETEN[f].tool; }, goal: () => (this.zijde(0) + this.zijde(1)) / 2 },
      { id: 'restjes', text: 'Haal de laatste haartjes weg met het pincet.', tool: 'lippincet', goal: () => { const n = L.staan; return n <= 0.035 * (L.tel[0] + L.tel[1]) ? 1 : af.length < 2 ? 0 : clamp(1 - n / Math.max(12, (1 - GOED) * (L.tel[0] + L.tel[1]))) * 0.99; } },
      { id: 'koelen', text: 'Koel haar huid met het koele watje.', tool: 'lipkoel', goal: () => this.klaar ? 1 : this.begon ? clamp(this.dek('koel') / 0.78) * 0.99 : 0 }] };
  }
  get tools() {
    const kleuren = Object.entries(KINDS).filter(([, k]) => !k.hidden).map(([id, k]) => ({ id, name: k.name, colour: k.colour })); return {
      lippoeder: { name: 'Poeder', pose: 'none', radius: 0.010, icon: '<circle cx="16" cy="18" r="8" class="f"/><path d="M9 7v.1M14 5v.1M20 6v.1M25 9v.1"/>' },
      liphars: { name: 'Warme hars', pose: 'none', radius: 0.0037, icon: 'kwast', settings: { breed: { name: 'Breedte', min: 5, max: 9, def: 7, step: 0.5, unit: 'mm' }, soort: { name: 'Hars', options: kleuren } } },
      lipstrip: { name: 'Strip', air: true, pose: 'none', icon: '<path d="M5 12l20-5 3 10-20 5z"/><path d="M9 14l14-3.5M10 18l14-3.5"/>' },
      lippincet: { name: 'Pincet', pose: 'none', radius: 0.0016, icon: '<path d="M16 4c-4 7-5 15-1 24M16 4c4 7 5 15 1 24"/>' },
      lipkoel: { name: 'Koel watje', pose: 'none', radius: 0.010, icon: '<circle cx="16" cy="16" r="10" class="f"/><path d="M16 10v12M11 13l10 6M21 13l-10 6"/>' } };
  }
  midden(x = 0) { const L = this.L, o = { b: [0, 0, 0], p: [0, 0, 0], n: [0, 0, 1] }; L.patch.land(L.mx + x, L.lijn(L.mx + x) + 0.004, o); return V(...o.p); }
  beeld(sec = 1.1) { const p = this.midden(); p.y -= 0.004; this.ctx.view({ at: { rest: p }, az: 0, el: 2, dist: 0.195, fov: 26 }, sec); }
  enter() { this.binnen = true; this.beeld(); this.toonKeten = -9; }
  /** Nothing of the work stays on her: strip, wax, powder, loose hairs. What was pulled is gone, what still stands stays. */
  leave() { super.leave(); this.houdStil(false, 0.3); this.binnen = false; this.af(); this.H.lappen.cotton_pad?.hide(); this.ctx.ui.chain(null); this.face.rest(0.4); }
  af() {
    const s = this.strip; if (s) { if (s.stage === 'rip') for (const h of s.list || []) if (!h.done && h.s >= 0) { h.done = true; this.L.pluck(h.i); } s.dispose(); this.strip = null; } this.pincet.leave(); this.lepel = null; this.houdt = null; this.vers = false; this.later.length = 0; this.wax.clear(); this.draden.clear(); for (const h of [...this.loose.list]) this.loose.remove(h); this.L.brows.alive.forEach((a, i) => { if (a && i < this.L.brows.n) this.L.plat(i, 0); }); this.poederWeg(); this.ctx.client.wince?.(0);
  }
  poederWeg() { if (!this.vak.some(v => v.poeder > 0)) return; for (const v of this.vak) { v.poeder = 0; veeg(this.S, v); } }
  pick(tool) { super.pick(); this.nu = tool; this.pincet.leave(); this.punt = null; this.lepel = null; this.H.lappen.cotton_pad?.schoon(); if (tool && this.binnen && this.strip?.stage === 'show') this.strip.put(); }
  een(t, tekst, sec = 3) { if (this.gezegd.has(t)) return; this.gezegd.add(t); this.ctx.ui.say(tekst, sec); }

  // ---- what the pointer does
  plek(c) { const h = this.L.patch.raycast(c.ray); return h && { ...h, x: h.rest.x, y: h.rest.y }; }
  down(c) {
    this.set = c.set; const t = c.tool, h = this.plek(c); if (t !== 'lipstrip' && (!h || !c.hit)) return false; if (t !== 'lipstrip') this.richt(c);
    if (this.bezigStrip() && t !== 'lipstrip') { this.zegBij('Trek eerst de strip eraf', c); return false; }
    if (this.strip && t !== 'lipstrip') this.strip.put();
    if (t === 'liphars') return this.harsOp(c, h); if (t === 'lipstrip') return this.stripOp(c, h);
    if (t === 'lippincet') { if (this.wax.volume > 4e-8) { this.zegBij('Eerst de strip op de hars', c); return false; } this.drukt = true; return this.pincet.down(c); }
    if (t === 'lipkoel' && !this.begon) { this.zegBij('Eerst de haartjes weghalen', c); return false; } if (t === 'lipkoel' && this.wax.volume > 4e-8) { this.zegBij('Leg eerst de strip op de hars', c); return false; }
    this.drukt = true; this.vorig = c.hit.rest.clone(); this.zaad = this.ctx.rand() * 60; this.dep(t, c.hit.rest, 0.4, 0.004); this.ctx.audio.play('huid_wipe', { intensity: 0.3 }); return true;
  }
  zegBij(tekst, c) { if (c.hit) this.zeg(tekst, c, 1.8); else this.ctx.ui.nudge?.(tekst); }
  move(c) {
    if (c.tool === 'lipstrip') return this.stripMee(c); if (!this.drukt || !c.hit) return; this.richt(c); if (c.tool === 'liphars') return this.harsMee(c); if (c.tool === 'lippincet') return this.pincet.move(c);
    const p = c.hit.rest, l = p.distanceTo(this.vorig); if (l < 0.0006) return; this.dep(c.tool, p, 0.10, l); this.vorig.copy(p); if ((this.weg2 = (this.weg2 || 0) + l) > 0.022) { this.weg2 = 0; this.ctx.audio.play('huid_wipe', { intensity: 0.28 }); }
  }
  /** While a hand works on her lip she holds her head still; she breathes and looks round again as soon as it is gone. */
  houdStil(aan, t = 0.6) { if (!!this.vastNu === aan) return; this.vastNu = aan; this.ctx.look.still?.(aan ? 0.94 : 0, t); }
  up(c) { super.up(c); this.houdStil(false); if (this.lepel) this.harsKlaar(); if (this.nu === 'lipstrip') this.stripUit(); }
  hover(c) {
    this.set = c.set; if (c.tool !== 'lipstrip') this.richt(c); else if (c.hit) this.richt(c); if (c.tool === 'lipstrip' && this.strip && ['on', 'pull'].includes(this.strip.stage) && this.strip.stuck >= 0.8 && this.t > (this.wees || 0) && this.pak(c)) this.ctx.ui.label('Pak vast en trek naar het midden', null, 0.25, 'trek');
  }
  /** Powder or the cool pad on her lip. k: how much at once, l: metres gone. */
  dep(t, p, k, l) {
    const S = this.S, R = 0.0085, van = this.vorig || p; this.gedept = this.t; if (t === 'lippoeder') {
      for (const v of this.vak) { const d = v.p.distanceTo(p); if (d < R) v.poeder = clamp(v.poeder + (k + l * 60) * sm(R, R * 0.55, d)); } if (this.droog && this.wax.volume) return; if (this.L.binnen(p.x, p.y) > -0.005) S.paint('tint', p, R * 0.95, (0.10 + 0.06 * k) * (LIP[this.ctx.who?.id]?.poeder ?? 1), { colour: POEDER, hardness: 0.1, from: van, grain: 'cloth', seed: this.zaad, mode: 'max' }); S.paint('wet', p, R, 0.6, { mode: 'wipe', from: van }); S.paint('oil', p, R, 0.5, { mode: 'wipe', from: van });
      if (!this.droog && this.dek('poeder') > 0.74) { this.droog = true; this.ctx.feel.tick('click'); this.ctx.feel.shine(this.U.toWorld(this.midden(), V()), 0.02); this.ctx.ui.refresh(); }
    } else {
      for (const v of this.vak) { const d = v.p.distanceTo(p); if (d < R) v.koel = clamp(v.koel + (k * 0.6 + l * 34) * sm(R, R * 0.5, d)); if (d < R && v.poeder) v.poeder = 0; } S.paint('tint', p, R, 0.8, { mode: 'wipe', colour: POEDER, from: van }); S.paint('wet', p, R * 0.95, 0.45, { hardness: 0.5, from: van, grain: 'cloth', seed: this.zaad }); S.paint('glow', p, R, 0.10, { hardness: 0.1, from: van }); S.paint('red', p, R * 1.1, clamp(0.03 + l * 6, 0, 0.25), { mode: 'wipe', from: van });
      const k2 = this.L.kant(p.x); this.rood[k2] = Math.max(0.10, this.rood[k2] - l * 3.2); this.wax.wipe(p.x, p.y, R, 0.5 + l * 160); this.wax.stir(); if (this.loose.wipe(p, R)) this.ctx.feel.tick('soft'); if (!this.klaar && this.dek('koel') > 0.78) this.koel();
    }
  }
  koel() { this.klaar = true; this.wax.clear(); this.poederWeg(); for (const h of [...this.loose.list]) this.loose.remove(h); this.ctx.audio.play('client_breath', { intensity: 0.5 }); this.face.both('mouthSmile', 0.16, 0.5); this.na(1.8, () => this.face.rest(0.8)); this.ctx.feel.tick('click'); this.ctx.feel.shine(this.U.toWorld(this.midden(), V()), 0.026); this.ctx.ui.refresh(); }
  na(s, f) { this.later.push([this.t + s, f]); }

  // ---- warm wax
  harsOp(c, h) {
    const L = this.L, W = this.wax; if (!this.droog) { this.zegBij('Eerst droog maken met poeder', c); return false; } const diep = L.binnen(h.x, h.y); if (diep < -0.0045 || W.free[Math.max(0, W.index(h.x, h.y))] <= 0.15) { this.zegBij(h.y < L.lijn(h.x) ? 'Niet op de lip. Blijf er net boven' : 'Blijf vlak boven haar lip', c); return false; }
    const k = L.kant(h.x), ander = W.vol[1 - k] > 2.4e-8; if (ander) { this.zegBij('Doe eerst de andere kant', c); return false; } if (L.weg(k) > 0.94) { this.zegBij('Deze kant is al glad', c); return false; }
    if (W.type !== this.kleur || this.set?.soort) { this.kleur = this.set?.soort || this.kleur; W.kind(this.kleur); } this.leid(k); this.drukt = true; this.vers = true; this.lepel = { at: this.naar(h), k, load: VOL, seed: this.ctx.rand() * 60, way: null, path: 0, uit: 0 }; const q = this.lepel; q.load -= W.drop(q.at[0], q.at[1], 0.0027, 0.0009) * 0.6; W.stir(); this.ctx.audio.play('brow_wax_lay', { intensity: 0.6, position: h.point }); return true;
  }
  /** The blade is wider than the pointer: it is led just so, that it stays above the lip. */
  naar(h) { const L = this.L, b = (this.set?.breed || 7) / 2000, lo = L.lijn(h.x) + 0.0005 + b * 0.92, hi = L.top(h.x) - 0.0007 - b * 0.92; return [h.x, lo > hi ? (lo + hi) / 2 : clamp(h.y, lo, hi)]; }
  harsMee(c, af = false) {
    const q = this.lepel, h = af ? null : this.plek(c), L = this.L, W = this.wax; if (!q || (!h && !q.doel)) return; if (h && Math.abs(h.x - L.mx) > 0.0035) { const k = L.kant(h.x); if (k !== q.k && (q.verst || 0) < 0.009 && L.weg(k) <= 0.94) { this.tegen[q.k] = 0; q.k = k; this.leid(k); q.uit = q.verst = 0; q.zei = false; this.tegen[k] = this.mee[k] = 0; } }   /* begun in or over the middle: the side is where the stroke goes */ const doel = q.doel = h ? this.naar(h) : q.doel, e = af ? 1 : 1 - Math.exp(-c.dt / 0.035), naar = [q.at[0] + (doel[0] - q.at[0]) * e, q.at[1] + (doel[1] - q.at[1]) * e], d = Math.hypot(naar[0] - q.at[0], naar[1] - q.at[1]); if (d < 0.00012) { this.lus('brow_wax_spread', false); return; }
    const n = Math.ceil(d / 0.0012), breed = (this.set?.breed || 7) / 1000, sg = q.k ? -1 : 1; let a = q.at; for (let i = 1; i <= n; i++) { const b = [q.at[0] + (naar[0] - q.at[0]) * i / n, q.at[1] + (naar[1] - q.at[1]) * i / n]; q.load = W.spread(a, b, { wide: breed, thick: 0.00042, load: q.load, seed: q.seed + q.path * 25 }); a = b; q.path += d / n; }
    const uit = (naar[0] - q.at[0]) * sg; q.uit += uit; q.verst = Math.max(q.verst || 0, q.uit); if (uit > 0) this.mee[q.k] += uit; else if ((c.dx || 0) * sg < 0) this.tegen[q.k] -= uit; else q.uit -= uit;   /* her skin may move under the blade when she makes a face */ if (q.uit < -0.006 && !q.zei) { q.zei = true; this.zegBij('Van het midden naar de hoek, met de haartjes mee', c); }
    const w = V(naar[0] - q.at[0], naar[1] - q.at[1]).normalize(); q.dir = (q.dir || w.clone()).lerp(w, 0.18).normalize(); q.way = [q.dir.x, q.dir.y]; const B = L.brows; for (let i = 0; i < B.n; i++) if (B.alive[i] && Math.hypot(B.root[i * 3] - naar[0], B.root[i * 3 + 1] - naar[1]) < breed * 0.62) L.plat(i, 1);
    q.at = naar; W.stir(); this.lus('brow_wax_spread', true, clamp(0.25 + d / Math.max(c.dt, 0.004) * 6)); if (q.load < VOL * 0.05 && !q.leeg) { q.leeg = true; this.ctx.ui.label('De spatel is leeg', null, 1.4, 'leeg'); }
  }
  harsKlaar() {
    const q = this.lepel, W = this.wax; this.harsMee({ dt: 0.016 }, true);   /* the blade is a little behind the pointer: it goes on to where she lets go */ this.lus('brow_wax_spread', false); this.lepel = null; if (q.path > 0.006 && q.way) { W.lift(q.at, q.way, (this.set?.breed || 7) / 1000); W.stir(); } W.upload(); const at = this.ctx.touch.onto(V(q.at[0], q.at[1], 0.2)); for (let i = 0; i < 4; i++) { const o = V((i - 1.5) * 0.0016, (this.ctx.rand() - 0.5) * 0.0010, 0); this.draden.start(at.clone().add(o), o.multiplyScalar(0.8), (1.2 + this.ctx.rand() * 2.4) * 1e-10, 0.006 + 0.008 * this.ctx.rand()); } this.ctx.ui.refresh();
  }

  // ---- the strip
  scherm(p) { return this.ctx.toScreen(this.ctx.touch.world(p)); }
  /** Is the pointer on the loose half of the strip, or right beside it? */
  pak(c) { const s = this.strip; let b = 1e9; for (let q = 0; q < s.n; q += 5) { if (s.find1(q) < s.L * 0.60) continue; const p = this.scherm(V(s.rest[q * 3], s.rest[q * 3 + 1], s.rest[q * 3 + 2])); b = Math.min(b, Math.hypot(p.x - c.x, p.y - c.y)); } return b < 30; }
  stripOp(c, h) {
    let s = this.strip; if (s && ['show', 'gone'].includes(s.stage)) { s.put(); if (s.stage === 'gone' && this.wax.volume < 1e-8) return false; } if (s?.stage === 'rip') return false;
    if (!s || s.stage === 'gone') {
      const pl = h && this.wax.patchAt(h.x, h.y); if (!pl || pl.n < 260) { this.zegBij(this.wax.volume > 1e-8 ? 'Leg de strip op de hars' : this.droog ? 'Eerst warme hars' : 'Eerst droog maken met poeder', c); return false; }
      const k = this.L.kant(pl.x); this.tegenaan = clamp(this.tegen[k] / Math.max(0.004, this.tegen[k] + this.mee[k]) * 1.4); s?.dispose(); s = this.strip = new Strook(this.T, pl); this.ctx.onHead.add(s.mesh); s.shape(); this.houdt = 'wrijf'; this.ver = 0; this.ctx.audio.play('brow_strip_press', { intensity: 0.3, position: h.point }); this.drukt = true; return true;
    }
    const goed = s.stuck >= 0.8, los = this.pak(c), f = h ? s.find(h.rest) : null; if (!los && (!f || f.d > 0.006)) return false; this.drukt = true; this.ver = 0; if (s.stage === 'pull' && !goed) s.relay();
    if (goed && (los || f?.s > s.L * 0.60)) { this.trekAan(c); return true; } if (los && !goed && f && f.s > s.L - 0.009) this.zegBij('Eerst goed vastwrijven', c); this.houdt = 'wrijf'; this.stripMee(c); return true;
  }
  stripMee(c) {
    const s = this.strip; if (!s) return; if (c.hit) this.richt(c); if (this.houdt === 'trek') return this.trek(c); if (this.houdt !== 'wrijf') return; const h = this.plek(c); if (!h) return; this.ver += c.moved || 0; if (s.stage === 'lay') { if (this.ver < 0.0005) return; s.stage = 'on'; }
    if (s.stage !== 'on') return; const f = s.find(h.rest); if (f.d > 0.007) { this.lus('brow_strip_rub', false); this.S.dents[3].off(); return; } const v = clamp(c.speed / 0.09); s.rub(h.rest, 0.0074, 1 - Math.exp(-c.dt * (1.6 + 16 * v))); this.S.dents[3].set({ point: { rest: h.rest }, radius: 0.0075, depth: 0.0006, move: V() }); this.lus('brow_strip_rub', v > 0.05, 0.2 + 0.8 * v); if (v > 0.1 && (s.beat = (s.beat || 0) + c.moved) > 0.004) { s.beat = 0; this.ctx.feel.tick('soft'); }
    if (!s.told && s.stuck >= 0.8) { s.told = true; s.settle(); this.ctx.feel.tick('click'); this.ctx.audio.play('brow_strip_press', { intensity: 0.4, position: h.point }); this.wijsLip(); this.ctx.ui.refresh(); }
  }
  wijsLip() { const s = this.strip; this.wees = this.t + 3; this.ctx.ui.label('Vast. Pak het losse eind', () => this.ctx.touch.world(s.edge(s.L - 0.002).p), 2.8, 'lipje'); }
  stripUit() { this.lus('brow_strip_rub', false); this.S.dents[3].off(); if (this.houdt === 'wrijf' && this.strip?.stage === 'on' && this.strip.stuck >= 0.8 && this.ver < 0.003) this.wijsLip(); if (this.houdt === 'trek' && this.strip?.stage === 'pull') this.ctx.client.wince?.(0); this.houdt = null; }
  /** She holds the loose end. A quick flick to the middle is best; just holding on until it lets go works as well. */
  trekAan(c) {
    const s = this.strip; this.ctx.ui.label('', null, 0, 'lipje'); s.begin(); this.houdt = 'trek'; const a = this.scherm(s.edge(s.L - 0.002).p), b = this.scherm(s.edge(0.002).p), l = Math.hypot(b.x - a.x, b.y - a.y) || 1; this.haal = { x: 0, y: 0, t: 0, ex: (b.x - a.x) / l, ey: (b.y - a.y) / l, px: l, m: s.L, k: 0, begon: false }; const e = s.edge(s.front);
    this.ctx.feel.hold({ at: () => this.ctx.touch.world(e.p), need: 1.15, resist: 0.8, flow: 0, r: 46, text: 'Trek naar het midden', clean: 'Los!', sounds: { press: 'brow_strip_pull', give: 'brow_wax_rip' }, onPress: (k, strain) => { if (s.stage !== 'pull') return; const q = Math.max(k, this.haal.k); s.pull(q, Math.max(strain, 0.5 * this.haal.k), 0); this.ctx.client.wince?.(0.10 + 0.30 * strain, s.side ? -0.4 : 0.4, { dicht: 1 }); }, onGive: () => this.ruk1(s, 0.86, 'vast'), onSlip: () => { if (s.stage === 'pull') { this.ctx.client.wince?.(0); this.face.rest(0.4); } } }); void c;
  }
  trek(c) {
    const s = this.strip, q = this.haal; if (s.stage !== 'pull') return; q.x += c.dx || 0; q.y += c.dy || 0; const ver = Math.hypot(q.x, q.y); if (ver < 4 && !q.begon) return; q.begon = true; q.t += c.dt; const langs = q.x * q.ex + q.y * q.ey, plat = langs / Math.max(1, ver); q.k = clamp(langs / (0.34 * q.px)); if (ver < 0.34 * q.px) return;
    if (plat < 0.25) { if (-q.y > 0.30 * q.px) this.gauw(s, 0.18, 'omhoog'); return; } const v = ver / q.px * q.m / Math.max(0.016, q.t); this.gauw(s, Math.min(sm(0.012, 0.065, v), 0.25 + 0.75 * sm(0.45, 0.85, plat)), v < 0.030 ? 'traag' : plat < 0.62 ? 'omhoog' : 'goed');
  }
  gauw(s, q, hoe) { this.ruk1(s, q, hoe); this.ctx.audio.play('brow_wax_rip', { intensity: 0.55 + 0.25 * q, position: this.ctx.touch.world(s.edge(s.L * 0.5).p) }); this.ctx.feel.tick('pop'); this.ctx.feel.release(); }
  /** It lets go. q 0..1: how well it was pulled; what was not caught stays where it stands. */
  ruk1(s, q, hoe) {
    if (s.stage !== 'pull') return; this.hoe = hoe; const blijft = clamp(0.03 + 0.34 * (1 - q) + 0.25 * (this.tegenaan || 0), 0, 0.5), B = this.L.brows; let n = 0; for (const h of s.list || []) if (B.kind[h.i] === 1 && this.ctx.rand() < blijft) { h.s = -1; n++; } s.blijft = n; s.release(); this.houdStil(false, 0.25); if (hoe === 'traag') s.time *= 2.3; this.zeer = 0.45 + 0.55 * (1 - q); this.begon = true; this.ctx.client.wince?.(0);
    this.na(0.05, () => this.ctx.client.react?.(this.zeer > 0.78 ? 'pijnErg' : 'pijn', clamp(0.42 + 0.5 * this.zeer), { dicht: 1 }));
  }
  /** The last bit is off: what she says of it, and the strip shows what is in it. */
  los(s) {
    const k = s.side, r = this.ctx.rand, L = this.L; this.ruk++; this.rood[k] = Math.max(this.rood[k], 0.45 + 0.35 * this.zeer); this.mee[k] = this.tegen[k] = 0; for (const v of this.vak) if (v.k === k && v.poeder) veeg(this.S, v);   /* the powder there came off with the wax */ for (let i = 0; i < L.brows.n; i++) if (L.brows.alive[i] && L.brows.side[i] === k) L.plat(i, 0); this.na(0.12, () => { this.vers = this.wax.vol[1 - k] > 1.2e-8 || this.wax.vol[k] > 2.6e-8; });
    const erg = this.hoe === 'traag' || this.hoe === 'omhoog', zin = this.hoe === 'traag' ? 'Au. Sneller mag wel, hoor' : this.hoe === 'omhoog' ? 'Au! Dat trok wel even' : this.ruk === 1 ? 'Oei! Dat prikt even' : ['Hè, dat ging snel', 'Dat viel mee', 'Pff, klaar'][r() * 3 | 0]; if (erg || this.ruk === 1 || r() < 0.55) { const w = this.ctx.who || {}; this.ctx.audio.play((w.hij ? 'client_laag_' : 'client_') + (erg ? 'au' : 'oef'), { intensity: 0.4 + 0.3 * this.zeer }); this.na(1.0, () => this.ctx.ui.say(zin, 2.2)); }
    if (erg) this.na(1.5, () => this.ctx.ui.label(this.hoe === 'traag' ? 'Trek in één snelle haal' : 'Houd de strip plat langs haar huid', null, 2.4, 'tip')); this.na(3.0, () => s.put()); this.na(0.4, () => this.ctx.ui.refresh()); if (L.weg(k) >= GOED) this.ctx.feel.shine(this.ctx.touch.world(this.midden((k ? -1 : 1) * L.hoek[k] * 0.6)), 0.014); this.ctx.save?.();
  }

  // ---- every frame
  update(dt) {
    this.t += dt; const L = this.L, s0 = this.strip; if (this.drukt && this.binnen && !(this.houdt === 'trek' && s0?.stage !== 'pull')) this.houdStil(true, 0.2); for (let i = this.later.length - 1; i >= 0; i--) if (this.later[i][0] <= this.t) this.later.splice(i, 1)[0][1](); L.heal(dt); this.wax.update(dt); this.loose.step(dt, this.ctx.feel.gravity); this.pincet.step(dt); this.draden.step(dt, this.lepelPunt(), this.ctx.feel.gravity, () => {}); if (s0?.step(dt)) { s0.dispose(); if (this.strip === s0) this.strip = null; this.ctx.ui.refresh(); }
    if (this.nu === 'lippincet' && !this.pincet.grip && this.begon && (this.glim = (this.glim || 0) - dt) < 0) { this.glim = 0.9; const S = L.brows, l = []; for (let i = 0; i < S.n && l.length < 9; i++) if (S.alive[i] && S.kind[i] === 1) l.push(i); if (l.length && l.length < 9) { const i = l[(this.beurt = (this.beurt || 0) + 1) % l.length]; this.ctx.feel.shine(this.ctx.touch.world(V().fromArray(S.root, i * 3)), 0.0024); } }   // the last few light up in turn
    this.blos(dt); const f = this.fase(), open = this.droog && (this.zijde(0) < 1 || this.zijde(1) < 1 || this.bezigStrip()), n = open ? f : -1; if (n !== this.toonKeten) { this.toonKeten = n; this.ctx.ui.chain(open ? KETEN : null, Math.max(0, f)); this.ctx.ui.refresh(); }
    this.hand(dt);
  }
  /** Waxed skin stays pink for a while. It sinks by itself and quicker with the cool pad. */
  blos(dt) { for (const k of [0, 1]) this.rood[k] = Math.max(this.rood[k] > 0.1 ? 0.10 : 0, this.rood[k] - dt * 0.0045); if ((this.blT = (this.blT || 0) + dt) < 0.5 || this.houdt) return; this.blT = 0; for (const v of this.vak) { const w = 0.78 * this.rood[v.k] * v.r * (v.vlek ??= 0.72 + 0.17 * Math.sin(v.p.x * 760 + 2 * Math.sin(v.p.y * 900)) + 0.11 * Math.sin(v.p.x * 1700 + v.p.y * 1300)), is = this.S.read('red', v.p); if (w > 0.03 && is < w - 0.03) this.S.paint('red', v.p, 0.0062, Math.min(0.09, 0.45 * (w - is)), { hardness: 0 }); } }
  lepelPunt() { return this.nu === 'liphars' && this.mik ? V().copy(this.lig).addScaledVector(this.ligN, 0.0006 + 0.010 * this.hoog) : null; }
  /** Hand, pad or tool at the pointer. */
  hand(dt) {
    const G = this.H.vingers, s = this.strip, t = this.nu, L = this.H.lappen.cotton_pad; if (!this.binnen) return; const M = this.U.headMatrix, cam = V().setFromMatrixColumn(this.ctx.look.camera.matrixWorld, 2);
    if (this.houdt === 'trek' || (s?.stage === 'rip')) { L?.hide(); G.weg(); this.strak(s); return; } this.strak(null);
    if (!this.volg(dt, 0.022)) { this.punt = null; return; } const op = this.hoog, k = 1 - op, n = V().copy(this.ligN).transformDirection(M);
    if (t === 'liphars') { L?.hide(); const q = this.lepel, at = q ? this.opHuid(q.at) : this.lig; if (q) this.lig.lerp(at, 0.6); this.inHand('liphars', SPATEL, 0.0005 + 0.010 * op, 0.3 + 0.5 * k); this.klodder(q ? clamp(q.load / VOL) : 1); }
    else if (t === 'lippincet') { L?.hide(); const g = this.pincet, vast = g.grip, houdt = g.held && g.held.t < 2.2, was = this._was ||= V(); this.punt = V().copy(this.lig).addScaledVector(this.ligN, houdt ? 0.0045 : 0.0012 + 0.007 * op); was.copy(this.lig); this.lig.copy(vast ? vast.at : this.punt); this.inHand('lippincet', PINCET, 0, 0.8, { dicht: vast || houdt ? 1 : 0, glide: 0.012 }); this.lig.copy(was); }
    else if (t === 'lippoeder' || t === 'lipkoel') this.watje(dt, k);
    else if (t === 'lipstrip') { L?.hide(); if (this.houdt === 'wrijf' && s) { const p = V().copy(this.lig).addScaledVector(this.ligN, 0.0012 + 0.010 * op).applyMatrix4(M); G.dep(p, n, this.rechts, 0.55 * k); } else G.weg(); }
    else { L?.hide(); G.weg(); }
  }
  /** While she pulls, the other hand holds the skin taut beside the corner of her mouth: it goes a little outwards there. */
  strak(s) { const L = this.L, D = this.S.dents[1]; this.span = to(this.span || 0, s && s.stage === 'pull' ? 1 : 0, 0.08, 0.016); if (this.span < 0.02) { if (this.gespannen) D.off(); this.gespannen = false; return; } const k = s ? s.side : this.kantS || 0, sg = k ? -1 : 1; this.kantS = k; this.gespannen = true; const x = L.mx + sg * (L.hoek[k] + 0.010), o = { b: [0, 0, 0], p: [0, 0, 0], n: [0, 0, 1] }; if (!L.patch.land(x, L.lijn(x) - 0.002, o)) return D.off(); D.set({ point: { rest: V(...o.p) }, radius: 0.010, depth: 0.0008 * this.span, axis: V(0, 1, 0), length: 0.002, move: V(sg * 0.0016 * this.span, 0, -0.0004 * this.span) }); }
  opHuid([x, y]) { const p = this.ctx.touch.onto(V(x, y, 0.2)); return p; }
  watje(dt, k) {
    const m = this.mik, U = this.U, M = U.headMatrix, L = this.H.lap('kalm'), x = U.dirToRest(this.rechts, V()), off = 0.010 * this.hoog, anders = V().subVectors(m.at, m.rest); L.leg(this.S, V().copy(this.lig).sub(anders), this.ligN, x, off - 0.0006 * k, 0.55, anders.lengthSq() > 4e-8 ? anders : null); const hoger = L.op || 0; L.mee(V().copy(this.lig).addScaledVector(L.Z, off - 0.0006 * k + hoger)); L.druk(0.6 * k); if (this.H.vingers.w > 0.9) L.hide();
    const n = V().copy(this.ligN).transformDirection(M), p = V().copy(this.lig).addScaledVector(this.ligN, off + 0.0011).addScaledVector(L.Z, hoger).applyMatrix4(M); this.H.vingers.dep(p, n, this.rechts, 0.6 * k); const d = this.S.dents[0], q = k > 0.02 && U.nearest(m.rest); if (q) d.set({ point: q, radius: 0.0095, depth: 0.0007 * k, axis: V(1, 0, 0), length: 0, move: V() }); else d.off();
    if (this.drukt && this.t - (this.gedept || 0) > 0.06) this.dep(this.nu, m.rest, dt * 1.6, 0);
  }
  /** The lump of wax on the spatula gets smaller as it is spread. */
  klodder(f) { const t = this.H.vingers.kast.liphars; if (!t) return; t.lomp ??= (() => { let b = null; t.traverse(m => { if (/spatula_wax/.test(m.name)) b = m; }); return b; })(); const b = t.lomp; if (!b) return; if (b.userData.s0 === undefined) { b.userData.s0 = b.scale.clone(); b.userData.s = 1; } const w = Math.cbrt(0.06 + 0.94 * f); b.userData.s += (w - b.userData.s) * 0.2; const s = b.userData.s; b.scale.set(b.userData.s0.x * (0.8 + 0.2 * s), b.userData.s0.y * s, b.userData.s0.z * (0.8 + 0.2 * s)); b.userData.m0 ??= b.material; if ((t.kl || 'honing') !== this.kleur && b.material?.color) { t.kl = this.kleur; b.material = b.userData.m0; if (this.kleur !== 'honing') { b.material = b.material.clone(); b.material.color.set(KINDS[this.kleur].colour); } } }

  // ---- what stays, and what goes
  feiten() { return { heeft: true, weg: this.L.weg() }; }
  verslag() {
    this.af(); const w = [this.L.weg(0), this.L.weg(1)], glad = w.filter(x => x > 0.9).length, n = (w[0] + w[1]) / 2; if (n < 0.02) return null; const half = w.some(x => x < GOED), geen = w.every(x => x < GOED);
    return { key: 'bovenlip', good: Math.min(1, half ? n * 0.8 : n), did: glad === 2 ? 'bovenlip zacht geharst' : geen ? 'een deel van de bovenlip geharst' : half ? 'een kant van de bovenlip geharst' : 'bovenlip geharst', ...(half ? { left: geen ? 'de rest van de bovenlip' : 'de andere kant van de bovenlip' } : {}), text: geen ? 'Op de bovenlip staan nog haartjes' : half ? 'De andere kant van de bovenlip kan nog' : glad === 2 ? 'De bovenlip is glad en zacht' : 'Er staat nog een enkel haartje op de bovenlip' };
  }
  warm(aan) {
    if (aan) { const L = this.L, x = L.mx + L.hoek[0] * 0.5; this.leid(0); this.wax.drop(x, L.lijn(x) + 0.004, 0.003, 0.0006); this.wax.upload(); const s = this.proef = new Strook(this.T, { x, y: L.lijn(x) + 0.004, ax: 1, ay: 0, long: 0.022, wide: 0.007 }); this.ctx.onHead.add(s.mesh); s.begin(); s.shape(); if (L.brows.n) { const h = this.loose.take(Array.from({ length: 8 }, (_, i) => [x + i * 0.0005, L.lijn(x) + 0.004, L.brows.root[2] + 0.004]), { half: 2e-5, col: [0.02, 0.015, 0.01], rnd: 0.5 }); this.proefHaar = h; } this.loose.draw.update(this.loose.mesh, L.C.eyes.eyes, L.look.lighting.keyDirection, [0, 0]); }
    else { this.proef?.dispose(); this.proef = null; if (this.proefHaar) { this.loose.remove(this.proefHaar); this.proefHaar = null; } if (!this.lepel && !this.vers) this.wax.clear(); }
  }
  save() {
    const s = this.strip, w = new Set(this.L.save()); if (s?.stage === 'rip') for (const h of s.list || []) if (h.s >= 0) w.add(h.i); const g = this.pincet.grip; void g;
    return { weg: [...w], droog: +this.droog, klaar: +this.klaar, begon: +this.begon, rood: [...this.rood], poeder: this.vak.map(v => +(v.poeder > 0.5)), koel: this.vak.map(v => +v.koel.toFixed(2)), vers: +!!this.vers, soort: this.kleur, hars: s?.stage === 'rip' || !this.wax.volume ? null : this.wax.save(), strip: s && ['on', 'lay', 'pull'].includes(s.stage) ? { place: s.place, press: Float32Array.from(s.press) } : null, tegen: [...this.tegen], mee: [...this.mee], los: this.loose.save(), ruk: this.ruk };
  }
  load(d) {
    this.drukt = false; this.lepel = null; this.houdt = null; this.later.length = 0; this.strip?.dispose(); this.strip = null; this.pincet.leave(); this.draden.clear(); this.lus('brow_wax_spread', false); this.lus('brow_strip_rub', false); this.L.load(d.weg); this.droog = !!d.droog; this.klaar = !!d.klaar; this.begon = !!d.begon; this.rood = [...(d.rood || [0, 0])]; this.vak.forEach((v, i) => { v.poeder = d.poeder?.[i] || 0; v.koel = d.koel?.[i] || 0; }); this.vers = !!d.vers; this.kleur = d.soort || 'honing'; this.tegen = [...(d.tegen || [0, 0])]; this.mee = [...(d.mee || [0, 0])]; this.ruk = d.ruk || 0; this.wax.load(d.hars); this.loose.load(d.los); this.toonKeten = -9; this.face.rest(0.3);
    const B = this.L.brows; if (d.hars) for (let i = 0; i < B.n; i++) if (B.alive[i] && this.wax.at(B.root[i * 3], B.root[i * 3 + 1]) > 5e-5) this.L.plat(i, 1); if (d.strip) { const s = this.strip = new Strook(this.T, d.strip.place); this.ctx.onHead.add(s.mesh); s.press.set(d.strip.press); s.stage = 'on'; s.laid = 0; s.told = s.stuck >= 0.8; } if (!this.binnen) this.af();
  }
  dispose() { this.houdStil(false, 0.3); this.af(); this.face.rest(0.3); this.proef?.dispose(); this.wax.dispose(); this.draden.dispose(); this.loose.dispose(); }
}
