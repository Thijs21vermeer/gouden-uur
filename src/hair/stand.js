// Short hair in a model: a quiff, curtains, combed over, back, forward or tousled. Where such a hair runs from its root to its end.
// The comb and the brush say in which direction it lies and how high it stands (way.js: dir, up, mess); paste and spray keep it there; water lets it fall.
import { clamp, lerp, smooth, noise3, hash1 } from './math.js';

export const SHORT = 0.155;                                  // up to this length (m) straight hair can be put in a model; longer hair falls (way.js)
export const isShort = (sim, g) => !!sim.T && sim.T.stand < 0.2 && sim.T.lock < 0.6 && sim.mean[g] < SHORT;
export const WAYS = ['voren', 'opzij', 'omhoog', 'achter', 'gordijn'];

/** The direction a comb set to `way` gives the hair of guide g at u metres from its root. side: 1 towards her left ear, -1 the other way, 0 = to its own side. */
export function aim(sim, g, way, side, u, out) {
  const c = sim.centre, x = sim.root[g * 3] - c[0], y = sim.root[g * 3 + 1] - c[1], z = sim.root[g * 3 + 2] - c[2], front = smooth(0.02, 0.065, z), own = Math.sign(x) || 1; let X = 0, Y = 0, Z = 0;
  if (way === 'omhoog') {                                    // up from the forehead first, then back in a bow; the corners lean in a little
    const t = smooth(0.004, 0.056, u), f = 1 - front; X = x * lerp(2.6, 0.8, t); Y = lerp(lerp(1, 0.3, f), -0.02 - 0.4 * smooth(0.06, 0.10, u), t); Z = lerp(lerp(-0.16, -0.9, f), -1, t);
  } else if (way === 'achter') { X = x * 2.2; Y = lerp(0.5 * front, -0.1, smooth(0, 0.03, u)); Z = -1; }
  else if (way === 'voren') { const at = z + u * 0.95, fall = smooth(0.06, 0.1, at); X = x * 2.2 * (1 - fall) + x * 1.2 * fall; Y = lerp(0.12, -1, fall); Z = lerp(1, 0.22, fall); }
  else {                                                     // to one side: over the top of the head as far as the temple, then down
    const sd = side || own, at = x * sd + u * (way === 'gordijn' ? 0.8 : 0.92), fall = smooth(way === 'gordijn' ? 0.034 : 0.045, 0.078, at), early = 1 - smooth(0.004, 0.03, u);
    if (way === 'gordijn') { X = sd * lerp(1, 0.12, fall); Y = lerp(0.75 * early + 0.05, -1, fall); Z = lerp(front * 0.45 - 0.35 * (1 - front), 0.02, fall) - 0.25 * early * front; }
    else { X = sd * lerp(1, 0.14, fall); Y = lerp(0.62 * early * front + 0.05, -0.8, fall); Z = lerp(-0.42 + 0.10 * front, -0.62, fall); }
  }
  const l = 1 / (Math.hypot(X, Y, Z) || 1); out[0] = X * l; out[1] = Y * l; out[2] = Z * l; return out;
}

/** How firmly it stays: paste and spray 0..1. */
export const gripOf = (sim, g) => Math.max(sim.way.wax[g], 0.75 * sim.hold[g * sim.M + 4]);

