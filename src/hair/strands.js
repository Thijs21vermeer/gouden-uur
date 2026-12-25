// The drawn strands: roots, exact cut lengths, and a processor-side twin of evalStrand() in shaders.js.
import { clamp, smooth, makeRng } from './math.js';
import { PW } from './sim.js';

const ROUND = 0.75, IPW = 1 / PW, AF = Float64Array.from({ length: 24 }, (_, i) => Math.pow(i / 23, PW));
export class Strands {
  constructor(sim, smp, nMax, seed) {
    this.sim = sim; this.max = nMax; this.rows = Math.ceil(nMax / 256); const T = 256 * this.rows;
    this.root = smp.strands.root; this.nor = smp.strands.nor; this.zone = smp.strands.zone; this.baby = smp.strands.baby; this.den = smp.strands.den; this.fine = smp.strands.fine;
    this.s0 = new Float32Array(T * 4); this.s1 = new Float32Array(T * 4); this.s2 = new Float32Array(T * 4); this.s3 = new Float32Array(T * 4); this.flag = new Uint8Array(T); this.thin = new Uint8Array(T);
    this.ids0 = smp.ids; this.w0 = smp.w; const r = makeRng(seed + 5);
    this.rand = new Float32Array(nMax * 6); for (let i = 0; i < this.rand.length; i++) this.rand[i] = r();
    this.e = { w: [1, 0, 0], c: [1, 0, 0], d: [0, 0, 0], id: [0, 0, 0], s: -1, cut: 0, k: [1, 1, 1, 1] }; this.Q = new Float64Array(sim.M * 3); this.o = new Float64Array(3); this.count = 0;
    this.byGuide = null; this.assign();
  }
  assign() {                                              // back to the natural triangulation
    for (let s = 0; s < this.max; s++) this.bind(s, this.ids0[s * 3], this.ids0[s * 3 + 1], this.ids0[s * 3 + 2], this.w0[s * 3], this.w0[s * 3 + 1], this.w0[s * 3 + 2]);
  }
  bind(s, a, b, c, wa, wb, wc) {
    const k = s * 4, sum = wa + wb + wc, h = this.rand; this.s0[k] = a; this.s0[k + 1] = b; this.s0[k + 2] = c;
    this.s1[k] = wa / sum; this.s1[k + 1] = wb / sum;
    // fine clump centre: near the strongest guide, shared by strands of the same small triangle corner
    const q = ((a * 7 + b * 13 + c * 29) % 97) / 97; this.s1[k + 2] = 0.55 + 0.3 * q; this.s1[k + 3] = (1 - this.s1[k + 2]) * (wb / (wb + wc + 1e-9) > 0.5 ? 0.75 : 0.25);
  }
  setCount(n) { this.count = n; this.index(); }
  index() {
    const G = this.sim.G, n = this.count, cnt = new Int32Array(G + 1); for (let s = 0; s < n; s++) cnt[this.s0[s * 4] + 1]++;
    for (let g = 0; g < G; g++) cnt[g + 1] += cnt[g]; const list = new Int32Array(n), at = cnt.slice(); for (let s = 0; s < n; s++) list[at[this.s0[s * 4]]++] = s; this.start = cnt; this.list = list;
    const c3 = new Int32Array(G + 1); for (let s = 0; s < n; s++) for (let k = 0; k < 3; k++) c3[this.s0[s * 4 + k] + 1]++; for (let g = 0; g < G; g++) c3[g + 1] += c3[g]; const l3 = new Int32Array(n * 3), a3 = c3.slice(); for (let s = 0; s < n; s++) for (let k = 0; k < 3; k++) l3[a3[this.s0[s * 4 + k]]++] = s; this.start3 = c3; this.list3 = l3;   // the same, for every guide a hair hangs on
  }
  cut(s) { return this.s0[s * 4 + 3]; }
  // Longest and average strand per guide, plus how much hair passes each guide point.
  recount(only) {
    const { sim, s0, waits: W, exact: E } = this, { G, M } = sim;   // a hair whose cut is still being worked out hangs on at its real length: were its guide to count as short already, the next snip would pass it by
    if (!this.pass) this.pass = new Float32Array(G * M);
    if (only) for (const g of only) { let m = 0; for (let i = this.start3[g], e = this.start3[g + 1]; i < e; i++) { const s = this.list3[i], L = W && W[s] ? E[s] : s0[s * 4 + 3]; if (L > m) m = L; } sim.liveLen[g] = m; }
    else { sim.liveLen.fill(0); for (let s = 0; s < this.count; s++) { const L = s0[s * 4 + 3]; for (let k = 0; k < 3; k++) { const g = s0[s * 4 + k]; if (L > sim.liveLen[g]) sim.liveLen[g] = L; } } }
    const one = g => {
      let sum = 0, n = 0; for (let i = 0; i < M; i++) this.pass[g * M + i] = 0;
      for (let i = this.start[g]; i < this.start[g + 1]; i++) { const s = this.list[i], L = s0[s * 4 + 3]; if (!this.fine[s]) { sum += L; n++; } const m = Math.floor(sim.uOf(L)); this.pass[g * M + Math.min(M - 1, m)] += 1; }
      for (let i = M - 2; i >= 0; i--) this.pass[g * M + i] += this.pass[g * M + i + 1];
      sim.mean[g] = n ? sum / n : sim.liveLen[g]; sim.setLive(g);
    };
    if (only) for (const g of only) one(g); else for (let g = 0; g < G; g++) one(g);
  }
  // While nothing moves (one cut looks at thousands of hairs) what belongs to a guide is worked out once: hold(true) before, hold(false) after.
  hold(on) { this.held = on; if (on) { const { G, M } = this.sim; this.gSeg ??= new Float64Array(G * M); this.gAt ??= new Uint32Array(G); this.gNow = (this.gNow || 0) + 1; } }
  lengths(g) {                                            // length of every piece of guide g as it hangs now
    const { p, M } = this.sim, o = g * M, W = this.gSeg; for (let i = 1, j = o * 3 + 3; i < M; i++, j += 3) W[o + i] = Math.sqrt((p[j] - p[j - 3]) ** 2 + (p[j + 1] - p[j - 2]) ** 2 + (p[j + 2] - p[j - 1]) ** 2); this.gAt[g] = this.gNow;
  }
  // Which guides hair s hangs between and how much it follows each of them, as in WEIGHTS_FS.
  mix(s) {
    const e = this.e, k = s * 4, p = this.sim.p, M3 = this.sim.M * 3, s0 = this.s0, s1 = this.s1, A = s0[k] * M3, B = s0[k + 1] * M3, C = s0[k + 2] * M3; e.s = s; e.cut = s0[k + 3]; e.id[0] = s0[k]; e.id[1] = s0[k + 1]; e.id[2] = s0[k + 2];
    const ax = p[A], ay = p[A + 1], az = p[A + 2], x4 = p[A + 12] - ax, y4 = p[A + 13] - ay, z4 = p[A + 14] - az, x10 = p[A + 30] - ax, y10 = p[A + 31] - ay, z10 = p[A + 32] - az, x16 = p[A + 48] - ax, y16 = p[A + 49] - ay, z16 = p[A + 50] - az;
    let ox = p[B], oy = p[B + 1], oz = p[B + 2], u = p[B + 12] - ox - x4, v = p[B + 13] - oy - y4, w = p[B + 14] - oz - z4, x = p[B + 30] - ox - x10, y = p[B + 31] - oy - y10, z = p[B + 32] - oz - z10, h = p[B + 48] - ox - x16, i = p[B + 49] - oy - y16, j = p[B + 50] - oz - z16; const pb = Math.exp(-(u * u + v * v + w * w) / 2.6e-4 - (x * x + y * y + z * z) / 2.0e-3 - (h * h + i * i + j * j) / 3.6e-3);
    ox = p[C]; oy = p[C + 1]; oz = p[C + 2]; u = p[C + 12] - ox - x4; v = p[C + 13] - oy - y4; w = p[C + 14] - oz - z4; x = p[C + 30] - ox - x10; y = p[C + 31] - oy - y10; z = p[C + 32] - oz - z10; h = p[C + 48] - ox - x16; i = p[C + 49] - oy - y16; j = p[C + 50] - oz - z16; const pc = Math.exp(-(u * u + v * v + w * w) / 2.6e-4 - (x * x + y * y + z * z) / 2.0e-3 - (h * h + i * i + j * j) / 3.6e-3);
    for (let n = 0; n < 2; n++) { const o = n ? e.c : e.w, a = s1[k + n * 2], b = s1[k + n * 2 + 1], x = a + 1e-6, y = b * pb, z = Math.max(0, 1 - a - b) * pc, l = 1 / (x + y + z); o[0] = x * l; o[1] = y * l; o[2] = z * l; }
    const T = this.type, L = this.sim.L, tie = T.tie ?? 0.05; if (this.tabL !== L || this.tabT !== tie) { this.tabL = L; this.tabT = tie; this.sTie = Float64Array.from(AF, f => smooth(0.004, tie, L * f)); this.sCl = Float64Array.from(AF, f => smooth(0, 0.16, L * f)); }
  }
  // The blended line it lies along, guide points i0 to i1, in this.Q; and how much each guide counts there, in this.W3.
  blend(i0, i1) {
    const e = this.e, { p, M, texA: tA } = this.sim, w = e.w, c = e.c, w0 = w[0], w1 = w[1], w2 = w[2], c0 = c[0], c1 = c[1], c2 = c[2], sTie = this.sTie, sCl = this.sCl, cl0 = this.type.clump * (0.45 + 0.55 * this.s3[e.s * 4 + 1]), Q = this.Q, W3 = this.W3 ??= new Float64Array(M * 3), A = e.id[0] * M * 3, B = e.id[1] * M * 3, C = e.id[2] * M * 3, tl = e.id[0] * M * 4 + 3, lay = (this.type.lie ?? 0) / 63;
    for (let i = i0, j = i0 * 3; i <= i1; i++, j += 3) {
      const lk = tA[tl + i * 4] * sTie[i], o = 1 - lk, li = lay * Math.floor(tA[tl + i * 4 - 1]), c9 = cl0 * sCl[i], cl = (c9 + (0.93 - c9) * li) * o, q = 1 - cl, wa = (w0 * q + c0 * cl) * o + lk, wb = (w1 * q + c1 * cl) * o, wc = (w2 * q + c2 * cl) * o, a = A + j, b = B + j, d = C + j; W3[j] = wa; W3[j + 1] = wb; W3[j + 2] = wc;
      Q[j] = p[a] * wa + p[b] * wb + p[d] * wc; Q[j + 1] = p[a + 1] * wa + p[b + 1] * wb + p[d + 1] * wc; Q[j + 2] = p[a + 2] * wa + p[b + 2] * wb + p[d + 2] * wc;
    }
  }
  // Same as WEIGHTS_FS.
  prep(s) {
    if (!this.held) this.hold(true), this.held = false; this.mix(s); const M = this.sim.M, e = this.e, gA = e.id[0], gB = e.id[1], gC = e.id[2]; this.blend(0, M - 1);
    { // same length correction as WEIGHTS_FS. The middle of a piece is the middle between its two points (the 1/16 of a sharp and the 1/48 of a round curve cancel out), so only bends are left to add.
      const Q = this.Q, W3 = this.W3, S8 = this.gSeg, now = this.gNow, gAt = this.gAt; if (gAt[gA] !== now) this.lengths(gA); if (gAt[gB] !== now) this.lengths(gB); if (gAt[gC] !== now) this.lengths(gC);
      const r = ROUND / 6, sA = gA * M + 1, sB = gB * M + 1, sC = gC * M + 1; let want = 0, have = 0, bx = 0, by = 0, bz = 0, dx = (Q[3] - Q[0]), dy = (Q[4] - Q[1]), dz = (Q[5] - Q[2]);   // b: bend at the start of this piece (none at the root), d: from start to end
      for (let i = 0, j = 3; i < M - 1; i++, j += 3) {
        let nx = 0, ny = 0, nz = 0, gx = 0, gy = 0, gz = 0; if (i < M - 2) { nx = Q[j + 3] - Q[j]; ny = Q[j + 4] - Q[j + 1]; nz = Q[j + 5] - Q[j + 2]; gx = nx - dx; gy = ny - dy; gz = nz - dz; }
        let x = dx / 2 - r * bx, y = dy / 2 - r * by, z = dz / 2 - r * bz; have += Math.sqrt(x * x + y * y + z * z); x = dx / 2 + r * gx; y = dy / 2 + r * gy; z = dz / 2 + r * gz; have += Math.sqrt(x * x + y * y + z * z); dx = nx; dy = ny; dz = nz; bx = gx; by = gy; bz = gz;
        want += W3[j] * S8[sA + i] + W3[j + 1] * S8[sB + i] + W3[j + 2] * S8[sC + i]; if (i === 5 || i === 11 || i === 16 || i === 22) e.k[i === 5 ? 0 : i === 11 ? 1 : i === 16 ? 2 : 3] = clamp(want / (have + 1e-9), 0.8, 1.1);
      }
    }
    this.frame();
  }
  // Where its own root stands beside the blend of the three roots, in the frame of the line at the scalp.
  frame() {
    const { p, n1, M } = this.sim, e = this.e, k = e.s * 4, s2 = this.s2, A = e.id[0] * M * 3, B = e.id[1] * M * 3, C = e.id[2] * M * 3, w0 = e.w[0], w1 = e.w[1], w2 = e.w[2];
    const D0 = s2[k] - (p[A] * w0 + p[B] * w1 + p[C] * w2), D1 = s2[k + 1] - (p[A + 1] * w0 + p[B + 1] * w1 + p[C + 1] * w2), D2 = s2[k + 2] - (p[A + 2] * w0 + p[B + 2] * w1 + p[C + 2] * w2);
    let T0 = (p[A + 3] - p[A]) * w0 + (p[B + 3] - p[B]) * w1 + (p[C + 3] - p[C]) * w2, T1 = (p[A + 4] - p[A + 1]) * w0 + (p[B + 4] - p[B + 1]) * w1 + (p[C + 4] - p[C + 1]) * w2, T2 = (p[A + 5] - p[A + 2]) * w0 + (p[B + 5] - p[B + 2]) * w1 + (p[C + 5] - p[C + 2]) * w2;
    const N0 = n1[A] * w0 + n1[B] * w1 + n1[C] * w2, N1 = n1[A + 1] * w0 + n1[B + 1] * w1 + n1[C + 1] * w2, N2 = n1[A + 2] * w0 + n1[B + 2] * w1 + n1[C + 2] * w2;
    let l = 1 / Math.sqrt(T0 * T0 + T1 * T1 + T2 * T2); T0 *= l; T1 *= l; T2 *= l; const q = T0 * N0 + T1 * N1 + T2 * N2;
    let x = N0 - q * T0, y = N1 - q * T1, z = N2 - q * T2; l = 1 / Math.sqrt(x * x + y * y + z * z); x *= l; y *= l; z *= l;
    e.d[0] = D0 * T0 + D1 * T1 + D2 * T2; e.d[1] = D0 * x + D1 * y + D2 * z;
    e.d[2] = D0 * (T1 * z - T2 * y) + D1 * (T2 * x - T0 * z) + D2 * (T0 * y - T1 * x);
    const r0 = this.s3[k]; if (e.r0 !== r0) { e.r0 = r0; e.c1 = Math.cos(r0); e.s1 = Math.sin(r0); e.c2 = Math.cos(r0 * 2); e.s2 = Math.sin(r0 * 2); }
  }
  // Same as evalStrand(): position of the prepared strand at distance a from its root, written to this.o.
  at(a) {
    const e = this.e, sim = this.sim, { M, p, texN, texA, phi } = sim, T_ = this.type, k4 = e.s * 4, s3 = this.s3, r0 = s3[k4], r1 = s3[k4 + 1], r2 = s3[k4 + 2], r3 = s3[k4 + 3], o = this.o;
    const Kk = e.k, fa = a / sim.L, kl = fa < 0.163 ? Kk[0] : fa < 0.4155 ? Kk[0] + (Kk[1] - Kk[0]) * (fa - 0.163) / 0.2525 : fa < 0.665 ? Kk[1] + (Kk[2] - Kk[1]) * (fa - 0.4155) / 0.2495 : Kk[2] + (Kk[3] - Kk[2]) * Math.min(1, (fa - 0.665) / 0.335), x = (M - 1) * Math.pow(clamp(fa * kl, 0, 1), IPW), i = Math.min(Math.floor(x), M - 2), f = x - i, ia = (e.id[0] * M + i) * 4, g = 1 - f;
    const wet = texA[ia] * g + texA[ia + 4] * f, y0 = texA[ia + 1], y1 = texA[ia + 5], oil = (y0 - Math.floor(y0)) * g + (y1 - Math.floor(y1)) * f, z0 = texA[ia + 2], z1 = texA[ia + 6], l0 = Math.floor(z0), l1 = Math.floor(z1), li = (T_.lie ?? 0) * (l0 * g + l1 * f) / 63, tgl = (z0 - l0) * g + (z1 - l1) * f, lock = texA[ia + 3] * g + texA[ia + 7] * f;
    const tt = clamp(a / Math.max(e.cut, 1e-4), 0, 1), lk = lock * smooth(0.004, this.type.tie ?? 0.05, a), c9 = T_.clump * smooth(0, 0.16, a) * (0.45 + 0.55 * r1), cl = (c9 + (0.93 - c9) * li) * (1 - lk);
    const f2 = f * f, f3 = f2 * f, h1 = 1 - ROUND, q1 = ROUND / 6, q2 = ROUND / 2;                    // lineW() and lineD()
    const wa = h1 * (-0.5 * f + f2 - 0.5 * f3) + q1 * g * g * g, wb = h1 * (1 - 2.5 * f2 + 1.5 * f3) + q1 * (3 * f3 - 6 * f2 + 4), wc = h1 * (0.5 * f + 2 * f2 - 1.5 * f3) + q1 * (1 + 3 * (f + f2 - f3)), wd = h1 * 0.5 * (f3 - f2) + q1 * f3;
    const ea = h1 * 0.5 * (-1 + 4 * f - 3 * f2) - q2 * g * g, eb = h1 * 0.5 * (-10 * f + 9 * f2) + q2 * (3 * f2 - 4 * f), ec = h1 * 0.5 * (1 + 8 * f - 9 * f2) + q2 * (1 + 2 * f - 3 * f2), ed = h1 * 0.5 * (3 * f2 - 2 * f) + q2 * f2;
    let P0 = 0, P1 = 0, P2 = 0, D0 = 0, D1 = 0, D2 = 0, N0 = 0, N1 = 0, N2 = 0, R = 0, ph = 0;
    for (let k = 0; k < 3; k++) {
      let W = (e.w[k] * (1 - cl) + e.c[k] * cl) * (1 - lk); if (k === 0) W += lk; if (W < 1e-9) continue;
      const q = (e.id[k] * M + i) * 3, h = (e.id[k] * M + i) * 4;
      const in0 = i > 0, in1 = i < M - 2; let b = p[q], cc = p[q + 3], aa = in0 ? p[q - 3] : 2 * b - cc, d = in1 ? p[q + 6] : 2 * cc - b; P0 += W * (aa * wa + b * wb + cc * wc + d * wd); D0 += W * (aa * ea + b * eb + cc * ec + d * ed);
      b = p[q + 1]; cc = p[q + 4]; aa = in0 ? p[q - 2] : 2 * b - cc; d = in1 ? p[q + 7] : 2 * cc - b; P1 += W * (aa * wa + b * wb + cc * wc + d * wd); D1 += W * (aa * ea + b * eb + cc * ec + d * ed);
      b = p[q + 2]; cc = p[q + 5]; aa = in0 ? p[q - 1] : 2 * b - cc; d = in1 ? p[q + 8] : 2 * cc - b; P2 += W * (aa * wa + b * wb + cc * wc + d * wd); D2 += W * (aa * ea + b * eb + cc * ec + d * ed);
      N0 += W * (texN[h] * g + texN[h + 4] * f); N1 += W * (texN[h + 1] * g + texN[h + 5] * f); N2 += W * (texN[h + 2] * g + texN[h + 6] * f); R += W * (texN[h + 3] * g + texN[h + 7] * f);
      ph += W * (phi[e.id[k] * M + i] * g + phi[e.id[k] * M + i + 1] * f);
    }
    { const q = e.id[0] * M + i; ph += (phi[q] * g + phi[q + 1] * f - ph) * smooth(0.4, 0.8, lk); }   // a ringlet turns as one: neighbours that turn the other way have no say in it
    let l = 1 / Math.sqrt(D0 * D0 + D1 * D1 + D2 * D2); D0 *= l; D1 *= l; D2 *= l; const dn = D0 * N0 + D1 * N1 + D2 * N2; N0 -= dn * D0; N1 -= dn * D1; N2 -= dn * D2;
    l = 1 / Math.sqrt(N0 * N0 + N1 * N1 + N2 * N2); N0 *= l; N1 *= l; N2 *= l;
    const B0 = D1 * N2 - D2 * N1, B1 = D2 * N0 - D0 * N2, B2 = D0 * N1 - D1 * N0;
    let u = e.d[1] * (1 - lk), v = e.d[2] * (1 - lk); const lr = T_.lockR * lk * Math.sqrt(r2) * (1 - 0.55 * tt) * (1 - 0.6 * wet); u += lr * e.c1; v += lr * e.s1;
    const sw = (T_.sway ?? 0) * lk * smooth(0.02, 0.14, a) * (1 - 0.5 * wet); if (sw) { u += sw * Math.sin(ph * 0.27); v += sw * Math.cos(ph * 0.19 + 1); }
    const co = T_.coh + (1 - T_.coh) * 0.8 * wet; ph += (T_.rib ?? 0) * lk * (r1 - 0.5) * (1 - 0.6 * wet) + (r0 - 3.14159265) * (1 - co) - (1 - co) * a * 12 * r1;
    const rr = R * (1 - 0.3 * (1 - co) * r1) * smooth(0, T_.ramp, a); if (rr) { u += rr * Math.cos(ph); v += rr * T_.flat * Math.sin(ph); }
    const am = T_.frizz * this.frizzK * (0.3 + 1.7 * r2 * r2) * (1 - 0.9 * wet) * (1 - 0.75 * oil) * smooth(0, 0.05, a) * (0.5 + 0.5 * tt) + tgl * smooth(0, 0.04, a);
    u += am * (Math.sin(a * (22 + 26 * r1) + r0) + 0.35 * Math.sin(a * 71 + r0 * 5)); v += am * (Math.cos(a * (48 - 22 * r2) + r0 * 3) + 0.35 * Math.sin(a * 83 + r0 * 7));
    const fl = 0.016 * (1 - Math.exp(-r3 * a * 8)) * (1 - 0.85 * wet) * (1 - 0.7 * oil); u += fl * e.c2; v += fl * e.s2;
    if (li > 0) { const q = ((e.id[0] * 7 + e.id[1] * 13 + e.id[2] * 29) % 97) / 97, m = li * (1 - lk); u += m * (0.0024 * Math.sin(a * 33 + q * 44) + 0.0004 * Math.sin(a * 61 + r0)); v += m * (0.0043 * Math.sin(a * 28 + q * 80 + 1) + 0.0004 * Math.sin(a * 53 + r0 * 3)); }   // lieWay()
    const away = Math.sqrt(u * u + v * v); if (away > 0.03) { u *= 0.03 / away; v *= 0.03 / away; }
    o[0] = P0 + D0 * e.d[0] + N0 * u + B0 * v; o[1] = P1 + D1 * e.d[0] + N1 * u + B1 * v; o[2] = P2 + D2 * e.d[0] + N2 * u + B2 * v; return this.shell ? this.shell.push(o, a, r2) : o;
  }
  sampleA(j) { const t = this.type; if (this.tabP !== t.P || this.tabW !== t.pow) { this.tabP = t.P; this.tabW = t.pow; this.sA = Float64Array.from({ length: t.P }, (_, i) => Math.pow(i / (t.P - 1), t.pow)); } return this.e.cut * this.sA[j]; }
}
