// What the steps of the facial share: following the pointer over her skin, a tool in the hand, strokes with one tool.
import * as THREE from 'three';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), to = (a, b, t, dt) => b + (a - b) * Math.exp(-dt / t), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const GEZICHT = ['forehead', 'nose', 'cheek_L', 'cheek_R', 'chin'];

/** Seen from outside? The inside of mouth and nostrils is skin too, but nobody gets there. */
function buiten(U, x, y, z) {
  const r = 0.2, dx = x - U.mid.x, dz = z - (U.mid.z - 1.15 * U.gap), l = Math.hypot(dx, dz) || 1; for (const [a, c] of [[0, 1], [dx / l, dz / l]]) { const h = U.cast(x + a * r, y, z + c * r, -a, 0, -c); if (!h || h[0] > r - 0.004) return true; } return false;
}
/** The places in these zones that a hand reaches easily: not under or right beside brows, lips and nostrils, not the strip against the towel, not round the corner. */
export function bereik(S, guard, zones, ms = 1e9) {
  // ms: work it out a little every frame beforehand, so that nothing stutters at the first stroke
  const P = S.sp, M = S._mag ||= new Map(); const naam = zones.join(); let L = M.get(naam); if (!L) { L = []; L.i = 0; M.set(naam, L); } if (L.i >= S.samples) return L; const U = S.surface, hoog = U.mid.y + 0.82 * U.gap, tot = performance.now() + ms;
  for (let i = L.i; i < S.samples; i++, L.i = i) { if (i % 8 === 0 && performance.now() > tot) return L; const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (y < hoog && zones.includes(S.sz[i]) && guard.every(g => { const l = Math.hypot((x - g.c.x) / g.r.x, (y - g.c.y) / g.r.y, (z - g.c.z) / g.r.z); return g.out ? l < 0.90 : l > 1.22; }) && buiten(U, x, y, z)) L.push(i); } return L;
}
/** How much of that has at least so much of a layer, 0..1. */
export function gedekt(S, guard, layer, zones, least) {
  const D = S.data?.[layer]; if (!D || !S.sp || !S.sz) return S.cover(layer, zones, least); const L = bereik(S, guard, zones); let n = 0; for (const i of L) if (D[i] >= least) n++; return L.length ? n / L.length : 0;
}
/** A place that is still bare, the larger the better: rest position, or null when there are only crumbs left. */
export function kaal(S, guard, layer, zones, least, rand) {
  const D = S.data[layer], P = S.sp, K = bereik(S, guard, zones).filter(i => D[i] < least); let best = null, most = 3; for (let n = 0; n < 10 && K.length; n++) { const i = K[rand() * K.length | 0] * 3; let c = 0; for (const q of K) if ((P[q * 3] - P[i]) ** 2 + (P[q * 3 + 1] - P[i + 1]) ** 2 + (P[q * 3 + 2] - P[i + 2]) ** 2 < 1.7e-4) c++; if (c > most) { most = c; best = V(P[i], P[i + 1], P[i + 2]); } } return best;
}

/** How free of her eyes, brows and lips this place is, 0..1: there nothing presses in. */
export const vrij = (guard, p) => Math.min(1, ...guard.filter(g => !g.out).map(g => sm(0.95, 1.35, Math.hypot((p.x - g.c.x) / g.r.x, (p.y - g.c.y) / g.r.y, (p.z - g.c.z) / g.r.z))));
/** The same for a dent with a length: its whole reach counts, not its middle only, else a roller on her cheek pulls the eyelid open. */
export const reikt = (guard, p, as, lengte, r) => { let z = 1; const q = V(), e = V(); for (const s of lengte ? [-1, -0.5, 0, 0.5, 1] : [0]) for (const g of guard) { if (g.out) continue; q.copy(p); if (as) q.addScaledVector(as, s * lengte); e.subVectors(g.c, q); const l = e.length(); q.addScaledVector(e, Math.min(r * 0.8, l) / (l || 1)); z = Math.min(z, vrij([g], q)); } return z; };

