/*
 * Brows and lashes as single hairs, for somebody who walks about: as they are when she comes in, and as they were left by the treatments.
 *
 *   fijnUitSpel(S, skin)     the hairs of strands/index.js as one small packed block { v: 1, buf } that can be kept; skin: '#rrggbb', for the pigment of microblading
 *   fijnLint(buf, g, huid)   { brows, lashes } as lezer.js gives them, to be drawn by uiterlijk.js; g: her own strips, huid: her skin: from both it takes how a hair moves with her face
 *
 * A hair is K points in the pose of the file (metres of the chair), its thickness, and its colour as a multiple of the colour that her own hairs have together: so dye shows, and nothing else changes.
 */
import * as THREE from 'three';

const K = 6, MERK = 0x314e4a46, MID = [0, 1.24, 0.08], STAP = 2e5, PER = K * 6 + 2 + 4 + 3, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const WENK = 0, WIMPER = 1, INKT = 2;

export function fijnUitSpel(S, skin = '#e0b090') {
  if (!S?.ok) return null; const uit = [], huid = new THREE.Color(skin).toArray();
  const set = (H, soort, own, k0) => {
    const mean = [0, 0, 0], n0 = Math.max(1, own), m = H.born.length / H.max; let dik = 0; for (let i = 0; i < own; i++) { for (let c = 0; c < 3; c++) mean[c] += H.born[i * m + m - 3 + c] / n0; dik += H.half[i] / n0; }
    for (let i = 0; i < H.n; i++) {
      const zicht = H.alive[i] ? H.seen[i] : 0; if (zicht * H.half[i] < 0.2 * dik) continue; const F = H.frame, f = i * 9, r = i * 3, l = soort === WENK ? H.left[i] : 1, p = [];
      for (let q = 0; q < K; q++) { const a = q / (K - 1) * l * (k0 - 1), j = Math.min(k0 - 2, Math.floor(a)), u = a - j, o = (i * k0 + j) * 4, g = c => H.now[o + c] * (1 - u) + H.now[o + 4 + c] * u, x = g(0), y = g(1), z = g(2); for (let c = 0; c < 3; c++) p.push(H.root[r + c] + F[f + c] * x + F[f + 3 + c] * y + F[f + 6 + c] * z); }
      uit.push([p, H.half[i], [0, 1, 2].map(c => H.col[r + c] / Math.max(1e-4, mean[c])), zicht, H.fat[i], l, soort]);
    } return mean;
  };
  const mean = set(S.brows, WENK, S.main, S.brows.K), o = { t: 0, b: [0, 0, 0], p: [0, 0, 0], n: [0, 0, 1] }, KP = 12;
  for (const s of S._ink?.list || []) { const p = []; for (let q = 0; q < K; q++) { const k = Math.round(q / (K - 1) * (KP - 1)); if (!S.patch.land(s.p[k * 2], s.p[k * 2 + 1], o)) { if (!q) break; p.push(...p.slice(-3)); continue; } p.push(...o.p.map((v, c) => v + o.n[c] * 5e-5)); } if (p.length === K * 3) uit.push([p, s.half, [0, 1, 2].map(c => s.tint[c] * huid[c] / 0.6 / Math.max(1e-4, mean[c])), clamp(s.dens * 0.9), 0, 1, INKT]); }
  set(S.lashes, WIMPER, S.lash0, S.lashes.K);
  const buf = new ArrayBuffer(8 + uit.length * PER), D = new DataView(buf); D.setUint32(0, MERK, true); D.setUint32(4, uit.length, true); let at = 8;
  for (const [p, half, kl, zicht, fat, left, soort] of uit) { for (let i = 0; i < K * 3; i++, at += 2) D.setInt16(at, clamp(Math.round((p[i] - MID[i % 3]) * STAP), -32768, 32767), true); D.setUint16(at, clamp(Math.round(half * 1e8), 0, 65535), true); at += 2; for (const v of kl) D.setUint8(at++, Math.round(Math.sqrt(clamp(v / 6)) * 255)); D.setUint8(at++, Math.round(clamp(zicht) * 255)); D.setUint8(at++, Math.round(clamp(fat / 4) * 255)); D.setUint8(at++, Math.round(clamp(left) * 255)); D.setUint8(at++, soort); }
  return { v: 1, buf };
}
/** Is this something this file can read? */
export const kanFijn = b => { b = b?.buf ?? b; return b?.byteLength > 8 && new DataView(b).getUint32(0, true) === MERK; };

