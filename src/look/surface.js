import * as THREE from 'three';

/*
 * Her face as the processor sees it: which triangle lies under the pointer, which is nearest to a point, and where a spot
 * on the skin is now that she breathes, talks and moves. Positions called `rest` are in the pose of the file, in metres.
 *
 *   surf.pick(ray)            -> hit or null      surf.nearest(rest)  -> hit      surf.frame(hit, out) brings point and normal up to date
 *   hit = { point, normal, uv, rest, restNormal, tri: [a,b,c], bar: [u,v,w], face, zone, part: 'skin', bone: 'head' }
 */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export class Surface {
  constructor({ mesh, deform, eyes, headMatrix }) {
    this.mesh = mesh; this.deform = deform; this.headMatrix = headMatrix; this.mid = eyes.mid.clone(); this.gap = eyes.gap;
    const g = mesh.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, I = g.index, n = P.count, m = mesh.isSkinnedMesh ? mesh.bindMatrix : new THREE.Matrix4(), v = V();
    const pos = this.pos = new Float32Array(n * 3), nor = this.nor = new Float32Array(n * 3), uv = this.uv = new Float32Array(n * 2), nm = new THREE.Matrix3().setFromMatrix4(m);
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m).toArray(pos, i * 3); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(nor, i * 3); uv[i * 2] = U.getX(i); uv[i * 2 + 1] = U.getY(i); }
    const idx = this.index = new Uint32Array(I.count); for (let i = 0; i < I.count; i++) idx[i] = I.getX(i);
    this.count = idx.length / 3; this.build();
  }

  // ---- a tree of boxes over the triangles of head and neck
  build() {
    const { pos, index } = this, list = []; for (let t = 0; t < this.count; t++) { const y = pos[index[t * 3] * 3 + 1]; if (y > this.mid.y - 0.26) list.push(t); }
    const T = this.order = Uint32Array.from(list), n = T.length, c = new Float32Array(this.count * 3); for (const t of list) for (let k = 0; k < 3; k++) c[t * 3 + k] = (pos[index[t * 3] * 3 + k] + pos[index[t * 3 + 1] * 3 + k] + pos[index[t * 3 + 2] * 3 + k]) / 3;
    const box = [], link = [], make = (a, b) => {
      const id = link.length / 2, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; link.push(0, 0); for (let i = a; i < b; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) { const x = pos[index[T[i] * 3 + j] * 3 + k]; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; }
      box[id] = [...lo, ...hi]; if (b - a <= 6) { link[id * 2] = -a - 1; link[id * 2 + 1] = b - a; return id; }
      const s = hi.map((h, k) => h - lo[k]), k = s[0] > s[1] && s[0] > s[2] ? 0 : s[1] > s[2] ? 1 : 2; const part = T.slice(a, b).sort((p, q) => c[p * 3 + k] - c[q * 3 + k]); T.set(part, a); const mid = (a + b) >> 1;
      const l = make(a, mid), r = make(mid, b); link[id * 2] = l; link[id * 2 + 1] = r; return id;
    };
    make(0, n); this.box = Float32Array.from(box.flat()); this.link = Int32Array.from(link);
  }

  /** First triangle of the rest shape along a ray in rest space: [distance, triangle, u, v]. */
  cast(ox, oy, oz, dx, dy, dz, far = 1e9) {
    const { box, link, order, index, pos } = this, st = this._st ??= new Int32Array(64); let sp = 1, best = far, bt = -1, bu = 0, bv = 0; st[0] = 0; const ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12);
    while (sp) {
      const id = st[--sp], b = id * 6; let a0 = (box[b] - ox) * ix, a1 = (box[b + 3] - ox) * ix, t0 = Math.min(a0, a1), t1 = Math.max(a0, a1); a0 = (box[b + 1] - oy) * iy; a1 = (box[b + 4] - oy) * iy; t0 = Math.max(t0, Math.min(a0, a1)); t1 = Math.min(t1, Math.max(a0, a1)); a0 = (box[b + 2] - oz) * iz; a1 = (box[b + 5] - oz) * iz; t0 = Math.max(t0, Math.min(a0, a1)); t1 = Math.min(t1, Math.max(a0, a1));
      if (t1 < Math.max(t0, 0) || t0 > best) continue; const l = link[id * 2];
      if (l >= 0) { st[sp++] = l; st[sp++] = link[id * 2 + 1]; continue; }
      for (let i = -l - 1, e = i + link[id * 2 + 1]; i < e; i++) {
        const t = order[i], A = index[t * 3] * 3, B = index[t * 3 + 1] * 3, C = index[t * 3 + 2] * 3, ax = pos[A], ay = pos[A + 1], az = pos[A + 2], e1x = pos[B] - ax, e1y = pos[B + 1] - ay, e1z = pos[B + 2] - az, e2x = pos[C] - ax, e2y = pos[C + 1] - ay, e2z = pos[C + 2] - az;
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (det < 1e-14) continue;                 // from the front only
        const f = 1 / det, sx = ox - ax, sy = oy - ay, sz = oz - az, u = f * (sx * px + sy * py + sz * pz); if (u < -1e-6 || u > 1.000001) continue;
        const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = f * (dx * qx + dy * qy + dz * qz); if (v < -1e-6 || u + v > 1.000001) continue; const d = f * (e2x * qx + e2y * qy + e2z * qz); if (d > 0 && d < best) { best = d; bt = t; bu = u; bv = v; }
      }
    }
    return bt < 0 ? null : [best, bt, bu, bv];
  }

  /** Nearest point of the rest shape: [distance, triangle, u, v]. */
  near(x, y, z, far = 0.05) {
    const { box, link, order, index, pos } = this, st = [0]; let best = far * far, r = null;
    const out = id => { const b = id * 6, a = Math.max(box[b] - x, 0, x - box[b + 3]), c = Math.max(box[b + 1] - y, 0, y - box[b + 4]), d = Math.max(box[b + 2] - z, 0, z - box[b + 5]); return a * a + c * c + d * d; };
    while (st.length) {
      const id = st.pop(); if (out(id) >= best) continue; const l = link[id * 2]; if (l >= 0) { const q = link[id * 2 + 1]; if (out(l) < out(q)) st.push(q, l); else st.push(l, q); continue; }
      for (let i = -l - 1, e = i + link[id * 2 + 1]; i < e; i++) {
        const t = order[i], A = index[t * 3] * 3, B = index[t * 3 + 1] * 3, C = index[t * 3 + 2] * 3, abx = pos[B] - pos[A], aby = pos[B + 1] - pos[A + 1], abz = pos[B + 2] - pos[A + 2], acx = pos[C] - pos[A], acy = pos[C + 1] - pos[A + 1], acz = pos[C + 2] - pos[A + 2], apx = x - pos[A], apy = y - pos[A + 1], apz = z - pos[A + 2];
        const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz; let u, v;
        if (d1 <= 0 && d2 <= 0) { u = v = 0; } else {
          const bpx = x - pos[B], bpy = y - pos[B + 1], bpz = z - pos[B + 2], d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
          if (d3 >= 0 && d4 <= d3) { u = 1; v = 0; } else {
            const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { u = d1 / (d1 - d3); v = 0; } else {
              const cpx = x - pos[C], cpy = y - pos[C + 1], cpz = z - pos[C + 2], d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
              if (d6 >= 0 && d5 <= d6) { u = 0; v = 1; } else {
                const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { u = 0; v = d2 / (d2 - d6); } else {
                  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { v = (d4 - d3) / (d4 - d3 + d5 - d6); u = 1 - v; } else { const s = 1 / (va + vb + vc); u = vb * s; v = vc * s; }
                }
              }
            }
          }
        }
        const qx = apx - abx * u - acx * v, qy = apy - aby * u - acy * v, qz = apz - abz * u - acz * v, d = qx * qx + qy * qy + qz * qz; if (d < best) { best = d; r = [0, t, u, v]; }
      }
    }
    if (r) r[0] = Math.sqrt(best); return r;
  }

  hit(t, u, v) {
    const { index, pos, nor, uv } = this, tri = [index[t * 3], index[t * 3 + 1], index[t * 3 + 2]], bar = [1 - u - v, u, v], mix = (a, s, k) => a[tri[0] * s + k] * bar[0] + a[tri[1] * s + k] * bar[1] + a[tri[2] * s + k] * bar[2];
    const h = { face: t, tri, bar, rest: V(mix(pos, 3, 0), mix(pos, 3, 1), mix(pos, 3, 2)), restNormal: V(mix(nor, 3, 0), mix(nor, 3, 1), mix(nor, 3, 2)).normalize(), uv: new THREE.Vector2(mix(uv, 2, 0), mix(uv, 2, 1)), point: V(), normal: V(), part: 'skin', bone: 'head' };
    h.zone = this.zoneOf(h.rest); return this.frame(h);
  }
  /** Where the spot is now: bones, face shapes and breathing included (not the lids, which roll over the eye). */
  frame(h, out = h) {
    const m = this.mesh, d = this.deform, P = V(), N = V(), a = V(), b = V(); out.point ??= V(); out.normal ??= V(); out.point.set(0, 0, 0); out.normal.set(0, 0, 0);
    if (!d) { out.point.copy(h.rest).applyMatrix4(this.headMatrix); out.normal.copy(h.restNormal).transformDirection(this.headMatrix); return out; }
    const g = d.points.geometry, mp = g.morphAttributes.position, mn = g.morphAttributes.normal, f = m.morphTargetInfluences, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    for (let k = 0; k < 3; k++) {
      const i = h.tri[k], w = h.bar[k]; if (!w) continue; P.fromBufferAttribute(g.attributes.position, i); N.fromBufferAttribute(g.attributes.normal, i);
      for (let q = 0; q < f.length; q++) if (f[q] > 1e-4) { P.addScaledVector(a.fromBufferAttribute(mp[q], i), f[q]); if (mn) N.addScaledVector(a.fromBufferAttribute(mn[q], i), f[q]); }
      if (d.skin) { b.set(0, 0, 0); for (let j = 0; j < 4; j++) { const s = sw.getComponent(i, j); if (s) b.addScaledVector(a.copy(P).applyMatrix4(d.bones[si.getComponent(i, j)]), s); } P.copy(b); N.transformDirection(d.bones[si.getComponent(i, 0)]); }
      out.point.addScaledVector(P, w); out.normal.addScaledVector(N, w);
    }
    out.point.applyMatrix4(m.matrixWorld); out.normal.transformDirection(m.matrixWorld); return out;
  }
  pick(ray, far = 5) { const inv = this._inv ??= new THREE.Matrix4(), o = V().copy(ray.origin).applyMatrix4(inv.copy(this.headMatrix).invert()), d = V().copy(ray.direction).transformDirection(inv), r = this.cast(o.x, o.y, o.z, d.x, d.y, d.z, far); return r && Object.assign(this.hit(r[1], r[2], r[3]), { distance: r[0] }); }
  nearest(p, far) { const r = this.near(p.x, p.y, p.z, far); return r && this.hit(r[1], r[2], r[3]); }
  /** How far each expression moves this spot at full strength, in metres: { name: metres }. */
  sway(h) {
    const d = this.deform, out = {}; if (!d) return out; const mp = d.points.geometry.morphAttributes.position, D = d.points.morphTargetDictionary || this.mesh.morphTargetDictionary, a = V(), s = V();
    for (const n in D) { s.set(0, 0, 0); for (let k = 0; k < 3; k++) s.addScaledVector(a.fromBufferAttribute(mp[D[n]], h.tri[k]), h.bar[k]); out[n] = s.length(); } return out;
  }
  toRest(world, out = V()) { return out.copy(world).applyMatrix4((this._inv ??= new THREE.Matrix4()).copy(this.headMatrix).invert()); }
  toWorld(rest, out = V()) { return out.copy(rest).applyMatrix4(this.headMatrix); }
  dirToRest(d, out = V()) { return out.copy(d).transformDirection((this._inv ??= new THREE.Matrix4()).copy(this.headMatrix).invert()); }
  dirToWorld(d, out = V()) { return out.copy(d).transformDirection(this.headMatrix); }

  // ---- parts of the face, as egg shapes in units of the distance between her eyes, x to her left
  zone(name) { const z = ZONES[name]; return z && { name, centre: V(z[0], z[1], z[2]).multiplyScalar(this.gap).add(this.mid), radii: V(z[3], z[4], z[5]).multiplyScalar(this.gap) }; }
  inZone(name, p) { const z = ZONES[name]; if (!z) return 0; const x = ((p.x - this.mid.x) / this.gap - z[0]) / z[3], y = ((p.y - this.mid.y) / this.gap - z[1]) / z[4], q = ((p.z - this.mid.z) / this.gap - z[2]) / z[5]; return Math.max(0, 1 - Math.sqrt(x * x + y * y + q * q)); }
  zoneOf(p) { let best = 0, name = null; for (const k in ZONES) { const w = this.inZone(k, p) * (SMALL.has(k) ? 3 : 1); if (w > best) { best = w; name = k; } } return name; }
}

const both = (n, [x, ...r]) => ({ [n + '_L']: [x, ...r], [n + '_R']: [-x, ...r] });
export const ZONES = {
  forehead: [0, 0.98, 0.18, 1.0, 0.56, 0.75], nose: [0, -0.50, 0.68, 0.30, 0.62, 0.62], chin: [0, -1.72, 0.25, 0.62, 0.36, 0.65], lip: [0, -1.13, 0.42, 0.52, 0.24, 0.6],
  ...both('cheek', [0.80, -0.82, 0.02, 0.52, 0.66, 0.85]), ...both('under_eye', [0.52, -0.27, 0.18, 0.40, 0.17, 0.5]), ...both('brow', [0.55, 0.40, 0.22, 0.52, 0.16, 0.5]), ...both('lid', [0.5, 0.07, 0.18, 0.34, 0.17, 0.4])
};
const SMALL = new Set(['lip', 'under_eye_L', 'under_eye_R', 'brow_L', 'brow_R', 'lid_L', 'lid_R']);
