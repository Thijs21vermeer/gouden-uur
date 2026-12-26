// Graphics card side: strand points, self shadow, lighting and the drawn hair.
import * as THREE from 'three';
import { gridTexture } from './shell.js';
import { AANRAAK, TELEFOON } from '../tel/telefoon.js';
import { HEAD, EVAL, QUAD_VS, WEIGHTS_FS, POINTS_FS, LIGHT_FS, PREVIEW_FS, SEEN_FS, SHADOW_VS, SHADOW_FS, CAST_FS, LOOK_FS, HAIR_VS, HAIR_FS } from './shaders.js';

const tex = (data, w, h, type = THREE.FloatType) => { const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, type); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
const target = (w, h, type, count = 1, opt = {}) => new THREE.WebGLRenderTarget(w, h, { type, count, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false, ...opt });

/*
 * A phone draws the same head of hair with less. Null on the Mac, where nothing changes.
 *   px     how wide a hair is drawn, in pixels of the picture: thinner than one pixel most of them would be thrown away again after all the work, so there are fewer of them, each a full pixel wide (same cover)
 *   wide   never wider than this, whatever the governor asks    least, most   share of her hairs that is drawn, and that there is room for on the card
 *   cast, self   how many throw a shadow on her skin and on the hair itself; soft shadows need few    map   size of the latter
 */
export const TEL = AANRAAK ? { px: TELEFOON ? 1 : 0.8, wide: 1.3, least: 0.1, most: 0.55, cast: 2400, self: 2200, map: 512, bow: 1.5 } : null;

/** Phone: sends only the lines of a table that are in use, instead of all of it every time. `needsUpdate` then only says that it has changed. */
export function byRows(t) { let real = false; Object.defineProperty(t, 'needsUpdate', { configurable: true, set(v) { if (v !== true) return; if (real) { this.version++; this.source.needsUpdate = true; } else { this.late = true; this.have = 0; } } }); t.late = true; t.have = 0; t.first = () => { real = true; t.needsUpdate = true; real = false; }; return t; }
/** Lines a to b (not included) of table t. */
export function sendRows(r, t, a, b) {
  const q = r.properties.get(t), { data, width, height } = t.image; if (!q.__webglTexture) { t.first(); r.initTexture(t); return height; } b = Math.min(b, height); if (!(b > a)) return b; const gl = r.getContext();
  r.state.bindTexture(gl.TEXTURE_2D, q.__webglTexture); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, a, width, b - a, gl.RGBA, t.type === THREE.FloatType ? gl.FLOAT : gl.UNSIGNED_BYTE, data, a * width * 4); return b;
}
/** The first n lines have to be there: what is missing or has changed is sent. */
export const needRows = (r, t, n) => { t.late = false; if (n > t.have) t.have = sendRows(r, t, t.have, n); };

