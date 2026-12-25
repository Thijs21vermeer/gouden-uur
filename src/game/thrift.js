// Writes her hair down in little space. A snapshot is about 16 MB, but one stroke changes only a small part of it. A save therefore holds:
//   base   everything, once at the start and again when the changes have become many
//   steps  per save the blocks that differ from the save before it, exact to the bit (lengths, colours, foam)
//   loose  where the hair hangs at this moment: always in motion, so written in full each time, in 16 bits (finer than 0.05 mm)
// What the hair module can work out from the rest (DERIVED) is not written at all; hair-bridge.js `repack` makes it again.
const LOOSE = new Set(['sim.p', 'sim.q', 'sim.r', 'sim.h', 'sim.bow']), DERIVED = new Set(['sim.n1', 'sim.texP', 'sim.texN', 'sim.texA']), STRIDE = { 'fallen.pos': 4 };
const SMALL = 1024, W = 8, FINE = 5e-5, KIND = { Float32Array, Uint8Array, Uint16Array, Int16Array, Uint32Array, Int32Array, Float64Array, Int8Array, Uint8ClampedArray };
const plain = o => o && typeof o === 'object' && Object.getPrototypeOf(o) === Object.prototype;

// takes the big arrays out: { rest, parts: { 'sim.p': array, ... } }
export function split(hair) { const parts = {}, walk = (o, path, deep) => Object.fromEntries(Object.entries(o).map(([k, v]) => { const p = path ? path + '.' + k : k; if (ArrayBuffer.isView(v) && v.byteLength >= SMALL) { parts[p] = v; return [k, { __part: p }]; } return [k, plain(v) && deep < 2 ? walk(v, p, deep + 1) : v]; })); return { rest: walk(hair, '', 0), parts }; }
export function join(rest, parts) { const walk = o => (o?.__part ? parts[o.__part] : plain(o) ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, walk(v)])) : o); return walk(rest); }

// numbers to 16 bits, each of `st` components with its own range; as they are when that would be too coarse
function thin(a, st = 1) {
  if (!(a instanceof Float32Array)) return a.slice(); const lo = Array(st).fill(Infinity), hi = Array(st).fill(-Infinity); for (let i = 0; i < a.length; i++) { const v = a[i], c = i % st; if (v !== v) return a.slice(); if (v < lo[c]) lo[c] = v; if (v > hi[c]) hi[c] = v; }
  for (let c = 0; c < st; c++) if (a.length && !((hi[c] - lo[c]) / 65535 < FINE)) return a.slice(); const o = new Uint16Array(a.length), f = lo.map((l, c) => (hi[c] > l ? 65535 / (hi[c] - l) : 0)); for (let i = 0; i < a.length; i++) { const c = i % st; o[i] = (a[i] - lo[c]) * f[c] + .5; } return { lo, hi, o };
}
function thick(t) { if (ArrayBuffer.isView(t)) return t; const st = t.lo.length, r = new Float32Array(t.o.length), f = t.lo.map((l, c) => (t.hi[c] - l) / 65535); for (let i = 0; i < r.length; i++) { const c = i % st; r[i] = t.lo[c] + t.o[i] * f[c]; } return r; }
const words = (a, n = a.byteLength >> 2) => new Uint32Array(a.buffer, a.byteOffset, n), room = o => (ArrayBuffer.isView(o) ? o.byteLength : o && typeof o === 'object' ? Object.values(o).reduce((s, v) => s + room(v), 0) : 8);

// the blocks of b that differ from a; null when nothing does
function diff(k, a, b) {
  const kind = b.constructor.name; if (!a || a.constructor !== b.constructor || b.byteLength % 4 || a.byteLength % 4) { if (a && a.length === b.length && a.every((v, i) => v === b[i])) return null; return { k, kind, all: b }; }
  const n = b.byteLength >> 2, m = Math.min(n, a.byteLength >> 2), A = words(a, m), B = words(b), hit = []; for (let i = 0; i < n; i += W) { const e = Math.min(n, i + W); if (e > m) { hit.push(i); continue; } let j = i; while (j < e && A[j] === B[j]) j++; if (j < e) hit.push(i); }
  if (!hit.length && a.length === b.length) return null; const data = new Uint32Array(hit.length * W); for (let q = 0; q < hit.length; q++) data.set(B.subarray(hit[q], Math.min(n, hit[q] + W)), q * W);
  const st = STRIDE[k]; return { k, kind, n: b.length, at: Uint32Array.from(hit), data: st ? thin(new Float32Array(data.buffer), st) : data };
}
function patch(a, d) { if (d.all) return d.all; const K = KIND[d.kind], out = new K(d.n); if (a) out.set(a.length > d.n ? a.subarray(0, d.n) : a); const src = words(thick(d.data)), B = words(out); for (let q = 0; q < d.at.length; q++) { const i = d.at[q], e = Math.min(B.length, i + W); for (let j = i; j < e; j++) B[j] = src[q * W + j - i]; } return out; }

// `was`: the parts of the last save that is certainly written, or null for a new base. A generator, so that the work can be spread over a few frames.
export function* write(parts, was, lean) {
  const loose = {}, gone = {}, base = was ? null : {}, step = was ? [] : null;
  for (const k in parts) { const a = parts[k]; if (lean && DERIVED.has(k)) { gone[k] = [a.constructor.name, a.length]; continue; } if (LOOSE.has(k)) loose[k] = thin(a); else if (base) { base[k] = a; continue; } else { const d = diff(k, was[k], a); if (d) step.push(d); } yield; }
  return { loose, gone, base, step, size: room(base || step), all: room(base || step) + room(loose) };
}
export function read(row, base, steps) { const parts = { ...base }; for (const s of steps) for (const d of s) parts[d.k] = patch(parts[d.k], d); for (const k in row.loose) parts[k] = thick(row.loose[k]); for (const k in row.gone) { const [kind, n] = row.gone[k]; parts[k] = new KIND[kind](n); } return parts; }
