// The towelling wrap round her hair at the bed and the nail table. Laid over her own skull, so it fits every client, in head rest space.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const wave = (x, y, s) => Math.sin(x * 1.7 + s) * Math.cos(y * 2.3 - s * 1.3) * 0.5 + Math.sin(x * 3.9 - y * 1.1 + s * 2.1) * 0.3 + Math.sin(y * 5.3 + x * 0.9 + s * 0.7) * 0.2;

/** The towel of the salon lends its cloth. Gives { material, perMetre: texture lengths in a metre }. */
export function terry(look, colour) {
  let mesh = null; look._.tools.find('towel')?.traverse(o => { if (o.isMesh && o.material?.map && (!mesh || o.geometry.attributes.position.count > mesh.geometry.attributes.position.count)) mesh = o; });
  if (!mesh) return { material: new THREE.MeshPhysicalMaterial({ color: colour || '#e6d9c8', roughness: 0.95, sheen: 0.5, sheenRoughness: 0.8, sheenColor: new THREE.Color('#fff2e0') }), perMetre: 12 };
  const g = mesh.geometry, P = g.attributes.position, U = g.attributes.uv, ix = g.index?.array, a = V(), b = V(), sc = V().setFromMatrixScale(mesh.matrixWorld); let m = 0, t = 0; const n = ix ? ix.length : P.count, at = i => (ix ? ix[i] : i);
  for (let i = 0; i + 1 < n; i += 3) { const p = at(i), q = at(i + 1), l = a.fromBufferAttribute(P, p).sub(b.fromBufferAttribute(P, q)).multiply(sc).length(); if (l < 1e-6) continue; m += l; t += Math.hypot(U.getX(p) - U.getX(q), U.getY(p) - U.getY(q)); }
  const material = mesh.material.clone(); material.onBeforeCompile = mesh.material.onBeforeCompile; material.customProgramCacheKey = mesh.material.customProgramCacheKey; material.vertexColors = false; material.side = THREE.DoubleSide; if (colour) material.color.set(colour); return { material, perMetre: t / Math.max(m, 1e-6) };
}

