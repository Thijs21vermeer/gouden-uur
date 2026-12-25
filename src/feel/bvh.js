// A small tree of boxes round the triangles of a mesh, for two questions: what does this ray hit, and what is the nearest
// point of the surface? The shape may change (a blink, a turned head): refit() keeps the tree and moves the boxes.
// All in the space of `pos`; no three.js in here, so it can be tested in node.
const LEAF = 6;
export class Bvh {
  /** pos: Float32Array xyz, idx: triangles (three indices each). Both stay the caller's; call refit() after changing pos. */
  constructor(pos, idx) {
    this.pos = pos; this.idx = Uint32Array.from(idx); const n = this.n = idx.length / 3, tri = this.tri = new Uint32Array(n), mid = new Float32Array(n * 3);
    for (let t = 0; t < n; t++) { tri[t] = t; for (let c = 0; c < 3; c++) mid[t * 3 + c] = (pos[idx[t * 3] * 3 + c] + pos[idx[t * 3 + 1] * 3 + c] + pos[idx[t * 3 + 2] * 3 + c]) / 3; }
    // node: [first or right child, count]; the left child follows its parent directly
    this.node = []; const split = (a, b) => {
      const me = this.node.length / 2; this.node.push(a, b - a); if (b - a <= LEAF) return me; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = a; i < b; i++) for (let c = 0; c < 3; c++) { const v = mid[tri[i] * 3 + c]; if (v < lo[c]) lo[c] = v; if (v > hi[c]) hi[c] = v; }
      let ax = 0; for (let c = 1; c < 3; c++) if (hi[c] - lo[c] > hi[ax] - lo[ax]) ax = c; const part = tri.subarray(a, b); part.set(Uint32Array.from(part).sort((p, q) => mid[p * 3 + ax] - mid[q * 3 + ax])); const m = (a + b) >> 1; split(a, m); const r = split(m, b); this.node[me * 2] = r; this.node[me * 2 + 1] = 0; return me;
    }; if (n) split(0, n); this.node = Int32Array.from(this.node); this.box = new Float32Array(this.node.length * 3); this.stack = new Int32Array(64); this.refit();
  }
  refit() {
    const { node, box, tri, idx, pos } = this; for (let k = node.length / 2 - 1; k >= 0; k--) {
      const o = k * 6; let a0 = 1e9, a1 = 1e9, a2 = 1e9, b0 = -1e9, b1 = -1e9, b2 = -1e9;
      if (node[k * 2 + 1]) { for (let i = node[k * 2], e = i + node[k * 2 + 1]; i < e; i++) for (let j = 0; j < 3; j++) { const v = idx[tri[i] * 3 + j] * 3, x = pos[v], y = pos[v + 1], z = pos[v + 2]; if (x < a0) a0 = x; if (x > b0) b0 = x; if (y < a1) a1 = y; if (y > b1) b1 = y; if (z < a2) a2 = z; if (z > b2) b2 = z; } }
      else { const l = (k + 1) * 6, r = node[k * 2] * 6; a0 = Math.min(box[l], box[r]); a1 = Math.min(box[l + 1], box[r + 1]); a2 = Math.min(box[l + 2], box[r + 2]); b0 = Math.max(box[l + 3], box[r + 3]); b1 = Math.max(box[l + 4], box[r + 4]); b2 = Math.max(box[l + 5], box[r + 5]); }
      box[o] = a0; box[o + 1] = a1; box[o + 2] = a2; box[o + 3] = b0; box[o + 4] = b1; box[o + 5] = b2;
    }
  }
  /** Nearest hit of the ray o + t d on the front of a triangle: { t, tri, u, v } or null. `back`: the inside counts too. */
  ray(ox, oy, oz, dx, dy, dz, far = 1e9, back = false) {
    const { node, box, tri, idx, pos, stack } = this; if (!this.n) return null; const ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12); let best = far, bt = -1, bu = 0, bv = 0, sp = 0; stack[sp++] = 0;
    while (sp) {
      const k = stack[--sp], o = k * 6; let a = (box[o] - ox) * ix, b = (box[o + 3] - ox) * ix, lo = Math.min(a, b), hi = Math.max(a, b); a = (box[o + 1] - oy) * iy; b = (box[o + 4] - oy) * iy; lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b)); a = (box[o + 2] - oz) * iz; b = (box[o + 5] - oz) * iz; lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b));
      if (hi < Math.max(lo, 0) || lo > best) continue; const n = node[k * 2 + 1]; if (!n) { stack[sp++] = node[k * 2]; stack[sp++] = k + 1; continue; }
      for (let i = node[k * 2], e = i + n; i < e; i++) {
        const t = tri[i], A = idx[t * 3] * 3, B = idx[t * 3 + 1] * 3, C = idx[t * 3 + 2] * 3, e1x = pos[B] - pos[A], e1y = pos[B + 1] - pos[A + 1], e1z = pos[B + 2] - pos[A + 2], e2x = pos[C] - pos[A], e2y = pos[C + 1] - pos[A + 1], e2z = pos[C + 2] - pos[A + 2];
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (back ? Math.abs(det) < 1e-14 : det < 1e-14) continue; const f = 1 / det, sx = ox - pos[A], sy = oy - pos[A + 1], sz = oz - pos[A + 2], u = (sx * px + sy * py + sz * pz) * f; if (u < -1e-5 || u > 1.00001) continue;
        const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (dx * qx + dy * qy + dz * qz) * f; if (v < -1e-5 || u + v > 1.00001) continue; const d = (e2x * qx + e2y * qy + e2z * qz) * f; if (d > 0 && d < best) { best = d; bt = t; bu = u; bv = v; }
      }
    } return bt < 0 ? null : { t: best, tri: bt, u: bu, v: bv };
  }
  /** Nearest point of the surface within `far`: writes xyz into out, gives { d, tri, u, v } or null. */
  near(x, y, z, far, out) {
    const { node, box, tri, idx, pos, stack } = this; if (!this.n) return null; let best = far * far, bt = -1, bu = 0, bv = 0, sp = 0; const q = this._q ??= new Float64Array(5); stack[sp++] = 0;
    const gap = k => { const o = k * 6, a = Math.max(box[o] - x, 0, x - box[o + 3]), b = Math.max(box[o + 1] - y, 0, y - box[o + 4]), c = Math.max(box[o + 2] - z, 0, z - box[o + 5]); return a * a + b * b + c * c; };
    while (sp) {
      const k = stack[--sp]; if (gap(k) >= best) continue; const n = node[k * 2 + 1]; if (!n) { const l = k + 1, r = node[k * 2]; if (gap(l) < gap(r)) { stack[sp++] = r; stack[sp++] = l; } else { stack[sp++] = l; stack[sp++] = r; } continue; }
      for (let i = node[k * 2], e = i + n; i < e; i++) { const t = tri[i]; closest(pos, idx[t * 3] * 3, idx[t * 3 + 1] * 3, idx[t * 3 + 2] * 3, x, y, z, q); const d = (q[0] - x) ** 2 + (q[1] - y) ** 2 + (q[2] - z) ** 2; if (d < best) { best = d; bt = t; bu = q[3]; bv = q[4]; if (out) { out[0] = q[0]; out[1] = q[1]; out[2] = q[2]; } } }
    } return bt < 0 ? null : { d: Math.sqrt(best), tri: bt, u: bu, v: bv };
  }
}
// closest point of triangle a b c to p; q = [x, y, z, weight of b, weight of c]
function closest(P, a, b, c, x, y, z, q) {
  const ax = P[a], ay = P[a + 1], az = P[a + 2], abx = P[b] - ax, aby = P[b + 1] - ay, abz = P[b + 2] - az, acx = P[c] - ax, acy = P[c + 1] - ay, acz = P[c + 2] - az, apx = x - ax, apy = y - ay, apz = z - az, put = (v, w) => { q[0] = ax + abx * v + acx * w; q[1] = ay + aby * v + acy * w; q[2] = az + abz * v + acz * w; q[3] = v; q[4] = w; };
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz; if (d1 <= 0 && d2 <= 0) return put(0, 0);
  const bx = x - P[b], by = y - P[b + 1], bz = z - P[b + 2], d3 = abx * bx + aby * by + abz * bz, d4 = acx * bx + acy * by + acz * bz; if (d3 >= 0 && d4 <= d3) return put(1, 0); const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return put(d1 / (d1 - d3), 0);
  const cx = x - P[c], cy = y - P[c + 1], cz = z - P[c + 2], d5 = abx * cx + aby * cy + abz * cz, d6 = acx * cx + acy * cy + acz * cz; if (d6 >= 0 && d5 <= d6) return put(0, 1); const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return put(0, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return put(1 - w, w); } const s = 1 / (va + vb + vc); return put(vb * s, vc * s);
}
