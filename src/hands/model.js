import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/*
 * assets/hands/hand.glb: one left hand for everybody. Here it becomes the hand of one person: the differences in build are
 * mixed in once at load, bones and nails move along, normals are worked out again. A right hand is the same hand in a mirror.
 */
const cache = new Map();
export function loadHandFile(url, onProgress) {
  if (!cache.has(url)) cache.set(url, new Promise((ok, no) => new GLTFLoader().load(url, g => {
    let mesh = null; g.scene.traverse(o => { if (o.isMesh && o.name === 'skin') mesh = o; }); const geo = mesh.geometry, info = mesh.userData, P = geo.attributes.position, n = P.count, dict = mesh.morphTargetDictionary, morphs = {};
    for (const k in dict) { const a = geo.morphAttributes.position[dict[k]], v = new Float32Array(n * 3); for (let i = 0; i < n; i++) { v[i * 3] = a.getX(i) / info.morphScale; v[i * 3 + 1] = a.getY(i) / info.morphScale; v[i * 3 + 2] = a.getZ(i) / info.morphScale; } morphs[k] = v; }
    const base = new Float32Array(n * 3); for (let i = 0; i < n; i++) { base[i * 3] = P.getX(i); base[i * 3 + 1] = P.getY(i); base[i * 3 + 2] = P.getZ(i); }
    // points that are double because of the edges of the flat pieces share one normal
    const weld = new Uint32Array(n), seen = new Map(); for (let i = 0; i < n; i++) { const key = Math.round(base[i * 3] * 4e6) + '_' + Math.round(base[i * 3 + 1] * 4e6) + '_' + Math.round(base[i * 3 + 2] * 4e6), j = seen.get(key); if (j === undefined) { seen.set(key, i); weld[i] = i; } else weld[i] = j; }
    ok({ geo, info, base, morphs, weld, n });
  }, e => { if (e.total) onProgress?.(e.loaded / e.total); }, no)));
  return cache.get(url);
}
export function normalsOf(pos, index, weld) {
  const N = new Float32Array(pos.length); for (let t = 0; t < index.length; t += 3) {
    const a = index[t] * 3, b = index[t + 1] * 3, c = index[t + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const i of [index[t], index[t + 1], index[t + 2]]) { const k = weld[i] * 3; N[k] += x; N[k + 1] += y; N[k + 2] += z; } }
  for (let i = 0; i < weld.length; i++) { const k = weld[i] * 3, l = Math.hypot(N[k], N[k + 1], N[k + 2]) || 1; if (weld[i] === i) { N[k] /= l; N[k + 1] /= l; N[k + 2] /= l; } else { N[i * 3] = N[k]; N[i * 3 + 1] = N[k + 1]; N[i * 3 + 2] = N[k + 2]; } } return N;
}
/** The skin beside the nail is equally narrow on both sides: what sticks out further than on the other side is drawn in. */
function evenFolds(pos, n, N) {
  const half = N.R * Math.sin(Math.min(1.5, Math.asin(Math.min(0.98, N.w / 2 / N.R)))), B = 9, ext = [new Float32Array(B).fill(1e-4), new Float32Array(B).fill(1e-4)], list = [], ax = N.x, ay = N.y, az = N.z, y0 = -N.L / 2 - 0.009, y1 = N.L / 2 + 0.002, bin = y => (y + N.L / 2) / N.L * (B - 1);
  for (let i = 0; i < n; i++) { const x = pos[i * 3] - N.o.x, y = pos[i * 3 + 1] - N.o.y, z = pos[i * 3 + 2] - N.o.z, v = x * ay.x + y * ay.y + z * ay.z; if (v < y0 || v > y1) continue; const u = x * ax.x + y * ax.y + z * ax.z, w = x * az.x + y * az.y + z * az.z; if (Math.abs(u) < half || Math.abs(u) > 0.015 || w < -0.013 || w > 0.004) continue; const s = u > 0 ? 1 : 0; list.push(i, s, Math.abs(u), v, w); const b = Math.round(Math.min(B - 1, Math.max(0, bin(v)))); if (w > -0.007) ext[s][b] = Math.max(ext[s][b], Math.abs(u) - half); }
  const smooth = a => a.map((_, i) => (a[Math.max(0, i - 1)] + 2 * a[i] + a[Math.min(B - 1, i + 1)]) / 4), E = ext.map(a => smooth(smooth(a))), K = [0, 1].map(s => E[s].map((v, i) => Math.min(1, (Math.min(E[0][i], E[1][i]) + 0.00004) / v))), sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let q = 0; q < list.length; q += 5) { const i = list[q] * 3, s = list[q + 1], u = list[q + 2], v = list[q + 3], w = list[q + 4], b = Math.min(B - 1.001, Math.max(0, bin(v))), j = Math.floor(b), k = K[s][j] * (1 - b + j) + K[s][j + 1] * (b - j), m = sm(y0, -N.L / 2 - 0.001, v) * sm(y1, N.L / 2 - 0.001, v) * sm(-0.0125, -0.0065, w), d = (half + (u - half) * k - u) * m * (s ? 1 : -1); pos[i] += ax.x * d; pos[i + 1] += ax.y * d; pos[i + 2] += ax.z * d; }
}
/** build: { old, man, full, slim, african, asian, long, thin, ... } each 0..1 */
export function shapeHand(file, build = {}) {
  const { info, base, morphs, weld, n, geo } = file, use = Object.entries(build).filter(([k, w]) => w && morphs[k]), pos = base.slice();
  for (const [k, w] of use) { const m = morphs[k]; for (let i = 0; i < pos.length; i++) pos[i] += m[i] * w; }
  const g = new THREE.BufferGeometry(); g.setIndex(geo.index); for (const k of ['uv', 'skinIndex', 'skinWeight']) g.setAttribute(k, geo.attributes[k]); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(normalsOf(pos, geo.index.array, weld), 3)); g.computeBoundingSphere();
  const mixV = get => { const b = get('base'), o = b.slice(); for (const [k, w] of use) { const v = get(k); for (let i = 0; i < o.length; i++) o[i] += (v[i] - b[i]) * w; } return o; };
  const nails = {}; for (let f = 1; f <= 5; f++) { const v = k => mixV(b => info.nails[b][f][k]), s = k => mixV(b => [info.nails[b][f][k]])[0], y = new THREE.Vector3(...v('y')).normalize(), z = new THREE.Vector3(...v('z')); z.addScaledVector(y, -z.dot(y)).normalize(); nails[f] = { o: new THREE.Vector3(...v('o')), x: new THREE.Vector3().crossVectors(y, z), y, z, w: s('w'), L: s('L'), R: s('R'), RL: s('RL') }; }
  for (let f = 1; f <= 5; f++) evenFolds(pos, n, nails[f]); g.attributes.position.needsUpdate = true; g.attributes.normal.array.set(normalsOf(pos, geo.index.array, weld));
  const frames = {}; for (const b of info.bones) { const p = mixV(k => info.frames[k][b][0]), q = mixV(k => { const v = info.frames[k][b][1], r = info.frames.base[b][1], s = v[0] * r[0] + v[1] * r[1] + v[2] * r[2] + v[3] * r[3] < 0 ? -1 : 1; return v.map(x => x * s); }); frames[b] = { p: new THREE.Vector3(...p), q: new THREE.Quaternion(...q).normalize() }; }
  const joints = {}; for (const k in info.joints.base) joints[k] = new THREE.Vector3(...mixV(b => info.joints[b][k]));
  // the base shape stays available for the drawing of the skin, so the lines sit in the same place for everyone
  const rest = new THREE.BufferGeometry(); rest.setIndex(geo.index); rest.setAttribute('uv', geo.attributes.uv); rest.setAttribute('position', new THREE.BufferAttribute(base, 3)); rest.setAttribute('normal', geo.attributes.normal);
  return { geometry: g, rest, frames, nails, joints, info };
}