const W = [0, 0, 0];
/** Writes the line of guide g into sim.r and its distance from the scalp into sim.lay, like groomGuide does for hair that falls. */
export function standGuide(sim, g, ctx) {
  const { type: T, centre: c } = ctx, M = sim.M, o = g * M * 3, H = sim.head, way = sim.way, r = sim.r, ld = sim.leader[g], nx = sim.nor[g * 3], ny = sim.nor[g * 3 + 1], nz = sim.nor[g * 3 + 2], fb = sim.faceBox;
  const h1 = hash1(ld * 7 + 1), h2 = hash1(ld * 13 + 5), h3 = hash1(ld * 17 + 9), q1 = hash1(g * 3 + 1), q2 = hash1(g * 5 + 2), wet = sim.wet[g * M + 3], grip = gripOf(sim, g), mess = way.mess[g] * (1 - 0.7 * wet), len = Math.max(0.01, sim.mean[g]);
  const up = way.up[g] * lerp(0.66, 1, grip) * (1 - 0.72 * smooth(0.25, 0.8, wet)) * lerp(1, 0.55 + 0.9 * h1, 0.10 + 0.8 * mess), high = 0.008 + 0.040 * up;
  // neighbouring locks run along together and wander slowly; only tousled hair goes every way
  const X0 = sim.root[g * 3], Y0 = sim.root[g * 3 + 1], Z0 = sim.root[g * 3 + 2], wide = 0.16 + 0.5 * mess, jx = wide * noise3(X0 * 42, Y0 * 42, Z0 * 42) + (h2 - 0.5) * (0.05 + 1.3 * mess) + (q1 - 0.5) * 0.07, jy = (h1 - 0.4) * 0.7 * mess, jz = 0.7 * wide * noise3(X0 * 42 + 7, Y0 * 42, Z0 * 42 + 5) + (h3 - 0.5) * (0.04 + 1.1 * mess) + (q2 - 0.5) * 0.07;
  const uk = 0.7 * smooth(0.2, 0.55, up), lx = nx * (1 - uk), ly = ny * (1 - uk) + uk, lz = nz * (1 - uk) + 0.12 * uk;   // a quiff stands up, not straight out of the skin
  let x = sim.root[g * 3], y = sim.root[g * 3 + 1], z = sim.root[g * 3 + 2], lay = ctx.under + 0.0012 * q1 + 0.0026 * h3 + 0.003 * mess * h2, gone = 0, dx = nx, dy = ny, dz = nz;
  way.look(g, 0.004, W); { const e = 0.55 + 2.4 * up; dx = W[0] + lx * e; dy = W[1] + ly * e; dz = W[2] + lz * e; const l = 1 / (Math.hypot(dx, dy, dz) || 1); dx *= l; dy *= l; dz *= l; }
  r[o] = x; r[o + 1] = y; r[o + 2] = z; sim.lay[g * M] = 0; const sd0 = way.side(g) || sim.sideS[g]; sim.sideS[g] = sd0;
  for (let i = 1; i < M; i++) {
    const s = sim.seg[g * M + i], u = gone + s / 2, k = way.look(g, u, W), f = smooth(0, 0.028, u), lift = 2.1 * up * (1 - smooth(high * 0.35, high * 1.15, u)) + 0.32 * (1 - smooth(0.002, 0.012, u)), droop = (1 - 0.65 * grip) * (0.22 + 0.5 * wet) * smooth(0.03, 0.10, u) + (1 - k) * smooth(0.02, 0.06, u) * 0.6; gone += s;
    const tx = (W[0] + jx * f) * k + dx * (1 - k) + lx * lift, ty = (W[1] + jy * f) * k + dy * (1 - k) + ly * lift - droop, tz = (W[2] + jz * f) * k + dz * (1 - k) + lz * lift, tl = 1 / (Math.hypot(tx, ty, tz) || 1), turn = Math.min(1, s / lerp(0.010, 0.020, up)); dx += (tx * tl - dx) * turn; dy += (ty * tl - dy) * turn; dz += (tz * tl - dz) * turn;
    let l = 1 / (Math.hypot(dx, dy, dz) || 1), X = x + dx * l * s, Y = y + dy * l * s, Z = z + dz * l * s, d = H.sample(X, Y, Z); if (d < 0.05) lay += T.lay * 0.5 * ctx.fullness * s * sim.rootDensity(X - H.gx * d, Y - H.gy * d, Z - H.gz * d) * (1 - 0.6 * up);
    const want = Math.min(lay * smooth(0, 0.012, gone), sim.a[i] * 0.6), stand = clamp(up * 2.2, 0, 1) * (1 - 0.5 * smooth(0.6, 1.1, gone / len)), at = Y - c[1];
    for (let n = 0; n < 3 && d < want; n++) { X += H.gx * (want - d); Y += H.gy * (want - d); Z += H.gz * (want - d); l = s / (Math.hypot(X - x, Y - y, Z - z) || 1); X = x + (X - x) * l; Y = y + (Y - y) * l; Z = z + (Z - z) * l; d = H.sample(X, Y, Z); }
    if (stand < 1 && i > 1 && d > want * 1.1 && d < 0.08 && at > -0.06) { const e = (d - want * 1.1) * 0.62 * (1 - stand) * smooth(-0.06, -0.02, at) * lerp(0.35, 1, smooth(0.0, 0.035, at + 0.4 * grip * 0.05)); X -= H.gx * e; Y -= H.gy * e; Z -= H.gz * e; l = s / (Math.hypot(X - x, Y - y, Z - z) || 1); X = x + (X - x) * l; Y = y + (Y - y) * l; Z = z + (Z - z) * l; }   // what does not stand lies on the hair beneath it
    if (sim.face[g] && Z > fb.z && Y < fb.y) { const e = Math.min(1, (Z - fb.z) / 0.05) * Math.min(1, (fb.y - Y) / 0.05), sd = X > 0.022 ? 1 : X < -0.022 ? -1 : sd0, w0 = (fb.w - 0.008) * e - sd * X; if (w0 > 0) { X += sd * w0 * 0.5; l = s / (Math.hypot(X - x, Y - y, Z - z) || 1); X = x + (X - x) * l; Y = y + (Y - y) * l; Z = z + (Z - z) * l; } }
    l = 1 / s; dx = (X - x) * l; dy = (Y - y) * l; dz = (Z - z) * l; x = X; y = Y; z = Z; r[o + i * 3] = x; r[o + i * 3 + 1] = y; r[o + i * 3 + 2] = z; sim.lay[g * M + i] = want;
  }
}
