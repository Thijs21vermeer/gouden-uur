/*
 * Beards of real hairs. Every hair stands on a triangle of the face (three corners and their shares, as the finer mesh of deform.js does), and the way it grows is kept as a mix of the edges
 * of that triangle: so it talks, smiles and winces along without any work on the processor. Where a beard grows is drawn on the flat picture of the face, which is the same for every head,
 * and measured in millimetres on his own face: another face shape needs nothing here.
 *
 *   new Baard({ renderer, skin, deform, mesh, headMatrix, beard })      his beard in the chair      Baard.loop({ sys, geometry, matrix, morphs, beard })      the thin one of who walks about
 *   beard (clients/<id>.js): stijl 'vol' | 'sik', wang, kin, snor, bakkebaard: length in mm; dik: width of a hair in mm; dicht: hairs on a square centimetre; krul: mm; sta: how far it stands up (rad)
 *                            nek 'strak' | 'los'; kleur, licht, grijs: linear colours; lichtdeel, grijswang, grijskin: how many; schaduw: what it does to the colour of the skin under it, grond: a dense dark beard: the colour in its depth, and how much of that;
 *                            glad: how much of the stubble that is drawn in the picture of his skin goes, kaal: the linear colour of his bare skin (his neck), which comes back there
 *
 * Light: the skin already works out, in its own flat picture, how much light falls on every spot and whether the lamp reaches it (skin.js, tNarrow). The hairs take it from there.
 */
import * as THREE from 'three';
import { AANRAAK } from '../tel/telefoon.js';
import { makeRng, smooth, noise3 } from '../hair/math.js';
import { SHADE } from '../hair/shaders.js';

const LEEG = { wang: 7, kin: 8, snor: 7, bakkebaard: 5, dik: 0.11, dicht: 70, krul: 0, sta: 0.8, nek: 'strak', stijl: 'vol', kleur: [.03, .02, .014], licht: [.10, .055, .03], lichtdeel: .06, grijs: [.55, .53, .50], grijswang: 0, grijskin: 0, schaduw: [.42, .37, .34], grond: [.02, .016, .014, 0], kaal: [.5, .3, .2], glad: 0 };

// ---------- where it grows: outlines on the flat picture, half a face (u from the middle), with behind each point how many mm it takes there to get dense ----------
const VOL = [[.5, .43, 2, 1], [.625, .418, 3], [.66, .404, 6], [.70, .389, 8], [.735, .366, 8], [.762, .338, 8], [.786, .306, 7], [.808, .268, 6], [.826, .230, 7], [.838, .195, 15], [.848, .163, 21], [.912, .163, 21], [.914, .30, 3], [.916, .38, 3], [.912, .44, 3], [.898, .49, 3], [.872, .535, 2], [.83, .572, 1.5], [.78, .597, 1.2], [.72, .613, 1.2], [.64, .624, 1.2], [.56, .630, 1.2], [.5, .632, 1.2]];
// a few days old, nobody drew a line on the neck: it runs out over the throat
const LOS = [...VOL.slice(0, VOL.findIndex(p => p[0] === .912 && p[1] === .44) + 1), [.906, .50, 7], [.888, .555, 10], [.855, .598, 13], [.80, .622, 14], [.72, .638, 15], [.62, .646, 15], [.5, .650, 15]];
const SIK = [[.5, .43, 2, 1], [.622, .415, 2], [.642, .408, 2.2], [.652, .432, 2.4], [.648, .470, 2.6], [.636, .512, 2.8], [.615, .550, 3], [.585, .578, 3], [.545, .594, 3], [.5, .599, 3]];
const SNOR = [[.5, .3335, 1.2], [.53, .3315, 1.2], [.56, .3355, 1.4], [.59, .3475, 2], [.615, .359, 2.4], [.634, .378, 2.6], [.648, .402, 2.6], [.652, .43, 2.6], [.625, .445, 3], [.5, .445, 3, 1]];
const LIP = [.5, .3616, .5117, .3612, .5233, .3601, .535, .3613, .5467, .3648, .5583, .3684, .57, .3718, .5817, .3768, .5933, .3858, .603, .3945, .6105, .408, .6135, .4235, .6105, .441, .603, .456, .5933, .4662, .5817, .474, .57, .4796, .5583, .4832, .5467, .4855, .535, .4867, .5233, .4872, .5117, .4876, .5, .488];
const KAAK = [.5, .566, .56, .562, .6, .556, .643, .552, .69, .543, .74, .525, .787, .505, .835, .475, .87, .44, .895, .4, .93, .33];
const lijn = (L, x) => { for (let i = 2; i < L.length; i += 2) if (x <= L[i]) return L[i - 1] + (L[i + 1] - L[i - 1]) * (x - L[i - 2]) / (L[i] - L[i - 2]); return L.at(-1); };
const binnen = (P, x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) r = !r; return r; };

