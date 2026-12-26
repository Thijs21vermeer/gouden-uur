// Exact distance to the real skin, clothing and cape. No three.js in here, so node can run it as well.
// Every connected piece of a mesh is closed first (neck opening, sleeves, eyes): the lids only decide what is inside,
// distances are always to the real surface. Two kinds of pieces need more care, see `strip` and `seal`.
import { SdfGrid } from './sdf.js';

// Joins equal corners, splits the mesh into connected pieces, closes the holes, and prepares normals for faces, edges and corners.
export function prepareMesh(pos, idx, { sink = 0.06, keep } = {}) {
  const key = new Map(), weld = new Uint32Array(pos.length / 3), P = []; for (let i = 0; i < weld.length; i++) { const k = `${Math.round(pos[i * 3] * 5e4)},${Math.round(pos[i * 3 + 1] * 5e4)},${Math.round(pos[i * 3 + 2] * 5e4)}`; let v = key.get(k); if (v === undefined) { v = P.length / 3; key.set(k, v); P.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); } weld[i] = v; }
  let n = P.length / 3; const up = Int32Array.from({ length: n }, (_, i) => i), find = a => { while (up[a] !== a) { up[a] = up[up[a]]; a = up[a]; } return a; }, F = [];
  for (let f = 0; f < idx.length; f += 3) { const a = weld[idx[f]], b = weld[idx[f + 1]], c = weld[idx[f + 2]]; if (a === b || b === c || a === c) continue; F.push(a, b, c); up[find(a)] = find(b); up[find(b)] = find(c); }
  const groups = new Map(); for (let f = 0; f < F.length; f += 3) { const r = find(F[f]); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(F[f], F[f + 1], F[f + 2]); }
  const out = []; for (const T of groups.values()) {
    if (T.length < 36) continue; const box = [9, 9, 9, -9, -9, -9]; for (const v of T) for (let c = 0; c < 3; c++) { box[c] = Math.min(box[c], P[v * 3 + c]); box[c + 3] = Math.max(box[c + 3], P[v * 3 + c]); } if (keep && !keep(box)) continue;
    const id = new Map(), p = [], t = new Array(T.length); for (let i = 0; i < T.length; i++) { let v = id.get(T[i]); if (v === undefined) { v = p.length / 3; id.set(T[i], v); p.push(P[T[i] * 3], P[T[i] * 3 + 1], P[T[i] * 3 + 2]); } t[i] = v; }
    const real = t.length / 3, E = new Map(), ek = (a, b) => a * 262144 + b; for (let f = 0; f < t.length; f += 3) for (let e = 0; e < 3; e++) E.set(ek(t[f + e], t[f + (e + 1) % 3]), f / 3);
    const next = new Map(); for (const k of E.keys()) { const a = Math.floor(k / 262144), b = k % 262144; if (!E.has(ek(b, a))) next.set(b, a); }   // the lid runs the other way round
    const loops = [], holes = []; while (next.size) { const loop = []; let a = next.keys().next().value; while (next.has(a)) { loop.push(a); const b = next.get(a); next.delete(a); a = b; } if (loop.length < 3) continue; const c = [0, 0, 0]; for (const v of loop) for (let k = 0; k < 3; k++) c[k] += p[v * 3 + k] / loop.length; let r = 0; for (const v of loop) r = Math.max(r, Math.hypot(p[v * 3] - c[0], p[v * 3 + 1] - c[1], p[v * 3 + 2] - c[2])); holes.push({ n: loop.length, c: [...c], r }); loops.push(loop); }
    const strip = holes.length === 1 && holes[0].r > 0.02 && edgeReach(p, loops[0]) < 0.07;
    if (strip) thicken(p, t, loops[0]); else loops.forEach((loop, h) => { const c = holes[h].c.slice(); if (holes[h].r > 0.035) c[1] -= sink; const m = p.length / 3; p.push(...c); for (let i = 0; i < loop.length; i++) t.push(loop[i], loop[(i + 1) % loop.length], m); });
    // normals: faces, corners weighted by angle
    const nf = t.length / 3, fn = new Float32Array(t.length), vn = new Float64Array(p.length); E.clear();
    for (let f = 0; f < nf; f++) {
      const a = t[f * 3] * 3, b = t[f * 3 + 1] * 3, c = t[f * 3 + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; fn[f * 3] = x; fn[f * 3 + 1] = y; fn[f * 3 + 2] = z;
      for (let e = 0; e < 3; e++) { const A = t[f * 3 + e] * 3, B = t[f * 3 + (e + 1) % 3] * 3, C = t[f * 3 + (e + 2) % 3] * 3, w = Math.acos(Math.max(-1, Math.min(1, ((p[B] - p[A]) * (p[C] - p[A]) + (p[B + 1] - p[A + 1]) * (p[C + 1] - p[A + 1]) + (p[B + 2] - p[A + 2]) * (p[C + 2] - p[A + 2])) / (Math.hypot(p[B] - p[A], p[B + 1] - p[A + 1], p[B + 2] - p[A + 2]) * Math.hypot(p[C] - p[A], p[C + 1] - p[A + 1], p[C + 2] - p[A + 2]) + 1e-20)))); vn[A] += x * w; vn[A + 1] += y * w; vn[A + 2] += z * w; E.set(ek(t[f * 3 + e], t[f * 3 + (e + 1) % 3]), f); }
    }
    const en = new Float32Array(nf * 9); for (let f = 0; f < nf; f++) for (let e = 0; e < 3; e++) { const o = E.get(ek(t[f * 3 + (e + 1) % 3], t[f * 3 + e])) ?? f; for (let c = 0; c < 3; c++) en[f * 9 + e * 3 + c] = fn[f * 3 + c] + fn[o * 3 + c]; }
    out.push({ p: Float32Array.from(p), t: Uint32Array.from(t), fn, vn: Float32Array.from(vn), en, n: real, all: nf, box, holes, strip });
  } return out;
}
// How far the middle of a piece lies from its open edge.
function edgeReach(p, loop) { let most = 0; for (let v = 0; v < p.length; v += 3) { let d = 1; for (const l of loop) d = Math.min(d, (p[v] - p[l * 3]) ** 2 + (p[v + 1] - p[l * 3 + 1]) ** 2 + (p[v + 2] - p[l * 3 + 2]) ** 2); if (d > most) most = d; } return Math.sqrt(most); }
// A loose strip of cloth lying on another one (stand-up collar, yoke, button placket) has one open edge all round. A lid would
// cut right through it; it gets a back instead, some way inwards, so that nothing can hide between the strip and what it lies on.
function thicken(p, t, loop, thick = 0.03) {
  const n = p.length / 3, N = new Float64Array(n * 3), F = t.length; for (let f = 0; f < F; f += 3) { const a = t[f] * 3, b = t[f + 1] * 3, c = t[f + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const v of [a, b, c]) { N[v] += x; N[v + 1] += y; N[v + 2] += z; } }
  for (let v = 0; v < n * 3; v += 3) { const l = thick / (Math.hypot(N[v], N[v + 1], N[v + 2]) || 1); p.push(p[v] - N[v] * l, p[v + 1] - N[v + 1] * l, p[v + 2] - N[v + 2] * l); }
  for (let f = 0; f < F; f += 3) t.push(t[f] + n, t[f + 2] + n, t[f + 1] + n); for (let i = 0; i < loop.length; i++) { const a = loop[i], b = loop[(i + 1) % loop.length]; t.push(a, b, b + n, a, b + n, a + n); }
}
/**
 * Garments with wide openings (neck, front, hem) become one piece without lids: how often all of them together wind round a point
 * tells what is inside. Every opening then closes like a soap film from edge to edge. Far groups of triangles count as one.
 */
