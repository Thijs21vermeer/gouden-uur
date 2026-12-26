// Guide strand dynamics in head space: position based, follow-the-leader from the root, so nothing can stretch.
import { clamp, smooth, makeRng } from './math.js';
import { BROW } from './way.js';
import { AANRAAK } from '../tel/telefoon.js';

export const PW = 1.35;                                   // guide points sit closer together near the root
const STEP = 1 / 60, CALM = 12;
/*
 * What a point of the hair can run into. These three stand apart from step() on purpose: in WebKit a function is worked out anew when it comes in a branch it has not seen before, and as one piece with step()
 * that was so big that the hair stood still at 26 ms a step instead of 4, again and again while she was being made ready. W: x y z, the direction it is pushed in, level cloth, lying on top, pushed.
 */
const W = new Float64Array(9);
/** Unless combed there, hair falls beside the face, not over it (curls: each lock ends at its own height). */
function beside(W, x, y, z, fb, fy, sd, gy, gz, soak, curls, cz) {
  let hit = false; const u = Math.min(1, (z - fb.z) / 0.05) * Math.min(1, (fy - y) / 0.03), w0 = fb.w * u - sd * x; if (w0 > 0) { x += sd * Math.min(w0 * 0.35, 0.012); hit = true; }
  const zl = cz + 0.122 + Math.max(0, gz) / Math.max(0.3, -gy) * (fb.y + 0.09 - y); if (z > zl && y < fb.y - 0.02 && y > fb.y - 0.17) { z -= Math.min(0.006, (z - zl) * 0.18); hit = true; }   // nor in the air in front of it, also when she looks down
  if (soak > 0) { const d = z - cz - 0.05; if (d > 0 && y < fy - 0.012) { z -= Math.min(0.008, d * 0.3 * soak); x += sd * 0.002 * soak; hit = true; } }
  if (curls) { const d = z - fb.z - 0.062; if (d > 0) { z -= d * 0.3; hit = true; } }
  W[0] = x; W[2] = z; return hit;
}
/** Skin: moves with the head, from the jaw down more and more with the chest. */
function onSkin(W, sim, x, y, z, d, want, w, soak, i, md, pl, stiffAll, nkTop, shift) {
  const head = sim.head, sh = sim.shell, B = sim.toBody, NB = sh.N; let kn = 0, km = 0, hx = x, hy = y, hz = z; W[8] = 0;
  if (y < nkTop && d < want + shift) { const Q = sh.toRest(x, y, z); hx = Q[0]; hy = Q[1]; hz = Q[2]; kn = sh.wc; km = sh.wn; d = head.dist(hx, hy, hz); }
  const cling = md || d < want || d > 0.05 || i < 4 || stiffAll ? 0 : 0.05 * smooth(0.3, 0.8, w) * (1 - d / 0.05) * smooth(-0.13, -0.09, y - sim.centre[1]); if (cling > 0) {   // wet hair lies against skin
    head.sample(hx, hy, hz); let gx1 = head.gx, gy1 = head.gy, gz1 = head.gz; if (kn + km > 0.5) { const X = gx1, Y = gy1, Z = gz1; gx1 = B[0] * X + B[1] * Y + B[2] * Z; gy1 = B[3] * X + B[4] * Y + B[5] * Z; gz1 = B[6] * X + B[7] * Y + B[8] * Z; } const c = (d - want) * cling; x -= gx1 * c; y -= gy1 * c; z -= gz1 * c;
  } else if (soak > 0 && d > want + 0.02 && d < 0.9 && y > sim.centre[1] + 0.01) {   // a single wet coil does not arch high above the others
    head.sample(hx, hy, hz); const c = Math.min(0.004, (d - want - 0.02) * 0.15 * soak); x -= head.gx * c; y -= head.gy * c; z -= head.gz * c;
  } else if (d < want) {
    head.sample(hx, hy, hz); let gx1 = head.gx, gy1 = head.gy, gz1 = head.gz; if (kn > 0 || km > 0) { const X = gx1, Y = gy1, Z = gz1, k1 = 1 - kn - km; gx1 = k1 * X + kn * (B[0] * X + B[1] * Y + B[2] * Z) + km * (NB[0] * X + NB[1] * Y + NB[2] * Z); gy1 = k1 * Y + kn * (B[3] * X + B[4] * Y + B[5] * Z) + km * (NB[3] * X + NB[4] * Y + NB[5] * Z); gz1 = k1 * Z + kn * (B[6] * X + B[7] * Y + B[8] * Z) + km * (NB[6] * X + NB[7] * Y + NB[8] * Z); }
    const c = want - d; x += gx1 * c; y += gy1 * c; z += gz1 * c; W[3] = gx1; W[4] = gy1; W[5] = gz1; W[7] = gy1 > 0.3 && !md && !pl ? Math.min(1, (gy1 - 0.3) * 2.5) : 0; W[8] = 1;
  } else return false;
  W[0] = x; W[1] = y; W[2] = z; return true;
}
/** What she wears, and her shoulders under it. tk: how far this lock stays above it. */
function onCloth(W, sim, x, y, z, tk, md, slip, back) {
  const B = sim.toBody, body = sim.body, sh = sim.shell; let bx = B[0] * x + B[3] * y + B[6] * z + B[9], by = B[1] * x + B[4] * y + B[7] * z + B[10], bz = B[2] * x + B[5] * y + B[8] * z + B[11]; if (sh.stay && by < 0.99) { const S = sh.seat(bx, by, bz); bx = S[0]; by = S[1]; bz = S[2]; }
  const bd = body.dist(bx, by, bz); if (!(bd < tk)) return false;
  body.sample(bx, by, bz); const c = Math.min(tk - bd, 0.03), X = body.gx, Y = body.gy, Z = body.gz, ex = B[0] * X + B[1] * Y + B[2] * Z, ey = B[3] * X + B[4] * Y + B[5] * Z, ez = B[6] * X + B[7] * Y + B[8] * Z; x += c * ex; y += c * ey; z += c * ez; if (!md) W[6] = smooth(0.12, 0.5, Y);
  if (Y > 0.35 && !md && slip > 0) { const f = 0.0005 * Y * slip; x += f * B[2] * back; y += f * B[5] * back; z += f * B[8] * back; }   // slips off the shoulder to the front or the back
  W[0] = x; W[1] = y; W[2] = z; W[3] = ex; W[4] = ey; W[5] = ez; return true;
}

