// Turns a scalp mesh into guide roots, strand roots and a guide triangulation.
import { makeRng, noise3, smooth } from './math.js';

const attr = (g, ...names) => { for (const n of names) if (g.attributes[n]) return g.attributes[n]; return null; };

// Accepts a Mesh, an Object3D holding a mesh named "scalp", a BufferGeometry, or plain arrays.
export function readScalp(scalp) {
  let g = scalp, m = null;
  if (scalp.isObject3D) {
    let mesh = scalp.isMesh ? scalp : null;
    scalp.traverse(o => { if (o.isMesh && (!mesh || o.name === 'scalp')) mesh = o; });
    mesh.updateWorldMatrix(true, false); g = mesh.geometry; m = mesh.matrixWorld;
  }
  if (g.isBufferGeometry) {
    const p = g.attributes.position, n = g.attributes.normal, c = attr(g, 'color', 'COLOR_0', 'density'), z = attr(g, '_zone', '_ZONE', 'zone'), b = attr(g, '_baby', '_BABY', 'baby');
    const N = p.count, out = { count: N, pos: new Float32Array(N * 3), nor: new Float32Array(N * 3), den: new Float32Array(N), zone: new Float32Array(N), baby: new Float32Array(N) };
    const e = m ? m.elements : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    for (let i = 0; i < N; i++) {
      const x = p.getX(i), y = p.getY(i), w = p.getZ(i), a = n.getX(i), d = n.getY(i), f = n.getZ(i);
      out.pos[i * 3] = e[0] * x + e[4] * y + e[8] * w + e[12]; out.pos[i * 3 + 1] = e[1] * x + e[5] * y + e[9] * w + e[13]; out.pos[i * 3 + 2] = e[2] * x + e[6] * y + e[10] * w + e[14];
      let X = e[0] * a + e[4] * d + e[8] * f, Y = e[1] * a + e[5] * d + e[9] * f, Z = e[2] * a + e[6] * d + e[10] * f; const l = 1 / (Math.hypot(X, Y, Z) || 1);
      out.nor[i * 3] = X * l; out.nor[i * 3 + 1] = Y * l; out.nor[i * 3 + 2] = Z * l;
      out.den[i] = c ? c.getX(i) : 1; out.zone[i] = z ? z.getX(i) : 1; out.baby[i] = b ? b.getX(i) : 0;
    }
    out.idx = g.index ? new Uint32Array(g.index.array) : Uint32Array.from({ length: N }, (_, i) => i);
    return out;
  }
  const N = g.positions.length / 3;
  return { count: N, pos: g.positions, nor: g.normals, den: g.density || new Float32Array(N).fill(1), zone: g.zones || new Float32Array(N).fill(1), baby: g.baby || new Float32Array(N), idx: g.indices };
}

