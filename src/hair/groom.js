// Hair types and the natural fall of each guide strand before any styling.
import { AANRAAK } from '../tel/telefoon.js';
import { clamp, lerp, smooth, noise3, hash1 } from './math.js';
import { toPart, along, BROW, SOFT } from './way.js';
import { standGuide, gripOf } from './stand.js';

// q: sideways share of each centimetre of hair (0 straight, 0.9 tight curl); omega: turns, radians per metre of hair;
// lie: how much it falls apart into fine strands where it rests on cloth.
// flat: 1 round curl, 0.3 flat wave; coh: how equal the phase is inside a lock; lock: how much hair gathers in ringlets.
export const TYPES = {
  straight: { q: 0.06, omega: 30, flat: 0.5, coh: 0.5, clump: 0.44, lock: 0.0, lockR: 0.0016, ramp: 0.028, lockSize: 0.013, gather: 0.32, hem: 0.95, frizz: 0.0005, P: 34, N: 38000, pow: 1.5, bend: 0.05, lam: 0.030, stand: 0, lay: 0.10, load: 0.9, width: 1, length: 0.44, gloss: 0.55, lie: 1 },
  wavy:     { q: 0.40, omega: 62, flat: 0.5, coh: 0.9, clump: 0.5, lock: 0.45, lockR: 0.0030, ramp: 0.03, lockSize: 0.0135, gather: 0.62, hem: 0.82, frizz: 0.0007, P: 34, N: 32000, pow: 1.3, bend: 0.045, lam: 0.034, stand: 0.06, lay: 0.13, load: 0.6, width: 1.1, length: 0.46, gloss: 0.5, lie: 0.5 },
  curly:    { q: 0.93, omega: 132, flat: 1, coh: 0.985, rib: 0.6, deep: [3, 0.7], sway: 0.006, tie: 0.028, arch: 1, clump: 0.5, lock: 0.94, lockR: 0.0012, ramp: 0.008, lockSize: 0.0135, gather: 0.88, hem: 0.2, frizz: 0.0010, P: 88, N: 21000, pow: 1, bend: 0.075, lam: 0.055, stand: 0.36, lay: 0.17, load: 0.5, width: 1.18, length: 0.46, gloss: 0.34, sheen: 0.38 },
  coily:    { q: 0.92, omega: 345, flat: 1, coh: 0.93, clump: 0.5, lock: 0.70, lockR: 0.0014, ramp: 0.006, lockSize: 0.0066, gather: 0.25, wander: 0.20, edge: 0.45, hem: 0, frizz: 0.0014, P: 108, N: 18000, pow: 1, bend: 0.6, lam: 0.5, stand: 1, lay: 0.1, load: 0.2, width: 1.5, length: 0.26, gloss: 0.10, sheen: 0.7 },
};

// A phone: fewer points along a hair, for they lie closer together there than the eye can tell apart.
if (AANRAAK) for (const [k, P] of [['straight', 28], ['wavy', 28], ['curly', 64], ['coily', 76]]) TYPES[k].P = P;

// Direction in which hair grows and falls: away from the parting, sideways and down, off the face in front.
export function flowAt(x, y, z, nx, ny, nz, part, c, out, zone, style) {
  const { a, b } = part;
  const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2];
  let t = ((x - a[0]) * ex + (y - a[1]) * ey + (z - a[2]) * ez) / (ex * ex + ey * ey + ez * ez + 1e-9); t = clamp(t, 0, 1);
  let dx = x - (a[0] + ex * t), dy = y - (a[1] + ey * t), dz = z - (a[2] + ez * t); if (part.w) { const o = along(part.w, t, 0) / (Math.hypot(ex, ez) || 1); dx += ez * o; dz -= ex * o; }
  const off = Math.hypot(dx, dy, dz); let l = 1 / (off + 0.004); dx *= l; dy *= l; dz *= l;
  if (t < 1) { const f = (1 - smooth(0.002, 0.016, off)) * lerp(0.5, 1.1, smooth(0, 0.16, t)), el = 1 / (Math.hypot(ex, ez) + 1e-9), sd = sideAt(x, z, part); dx += Math.abs(ez) * el * f * sd; dz -= Math.sign(ez) * ex * el * f * sd; }   // on the parting itself: straight to its own side
  const front = smooth(0.02, 0.09, z - c[2]);
  dz -= front * 0.95; dy -= 0.35 - 0.3 * front; dx += Math.sign(dx) * 0.3 * front;
  if (style.fringe && zone === 0) { dx = (x - a[0]) * 3; dy = -0.5; dz = 1; }
  else if (z - c[2] < -0.02) dz *= 0.6;
  // slow wander so that neighbouring locks are not combed with a ruler
  const w = 0.2; dx += w * noise3(x * 38 + 3, y * 38, z * 38); dz += w * noise3(x * 38, y * 38 + 9, z * 38);
  const d = dx * nx + dy * ny + dz * nz; dx -= d * nx; dy -= d * ny; dz -= d * nz;
  l = 1 / (Math.hypot(dx, dy, dz) + 1e-6); out[0] = dx * l; out[1] = dy * l; out[2] = dz * l;
}

