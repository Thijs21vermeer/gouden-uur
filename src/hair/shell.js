// The body as the hair feels it: one field for skin (moves with the head, below the jaw more and more with the chest)
// and one for clothing or cape (moves with the chest). SHELL in here is the shader form of push(): change both or neither.
import * as THREE from 'three';
import { clamp, smooth } from './math.js';
import { SdfGrid } from './sdf.js';
import { prepareMesh, seal, buildField, slope, adapt, isHead, BOX } from './field.js';

export const SHELL = /* glsl */`
uniform sampler3D tSkin, tCloth; uniform vec3 uSkO, uSkN, uClO, uClN, uNeck; uniform vec4 uShell, uBand, uNeckW; uniform mat4 uToChest, uToNeck, uStay; uniform float uSkH, uClH, uShift, uStays;
float grid3(sampler3D t, vec3 o, float h, vec3 n, vec3 p) { vec3 g = (p - o) / h; if (any(lessThan(g, vec3(0))) || any(greaterThanEqual(g, n - 1.))) return 1.; return texture(t, (g + .5) / n).r; }
// Where a spot near the neck lies when she sits straight: the bones of chest, neck and head each pull their share.
float skinD(vec3 p) {
  if (uNeck.z > 0. && p.y < uNeck.y) { float far = grid3(tSkin, uSkO, uSkH, uSkN, p) - uShift; if (far > .012) return far; vec3 c = (uToChest * vec4(p, 1.)).xyz, n = (uToNeck * vec4(p, 1.)).xyz, q = p; for (int i = 0; i < 4; i++) { float t = q.y + uNeck.x * q.z, h = smoothstep(uNeckW.z, uNeckW.w, t), b = 1. - smoothstep(uNeckW.x, uNeckW.y, t); q = p * h + c * b + n * (1. - h - b); } p = q; }
  return grid3(tSkin, uSkO, uSkH, uSkN, p);
}
// Whatever sits in the chair keeps still while her chest moves: from the chest down that movement fades out (Hold in src/look/deform.js).
float clothD(vec3 p) {
  vec3 b = (uToChest * vec4(p, 1.)).xyz;
  if (uStays > 0. && b.y < .99) { float shell = max(smoothstep(.15, .22, abs(b.x)), smoothstep(.08, .15, -b.z)); b = mix((uStay * vec4(b, 1.)).xyz, b, mix(smoothstep(.66, .80, b.y), smoothstep(.875, .99, b.y), shell)); }
  return grid3(tCloth, uClO, uClH, uClN, b);
}
const vec2 KK = vec2(1, -1);
// Closer than \`rest + band\` a hair is eased outwards, so that it never comes closer than \`rest\`; no kinks, no sticking.
void push(inout vec3 p, float a, float r) {
  float mc = uShell.x + uShell.y * r, ms = mix(-.0012, uShell.z + uShell.w * r, smoothstep(.002, .012, a)), bc = uBand.x, bs = uBand.y;
  for (int i = 0; i < 2; i++) {
    bool hit = false; float d = clothD(p); if (d < mc + bc) { hit = true; float e = uClH * .7; vec3 n = KK.xyy * clothD(p + KK.xyy * e) + KK.yyx * clothD(p + KK.yyx * e) + KK.yxy * clothD(p + KK.yxy * e) + KK.xxx * clothD(p + KK.xxx * e); p += normalize(n + vec3(0, 1e-7, 0)) * (mc + bc * exp((d - mc - bc) / bc) - d); }
    d = skinD(p); if (d < ms + bs) { hit = true; float e = uSkH * .7; vec3 n = KK.xyy * skinD(p + KK.xyy * e) + KK.yyx * skinD(p + KK.yyx * e) + KK.yxy * skinD(p + KK.yxy * e) + KK.xxx * skinD(p + KK.xxx * e); p += normalize(n + vec3(0, 1e-7, 0)) * (ms + bs * exp((d - ms - bs) / bs) - d); }
    if (!hit) break;
  }
}`;