export function seal(pieces) {
  const open = pieces.filter(m => !m.strip && m.holes.some(h => h.r > 0.1)); for (const m of pieces) if (m.strip) m.solid = winding(m, m.all); if (!open.length) return pieces; const join = (k, T, each = 3) => { const o = new T(open.reduce((s, m) => s + (k === 'p' || k === 'vn' ? m[k].length : m.n * each), 0)); let at = 0, v = 0; for (const m of open) { const a = k === 'p' || k === 'vn' ? m[k] : m[k].subarray(0, m.n * each); o.set(k === 't' ? a.map(i => i + v) : a, at); at += a.length; v += m.p.length / 3; } return o; };
  const n = open.reduce((s, m) => s + m.n, 0), one = { p: join('p', Float32Array), t: join('t', Uint32Array), fn: join('fn', Float32Array), vn: join('vn', Float32Array), en: join('en', Float32Array, 9), n, all: n, holes: open.flatMap(m => m.holes), box: open[0].box.map((v, k) => open.reduce((a, m) => (k < 3 ? Math.min : Math.max)(a, m.box[k]), v)) };
  one.solid = winding(one, n); return [one, ...pieces.filter(m => !open.includes(m))];
}
// Inside or not for the first n triangles, quickly: small groups of triangles that are far enough away count as one.
function winding({ p, t }, n) {
  const cell = 0.015, map = new Map(), list = [];
  for (let f = 0; f < n; f++) {
    const a = t[f * 3] * 3, b = t[f * 3 + 1] * 3, c = t[f * 3 + 2] * 3, x = (p[a] + p[b] + p[c]) / 3, y = (p[a + 1] + p[b + 1] + p[c + 1]) / 3, z = (p[a + 2] + p[b + 2] + p[c + 2]) / 3, k = Math.floor(x / cell + 512) * 1048576 + Math.floor(y / cell + 512) * 1024 + Math.floor(z / cell + 512); let g = map.get(k); if (!g) { map.set(k, g = { v: [], n: [0, 0, 0], c: [0, 0, 0], w: 0, r: 0 }); list.push(g); }
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], X = (uy * vz - uz * vy) / 2, Y = (uz * vx - ux * vz) / 2, Z = (ux * vy - uy * vx) / 2, w = Math.hypot(X, Y, Z); g.n[0] += X; g.n[1] += Y; g.n[2] += Z; g.c[0] += x * w; g.c[1] += y * w; g.c[2] += z * w; g.w += w; g.v.push(p[a], p[a + 1], p[a + 2], p[b], p[b + 1], p[b + 2], p[c], p[c + 1], p[c + 2]);
  }
  for (const g of list) { for (let k = 0; k < 3; k++) g.c[k] /= g.w || 1; for (let i = 0; i < g.v.length; i += 3) g.r = Math.max(g.r, (g.v[i] - g.c[0]) ** 2 + (g.v[i + 1] - g.c[1]) ** 2 + (g.v[i + 2] - g.c[2]) ** 2); g.r *= 5; g.v = Float64Array.from(g.v); }
  return (x, y, z) => { let w = 0; for (const g of list) { const a = g.c[0] - x, b = g.c[1] - y, c = g.c[2] - z, d = a * a + b * b + c * c; if (d > g.r) w += (g.n[0] * a + g.n[1] * b + g.n[2] * c) / (d * Math.sqrt(d) * 2); else for (let i = 0; i < g.v.length; i += 9) w += angle(g.v[i] - x, g.v[i + 1] - y, g.v[i + 2] - z, g.v[i + 3] - x, g.v[i + 4] - y, g.v[i + 5] - z, g.v[i + 6] - x, g.v[i + 7] - y, g.v[i + 8] - z); } return w > Math.PI; };
}
const angle = (ax, ay, az, bx, by, bz, cx, cy, cz) => { const A = Math.sqrt(ax * ax + ay * ay + az * az), B = Math.sqrt(bx * bx + by * by + bz * bz), C = Math.sqrt(cx * cx + cy * cy + cz * cz); return Math.atan2(ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx), A * B * C + (ax * bx + ay * by + az * bz) * C + (bx * cx + by * cy + bz * cz) * A + (cx * ax + cy * ay + cz * az) * B); };

