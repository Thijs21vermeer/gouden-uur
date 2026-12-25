// Signed distance grid. Built once from ellipsoids, capsules and (for the scalp) a surface mesh,
// then sampled thousands of times per step for collision, layering and grooming.
export class SdfGrid {
  constructor(min, max, h) {
    this.h = h; this.ih = 1 / h;
    this.x0 = min[0]; this.y0 = min[1]; this.z0 = min[2];
    this.nx = Math.ceil((max[0] - min[0]) / h) + 1;
    this.ny = Math.ceil((max[1] - min[1]) / h) + 1;
    this.nz = Math.ceil((max[2] - min[2]) / h) + 1;
    this.sx = this.nx; this.sxy = this.nx * this.ny;
    this.d = new Float32Array(this.nx * this.ny * this.nz).fill(1);
    this.gx = 0; this.gy = 1; this.gz = 0;
  }
  fill(fn) {
    let i = 0;
    for (let z = 0; z < this.nz; z++) for (let y = 0; y < this.ny; y++) for (let x = 0; x < this.nx; x++)
      this.d[i++] = fn(this.x0 + x * this.h, this.y0 + y * this.h, this.z0 + z * this.h);
    return this;
  }
  // Distance only.
  dist(x, y, z) {
    const fx = (x - this.x0) * this.ih, fy = (y - this.y0) * this.ih, fz = (z - this.z0) * this.ih;
    if (fx < 0 || fy < 0 || fz < 0 || fx >= this.nx - 1 || fy >= this.ny - 1 || fz >= this.nz - 1) return 1;
    const ix = fx | 0, iy = fy | 0, iz = fz | 0, u = fx - ix, v = fy - iy, w = fz - iz;
    const d = this.d, i = ix + iy * this.sx + iz * this.sxy, sx = this.sx, sz = this.sxy;
    const a = d[i] + (d[i + 1] - d[i]) * u, b = d[i + sx] + (d[i + sx + 1] - d[i + sx]) * u;
    const c = d[i + sz] + (d[i + sz + 1] - d[i + sz]) * u, e = d[i + sz + sx] + (d[i + sz + sx + 1] - d[i + sz + sx]) * u;
    const p = a + (b - a) * v, q = c + (e - c) * v;
    return p + (q - p) * w;
  }
  // Distance plus the unit gradient in gx, gy, gz.
  sample(x, y, z) {
    const fx = (x - this.x0) * this.ih, fy = (y - this.y0) * this.ih, fz = (z - this.z0) * this.ih;
    if (fx < 0 || fy < 0 || fz < 0 || fx >= this.nx - 1 || fy >= this.ny - 1 || fz >= this.nz - 1) return 1;
    const ix = fx | 0, iy = fy | 0, iz = fz | 0, u = fx - ix, v = fy - iy, w = fz - iz;
    const d = this.d, i = ix + iy * this.sx + iz * this.sxy, sx = this.sx, sz = this.sxy;
    const c000 = d[i], c100 = d[i + 1], c010 = d[i + sx], c110 = d[i + sx + 1];
    const c001 = d[i + sz], c101 = d[i + sz + 1], c011 = d[i + sz + sx], c111 = d[i + sz + sx + 1];
    const a = c000 + (c100 - c000) * u, b = c010 + (c110 - c010) * u, c = c001 + (c101 - c001) * u, e = c011 + (c111 - c011) * u;
    const p = a + (b - a) * v, q = c + (e - c) * v;
    const gx = ((c100 - c000) * (1 - v) + (c110 - c010) * v) * (1 - w) + ((c101 - c001) * (1 - v) + (c111 - c011) * v) * w;
    const gy = (b - a) * (1 - w) + (e - c) * w, gz = q - p;
    const l = 1 / (Math.sqrt(gx * gx + gy * gy + gz * gz) + 1e-9);
    this.gx = gx * l; this.gy = gy * l; this.gz = gz * l;
    return p + (q - p) * w;
  }
}

const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

