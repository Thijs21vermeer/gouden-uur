import * as THREE from 'three';

/*
 * assets/hands/glove.bin: the finished shape of the glove, worked out once by test/nagels/handschoen.mjs with gloveShape() of gloves.js.
 * It also holds the little that the gloves need of hand.glb, so a treatment with gloves only does not load that file at all.
 *
 * 'GLV1', length of the header, header (JSON), then the arrays, each at a multiple of four bytes:
 *   pos  uint16 x 3   the hand, spread over header.box[0] (steps of about 4 micrometres); the sleeve after it over box[1]
 *   nor  int16 x 3    uv uint16 x 2    kind uint8    si uint8 x 4    sw uint8 x 4
 *   ix   uint16 (uint32 when header.wide: more than 65535 points)   the triangles of the hand; ixs uint32 those of the sleeve
 *   rest uint16 x 3 over box[2] and restn int8 x 3: the hand as it was drawn, for the folds in the rubber
 */
const MAGIC = 0x31564c47, r7 = v => Math.round(v * 1e7) / 1e7, arr = v => v.toArray().map(r7);
const scaled = (a, by) => { const o = new Float32Array(a); for (let i = 0; i < o.length; i++) o[i] *= by; return o; };
const V = a => new THREE.Vector3(...a), Q = a => new THREE.Quaternion(...a);
const boxOf = (a, from, to) => { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = from; i < to; i++) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], a[i * 3 + c]); hi[c] = Math.max(hi[c], a[i * 3 + c]); } return { lo, step: hi.map((h, c) => (h - lo[c]) / 65535 || 1e-9) }; };
const squeeze = (a, box, out, from, to) => { for (let i = from; i < to; i++) for (let c = 0; c < 3; c++) out[i * 3 + c] = Math.round((a[i * 3 + c] - box.lo[c]) / box.step[c]); };
const open = (a, box, out, from, to) => { const [x, y, z] = box.lo, [u, v, w] = box.step; for (let i = from * 3; i < to * 3; i += 3) { out[i] = x + a[i] * u; out[i + 1] = y + a[i + 1] * v; out[i + 2] = z + a[i + 2] * w; } };

