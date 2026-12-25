// What the comb has said. For every guide the direction in which it lies over the head, from the root on, and how high it stands there.
// Hair follows the path the comb took after it passed the root; where the comb stopped, gravity takes over again. Head space, metres.
import { clamp, lerp, smooth, hash1 } from './math.js';
import { aim, isShort } from './stand.js';

export const SLOTS = 5, STEP = 0.035;                       // five places along the hair, 3.5 cm apart: the first 14 cm lie as they were combed
const T3 = [0, 0, 0], Q = {}, FORM = ['form', 'up', 'mess', 'wax', 'matte', 'fore'];

export class Way {
  constructor(sim) {
    const G = sim.G; this.sim = sim; this.G = G; this.dir = new Float32Array(G * SLOTS * 3); this.k = new Float32Array(G * SLOTS); this.rise = new Float32Array(G);
    this.quick = new Float32Array(G);                       // 1: beside the parting, where the hair must have its height at once or a notch shows
    this.own = new Float32Array(G);                         // 1: lies as it falls of itself, not combed: thin and close to her head
    this.loose = new Float32Array(G);                       // 1: a loose lock at the temple, not laid against the head
    this.aft = new Uint8Array(G);                           // 1: combed to the back, so its lengths hang behind her shoulder
    // short hair that was put in a model (stand.js). form: 1 when it was; up: how high it stands at the root; mess: how much each lock goes its own way; wax, matte: product, and whether it is a paste without shine; fore (long hair): 1 when it was brought forward, so it may lie on her forehead as far as her eyebrows
    for (const n of FORM) this[n] = new Float32Array(G);
    this.zone = new Float32Array(G);                        // up to how far from the root the combed line holds (follows from k)
    this.pass = new Float32Array(G).fill(-1); this.near = new Float32Array(G); this.wide = new Float32Array(G); this.odo = 0; this.at = null; this.time = -9; this.todo = new Set(); this.fresh = new Set();
  }
  clear(g) { if (g == null) { this.dir.fill(0); this.k.fill(0); for (const n of ['rise', 'zone', 'quick', 'own', 'loose', 'aft', ...FORM]) this[n].fill(0); this.stop(); return; } this.dir.fill(0, g * SLOTS * 3, (g + 1) * SLOTS * 3); this.k.fill(0, g * SLOTS, (g + 1) * SLOTS); this.rise[g] = this.zone[g] = this.quick[g] = this.own[g] = this.loose[g] = this.aft[g] = this.form[g] = this.up[g] = this.mess[g] = this.fore[g] = 0; }
  stop() { this.pass.fill(-1); this.odo = 0; this.at = null; this.todo.clear(); this.fresh.clear(); }
  save() { return { dir: this.dir.slice(), k: this.k.slice(), rise: this.rise.slice(), quick: this.quick.slice(), own: this.own.slice(), loose: this.loose.slice(), ...Object.fromEntries(FORM.map(n => [n, this[n].slice()])) }; }
  load(o) { this.stop(); for (const n of ['dir', 'k', 'rise', 'quick', 'own', 'loose', ...FORM]) if (o?.[n]) this[n].set(o[n]); else this[n].fill(0); for (let g = 0; g < this.G; g++) this.span(g); }
  span(g) { let z = 0; for (let s = 0; s < SLOTS; s++) if (this.k[g * SLOTS + s] > 0.25) z = (s + 1) * STEP; this.zone[g] = z; let b = 0, w = 0; for (let s = 1; s < 4; s++) { const e = g * SLOTS + s; b += this.k[e] * this.dir[e * 3 + 2]; w += this.k[e]; } this.aft[g] = w > 0.8 && b < -0.55 * w ? 1 : 0; }
  copy(from, to) { for (let s = 0; s < SLOTS; s++) { this.k[to * SLOTS + s] = this.k[from * SLOTS + s]; for (let c = 0; c < 3; c++) this.dir[(to * SLOTS + s) * 3 + c] = this.dir[(from * SLOTS + s) * 3 + c]; } for (const n of ['rise', 'zone', 'quick', 'own', 'loose', 'aft', 'form', 'up', 'mess', 'fore']) this[n][to] = this[n][from]; }
  // Direction at distance u from the root into out; returns how firmly the hair was combed there, 0..1.
  look(g, u, out) {
    const f = Math.max(0, u / STEP - 0.5), s = Math.min(SLOTS - 1, Math.floor(f)), t = Math.min(1, f - s), e = Math.min(SLOTS - 1, s + 1), a = g * SLOTS + s, b = g * SLOTS + e, last = s === SLOTS - 1, ka = this.k[a], kb = last ? 0 : this.k[b]; if (ka <= 0 && kb <= 0) return 0;
    const D = this.dir, wa = ka * (1 - t) + 1e-6, wb = last ? 0 : kb * t; for (let c = 0; c < 3; c++) out[c] = D[a * 3 + c] * wa + D[b * 3 + c] * wb; const l = 1 / (Math.hypot(out[0], out[1], out[2]) || 1); out[0] *= l; out[1] *= l; out[2] *= l;
    return ka * (1 - t) + kb * t;
  }
  // Hair at the side that was combed upwards, but not on over the top: 0..1. It gets height at the root and then falls over on its own side.
  tossed(g) {
    const a = g * SLOTS, D = this.dir, k = this.k, up = smooth(0.3, 0.6, Math.max(k[a] * D[a * 3 + 1], k[a + 1] * D[a * 3 + 4])); if (!up) return 0; let over = 0; for (let s = 2; s < SLOTS; s++) over = Math.max(over, smooth(0.3, 0.6, k[a + s]) * (1 - smooth(0.05, 0.3, D[(a + s) * 3 + 1])));
    const n = this.sim.nor, y = this.sim.root[g * 3 + 1] - this.sim.centre[1], z = this.sim.root[g * 3 + 2] - this.sim.centre[2]; return up * (1 - over) * Math.max(smooth(0.35, 0.65, Math.abs(n[g * 3])), 1 - smooth(0.05, 0.095, y + 0.45 * Math.max(0, z)));
  }
  // On which side of her head combed hair hangs: 1, -1, or 0 when the comb has not decided that.
  side(g) { let x = 0, k = 0; for (let s = 0; s < SLOTS; s++) { const w = this.k[g * SLOTS + s]; x += w * this.dir[(g * SLOTS + s) * 3]; k += w; } if (k < 0.7) return 0; x /= k; const r = this.sim.root[g * 3] - this.sim.centre[0]; if (Math.abs(x) > 0.28 && !(x * r < 0 && this.tossed(g) > 0.3)) return Math.sign(x); return Math.abs(r) > 0.012 ? Math.sign(r) : 0; }
  say(g, s, x, y, z, w) { const a = g * SLOTS + s, D = this.dir; let l; D[a * 3] += (x - D[a * 3]) * w; D[a * 3 + 1] += (y - D[a * 3 + 1]) * w; D[a * 3 + 2] += (z - D[a * 3 + 2]) * w; l = Math.hypot(D[a * 3], D[a * 3 + 1], D[a * 3 + 2]); if (l < 0.05) { D[a * 3] = x; D[a * 3 + 1] = y; D[a * 3 + 2] = z; } else { D[a * 3] /= l; D[a * 3 + 1] /= l; D[a * 3 + 2] /= l; } this.k[a] += (1 - this.k[a]) * w; }

