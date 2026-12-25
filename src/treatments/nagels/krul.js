import * as THREE from 'three';
import { LAMP_GLSL, lampUniforms } from '../../hands/lamps.js';
import { NOISE } from '../../hands/bake.js';

/*
 * The dry edge of skin that comes off, bit by bit. While it is cut a thin shred of 2 to 5 mm lifts itself off the seam behind
 * the nipper, half see-through and a little curled; then it lets go, jumps up and flutters down beside the finger, where
 * the shreds stay lying together. Millimetres in the space of the nail while it hangs, metres in the world afterwards.
 */
const N = 26, X = 5, MOST = 12, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const index = (() => { const ix = []; for (let i = 0; i < N; i++) for (let j = 0; j < X - 1; j++) { const a = i * X + j; ix.push(a, a + X, a + 1, a + 1, a + X, a + X + 1); } return ix; })();

class Shred {
  constructor(owner, seed) {
    this.o = owner; this.seed = seed; const r = k => { const x = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); }; this.goal = 2.3 + 2.4 * r(1); this.r = 0.85 + 0.75 * r(2); this.wind = (r(3) - 0.5) * 0.5; this.twist = (r(4) - 0.5) * 1.6; this.broad = 0.62 + 0.30 * r(5); this.k = r(6); this.long = 0; this.width = 0.4; this.way = V(0.1, 0.5, 0.8); this.speed = V(); this.t = 0; this.state = 'hang';
    const g = this.geometry = new THREE.BufferGeometry(), n = (N + 1) * X; for (const [k, s] of [['position', 3], ['normal', 3], ['aCurl', 2]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage)); g.setIndex(index); g.boundingSphere = new THREE.Sphere(V(), 20);
    this.mesh = new THREE.Mesh(g, owner.material); this.mesh.name = 'shred'; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.renderOrder = 4; this.mesh.frustumCulled = false; owner.nail.node.add(this.mesh);
  }
  shape() {
    const { long, r, geometry: g } = this, P = g.attributes.position.array, G = g.attributes.normal.array, A = g.attributes.aCurl.array, a = this.o.inn.clone(), e1 = this.o.ahead.clone().negate(), e2 = this.way.clone().normalize(); a.addScaledVector(e2, -a.dot(e2)).normalize(); e1.addScaledVector(e2, -e1.dot(e2)); if (e1.lengthSq() < 0.01) e1.crossVectors(a, e2); e1.normalize(); const c = this.at.clone(), dir = V(), nor = V(), wide = V(), q = V(), ds = long / N;
    for (let i = 0, k = 0; i <= N; i++) { const s = i * ds, f = i / N, phi = 0.35 + s / r * (0.7 + 0.6 * f); dir.copy(e1).multiplyScalar(Math.cos(phi)).addScaledVector(e2, Math.sin(phi)).addScaledVector(a, this.wind); nor.copy(e1).multiplyScalar(-Math.sin(phi)).addScaledVector(e2, Math.cos(phi)); if (i) c.addScaledVector(dir, ds); const tw = this.twist * f; wide.copy(a).multiplyScalar(Math.cos(tw)).addScaledVector(nor, Math.sin(tw)); nor.multiplyScalar(Math.cos(tw)).addScaledVector(a, -Math.sin(tw));
      const w = this.width * this.broad * (0.30 + 0.70 * sm(-0.1, 0.35, s) * sm(-0.1, 0.45, long - s)) * (1 + 0.22 * Math.sin(s * 2.3 + this.seed) + 0.10 * Math.sin(s * 6.1 + this.seed * 2)); for (let j = 0; j < X; j++, k++) { const y = j / (X - 1) * 2 - 1; q.copy(c).addScaledVector(wide, y * w / 2).addScaledVector(nor, 0.16 * y * y * w); P[k * 3] = q.x; P[k * 3 + 1] = q.y; P[k * 3 + 2] = q.z; G[k * 3] = nor.x - wide.x * 0.5 * y; G[k * 3 + 1] = nor.y - wide.y * 0.5 * y; G[k * 3 + 2] = nor.z - wide.z * 0.5 * y; A[k * 2] = s + this.seed; A[k * 2 + 1] = y; } }
    for (const n of ['position', 'normal', 'aCurl']) g.attributes[n].needsUpdate = true;
  }
  /** It is through: up with a little jump, and down beside the finger. */
  free() {
    this.shape(); const { nail, scene, ground, count } = this.o, m = this.mesh, P = this.geometry.attributes.position, c = V(), q = V(); for (let i = 0; i < P.count; i++) c.add(q.fromBufferAttribute(P, i)); c.divideScalar(P.count); this.geometry.translate(-c.x, -c.y, -c.z); nail.node.updateWorldMatrix(true, false); const M = nail.node.matrixWorld; m.position.copy(c).applyMatrix4(M); M.decompose(V(), m.quaternion, m.scale); scene.add(m); this.state = 'fall';
    // to a place beside the finger, each a little further
    const to = V(nail.W + 3.6 + this.k * 2.8, nail.y0 - 6 + (count % 5) * 1.7 + this.k * 1.3, 0).applyMatrix4(M), floor = this.floor = ground(to.x, to.z) + 0.00022, up = 0.075, h = Math.max(0.002, m.position.y - floor), T = (up + Math.sqrt(up * up + 2 * 1.5 * h)) / 1.5; this.v = V((to.x - m.position.x) / T, up, (to.z - m.position.z) / T); this.axis = V(Math.sin(this.seed), 0.4, Math.cos(this.seed)).normalize(); this.rate = 5 + 5 * this.k;
    // it comes to lie with its hollow side up
    const n = V(); for (let i = 0; i < P.count; i++) n.add(q.fromBufferAttribute(this.geometry.attributes.normal, i)); this.flat = new THREE.Quaternion().setFromUnitVectors(n.normalize(), V(0, 1, 0)).premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), this.k * 6.28));
  }
  update(dt) {
    this.t += dt; if (this.state === 'hang') { const o = this.o, goal = o.up.clone().multiplyScalar(0.80).addScaledVector(o.inn, 0.30 + 0.16 * Math.sin(this.t * 6.1 + this.seed)).addScaledVector(o.ahead, -0.35).normalize(); this.speed.addScaledVector(goal.sub(this.way), 220 * dt).multiplyScalar(Math.exp(-dt * 10)); this.way.addScaledVector(this.speed, dt); if (this.way.lengthSq() < 0.05) this.way.copy(o.up); this.shape(); return; }
    if (this.state !== 'fall') return; const m = this.mesh; this.v.y -= 1.5 * dt; m.position.addScaledVector(this.v, dt); const left = m.position.y - this.floor; m.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(this.axis, this.rate * dt)); if (this.v.y < 0) m.quaternion.slerp(this.flat, 1 - Math.exp(-dt * (left < 0.004 ? 40 : 7))); if (left <= 0) { m.position.y = this.floor; m.quaternion.copy(this.flat); this.state = 'rest'; }
  }
  dispose() { this.mesh.removeFromParent(); this.geometry.dispose(); }
}