export class HairRenderer {
  constructor({ renderer, scene, sim, strands, pigment, quality }) {
    Object.assign(this, { renderer, scene, sim, strands, pigment, quality }); const { G, M } = sim, R = strands.rows;
    this.t = { P: tex(sim.texP, M, G), N: tex(sim.texN, M, G), A: tex(sim.texA, M, G), S0: tex(strands.s0, 256, R), S1: tex(strands.s1, 256, R), S2: tex(strands.s2, 256, R), S3: tex(strands.s3, 256, R), col: tex(pigment.col, 256, R * 8, THREE.UnsignedByteType), dye: tex(pigment.paste, 256, R * 8, THREE.UnsignedByteType) };
    this.tel = TEL; if (TEL) { for (const k in this.t) byRows(this.t[k]); this.block = 50; sim.block = new Uint8Array(Math.ceil(G / this.block)).fill(1); sim.blockOf = this.block; }
    this.flagTex = new THREE.DataTexture(strands.flag, 256, R, THREE.RedFormat, THREE.UnsignedByteType); this.flagTex.minFilter = this.flagTex.magFilter = THREE.NearestFilter;
    this.u = {
      tP: { value: this.t.P }, tN: { value: this.t.N }, tA: { value: this.t.A }, tS0: { value: this.t.S0 }, tS1: { value: this.t.S1 }, tS2: { value: this.t.S2 }, tS3: { value: this.t.S3 }, tW0: { value: null }, tW1: { value: null }, tW2: { value: null }, tPos: { value: null },
      uL: { value: 0.4 }, uFlat: { value: 1 }, uCoh: { value: 1 }, uClump: { value: 0.4 }, uLockR: { value: 0.002 }, uFrizz: { value: 0.001 }, uPow: { value: 1 }, uRamp: { value: 0.028 }, uKeep: { value: 1e9 }, uWide: { value: 1 }, uPts: { value: 26 }, uSpr: { value: 1 }, uCount: { value: 1 },
      uNape: { value: -9 }, uLie: { value: 0 }, tVol: { value: null }, uVMin: { value: new THREE.Vector3() }, uVInv: { value: new THREE.Vector3() }, uLdir: { value: [0, 1, 2].map(() => new THREE.Vector3(0, 1, 0)) }, tShadow: { value: null }, tCol: { value: this.t.col }, tDye: { value: this.t.dye }, uSM: { value: new THREE.Matrix4() }, uSoft: { value: 0.004 }, uGloss: { value: 0.5 }, uRib: { value: 0 }, uDeep: { value: new THREE.Vector2(1, 0) }, uSway: { value: 0 }, uTie: { value: 0.05 }, uSheen: { value: 1 }, uSigma: { value: 0.2 }, uRange: { value: 1 }, uAxis: { value: new THREE.Vector3() },
      uBc: { value: new THREE.Vector3() }, uBu: { value: new THREE.Vector3() }, uBn: { value: new THREE.Vector3() }, uBv: { value: new THREE.Vector3() }, uBh: { value: new THREE.Vector2() }, tFlag: { value: this.flagTex },
      uLockAO: { value: 0.5 }, tSkin: { value: null }, tCloth: { value: null }, uSkO: { value: new THREE.Vector3() }, uSkN: { value: new THREE.Vector3(2, 2, 2) }, uClO: { value: new THREE.Vector3() }, uClN: { value: new THREE.Vector3(2, 2, 2) }, uSkH: { value: 1 }, uClH: { value: 1 }, uNeck: { value: new THREE.Vector3() }, uNeckW: { value: new THREE.Vector4() }, uToNeck: { value: new THREE.Matrix4() }, uShift: { value: 0 }, tSeen: { value: null }, uEye: { value: new THREE.Vector3() }, uCull: { value: new THREE.Vector4(0, 0.1, 0.3, 0.03) }, uShell: { value: new THREE.Vector4() }, uBand: { value: new THREE.Vector4() }, uToChest: { value: new THREE.Matrix4() }, uStay: { value: new THREE.Matrix4() }, uStays: { value: 0 },
      uRes: { value: new THREE.Vector2(1, 1) }, uMinPx: { value: 1.0 }, uWidth: { value: 0.00015 }, uScale: { value: 2 },
      tLook: { value: null }, uHM: { value: new THREE.Matrix4() }, uMVP: { value: new THREE.Matrix4() }, uEyeW: { value: new THREE.Vector3() }, tVis: { value: null }, tAlb: { value: null }, tPrev: { value: null }, uPrev: { value: 0 }, uTime: { value: 0 }, uDither: { value: 2.2 }, uExposureFix: { value: 1 },
      uLdirW: { value: [0, 1, 2].map(() => new THREE.Vector3(0, 1, 0)) }, uLcol: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, uAmb: { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3(0.3, 0.3, 0.3)) }, uArea: { value: [0.01, 0.01, 0.01] },
    };
    const mat = (vs, fs, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: this.u, depthTest: false, depthWrite: false, toneMapped: false, ...o });
    this.mWeights = mat(QUAD_VS, WEIGHTS_FS); this.mPoints = mat(QUAD_VS, POINTS_FS); this.mLight = mat(QUAD_VS, LIGHT_FS); this.mPreview = mat(QUAD_VS, PREVIEW_FS); this.mSeen = mat(QUAD_VS, SEEN_FS); this.mLook = mat(QUAD_VS, TEL ? LOOK_FS.replace('//TEL', '') : LOOK_FS); this.posNo = 0; this.seen = []; this.lightNo = 0; this.cull = true;
    this.mShadow = mat(SHADOW_VS, SHADOW_FS, { depthTest: true, depthWrite: true, side: THREE.DoubleSide, colorWrite: false });
    this.mCast = mat(SHADOW_VS, CAST_FS, { depthTest: true, depthWrite: true, side: THREE.DoubleSide });
    this.mHair = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: TEL ? HAIR_VS.replace('//TEL', '') : HAIR_VS, fragmentShader: HAIR_FS, uniforms: this.u, side: THREE.DoubleSide, alphaToCoverage: true });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mPoints); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.rtW = target(256, R, THREE.FloatType, 3); if (AANRAAK) this.rtW.textures[1].type = this.rtW.textures[2].type = THREE.HalfFloatType; /* a phone cannot draw three pictures of full numbers at once; offsets of a few centimetres and factors round 1 do with half */ this.u.tW0.value = this.rtW.textures[0]; this.u.tW1.value = this.rtW.textures[1]; this.u.tW2.value = this.rtW.textures[2];
    this.rtPrev = target(256, R, THREE.FloatType); this.u.tPrev.value = this.rtPrev.texture;
    const sm = this.map = TEL ? TEL.map : 1024; this.rtShadow = new THREE.WebGLRenderTarget(sm, sm, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.rtShadow.depthTexture = new THREE.DepthTexture(sm, sm, THREE.UnsignedIntType); this.u.tShadow.value = this.rtShadow.depthTexture;
    this.scam = new THREE.OrthographicCamera(-0.4, 0.4, 0.4, -0.4, 0.01, 2); this.ss = new THREE.Scene();
    this.vol = { nx: 36, ny: 52, nz: 36 }; const V = this.vol; V.d = new Float32Array(V.nx * V.ny * V.nz); V.b = new Uint8Array(V.d.length * 2); V.t = new THREE.Data3DTexture(V.b, V.nx, V.ny, V.nz); V.t.format = THREE.RGFormat; V.t.type = THREE.UnsignedByteType; V.t.minFilter = V.t.magFilter = THREE.LinearFilter; V.t.unpackAlignment = 1; this.u.tVol.value = V.t; V.age = 0;
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mHair); this.mesh.name = 'hair'; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.castShadow = true; this.mesh.customDepthMaterial = this.mCast; this.mesh.raycast = () => {};
    const v4 = new THREE.Vector4(), size = (r, m) => { r.getCurrentViewport(v4); this.u.uRes.value.set(v4.z, v4.w); m.uniformsNeedUpdate = true; };
    this.mesh.onBeforeRender = (r, sc, cam) => {
      size(r, this.mHair); this.u.uMinPx.value = this.minPx;
      // Far away or small on screen (the mirror): fewer, wider strands with the same total cover.
      const e = cam.matrixWorld.elements, m = this.mesh.matrixWorld.elements, b = this.bounds, dx = m[0] * b[0] + m[4] * b[1] + m[8] * b[2] + m[12] - e[12], dy = m[1] * b[0] + m[5] * b[1] + m[9] * b[2] + m[13] - e[13], dz = m[2] * b[0] + m[6] * b[1] + m[10] * b[2] + m[14] - e[14];
      const px = this.u.uWidth.value * cam.projectionMatrix.elements[5] * 0.5 * v4.w / (cam.isPerspectiveCamera ? Math.max(0.05, Math.hypot(dx, dy, dz) - 0.08) : 1), f = TEL ? Math.min(TEL.most, Math.max(TEL.least, px * 1.06 / TEL.wide, px / TEL.px * this.detail)) : Math.min(1, Math.max(0.3, px / this.lodPx)) * this.detail, n = Math.max(1, Math.round(this.count * f));
      this.asked = Math.max(this.asked, n); if (n > this.ready) { this.fill(n); size(r, this.mHair); this.u.uMinPx.value = this.minPx; }   // closer by, or a photo: work out the rest of the strands first
      this.look(cam, m, n); this.mesh.geometry.instanceCount = n;
      // Close by, where a straight piece lies visibly beside the curve, the strand with the extra rings is drawn.
      const near = cam.projectionMatrix.elements[5] * 0.5 * v4.w / Math.max(0.05, Math.hypot(dx, dy, dz)), few = (this.P - 1) * 6; this.near = Math.max(near, (this.near || 0) * 0.98); this.fine = near * this.bow > this.bowPx; this.mesh.geometry.setDrawRange(this.fine ? few : 0, this.fine ? few * 2 : few); this.u.uKeep.value = f > 0.995 ? 1e9 : n; this.u.uWide.value = f > 0.995 ? 1 : 1.06 / f; this.drawn = n; this.timer?.begin();
    };
    this.mesh.onAfterRender = () => this.timer?.end();
    this.mesh.onBeforeShadow = r => { const c = this.casts(); this.mesh.geometry.instanceCount = c; if (TEL) this.mesh.geometry.setDrawRange(...this.rough); else this.mesh.geometry.setDrawRange(0, (this.P - 1) * 6); this.u.uMinPx.value = 1; this.u.uScale.value = TEL ? this.castScale * 0.3 * this.count / c : this.castScale; size(r, this.mCast); };
    this.bounds = this.bounds ?? [0, 1.2, 0, 0.35]; this.minPx = 1.05; this.lodPx = 0.62; this.bowPx = TEL ? TEL.bow : 0.9; this.bow = this.bow ?? 0.0004; this.castScale = 6; scene.add(this.mesh); this.sMesh = new THREE.Mesh(this.mesh.geometry, this.mShadow); this.sMesh.frustumCulled = false; this.ss.add(this.sMesh);
    this.lit = [0, 1, 2].map(() => new THREE.Vector3(9, 9, 9)); this.mP = this.mW = this.mL = this.mA = 0; this.stale = true; this.asked = 0; this.want = 1e9; this.askAge = 0; this.ready = 0; this.beat = 0; this.lit1 = this.lightNow = false; this.needW = this.needL = this.force = true; this.lights = []; this.lightAge = 1e9; this.ambientReady = false; this.initTimer();
  }
  /** How many hairs throw a shadow on her skin and her clothes, and on each other. */
  casts() { const n = Math.max(1, Math.round(this.count * 0.3)); return TEL ? Math.min(n, TEL.cast) : n; }
  selfs() { return TEL ? Math.min(Math.round(this.count * 0.3), TEL.self) : Math.round(this.count * Math.min(1, this.detail) * 0.3); }
  initTimer() {
    const gl = this.renderer.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); if (!ext) return; const open = []; let cur = null; this.gpu = { draw: [], sim: [] };
    this.timer = { kind: 'draw',
      begin: (kind = 'draw') => { if (cur || open.length > 24) return; if (gl.getQuery(ext.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)) return; cur = { q: gl.createQuery(), kind }; gl.beginQuery(ext.TIME_ELAPSED_EXT, cur.q); },
      end: () => { if (!cur) return; gl.endQuery(ext.TIME_ELAPSED_EXT); open.push(cur); cur = null; },
      poll: () => { while (open.length && gl.getQueryParameter(open[0].q, gl.QUERY_RESULT_AVAILABLE)) { const o = open.shift(), a = this.gpu[o.kind]; if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) { a.push(gl.getQueryParameter(o.q, gl.QUERY_RESULT) / 1e6); if (a.length > 600) a.shift(); } gl.deleteQuery(o.q); } } };
  }
  // Called when hair type changes: other number of points per strand, other textures.
  configure(T, count, width, frizzK) {
    const P = T.P, spr = Math.floor(2048 / P), cap = this.cap = TEL ? Math.min(count, Math.ceil(count * TEL.most * 1.03)) : count, rows = Math.ceil(cap / spr), u = this.u;
    if (this.P !== P || this.rowsP !== rows) {
      this.rtPos?.dispose(); this.rtLight?.dispose(); this.rtPos = target(spr * P, rows, THREE.FloatType); this.rtLight = target(spr * P, rows, THREE.UnsignedByteType, 2); this.P = P; this.rowsP = rows;
      const mk = () => {
        // First the strand from point to point, then the same strand with an extra ring halfway on the curve, for close by.
        const g = new THREE.InstancedBufferGeometry(), R = P * 2 - 1, v = new Float32Array(R * 6), step = P > 60 ? 2 : 3, ix = new Uint16Array((P - 1) * 18 + (TEL ? Math.ceil((P - 1) / step) * 6 : 0)); let n = 0;
        for (let j = 0; j < R; j++) v.set([-1, j / 2, 0, 1, j / 2, 0], j * 6); const link = (a, b) => { ix.set([a * 2, a * 2 + 1, b * 2, a * 2 + 1, b * 2 + 1, b * 2], n); n += 6; };
        for (let j = 0; j < P - 1; j++) link(j * 2, j * 2 + 2); for (let j = 0; j < R - 1; j++) link(j, j + 1); if (TEL) { this.rough = [n, 0]; for (let j = 0; j < P - 1; j += step) link(j * 2, Math.min(P - 1, j + step) * 2); this.rough[1] = n - this.rough[0]; }   // for shadows: every second or third point
        g.setAttribute('position', new THREE.BufferAttribute(v, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.setDrawRange(0, (P - 1) * 6); return g;
      };
      this.mesh.geometry.dispose(); this.sMesh.geometry.dispose(); this.mesh.geometry = mk(); this.sMesh.geometry = mk(); if (TEL) this.sMesh.geometry.setDrawRange(...this.rough);
    }
    u.tPos.value = this.rtPos.texture; u.tVis.value = this.rtLight.textures[0]; u.tAlb.value = this.rtLight.textures[1];
    u.uPts.value = P; u.uSpr.value = spr; u.uCount.value = count; u.uPow.value = T.pow; u.uRamp.value = T.ramp; u.uFlat.value = T.flat; u.uRib.value = T.rib ?? 0; u.uDeep.value.set(...(T.deep ?? [1, 0])); u.uSway.value = T.sway ?? 0; u.uTie.value = T.tie ?? 0.05; u.uLie.value = T.lie ?? 0; u.uCoh.value = T.coh; u.uClump.value = T.clump; u.uLockR.value = T.lockR; u.uFrizz.value = T.frizz * frizzK; u.uWidth.value = width; u.uGloss.value = T.gloss; u.uSheen.value = T.sheen ?? 1; u.uL.value = this.sim.L;
    this.bow = T.q > 0.6 ? T.q / T.omega * (1 - Math.cos(T.omega * this.sim.L / P / 2)) : 0.0004; this.count = count; this.setDetail(this.detail ?? 1); this.dirty = this.lightDirty = this.force = true; this.ready = 0;
  }
  // The body the strands are kept out of; again when the cape goes on or off.
  setShell(sh) {
    const u = this.u; this.shell = sh; u.tSkin.value = gridTexture(sh.skin); u.tCloth.value = gridTexture(sh.body); for (const [g, o, n, h] of [[sh.skin, u.uSkO, u.uSkN, u.uSkH], [sh.body, u.uClO, u.uClN, u.uClH]]) { o.value.set(g.x0, g.y0, g.z0); n.value.set(g.nx, g.ny, g.nz); h.value = g.h; }
    u.uNeck.value.fromArray(sh.neck); u.uNeckW.value.fromArray(sh.neckW); u.uShell.value.fromArray(sh.rest); u.uBand.value.set(sh.band[0], sh.band[1], 0, 0); this.dirty = true;
  }
  // Draw fewer, slightly wider strands (for the mirror or when the machine gets warm).
  setDetail(f) { const same = TEL && f === this.detail && this.sMesh.geometry.instanceCount === this.selfs(); this.detail = f; this.sMesh.geometry.instanceCount = this.selfs(); if (!same) this.dirty = true; }
  pass(mat, rt) { this.quad.material = mat; this.renderer.setRenderTarget(rt); this.renderer.render(this.qs, this.qc); }
  splat() {
    const { sim, strands } = this, { G, M, p, seg, live } = sim, V = this.vol, pass = strands.pass, d = V.d; let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (let g = 0; g < G; g++) for (let i = 0, k = g * M * 3; i < live[g] - 1; i++, k += 3) { const x = p[k], y = p[k + 1], z = p[k + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    { const q = 0.03, lo = v => Math.floor((v - 0.012) / q) * q, hi = v => Math.ceil((v + 0.012) / q) * q; x0 = lo(x0); y0 = lo(y0); z0 = lo(z0); x1 = hi(x1); y1 = hi(y1); z1 = hi(z1); }   // the box moves in jumps, so the head in it is worked out seldom
    const sx = (V.nx - 1) / (x1 - x0), sy = (V.ny - 1) / (y1 - y0), sz = (V.nz - 1) / (z1 - z0), nx = V.nx, nxy = V.nx * V.ny; d.fill(0);
    const wid = this.u.uWidth.value * sx * sy * sz;
    for (let g = 0; g < G; g++) for (let i = 1, j = g * M + 1, k = j * 3; i < live[g] - 1; i++, j++, k += 3) {
      const w = pass[j]; if (!w) break; const v = w * seg[j] * wid, jt = (g * 0.618034 + i * 0.7548777) % 1, fx = (p[k] + (p[k - 3] - p[k]) * jt - x0) * sx, fy = (p[k + 1] + (p[k - 2] - p[k + 1]) * jt - y0) * sy, fz = (p[k + 2] + (p[k - 1] - p[k + 2]) * jt - z0) * sz, a = fx | 0, b = fy | 0, c = fz | 0, u = fx - a, t = fy - b, s = fz - c, n = a + b * nx + c * nxy;
      const p0 = v * (1 - t) * (1 - s), p1 = v * t * (1 - s), p2 = v * (1 - t) * s, p3 = v * t * s;
      d[n] += p0 * (1 - u); d[n + 1] += p0 * u; d[n + nx] += p1 * (1 - u); d[n + nx + 1] += p1 * u; d[n + nxy] += p2 * (1 - u); d[n + nxy + 1] += p2 * u; d[n + nxy + nx] += p3 * (1 - u); d[n + nxy + nx + 1] += p3 * u;
    }
    const b = V.b, solid = !V.box || Math.abs(V.box[0] - x0) + Math.abs(V.box[1] - y0) + Math.abs(V.box[2] - z0) + Math.abs(V.box[3] - x1) + Math.abs(V.box[4] - y1) + Math.abs(V.box[5] - z1) > 0.004;
    if (solid) { V.box = [x0, y0, z0, x1, y1, z1]; let n = 1; for (let z = 0; z < V.nz; z++) for (let y = 0; y < V.ny; y++) for (let x = 0; x < V.nx; x++, n += 2) b[n] = clampByte((-sim.head.dist(x0 + x / sx, y0 + y / sy, z0 + z / sz) + 0.001) / 0.012 * 255); }
    for (let n = 0; n < d.length; n++) { const v = d[n] / 1200 * 255; b[n * 2] = v > 255 ? 255 : v; }
    V.t.needsUpdate = true; this.u.uVMin.value.set(x0 - 0.5 / sx, y0 - 0.5 / sy, z0 - 0.5 / sz); this.u.uVInv.value.set(sx / nx, sy / V.ny, sz / V.nz); this.u.uSigma.value = 1200 * 0.115;
    this.bounds = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2];
  }
  // Reads the lights that already hang in the scene; the three strongest get their own highlight.
  collectLights(head) {
    if (++this.lightAge > 40) { this.lightAge = 0; this.lights.length = 0; this.scene.traverseVisible(o => { if (o.isLight) this.lights.push(o); }); }
    const c = this.tmpC ??= new THREE.Vector3(), a = this.tmpA ??= new THREE.Vector3(), b = this.tmpB ??= new THREE.Vector3(), list = [], extra = this.extra ??= [0, 0, 0, 0, 0, 0].map(() => new THREE.Vector3()); extra.forEach(v => v.set(0, 0, 0)); c.copy(this.u.uAxis.value).applyMatrix4(head);
    for (const l of this.lights) {
      if (!l.visible || l.intensity <= 0) continue; a.setFromMatrixPosition(l.matrixWorld); let I = l.intensity, area = 0.004;
      if (l.isAmbientLight) { extra.forEach(v => { v.x += l.color.r * I / Math.PI; v.y += l.color.g * I / Math.PI; v.z += l.color.b * I / Math.PI; }); continue; }
      if (l.isHemisphereLight) { extra.forEach((v, i) => { const t = i === 2 ? 1 : i === 3 ? 0 : 0.5; v.x += (l.color.r * t + l.groundColor.r * (1 - t)) * I / Math.PI; v.y += (l.color.g * t + l.groundColor.g * (1 - t)) * I / Math.PI; v.z += (l.color.b * t + l.groundColor.b * (1 - t)) * I / Math.PI; }); continue; }
      if (l.isDirectionalLight) { b.setFromMatrixPosition(l.target.matrixWorld); a.sub(b); }
      else {
        a.sub(c); const d2 = Math.max(0.04, a.lengthSq()), d = Math.sqrt(d2);
        if (l.isRectAreaLight) { b.set(0, 0, -1).transformDirection(l.matrixWorld); I *= l.width * l.height * Math.max(0, -b.dot(a) / d) / d2; area = Math.min(0.12, 0.25 * Math.max(l.width, l.height) / d); }
        else { I /= d2; if (l.isSpotLight) { b.setFromMatrixPosition(l.target.matrixWorld).sub(this.tmpD ??= new THREE.Vector3()); const pos = new THREE.Vector3().setFromMatrixPosition(l.matrixWorld); b.setFromMatrixPosition(l.target.matrixWorld).sub(pos).normalize(); const cs = -b.dot(a) / d; I *= THREE.MathUtils.smoothstep(cs, Math.cos(l.angle), Math.cos(l.angle * (1 - l.penumbra))); } }
      }
      if (I <= 1e-4) continue; list.push({ d: a.clone().normalize(), r: l.color.r * I, g: l.color.g * I, b: l.color.b * I, area, p: I * (l.color.r + l.color.g + l.color.b) * (l.castShadow ? 1.5 : 1), id: l.id });
    }
    list.sort((x, y) => y.p - x.p); const u = this.u, inv = this.tmpM ??= new THREE.Matrix4(); inv.copy(head).invert(); let key = '';
    for (let i = 0; i < 3; i++) {
      const l = list[i]; if (!l) { u.uLcol.value[i].set(0, 0, 0); continue; } u.uLdirW.value[i].copy(l.d); u.uLcol.value[i].set(l.r, l.g, l.b); u.uArea.value[i] = l.area; const v = u.uLdir.value[i], o = this.lit[i]; v.copy(l.d).transformDirection(inv); if (!(o.distanceToSquared(v) < 4e-5)) this.lightDirty = true;   // compared with the light last worked out
    }
    for (let i = 3; i < list.length; i++) { const l = list[i], k = [Math.max(0, l.d.x), Math.max(0, -l.d.x), Math.max(0, l.d.y), Math.max(0, -l.d.y), Math.max(0, l.d.z), Math.max(0, -l.d.z)]; extra.forEach((v, n) => { v.x += l.r * k[n] / Math.PI; v.y += l.g * k[n] / Math.PI; v.z += l.b * k[n] / Math.PI; }); }
    for (let i = 0; i < 6; i++) { u.uAmb.value[i].copy(extra[i]); if (this.envAmb) u.uAmb.value[i].addScaledVector(this.envAmb[i], this.scene.environmentIntensity ?? 1); }
    if (this.scene.environment !== this.envSeen) { this.envSeen = this.scene.environment; this.captureEnvironment(); }
  }
  // What the surroundings throw on a white ball from six sides: uses three's own lighting, read back once.
  captureEnvironment() {
    if (!this.scene.environment) { this.envAmb = null; return; } const r = this.renderer, s = new THREE.Scene(); s.environment = this.scene.environment; if (this.scene.environmentRotation) s.environmentRotation.copy(this.scene.environmentRotation);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 })); s.add(ball); const cam = new THREE.OrthographicCamera(-0.12, 0.12, 0.12, -0.12, 0.1, 10), rt = target(4, 4, THREE.FloatType, 1, { depthBuffer: true }), px = new Float32Array(64), keep = r.getRenderTarget(), tm = r.toneMapping, auto = r.shadowMap.autoUpdate; r.toneMapping = THREE.NoToneMapping; this.envAmb = [];
    for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { cam.position.set(...d).multiplyScalar(3); cam.up.set(0, d[1] ? 0 : 1, d[1] ? 1 : 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); r.setRenderTarget(rt); r.clear(); r.render(s, cam); r.readRenderTargetPixels(rt, 0, 0, 4, 4, px); this.envAmb.push(new THREE.Vector3(px[20], px[21], px[22])); }
    r.setRenderTarget(keep); r.toneMapping = tm; r.shadowMap.autoUpdate = auto; rt.dispose(); ball.geometry.dispose(); ball.material.dispose();
  }
  upload(all = true) { if (TEL && all) this.sim.block.fill(1); this.t.S0.needsUpdate = this.t.S2.needsUpdate = true; if (all) { this.t.S1.needsUpdate = this.t.S3.needsUpdate = true; this.force = true; } this.dirty = this.lightNow = true; }   // after a cut every point sits elsewhere on its hair: colour and light at once
  update(head, simChanged) {
    const r = this.renderer, u = this.u; this.mesh.matrix.copy(head); this.mesh.matrixWorldNeedsUpdate = true; this.collectLights(head);
    if (this.shell) u.uShift.value = this.shell.shift; if (this.shell) for (const [C, U, k] of [[this.shell.C, u.uToChest, 0.3], [this.shell.N, u.uToNeck, 0.1], [this.shell.stay, u.uStay, 0.8]]) {
      if (U === u.uStay) { u.uStays.value = C ? 1 : 0; if (!C) continue; }
      const e = U.value.elements; let d = 0; for (let c = 0; c < 4; c++) for (let i = 0; i < 3; i++) d += Math.abs(e[c * 4 + i] - C[c * 3 + i]) * (c < 3 ? k : 1); if (d > 6e-5) { U.value.set(C[0], C[3], C[6], C[9], C[1], C[4], C[7], C[10], C[2], C[5], C[8], C[11], 0, 0, 0, 1); this.mP += d; this.mL += d; }
    }
    // Breathing moves hair by hundredths of a millimetre. Each pass waits until there is something to see.
    if (TEL) return this.updateTel(simChanged);
    if (simChanged) { this.stale = true; const m = this.sim.moved, k = m * this.sim.share; this.mP += m; this.mW += k; this.mL += k; this.mA += this.sim.changed; if (simChanged === 'all' || !(this.mA < 0.004)) this.dirty = true; }
    if (!(this.mW < 6e-4)) this.needW = true; if (!(this.mL < 1e-3)) this.needL = true;
    if (this.pigment.dirty) { this.t.col.needsUpdate = this.t.dye.needsUpdate = true; this.pigment.dirty = false; this.lightNow = true; }
    if (++this.askAge > 20 || this.asked > this.want) { this.want = Math.max(this.asked, 1); this.asked = 0; this.askAge = 0; }
    if (this.dirty) this.needW = this.needL = true; if (this.lightDirty) this.needL = true;
    if (!this.dirty && !this.needW && !this.needL && !this.lit1 && !this.lit2 && !this.lightNow && !this.previewDirty && this.mP < 4e-5) { this.timer?.poll(); return; }
    this.compute(this.allRows ? this.count : Math.min(this.count, Math.ceil(this.want * 1.03)));
    this.timer?.poll();
  }
  // The same on a phone, measured in pixels: hair that creeps along is worked out every other picture, and what cannot be seen not at all.
  updateTel(simChanged) {
    const near = this.near || 1300; this.age = (this.age || 0) + 1; if (simChanged) { if (simChanged === 'all') this.sim.block.fill(1); this.stale = true; const m = this.sim.moved, k = m * this.sim.share; this.mP += m; this.mW += k; this.mL += k; this.mA += this.sim.changed; if (simChanged === 'all' || !(this.mA < 0.004)) this.dirty = true; }
    if (!(this.mW < 1.5e-3) || this.dirty) this.needW = true; if (!(this.mL < 2.5e-3) || this.dirty || this.lightDirty) this.needL = true; if (this.volDirty) { this.needL = true; this.volDirty = false; }
    if (this.pigment.dirty) { this.t.col.needsUpdate = this.t.dye.needsUpdate = this.hue = true; this.pigment.dirty = false; }
    if (++this.askAge > 20 || this.asked > this.want) { this.want = Math.max(this.asked, 1); this.asked = 0; this.askAge = 0; }
    const far = this.mP * near; this.move = this.dirty || !(far < 0.5) || (far > 0.12 && this.age > 1); if (this.move || this.needW || this.needL || this.lit1 || this.lit2 || this.lightNow || this.hue || this.previewDirty) this.compute(Math.min(this.cap, Math.ceil(this.want * 1.03))); this.timer?.poll();
  }
  /** Phone: the lines of the tables that the first n hairs need, and the guides that have moved. */
  send(n) {
    const r = this.renderer, t = this.t, B = this.sim.block, m = this.block, rows = Math.ceil(n / 256); if (t.P.late) { for (const k of ['P', 'N', 'A']) if (t[k].late) { t[k].late = false; for (let a = 0; a < B.length; a++) if (B[a]) { let b = a; while (b < B.length && B[b]) b++; sendRows(r, t[k], a * m, b * m); a = b; } } B.fill(0); }
    for (const k of ['S0', 'S1', 'S2', 'S3']) needRows(r, t[k], rows); for (const k of ['col', 'dye']) needRows(r, t[k], rows * 8);
  }
  /** Phone: the camera comes closer and wants more hairs. Only the new ones are worked out, those that are there stay as they are. */
  grow(n) {
    const r = this.renderer, spr = this.u.uSpr.value, a = this.ready, keep = r.getRenderTarget(), auto = r.autoClear, sh = r.shadowMap.enabled; r.shadowMap.enabled = false; r.autoClear = false; this.send(n);
    for (const [rt, m, per] of [[this.rtW, this.mWeights, 256], [this.rtPos, this.mPoints, spr], [this.rtLight, this.mLight, spr]]) { const y = Math.floor(a / per), e = Math.min(rt.height, Math.ceil(n / per)); if (e <= y) continue; rt.scissorTest = true; rt.scissor.set(0, y, rt.width, e - y); this.pass(m, rt); }
    this.ready = n; r.setRenderTarget(keep); r.autoClear = auto; r.shadowMap.enabled = sh;
  }
  // Works out positions and light for the first n strands (they lie in random order). Positions follow every frame. What changes slowly takes turns: weights, shadow, light, rest.
  compute(n, all = this.everyPass || this.force) {
    const r = this.renderer, u = this.u, [T0, TV, TS, TA, TB] = TEL ? TURNS : [0, 3, 1, 2, 3], turn = this.beat = (this.beat + 1) % (TEL ? 6 : 4); if (this.stale) { this.t.P.needsUpdate = this.t.N.needsUpdate = true; if (this.mA > 0) this.t.A.needsUpdate = true; this.stale = false; this.mA = 0; } if (n > this.ready) { if (TEL && this.ready && !all) this.grow(n); else all = this.needW = this.needL = true; }
    const keep = r.getRenderTarget(), auto = r.autoClear, sh = r.shadowMap.enabled, sa = r.shadowMap.autoUpdate; r.shadowMap.enabled = false; r.autoClear = false; this.timer?.begin('sim');
    const spr = u.uSpr.value, nS = this.sMesh.geometry.instanceCount, part = (rt, rows) => { rt.scissorTest = true; rt.scissor.set(0, 0, rt.width, Math.min(rt.height, Math.ceil(rows))); }, most = Math.min(this.cap, Math.max(n, nS, this.casts() + 1)); let fresh = false; if (TEL) this.send(most);
    if (this.needW && (all || turn === T0)) { part(this.rtW, most / 256); this.pass(this.mWeights, this.rtW); this.needW = false; this.mW = 0; fresh = true; }
    if (this.dirty || fresh || all || (TEL ? this.move || this.lightNow : !(this.mP < 4e-5))) { this.age = 0; this.move = false; part(this.rtPos, most / spr); this.pass(this.mPoints, this.rtPos); this.mP = 0; this.posNo++; }
    if (this.needL && (all || turn === TV || this.volDirty)) { this.splat(); this.volDirty = false; }
    if (this.needL && (all || turn === TS)) {
      this.lit1 = true;
      const b = this.bounds, L = u.uLdir.value[0], c = this.scam; c.left = c.bottom = -b[3]; c.right = c.top = b[3]; c.near = 0.01; c.far = b[3] * 2 + 0.02; c.position.set(b[0] + L.x * (b[3] + 0.01), b[1] + L.y * (b[3] + 0.01), b[2] + L.z * (b[3] + 0.01)); c.up.set(0, Math.abs(L.y) > 0.9 ? 0 : 1, Math.abs(L.y) > 0.9 ? 1 : 0); c.lookAt(b[0], b[1], b[2]); c.updateMatrixWorld(); c.updateProjectionMatrix();
      u.uRes.value.set(this.map, this.map); u.uMinPx.value = 1.6; u.uScale.value = TEL ? 0.9 * this.count / Math.max(1, nS) : 3 / Math.max(0.3, this.detail); this.mShadow.uniformsNeedUpdate = true; r.setRenderTarget(this.rtShadow); r.clear(); r.render(this.ss, c);
      u.uSM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).premultiply(BIAS); u.uSoft.value = 0.0028 / (b[3] * 2); u.uRange.value = c.far - c.near;
    }
    const full = all || this.lightNow, second = !full && this.lit2 && (TEL || turn === TB); if (this.lightNow) this.sharp = true;
    if (full || second || (this.lit1 && turn === TA) || (this.hue && turn & 1)) { if (!second) this.hue = false;                // curls have many points: their light is worked out in two halves, in two frames
      const L = this.rtLight, rows = Math.min(L.height, Math.ceil(n / spr)), half = this.P > 60 && !full ? rows >> 1 : 0; L.scissorTest = true; if (half && !second) L.scissor.set(0, 0, L.width, half); else L.scissor.set(0, half, L.width, rows - half); this.pass(this.mLight, L);
      this.lit2 = half > 0 && !second; if (!this.lit2) { if (this.lit1) { this.needL = false; this.mL = 0; } this.lit1 = this.lightNow = false; this.lightNo++; for (let i = 0; i < 3; i++) this.lit[i].copy(u.uLdir.value[i]); }
    }
    if (this.previewDirty) { part(this.rtPrev, n / 256); this.pass(this.mPreview, this.rtPrev); this.previewDirty = false; }
    this.timer?.end(); this.dirty = this.lightDirty = this.force = false; this.ready = n; r.setRenderTarget(keep); r.autoClear = auto; r.shadowMap.enabled = sh; r.shadowMap.autoUpdate = sa;
  }
  // Which strand points this camera can see at all. Kept for two cameras (picture and mirror), worked out again when the camera or the hair has moved.
  look(cam, m, n) {
    if (TEL) return this.lookTel(cam, n);
    const u = this.u, r = this.renderer, e = cam.matrixWorld.elements, eye = (this.eye ??= new THREE.Vector3()).set(e[12], e[13], e[14]).applyMatrix4((this.inv ??= new THREE.Matrix4()).copy(this.mesh.matrixWorld).invert());
    let v = this.seen.find(v => v.eye.distanceToSquared(eye) < 0.04); if (!v) { if (this.seen.length < 2) this.seen.push(v = { eye: new THREE.Vector3(9, 9, 9), no: -1, n: 0, used: 0, rt: null, key: new Float32Array(84), now: new Float32Array(84) }); else { v = this.seen[0].used < this.seen[1].used ? this.seen[0] : this.seen[1]; v.no = -1; } }
    v.used = ++this.looks || (this.looks = 1); if (!v.rt || v.rt.width !== this.rtPos.width || v.rt.height !== this.rtPos.height) { v.rt?.dispose(); v.col?.dispose(); v.rt = target(this.rtPos.width, this.rtPos.height, THREE.UnsignedByteType); v.col = target(this.rtPos.width, this.rtPos.height, THREE.HalfFloatType); v.no = -1; v.key[0] = NaN; }
    const keep = r.getRenderTarget(), auto = r.autoClear, sh = r.shadowMap.enabled, rows = rt => { rt.scissorTest = true; rt.scissor.set(0, 0, rt.width, Math.min(rt.height, Math.ceil(n / u.uSpr.value))); }; r.autoClear = false; r.shadowMap.enabled = false; const cull = this.cull && cam.isPerspectiveCamera; u.uCull.value.x = cull ? 1 : 0;
    if (cull && (v.no !== this.lightNo || n > v.n || v.eye.distanceToSquared(eye) > 6e-5)) { u.uEye.value.copy(eye); rows(v.rt); this.pass(this.mSeen, v.rt); v.eye.copy(eye); v.no = this.lightNo; v.n = n; v.key[0] = NaN; } else if (!cull) v.eye.copy(eye);
    // The colours again when hair, light, camera or picture has changed; otherwise those of the last frame still hold.
    u.uHM.value.copy(this.mesh.matrixWorld); u.uMVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(u.uHM.value); u.uEyeW.value.set(e[12], e[13], e[14]);
    const w = v.now; w[0] = this.posNo; w[1] = this.lightNo; w[2] = n; w[3] = u.uPrev.value > 0 ? this.looks % 65536 : 0; w[4] = cull ? 1 : 0; w.set(u.uMVP.value.elements, 5); w.set(u.uHM.value.elements, 21); let i = 37; for (const list of [u.uLcol.value, u.uLdirW.value, u.uAmb.value]) for (const q of list) { w[i++] = q.x; w[i++] = q.y; w[i++] = q.z; } w[i++] = u.uSheen.value; w[i++] = u.uGloss.value;
    let same = true; for (let c = 0; c < i && same; c++) same = w[c] === v.key[c]; if (!same) { u.tSeen.value = v.rt.texture; rows(v.col); this.pass(this.mLook, v.col); v.key.set(w); }
    r.setRenderTarget(keep); r.autoClear = auto; r.shadowMap.enabled = sh; u.tSeen.value = v.rt.texture; u.tLook.value = v.col.texture;
  }
  /** Phone: which points are hidden and what colour they have take turns, one of the two per picture, and only when the eye, the hair or the light has moved by something that shows. */
  lookTel(cam, n) {
    const u = this.u, r = this.renderer, e = cam.matrixWorld.elements, W = this.mesh.matrixWorld, H = W.elements, eye = (this.eye ??= new THREE.Vector3()).set(e[12], e[13], e[14]).applyMatrix4((this.inv ??= new THREE.Matrix4()).copy(W).invert()), no = this.looks = (this.looks || 0) + 1;
    let v = this.seen.find(v => v.eye.distanceToSquared(eye) < 0.04); if (!v) { if (this.seen.length < 2) this.seen.push(v = { eye: new THREE.Vector3(9, 9, 9), at: new THREE.Vector3(), H: new Float32Array(16), L: new Float32Array(39), n: 0, used: 0, rt: null }); else v = this.seen[0].used < this.seen[1].used ? this.seen[0] : this.seen[1]; v.n = 0; } v.used = no; v.age = (v.age || 0) + 1; v.n = Math.min(v.n, this.ready);
    if (!v.rt || v.rt.width !== this.rtPos.width || v.rt.height !== this.rtPos.height) { v.rt?.dispose(); v.col?.dispose(); v.rt = target(this.rtPos.width, this.rtPos.height, THREE.UnsignedByteType, 1, { format: THREE.RedFormat }); v.col = target(this.rtPos.width, this.rtPos.height, THREE.HalfFloatType); v.n = 0; }
    u.uHM.value.copy(W); const M = u.uMVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(W).elements, cull = this.cull && cam.isPerspectiveCamera, b = this.bounds, w = M[3] * b[0] + M[7] * b[1] + M[11] * b[2] + M[15], cx = (M[0] * b[0] + M[4] * b[1] + M[8] * b[2] + M[12]) / w, cy = (M[1] * b[0] + M[5] * b[1] + M[9] * b[2] + M[13]) / w, zoom = cam.projectionMatrix.elements[5];
    const now = n > v.n || this.sharp, moved = v.eye.distanceToSquared(eye); let seen = cull && (now || (v.age & 1 && (v.no !== this.lightNo || moved > 1.5e-4))), look = now;
    if (!now && !seen) {
      let d = 0; for (let i = 0; i < 11; i++) d += Math.abs(H[i] - v.H[i]); let l = 0, s = 1e-3, i = 0; for (const list of [u.uLcol.value, u.uLdirW.value, u.uAmb.value]) for (const q of list) { l += Math.abs(q.x - v.L[i]) + Math.abs(q.y - v.L[i + 1]) + Math.abs(q.z - v.L[i + 2]); s += Math.abs(q.x) + Math.abs(q.y) + Math.abs(q.z); i += 3; }
      look = v.wait || (v.lit !== this.lightNo) || (u.uPrev.value > 0 && no & 1) || v.at.distanceToSquared(eye) > 2.5e-5 || d > 0.012 || l > 0.01 * s || Math.abs(cx - v.cx) + Math.abs(cy - v.cy) > 0.1 || Math.abs(zoom / v.zoom - 1) > 0.05 || v.gloss !== u.uGloss.value + u.uSheen.value || (v.pos !== this.posNo && v.age >= 3);
    }
    if (seen || look) {
      const keep = r.getRenderTarget(), auto = r.autoClear, sh = r.shadowMap.enabled, rows = rt => { rt.scissorTest = true; rt.scissor.set(0, 0, rt.width, Math.min(rt.height, Math.ceil((now ? Math.max(n, this.ready) : v.n) / u.uSpr.value))); }; r.autoClear = false; r.shadowMap.enabled = false; u.uCull.value.x = cull ? 1 : 0;
      if (seen) { u.uEye.value.copy(eye); rows(v.rt); this.pass(this.mSeen, v.rt); v.eye.copy(eye); v.no = this.lightNo; v.wait = true; } else if (!cull) v.eye.copy(eye);
      if (look) { u.uEyeW.value.set(e[12], e[13], e[14]); u.tSeen.value = v.rt.texture; rows(v.col); this.pass(this.mLook, v.col); v.at.copy(eye); v.H.set(H); let i = 0; for (const list of [u.uLcol.value, u.uLdirW.value, u.uAmb.value]) for (const q of list) { v.L[i++] = q.x; v.L[i++] = q.y; v.L[i++] = q.z; } v.lit = this.lightNo; v.cx = cx; v.cy = cy; v.zoom = zoom; v.gloss = u.uGloss.value + u.uSheen.value; v.pos = this.posNo; v.wait = this.sharp = false; v.age = 0; }
      if (now) v.n = Math.max(n, this.ready); r.setRenderTarget(keep); r.autoClear = auto; r.shadowMap.enabled = sh;
    }
    u.tSeen.value = v.rt.texture; u.tLook.value = v.col.texture;
  }
  fill(n) { if (TEL && this.ready && !this.force) { this.want = Math.max(this.want, n); if (this.u.uPrev.value > 0) this.previewDirty = true; this.grow(Math.min(this.cap, Math.ceil(n * 1.2))); return; } this.want = Math.max(this.want, n); this.asked = Math.max(this.asked, n); this.askAge = 0; this.needW = this.needL = true; if (this.u.uPrev.value > 0) this.previewDirty = true; this.compute(Math.min(this.cap, Math.ceil(n * (TEL ? 1.2 : 1.03))), true); }
  readPoints(row, rows = 1) { const w = this.rtPos.width, b = new Float32Array(w * rows * 4); this.renderer.readRenderTargetPixels(this.rtPos, 0, row, w, rows, b); return b; }
  dispose() { for (const k in this.t) this.t[k].dispose(); for (const k of ['rtW', 'rtPos', 'rtLight', 'rtPrev', 'rtShadow']) this[k]?.dispose(); this.vol.t.dispose(); this.mesh.geometry.dispose(); this.sMesh.geometry.dispose(); for (const k of ['mWeights', 'mPoints', 'mLight', 'mPreview', 'mShadow', 'mCast', 'mHair']) this[k].dispose(); for (const v of this.seen) { v.rt?.dispose(); v.col?.dispose(); } this.seen.length = 0; this.mSeen.dispose(); this.flagTex.dispose(); this.rtShadow.depthTexture?.dispose(); this.scene.remove(this.mesh); }
}
const TURNS = [0, 1, 2, 3, 4];   // phone, out of six pictures: weights, density, shadow, light, second half of the light
const clampByte = v => v < 0 ? 0 : v > 255 ? 255 : v, BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
