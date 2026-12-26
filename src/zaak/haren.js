/*
 * The hair of somebody who walks about. It is the hair of the chair (src/hair): the same guides, the same strands hanging between them, the same light on every strand, worked
 * out by the same shaders. What falls away is everything that lets it be cut and washed: nothing simulates here. The strands are worked out once and after that bent along with
 * head, neck and chest; the light in the hair is worked out again only when the light comes from another side, the colours once per camera. Further away fewer and wider strands.
 *
 *   haarUitSpel(raw)   the hair of the game as it hangs now, as one packed block { v: 2, wortel, buf } that can be kept
 *   pakHaar(block)     as a file (gzipped); haarVan(address of a file, or a block) reads it for
 *   new Haren(renderer, d, { stoel, hoofd, nek, borst })   .mesh .update(dt, bones) .vooraf(camera) .dispose()
 */
import * as THREE from 'three';
import { HEAD, EVAL, QUAD_VS, WEIGHTS_FS, LIGHT_FS, SEEN_FS, SHADOW_VS, SHADOW_FS, CAST_FS, LOOK_FS, HAIR_VS, HAIR_FS } from '../hair/shaders.js';
import { vraag, gz, MERK, K8, BY } from './lezer.js';
import { AANRAAK } from '../tel/telefoon.js';
import { stof } from './uiterlijk.js';

// On a phone her whole head is a hundred dots high: fewer strands, each as much wider, and as few points as the bend of a strand asks for. What was worked out for the strands was more work there than the picture itself.
const DOT = AANRAAK ? .95 : .62, LEAST = AANRAAK ? .045 : .06, CAST = AANRAAK ? .06 : .12, SELF = AANRAAK ? .1 : .2, MAP = AANRAAK ? 768 : 1024;
const KN = [0, 3, 7], clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const GETAL = ['uL', 'uFlat', 'uCoh', 'uClump', 'uLockR', 'uFrizz', 'uPow', 'uRamp', 'uRib', 'uSway', 'uTie', 'uLie', 'uGloss', 'uSheen', 'uSigma', 'uNape', 'uLockAO', 'uWidth'], RIJ = ['uDeep', 'uAxis', 'uVMin', 'uVInv'];

