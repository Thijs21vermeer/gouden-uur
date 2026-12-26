import { unzip } from '../look/uitpak.js';
import * as THREE from 'three';
import { loadHandFile, shapeHand, normalsOf } from './model.js';
import { AANRAAK } from '../tel/telefoon.js';
import { HandRig, FILE } from './hand.js';
import { fieldUniforms, FIELD, VERT, drawMaps } from './bake.js';
import { HAND_AO, CAPS } from './skin.js';
import { GRIPS, gripOf } from './grips.js';
import { readGlove } from './glovefile.js';

/*
 * The hands of the player: thin aubergine nitrile gloves over the same hand as the client's, with the sleeve of a linen tunic.
 *
 *   const gloves = await createGloves({ renderer, scene });
 *   gloves.show('twee');                                  // see GRIPS: twee, duimen, vinger, pincet, kwast, spatel, rust
 *   gloves.hold(mesh, radius);                            // a tool with its working point in the origin, pointing along +Z; half the thickness where the fingers hold it (metres)
 *   gloves.place(point, normal, squeeze, { right });      // world point on the skin; squeeze 0..1 presses
 *   gloves.update(dt); gloves.hide(); gloves.dispose();
 * Tweezers: the legs lie apart along X; a tool with userData.close = k => ... is asked to close them, 0..1 with the squeeze.
 */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const FLAT = 0.0011;            // how much of the fingertip is pressed flat at squeeze 1, metres
const CUFF = -0.066;            // where the glove ends, metres behind the wrist joint

