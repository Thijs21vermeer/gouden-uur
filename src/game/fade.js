// Fades: where the bands of a fade lie on her head, the golden help lines that show them, and a judge that tells how good the fade is.
// Nothing here ever cuts. The player shaves every band; the lines only show where, and with which guard.
import * as THREE from 'three';
import { OPEN, tone } from '../hair/kort.js';

export const GUARDS = [0, 1.5, 3, 4.5, 6, 10, 13, 19, 25];   // mm that stay: number 0 (bare), 0,5, 1, 1,5, 2, 3, 4, 6 and 8
export const guardOf = mm => GUARDS.reduce((a, b) => (Math.abs(b - mm) < Math.abs(a - mm) ? b : a));
export const FADES = ['uit', 'laag', 'midden', 'hoog', 'oor'];
// rise: how far above the ear the fade ends (m), drop: how much lower it runs at the back of the head, tall: from bare skin to that line
const PLAN = { laag: { rise: 0.016, drop: 0.050, tall: 0.036 }, midden: { rise: 0.036, drop: 0.046, tall: 0.044 }, hoog: { rise: 0.056, drop: 0.036, tall: 0.050 }, oor: { round: 0.047, tall: 0.036 } };
const BANDS = [0, 1.5, 3, 6, 10];                          // the guard of every band, from below
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const inner = g => (g.hair?.raw ?? g.hair)?._ ?? null;

// Her own measures: the lowest hair above the ears, and where the ear itself stands. The same for left and right.
function measures(I) {
  const { kort, smp } = I; if (kort.head) return kort.head; kort.build(); const { pos: P, den: D, has } = kort, c = smp.centre; let y = 9, z = 0, w = 0, top = -9, low = 9;
  for (let k = 0; k < has.length; k += 3) { if (!has[k] || D[k] < 90) continue; const X = Math.abs(P[k * 3] - c[0]), Y = P[k * 3 + 1], Z = P[k * 3 + 2]; if (Y > top) top = Y; if (Y < low) low = Y; if (X > 0.055 && Z > c[2] - 0.012 && Z < c[2] + 0.045 && Y < y) y = Y; }
  // the ear: the bay in the hairline at the side of her head
  const bin = new Float32Array(40).fill(9); for (let k = 0; k < has.length; k += 2) { if (!has[k] || D[k] < 90) continue; const X = Math.abs(P[k * 3] - c[0]), b = Math.floor((P[k * 3 + 2] - c[2] + 0.06) / 0.003); if (X > 0.05 && b >= 0 && b < 40) bin[b] = Math.min(bin[b], P[k * 3 + 1]); }
  let hi = -9; for (let b = 8; b < 36; b++) if (bin[b] < 8 && bin[b] > hi) hi = bin[b]; for (let b = 8; b < 36; b++) if (bin[b] < 8 && bin[b] > hi - 0.012) { z += c[2] - 0.06 + (b + 0.5) * 0.003; w++; } z = w ? z / w : c[2] + 0.015;
  return (kort.head = { x: c[0], z: c[2], ear: hi > 0 ? hi : y, earZ: z, top, low });
}
// Height of a place on her head inside the fade (m): 0 where the bare skin ends, `tall` where the fade ends.
export function heightIn(I, kind, x, y, z) {
  const H = measures(I), p = PLAN[kind]; if (p.round) { const dy = y - (H.ear - 0.024), dz = z - H.earZ; return Math.hypot(dy, dz * 0.92) - p.round; }
  const back = smooth(0.012, -0.085, z - H.z), front = smooth(0.03, 0.085, z - H.z); return y - (H.ear + p.rise - p.drop * back + 0.006 * front - p.tall);
}
export { measures, PLAN, BANDS, inner };
// Clippers on `omtrek`: do they follow the golden outline of a round shape? In the step that asks for it, and on a full afro. Once her hair was clipped (a fade) they draw a clean line along her own hairline.
export const alongShape = g => { const q = g?.who?.shape; return !!q && !g.s.n.clip && (g.task?.id === 'strak' || g.s.n.shaved > 0 || !q.short); };

// A place on her skin: direction round her head (0 = her face, a quarter turn = her left ear) and height. null where no hair grows.
function skin(I, a, y) {
  const c = I.smp.centre, x = Math.sin(a), z = Math.cos(a); let r = 0.119; for (let i = 0; i < 70; i++) { const e = I.head.dist(c[0] + x * r, y, c[2] + z * r); if (e < 4e-4) break; r -= Math.min(0.01, Math.max(4e-4, e * 0.8)); if (r < 0.02) return null; } return [c[0] + x * r, y, c[2] + z * r];
}
const grows = (I, p) => { const K = I.kort, o = K.uv(p[0], p[1], p[2], [0, 0]), k = Math.round(o[1]) * 1024 + Math.round(o[0]); return o[0] > 0 && o[1] > 0 && o[0] < 1023 && o[1] < 1023 && K.has[k] && K.den[k] > 100; };
// Where the line at height h of this fade crosses direction a.
function crossing(I, kind, a, h) { let y = 1.25, p = null; for (let i = 0; i < 30; i++) { p = skin(I, a, y); if (!p) return null; const e = h - heightIn(I, kind, ...p); if (Math.abs(e) < 3e-4) return p; y += e * 0.85; if (y < 1.1 || y > 1.4) return null; } return p; }