export function fijnLint(b, g, huid) {
  const buf = b?.buf ?? b, D = new DataView(buf), n = D.getUint32(4, true), nm = g.brows.morf.length;
  // what moves with her face: the points of her own brows, close together, and round them the skin
  const steun = []; for (let i = 0, P = g.brows.pos; i < P.length; i += 6) steun.push([P[i], P[i + 1], P[i + 2], g.brows.morf, i]);
  if (huid) for (const [x, y, z, i] of huid.punten) steun.push([x, y, z, huid.morf, i]);
  const vak = new Map(), V = 0.004, sl = (x, y) => Math.floor(x / V) * 4096 + Math.floor(y / V); for (const s of steun) { const k = sl(s[0], s[1]); if (!vak.has(k)) vak.set(k, []); vak.get(k).push(s); }
  const mee = (x, y, z, uit) => { uit.fill(0); let w = 0; for (let r = 1; r < 5 && !w; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (const s of vak.get(sl(x + i * V, y + j * V)) || []) { const d = (s[0] - x) ** 2 + (s[1] - y) ** 2 + (s[2] - z) ** 2, q = 1 / (d * d + 1e-13); w += q; for (let m = 0; m < nm; m++) for (let c = 0; c < 3; c++) uit[m * 3 + c] += s[3][m][s[4] + c] * q; } if (w) for (let q = 0; q < uit.length; q++) uit[q] /= w; return uit; };
  // her own lashes, hair by hair: a new one moves as the one that stands next to it
  const eigen = []; if (g.lashes) { const P = g.lashes.pos, ix = g.lashes.ix, next = new Int32Array(P.length / 6).fill(-1), kop = new Uint8Array(P.length / 6).fill(1); for (let i = 0; i < ix.length; i += 6) { next[ix[i] / 2] = ix[i + 2] >> 1; kop[ix[i + 2] >> 1] = 0; } for (let k = 0; k < next.length; k++) if (kop[k] && next[k] >= 0) { const r = [k]; while (next[r.at(-1)] >= 0) r.push(next[r.at(-1)]); let l = 0; for (let i = 1; i < r.length; i++) l += Math.hypot(P[r[i] * 6] - P[r[i - 1] * 6], P[r[i] * 6 + 1] - P[r[i - 1] * 6 + 1], P[r[i] * 6 + 2] - P[r[i - 1] * 6 + 2]); eigen.push({ r, l, x: P[k * 6], y: P[k * 6 + 1], z: P[k * 6 + 2] }); } }
  const tel = [0, 0]; for (let i = 0; i < n; i++) { const s = D.getUint8(8 + (i + 1) * PER - 1); tel[+(s === WIMPER)]++; }
  const maak = (n, stof) => { const F = w => new Float32Array(n * K * 2 * w); return { stof, pos: F(3), langs: F(3), haar: F(2), kleur: F(4), ix: new Uint32Array(n * (K - 1) * 6), morf: g.brows.morf.map(() => F(3)), morfL: g.brows.morf.map(() => F(3)), n: 0 }; }, W = maak(tel[0], g.brows.stof), L = maak(tel[1], (g.lashes || g.brows).stof), d = new Float32Array(nm * 3), p = new Float32Array(K * 3), q = new Float32Array(K * 3);
  const lijn = (A, k, o) => { const a = Math.max(0, k - 1) * 3, b = Math.min(K - 1, k + 1) * 3, x = A[b] - A[a], y = A[b + 1] - A[a + 1], z = A[b + 2] - A[a + 2], l = Math.hypot(x, y, z) || 1; o[0] = x / l; o[1] = y / l; o[2] = z / l; return o; }, a = [0, 0, 0], e = [0, 0, 0];
  for (let i = 0, at = 8; i < n; i++) {
    for (let c = 0; c < K * 3; c++, at += 2) p[c] = D.getInt16(at, true) / STAP + MID[c % 3]; const half = D.getUint16(at, true) / 1e8; at += 2; const kl = [0, 1, 2].map(() => (D.getUint8(at++) / 255) ** 2 * 6), zicht = D.getUint8(at++) / 255, fat = D.getUint8(at++) / 255 * 4, left = D.getUint8(at++) / 255, soort = D.getUint8(at++), O = soort === WIMPER ? L : W, v0 = O.n++ * K * 2;
    let bij = null; if (soort === WIMPER) { let best = 1e9; for (const w of eigen) { const r = (w.x - p[0]) ** 2 + (w.y - p[1]) ** 2 + (w.z - p[2]) ** 2; if (r < best) { best = r; bij = w; } } } else mee(p[0], p[1], p[2], d); let lang = 0; if (bij) for (let k = 1; k < K; k++) lang += Math.hypot(p[k * 3] - p[k * 3 - 3], p[k * 3 + 1] - p[k * 3 - 2], p[k * 3 + 2] - p[k * 3 - 1]);
    for (let k = 0; k < K; k++) {
      const t = k / (K - 1), g1 = t * left, dik = half * (soort === WIMPER ? Math.pow(Math.max(0, 1 - Math.pow(t, 1.8)), 0.9) + fat * (0.35 + 0.65 * sm(1, 0.75, t)) * sm(0, 0.18, t) : soort === INKT ? 0.35 + 0.65 * Math.sin(Math.PI * clamp(t * 0.9 + 0.08)) : (0.86 + 0.14 * sm(0, 0.22, g1)) * Math.pow(Math.max(0, 1 - Math.pow(g1, 2.4)), 0.75) + fat * (1 - t)); lijn(p, k, a);
      for (const s of [0, 1]) { const v = v0 + k * 2 + s; for (let c = 0; c < 3; c++) { O.pos[v * 3 + c] = p[k * 3 + c]; O.langs[v * 3 + c] = a[c]; O.kleur[v * 4 + c] = kl[c]; } O.kleur[v * 4 + 3] = zicht; O.haar[v * 2] = s ? 1 : -1; O.haar[v * 2 + 1] = dik; }
      if (k < K - 1) O.ix.set([v0 + k * 2, v0 + k * 2 + 1, v0 + k * 2 + 3, v0 + k * 2, v0 + k * 2 + 3, v0 + k * 2 + 2], (v0 / 2 / K * (K - 1) + k) * 6);
    }
    for (let m = 0; m < nm; m++) {
      if (!bij) { for (let k = 0; k < K * 2; k++) for (let c = 0; c < 3; c++) O.morf[m][(v0 + k) * 3 + c] = d[m * 3 + c]; continue; }
      const M = g.lashes.morf[m], r = bij.r, r0 = r[0] * 6; let iets = false; for (let k = 0; k < K; k++) { const u = k / (K - 1) * (r.length - 1), j = Math.min(r.length - 2, Math.floor(u)), w = u - j, l = clamp(lang / (bij.l || 1), 0.5, 2.2); for (let c = 0; c < 3; c++) { const z = M[r[j] * 6 + c] * (1 - w) + M[r[j + 1] * 6 + c] * w, x = M[r0 + c] + (z - M[r0 + c]) * l; if (x) iets = true; q[k * 3 + c] = p[k * 3 + c] + x; for (const s of [0, 1]) O.morf[m][(v0 + k * 2 + s) * 3 + c] = x; } }
      if (iets) for (let k = 0; k < K; k++) { lijn(q, k, e); lijn(p, k, a); for (const s of [0, 1]) for (let c = 0; c < 3; c++) O.morfL[m][(v0 + k * 2 + s) * 3 + c] = e[c] - a[c]; }
    }
  }
  return { brows: tel[0] ? W : g.brows, lashes: tel[1] ? L : g.lashes };
}
