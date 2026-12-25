// Stand-in scalp and colliders, used when assets/scalp.glb or colliders.json do not exist yet.
// Same attributes as the contract: COLOR_0.r density, _ZONE, _BABY. Metres, head centre (0, 1.25, 0), face +Z.
import * as THREE from 'three';

export const HEAD = { center: [0, 1.25, 0], radii: [0.078, 0.112, 0.098] };

export function standInColliders() {
  return [
    { type: 'ellipsoid', bone: 'head', center: HEAD.center, radii: HEAD.radii, quaternion: [0, 0, 0, 1] },
    { type: 'capsule', bone: 'neck', a: [0, 1.16, -0.02], b: [0, 1.05, -0.025], radius: 0.052 },
    { type: 'capsule', bone: 'chest', a: [-0.15, 1.0, -0.02], b: [0.15, 1.0, -0.02], radius: 0.062 },
    { type: 'ellipsoid', bone: 'chest', center: [0, 0.88, -0.01], radii: [0.17, 0.16, 0.1], quaternion: [0, 0, 0, 1] },
  ];
}

export function zoneAt(x, y, z) {            // unit direction from the head centre
  if (y < -0.12 && z < 0.1) return 6;        // nape
  if (z > 0.45 && y > 0.35 && Math.abs(x) < 0.55) return 0;   // fringe
  if (y > 0.72) return z > -0.25 ? 1 : 2;    // top, crown
  if (z < -0.45) return y > 0.45 ? 2 : 5;    // crown, back
  if (x > 0.25) return 3;                    // her left is +X
  if (x < -0.25) return 4;
  return y > 0.3 ? 1 : 5;
}

export function standInScalp() {
  const g = new THREE.SphereGeometry(1, 64, 48);
  const p = g.attributes.position, n = p.count;
  const col = new Float32Array(n * 3), zone = new Float32Array(n), baby = new Float32Array(n), nor = new Float32Array(n * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(p, i).normalize();
    // hairline: high on the forehead, in front of the ears, low in the neck
    const a = Math.atan2(v.x, v.z), front = Math.cos(a);
    const line = front > 0 ? 0.62 * Math.pow(front, 1.4) - 0.08 : -0.08 + 0.42 * front;
    const wob = 0.03 * Math.sin(a * 17) + 0.02 * Math.sin(a * 31 + 1);
    const d = THREE.MathUtils.smoothstep(v.y, line + wob, line + wob + 0.12);
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = d;
    zone[i] = zoneAt(v.x, v.y, v.z);
    baby[i] = d > 0 && d < 0.8 && front > 0 ? 1 - d : 0;
    const N = v.clone().divide(new THREE.Vector3(...HEAD.radii)).normalize();
    nor.set([N.x, N.y, N.z], i * 3);
    p.setXYZ(i, HEAD.center[0] + v.x * HEAD.radii[0], HEAD.center[1] + v.y * HEAD.radii[1], HEAD.center[2] + v.z * HEAD.radii[2]);
  }
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('_zone', new THREE.BufferAttribute(zone, 1));
  g.setAttribute('_baby', new THREE.BufferAttribute(baby, 1));
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true }));
  m.name = 'scalp';
  return m;
}
