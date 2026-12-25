import * as THREE from 'three';
import { NAIL_PARS, shinyLights } from '../../hands/nails.js';
import { NOISE } from '../../hands/bake.js';

/*
 * Wet polish on one nail. A small sheet of cells over the plate (millimetres, the same places as Nail.at) with in every cell how
 * thick the polish is. It runs by itself: thick places spread to thin ones, quicker the thicker it is, the front creeps out as a
 * drop does, and it stops against an invisible line just before the skin, where the surface bends down in a round edge.
 *   lay(x, y, dir, width, volume)   what the brush leaves     step(dt)   let it flow     cure()   the wet layer becomes hard
 */
const C = 0.17, GAP = 0.30, RIM = 0.52, H0 = 0.10, SPREAD = 4.2;
const mix = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, half = THREE.DataUtils.toHalfFloat;
export class Film {
  constructor(nail) {
    this.nail = nail; this.U = { ...nail.U, tFilm: { value: null }, uGrid: { value: new THREE.Vector4() }, uGridN: { value: new THREE.Vector2(1, 1) }, uPig: { value: new THREE.Color('#a32035') }, uGloss: { value: new THREE.Vector4(0.035, 0.03, 0, 0) }, uFx: { value: new THREE.Vector4() }, uTwo: { value: new THREE.Color('#ffffff') }, uMag: { value: new THREE.Vector4(0, 0, 0, 0) }, tArt: { value: null }, uGlit: { value: new THREE.Color('#e9e4dc') }, uChr: { value: new THREE.Color('#e8e9ec') }, uEye: { value: new THREE.Color('#d9c7f0') }, uGlide: { value: new THREE.Vector2() } };
    this.mesh = new THREE.Mesh(nail.geometry, this.material()); this.mesh.name = 'polish_' + nail.f; this.mesh.renderOrder = 2; this.mesh.receiveShadow = true; this.mesh.visible = false; nail.node.add(this.mesh); this.kind = 'kleur'; this.live = false; this.fit();
  }
  /** Works out the sheet for the outline the nail has now; what was on it is lost. */
  fit() {
    const N = this.nail, { W, L, y0, yf } = N; this.x0 = -(W + 0.5); this.yb = y0 - 0.3; let top = 0; for (const e of N.edge) top = Math.max(top, e); const nx = this.nx = Math.ceil(2 * (W + 0.5) / C) + 1, ny = this.ny = Math.ceil((yf + top + 0.7 - this.yb) / C) + 1, n = nx * ny;
    for (const k of ['wet', 'hard', 'clear', 'fresh', 'lim', 'inv', 'gx', 'gy', 'u', 'dw']) this[k] = new Float32Array(n); this.data = new Uint16Array(n * 4); this.tex?.dispose(); const t = this.tex = new THREE.DataTexture(this.data, nx, ny, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    this.art = new Uint8Array(n * 4); this.texA?.dispose(); const A = this.texA = new THREE.DataTexture(this.art, nx, ny, THREE.RGBAFormat); A.magFilter = A.minFilter = THREE.LinearFilter; A.needsUpdate = true; this.U.tArt.value = A; this.U.uFx.value.set(0, 0, 0, 0); this.U.uMag.value.w = 0;
    this.U.tFilm.value = t; this.U.uGrid.value.set(this.x0, this.yb, C, 0); this.U.uGridN.value.set(nx, ny); const r = W * 0.9; this.area = 0; this.inside = 0; const cut = N.cuticle, m = cut.wide.length, raw = cut.wide.map((_, i) => cut.reach(i)), soft = raw.map((_, i) => { let s = 0, w = 0; for (let q = -9; q <= 9; q++) { const g = Math.exp(-q * q / 30); s += raw[clamp(i + q, 0, m - 1)] * g; w += g; } return s / w; });
    // how far every cell lies from the line where the polish stops (mm, inside positive): one smooth field, so the edge is one smooth line and does not show the cells
    let D = new Float32Array(n), E = new Float32Array(n); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = this.x0 + (i + 0.5) * C, y = this.yb + (j + 0.5) * C, slim = 1 - 0.055 * sm(yf - 2.5, yf + 1.5, y), wide = W * slim, ex = Math.abs(x) / slim - (W - r), ey = -L / 2 + r - y, sd = Math.hypot(Math.max(ex, 0), Math.max(ey, 0)) + Math.min(Math.max(ex, ey), 0) - r; let gap = mix(GAP, 0.03, sm(yf - 3, yf - 0.5, y)); if (sd > -3 && y < 0) { const q = cut.near(x, y); gap += soft[q.i] * 0.55; }
      const u = clamp(x / wide, -1, 1), du = 0.03, slope = (N.reach(Math.min(1, u + du)) - N.reach(Math.max(-1, u - du))) / (2 * du * wide), edge = (yf + N.reach(u) + 0.04 - y) / Math.sqrt(1 + slope * slope), a = -sd - gap, h = clamp(0.5 + 0.5 * (edge - a) / 0.5); D[j * nx + i] = clamp(edge + (a - edge) * h - 0.5 * h * (1 - h), -1.2, 1.8);
    }
    for (let t = 0; t < 2; t++) { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let v = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) v += D[clamp(j + b, 0, ny - 1) * nx + clamp(i + a, 0, nx - 1)] * (2 - Math.abs(a)) * (2 - Math.abs(b)) / 16; E[j * nx + i] = v; } [D, E] = [E, D]; }
    this.far = new Uint16Array(n); for (let k = 0; k < n; k++) { const d = D[k]; this.far[k] = half(d); if (d <= -C * 0.5) continue; const part = clamp(d / C + 0.5), e = Math.max(d, C * 0.3), q = 1 - Math.min(e / RIM, 1); this.lim[k] = Math.max(0.12, part * Math.sqrt(1 - q * q)); this.area += this.lim[k]; this.inside++; }
    // the cells just outside take the values of their neighbour, so that nothing fades before the line
    const out = []; for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++, k++) { if (this.lim[k]) continue; let best = 99, at = -1; for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) { const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= nx || J >= ny || !this.lim[J * nx + I]) continue; const d = a * a + b * b; if (d < best) { best = d; at = J * nx + I; } } if (at >= 0) out.push(k, at); } this.out = Int32Array.from(out);
    const { lim, inv, gx, gy } = this; for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++, k++) { if (!lim[k]) continue; inv[k] = 1 / lim[k]; if (i < nx - 1 && lim[k + 1]) gx[k] = Math.min(1, (lim[k] + lim[k + 1]) * 0.5, 1.1 * Math.min(lim[k], lim[k + 1])); if (j < ny - 1 && lim[k + nx]) gy[k] = Math.min(1, (lim[k] + lim[k + nx]) * 0.5, 1.1 * Math.min(lim[k], lim[k + nx])); }   // never more than a cell can give, or it would start to swing
    this.area *= C * C; this.live = false; this.upload();
  }
  /** The light glides once over the finished nail, from the skin to the tip. */
  shine() { this.glide = 0; }
  gleam(dt) { if (this.glide == null) return; const g = this.glide += dt / 1.05, N = this.nail, G = this.U.uGlide.value; if (g >= 1) { this.glide = null; G.set(0, 0); return; } G.set(mix(N.y0 - 2.5, N.yf + N.length + 3, g * g * (3 - 2 * g)), Math.min(1, g * 6, (1 - g) * 5)); }
  get target() { return this.kind === 'kleur' ? 0.115 : 0.085; }
  /** all there is, in cubic millimetres */
  get volume() { let s = 0; for (const v of this.wet) s += v; return s * C * C; }
  /** the part of the nail that is under polish, 0..1 */
  get cover() { let n = 0; const m = this.target * 0.42; for (let k = 0; k < this.wet.length; k++) if (this.lim[k] && this.wet[k] > m * Math.min(1, this.lim[k])) n++; return n / Math.max(1, this.inside); }
  get grid() { return { nx: this.nx, ny: this.ny, x0: this.x0, yb: this.yb, c: C }; }
  get hardVolume() { let s = 0; for (const v of this.hard) s += v; return s * C * C; }
  /** Remover works in: the old layer gets soft and streaky. */
  loosen(k) { const { hard, fresh } = this; for (let i = 0; i < hard.length; i++) if (hard[i]) fresh[i] = Math.max(fresh[i], k * 0.9); this.upload(); }
  /** The pad is pulled over the part between y0 and y1 (mm): what lay there goes along, except for a few thin streaks and what sits in the corners. */
  pull(y0, y1, part, pass) { const { nx, ny, hard, lim, fresh } = this, W = this.nail.W, a = Math.max(0, Math.floor((y0 - this.yb) / C)), b = Math.min(ny - 1, Math.floor((y1 - this.yb) / C)); let got = 0; for (let j = a; j < b; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (!hard[k]) continue; const x = this.x0 + (i + 0.5) * C, side = sm(W * 0.80, W * 0.98, Math.abs(x)), streak = 0.5 + 0.5 * Math.sin(x * 3.7 + Math.sin(x * 9.1) * 1.3), keep = pass ? 0 : clamp((1 - part) * (0.15 + 1.5 * streak ** 6) + side * 0.35); const t = hard[k] * (1 - keep); hard[k] -= t; got += t; if (keep) fresh[k] = 1; } if (b < ny && got) { let n = 0; const row = b * nx; for (let i = 0; i < nx; i++) if (lim[row + i]) n++; if (n) for (let i = 0; i < nx; i++) if (lim[row + i] && hard[row + i]) hard[row + i] += Math.min(0.05, got / n * 0.10); } this.upload(); }
  /** Decoration that lies in the polish: channel 0 second colour, 1 glitter, 2 mirror powder. value(x, y, old) gives 0..1 for the places round (x, y). */
  draw(ch, x, y, r, value) { const { nx, ny, art, lim } = this, i0 = Math.max(0, Math.floor((x - r - this.x0) / C)), i1 = Math.min(nx - 1, Math.ceil((x + r - this.x0) / C)), j0 = Math.max(0, Math.floor((y - r - this.yb) / C)), j1 = Math.min(ny - 1, Math.ceil((y + r - this.yb) / C)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * nx + i; if (!lim[k]) continue; const q = k * 4 + ch, v = value(this.x0 + (i + 0.5) * C, this.yb + (j + 0.5) * C, art[q] / 255) * 255; art[q] = v < 0 ? 0 : v >= 255 ? 255 : v + Math.random(); /* rounded by chance: a little per picture must add up, however many pictures there are */ } for (let q = 0, o = this.out; q < o.length; q += 2) art[o[q] * 4 + ch] = art[o[q + 1] * 4 + ch]; this.texA.needsUpdate = true; this.U.uFx.value.x = 1; }
  /** the place that has least of it, near ones first */
  least(ch, x, y) { const { nx, ny, lim, art } = this; let best = 0.86, at = null; for (let j = 1; j < ny; j += 3) for (let i = 1; i < nx; i += 3) { const k = j * nx + i; if (!lim[k]) continue; const px = this.x0 + (i + 0.5) * C, py = this.yb + (j + 0.5) * C, v = art[k * 4 + ch] / 255; if (v > 0.86) continue; const w = v + Math.hypot(px - x, py - y) * 0.045; if (w < best || !at) { best = w; at = { x: px, y: py }; } } return at; }
  /** how much of the nail has it */
  share(ch, from = 0.5) { let n = 0; for (let k = 0; k < this.lim.length; k++) if (this.lim[k] && this.art[k * 4 + ch] > from * 255) n++; return n / Math.max(1, this.inside); }
  plain() { this.art.fill(0); this.texA.needsUpdate = true; this.U.uFx.value.set(0, 0, 0, 0); this.U.uMag.value.w = 0; }
  begin(kind) { this.kind = kind; this.mesh.visible = true; }
  /** Leaves `volume` mm3 under a flat brush of `width` mm at x, y that lies along dir. */
  lay(x, y, dir, width, volume, long = 1.3) {
    const { nx, ny, lim, wet, fresh } = this, R = Math.max(width / 2, long) + 0.5, i0 = Math.max(0, Math.floor((x - R - this.x0) / C)), i1 = Math.min(nx - 1, Math.ceil((x + R - this.x0) / C)), j0 = Math.max(0, Math.floor((y - R - this.yb) / C)), j1 = Math.min(ny - 1, Math.ceil((y + R - this.yb) / C)), W = this._w ??= []; W.length = 0; let sum = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * nx + i; if (!lim[k]) continue; const dx = this.x0 + (i + 0.5) * C - x, dy = this.yb + (j + 0.5) * C - y, a = Math.abs(dx * dir.y - dy * dir.x), b = Math.abs(dx * dir.x + dy * dir.y), w = (1 - sm(width * 0.34, width * 0.52, a)) * (1 - sm(long * 0.35, long, b)); if (w > 0.001) { W.push(k, w); sum += w; if (w > 0.25) fresh[k] = Math.max(fresh[k], Math.min(1, w * 1.3)); } }
    if (sum) { const f = volume / (sum * C * C); for (let q = 0; q < W.length; q += 2) wet[W[q]] += W[q + 1] * f; } this.live = true; this.quiet = 0; return sum > 0;
  }
  /** What stands too high is taken along by the bristles: the film under them comes to `h` and the rest is pushed ahead. */
  drag(x, y, dir, width, h) {
    const { nx, ny, lim, wet } = this, R = width / 2 + 0.3, i0 = Math.max(0, Math.floor((x - R - this.x0) / C)), i1 = Math.min(nx - 1, Math.ceil((x + R - this.x0) / C)), j0 = Math.max(0, Math.floor((y - R - this.yb) / C)), j1 = Math.min(ny - 1, Math.ceil((y + R - this.yb) / C)); let got = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * nx + i; if (!lim[k] || wet[k] <= h) continue; const dx = this.x0 + (i + 0.5) * C - x, dy = this.yb + (j + 0.5) * C - y, a = Math.abs(dx * dir.y - dy * dir.x), b = Math.abs(dx * dir.x + dy * dir.y); if (a < width * 0.45 && b < 0.7) { const t = (wet[k] - h) * 0.30; wet[k] -= t; got += t; } }
    if (got) this.lay(x + dir.x * 0.9, y + dir.y * 0.9, dir, width * 0.9, got * C * C, 0.7);
  }
  step(dt) {
    const { fresh } = this; if (!this.live) return false; const { nx, ny, inv, gx, gy, wet, u, dw } = this, n = nx * ny, help = this.help || 0; let hi = 0, j0 = ny, j1 = 0; for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++, k++) if (wet[k]) { if (wet[k] > hi) hi = wet[k]; if (j < j0) j0 = j; j1 = j; } if (!hi) { this.live = false; return false; }
    const top = Math.max(help, Math.min(1.5, (hi / H0) ** 2)), sub = Math.ceil(dt * SPREAD * top * 4.4 / (C * C)), a = dt / sub * SPREAD / (C * C), q0 = a / (4 * H0 * H0), cap = a * 1.5, low = a * help; let most = 0;
    for (let s = 0; s < sub; s++) { // thick places run to thin ones; the thicker, the easier
      if (j0 > 0) j0--; if (j1 < ny - 1) j1++; const k0 = j0 * nx, k1 = (j1 + 1) * nx; for (let k = k0; k < k1; k++) { u[k] = wet[k] * inv[k]; dw[k] = 0; }
      for (let k = k0; k < k1; k++) { const h = wet[k], r = gx[k], d = gy[k]; if (r) { const g = h + wet[k + 1]; if (g) { let m = g * g * q0; if (m > cap) m = cap; else if (m < low) m = low; const f = m * r * (u[k] - u[k + 1]); dw[k] -= f; dw[k + 1] += f; } } if (d && k + nx < k1) { const g = h + wet[k + nx]; if (g) { let m = g * g * q0; if (m > cap) m = cap; else if (m < low) m = low; const f = m * d * (u[k] - u[k + nx]); dw[k] -= f; dw[k + nx] += f; } } }
      for (let k = k0; k < k1; k++) { const v = dw[k]; if (v) { const w = wet[k] + v; if (v > most) most = v; wet[k] = w > 0 ? w : 0; } }
    }
    let left = 0; const f = Math.exp(-dt / 0.55); for (let k = 0; k < n; k++) if (fresh[k]) { fresh[k] = fresh[k] < 0.004 ? 0 : fresh[k] * f; if (fresh[k] > left) left = fresh[k]; }
    if (most / dt * sub < 0.0015 && left < 0.01) { if ((this.quiet += dt) > 0.25) this.live = false; } else this.quiet = 0; this.upload(); return true;
  }
  /** Lets it run until it is still, at once (undo, second hand). */
  settle(sec = 4) { for (let t = 0; t < sec && this.live; t += 0.05) this.step(0.05); this.upload(); }
  /** The wet layer is hard now, and there can go another one over it. */
  cure() { const to = this.kind === 'kleur' ? this.hard : this.clear; for (let k = 0; k < to.length; k++) { to[k] += this.wet[k]; this.wet[k] = this.fresh[k] = 0; } this.live = false; this.upload(); }
  /** An even layer over the whole nail. */
  fill(kind, h = kind === 'kleur' ? 0.115 : 0.085) { const to = kind === 'kleur' ? this.hard : this.clear; for (let k = 0; k < to.length; k++) to[k] = this.lim[k] * h; this.mesh.visible = true; this.upload(); }
  wipe() { for (const a of [this.wet, this.hard, this.clear, this.fresh]) a.fill(0); this.plain(); this.live = false; this.mesh.visible = false; this.upload(); }
  /** In the picture: how thick as a part of what fits there, how far from the line, how fresh the stroke is, and the clear part. The round edge itself is worked out in the shader. */
  upload() { const { data, wet, hard, clear, fresh, kind, inv, far, out } = this, col = kind === 'kleur'; for (let k = 0, i = 0; k < wet.length; k++, i += 4) { const w = wet[k], c = hard[k], q = inv[k]; data[i + 1] = far[k]; if (w || c || clear[k]) { data[i] = half((w + c + clear[k]) * q); data[i + 2] = half(fresh[k]); data[i + 3] = half((clear[k] + (col ? 0 : w)) * q); } else data[i] = data[i + 2] = data[i + 3] = 0; } for (let q = 0; q < out.length; q += 2) { const a = out[q] * 4, b = out[q + 1] * 4; data[a] = data[b]; data[a + 2] = data[b + 2]; data[a + 3] = data[b + 3]; } this.tex.needsUpdate = true; }
  /** What is kept for undo and for a next visit: only the layers that hold something, and only numbers as Float32Array. */
  save() { const some = a => (a.some(v => v) ? a.slice() : null), U = this.U; return [this.kind, +this.mesh.visible, some(this.wet), some(this.hard), some(this.clear), U.uFx.value.x ? Float32Array.from(this.art) : null, [U.uFx.value.toArray(), U.uMag.value.toArray(), ...['uTwo', 'uGlit', 'uChr', 'uEye'].map(k => U[k].value.toArray())]]; }
  load(d) { this.kind = d[0]; this.mesh.visible = !!d[1]; [this.wet, this.hard, this.clear].forEach((a, i) => { const v = d[2 + i]; if (v?.length === a.length) a.set(v); else a.fill(0); }); if (d[5]?.length === this.art.length) { this.art.set(d[5]); this.texA.needsUpdate = true; const [fx, mag, ...c] = d[6]; this.U.uFx.value.fromArray(fx); this.U.uMag.value.fromArray(mag); ['uTwo', 'uGlit', 'uChr', 'uEye'].forEach((k, i) => this.U[k].value.fromArray(c[i])); } else this.plain(); this.fresh.fill(0); this.glide = null; this.U.uGlide.value.set(0, 0); this.live = true; this.quiet = 0; this.upload(); }
  material() {
    const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, ior: 1.5, transparent: true, depthWrite: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
    m.customProgramCacheKey = () => 'nail-polish'; m.onBeforeCompile = sh => polishShader(sh, this.U); return m;
  }
  dispose() { this.tex.dispose(); this.texA.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}