// Signed distance from a point to one triangle: writes squared distance and side.
const R = { d2: 0, side: 0, len: 1 };
export function triangle(m, f, x, y, z) {
  const { p, t } = m, A = t[f * 3] * 3, B = t[f * 3 + 1] * 3, C = t[f * 3 + 2] * 3, ax = p[A], ay = p[A + 1], az = p[A + 2], abx = p[B] - ax, aby = p[B + 1] - ay, abz = p[B + 2] - az, acx = p[C] - ax, acy = p[C + 1] - ay, acz = p[C + 2] - az, apx = x - ax, apy = y - ay, apz = z - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz; let u, v, N, o;
  if (d1 <= 0 && d2 <= 0) { u = v = 0; N = m.vn; o = A; }
  else {
    const bpx = apx - abx, bpy = apy - aby, bpz = apz - abz, d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
    if (d3 >= 0 && d4 <= d3) { u = 1; v = 0; N = m.vn; o = B; }
    else {
      const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { u = d1 / (d1 - d3); v = 0; N = m.en; o = f * 9; }
      else {
        const cpx = apx - acx, cpy = apy - acy, cpz = apz - acz, d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
        if (d6 >= 0 && d5 <= d6) { u = 0; v = 1; N = m.vn; o = C; }
        else {
          const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { u = 0; v = d2 / (d2 - d6); N = m.en; o = f * 9 + 6; }
          else { const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { v = (d4 - d3) / (d4 - d3 + (d5 - d6)); u = 1 - v; N = m.en; o = f * 9 + 3; } else { const q = 1 / (va + vb + vc); u = vb * q; v = vc * q; N = m.fn; o = f * 3; } }
        }
      }
    }
  }
  const dx = apx - abx * u - acx * v, dy = apy - aby * u - acy * v, dz = apz - abz * u - acz * v; R.d2 = dx * dx + dy * dy + dz * dz; R.side = dx * N[o] + dy * N[o + 1] + dz * N[o + 2]; R.len = Math.sqrt(N[o] * N[o] + N[o + 1] * N[o + 1] + N[o + 2] * N[o + 2]); return R;
}