/** What the beard is at every corner of the face mesh: d (mm inside its outline, less than 0 outside), s (mm it takes to get dense), l (mm to the lips), m (part of the moustache). */
function velden({ pos, uv, index, count }, b) {
  const kan = i => { const v = uv[i * 2 + 1], h = Math.abs(uv[i * 2] - .5); return v > .15 && v < .70 && h < .45; }, tri = []; for (let t = 0; t < index.length; t += 3) if (kan(index[t]) && kan(index[t + 1]) && kan(index[t + 2])) tri.push(t);
  // the outlines as points of his own face
  const G = 40, vak = Array.from({ length: G * G }, () => []), g = x => Math.min(G - 1, Math.max(0, x * G | 0)); for (const t of tri) { let a = 9, c = 9, A = -9, C = -9; for (let k = 0; k < 3; k++) { const i = index[t + k] * 2; a = Math.min(a, uv[i]); A = Math.max(A, uv[i]); c = Math.min(c, uv[i + 1]); C = Math.max(C, uv[i + 1]); } for (let y = g(c); y <= g(C); y++) for (let x = g(a); x <= g(A); x++) vak[y * G + x].push(t); }
  const punt = (u, v) => { for (const t of vak[g(v) * G + g(u)]) { const [a, c, e] = [index[t], index[t + 1], index[t + 2]], x0 = uv[a * 2], y0 = uv[a * 2 + 1], x1 = uv[c * 2] - x0, y1 = uv[c * 2 + 1] - y0, x2 = uv[e * 2] - x0, y2 = uv[e * 2 + 1] - y0, D = x1 * y2 - x2 * y1; if (Math.abs(D) < 1e-14) continue; const p = ((u - x0) * y2 - (v - y0) * x2) / D, q = ((v - y0) * x1 - (u - x0) * y1) / D; if (p < -1e-4 || q < -1e-4 || p + q > 1.0001) continue; return [0, 1, 2].map(k => pos[a * 3 + k] * (1 - p - q) + pos[c * 3 + k] * p + pos[e * 3 + k] * q); } return null; };
  const rand = (P, dicht = true) => [1, -1].map(s => { const o = []; for (let i = 0; i < P.length; i++) { if (P[i][3] || (!dicht && i === P.length - 1)) { o.push(null); continue; } const a = P[i], c = P[(i + 1) % P.length]; if (a[0] === .5 && c[0] === .5) { o.push(null); continue; } const n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / .012)); for (let k = 0; k <= n; k++) { const f = k / n, q = punt(.5 + s * (a[0] + (c[0] - a[0]) * f - .5), a[1] + (c[1] - a[1]) * f); if (q) o.push([...q, a[2] + (c[2] - a[2]) * f]); } } return o; });
  const naast = (R, x, y, z) => { let best = 1e9, s = 2; for (let i = 1; i < R.length; i++) { const a = R[i - 1], c = R[i]; if (!a || !c) continue; const ex = c[0] - a[0], ey = c[1] - a[1], ez = c[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], f = Math.min(1, Math.max(0, (px * ex + py * ey + pz * ez) / (ex * ex + ey * ey + ez * ez + 1e-12))), d = (px - ex * f) ** 2 + (py - ey * f) ** 2 + (pz - ez * f) ** 2; if (d < best) { best = d; s = a[3] + (c[3] - a[3]) * f; } } return [Math.sqrt(best) * 1000, s]; };
  const V = b.stijl === 'sik' ? SIK : b.nek === 'los' ? LOS : VOL, L = []; for (let i = 0; i < LIP.length; i += 2) L.push([LIP[i], LIP[i + 1], 1]);
  const rV = rand(V), rS = rand(SNOR), rL = rand(L, false), d = new Float32Array(count).fill(-99), s = new Float32Array(count).fill(2), l = new Float32Array(count).fill(99), m = new Float32Array(count), in_ = new Uint8Array(count);
  for (const t of tri) for (let k = 0; k < 3; k++) in_[index[t + k]] = 1;
  for (let i = 0; i < count; i++) if (in_[i]) {
    const u = uv[i * 2], v = uv[i * 2 + 1], h = Math.abs(u - .5) + .5, z = u >= .5 ? 0 : 1, x = pos[i * 3], y = pos[i * 3 + 1], q = pos[i * 3 + 2]; let [dv, sv] = naast(rV[z], x, y, q), [ds, ss] = naast(rS[z], x, y, q), [dl] = naast(rL[z], x, y, q);
    if (!binnen(V, h, v)) dv = -dv; if (!binnen(SNOR, h, v)) ds = -ds; if (!b.snor) ds = -99; if (binnen(L, h, v)) dl = -dl; m[i] = ds > dv - 2 ? smooth(-1, 1.5, ds) * smooth(.46, .42, v) : smooth(-1, 1.5, ds) * smooth(.44, .40, v) * smooth(.66, .63, h);
    if (ds > dv) { dv = ds; sv = ss; } l[i] = dl; const vrij = dl - (v < .4235 ? 1 : 2.2); if (vrij < dv) { dv = vrij; sv = 1; } d[i] = dv; s[i] = sv;
  }
  return { d, s, l, m, tri };
}