// ------------------------------------------------------------------ the shape of the glove
// The finished shape is in assets/hands/glove.bin (made from gloveShape() by test/nagels/handschoen.mjs: run that again after a change here). Without that file it is worked out on the spot.
const BIN = new URL('../../assets/hands/glove.bin', import.meta.url).href;
let ready = null;                 // the shape: numbers only, never drawn itself, so it holds no renderer
const kits = new WeakMap();       // per renderer: the folds in the rubber on the card, and how many pairs of gloves use them
/** The same numbers in a shape of its own. A shape that was drawn holds on to its renderer; this one goes with the gloves. */
const own = g => { const o = new THREE.BufferGeometry(); o.setIndex(g.index); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.boundingSphere = g.boundingSphere; return o; };
async function loadShape(onProgress) {
  try { const r = await fetch(BIN); if (r.ok) { const s = readGlove(await unzip(await r.arrayBuffer())); if (s) return s; } } catch (e) { console.warn('glove.bin:', e.message); }
  return gloveShape(await loadHandFile(FILE, onProgress));
}
export function gloveShape(file) {
  // Hands that work: full fingers. Under rubber a nail is only a soft, small shield: it is taken a little smaller than it is.
  const S = shapeHand(file, { man: 0.45 }), g = S.geometry, P = g.attributes.position.array, ix = g.index.array, n = P.length / 3, weld = file.weld;
  // neighbours over the welded points
  const pairs = new Set(), deg = new Uint8Array(n); for (let t = 0; t < ix.length; t += 3) for (let e = 0; e < 3; e++) { const a = weld[ix[t + e]], b = weld[ix[t + (e + 1) % 3]]; if (a !== b) pairs.add(a < b ? a * 131072 + b : b * 131072 + a); }
  const E = new Uint32Array(pairs.size * 2); let k = 0; for (const p of pairs) { const a = Math.floor(p / 131072), b = p % 131072; E[k++] = a; E[k++] = b; deg[a]++; deg[b]++; }
  const sum = new Float32Array(n * 3), smooth = (w, times, f) => { for (let r = 0; r < times; r++) { sum.fill(0); for (let i = 0; i < E.length; i += 2) { const a = E[i] * 3, b = E[i + 1] * 3; for (let c = 0; c < 3; c++) { sum[a + c] += P[b + c]; sum[b + c] += P[a + c]; } } for (let i = 0; i < n; i++) { const d = deg[i]; if (!d || !w[i]) continue; const q = w[i] * f; for (let c = 0; c < 3; c++) P[i * 3 + c] += (sum[i * 3 + c] / d - P[i * 3 + c]) * q; } } };
  const near = new Float32Array(n), all = new Float32Array(n).fill(1), q = V(); const plate = []; for (let f = 1; f <= 5; f++) { S.nails[f].w *= 0.80; S.nails[f].L *= 0.84; }
  for (let i = 0; i < n; i++) { if (weld[i] !== i) continue; q.fromArray(P, i * 3); for (let f = 1; f <= 5; f++) { const N = S.nails[f], d = q.clone().sub(N.o), y = d.dot(N.y), z = d.dot(N.z) + y * y / (2 * N.RL) + N.R, x = d.dot(N.x), xa = Math.atan2(x, z) * N.R, h = Math.hypot(x, z) - N.R; const over = sm(N.L / 2 - 0.004, N.L / 2 - 0.001, y); if (Math.abs(h) > 0.0055 + over * 0.012 || Math.abs(y) > 0.016 || z < -0.006 * over) continue; const out = Math.max((Math.abs(xa) - N.w * 0.56) * (1 - over), -N.L / 2 - y, (y - N.L / 2 - 0.001) * (1 - over)); if (out < 0.005) { near[i] = Math.max(near[i], 1 - sm(0.0025, 0.005, out)); if (Math.max(Math.abs(xa) - N.w * 0.50, -N.L / 2 - y, y - N.L / 2 + 0.0015) < 0) plate.push([i, f]); } } }
  smooth(near, 60, 0.62);
  // the nail under the glove: a shallow, evenly round shield with a soft edge
  for (const [i, f] of plate) { const N = S.nails[f]; q.fromArray(P, i * 3).sub(N.o); const y = q.dot(N.y), z = q.dot(N.z) + y * y / (2 * N.RL) + N.R, x = q.dot(N.x), th = Math.atan2(x, z), h = Math.hypot(x, z) - N.R, r = N.R + Math.max(h, 0.00008), zc = -y * y / (2 * N.RL); q.copy(N.o).addScaledVector(N.x, Math.sin(th) * r).addScaledVector(N.y, y).addScaledVector(N.z, Math.cos(th) * r - N.R + zc); q.toArray(P, i * 3); }
  // the rubber is stretched over it: hollows and edges are bridged, only what stands out stays, and that softly
  const bridge = (w, times, out, in_) => { for (let r = 0; r < times; r++) { const N = r % 15 ? bridge.N : (bridge.N = normalsOf(P, ix, weld)); sum.fill(0); for (let i = 0; i < E.length; i += 2) { const a = E[i] * 3, b = E[i + 1] * 3; for (let c = 0; c < 3; c++) { sum[a + c] += P[b + c]; sum[b + c] += P[a + c]; } } for (let i = 0; i < n; i++) { const d = deg[i]; if (!d || !w[i]) continue; const k = i * 3, x = sum[k] / d - P[k], y = sum[k + 1] / d - P[k + 1], z = sum[k + 2] / d - P[k + 2], q = w[i] * (x * N[k] + y * N[k + 1] + z * N[k + 2] > 0 ? out : in_); P[k] += x * q; P[k + 1] += y * q; P[k + 2] += z * q; } } };
  bridge(near, 90, 0.85, 0.42);
  // behind the nail the rubber runs on smoothly, without a groove round the finger; then the nail itself presses through: broad, flat, with a squared end (most of all on the thumb)
  const root = new Float32Array(n); for (let i = 0; i < n; i++) { if (weld[i] !== i) continue; q.fromArray(P, i * 3); for (let f = 1; f <= 5; f++) { const N = S.nails[f], d = q.clone().sub(N.o), y = d.dot(N.y) + N.L / 2, l = d.addScaledVector(N.y, -d.dot(N.y)).length(); if (l < 0.022) root[i] = Math.max(root[i], sm(-0.010, -0.005, y) * (1 - sm(0.001, 0.004, y)) * (f === 1 ? 1 : 0.6)); } } bridge(root, 60, 0.75, 0.45);
  // the thumb: no waist at both sides of the root of the nail
  { const T = new Float32Array(n), N = S.nails[1]; for (let i = 0; i < n; i++) { if (weld[i] !== i) continue; const d = q.fromArray(P, i * 3).clone().sub(N.o), y = d.dot(N.y) + N.L / 2, l = d.addScaledVector(N.y, -d.dot(N.y)).length(); if (l < 0.022) T[i] = sm(-0.017, -0.009, y) * (1 - sm(0.003, 0.008, y)); } bridge(T, 110, 0.9, 0.12); }
  const flat = [0, 1.06, 1.0, 1.0, 1.0, 1.0], lift = [0, 0.00010, 0.00005, 0.00005, 0.00005, 0.00004], over = new Float32Array(n); for (let i = 0; i < n; i++) { if (weld[i] !== i) continue; q.fromArray(P, i * 3); for (let f = 1; f <= 5; f++) { const N = S.nails[f], d = q.clone().sub(N.o), y = d.dot(N.y), z = d.dot(N.z), x = d.dot(N.x), e = 0.0026; if (z < -0.007 || Math.abs(x) > 0.012) continue; const k = (1 - sm(N.w * 0.5 - e * 0.7, N.w * 0.5 + e * 0.6, Math.abs(x))) * sm(-N.L / 2 - 0.0030, -N.L / 2 + 0.0042, y) * (1 - sm(N.L / 2 - 0.0030, N.L / 2 + 0.0022, y)); over[i] = sm(N.w * 0.5 + 0.005, N.w * 0.5 + 0.001, Math.abs(x)) * sm(-N.L / 2 - 0.006, -N.L / 2 - 0.001, y) * sm(N.L / 2 + 0.006, N.L / 2 + 0.002, y); if (!k) continue; const top = -x * x / (2 * N.R * flat[f]) - y * y / (2 * N.RL) + lift[f]; if (top > z) q.addScaledVector(N.z, (top - z) * k * sm(-0.0034, -0.0012, z - top)).toArray(P, i * 3); break; } }
  // the fingers that are seen most: the rubber runs from the last joint over the nail without a step, and of the nail only a faint shield is left
  { const T = new Float32Array(n), D = V(); for (let i = 0; i < n; i++) { if (weld[i] !== i) continue; q.fromArray(P, i * 3); for (let f = 2; f <= 5; f++) { const N = S.nails[f], y = D.copy(q).sub(N.o).dot(N.y), z = D.dot(N.z), x = D.dot(N.x); if (Math.abs(x) > 0.0105 || z > 0.004 || z < -0.0085 || y < -0.017 || y > 0.012) continue; T[i] = sm(-0.017, -0.011, y) * sm(-0.0085, -0.0045, z); break; } }
    bridge(T, 150, 0.95, 0.06);
    // the back of the last joint is round like the rest of the finger: a line over the top (a smooth curve through the points there), and from it an arch down to both sides
    const at = (i, N) => { D.fromArray(P, i * 3).sub(N.o); return [D.dot(N.x), D.dot(N.y), D.dot(N.z)]; };
    for (let f = 2; f <= 5; f++) { const N = S.nails[f], M = [0, 0, 0, 0, 0], B = [0, 0, 0], half = new Float32Array(26).fill(0.005), list = [];
      for (let i = 0; i < n; i++) { if (weld[i] !== i || Math.abs(P[i * 3] - N.o.x) > 0.03 || Math.abs(P[i * 3 + 2] - N.o.z) > 0.03) continue; const [x, y, z] = at(i, N); if (y < -0.018 || y > 0.008 || Math.abs(x) > 0.0105 || z > 0.005 || z < -0.012) continue; list.push(i); const j = Math.floor((y + 0.018) * 1000); half[j] = Math.max(half[j], Math.abs(x)); if (Math.abs(x) > 0.0013 || z < -0.005 || y > 0.0045) continue; const u = y * 100; for (let c = 0, v = 1; c < 5; c++, v *= u) { M[c] += v; if (c < 3) B[c] += v * z; } }
      const det = m => m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]), A = [M[0], M[1], M[2], M[1], M[2], M[3], M[2], M[3], M[4]], d0 = det(A), C = [0, 1, 2].map(c => det(A.map((v, k) => k % 3 === c ? B[Math.floor(k / 3)] : v)) / d0); for (let r = 0; r < 4; r++) half.set(half.map((v, j) => (half[Math.max(0, j - 1)] + 2 * v + half[Math.min(25, j + 1)]) / 4));
      for (const i of list) { const [x, y, z] = at(i, N), h = half[Math.min(25, Math.floor((y + 0.018) * 1000))], e = Math.abs(x) / h; if (e > 0.97 || z < -0.0065) continue; const u = y * 100, top = C[0] + C[1] * u + C[2] * u * u, w = sm(-0.0165, -0.0115, y) * (1 - sm(0.0030, 0.0070, y)) * (1 - sm(0.70, 0.96, e)) * sm(-0.0065, -0.0040, z);
        const goal = top - 0.0058 * (1 - Math.sqrt(1 - e * e)); if (w) q.fromArray(P, i * 3).addScaledVector(N.z, (goal - z) * w).toArray(P, i * 3); } } }
  // a full, round fingertip: the flesh beside the nail is wider than the nail, and the end is a dome (half an ellipsoid), not the square edge of a nail
  { const D = V(), T = new Float32Array(n); for (let f = 2; f <= 5; f++) { const N = S.nails[f], L = []; for (let i = 0; i < n; i++) { if (weld[i] !== i) continue; const y = D.fromArray(P, i * 3).sub(N.o).dot(N.y), z = D.dot(N.z), x = D.dot(N.x); if (Math.abs(x) > 0.0115 || z > 0.004 || z < -0.018 || y < -0.030 || y > 0.016) continue; const w = sm(-0.030, -0.010, y); L.push([i, x * (1 + 0.16 * w), y, z + (z + 0.0055) * 0.09 * w]); }
      let end = -1; for (const [, , y] of L) end = Math.max(end, y); const y0 = end - 0.0082; let a = 0, up = -1, low = 1; for (const [, x, y, z] of L) if (Math.abs(y - y0) < 0.0012) { a = Math.max(a, Math.abs(x)); up = Math.max(up, z); low = Math.min(low, z); } const mid = up - 0.0060, long = end - y0 + 0.0004;
      for (const v of L) { let [i, x, y, z] = v; const w = sm(-0.0010, 0.0030, y - y0); if (w) { const e = Math.max(0, y - y0) / long, h = z - mid, r = Math.hypot(x / a, e, h / (h > 0 ? up - mid : mid - low)) || 1, k = 1 + (1 / r - 1) * w * 0.92; x *= k; z = mid + h * k; y = y > y0 ? y0 + (y - y0) * k : y; T[i] = 0.5 + 0.5 * w; } T[i] = Math.max(T[i], sm(-0.018, -0.010, y)); q.copy(N.o).addScaledVector(N.x, x).addScaledVector(N.y, y).addScaledVector(N.z, z).toArray(P, i * 3); } }
    smooth(T, 34, 0.5); bridge(T, 12, 0.6, 0.0);
    // and what is left of the nail: a faint shield
    for (let i = 0; i < n; i++) { if (!T[i]) continue; q.fromArray(P, i * 3); for (let f = 2; f <= 5; f++) { const N = S.nails[f]; if (D.copy(q).sub(N.o).lengthSq() > 0.00012 || D.dot(N.z) < -0.004) continue; const x = D.dot(N.x), y = D.dot(N.y), k = (1 - sm(N.w * 0.5 - 0.0014, N.w * 0.5 + 0.0006, Math.abs(x))) * sm(-N.L / 2 - 0.0008, -N.L / 2 + 0.0012, y - x * x * 60) * (1 - sm(N.L / 2 - 0.0050, N.L / 2 - 0.0005, y)); if (k) q.addScaledVector(N.z, 0.00011 * k).toArray(P, i * 3); break; } } }
  smooth(near, 7, 0.5); smooth(over, 16, 0.5); smooth(all, 4, 0.5); bridge(all, 12, 0.6, 0.10);
  for (let i = 0; i < n; i++) if (weld[i] !== i) for (let c = 0; c < 3; c++) P[i * 3 + c] = P[weld[i] * 3 + c];
  let N = normalsOf(P, ix, weld); const kind = new Float32Array(n);
  for (let i = 0; i < n; i++) { const z = P[i * 3 + 2], a = Math.atan2(P[i * 3 + 1], P[i * 3]); let o = 0.00030; if (z < -0.004) { const s = sm(-0.004, CUFF, z); o += s * (0.0013 + 0.0006 * Math.sin(a * 2 + 0.7) + 0.0003 * Math.sin(a * 5 + z * 160)); } if (z < CUFF) { const s = sm(CUFF, CUFF - 0.0012, z); o = o * (1 - s) + s * (0.0004 + 0.0022 * sm(CUFF - 0.001, CUFF - 0.020, z) + 0.0011 * Math.sin(a * 3 + z * 210) * sm(CUFF - 0.006, CUFF - 0.03, z)); kind[i] = s; } for (let c = 0; c < 3; c++) P[i * 3 + c] += N[i * 3 + c] * o; }
  // the sleeve: from the whole open end of the hand (it is cut at a slant) to one even hem 59 cm further on, far outside every picture; the hem is folded in
  const edge = new Map(); for (let t = 0; t < ix.length; t += 3) for (let e = 0; e < 3; e++) { const a = ix[t + e], b = ix[t + (e + 1) % 3], A = weld[a], B = weld[b], key = Math.min(A, B) * 131072 + Math.max(A, B); if (edge.has(key)) edge.delete(key); else edge.set(key, [a, b]); }
  const rim = [...edge.values()].filter(([a, b]) => P[a * 3 + 2] < -0.05 && P[b * 3 + 2] < -0.05), dir = S.joints.e.clone().normalize(), ring = 24, long = 0.59, pos = [...P], nor = [...N], uv = [...g.attributes.uv.array], kd = [...kind], si = [...g.attributes.skinIndex.array], sw = [...Float32Array.from({ length: n * 4 }, (_, i) => g.attributes.skinWeight.array[i] / (g.attributes.skinWeight.normalized ? 255 : 1))], index = [...ix], at = new Map(), arm = S.info.bones.indexOf('arm');
  const mid = V(); let c = 0, far = 0; for (const [a] of rim) { mid.add(q.fromArray(P, a * 3)); c++; far = Math.max(far, q.dot(dir)); } mid.divideScalar(c || 1);
  const rows = [...Array.from({ length: ring }, (_, j) => [(j + 1) / ring, 0]), [1, -0.0016], [1 - 0.03 / long, -0.0022]];   // [how far, thicker or thinner]
  const make = a => { const key = weld[a]; if (at.has(key)) return at.get(key); const row = [a], o = V().fromArray(P, a * 3), t0 = o.dot(dir), out = o.clone().sub(mid); out.addScaledVector(dir, -out.dot(dir)); const an = Math.atan2(out.y, out.x), r = out.length(); out.normalize();
    for (const [s, more] of rows) { const k = s * long / 0.34, wide = 1 + 0.30 * Math.min(1.5, k) + 0.06 * Math.sin(an * 2 + k * 9) * Math.min(1, k) + 0.035 * Math.sin(an * 5 - k * 17) * Math.min(1, k * 3) * (1 - sm(0.93, 1, s)); q.copy(mid).addScaledVector(dir, -mid.dot(dir) + t0 + (far + long - t0) * s).addScaledVector(out, r * wide + more); row.push(pos.length / 3); pos.push(q.x, q.y, q.z); nor.push(N[a * 3], N[a * 3 + 1], N[a * 3 + 2]); uv.push(0.003, 0.003); kd.push(1); si.push(arm, 0, 0, 0); sw.push(1, 0, 0, 0); } at.set(key, row); return row; };
  for (const [a, b] of rim) { const A = make(a), B = make(b); for (let j = 0; j < rows.length; j++) index.push(B[j], A[j], B[j + 1], A[j], A[j + 1], B[j + 1]); }
  const w2 = new Uint32Array(pos.length / 3); for (let i = 0; i < w2.length; i++) w2[i] = i < n ? weld[i] : i; const Pn = Float32Array.from(pos), G = new THREE.BufferGeometry(); G.setIndex(index); G.setAttribute('position', new THREE.BufferAttribute(Pn, 3)); G.setAttribute('normal', new THREE.BufferAttribute(normalsOf(Pn, index, w2), 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setAttribute('aKind', new THREE.Float32BufferAttribute(kd, 1)); G.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); G.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); G.computeBoundingSphere();
  // where each finger touches: the outermost point of the tip in a direction between the pad and the very end
  const own = new Uint8Array(n); for (let i = 0; i < n; i++) { let k = 0; for (let c = 1; c < 4; c++) if (sw[i * 4 + c] > sw[i * 4 + k]) k = c; own[i] = +(/^f(\d)_3/.exec(S.info.bones[si[i * 4 + k]])?.[1] || 0); }   // the last joint of which finger
  const pads = {}; for (let f = 1; f <= 5; f++) { const N = S.nails[f], bone = `f${f}_3`, inv = new THREE.Matrix4().compose(S.frames[bone].p, S.frames[bone].q, V(1, 1, 1)).invert(), out = {}; for (const [name, tilt] of [['pad', 0.18], ['rub', 0.50], ['tip', 0.75], ['end', 1.5]]) { const d = N.z.clone().negate().multiplyScalar(Math.cos(tilt)).addScaledVector(N.y, Math.sin(tilt)); let best = -9, bi = 0; for (let i = 0; i < n; i++) { if (own[i] !== f) continue; q.fromArray(Pn, i * 3).sub(N.o); if (q.lengthSq() > 0.0005) continue; const v = q.dot(d); if (v > best) { best = v; bi = i; } } const p = V().fromArray(Pn, bi * 3); if (name === 'pad') p.copy(N.o).addScaledVector(N.y, -0.0005).addScaledVector(d, best).addScaledVector(d, -V().copy(N.o).addScaledVector(N.y, -0.0005).addScaledVector(d, best).sub(N.o).dot(d) + best); out[name] = { p: p.applyMatrix4(inv), d: d.transformDirection(inv), y: N.y.clone().transformDirection(inv), x: N.x.clone().transformDirection(inv) }; } { const d = N.z.clone().negate(), c = N.o.clone().addScaledVector(N.y, -0.001); let best = -9, bi = 0; for (let i = 0; i < n; i++) { if (own[i] !== f) continue; q.fromArray(Pn, i * 3).sub(c); const v = q.dot(d); if (v > best && q.lengthSq() - v * v < 1.4e-6) { best = v; bi = i; } } out.hold = { ...out.pad, p: V().fromArray(Pn, bi * 3).applyMatrix4(inv), d: d.transformDirection(inv) }; } pads[f] = out; }   // hold: the skin of the pad itself, where a tool lies against it
  return { S, G, pads };
}