// Inside or not, beyond doubt: how often the closed piece winds round the point. Slow, for doubtful spots only.
export function inside(m, x, y, z) {
  if (m.solid) return m.solid(x, y, z); const { p, t } = m; let w = 0; for (let f = 0; f < t.length; f += 3) {
    const a = t[f] * 3, b = t[f + 1] * 3, c = t[f + 2] * 3; w += angle(p[a] - x, p[a + 1] - y, p[a + 2] - z, p[b] - x, p[b + 1] - y, p[b + 2] - z, p[c] - x, p[c + 1] - y, p[c + 2] - z);
  } return w > Math.PI;
}

// Grid of signed distances to all pieces together (the lowest counts). `exact` settles doubtful sides by winding number.
export function buildField(meshes, min, max, h, { far = 0.05, exact = false } = {}) {
  const g = new SdfGrid(min, max, h), { nx, ny, nz } = g, N = nx * ny * nz, sxy = nx * ny; g.d.fill(1); const best = new Float32Array(N), near = new Int32Array(N), side = new Int8Array(N), wall = new Float32Array(N), sure = 1.75 * h, sure2 = sure * sure, doubt = new Uint8Array(N);
  for (const m of meshes) {
    if (m.box[0] > max[0] + far || m.box[3] < min[0] - far || m.box[1] > max[1] + far || m.box[4] < min[1] - far || m.box[2] > max[2] + far || m.box[5] < min[2] - far) continue; best.fill(1e9); wall.fill(1e9); near.fill(-1); side.fill(0); const { p, t } = m, pad = sure, every = m.strip || (exact && m.solid);
    for (let f = 0; f < m.all; f++) {
      const A = t[f * 3] * 3, B = t[f * 3 + 1] * 3, C = t[f * 3 + 2] * 3; let x0 = Math.ceil((Math.min(p[A], p[B], p[C]) - pad - g.x0) / h), x1 = Math.floor((Math.max(p[A], p[B], p[C]) + pad - g.x0) / h), y0 = Math.ceil((Math.min(p[A + 1], p[B + 1], p[C + 1]) - pad - g.y0) / h), y1 = Math.floor((Math.max(p[A + 1], p[B + 1], p[C + 1]) + pad - g.y0) / h), z0 = Math.ceil((Math.min(p[A + 2], p[B + 2], p[C + 2]) - pad - g.z0) / h), z1 = Math.floor((Math.max(p[A + 2], p[B + 2], p[C + 2]) + pad - g.z0) / h);
      if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0; if (z0 < 0) z0 = 0; if (x1 >= nx) x1 = nx - 1; if (y1 >= ny) y1 = ny - 1; if (z1 >= nz) z1 = nz - 1;
      for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0, i = x0 + y * nx + z * sxy; x <= x1; x++, i++) { triangle(m, f, g.x0 + x * h, g.y0 + y * h, g.z0 + z * h); if (R.d2 < wall[i] && R.d2 < sure2) { wall[i] = R.d2; side[i] = R.side < 0 ? -1 : 1; doubt[i] = every || Math.abs(R.side) < 0.5 * R.len * Math.sqrt(R.d2) ? 1 : 0; } if (f < m.n && R.d2 < best[i]) { best[i] = R.d2; near[i] = f; } }
    }
    if (exact || m.solid) { let c = 0; for (let z = 0, i = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, i++) if (doubt[i]) { side[i] = inside(m, g.x0 + x * h, g.y0 + y * h, g.z0 + z * h) ? -1 : 1; doubt[i] = 0; c++; } g.doubtful = (g.doubtful || 0) + c; }
    if (m.solid) for (let z = 1; z < nz + 2; z += 3) for (let y = 1; y < ny + 2; y += 3) for (let x = 1; x < nx + 2; x += 3) {   // far from every wall of this piece one look per 27 spots will do
      let v = 0; for (let c = z - 1; c <= z + 1 && c < nz; c++) for (let b = y - 1; b <= y + 1 && b < ny; b++) for (let a = x - 1, i = a + b * nx + c * sxy; a <= x + 1 && a < nx; a++, i++) if (!side[i]) side[i] = v ||= m.solid(g.x0 + x * h, g.y0 + y * h, g.z0 + z * h) ? -1 : 1;
    }
    // Outside the box round a piece is outside the piece: one spot with a wrong side at its edge can not spread into the room.
    for (let z = 0, i = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, i++) { const X = g.x0 + x * h, Y = g.y0 + y * h, Z = g.z0 + z * h; if (X < m.box[0] || Y < m.box[1] || Z < m.box[2] || X > m.box[3] || Y > m.box[4] || Z > m.box[5]) side[i] = 1; }
    // Farther nodes get the nearest triangle from their neighbours, and the side too: no wall fits between two of them.
    const nb = []; for (let z = -1; z <= 1; z++) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (x + y * 3 + z * 9 < 0) nb.push(x, y, z);
    for (let pass = 0, open = 1; pass < 4 || (open && pass < 24); pass++) {
      open = 0; const s = pass % 2 ? -1 : 1, X0 = s > 0 ? 0 : nx - 1, Y0 = s > 0 ? 0 : ny - 1, Z0 = s > 0 ? 0 : nz - 1;
      for (let z = Z0; z >= 0 && z < nz; z += s) for (let y = Y0; y >= 0 && y < ny; y += s) for (let x = X0; x >= 0 && x < nx; x += s) {
        const i = x + y * nx + z * sxy; if (side[i] === 0) { let v = 0, c = 0; for (let e = 0; e < 39; e += 3) { const X = x + nb[e] * s, Y = y + nb[e + 1] * s, Z = z + nb[e + 2] * s; if (X >= 0 && Y >= 0 && Z >= 0 && X < nx && Y < ny && Z < nz) { const q = side[X + Y * nx + Z * sxy]; v += q; if (q) c++; } } if (c > (pass > 5 ? 0 : 2) && v) side[i] = v > 0 ? 1 : -1; else open++; }
        if (best[i] < sure2 || pass > 3) continue; let last = near[i];
        for (let e = 0; e < 39; e += 3) { const X = x + nb[e] * s, Y = y + nb[e + 1] * s, Z = z + nb[e + 2] * s; if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz) continue; const o = X + Y * nx + Z * sxy, f = near[o]; if (f < 0 || f === last) continue; last = f; triangle(m, f, g.x0 + x * h, g.y0 + y * h, g.z0 + z * h); if (R.d2 < best[i]) { best[i] = R.d2; near[i] = f; } }
      }
    }
    for (let i = 0; i < N; i++) { if (near[i] < 0) continue; const d = Math.sqrt(best[i]) * (side[i] || 1); if (d < g.d[i]) g.d[i] = d; }
  } return g;
}

