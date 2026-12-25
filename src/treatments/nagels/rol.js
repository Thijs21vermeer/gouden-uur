import * as THREE from 'three';

/*
 * What comes off the nail while it is scraped: thin pale film that rolls up before the edge of the tool. It grows, stays on
 * the tool, and falls beside the finger when the nail is clean.
 */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export class Roll {
  constructor(stage, ground, tone) {
    const seg = new THREE.CapsuleGeometry(1, 2.6, 14, 36, 24), Q = seg.attributes.position;
    for (let i = 0; i < Q.count; i++) { const x = Q.getX(i), y = Q.getY(i), z = Q.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), spiral = 0.13 * Math.sin(a + y * 2.1), lump = 0.17 * Math.sin(y * 1.9 + 1) + 0.09 * Math.sin(y * 4.3 + a) + 0.05 * Math.sin(a * 3 + y * 7) + 0.03 * Math.sin(a * 7 - y * 13), k = 1 + spiral + lump, b = 0.35 * Math.sin(y * 0.9); Q.setXYZ(i, Math.cos(a) * r * k + b, y * (1 + 0.05 * Math.sin(a * 3)), Math.sin(a) * r * k); }
    seg.rotateZ(Math.PI / 2); seg.computeVertexNormals(); this.mesh = new THREE.Mesh(seg, new THREE.MeshPhysicalMaterial({ color: new THREE.Color(...tone).lerp(new THREE.Color(0.80, 0.755, 0.71), 0.65), roughness: 0.62, sheen: 0.3, sheenRoughness: 0.6 })); this.mesh.name = 'scraped_film'; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.visible = false; stage.add(this.mesh); this.ground = ground; this.k = 0; this.state = 'none'; this.v = V(); this.w = V();
  }
  /** On the tool: as thick as what was scraped, 0..1; p in the world, x along the edge of the tool. */
  hold(k, p, x, n) { this.k = k; this.state = 'hold'; const m = this.mesh; m.visible = k > 0.02; const r = 0.00005 + 0.00030 * Math.sqrt(k), l = 0.00016 + 0.00042 * Math.sqrt(k); m.scale.set(l, r, r); const y = V().crossVectors(n, x).normalize(); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y))); m.rotateX(-k * 9); m.position.copy(p).addScaledVector(n, r * 1.05); }
  /** Falls to a place beside the finger. */
  drop(to) { if (this.state !== 'hold' || !this.mesh.visible) return; this.state = 'fall'; const p = this.mesh.position, h = Math.max(0.006, p.y + 0.004 - this.ground(to.x, to.z)), T = Math.sqrt(2 * 0.004 / 1.6) + Math.sqrt(2 * h / 1.6); this.v.set((to.x - p.x) / T, Math.sqrt(2 * 1.6 * 0.004), (to.z - p.z) / T); this.w.set(3, 5, -6); }
  get moving() { return this.state === 'fall'; }
  update(dt) { if (this.state !== 'fall') return; const m = this.mesh; this.v.y -= 1.6 * dt; m.position.addScaledVector(this.v, dt); m.rotateX(this.w.x * dt); m.rotateY(this.w.y * dt); m.rotateZ(this.w.z * dt); const y = this.ground(m.position.x, m.position.z) + m.scale.y * 0.9; if (m.position.y < y && this.v.y < 0) { m.position.y = y; if (this.v.y < -0.09) { this.v.y *= -0.22; this.v.x *= 0.35; this.v.z *= 0.35; this.w.multiplyScalar(0.3); } else { this.state = 'lie'; const x = V(1, 0, 0).applyQuaternion(m.quaternion); x.y = 0; x.normalize(); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, V(0, 1, 0), V().crossVectors(x, V(0, 1, 0)))); } } }
  reset() { this.state = 'none'; this.mesh.visible = false; }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}