export function packGlove({ S, G, pads }, mark = '') {
  const A = G.attributes, m = A.position.count, n = S.geometry.attributes.position.count, ix = G.index.array, R = S.rest.attributes, tri = S.geometry.index.count;
  const box = [boxOf(A.position.array, 0, n), boxOf(A.position.array, n, m), boxOf(R.position.array, 0, n)], pos = new Uint16Array(m * 3), rest = new Uint16Array(n * 3); squeeze(A.position.array, box[0], pos, 0, n); squeeze(A.position.array, box[1], pos, n, m); squeeze(R.position.array, box[2], rest, 0, n);
  const restn = new Int8Array(n * 3); for (let i = 0; i < n; i++) { restn[i * 3] = Math.round(R.normal.getX(i) * 127); restn[i * 3 + 1] = Math.round(R.normal.getY(i) * 127); restn[i * 3 + 2] = Math.round(R.normal.getZ(i) * 127); }
  const parts = { pos, nor: Int16Array.from(A.normal.array, v => Math.round(v * 32767)), uv: Uint16Array.from(A.uv.array, v => Math.round(Math.min(1, Math.max(0, v)) * 65535)), kind: Uint8Array.from(A.aKind.array, v => Math.round(v * 255)), si: Uint8Array.from(A.skinIndex.array), sw: Uint8Array.from(A.skinWeight.array, v => Math.round(v * 255)), ix: (n > 65535 ? Uint32Array : Uint16Array).from(ix.slice(0, tri)), ixs: Uint32Array.from(ix.slice(tri)), rest, restn };
  const info = S.info, head = { mark, n, m, wide: n > 65535, box, at: {}, info: { bones: info.bones, dorsal: info.dorsal, joints: { base: info.joints.base }, nails: { base: info.nails.base } }, frames: {}, joints: {}, nails: {}, pads: {} };
  for (const b in S.frames) head.frames[b] = [arr(S.frames[b].p), arr(S.frames[b].q)]; for (const j in S.joints) head.joints[j] = arr(S.joints[j]);
  for (const f in S.nails) { const N = S.nails[f]; head.nails[f] = { o: arr(N.o), x: arr(N.x), y: arr(N.y), z: arr(N.z), w: N.w, L: N.L, R: N.R, RL: N.RL }; }
  for (const f in pads) { head.pads[f] = {}; for (const k in pads[f]) { const p = pads[f][k]; head.pads[f][k] = [arr(p.p), arr(p.d), arr(p.y), arr(p.x)]; } }
  let o = 0; for (const k in parts) { head.at[k] = [o, parts[k].length]; o += (parts[k].byteLength + 3) & ~3; }
  let text = JSON.stringify(head); text += ' '.repeat((4 - text.length % 4) % 4); const buf = new ArrayBuffer(8 + text.length + o), D = new DataView(buf); D.setUint32(0, MAGIC, true); D.setUint32(4, text.length, true); new Uint8Array(buf, 8, text.length).set(new TextEncoder().encode(text));
  for (const k in parts) new Uint8Array(buf, 8 + text.length + head.at[k][0], parts[k].byteLength).set(new Uint8Array(parts[k].buffer, parts[k].byteOffset, parts[k].byteLength)); return buf;
}
/** Gives the same as gloveShape(): { S, G, pads }; null when it is not such a file. */
export function readGlove(buf) {
  const D = new DataView(buf); if (buf.byteLength < 64 || D.getUint32(0, true) !== MAGIC) return null; const len = D.getUint32(4, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, len))), get = (k, T) => new T(buf, 8 + len + h.at[k][0], h.at[k][1]), { n, m } = h;
  const pos = new Float32Array(m * 3), nor = scaled(get('nor', Int16Array), 1 / 32767), uv = scaled(get('uv', Uint16Array), 1 / 65535), q = get('pos', Uint16Array), index = new Uint32Array(h.at.ix[1] + h.at.ixs[1]), at = (a, k, norm) => new THREE.BufferAttribute(a, k, norm);
  open(q, h.box[0], pos, 0, n); open(q, h.box[1], pos, n, m); index.set(get('ix', h.wide ? Uint32Array : Uint16Array)); index.set(get('ixs', Uint32Array), h.at.ix[1]);
  const G = new THREE.BufferGeometry(); G.setIndex(at(index, 1)); G.setAttribute('position', at(pos, 3)); G.setAttribute('normal', at(nor, 3)); G.setAttribute('uv', at(uv, 2)); G.setAttribute('aKind', at(scaled(get('kind', Uint8Array), 1 / 255), 1)); G.setAttribute('skinIndex', at(get('si', Uint8Array).slice(), 4)); G.setAttribute('skinWeight', at(get('sw', Uint8Array).slice(), 4, true)); G.computeBoundingSphere();
  const base = new Float32Array(n * 3), bn = scaled(get('restn', Int8Array), 1 / 127), rest = new THREE.BufferGeometry(); open(get('rest', Uint16Array), h.box[2], base, 0, n); rest.setIndex(at(get('ix', h.wide ? Uint32Array : Uint16Array).slice(), 1)); rest.setAttribute('position', at(base, 3)); rest.setAttribute('normal', at(bn, 3)); rest.setAttribute('uv', at(uv.slice(0, n * 2), 2));
  const S = { rest, info: h.info, frames: {}, joints: {}, nails: {} }, pads = {}; for (const b in h.frames) S.frames[b] = { p: V(h.frames[b][0]), q: Q(h.frames[b][1]).normalize() }; for (const j in h.joints) S.joints[j] = V(h.joints[j]);
  for (const f in h.nails) { const N = h.nails[f]; S.nails[f] = { ...N, o: V(N.o), x: V(N.x), y: V(N.y), z: V(N.z) }; }
  for (const f in h.pads) { pads[f] = {}; for (const k in h.pads[f]) { const [p, d, y, x] = h.pads[f][k]; pads[f][k] = { p: V(p), d: V(d), y: V(y), x: V(x) }; } } return { S, G, pads };
}