/** The hairs: which triangle, where on it, which way and how long. `n`: how many at most. */
function groei(M, F, b, n, seed) {
  const { pos, nor, uv, index } = M, { d, s, l, m, tri } = F, rnd = makeRng(seed), cum = []; let area = 0;
  for (const t of tri) { const a = index[t] * 3, c = index[t + 1] * 3, e = index[t + 2] * 3; if (Math.max(d[index[t]], d[index[t + 1]], d[index[t + 2]]) > -4.5) { const ux = pos[c] - pos[a], uy = pos[c + 1] - pos[a + 1], uz = pos[c + 2] - pos[a + 2], vx = pos[e] - pos[a], vy = pos[e + 1] - pos[a + 1], vz = pos[e + 2] - pos[a + 2]; area += .5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx); } cum.push(area); }
  const TOP = 1.5, all = Math.round(area * 1e4 * b.dicht * TOP), uit = { t: new Uint16Array(all * 4), s: new Uint16Array(all * 4), g: new Int16Array(all * 2), k: new Uint8Array(all * 4), p: new Float32Array(all * 3), n: new Float32Array(all * 3), r: new Float32Array(all * 3) }; let N = 0, j = 0; const D = [0, 0, 0];
  for (let i = 0; i < all; i++) {
    const w = (i + rnd()) / all * area; while (j < cum.length - 1 && cum[j] < w) j++; const t = tri[j], A = index[t], B = index[t + 1], C = index[t + 2]; let q = rnd(), r = rnd(); if (q + r > 1) { q = 1 - q; r = 1 - r; } const o = 1 - q - r, mix = (a, k, e) => a[A * k + e] * o + a[B * k + e] * q + a[C * k + e] * r;
    const din = mix(d, 1, 0), lip = mix(l, 1, 0); if (din < -4.2 || lip < .7) continue; const x = mix(pos, 3, 0), y = mix(pos, 3, 1), z = mix(pos, 3, 2), u = mix(uv, 2, 0), v = mix(uv, 2, 1), h = Math.abs(u - .5) + .5, zij = u >= .5 ? 1 : -1, soft = mix(s, 1, 0), snor = Math.min(1, mix(m, 1, 0)), kaak = lijn(KAAK, h), onder = smooth(kaak - .012, kaak + .03, v);
    const kin = smooth(.655, .58, h) * smooth(.475, .52, v), bak = smooth(.37, .23, v) * smooth(.75, .80, h), grof = noise3(x * 210, y * 210, z * 210), los = rnd();
    // the outline is never a line: thinner towards it, a little tufty, and a few hairs that grew on the wrong side of it
    const e = smooth(-.25 * soft, soft * (1 - .6 * snor), din + grof * soft * .55); let kans = e * (.80 + .32 * grof) * (1 + .28 * kin + .70 * snor - .10 * onder - .12 * (1 - kin) * smooth(.60, .40, v)); const dwaal = kans < .03 && los < (soft > 2.4 ? .035 : .012) * smooth(-4.2, 0, din) && !(lip < 2);
    if (h < .58 || h > .505) kans *= 1 - .55 * smooth(.535, .55, h) * smooth(.612, .59, h) * smooth(.522, .505, v) * smooth(.47, .485, v);   // the bare spots beside the tuft under the lip
    if (snor > .3) kans *= 1 - .55 * smooth(.5075, .501, h);   // the groove under the nose
    if (!dwaal && los * TOP > kans * 1.02) continue;
    let len = (b.wang + (b.kin - b.wang) * kin) * (1 - .12 * onder); len += (b.snor - len) * snor; len += (b.bakkebaard - len) * bak; len *= (.42 + .58 * smooth(-.4 * soft, soft * (1.5 - .7 * snor), din)) * (.80 + .36 * rnd()); if (rnd() < .035) len *= 1.28; if (dwaal) len *= 1.15; if (snor > .25 && v < .4235) len = Math.min(len, lip * 1.05 + 1.3 + rnd() * .7);
    // which way it grows: down over the cheek, down and forward on the jaw, forward under it, out from the middle under the nose
    const W = [zij * -.06, -1, .16 + .42 * smooth(.36, .50, v)], K = [zij * -.14, -1, .22], O = [zij * -.10, -.22, 1], T = smooth(.502, .60, h), S = [zij * (.34 + .72 * T), -1 + .30 * T, -.12], H = [zij * .10, -1, .05], hoek = snor * smooth(.612, .640, h); for (let k = 0; k < 3; k++) { let c = W[k] + (K[k] - W[k]) * kin; c += (O[k] - c) * onder; D[k] = c + (S[k] + (H[k] - S[k]) * hoek - c) * snor; }
    let nx = mix(nor, 3, 0), ny = mix(nor, 3, 1), nz = mix(nor, 3, 2), f = 1 / Math.hypot(nx, ny, nz); nx *= f; ny *= f; nz *= f; f = D[0] * nx + D[1] * ny + D[2] * nz; let gx = D[0] - f * nx, gy = D[1] - f * ny, gz = D[2] - f * nz; f = 1 / (Math.hypot(gx, gy, gz) + 1e-6); gx *= f; gy *= f; gz *= f;
    const draai = .55 * noise3(x * 95 + 7, y * 95, z * 95) + (.28 + 1.3 * b.krul) * noise3(x * 300, y * 300, z * 300 + 5) + (rnd() - .5) * (.42 + .3 * b.krul), cs = Math.cos(draai), sn = Math.sin(draai), bx = ny * gz - nz * gy, by = nz * gx - nx * gz, bz = nx * gy - ny * gx; gx = gx * cs + bx * sn; gy = gy * cs + by * sn; gz = gz * cs + bz * sn;
    // the same as a mix of two edges
    const e1 = [0, 1, 2].map(k => pos[B * 3 + k] - pos[A * 3 + k]), e2 = [0, 1, 2].map(k => pos[C * 3 + k] - pos[A * 3 + k]), a11 = e1[0] ** 2 + e1[1] ** 2 + e1[2] ** 2, a22 = e2[0] ** 2 + e2[1] ** 2 + e2[2] ** 2, a12 = e1[0] * e2[0] + e1[1] * e2[1] + e1[2] * e2[2], b1 = gx * e1[0] + gy * e1[1] + gz * e1[2], b2 = gx * e2[0] + gy * e2[1] + gz * e2[2], det = a11 * a22 - a12 * a12; if (det < 1e-18) continue; let ca = (b1 * a22 - b2 * a12) / det, cb = (b2 * a11 - b1 * a12) / det; f = 32000 / Math.max(Math.abs(ca), Math.abs(cb)); ca *= f; cb *= f;
    // its own colour
    const grijs = b.grijswang + (b.grijskin - b.grijswang) * Math.max(kin, .55 * snor * smooth(.56, .60, h)), c = rnd(), wit = c < grijs * (1 + .5 * grof), li = !wit && rnd() < b.lichtdeel, kl = wit ? b.grijs : li ? b.licht : b.kleur, pluk = 1 + .55 * noise3(x * 330 + 3, y * 330, z * 330), st = pluk * (wit ? .78 + .34 * rnd() : .55 + 1.1 * rnd() ** 3 + .30 * rnd());   // tufts of a few millimetres that are a little lighter or darker
    uit.t.set([A, B, C, Math.min(65000, len * 1000)], N * 4); uit.s.set([q * 65535, r * 65535, u * 65535, v * 65535], N * 4); uit.g.set([ca, cb], N * 2); uit.k.set([0, 1, 2].map(k => 255 * Math.min(1, Math.sqrt(kl[k] * st))).concat(rnd() * 255), N * 4); uit.p.set([x, y, z], N * 3); uit.n.set([nx, ny, nz], N * 3); uit.r.set([gx, gy, gz], N * 3); N++;
  }
  // shuffled: any first part of the list covers the whole beard
  const idx = new Uint32Array(N); for (let i = 0; i < N; i++) idx[i] = i; for (let i = N - 1; i > 0; i--) { const q = Math.floor(rnd() * (i + 1)), t = idx[i]; idx[i] = idx[q]; idx[q] = t; } const K = Math.min(N, n), put = (a, k) => { const o = new a.constructor(K * k); for (let i = 0; i < K; i++) for (let e = 0; e < k; e++) o[i * k + e] = a[idx[i] * k + e]; return o; };
  return { n: K, all: N, area: area * 1e4, t: put(uit.t, 4), s: put(uit.s, 4), g: put(uit.g, 2), k: put(uit.k, 4), p: put(uit.p, 3), nor: put(uit.n, 3), r: put(uit.r, 3) };
}