const K4 = [[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]];
export class Shell {
  constructor(skin, body, neck = 0) { this.skin = skin; this.body = body; this.neck = [0.467, 1.25, neck]; this.neckW = [1.0646, 1.1180, 1.1114, 1.1625]; this.N = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; this.q = [0, 0, 0]; this.wc = this.wn = this.shift = 0; this.rest = [0.0012, 0.0022, 0.0006, 0.0018]; this.band = [0.0025, 0.0022]; this.C = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; this.stay = null; this.b = [0, 0, 0]; }
  // Head space to rest pose, in this.q; the shares of chest and neck stay behind in wc and wn.
  toRest(x, y, z) {
    const { C, N, q, neckW: w } = this, s = this.neck[0], cx = C[0] * x + C[3] * y + C[6] * z + C[9], cy = C[1] * x + C[4] * y + C[7] * z + C[10], cz = C[2] * x + C[5] * y + C[8] * z + C[11], nx = N[0] * x + N[3] * y + N[6] * z + N[9], ny = N[1] * x + N[4] * y + N[7] * z + N[10], nz = N[2] * x + N[5] * y + N[8] * z + N[11];
    let X = x, Y = y, Z = z, h = 1, b = 0, n = 0; for (let i = 0; i < 4; i++) { const t = Y + s * Z; h = smooth(w[2], w[3], t); b = 1 - smooth(w[0], w[1], t); n = 1 - h - b; X = x * h + cx * b + nx * n; Y = y * h + cy * b + ny * n; Z = z * h + cz * b + nz * n; } q[0] = X; q[1] = Y; q[2] = Z; this.wc = b; this.wn = n; return q;
  }
  // The farthest any spot of the neck has moved with chest or neck, seen from the head. Farther off than that needs no sums.
  measureShift() { let m = 0; if (this.neck[2] > 0) for (const A of [this.C, this.N]) for (let i = 0; i < 24; i++) { const a = i * 0.7854, x = 0.1 * Math.sin(a), z = 0.1 * Math.cos(a) - 0.01, y = [1.02, 1.1, 1.2][i >> 3], X = A[0] * x + A[3] * y + A[6] * z + A[9] - x, Y = A[1] * x + A[4] * y + A[7] * z + A[10] - y, Z = A[2] * x + A[5] * y + A[8] * z + A[11] - z; m = Math.max(m, X * X + Y * Y + Z * Z); } this.shift = Math.sqrt(m) * 1.1; }
  skinD(x, y, z) { if (this.neck[2] > 0 && y < this.neck[1]) { const far = this.skin.dist(x, y, z) - this.shift; if (far > 0.012) return far; const q = this.toRest(x, y, z); return this.skin.dist(q[0], q[1], q[2]); } return this.skin.dist(x, y, z); }
  // Seen from her chest -> rest pose, in this.b: the lap and everything beside the chair keep still while the chest moves.
  // `stay` holds the 12 numbers from moved to still, or null when the whole body moves as one piece.
  seat(x, y, z) {
    const b = this.b, K = this.stay; b[0] = x; b[1] = y; b[2] = z; if (!K || y >= 0.99) return b; const w = 1 - this.follow(x, y, z);
    b[0] += (K[0] * x + K[3] * y + K[6] * z + K[9] - x) * w; b[1] += (K[1] * x + K[4] * y + K[7] * z + K[10] - y) * w; b[2] += (K[2] * x + K[5] * y + K[8] * z + K[11] - z) * w; return b;
  }
  // Share of the chest's movement that a spot on her clothes takes over, 0 to 1.
  follow(x, y, z) { const shell = Math.max(smooth(0.15, 0.22, Math.abs(x)), smooth(0.08, 0.15, -z)); return smooth(0.66, 0.80, y) * (1 - shell) + smooth(0.875, 0.99, y) * shell; }
  clothD(x, y, z) { const C = this.C, b = this.seat(C[0] * x + C[3] * y + C[6] * z + C[9], C[1] * x + C[4] * y + C[7] * z + C[10], C[2] * x + C[5] * y + C[8] * z + C[11]); return this.body.dist(b[0], b[1], b[2]); }
  // The same sums as push() in the shader; o is changed in place.
  push(o, a, r) {
    const { rest, band } = this, mc = rest[0] + rest[1] * r, bc = band[0], bs = band[1], ms0 = rest[2] + rest[3] * r, ms = -0.0012 + (ms0 + 0.0012) * smooth(0.002, 0.012, a);
    for (let i = 0; i < 2; i++) {
      let d = this.clothD(o[0], o[1], o[2]), hit = false; if (d < mc + bc) hit = true, this.move(o, true, this.body.h * 0.7, mc + bc * Math.exp((d - mc - bc) / bc) - d);
      d = this.skinD(o[0], o[1], o[2]); if (d < ms + bs) hit = true, this.move(o, false, this.skin.h * 0.7, ms + bs * Math.exp((d - ms - bs) / bs) - d);
      if (!hit) break;
    } return o;
  }
  move(o, cloth, e, s) {
    let x = 0, y = 0, z = 0; for (const k of K4) { const v = cloth ? this.clothD(o[0] + k[0] * e, o[1] + k[1] * e, o[2] + k[2] * e) : this.skinD(o[0] + k[0] * e, o[1] + k[1] * e, o[2] + k[2] * e); x += k[0] * v; y += k[1] * v; z += k[2] * v; }
    y += 1e-7; const l = s / Math.sqrt(x * x + y * y + z * z); o[0] += x * l; o[1] += y * l; o[2] += z * l;
  }
}

