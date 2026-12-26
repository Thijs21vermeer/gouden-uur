import * as THREE from 'three';
import { loadHandFile, shapeHand } from './model.js';
import { bakeSkin } from './bake.js';
import { HandSkin, CAPS } from './skin.js';
import { POSES } from './poses.js';
import { Nail } from './nails.js';
import { makeDown } from './down.js';
import { AANRAAK } from '../tel/telefoon.js';

/** The skin of a hand as a picture, and the light in it. A phone shows a hand at most half as big, and has a quarter of the memory. */
export const HAND = AANRAAK ? { map: 2048, light: 640 } : { map: 4096, light: 1024 };

const R = Math.PI / 180, V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), E = new THREE.Euler();
export const FILE = new URL('../../assets/hands/hand.glb', import.meta.url).href;

/** Bones that hold the pose, shared by the client's hands and the gloves. */
export class HandRig {
  constructor(shape) {
    this.shape = shape; const F = shape.frames, B = this.bones = {}, par = b => b === 'arm' ? null : b === 'wrist' ? 'arm' : b === 'f1_1' ? 'wrist' : b.endsWith('_0') ? 'wrist' : `${b.slice(0, 3)}${+b[3] - 1}`; this.rest = {};
    for (const n of shape.info.bones) { const b = B[n] = new THREE.Bone(); b.name = n; const p = par(n); if (p) { const q = F[p].q.clone().invert(); b.position.copy(F[n].p).sub(F[p].p).applyQuaternion(q); b.quaternion.copy(q).multiply(F[n].q); B[p].add(b); } else { b.position.copy(F[n].p); b.quaternion.copy(F[n].q); } this.rest[n] = b.quaternion.clone(); }
    this.inverse = shape.info.bones.map(n => new THREE.Matrix4().compose(F[n].p, F[n].q, new THREE.Vector3(1, 1, 1)).invert()); this.skeleton = new THREE.Skeleton(shape.info.bones.map(n => B[n]), this.inverse);
    this.now = this.flat(POSES.rest); this.from = this.now.slice(); this.goal = this.now.slice(); this.t = 1; this.T = 1; this.life = 0; this.apply(this.now);
  }
  flat(p) { return [...p.wrist, ...p[1][0], p[1][1], p[1][2], ...p[2], ...p[3], ...p[4], ...p[5]]; }
  pose(p, seconds = 0.6) { this.goal = this.flat(typeof p === 'string' ? POSES[p] || POSES.rest : p); this.from = this.now.slice(); this.t = 0; this.T = seconds; if (!(seconds > 0)) { this.now = this.goal.slice(); this.t = this.T = 1; this.apply(this.now); } }
  apply(a) {
    const B = this.bones, set = (n, x, y = 0, z = 0) => B[n].quaternion.copy(this.rest[n]).multiply(this._q ??= Q()).multiply(this._p.setFromEuler(E.set(x * R, y * R, z * R, 'YXZ'))); this._p ??= Q(); this._q ??= Q();
    set('wrist', a[0], a[1], a[2]); set('f1_1', a[3], a[4], a[5]); set('f1_2', a[6]); set('f1_3', a[7]); for (let f = 2, i = 8; f <= 5; f++, i += 5) { set(`f${f}_0`, a[i]); set(`f${f}_1`, a[i + 1], a[i + 2]); set(`f${f}_2`, a[i + 3]); set(`f${f}_3`, a[i + 4]); }
  }
  /** alive: how much the hand of a person who sits still moves by itself (0 for a glove) */
  update(dt, alive = 0) {
    let moving = false; if (this.t < 1) { this.t = Math.min(1, this.t + dt / this.T); const k = this.t * this.t * this.t * (10 + this.t * (6 * this.t - 15)); for (let i = 0; i < this.now.length; i++) this.now[i] = this.from[i] + (this.goal[i] - this.from[i]) * k; moving = true; }
    this.life += dt; if (alive) { const a = this._a ??= this.now.slice(); for (let i = 0; i < a.length; i++) a[i] = this.now[i] + alive * 0.35 * Math.sin(this.life * (0.55 + (i * 0.37) % 0.4) + i * 2.1) * Math.sin(this.life * 0.23 + i); this.apply(a); } else if (moving) this.apply(this.now);
  }
}

const TONES = { fair: [0.58, 0.365, 0.265] };
/**
 * A hand of the client. settings: { tone: [r, g, b] linear, age 0..1, size 1 = 17 cm, build: { old, man, full, ... }, thin, dry, freckles, red, nail: {...} }.
 * `object` sits at the wrist: +Z to the fingers, +Y the back of the hand.
 */