// ---------- the golden help lines ----------
const GOLD = new THREE.Color('#ffcf6b'), PLUM = '#2b0f1f';
const LINE_VS = `attribute vec3 to, nor; attribute float side, dash; uniform vec2 uRes; varying float vA, vS, vD; void main() { vec4 v = modelViewMatrix * vec4(position, 1.), k = projectionMatrix * v, q = projectionMatrix * modelViewMatrix * vec4(position + to * .002, 1.); vec2 d = normalize((q.xy / q.w - k.xy / k.w) * uRes + 1e-6); float w = max(.0016 * projectionMatrix[1][1] * .5 * uRes.y / k.w, 2.6); k.xy += vec2(-d.y, d.x) * side * w / uRes * k.w; gl_Position = k; vA = smoothstep(.08, .34, dot(normalize(normalMatrix * nor), normalize(-v.xyz))); vS = side; vD = dash; }`;
const LINE_FS = `uniform vec3 uC; varying float vA, vS, vD; void main() { float s = abs(vS), a = vA * step(.5, fract(vD) + step(vD, -.5)); if (a < .02) discard; float in_ = smoothstep(.62, .42, s); gl_FragColor = vec4(mix(vec3(.10, .03, .06), uC, in_), a * mix(.34 * smoothstep(1., .7, s), .95, in_)); }`;
const label = txt => { const c = document.createElement('canvas'); c.width = 128; c.height = 72; const x = c.getContext('2d'); x.fillStyle = PLUM; x.beginPath(); x.roundRect(6, 6, 116, 60, 30); x.fill(); x.lineWidth = 4; x.strokeStyle = '#ffcf6b'; x.stroke(); x.fillStyle = '#ffe2a3'; x.font = '700 47px Figtree, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 64, 38); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
export class FadeLines {
  constructor() { this.kind = 'uit'; this.group = null; this.I = null; }
  // kind: one of FADES; g: the game. Draws the lines on her head, the same left and right, or takes them away.
  show(g, kind) {
    const I = inner(g), on = I && PLAN[kind]; if (on && this.group && this.kind === kind && this.I === I) return; this.hide(); if (!on) return; this.kind = kind; this.I = I; const G = this.group = new THREE.Group(), T = PLAN[kind].tall; G.name = 'fadeLines'; G.matrixAutoUpdate = true;
    const mat = this.mat = new THREE.ShaderMaterial({ vertexShader: LINE_VS, fragmentShader: LINE_FS, uniforms: { uC: { value: GOLD }, uRes: { value: new THREE.Vector2(1, 1) } }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), v4 = new THREE.Vector4();
    for (let n = 0; n < 5; n++) for (const run of this.runs(kind, T * n / 4)) { const m = new THREE.Mesh(this.ribbon(run, n > 0 && n < 4), mat); m.frustumCulled = false; m.renderOrder = 42; m.raycast = () => {}; m.onBeforeRender = r => { r.getCurrentViewport(v4); mat.uniforms.uRes.value.set(v4.z, v4.w); mat.uniformsNeedUpdate = true; }; G.add(m); }
    // the guard of every band, beside and behind the ear and at the back
    const names = ['0', '0,5', '1', '2', '3'], w = new THREE.Vector3(), e = new THREE.Vector3(), nn = new THREE.Vector3(); for (let n = 0; n < 5; n++) { const tex = label(names[n]); for (const a of PLAN[kind].round ? [1, -1] : [1.32, -1.32, 2.55, -2.55]) { const h = n ? T * (n - 0.5) / 4 : -0.007, p = PLAN[kind].round ? this.around(kind, h, 0.70 * Math.PI, a) : crossing(I, kind, a, h); if (!p || !grows(I, p)) continue; I.head.sample(...p); const N = new THREE.Vector3(I.head.gx, I.head.gy, I.head.gz).normalize(), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, transparent: true, toneMapped: false })); s.position.set(...p).addScaledVector(N, 0.004); s.scale.set(0.0185, 0.0104, 1); s.renderOrder = 43; s.raycast = () => {}; s.userData.mm = BANDS[n]; s.onBeforeRender = (r, sc, cam) => { w.setFromMatrixPosition(s.matrixWorld); e.setFromMatrixPosition(cam.matrixWorld).sub(w).normalize(); nn.copy(N).transformDirection(s.parent.matrixWorld); s.material.opacity = smooth(0.12, 0.42, nn.dot(e)); }; G.add(s); } }
    (g.hair.raw ?? g.hair).object.add(G); G.updateMatrixWorld(true);
  }
  // burst: the place on the arc round her ear, f = 0 in front, half a turn = behind
  around(kind, h, f, s) { const I = this.I, c = I.smp.centre, H = measures(I), r = PLAN[kind].round + h, z = H.earZ + Math.cos(f) * r / 0.92, y = H.ear - 0.024 + Math.sin(f) * r; let x = 0.10; for (let k = 0; k < 60; k++) { const e = I.head.dist(c[0] + x * s, y, z); if (e < 4e-4) break; x -= Math.min(0.01, Math.max(4e-4, e * 0.8)); if (x < 0.02) return null; } return [c[0] + x * s, y, z]; }
  // one line as pieces of skin points with their outward direction, broken off where no hair grows
  runs(kind, h) {
    const I = this.I, out = []; for (const s of [1, -1]) { let run = null; const put = p => { if (p && grows(I, p)) { I.head.sample(...p); const N = new THREE.Vector3(I.head.gx, I.head.gy, I.head.gz).normalize(); (run ??= []).push([new THREE.Vector3(...p).addScaledVector(N, 0.0025), N]); } else { if (run?.length > 3) out.push(run); run = null; } };
      if (PLAN[kind].round) { for (let i = -10; i <= 80; i++) put(this.around(kind, h, Math.PI * i / 70, s)); }
      else for (let a = 0.42; a < Math.PI + 0.02; a += 0.045) put(crossing(I, kind, a * s, h)); if (run?.length > 3) out.push(run); } return out;
  }
  ribbon(run, dashed) {
    const n = run.length, g = new THREE.BufferGeometry(), P = [], T = [], N = [], S = [], D = [], ix = []; let l = 0; run.forEach(([p, q], i) => { const a = run[Math.max(0, i - 1)][0], b = run[Math.min(n - 1, i + 1)][0], t = b.clone().sub(a).normalize(); if (i) l += p.distanceTo(run[i - 1][0]); for (const s of [-1, 1]) { P.push(...p.toArray()); T.push(...t.toArray()); N.push(...q.toArray()); S.push(s); D.push(dashed ? l / 0.0065 : -1); } if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); });
    for (const [k, v, c] of [['position', P, 3], ['to', T, 3], ['nor', N, 3], ['side', S, 1], ['dash', D, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, c)); g.setIndex(ix); return g;
  }
  hide() { const G = this.group; if (!G) return; G.removeFromParent(); G.traverse(o => { if (o.isMesh) o.geometry.dispose(); if (o.isSprite) { o.material.map?.dispose(); o.material.dispose(); } }); this.mat?.dispose(); this.group = null; this.kind = 'uit'; }
}
export const lines = new FadeLines();

