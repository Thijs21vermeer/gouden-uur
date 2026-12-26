// Where the client sits or lies. Works from outside look.js: addStations(look) puts these on the look object.
//   look.station(name, seconds) => promise      'kapstoel' | 'bed' | 'nageltafel'; look.hurry() jumps to the end
//   look.view(view, seconds)     a camera place by name (VIEWS below) or { at, az, el, dist, fov }, see closecam.js; null: back to the place of the step
//   look.touch                     what the pointer touches on her, see src/feel/touchmap.js
//   look.lids(k, seconds)        her eyes closed, 0..1 (at the bed they are closed by themselves)       look.calm(k)   she keeps her head still, 0..1
//   look.headWrap(on)             the towel round her hair      look.attachHair(hair)  so that it is out of sight and at rest where it does not belong
//   look.stationName, look.stationMoving, look.hairStill (do not run hair.update while it is true)
import * as THREE from 'three';
import { TouchMap } from '../feel/touchmap.js';
import { CloseCam } from './closecam.js';
import { headWrap, terry } from './wrap.js';
import { tryGLB } from './room.js';
import { wake, texturesOf } from './pictures.js';
import { hairMesh } from './veil.js';
import { lightRadius } from './shadows.js';

const D = Math.PI / 180, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = x => x * x * (3 - 2 * x);
// at: a mark of her own face (touchmap.js), or a point in head rest space
const VIEWS = {
  gezicht: { at: 'face', az: 0, el: 2, dist: 0.62, fov: 26 }, gezichtL: { at: 'face', az: 38, el: 2, dist: 0.58, fov: 26 }, gezichtR: { at: 'face', az: -38, el: 2, dist: 0.58, fov: 26 },
  ogen: { at: 'eyes', az: 0, el: 4, dist: 0.30, fov: 26 }, oogL: { at: 'eye_L', az: 14, el: 4, dist: 0.15, fov: 26 }, oogR: { at: 'eye_R', az: -14, el: 4, dist: 0.15, fov: 26 },
  wenkbrauwen: { at: 'brows', az: 0, el: 4, dist: 0.30, fov: 26 }, wenkbrauwL: { at: 'brow_L', az: 16, el: 4, dist: 0.15, fov: 26 }, wenkbrauwR: { at: 'brow_R', az: -16, el: 4, dist: 0.15, fov: 26 },
  neus: { at: 'nose', az: 10, el: 4, dist: 0.15, fov: 26 }, wangL: { at: 'cheek_L', az: 34, el: 0, dist: 0.15, fov: 26 }, wangR: { at: 'cheek_R', az: -34, el: 0, dist: 0.15, fov: 26 }, voorhoofd: { at: 'forehead', az: 0, el: 10, dist: 0.18, fov: 26 }, mond: { at: 'lip', az: 0, el: 0, dist: 0.15, fov: 26 }, kin: { at: 'chin', az: 0, el: -8, dist: 0.15, fov: 26 }
};
// Her places (assets/beauty/README.md); the empties in stations.glb go before these numbers. rim: where the light from the window comes from there.
const PLACES = {
  bed: { empty: 'bed_client', at: V(-0.405, 0.3625, -2.0), turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(-55 * D, -90 * D, 0, 'YXZ')), rim: V(0.62, 0.52, -0.58), lids: 1, lying: true, sink: 0.016, wrap: true, limit: { az: 70, el: [-18, 62] } },   // from further round one would look under the blanket, or stand in the lamp
  nageltafel: { empty: 'nail_client', at: V(1.55, 0, -0.74), turn: new THREE.Quaternion(), rim: V(0.72, 0.42, 0.10), lids: 0, wrap: true },
  kaptafel: { empty: 'makeup_client', stoel: true, at: V(), turn: new THREE.Quaternion(), rim: V(0.72, 0.42, 0.10), lids: 0, wrap: true }   // make-up: her own chair at the mirror, turned to the player (stoel: put() takes the place of the chair)
};
// The headrest gives under her head, with the towel that lies over it: a hollow with her own shape.
const SOFT = ['bed_headrest', 'bed_towel', 'bed_towel_loops'];
// Lying down her lips are closed: the little that breathing and a calm face open them is left out, a real word or an 'au' is not.
const LIPS = /^(jawOpen|mouthUpperUp|mouthLowerDown)/, soften = v => { const t = clamp((v - 0.045) / 0.09); return t * t * (3 - 2 * t); };
const FREE = { az: 100, el: [-55, 75] }, CUT = 0.93, AIM = V(0, 1.08, 0), HEAD = V(0, 1.25, 0);