// ---------- the hairs in the picture ----------
const VS = loop => /* glsl */`precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray;
#define PTS @PTS@.
${loop ? 'in vec3 aP, aN, aD, aLach, aKaak; uniform vec2 uMorf;' : 'in vec4 aT; in vec2 aG; uniform sampler2D tShapeP, tShapeN;'}
in vec4 aS, aK; uniform sampler2D tNarrow; uniform sampler2DArray tLayAB, tLayCD, tMak; uniform vec4 uReg, uPeel, uMaskKind, uMakTo[5], uMakAt[5]; uniform vec3 uMaskWet, uMaskDry, uOp; uniform mat4 uRust; uniform vec2 uRes; uniform float uDik, uWijd, uMinPx, uKrul, uSta, uHoog, uZon;
out vec3 vKl; out vec3 vA; flat out float vH; flat out vec2 vZ;
${SHADE}
void main() {
  gl_Position = vec4(2., 2., 2., 1.); vKl = vec3(0.); vA = vec3(0.); vZ = vec2(0.); vH = aK.a; float len = ${loop ? 'aS.x' : 'aT.w * .001'}; if (len < .08) return; vec3 P, N, D;
${loop ? `  P = aP + aLach * uMorf.x + aKaak * uMorf.y; N = aN; D = aD;` : `  ivec3 k = ivec3(aT.xyz + .5); vec3 b = vec3(1. - aS.x - aS.y, aS.xy);
#define SP(t, i) texelFetch(t, ivec2(i % 256, i / 256), 0).xyz
  vec3 p0 = SP(tShapeP, k.x), p1 = SP(tShapeP, k.y), p2 = SP(tShapeP, k.z), n0 = normalize(SP(tShapeN, k.x)), n1 = normalize(SP(tShapeN, k.y)), n2 = normalize(SP(tShapeN, k.z));
  P = p0 * b.x + p1 * b.y + p2 * b.z; N = normalize(n0 * b.x + n1 * b.y + n2 * b.z); D = (p1 - p0) * aG.x + (p2 - p0) * aG.y;
  P -= .7 * (b.x * dot(P - p0, n0) * n0 + b.y * dot(P - p1, n1) * n1 + b.z * dot(P - p2, n2) * n2);   // as round as the finer mesh of the skin`}
  D = normalize(D - N * dot(D, N)); vec3 B = cross(N, D); vec4 w = modelMatrix * vec4(P, 1.); vec3 Nw = normalize(mat3(modelMatrix) * N), V = normalize(cameraPosition - w.xyz); if (dot(Nw, V) < -.42) return; vec4 c0 = projectionMatrix * viewMatrix * w; if (any(greaterThan(abs(c0.xy), vec2(c0.w * 1.15 + .02)))) return;
  vec3 r = fract(vec3(aS.x * 917.3 + aS.y * 311.7 + aK.a * 7.7, aS.y * 633.1 + aK.a * 57.3, aK.a * 113.5 + aS.x * 471.9 + aS.z * 91.)); vec2 q = aS.zw * uReg.xy + uReg.zw; vec4 E = max(textureLod(tNarrow, q, 0.), vec4(0.)); vec3 alb = aK.rgb * aK.rgb;
  // what lies on his skin lies on his beard: water makes it dark and flat, cream, mask and foam stick the hairs together, paint colours the ends
  float nat = 0., vet = 0., dek = 0.;
  if (uOp.x > .5) {
    vec4 l0 = textureLod(tLayAB, vec3(q, 0.), 2.), l1 = textureLod(tLayAB, vec3(q, 1.), 2.), l2 = textureLod(tLayCD, vec3(q, 0.), 2.); vec3 rp = (uRust * vec4(P, 1.)).xyz; float an = atan(rp.x - uPeel.x, rp.z - uPeel.y), hp = rp.y - uPeel.z * an * an, vrij = uPeel.w > 5. ? uPeel.w - 10. - hp : hp - uPeel.w;
    nat = smoothstep(.06, .6, l0.r); vet = l0.g; float mk = smoothstep(.04, .34, l1.g) * step(0., vrij) * uOp.z, cr = smoothstep(.05, .45, l2.g), sch = smoothstep(.08, .5, l1.r) * uOp.z; dek = max(mk, max(cr * .85, sch));
    vec3 laag = mix(vec3(.90, .88, .85), mix(uMaskWet, uMaskDry, smoothstep(.2, 1., uMaskKind.y)), step(max(cr * .85, sch), mk)); alb = mix(alb, laag * (.80 + .3 * r.z), dek * mix(.95, .66, position.y / PTS * r.x)); if (dek > .5 && r.z < .32 * dek) return;
  }
  if (uOp.y > .5) { vec4 A = vec4(0.); float over = 1.; for (int j = 0; j < 4; j++) { int i = j == 0 ? (aS.z > .5 ? 2 : 1) : j == 1 ? 3 : j == 2 ? 0 : 4; vec2 z = aS.zw * uMakTo[i].xy + uMakTo[i].zw, e = min(z, 1. - z); float g = over * smoothstep(0., .05, min(e.x, e.y)); if (g <= 0.) continue; A += g * textureLod(tMak, vec3(z.x, z.y * uMakAt[i].y + uMakAt[i].x, uMakAt[i].z), 1.5); over -= g; } vec3 vf = A.rgb / max(A.a, 1e-3); alb = mix(alb, vf * vf, smoothstep(.30, .95, A.a) * (.03 + .10 * r.x * r.x) * mix(.6, 1., position.y / PTS)); }
  float t = position.y / PTS, op = uSta * (.66 + .68 * r.x) * (1. - .66 * dek) * (1. - .38 * nat), sd = (r.y - .5) * mix(.50, .22, max(dek, nat)), kr = uKrul * (1. - .55 * nat) * (1. - .5 * dek), gr = .55 + 1.1 * r.z; vec3 p[2];
  for (int i = 0; i < 2; i++) { float a = len * (t + (i == 0 ? 0. : .04)), f = a / len, ph = a * (.95 + .35 * r.z) + 5. * sin(aS.z * 410. + 2. * sin(aS.w * 330.)) + 5. * cos(aS.w * 390. + aS.z * 120.) + r.y * 1.7,   // neighbours curl together: small locks
      st = op * (1. - .30 * f * smoothstep(1.5, 7., len)); p[i] = D * (a * cos(st)) + N * (a * sin(st) + .02) + B * (a * sd + sin(a * .62 + r.x * 6.3) * .20 * smoothstep(.5, 4., a)) + (D * .7 * cos(ph) + B * sin(ph) + N * .35 * cos(ph + 1.)) * kr * gr * smoothstep(.2, 2.6, a); }
  vec3 T = normalize(p[1] - p[0]); w = modelMatrix * vec4(P + p[0] * .001, 1.); vec4 v = viewMatrix * w, h = projectionMatrix * v; vec3 Tw = normalize(mat3(modelMatrix) * T); vec4 h2 = projectionMatrix * (v + vec4(mat3(viewMatrix) * Tw * .0006, 0.)); vec2 d = (h2.xy / h2.w - h.xy / h.w) * uRes; float dl = length(d); d = dl > 1e-5 ? d / dl : vec2(0., 1.);
  float br = uDik * uWijd * (.68 + .64 * r.z) * (1. - .42 * t * t) + .05 * dek, px = br * .001 * projectionMatrix[1][1] * .5 * uRes.y / h.w, wp = max(px, uMinPx); h.xy += vec2(-d.y, d.x) * position.x * wp / uRes * h.w; gl_Position = h; vA = vec3(px / wp, position.x, wp);
  // light. The skin knows how much falls here, straight and from all round, and whether the lamp gets through
  V = normalize(cameraPosition - w.xyz); alb = pow(alb, vec3(1. + .30 * nat * (1. - dek))) * (1. - .25 * nat * (1. - dek)); float gl = clamp(.52 + .22 * vet + .45 * nat - .4 * dek, 0., .95), hoog = clamp(dot(p[0], N) / uHoog, 0., 1.), diep = mix(mix(1., .34, smoothstep(1., 5., len)), 1., smoothstep(0., .85, hoog)); diep = mix(diep, 1., .6 * dek);
  vec3 fn = normalize(V - Tw * dot(V, Tw)), Nn = normalize(mix(fn, Nw, .62)), col = vec3(0.), rest = E.rgb; vec3 S1 = normalize(cross(Tw, V)); float zijl = 0.;
  for (int i = 0; i < 3; i++) { if (uLcol[i].r <= 0.) continue; float nl = smoothstep(-.22, .5, dot(Nw, uLdirW[i])), sh = i == 0 ? E.a : i == 1 ? smoothstep(-.05, .35, dot(Nw, uLdirW[i])) : 1.; vec3 L = uLcol[i] * uZon; float vis = sh * nl * diep; if (i == 0) { rest -= L * E.a * max(0., dot(Nw, uLdirW[0])) * .3183 * .9; zijl = dot(S1, uLdirW[0]) * vis; } col += hairLobes(Tw, V, uLdirW[i], Nn, alb, gl, uArea[i] + .03, vis) * L * vis; }
  rest = max(rest, E.rgb * .22); col += sqrt(alb) * mix(alb, sqrt(alb), .25) * rest * diep * 1.05 + rest * tint(alb, gl) * diep * diep * mix(.014, .06, gl); { float dk = 1. - smoothstep(.05, .11, dry_(alb, gl)); col *= mix(vec3(1.), pow(alb / max(alb.r, max(alb.g, alb.b)), vec3(.2)) * 1.02, dk); }
  col = mix(col, alb * E.rgb * mix(.75, 1., hoog), dek * .8); vKl = clamp(col, vec3(0.), vec3(6e4)); vZ = vec2(clamp(zijl, -1., 1.), dek);
}`;
const FS = /* glsl */`precision highp float; precision highp int;
#define gl_FragColor oC
layout(location = 0) out highp vec4 oC; in vec3 vKl; in vec3 vA; flat in float vH; flat in vec2 vZ;
void main() {
  float n = fract(vH * 61.7 + .35 * fract(52.9829189 * fract(dot(gl_FragCoord.xy + vH * 71., vec2(.06711056, .00583715))))), al = clamp((vA.x - n) * 2.2 + .5, 0., 1.), y = clamp(vA.y, -1., 1.), dik = smoothstep(1.2, 3.5, vA.z); if (al < .1) discard;
  oC = vec4(vKl * (1. - mix(.16, .55, dik) * y * y + .45 * dik * y * vZ.x), al);   // close by a hair is round: lit from one side
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const niets = new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1); niets.needsUpdate = true;
/** The lamps of this scene that shine from far away, the strongest first. */
function lampen(scene, U) {
  const L = scene.userData.baardlampen ??= (() => { const l = []; scene.traverse(o => { if (o.isDirectionalLight) l.push(o); }); return l.sort((a, b) => (b.castShadow ? 9 : 0) - (a.castShadow ? 9 : 0) || (a.name === 'key' ? -1 : 1)); })(); const key = L.find(l => l.name === 'key') || L[0], rij = [key, ...L.filter(l => l !== key)];
  for (let i = 0; i < 3; i++) { const l = rij[i], c = U.uLcol.value[i]; if (!l || !l.visible) { c.set(0, 0, 0); continue; } c.set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity); U.uLdirW.value[i].setFromMatrixPosition(l.matrixWorld).sub(T1.setFromMatrixPosition(l.target.matrixWorld)).normalize(); }
}
const T1 = new THREE.Vector3(), T4 = new THREE.Vector4(), MIDDEN = new THREE.Vector3(0, 1.16, .07);