  // One small step of the comb from a to b (direction d, length len). Tells which guides now lie differently.
  // o: { way, side, lift, mess } what the comb is set to (stand.js); without it the hair goes where the hand goes.
  stroke(a, b, d, len, radius, strength, time, together, wet, o) {
    const { sim, G, pass, near, wide } = this, { root, nor, p, M, mode, leader, a: A } = sim, out = [];
    if (!this.at || time - this.time > 0.3 || Math.hypot(a.x - this.at[0], a.y - this.at[1], a.z - this.at[2]) > 0.02) { pass.fill(-1); wide.fill(0); this.odo = 0; }   // the comb was lifted: a new stroke
    const from = this.odo; this.odo += len; this.at = [b.x, b.y, b.z]; this.time = time; const coils = this.sim.T.stand > 0.9, R = radius * (coils ? 1.7 : 1.15), pace = strength * 55 * len;   // coils take their neighbours along, so the edge of what was combed is soft
    for (let g = 0; g < G; g++) {
      if (mode[g] || (together && leader[g] !== g)) continue; const k = g * 3; let x = root[k] - a.x, y = root[k + 1] - a.y, z = root[k + 2] - a.z; if (x * x + y * y + z * z > 0.05) continue;
      const n = (x * nor[k] + y * nor[k + 1] + z * nor[k + 2]) * 0.85; x -= n * nor[k]; y -= n * nor[k + 1]; z -= n * nor[k + 2];   // the comb rides on top of the hair, up to a few centimetres above the root
      const t = clamp(x * d.x + y * d.y + z * d.z, 0, len), e = Math.hypot(x - d.x * t, y - d.y * t, z - d.z * t);
      if (e < R && Math.abs(n) < 0.05) { if (pass[g] < 0 || e < near[g]) { pass[g] = from + t; near[g] = e; wide[g] = Math.max(wide[g], 1 - smooth(coils ? 0.4 : 0.6, 1, e / R)); } }
      else if (pass[g] < 0) for (let i = 1; i < M && A[i] < 0.11; i++) {   // the comb came down on this hair a little way from its root
        const j = (g * M + i) * 3, X = p[j] - b.x, Y = p[j + 1] - b.y, Z = p[j + 2] - b.z, q = Math.hypot(X, Y, Z); if (q < radius * 0.9) { pass[g] = Math.max(0, this.odo) - A[i]; near[g] = q; wide[g] = 1 - smooth(0.5, 1, q / radius); break; }
      }
      if (pass[g] === -1) continue; const D = this.odo - pass[g]; if (D < 0 || D > SLOTS * STEP + 0.01 || wide[g] < 0.03) continue;
      const w1 = pace * wide[g]; let dx = d.x, dy = d.y, dz = d.z; if (isShort(sim, g)) { this.model(g, d, 1 - Math.exp(-w1 * 1.6), o, wet(g), D); this.span(g); out.push(g); continue; }
      const aside = smooth(0.5, 0.8, Math.abs(dx)) * (1 - smooth(0.35, 0.6, -dy)) * (1 - smooth(0.6, 0.85, dz)); if (aside > 0 && root[k + 1] > sim.centre[1] - 0.01) { const row = aside * smooth(0.2, 0.6, nor[k + 2]); dz -= Math.max(0, dz) * aside + 0.5 * row; dy += Math.max(0, -dy) * 0.7 * row + 0.3 * row; const l = 1 / Math.hypot(dx, dy, dz); dx *= l; dy *= l; dz *= l; }   // combed to the side it lies over the top of her head, not over her forehead; only a stroke that goes down makes a fringe
      for (let s = 0; s < SLOTS; s++) {
        const u = D / STEP - 0.5 - s, w = s === 0 && u < 0 ? 1 : Math.max(0, 1 - Math.abs(u)); if (w > 0) this.say(g, s, dx, dy, dz, 1 - Math.exp(-w1 * w)); else if (u < 0) this.k[g * SLOTS + s] *= Math.exp(-w1 * 0.8);   // further on the hair comes along loose
      }
      if (together && D < STEP * 2 && root[k + 2] > sim.centre[2] + 0.03) {   // curls in the front row: a stroke forward or down over her forehead brings it there, any other stroke takes it away again
        const X = Math.abs(root[k] - sim.centre[0]), mid = 1 - smooth(0.050, 0.066, Math.max(X, Math.abs(b.x - sim.centre[0]))), to = Math.max(smooth(0.25, 0.5, d.z), smooth(0.45, 0.75, -d.y) * smooth(0.02, 0.05, b.z - sim.centre[2])) * (1 - smooth(0.55, 0.8, Math.abs(d.x))) * mid;
        this.fore[g] += (to - this.fore[g]) * (1 - Math.exp(-w1 * 1.6)); }
      if (D < STEP * 1.6) { const up = smooth(0.35, 0.85, d.y), back = smooth(0.4, 0.9, -d.z), want = Math.max(up, back * 0.42, 0.12 * (1 - smooth(0, 0.5, -d.y))) * (1 - 0.85 * wet(g)); this.rise[g] += (want - this.rise[g]) * (1 - Math.exp(-w1 * 1.2)); this.quick[g] *= Math.exp(-w1); this.own[g] *= Math.exp(-w1); if (w1 > 0.02) this.loose[g] = 0; }
      this.span(g); if (together) { for (let l = 0; l < G; l++) if (leader[l] === g && !mode[l]) { if (l !== g) this.copy(g, l); out.push(l); } } else out.push(g);
    }
    for (const g of out) { this.todo.add(g); this.fresh.add(g); } return out;
  }
  // Short hair is put in a model. w: how much this small step changes. The comb set to a direction lays the whole hair at once; without a setting each part of it follows the comb as it passes.
  model(g, d, w, o, wet, D) {
    const a = g * SLOTS, was = this.form[g], w0 = was ? w : Math.max(w, 0.5); this.form[g] = 1; this.quick[g] = this.own[g] = this.loose[g] = 0; const n = this.sim.nor;
    if (o?.way) for (let s = 0; s < SLOTS; s++) { this.say(g, s, ...aim(this.sim, g, o.way, o.sideOf?.(g) ?? o.side ?? 0, s * STEP + STEP / 2, T3), w0); this.k[a + s] = Math.max(this.k[a + s], w0); }
    else for (let s = 0; s < SLOTS; s++) { const u = D / STEP - 0.5 - s, f = s === 0 && u < 0 ? 1 : u >= 0 ? 1 : Math.max(0, 1 + u); if (f > 0) this.say(g, s, d.x, d.y, d.z, u > 1.2 && this.k[a + s] > 0.5 ? 0 : 1 - (1 - w) ** (1.4 * f)); else if (this.k[a + s] < 0.3 || !was) this.say(g, s, d.x, Math.min(d.y, 0.25) - 0.12 * -u, d.z, w * 0.7); }
    if (!(D < STEP * 1.6 || o?.way)) return; const out = d.x * n[g * 3] + d.y * n[g * 3 + 1] + d.z * n[g * 3 + 2], z = this.sim.root[g * 3 + 2] - this.sim.centre[2];   // combed away from the skin it stands up, along the skin it lies down
    const slope = o?.way === 'omhoog' ? lerp(0.16, 1, smooth(0.005, 0.070, z)) * lerp(1, 0.94, smooth(0.045, 0.070, Math.abs(this.sim.root[g * 3] - this.sim.centre[0]))) : 1, want = slope * (o?.way ? { omhoog: 0.60, opzij: 0.31, achter: 0.1, voren: 0.16, gordijn: 0.34 }[o.way] ?? 0.2 : clamp(0.12 + 0.75 * Math.max(0, d.y) * smooth(0, 0.05, z) + 0.6 * Math.max(0, out), 0, 0.62)), top = Math.max(want, (o?.lift ?? 0) * want * 1.6), keep = o?.lift == null ? this.up[g] : 0;   // a comb leaves the height that the dryer gave
    const to = clamp(Math.max(top, Math.min(keep, want * 1.75)), 0, 1) * (1 - 0.35 * wet); this.up[g] += (to - this.up[g]) * w0; this.mess[g] += ((o?.mess ?? 0.06) - this.mess[g]) * w0;
  }
  // How straight hair lies of itself: at the front it first goes back from the hairline, with a little height, then over the temple and down beside her face, close to her head as far as the ear.
  natural(g, side, c, part, curls) {
    const { root, leader } = this.sim, x = root[g * 3] - c[0], y = root[g * 3 + 1] - c[1], z = root[g * 3 + 2] - c[2], f0 = smooth(-0.025, 0.03, z) * smooth(-0.02, 0.012, y), at = toPart(part, root[g * 3], root[g * 3 + 2], Q), gap = Math.abs(at.off), end = part.crisp < 1 && !curls && y > 0.02 ? smooth(0.70, 0.96, at.t) * (1 - smooth(1.16, 1.34, at.t)) * (1 - smooth(0.018, 0.042, gap)) : 0,   // end: where her own line stops, the hair goes on to the back and closes over the crown
      by = Math.max(end, part.crisp && y > 0.02 ? (1 - smooth(0.014, 0.036, gap)) * smooth(-0.12, -0.02, at.t) * (1 - smooth(1.0, 1.12, at.t)) : 0), f = Math.max(f0, by); if (f < 0.3) return false;
    const px = -(part.b[2] - part.a[2]), pz = part.b[0] - part.a[0], pl = (Math.sign(at.off) || 1) / (Math.hypot(px, pz) || 1), OUT = [[px * pl * 0.72, 0.7, pz * pl * 0.72 - 0.06], [px * pl, 0.05, pz * pl - 0.12]];   // away from the line
    if (end > 0) { const bl = 1 / (Math.hypot(px, pz) || 1), bx = pz * bl, bz = -px * bl; [[0.75, 0.6], [0.6, -0.06]].forEach(([w, up], s) => { const B = [bx + px * pl * w, up, bz + pz * pl * w]; for (let n = 0; n < 3; n++) OUT[s][n] = lerp(OUT[s][n], B[n], end); }); }
    const h = hash1(leader[g] * 5 + 2), q = hash1(leader[g] * 11 + 7), out = smooth(0.012, 0.062, x * side), off = gap, wide = side === (part.a[0] >= c[0] ? -1 : 1);   // wide: the side with most hair stands a little higher
    const P = [[0.6 + 0.3 * h, 0.3, -0.75], [0.9, -0.05, -0.25 - 0.35 * q], [0.8, -0.6, -0.2 * q], [0.25, -1, 0.05 - 0.15 * q], [0, -1, 0]], K = [0.85, 0.8, 0.6, 0.45, 0], near = 1 - smooth(0.004, 0.018, off);
    if (curls) { const row = smooth(0.3, 0.6, this.sim.nor[g * 3 + 2]), up = (1 - smooth(0.010, 0.032, gap)) * (part.crisp === true ? 0.1 : 1), over = part.crisp < 1 && !wide ? (1 - smooth(0.020, 0.048, gap)) * (1 - row) : 0, R = [[(0.3 + 0.5 * h) * (1 - 0.7 * up) * (1 - over) - 0.22 * over * h, 0.8 + 0.4 * up, (-0.55 - 0.3 * q) * (1 - 0.35 * up)], [0.7 * (1 - 0.4 * up), 0.3 + 0.35 * up, -0.45 - 0.3 * q], [0.85, -0.35, -0.4]]; if (part.crisp) R.forEach((v, s) => { const N = [[0.75 + 0.35 * h, 0.38, -0.62 - 0.25 * q], [0.95, 0.02, -0.5], [0.85, -0.65, -0.2]][s]; for (let n = 0; n < 3; n++) v[n] = lerp(v[n], N[n], row); });   // the front row lies aside and back over her temple, close to the skin: standing up it would make a peak above her forehead
      this.dir.fill(0, g * SLOTS * 3, (g + 1) * SLOTS * 3); this.k.fill(0, g * SLOTS, (g + 1) * SLOTS); R.forEach((v, s) => { const l = 1 / Math.hypot(...v); for (let n = 0; n < 3; n++) this.dir[(g * SLOTS + s) * 3 + n] = v[n] * l * (n ? 1 : side); this.k[g * SLOTS + s] = f * [lerp(0.7, 0.95, row), lerp(0.5, 0.9, row), 0.7 * row][s] * (1 - 0.25 * near * (1 - row)); }); this.rise[g] = 0.1 * f; this.quick[g] = this.loose[g] = 0; this.own[g] = 1; this.span(g); return true; }   // curls at the front lean aside and back, so they do not hang over her forehead
    for (let s = 0; s < SLOTS; s++) { const e = Math.min(SLOTS - 1, s + out * 2.1), i = Math.floor(e), t = e - i, A = P[i], B = P[Math.min(SLOTS - 1, i + 1)]; for (let n = 0; n < 3; n++) T3[n] = lerp(A[n], B[n], t); T3[0] *= side; if (s === 0) { T3[0] *= 1 - 0.75 * near; T3[1] += 0.9 * near; } const l = 1 / Math.hypot(T3[0], T3[1], T3[2]); for (let n = 0; n < 3; n++) this.dir[(g * SLOTS + s) * 3 + n] = T3[n] * l; this.k[g * SLOTS + s] = f * K[s]; } this.leave(g, by, OUT);
    this.rise[g] = f * lerp(0.1, 0.02, out) * (wide ? 0.65 : 0.5) * (0.85 + 0.3 * q); this.quick[g] = (1 - smooth(0.008, 0.026, off)) * (wide ? 1 : 0.7); this.own[g] = 1; this.span(g); return true;
  }
  // A line drawn from ear to ear: in front of it the hair lies forward and aside, behind it to the back. Returns the guides that moved.
  across(points, c) {
    const { G, root, mode } = this.sim, out = []; for (let g = 0; g < G; g++) {
      if (mode[g]) continue; const x = root[g * 3], y = root[g * 3 + 1], z = root[g * 3 + 2]; let best = 1e9, off = 0; for (let i = 1; i < points.length; i++) { const a = points[i - 1], b = points[i], ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, t = clamp(((x - a.x) * ux + (y - a.y) * uy + (z - a.z) * uz) / (ux * ux + uy * uy + uz * uz + 1e-9), 0, 1), dx = x - a.x - ux * t, dy = y - a.y - uy * t, dz = z - a.z - uz * t, d = dx * dx + dy * dy + dz * dz; if (d < best) { best = d; off = dz + 0.4 * dy * Math.sign(a.z + uz * t - c[2] || 1); } }
      const d = Math.sqrt(best); if (d > 0.045) continue; const side = Math.sign(x - c[0]) || 1, f = 1 - smooth(0.02, 0.045, d), W = off > 0 ? [[0.35, 0.1, 0.9], [0.8, -0.2, 0.45], [0.8, -0.6, 0.1]] : [[0.1, 0.1, -1], [0.1, -0.05, -1], [0.1, -0.4, -0.8]];
      W.forEach((v, s) => { const l = 1 / Math.hypot(...v); this.say(g, s, v[0] * l * side, v[1] * l, v[2] * l, 0.95 * f); }); this.rise[g] *= 1 - f; this.quick[g] *= 1 - f; this.own[g] *= 1 - f; this.loose[g] = 0; this.span(g); out.push(g);
    } return out;
  }
  leave(g, by, OUT) { if (by > 0) for (let s = 0; s < 2; s++) this.say(g, s, ...OUT[s], by * (s ? 0.75 : 0.96)); }
  // At each temple one loose lock that curves out and back past the cheekbone.
  temples(c, only) {
    const { root } = this.sim, W = [[0.62, 0.1, 0.5], [0.6, -0.65, 0.3], [0.2, -1, 0.02], [0.02, -1, -0.3], [0.12, -1, -0.28]], K = [0.85, 0.85, 0.75, 0.7, 0.5];
    for (const side of [1, -1]) {
      const L = []; for (let g = 0; g < this.G; g++) { const d = Math.hypot(root[g * 3] - c[0] - side * 0.056, root[g * 3 + 1] - c[1] - 0.004, root[g * 3 + 2] - c[2] - 0.078); if (d < 0.03) L.push([d, g]); } L.sort((a, b) => a[0] - b[0]);
      for (const [, g] of L.slice(0, 8)) { if (only && !only.has(g)) continue; W.forEach((v, s) => { const l = 1 / Math.hypot(...v); for (let n = 0; n < 3; n++) this.dir[(g * SLOTS + s) * 3 + n] = v[n] * l * (n ? 1 : side); this.k[g * SLOTS + s] = K[s]; }); this.rise[g] = 0.2; this.quick[g] = 0; this.loose[g] = 1; this.span(g); }
    }
  }
  // The comb was lifted: hair at the front goes on for a while in the direction in which it was thrown.
  carryOn(g) {
    const a = g * SLOTS, D = this.dir, k = this.k; if (this.tossed(g) > 0.5) return false; let s = SLOTS - 1; while (s >= 0 && k[a + s] < 0.4) s--; if (s < 0 || s === SLOTS - 1) return false; const q = (a + s) * 3; if (Math.abs(D[q + 1]) > 0.93 || D[q + 1] < -0.6) return false;
    let any = false; for (let n = 1; n < 3 && s + n < SLOTS; n++) { const b = a + s + n; if (k[b] >= 0.4) break; const y = D[q + 1] - 0.3 * n, l = 1 / Math.hypot(D[q], y, D[q + 2]); D[b * 3] = D[q] * l; D[b * 3 + 1] = y * l; D[b * 3 + 2] = D[q + 2] * l; k[b] = 0.5 - 0.1 * n; any = true; } if (any) this.span(g); return any;
  }
}