/**
 * Hair hanging down the neck glides over the edge of a collar, it does not land on it. Fills the ledge between neck and neckline
 * with a slope: a spot counts as cloth when cloth lies straight ahead on the way down and outwards, away from the neck.
 */
export function slope(g, skin, { steep = 0.61, reach = 0.045 } = {}) {
  let x0 = 1, x1 = -1, z0 = 1, z1 = -1; for (let i = 0; i < skin.length; i += 3) if (skin[i + 1] > 1.09 && skin[i + 1] < 1.13 && Math.abs(skin[i]) < 0.08) { x0 = Math.min(x0, skin[i]); x1 = Math.max(x1, skin[i]); z0 = Math.min(z0, skin[i + 2]); z1 = Math.max(z1, skin[i + 2]); } if (x1 < x0) return g;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, si = Math.sin(steep), co = Math.cos(steep), out = [];
  for (let z = 0, i = 0; z < g.nz; z++) for (let y = 0; y < g.ny; y++) for (let x = 0; x < g.nx; x++, i++) {
    const X = g.x0 + x * g.h - cx, Y = g.y0 + y * g.h, Z = g.z0 + z * g.h - cz, r = Math.hypot(X, Z); if (r > 0.1 || r < 0.01 || Y < 1.04 || g.d[i] < 0) continue;
    const far = reach * Math.min(1, (0.1 - r) / 0.015); let d = g.d[i]; for (let t = g.h / 2; t <= far; t += g.h / 2) d = Math.min(d, g.dist(cx + X * (1 + t * si / r), Math.min(Y - t * co, g.y0 + (g.ny - 1.01) * g.h), cz + Z * (1 + t * si / r))); if (d < g.d[i]) out.push(i, d);
  } for (let k = 0; k < out.length; k += 2) g.d[out[k]] = out[k + 1]; return g;
}