const F = [0, 0, 0];
const PW = {}, W3 = [0, 0, 0]; export const sideAt = (x, z, p) => (p.w ? (toPart(p, x, z, PW).off > 0 ? 1 : -1) : (x - p.a[0]) * (p.b[2] - p.a[2]) - (z - p.a[2]) * (p.b[0] - p.a[0]) > 0 ? -1 : 1);
// Writes the resting line of guide g into sim.r, and how far each point lies off the scalp into sim.lay.
export function groomGuide(sim, g, ctx) {
  if (sim.way?.form[g] && ctx.type.stand < 0.2) { standGuide(sim, g, ctx); round(sim, g); return; }   // short hair in a model
  const { type: T, style, part, centre } = ctx, M = sim.M, o = g * M * 3, H = sim.head;
  const nx = sim.nor[g * 3], ny = sim.nor[g * 3 + 1], nz = sim.nor[g * 3 + 2];
  let x = sim.root[g * 3], y = sim.root[g * 3 + 1], z = sim.root[g * 3 + 2];
  flowAt(x, y, z, nx, ny, nz, part, centre, F, sim.zone[g], style);
  const short = T.stand > 0.9 ? 1 - smooth(0.12, 0.24, sim.L) : 0;
  if (short > 0) { const f = 1 - 0.85 * short, e = short * smooth(0.35, 0.75, nz); for (let c = 0; c < 3; c++) F[c] *= f; F[1] += 0.9 * e; F[2] -= 1.1 * e; }   // a short crop has no parting: it stands straight off her head all round, and at the forehead a little back
  if (ctx.clear) F[2] -= 1.1 * smooth(-0.02, 0.04, z - ctx.clear);
  const stand0 = T.stand, flat = sim.way && stand0 < 0.2 ? 0.35 * sim.way.own[g] : 0, own = sim.way ? sim.way.own[g] * (stand0 < 0.2 ? 1 : 1 - 0.65 * smooth(0.3, 0.6, nz)) : 0, thin = 1 - (stand0 < 0.2 ? 0.6 * own : 0.6 * (sim.way ? sim.way.own[g] : 0) - 0.45 * own);
  // combed hair lies as the comb laid it; dry hair springs back a little, and at the sides of her head it cannot stand up against gravity
  const way = sim.way && sim.way.zone[g] > 0 ? sim.way : null, wet0 = way ? sim.wet[g * M + 2] : 0, grip = way ? Math.max(smooth(0.3, 0.8, wet0), smooth(0.2, 0.7, sim.hold[g * M + 3])) : 0, high0 = way ? 1 - way.tossed(g) * (1 - 0.6 * grip) : 1, rise = way ? way.rise[g] : 0, quick = way ? way.quick[g] : 0; let hug = way && stand0 < 0.2 && !way.loose[g] ? (1 - Math.min(1, 2 * rise)) * high0 : 0; const firm = way ? (u, o) => { let k = way.look(g, u, o); if (!k) return 0; if (high0 < 1 && o[0] * nx < 0) o[0] *= high0; if (ctx.clear) k *= 1 - 0.8 * smooth(0.3, 0.6, Math.abs(nx)) * smooth(0.025, 0.07, u); k = (1 - (1 - k) ** 1.6) * lerp(0.9, 1, grip) * (stand0 > 0.9 ? 0.8 : 1); return u > 0.02 ? k * high0 : k; } : null, k0 = way ? firm(0, W3) : 0;
  if (k0 > 0) for (let c = 0; c < 3; c++) F[c] = lerp(F[c], W3[c], k0);
  // fore: brought forward over her forehead. row: curls at the hairline, they lie back or aside close to the skin instead of standing out like a peak. clean: beside a line drawn with the comb they go away from it at once, so it stays open
  const fore = sim.way ? sim.way.fore[g] : 0, thick = T.lock > 0.6, row = thick && stand0 < 0.9 ? smooth(0.30, 0.62, nz) * smooth(-0.01, 0.03, y - centre[1]) : 0, clean = thick && part.crisp ? smooth(SOFT + 0.05, 1, +part.crisp) * beside(x, z, part) : 0; if (clean > 0) awayFrom(part, x, z, F, clean);
  const h1 = hash1(g * 3 + 1), h2 = hash1(g * 3 + 2), h3 = hash1(g * 3 + 3), stand = T.stand, full = ctx.fullness;
  const arch = T.arch ? T.arch * byPart(x, z, part) * (1 - 0.8 * k0 * (1 - own)) * (1 - 0.92 * clean) * (1 - 0.85 * fore) : 0, lift = (1 - 0.6 * Math.max(row, fore, 0.9 * clean)) * lerp(0.55 + 0.35 * h1 + 0.6 * rise, 3.2, stand) * lerp(0.8, 1.25, clamp(full - 0.5, 0, 1)) + arch * (1.6 + 1.4 * hash1(sim.leader[g] * 7 + 5)); if (arch) { const deep = smooth(0.08, 0.4, byPart.t); const ex = part.b[2] - part.a[2], ez = part.a[0] - part.b[0], el = 1 / Math.hypot(ex, ez), away = (F[0] * ex + F[2] * ez) * el * el * (part.crisp ? 0.95 : part.w ? 1.35 : 0.75) * arch; F[0] -= ex * away; F[2] -= ez * away; for (let c = 0; c < 3; c++) F[c] *= 1 - 0.4 * arch * deep; F[2] -= 0.9 * arch * (1 - deep); }   // by her forehead they lean back, or they would hang in her eyes
  const loose = 0.9 * (1 - 0.8 * short); let dx = F[0] + nx * lift + stand * (h2 - 0.5) * loose, dy = F[1] * (1 - stand * 0.7) + ny * lift + stand * (h1 - 0.5) * loose, dz = F[2] + nz * lift + stand * (h3 - 0.5) * loose;
  let l = 1 / Math.hypot(dx, dy, dz); dx *= l; dy *= l; dz *= l;
  if (fore > 0.05) hug = Math.max(hug, 0.85 * fore);
  const fb = sim.faceBox, fbY = fb.y - BROW * fore; sim.sideS[g] = (way && fore < 0.3 && way.side(g)) || sideAt(x, z, part);   // over her forehead the parting tells to which side it goes on, so no strand hangs between two locks in the middle of her face
  if (!ctx.keepFace) sim.face[g] = style.fringe && sim.zone[g] === 0 ? 0 : 1;
  const hl = hash1(sim.leader[g] * 3 + 1); let lay = ctx.under + 0.0014 * h1 + 0.0034 * hl + 0.004 * (full - 0.6);
  const r = sim.r, bend = T.bend * lerp(0.8, 1.3, h2), wander = (T.wander ?? 0) * (1 - 0.65 * short);
  r[o] = x; r[o + 1] = y; r[o + 2] = z; sim.lay[g * M] = 0; let gone = 0;
  for (let i = 1; i < M; i++) {
    const s = sim.seg[g * M + i], up = arch * (1 - smooth(0.03, 0.09, sim.a[i])), kw = way ? firm(gone + s / 2, W3) : 0, fall = Math.min(1.2, s / bend) * (1 - stand * 0.93) * (1 - 0.7 * up) * (1 - 0.75 * kw); if (high0 < 1) { const e = (1 - high0) * (gone < 0.03 ? 0.3 : 0); dx += nx * e; dy += ny * e; dz += nz * e; if (gone >= 0.03) { const v = 0.5 * (1 - high0), down = smooth(0.03, 0.08, gone); dx += (Math.sign(nx) * lerp(0.8, 0.05, down) - dx) * v; dy += (lerp(0, -1, down) - dy) * v; dz += (-0.4 * (1 - 0.6 * down) - dz) * v; } }   // tossed up at the side: a few centimetres of height, then over in a bow and down on its own side
    if (kw > 0) { const st = kw * (1 - 0.62 * stand), h = (0.1 + 1.2 * rise) * (1 - smooth(0.005, 0.055, gone)) + 1.3 * quick * (1 - smooth(0.003, 0.010, gone)); dx += (W3[0] + nx * h - dx) * st; dy += (W3[1] + ny * h - dy) * st; dz += (W3[2] + nz * h - dz) * st; } gone += s;
    if (wander > 0) { const b = sim.leader[g] * 5.3 + 0.35 * h2, t = sim.a[i] * 26, w = wander * Math.min(1, i / 4); dx += w * noise3(b, t, 1.7); dy += w * noise3(b, t, 9.2); dz += w * noise3(b, t, 17.9); }   // coils wander and cross each other: locks that all point straight outwards look like spikes
    if (fore > 0.05) dx += sim.sideS[g] * 0.30 * fore * smooth(0.025, 0.06, sim.a[i]);   // over her forehead it goes slanting to its own side, or it would hang before her eyes
    dy -= fall * (1 + 1.2 * fore * smooth(0.01, 0.03, sim.a[i])); l = 1 / Math.hypot(dx, dy, dz); dx *= l; dy *= l; dz *= l;
    let X = x + dx * s, Y = y + dy * s, Z = z + dz * s;
    let d = H.sample(X, Y, Z);
    if (d < 0.05) lay += T.lay * thin * full * s * sim.rootDensity(X - H.gx * d, Y - H.gy * d, Z - H.gz * d);
    const high = lay + arch * (part.w ? lerp(0.007, 0.013 + 0.008 * hl, own) : 0.012 + 0.008 * hl) * smooth(0, 0.022, sim.a[i]) * (1 - smooth(0.05, 0.12, sim.a[i])) + (rise * 0.021 + quick * 0.0035) * smooth(0, lerp(0.032, 0.008, quick), gone) * (1 - 0.7 * smooth(0.05, 0.15, gone)) * (1 - stand), want = Math.min(high, sim.a[i] * lerp(0.6, 0.92, quick));
    for (let it = 0; it < 3 && d < want; it++) {
      X += H.gx * (want - d); Y += H.gy * (want - d); Z += H.gz * (want - d);
      let ux = X - x, uy = Y - y, uz = Z - z; l = s / Math.hypot(ux, uy, uz); X = x + ux * l; Y = y + uy * l; Z = z + uz * l;
      d = H.sample(X, Y, Z);
    }
    if (stand < 0.9 && i > 1 && d > want * 1.15 && d < 0.09 && dy > -0.55) {      // lies down on the hair beneath instead of arching over the head
      const f = (d - want * 1.15) * (0.55 - 0.45 * stand + flat) * (1 - up); X -= H.gx * f; Y -= H.gy * f; Z -= H.gz * f; const ux = X - x, uy = Y - y, uz = Z - z; l = s / Math.hypot(ux, uy, uz); X = x + ux * l; Y = y + uy * l; Z = z + uz * l; }
    if (hug > 0 && i > 1 && d > want * 1.1 && d < 0.07 && Y > centre[1] - 0.08) {   // combed hair lies against her head as far as the ear, and only then falls free
      const f = (d - want * 1.1) * 0.6 * hug * smooth(-0.08, -0.05, Y - centre[1]); H.sample(X, Y, Z); X -= H.gx * f; Y -= H.gy * f; Z -= H.gz * f; const ux = X - x, uy = Y - y, uz = Z - z; l = s / Math.hypot(ux, uy, uz); X = x + ux * l; Y = y + uy * l; Z = z + uz * l; }
    if (sim.face[g] && Z > fb.z && Y < fbY) { const u = Math.min(1, (Z - fb.z) / 0.05) * Math.min(1, (fbY - Y) / 0.03), sd = fore > 0.3 ? sim.sideS[g] : X > 0.022 ? 1 : X < -0.022 ? -1 : sim.sideS[g], w0 = fb.w * u - sd * X; if (w0 > 0) { X += sd * w0 * 0.6; const ux = X - x, uy = Y - y, uz = Z - z; l = s / Math.hypot(ux, uy, uz); X = x + ux * l; Y = y + uy * l; Z = z + uz * l; } }
    if (ctx.clear && Z > ctx.clear && Y < fb.y + 0.015) { Z -= (Z - ctx.clear) * 0.55 * Math.min(1, (fb.y + 0.015 - Y) / 0.02); const ux = X - x, uy = Y - y, uz = Z - z; l = s / Math.hypot(ux, uy, uz); X = x + ux * l; Y = y + uy * l; Z = z + uz * l; }   // wet coils: back over the temples, not beside the eyes
    dx = (X - x) / s; dy = (Y - y) / s; dz = (Z - z) / s; x = X; y = Y; z = Z;
    r[o + i * 3] = x; r[o + i * 3 + 1] = y; r[o + i * 3 + 2] = z; sim.lay[g * M + i] = high;
  }
  if (stand < 0.9) round(sim, g);
}