// ---------- the judge ----------
// Fixed places on her head, in columns from below to above: for each kind of fade the height in it, and which place on the other side belongs to it.
function places(I) {
  if (I.kort.places) return I.kort.places; const cols = []; for (let a = 1.15; a < 3.1; a += 0.13) { const pair = [1, -1].map(s => { const c = []; for (let y = 1.15; y < 1.372; y += 0.002) { const p = skin(I, a * s, y); if (p && grows(I, p)) c.push(p); } return c; }); if (pair[0].length > 12 && pair[1].length > 12) cols.push({ a, pair }); } return (I.kort.places = cols);
}
// How much of the lowest band of the fade that was asked for is bare, all the way round: one side done is half the work.
export function bareOf(g, kind) {
  const I = inner(g); if (!I || !PLAN[kind] || !I.kort.on) return 0; let n = 0, b = 0; for (const c of places(I)) { if (kind === 'oor' && c.a >= 2.3) continue; for (const l of c.pair) for (const p of l) if (heightIn(I, kind, ...p) < -0.002) { n++; if (I.kort.at(...p) < 0.45) b++; } } return n ? b / n : 0;
}
// How good the fade on her head is right now.
//   bald 0..1    share of the lowest band that is shaved to the skin        smooth 0..1  how evenly the length runs up, without steps
//   least 0..1   the same for the least even of left, right and behind: one side blended is not the whole fade
//   height       'laag' | 'midden' | 'hoog' | 'oor' (round the ear only) | null: no fade            even 0..1  how equal left and right are
//   top, side, nape   mean lengths in mm on the crown, beside her head and low at the back
export function fadeState(g) {
  const I = inner(g), out = { bald: 0, smooth: 0, height: null, even: 1, top: 0, side: 0, nape: 0 }; if (!I) return out; const { strands: S, sim, kort: K } = I, H = measures(I), R = S.root, sum = { top: [0, 0], side: [0, 0], nape: [0, 0] }, half = [[0, 0], [0, 0]];
  for (let s = 0; s < S.count; s += 2) { if (S.fine[s]) continue; const x = R[s * 3] - H.x, y = R[s * 3 + 1], z = R[s * 3 + 2], L = Math.max(0, S.s0[s * 4 + 3] - K.deep) * 1000, q = y > H.top - 0.032 ? sum.top : z < H.z - 0.035 && y < H.low + 0.05 ? sum.nape : Math.abs(x) > 0.045 && z > H.z - 0.02 && y < H.ear + 0.045 ? sum.side : null; if (q) { q[0] += L; q[1]++; } if (y < H.ear + 0.045) { const h = half[x > 0 ? 0 : 1]; h[0] += tone(L); h[1]++; } }
  for (const k in sum) out[k] = sum[k][1] ? Math.round(sum[k][0] / sum[k][1] * 10) / 10 : 0; if (half[0][1] && half[1][1]) out.even = Math.max(0, 1 - Math.abs(half[0][0] / half[0][1] - half[1][0] / half[1][1]) / 0.8); if (!K.on) return out;
  const cols = places(I), mm = p => Math.min(OPEN, K.at(...p)), top = tone(OPEN), prof = cols.map(c => c.pair.map(l => l.map(p => tone(mm(p)))));
  // where the hair passes 3 mm on its way up, in every column
  const at = prof.map((c, i) => c.map((l, s) => { const k = l.findIndex((v, j) => v > tone(3) && (l[j + 1] ?? v) > tone(3)); return k > 0 && l[0] < tone(3) ? cols[i].pair[s][k] : null; })), all = at.flatMap((c, i) => c.map(p => p && [cols[i].a, p])).filter(Boolean), back = prof.filter((c, i) => cols[i].a > 2.6).flat(), open = back.filter(l => l[Math.min(l.length - 1, 12)] > tone(9)).length / Math.max(1, back.length);
  if (all.length >= 4) { let best = 0.02; for (const kind of ['laag', 'midden', 'hoog', 'oor']) { if (kind === 'oor' && open <= 0.6) continue; const use = kind === 'oor' ? all.filter(q => q[0] < 2.3) : all; if (use.length < 3) continue; const e = use.reduce((m, q) => m + Math.abs(heightIn(I, kind, ...q[1]) - PLAN[kind].tall * 0.62), 0) / use.length; if (e < best) { best = e; out.height = kind; } } }
  const own = PLAN[out.height] ? out.height : null, seen = i => out.height !== 'oor' || cols[i].a < 2.3, faded = [0, 1].map(s => at.filter(c => c[s]).length > 2);   // a fade on one side only counts for that side, `even` tells the rest
  let b = 0, bn = 0, diff = 0, dn = 0; const jump = [0, 0, 0], rise = [0, 0, 0];   // left, right, behind
  prof.forEach((c, i) => { if (!seen(i)) return; c.forEach((l, s) => { if (own && !faded[s]) return;
    cols[i].pair[s].forEach((p, j) => { const h = own ? heightIn(I, own, ...p) : j * 0.002 - 0.02; if (h < -0.002) { b += l[j] < tone(0.45) ? 1 : 0; bn++; } });
    // steps: what rises faster than a barber's gradient, and every place where it gets shorter again on the way up
    const at3 = cols[i].a > 2.35 ? 2 : s, lo = Math.min(...l), last = l.findIndex(v => v > tone(11)), end = last < 0 ? l.length - 1 : last; for (let j = 2; j <= end; j++) { const d = l[j] - l[j - 2]; if (l[j] > lo + 0.05 || d < 0) { rise[at3] += Math.max(0, d); jump[at3] += Math.max(0, d - 0.30) + Math.max(0, -d - 0.05); } } }); const n = Math.min(c[0].length, c[1].length); for (let j = 0; j < n; j++) { diff += Math.abs(c[0][j] - c[1][j]); dn++; } });
  out.bald = bn ? b / bn : 0; const sm = (j, r) => (r > 0.3 ? Math.max(0, Math.min(1, 1 - 1.5 * j / r)) : 0), sum3 = l => l[0] + l[1] + l[2]; out.smooth = sm(sum3(jump), sum3(rise)); out.least = Math.min(...[0, 1, 2].map(q => (rise[q] > 0.3 ? sm(jump[q], rise[q]) : 1)), out.smooth); out.even = Math.min(out.even, Math.max(0, 1 - diff / Math.max(1, dn) / 0.7)); if (!own) out.smooth = out.least = 0; return out;
}