/** hair: 0 (hardly any) to 1 (long and thick): how much there is under it. */
export function headWrap(look, touch, { colour = null, hair = 0.6 } = {}) {
  const T = touch.tree, at = touch.at, ray = (o, d) => { const h = T.ray(o.x, o.y, o.z, d.x, d.y, d.z); return h ? h.t : null; }, fy = at.forehead.y + 0.017, back = 1.198, F = V(0, fy, 0.3 - (ray(V(0, fy, 0.3), V(0, 0, -1)) ?? 0.21)), N = V(0, back, -0.3 + (ray(V(0, back, -0.3), V(0, 0, 1)) ?? 0.21));
  // from the hairline over the tops of the ears to the nape: the edge lies in one tilted plane, its pole is the back of her crown
  const c = F.clone().add(N).multiplyScalar(0.5).setX(0), e1 = F.clone().sub(N).normalize(), e2 = V(1, 0, 0), pole = V().crossVectors(e1, e2).normalize(); if (pole.y < 0) pole.negate();
  const COLS = 208, ROWS = 92, EDGE = 0.90, half = Math.PI / 2, dir = (th, ph, o = V()) => o.copy(pole).multiplyScalar(Math.cos(th)).addScaledVector(e1, Math.sin(th) * Math.cos(ph)).addScaledVector(e2, Math.sin(th) * Math.sin(ph)); const { material, perMetre } = terry(look, colour), long = new Float32Array(COLS);
  const theta = (s, ph) => { const edge = half * (1.0 + 0.012 * wave(ph * 2, 1, 4) - 0.02 * sm(0.35, 0, Math.abs(ph))); return s < EDGE ? s / EDGE * edge : edge + Math.sin((s - EDGE) / (1 - EDGE) * half) * 0.052; };
  const R = new Float32Array(ROWS * COLS), d = V(), o = V(); for (let r = 0; r < ROWS; r++) for (let k = 0; k < COLS; k++) { const ph = (k / COLS) * 2 * Math.PI - Math.PI; dir(theta(r / (ROWS - 1), ph), ph, d); o.copy(c).addScaledVector(d, 0.3); const t = ray(o, d.negate()); R[r * COLS + k] = t == null ? NaN : 0.3 - t; }
  for (let i = 0; i < R.length; i++) if (!(R[i] > 0.03)) R[i] = R[i - COLS] || 0.1;
  // cloth spans the hollows behind and above the ears
  for (let pass = 0; pass < 5; pass++) { const Q = R.slice(); for (let r = 1; r < ROWS - 9; r++) for (let k = 0; k < COLS; k++) { const l = (k + COLS - 1) % COLS, m = (k + 1) % COLS, mean = (Q[r * COLS + l] + Q[r * COLS + m] + Q[(r - 1) * COLS + k] + Q[(r + 1) * COLS + k]) / 4; R[r * COLS + k] = Math.max(Q[r * COLS + k] * 0.999, mean); } }
  const pos = new Float32Array(ROWS * COLS * 3), uv = new Float32Array(ROWS * COLS * 2), p = V();
  for (let r = 0; r < ROWS; r++) for (let k = 0; k < COLS; k++) {
    const s = r / (ROWS - 1), ph = (k / COLS) * 2 * Math.PI - Math.PI, side = ph >= 0 ? 1 : -1, u = Math.abs(ph) / Math.PI, th = theta(s, ph), q = Math.min(s / EDGE, 1);
    // two ends of the towel, each wound up from the nape over the crown to the other side; every turn lies half on the one before
    const fold = sd => { const x = q * 2.7 + (1 - u) * 1.35 + (sd > 0 ? 0.52 : 0) + 0.10 * wave(ph * 1.3, q * 3, sd * 3), f = x - Math.floor(x); return 0.0105 * sm(0, 0.085, f) * (1 - 0.86 * sm(0.085, 1, f)) + 0.0013 * wave(x * 9, ph * 3 + q * 2, Math.floor(x) * 2.1); }, other = sm(0.07, 0, Math.abs(ph)) * 0.5 + sm(0.93, 1, u) * 0.5;
    const ear = Math.exp(-((u - 0.52) ** 2) / 0.018) * sm(0.62, 0.9, q); let t = 0.0055 + fold(side) * (1 - other) + fold(-side) * other; t += hair * (0.020 * Math.exp(-((th - 0.35) ** 2) / 0.45) * (0.75 + 0.25 * wave(ph, q * 2, 2)) + 0.012 * sm(0.45, 1, u) * sm(0.2, 0.75, q)); t += 0.0042 * sm(0.80, 0.93, q) * (1 + 0.3 * wave(ph * 3, 2, 1)); t *= 1 - 0.62 * ear; // the hem is rolled, and thinner where it lies over her ears
    if (s > EDGE) t = Math.max(0.0004, t * Math.cos((s - EDGE) / (1 - EDGE) * half)); dir(th, ph, d); p.copy(c).addScaledVector(d, R[r * COLS + k] + t); const i = r * COLS + k; p.toArray(pos, i * 3); const l = r ? long[k] += Math.hypot(pos[i * 3] - pos[(i - COLS) * 3], pos[i * 3 + 1] - pos[(i - COLS) * 3 + 1], pos[i * 3 + 2] - pos[(i - COLS) * 3 + 2]) : 0; uv[i * 2] = l * Math.cos(ph) * perMetre; uv[i * 2 + 1] = l * Math.sin(ph) * perMetre;
  }
  const ix = []; for (let r = 0; r + 1 < ROWS; r++) for (let k = 0; k < COLS; k++) { const a = r * COLS + k, b = r * COLS + (k + 1) % COLS, e = a + COLS, f = b + COLS; ix.push(a, e, b, b, e, f); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); { const n = g.attributes.normal, i = Math.floor(COLS / 4) + 40 * COLS, x = p.fromBufferAttribute(g.attributes.position, i).sub(c), y = V().fromBufferAttribute(n, i); if (x.dot(y) < 0) { for (let j = 0; j < ix.length; j += 3) [ix[j], ix[j + 1]] = [ix[j + 1], ix[j]]; g.setIndex(ix); g.computeVertexNormals(); } }
  const mesh = new THREE.Mesh(g, material); mesh.name = 'head_wrap'; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData = { pole, centre: c }; return mesh;
}