// Exact distance for checking: looks the nearest triangle up in a coarse list of cells. Slower, independent of the grid.
export class MeshQuery {
  constructor(meshes, cell = 0.012, reach = 0.03) {
    this.cell = cell; this.reach = reach; this.m = meshes.map(m => { const map = new Map(); for (let f = 0; f < m.all; f++) { const A = m.t[f * 3] * 3, B = m.t[f * 3 + 1] * 3, C = m.t[f * 3 + 2] * 3, lo = c => Math.floor(Math.min(m.p[A + c], m.p[B + c], m.p[C + c]) / cell), hi = c => Math.floor(Math.max(m.p[A + c], m.p[B + c], m.p[C + c]) / cell); for (let x = lo(0); x <= hi(0); x++) for (let y = lo(1); y <= hi(1); y++) for (let z = lo(2); z <= hi(2); z++) { const k = (x + 512) * 1048576 + (y + 512) * 1024 + z + 512; if (!map.has(k)) map.set(k, []); map.get(k).push(f); } } return { m, map, deep: new Map() }; });
  }
  // Signed distance, exact up to `reach`; beyond that the reach itself, minus when it is inside.
  dist(x, y, z) {
    let d = this.reach; const c = this.cell, X = Math.floor(x / c), Y = Math.floor(y / c), Z = Math.floor(z / c), rings = Math.ceil(this.reach / c);
    for (const { m, map, deep } of this.m) {
      if (x < m.box[0] - this.reach || x > m.box[3] + this.reach || y < m.box[1] - this.reach || y > m.box[4] + this.reach || z < m.box[2] - this.reach || z > m.box[5] + this.reach) continue; let best = this.reach * this.reach, wall = best, side = 1, doubt = false, near = false;
      for (let r = 0; r <= rings; r++) { if (r > 1 && best <= ((r - 1) * c) ** 2) break; for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) { if (Math.max(Math.abs(i), Math.abs(j), Math.abs(k)) !== r) continue; const l = map.get((X + i + 512) * 1048576 + (Y + j + 512) * 1024 + Z + k + 512); if (l) for (const f of l) { triangle(m, f, x, y, z); if (R.d2 < wall) { wall = R.d2; side = R.side < 0 ? -1 : 1; near = true; doubt = Math.abs(R.side) < 0.5 * R.len * Math.sqrt(R.d2); } if (f < m.n && R.d2 < best) best = R.d2; } } }
      if (!near) { const k = (X + 512) * 1048576 + (Y + 512) * 1024 + Z + 512; if (!deep.has(k)) deep.set(k, inside(m, x, y, z)); side = deep.get(k) ? -1 : 1; }   // no wall anywhere near: the whole cell is on one side
      else if ((doubt || m.strip) && best > 1e-6) side = inside(m, x, y, z) ? -1 : 1;
      d = Math.min(d, Math.sqrt(best) * side);
    } return d;
  }
}