// ---------- the parting: a line from front to crown that wanders a little, and that is only there where the hair really falls apart ----------
export const NODES = 24;
// w: how far the line lies beside the straight one (m, + is towards her left); open: 1 where the hair falls apart, 0 where it was combed over
// How clean a parting is: 1 = just drawn with the comb, SOFT = as she comes in, none = visits kept by older versions.
export const SOFT = 0.6;
export const BROW = 0.012;                                // how far hair that was brought forward may come down over her forehead (m)
export function wander(part, seed, size = 0.0028) { const n = 14, v = Array.from({ length: n }, (_, i) => (i % 2 ? 1 : -1) * size * (0.35 + 0.75 * hash1(seed + i * 3)) + size * 0.7 * (hash1(seed * 3 + i) - 0.5)); part.w = Array.from({ length: NODES }, (_, i) => { const f = i / (NODES - 1) * (n - 1), k = Math.min(n - 2, Math.floor(f)); return lerp(v[k], v[k + 1], f - k); }); part.open = Array(NODES).fill(1); return part; }
// The line as it was drawn, point by point (head space, front first): how far each place of the parting lies beside the straight line between the ends.
export function drawn(part, points) {
  const flat = { a: part.a, b: part.b }, L = points.map(p => { const q = toPart(flat, p.x, p.z, {}); return [q.t, q.off]; }).filter(q => q[0] > -0.02 && q[0] < 1.02).sort((x, y) => x[0] - y[0]); if (L.length < 3) return part;
  part.w = part.w.map((v, n) => { const t = n / (NODES - 1); let i = 1; while (i < L.length - 1 && L[i][0] < t) i++; const [t0, o0] = L[i - 1], [t1, o1] = L[i], f = t1 - t0 > 1e-4 ? clamp((t - t0) / (t1 - t0), 0, 1) : 1; return v + clamp(lerp(o0, o1, f), -0.06, 0.06); }); return part;
}
export const along = (list, t, none) => { if (!list) return none; const f = clamp(t, 0, 1) * (NODES - 1), i = Math.min(NODES - 2, Math.floor(f)); return list[i] + (list[i + 1] - list[i]) * (f - i); };
// Where a root stands to the parting: t along it, off beside it (+ is her left), open as above.
export function toPart(part, x, z, out = toPart) { const ux = part.b[0] - part.a[0], uz = part.b[2] - part.a[2], l2 = ux * ux + uz * uz, dx = x - part.a[0], dz = z - part.a[2]; out.t = (dx * ux + dz * uz) / l2; out.off = (dz * ux - dx * uz) / Math.sqrt(l2) - along(part.w, out.t, 0); out.open = along(part.open, out.t, 1); return out; }
// Looks where the hair falls apart now, after combing.
export function findPart(sim, part, c) {
  const { G, M, root, r, a } = sim, ux = part.b[0] - part.a[0], uz = part.b[2] - part.a[2], l = Math.hypot(ux, uz), ex = -uz / l, ez = ux / l, L = []; let e = 1; while (e < M - 1 && a[e] < 0.03) e++;
  for (let g = 0; g < G; g++) { if (sim.mode[g] || root[g * 3 + 1] < c[1] + 0.03) continue; const x = root[g * 3], z = root[g * 3 + 2], dx = x - part.a[0], dz = z - part.a[2], k = (g * M + e) * 3, X = r[k] - x, Y = r[k + 1] - root[g * 3 + 1], Z = r[k + 2] - z; L.push([(dx * ux + dz * uz) / (l * l), dx * ex + dz * ez, (X * ex + Z * ez) / (Math.hypot(X, Y, Z) || 1)]); }
  const was = part.w ?? Array(NODES).fill(0), w = [], open = []; for (let n = 0; n < NODES; n++) {
    const t = n / (NODES - 1), S = L.filter(q => Math.abs(q[0] - t) < 0.075); let best = -9, at = was[n]; for (let o = -0.055; o <= 0.0551; o += 0.0025) { let s = 0, m = 0.6; for (const q of S) { const h = Math.exp(-(((q[1] - o) / 0.02) ** 2)); s += h * clamp(q[2] * 1.6, -1, 1) * Math.sign(q[1] - o); m += h; } const v = s / m - Math.abs(o - was[n]) * 1.5; if (v > best) { best = v; at = o; } }
    if (part.crisp && Math.abs(at - was[n]) < 0.008) at = was[n];   // a line drawn with the comb stays where it was drawn, as long as the hair still falls apart about there
    w.push(at); open.push(smooth(0.3, 0.55, best));
  }
  const m = w.map((v, i) => { const q = [w[Math.max(0, i - 1)], v, w[Math.min(NODES - 1, i + 1)]].sort((x, y) => x - y)[1]; return q; }); let moved = 0; for (let i = 0; i < NODES; i++) { if (Math.abs(m[i] - was[i]) < 0.006) m[i] = was[i]; else m[i] += ((i >> 1) % 2 ? 1 : -1) * 0.0012; moved = Math.max(moved, Math.abs(m[i] - was[i]), Math.abs(open[i] - (part.open?.[i] ?? 1)) * 0.02); }
  const same = m.every((v, i) => Math.abs(v - was[i]) < 0.012); if (part.crisp && !same) for (let e = 0; e < 2; e++) { const v = m.slice(); for (let i = 1; i < NODES - 1; i++) m[i] = (v[i - 1] + 2 * v[i] + v[i + 1]) / 4; }   // where the comb made another line it is a natural one: soft, without steps
  return moved > 0.004 ? { a: part.a, b: part.b, w: m, open, crisp: part.crisp && (same ? part.crisp : SOFT) } : null;
}