/** Everything of one step that is the same for all locks. Always the same fields, for the reason above. */
const C = { M: null, p: null, q: null, r: null, h: null, bow: null, seg: null, lay: null, wet: null, hold: null, root: null, mode: null, live: null, act: null, a: null, head: null, kRoot: null, kGroom: null, rFollow: null, leader: null, fall: null, push: null, t: null, beat: null, gd2: null, gx: null, gy: null, gz: null, tilt: null, winds: null, level: null, acT: null, calm: null, stiffAll: null, curls: null, ring: null, nkTop: null, shift: null, gatherT: null, curlT: null };
/** One lock, one step further. */
function strand(sim, C, g) {
  const { M, p, q, r, h, bow, seg, lay, wet, hold, root, mode, live, act, a, head, kRoot, kGroom, rFollow, leader, fall, push, t, beat, gd2, gx, gy, gz, tilt, winds, level, acT, calm, stiffAll, curls, ring, nkTop, shift, gatherT, curlT } = C;
  const o = g * M, cz = sim.way ? sim.way.zone[g] : 0, gat = stiffAll ? gatherT : Math.max(gatherT, 0.84 * smooth(0.5, 0.78, sim.lockc[o + 13])), cohDry = (0.02 + 0.10 * gat) * (stiffAll ? 0.2 : 1), L = live[g], md = mode[g], ac = Math.max(act[g], acT);
  if (Math.abs(sim.mean[g] - sim.meanS[g]) > 1e-4) sim.meanS[g] += (sim.mean[g] - sim.meanS[g]) * 0.14; else sim.meanS[g] = sim.mean[g];
  if ((g + beat) % 3 === 0) sim.shape(g);
  let ax = root[g * 3], ay = root[g * 3 + 1], az = root[g * 3 + 2], move = 0; const slip = Math.min(1, act[g] * 3);   // only while the hair is on the move: at rest it must lie still
  const form = !md && sim.way && sim.way.form[g] ? 1 : 0, air = md ? 0 : sim.air[g], stiff = sim.bend * (1 + 0.8 * air); if (air > 0) sim.air[g] = Math.max(0, air - STEP / 1.1); let bx0 = 0, by0 = 0, bz0 = 0; const keep = sim.face[g] && !md, fore = keep && !stiffAll && sim.zone[g] === 0 ? 1 : 0, sd = sim.faceS[g], fb = sim.faceBox, fy = fb.y - (ring ? 0.01 * ((leader[g] * 0.618) % 1) : 0) - (sim.way ? BROW * sim.way.fore[g] : 0), back = root[g * 3 + 2] < sim.centre[2] - 0.004 || (sim.way && sim.way.aft[g]) ? -1 : 1, pl = sim.pull && sim.pull[g] > 0 ? 0.16 : 0, vol0 = form ? 1 : sim.vol[g], ph = vol0 > 1 ? sim.partH[g] * (vol0 - 1) * 0.004 : 0, vol = (vol0 > 1 ? 1 + (vol0 - 1) * sim.partV[g] : vol0) * (1 - 0.62 * smooth(0.15, 0.85, wet[o + 5])) + 0.9 * sim.foam[o + 6], up = vol > 1 && vol0 > 1 && !stiffAll, ld = leader[g], lo = ld * M, coh = ld !== g && mode[ld] === md && md === 0 && (stiffAll || sim.sideS[ld] === sim.sideS[g] && sim.faceS[ld] === sd);
  const ox = ax - root[ld * 3], oy = ay - root[ld * 3 + 1], oz = az - root[ld * 3 + 2], thin = 0.0035 + 0.0085 * ((g * 0.618) % 1);
  const soak = stiffAll && fall && !md ? smooth(0.12, 0.62, wet[o + 5]) * level : 0;
  p[o * 3] = q[o * 3] = ax; p[o * 3 + 1] = q[o * 3 + 1] = ay; p[o * 3 + 2] = q[o * 3 + 2] = az;
  for (let i = 1; i < L; i++) {
    const j = o + i, k = j * 3, X0 = p[k], Y0 = p[k + 1], Z0 = p[k + 2], w = wet[j], damp = (0.94 - 0.13 * w - 0.25 * hold[j]) * calm;
    let vx = (X0 - q[k]) * damp + bow[k], vy = (Y0 - q[k + 1]) * damp + bow[k + 1], vz = (Z0 - q[k + 2]) * damp + bow[k + 2]; bow[k] = bow[k + 1] = bow[k + 2] = 0;
    const v2 = vx * vx + vy * vy + vz * vz; if (v2 > 9e-4) { const f = 0.03 / Math.sqrt(v2); vx *= f; vy *= f; vz *= f; }
    let x = X0 + vx, y = Y0 + vy, z = Z0 + vz;
    if (md) { const f = md === 1 ? 0.24 : 0.2; x += (h[k] - x) * f; y += (h[k + 1] - y) * f; z += (h[k + 2] - z) * f; }
    else {
      const at = form ? ac * 0.05 : cz > a[i] ? ac * 0.25 : ac, gg = gd2 * (stiffAll ? 0.12 + w * 0.5 : 1); x += gg * (gx * at + (tilt > 0.25 ? 0 : gx) * (1 - at)); y += gg * (gy * at + (gy + 1) * (1 - at)); z += gg * (gz * at + (tilt > 0.25 ? 0 : gz) * (1 - at));
      let kk = kRoot[i] * (1 - 0.45 * w), kg = kGroom[i] * (1 - at) + hold[j] * 0.3 * (1 - ac * 0.6) + pl + (air > 0 ? 0.14 * (1 - air) : 0); if (form) kg += 0.09 * (1 - kg); if (curls && cz > a[i]) kg += 0.12 * (1 - 0.6 * a[i] / cz) * (1 - kg); if (fore && w > 0.1) kg += 0.16 * w * fore * Math.exp(-((a[i] / 0.09) ** 2)); kk = kk + kg - kk * kg;
      if (soak > 0) { const f = soak * 0.2, u = seg[j]; kk *= 1 - 0.94 * soak; x += (ax + fall[k] * u - x) * f; y += (ay + fall[k + 1] * u - y) * f; z += (az + fall[k + 2] * u - z) * f; }   // wet coils hang, evenly all round
      if (push) { x += (r[k] + push[k] - x) * kk; y += (r[k + 1] + push[k + 1] - y) * kk; z += (r[k + 2] + push[k + 2] - z) * kk; } else { x += (r[k] - x) * kk; y += (r[k + 1] - y) * kk; z += (r[k + 2] - z) * kk; }
      if (coh) {
        const kl = (lo + i) * 3, sh = (1 - gat * Math.min(1, i / 9)) * (1 - 0.45 * w), tx = p[kl] + ox * sh - x, ty = p[kl + 1] + oy * sh - y, tz = p[kl + 2] + oz * sh - z, d2 = tx * tx + ty * ty + tz * tz;
        if (d2 < 0.0016) { const f = (cohDry + 0.09 * w) * (1 - d2 / 0.0016); x += tx * f; y += ty * f; z += tz * f; }
      }
      if ((air > 0 || sim.unroll) && i > 2) {                          // blown or brushed hair unrolls instead of staying in a knot
        const f = (0.05 * air + (sim.unroll || 0)) * (1 - curlT * 0.4), u = seg[j] / (seg[j - 1] || 1); x += (ax + bx0 * u - x) * f; y += (ay + by0 * u - y) * f; z += (az + bz0 * u - z) * f;
      }
      for (let e = 0; e < winds.length; e++) {
        const W = winds[e], rx = x - W.x, ry = y - W.y, rz = z - W.z, al = rx * W.dx + ry * W.dy + rz * W.dz;
        if (al < -0.03 || al > 0.42) continue;
        const wd = W.r * (0.8 + al * 2.2), pd2 = rx * rx + ry * ry + rz * rz - al * al; if (pd2 > wd * wd) continue;
        const f = W.power * (1 - pd2 / (wd * wd)) * (1 - al * 1.6) * (1 - 0.75 * hold[j]) * (1 - 0.4 * w) * gd2 * 2.6, ph = sim.lockPhase[g], s1 = 0.45 * Math.sin(t * 8 + ph - a[i] * 9) + 0.06 * Math.sin(t * 15 + g), s2 = 0.45 * Math.sin(t * 5.7 + ph * 1.7 - a[i] * 7);
        x += f * (W.dx + 0.55 * s1 * W.dy + 0.4 * s2 * W.dz); y += f * (W.dy - 0.55 * s1 * W.dx + 0.35 * s2); z += f * (W.dz + 0.5 * s2 * W.dx - 0.4 * s1);
      }
    }
    const s = seg[j]; let dx = x - ax, dy = y - ay, dz = z - az, l = s / Math.sqrt(dx * dx + dy * dy + dz * dz + 1e-14);
    x = ax + dx * l; y = ay + dy * l; z = az + dz * l;
    let fr = 1, hit = false, onTop = 0, ex = 0, ey = 0, ez = 0, rest = 0;
    if (keep && z > fb.z && y < fy && beside(W, x, y, z, fb, fy, sd, gy, gz, soak, curls, sim.centre[2])) { x = W[0]; z = W[2]; hit = true; }
    // skin: moves with the head, from the jaw down more and more with the chest
    const want = md === 1 ? 0.002 : Math.min(lay[j] * (up ? 1 + (vol - 1) * (1 - 0.75 * smooth(0.03, 0.07, z - sim.centre[2]) * smooth(0.04, 0.1, a[i])) : vol) + (ph ? ph * Math.min(1, a[i] * 100) : 0), a[i] * (ph ? 0.88 : 0.6) - 0.001, ring ? 0.05 - 0.034 * smooth(0.035, 0.075, z - sim.centre[2]) : 1); const d = head.dist(x, y, z);
    if (d < want || w > 0.3 || soak > 0 || (y < nkTop && d < want + shift)) if (onSkin(W, sim, x, y, z, d, want, w, soak, i, md, pl, stiffAll, nkTop, shift)) { x = W[0]; y = W[1]; z = W[2]; hit = true; if (W[8] > 0) { ex = W[3]; ey = W[4]; ez = W[5]; fr = 0.45; onTop = W[7]; } }
    if (i > 3 && y < 1.22 && onCloth(W, sim, x, y, z, thin * (1 - 0.5 * w), md, slip, back)) { x = W[0]; y = W[1]; z = W[2]; ex = W[3]; ey = W[4]; ez = W[5]; fr = 0.8; hit = true; if (!md) rest = W[6]; }
    if (hit) { dx = x - ax; dy = y - ay; dz = z - az; l = s / Math.sqrt(dx * dx + dy * dy + dz * dz + 1e-14); x = ax + dx * l; y = ay + dy * l; z = az + dz * l; }
    if (onTop > 0) {                                  // lying on the head: grips the hair beneath, so it stays where it was combed
      const ux = x - X0, uy = y - Y0, uz = z - Z0, u2 = ux * ux + uy * uy + uz * uz; if (u2 < 1.6e-5) { const f = 0.85 * onTop * (1 - u2 / 1.6e-5); x -= ux * f; y -= uy * f; z -= uz * f; dx = x - ax; dy = y - ay; dz = z - az; l = s / Math.sqrt(dx * dx + dy * dy + dz * dz + 1e-14); x = ax + dx * l; y = ay + dy * l; z = az + dz * l; }
    }
    const mx = x - X0, my = y - Y0, mz = z - Z0; if (i < L - 2) { const mv = mx * mx + my * my + mz * mz; if (mv > move) move = mv; }
    const out = Math.max(0, mx * ex + my * ey + mz * ez);   // being pushed out of skin or cloth gives no speed outwards, or the hair would shoot away
    q[k] = x - (mx - ex * out) * fr; q[k + 1] = y - (my - ey * out) * fr; q[k + 2] = z - (mz - ez * out) * fr;
    if (i > 4 && !md) {                               // hair does not fold: a bend sharper than this pushes the point before it outwards, in the next step
      const sp = seg[j - 1], bc = ((x - ax) * bx0 + (y - ay) * by0 + (z - az) * bz0) / (s * sp); if (bc < 0.94) { const u = sp / (s + sp), f = Math.min(stiff, (0.94 - bc) * stiff * 2.5), m = k - 3; bow[m] = ((ax - bx0) * (1 - u) + x * u - ax) * f; bow[m + 1] = ((ay - by0) * (1 - u) + y * u - ay) * f; bow[m + 2] = ((az - bz0) * (1 - u) + z * u - az) * f; }
    }
    sim.lie[j] += (rest - sim.lie[j]) * 0.05; p[k] = x; p[k + 1] = y; p[k + 2] = z; bx0 = x - ax; by0 = y - ay; bz0 = z - az; ax = x; ay = y; az = z;
    if (act[g] > 0 && !md && !form && !pl && !(air > 0) && cz <= a[i]) { const f = Math.min(1, act[g] * 0.2) * rFollow[i] * (1 - hold[j]) * level; r[k] += (x - r[k]) * f; r[k + 1] += (y - r[k + 1]) * f; r[k + 2] += (z - r[k + 2]) * f; }
  }
  for (let i = L; i < M; i++) {                       // beyond the longest hair: continue straight, nothing is drawn there
    sim.lie[o + i] = sim.lie[o + L - 1]; const k = (o + i) * 3, s = seg[o + i] / (seg[o + i - 1] || 1); for (let c = 0; c < 3; c++) p[k + c] = q[k + c] = p[k - 3 + c] + (p[k - 3 + c] - p[k - 6 + c]) * s;
  }
  sim.dirty[g] = 1; sim.anyDirty = true; if (sim.easy) sim.lull[g] = move < 2e-8 && act[g] <= 0 && !md && !pl && !(air > 0) ? Math.min(200, sim.lull[g] + 1) : 0;
  if (act[g] > 0 && !md && !(air > 0)) act[g] = Math.max(0, act[g] - STEP / 1.5 * (move < 1e-6 ? 2.5 : move < 1e-5 ? 1 : 0.25));
  if (move < 1.6e-9 && act[g] <= 0 && sim.mean[g] === sim.meanS[g]) sim.still[g] += 6; else if (move < 3e-7 && act[g] <= 0 && sim.mean[g] === sim.meanS[g]) sim.still[g]++; else sim.still[g] = 0;   // nearly still for a few seconds counts too
  if (sim.easy && sim.lull[g] > CALM && sim.still[g] > 0) sim.still[g] = Math.min(250, sim.still[g] + sim.easy - 1);   // it only comes by once in so many steps
  if (sim.still[g] > 160) { sim.sleep[g] = 1; for (let k = o * 3; k < (o + M) * 3; k++) q[k] = p[k]; }
}