export function sampleScalp(sc, G, N, seed = 7) {
  const rnd = makeRng(seed), T = sc.idx.length / 3, cum = new Float64Array(T);
  let area = 0, cx = 0, cy = 0, cz = 0;
  const P = sc.pos, I = sc.idx;
  for (let t = 0; t < T; t++) {
    const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const A = 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx), d = Math.max(sc.den[I[t * 3]], sc.den[I[t * 3 + 1]], sc.den[I[t * 3 + 2]]);
    area += A * d; cum[t] = area;
    cx += A * d * (P[a] + P[b] + P[c]) / 3; cy += A * d * (P[a + 1] + P[b + 1] + P[c + 1]) / 3; cz += A * d * (P[a + 2] + P[b + 2] + P[c + 2]) / 3;
  }
  const centre = [cx / area, cy / area, cz / area];
  // One random point on the hair-bearing surface; soft irregular hairline by density and noise.
  const o = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, den: 0, zone: 0, baby: 0 };
  const draw = (threshold) => {
    for (;;) {
      const r = rnd() * area; let lo = 0, hi = T - 1;
      while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < r) lo = m + 1; else hi = m; }
      const A = I[lo * 3], B = I[lo * 3 + 1], C = I[lo * 3 + 2];
      let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = 1 - u - v;
      const mix = (arr, s, k) => arr[A * s + k] * w + arr[B * s + k] * u + arr[C * s + k] * v;
      o.den = mix(sc.den, 1, 0); o.x = mix(P, 3, 0); o.y = mix(P, 3, 1); o.z = mix(P, 3, 2);
      if (threshold > 0) { if (o.den < threshold) continue; }
      else { const e = smooth(0.04, 0.62, o.den); if (rnd() > e * (1.05 + 0.35 * noise3(o.x * 300, o.y * 300, o.z * 300)) + 0.9 * e * (1 - e) * noise3(o.x * 110 + 5, o.y * 110, o.z * 110)) continue; }   // the edge comes and goes, no ruled line
      const a = mix(sc.nor, 3, 0), b = mix(sc.nor, 3, 1), c = mix(sc.nor, 3, 2), l = 1 / Math.hypot(a, b, c);
      o.nx = a * l; o.ny = b * l; o.nz = c * l; o.baby = mix(sc.baby, 1, 0);
      o.zone = Math.round(sc.zone[w > u && w > v ? A : u > v ? B : C]);
      return o;
    }
  };
  const poisson = (n, k, threshold) => {
    const root = new Float32Array(n * 3), nor = new Float32Array(n * 3), zone = new Uint8Array(n), baby = new Float32Array(n), den = new Float32Array(n);
    let r = k * Math.sqrt(area / n), cnt = 0, fail = 0; const cell = r, grid = new Map(), key = (a, b, c) => (a + 512) * 1048576 + (b + 512) * 1024 + (c + 512);
    while (cnt < n) {
      const p = draw(threshold), a = Math.floor(p.x / cell), b = Math.floor((p.y - centre[1]) / cell), c = Math.floor(p.z / cell);
      let ok = true;
      for (let i = -1; i <= 1 && ok; i++) for (let j = -1; j <= 1 && ok; j++) for (let l = -1; l <= 1 && ok; l++) {
        const L = grid.get(key(a + i, b + j, c + l)); if (L) for (const q of L) if ((root[q * 3] - p.x) ** 2 + (root[q * 3 + 1] - p.y) ** 2 + (root[q * 3 + 2] - p.z) ** 2 < r * r) { ok = false; break; }
      }
      if (!ok) { if (++fail > 60) { r *= 0.985; fail = 0; } continue; }
      fail = 0; root.set([p.x, p.y, p.z], cnt * 3); nor.set([p.nx, p.ny, p.nz], cnt * 3); zone[cnt] = p.zone; baby[cnt] = p.baby; den[cnt] = p.den;
      const kk = key(a, b, c); if (!grid.has(kk)) grid.set(kk, []); grid.get(kk).push(cnt); cnt++;
    }
    return { root, nor, zone, baby, den };
  };
  const guides = poisson(G, 0.82, 0.3), strands = poisson(N, 0.6, 0);
  strands.fine = new Uint8Array(N); babyHairs(sc, strands, N, rnd);
  { const e = edgeDistance(sc, sc.pos, sc.count), baby = sc.baby.slice(); for (let i = 0; i < sc.count; i++) baby[i] = Math.max(baby[i], sc.den[i] < 0.02 ? 0 : 0.75 * (1 - smooth(0.004, 0.009, e[i]))); babyHairs({ ...sc, baby }, strands, N, makeRng(seed + 77)); }   // again, now all the way round, also above and behind the ears; with dice of its own, so that all other hair stays where it was
  const tri = triangulate(guides.root, G, centre);
  const loc = locate(tri, guides.root, G, strands.root, N, centre, rnd);
  return { area, centre, guides, strands, ids: loc.ids, w: loc.w, rnd };
}