export class Curl {
  constructor(nail, { scene, ground, rand = Math.random }) {
    this.nail = nail; this.scene = scene; this.ground = ground; this.rand = rand; this.list = []; this.now = null; this.count = 0; this.at = V(); this.ahead = V(1); this.up = V(0, 0, 1); this.inn = V(0, 1);
    const tone = nail.U.uSkinTone.value, m = this.material = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.92, 0.87, 0.80).lerp(tone, 0.25), roughness: 0.46, side: THREE.DoubleSide, transparent: true, depthWrite: false }); m.customProgramCacheKey = () => 'nail-shred';
    m.onBeforeCompile = s => { Object.assign(s.uniforms, lampUniforms); s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec2 aCurl; varying vec2 vCurl;\nvoid main() { vCurl = aCurl;');
      s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec2 vCurl;\n${LAMP_GLSL}\n${NOISE}\nvoid main() { float ragged = vn( vec3( vCurl.x * 2.6, vCurl.y * 0.6, 1.0 ) ) * 0.16 + vn( vec3( vCurl.x * 7.0, 2.0, 3.0 ) ) * 0.08;`)
        // thin skin: clear where you look straight through it, whiter where it is thick or seen from the side
        .replace('#include <map_fragment>', 'float blot = vn( vec3( vCurl.x * 1.7, vCurl.y * 1.1, 4.0 ) ) * 0.6 + vn( vec3( vCurl.x * 4.6, vCurl.y * 2.2, 5.0 ) ) * 0.4; float side = 1.0 - abs( dot( normalize( vNormal ), normalize( vViewPosition ) ) ); diffuseColor.rgb *= 1.0 + 0.10 * blot; diffuseColor.a = clamp( 0.44 + 0.24 * blot + 0.40 * side * side + 0.16 * smoothstep( 0.35, 0.8, abs( vCurl.y ) ), 0.2, 0.92 ) * ( 1.0 - smoothstep( 0.82, 1.0, abs( vCurl.y ) + ragged ) ); if ( diffuseColor.a < 0.02 ) discard;')
        .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n\tiblIrradiance += getIBLIrradiance( - geometryNormal ) * 0.55; radiance *= 0.8;'); };
  }
  get state() { return this.now ? 'hang' : this.list.length ? (this.moving ? 'fall' : 'rest') : 'none'; }
  get moving() { return !!this.now || this.list.some(s => s.state === 'fall'); }
  /** at: point of the cut (mm), ahead: where the cut goes, up: straight up from the nail, inn: towards the middle of the nail; width: of the strip there; add: how many mm came loose. True when a shred let go. */
  cut(at, ahead, up, inn, width, add) {
    this.at.copy(at); this.ahead.copy(ahead); this.up.copy(up); this.inn.copy(inn); const s = this.now ??= new Shred(this, 1 + this.rand() * 40); if (this.list.at(-1) !== s) { if (this.list.length >= MOST) this.list.shift().dispose(); this.list.push(s); } s.at = this.at; s.width = width; s.long += add; s.speed.addScaledVector(ahead, -add * 2.0).addScaledVector(up, add * 1.6); if (s.long < s.goal) return false; this.let(); return true;
  }
  let() { const s = this.now; this.now = null; if (!s) return; if (s.long < 0.9) { this.list.pop().dispose(); return; } s.at = s.at.clone(); s.free(); this.count++; }
  /** the last bit is through */
  drop() { this.let(); }
  update(dt) { for (const s of this.list) s.update(dt); }
  reset() { for (const s of this.list) s.dispose(); this.list.length = 0; this.now = null; this.count = 0; }
  away() { this.reset(); }
  dispose() { this.reset(); this.material.dispose(); }
}