/** What both beards share: the strip each hair is drawn with, its shader and how many of them this camera needs. */
function maak(b, H, loop, skinU, seg) {
  const g = new THREE.InstancedBufferGeometry(), v = [], ix = []; for (let j = 0; j <= seg; j++) { v.push(-1, j, 0, 1, j, 0); if (j < seg) ix.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.instanceCount = H.n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e3);
  const at = (k, a, n, norm = false) => g.setAttribute(k, new THREE.InstancedBufferAttribute(a, n, norm)), v3 = () => [0, 1, 2].map(() => new THREE.Vector3()); at('aK', H.k, 4, true);
  const U = { tNarrow: skinU.tNarrow, uReg: skinU.uReg, uRes: { value: new THREE.Vector2(1, 1) }, uDik: { value: b.dik }, uWijd: { value: 1 }, uMinPx: { value: 1.0 }, uKrul: { value: b.krul }, uSta: { value: b.sta }, uHoog: { value: Math.max(.5, .62 * b.wang * Math.sin(b.sta)) }, uZon: { value: 1 }, uOp: { value: new THREE.Vector3() }, uRust: { value: new THREE.Matrix4() }, uLdirW: { value: v3() }, uLcol: { value: v3() }, uAmb: { value: [...v3(), ...v3()] }, uArea: { value: [.012, .006, .012] }, uSheen: { value: b.krul > .3 ? .8 : 1 }, tLayAB: { value: niets }, tLayCD: { value: niets }, tMak: { value: niets }, uPeel: { value: new THREE.Vector4(0, 0, 0, -1e3) }, uMaskKind: { value: new THREE.Vector4() }, uMaskWet: { value: new THREE.Color() }, uMaskDry: { value: new THREE.Color() }, uMakTo: { value: Array.from({ length: 5 }, () => new THREE.Vector4()) }, uMakAt: { value: Array.from({ length: 5 }, () => new THREE.Vector4()) }, uMorf: { value: new THREE.Vector2() } };
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS(loop).replace('@PTS@', seg), fragmentShader: FS, uniforms: U, side: THREE.DoubleSide, alphaToCoverage: true }), M = new THREE.Mesh(g, m); M.name = 'baard'; M.frustumCulled = false; M.castShadow = M.receiveShadow = false; M.raycast = () => {}; return { M, U, g, at };
}