// How far points on the scalp lie from the place where hair stops growing: the hairline, or the border of the scalp mesh round the ears (m).
export function edgeDistance(sc, pts, n) {
  if (!sc.edge) { const seen = new Map(), on = new Uint8Array(sc.count), I = sc.idx; for (let t = 0; t < I.length; t += 3) for (let c = 0; c < 3; c++) { const a = I[t + c], b = I[t + (c + 1) % 3], k = a < b ? a * 1048576 + b : b * 1048576 + a; seen.set(k, (seen.get(k) || 0) + 1); } for (const [k, m] of seen) if (m === 1) { on[Math.floor(k / 1048576)] = 1; on[k % 1048576] = 1; } const e = []; for (let i = 0; i < sc.count; i++) if (on[i] || sc.den[i] < 0.12) e.push(sc.pos[i * 3], sc.pos[i * 3 + 1], sc.pos[i * 3 + 2]); sc.edge = Float32Array.from(e); }
  const E = sc.edge, out = new Float32Array(n).fill(1); if (!E.length) return out; for (let i = 0; i < n; i++) { const x = pts[i * 3], y = pts[i * 3 + 1], z = pts[i * 3 + 2]; let m = 1; for (let k = 0; k < E.length; k += 3) { const d = (E[k] - x) ** 2 + (E[k + 1] - y) ** 2 + (E[k + 2] - z) ** 2; if (d < m) m = d; } out[i] = Math.sqrt(m); } return out;
}
// Short, fine hairs along the edge of the hairline, thinning out into the skin of forehead, temples and neck. They take the
// place of every 20th strand, spread over the whole list, so some of them stay however few hairs are drawn.
function babyHairs(sc, st, N, rnd) {
  const T = sc.idx.length / 3, I = sc.idx, P = sc.pos, cum = new Float64Array(T); let sum = 0; for (let t = 0; t < T; t++) { const a = I[t * 3], b = I[t * 3 + 1], c = I[t * 3 + 2], e = (i, j, k) => P[i * 3 + k] - P[j * 3 + k], ux = e(b, a, 0), uy = e(b, a, 1), uz = e(b, a, 2), vx = e(c, a, 0), vy = e(c, a, 1), vz = e(c, a, 2); sum += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) * Math.max(sc.baby[a], sc.baby[b], sc.baby[c]); cum[t] = sum; } if (!(sum > 0)) return;
  for (let s = 9; s < N; s += 20) for (let tries = 0; tries < 200; tries++) {
    const r = rnd() * sum; let lo = 0, hi = T - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < r) lo = m + 1; else hi = m; } const A = I[lo * 3], B = I[lo * 3 + 1], C = I[lo * 3 + 2]; let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = 1 - u - v, mix = (a, k, c) => a[A * k + c] * w + a[B * k + c] * u + a[C * k + c] * v;
    const x = mix(P, 3, 0), y = mix(P, 3, 1), z = mix(P, 3, 2), b = mix(sc.baby, 1, 0), tuft = 0.55 + 0.9 * noise3(x * 140, y * 140 + 3, z * 140); if (rnd() > b * tuft) continue;
    const nx = mix(sc.nor, 3, 0), ny = mix(sc.nor, 3, 1), nz = mix(sc.nor, 3, 2), l = 1 / Math.hypot(nx, ny, nz); st.root.set([x, y, z], s * 3); st.nor.set([nx * l, ny * l, nz * l], s * 3); st.baby[s] = b; st.den[s] = mix(sc.den, 1, 0); st.zone[s] = Math.round(sc.zone[w > u && w > v ? A : u > v ? B : C]); st.fine[s] = 1; break;
  }
}