// How coils hang when they are wet: longer, heavier, all round her head and beside her face. Directions only (sim.fall), worked out from the roots; the simulation bends wet hair towards them.
export function wetFall(sim, ctx, only) {
  const { G, M } = sim, all = !only || !sim.fall, T = { ...ctx.type, stand: 0.3, bend: 0.05, lay: 0.085, wander: 0.13, arch: 0 }, clear = ctx.centre[2] + 0.046;
  if (all) { sim.fallOf = Object.create(sim, { r: { value: new Float32Array(G * M * 3), writable: true }, lay: { value: new Float32Array(G * M) }, seg: { value: Float32Array.from({ length: G * M }, (_, j) => (j % M ? (sim.a[j % M] - sim.a[j % M - 1]) * 0.68 : 0)) }, face: { value: sim.face.slice() }, sideS: { value: sim.sideS.slice() } }); sim.fall = new Float32Array(G * M * 3); }
  const fake = sim.fallOf, D = sim.fall, r = fake.r, list = all ? Array.from({ length: G }, (_, g) => g) : only;
  for (const g of list) { const top = smooth(0.4, 0.85, sim.nor[g * 3 + 1]); groomGuide(fake, g, { ...ctx, type: top > 0 ? { ...T, stand: T.stand * (1 - 0.9 * top), bend: T.bend * (1 - 0.45 * top), wander: T.wander * (1 - 0.35 * top) } : T, clear }); }   // on top of her head they lie down sooner: straight up they would stand out above the rest
  for (const g of list) for (let i = 1; i < M; i++) { const k = (g * M + i) * 3, x = r[k] - r[k - 3], y = r[k + 1] - r[k - 2], z = r[k + 2] - r[k - 1], l = 1 / (Math.hypot(x, y, z) || 1); D[k] = x * l; D[k + 1] = y * l; D[k + 2] = z * l; }
}