// ------------------------------------------------------------------ folds, grip pattern and stretch of the rubber
const HEIGHT = /* glsl */`layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
${FIELD}
float ridge(float x){ return 1.-abs(x); }
void main(){ vec3 P=vP, N=normalize(vN); Place o=place(P); int f=o.f; float pc=abs(o.c)/max(3.14159*o.r,1e-3), d1=o.s-o.l.x, d2=o.s-o.l.x-o.l.y, th=f==0?1.:0., h=0., thin=0.;
  float palm=mix(smoothstep(.05,-.45,N.y),smoothstep(.45,.75,pc),o.on), sideK=smoothstep(.22,.42,pc)*(1.-smoothstep(.72,.95,pc)); vec3 w=vec3(vn(P*.13),vn(P*.13+7.),vn(P*.13+15.));
  // rubber that is pushed together inside the bend of a joint, and thin tension lines over its outside
  float a1=exp(-pow(d1/6.5,2.))*(1.-th*.6), a2=exp(-pow(d2/5.,2.));
  { float top=1.-smoothstep(.20,.46,pc); h+=th*o.on*top*exp(-pow((d2+.5)/5.2,4.))*folds(d2+90.+w.x*.5,o.c,1.9,8.5,907.,.55,.34)*.34; }   // the knuckle of the thumb: folds on top only
  h+=o.on*(a1*folds(d1+90.+w.x*1.6,o.c,2.5,11.,float(f)*9.+401.,1.0,.62)*(.10+.42*palm+.34*sideK)+a2*(1.-.75*th)*folds(d2+90.+w.y*1.3,o.c,2.1,9.,float(f)*9.+431.,.8,.50)*(.07+.30*palm+.22*sideK));
  // long, soft folds along the finger where the glove is a little too wide
  float mid=(1.-a1)*(1.-a2)*smoothstep(4.,12.,o.s)*(1.-smoothstep(o.l.x+o.l.y+2.,o.l.x+o.l.y+8.,o.s)); h+=o.on*mid*vn(vec3(o.c*.34+w.x*1.2+o.s*.03,o.s*.05,float(f)*5.+11.))*.20*(.4+.6*sideK);
  // pulled from the webs over the hand: soft waves that fan out
  { float fan=0.; vec2 q=P.xz; for(int k=1;k<4;k++){ vec3 c=(uJ[k*4]+uJ[k*4+4])*.5+vec3(0.,0.,12.); vec2 e=q-c.xz; float r=length(e); fan+=exp(-pow((r-12.)/11.,2.))*vn(vec3(e/max(r,1.)*2.3+float(k)*9.+w.y*.5,r*.045+float(k)*3.)); }
    vec3 c=(uJ[1]+uJ[4])*.5+vec3(-6.,0.,8.); vec2 e=q-c.xz; float r=length(e); fan+=exp(-pow((r-20.)/17.,2.))*vn(vec3(e/max(r,1.)*3.0+w.x*.6,r*.03+33.))*1.7; h+=(1.-o.on*.8)*fan*.34; }
  { vec3 q=vec3(P.x*.026+P.z*.010,P.y*.018,P.z*.080-P.x*.024); float z=smoothstep(-20.,14.,P.z)*(1.-o.on); h+=z*(vn(q*1.5+w*.25+60.)*.42+vn(q*3.3+w*.3+90.)*.15); }
  // loose round the wrist
  { float g=smoothstep(14.,-6.,P.z)*(1.-smoothstep(-52.,-64.,P.z)); float an=atan(P.y,P.x)*22.; h+=g*(folds(P.z+an*.10+w.x*7.+200.,an,6.4,46.,777.,3.2,1.9)*.80+folds(P.z-an*.06+w.y*5.+200.,an,3.6,24.,797.,2.0,1.0)*.22); }
  // rolled edge
  { float z=P.z-(${(CUFF * 1000).toFixed(1)}+1.0); h+=exp(-pow(z/.85,2.))*.75; }
  // fine rough pattern of the grip on the fingers, softer elsewhere
  float t=.5*(length(dFdx(P))+length(dFdy(P))); { float g=max(o.on*smoothstep(o.l.x+o.l.y-6.,o.l.x+o.l.y+2.,o.s),.10+.45*palm); vec3 c=cells(P*1.75); h+=(smoothstep(.55,.05,c.x)-.35)*.026*g; }
  h+=vn(P*.55)*.030+vn(P*1.7+3.)*.006;
  // stretched thin: over knuckles, round the nail, on the tips
  for(int k=1;k<5;k++){ vec3 a=P-uJ[k*4]; thin=max(thin,exp(-dot(a.xz,a.xz)*.012)*smoothstep(.1,.7,N.y)); } thin=max(thin,o.on*(a1*.9+a2*.6)*(1.-smoothstep(.25,.5,pc))); thin=max(thin,o.on*smoothstep(-2.,9.,d2)*.55); thin+=w.z*.10;
  o0=vec4(h,t,palm,1.); o1=vec4(clamp(thin,0.,1.),vn(P*.21+4.)*.5+.5,smoothstep(.12,.55,pow(max(h,0.),.8)),.5); }`;