// Stereographic projection from a point below the chin, where no hair grows.
function project(root, n, c) {
  const out = new Float64Array(n * 2), ax = 0, ay = -0.86, az = 0.51;       // pole direction
  // orthonormal basis around the pole
  const ux = 1, uy = 0, uz = 0, vx = ay * 0 - az * 0, vy = az * 1, vz = -ay * 1;
  for (let i = 0; i < n; i++) {
    let x = root[i * 3] - c[0], y = root[i * 3 + 1] - c[1], z = root[i * 3 + 2] - c[2]; const l = 1 / Math.hypot(x, y, z); x *= l; y *= l; z *= l;
    const d = x * ax + y * ay + z * az, s = 1 / Math.max(0.02, 1 - d);
    out[i * 2] = (x * ux + y * uy + z * uz) * s; out[i * 2 + 1] = (x * vx + y * vy + z * vz) * s;
  }
  return out;
}
function triangulate(root, n, c) {
  const p = project(root, n, c), xs = new Float64Array(n * 2 + 6); xs.set(p); const R = 1e3;
  xs.set([-R, -R, R, -R, 0, R], n * 2);
  let tris = [];
  const mk = (a, b, d) => {
    const ax = xs[a * 2], ay = xs[a * 2 + 1], bx = xs[b * 2] - ax, by = xs[b * 2 + 1] - ay, dx = xs[d * 2] - ax, dy = xs[d * 2 + 1] - ay, D = 2 * (bx * dy - by * dx);
    const ux = (dy * (bx * bx + by * by) - by * (dx * dx + dy * dy)) / D, uy = (bx * (dx * dx + dy * dy) - dx * (bx * bx + by * by)) / D;
    return { a, b, c: d, x: ax + ux, y: ay + uy, r: ux * ux + uy * uy };
  };
  tris.push(mk(n, n + 1, n + 2));
  for (let i = 0; i < n; i++) {
    const x = xs[i * 2], y = xs[i * 2 + 1], keep = [], edges = new Map();
    for (const t of tris) {
      const dx = x - t.x, dy = y - t.y;
      if (dx * dx + dy * dy < t.r) for (const [a, b] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) { const k = a < b ? a * 65536 + b : b * 65536 + a; edges.has(k) ? edges.set(k, null) : edges.set(k, [a, b]); }
      else keep.push(t);
    }
    for (const e of edges.values()) if (e) keep.push(mk(e[0], e[1], i));
    tris = keep;
  }
  return { p, tris: tris.filter(t => t.a < n && t.b < n && t.c < n) };
}
function locate(tri, gRoot, G, sRoot, N, c, rnd) {
  const q = project(sRoot, N, c), p = tri.p; let mn = [1e9, 1e9], mx = [-1e9, -1e9];
  for (let i = 0; i < G; i++) for (let k = 0; k < 2; k++) { mn[k] = Math.min(mn[k], p[i * 2 + k]); mx[k] = Math.max(mx[k], p[i * 2 + k]); }
  const B = 72, sx = B / (mx[0] - mn[0] + 1e-9), sy = B / (mx[1] - mn[1] + 1e-9), bins = Array.from({ length: B * B }, () => []), gbin = Array.from({ length: B * B }, () => []);
  const bx = x => Math.max(0, Math.min(B - 1, Math.floor((x - mn[0]) * sx))), by = y => Math.max(0, Math.min(B - 1, Math.floor((y - mn[1]) * sy)));
  tri.tris.forEach((t, i) => {
    const X = [p[t.a * 2], p[t.b * 2], p[t.c * 2]], Y = [p[t.a * 2 + 1], p[t.b * 2 + 1], p[t.c * 2 + 1]];
    for (let x = bx(Math.min(...X)); x <= bx(Math.max(...X)); x++) for (let y = by(Math.min(...Y)); y <= by(Math.max(...Y)); y++) bins[x + y * B].push(i);
  });
  for (let i = 0; i < G; i++) gbin[bx(p[i * 2]) + by(p[i * 2 + 1]) * B].push(i);
  const ids = new Int32Array(N * 3), w = new Float32Array(N * 3), d3 = (s, g) => Math.hypot(sRoot[s * 3] - gRoot[g * 3], sRoot[s * 3 + 1] - gRoot[g * 3 + 1], sRoot[s * 3 + 2] - gRoot[g * 3 + 2]);
  for (let s = 0; s < N; s++) {
    const x = q[s * 2], y = q[s * 2 + 1]; let best = null;
    for (const ti of bins[bx(x) + by(y) * B]) {
      const t = tri.tris[ti], ax = p[t.a * 2], ay = p[t.a * 2 + 1], b1 = p[t.b * 2] - ax, b2 = p[t.b * 2 + 1] - ay, c1 = p[t.c * 2] - ax, c2 = p[t.c * 2 + 1] - ay, D = b1 * c2 - b2 * c1;
      const u = ((x - ax) * c2 - (y - ay) * c1) / D, v = (b1 * (y - ay) - b2 * (x - ax)) / D;
      if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) { best = [[t.a, 1 - u - v], [t.b, u], [t.c, v]]; break; }
    }
    if (!best) {                                      // outside the outer guides: nearest three
      const X = bx(x), Y = by(y), cand = [];
      for (let r = 1; r < B && (cand.length < 3 || (r < 9 && cand.length < 6)); r++) { cand.length = 0; for (let i = Math.max(0, X - r); i <= Math.min(B - 1, X + r); i++) for (let j = Math.max(0, Y - r); j <= Math.min(B - 1, Y + r); j++) cand.push(...gbin[i + j * B]); }
      cand.sort((a, b) => d3(s, a) - d3(s, b)); best = cand.slice(0, 3).map(g => [g, 1 / (d3(s, g) ** 2 + 1e-8)]);
    }
    let sum = 0; for (const e of best) { const d = d3(s, e[0]); if (d > 0.022) e[1] *= Math.exp(-((d - 0.022) / 0.006)); e[1] = Math.max(e[1], 1e-6); sum += e[1]; }
    best.sort((a, b) => b[1] - a[1]);
    for (let k = 0; k < 3; k++) { ids[s * 3 + k] = best[k][0]; w[s * 3 + k] = best[k][1] / sum; }
  }
  return { ids, w };
}