export class GuideSim {
  constructor({ G, M, guides, centre, head, body, seed }) {
    this.G = G; this.M = M; this.root = guides.root; this.nor = guides.nor; this.zone = guides.zone; this.centre = centre; this.head = head; this.body = body;
    const n = G * M;
    for (const k of ['p', 'q', 'r', 'h', 'n1', 'bow']) this[k] = new Float32Array(n * 3);
    for (const k of ['seg', 'lay', 'wet', 'foam', 'tangle', 'hold', 'oil', 'curl', 'omega', 'lockc', 'phi', 'rad']) this[k] = new Float32Array(n);
    this.lie = new Float32Array(n);   // how far a point rests on cloth, 1 on a level spot
    for (const k of ['act', 'vol', 'tension', 'mean', 'meanS', 'phi0', 'liveLen']) this[k] = new Float32Array(G);
    this.live = new Uint8Array(G).fill(M); this.mode = new Uint8Array(G); this.sect = new Int16Array(G); this.still = new Uint8Array(G); this.sleep = new Uint8Array(G); this.dirty = new Uint8Array(G).fill(1);
    this.a = new Float32Array(M); this.kRoot = new Float32Array(M); this.kGroom = new Float32Array(M); this.rFollow = new Float32Array(M);
    this.texP = new Float32Array(n * 4); this.texN = new Float32Array(n * 4); this.texA = new Float32Array(n * 4);
    this.time = 0; this.acc = 0; this.cost = 0; this.moved = this.changed = this.share = 1; this.winds = []; this.anyDirty = true; this.awake = G; this.rnd = makeRng(seed);
    this.gHead = [0, -1, 0]; this.toBody = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
    this.bend = 0.15; this.vol.fill(1); this.air = new Float32Array(G); this.face = new Uint8Array(G).fill(1); this.sideS = new Float32Array(G).fill(1); this.faceS = new Float32Array(G).fill(1); this.tries = new Uint8Array(G); this.top = new Uint8Array(G); this.faceBox = { z: 0.02, y: 1.31, w: 0.056 };
    this.easy = AANRAAK ? 4 : 0; this.lull = new Uint8Array(G); this.count = 0;   // phone: hair that hardly moves takes one step in four, a quarter of her head at a time
    this.buildRootDensity(); this.buildLocks(); this.buildRootFrames();
  }
  buildRootDensity() {
    const h = 0.01, c = this.centre, n = 36, d = new Float32Array(n * n * n), R = this.root; this.rd = { h, n, d, x: c[0] - h * n / 2, y: c[1] - h * n / 2, z: c[2] - h * n / 2 };
    for (let g = 0; g < this.G; g++) {
      const ix = Math.floor((R[g * 3] - this.rd.x) / h), iy = Math.floor((R[g * 3 + 1] - this.rd.y) / h), iz = Math.floor((R[g * 3 + 2] - this.rd.z) / h);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let e = -1; e <= 1; e++) { const X = ix + a, Y = iy + b, Z = iz + e; if (X >= 0 && Y >= 0 && Z >= 0 && X < n && Y < n && Z < n) d[X + n * (Y + n * Z)]++; }
    }
    let s = 0, k = 0; for (const v of d) if (v > 3) { s += v; k++; } s /= k || 1; for (let i = 0; i < d.length; i++) d[i] = Math.min(1.2, d[i] / s);
  }
  rootDensity(x, y, z) {
    const r = this.rd, a = Math.floor((x - r.x) / r.h), b = Math.floor((y - r.y) / r.h), c = Math.floor((z - r.z) / r.h);
    return a < 0 || b < 0 || c < 0 || a >= r.n || b >= r.n || c >= r.n ? 0 : r.d[a + r.n * (b + r.n * c)];
  }
  buildLocks(size = 0.0135, part = null) {                 // part: curls only bundle with hair on their own side of the parting
    const key = part ? size + ' ' + part.a + ' ' + part.b : size; if (this.lockSize === key) return; this.lockSize = key; const { G, root: R } = this, L = []; this.leader = new Int32Array(G); const side = g => part ? ((R[g * 3] - part.a[0]) * (part.b[2] - part.a[2]) - (R[g * 3 + 2] - part.a[2]) * (part.b[0] - part.a[0]) > 0) : 0, sd = Array.from({ length: G }, (_, g) => side(g));
    for (let g = 0; g < G; g++) {
      let best = -1, bd = size ** 2;
      for (const l of L) { if (sd[l] !== sd[g]) continue; const d = (R[g * 3] - R[l * 3]) ** 2 + (R[g * 3 + 1] - R[l * 3 + 1]) ** 2 + (R[g * 3 + 2] - R[l * 3 + 2]) ** 2; if (d < bd) { bd = d; best = l; } }
      if (best < 0) { L.push(g); best = g; } this.leader[g] = best;
    }
    this.hand ??= new Float32Array(G).fill(1); this.lockPhase = new Float32Array(G); for (const l of L) this.lockPhase[l] = (Math.sin(l * 12.9898) * 43758.5453 % 1 + 1) * 3.1416; for (let g = 0; g < G; g++) this.lockPhase[g] = this.lockPhase[this.leader[g]];
  }
  buildRootFrames() {                                     // smooth sideways direction over the scalp, singular only under the chin
    this.ref = new Float32Array(this.G * 3);
    for (let g = 0; g < this.G; g++) {
      const x = this.nor[g * 3], y = this.nor[g * 3 + 1], z = this.nor[g * 3 + 2], k = 1 / (1.0001 + y);   // rotate +X by the turn that takes +Y to the normal
      this.ref[g * 3] = 1 - x * x * k; this.ref[g * 3 + 1] = -x; this.ref[g * 3 + 2] = -x * z * k;
    }
  }
  leanDamp = 0.12; lean = 0;
  setMaterial(L, T, stiff) {
    const M = this.M; this.L = L; this.T = T;
    for (let i = 0; i < M; i++) {
      this.a[i] = L * Math.pow(i / (M - 1), PW);
      this.kRoot[i] = T.stand > 0.9 ? 0.16 : 0.30 * Math.exp(-((this.a[i] / (T.lam * stiff)) ** 2));
      this.kGroom[i] = 0.035 + 0.12 * Math.exp(-this.a[i] / 0.05) + T.stand * 0.05;
      this.rFollow[i] = T.stand > 0.9 ? 0 : smooth(T.lam * stiff * 0.9, T.lam * stiff * 2, this.a[i]);
    }
  }
  uOf(a) { return (this.M - 1) * Math.pow(clamp(a / this.L, 0, 1), 1 / PW); }
  setLive(g) { this.live[g] = Math.min(this.M, Math.ceil(this.uOf(this.liveLen[g])) + 3); }
  // Curl radius, turning angle and spacing of every guide point from curl, weight, water, tension and tangles.
  shape(g) {
    const { M, T, a } = this, o = g * M, rms = Math.sqrt(2 / (1 + T.flat * T.flat)), len = this.meanS[g], ten = 1 - 0.94 * this.tension[g];
    let phi = this.phi0[g]; const hand = this.hand[g];
    for (let i = 0; i < M; i++) {
      const j = o + i, below = Math.max(0, len - a[i]), w = this.wet[j];
      const q = this.curl[j] * ten / (1 + below * T.load * (1 + 1.6 * w)) * (1 - 0.22 * w), qt = 0.5 * Math.min(1, this.tangle[j]);
      if (i > 0) { phi += hand * 0.5 * (this.omega[j] + this.omega[j - 1]) * (a[i] - a[i - 1]); this.seg[j] = (a[i] - a[i - 1]) * Math.sqrt(Math.max(0.12, 1 - q * q - qt * qt * ten)); }
      this.phi[j] = phi; this.rad[j] = q * rms / this.omega[j];
    }
  }
  // On which side of her face this hair hangs: where its remembered line passes her brow, not the side of the parting it grows on. One side for the whole hair, or it would be folded.
  pickSide(g) { if (this.way && this.way.fore[g] > 0.3) { this.faceS[g] = this.sideS[g]; return; } const { r, M, faceBox: fb } = this, o = g * M; let m = 0, n = 0; for (let i = 2; i < this.live[g]; i++) { const k = (o + i) * 3; if (r[k + 1] > fb.y + 0.02 || r[k + 2] < fb.z - 0.02) continue; if (r[k + 1] < fb.y - 0.08) break; m += r[k]; n++; } this.faceS[g] = n && Math.abs(m) > 0.012 * n ? Math.sign(m) : this.sideS[g]; }
  wake(g, act = 0) { this.sleep[g] = 0; this.still[g] = 0; if (act > 0) this.lull[g] = 0; if (act > this.act[g]) this.act[g] = act; }
  wakeAll(act = 0) { for (let g = 0; g < this.G; g++) this.wake(g, act); }
  // The cape has just gone on: strands that are now inside it are laid over it from the shoulder down, in one go.
  drape() {
    const { G, M, p, q, seg, body } = this, B = this.toBody, gx = this.gHead[0], gy = this.gHead[1], gz = this.gHead[2], sh = this.shell, at = (x, y, z) => sh.clothD(x, y, z);
    for (let g = 0; g < G; g++) {
      if (this.mode[g]) continue; const o = g * M, L = this.live[g], tk = 0.0035 + 0.0085 * ((g * 0.618) % 1); let from = 0; for (let i = 4; i < L && !from; i++) { const k = (o + i) * 3; if (p[k + 1] < 1.22 && at(p[k], p[k + 1], p[k + 2]) < 0) from = i; } if (!from) continue; from = Math.max(4, from - 1);
      for (let i = from; i < L; i++) {
        const k = (o + i) * 3, s = seg[o + i], ax = p[k - 3], ay = p[k - 2], az = p[k - 1], u = 1 / (seg[o + i - 1] || 1); let dx = 0.6 * (ax - p[k - 6]) * u + 0.4 * gx, dy = 0.6 * (ay - p[k - 5]) * u + 0.4 * gy, dz = 0.6 * (az - p[k - 4]) * u + 0.4 * gz, l = s / Math.hypot(dx, dy, dz); let x = ax + dx * l, y = ay + dy * l, z = az + dz * l;
        for (let n = 0; n < 6; n++) { const [bx, by, bz] = sh.seat(B[0] * x + B[3] * y + B[6] * z + B[9], B[1] * x + B[4] * y + B[7] * z + B[10], B[2] * x + B[5] * y + B[8] * z + B[11]), d = body.dist(bx, by, bz); if (d >= tk) break; body.sample(bx, by, bz); const c = tk - d, X = body.gx, Y = body.gy, Z = body.gz; x += c * (B[0] * X + B[1] * Y + B[2] * Z); y += c * (B[3] * X + B[4] * Y + B[5] * Z); z += c * (B[6] * X + B[7] * Y + B[8] * Z); dx = x - ax; dy = y - ay; dz = z - az; l = s / Math.hypot(dx, dy, dz); x = ax + dx * l; y = ay + dy * l; z = az + dz * l; }
        p[k] = q[k] = x; p[k + 1] = q[k + 1] = y; p[k + 2] = q[k + 2] = z;
      } this.wake(g, 0.6); this.dirty[g] = 1;
    } this.anyDirty = true;
  }
  // Head moved: everything keeps its place in the room for a moment (inertia), seen from the head.
  inertia(m, amount) {
    const { p, q } = this, n = this.G * this.M * 3, a = m[0] - 1, b = m[4], c = m[8], d = m[12], e = m[1], f = m[5] - 1, g = m[9], h = m[13], i = m[2], j = m[6], l = m[10] - 1, o = m[14];
    for (let k = 0; k < n; k += 3) {
      const X = p[k], Y = p[k + 1], Z = p[k + 2], x = a * X + b * Y + c * Z + d, y = e * X + f * Y + g * Z + h, z = i * X + j * Y + l * Z + o, r = x * x + y * y + z * z, w = r > 1.44e-4 ? amount * 0.012 / Math.sqrt(r) : amount, u = x * w, v = y * w, t = z * w;
      p[k] = X + u; p[k + 1] = Y + v; p[k + 2] = Z + t; q[k] += u; q[k + 1] += v; q[k + 2] += t;
    }
  }
  update(dt) {
    this.acc += Math.min(dt, 0.06); let n = 0, spent = 0; const most = this.cost > 3.5 ? 1 : this.cost > 2 ? 2 : 3;   // on a slow frame rather a little less swing than an even slower next frame
    while (this.acc >= STEP - 1e-9 && n < most) { const t = performance.now(); this.step(); this.acc -= STEP; n++; const ms = performance.now() - t; if (this.awake > 300) this.cost += (ms - this.cost) * 0.1; if (AANRAAK && (spent += ms) > 4) break; }   // a phone: no second step in a picture whose first one took long already
    if (this.acc > STEP) this.acc = 0;
    return n;
  }
  step() {
    const { G, M, p, q, r, h, bow, seg, lay, wet, hold, root, mode, live, act, a, head, body, kRoot, kGroom, rFollow, leader, T, fall, push } = this;
    this.time += STEP; const t = this.time, beat = Math.round(t * 60) % 3, gd2 = 9.81 * STEP * STEP, gx = this.gHead[0], gy = this.gHead[1], gz = this.gHead[2];
    const stiffAllT = T.stand > 0.9, tilt = Math.hypot(gx, gy + 1, gz), B = this.toBody, winds = this.winds, level = 1 - smooth(0.1, 0.24, tilt); let awake = 0;
    // head down: her lengths slide over her shoulders in a slow bow instead of swinging and folding up
    this.lean = Math.max(smooth(0.07, 0.24, tilt), this.lean - STEP / 0.9); const lean = stiffAllT ? 0 : this.lean, soft = 1 - this.leanDamp * lean, acT = 0.9 * smooth(0.14, 0.32, tilt);
    const calm = (this.calm ?? 1) * soft, stiffAll = stiffAllT, curls = T.lock > 0.6 && T.stand < 0.9, ring = !!T.deep, sh_ = this.shell, nkTop = sh_.neck[2] > 0 ? sh_.neck[1] : -1e9, NB = sh_.N, shift = sh_.shift ?? 0, stay = sh_.stay;
    C.M = M; C.p = p; C.q = q; C.r = r; C.h = h; C.bow = bow; C.seg = seg; C.lay = lay; C.wet = wet; C.hold = hold; C.root = root; C.mode = mode; C.live = live; C.act = act; C.a = a; C.head = head; C.kRoot = kRoot; C.kGroom = kGroom; C.rFollow = rFollow; C.leader = leader; C.fall = fall; C.push = push; C.t = t; C.beat = beat; C.gd2 = gd2; C.gx = gx; C.gy = gy; C.gz = gz; C.tilt = tilt; C.winds = winds; C.level = level; C.acT = acT; C.calm = calm; C.stiffAll = stiffAll; C.curls = curls; C.ring = ring; C.nkTop = nkTop; C.shift = shift; C.gatherT = T.gather; C.curlT = T.q;
    const easy = this.easy && !winds.length && !this.unroll && lean < 0.02 ? this.easy : 0, part = Math.ceil(G / (easy || 1)), now = easy ? this.count++ % easy : 0, from = now * part, to = from + part;
    for (let g = 0; g < G; g++) {
      if (this.sleep[g]) { if (tilt > 0.25 && this.sleepTilt !== undefined && Math.abs(tilt - this.sleepTilt) > 0.02) this.wake(g, 0); else continue; }
      awake++; if (easy && (g < from || g >= to) && this.lull[g] > CALM) continue;
      strand(this, C, g);
    }
    this.sleepTilt = tilt; this.awake = awake;
    for (let e = winds.length - 1; e >= 0; e--) if ((winds[e].life -= STEP) <= 0) winds.splice(e, 1);
  }
  // Sideways frames carried along each strand, plus packing for the graphics card.
  pack() {
    if (!this.anyDirty) return false;
    const { G, M, p, n1, ref, texP, texN, texA } = this; let far = 0, other = 0, n = 0;   // farthest move of a point, and largest change of anything else
    for (let g = 0; g < G; g++) {
      if (!this.dirty[g]) continue; this.dirty[g] = 0; n++; if (this.block) this.block[(g / this.blockOf) | 0] = 1;
      const o = g * M; let nx = ref[g * 3], ny = ref[g * 3 + 1], nz = ref[g * 3 + 2];
      let px = this.nor[g * 3], py = this.nor[g * 3 + 1], pz = this.nor[g * 3 + 2];
      for (let i = 0; i < M; i++) {
        const j = o + i, k = j * 3, b = i < M - 1 ? k + 3 : k, c = i > 0 ? k - 3 : k;
        let tx = p[b] - p[c], ty = p[b + 1] - p[c + 1], tz = p[b + 2] - p[c + 2], l = 1 / Math.sqrt(tx * tx + ty * ty + tz * tz + 1e-18); tx *= l; ty *= l; tz *= l;
        // smallest rotation from the previous direction to this one
        const cx = py * tz - pz * ty, cy = pz * tx - px * tz, cz = px * ty - py * tx, cs = px * tx + py * ty + pz * tz, f = 1 / (1.02 + cs), dt = cx * nx + cy * ny + cz * nz;
        const ux = cy * nz - cz * ny, uy = cz * nx - cx * nz, uz = cx * ny - cy * nx;
        nx = nx * cs + ux + cx * dt * f; ny = ny * cs + uy + cy * dt * f; nz = nz * cs + uz + cz * dt * f;
        const d = nx * tx + ny * ty + nz * tz; nx -= d * tx; ny -= d * ty; nz -= d * tz; l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz + 1e-18); nx *= l; ny *= l; nz *= l;
        px = tx; py = ty; pz = tz; n1[k] = nx; n1[k + 1] = ny; n1[k + 2] = nz;
        const e = j * 4, mv = Math.abs(p[k] - texP[e]) + Math.abs(p[k + 1] - texP[e + 1]) + Math.abs(p[k + 2] - texP[e + 2]) + Math.abs(this.rad[j] - texN[e + 3]) + Math.abs(this.phi[j] - texP[e + 3]) * 0.002; if (!(mv <= far)) far = mv; texP[e] = p[k]; texP[e + 1] = p[k + 1]; texP[e + 2] = p[k + 2]; texP[e + 3] = this.phi[j];
        texN[e] = nx; texN[e + 1] = ny; texN[e + 2] = nz; texN[e + 3] = this.rad[j];
        const w = this.wet[j]; let lk = this.lockc[j]; lk = Math.max(lk * (1 - 0.8 * this.tension[g]), 0.93 * smooth(0.12, 0.75, w) * (1 - 0.5 * this.tension[g])) * (1 - 0.8 * smooth(0.1, 0.5, this.foam[j]));
        const fo = Math.floor(this.foam[j] * 255) + Math.min(0.99, Math.max(this.oil[j], this.hold[j] * 0.55 * (1 - (this.way ? this.way.matte[g] : 0)), this.tension[g] * 0.97)), tg = Math.min(1, this.tangle[j]) * 0.013 * (1 - this.tension[g]) + Math.round(63 * clamp(this.lie[j], 0, 1) * (1 - 0.7 * smooth(0.2, 0.8, w)) * (1 - this.tension[g]));   // two in one number: whole part how it lies, rest how tangled it is
        const ch = Math.abs(w - texA[e]) + Math.abs(fo - texA[e + 1]) + Math.abs(tg - texA[e + 2]) * (tg < 1 && texA[e + 2] < 1 ? 80 : 0.02) + Math.abs(lk - texA[e + 3]); if (!(ch <= other)) other = ch;
        texA[e] = w; texA[e + 1] = fo; texA[e + 2] = tg; texA[e + 3] = lk;
      }
    }
    this.anyDirty = false; this.moved = far; this.share = Math.min(1, n / 80); this.changed = other; return true;
  }
}
