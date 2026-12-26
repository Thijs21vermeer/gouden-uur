// What short hair looks like. The drawn strands of hair.js are too few and too wide for a head clipped to a few millimetres: there you see skin, roots and very many tiny hairs.
//   the skin layer   the shade of the roots on her own skin, from a faint shadow when shaved bare to dark cover at 6 mm
//   the short hairs  real hairs, about 170 on a square centimetre, each as long as the map in kort.js says at its root
// Both take colour, wetness, foam and light from the strands that grow there, so dyed or wet hair needs nothing extra.
import { TEL } from './render.js';
import * as THREE from 'three';
import { makeRng, smooth, noise3 } from './math.js';
import { HEAD, SHADE } from './shaders.js';
import { GLSL } from './kort.js';

const VS = HEAD + GLSL + SHADE + /* glsl */`
in vec3 aP, aN, aD; in vec4 aR; uniform mat4 uHM; uniform sampler2D tVis, tAlb, tS0; uniform vec3 uAxis, uEyeW; uniform vec2 uRes; uniform float uMinPx, uThick, uWideK, uCoil; uniform int uPts, uSpr;
out vec3 vCol; out vec2 vA; flat out float vH;
vec3 along(vec3 N, vec3 D, vec3 B, float a, float len, vec4 h) {   // a, len in mm
  float t = a / max(len, .01), up = mix(.95, .34, smoothstep(1.5, 13., len)) + (h.y - .5) * .5, s = sin(up), c = cos(up); vec3 q = D * (a * c) + N * (a * s * (1. - .28 * t * smoothstep(4., 12., len))) + B * (h.z - .5) * a * .30;
  if (uCoil > 0.) {   // tight curls stand up and turn round and round: a sponge, not a brush
    float r = min(.75, len * .16) * (.7 + .6 * h.y), ph = a * (1.9 + .9 * h.z) + h.x * 40.; q = N * a * .62 + (D * (h.y - .5) + B * (h.z - .5)) * a * .55 + (D * cos(ph) + B * sin(ph)) * r * smoothstep(0., 1.2, a); }
  return q * .001;
}
void main() {
  gl_Position = vec4(2., 2., 2., 1.); vCol = vec3(0.); vA = vec2(0.); vH = aR.y; float len = kortAt(aP); vec4 h = vec4(aR.yzw, fract(aR.y * 57.3 + aR.z * 13.7)); if (len < .22 || len > 13. + 12. * h.w) return;
  float seg = position.y / (uCoil > 0. ? @COIL@ : 2.), full = len; len *= .92 + .14 * h.x; vec3 N = aN, D = aD, B = cross(N, D); float a = len * seg, e = .06 * len; vec3 p = aP + along(N, D, B, a, len, h), p1 = aP + along(N, D, B, a + e, len, h), t = normalize(p1 - p);
  vec4 v = modelViewMatrix * vec4(p, 1.), k = projectionMatrix * v, k2 = projectionMatrix * (v + vec4(mat3(modelViewMatrix) * t * .001, 0.)); vec2 d = (k2.xy / k2.w - k.xy / k.w) * uRes; float l = length(d); d = l > 1e-5 ? d / l : vec2(0, 1);
  float w = uThick * uWideK * (.75 + .5 * h.z) * (1. - .3 * seg) * smoothstep(-.3, 2.6, full), px = w * projectionMatrix[1][1] * .5 * uRes.y / k.w, wp = max(px, uMinPx); k.xy += vec2(-d.y, d.x) * position.x * wp / uRes * k.w; gl_Position = k;
  // colour and light of the strand that grows here
  int s = int(aR.x + .5), j = texelFetch(tS0, ivec2(s & 255, s >> 8), 0).w < .02 ? int(seg * float(uPts - 1)) : 1; ivec2 pc = ivec2((s % uSpr) * uPts, s / uSpr); vec4 vis = texelFetch(tVis, pc + ivec2(j, 0), 0), al = texelFetch(tAlb, pc + ivec2(j, 0), 0);
  vec3 W = (uHM * vec4(p, 1.)).xyz, V = normalize(uEyeW - W), T = mat3(uHM) * t, Nw = mat3(uHM) * N, alb = al.rgb * al.rgb * (.74 + .52 * h.w), fn = normalize(V - T * dot(V, T)), Nn = normalize(mix(fn, Nw, .7)), col = vec3(0.);
  float deep = mix(1., mix(.42, 1., seg), smoothstep(.5, 6., full)); vis.xyz = mix(vis.xyz, vec3(1.), .25);
  for (int i = 0; i < 3; i++) { if (uLcol[i].r + uLcol[i].g + uLcol[i].b <= 0.) continue; float nl = smoothstep(-.25, .35, dot(Nw, uLdirW[i])); col += hairLobes(T, V, uLdirW[i], Nn, alb, al.a, uArea[i] + .03, vis[i] * nl) * uLcol[i] * vis[i] * nl; }
  float ao = mix(vis.w, 1., .2) * deep; vec3 am = ambient(Nn), rf = ambient(normalize(reflect(-V, Nn))); col = col * deep + sqrt(alb) * mix(alb, sqrt(alb), .25) * am * ao * 1.05 + rf * tint(alb, al.a) * ao * ao * mix(.012, .05, al.a) * uSheen * uSheen;
  { float dk = 1. - smoothstep(.05, .11, dry_(alb, al.a)); col *= mix(vec3(1.), pow(alb / max(alb.r, max(alb.g, alb.b)), vec3(.2)) * 1.02, dk); }
  vCol = clamp(col, vec3(0.), vec3(6e4)); vA = vec2(px / wp, position.x);
}`;
const FS = HEAD + /* glsl */`
#define gl_FragColor oC
layout(location = 0) out highp vec4 oC; in vec3 vCol; in vec2 vA; flat in float vH; uniform float uDither;
void main() {
  float n = fract(vH * 61.7 + .35 * fract(52.9829189 * fract(dot(gl_FragCoord.xy + vH * 71., vec2(.06711056, .00583715))))), al = clamp((vA.x - n) * uDither + .5, 0., 1.); if (al < .1) discard; float y = clamp(vA.y, -1., 1.);
  oC = vec4(max(vCol, vec3(0.)) * (1. - .16 * y * y), al);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Stoppels {
  constructor({ scene, hr, strands, shade, kort, smp, curls, seed = 5 }) { Object.assign(this, { scene, hr, strands, shade, kort, smp, curls, seed }); this.made = false; this.hookShade(); }
  // The layer of roots that lies under long hair (extras.js) makes room where hair is short.
  hookShade() {
    const m = this.shade.mat, old = m.onBeforeCompile, U = this.kort.u, own = this.own = { uKortOn: { value: 0 } };
    m.onBeforeCompile = (s, r) => { old(s, r); Object.assign(s.uniforms, U, own); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uKortOn;\n${GLSL}`).replace('#include <roughnessmap_fragment>', 'if (uKortOn > .5) diffuseColor.a *= smoothstep(8., 21., kortAt(vP));\n#include <roughnessmap_fragment>'); };
  }
  // Phone: made when she takes up the clippers and drawn unseen for a few pictures, so that the first stroke does not have to wait for it.
  ready() { if (!TEL || this.made) return; this.make(); this.warm = 6; }
  make() {
    if (this.made) return; this.made = true; this.kort.build(); const { hr, shade, scene, kort } = this;
    // ---- the skin layer ----
    const u = this.su = { uDark: { value: 1 }, uFair: { value: 0 }, ...kort.u }, m = this.skinMat = new THREE.MeshStandardMaterial({ roughness: 0.62, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -30 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float den, rim; attribute vec3 tint; attribute vec2 state; varying float vDen, vRim; varying vec3 vP, vTint; varying vec2 vSt;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed -= normal * .00078; vDen = den; vRim = rim; vP = transformed; vTint = tint; vSt = state;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying float vDen, vRim; varying vec3 vP, vTint; varying vec2 vSt; uniform float uDark, uFair; ${GLSL}
vec3 h33(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float vn3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float r = 0.; for (int k = 0; k < 8; k++) { vec3 o = vec3(k & 1, (k >> 1) & 1, k >> 2), m = mix(1. - f, f, o); r += h33(i + o + 19.).x * m.x * m.y * m.z; } return r; }
// distance (in cells) to the nearest root; roots sit in cells of .8 mm
float roots(vec3 p) { vec3 i = floor(p - .5), f = p - i; float m = 9.; for (int k = 0; k < 8; k++) { vec3 o = vec3(k & 1, (k >> 1) & 1, k >> 2), h = h33(i + o), q = o + .06 + .88 * h - f; m = min(m, dot(q, q) + step(.86, fract(h.x * 9.7))); } return sqrt(m); }`).replace('#include <map_fragment>', `
float L = kortAt(vP); if (L > 34.) discard; float soft = 1. - smoothstep(22., 34., L), ed = clamp(min(vRim / .010, vDen * 1.25), 0., 1.); ed = smoothstep(0., 1., ed * 1.15);
vec3 cell = vP * 1250.; float fw = max(length(dFdx(cell)), length(dFdy(cell))), far = smoothstep(.45, 1.3, fw), dt = roots(cell), dotR = mix(.17, .30, smoothstep(0., 1.5, L)), dots = mix(1. - smoothstep(dotR - .5 * fw, dotR + .16 + .5 * fw, dt), .17, far), halo = mix(1. - smoothstep(.1, .62, dt), .45, far);
float grain = vn3(vP * 520.) * .5 + vn3(vP * 210.) * .5, cover = 1. - exp(-L / 4.0), lather = smoothstep(.06, .5, vSt.y), wet = smoothstep(.1, .8, vSt.x);
float bare = (.075 + .15 * dots + .09 * halo) * uDark, a = mix(bare, 1., cover * (.90 + .10 * grain)) + .10 * uDark * (1. - exp(-L * 2.4)) * exp(-L * .25); a = clamp(a + (dots - .17) * .30 * uDark * exp(-L * .9) * smoothstep(0., .5, L), 0., .965);
vec3 tn = vTint * mix(1.02, .50, smoothstep(.8, 14., L)) * (.86 + .28 * grain); float g_ = dot(tn, vec3(.3, .59, .11)); tn = mix(tn, vec3(g_ * .92, g_ * .98, g_ * 1.10), .45 * uDark * exp(-L * .8));   // under the skin roots look cool, a little grey
diffuseColor.rgb = mix(tn, vec3(.78, .77, .75), lather * .72); diffuseColor.a *= max(a, lather * .8 * smoothstep(0., .4, L)) * ed * soft;`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .42, wet * (1. - lather));').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n{ float q_ = mix(.45, .10, cover) ; material.specularColor *= q_; material.specularF90 *= q_; }');
    };
    this.skin = new THREE.Mesh(shade.mesh.geometry, m); this.skin.name = 'scalpStubble'; this.skin.matrixAutoUpdate = false; this.skin.receiveShadow = true; this.skin.renderOrder = 0.9; this.skin.raycast = () => {}; this.skin.visible = false; scene.add(this.skin);
    this.rims(); this.hairs();
  }
  hairs() {
    const { smp, kort, hr, strands, scene } = this, sc = kort.sc, I = sc.idx, P = sc.pos, T = I.length / 3, coil = this.curls(), rnd = makeRng(this.seed), cum = new Float64Array(T); let area = 0;
    for (let t = 0; t < T; t++) { const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; area += 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx); cum[t] = area; }
    const per = coil ? 150e4 : 185e4, all = Math.round(area * per), aP = new Float32Array(all * 3), aN = new Float32Array(all * 3), aD = new Float32Array(all * 3), aR = new Float32Array(all * 4);
    // the strands whose light and colour they borrow: those that are always worked out, however far away the camera is
    const most = Math.floor(strands.count * (TEL ? TEL.least : 0.28)), S = 0.009, grid = new Map(), key = (x, y, z) => (Math.floor(x / S) + 512) * 1048576 + (Math.floor(y / S) + 512) * 1024 + Math.floor(z / S) + 512, R = strands.root; for (let s = 0; s < most; s++) { if (strands.fine[s]) continue; const k = key(R[s * 3], R[s * 3 + 1], R[s * 3 + 2]); (grid.get(k) ?? grid.set(k, []).get(k)).push(s); }
    const c = smp.centre, W = [0.12, 0.79, -0.60], up = this.kort.deep + 0.0002; let n = 0, tp = -1;
    for (let i = 0; i < all; i++) {
      // evenly spread: the i-th hair takes its share of the skin, in random order further on
      const r = (i + rnd()) / all * area; if (tp < 0) tp = 0; while (cum[tp] < r && tp < T - 1) tp++; const A = I[tp * 3], B = I[tp * 3 + 1], C = I[tp * 3 + 2]; let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = 1 - u - v, mix = (a, k, e) => a[A * k + e] * w + a[B * k + e] * u + a[C * k + e] * v;
      const den = mix(sc.den, 1, 0), x = mix(P, 3, 0), y = mix(P, 3, 1), z = mix(P, 3, 2); if (rnd() > smooth(0.05, 0.5, den) * (1 + 0.25 * noise3(x * 300, y * 300, z * 300))) continue; let nx = mix(sc.nor, 3, 0), ny = mix(sc.nor, 3, 1), nz = mix(sc.nor, 3, 2), l = 1 / Math.hypot(nx, ny, nz); nx *= l; ny *= l; nz *= l;
      let best = 1e9, sid = -1; const kx = Math.floor(x / S), ky = Math.floor(y / S), kz = Math.floor(z / S); for (let e = 0; e < 27 && (e < 26 || sid < 0); e++) { const a = e % 3 - 1, b = Math.floor(e / 3) % 3 - 1, d = Math.floor(e / 9) - 1, L = grid.get((kx + a + 512) * 1048576 + (ky + b + 512) * 1024 + kz + d + 512); if (L) for (const s of L) { const q = (R[s * 3] - x) ** 2 + (R[s * 3 + 1] - y) ** 2 + (R[s * 3 + 2] - z) ** 2; if (q < best) { best = q; sid = s; } } } if (sid < 0) continue;
      // the way hair grows: in a whorl away from the crown, over the sides and the back downwards
      let dx = x - c[0], dy = y - c[1], dz = z - c[2]; l = 1 / Math.hypot(dx, dy, dz); dx *= l; dy *= l; dz *= l; const q = dx * W[0] + dy * W[1] + dz * W[2]; let ax = dx * q - W[0], ay = dy * q - W[1], az = dz * q - W[2]; l = 1 / (Math.hypot(ax, ay, az) + 1e-6); ax *= l; ay *= l; az *= l; const g = 1.15 * Math.exp(-Math.acos(Math.min(1, q)) / 0.42), bx = dy * az - dz * ay, by = dz * ax - dx * az, bz = dx * ay - dy * ax, cs = Math.cos(g), sn = Math.sin(g), low = smooth(0.35, -0.35, dy);
      ax = ax * cs + bx * sn; ay = ay * cs + by * sn - 0.7 * low; az = az * cs + bz * sn; const wv = 0.35; ax += wv * noise3(x * 60, y * 60, z * 60); az += wv * noise3(x * 60 + 9, y * 60, z * 60 + 4); const dn = ax * nx + ay * ny + az * nz; ax -= dn * nx; ay -= dn * ny; az -= dn * nz; l = 1 / (Math.hypot(ax, ay, az) + 1e-6);
      aP.set([x + nx * up, y + ny * up, z + nz * up], n * 3); aN.set([nx, ny, nz], n * 3); aD.set([ax * l, ay * l, az * l], n * 3); aR.set([sid, rnd(), rnd(), rnd()], n * 4); n++;
    }
    // shuffled, so that any first part of the list covers her whole head (the mirror draws fewer, wider ones)
    const idx = new Uint32Array(n); for (let i = 0; i < n; i++) idx[i] = i; for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), t = idx[i]; idx[i] = idx[j]; idx[j] = t; } const put = (a, k) => { const o = new Float32Array(n * k); for (let i = 0; i < n; i++) for (let e = 0; e < k; e++) o[i * k + e] = a[idx[i] * k + e]; return new THREE.InstancedBufferAttribute(o, k); };
    const g = new THREE.InstancedBufferGeometry(), seg = coil ? 7 : 2, v = [], ix = []; for (let j = 0; j <= seg; j++) { v.push(-1, j, 0, 1, j, 0); if (j < seg) ix.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.setAttribute('aP', put(aP, 3)); g.setAttribute('aN', put(aN, 3)); g.setAttribute('aD', put(aD, 3)); g.setAttribute('aR', put(aR, 4)); g.instanceCount = this.n = n;
    const h = hr.u, U = this.u = { ...kort.u, uRes: { value: new THREE.Vector2(1, 1) }, uMinPx: { value: 1.05 }, uThick: { value: 0.00008 }, uWideK: { value: 1 }, uCoil: { value: coil ? 1 : 0 } }; for (const k of ['uHM', 'uEyeW', 'uAxis', 'tVis', 'tAlb', 'tS0', 'uPts', 'uSpr', 'uLdirW', 'uLcol', 'uAmb', 'uArea', 'uSheen', 'uDither']) U[k] = h[k];
    const m = this.hairMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS.replace('@COIL@', '7.'), fragmentShader: FS, uniforms: U, side: THREE.DoubleSide, alphaToCoverage: true }), M = this.mesh = new THREE.Mesh(g, m), v4 = new THREE.Vector4(); M.name = 'shortHair'; M.frustumCulled = false; M.matrixAutoUpdate = false; M.renderOrder = (hr.mesh.renderOrder || 0) + 0.01; M.raycast = () => {}; M.visible = false;
    M.onBeforeRender = (r, s, cam) => {
      r.getCurrentViewport(v4); U.uRes.value.set(v4.z, v4.w); const e = cam.matrixWorld.elements, a = M.matrixWorld.elements, d = Math.hypot(a[4] * 1.3 + a[12] - e[12], a[5] * 1.3 + a[13] - e[13], a[6] * 1.3 + a[14] - e[14]), px = U.uThick.value * cam.projectionMatrix.elements[5] * 0.5 * v4.w / Math.max(0.05, d - 0.08), f = TEL ? Math.min(0.6, Math.max(0.08, px / 0.6)) : Math.min(1, Math.max(0.22, px / 0.26)) * hr.detail; g.instanceCount = Math.round(this.n * f); U.uWideK.value = 1 / f; U.uMinPx.value = hr.minPx; m.uniformsNeedUpdate = true;
    };
    scene.add(M);
  }
  // How far every corner lies from the hairline (m). The scalp is cut open along a seam where nothing ends: corners that lie on each other count as one there, otherwise the seam shows as a bare line.
  rims() {
    const sc = this.kort.sc, P = sc.pos, n = sc.count, at = new Map(), one = new Uint32Array(n); for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)}`; if (!at.has(k)) at.set(k, i); one[i] = at.get(k); }
    const seen = new Map(), I = sc.idx; for (let t = 0; t < I.length; t += 3) for (let c = 0; c < 3; c++) { const a = one[I[t + c]], b = one[I[t + (c + 1) % 3]], k = a < b ? a * 1048576 + b : b * 1048576 + a; seen.set(k, (seen.get(k) || 0) + 1); }
    const on = new Uint8Array(n), E = []; for (const [k, m] of seen) if (m === 1) { on[Math.floor(k / 1048576)] = 1; on[k % 1048576] = 1; } for (let i = 0; i < n; i++) if (on[i] || sc.den[i] < 0.12) E.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
    const A = this.shade.mesh.geometry.attributes.rim, out = A.array; for (let i = 0; i < n; i++) { if (out[i] > 0.03) continue; let m = 1; for (let k = 0; k < E.length; k += 3) { const d = (E[k] - P[i * 3]) ** 2 + (E[k + 1] - P[i * 3 + 1]) ** 2 + (E[k + 2] - P[i * 3 + 2]) ** 2; if (d < m) m = d; } out[i] = Math.sqrt(m); } A.needsUpdate = true;
  }
  // Every frame: only there when something was clipped.
  update(head) {
    const on = this.kort.on, warm = !on && this.warm > 0; if (warm) this.warm--; this.own.uKortOn.value = on ? 1 : 0; if (!on && !warm) { if (this.made) this.mesh.visible = this.skin.visible = false; return; } this.make(); this.mesh.visible = this.hr.mesh.visible; this.skin.visible = this.shade.mesh.visible;
    for (const m of [this.mesh, this.skin]) { m.matrix.copy(head); m.matrixWorldNeedsUpdate = true; } this.tone();
  }
  // Fair hair leaves hardly any shadow on shaved skin, black hair a clear one.
  tone() { if ((this.age = (this.age || 0) + 1) % 30 !== 1) return; const T = this.shade.tint.array, on = this.shade.on; if (!on) return; let s = 0, c = 0; for (let e = 0; e < on.length; e += 37) { const i = on[e] * 3; s += 0.3 * T[i] + 0.59 * T[i + 1] + 0.11 * T[i + 2]; c++; } const l = Math.sqrt(s / c); this.su.uDark.value = 0.28 + 0.95 * smooth(0.62, 0.16, l); }
  dispose() { if (!this.made) return; this.skin.removeFromParent(); this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.hairMat.dispose(); this.skinMat.dispose(); }
}