export function primitiveDistance(c) {
  if (c.type === 'capsule') {
    const [ax, ay, az] = c.a, bx = c.b[0] - ax, by = c.b[1] - ay, bz = c.b[2] - az, r = c.radius, L = 1 / (bx * bx + by * by + bz * bz + 1e-12);
    return (x, y, z) => {
      const px = x - ax, py = y - ay, pz = z - az;
      let t = (px * bx + py * by + pz * bz) * L; t = t < 0 ? 0 : t > 1 ? 1 : t;
      return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - r;
    };
  }
  const [cx, cy, cz] = c.center, [rx, ry, rz] = c.radii, q = c.quaternion || [0, 0, 0, 1];
  const qx = -q[0], qy = -q[1], qz = -q[2], qw = q[3];
  return (x, y, z) => {
    x -= cx; y -= cy; z -= cz;
    const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
    const X = x + qw * tx + qy * tz - qz * ty, Y = y + qw * ty + qz * tx - qx * tz, Z = z + qw * tz + qx * ty - qy * tx;
    const k0 = Math.hypot(X / rx, Y / ry, Z / rz), k1 = Math.hypot(X / (rx * rx), Y / (ry * ry), Z / (rz * rz));
    return k0 < 1e-6 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
  };
}

// All primitives joined smoothly into one distance function.
export function unionDistance(list, k = 0.018) {
  const f = list.map(primitiveDistance);
  return (x, y, z) => { let d = 1; for (let i = 0; i < f.length; i++) d = d > 0.9 ? Math.min(d, f[i](x, y, z)) : smin(d, f[i](x, y, z), k); return d; };
}

// Lowers a grid so that it also contains the scalp surface: each node looks up its nearest surface sample.
export function carveMesh(grid, pos, nor, count, band = 0.03) {
  const { nx, ny, nz, h } = grid, N = nx * ny * nz, near = new Int32Array(N).fill(-1), best = new Float32Array(N).fill(1e9);
  const test = (i, x, y, z, s) => {
    const dx = x - pos[s * 3], dy = y - pos[s * 3 + 1], dz = z - pos[s * 3 + 2], d = dx * dx + dy * dy + dz * dz;
    if (d < best[i]) { best[i] = d; near[i] = s; }
  };
  for (let s = 0; s < count; s++) {
    const ix = Math.floor((pos[s * 3] - grid.x0) / h), iy = Math.floor((pos[s * 3 + 1] - grid.y0) / h), iz = Math.floor((pos[s * 3 + 2] - grid.z0) / h);
    for (let c = 0; c < 8; c++) {
      const x = ix + (c & 1), y = iy + (c >> 1 & 1), z = iz + (c >> 2);
      if (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) continue;
      test(x + y * nx + z * nx * ny, grid.x0 + x * h, grid.y0 + y * h, grid.z0 + z * h, s);
    }
  }
  const nb = [];
  for (let z = -1; z <= 1; z++) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (x + y * 3 + z * 9 < 0) nb.push([x, y, z]);
  for (let pass = 0; pass < 4; pass++) {
    const f = pass % 2 === 0, sg = f ? 1 : -1;
    for (let n = 0; n < N; n++) {
      const i = f ? n : N - 1 - n, x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / (nx * ny));
      for (const o of nb) {
        const X = x + o[0] * sg, Y = y + o[1] * sg, Z = z + o[2] * sg;
        if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz) continue;
        const s = near[X + Y * nx + Z * nx * ny];
        if (s >= 0 && s !== near[i]) test(i, grid.x0 + x * h, grid.y0 + y * h, grid.z0 + z * h, s);
      }
    }
  }
  for (let i = 0; i < N; i++) {
    const s = near[i]; if (s < 0) continue;
    const x = grid.x0 + (i % nx) * h, y = grid.y0 + (Math.floor(i / nx) % ny) * h, z = grid.z0 + Math.floor(i / (nx * ny)) * h;
    const dx = x - pos[s * 3], dy = y - pos[s * 3 + 1], dz = z - pos[s * 3 + 2], dist = Math.sqrt(best[i]);
    if (dist > band) continue;
    const pn = dx * nor[s * 3] + dy * nor[s * 3 + 1] + dz * nor[s * 3 + 2];
    const lateral = Math.sqrt(Math.max(0, dist * dist - pn * pn));
    if (lateral > 0.012) continue;               // beside the scalp patch, not above it
    const w = 1 - Math.max(0, dist - band * 0.6) / (band * 0.4);
    grid.d[i] += (Math.min(pn, grid.d[i] + 0.02) - grid.d[i]) * Math.min(1, w);
  }
}