/** Smooth reading of the sheet: a cubic spline over sixteen cells, because at five centimetres a mirror shows every corner. */
export const FILM_GLSL = /* glsl */`
uniform sampler2D tFilm; uniform vec4 uGrid; uniform vec2 uGridN;
/** out: v thickness, pigment, freshness, clear layer (mm); g slope of the surface; e: fill level and distance to the edge line */
void film( vec2 p, out vec4 v, out vec2 g, out vec2 e ) { vec2 gx, gy;
	vec2 st = ( p - uGrid.xy ) / uGrid.z, i = floor( st - 0.5 ) + 0.5, f = st - i, f2 = f * f, f3 = f2 * f, q = 1.0 - f;
	vec2 w0 = q * q * q / 6.0, w1 = ( 4.0 - 6.0 * f2 + 3.0 * f3 ) / 6.0, w3 = f3 / 6.0, w2 = 1.0 - w0 - w1 - w3, a0 = w0 + w1, a1 = w2 + w3, o0 = ( i - 1.0 + w1 / a0 ) / uGridN, o1 = ( i + 1.0 + w3 / a1 ) / uGridN;
	vec2 d1 = - 2.0 * f + 1.5 * f2, b0 = f2 - f - 0.5, b1 = 0.5 + f - f2, k0 = ( i - 1.0 + d1 / b0 ) / uGridN, k1 = ( i + 1.0 + 0.5 * f2 / b1 ) / uGridN;
	v = a0.y * ( a0.x * texture2D( tFilm, o0 ) + a1.x * texture2D( tFilm, vec2( o1.x, o0.y ) ) ) + a1.y * ( a0.x * texture2D( tFilm, vec2( o0.x, o1.y ) ) + a1.x * texture2D( tFilm, o1 ) );
	gx = a0.y * ( b0.x * texture2D( tFilm, vec2( k0.x, o0.y ) ).rg + b1.x * texture2D( tFilm, vec2( k1.x, o0.y ) ).rg ) + a1.y * ( b0.x * texture2D( tFilm, vec2( k0.x, o1.y ) ).rg + b1.x * texture2D( tFilm, vec2( k1.x, o1.y ) ).rg );
	gy = a0.x * ( b0.y * texture2D( tFilm, vec2( o0.x, k0.y ) ).rg + b1.y * texture2D( tFilm, vec2( o0.x, k1.y ) ).rg ) + a1.x * ( b0.y * texture2D( tFilm, vec2( o1.x, k0.y ) ).rg + b1.y * texture2D( tFilm, vec2( o1.x, k1.y ) ).rg );
	e = v.rg; float k = 1.0 - clamp( e.y / 0.52, 0.0, 1.0 ), rim = sqrt( 1.0 - k * k ), dr = k / ( 0.52 * max( rim, 0.22 ) );
	g = ( vec2( gx.x, gy.x ) * rim + vec2( gx.y, gy.y ) * e.x * dr ) / uGrid.z; g *= min( 1.0, 0.8 / max( length( g ), 1e-4 ) );
	v = vec4( e.x * rim, max( 0.0, e.x - v.a ) * smoothstep( - 0.02, 0.14, e.y ), v.b, v.a * rim );
}`;
/** What lies in the polish: a second colour, glitter, mirror powder and the band of the cat eye. */
const ART_GLSL = /* glsl */`
uniform sampler2D tArt; uniform vec3 uGlit, uChr, uEye; vec4 art = vec4( 0.0 ); vec3 tanX, tanY; float eyeK = 0.0;
vec4 artAt( vec2 p ) { vec2 st = ( p - uGrid.xy ) / uGrid.z, i = floor( st - 0.5 ) + 0.5, f = st - i, f2 = f * f, f3 = f2 * f, q = 1.0 - f, w0 = q * q * q / 6.0, w1 = ( 4.0 - 6.0 * f2 + 3.0 * f3 ) / 6.0, w3 = f3 / 6.0, w2 = 1.0 - w0 - w1 - w3, a0 = w0 + w1, a1 = w2 + w3, o0 = ( i - 1.0 + w1 / a0 ) / uGridN, o1 = ( i + 1.0 + w3 / a1 ) / uGridN;
	return a0.y * ( a0.x * texture2D( tArt, o0 ) + a1.x * texture2D( tArt, vec2( o1.x, o0.y ) ) ) + a1.y * ( a0.x * texture2D( tArt, vec2( o0.x, o1.y ) ) + a1.x * texture2D( tArt, o1 ) ); }
vec4 rnd4( vec2 p ) { vec4 q = fract( vec4( p.xyxy ) * vec4( 0.1031, 0.1030, 0.0973, 0.1099 ) ); q += dot( q, q.wzxy + 33.33 ); return fract( ( q.xxyz + q.yzzw ) * q.zywx ); }
/** one layer of flakes: tilt, and how much of the pixel is flake */
vec3 flakes( vec2 p, float size, float dens, float s ) { p = mat2( 0.8, 0.6, -0.6, 0.8 ) * p / size + s; vec2 i = floor( p ); vec4 r = rnd4( i ), r2 = rnd4( i + 71.3 ); vec2 d = p - i - 0.5 - ( r.xy - 0.5 ) * 0.36; float a = r.z * 6.283, c = cos( a ), n = sin( a ); d = abs( mat2( c, n, -n, c ) * d ); float hex = max( d.x * 0.866 + d.y * 0.5, d.y ), w = max( fwidth( p.x ) + fwidth( p.y ), 0.02 ) * 0.5; return vec3( ( r2.xy - 0.5 ) * 2.0, ( 1.0 - smoothstep( 0.31 - w, 0.31 + w, hex ) ) * step( r.w, dens ) ); }
`;
const ART_END = /* glsl */`
	if ( uFx.x > 0.5 ) {
		vec3 vv = geometryViewDir, nn = geometryNormal, gloss = totalSpecular; float a2 = 1.0;
		if ( eyeK > 0.001 ) { vec3 lit = totalDiffuse / max( diffuseColor.rgb, vec3( 0.02 ) ); totalDiffuse += lit * uEye * eyeK; }
		if ( art.b > 0.01 ) { // powder: first a grey haze, and rubbed long enough a mirror
			float mir = smoothstep( 0.42, 0.92, art.b ), on = smoothstep( 0.02, 0.40, art.b ), ro = mix( 0.55, 0.075, mir ); vec3 lit = totalDiffuse / max( diffuseColor.rgb, vec3( 0.02 ) ), e = lampLight( - vViewPosition, reflect( - vv, nn ), ro ) * 0.85 + getIBLRadiance( vv, nn, ro ); float fr = pow( 1.0 - saturate( dot( nn, vv ) ), 5.0 );
			totalSpecular = mix( totalSpecular, e * mix( uChr, vec3( 1.0 ), fr ) * mix( 0.55, 1.0, mir ) * shinyOcc + gloss * 0.35, on ); totalDiffuse = mix( totalDiffuse, lit * uChr * 0.32 * ( 1.0 - mir ), on ); aP = max( aP, on );
		}
		if ( art.g > 0.01 ) for ( int k = 0; k < 3; k ++ ) { float sz = k == 0 ? 0.30 : k == 1 ? 0.17 : 0.085; vec3 f = flakes( np, sz, art.g * ( k == 0 ? 0.45 : 0.85 ), float( k ) * 17.0 + seed ); if ( f.z > 0.01 ) { vec3 n2 = normalize( nn + ( tanX * f.x + tanY * f.y ) * 0.42 ), e = lampLight( - vViewPosition, reflect( - vv, n2 ), 0.16 ) * 0.9 + getIBLRadiance( vv, n2, 0.22 ) * 1.1; totalSpecular = mix( totalSpecular, e * uGlit * shinyOcc + gloss * 0.7, f.z ); totalDiffuse *= 1.0 - f.z * 0.92; aP = max( aP, f.z ); } }
	}`;