// Hair leaves the scalp in an arc, not in a corner: rounds the first part of the line and puts every point back at its own distance.
const ARC = 9, R3 = new Float64Array(ARC * 3 + 6);
// Is there a bend of more than 28 degrees between two pieces near the root?
const sharp = (sim, g) => { const r = sim.r, o = g * sim.M * 3; for (let i = 1; i < ARC; i++) { const k = o + i * 3, a = r[k] - r[k - 3], b = r[k + 1] - r[k - 2], c = r[k + 2] - r[k - 1], d = r[k + 3] - r[k], e = r[k + 4] - r[k + 1], f = r[k + 5] - r[k + 2]; if (a * d + b * e + c * f < 0.88 * Math.sqrt((a * a + b * b + c * c) * (d * d + e * e + f * f))) return true; } return false; };
// A settled line whose first two points still stand in the old direction: one soft curve again, and the hair lies on it.
export function soften(sim, g) { if (!sharp(sim, g)) return false; round(sim, g); const o = g * sim.M * 3; for (let k = o + 3; k < o + sim.M * 3; k++) sim.p[k] = sim.q[k] = sim.r[k]; return true; }
function round(sim, g) {
  const M = sim.M, o = g * M * 3, r = sim.r, H = sim.head;
  for (let it = 0; it < (sharp(sim, g) ? 16 : 4); it++) {
    for (let i = 1; i < ARC; i++) { const k = o + i * 3, u = sim.seg[g * M + i], v = sim.seg[g * M + i + 1], w = 0.62 * (1 - i / (ARC + 2)); for (let c = 0; c < 3; c++) R3[i * 3 + c] = r[k + c] + ((r[k - 3 + c] * v + r[k + 3 + c] * u) / (u + v) - r[k + c]) * w; }
    for (let i = 1; i < ARC; i++) for (let c = 0; c < 3; c++) r[o + i * 3 + c] = R3[i * 3 + c];
    let sx = 0, sy = 0, sz = 0;                                   // lengths back; what lies beyond moves along
    for (let i = 1; i < M; i++) {
      const k = o + i * 3, s = sim.seg[g * M + i]; if (i >= ARC) { r[k] += sx; r[k + 1] += sy; r[k + 2] += sz; continue; } const x = r[k], y = r[k + 1], z = r[k + 2];
      if (i > 1) { const least = Math.min(sim.lay[g * M + i], sim.a[i] * 0.5), d = H.sample(x, y, z); if (d < least) { r[k] += H.gx * (least - d); r[k + 1] += H.gy * (least - d); r[k + 2] += H.gz * (least - d); } }
      let ux = r[k] - r[k - 3], uy = r[k + 1] - r[k - 2], uz = r[k + 2] - r[k - 1]; const l = s / Math.hypot(ux, uy, uz); r[k] = r[k - 3] + ux * l; r[k + 1] = r[k - 2] + uy * l; r[k + 2] = r[k - 1] + uz * l;
      if (i === ARC - 1) { const n = k + 3; let vx = r[n] - x, vy = r[n + 1] - y, vz = r[n + 2] - z; const m = sim.seg[g * M + i + 1] / Math.hypot(vx, vy, vz); sx = r[k] + vx * m - r[n]; sy = r[k + 1] + vy * m - r[n + 1]; sz = r[k + 2] + vz * m - r[n + 2]; }
    }
  }
}

