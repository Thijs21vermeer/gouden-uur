import * as THREE from 'three';
import { createHand } from '../../hands/hand.js';
import { handOf } from '../../hands/people.js';
import { CloseCam } from '../../look/closecam.js';
import { createGloves } from '../../hands/gloves.js';
import { setLamps, placeLamps } from '../../hands/lamps.js';
import { SkinWork } from '../../hands/work.js';
import { HAND_AO } from '../../hands/skin.js';
import { Film } from './film.js';
import { Curl } from './krul.js';
import { realTools } from './gereedschap.js';

/* The hand of the client on the cushion of the nail table, the gloves of the player, the lamps, and where the pointer is on a nail. */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = Math.PI / 180, CP = CloseCam.prototype;
export async function layTable(ctx, { map = 4096, light = 1024 } = {}) {
  const { look } = ctx, { scene, renderer, camera } = look, s = handOf(ctx.who.id), T = { ctx, camera, table: 0.745 }; const tools = T.tools = await realTools(scene); if (ctx.signal.aborted) return null;
  // the real cushion takes the place of the plain one
  const plain = scene.getObjectByName('hand_cushion'), soft = tools.cushion, back0 = () => { if (!soft) return; soft.removeFromParent(); if (!plain) return; plain.name = 'hand_cushion'; const show = () => { if (plain.name === 'hand_cushion') plain.visible = true; }, P = ctx.look.pictures; if (P?.wake) P.wake([plain]).then(show, show); else show(); }   /* its pictures were put to sleep while it was out of sight */; if (soft) { if (plain) { plain.visible = false; plain.name = 'hand_cushion_plain'; } soft.position.set(1.55, T.table + 0.0005, -0.13); ctx.stage.add(soft); soft.updateMatrixWorld(true); }
  const top = heights(scene, T.table), centre = T.centre = V(1.55, 0, -0.13); T.ground = top.at;
  ctx.progress(0.15); const hand = T.hand = await createHand({ renderer, scene, parent: ctx.stage, side: 'L', settings: s, map, light, onProgress: v => ctx.progress(0.15 + v * 0.45) }); if (ctx.signal.aborted) { back0(); hand.dispose(); return null; }
  hand.object.position.set(centre.x, top.at(centre.x, centre.z) + 0.010, centre.z - 0.122); hand.object.updateMatrixWorld(true); hand.floorPoint = V(centre.x, top.at(centre.x, centre.z) - 0.020, centre.z); hand.skin.U.uFloorCol.value.setRGB(1.35, 1.25, 1.18); const L = look._.lights; hand.skin.lights([L.key, L.rim]); hand.setPose('rest', 0, { ground: top.at, rest: true }); for (const n of hand.nails) { const c = n.cuticle; for (let i = 0; i < c.wide.length; i++) c.wide[i] *= 1 + 0.75 * (hand.settings.nail?.neglect ?? 0); c.grow(); }
  ctx.progress(0.7); const gloves = T.gloves = await createGloves({ renderer, scene, parent: ctx.stage }); for (const g of [gloves.R, gloves.L]) g.mesh.castShadow = true; T.work = new SkinWork(hand, renderer); T.films = hand.nails.map(n => new Film(n)); T.curls = hand.nails.map(n => new Curl(n, { scene: ctx.stage, ground: top.at, rand: ctx.rand }));
  // the lamp of the table and the window, as wet polish mirrors them
  const rect = (c, w, h, colour, power, bars) => { const n = V(centre.x, 0.79, centre.z).sub(c).normalize(), u = V(0, 1, 0).cross(n).normalize(), v = n.clone().cross(u).normalize(); return { centre: c, u: u.multiplyScalar(w / 2), v: v.multiplyScalar(h / 2), colour, power, bars }; }, rimDir = V(0.72, 0.42, 0.10).normalize();
  T.lamps = [rect(V(centre.x - 0.05, 1.30, centre.z + 0.02), 0.27, 0.17, [1, 0.965, 0.92], 13), rect(V(centre.x, 0.9, centre.z).addScaledVector(rimDir, 1.15), 0.95, 1.2, [0.94, 0.97, 1.0], 2.6)]; T.violet = [-1, 1].map(k => ({ centre: V(centre.x + k * 0.035, 0.865, centre.z + 0.06), u: V(0.010, 0, 0), v: V(0, 0, 0.055), colour: [0.36, 0.16, 1.0], power: 0 })); setLamps([...T.lamps, ...T.violet]);
  // the cushion and the towel get the soft shade of the hand that lies on them
  const back = []; for (const n of ['hand_cushion', 'nail_towel']) scene.getObjectByName(n)?.traverse(o => { if (!o.isMesh || Array.isArray(o.material)) return; const was = o.material, m = was.clone(), fine = []; for (const k of ['map', 'normalMap', 'bumpMap', 'roughnessMap', 'aoMap', 'sheenColorMap']) if (m[k] && !soft) { const t = m[k] = m[k].clone(); t.repeat.multiplyScalar(1.9); t.needsUpdate = true; fine.push(t); } const key = was.customProgramCacheKey(); m.customProgramCacheKey = () => 'under-hand' + key; m.onBeforeCompile = (sh, r) => { was.onBeforeCompile?.(sh, r); for (const k of ['uCapA', 'uCapB', 'uCaps', 'uFloor', 'uFloorCol']) sh.uniforms[k] = hand.skin.U[k]; sh.fragmentShader = sh.fragmentShader.replace('void main() {', `${HAND_AO}\nvoid main() {`).replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n{ float a = handAo( - vViewPosition, geometryNormal ); a *= mix( 0.8, 1.0, a ); vec3 c = mix( vec3( 1.0, 0.80, 0.72 ), vec3( 1.0 ), a ) * a; iblIrradiance *= c; irradiance *= c; radiance *= a; reflectedLight.directDiffuse *= mix( vec3( 0.62, 0.56, 0.54 ), vec3( 1.0 ), a ); }'); }; o.material = m; const rs = o.receiveShadow; o.receiveShadow = true; back.push(() => { o.material = was; o.receiveShadow = rs; m.dispose(); fine.forEach(t => t.dispose()); }); });
  // once per picture, just before the salon is drawn: the light in the skin of the hand
  const was = scene.onBeforeRender; let fresh = true, busy = false; const relight = cam => { busy = true; try { T.work.flush(); placeLamps(cam); hand.prepare(cam); } finally { busy = false; } };
  // a photo is taken by another camera; the skin light and the mirrored lamps are made for that one too, and again for the player afterwards
  T.hook = function (r, sc, cam, rt) { was?.call(this, r, sc, cam, rt); if (busy) return; if (cam !== camera) { if (cam.isPerspectiveCamera && rt && !rt.isWebGLCubeRenderTarget && rt !== look._.mirror?.rt) { relight(cam); fresh = true; } return; } if (!fresh) return; fresh = false; relight(cam); }; scene.onBeforeRender = T.hook;
  T.update = dt => { fresh = true; hand.update(dt); gloves.update(dt, camera); for (const c of T.curls) if (c.moving) c.update(dt); };
  /** how high cushion, table or finger is at a place: where something that falls comes to lie */
  const over = (c, x, z) => { const dx = c.b.x - c.a.x, dz = c.b.z - c.a.z, t = Math.min(1, Math.max(0, ((x - c.a.x) * dx + (z - c.a.z) * dz) / (dx * dx + dz * dz || 1))), ex = c.a.x + dx * t - x, ez = c.a.z + dz * t - z, e = c.r * c.r - ex * ex - ez * ez; return e > 0 ? c.a.y + (c.b.y - c.a.y) * t + Math.sqrt(e) : -9; };
  let rounds = null, stamp = -9; T.top = (x, z) => { const now = performance.now(); if (!rounds || now - stamp > 400) { stamp = now; const s = hand.settings.size; rounds = hand.caps.map(c => ({ a: V().copy(c.a).applyMatrix4(c.bone.matrixWorld), b: V().copy(c.b).applyMatrix4(c.bone.matrixWorld), r: c.r * s, f: c.bone.name[2] === '_' && c.bone.name[3] === '3' ? +c.bone.name[1] : 0 })); for (const c of rounds) if (c.f) { const N = hand.nails[c.f - 1], w = T.world(c.f, 0, N.y0 - 0.8, 0.35), y = over(c, w.x, w.z); if (y > -9 && Math.abs(y - w.y) < 0.005) c.r -= y - w.y; } } let y = top.at(x, z); for (const c of rounds) y = Math.max(y, over(c, x, z));
    // on a nail: the plate itself
    for (const N of hand.nails) { const m = N.node.matrixWorld.elements, ox = m[12], oy = m[13], oz = m[14]; if (Math.abs(x - ox) > 0.02 || Math.abs(z - oz) > 0.02) continue; const s = Math.hypot(m[8], m[9], m[10]), hy = oy - ((x - ox) * m[8] + (z - oz) * m[10]) / m[9], k = 1000 / (s * s) * 0.001, dx = x - ox, dy = hy - oy, dz = z - oz, lx = (dx * m[0] + dy * m[1] + dz * m[2]) * k, ly = (dx * m[4] + dy * m[5] + dz * m[6]) * k; if (Math.abs(lx) < N.W && ly > N.y0 && ly < N.yf + N.reach(lx / N.W)) return T.world(N.f, lx, ly, 0.02).y; } return y; };
  /** the fingers lie down anew, because nails became longer or shorter */
  T.lie = sec => hand.setPose('rest', sec, { ground: top.at });
  T.nail = f => hand.nails[f - 1]; const q = V(), M = new THREE.Matrix4(), o = V(), d = V();
  /** world point of a place on nail f (mm) */
  T.world = (f, x, y, h = 0, out = V()) => T.nail(f).at(x, y, h, out).applyMatrix4(T.nail(f).node.matrixWorld);
  T.normal = (f, x, y, out = V()) => { const N = T.nail(f), t = x / N.R; return out.set(Math.sin(t), y / N.RL, Math.cos(t)).transformDirection(N.node.matrixWorld); };
  /** the nail under a ray, and the skin round it: { f, x, y, inside, point, normal, distance } */
  T.pick = ray => {
    let best = null; for (let f = 1; f <= 5; f++) { const N = T.nail(f); M.copy(N.node.matrixWorld).invert(); o.copy(ray.origin).applyMatrix4(M); d.copy(ray.direction).transformDirection(M); if (d.z > -0.05) continue; let t = -o.z / d.z, p = null; for (let k = 0; k < 7; k++) { p = N.locate(q.copy(o).addScaledVector(d, t), p || {}); const near = V(Math.sin(p.x / N.R), p.y / N.RL, Math.cos(p.x / N.R)).normalize().dot(d); if (near > -0.08) { p = null; break; } t += p.h / -near * 0.9; } if (!p || Math.abs(p.h) > 0.3) continue;
      const long = N.yf + N.reach(p.x / N.W); if (Math.abs(p.x) > N.W + 3.2 || p.y < N.y0 - 6 || p.y > long + 1.5) continue; const point = q.copy(o).addScaledVector(d, t).applyMatrix4(N.node.matrixWorld).clone(), distance = point.distanceTo(ray.origin); if (!best || distance < best.distance) best = { f, x: p.x, y: p.y, inside: Math.abs(p.x) <= N.W && p.y >= N.y0 && p.y <= long, point, normal: T.normal(f, p.x, p.y), distance }; } return best;
  };
  /** a view of nail f from `cm` centimetres, `up` degrees above the finger and `side` degrees beside it */
  T.look = (f, cm = 9, up = 56, side = 0, dy = -0.8, fov = 26) => { const N = T.nail(f).node; N.updateWorldMatrix(true, false); const m = N.matrixWorld, x = V().setFromMatrixColumn(m, 0).normalize(), y = V().setFromMatrixColumn(m, 1).normalize(), z = V().setFromMatrixColumn(m, 2).normalize(), u = up * D, s = side * D, v = y.multiplyScalar(Math.cos(u) * Math.cos(s)).addScaledVector(x, Math.cos(u) * Math.sin(s)).addScaledVector(z, Math.sin(u)); return { at: () => V(0, dy, 0).applyMatrix4(N.matrixWorld), az: Math.atan2(v.x, v.z) / D, el: Math.min(74, Math.asin(v.y) / D), dist: cm / 100, fov }; };
  T.whole = { at: () => V(centre.x, T.ground(centre.x, centre.z) + 0.02, centre.z + 0.027), az: 0, el: 63, dist: 0.385, fov: 26 }; const free = T.guard = overTable(look, T.table);
  const off = ctx.touch.add((ray, skin) => { const n = T.pick(ray); if (n) return { point: n.point, normal: n.normal, uv: null, part: 'nagel_' + n.f, bone: 'hand', distance: n.distance, nail: n }; const h = T.onHand(ray); return h; });
  /** the hand itself, as a row of round shapes */
  T.onHand = ray => { let best = null; const s = hand.settings.size; for (const c of hand.caps) { const a = V().copy(c.a).applyMatrix4(c.bone.matrixWorld), b = V().copy(c.b).applyMatrix4(c.bone.matrixWorld), pt = V(), on = V(), e = ray.distanceSqToSegment(a, b, pt, on), r = c.r * s; if (e < r * r) { const back = Math.sqrt(r * r - e), point = pt.addScaledVector(ray.direction, -back), distance = point.distanceTo(ray.origin); if (!best || distance < best.distance) best = { point, normal: point.clone().sub(on).normalize(), uv: null, part: 'hand', bone: 'hand', distance, finger: /^f[1-5]_/.test(c.bone.name) ? +c.bone.name[1] : 0 }; } } return best; };
  T.dispose = () => { free(); off(); back0(); back.forEach(f => f()); if (scene.onBeforeRender === T.hook) scene.onBeforeRender = was || (() => { }); setLamps([]); placeLamps(camera); gloves.dispose(); for (const c of T.curls) c.dispose(); for (const f of T.films) f.dispose(); T.work.dispose(); hand.dispose(); };
  return T;
}

/**
 * The hand on the cushion is a hand of its own: her forearm ends behind the table, and her other two lie in her lap. So no picture may look over the far edge of the table: not while
 * the camera moves, not when the player turns or zooms, in no shape of window. Every place of the camera goes through here: it slides towards the player a little, then climbs.
 */
function overTable(look, y0) {
  const cc = look.closecam, was = cc.limit, table = look.scene.getObjectByName('nail_table'), p = V(); let far = 9; table?.updateWorldMatrix(true, true);
  table?.traverse(o => { const P = o.isMesh && !/cushion|towel/.test(o.name) && o.geometry.attributes.position; if (P) for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); if (p.y > y0 - 0.03 && p.y < y0 + 0.02) far = Math.min(far, p.z); } });
  const edge = (far > 8 ? -0.32 : far) + 0.012, STEEP = 78 * D, c = V(), d = V(), r = V(), u = V(), ray = V();
  /** how far over the edge the picture looks: the corner that comes furthest, in metres on the table; below zero is good */
  const over = (s, el, aspect) => {
    d.set(Math.sin(s.az) * Math.cos(el), Math.sin(el), Math.cos(s.az) * Math.cos(el)); r.set(Math.cos(s.az), 0, -Math.sin(s.az)); u.crossVectors(d, r); c.copy(s.at).addScaledVector(d, s.dist); const ty = Math.tan(s.fov * D / 2) * Math.min(1.75, Math.max(1, 1.45 / aspect)), tx = ty * aspect; let z = 9;
    for (const a of [-1, 1]) for (const b of [-1, 1]) { ray.copy(d).negate().addScaledVector(r, a * tx).addScaledVector(u, b * ty); if (ray.y > -0.02) { if (ray.z < 0) return 9; } else z = Math.min(z, c.z + ray.z * (c.y - y0) / -ray.y); } return edge - z;
  };
  const right = (s, aspect) => {
    let need = over(s, s.el, aspect); if (need <= 0) return s; const o = { ...s, at: s.at.clone() }, slide = 0.03 * s.dist; if (need > slide) { let lo = s.el, hi = Math.max(s.el, STEEP); if (over(s, hi, aspect) < slide) { for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (over(s, m, aspect) > slide) lo = m; else hi = m; } } o.el = hi; need = Math.max(0, over(s, hi, aspect)); } o.at.z += need; return o;
  };
  cc.limit = { ...was, max: 0.46, az: 60, el: [30, 78] };
  cc.place = function (cam, s, aspect) { const o = right(s, aspect); if (o !== s && s === this.s && !this.move && this.g.el < o.el) this.g.el = o.el; /* the hand of the player does not have to find its way back */ return CP.place.call(this, cam, o, aspect); };
  // a spot that is held stays where it is in the picture, but only as far as the edge allows
  cc.hold = function (s, aspect) { const a = s.at.clone(), g = this.g.at.clone(), P = this.pin; CP.hold.call(this, s, aspect); if (over(s, s.el, aspect) <= 0) return; const k = P.shift.clone(); let lo = 0, hi = 1; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; s.at.copy(a).addScaledVector(k, m); if (over(s, s.el, aspect) > 0) hi = m; else lo = m; } P.shift.copy(k).multiplyScalar(lo); s.at.copy(a).add(P.shift); this.g.at.copy(g); if (!this.move) this.g.at.add(P.shift); this.place(this.cam, s, aspect); };
  const free = () => { delete cc.place; delete cc.hold; cc.limit = was; }; free.over = () => over(cc.s, cc.s.el, look.camera.aspect); free.edge = edge; return free;
}
/** How high the cushion and the table are under the hand, read once from the furniture. */
function heights(scene, table) {
  const n = 96, x0 = 1.55 - 0.24, z0 = -0.13 - 0.24, s = 0.48 / (n - 1), H = new Float32Array(n * n).fill(table), a = V(), b = V(), c = V(); const cushion = scene.getObjectByName('hand_cushion');
  cushion?.traverse(o => { if (!o.isMesh) return; o.updateWorldMatrix(true, false); const P = o.geometry.attributes.position, ix = o.geometry.index, m = ix ? ix.count : P.count; for (let t = 0; t < m; t += 3) { const g = k => (ix ? ix.getX(t + k) : t + k); a.fromBufferAttribute(P, g(0)).applyMatrix4(o.matrixWorld); b.fromBufferAttribute(P, g(1)).applyMatrix4(o.matrixWorld); c.fromBufferAttribute(P, g(2)).applyMatrix4(o.matrixWorld); const i0 = Math.max(0, Math.ceil((Math.min(a.x, b.x, c.x) - x0) / s)), i1 = Math.min(n - 1, Math.floor((Math.max(a.x, b.x, c.x) - x0) / s)), j0 = Math.max(0, Math.ceil((Math.min(a.z, b.z, c.z) - z0) / s)), j1 = Math.min(n - 1, Math.floor((Math.max(a.z, b.z, c.z) - z0) / s)); if (i0 > i1 || j0 > j1) continue; const det = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z); if (Math.abs(det) < 1e-12) continue;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = x0 + i * s, z = z0 + j * s, u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / det, v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / det; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue; const y = u * a.y + v * b.y + (1 - u - v) * c.y; if (y > H[j * n + i]) H[j * n + i] = y; } } });
  const at = (x, z) => { const i = Math.min(n - 1.001, Math.max(0, (x - x0) / s)), j = Math.min(n - 1.001, Math.max(0, (z - z0) / s)), a = Math.floor(i), b = Math.floor(j), u = i - a, v = j - b, k = b * n + a; return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + n] * (1 - u) + H[k + n + 1] * u) * v; }; return { at, found: !!cushion };
}