function gloveMaterial(maps, U) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.4, ior: 1.52 }); m.customProgramCacheKey = () => 'hand-glove';
  Object.assign(U, { tDetail: { value: maps.detail.texture }, tTint: { value: maps.tint.texture }, uGlove: { value: new THREE.Color('#432240') }, uThin: { value: new THREE.Color('#7a4a6a') }, uSleeve: { value: new THREE.Color('#e6ddd0') } });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float aKind; varying float vKind, vPress; varying vec2 vSkinUv; varying vec3 vRest; uniform vec4 uPadC[2]; uniform vec3 uPadN[2];\nvoid main() { vKind = aKind; vPress = 0.0; vSkinUv = uv; vRest = position;')
      .replace('#include <skinning_vertex>', /* glsl */`#include <skinning_vertex>
	for ( int i = 0; i < 2; i ++ ) { vec3 e = transformed - uPadC[ i ].xyz; float d = dot( e, uPadN[ i ] ), r = length( e - d * uPadN[ i ] ), k = 1.0 - smoothstep( 0.012, 0.018, r ); if ( uPadC[ i ].w > 0.0 ) vPress = max( vPress, uPadC[ i ].w * exp( - r * r / 0.00006 - d * d / 0.000018 ) ); if ( uPadC[ i ].w > 0.0 ) { float s = i == 0 ? 0.0003 : 0.0013, d2 = 0.5 * ( d + sqrt( d * d + s * s ) ) - s * 0.25; if ( d2 > d ) { transformed += uPadN[ i ] * ( d2 - d ) * k; transformed += ( e - d * uPadN[ i ] ) * clamp( - d * 28.0, 0.0, 0.16 ) * k; } } }`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', /* glsl */`varying float vKind, vPress; varying vec2 vSkinUv; varying vec3 vRest; uniform sampler2D tDetail, tTint; uniform vec3 uGlove, uThin, uSleeve; uniform float uShow;
${HAND_AO}
float weaveG( vec2 p ) { vec2 i = floor( p ), f = fract( p ) - 0.5; float o = mod( i.x + i.y, 2.0 ) * 2.0 - 1.0; return max( sqrt( max( 0.0, 1.0 - f.x * f.x * 4.2 ) ) * ( 1.0 + 0.3 * cos( f.y * 3.14 ) * o ), sqrt( max( 0.0, 1.0 - f.y * f.y * 4.2 ) ) * ( 1.0 - 0.3 * cos( f.x * 3.14 ) * o ) ) * 0.8; }
void main() { vec4 gd = texture2D( tDetail, vSkinUv ), gt = texture2D( tTint, vSkinUv ); float sleeve = step( 0.5, vKind );`)
      .replace('#include <map_fragment>', /* glsl */`
	vec3 rub = mix( uGlove, uThin, smoothstep( 0.15, 1.1, gt.r ) * 0.40 ); rub *= 0.94 + 0.12 * gt.g; rub = mix( rub, uThin * 1.25, clamp( vPress, 0.0, 1.0 ) * 0.62 ); rub *= mix( 0.80, 1.0, smoothstep( 0.0, 0.6, gd.b ) );
	vec2 sp = vec2( atan( vRest.y, vRest.x ) * 0.027, vRest.z ) * 1900.0; float sw = weaveG( sp ), sk = 1.0 - smoothstep( 0.25, 0.8, length( fwidth( sp ) ) );
	diffuseColor.rgb = mix( rub, uSleeve * mix( 0.93, mix( 0.66, 1.05, sw ), sk ), sleeve );`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( 0.47 + 0.07 * gt.g - 0.08 * gt.r + ( 0.6 - gd.b ) * 0.12 - 0.12 * vPress, 0.92, sleeve );')
      .replace('#include <normal_fragment_maps>', /* glsl */`{ vec3 n0 = normal, e0 = dFdx( - vViewPosition ), e1 = dFdy( - vViewPosition ); vec2 s0 = dFdx( vSkinUv ), s1 = dFdy( vSkinUv ); vec3 q1 = cross( e1, normal ), q0 = cross( normal, e0 ), T = q1 * s0.x + q0 * s1.x, B = q1 * s0.y + q0 * s1.y; float d = max( dot( T, T ), dot( B, B ) ); d = d == 0.0 ? 0.0 : inversesqrt( d );
		vec2 g = ( gd.rg - 0.50196 ) * 2.0; g /= sqrt( max( 1.0 - dot( g, g ), 0.2 ) ); normal = normalize( normal - ( T * g.x + B * g.y ) * d * ( 1.0 - sleeve ) ); }`)
      .replace('#include <lights_fragment_maps>', /* glsl */`#include <lights_fragment_maps>
	{ vec3 vp = - vViewPosition; float a = handAo( vp, geometryNormal ) * floorAo( vp, geometryNormal ) * mix( 0.78, 1.0, smoothstep( 0.0, 0.6, gd.b ) ); iblIrradiance *= a; irradiance *= a; radiance *= mix( 0.35, 1.0, a ); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'if ( uShow > 0.5 ) { outgoingLight = uShow < 1.5 ? gd.rgb : normalize( vNormal ) * 0.5 + 0.5; }\n#include <opaque_fragment>');
  }; return m;
}

// ------------------------------------------------------------------ one gloved hand
const tmp = { m: new THREE.Matrix4(), a: V(), b: V(), c: V() };
const basis = (d, y, m = new THREE.Matrix4()) => { const a = d.clone().normalize(), b = y.clone().addScaledVector(a, -y.dot(a)).normalize(), c = V().crossVectors(a, b); return m.makeBasis(a, b, c); };
// the web of the thumb is fuller than when the rods of grips.js were worked out: a thin handle leans this much further out, so that it lies on the web and not in it
const WEB = V(0.031, 0.009, -0.012);
export class Glove {
  constructor({ scene, side, kit }) {
    this.side = side; this.kit = kit; const { S, G } = kit.shape, shape = this.shape = S; this.object = new THREE.Group(); this.object.name = 'glove_' + side; this.object.scale.set(side === 'L' ? 1.04 : -1.04, 1.04, 1.04); this.object.visible = false; scene.add(this.object);
    this.rig = new HandRig(shape); this.U = { uCapA: { value: Array.from({ length: CAPS }, () => new THREE.Vector4(0, -9, 0, 0.001)) }, uCapB: { value: Array.from({ length: CAPS }, () => V(0, -9, 0)) }, uCaps: { value: 0 }, uShow: { value: 0 }, uFloor: { value: new THREE.Vector4(0, 1, 0, 9) }, uFloorCol: { value: new THREE.Color(0, 0, 0) }, uPadC: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uPadN: { value: [V(0, 1, 0), V(0, 1, 0)] } };
    this.mesh = new THREE.SkinnedMesh(G, gloveMaterial(kit.maps, this.U)); this.mesh.name = 'glove_' + side; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.object.add(this.rig.bones.arm, this.mesh); this.object.updateMatrixWorld(true); this.mesh.bind(this.rig.skeleton, new THREE.Matrix4());
    this.grip = new THREE.Group(); this.grip.name = 'grip'; this.object.add(this.grip); this.caps = capsules(shape, this.rig); this.goal = { p: V(), q: new THREE.Quaternion(), on: 0 }; this.pinch = 0; this.pinched = 0;
  }
  setPose(name, seconds = 0.35, r) { const p = gripOf(name, r); this.pose = p; this.name = name; this.half = r; this.pinched = 0; this.rig.pose(p.hand, seconds); this.settle(); }
  /** where the touching points of the goal pose are, in the space of this hand */
  settle() {
    const now = this.rig.now, keep = now.slice(); this.rig.apply(this.rig.goal); const o = this.object, inv = o.matrixWorld; o.updateMatrixWorld(true); const back = inv.clone().invert(); this.touch = {};
    for (let f = 1; f <= 5; f++) { this.touch[f] = {}; const m = tmp.m.multiplyMatrices(back, this.rig.bones[`f${f}_3`].matrixWorld); for (const k of ['pad', 'rub', 'tip', 'end', 'hold']) { const c = this.kit.shape.pads[f][k]; this.touch[f][k] = { p: c.p.clone().applyMatrix4(m), d: c.d.clone().transformDirection(m), y: c.y.clone().transformDirection(m), x: c.x.clone().transformDirection(m) }; } }
    if (this.pose.tool) { // the tool runs from the web of the thumb through the fingertips
      const t = this.pose.tool, w = V(...t.at), a = V(...t.axis).normalize(); const r = this.half ?? 0.0036; a.addScaledVector(WEB, t.legs ? 2.5 * Math.min(1, Math.max(0, (0.0018 - r) / 0.0007)) : Math.min(1.5, Math.max(0, (0.0062 - r) / 0.0026))).normalize(); this.toolAxis = a; this.toolTip = w.addScaledVector(a, t.reach); const y = V(...(t.top || [0, 1, 0])), x = V(); if (t.legs) { x.copy(this.touch[2].hold.p).sub(this.touch[1].hold.p); x.addScaledVector(a, -x.dot(a)).normalize(); y.crossVectors(a, x); } else { y.addScaledVector(a, -y.dot(a)).normalize(); x.crossVectors(y, a); } this.grip.quaternion.setFromRotationMatrix(tmp.m.makeBasis(x, y, a)); this.grip.position.copy(this.toolTip); this.grip.scale.set(1 / 1.04, 1 / 1.04, 1 / 1.04); }
    this.rig.apply(keep);
  }
  /** Puts the hand so that a point with two directions of the hand falls on a point with two directions of the world. */
  align(p, d, y, P, D, Y, glide, flat) {
    const mir = this.side === 'L' ? 1 : -1, flip = v => V(v.x * mir, v.y, v.z), A = basis(flip(d), flip(y)), B = basis(D, Y), q = this.goal.q.setFromRotationMatrix(B.multiply(A.transpose())); 
    if (flat) { // rolled about the tool until its X looks along `face`, whichever way round keeps the hand above the work
      const D1 = flat.D.clone().normalize(), x = flip(V().setFromMatrixColumn(tmp.m.makeRotationFromQuaternion(this.grip.quaternion), 0)).applyQuaternion(q), t = flat.face.clone().addScaledVector(D1, -flat.face.dot(D1)).normalize(); x.addScaledVector(D1, -x.dot(D1)).normalize(); const a = Math.atan2(V().crossVectors(x, t).dot(D1), x.dot(t)), arm = V(0, 0, -0.05); let best = null, up = -9; for (const b of [a, a + Math.PI]) { const side = b === a ? 1 : -1; const r = new THREE.Quaternion().setFromAxisAngle(D1, b).multiply(q), h = flip(p).multiplyScalar(-1.04).applyQuaternion(r).dot(flat.n) + arm.clone().applyQuaternion(r).dot(flat.n); if (h > up) { up = h; best = r; this.faced = side; } } q.copy(best);
    }
    this.goal.p.copy(P).sub(flip(p).multiplyScalar(1.04).applyQuaternion(q)); const o = this.object;
    if (!o.visible || glide === 0) { o.position.copy(this.goal.p); o.quaternion.copy(q); this.goal.on = 1; } this.glide = glide ?? 0.045; o.visible = true;
  }
  update(dt, camera) {
    const o = this.object; if (!o.visible) return; this.rig.update(dt, 0); if (this.pose?.tool?.legs && Math.abs(this.pinch - this.pinched) > 0.004 && this.rig.t >= 1) { this.pinched += (this.pinch - this.pinched) * (1 - Math.exp(-dt / 0.03)); this.rig.pose(gripOf(this.name, (this.half ?? 0.0036) - 0.0014 * this.pinched).hand, 0); this.grip.children[0]?.userData.close?.(this.pinched); } const k = this.glide > 0 ? 1 - Math.exp(-dt / this.glide) : 1; o.position.lerp(this.goal.p, k); o.quaternion.slerp(this.goal.q, k); o.updateMatrixWorld(true);
    // the pads flatten on what they press
    const inv = tmp.m.copy(o.matrixWorld).invert(); for (let i = 0; i < 2; i++) { const c = this.contact?.[i], u = this.U.uPadC.value[i]; if (!c) { u.w = 0; continue; } tmp.a.copy(c.p).applyMatrix4(inv); u.set(tmp.a.x, tmp.a.y, tmp.a.z, 0.02 + (c.k || 0)); this.U.uPadN.value[i].copy(c.n).transformDirection(inv); }
    if (camera) this.shade(camera);
  }
  shade(camera) { const vi = camera.matrixWorldInverse, U = this.U; let k = 0; for (const c of this.caps) { if (k >= CAPS) break; const a = tmp.a.copy(c.a).applyMatrix4(c.bone.matrixWorld).applyMatrix4(vi); U.uCapA.value[k].set(a.x, a.y, a.z, c.r); U.uCapB.value[k].copy(c.b).applyMatrix4(c.bone.matrixWorld).applyMatrix4(vi); k++; } U.uCaps.value = k; }
}
function capsules(S, rig) {
  const out = [], J = S.joints, inv = n => rig.inverse[S.info.bones.indexOf(n)], add = (n, a, b, r) => out.push({ bone: rig.bones[n], a: a.clone().applyMatrix4(inv(n)), b: b.clone().applyMatrix4(inv(n)), r }), R = [0, 0.0088, 0.0078, 0.0078, 0.0074, 0.0063];
  for (let f = 1; f <= 5; f++) { for (let i = 1; i <= 3; i++) { const a = J[`${f}${i}`], b = J[`${f}${i + 1}`], e = i === 3 ? b.clone().lerp(a, 0.28) : b; add(`f${f}_${i}`, i === 1 && f > 1 ? a.clone().lerp(b, 0.25) : a, e, R[f] * (f === 1 && i === 1 ? 1.35 : 1.04)); } if (f > 1) add('wrist', J[`${f}1`].clone().multiplyScalar(0.25), J[`${f}1`], 0.0115); } add('arm', V(), J.e.clone().multiplyScalar(0.4), 0.024); return out;
}

// ------------------------------------------------------------------ both hands together
export async function createGloves({ renderer, scene, parent = scene, map = AANRAAK ? 1024 : 2048, colour, onProgress }) {
  const shape = await (ready ??= loadShape(v => onProgress?.(v * 0.6)).catch(e => { ready = null; throw e; })); let kit = kits.get(renderer); if (kit) kit.users++; else { const S = { ...shape.S, rest: own(shape.S.rest) }, mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: HEIGHT, uniforms: { ...fieldUniforms(shape.S.info), uAge: { value: new THREE.Vector4() }, uLook2: { value: V() } }, side: THREE.DoubleSide, depthTest: false, depthWrite: false }); kit = { shape: { S, G: own(shape.G), pads: shape.pads }, maps: drawMaps(renderer, S.rest, mat, map, 1), users: 1, free() { if (--this.users > 0) return; kits.delete(renderer); this.maps.dispose(); this.shape.G.dispose(); S.rest.dispose(); } }; kits.set(renderer, kit); kit.ready = kit.maps.bake(v => onProgress?.(0.6 + v * 0.4)); }
  try { await kit.ready; } catch (e) { kit.free(); throw e; }
  const g = new Gloves(parent, kit); if (colour) for (const h of [g.R, g.L]) h.U.uGlove.value.set(colour); return g;
}
export class Gloves {
  constructor(parent, kit) { this.kit = kit; this.R = new Glove({ scene: parent, side: 'R', kit }); this.L = new Glove({ scene: parent, side: 'L', kit }); this.name = null; this.squeeze = 0; this.last = null; }
  get visible() { return this.R.object.visible || this.L.object.visible; }
  show(pose, seconds) { if (this.name === pose) return; this.name = pose; const g = this.grip = gripOf(pose, this.thick); this.R.setPose(pose, this.R.object.visible ? seconds : 0, this.thick); if (g.both) this.L.setPose(pose, this.L.object.visible ? seconds : 0); else { this.L.object.visible = false; } if (this.last) this.place(...this.last); }
  hide() { this.R.object.visible = this.L.object.visible = false; this.name = null; this.last = null; }
  /** A tool in the right hand; null takes it away. bare: only the tool is seen, for work so close by that a hand would only be in the way. */
  hold(tool, radius = 0.0036, bare = false) { this.R.mesh.visible = !bare; this.R.grip.clear(); if (tool) this.R.grip.add(tool); if (radius !== this.thick) { this.thick = radius; if (this.grip?.tool) { const n = this.name; this.name = null; this.show(n); } } }
  /**
   * point and normal in the world; squeeze 0..1. right: the direction that is to the right for the player (default world X).
   * glide: seconds of delay, 0 jumps. spread: metres between the fingers at squeeze 0. lean: how flat a tool lies (radians); turn: turned about the normal (radians).
   * face: the direction in the world the X of the tool looks to (or away from), for something flat such as a file.
   */
  place(point, normal, squeeze = 0, { right, glide, spread = 0.0085, lean, turn = 0, face } = {}) {
    if (!this.grip) this.show('twee'); this.last = [point.clone(), normal.clone(), squeeze, { right, glide, spread, lean, turn, face }]; this.squeeze = squeeze; const n = normal.clone().normalize(), rx = (right ? right.clone() : V(1, 0, 0)); rx.addScaledVector(n, -rx.dot(n)).normalize(); const up = V().crossVectors(n, rx).normalize(), g = this.grip; if (turn && g.tool) { rx.applyAxisAngle(n, turn); up.applyAxisAngle(n, turn); }
    if (g.tool) { const l = lean ?? g.tool.lean, D = n.clone().multiplyScalar(-Math.cos(l)).addScaledVector(rx, -Math.sin(l) * 0.72).addScaledVector(up, Math.sin(l) * 0.69), R = this.R; R.contact = null; R.pinch = squeeze; const y = V(...(g.tool.top || [0, 1, 0])); R.align(R.toolTip, R.toolAxis, y, point.clone().addScaledVector(D, -0.0012 * (1 - squeeze)), D, n.clone().multiplyScalar(0.8).addScaledVector(rx, 0.5).addScaledVector(up, g.tool.roll || 0), glide, face && { face, D, n }); return; }
    const one = (h, sg) => { const t = h.touch[g.finger][g.touch], gap = g.both ? spread + ((g.near ?? 0.0031) - spread) * squeeze : 0, dip = 0.0009 * squeeze - 0.0012 * (1 - Math.min(1, squeeze * 12)), P = point.clone().addScaledVector(rx, sg * gap).addScaledVector(n, -dip - FLAT * squeeze), in_ = g.lean + 0.10 * squeeze, D = n.clone().multiplyScalar(-Math.cos(in_)).addScaledVector(rx, -sg * Math.sin(in_)).normalize(), Y = rx.clone().multiplyScalar(-sg * g.from[0]).addScaledVector(up, g.from[1]).addScaledVector(n, -g.from[2]); h.align(t.p, t.d, t.y, P, D, Y, glide); h.contact = [{ p: point.clone().addScaledVector(rx, sg * gap).addScaledVector(n, -dip), n, k: squeeze }]; if (g.both) h.contact.push({ p: point.clone().addScaledVector(rx, sg * -0.00003), n: rx.clone().multiplyScalar(sg), k: 0.25 * squeeze }); };   // and flat against the other finger
    one(this.R, 1); if (g.both) one(this.L, -1);
  }
  update(dt, camera) { this.R.update(dt, camera); this.L.update(dt, camera); }
  dispose() { if (!this.kit) return; for (const h of [this.R, this.L]) { h.object.removeFromParent(); h.mesh.material.dispose(); h.rig.skeleton.dispose(); } this.kit.free(); this.kit = null; }
}