function polishShader(sh, U) {
  Object.assign(sh.uniforms, U);
  sh.vertexShader = sh.vertexShader.replace('void main() {', 'attribute vec3 aNail; varying vec3 vNail; uniform sampler2D tFilm; uniform vec4 uGrid; uniform vec2 uGridN;\nvoid main() { vNail = aNail;')
    .replace('#include <begin_vertex>', 'vec2 fl = texture2D( tFilm, ( aNail.xy - uGrid.xy ) / uGrid.z / uGridN ).rg; float fk = 1.0 - clamp( fl.y / 0.52, 0.0, 1.0 ); vec3 transformed = position + normal * ( fl.x * sqrt( 1.0 - fk * fk ) + 0.004 );');
  sh.fragmentShader = sh.fragmentShader.replace('void main() {', `#define LAMP_MINOR 0.22\n${NAIL_PARS}\n${FILM_GLSL}\n${ART_GLSL}\nuniform vec2 uGlide; uniform vec3 uPig, uTwo; uniform vec4 uGloss, uFx, uMag; float shinyOcc = 1.0;\n${NOISE}\nvoid main() { vec2 np = vNail.xy; float seed = uSize.w; if ( vNail.z < 0.3 ) discard; vec4 fv; vec2 fg, fe; film( np, fv, fg, fe ); float fw = max( fwidth( fe.y ) * 0.8, 0.012 ), cov = smoothstep( 0.007, 0.032, fe.x ) * smoothstep( - fw, fw, fe.y ); if ( cov < 0.004 ) discard;`)
    .replace('#include <map_fragment>', /* glsl */`
	float streak = fv.b, comb = vn( vec3( np.x * 4.6, np.y * 0.16, seed ) ) * 0.6 + vn( vec3( np.x * 11.0, np.y * 0.3, seed + 4.0 ) ) * 0.4, pigT = fv.g * ( 1.0 + 0.30 * streak * comb ), aP = 1.0 - exp( - pigT / uGloss.z );
	diffuseColor.rgb = uPig; float fAo = foldAo( np );
	if ( uFx.x > 0.5 ) { art = artAt( np );
		{ vec3 e0 = dFdx( - vViewPosition ), e1 = dFdy( - vViewPosition ), n0 = normalize( vNormal ), q1 = cross( e1, n0 ), q0 = cross( n0, e0 ); vec2 s0 = dFdx( np ), s1 = dFdy( np ); tanX = normalize( q1 * s0.x + q0 * s1.x ); tanY = normalize( q1 * s0.y + q0 * s1.y ); }
		if ( uMag.w > 0.001 ) { vec3 vd = normalize( vViewPosition ); vec2 rel = np - uMag.xy + vec2( dot( vd, tanX ), dot( vd, tanY ) ) * 1.1, dr = vec2( - sin( uMag.z ), cos( uMag.z ) ); float ds = dot( rel, dr ) + 0.16 * vn( vec3( np * 0.8, seed ) ), wd = mix( 3.4, 0.95, uMag.w ), band = exp( - ds * ds / ( wd * wd ) ), gr = 0.80 + 0.34 * vn( vec3( np * 7.0, seed ) ) + 0.25 * vn( vec3( np * 19.0, seed ) ); eyeK = uMag.w * band * gr * ( 0.75 + 0.6 * exp( - ds * ds * 9.0 ) ); diffuseColor.rgb = mix( uPig, uPig * 0.22, uMag.w * ( 1.0 - band ) * 0.85 ); }
		float two = smoothstep( 0.40, 0.60, art.r ); diffuseColor.rgb = mix( diffuseColor.rgb, uTwo, two ); eyeK *= 1.0 - two; aP = mix( aP, 1.0, two * 0.97 ); }`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( uGloss.x, uGloss.y, smoothstep( 0.0, 0.03, fv.a ) );')
    .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
	{ vec3 e0 = dFdx( - vViewPosition ), e1 = dFdy( - vViewPosition ); vec2 s0 = dFdx( np ), s1 = dFdy( np ); vec3 q1 = cross( e1, normal ), q0 = cross( normal, e0 ), T = q1 * s0.x + q0 * s1.x, B = q1 * s0.y + q0 * s1.y; float d = max( dot( T, T ), dot( B, B ) ); d = d == 0.0 ? 0.0 : inversesqrt( d );
		float e = 0.03, c1 = vn( vec3( ( np.x + e ) * 4.6, np.y * 0.16, seed ) ) - vn( vec3( ( np.x - e ) * 4.6, np.y * 0.16, seed ) ), c2 = vn( vec3( ( np.x + e ) * 11.0, np.y * 0.3, seed + 4.0 ) ) - vn( vec3( ( np.x - e ) * 11.0, np.y * 0.3, seed + 4.0 ) );
		vec2 g = fg + vec2( ( c1 * 0.6 + c2 * 0.3 ) * streak * 0.55, 0.0 ); normal = normalize( normal - ( T * g.x + B * g.y ) * d * smoothstep( 0.7, 0.95, vNail.z ) ); }`)
    .replace('#include <lights_fragment_maps>', /* glsl */`float keepR = material.roughness; material.roughness = mix( 0.36, 0.20, smoothstep( 0.0, 0.03, fv.a ) );   // of the room only a soft shine; the window is the one clear highlight
	#include <lights_fragment_maps>
	material.roughness = keepR;
	{ vec3 vp = - vViewPosition; float a = handAo( vp, geometryNormal ) * floorAo( vp, geometryNormal ), f = mix( 0.55, 1.0, fAo ); iblIrradiance *= a * f; irradiance *= a * f; shinyOcc = mix( 0.45, 1.0, a ) * mix( 0.7, 1.0, fAo ); radiance *= shinyOcc; reflectedLight.directDiffuse *= mix( 0.7, 1.0, fAo ); }`);
  shinyLights(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', ART_END + '\n\tif ( uGlide.y > 0.0 ) { float gd = np.y + 0.30 * np.x + 0.035 * np.x * np.x - uGlide.x; totalSpecular += vec3( 1.0, 0.97, 0.93 ) * uGlide.y * ( 0.85 * exp( - gd * gd * 1.7 ) + 0.16 * exp( - gd * gd * 0.16 ) ) * shinyOcc; }\n\tgl_FragColor = vec4( totalDiffuse * aP * cov + totalSpecular * cov, clamp( aP * cov + 0.03 * cov, 0.0, 1.0 ) );');
}