// ---------- packing ----------
// Along a guide a point lies almost where the two before it point to: what is written is the difference with that, low and high bytes apart, so that it packs small.
function neer(out, at, n, M, f) { let a = 0, b = 0; for (let i = 0; i < n; i++) { const v = f(i), m = i % M, w = m === 0 ? 0 : m === 1 ? a : 2 * a - b, d = (v - w) << 16 >> 16, z = (d << 1 ^ d >> 31) & 0xffff; out[at + i] = z & 255; out[at + n + i] = z >> 8; b = a; a = v; } return at + 2 * n; }
/** Takes the hair as it hangs now out of the game: raw is what createHair() gave (loadHair().raw). */
export function haarUitSpel(raw) {
  raw.finish?.(); const { sim, strands: st, pigment: pg, hr } = raw._, { G, M } = sim, T = st.type, P0 = hr.P, u = hr.u; sim.dirty.fill(1); sim.anyDirty = true; sim.pack(); hr.stale = true; hr.splat();
  // the strands lie in random order, so the first n of them cover the whole head
  const n = Math.min(st.count, Math.round(st.count * (P0 > 60 ? .5 : .38))), P = P0 > 60 ? Math.round(P0 * .72) : 24, wortel = [0, 0, 0], k0 = [0, 0, 0]; let c0 = 0;
  for (let s = 0; s < n; s += 5) { const i = pg.seg(s, 1) * 4, d = pg.paste[i + 3] > 40 ? pg.paste : pg.col; for (let c = 0; c < 3; c++) k0[c] += (d[i + c] / 255) ** 2; c0++; } for (let c = 0; c < 3; c++) wortel[c] = k0[c] / c0;
  // what keeps a hair out of her clothes in the chair is left behind there: the short ones that would stick through a collar end before it
  const lang = Float32Array.from({ length: n }, (_, s) => st.s0[s * 4 + 3]), sh = st.shell; if (sh) { st.shell = null; for (let s = 0; s < n; s++) { if (!(lang[s] < .12)) continue; st.prep(s); for (let q = .006; q < lang[s]; q += .006) { const o = st.at(q); if (o[1] < 1.22 && (sh.clothD(o[0], o[1], o[2]) < .0004 || sh.skinD(o[0], o[1], o[2]) < -.003)) { lang[s] = Math.max(.003, q - .006); break; } } } st.shell = sh; }
  const kop = { G, M, n, P, P0, N0: st.count, getal: Object.fromEntries(GETAL.map(k => [k, u[k].value])), rij: Object.fromEntries(RIJ.map(k => [k, u[k].value.toArray()])), bounds: hr.bounds, bow: hr.bow, wortel, slag: T.q > .7 ? Math.PI * 2 / T.omega : 0 };
  const V0 = hr.vol, { nx: vx, ny: vy, nz: vz } = V0; kop.vol = [vx, vy, vz]; const json = new TextEncoder().encode(JSON.stringify(kop)), GM = G * M, tot = 8 + json.length + GM * 2 * 5 + GM * 4 + G * 6 + n * (6 + 2 + 4 + 6 + 1 + 4 + 9) + vx * vy * vz * 2, B = new Uint8Array(tot); new DataView(B.buffer).setUint32(0, MERK, true); new DataView(B.buffer).setUint32(4, json.length, true); B.set(json, 8); let at = 8 + json.length;
  const q = (v, k) => clamp(Math.round(v * k), -32768, 32767), tp = sim.texP, tn = sim.texN, ta = sim.texA, b8 = v => clamp(Math.round(v), 0, 255);
  for (const [f, k, o] of [[tp, 40000, 0], [tp, 40000, 1], [tp, 40000, 2], [tp, 200, 3], [tn, 1e6, 3]]) at = neer(B, at, GM, M, i => q(f[i * 4 + o] - (f === tp && o === 1 ? BY : 0), k));
  for (let i = 0; i < GM; i++) { const e = i * 4; B[at + i] = b8(ta[e] * 255); B[at + GM + i] = b8((ta[e + 1] - Math.floor(ta[e + 1])) * 255); B[at + GM * 2 + i] = Math.floor(ta[e + 2]) << 2 | b8(clamp((ta[e + 2] - Math.floor(ta[e + 2])) / .013) * 3); B[at + GM * 3 + i] = b8(ta[e + 3] * 255); } at += GM * 4;
  const los = (n, w, f) => { for (let i = 0; i < n; i++) for (let c = 0; c < w; c++) { const v = f(i, c) & 0xffff; B[at + i + c * 2 * n] = v & 255; B[at + i + (c * 2 + 1) * n] = v >> 8; } at += n * w * 2; }, byte = (n, w, f) => { for (let i = 0; i < n; i++) for (let c = 0; c < w; c++) B[at + i + c * n] = b8(f(i, c)); at += n * w; };
  los(G, 3, (g, c) => q(sim.nor[g * 3 + c], 32000)); los(n, 3, (s, c) => st.s0[s * 4 + c]); los(n, 1, s => clamp(Math.round(lang[s] * 50000), 0, 65535)); byte(n, 4, (s, c) => st.s1[s * 4 + c] * 255); los(n, 3, (s, c) => q(st.s2[s * 4 + c] - (c === 1 ? BY : 0), 80000));
  byte(n, 1, s => { const w = st.s2[s * 4 + 3]; return Math.min(127, Math.round(w % 10 * 50)) | (w >= 10 ? 128 : 0); }); byte(n, 4, (s, c) => st.s3[s * 4 + c] * (c ? 255 : 255 / 6.2831853));
  byte(n, 9, (s, c) => { const i = pg.seg(s, KN[c / 3 | 0]) * 4 + c % 3, a = pg.paste[(i & ~3) + 3] / 255 > .3 ? .9 : 0; return pg.col[i] * (1 - a) + pg.paste[i] * a; });
  for (let e = 0; e < 2; e++) for (let i = 0; i < vx * vy * vz; i++) B[at++] = V0.b[i * 2 + e];
  return { v: 2, wortel, buf: B.buffer };
}
export const pakHaar = async a => new Blob([await gz(a.buf, CompressionStream)]);
/** The hair of a file, or of what haarUitSpel gave, ready to be drawn. */
export const haarVan = v => typeof v === 'string' ? vraag('haarBestand', v) : vraag('haar', v.buf);
/** Is this hair of the kind this file can draw? What was kept by an older version of the game is not. */
export const kan = a => a?.v === 2 && a.buf?.byteLength > 100;
// ---------- drawing ----------
const POINTS_FS = HEAD + EVAL + /* glsl */`
out vec4 o;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); int s = c.y * uSpr + c.x / uPts, j = c.x % uPts; if (s >= uCount) { o = vec4(0); return; }
  float a = texelFetch(tS0, sc(s), 0).w * pow(float(j) / float(uPts - 1), uPow); vec3 p; vec4 m; evalStrand(s, a, p, m); o = vec4(p, a);
}`;
// Roots go with the head; what hangs lower goes more and more with neck and chest, and lags behind when she sets off or turns. In the space of the head, as the light and the volume are.
const BUIG_FS = HEAD + /* glsl */`
out vec4 o; uniform sampler2D tRust, tS0; uniform int uPts, uSpr, uCount; uniform mat4 uNek, uBorst; uniform vec3 uZwaai;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); int s = c.y * uSpr + c.x / uPts; if (s >= uCount) { o = vec4(0); return; } vec4 p = texelFetch(tRust, c, 0); float cut = texelFetch(tS0, ivec2(s & 255, s >> 8), 0).w, t = p.w / max(cut, 1e-4);
  float laag = smoothstep(.10, .85, t), b = smoothstep(1.150, 1.055, p.y) * laag, n = smoothstep(1.215, 1.150, p.y) * laag * (1. - b); vec4 q = vec4(p.xyz, 1.);
  o = vec4(p.xyz * (1. - b - n) + (uNek * q).xyz * n + (uBorst * q).xyz * b + uZwaai * p.w * p.w * (1. - .45 * b), p.w);
}`;
const LICHT_FS = LIGHT_FS.replace(/texelFetch\(tDye, ivec2\([^)]*\), 0\)/g, 'vec4(0.)'), ZIE_FS = SEEN_FS.replace(/float dens\(vec3 p\) \{.*\n/, 'float dens(vec3 p) { vec2 v = texture(tVol, (p - uVMin) * uVInv).rg; return v.r + 3. * smoothstep(.75, 1., v.g); }\n');
const BIAS = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
const doek = (w, h, type, count = 1) => new THREE.WebGLRenderTarget(w, h, { type, count, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false });
const plaat = (d, w, h, type = THREE.FloatType) => { const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, type); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };

// what everybody shares: a square to draw on, a shadow picture that is used and forgotten, the light of the room
let samen = null;
function gemeen(renderer) {
  if (samen?.renderer === renderer) return samen; samen?.weg(); const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), ss = new THREE.Scene(), sMesh = new THREE.Mesh(); quad.frustumCulled = sMesh.frustumCulled = false; qs.add(quad); ss.add(sMesh); qs.matrixWorldAutoUpdate = false;
  const rt = new THREE.WebGLRenderTarget(MAP, MAP, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); rt.depthTexture = new THREE.DepthTexture(MAP, MAP, THREE.UnsignedIntType);
  const geos = new Map();   // a strand of P points; the same for everybody with that many
  const G = samen = { renderer, quad, qs, qc: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), ss, sMesh, rt, scam: new THREE.OrthographicCamera(-.4, .4, .4, -.4, .01, 2),
    streng(P) { const g = new THREE.InstancedBufferGeometry(), R = P * 2 - 1; let b = geos.get(P); if (!b) { const v = new Float32Array(R * 6), half = Math.ceil((P - 1) / 2), ix = new Uint16Array((P - 1) * 18 + half * 6); let n = 0; for (let j = 0; j < R; j++) v.set([-1, j / 2, 0, 1, j / 2, 0], j * 6); const link = (a, b) => { ix.set([a * 2, a * 2 + 1, b * 2, a * 2 + 1, b * 2 + 1, b * 2], n); n += 6; }; for (let j = 0; j < P - 1; j++) link(j * 2, j * 2 + 2); for (let j = 0; j < R - 1; j++) link(j, j + 1); for (let j = 0; j < P - 1; j += 2) link(j * 2, Math.min(j + 2, P - 1) * 2); geos.set(P, b = [v, ix]); } g.setAttribute('position', new THREE.BufferAttribute(b[0], 3)); g.setIndex(new THREE.BufferAttribute(b[1], 1)); return g; },
    lichten(scene) { // the lights that hang in the room, looked for now and then
      const nu = performance.now(); if (this.scene !== scene || nu - this.sinds > 4000) { this.scene = scene; this.sinds = nu; this.lijst = []; scene.traverse(o => { if (o.isDirectionalLight) this.lijst.push(o); }); }
      const env = scene.environment; if (env !== this.env) { this.env = env; this.rondom = env ? rondom(renderer, scene) : null; } return this; },
    weg() { quad.geometry.dispose(); rt.depthTexture.dispose(); rt.dispose(); this.scene = this.lijst = this.env = null; samen = null; } }; return G;
}
/** The salon closes: what everybody shared held on to the whole of it. */
export function vergeet() { samen?.weg(); samen = null; }
/** What the surroundings throw on a white ball from six sides (as HairRenderer.captureEnvironment). */
function rondom(r, scene) {
  const s = new THREE.Scene(); s.environment = scene.environment; s.environmentRotation.copy(scene.environmentRotation); const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 })); s.add(ball);
  const cam = new THREE.OrthographicCamera(-.12, .12, .12, -.12, .1, 10), rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.FloatType, format: THREE.RGBAFormat }), px = new Float32Array(64), keep = r.getRenderTarget(), auto = r.autoClear, out = []; r.autoClear = true;
  for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { cam.position.set(...d).multiplyScalar(3); cam.up.set(0, d[1] ? 0 : 1, d[1] ? 1 : 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); r.setRenderTarget(rt); r.clear(); r.render(s, cam); r.readRenderTargetPixels(rt, 0, 0, 4, 4, px); out.push(V(px[20], px[21], px[22])); }
  r.setRenderTarget(keep); r.autoClear = auto; rt.dispose(); ball.geometry.dispose(); ball.material.dispose(); return out;
}