export class Baard {
  constructor({ renderer, skin, deform, mesh, headMatrix, beard, seed = 7 }) {
    const b = this.b = { ...LEEG, ...beard }, G = mesh.geometry, P = G.attributes.position, N = G.attributes.normal, B = mesh.isSkinnedMesh ? mesh.bindMatrix : new THREE.Matrix4(), nm = new THREE.Matrix3().setFromMatrix4(B), v = new THREE.Vector3(), n = P.count, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); Object.assign(this, { skin, mesh, headMatrix });
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(B).toArray(pos, i * 3); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(nor, i * 3); uv[i * 2] = G.attributes.uv.getX(i); uv[i * 2 + 1] = G.attributes.uv.getY(i); }
    const M = { pos, nor, uv, index: G.index.array.slice(), count: n }, F = velden(M, b), H = this.H = groei(M, F, { ...b, dicht: b.dicht * (AANRAAK ? .72 : 1) }, 26000, seed);
    this.voet(F, uv, n); G.setAttribute('aBaard', new THREE.BufferAttribute(this.laag, 2)); skin.baard = this;
    const lang = Math.max(b.wang, b.kin), { M: X, U, g, at } = maak(b, H, false, skin.U, lang < 3 ? 2 : b.krul > .2 ? (AANRAAK ? 5 : 6) : AANRAAK ? 3 : 4); this.U = U; this.object = X; this.n = H.n; at('aT', H.t, 4); at('aS', H.s, 4, true); at('aG', H.g, 2, true); this.weg = new Map(); Object.assign(U, deform.uniforms);
    X.onBeforeRender = (r, s, cam) => this.zie(r, s, cam); const K = mesh; (K.parent || K).add(X); X.position.copy(K.position); X.quaternion.copy(K.quaternion); X.scale.copy(K.scale); X.renderOrder = 1; X.updateMatrixWorld(true);
  }
  /** What the skin under it has to know, at every corner: how much beard stands there, and where the stubble in the picture of the skin has to go. */
  voet({ d, s, l, m }, uv, n) {
    const b = this.b, L = this.laag = new Float32Array(n * 2), lang = 1 - Math.exp(-b.wang / 2.6); for (let i = 0; i < n; i++) { if (d[i] < -90) continue; const u = uv[i * 2], v = uv[i * 2 + 1], h = Math.abs(u - .5) + .5; L[i * 2] = smooth(.2 * s[i], s[i] * 2 + 2.6, d[i]) * lang * smooth(.4, 2.2, l[i]) * (1 - .22 * Math.min(1, m[i])); L[i * 2 + 1] = smooth(.68, .66, v) * smooth(-1.4, .4, l[i]) * Math.max(smooth(-14, -5, d[i]), smooth(lijn(KAAK, h) - .01, lijn(KAAK, h) + .02, v)); }
  }
  /** The finer mesh of his face gets the same (skin.js, useFine). */
  kleed(g) { const T = g.attributes.aTri?.array, B = g.attributes.aBar?.array, L = this.laag, P = g.attributes.position.array; if (!T) return; if (this.skin.layers) this.plek(this.skin.layers); const o = new Float32Array(T.length / 3 * 2); for (let i = 0; i < o.length / 2; i++) for (let k = 0; k < 3; k++) { const w = B[i * 3 + k], q = T[i * 3 + k] * 2; o[i * 2] += L[q] * w; o[i * 2 + 1] += L[q + 1] * w; }
    for (const { x, y, z, r, R } of this.weg.values()) for (let i = 0; i < o.length / 2; i++) { if (!o[i * 2]) continue; const q = (P[i * 3] - x) ** 2 + (P[i * 3 + 1] - y) ** 2 + (P[i * 3 + 2] - z) ** 2; if (q < R * R) o[i * 2] *= smooth(r * .55, R, Math.sqrt(q)); }
    g.setAttribute('aBaard', new THREE.BufferAttribute(o, 2)); }
  patch(shader) { voetstuk(shader, this.b); }
  /** Paint does not reach the skin through a dense beard: it stays on the ends of the hairs. After makeup.js has put in its part. */
  naMaak(shader) { shader.fragmentShader = shader.fragmentShader.replace('//@NAMAAK', '{ float door = 1.0 - 0.97 * smoothstep( 0.25, 0.62, baardK ); mkCov *= door; mkMatt *= door; mkGloss *= door; mkMetal *= door; mkGlit *= door; mkWet *= door; }'); }
  zie(r, s, cam) {
    const U = this.U, X = this.object, S = this.skin.layers, K = this.skin.makeup, H = this.headMatrix; r.getCurrentViewport(T4); U.uRes.value.set(T4.z, T4.w); lampen(s, U);
    U.uOp.value.set(S && S.tex.some(Boolean) ? 1 : 0, K && this.skin.makeupU?.tMak.value ? 1 : 0, S && S.U.uLays.value > .5 ? 1 : 0); if (S) for (const k of ['tLayAB', 'tLayCD', 'uPeel', 'uMaskKind', 'uMaskWet', 'uMaskDry']) U[k].value = S.U[k].value; if (U.uOp.value.y) { const m = this.skin.makeupU; U.tMak.value = m.tMak.value; U.uMakTo.value = m.uMakTo.value; U.uMakAt.value = m.uMakAt.value; }
    if (U.uOp.value.x) U.uRust.value.copy(H).invert().multiply(X.matrixWorld); if (S) this.plek(S);
    deel(X, U, cam, T1.copy(MIDDEN).applyMatrix4(H), T4.w, this.n, this.b.dik, AANRAAK ? [.42, .40] : [.30, .45]); X.material.uniformsNeedUpdate = true;
  }
  /** Round a spot the hairs step aside: gone where the spot is, and those that would hang over it end before it. What is gone stays away. */
  plek(S) {
    const l = S.bumps.list, W = this.weg; if (l.length === this.geteld) return; this.geteld = l.length; const { t, p, r: G } = this.H; let nieuw = false;
    for (const b of l) {
      const k = [b.at.x, b.at.y, b.at.z].map(x => x.toFixed(4)).join(); if (W.has(k)) continue; const r = Math.max(b.radius * .60, b.head * 1.35), R = r + .0016, ver = R + .011, { x, y, z } = b.at; W.set(k, { x, y, z, r, R }); nieuw = true;
      for (let i = 0; i < this.n; i++) {
        const a = i * 3, dx = x - p[a], dy = y - p[a + 1], dz = z - p[a + 2], q = dx * dx + dy * dy + dz * dz; if (q > ver * ver) continue; const len = t[i * 4 + 3] * 1e-6, los = (i % 7) * .00022, s = Math.min(len, Math.max(0, dx * G[a] + dy * G[a + 1] + dz * G[a + 2])), mis = Math.sqrt(Math.max(0, (dx - G[a] * s) ** 2 + (dy - G[a + 1] * s) ** 2 + (dz - G[a + 2] * s) ** 2)), wortel = Math.sqrt(q);
        if (wortel < r + los) t[i * 4 + 3] = 0; else if (mis < r + los) t[i * 4 + 3] = Math.max(0, Math.min(len, wortel - r - los)) * 1e6; else if (wortel < R) t[i * 4 + 3] *= .45 + .55 * smooth(r, R, wortel);
      }
    }
    if (nieuw && this.object) this.object.geometry.attributes.aT.needsUpdate = true;
  }
  /** Who walks about: the same beard with few hairs, each a little wider, that hangs on the head. `matrix` brings the points of the mesh to the metres of the chair. */
  static loop({ sys, geometry: G, matrix, beard, lach, kaak, seed = 7 }) {
    const b = { ...LEEG, ...beard }, P = G.attributes.position, N = G.attributes.normal, nm = new THREE.Matrix3().setFromMatrix4(matrix), v = new THREE.Vector3(), n = P.count, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), dl = new Float32Array(n * 3), dk = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(matrix).toArray(pos, i * 3); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(nor, i * 3); uv[i * 2] = G.attributes.uv.getX(i); uv[i * 2 + 1] = G.attributes.uv.getY(i); if (lach) v.fromBufferAttribute(lach, i).applyMatrix3(nm).toArray(dl, i * 3); if (kaak) v.fromBufferAttribute(kaak, i).applyMatrix3(nm).toArray(dk, i * 3); }
    const F = velden({ pos, uv, index: G.index.array, count: n }, b), H = groei({ pos, nor, uv, index: G.index.array }, F, { ...b, dicht: Math.min(b.dicht, AANRAAK ? 12 : 22), grijs: b.grijs.map(x => x * .62) }, 6000, seed), z = Object.create(Baard.prototype); Object.assign(z, { b, skin: sys, n: H.n }); z.voet(F, uv, n); G.setAttribute('aBaard', new THREE.BufferAttribute(z.laag, 2)); sys.baard = z;
    const { M: X, U, at } = maak(b, H, true, sys.U, Math.max(b.wang, b.kin) < 3 ? 1 : 2), K = H.n, ml = new Float32Array(K * 3), mk = new Float32Array(K * 3), s = new Float32Array(K * 4); for (let i = 0; i < K; i++) { const q = H.s[i * 4] / 65535, r = H.s[i * 4 + 1] / 65535, w = [1 - q - r, q, r]; for (let e = 0; e < 3; e++) for (let k = 0; k < 3; k++) { const c = H.t[i * 4 + e] * 3 + k; ml[i * 3 + k] += dl[c] * w[e]; mk[i * 3 + k] += dk[c] * w[e]; } s.set([H.t[i * 4 + 3] / 1000, r, H.s[i * 4 + 2] / 65535, H.s[i * 4 + 3] / 65535], i * 4); }
    at('aP', H.p, 3); at('aN', H.nor, 3); at('aD', H.r, 3); at('aLach', ml, 3); at('aKaak', mk, 3); at('aS', s, 4); z.U = U; z.object = X; z.H = null; X.renderOrder = 1;
    X.onBeforeRender = (r, sc, cam) => { r.getCurrentViewport(T4); U.uRes.value.set(T4.z, T4.w); lampen(sc, U); deel(X, U, cam, T1.copy(MIDDEN).applyMatrix4(X.matrixWorld), T4.w, z.n, b.dik * (AANRAAK ? 2.2 : 1.7), [.5, .3]); X.material.uniformsNeedUpdate = true; }; return z;
  }
  dispose() { this.object.removeFromParent(); this.object.geometry.dispose(); this.object.material.dispose(); this.skin.baard = null; }
}
/** Far away a few wide hairs do what thousands of thin ones do close by. */
function deel(X, U, cam, mid, hoog, n, dik, [vol, min]) { const e = cam.matrixWorld.elements, d = Math.hypot(mid.x - e[12], mid.y - e[13], mid.z - e[14]), px = dik * .001 * cam.projectionMatrix.elements[5] * .5 * hoog / Math.max(.05, d - .06), f = Math.min(1, Math.max(min, px / vol)); X.geometry.instanceCount = Math.max(1, Math.round(n * f)); U.uWijd.value = dik / U.uDik.value / f; }

