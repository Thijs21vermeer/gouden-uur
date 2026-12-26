// The camera for work on her face and hands. It stands in the frame of the station and not of the room: az 0, el 0 looks
// straight at her face, whether she sits or lies back, and up in the picture is up on her face. From 1.1 m down to 4 cm.
// It takes the place of CameraRig (cameras.js) while it is on; any call of rig.setStop gives the picture back to that one.
// It only moves because the player does something: go() follows a click, orbit() and zoom() a drag. In between it keeps its place to her: when she moves, it moves along, so that what is worked on stays where it is in the picture.
//   view = { at: point (world) or () => point, az, el (degrees), dist (metres), fov, roll }
import * as THREE from 'three';
import { clamp, damp, minJerk } from './util.js';
const D = Math.PI / 180, V = () => new THREE.Vector3(), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export class CloseCam {
  /** near(p): distance from a point to her skin, or null; keeps the lens out of her. */
  constructor(rig, camera, { frame, near = () => null }) {
    this.rig = rig; this.cam = camera; this.frame = frame; this.near = near; this.on = false; this.s = { at: V(), az: 0, el: 0, dist: 0.6, fov: 26 }; this.g = { ...this.s, at: V() }; this.limit = { min: 0.04, max: 1.15, az: 100, el: [-55, 75] }; this.move = null; this.d = V(); this.p = V(); this.u = V(); this.q = new THREE.Quaternion(); this.push = 0;
    const R = this.R = { update: rig.update.bind(rig), orbit: rig.orbit.bind(rig), zoom: rig.zoom.bind(rig), setStop: rig.setStop.bind(rig), place: rig.place.bind(rig) };
    rig.update = (dt, o) => (this.on ? this.update(dt, o) : R.update(dt, o)); rig.orbit = (x, y) => (this.on ? this.orbit(x, y) : R.orbit(x, y)); rig.zoom = d => (this.on ? this.zoom(d) : R.zoom(d)); rig.setStop = (...a) => { this.off(); return R.setStop(...a); };
    // a photo asks the rig where to stand: at a station that is where the player stands
    rig.place = (c, s, aspect, drift) => (this.on && c !== camera && !s.own ? this.place(c, this.s, aspect) : R.place(c, s, aspect, drift));
  }
  off() { if (!this.on) return; this.on = false; this.cam.near = 0.03; this.cam.updateProjectionMatrix(); this.cam.up.set(0, 1, 0); }
  point(at) { return typeof at === 'function' ? at() : at; }
  go(v, seconds = 0.9) {
    const p = this.point(v.at) || this.s.at, to = { live: typeof v.at === 'function' ? v.at : null, at: p.clone(), az: (v.az ?? 0) * D, el: (v.el ?? 0) * D, dist: v.dist ?? 0.5, fov: v.fov ?? 26 };
    if (!this.on) { // from where the ordinary camera stands now
      this.on = true; this.rig.move = null; this.rig.stop = 'close'; this.rig.floor = this.rig.floorGoal = 0; const f = this.frame(this.q.identity()).clone().invert(), eye = this.cam.position, look = this.cam.getWorldDirection(V()), l = clamp(p.clone().sub(eye).dot(look), 0.2, 1.4), at = eye.clone().addScaledVector(look, l), d = look.negate().applyQuaternion(f); Object.assign(this.s, { at, az: Math.atan2(d.x, d.z), el: Math.asin(clamp(d.y, -1, 1)), dist: l, fov: this.cam.fov });
    }
    to.az = this.s.az + wrap(to.az - this.s.az); if (!(seconds > 0)) { Object.assign(this.s, to, { at: to.at.clone() }); this.settle(to); return; } this.move = { from: { ...this.s, at: this.s.at.clone() }, to, t: 0, T: Math.max(seconds, Math.abs(to.az - this.s.az) * 0.3) };
  }
  settle(to) { this.g = { ...to, at: to.at.clone(), last: null }; this.move = null; }
  /** On its way: after a click, or gliding out after a drag. */
  get moving() { const s = this.s, g = this.g; return !!this.move || (this.on && (Math.abs(s.az - g.az) + Math.abs(s.el - g.el) > 0.003 || Math.abs(s.dist / g.dist - 1) > 0.004 || Math.abs(s.fov - g.fov) > 0.05 || s.at.distanceTo(g.at) > g.dist * 0.002)); }
  take() { if (this.move) { const b = this.move.to, at = b.at; this.settle({ ...this.s, live: b.live, soft: 0.3 }); this.g.at.copy(at); } }
  /** Somebody wants to work: the rest of the way in a moment. */
  hurry(sec = 0.2) { const m = this.move; this.g.soft = 0; if (m && m.T - m.t > sec) { m.from = { ...this.s, at: this.s.at.clone() }; m.t = 0; m.T = sec; } }
  /** The work begins: from here on nothing of the way is left. */
  halt() { const s = this.s; this.settle({ ...this.g, az: s.az, el: s.el, dist: s.dist, fov: s.fov, at: s.at, live: (this.move?.to || this.g).live }); }
  orbit(dx, dy) { this.take(); const slow = clamp(this.g.dist / 0.5, 0.25, 1); this.g.az = clamp(this.g.az - dx * slow, -this.limit.az * D, this.limit.az * D); this.g.el = clamp(this.g.el + dy * slow, this.limit.el[0] * D, this.limit.el[1] * D); }
  zoom(d) { this.take(); this.g.dist = clamp(this.g.dist * Math.exp(clamp(d, -1, 1)), this.limit.min, this.limit.max); }
  /**
   * While somebody presses on a spot it stays exactly where it is in the picture, under the finger: whatever her head does, and also while the camera comes nearer.
   * f: () => world point; key: which spot it is; null lets go.
   */
  lock(f, key = f) {
    const P = this.pin; if (P && (!f || P.key !== key)) { const m = this.move; if (m) { m.from.at.add(P.shift); m.to.at.add(P.shift); } this.pin = null; } if (!f || !this.on) return; if (this.pin) { this.pin.f = f; return; } const p = f(); if (!p) return;
    const n = p.clone().project(this.cam); this.pin = { f, key, x: n.x, y: n.y, shift: V() };
  }
  /** The camera sideways until the spot is back at its place in the picture. */
  hold(s, aspect) {
    const P = this.pin, p = P.f(), c = this.cam, M = c.matrixWorld; if (!p) return; const r = V().setFromMatrixColumn(M, 0), u = V().setFromMatrixColumn(M, 1), v = p.clone().sub(c.position), z = -v.dot(V().setFromMatrixColumn(M, 2)), h = z * Math.tan(c.fov * D / 2);
    P.shift.copy(r).multiplyScalar(v.dot(r) - P.x * h * aspect).addScaledVector(u, v.dot(u) - P.y * h); s.at.add(P.shift); if (!this.move) this.g.at.add(P.shift); this.place(c, s, aspect);
  }
  update(dt) {
    const s = this.s, m = this.move, pin = this.pin;
    if (m) { m.t += dt; const k = minJerk(m.t / m.T), a = m.from, b = m.to; if (b.live && !pin) { const p = b.live(); if (p) b.at.lerp(p, 1 - Math.exp(-dt / 0.25)); } s.at.lerpVectors(a.at, b.at, k); for (const n of ['az', 'el', 'fov']) s[n] = a[n] + (b[n] - a[n]) * k; s.dist = Math.exp(Math.log(a.dist) + (Math.log(b.dist) - Math.log(a.dist)) * k); if (m.t >= m.T) this.settle(b); }
    else { const g = this.g, p = g.live?.(); if (p) { if (g.last && !pin) { const d = this.u.copy(p).sub(g.last); g.at.add(d); s.at.add(d); } (g.last ||= V()).copy(p); } s.at.lerp(g.at, 1 - Math.exp(-dt / (g.soft || 0.10))); s.az = damp(s.az, g.az, 0.07, dt); s.el = damp(s.el, g.el, 0.07, dt); s.dist = damp(s.dist, g.dist, 0.10, dt); s.fov = damp(s.fov, g.fov, 0.12, dt); }
    this.place(this.cam, s, this.rig.aspect); if (pin) this.hold(s, this.rig.aspect);
  }
  place(cam, s, aspect) {
    const q = this.frame(this.q), wide = clamp(1.45 / aspect, 1, 1.75), fov = 2 * Math.atan(Math.tan(s.fov * D / 2) * wide) / D, d = this.d.set(Math.sin(s.az) * Math.cos(s.el), Math.sin(s.el), Math.cos(s.az) * Math.cos(s.el)).applyQuaternion(q); let l = s.dist;
    // inside the room and in front of the glass
    const b = this.rig.bounds, zMax = this.rig.mirrorZ - 0.12, cut = (o, r, lo, hi) => { if (r > 1e-5) l = Math.min(l, (hi - o) / r); else if (r < -1e-5) l = Math.min(l, (lo - o) / r); }; cut(s.at.x, d.x, b.min.x + 0.1, b.max.x - 0.1); cut(s.at.y, d.y, 0.2, b.max.y - 0.1); cut(s.at.z, d.z, b.min.z + 0.1, zMax); this.p.copy(s.at).addScaledVector(d, l);
    // never into her nose, however low the player goes
    const n = this.near(this.p), room = Math.min(0.028, s.dist * 0.6); if (n != null && n < room) this.p.addScaledVector(d, room - n);
    cam.position.copy(this.p); cam.up.copy(this.u.set(0, 1, 0).applyQuaternion(q)); cam.lookAt(this.p.sub(d)); const near = clamp(l * 0.22, 0.004, 0.03); if (Math.abs(cam.near - near) > near * 0.1 || Math.abs(cam.fov - fov) > 1e-4 || cam.aspect !== aspect) { cam.near = near; cam.fov = fov; cam.aspect = aspect; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
  }
}