// A curl that has lost its lock (balancing on the crown, say) goes back along the path of the lock.
export function rejoin(sim) {
  const { G, M, p, r, q, leader, sideS, mode, live, a, root } = sim; let n = 0;
  // First the locks that never fell but lie balanced across her crown: they go along with the nearest lock on their own side that did.
  const drop = g => { const e = live[g] - 3, k = (g * M + e) * 3; return (root[g * 3 + 1] - p[k + 1]) / a[e]; }, good = [], bad = new Map(); const laid = g => sim.way && sim.way.zone[g] > 0;   // hair that was laid like that on purpose stays
  for (let g = 0; g < G; g++) if (leader[g] === g && !mode[g] && !laid(g)) (a[live[g] - 3] < 0.1 || drop(g) > 0.35 ? good : (bad.set(g, -1), [])).push(g);
  for (const g of bad.keys()) { let bd = 1e9; for (const l of good) { if (sideS[l] !== sideS[g] || drop(l) < 0.55) continue; const d = (root[g * 3] - root[l * 3]) ** 2 + (root[g * 3 + 1] - root[l * 3 + 1]) ** 2 + (root[g * 3 + 2] - root[l * 3 + 2]) ** 2; if (d < bd) { bd = d; bad.set(g, l); } } }
  for (let g = 0; g < G; g++) { const L = bad.get(leader[g]); if (!(L >= 0) || mode[g] || laid(g)) continue; const o = g * M * 3, l = L * M * 3; for (let i = 1; i < M; i++) for (let c = 0; c < 3; c++) { const k = o + i * 3 + c; p[k] = q[k] = r[k] = p[l + i * 3 + c] + (p[o + c] - p[l + c]) * Math.max(0.35, 1 - i / 9); } n++; }
  for (let g = 0; g < G; g++) {
    const L = leader[g], o = g * M * 3, l = L * M * 3; if (L === g || laid(g) || sideS[g] !== sideS[L] || mode[g] || mode[L] || Math.hypot(p[o + 30] - p[l + 30], p[o + 31] - p[l + 31], p[o + 32] - p[l + 32]) < 0.045) continue;
    for (let i = 1; i < M; i++) for (let c = 0; c < 3; c++) { const k = o + i * 3 + c; p[k] = q[k] = r[k] = p[l + i * 3 + c] + (p[o + c] - p[l + c]) * Math.max(0.35, 1 - i / 9); } n++;
  } return n;
}

