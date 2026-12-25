/*
 * How every brow hair may lie: its place in a well kept brow, and how far a brush can take it from there. The treatment gives the shape
 * (form: metres outside the measured line at x, y); within it no hair lies across the line when it is brushed along the brow.
 *
 *   L.neat[i]           turn of hair i (radians from how it grew, as S.ang) when it lies along the shape
 *   L.high[i], L.low[i] how much further up and down it goes under a brush; upright its tip comes a little above the line
 *   L.over(i, a)        metres that hair i reaches outside the line when it is turned by a
 *   L.stand             0 = lies the natural way, 1 = lifted
 */
const ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), KB = 8, T0 = [0.3, 0.45, 0.6, 0.72, 0.82, 0.91, 1];
export class Lay {
  constructor(S) { this.S = S; this.B = S.brows; const F = () => new Float32Array(this.B.max).fill(NaN); this.neat = F(); this.high = F(); this.low = F(); this.run = F(); this.dir = F(); this.bunch = F(); this.stand = 0; this.out = null; this.o = [0, 0]; }
  form(out) { this.out = out; this.all(); }
  all() { this.neat.fill(NaN); this.bunch.fill(NaN); }
  forget(i) { this.neat[i] = NaN; this.bunch[i] = NaN; }
  sign(i) { return this.B.side[i] ? -1 : 1; }
  /** The turn that brings hair i in direction g as seen from the front (on her own side: 0 = to the temple, up = positive); at the temple the skin turns away, there the way over it goes back as well. */
  turn(i, g) { const B = this.B, f = i * 9, F = B.frame, e = (i * KB + KB - 1) * 4, x = Math.cos(g) * this.sign(i), y = Math.sin(g), z = -(x * F[f + 6] + y * F[f + 7]) / Math.max(0.25, F[f + 8]); return wrap(Math.atan2(x * F[f + 3] + y * F[f + 4] + z * F[f + 5], x * F[f] + y * F[f + 1] + z * F[f + 2]) - Math.atan2(B.home[e + 1], B.home[e])); }
  /**
   * Hair i turned by a, at t (0 root .. 1 tip as it grew), in the plane of its own follicle. A hair that a brush takes along bends in one soft bow; its own
   * waves would make a worm of it. (S.style 0: the way it was before, for visits that were kept then.)
   */
  bow(i, a, t) {
    const H = this.B.home, q = t * (KB - 1), k = Math.min(KB - 2, Math.floor(q)), u = q - k, o = (i * KB + k) * 4; let x = H[o] + (H[o + 4] - H[o]) * u, y = H[o + 1] + (H[o + 5] - H[o + 1]) * u, w = a * (0.62 + 0.38 * Math.min(1, t * 2));
    if (this.S.style) { const e = (i * KB + KB - 1) * 4, l = Math.hypot(H[e], H[e + 1]) || 1, X = H[e] / l, Y = H[e + 1] / l, f = Math.min(1, Math.abs(a) / 0.5), n = (y * X - x * Y) * 0.8 * f * (2 - f); x += Y * n; y -= X * n; w = a * (0.72 + 0.28 * Math.min(1, t * 1.5)); }
    const c = Math.cos(w), s = Math.sin(w); this.o[0] = x * c - y * s; this.o[1] = x * s + y * c; return this.o;
  }
  /** Where that point is on the resting face. */
  at(i, a, t) { const B = this.B, F = B.frame, f = i * 9, r = i * 3, [X, Y] = this.bow(i, a, t); this.o[0] = B.root[r] + F[f] * X + F[f + 3] * Y; this.o[1] = B.root[r + 1] + F[f + 1] * X + F[f + 4] * Y; return this.o; }
  over(i, a = this.B.ang[i]) { if (!this.out) return -1; const l = this.B.left[i]; let m = -1; for (const t of T0) { const p = this.at(i, a, t * l), v = this.out(p[0], p[1]); if (v > m) m = v; } return m; }
  /** Part of the hair (of its present length) that lies within the line, from the root on; 1 = all of it. */
  within(i, a = this.B.ang[i]) { const l = this.B.left[i], r = i * 3, base = Math.max(0, this.out(this.B.root[r], this.B.root[r + 1])); let was = -1, t0 = 0.05; for (let t = 0.05; t <= 1.0001; t += 0.05) { const p = this.at(i, a, Math.min(1, t) * l), v = this.out(p[0], p[1]) - base; if (v > 0) return t <= 0.051 ? 0.05 : t0 + 0.05 * Math.min(1, -was / Math.max(1e-9, v - was)); was = v; t0 = t; } return 1; }
  know(i) {
    if (this.neat[i] === this.neat[i]) return; const { S, B } = this, s = B.side[i], sg = this.sign(i), u = B.u[i], v1 = u / S.last(s), q = B.q[i], r = B.rnd[i], front = Math.max(0, 1 - Math.max(0, u) / 0.16), up = this.stand, root = this.out ? this.out(B.root[i * 3], B.root[i * 3 + 1]) : 1;
    this.run[i] = S.slope(s, u); let g = 0, a = 0, left = 1; const fits = root < 0.0012, most = Math.max(-0.00028, root + 0.00003);
    for (const part of up ? [1, 0.6, 0.3, 0] : [0]) {   // lifted as far as it can within the line
      const w1 = Math.min(1, Math.max(0, (v1 - 0.62) / 0.30)), E = S.tip(s), rx = Math.abs(B.root[i * 3]), ry = B.root[i * 3 + 1], rim = ease((q - 0.25) / 0.5) * ease((u - 0.12) / 0.2) * (1 - up * part), own = S.fair(s, u, q, up * part), g1 = own + wrap(Math.atan2(E[1] - ry, Math.max(0.0006, E[0] - rx)) - own) * ease(w1) * (1 - 0.35 * up * part) * (1 - rim) + wrap(S.brim(s, Math.max(0, u), B.len[i] * B.left[i] * 0.9) - 0.04 - 0.13 * ease((q - 0.65) / 0.35) * ease((0.85 - v1) / 0.2) - own) * rim + (r - 0.5) * (up ? 0.10 : 0.17) * (1 - 0.5 * w1) + (r * 7.31 % 1 - 0.5) * 0.34 * front, a1 = this.turn(i, g1); let best = a1, bm = fits ? this.over(i, a1) : -1;
      for (let d = 1; d < (v1 > 0.9 ? 3 : u < 0.3 ? 28 : 18) && bm > most; d++) for (const w of [-1, 1]) { if (w > 0 && d > 5) continue; const b = a1 + sg * w * d * 0.05, v = this.over(i, b); if (v < bm - 0.00002) { bm = v; best = b; if (v <= most) break; } }
      if (bm < left) { left = bm; a = best; g = g1 + (best - a1) * sg; } if (left <= Math.max(most, 0.00025)) break;
    }
    const reach = (w, room, far) => { let d = 0; while (d < far && (root >= 0.0012 || this.over(i, a + sg * w * (d + 0.06)) < room + Math.max(0, root))) d += 0.06; return d; };
    this.neat[i] = a; this.dir[i] = g; this.high[i] = reach(1, 0.0004 + 0.0016 * r, Math.max(0, Math.min(1.3, 1.52 - g))); this.low[i] = reach(-1, 0.0006, 1.2);
  }
  /** Which of these hairs lie by themselves above the brow: skin between them and what lies under them over most of their length. angle(i): their turn, part(i): how much of them there is. */
  single(list, angle, part, gap = 0.0003, share = 0.5) {
    const B = this.B, H = list.filter(i => B.q[i] < 0.5 && B.u[i] > 0.2 && B.u[i] < 0.8).map(i => B.half[i]).sort((a, b) => a - b), strong = 0.7 * (H[H.length >> 1] || 0); list = list.filter(i => B.half[i] >= strong * 0.5);   // the finest hairs carry nothing and do not show by themselves
    const W = 0.00025, N = 640, top = [new Float32Array(N).fill(-1), new Float32Array(N).fill(-1)], lane = i => { const C = [], a = angle(i), l = part(i); let was = null; for (let k = 0; k <= 8; k++) { const p = this.at(i, a, l * k / 8), b = Math.min(N - 1, Math.floor(Math.abs(p[0]) / W)), y = p[1]; if (was && Math.abs(b - was[0]) > 1) { const d = Math.sign(b - was[0]); for (let e = was[0] + d; e !== b; e += d) C.push([e, was[1] + (y - was[1]) * (e - was[0]) / (b - was[0])]); } C.push(was = [b, y]); } return C; };
    const join = (i, C) => { const T = top[B.side[i]]; for (const [b, y] of C) if (y > T[b] && B.half[i] >= strong) T[b] = y; }; let rest = []; for (const i of list) { const C = lane(i); if (B.q[i] < 0.5) join(i, C); else rest.push([this.out ? this.out(B.root[i * 3], B.root[i * 3 + 1]) : 0, i, C]); }
    rest.sort((a, b) => a[0] - b[0]); for (let n = -1; n !== rest.length;) { n = rest.length; rest = rest.filter(([, i, C]) => { const T = top[B.side[i]]; let near = 0; for (const [b, y] of C) if (y - T[b] < gap) near++; if (near < C.length * share) return true; join(i, C); return false; }); }
    return rest.map(r => r[1]).filter(i => B.u[i] > 0.08 && B.u[i] < 0.97);
  }
  /** Turn of hair i under a brush that goes in direction phi (her own side). k: 1 = the stroke goes along the brow and lays it neatly, 0 = the hair follows the hand. */
  under(i, phi, hand) { this.know(i); const c = Math.cos(phi - this.run[i] - 0.22), t = hand ? Math.min(1, Math.max(0, (c - 0.45) / 0.38)) : 1; this.k = t * t * (3 - 2 * t); this.against = c < -0.15; if (this.k > 0.999) return this.neat[i]; const d = Math.min(this.high[i], Math.max(-this.low[i], wrap(phi - this.dir[i]))); return this.neat[i] + this.sign(i) * d * (1 - this.k); }
  /** The same, drawn to the middle of its little group (gel). */
  tuft(i, much) {
    this.know(i); if (this.bunch[i] !== this.bunch[i]) { const G = this.S.groups(), q = i * 3; this.bunch[i] = this.neat[i]; if (G[q] === G[q]) { const l = Math.max(0.004, this.B.len[i] * this.B.left[i]) * 0.92, c = this.S.fair(this.B.side[i], G[q + 2], this.B.q[i], this.stand); let a = this.neat[i] + wrap(this.turn(i, Math.atan2(G[q + 1] + Math.sin(c) * l, G[q] + Math.cos(c) * l)) - this.neat[i]) * much * (this.stand ? 0.2 : 1) * Math.min(1, Math.max(0, 1.5 - 2.1 * this.B.u[i])) * (this.B.q[i] > 0.5 ? 0.5 : 1), most = Math.max(-0.0002, this.over(i, this.neat[i]) + 0.00005); for (let r = 0; r < 5 && this.over(i, a) > most; r++) a = (a + this.neat[i]) / 2; this.bunch[i] = a; } } return this.bunch[i];
  }
}
