// Warm steam: soft puffs from a small brass nozzle that drift over her face and thin out. They catch the light, they hide nothing. Without a depth test: they rise in front of her, and a flat puff cut off by her nose would show.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), N = 26;

export class Damp {
  constructor(ctx) {
    this.ctx = ctx; this.group = new THREE.Group(); this.group.name = 'stoom'; this.wolk = Array.from({ length: N }, (_, i) => ({ t: 1, L: 1, p: V(), v: V(), z: i * 7.13 })); this.nu = 0; this.t = 0; this.mond = V(); this.richting = V(0, 0, 1);
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv; this.a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); this.b = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aPlek', this.a); g.setAttribute('aSoort', this.b); g.instanceCount = N;
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { uKleur: { value: new THREE.Color(1.0, 0.965, 0.92) } }, vertexShader: `attribute vec4 aPlek; attribute vec3 aSoort; varying vec2 vU; varying vec3 vS; varying float vZ;
void main() { vU = uv; vS = aSoort; vec4 m = viewMatrix * vec4( aPlek.xyz, 1.0 ); float a = aSoort.y, c = cos( a ), s = sin( a ); m.xy += mat2( c, s, -s, c ) * position.xy * aPlek.w; vZ = - m.z; gl_Position = projectionMatrix * m; }`, fragmentShader: `varying vec2 vU; varying vec3 vS; varying float vZ; uniform vec3 uKleur;
float h2( vec2 p ) { vec3 q = fract( p.xyx * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float n2( vec2 p ) { vec2 i = floor( p ), f = p - i; f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h2( i ), h2( i + vec2( 1, 0 ) ), f.x ), mix( h2( i + vec2( 0, 1 ) ), h2( i + 1.0 ), f.x ), f.y ); }
void main() { vec2 p = vU - 0.5; float r = length( p ) * 2.0; vec2 q = vU * 2.6 + vS.z; q += 0.9 * vec2( n2( q * 1.3 + 4.0 ), n2( q * 1.3 + 9.0 ) ); float n = n2( q ) * 0.6 + n2( q * 2.3 ) * 0.28 + n2( q * 5.1 ) * 0.12; float a = ( 1.0 - smoothstep( 0.15, 1.0, r ) ) * smoothstep( 0.22, 0.78, n ) * vS.x * smoothstep( 0.05, 0.13, vZ );
	if ( a < 0.002 ) discard; gl_FragColor = vec4( uKleur * ( 0.80 + 0.35 * n ), a ); }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 30; this.group.add(this.mesh); this.tuit = this.maakTuit(); this.group.add(this.tuit);
  }
  /** The nozzle: a turned brass horn on a bent arm that leaves the picture. */
  maakTuit() {
    const g = new THREE.Group(), pts = [[0.0085, 0], [0.0150, 0.0002], [0.0158, 0.0012], [0.0150, 0.0024], [0.0118, 0.008], [0.0096, 0.018], [0.0088, 0.030], [0.0088, 0.044], [0.0108, 0.046], [0.0112, 0.050], [0.0108, 0.054], [0.0074, 0.056], [0.0070, 0.075]].map(([x, y]) => new THREE.Vector2(x, y)), brass = new THREE.MeshPhysicalMaterial({ color: 0xc79a52, metalness: 1, roughness: 0.24, clearcoat: 0.4, clearcoatRoughness: 0.15 }), k = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), brass), binnen = new THREE.Mesh(new THREE.CylinderGeometry(0.0080, 0.0085, 0.012, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0x1c130b, roughness: 0.7, side: THREE.BackSide })); binnen.position.y = 0.0061;
    const arm = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0.072, 0), V(0, 0.105, 0), V(0.02, 0.150, -0.01), V(0.09, 0.20, -0.03), V(0.22, 0.24, -0.06), V(0.40, 0.25, -0.10)]), 60, 0.0066, 20), brass); for (const m of [k, arm]) { m.castShadow = m.receiveShadow = true; } g.add(k, binnen, arm); return g;
  }
  toon(aan) { this.group.visible = aan; if (!aan) for (const w of this.wolk) w.t = 1; }
  /** doel, n: where it blows on her skin (world). kracht 0..1. */
  update(dt, doel, n, kracht) {
    this.t += dt; const C = this.ctx.look.camera.matrixWorld, r = V().setFromMatrixColumn(C, 0), u = V().setFromMatrixColumn(C, 1), z = V().setFromMatrixColumn(C, 2), plek = V().copy(doel).addScaledVector(r, 0.085).addScaledVector(u, -0.060).addScaledVector(z, 0.070); if (!this.eerst) { this.eerst = true; this.mond.copy(plek); } this.mond.lerp(plek, 1 - Math.exp(-dt / 0.22)); this.richting.subVectors(doel, this.mond).normalize();
    const y = V().copy(this.richting).negate(), x = V().copy(r).addScaledVector(y, -r.dot(y)).normalize(), M = new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y)); this.tuit.quaternion.setFromRotationMatrix(M); this.tuit.position.copy(this.mond);
    this.nu += dt * (3 + 11 * kracht); while (this.nu > 1) { this.nu--; const w = this.wolk.reduce((a, b) => (b.t / b.L > a.t / a.L ? b : a)); if (w.t < w.L) break; w.t = 0; w.L = 1.1 + 0.9 * Math.random(); w.p.copy(this.mond).addScaledVector(this.richting, 0.004); w.v.copy(this.richting).multiplyScalar(0.10 + 0.16 * kracht).add(V((Math.random() - 0.5) * 0.03, (Math.random() - 0.5) * 0.03, (Math.random() - 0.5) * 0.03)); w.k = 0.10 + 0.12 * kracht; w.s = Math.random() * 6.28; w.d = (Math.random() - 0.5) * 0.7; }
    const A = this.a.array, B = this.b.array, q = V(); this.wolk.forEach((w, i) => {
      if (w.t >= w.L) { A[i * 4 + 3] = 0; B[i * 3] = 0; return; } w.t += dt; const f = Math.min(1, w.t / w.L); w.v.multiplyScalar(Math.exp(-dt * 1.5)); w.v.y += dt * 0.045; q.subVectors(w.p, doel); const d = q.dot(n); if (d < 0.020) { const in1 = w.v.dot(n); if (in1 < 0) w.v.addScaledVector(n, -in1 * (1 - Math.exp(-dt * 16))); w.v.addScaledVector(q.addScaledVector(n, -d).normalize(), dt * 0.12); } w.p.addScaledVector(w.v, dt);
      A[i * 4] = w.p.x; A[i * 4 + 1] = w.p.y; A[i * 4 + 2] = w.p.z; A[i * 4 + 3] = 0.018 + 0.085 * Math.sqrt(f); B[i * 3] = w.k * Math.min(1, f * 9) * (1 - f) ** 1.4; B[i * 3 + 1] = w.s + w.d * w.t; B[i * 3 + 2] = w.z;
    }); this.a.needsUpdate = this.b.needsUpdate = true;
  }
  dispose() { this.group.removeFromParent(); this.group.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); }
}