// Draws the guides of one lock together towards its middle, so hair hangs in locks instead of a curtain.
export function gatherLocks(sim, T, only) {
  const { G, M, r, leader, sideS } = sim; for (const g of only ?? Array.from({ length: G }, (_, i) => i)) {
    const L = leader[g]; if (L === g || sideS[g] !== sideS[L]) continue; const o = g * M * 3, q = L * M * 3; if (Math.hypot(r[o + 36] - r[q + 36], r[o + 37] - r[q + 37], r[o + 38] - r[q + 38]) > 0.05) continue;
    const own = sim.way?.form[g] ? 0.36 * gripOf(sim, g) + 0.2 * sim.way.mess[g] : 0;   // paste draws the hair together in separate locks
    for (let i = 1; i < M; i++) { const f = Math.min(0.85, T.gather + own) * smooth(0.004, own ? 0.05 : 0.11, sim.a[i]); for (let c = 0; c < 3; c++) { const k = i * 3 + c; r[o + k] += (r[q + k] + (r[o + c] - r[q + c]) - (r[o + c] - r[q + c]) * f - r[o + k]) * Math.min(1, f * 1.4); } }
  }
}

// How near a root stands to the parting (1 on the line, 0 from 3 cm on). Thick curls stand up there on both sides and meet over it, instead of lying down away from it.
const beside = (x, z, p) => { const q = toPart(p, x, z, PW); return q.open * (1 - smooth(0.014, 0.045, Math.abs(q.off))) * smooth(-0.25, -0.02, q.t) * (1 - smooth(0.98, 1.15, q.t)); };
// Turns direction F away from the line, square to it, a little to the back.
function awayFrom(p, x, z, F, f) { const q = toPart(p, x, z, PW), s = Math.sign(q.off) || 1, ux = p.b[0] - p.a[0], uz = p.b[2] - p.a[2], l = 1 / (Math.hypot(ux, uz) || 1); F[0] = lerp(F[0], (-uz * s + 0.25 * ux) * l * 1.5, f); F[1] = lerp(F[1], 0, f); F[2] = lerp(F[2], (ux * s + 0.25 * uz) * l * 1.5, f); }
export function byPart(x, z, p) {
  const q = toPart(p, x, z, PW), t = q.t, off = Math.abs(q.off);
  byPart.t = t; return q.open * (1 - smooth(0.008, 0.032, off)) * smooth(-0.2, 0.02, t) * (1 - smooth(0.95, 1.25, t));
}

// Default parting: from the front hairline over the top to the crown, slightly off centre.
export function defaultPart(sc, centre, side = 0.018) {
  let a = [side, centre[1] + 0.07, centre[2] + 0.08], best = -1e9, top = -1e9;
  for (let i = 0; i < sc.count; i++) {
    if (sc.den[i] < 0.4) continue;
    const x = sc.pos[i * 3], y = sc.pos[i * 3 + 1], z = sc.pos[i * 3 + 2]; if (y > top) top = y;
    const s = z * 2 + y * 0.2 - Math.abs(x - side) * 8; if (s > best) { best = s; a = [x, y, z]; }
  }
  return { a, b: [a[0] * 0.5, top, a[2] - 0.135] };
}