export class Haren {
  constructor(renderer, D, { stoel = [0, 0, 0], hoofd, nek, borst }) {
    const { kop, R } = D, { G, M, n, P } = kop, C = this.C = gemeen(renderer), spr = Math.floor(2048 / P), rows = Math.ceil(n / spr); Object.assign(this, { renderer, kop, n, P, rows, zon: () => 1 });
    const vol = this.vol = new THREE.Data3DTexture(D.vol, ...kop.vol); vol.format = THREE.RGFormat; vol.type = THREE.UnsignedByteType; vol.minFilter = vol.magFilter = THREE.LinearFilter; vol.unpackAlignment = 1; vol.needsUpdate = true;
    this.t = { tP: plaat(D.tp, M, G), tN: plaat(D.tn, M, G), tA: plaat(D.ta, M, G), tS0: plaat(D.s0, 256, R), tS1: plaat(D.s1, 256, R), tS2: plaat(D.s2, 256, R), tS3: plaat(D.s3, 256, R), tCol: plaat(D.col, 256, R * K8, THREE.UnsignedByteType) };
    const u = this.u = { tVol: { value: vol }, tW0: { value: null }, tW1: { value: null }, tW2: { value: null }, tPos: { value: null }, tRust: { value: null }, uPts: { value: P }, uSpr: { value: spr }, uCount: { value: n }, uKeep: { value: 1e9 }, uWide: { value: 1 }, uLdir: { value: [V(0, 1), V(0, 1), V(0, 1)] }, tShadow: { value: C.rt.depthTexture }, uSM: { value: new THREE.Matrix4() }, uSoft: { value: .004 }, uRange: { value: 1 },
      tSeen: { value: null }, uEye: { value: V() }, uCull: { value: new THREE.Vector4(1, .1, .3, .03) }, uRes: { value: new THREE.Vector2(1, 1) }, uMinPx: { value: 1.05 }, uScale: { value: 2 }, tLook: { value: null }, uHM: { value: new THREE.Matrix4() }, uMVP: { value: new THREE.Matrix4() }, uEyeW: { value: V() }, tVis: { value: null }, tAlb: { value: null }, tPrev: { value: null }, uPrev: { value: 0 }, uTime: { value: 0 }, uDither: { value: 2.2 }, uExposureFix: { value: 1 },
      uLdirW: { value: [V(0, 1), V(0, 1), V(0, 1)] }, uLcol: { value: [V(), V(), V()] }, uAmb: { value: Array.from({ length: 6 }, () => V(.3, .3, .3)) }, uArea: { value: [.01, .01, .01] }, uNek: { value: new THREE.Matrix4() }, uBorst: { value: new THREE.Matrix4() }, uZwaai: { value: V() } };
    for (const k in this.t) u[k] = { value: this.t[k] }; for (const k in kop.getal) u[k] = { value: kop.getal[k] }; for (const k in kop.rij) u[k] = { value: kop.rij[k].length === 2 ? new THREE.Vector2(...kop.rij[k]) : V(...kop.rij[k]) };
    const mat = (vs, fs, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, ...o }), diep = { depthTest: true, depthWrite: true, side: THREE.DoubleSide };
    this.m = { weeg: mat(QUAD_VS, WEIGHTS_FS), punt: mat(QUAD_VS, POINTS_FS), buig: mat(QUAD_VS, BUIG_FS), licht: mat(QUAD_VS, LICHT_FS), zie: mat(QUAD_VS, ZIE_FS), kijk: mat(QUAD_VS, LOOK_FS), schaduw: mat(SHADOW_VS, SHADOW_FS, { ...diep, colorWrite: false }), werp: mat(SHADOW_VS, CAST_FS, diep), haar: new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: HAIR_VS, fragmentShader: HAIR_FS, uniforms: u, side: THREE.DoubleSide, alphaToCoverage: true }) };
    this.rtW = doek(256, R, THREE.FloatType, 3); if (AANRAAK) this.rtW.textures[1].type = this.rtW.textures[2].type = THREE.HalfFloatType; /* a phone cannot draw three pictures of full numbers at once; offsets of a few centimetres and factors round 1 do with half */ u.tW0.value = this.rtW.textures[0]; u.tW1.value = this.rtW.textures[1]; u.tW2.value = this.rtW.textures[2]; const w = spr * P; this.w = w; this.rust = doek(w, rows, THREE.FloatType); this.pos = doek(w, rows, THREE.FloatType); this.rtL = doek(w, rows, THREE.UnsignedByteType, 2); u.tRust.value = this.rust.texture; u.tVis.value = this.rtL.textures[0]; u.tAlb.value = this.rtL.textures[1];
    const g = C.streng(P), few = this.few = (P - 1) * 6, mesh = this.mesh = new THREE.Mesh(g, this.m.haar), v4 = new THREE.Vector4(); g.setDrawRange(0, few); this.sg = C.streng(P); this.sg.setDrawRange(0, few); mesh.name = 'haar'; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.castShadow = true; mesh.customDepthMaterial = this.m.werp; mesh.raycast = () => {};
    this.maat = (r, m) => { r.getCurrentViewport(v4); u.uRes.value.set(v4.z, v4.w); if (m) m.uniformsNeedUpdate = true; return v4.w; };
    mesh.onBeforeRender = (r, s, cam) => { this.vooraf(s, cam); this.maat(r, this.m.haar); u.uMinPx.value = 1.05; };
    // a third of the strands is enough for a shadow, each as much wider
    mesh.onBeforeShadow = r => { const k = Math.min(n, Math.max(1, Math.round(kop.N0 * CAST))); g.instanceCount = k; g.setDrawRange(0, few); u.uMinPx.value = 1; u.uScale.value = 1.8 * kop.N0 / k; this.maat(r, this.m.werp); };
    this.rustBeen = { head: hoofd, neck: nek, chest: borst }; this.af = V(...stoel); this.H = new THREE.Matrix4(); this.Hi = new THREE.Matrix4(); this.lit = V(9, 9, 9); this.gezien = []; this.posNo = 0; this.lightNo = 0; this.licht0 = true; this.zw = V(); this.vz = V(); this.snel = V(); this.q = [new THREE.Matrix4(), V(), V()];
    this.pas(this.m.weeg, this.rtW); this.pas(this.m.punt, this.rust);
  }
  pas(m, rt, rij = rt.height) { const { renderer: r, C } = this, keep = r.getRenderTarget(), face = r.getActiveCubeFace(), auto = r.autoClear, sh = r.shadowMap.enabled; r.autoClear = false; r.shadowMap.enabled = false; rt.scissorTest = true; rt.scissor.set(0, 0, rt.width, Math.min(rt.height, Math.ceil(rij))); C.quad.material = m; r.setRenderTarget(rt); r.render(C.qs, C.qc); r.setRenderTarget(keep, face); r.autoClear = auto; r.shadowMap.enabled = sh; }

  /** What is worked out before she is drawn. */
  get passen() { const { buig, licht, zie, kijk, schaduw } = this.m; return [buig, licht, zie, kijk, schaduw]; }

  /** Bones have moved. W, at: turn and place of every bone in the space of the body; P: where it was at rest. */
  update(dt, { W, at, S }) {
    const { u, af, H, Hi, q: [M, T, want] } = this, zet = (o, b) => { o.makeRotationFromQuaternion(W[b]); return o.setPosition(T.copy(this.rustBeen[b]).add(af).applyQuaternion(W[b]).negate().add(at[b]).add(af)); };
    zet(H, 'head'); Hi.copy(H).invert(); zet(u.uNek.value, 'neck').premultiply(Hi); zet(u.uBorst.value, 'chest').premultiply(Hi); this.mesh.matrix.makeTranslation(-af.x, -af.y, -af.z).multiply(H); this.mesh.matrixWorldNeedsUpdate = true;
    // sway: the hair stays a little behind whenever the head speeds up, slows down or turns
    T.set(0, 1.12, -.09).applyMatrix4(H); if (!this.vorige) this.vorige = T.clone(); want.copy(T).sub(this.vorige).divideScalar(Math.max(dt, 1e-3)); this.vorige.copy(T); this.snel.lerp(want, 1 - Math.exp(-dt * 12)); const { zw, vz, snel } = this, h = Math.min(dt, .033);
    zw.addScaledVector(vz, dt); vz.x += (-snel.x * 26 - 62 * zw.x - 7 * vz.x) * h; vz.z += (-(snel.z + (S?.v ?? 0) * .10) * 20 - 62 * zw.z - 7 * vz.z) * h; vz.y = 0; zw.clampLength(0, .30); T.set(zw.x, 0, zw.z).multiplyScalar(this.kop.slag ? .75 : 1); u.uZwaai.value.copy(T).transformDirection(Hi).multiplyScalar(T.length());
    // only when something moved further than a tenth of a millimetre or so
    const k = this.key ??= new Float32Array(27).fill(9); let ver = 0, i = 0; for (const e of [u.uNek.value.elements, u.uBorst.value.elements]) for (let c = 0; c < 4; c++) for (let j = 0; j < 3; j++, i++) ver += Math.abs(e[c * 4 + j] - k[i]); for (const x of u.uZwaai.value) { ver += Math.abs(x - k[i]) * .1; i++; }
    if (ver > (AANRAAK ? 6e-4 * Math.max(1, this.ver || 1) : 2e-4)) { i = 0; for (const e of [u.uNek.value.elements, u.uBorst.value.elements]) for (let c = 0; c < 4; c++) for (let j = 0; j < 3; j++, i++) k[i] = e[c * 4 + j]; for (const x of u.uZwaai.value) k[i++] = x; this.buigNu = true; }
    if (this.buigNu && (this.inBeeld > 0 || !this.posNo)) this.buig(); if (this.inBeeld > 0) this.inBeeld--; this.oud = true;
  }
  /** On a phone only the strands that are drawn from here are bent along. */
  buig() { this.buigNu = false; const rows = AANRAAK ? Math.min(this.rows, Math.ceil(Math.max(this.nodig || 0, this.kop.N0 * CAST + 1) / this.u.uSpr.value)) : this.rows; this.gebogen = rows * this.u.uSpr.value; this.pas(this.m.buig, this.pos, rows); this.u.tPos.value = this.pos.texture; this.posNo++; }

  /** Before this camera draws: how many strands, light in the hair if it has changed, the colours this camera sees. */
  vooraf(scene, cam) {
    const { u, kop, mesh, renderer: r } = this, m = mesh.matrixWorld.elements, e = cam.matrixWorld.elements, b = kop.bounds, H = this.maat(r), ax = m[0] * b[0] + m[4] * b[1] + m[8] * b[2] + m[12] - e[12], ay = m[1] * b[0] + m[5] * b[1] + m[9] * b[2] + m[13] - e[13], az = m[2] * b[0] + m[6] * b[1] + m[10] * b[2] + m[14] - e[14];
    this.inBeeld = 12; if (this.buigNu && !AANRAAK) this.buig(); const dist = Math.max(.05, Math.hypot(ax, ay, az) - .08), k = cam.projectionMatrix.elements[5] * .5 * H / dist, px = kop.getal.uWidth * k, f0 = clamp(px / DOT, LEAST, 1), n = Math.max(1, Math.min(this.n, Math.round(kop.N0 * f0))), g = mesh.geometry;
    if (AANRAAK) { this.ver = dist; this.nodig = Math.max(n, (this.nodig || 0) * .97); if (this.buigNu || n > (this.gebogen || 0)) { this.nodig = Math.max(this.nodig, n * 1.15); this.buig(); } }
    if (this.oud) { this.oud = false; this.belicht(scene); } this.kleur(cam, n, e);
    g.instanceCount = n; const fijn = k * kop.bow * (kop.P0 / this.P) ** 2, grof = AANRAAK && fijn < .17; if (fijn > .9) g.setDrawRange(this.few, this.few * 2); else if (grof) g.setDrawRange(this.few * 3, Math.ceil((this.P - 1) / 2) * 6); else g.setDrawRange(0, this.few); const vol = n === this.n; u.uKeep.value = vol ? 1e9 : n; u.uWide.value = (vol ? 1 : 1.06) * kop.N0 / n; this.getekend = n;
  }
  belicht(scene) {
    const { u, C, kop, q: [, T] } = this, L = C.lichten(scene), inv = this.mInv ??= new THREE.Matrix4(), z = this.zon(), S = [], rot = this.mesh.matrixWorld; inv.copy(rot).invert();
    for (const l of L.lijst) if (l.visible && l.intensity > 0) S.push([l, l.intensity * (l.color.r + l.color.g + l.color.b) * (l.castShadow ? 1.5 : 1)]); S.sort((a, b) => b[1] - a[1]);
    for (let i = 0; i < 3; i++) { const l = S[i]?.[0], c = u.uLcol.value[i], d = u.uLdirW.value[i]; if (!l) { c.set(0, 0, 0); continue; } d.setFromMatrixPosition(l.matrixWorld).sub(T.setFromMatrixPosition(l.target.matrixWorld)).normalize(); c.set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity * z); u.uArea.value[i] = .004; u.uLdir.value[i].copy(d).transformDirection(inv); }
    const sterk = scene.environmentIntensity ?? 1; for (let i = 0; i < 6; i++) if (L.rondom) u.uAmb.value[i].copy(L.rondom[i]).multiplyScalar(sterk);
    if (!this.licht0 && (this.lit.distanceToSquared(u.uLdir.value[0]) < .004 || (this.wacht = (this.wacht || 0) + 1) < (AANRAAK ? 12 : 5))) return; this.licht0 = false; this.wacht = 0; this.lit.copy(u.uLdir.value[0]);
    // the shadow of the hair on itself, as seen from the light
    const { renderer: r } = this, d = u.uLdir.value[0], c = C.scam, b = kop.bounds, s = b[3], keep = r.getRenderTarget(), auto = r.autoClear, sh = r.shadowMap.enabled, nS = Math.min(this.n, Math.round(kop.N0 * SELF)); r.shadowMap.enabled = false; r.autoClear = false;
    c.left = c.bottom = -s; c.right = c.top = s; c.near = .01; c.far = s * 2 + .02; c.position.set(b[0] + d.x * (s + .01), b[1] + d.y * (s + .01), b[2] + d.z * (s + .01)); c.up.set(0, Math.abs(d.y) > .9 ? 0 : 1, Math.abs(d.y) > .9 ? 1 : 0); c.lookAt(b[0], b[1], b[2]); c.updateMatrixWorld(); c.updateProjectionMatrix();
    const pos = u.tPos.value; u.tPos.value = this.rust.texture; u.uRes.value.set(MAP, MAP); u.uMinPx.value = 1.6; u.uScale.value = .9 * kop.N0 / nS; this.m.schaduw.uniformsNeedUpdate = true; this.sg.instanceCount = nS; C.sMesh.geometry = this.sg; C.sMesh.material = this.m.schaduw; r.setRenderTarget(C.rt); r.clear(); r.render(C.ss, c); r.setRenderTarget(keep); r.autoClear = auto; r.shadowMap.enabled = sh;
    u.uSM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).premultiply(BIAS); u.uSoft.value = .0028 / (s * 2); u.uRange.value = c.far - c.near; this.pas(this.m.licht, this.rtL); u.tPos.value = pos; this.lightNo++;
  }
  /** Which strand points this camera can see, and their colours. Kept for two cameras, the picture and the mirror. */
  kleur(cam, n, e) {
    const { u, mesh } = this, eye = (this.eye ??= V()).set(e[12], e[13], e[14]).applyMatrix4((this.inv ??= new THREE.Matrix4()).copy(mesh.matrixWorld).invert()), rij = n / u.uSpr.value; let v = this.gezien.find(v => v.cam === cam);
    if (!v) { if (this.gezien.length < 2) this.gezien.push(v = { rt: doek(this.w, this.rows, THREE.UnsignedByteType), col: doek(this.w, this.rows, THREE.HalfFloatType), eye: V(9, 9, 9), key: new Float32Array(56), nu: new Float32Array(56) }); else v = this.gezien[0].laatst < this.gezien[1].laatst ? this.gezien[0] : this.gezien[1]; v.cam = cam; v.no = -1; } v.laatst = performance.now();
    if (v.no !== this.lightNo || n > v.n || v.eye.distanceToSquared(eye) > (AANRAAK && this.ver > 1.1 ? 3.6e-3 : 4e-4)) { u.uEye.value.copy(eye); this.pas(this.m.zie, v.rt, rij); v.eye.copy(eye); v.no = this.lightNo; v.n = n; v.key[0] = NaN; }
    u.uHM.value.copy(mesh.matrixWorld); u.uMVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(u.uHM.value); u.uEyeW.value.set(e[12], e[13], e[14]);
    const w = v.nu; w[0] = this.posNo; w[1] = this.lightNo; w[2] = n; w.set(u.uMVP.value.elements, 3); w.set(u.uHM.value.elements, 19); let i = 35; for (const c of u.uLcol.value) { w[i++] = c.x; w[i++] = c.y; w[i++] = c.z; } let zelfde = true; for (let c = 0; c < i && zelfde; c++) zelfde = w[c] === v.key[c];
    if (AANRAAK && !zelfde && v.key[0] === v.key[0] && w[2] <= v.key[2] && w[1] === v.key[1]) { let d = 0; for (let c = 3; c < 35; c++) d += Math.abs(w[c] - v.key[c]); if (d < .05 && (v.sinds = (v.sinds || 0) + 1) < 3) zelfde = true; else v.sinds = 0; }   // she only breathes: her colours every third picture
    u.tSeen.value = v.rt.texture; if (!zelfde) { this.pas(this.m.kijk, v.col, rij); v.key.set(w); } u.tLook.value = v.col.texture;
  }
  dispose() { for (const k in this.t) this.t[k].dispose(); this.vol.dispose(); for (const k of ['rtW', 'rust', 'pos', 'rtL']) this[k].dispose(); for (const v of this.gezien) { v.rt.dispose(); v.col.dispose(); } this.gezien.length = 0; stof(this.renderer, 'haar', [...Object.values(this.m), this.mesh.customDepthMaterial]); this.mesh.geometry.dispose(); this.sg.dispose(); this.mesh.removeFromParent(); }
}