// Distances as a texture the graphics card can blend by itself (half floats).
const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
const half = v => { f32[0] = v; const b = u32[0], s = b >>> 16 & 0x8000, e = (b >>> 23 & 255) - 112, m = b & 0x7fffff; return e <= 0 ? (e < -10 ? s : s | (m | 0x800000) >> 14 - e) : s | e << 10 | m >> 13; };
export function gridTexture(g) {
  if (g.tex) return g.tex; const d = new Uint16Array(g.d.length); for (let i = 0; i < d.length; i++) d[i] = half(g.d[i]); const t = new THREE.Data3DTexture(d, g.nx, g.ny, g.nz); t.format = THREE.RedFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 2; t.generateMipmaps = false; t.needsUpdate = true; return g.tex = t;
}

// ---------- from the real client ----------
const NAMES = ['skin', 'clothing', 'cape'];
export function findBody(scene, given) {
  const out = {}; if (given) { for (const n of NAMES) if (given[n]) out[n] = given[n]; if (out.skin) return out; }
  scene.traverse(o => { if (!o.isMesh || !o.geometry?.index || o.geometry.attributes.position.count < 200) return; for (const n of NAMES) if (!out[n] && (o.name === n || o.parent?.name === n || (o.isSkinnedMesh && o.material?.name === n))) out[n] = o; }); return out.skin?.isSkinnedMesh ? out : null;
}
// From the corners in the file to rest pose in world metres. `headMatrix` tells how far the head has already moved from rest.
const restFrame = (m, headMatrix) => { const bones = m.skeleton.bones, k = Math.max(0, bones.findIndex(b => b.name === 'head')); return new THREE.Matrix4().copy(headMatrix ?? new THREE.Matrix4()).invert().multiply(bones[k].matrixWorld).multiply(m.skeleton.boneInverses[k]).multiply(m.bindMatrix); };
function restPositions(m, headMatrix) {
  const D = restFrame(m, headMatrix), p = m.geometry.attributes.position, v = new THREE.Vector3(), out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(D); out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z; } return out;
}
/** { skin, clothing, cape } as grids: from the ready-made file when it belongs to this client, otherwise worked out here. */
/** How the neck bone has moved, seen from the head: call neck(headM, chestM) each frame, gives the 12 numbers for Shell.N. */
export function neckFollower(m, headMatrix, shell) {
  const T = new THREE.Matrix4(), I = new THREE.Matrix4(), q = new THREE.Quaternion(), out = e => [e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10], e[12], e[13], e[14]], k = m?.isSkinnedMesh ? m.skeleton.bones.findIndex(b => b.name === 'neck') : -1;
  if (k >= 0) { const D = restFrame(m, headMatrix), K = new THREE.Matrix4().multiplyMatrices(m.skeleton.boneInverses[k], m.bindMatrix).multiply(D.invert()), bone = m.skeleton.bones[k]; fitNeck(m, headMatrix, shell); return headM => out(T.multiplyMatrices(bone.matrixWorld, K).invert().multiply(headM).elements); }
  const p = [0, 1.1025, -0.041], a = new THREE.Vector3(), b = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);   // no such bone: two fifths of the turn, about the root of the neck
  return (headM, chestM) => { const B = I.copy(chestM).invert().multiply(headM); q.setFromRotationMatrix(B).slerp(new THREE.Quaternion(), 0.6).invert(); a.fromArray(p); b.copy(a).applyQuaternion(q); T.compose(a.sub(b), q, one); return out(T.multiply(B).elements); };
}
// The shares are smooth steps along a slanted line. Checks the known numbers against the model, and fits them again if its bones were changed.
function fitNeck(m, headMatrix, shell) {
  const P = restPositions(m, headMatrix), si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight, names = m.skeleton.bones.map(b => b.name), ic = names.indexOf('chest'), ih = names.indexOf('head'), A = [];
  for (let i = 0; i < P.length / 3; i += 3) { const y = P[i * 3 + 1]; if (y < 1 || y > 1.22 || Math.abs(P[i * 3]) > 0.085) continue; let c = 0, h = 0; for (let k = 0; k < 4; k++) { const b = si.getComponent(i, k), w = sw.getComponent(i, k); if (b === ic) c += w; else if (b === ih) h += w; } A.push([y, P[i * 3 + 2], c, h]); } if (A.length < 100) return;
  const err = (v, d) => { let s = 0; for (const a of A) { const t = a[0] + v[4] * a[1], e = Math.abs(1 - smooth(v[0], v[1], t) - a[2]) + Math.abs(smooth(v[2], v[3], t) - a[3]); s += d ? e : e * e; } return s / A.length; };
  let v = [...shell.neckW, shell.neck[0]]; if (err(v, true) < 0.01) return; let b = err(v), st = [0.02, 0.02, 0.02, 0.02, 0.2]; for (let n = 0; n < 60; n++) { let ok = false; for (let k = 0; k < 5; k++) for (const g of [1, -1]) { const u = v.slice(); u[k] += g * st[k]; const e = err(u); if (e < b) { b = e; v = u; ok = true; } } if (!ok) st = st.map(x => x * 0.55); }
  shell.neckW = v.slice(0, 4); shell.neck[0] = v[4]; shell.neck[1] = v[3] + 0.09;
}
export const REBUILD = 'node test/hair/build-fields.mjs';
// Packed grids (gzip, seen from the first two bytes) take less than half the room. An address that ends in .gz falls back to the same file without it.
const unzip = async b => { const h = new Uint8Array(b, 0, 2); return h[0] === 0x1f && h[1] === 0x8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b; };
// `file`: where her own distance grids are, a web address or the bytes themselves; left out = src/hair/body-fields.bin.
export async function bodyFields(body, headMatrix, pause = async () => {}, file) {
  const pos = {}, out = { note: {} }, saved = await load(file), redo = []; let hands = null; for (const n of NAMES) if (body[n]) pos[n] = restPositions(body[n], headMatrix);
  for (const n of NAMES) { if (!pos[n]) continue; const s = saved?.[n], fit = s && adapt(s.grid, pos[n], s.was); if (fit) { out[n] = s.grid; out.note[n] = fit; } else redo.push(n); }
  if (redo.length) console.warn(`hair: ${typeof file === 'string' ? file : 'src/hair/body-fields.bin'} ${saved ? 'does not belong to the client.glb that is loaded (' + redo.join(', ') + ' changed)' : 'is missing'}. Working it out now, which takes a few seconds. To make it again: ${REBUILD}`);
  for (const n of redo) {
    await pause(); let m = prepareMesh(pos[n], body[n].geometry.index.array); if (n === 'skin') { hands = m.filter(p => !isHead(p)); m = m.filter(isHead); } else if (n === 'clothing') m = m.concat(hands ?? prepareMesh(pos.skin, body.skin.geometry.index.array).filter(p => !isHead(p)));
    if (n === 'clothing') m = seal(m); const [min, max, h] = BOX[n]; out[n] = buildField(m, min, max, h); if (n !== 'skin') slope(out[n], pos.skin); out.note[n] = 'made here';
  }
  if (out.cape && out.clothing) { const c = out.cape, g = out.clothing; let i = 0; for (let z = 0; z < c.nz; z++) for (let y = 0; y < c.ny; y++) for (let x = 0; x < c.nx; x++, i++) { const d = g.dist(c.x0 + x * c.h, c.y0 + y * c.h, c.z0 + z * c.h); if (d < c.d[i]) c.d[i] = d; } }   // with the cape on: whichever is nearest
  return out;
}
async function load(file) {
  try {
    let b = file; if (b instanceof ArrayBuffer) b = await unzip(b); else { const url = file ? new URL(file, document.baseURI) : new URL('./body-fields.bin', import.meta.url), get = async u => { const r = await fetch(u, { cache: 'no-cache' }); return r.ok ? unzip(await r.arrayBuffer()) : null; }; b = /\.gz$/.test(url.pathname) ? await get(url).catch(() => null) ?? await get(url.href.replace(/\.gz(?=$|[?#])/, '')) : await get(url); if (!b) return null; } const n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), out = {}; let at = 4 + n;
    for (const f of head.fields) { const g = new SdfGrid(f.min, f.max, f.h), q = new Int16Array(b, at, g.d.length); at += q.byteLength; for (let i = 0; i < q.length; i++) g.d[i] = q[i] * f.scale; const was = new Int8Array(b, at, f.corners); at += f.corners + f.corners % 2; out[f.name] = { grid: g, was }; } return out;
  } catch { return null; }
}
