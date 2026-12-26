/*
 * Reading for the people who walk about, beside the game: this runs in a worker, so that nobody sees somebody being loaded. No imports, only arrays.
 *   gezicht(url)   her client.glb -> pictures, brows, lashes, teeth, eyes      haar(block)   the packed hair of haren.js -> the textures of the hair shaders
 * vraag(what, ...) asks it, and does the work here when there can be no worker.
 */
export const MORF = { blink: ['eyeBlinkLeft', 'eyeBlinkRight'], smile: ['mouthSmileLeft', 'mouthSmileRight'], jaw: ['jawOpen'], browUp: ['browInnerUp', 'browOuterUpLeft', 'browOuterUpRight'], browDown: ['browDownLeft', 'browDownRight'], lookDown: ['eyeLookDownLeft', 'eyeLookDownRight'], lookUp: ['eyeLookUpLeft', 'eyeLookUpRight'], squint: ['eyeSquintLeft', 'eyeSquintRight', 'cheekSquintLeft', 'cheekSquintRight'], funnel: ['mouthFunnel'], press: ['mouthPressLeft', 'mouthPressRight'], frown: ['mouthFrownLeft', 'mouthFrownRight'] }, NAMEN = Object.keys(MORF);

const SOORT = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767], 5123: [Uint16Array, 65535], 5125: [Uint32Array, 1], 5126: [Float32Array, 1] }, BREED = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
/** What a walking person needs of her client.glb: pictures, the small parts of her face with the face shapes of mens.glb, and the colour of her eyes. */
/** groot: the most dots along a side of her skin; deel: the rest so many times smaller; omstebeurt: one picture after the other, for a phone with little room. */
export async function gezicht(url, { groot = 2048, deel: kl = 1, omstebeurt = false } = {}) {
  const r = await fetch(url); if (!r.ok) throw new Error('no ' + url); let buf = await r.arrayBuffer(); { const h = new Uint8Array(buf, 0, 2); if (h[0] === 0x1f && h[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
  const D = new DataView(buf), n = D.getUint32(12, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, n))), at0 = 28 + n;
  const raw = (view, off, type, len, w, count) => { const v = J.bufferViews[view], [T] = SOORT[type], from = at0 + (v.byteOffset || 0) + (off || 0), step = v.byteStride && v.byteStride !== T.BYTES_PER_ELEMENT * w ? v.byteStride : 0; if (!step) return new T(buf.slice(from, from + len * T.BYTES_PER_ELEMENT)); const o = new T(len), b = new Uint8Array(o.buffer), s = new Uint8Array(buf, from), q = T.BYTES_PER_ELEMENT * w; for (let i = 0; i < count; i++) b.set(s.subarray(i * step, i * step + q), i * q); return o; };
  const lees = i => { const a = J.accessors[i], w = BREED[a.type], len = a.count * w, k = a.normalized ? 1 / SOORT[a.componentType][1] : 1, o = new Float32Array(len); if (a.bufferView !== undefined) { const s = raw(a.bufferView, a.byteOffset, a.componentType, len, w, a.count); for (let q = 0; q < len; q++) o[q] = s[q] * k; }
    const S = a.sparse; if (S) { const ix = raw(S.indices.bufferView, S.indices.byteOffset, S.indices.componentType, S.count, 1, S.count), v = raw(S.values.bufferView, S.values.byteOffset, a.componentType, S.count * w, w, S.count); for (let q = 0; q < S.count; q++) for (let c = 0; c < w; c++) o[ix[q] * w + c] = v[q * w + c] * k; } return o; };
  const deel = naam => {
    const m = J.meshes.find(m => m.name === naam); if (!m) return null; const p = m.primitives[0], A = p.attributes, dict = m.extras?.targetNames || [], pos = lees(A.POSITION), morf = NAMEN.map(k => { const o = new Float32Array(pos.length); for (const q of MORF[k]) { const t = p.targets?.[dict.indexOf(q)]; if (t?.POSITION === undefined) continue; const d = lees(t.POSITION); for (let i = 0; i < o.length; i++) o[i] += d[i]; } return o; });
    return { pos, morf, nor: A.NORMAL !== undefined && lees(A.NORMAL), uv: A.TEXCOORD_0 !== undefined && lees(A.TEXCOORD_0), kleur: A.COLOR_0 !== undefined && lees(A.COLOR_0), kw: A.COLOR_0 !== undefined && BREED[J.accessors[A.COLOR_0].type], ix: Uint32Array.from(lees(p.indices)), stof: J.materials[p.material].pbrMetallicRoughness };
  };
  // where a node stands at rest: turn and place of everything above it
  const plek = naam => { let i = J.nodes.findIndex(n => n.name === naam); const x = J.nodes[i]?.extras || {}; let p = [0, 0, 0]; while (i >= 0) { const n = J.nodes[i], [a, b, c] = p.map((v, k) => v * (n.scale?.[k] ?? 1)), [qx, qy, qz, qw] = n.rotation || [0, 0, 0, 1], t = [2 * (qy * c - qz * b), 2 * (qz * a - qx * c), 2 * (qx * b - qy * a)]; p = [a + qw * t[0] + qy * t[2] - qz * t[1], b + qw * t[1] + qz * t[0] - qx * t[2], c + qw * t[2] + qx * t[1] - qy * t[0]].map((v, k) => v + (n.translation?.[k] ?? 0)); i = J.nodes.findIndex(n => n.children?.includes(i)); } return { p, x }; };
  const foto = async (naam, max) => { const im = J.images.find(m => m.name === naam); if (!im) return null; const v = J.bufferViews[im.bufferView], b = new Blob([new Uint8Array(buf, at0 + (v.byteOffset || 0), v.byteLength)], { type: im.mimeType }), o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; let p = await createImageBitmap(b, o); if (p.width > max) { const k = await createImageBitmap(omstebeurt ? p : b, { ...o, resizeWidth: max, resizeHeight: Math.round(p.height * max / p.width), resizeQuality: 'high' }); p.close(); p = k; } return p; };
  const beeld = {}, haal = async ([k, m]) => { const p = await foto(k, m); if (p) beeld[k] = p; }, lijst = [['albedo', groot], ['normal', 2048 / kl], ['orm', 1024 / kl], ['thick', 512 / kl], ['cloth', 2048 / kl], ['clothn', 2048 / kl], ['cloth_metal', 1024 / kl]]; if (omstebeurt) for (const l of lijst) await haal(l); else await Promise.all(lijst.map(haal));
  const G = { beeld, oog: { L: plek('eye_L'), R: plek('eye_R') }, stof: J.materials.find(m => m.name === 'clothing') }; for (const k of ['tearline', 'teeth_upper', 'teeth_lower', 'tongue']) G[k] = deel(k); for (const k of ['brows', 'lashes']) { const d = deel(k); G[k] = d && linten(d); } return G;
}

/** Brows and lashes are made of round hairs, five or six corners to a ring. Here every hair becomes a line of points, each twice, to be drawn as a ribbon that faces the viewer (as fineHair in look/client.js). */
function linten(d) {
  const { pos: P, uv, morf } = d, n = P.length / 3, rings = []; for (let i = 0; i < n;) { let j = i + 1; while (j < n && j - i < 6 && Math.abs(uv[j * 2 + 1] - uv[i * 2 + 1]) < 1e-3 && Math.abs(uv[j * 2] - uv[i * 2]) < 1e-3) j++; rings.push([i, j]); i = j; }
  const m = rings.length, mid = A => { const o = new Float32Array(m * 3); rings.forEach(([i, j], k) => { for (let q = i; q < j; q++) for (let c = 0; c < 3; c++) o[k * 3 + c] += A[q * 3 + c] / (j - i); }); return o; }, C = mid(P), dub = A => { const o = new Float32Array(m * 6); for (let k = 0; k < m; k++) for (let c = 0; c < 3; c++) o[k * 6 + c] = o[k * 6 + 3 + c] = A[k * 3 + c]; return o; };
  const samen = k => k + 1 < m && uv[rings[k + 1][0] * 2 + 1] < uv[rings[k][0] * 2 + 1] - 1e-3 && Math.abs(uv[rings[k + 1][0] * 2] - uv[rings[k][0] * 2]) < 1e-3 && Math.hypot(C[k * 3] - C[k * 3 + 3], C[k * 3 + 1] - C[k * 3 + 4], C[k * 3 + 2] - C[k * 3 + 5]) < .006;
  const haar = new Float32Array(m * 4), ix = [], van = new Uint32Array(m), tot = new Uint32Array(m); for (let k = 0; k < m; k++) { const next = samen(k); van[k] = k > 0 && samen(k - 1) ? k - 1 : k; tot[k] = next ? k + 1 : k; let w = 0; for (let q = rings[k][0]; q < rings[k][1]; q++) w = Math.max(w, Math.hypot(P[q * 3] - C[k * 3], P[q * 3 + 1] - C[k * 3 + 1], P[q * 3 + 2] - C[k * 3 + 2])); haar.set([-1, w, 1, w], k * 4); if (next) ix.push(k * 2, k * 2 + 1, k * 2 + 3, k * 2, k * 2 + 3, k * 2 + 2); }
  // the direction of the hair travels where normals usually do, so that it turns with the face as well
  const lijn = A => { const o = new Float32Array(m * 3); for (let k = 0; k < m; k++) { const a = van[k] * 3, b = tot[k] * 3, x = A[b] - A[a], y = A[b + 1] - A[a + 1], z = A[b + 2] - A[a + 2], l = Math.hypot(x, y, z) || 1; o[k * 3] = x / l; o[k * 3 + 1] = y / l; o[k * 3 + 2] = z / l; } return o; }, D = lijn(C);
  const mp = morf.map(mid); return { stof: d.stof, pos: dub(C), langs: dub(D), haar, ix: Uint32Array.from(ix), morf: mp.map(dub), morfL: mp.map(a => { const q = lijn(a.map((v, i) => v + C[i])); for (let i = 0; i < q.length; i++) q[i] -= D[i]; return dub(q); }) };
}

// ---------- hair ----------
export const MERK = 0x32414148, K8 = 8, BY = 1.2;
export const gz = async (b, S) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new S('gzip'))).arrayBuffer());
const haarBestand = async url => { const r = await fetch(url); if (!r.ok) throw new Error('no ' + url); let b = new Uint8Array(await r.arrayBuffer()); while (b[0] === 0x1f && b[1] === 0x8b) b = await gz(b, DecompressionStream); return haar(b.buffer); };
function op(inn, at, n, M, f) { let a = 0, b = 0; for (let i = 0; i < n; i++) { const z = inn[at + i] | inn[at + n + i] << 8, d = z >>> 1 ^ -(z & 1), m = i % M, v = ((m === 0 ? 0 : m === 1 ? a : 2 * a - b) + d) << 16 >> 16; f(i, v); b = a; a = v; } return at + 2 * n; }
function lees(b) { const D = new DataView(b.buffer, b.byteOffset); if (D.getUint32(0, true) !== MERK) throw new Error('geen haar'); const l = D.getUint32(4, true); return { kop: JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + l))), at: 8 + l }; }
/** From the block to the textures of the shaders. */
export function haar(buf) {
  const B = new Uint8Array(buf); let { kop, at } = lees(B); const { G, M, n } = kop, GM = G * M, R = Math.ceil(n / 256), T = R * 256, tp = new Float32Array(GM * 4), tn = new Float32Array(GM * 4), ta = new Float32Array(GM * 4), nor = new Float32Array(G * 3);
  for (const [f, k, o] of [[tp, 40000, 0], [tp, 40000, 1], [tp, 40000, 2], [tp, 200, 3], [tn, 1e6, 3]]) { const add = f === tp && o === 1 ? BY : 0; at = op(B, at, GM, M, (i, v) => { f[i * 4 + o] = v / k + add; }); }
  for (let i = 0; i < GM; i++) { const e = i * 4, c = B[at + GM * 2 + i]; ta[e] = B[at + i] / 255; ta[e + 1] = B[at + GM + i] / 256; ta[e + 2] = (c >> 2) + (c & 3) / 3 * .013; ta[e + 3] = B[at + GM * 3 + i] / 255; } at += GM * 4;
  const los = (n, w, f) => { for (let i = 0; i < n; i++) for (let c = 0; c < w; c++) f(i, c, B[at + i + c * 2 * n] | B[at + i + (c * 2 + 1) * n] << 8); at += n * w * 2; }, byte = (n, w, f) => { for (let i = 0; i < n; i++) for (let c = 0; c < w; c++) f(i, c, B[at + i + c * n]); at += n * w; }, s16 = v => v << 16 >> 16;
  const s0 = new Float32Array(T * 4), s1 = new Float32Array(T * 4), s2 = new Float32Array(T * 4), s3 = new Float32Array(T * 4), col = new Uint8Array(T * K8 * 4), kn = new Uint8Array(n * 9);
  los(G, 3, (g, c, v) => { nor[g * 3 + c] = s16(v) / 32000; }); los(n, 3, (s, c, v) => { s0[s * 4 + c] = v; }); los(n, 1, (s, c, v) => { s0[s * 4 + 3] = v / 50000; }); byte(n, 4, (s, c, v) => { s1[s * 4 + c] = v / 255; }); los(n, 3, (s, c, v) => { s2[s * 4 + c] = s16(v) / 80000 + (c === 1 ? BY : 0); });
  byte(n, 1, (s, c, v) => { s2[s * 4 + 3] = (v & 127) / 50 + (v & 128 ? 10 : 0); }); byte(n, 4, (s, c, v) => { s3[s * 4 + c] = c ? v / 255 : v / 255 * 6.2831853; }); byte(n, 9, (s, c, v) => { kn[s * 9 + c] = v; });
  for (let s = 0; s < n; s++) for (let k = 0; k < K8; k++) { const j = k < 3 ? 0 : 1, f = j ? (k - 3) / 4 : k / 3, o = (((s >> 8) * K8 + k) * 256 + (s & 255)) * 4; for (let c = 0; c < 3; c++) col[o + c] = kn[s * 9 + j * 3 + c] * (1 - f) + kn[s * 9 + j * 3 + 3 + c] * f; }
  // the sideways direction of every guide point, carried along the hair from the root (as in GuideSim.pack)
  for (let g = 0; g < G; g++) {
    let px = nor[g * 3], py = nor[g * 3 + 1], pz = nor[g * 3 + 2]; const k = 1 / (1.0001 + py); let nx = 1 - px * px * k, ny = -px, nz = -px * pz * k;
    for (let i = 0; i < M; i++) {
      const e = (g * M + i) * 4, b = i < M - 1 ? e + 4 : e, c = i > 0 ? e - 4 : e; let x = tp[b] - tp[c], y = tp[b + 1] - tp[c + 1], z = tp[b + 2] - tp[c + 2], l = 1 / Math.sqrt(x * x + y * y + z * z + 1e-18); x *= l; y *= l; z *= l;
      const cx = py * z - pz * y, cy = pz * x - px * z, cz = px * y - py * x, cs = px * x + py * y + pz * z, f = 1 / (1.02 + cs), dt = cx * nx + cy * ny + cz * nz, ux = cy * nz - cz * ny, uy = cz * nx - cx * nz, uz = cx * ny - cy * nx;
      nx = nx * cs + ux + cx * dt * f; ny = ny * cs + uy + cy * dt * f; nz = nz * cs + uz + cz * dt * f; const d = nx * x + ny * y + nz * z; nx -= d * x; ny -= d * y; nz -= d * z; l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz + 1e-18); nx *= l; ny *= l; nz *= l; px = x; py = y; pz = z; tn[e] = nx; tn[e + 1] = ny; tn[e + 2] = nz;
    }
  }
  const [vx, vy, vz] = kop.vol, nv = vx * vy * vz, vol = new Uint8Array(nv * 2); for (let i = 0; i < nv; i++) { vol[i * 2] = B[at + i]; vol[i * 2 + 1] = B[at + nv + i]; } return { kop, R, tp, tn, ta, s0, s1, s2, s3, col, vol };
}