// Where the grids lie (rest pose, metres) and how fine they are.
export const BOX = { skin: [[-0.148, 1.03, -0.160], [0.148, 1.424, 0.172], 0.004], clothing: [[-0.27, 0.56, -0.17], [0.27, 1.16, 0.40], 0.006], cape: [[-0.47, 0.20, -0.40], [0.47, 1.18, 0.56], 0.008] };
// How far every corner of a mesh lies from the zero line of its grid, in 0.1 mm. Kept with a ready-made grid.
export const ownError = (g, pos) => Int8Array.from({ length: pos.length / 3 }, (_, i) => Math.max(-127, Math.min(127, Math.round(g.dist(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]) * 1e4))));
/**
 * Does a ready-made grid belong to this mesh? Small changes made after loading (creases ironed out by a few millimetres)
 * are worked into the grid: a corner that moved outwards pulls the surface along. Returns null when it is another mesh,
 * otherwise { moved: number of corners, most: metres }.
 */
export function adapt(g, pos, was) {
  const n = pos.length / 3; if (was.length !== n) return null; const R = 2.5, e = new Float32Array(n), far = []; let moved = 0, most = 0, used = 0;
  for (let i = 0; i < n; i++) { if (Math.abs(was[i]) > 20) continue; used++; const d = g.dist(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]) - was[i] * 1e-4, a = Math.abs(d); e[i] = d; if (a > 0.0003) moved++; if (a > most) most = a; if (a > 0.006) far.push(i); }
  if (!used || far.length > 0.04 * used) return null; if (!moved) return { moved, most };
  const N = g.d.length, sum = new Float32Array(N), w = new Float32Array(N), top = new Float32Array(N);
  for (let i = 0; i < n; i++) {
    if (Math.abs(was[i]) > 20) continue; const x = (pos[i * 3] - g.x0) * g.ih, y = (pos[i * 3 + 1] - g.y0) * g.ih, z = (pos[i * 3 + 2] - g.z0) * g.ih;
    for (let c = Math.max(0, Math.ceil(z - R)); c <= Math.min(g.nz - 1, z + R); c++) for (let b = Math.max(0, Math.ceil(y - R)); b <= Math.min(g.ny - 1, y + R); b++) for (let a = Math.max(0, Math.ceil(x - R)); a <= Math.min(g.nx - 1, x + R); a++) { const q = 1 - ((a - x) ** 2 + (b - y) ** 2 + (c - z) ** 2) / (R * R); if (q <= 0) continue; const k = q * q * q, at = a + b * g.sx + c * g.sxy; sum[at] += k * e[i]; w[at] += k; if (q > top[at]) top[at] = q; }
  }
  for (let i = 0; i < N; i++) if (w[i] > 0) g.d[i] -= sum[i] / w[i] * Math.min(1, top[i] * 2.5); return { moved, most };
}
// Which pieces count for which grid: her hands lie in her lap, so they go with the clothes (both move with the chest).
export const isHead = m => m.box[4] > 1.2;