export async function createHand({ renderer, scene, parent = scene, side = 'L', settings = {}, map = HAND.map, light = HAND.light, onProgress }) {
  const file = await loadHandFile(FILE, v => onProgress?.(v / 2)), s = { tone: TONES.fair, age: 0.15, size: 1, build: {}, thin: 0.3, dry: 0.2, freckles: 0, red: 1, ...settings }, hand = new Hand({ renderer, scene, parent, side, s, file, map, light }); hand.object.visible = false; await hand.maps.bake?.(v => onProgress?.(0.5 + v / 2)); hand.object.visible = true; return hand;
}
export class Hand {
  constructor({ renderer, scene, parent, side, s, file, map, light, share }) {
    this.renderer = renderer; this.scene = scene; this.side = side; this.settings = s; const shape = this.shape = share?.shape || shapeHand(file, { ...s.build, old: Math.max(s.build?.old || 0, Math.max(0, s.age - 0.32) * 1.5) });
    this.object = new THREE.Group(); this.object.name = 'hand_' + side; this.object.scale.set(side === 'L' ? s.size : -s.size, s.size, s.size); parent.add(this.object); this.rig = new HandRig(shape);
    this.mesh = new THREE.SkinnedMesh(shape.geometry, new THREE.MeshStandardMaterial()); this.mesh.name = 'skin_' + side; this.object.add(this.rig.bones.arm, this.mesh); this.object.updateMatrixWorld(true); this.mesh.bind(this.rig.skeleton, new THREE.Matrix4());
    this.maps = share?.maps || bakeSkin(renderer, shape.rest, shape.info, { age: s.age, dry: s.dry, thin: s.thin, man: s.build?.man || 0, freckles: s.freckles, size: map }); this.skin = new HandSkin({ renderer, scene, mesh: this.mesh, maps: this.maps, wide: shape.info.wide, size: light }); this.tone(s);
    this.nails = [1, 2, 3, 4, 5].map(f => new Nail({ hand: this, f, frame: shape.nails[f], bone: this.rig.bones[`f${f}_3`], inverse: this.rig.inverse[shape.info.bones.indexOf(`f${f}_3`)], s }));
    this.caps = this.capsules(); this.alive = 1; const t = s.tone, dk = this.dark; this.down = s.down === false ? null : makeDown(this, { seed: (s.seed || 0) + (side === 'L' ? 1 : 50), count: s.build?.man ? 1500 : 800, thick: s.build?.man ? 0.000034 : 0.000020, colour: new THREE.Color(0.55 * (1 - dk) + 0.04, 0.42 * (1 - dk) + 0.03, 0.30 * (1 - dk) + 0.025) });
  }
  tone(s) { const U = this.skin.U, l = s.tone[0] * 0.3 + s.tone[1] * 0.6 + s.tone[2] * 0.1, dark = THREE.MathUtils.smoothstep(0.30 - l, 0, 0.22); U.uTone.value.setRGB(...s.tone); U.uMix.value.set((s.red ?? 1) * (1.22 - 0.67 * dark), 0.42 + 0.75 * dark, 0.75 * (1 - 0.55 * dark), 1 - dark); U.uSpec.value = 1.05 + 0.12 * dark; this.dark = dark; }
  /** Simple round shapes for shade and contact: [bone, bone or null, radius] */
  capsules() {
    const J = this.shape.joints, out = [], r = f => [0, 0.0088, 0.0078, 0.0078, 0.0074, 0.0063][f]; const add = (bone, a, b, rad) => out.push({ bone: this.rig.bones[bone], a: a.clone().applyMatrix4(this.rig.inverse[this.shape.info.bones.indexOf(bone)]), b: b.clone().applyMatrix4(this.rig.inverse[this.shape.info.bones.indexOf(bone)]), r: rad, A: V(), B: V() });
    for (let f = 1; f <= 5; f++) { for (let i = 1; i <= 3; i++) { const a = J[`${f}${i}`], b = J[`${f}${i + 1}`], e = i === 3 ? b.clone().lerp(a, 0.28) : b; if (i === 1 && f > 1) add(`f${f}_1`, a.clone().lerp(b, 0.25), e, r(f) * 1.12); else add(`f${f}_${i}`, a, e, r(f) * (f === 1 && i === 1 ? 1.35 : 1.06 - 0.06 * i)); } if (f > 1) add('wrist', J[`${f}1`].clone().multiplyScalar(0.25), J[`${f}1`], 0.0115); } add('arm', new THREE.Vector3(0, 0, 0), J.e.clone().multiplyScalar(0.4), 0.024); return out;
  }
  /** ground(x, z) → height of what the hand lies on (world). Every finger bends until it touches; `free` is a finger that is held up. */
  setPose(p, seconds, { ground = this.ground, free = 0, rest = false } = {}) {
    this.ground = ground; let q = typeof p === 'string' ? POSES[p] || POSES.rest : p; if (!ground) { this.rig.pose(q, seconds); return; } q = structuredClone(q); const r = this.rig, keep = r.now.slice(), w = V(), S = this.object.getWorldScale(V()).y;
    // first the palm: the hand is lifted or lowered until it lies on what is under it
    if (rest) { r.apply(r.flat(q)); this.object.updateMatrixWorld(true); let m = 9; for (const c of this.caps) if (c.bone.name === 'wrist' || c.bone.name === 'arm') for (const t of [0, 0.5, 1]) { w.copy(c.a).lerp(c.b, t).applyMatrix4(c.bone.matrixWorld); m = Math.min(m, w.y - c.r * S * 0.94 - ground(w.x, w.z)); } this.object.position.y -= m; this.object.updateMatrixWorld(true); }
    const low = f => { r.apply(r.flat(q)); this.object.updateMatrixWorld(true); let m = 9; for (const c of this.caps) if (c.bone.name[0] === 'f' && +c.bone.name[1] === f && c.bone.name !== 'f1_1') for (const t of [0.35, 0.7, 1]) { w.copy(c.a).lerp(c.b, t).applyMatrix4(c.bone.matrixWorld); m = Math.min(m, w.y - c.r * S - ground(w.x, w.z)); }
      // a long nail reaches the cloth before the fingertip does: then the finger lies higher
      const N = this.nails?.[f - 1]; if (N) for (const u of [-0.8, -0.4, 0, 0.4, 0.8]) { N.at(u * N.W, N.yf + N.reach(u), -0.5, w).applyMatrix4(N.node.matrixWorld); m = Math.min(m, w.y - ground(w.x, w.z) - 0.0018); } return m + 0.0012; };
    for (let f = 1; f <= 5; f++) { if (f === free) continue; const get = () => (f === 1 ? q[1][0][1] : q[f][1]), sg = f === 1 ? -1 : 1, put = v => { if (f === 1) q[1][0][1] = v; else q[f][1] = v; }, v0 = get(); let lo = v0 - 34, hi = v0 + 34; for (let i = 0; i < 11; i++) { const m = (lo + hi) / 2; put(m); if (low(f) * sg > 0) lo = m; else hi = m; } }
    r.apply(keep); this.object.updateMatrixWorld(true); r.pose(q, seconds);
  }
  /** Another surface that should be shaded by the hand (cushion, towel). Returns the uniforms to share. */
  get shade() { return this.skin.U; }
  update(dt) { this.rig.update(dt, this.alive); for (const n of this.nails) n.update(dt); }
  /** Call after matrices are up to date, before drawing: places the shade shapes and spreads the light in the skin. */
  prepare(camera, others = []) {
    const U = this.skin.U, vi = camera.matrixWorldInverse, S = this.object.getWorldScale(this._s ??= V()).y; let k = 0; for (const h of [this, ...others]) for (const c of h.caps) { if (k >= CAPS) break; c.A.copy(c.a).applyMatrix4(c.bone.matrixWorld).applyMatrix4(vi); c.B.copy(c.b).applyMatrix4(c.bone.matrixWorld).applyMatrix4(vi); U.uCapA.value[k].set(c.A.x, c.A.y, c.A.z, c.r * S); U.uCapB.value[k].copy(c.B); k++; } U.uCaps.value = k;
    const n = (this._n ??= V()).copy(this.floorNormal || (this._up ??= new THREE.Vector3(0, 1, 0))).transformDirection(vi), p = (this._f ??= V()).copy(this.floorPoint || (this._low ??= new THREE.Vector3(0, -9, 0))).applyMatrix4(vi); U.uFloor.value.set(n.x, n.y, n.z, -n.dot(p)); this.skin.update(camera);
  }
  dispose() { this.skin.dispose(); this.maps.dispose(); this.shape.geometry.dispose(); this.shape.rest.dispose(); this.rig.skeleton.dispose(); for (const n of this.nails) n.dispose(); this.down?.geometry.dispose(); this.down?.material.dispose(); this.object.removeFromParent(); }
}