// ---------- the worker ----------
const WERK = { gezicht, haarBestand, haar }, los = (o, uit = new Set()) => { if (!o || typeof o !== 'object') return uit; if (ArrayBuffer.isView(o)) uit.add(o.buffer); else if (typeof ImageBitmap !== 'undefined' && o instanceof ImageBitmap) uit.add(o); else if (!(o instanceof ArrayBuffer)) for (const k in o) los(o[k], uit); return uit; };
let baas = null, nr = 0; const wacht = new Map();
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { self.onmessage = async ({ data: [n, wat, arg] }) => { try { const o = await WERK[wat](...arg); self.postMessage([n, o], [...los(o)]); } catch (e) { self.postMessage([n, null, String(e?.stack || e)]); } }; self.postMessage('hier'); }
const begin = () => baas ??= new Promise(ok => {
  const url = import.meta.url, probeer = (maak, dan) => { let w; try { w = maak(); } catch { return dan(); } const t = setTimeout(() => { w.terminate(); dan(); }, 4000); w.onerror = e => { e.preventDefault?.(); clearTimeout(t); w.terminate(); dan(); }; w.onmessage = ({ data }) => { if (data === 'hier') { clearTimeout(t); ok(w); return; } const [n, o, mis] = data, [goed, fout] = wacht.get(n); wacht.delete(n); mis ? fout(new Error(mis)) : goed(o); }; };
  probeer(() => new Worker(url, { type: 'module' }), () => probeer(() => new Worker(URL.createObjectURL(new Blob([`import ${JSON.stringify(url)};`], { type: 'text/javascript' })), { type: 'module' }), () => ok(null)));
});
/** The worker goes, with all it still had in its memory. The next one who asks makes a new one. */
export function sluit() { const b = baas; baas = null; b?.then(w => w?.terminate()); for (const [, fout] of wacht.values()) fout(new Error('gesloten')); wacht.clear(); }
export async function vraag(wat, ...arg) { const w = await begin(); return w ? new Promise((goed, fout) => { wacht.set(++nr, [goed, fout]); w.postMessage([nr, wat, arg]); }) : WERK[wat](...arg); }
