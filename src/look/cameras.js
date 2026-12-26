import * as THREE from 'three';
import { clamp, damp, minJerk, noise1, smooth } from './util.js';
import { HEAD } from './room.js';
import { overShoulder } from './shoulder.js';

/*
 * The camera lives on a sphere around a point of interest: azimuth (0 = in front of her, + = her left),
 * elevation and distance. It travels along that sphere, so a move can never cut through the head.
 * Every stop: az, el (degrees), dist (m), look = offset of the point of interest from the head centre, fov,
 * `mirror` has no fixed place: over her shoulder into the mirror, worked out from her hair (shoulder.js). For the reveal.
 * aim = turn of the lens away from that point (degrees right, up), used behind her to get the mirror in frame.
 */
export const STOPS = {
  consult: { az: 27, el: 5, dist: 1.12, look: [0, -0.075, 0], fov: 32 },
  front: { az: 0, el: 3, dist: 0.88, look: [0, -0.035, 0], fov: 30 },
  left: { az: 88, el: 4, dist: 0.88, look: [0, -0.045, -0.01], fov: 30 },
  right: { az: -88, el: 4, dist: 0.88, look: [0, -0.045, -0.01], fov: 30 },
  back: { az: 165, el: 9, dist: 1.2, look: [0, -0.02, 0], fov: 25, aim: [-5.2, 3.0] },
  top: { az: 180, el: 66, dist: 0.82, look: [0, 0.03, 0], fov: 32 },
  wash: { az: 142, el: 42, dist: 0.80, look: [0, 0.01, 0], fov: 32 },
  close: { az: 22, el: 2, dist: 0.46, look: [0.004, -0.012, 0.03], fov: 27 },
  reveal: { az: 16, el: 3, dist: 1.05, look: [0, -0.06, 0], fov: 30 }
};
const LIMIT = { min: 0.35, max: 1.2, elMin: -32, elMax: 82 };
const widen = aspect => clamp(1.45 / aspect, 1, 1.75);
const D = Math.PI / 180, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export class CameraRig {
  constructor(camera, { bounds, mirrorZ = 1.25, headCentre }) {
    this.camera = camera; this.bounds = bounds; this.mirrorZ = mirrorZ; this.head = headCentre;       // head(): live head centre
    this.s = { az: 27 * D, el: 5 * D, dist: 1.12, fov: 32, look: new THREE.Vector3(0, -0.075, 0), ax: 0, ay: 0 };       // where we are
    this.goal = { ...this.s, look: this.s.look.clone() }; this.move = null; this.tau = 0.07; this.free = 0; this.floor = 0; this.floorGoal = 0; this.floorAt = new THREE.Vector3();
    this.chair = 0; this.drift = 0; this.t = 0; this.aspect = 1.6; this.anchor = HEAD.clone(); this.stop = 'consult'; this.far = LIMIT.max; this.hair = () => ({ cells: [], top: 1.42, low: 1.05 }); this.push = null;
    this.solid = []; this.over = [];                                             // boxes the camera stays out of, on her side of them; and { box, y }: how high it looks over them at the floor
  }
  /** The two pictures of the reveal: `back` and `room` as in overShoulder(), written the way the rig keeps a place. */
  shoulder(shape, o) {
    const p = overShoulder(shape, this.mirrorZ, this.aspect, widen(this.aspect), o), look = p.pos.clone().addScaledVector(p.dir, 0.8).sub(this.anchor);
    return { az: Math.atan2(-p.dir.x, -p.dir.z), el: Math.asin(-p.dir.y), dist: 0.8, fov: p.fov, ax: 0, ay: 0, look };
  }
  /** In over her shoulder, and then, slowly, a little closer. Nobody has to wait for that last part. */
  toMirror(seconds) {
    this.stop = 'mirror'; this.floorGoal = 0; const near = {}, wide = { back: 0.72, room: 1.22 }, slow = seconds > 0.5; this.shape = this.hair(); const to = this.shoulder(this.shape, slow ? wide : near); this.aimAz = to.az; this.go(to, seconds); this.push = slow ? { T: 6 } : null; this.fitted = this.aspect;
  }
  setStop(name, seconds = 0.9) {
    this.push = null; if (name === 'mirror') return this.toMirror(seconds);
    const k = STOPS[name]; if (!k) { console.warn('look: unknown camera stop ' + name); return; }
    this.stop = name; this.far = LIMIT.max; const to = { az: k.az * D + this.chair, el: k.el * D, dist: k.dist, fov: k.fov, ax: k.aim?.[0] || 0, ay: k.aim?.[1] || 0, look: new THREE.Vector3(...k.look).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.chair) };
    // high hair, an afro or a bun: a step back, so that it stays below the bar at the top
    if (name === 'reveal' && seconds > 0) { const high = clamp(this.hair().top - 1.40, 0, 0.12); to.dist += high * 2.2; to.look.y += high * 0.55; }
    this.floorGoal = 0; this.aimAz = to.az; this.go(to, seconds);
  }
  go(to, seconds) {
    this.far = Math.max(this.far, to.dist);                                      // long hair is framed from further away; zooming keeps that distance within reach
    to.az = this.s.az + wrap(to.az - this.s.az);
    if (!(seconds > 0)) { Object.assign(this.s, to, { look: to.look.clone() }); Object.assign(this.goal, to, { look: to.look.clone() }); this.move = null; this.floor = this.floorGoal; return; }
    // a long way round needs a little time, or it turns into a jump
    this.move = { from: { ...this.s, look: this.s.look.clone() }, to, t: 0, T: Math.max(seconds, Math.abs(to.az - this.s.az) * 0.26) };
  }
  /** Radians, as the pointer moved. Direct, with just enough smoothing to hide the steps of a mouse. */
  orbit(dx, dy) {
    if (this.stop === 'mirror') return this.lean(dx, dy);
    this.take(); const g = this.goal; g.az = wrap(g.az - dx); this.s.az = g.az + wrap(this.s.az - g.az); g.el = clamp(g.el + dy, LIMIT.elMin * D, LIMIT.elMax * D);
  }
  /** During the reveal a drag only leans the view a little: her face stays in the mirror. */
  lean(dx, dy) { this.leanX = clamp((this.leanX || 0) - dx * 0.05, -0.010, 0.010); this.leanY = clamp((this.leanY || 0) + dy * 0.05, -0.007, 0.007); }
  zoom(d) { if (this.stop === 'mirror') return; this.take(); this.goal.dist = clamp(this.goal.dist * Math.exp(clamp(d, -1, 1)), LIMIT.min, this.far); }
  take() { if (this.move) { Object.assign(this.goal, this.s, { look: this.s.look.clone() }); this.move = null; } }
  focusOn(p, seconds = 0.7) {
    if (p.y < 0.45) { this.floorAt.copy(p); this.floorGoal = 1; return; }
    this.floorGoal = 0; const o = p.clone().sub(this.anchor), l = o.length(), max = 0.16; if (l > max) o.multiplyScalar(max / l);
    this.go({ ...this.goal, look: o }, seconds);
  }
  /** Somebody wants to work: the rest of the way in a moment. */
  hurry(sec = 0.2) { const m = this.move; if (m && m.T - m.t > sec) { m.from = { ...this.s, look: this.s.look.clone() }; m.t = 0; m.T = sec; } this.push = null; }
  get moving() { return !!this.move || Math.abs(this.floor - this.floorGoal) > 0.002; }

  update(dt, { hold = false, reveal = false } = {}) {
    const s = this.s, g = this.goal; this.t += dt;
    if (hold && this.stop !== 'mirror') this.take();                            // a tool on the hair stops the camera where it is, for good: it does not go on by itself when the tool lets go
    if (this.move) {
      this.move.t += dt;
      const { from, to, T } = this.move, k = minJerk(this.move.t / T);
      s.az = from.az + (to.az - from.az) * k; s.el = from.el + (to.el - from.el) * k; s.fov = from.fov + (to.fov - from.fov) * k; s.ax = from.ax + (to.ax - from.ax) * k; s.ay = from.ay + (to.ay - from.ay) * k; s.look.copy(from.look).lerp(to.look, k);
      // long way round the head: swing out a little instead of skimming past her ear
      const sweep = Math.abs(to.az - from.az); s.dist = from.dist + (to.dist - from.dist) * k + Math.sin(Math.PI * clamp(this.move.t / T)) * 0.10 * clamp((sweep - 0.9) / 2);
      if (this.move.t >= T) { Object.assign(g, { ...to, look: to.look.clone() }); this.move = null; }
      // the hair has come to rest after the turn of the chair: measure it again for the last, slow part
      if (!this.move && this.push) { this.shape = this.hair(); this.go(this.shoulder(this.shape), this.push.T); this.push = null; }
    } else {
      s.az = g.az + damp(wrap(s.az - g.az), 0, this.tau, dt); s.el = damp(s.el, g.el, this.tau, dt); s.dist = damp(s.dist, g.dist, 0.10, dt); s.fov = damp(s.fov, g.fov, 0.12, dt); s.ax = damp(s.ax, g.ax, 0.12, dt); s.ay = damp(s.ay, g.ay, 0.12, dt); s.look.lerp(g.look, 1 - Math.exp(-dt / 0.12));
    }
    if (this.stop === 'mirror' && !this.move && Math.abs(this.aspect - this.fitted) > 0.02) { this.fitted = this.aspect; this.go(this.shoulder(this.shape), 0.4); }
    // she sways a little and her hair settles: look again now and then, and make up for it slowly when it matters
    if (this.stop === 'mirror' && !this.move && !this.push && !hold && (this.since = (this.since || 0) + dt) > 2.5) { this.since = 0; this.shape = this.hair(); const to = this.shoulder(this.shape); if (to.look.distanceTo(s.look) > 0.012) this.go(to, 3); }
    if (this.stop !== 'mirror') this.leanX = this.leanY = 0; this.lx = damp(this.lx || 0, this.leanX || 0, 0.25, dt); this.ly = damp(this.ly || 0, this.leanY || 0, 0.25, dt);
    if (!hold) this.floor = damp(this.floor, this.floorGoal, 0.28, dt);
    // the reveal breathes very slowly; everything else stands still unless the player moves it
    this.drift = damp(this.drift, reveal && !hold && !this.move ? 1 : 0, 1.4, dt);
    this.place(this.camera, s, this.aspect, this.drift);
  }

  place(camera, s, aspect, drift = 0) {
    const own = camera === this.camera, calm = this.stop === 'mirror' ? 0.3 : 1, az = s.az + drift * calm * 0.10 * noise1(this.t * 0.07, 5) + (own ? this.lx || 0 : 0), el = s.el + drift * calm * 0.03 * noise1(this.t * 0.06, 8) + (own ? this.ly || 0 : 0);
    const dir = this._d ??= new THREE.Vector3(), at = this._a ??= new THREE.Vector3(), pos = this._p ??= new THREE.Vector3(), b = this.bounds;
    dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); at.copy(this.anchor).add(s.look);
    // keep the framing in narrow windows
    const fov = 2 * Math.atan(Math.tan(s.fov * D / 2) * widen(aspect)) / D;
    let d = s.dist;
    // stay in front of the glass and inside the walls: shorten the ray, then tilt up if that would be too close
    const zMax = this.mirrorZ - 0.13; const cut = (o, r, lo, hi) => { if (r > 1e-5) d = Math.min(d, (hi - o) / r); else if (r < -1e-5) d = Math.min(d, (lo - o) / r); };
    cut(at.x, dir.x, b.min.x + 0.12, b.max.x - 0.12); cut(at.y, dir.y, 0.3, b.max.y - 0.12); cut(at.z, dir.z, b.min.z + 0.12, zMax);
    pos.copy(at).addScaledVector(dir, d);
    // never into the head: an ellipsoid with room for hair
    const h = this.anchor, ex = (pos.x - h.x) / 0.27, ey = (pos.y - h.y) / 0.31, ez = (pos.z - h.z) / 0.29, l = Math.sqrt(ex * ex + ey * ey + ez * ez);
    if (l < 1) pos.set(h.x + (pos.x - h.x) / l, h.y + (pos.y - h.y) / l, h.z + (pos.z - h.z) / l);
    pos.z = Math.min(pos.z, zMax);
    // low and to the front stand the corners of the station: stay on her side of them
    const low = (1 - smooth(0.93, 1.06, pos.y)) * smooth(0.15, 0.45, pos.z), reach = 1.09 + (1 - low) * 0.4, away = pos.distanceTo(h); if (away > reach) pos.sub(h).multiplyScalar(reach / away).add(h);
    // things that are in use, such as the trolley: come closer to her before the camera ends up between its bars
    for (const box of this.solid) { const q = box.distanceToPoint(pos); if (q < 0.45) { const l = pos.distanceTo(at), to = 1.04 + (l - 1.04) * smooth(0, 0.45, q); if (l > to) pos.sub(at).multiplyScalar(to / l).add(at); } }
    // looking down at the floor, for sweeping: look over the trolley and the station from above
    if (at.y < 0.7) for (const { box, y } of this.over) if (pos.y < y) { const c = box.min, e = box.max, side = Math.hypot(Math.max(c.x - pos.x, 0, pos.x - e.x), Math.max(c.z - pos.z, 0, pos.z - e.z)); pos.y += (y - pos.y) * (1 - smooth(0.08, 0.45, side)) * (1 - smooth(0.4, 0.7, at.y)); }
    if (this.floor > 0.0005 && camera === this.camera) {
      const f = this.floor, k = f * f * (3 - 2 * f), F = this._f ??= new THREE.Vector3(), T = this._t ??= new THREE.Vector3(); T.copy(this.floorAt); T.y = Math.max(0, T.y);
      F.set(Math.sin(az), 0, Math.cos(az)); if (F.z > 0.55) { F.z = 0.55; F.normalize(); } F.multiplyScalar(1.15); F.y = 1.42; F.add(T); F.x = clamp(F.x, b.min.x + 0.15, b.max.x - 0.15); F.z = clamp(F.z, b.min.z + 0.15, zMax);
      // over the shoulder and round her, not through her
      pos.lerp(F, k); const rx = pos.x, rz = pos.z, rr = Math.hypot(rx, rz), need = 0.5 * Math.sin(Math.PI * k); if (rr < need) { pos.x *= need / Math.max(rr, 1e-3); pos.z *= need / Math.max(rr, 1e-3); }
      at.lerp(T, k);
    }
    camera.position.copy(pos); camera.up.set(0, 1, 0);
    if (Math.abs(dir.y) > 0.995) camera.up.set(-Math.sin(az), 0, -Math.cos(az));
    camera.lookAt(at);
    // frame head and mirror side by side; fades once the player turns away or comes close
    const am = (1 - smooth(0.35, 1.1, Math.abs(wrap(s.az - (this.aimAz ?? s.az))))) * smooth(0.5, 1.0, s.dist) * (1 - (camera === this.camera ? this.floor : 0)) * clamp(aspect / 1.45, 0.25, 1);
    if (Math.abs(s.ax) + Math.abs(s.ay) > 0.01 && am > 0.001) { camera.rotateOnWorldAxis(this._up ??= new THREE.Vector3(0, 1, 0), -s.ax * am * D); camera.rotateX(s.ay * am * D); }
    if (camera.fov !== fov || camera.aspect !== aspect) { camera.fov = fov; camera.aspect = aspect; camera.updateProjectionMatrix(); } camera.updateMatrixWorld();
  }
}