export class Deel {
  constructor(H) { this.H = H; this.ctx = H.ctx; this.S = H.skin; this.t = 0; this.mik = null; this.hoog = 1; this.lig = V(); this.ligN = V(0, 0, 1); this.drukt = false; this.lussen = new Set(); }
  get U() { return this.S.surface; }
  /** Where the pointer is on her skin, kept for the frames in between. */
  richt(c) { if (!c.hit) return null; const U = this.U, m = this.mik ||= { at: V(), n: V(), rest: V(), nieuw: true }; m.rest.copy(c.hit.rest); U.toRest(c.hit.point, m.at); U.dirToRest(c.hit.normal, m.n).normalize(); m.t = this.t; return m; }
  /** The place that follows the pointer softly; false when there is nothing under it. hoog: 1 floats, 0 touches. */
  volg(dt, traag = 0.02) {
    const m = this.mik; if (!m) return false; if (!this.drukt && this.t - m.t > 0.15) { this.mik = null; this.hoog = 1; this.H.vingers.weg(); for (const k in this.H.lappen) this.H.lappen[k].hide(); this.S.dents[0].off(); return false; }
    this.hoog = to(this.hoog, this.drukt ? 0 : 1, this.drukt ? 0.045 : 0.12, dt); if (m.nieuw) { m.nieuw = false; this.lig.copy(m.at); this.ligN.copy(m.n); } this.lig.lerp(m.at, 1 - Math.exp(-dt / (this.drukt ? traag : 0.05))); this.ligN.lerp(m.n, 1 - Math.exp(-dt / 0.07)).normalize(); return true;
  }
  get rechts() { return V().setFromMatrixColumn(this.ctx.look.camera.matrixWorld, 0); }
  /** o: { model, pose, r, lean, ons: so much of the handle stays towards us, then the arm never lies across her face }. op: metres above the skin. k: how hard, 0..1. */
  inHand(naam, o, op, k, extra) { o.node = this.H.vind(o.model); const M = this.U.headMatrix, p = V().copy(this.lig).addScaledVector(this.ligN, op).applyMatrix4(M), n = V().copy(this.ligN).transformDirection(M).lerp(V().setFromMatrixColumn(this.ctx.look.camera.matrixWorld, 2), o.ons || 0).normalize(); this.H.vingers.tool(naam, o, p, n, this.rechts, k, extra); return this.H.vingers.kast[naam]; }
  deuk(i, punt, radius, diepte, as = null, lengte = 0, mee = null) { const d = this.S.dents[i]; if (Math.abs(diepte) < 1e-6 || !punt) return d.off(); const p = punt.rest || punt, z = reikt(this.H.guard, p, as, lengte, radius); d.set({ point: punt, radius, depth: diepte * z, axis: as || V(1, 0, 0), length: lengte, move: (mee || V()).multiplyScalar(z) }); }
  lus(naam, aan, intensity = 0.4) { if (aan) this.lussen.add(naam); else if (!this.lussen.delete(naam)) return; this.ctx.audio.loop(naam, aan, { intensity }); }
  stil() { for (const n of [...this.lussen]) this.lus(n, false); }
  zeg(tekst, c, s = 1.4) { this.ctx.ui.label(tekst, this.ctx.anchor(c.hit), s, 'huid'); }
  // what every step may leave out
  enter() {} leave() { this.drukt = false; this.stil(); for (const d of this.S.dents) d.off(); }
  pick() { this.mik = null; this.hoog = 1; this.drukt = false; this.stil(); this.H.vingers.weg(); for (const d of this.S.dents) d.off(); }
  hover(c) { this.set = c.set; this.richt(c); }
  up() { this.drukt = false; this.stil(); }
  setting() {} warm() {} save() { return null; } load() {} dispose() {}
}
