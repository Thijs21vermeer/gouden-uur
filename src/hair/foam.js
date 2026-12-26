// Lather as one creamy skin around the hair. The foam in every guide hair fills a coarse grid in head space; its surface is drawn as one closed mesh,
// so patches grow together while she is being washed, follow the hair, and thin out under the shower. Fine bubbles are in the shading only.
import * as THREE from 'three';
import { clamp, smooth, hash1, makeRng } from './math.js';
const H = 0.006, MAXV = 26000;
export const LATHER = { iso: 0.12, out: 0.0012, more: 0.0085, big: 0.42, fine: 0.3, thin: 0.11, full: 0.95, nape: -0.15, run: 0.085, sink: -0.007 };   // where the skin lies: density, and how far outside the guide hairs (m), more with more foam; thin..full = foam per hair length from a see-through film to a closed layer; nape = height below the middle of the head where the foam starts to thin out, over `run` metres (on the lengths it is a film the strands show through), sink = how much deeper it lies there

// Packed bubbles of many sizes, tiling: rg = slope, b = dark seams between them, a = height.
function bubbles(n = 256) {
  const d = new Uint8Array(n * n * 4), r = makeRng(3), c = Array.from({ length: 900 }, () => [r() * n, r() * n, 2.2 + 9 * r() ** 4]), cell = 16, m = n / cell, bin = Array.from({ length: m * m }, () => []);
  c.forEach((b, k) => { const R = Math.ceil(b[2] / cell) + 1, X = Math.floor(b[0] / cell), Y = Math.floor(b[1] / cell); for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) bin[((X + i + m * 4) % m) + ((Y + j + m * 4) % m) * m].push(k); });
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let b = 9, X = 0, Y = 0; for (const k of bin[Math.floor(x / cell) + Math.floor(y / cell) * m]) { const [a, e, s] = c[k]; let dx = x - a, dy = y - e; dx -= Math.round(dx / n) * n; dy -= Math.round(dy / n) * n; const q = Math.hypot(dx, dy) / s; if (q < b) { b = q; X = dx / s; Y = dy / s; } }
    const f = b < 1 ? 1 : 0.3 / b; d.set([128 + X * f * 105, 128 + Y * f * 105, 255 * (b < 1 ? 1 - 0.75 * b ** 6 : 0.35), 255 * Math.sqrt(Math.max(0, 1 - b * b))], (y * n + x) * 4);
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export class Foam {
  constructor(scene, centre, top) {
    this.c = [...centre]; this.x0 = centre[0] - 0.174; this.y0 = centre[1] - 0.42; this.z0 = centre[2] - 0.186; this.nx = 59; this.ny = Math.ceil((top + 0.05 - this.y0) / H); this.nz = 61; this.stage = 0; this.again = false; this.on = false; this.cost = 0;
    const tex = this.tex = bubbles(), g = this.geo = new THREE.BufferGeometry(); this.mat = new THREE.MeshStandardMaterial({ color: 0xeeece6, roughness: 0.4, metalness: 0, transparent: true, depthWrite: false });
    this.mat.onBeforeCompile = s => {
      s.uniforms.tBub = { value: tex }; s.uniforms.uBub = this.bub = { value: new THREE.Vector2(LATHER.big, LATHER.fine) }; s.uniforms.uC = { value: new THREE.Vector3(...this.c) }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float shade, thick; varying vec3 vP, vNo; varying float vSh, vTh;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vNo = normal; vSh = shade; vTh = thick;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D tBub; uniform vec2 uBub; uniform vec3 uC; uniform mat3 normalMatrix; varying vec3 vP, vNo; varying float vSh, vTh;
vec4 bub(vec3 p, vec3 w, out vec3 g) { vec4 a = texture2D(tBub, p.zy), b = texture2D(tBub, p.xz + .37), c = texture2D(tBub, p.xy + .71); a.xy -= .502; b.xy -= .502; c.xy -= .502; g = vec3(0., a.y, a.x) * w.x + vec3(b.x, 0., b.y) * w.y + vec3(c.x, c.y, 0.) * w.z; return a * w.x + b * w.y + c * w.z; }`)
        .replace('#include <normal_fragment_maps>', `
vec3 bw = pow(abs(normalize(vNo)), vec3(5.)); bw /= bw.x + bw.y + bw.z; vec3 g1, g2; vec4 b1 = bub(vP * 14., bw, g1), b2 = bub(vP * 39. + .3, bw, g2); normal = normalize(normal + normalMatrix * (g1 * uBub.x + g2 * uBub.y));
float seam = mix(.76, 1., b1.z) * mix(.86, 1., b2.z); vec3 hc = vP - uC; float an = atan(hc.x, -hc.z) * .15915, dn = length(hc.xz) - hc.y;
float line = texture2D(tBub, vec2(an * 5., dn * 1.6)).a * .6 + texture2D(tBub, vec2(an * 13. + .4, dn * 2.7)).a * .4, clot = texture2D(tBub, vec2(an * 2., dn * 5.) + .2).a;   // combed lines run down from the crown
float body = clamp(vTh, 0., 1.), film = body * 1.25 + (line - .62) * .75 * (1. - .75 * body) + (clot - .5) * .35 * (1. - body) + (b1.w - .5) * .22;
diffuseColor.a = clamp(smoothstep(.02, .95, film), 0., .94) * smoothstep(0., .1, vTh) * smoothstep(.10, .50, abs(dot(nonPerturbedNormal, normalize(vViewPosition)))); diffuseColor.rgb *= vSh * seam * mix(.86, 1., smoothstep(.1, .8, film));`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(.075, .072, .068);');   // light that wanders through the foam
    };
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.name = 'foam'; this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 3; this.mesh.matrixAutoUpdate = false; this.mesh.raycast = () => {}; scene.add(this.mesh);
  }
  room() {
    if (this.d) return; const { nx, ny, nz } = this, N = nx * ny * nz; this.d = new Float32Array(N); this.e = new Float32Array(N); this.id = new Int32Array(N); const w = this.w = new Float32Array(N), r = makeRng(9), L = 32, tab = Float32Array.from({ length: L ** 3 }, () => r());
    const noise = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), q = v => v * v * (3 - 2 * v), u = q(x - X), v = q(y - Y), t = q(z - Z), at = (a, b, c) => tab[((X + a) & 31) + ((Y + b) & 31) * L + ((Z + c) & 31) * L * L], mx = (a, b, f) => a + (b - a) * f; return mx(mx(mx(at(0, 0, 0), at(1, 0, 0), u), mx(at(0, 1, 0), at(1, 1, 0), u), v), mx(mx(at(0, 0, 1), at(1, 0, 1), u), mx(at(0, 1, 1), at(1, 1, 1), u), v), t); };
    let k = 0; for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, k++) { const X = x * H, Y = y * H, Z = z * H; w[k] = 0.22 + 0.95 * noise(X / 0.030, Y / 0.027, Z / 0.030) + 0.95 * noise(X / 0.0135 + 7, Y / 0.0125, Z / 0.0135); 
      const px = this.x0 + X - this.c[0], py = this.y0 + Y - this.c[1], pz = this.z0 + Z - this.c[2]; w[k] *= 1 - smooth(0.045, 0.065, pz) * (1 - smooth(0.036, 0.056, Math.abs(px))) * (1 - smooth(-0.012, 0.012, py)); }   // never over her face
    this.pos = new Float32Array(MAXV * 3); this.nor = new Float32Array(MAXV * 3); this.sha = new Float32Array(MAXV); this.thk = new Float32Array(MAXV); this.idx = new Uint32Array(MAXV * 9);
    for (const [n, a, s] of [['position', this.pos, 3], ['normal', this.nor, 3], ['shade', this.sha, 1], ['thick', this.thk, 1]]) { const b = new THREE.BufferAttribute(a, s); b.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute(n, b); } const ib = new THREE.BufferAttribute(this.idx, 1); ib.setUsage(THREE.DynamicDrawUsage); this.geo.setIndex(ib); this.geo.setDrawRange(0, 0);
  }
  // Work is spread over three frames: fill the grid, soften it, draw the skin around it.
  update(sim, head, changed, on) {
    this.mesh.matrix.copy(head); this.mesh.matrixWorldNeedsUpdate = true; if (changed) this.again = true; if (!this.stage && !this.again) return; const t = performance.now(); this.room();
    if (this.stage === 0) { this.again = false; this.fill(sim); this.stage = 1; } else if (this.stage === 1) { this.soften(); this.stage = 2; } else { this.skin(); this.stage = 0; this.mesh.visible = this.nv > 0; this.on = on || this.nv > 0; } this.cost += (performance.now() - t - this.cost) * 0.1;
  }
  fill(sim) {
    const { d, nx, ny, nz, x0, y0, z0, c } = this, { G, M, foam, p, live, a } = sim, ih = 1 / H, nxy = nx * ny, B = this.b = [nx, ny, nz, 0, 0, 0], OUT = LATHER.out, MORE = LATHER.more; d.fill(0);
    for (let g = 0; g < G; g++) for (let i = 1, own = 0.45 + 1.1 * hash1(g * 3 + 1), drop = 0.03 * hash1(sim.leader[g] * 7 + 2) + 0.02 * hash1(g * 5 + 3) - 0.02, L = Math.min(live[g] - 1, M - 1); i < L; i++) {
      const j = g * M + i, f0 = foam[j], f1 = foam[j + 1]; if (f0 < 0.03 && f1 < 0.03) continue; const k = j * 3, l = Math.hypot(p[k + 3] - p[k], p[k + 4] - p[k + 1], p[k + 5] - p[k + 2]), n = Math.max(1, Math.round(l / 0.007)), am = l * ih / n;
      for (let e = 0; e < n; e++) {
        const t = (e + 0.5) / n, fr = Math.min(1, (f0 + (f1 - f0) * t) * own); let x = p[k] + (p[k + 3] - p[k]) * t, y = p[k + 1] + (p[k + 4] - p[k + 1]) * t, z = p[k + 2] + (p[k + 5] - p[k + 2]) * t; const low = smooth(0, LATHER.run, c[1] + LATHER.nape + drop - y), f = fr * (0.8 + 0.4 * clamp((y - c[1]) * 9, 0, 1)) * (1 - low) * (1 - 0.45 * smooth(-0.02, 0.03, c[1] + LATHER.nape - y)); if (f < 0.004) continue; const ox = x - c[0], oy = Math.max(0, y - c[1]), oz = z - c[2], o = (OUT + MORE * f + LATHER.sink * smooth(-0.03, 0.04, c[1] + LATHER.nape - y)) / (Math.sqrt(ox * ox + oy * oy + oz * oz) + 1e-5);
        x = (x + ox * o - x0) * ih; y = (y + oy * o - y0) * ih; z = (z + oz * o - z0) * ih; const X = x | 0, Y = y | 0, Z = z | 0; if (X < 4 || Y < 4 || Z < 4 || X > nx - 5 || Y > ny - 5 || Z > nz - 5) continue;
        if (X < B[0]) B[0] = X; if (Y < B[1]) B[1] = Y; if (Z < B[2]) B[2] = Z; if (X > B[3]) B[3] = X; if (Y > B[4]) B[4] = Y; if (Z > B[5]) B[5] = Z;
        const u = x - X, v = y - Y, w = z - Z, q = X + Y * nx + Z * nxy, m = f * am, m1 = m * w, m0 = m - m1, a01 = m0 * v, a00 = m0 - a01, a11 = m1 * v, a10 = m1 - a11; d[q] += a00 * (1 - u); d[q + 1] += a00 * u; d[q + nx] += a01 * (1 - u); d[q + nx + 1] += a01 * u; d[q + nxy] += a10 * (1 - u); d[q + nxy + 1] += a10 * u; d[q + nxy + nx] += a11 * (1 - u); d[q + nxy + nx + 1] += a11 * u;
      }
    }
    for (let i = 0; i < 3; i++) { B[i] = Math.max(0, B[i] - 4); B[i + 3] = Math.min([nx, ny, nz][i] - 1, B[i + 3] + 4); }
  }
  soften() {
    const { d, e, w, nx, ny, b: B } = this, nxy = nx * ny; if (B[3] <= B[0]) return; const run = (s, t, st) => { for (let z = B[2]; z <= B[5]; z++) for (let y = B[1]; y <= B[4]; y++) { let k = B[0] + y * nx + z * nxy; for (let x = B[0]; x <= B[3]; x++, k++) t[k] = (s[k] * 3 + (s[k - st] + s[k + st]) * 2 + (s[k - 2 * st] || 0) + (s[k + 2 * st] || 0)) * 0.11111; } };
    run(d, e, 1); run(e, d, nx); run(d, e, nxy); for (let z = B[2]; z <= B[5]; z++) for (let y = B[1]; y <= B[4]; y++) { let k = B[0] + y * nx + z * nxy; for (let x = B[0]; x <= B[3]; x++, k++) { const v = e[k]; d[k] = v / (1 + 1.6 * v) * w[k]; } }
    for (let z = B[2]; z <= B[5]; z++) for (let y = B[1]; y <= B[4]; y++) for (let x = B[0]; x <= B[3]; x++) if (x === B[0] || y === B[1] || z === B[2] || x === B[3] || y === B[4] || z === B[5]) d[x + y * nx + z * nxy] = 0;
  }
  skin() {
    const { d, e: raw, w, id, pos, nor, sha, thk, idx, nx, ny, x0, y0, z0, b: B } = this, nxy = nx * ny, ISO = LATHER.iso, NAPE = this.c[1] + LATHER.nape, T0 = LATHER.thin, T1 = 1 / (LATHER.full - LATHER.thin); let n = 0, m = 0; const read = (x, y, z) => { const X = clamp(x | 0, 0, nx - 2), Y = clamp(y | 0, 0, ny - 2), Z = clamp(z | 0, 0, this.nz - 2), u = x - X, v = y - Y, t = z - Z, k = X + Y * nx + Z * nxy, row = o => raw[o] + (raw[o + 1] - raw[o]) * u, a = row(k), b = row(k + nx), c = row(k + nxy), e = row(k + nxy + nx), p = a + (b - a) * v; return p + (c + (e - c) * v - p) * t; }; if (B[3] > B[0]) {
      for (let z = B[2]; z < B[5]; z++) for (let y = B[1]; y < B[4]; y++) { let k = B[0] + y * nx + z * nxy; for (let x = B[0]; x < B[3]; x++, k++) {
        id[k] = -1; const a = d[k], b = d[k + 1], c = d[k + nx], e = d[k + nx + 1], f = d[k + nxy], g = d[k + nxy + 1], h = d[k + nxy + nx], i = d[k + nxy + nx + 1], s = (a > ISO) + (b > ISO) + (c > ISO) + (e > ISO) + (f > ISO) + (g > ISO) + (h > ISO) + (i > ISO); if (s === 0 || s === 8 || n >= MAXV) continue;
        let X = 0, Y = 0, Z = 0, q = 0; const cut = (p, r) => (ISO - p) / (r - p);
        if (a > ISO !== b > ISO) { X += cut(a, b); q++; } if (c > ISO !== e > ISO) { X += cut(c, e); Y++; q++; } if (f > ISO !== g > ISO) { X += cut(f, g); Z++; q++; } if (h > ISO !== i > ISO) { X += cut(h, i); Y++; Z++; q++; }
        if (a > ISO !== c > ISO) { Y += cut(a, c); q++; } if (b > ISO !== e > ISO) { Y += cut(b, e); X++; q++; } if (f > ISO !== h > ISO) { Y += cut(f, h); Z++; q++; } if (g > ISO !== i > ISO) { Y += cut(g, i); X++; Z++; q++; }
        if (a > ISO !== f > ISO) { Z += cut(a, f); q++; } if (b > ISO !== g > ISO) { Z += cut(b, g); X++; q++; } if (c > ISO !== h > ISO) { Z += cut(c, h); Y++; q++; } if (e > ISO !== i > ISO) { Z += cut(e, i); X++; Y++; q++; }
        q = 1 / q; pos[n * 3] = x0 + (x + X * q) * H; pos[n * 3 + 1] = y0 + (y + Y * q) * H; pos[n * 3 + 2] = z0 + (z + Z * q) * H;
        const u = a + c + f + h - b - e - g - i, v = a + b + f + g - c - e - h - i, t = a + b + c + e - f - g - h - i, l = 1 / (Math.sqrt(u * u + v * v + t * t) || 1); nor[n * 3] = u * l; nor[n * 3 + 1] = v * l; nor[n * 3 + 2] = t * l; { const gx = x + X * q, gy = y + Y * q, gz = z + Z * q, r = Math.max(read(gx, gy, gz), read(gx - u * l * 1.6, gy - v * l * 1.6, gz - t * l * 1.6)); thk[n] = clamp((r * (0.55 + 0.45 * w[k]) - T0) * T1, 0, 1) * (1 - 0.62 * smooth(-0.025, 0.035, NAPE - pos[n * 3 + 1])); sha[n] = clamp(0.66 + 0.26 * w[k], 0.72, 1); } id[k] = n++;
      } }
      for (let z = B[2] + 1; z < B[5]; z++) for (let y = B[1] + 1; y < B[4]; y++) { let k = B[0] + 1 + y * nx + z * nxy; for (let x = B[0] + 1; x < B[3]; x++, k++) {
        if (id[k] < 0) continue; const o = d[k] > ISO; const quad = (q, r, s, f) => { if (q < 0 || r < 0 || s < 0) return; const p = id[k]; if (f) { idx[m++] = p; idx[m++] = q; idx[m++] = s; idx[m++] = p; idx[m++] = s; idx[m++] = r; } else { idx[m++] = p; idx[m++] = s; idx[m++] = q; idx[m++] = p; idx[m++] = r; idx[m++] = s; } };
        if (o !== d[k + 1] > ISO) quad(id[k - nx], id[k - nxy], id[k - nx - nxy], o); if (o !== d[k + nx] > ISO) quad(id[k - nxy], id[k - 1], id[k - nxy - 1], o); if (o !== d[k + nxy] > ISO) quad(id[k - 1], id[k - nx], id[k - 1 - nx], o);
      } }
    } this.nv = m ? n : 0; this.nt = m / 3; const at = this.geo.attributes; for (const [t, c] of [[at.position, n * 3], [at.normal, n * 3], [at.shade, n], [at.thick, n], [this.geo.index, m]]) { t.clearUpdateRanges(); t.addUpdateRange(0, c); t.needsUpdate = c > 0; } this.geo.setDrawRange(0, m);
  }
  dispose() { this.mesh.removeFromParent(); this.geo.dispose(); this.tex.dispose(); this.mat.dispose(); }
}
