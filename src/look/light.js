import * as THREE from 'three';
import { HEAD } from './room.js';
import { smooth, clamp } from './util.js';

/*
 * Two ways to light her. `day`: the salon as it is, daylight from her left. `reveal`: for the big moment, the photo and the
 * card at the end: a large soft lamp in front of her and above her eyes (light on both cheeks, a soft shadow under nose and
 * chin), a warmer light from her right, the window still shining along her hair from behind. Going from one to the other
 * takes a moment, like lamps being turned up. The room itself does not change, its light is baked.
 */
const AIM = new THREE.Vector3(0, 1.08, 0), V = (...a) => new THREE.Vector3(...a);
const MOODS = {
  reveal: { key: V(0.10, 0.52, 0.85), colour: [1.0, 0.85, 0.69], power: 2.55, soft: 19, rim: 3.6, fill: V(-0.80, 0.20, 0.70), fillColour: [1.0, 0.80, 0.62], fillPower: 0.85, env: 1.15, panel: [0.44, 0.50, 7.5] }
};

export class LightMood {
  /** `soft(degrees)`: turns the size of a lamp into a shadow radius. */
  constructor(lights, scene, soft) {
    this.L = lights; this.scene = scene; this.soft = soft; this.k = 0; this.speed = 1; this.goal = 0; this.name = 'day'; const { key, rim, fill, panel } = lights;
    this.day = { key: lights.keyDir.clone(), colour: key.color.toArray(), power: key.intensity, soft: 13, rim: rim.intensity, fill: fill.position.clone().sub(fill.target.position).normalize(), fillColour: fill.color.toArray(), fillPower: fill.intensity, env: scene.environmentIntensity, panel: [panel.u.length(), panel.v.length(), panel.strength] };
    this.depth = key.position.distanceTo(AIM); this.a = V(); this.far = fill.position.distanceTo(fill.target.position);
  }
  get moving() { return this.k !== this.goal; }
  to(name, seconds = 1.2) { this.name = MOODS[name] ? name : 'day'; if (MOODS[name]) this.other = MOODS[name]; this.goal = MOODS[name] ? 1 : 0; this.speed = seconds > 0 ? 1 / seconds : 1e6; }
  update(dt) {
    if (!this.moving) return false; this.k += clamp(this.goal - this.k, -dt * this.speed, dt * this.speed); if (Math.abs(this.goal - this.k) < 1e-4) this.k = this.goal; this.set(smooth(0, 1, this.k)); return true;
  }
  set(k) {
    const A = this.day, B = this.other, { key, rim, fill, panel, keyDir } = this.L, n = (a, b) => a + (b - a) * k, c = (l, a, b) => l.color.setRGB(n(a[0], b[0]), n(a[1], b[1]), n(a[2], b[2])); if (!B) return;
    keyDir.copy(A.key).lerp(B.key, k).normalize(); key.position.copy(AIM).addScaledVector(keyDir, this.depth); c(key, A.colour, B.colour); key.intensity = n(A.power, B.power); key.shadow.radius = this.soft(n(A.soft, B.soft)); rim.intensity = n(A.rim, B.rim);
    fill.position.copy(this.a.copy(A.fill).lerp(B.fill, k).normalize()).multiplyScalar(this.far).add(fill.target.position); c(fill, A.fillColour, B.fillColour); fill.intensity = n(A.fillPower, B.fillPower); this.scene.environmentIntensity = n(A.env, B.env);
    // the lamp she sees in front of her, and with it the light in her eyes
    panel.centre.copy(HEAD).addScaledVector(keyDir, 1.9); panel.u.set(0, 1, 0).cross(keyDir).normalize(); panel.v.copy(keyDir).cross(panel.u).normalize(); panel.u.multiplyScalar(n(A.panel[0], B.panel[0])); panel.v.multiplyScalar(n(A.panel[1], B.panel[1])); panel.strength = n(A.panel[2], B.panel[2]);
  }
}