/** The skin under a beard: the drawn stubble of its picture goes, the shade of the hairs comes, and it shines no more. */
function voetstuk(shader, b) {
  shader.uniforms.uBaardS = { value: new THREE.Vector3(...b.schaduw) }; shader.uniforms.uBaardG = { value: new THREE.Vector4(...b.grond) }; shader.uniforms.uBaardK = { value: new THREE.Vector4(...b.kaal, b.glad) }; const put = (k, a, c) => { if (!shader[k].includes(a)) console.warn('baard: no place for ' + a); shader[k] = shader[k].replace(a, () => c); };
  put('vertexShader', 'void main() {', 'attribute vec2 aBaard; varying vec2 vBaard;\nvoid main() {\n\tvBaard = aBaard;'); put('fragmentShader', 'void main() {', `varying vec2 vBaard; uniform vec3 uBaardS; uniform vec4 uBaardK, uBaardG; float baardK = 0.0;
float bh1( vec3 p ) { p = fract( p * vec3( .1031, .1030, .0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }
float bn3( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( mix( bh1( i ), bh1( i + vec3( 1, 0, 0 ) ), f.x ), mix( bh1( i + vec3( 0, 1, 0 ) ), bh1( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( bh1( i + vec3( 0, 0, 1 ) ), bh1( i + vec3( 1, 0, 1 ) ), f.x ), mix( bh1( i + vec3( 0, 1, 1 ) ), bh1( i + 1.0 ), f.x ), f.y ), f.z ); }
void main() {`);
  put('fragmentShader', '//@ALBEDO', `
	#ifdef USE_MAP
	if ( vBaard.y * uBaardK.w > 0.004 ) { vec3 eigen = max( diffuseColor.rgb, vec3( 0.004 ) ), breed = max( textureLod( map, vMapUv, uBroad - 1.2 ).rgb * diffuse, vec3( 0.004 ) ), vaag = breed; breed = mix( breed, uBaardK.rgb, 0.9 * smoothstep( 0.98, 0.84, dot( breed, vec3( 0.3, 0.59, 0.11 ) ) / dot( uBaardK.rgb, vec3( 0.3, 0.59, 0.11 ) ) ) ); skinAlb *= mix( vec3( 1.0 ), breed * pow( clamp( eigen / vaag, 0.4, 1.6 ), vec3( 0.16 ) ) / eigen, vBaard.y * uBaardK.w ); }
	#endif
	if ( vBaard.x > 0.003 ) { baardK = smoothstep( 0.05, 0.85, vBaard.x + 0.34 * ( bn3( vRest * 620.0 ) - 0.5 ) * smoothstep( 0.0, 0.2, vBaard.x ) ); skinAlb = mix( skinAlb * mix( vec3( 1.0 ), uBaardS, baardK ), uBaardG.rgb * ( 0.7 + 0.6 * bn3( vRest * 1900.0 ) ), uBaardG.a * baardK * baardK ); }
	//@ALBEDO
	//@NAMAAK`); put('fragmentShader', '//@COAT', 'material.specularColor *= 1.0 - 0.95 * baardK; material.specularF90 *= 1.0 - 0.95 * baardK;\n\t//@COAT\n\t#ifdef USE_CLEARCOAT\n\t\tmaterial.clearcoat *= 1.0 - 0.8 * uBaardG.a * baardK;\n\t#endif');
}
