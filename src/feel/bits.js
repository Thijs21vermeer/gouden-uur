// Small loose things in one draw call: file dust, crumbs, drops, a pearl that jumps away. They fly, land on her and lie there until they are wiped off.
//   const b = new Bits({ geometry, material, surface, max: 400 });  group.add(b.mesh)
//   b.burst({ at, dir, n, speed, spread, size, life })   b.step(dt)   b.wipe(point, radius)   b.save() / b.load(d)
import * as THREE from 'three';
export class Bits {
  constructor({ geometry = new THREE.IcosahedronGeometry(1, 1), material = new THREE.MeshStandardMaterial({ color: '#f3ead9', roughness: 0.8 }), max = 400, surface = null, gravity = new THREE.Vector3(0, -9.8, 0), drag = 1.6, bounce = 0.12, stick = 0.7 } = {}) {
    Object.assign(this, { max, surface, gravity, drag, bounce, stick }); this.mesh = new THREE.InstancedMesh(geometry, material, max); this.mesh.name = 'feel_bits'; this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.count = 0; this.a = []; this.dirty = false; this.m = new THREE.Matrix4(); this.s = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler();
  }
  burst({ at, dir = new THREE.Vector3(0, 0, 1), n = 12, speed = 0.4, spread = 0.5, size = 0.0002, life = 0, flat = 1 }) { for (let i = 0; i < n; i++) { if (this.a.length >= this.max) this.a.shift(); const v = dir.clone().normalize().add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(2 * spread)).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.9)); this.a.push({ p: at.clone(), v, s: size * (0.55 + Math.random() * 0.9), f: flat, r: [Math.random() * 6, Math.random() * 6, Math.random() * 6], w: 4 + Math.random() * 14, rest: false, t: 0, life }); } this.dirty = true; }
  get lying() { return this.a.filter(b => b.rest).length; }
  step(dt) {
    dt = Math.min(dt, 0.04); let busy = false; for (const b of this.a) { b.t += dt; if (b.rest) continue; busy = true; b.v.addScaledVector(this.gravity, dt).multiplyScalar(Math.exp(-this.drag * dt)); b.p.addScaledVector(b.v, dt); b.r[0] += b.w * dt; b.r[1] += b.w * 0.7 * dt; const S = this.surface?.(b.p, 0.02); if (S && S.d < b.s * 0.7) { b.p.addScaledVector(S.normal, b.s * 0.7 - S.d); const into = b.v.dot(S.normal); if (into < 0) b.v.addScaledVector(S.normal, -into * (1 + this.bounce)); const slope = this.gravity.clone().normalize().dot(S.normal); if (b.v.length() < 0.09 && -slope > 0.35 * (1 - this.stick)) { b.rest = true; b.v.set(0, 0, 0); } else b.v.multiplyScalar(1 - this.stick * 0.35); } if (b.t > 4 && !S) b.gone = true; } const k = this.a.length; this.a = this.a.filter(b => !b.gone && !(b.life && b.t > b.life)); if (busy || this.dirty || k !== this.a.length) this.draw(); this.dirty = false;
  }
  draw() { this.a.forEach((b, i) => { const f = b.life ? Math.min(1, (b.life - b.t) / 0.4) : 1; this.m.compose(b.p, this.q.setFromEuler(this.e.set(...b.r)), this.s.set(b.s * f, b.s * f * b.f, b.s * f)); this.mesh.setMatrixAt(i, this.m); }); this.mesh.count = this.a.length; this.mesh.instanceMatrix.needsUpdate = true; }
  wipe(p, r) { const n = this.a.length; this.a = this.a.filter(b => b.p.distanceToSquared(p) > r * r); if (n !== this.a.length) this.dirty = true; return n - this.a.length; }
  clear() { this.a = []; this.dirty = true; }
  save() { return Float32Array.from(this.a.flatMap(b => [b.p.x, b.p.y, b.p.z, b.s, b.f, ...b.r])); }
  load(d) { this.a = []; for (let i = 0; i < d.length; i += 8) this.a.push({ p: new THREE.Vector3(d[i], d[i + 1], d[i + 2]), v: new THREE.Vector3(), s: d[i + 3], f: d[i + 4], r: [d[i + 5], d[i + 6], d[i + 7]], w: 0, rest: true, t: 0, life: 0 }); this.dirty = true; this.draw(); }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.dispose(); }
}