/** wrap: the address of her own towel (assets/clients/<id>/wrap.glb), in head rest space. Without that file one is laid over her skull here, see wrap.js. */
export function addStations(look, { wrap = null } = {}) {
  if (wrap && look.station) look.wrapFrom?.(wrap);
  if (look.station) return look; const { camera, scene, client } = look, { C, rig, lights, glow, turntable } = look._, group = client.object, touch = new TouchMap(look), upright = new THREE.Quaternion(); if (touch.at) touch.at.brows = touch.at.brow_L.clone().add(touch.at.brow_R).multiplyScalar(0.5);
  const near = p => { const q = p.clone().applyMatrix4(touch.inv), h = touch.skinNear(q, 0.05); return h ? h.d : null; }, cam = new CloseCam(rig, camera, { near, frame: q => q.copy(look.stationTurn || upright) }); let home = null;

  // ---- she keeps still, and closes her eyes: between what living.js wants and her bones
  const io = C.living?.io, /* straight on the pillow; not the way she happened to look when the work began, or she would lie turned away through the whole treatment and on its photos */ NONE = { chest: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], shift: 0 }, S = { still: 0, stillGoal: 0, stillT: 0, steady: 0, steadyGoal: 0, steadyT: 0.6, wrapUrl: wrap, calm: 0, calmGoal: 0, base: null, lids: 0, lidsGoal: 0, lidsT: 0.45, wrap: null, move: null, puts: null };
  if (io) {
    const pose = io.pose, morph = io.morph; io.pose = o => {
      const held = Math.max(S.still, S.steady); if (held > 0.002) { const b = S.base || NONE, k = held, c = S.calm, to = (v, a) => { const w = v + (a + (v - a) * 0.13 - v) * c; return w + (a - w) * k; }, r = {}; for (const n of ['chest', 'neck', 'head']) r[n] = o[n].map((v, i) => to(v, b[n][i])); return pose.call(io, { ...o, ...r, shift: to(o.shift || 0, b.shift), lift: (o.lift || 0) * (1 - k), ahead: (o.ahead || 0) * (1 - k) }); }
      if (S.calm < 0.002) { S.base = null; return pose.call(io, o); } const b = S.base ||= S.place?.lying ? NONE : { chest: [...o.chest], neck: [...o.neck], head: [...o.head], shift: o.shift || 0 }, k = S.calm, mix = (v, a) => v + ((a + (v - a) * 0.13) - v) * k, r = {}; for (const n of ['chest', 'neck', 'head']) r[n] = o[n].map((v, i) => mix(v, b[n][i])); return pose.call(io, { ...o, ...r, shift: mix(o.shift || 0, b.shift) });
    };
    // a tool in front of her eyes makes her blink in the hair chair; here she has them closed, or trusts you
    const tool = io.tool; io.tool = () => (S.place ? null : tool.call(io));
    io.morph = (n, v) => { if (S.still > 0.002 && (n === 'eyeBlinkLeft' || n === 'eyeBlinkRight')) v *= 1 - S.still; if (S.lids > 0.001) { if (n === 'eyeBlinkLeft' || n === 'eyeBlinkRight') v = Math.max(v, S.lids); else if (/^eye(Look|Wide)/.test(n)) v *= 1 - S.lids; else if (/^(eye|cheek)Squint/.test(n)) v *= 1 - 0.9 * S.lids; else if (/^(noseSneer|mouthSmile)/.test(n)) v *= 1 - 0.62 * S.lids; } if (S.place?.lying && LIPS.test(n)) v *= soften(v); morph.call(io, n, v); };
  }

  // ---- the loupe lamp: over her as soon as you come so close that it hangs behind you, away again before you are back at it. Nobody sees it go; what you see is its light on her skin and the ring in her eyes.
  let ring = null; const JOINTS = { loupe_arm_a: new THREE.Quaternion(-0.61201, -0.73495, 0.18688, 0.22442), loupe_arm_b: new THREE.Quaternion(0, 0, -0.7057, 0.70851), loupe_head: new THREE.Quaternion(0.179, 0.08707, -0.15075, 0.96832) };
  const hang = over => { if (S.over === over) return; S.over = over; for (const n in JOINTS) { const o = S.glb.getObjectByName(n); if (!o) return; o.userData.rest ||= o.quaternion.clone(); o.quaternion.copy(over ? JOINTS[n] : o.userData.rest); } S.glb.getObjectByName('loupe')?.updateMatrixWorld(true); if (over) ring.update(); };
  const lampOf = d => (!S.place?.lying ? 0 : S.loupe ?? (d < (S.over ? 0.285 : 0.25) ? 1 : 0)), lamp = dt => { if (!ring) return; const goal = lampOf(cam.on ? cam.s.dist : 9); if (goal > 0 || cam.s.dist > 0.28 || !S.place?.lying) hang(goal > 0 && !inView()); S.shine = Math.abs(goal - (S.shine || 0)) < 0.004 ? goal : (S.shine || 0) + (goal - (S.shine || 0)) * (1 - Math.exp(-dt / 0.22)); ring.set(S.shine); };
  // It may only hang there as long as it is out of the picture: its light stays, the thing itself goes. The camera moves inside the draw call, after lamp(), so look again there: otherwise the lamp fills one picture as the camera flies through it.
  let marks = null; const inView = () => {
    const root = S.glb?.getObjectByName('loupe'); if (!root) return false; const at = root.matrixWorld.elements; if (!marks || marks.x !== at[12] || marks.y !== at[13] || marks.z !== at[14] || marks.w !== at[0]) {
      const was = {}, list = [], v = V(); for (const n in JOINTS) { const o = S.glb.getObjectByName(n); if (!o) return false; was[n] = o.quaternion.clone(); if (!S.over) o.quaternion.copy(JOINTS[n]); } root.updateMatrixWorld(true);
      S.glb.getObjectByName('loupe_arm_a').traverse(o => { const P = o.isMesh && o.geometry.attributes.position; if (P) for (let i = 0; i < P.count; i += Math.max(1, P.count / 90 | 0)) list.push(v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld).clone()); });
      for (const n in was) S.glb.getObjectByName(n).quaternion.copy(was[n]); root.updateMatrixWorld(true); marks = { x: at[12], y: at[13], z: at[14], w: at[0], list };
    }
    const q = camera.quaternion.clone().invert(), v = V(), t = Math.tan(camera.fov * D / 2) * 1.1; return marks.list.some(p => { v.copy(p).sub(camera.position).applyQuaternion(q); return v.z < 0.01 && Math.abs(v.y) < 0.02 - t * v.z && Math.abs(v.x) < 0.02 - t * camera.aspect * v.z; });
  };
  { const go = rig.update; rig.update = function (...a) { const r = go.apply(this, a); if (S.over && (!lampOf(cam.on ? cam.s.dist : 9) || inView())) hang(false); return r; }; }
  const ringOn = async () => { const head = S.glb?.getObjectByName('loupe_head'); if (!head || !C.skinMesh) return; try { for (const e of C.eyes?.eyes || []) for (const m of [e.mesh.material].flat()) m.userData.ringShine = 0; ring = (await import('../../assets/beauty/ringlight.js')).ringLight(head, [C.skinMesh.material, ...(C.eyes?.eyes || []).map(e => e.mesh.material)].flat()); ring.set(0); } catch (e) { console.warn('stations: the loupe gives no light', e); } };

  // ---- what of her is in the picture: lying down, everything below the ribs is under the blanket. Her triangles are put in order once, low ones first, so that lying down only means starting further on in the list; the end of the list belongs to layers.js, which takes her face out of it.
  const cuts = []; { const v = V(), sort = m => { const g = m.geometry, ix = g.index?.array, P = g.attributes.position; if (!ix || g.groups.length > 1) return; const B = m.isSkinnedMesh ? m.bindMatrix : m.matrixWorld, up = new Uint8Array(P.count); for (let i = 0; i < P.count; i++) up[i] = v.fromBufferAttribute(P, i).applyMatrix4(B).y > CUT ? 1 : 0; const a = [], b = []; for (let t = 0; t < ix.length; t += 3) (up[ix[t]] || up[ix[t + 1]] || up[ix[t + 2]] ? a : b).push(ix[t], ix[t + 1], ix[t + 2]); if (!b.length) return; ix.set(b); ix.set(a, b.length); g.index.needsUpdate = true; cuts.push({ g, low: b.length }); }; if (C.skinMesh) sort(C.skinMesh); for (const m of C.meshes(C.parts.clothing)) sort(m); }
  // ---- near her skin the shadows get a small box round the spot: five times as fine, and with less in it to draw. The size of the lamp stays the same.
  const bias = lights.key.shadow.bias, wide = lights.key.shadow.camera.right * 2, deep = lights.key.shadow.camera.far, box = { w: wide, at: V(), force: false }, soft = { key: 13, rim: 3.5 };
  // The box near the skin is shallow as well: the soft edge is searched over a part of its depth, and with four metres that is so wide that the few samples show as dots. key, rim: how large the lamps are, in degrees; near by they may be softer.
  const FINE = look.fine = { width: 0.42, depth: 1.2, key: 21, rim: 5 };
  const shadows = () => {
    const near = look.fineShadows !== false && !!S.place && cam.on && !!S.lamps && cam.s.dist < (box.w < wide ? 0.34 : 0.27), w = near ? FINE.width : wide, far = near ? FINE.depth : deep; if (!box.force && w === box.w && (!near || box.at.distanceTo(cam.s.at) < 0.05)) return; const from = AIM.clone(); if (S.place) from.applyQuaternion(S.place.turn).add(S.place.at); if (near) from.copy(cam.s.at); box.at.copy(from); box.w = w; box.force = false;
    for (const n of ['key', 'rim']) { const l = lights[n], c = l.shadow.camera, d = n === 'key' ? lights.keyDir : lights.rimDir; if (S.place) { l.target.position.copy(from); l.position.copy(from).addScaledVector(d, far / 2); l.target.updateMatrixWorld(); l.updateMatrixWorld(); } c.left = c.bottom = -w / 2; c.right = c.top = w / 2; c.far = far; l.shadow.bias = bias * deep / far * (near ? 0.6 : 1); c.updateProjectionMatrix(); l.shadow.radius = lightRadius(w, far, (near ? FINE : soft)[n]); l.shadow.needsUpdate = true; }
  };
  let covered = false; const cover = (on = covered) => { covered = on; for (const c of cuts) { const g = c.g, r = g.drawRange, from = on ? c.low : 0; if (r.start !== from) g.setDrawRange(from, r.start + Math.min(r.count, g.index.count) - from); } };

  // ---- the lamps go with her: the same light on her face as in the chair, wherever she is
  const keep = () => ({ kd: lights.keyDir.clone(), rd: lights.rimDir.clone(), pc: lights.panel.centre.clone(), pu: lights.panel.u.clone(), pv: lights.panel.v.clone(), l: ['key', 'rim', 'fill'].map(n => [lights[n].position.clone(), lights[n].target.position.clone()]) });
  const relight = () => { // from the values of the chair to the ones of this place
    const O = S.lamps, p = S.place; if (!O || !p) return; const q = p.turn, A = AIM.clone().applyQuaternion(q).add(p.at), H = HEAD.clone().applyQuaternion(q).add(p.at), T = {};
    lights.keyDir.copy(O.kd).applyQuaternion(q); lights.rimDir.copy(p.rim).normalize(); T.key = lights.keyDir; T.rim = lights.rimDir; T.fill = O.l[2][0].clone().sub(O.l[2][1]).normalize().applyQuaternion(q); if (T.fill.y < 0.15) T.fill.setY(0.15).normalize();
    ['key', 'rim', 'fill'].forEach((n, i) => { const l = lights[n]; l.target.position.copy(A); l.position.copy(A).addScaledVector(T[n], O.l[i][0].distanceTo(O.l[i][1])); l.target.updateMatrixWorld(); l.updateMatrixWorld(); }); lights.panel.centre.copy(H).addScaledVector(lights.keyDir, 1.9); lights.panel.u.copy(O.pu).applyQuaternion(q); lights.panel.v.copy(O.pv).applyQuaternion(q); lights.key.shadow.needsUpdate = lights.rim.shadow.needsUpdate = true; box.force = true;
  };
  const unlight = () => { const O = S.lamps; if (!O) return; lights.keyDir.copy(O.kd); lights.rimDir.copy(O.rd); lights.panel.centre.copy(O.pc); lights.panel.u.copy(O.pu); lights.panel.v.copy(O.pv); ['key', 'rim', 'fill'].forEach((n, i) => { lights[n].position.copy(O.l[i][0]); lights[n].target.position.copy(O.l[i][1]); lights[n].target.updateMatrixWorld(); lights[n].updateMatrixWorld(); }); lights.key.shadow.needsUpdate = lights.rim.shadow.needsUpdate = true; if (box.w !== wide) { box.w = wide; for (const n of ['key', 'rim']) { const l = lights[n], c = l.shadow.camera; c.left = c.bottom = -wide / 2; c.right = c.top = wide / 2; c.far = deep; l.shadow.bias = bias; c.updateProjectionMatrix(); l.shadow.radius = lightRadius(wide, deep, soft[n]); } } S.lamps = null; };
  { const up = glow.update.bind(glow); let was = null; glow.update = dt => { const r = up(dt); const moved = was !== S.place; was = S.place; if (S.place && r) relight(); return r || moved; }; }

  // ---- hair and towel
  const wrapHolder = new THREE.Group(); wrapHolder.name = 'wrap_holder'; wrapHolder.matrixAutoUpdate = false; wrapHolder.visible = false; scene.add(wrapHolder); let hair = null;
  const hairOf = () => hair?.object || hairMesh(); const hideHair = on => { look.hairStill = on; for (const h of [hairOf(), scene.getObjectByName('scalpShade')]) { if (!h) continue; if (on) { h.userData.was ??= h.visible; h.visible = false; } else if (h.userData.was != null) { h.visible = h.userData.was; h.userData.was = null; } } };   // with the dark of the roots on her scalp

  // her own towel, when it has been made; asked for first, so that a file that is not there costs one short question
  const towel = async () => {
    if (!S.wrapUrl || S.wrap) return; try { if (!(await fetch(S.wrapUrl, { method: 'HEAD' })).ok) return; } catch { return; } const g = await tryGLB(S.wrapUrl); if (!g || S.wrap) return;
    // it is skinned as she is: on her own bones it follows her neck too. One closed cloth, and four thin layers over it for the fuzzy edge.
    const own = {}; C.skinMesh?.skeleton?.bones.forEach(b => { own[b.name] = b; }); const parts = []; g.scene.traverse(o => { if (o.isMesh) parts.push(o); }); const at = C.skinMesh?.skeleton && parts.every(o => o.isSkinnedMesh && o.skeleton.bones.every(b => own[b.name])) ? C.skinMesh.parent : null, W = new THREE.Group(); W.name = 'head_wrap';
    for (const o of parts) { const layer = +(/loops(\d)/.exec(o.material.name)?.[1] || 0); o.userData.layer = layer; o.castShadow = !layer; o.receiveShadow = true; o.frustumCulled = false; for (const k of ['map', 'normalMap']) if (o.material[k]) o.material[k].anisotropy = 8; if (at) o.bind(new THREE.Skeleton(o.skeleton.bones.map(b => own[b.name]), o.skeleton.boneInverses), o.bindMatrix); W.add(o); }
    S.wrap = W; if (at) { S.worn = true; W.visible = false; at.add(W); } else wrapHolder.add(W);
  };
  const put = name => { // the change itself, in one frame
    const p = PLACES[name] || null; if (p) { const e = S.glb?.getObjectByName(p.empty); if (e) { e.updateWorldMatrix(true, false); e.matrixWorld.decompose(p.at, p.turn, V()); p.at.add(V(0, 0, -(p.sink || 0)).applyQuaternion(p.turn)); } }
    if (p && !S.lamps) { look.setLight('day', 0); glow.update(1e-6); S.lamps = keep(); } if (p && !S.puts) { S.puts = { pos: group.position.clone(), q: group.quaternion.clone(), cape: client.caped, angle: turntable.rotation.y }; look.turnChair(0, 0); }
    if (p?.stoel && S.puts) { p.at.copy(S.puts.pos); p.turn.copy(S.puts.q); }
    S.place = p; look.stationName = name; look.stationTurn = p ? p.turn : null; if (p) { group.position.copy(p.at); group.quaternion.copy(p.turn); relight(); client.cape(false); } else { unlight(); look.setLight(null); if (S.puts) { group.position.copy(S.puts.pos); group.quaternion.copy(S.puts.q); client.cape(S.puts.cape); look.turnChair(S.puts.angle, 0); S.puts = null; } }
    group.updateMatrixWorld(true); cover(!!p?.lying); hideHair(!!p); look.headWrap(!!p?.wrap || !hairOf()); S.lids = S.lidsGoal = p?.lids || 0; S.calm = S.calmGoal = p ? 1 : 0; S.base = p ? { chest: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], shift: 0 } : null; client.lookAt(p?.lying ? V(0, 1.45, 2.2).applyQuaternion(p.turn).add(p.at) : p ? 'player' : 'mirror');
    furnish(name); if (S.rollAt) { const o = S.glb.getObjectByName('bed_pillow'); o.position.copy(S.rollAt); o.updateMatrixWorld(true); hollow(null); } if (p?.lying) { fit(); rest(); if (S.mood == null) S.mood = C.living?.mood || 'neutral'; client.setMood?.('relaxed', 0.8); } else if (S.mood != null) { client.setMood?.(S.mood, 0.8); S.mood = null; } Object.assign(cam.limit, p?.limit || FREE); step.call(client, 1e-4); touch.follow(9); rig.floor = rig.floorGoal = 0;
  };
  // the roll belongs in the hollow of her neck, and every neck is another one: along the bed to just under her hairline, and up against her skin
  const fit = () => {
    const roll = S.glb?.getObjectByName('bed_pillow'); if (!roll || !touch.tree) return; S.rollAt ||= roll.position.clone(); roll.position.copy(S.rollAt); roll.updateWorldMatrix(true, false); const p = S.place, back = p.turn.clone().invert(), c = new THREE.Box3().setFromObject(roll).getCenter(V()).sub(p.at).applyQuaternion(back), h = touch.tree.ray(0, 1.128, -0.3, 0, 0, 1); if (!h) return;
    const move = V(0, clamp(1.128 - c.y, -0.05, 0.05), clamp(Math.min(c.z, h.t - 0.3 - 0.023) - c.z, -0.022, 0)).applyQuaternion(p.turn), at = roll.getWorldPosition(V()).add(move); roll.position.copy(roll.parent.worldToLocal(at)); roll.updateMatrixWorld(true);
  };
  // Her head rests two centimetres deep in the cushion, with or without something round her hair: how far back her neck has to go for that. The cushion has a dent, so it is
  // the first place that touches which counts: both are laid on one grid in her own space (the bed is behind her), and each square says how far back it lets her go.
  const DEEP = 0.022, NAPE = 1.09, CELL = 0.0125, N = 29, M = 37, X0 = -0.175, Y0 = 1.075, rest = () => {
    const p = S.place, cloth = S.glb?.getObjectByName('bed_towel'); if (!p?.lying || !cloth || !touch.tree || !S.base) return; hollow(null); const w = V(), to = new THREE.Matrix4().compose(p.at, p.turn, V(1, 1, 1)).invert(), under = new Float32Array(N * M).fill(-9), back = new Float32Array(N * M).fill(9);
    const each = (o, m, f) => { const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) { w.fromBufferAttribute(P, i).applyMatrix4(m); const x = Math.round((w.x - X0) / CELL), y = Math.round((w.y - Y0) / CELL); if (x >= 0 && x < N && y >= 0 && y < M) f(y * N + x, w.z); } };
    cloth.updateWorldMatrix(true, false); each(cloth, to.clone().multiply(cloth.matrixWorld), (k, z) => { if (z > under[k]) under[k] = z; }); even(under);
    for (let k = 0; k < N * M; k++) { const h = touch.tree.ray(X0 + k % N * CELL, Y0 + Math.floor(k / N) * CELL, -0.3, 0, 0, 1); if (h) back[k] = h.t - 0.3; }
    if (S.wrap && (S.worn ? S.wrap : wrapHolder).visible) { wrapHolder.updateMatrixWorld(true); const inv = wrapHolder.matrixWorld.clone().invert(); S.wrap.traverse(o => { if (o.isMesh && !o.userData.layer) each(o, S.worn ? o.bindMatrix : inv.clone().multiply(o.matrixWorld), (k, z) => { if (z < back[k]) back[k] = z; }); }); }
    let a = 9; for (let k = 0; k < N * M; k++) { const x = X0 + k % N * CELL, y = Y0 + Math.floor(k / N) * CELL; if (Math.abs(x) < 0.056 && y > 1.193 && y < 1.36 && under[k] > -1 && back[k] < 1) a = Math.min(a, (DEEP + back[k] - under[k]) / (y - NAPE)); } if (a > 8) return; a = clamp(a, -0.09, 0.14); S.base.neck[0] = a * 0.6; S.base.head[0] = a * 0.4; look.lay = +a.toFixed(4);
    // where she would lie in the towel, it goes down: loop on loop two millimetres of it stay
    hollow(back.map((z, k) => { const y = Y0 + Math.floor(k / N) * CELL; const edge = clamp((y - 1.18) / 0.05) * clamp((1.445 - y) / 0.05); return under[k] > -1 && z < 1 && y > NAPE ? clamp(under[k] - z + a * (y - NAPE) - 0.002, 0, 0.035) * edge * edge * (3 - 2 * edge) : 0; }));   // at the hem and at the bend over the top it stays as it hangs: there she just sinks into it
  };
  // The towel was draped round another head: at the rim of that hollow and along its hem the cloth hangs over itself, and there one looks at its dark under side. So here it is
  // one even sheet: its height on the grid, evened out (most of all at the rim above her head), with the under side close below it (only the hem is thick): where the two change places in a fold, nobody can tell.
  const even = g => { for (let n = 0; n < 40 && g.some(v => v < -1); n++) { const e = g.slice(); for (let k = 0; k < N * M; k++) if (g[k] < -1) { const x = k % N, l = [x ? g[k - 1] : -9, x < N - 1 ? g[k + 1] : -9, g[k - N] ?? -9, g[k + N] ?? -9].filter(v => v > -1); if (l.length) e[k] = l.reduce((a, v) => a + v, 0) / l.length; } g.set(e); } for (let n = 0; n < 16; n++) { const e = g.slice(); for (let k = n < 5 ? 0 : 23 * N; k < N * M; k++) { const x = k % N, c = e[k]; g[k] = (c * 2 + (x ? e[k - 1] : c) + (x < N - 1 ? e[k + 1] : c) + (e[k - N] ?? c) + (e[k + N] ?? c)) / 6; } } S.sheet = g; };
  const grid = (A, x, y) => { const u = clamp((x - X0) / CELL, 0, N - 1.001), v = clamp((y - Y0) / CELL, 0, M - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * N + i; return (A[k] * (1 - f) + A[k + 1] * f) * (1 - g) + (A[k + N] * (1 - f) + A[k + N + 1] * f) * g; };
  /** need: how deep each square of the grid goes; round it the cloth comes up in a soft slope. null: flat again. */
  const hollow = need => {
    let d = need; if (d) { need.forEach((_, k) => { const x = k % N, y = Math.floor(k / N); if (!x || !y || x === N - 1 || y === M - 1) need[k] = 0; }); for (let n = 0; n < 20; n++) { const e = d.slice(); for (let y = 1; y < M - 1; y++) for (let x = 1; x < N - 1; x++) { const k = y * N + x, q = [d[k - 1], d[k + 1], d[k - N], d[k + N]]; e[k] = n < 12 ? Math.max(d[k], Math.max(...q) - CELL * 0.38) : (d[k] * 2 + q[0] + q[1] + q[2] + q[3]) / 6; } d = e; } let deep = 0; for (const v of d) deep = Math.max(deep, v); look.dent = +deep.toFixed(4); }
    const read = (x, y) => { if (y < Y0 || y > Y0 + (M - 1) * CELL) return 0; const side = clamp((0.178 - Math.abs(x)) / 0.045); return grid(d, x, y) * side * side * (3 - 2 * side); }, high = (x, y) => grid(S.sheet, x, y) - read(x, y);
    for (const name of SOFT) {
      const o = S.glb?.getObjectByName(name); if (!o?.isMesh) continue; const { position: P, normal: Q, color: K } = o.geometry.attributes, flat = o.userData.flat; const shade = !K || name === 'bed_headrest' ? null : o.userData.shade || (o.userData.shade = Array.from({ length: K.count }, (_, i) => [K.getX(i), K.getY(i), K.getZ(i)])); if (!d && !flat) continue; const F = flat || (o.userData.flat = Array.from({ length: P.count }, (_, i) => [V().fromBufferAttribute(P, i), V().fromBufferAttribute(Q, i)]));
      o.updateWorldMatrix(true, false); const p = S.place, to = d && new THREE.Matrix4().compose(p.at, p.turn, V(1, 1, 1)).invert().multiply(o.matrixWorld), from = to?.clone().invert(), q = V(), n = V(), m = to?.elements, E = 0.004, soft = v => { v = clamp(v); return v * v * (3 - 2 * v); }, head = name === 'bed_headrest', thick = name === 'bed_towel_loops' ? 0.0009 : 0;   // what lies under goes down a little further everywhere, or it comes through in the dent: the leather, and the under side of the towel, which is a sheet of its own
      F.forEach(([at, nm], i) => { if (shade) K.setXYZ(i, ...shade[i]); if (d) { q.copy(at).applyMatrix4(to); const down = head ? 0.02 : 0.008 * clamp(-(m[2] * nm.x + m[6] * nm.y + m[10] * nm.z) * 1.5), low = down ? down * soft((0.172 - Math.abs(q.x)) / 0.04) * soft((q.y - 1.12) / 0.03) * soft((1.5 - q.y) / 0.04) : 0, z = read(q.x, q.y); if (!head) { const w = soft((0.183 - Math.abs(q.x)) / 0.02) * soft((1.462 - q.y) / 0.02) * soft((q.z - grid(S.sheet, q.x, q.y) + 0.06) / 0.03); if (w > 0) {   /* not what hangs down behind the headrest */ const nz = m[2] * nm.x + m[6] * nm.y + m[10] * nm.z, up = clamp(nz * 2 + 0.5), h = high(q.x, q.y); n.copy(nm).transformDirection(to).multiplyScalar(1 - w); const s = up > 0.5 || q.y > 1.19 ? w : -w; n.x -= s * (high(q.x + E, q.y) - high(q.x - E, q.y)) / (2 * E); n.y -= s * (high(q.x, q.y + E) - high(q.x, q.y - E)) / (2 * E); n.z += s; n.normalize(); q.z = (q.z - z) * (1 - w) + w * (h + thick * (up * 2 - 1) - (0.0008 + 0.0062 * soft((1.2 - q.y) / 0.02)) * (1 - up)); if (shade && s > 0) { const [r, g, b] = shade[i]; K.setXYZ(i, r + Math.max(0, 0.9 - r) * w, g + Math.max(0, 0.9 - g) * w, b + Math.max(0, 0.885 - b) * w); }   /* the shade in its corners is that of the folds it had */
        q.applyMatrix4(from); n.transformDirection(from); P.setXYZ(i, q.x, q.y, q.z); Q.setXYZ(i, n.x, n.y, n.z); return; } } if (z > 1e-5 || low) { n.copy(nm).transformDirection(to); n.x += n.z * (read(q.x + E, q.y) - read(q.x - E, q.y)) / (2 * E); n.y += n.z * (read(q.x, q.y + E) - read(q.x, q.y - E)) / (2 * E); q.z -= z + low; q.applyMatrix4(from); n.transformDirection(from); P.setXYZ(i, q.x, q.y, q.z); Q.setXYZ(i, n.x, n.y, n.z); return; } } P.setXYZ(i, at.x, at.y, at.z); Q.setXYZ(i, nm.x, nm.y, nm.z); }); P.needsUpdate = Q.needsUpdate = true; if (shade) K.needsUpdate = true;
    }
  };
  // the arm of the steamer: turned away along the wall, or with its mouth at her face. It goes round over the wall side, never over her.
  const steam = dt => { const a = S.glb?.getObjectByName('steamer_arm'); if (!a) return; if (S.steam == null) { S.steam = 1; S.steamGoal = 0; S.steamT = 0; S.steamQ = a.quaternion.clone(); } if (S.steam === S.steamGoal && S.steamed) return; S.steamed = true; const d = S.steamT > 0 ? dt / S.steamT : 1; S.steam += clamp(S.steamGoal - S.steam, -d, d); a.quaternion.setFromAxisAngle(V(0, 1, 0), (1 - ease(S.steam)) * 222 * D).multiply(S.steamQ); a.updateMatrixWorld(true); };
  const furnish = name => { const on = (n, v) => { const o = S.glb?.getObjectByName(n) || S.stand?.getObjectByName(n); if (o) o.visible = v; }; on('bed_blanket', name === 'bed'); on('bed_blanket_folded', name !== 'bed'); if (S.stand) S.stand.visible = S.glb ? name === 'nageltafel' : name !== 'kapstoel'; };

  // ---- a soft change of picture: the last one stays for a moment and fades over the new one
  const canvas = look.renderer.domElement, veil = document.createElement('canvas'), pen = veil.getContext('2d'); veil.className = 'station-veil'; veil.style.cssText = 'position:fixed;pointer-events:none;opacity:0;display:none'; canvas.after(veil);
  const grab = () => { const r = canvas.getBoundingClientRect(); veil.width = canvas.width; veil.height = canvas.height; pen.drawImage(canvas, 0, 0); Object.assign(veil.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', display: 'block', opacity: 1, filter: 'none' }); };
  const render = look.render; look.render = dt => {
    const m = S.move; if (m) { m.t += dt / m.T; if (!m.put && m.t >= 0.42) m.want = true; if (m.put && !m.seen && (m.drawn = (m.drawn || 0) + 1) > 2) { m.seen = true; m.t0 = Math.max(m.t, 0.42); } if (m.put) { const k = m.seen ? clamp((m.t - m.t0) / 0.42) : 0; veil.style.opacity = 1 - ease(k); veil.style.filter = `blur(${(k * 14).toFixed(1)}px)`; } if (m.put ? m.t >= (m.t0 ?? 9) + 0.44 : m.t >= 3) done(); }
    lamp(dt); shadows(); render(dt); if (m && m.want && !m.put) { grab(); m.put = true; put(m.name); arrive(m.T * 0.62); }
  };
  const arrive = sec => { home = VIEWS.gezicht; const at = look.placeOf('face'); cam.go({ ...home, at, dist: sec > 0 ? home.dist * 1.34 : home.dist, el: home.el + (sec > 0 ? 7 : 0) }, 0); if (sec > 0) cam.go({ ...home, at }, sec); };
  const done = () => { const m = S.move; if (!m) return; S.move = null; if (!m.put) { put(m.name); arrive(0); } veil.style.display = 'none'; look.stationMoving = false; m.ok(); };

  Object.assign(look, {
    touch, closecam: cam, views: { ...VIEWS }, stationName: 'kapstoel', stationMoving: false, stationTurn: null, hairStill: false, attachHair(h) { hair = h; if (look.stationName !== 'kapstoel') hideHair(true); },
    /** World place of a mark, a point in head rest space, a hit, or a world point { world: Vector3 }. Follows her. */
    placeOf(at) { if (typeof at === 'function') return at; if (typeof at === 'string') { const p = touch.at?.[at] || touch.at?.face; return () => touch.world(p); } if (at?.world?.isVector3) return () => at.world; if (at?.rest) return () => touch.world(at.rest); if (at?.isVector3) { const p = at.clone(); return () => touch.world(p); } return () => touch.world(touch.at.face); },
    view(v, seconds = 0.9, { keep = false } = {}) { const o = v == null ? home : typeof v === 'string' ? look.views[v] || VIEWS.gezicht : v; if (!o) return; if (v != null && !keep) home = o; cam.go({ ...o, at: look.placeOf(o.at) }, seconds); },
    /** A picture from a close place, without moving the camera of the player: for before and after. */
    shot(v, { width = 640, height = 640 } = {}) {
      const o = v == null ? home || VIEWS.gezicht : typeof v === 'string' ? look.views[v] || VIEWS.gezicht : v, was = cam.s, on = cam.on; cam.s = { at: look.placeOf(o.at)().clone(), az: (o.az || 0) * D, el: (o.el || 0) * D, dist: o.dist ?? 0.5, fov: o.fov ?? 26 }; cam.on = true; const shine = S.shine;
      try { S.shine = lampOf(cam.s.dist); if (ring) { hang(S.shine > 0); ring.set(S.shine); } shadows(); return look.photo({ width, height }); } catch (e) { console.warn('look.shot', e); return null; } finally { cam.s = was; cam.on = on; S.shine = shine; }
    },
    /** The steamer beside the bed: 1 with its mouth at her face, 0 turned away. Its steam comes from the empty 'anchor_steam', along -Z. */
    steamer(k, seconds = 1.6) { steam(0); S.steamGoal = clamp(k); S.steamT = seconds; S.steamed = false; },
    /** The loupe lamp: true or false, or null (as at the beginning): by itself, on when you are close. */
    loupe(on) { S.loupe = on == null ? null : on ? 1 : 0; },
    lids(k, seconds = 0.45) { S.lidsGoal = clamp(k); S.lidsT = seconds; if (!(seconds > 0)) S.lids = S.lidsGoal; }, calm(k) { S.calmGoal = clamp(k); },
    /** For a photo: 1 holds her in exactly the same pose every time, without breath or blink, so that before and after can lie on top of each other. */
    still(k, seconds = 0) { S.stillGoal = clamp(k); S.stillT = seconds; if (!(seconds > 0)) S.still = S.stillGoal; },
    /** For fine work: 1 keeps her head and trunk exactly where they are, breath included; her face stays alive (blinks, a grimace, a word). */
    steady(k, seconds = 0.6) { S.steadyGoal = clamp(k); S.steadyT = seconds; if (!(seconds > 0)) S.steady = S.steadyGoal; },
    wrapFrom(url) { S.wrapUrl ||= url; },
    headWrap(on) { if (on && !S.wrap && touch.ok) { S.wrap = headWrap(look, touch); wrapHolder.add(S.wrap); } wrapHolder.visible = !!on && !!S.wrap; if (S.worn) S.wrap.visible = !!on; rest(); },
    /** How many layers of loops lie over the towel round her hair: 4 for the finest edge, 2, or 0. */
    wrapLayers(n) { S.wrap?.traverse(o => { const k = o.userData.layer; if (k) o.visible = n > 2 || (n > 0 && k % 2 === 0); }); },
    /** The furniture of the bed and the nail table; call it while loading, or station() does it at the first visit. */
    async furniture() { return (S.loading ||= (async () => { await towel(); const glb = await tryGLB(new URL('../../assets/beauty/stations.glb', import.meta.url).href, null, { packed: true }); if (glb) { S.glb = await dress(glb.scene, scene); S.come = wake(look.renderer, texturesOf(S.glb)); for (const n of ['bed_towel', 'bed_towel_loops']) { const o = S.glb.getObjectByName(n); if (o?.isMesh) { o.material = o.material.clone(); o.material.side = THREE.FrontSide; } }   // seen from above, a fold shows only what lies up
      scene.add(S.glb); S.glb.updateMatrixWorld(true); await ringOn(); if (!S.glb.getObjectByName('nail_table')) { const nails = standIn(look); S.stand = new THREE.Group(); S.stand.name = 'stations_stand_in'; for (const n of ['nail_table', 'nail_chair']) S.stand.add(nails.getObjectByName(n)); scene.add(S.stand); } for (const n of ['bed', 'nail_table']) { const o = S.glb.getObjectByName(n); if (o) rig.solid.push(new THREE.Box3().setFromObject(o)); } } else { S.stand = standIn(look); scene.add(S.stand); } furnish(look.stationName); await Promise.all([look.compile(), S.come]); look._.env?.done(); })()); },   // the shaders need not wait for the pictures
    /** Make the shaders of everything in the salon ready, also of what is out of sight now. For the picture they are other ones than for the screen, so the target has to be right. */
    async compile() { const r = look.renderer, was = r.getRenderTarget(), l = [], make = () => r.compileAsync(scene, camera); try { r.setRenderTarget(look._.pipe.main); l.push(make()); if (!S.soft) { S.soft = true; l.push(look._.aside.prepare(make)); } } catch { /* made on first use */ } finally { r.setRenderTarget(was); } await Promise.allSettled(l); },
    async station(name, seconds = 2) {
      if (name !== 'kapstoel' && !PLACES[name]) name = 'kapstoel'; await look.furniture(); if (S.move) done(); if (name === look.stationName) return; if (!(seconds > 0)) { put(name); arrive(0); return; }
      look.stationMoving = true; cam.go({ ...VIEWS.gezicht, el: VIEWS.gezicht.el + 7, dist: VIEWS.gezicht.dist * 1.34, at: look.placeOf('face') }, seconds * 0.4);   // to the picture the other place begins with: her face stays where it is, the room changes round it
      await new Promise(ok => { S.move = { name, t: 0, T: seconds, ok }; });
    },
    hurry() { if (S.move) done(); },
    /** Wait until everything asked of the graphics card so far has really been drawn. In WebKit the shaders are made elsewhere: the script is long ready while the picture is still black. */
    async settled(max = 20000) { const gl = look.renderer.getContext(), f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t = performance.now(); gl.flush(); if (!f) return; for (;;) { const r = gl.clientWaitSync(f, 0, 0); if (r === gl.ALREADY_SIGNALED || r === gl.CONDITION_SATISFIED || r === gl.WAIT_FAILED || performance.now() - t > max) break; await new Promise(ok => setTimeout(ok, 12)); } gl.deleteSync(f); },
    /** Draw these places once behind the loading page, so that nothing has to be made ready when she really goes there. */
    async warm(names = Object.keys(PLACES)) { await look.furniture(); grab(); Object.assign(veil.style, { opacity: 0.004, filter: 'blur(6px)' }); setTimeout(() => { if (!S.move) veil.style.display = 'none'; }, 400); const was = look.stationName; for (const n of names) { if (n === look.stationName) continue; put(n); arrive(0); for (let i = 0; i < 5; i++) { client.update(1 / 60); render(1 / 60); } await look.settled(); } if (look.stationName !== was) { put(was); if (was !== 'kapstoel') arrive(0); else rig.setStop('consult', 0); } for (let i = 0; i < 3; i++) { client.update(1 / 60); render(1 / 60); } await look.settled(); }
  });
  const step = client.update; client.update = dt => { cover(); if (S.still !== S.stillGoal) { const d = S.stillT > 0 ? dt / S.stillT : 1; S.still += clamp(S.stillGoal - S.still, -d, d); } if (S.steady !== S.steadyGoal) { const d = S.steadyT > 0 ? dt / S.steadyT : 1; S.steady += clamp(S.steadyGoal - S.steady, -d, d); }
    const to = (a, b, t) => b + (a - b) * Math.exp(-dt / t); S.calm = Math.abs(S.calmGoal - S.calm) < 0.003 ? S.calmGoal : to(S.calm, S.calmGoal, 0.35); if (S.lids !== S.lidsGoal) { const d = dt / Math.max(S.lidsT, 0.05); S.lids += clamp(S.lidsGoal - S.lids, -d, d); }
    if (!S.steamed || S.steam !== S.steamGoal) steam(dt); step.call(client, dt); wrapHolder.matrix.copy(client.headMatrix); wrapHolder.matrixWorldNeedsUpdate = true; touch.follow(dt);
  }; return look;
}

/**
 * The furniture of assets/beauty/stations.glb made ready. What has its light baked in is brought to the exposure of the room and keeps out of the fill light, exactly as in room.js;
 * the bed itself stands in the live light with her, so that her shadow falls on it.
 */
const ROOM_GAIN = 1.7;
async function dress(G, scene) {
  G.name = 'stations'; const seen = new Set(), v = V();
  G.traverse(o => {
    if (!o.isMesh) return; const live = /^bed/.test(o.name) && !o.material.emissiveMap; o.castShadow = o.receiveShadow = live && !/loops/.test(o.name); if (/loops/.test(o.name)) o.receiveShadow = true;
    for (const m of [].concat(o.material)) {
      if (seen.has(m)) continue; seen.add(m); for (const k of ['map', 'emissiveMap', 'normalMap']) if (m[k]) m[k].anisotropy = 8;
      if (m.emissiveMap) { m.emissiveIntensity *= ROOM_GAIN; m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\t#if ( UNROLLED_LOOP_INDEX >= NUM_DIR_LIGHT_SHADOWS )\n\t\t\tdirectLight.color = vec3( 0.0 );\n\t\t#endif')); }; m.customProgramCacheKey = () => 'stations-no-fill'; }
      else if (/ring_light/.test(m.name)) m.emissiveIntensity *= 1.4; if (/shadow/.test(m.name)) { m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -2; o.renderOrder = 1; }
    }
  });
  try { await (await import('../../assets/beauty/finish.js')).finish(G, scene); } catch (e) { console.warn('stations: metal and glass stay plain', e); } return G;
}

// Plain furniture until assets/beauty/stations.glb is there: the right places and sizes, not the right looks.
function standIn(look) {
  const G = new THREE.Group(); G.name = 'stations_stand_in'; const { material: cloth, perMetre } = terry(look, '#efe6da'), leather = new THREE.MeshPhysicalMaterial({ color: '#6b3a2a', roughness: 0.5, clearcoat: 0.15 }), wood = new THREE.MeshStandardMaterial({ color: '#4a2e1f', roughness: 0.45 });
  const loft = (nx, ny, f, m, name, uvk = perMetre) => { const P = new Float32Array((nx + 1) * (ny + 1) * 3), U = new Float32Array((nx + 1) * (ny + 1) * 2), ix = [], a = V(), b = V(); for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const k = i * (ny + 1) + j; f(i / nx, j / ny, a); a.toArray(P, k * 3); if (i) { b.fromArray(P, (k - ny - 1) * 3); U[k * 2] = U[(k - ny - 1) * 2] + a.distanceTo(b) * uvk; } if (j) { b.fromArray(P, (k - 1) * 3); U[k * 2 + 1] = U[(k - 1) * 2 + 1] + a.distanceTo(b) * uvk; } if (i < nx && j < ny) ix.push(k, k + 1, k + ny + 1, k + 1, k + ny + 2, k + ny + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(ix); g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.name = name; o.castShadow = o.receiveShadow = true; m.side = THREE.DoubleSide; return o; };
  const slab = (w, h, d, r, m) => { const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r; s.absarc(-x, -y, r, Math.PI, 1.5 * Math.PI); s.absarc(x, -y, r, 1.5 * Math.PI, 2 * Math.PI); s.absarc(x, y, r, 0, Math.PI / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI); const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelSize: r, bevelThickness: r, bevelSegments: 6, curveSegments: 10, bevelOffset: -r }); g.translate(0, 0, -(d - 2 * r) / 2); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
  const bed = new THREE.Group(); bed.name = 'bed'; const flat = slab(1.05, 0.12, 0.68, 0.05, leather); flat.position.set(-0.42, 0.52, -2.0); const back = slab(0.98, 0.11, 0.68, 0.05, leather); back.position.set(0.47, 0.76, -2.0); back.rotation.z = 35 * D; const foot = slab(1.5, 0.4, 0.5, 0.03, wood); foot.position.set(0.0, 0.24, -2.0); bed.add(flat, back, foot);
  // a pillow with a hollow where her head lies, in the slope of the backrest
  const c = Math.cos(35 * D), s = Math.sin(35 * D), pil = loft(48, 48, (u, v, o) => { const x = (u - 0.5) * 2, y = (v - 0.5) * 2, e = (1 - x ** 4) * (1 - y ** 6), h = 0.13 * Math.pow(Math.max(0, e), 0.55) - 0.10 * Math.exp(-(x * x * 3.2 + y * y * 7)) * e + 0.004 * Math.sin(x * 9 + y * 3) * e, X = 0.70 + x * 0.17 * c, Y = 0.905 + x * 0.17 * s; o.set(X - s * h, Y + c * h, -2.0 + y * 0.27); }, cloth, 'bed_pillow'); bed.add(pil); G.add(bed);
  // over her body: along it from her chest to her feet, across it over both edges of the bed
  const line = [[0.375, 1.005], [0.30, 1.0], [0.16, 0.945], [0.0, 0.86], [-0.16, 0.80], [-0.36, 0.775], [-0.58, 0.74], [-0.80, 0.70], [-0.92, 0.715], [-0.985, 0.66], [-1.0, 0.56]].map(p => V(p[0], p[1], 0)), spine = new THREE.CatmullRomCurve3(line), q = V();
  G.add(loft(110, 90, (u, v, o) => { spine.getPointAt(u, q); const y = (v - 0.5) * 2, a = Math.abs(y), w = 0.30 + 0.06 * u, body = Math.pow(Math.max(0, 1 - Math.min(1, a / 0.66) ** 2.4), 0.6), fall = clamp((a - 0.62) / 0.38), top = 0.60 + (q.y - 0.60) * body, wr = 0.004 * Math.sin(u * 23 + y * 5 + 2 * Math.sin(y * 4)) * (0.4 + a) + 0.006 * Math.sin(u * 9 - y * 7) * body + 0.012 * fall * Math.sin(u * 40 + Math.sin(u * 11) * 2); o.set(q.x + (u < 0.03 ? 0.004 : 0), top - fall * fall * 0.30 + wr, -2.0 + Math.sign(y) * (Math.min(a / 0.62, 1) * w + fall * 0.035 + wr * 1.4 * fall)); if (u < 0.05) o.y -= 0.018 * (1 - u / 0.05) ** 2; }, cloth, 'bed_blanket'));
  const f = slab(0.34, 0.07, 0.52, 0.03, cloth); f.name = 'bed_blanket_folded'; f.position.set(-0.75, 0.615, -2.0); G.add(f);
  const table = new THREE.Group(); table.name = 'nail_table'; const top = slab(0.86, 0.03, 0.42, 0.01, wood); top.position.set(1.55, 0.73, -0.11); const leg = slab(0.7, 0.70, 0.05, 0.01, wood); leg.position.set(1.55, 0.36, 0.05); const cush = loft(30, 40, (u, v, o) => { const x = (u - 0.5) * 2, y = (v - 0.5) * 2, h = 0.05 * Math.pow(Math.max(0, (1 - x ** 4) * (1 - y ** 6)), 0.5); o.set(1.55 + y * 0.12, 0.746 + h, -0.13 + x * 0.065); }, cloth, 'hand_cushion'); table.add(top, leg, cush); G.add(table);
  const chair = new THREE.Group(); chair.name = 'nail_chair'; const seat = slab(0.5, 0.1, 0.48, 0.045, leather); seat.position.set(1.55, 0.44, -0.70); const rest = slab(0.5, 0.5, 0.08, 0.035, leather); rest.position.set(1.55, 0.74, -0.955); const col = slab(0.06, 0.4, 0.06, 0.01, wood); col.position.set(1.55, 0.2, -0.72); chair.add(seat, rest, col); G.add(chair); return G;
}
