// A soft cloth that falls over her face: it rests on what stands out and bridges what lies deep, like terry cloth does.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), NX = 15, NY = 11, half = THREE.DataUtils.toHalfFloat;

export class Doek {
  /** node: the cloth from tools_huid.glb. B, H: size on her face, metres. */
  constructor(node, { scale = 0.62, B = 0.070, H = 0.056 } = {}) {
    this.B = B; this.H = H; this.h = new Float32Array(NX * NY); this.doel = new Float32Array(NX * NY); this.data = new Uint16Array(NX * NY * 4); this.tex = new THREE.DataTexture(this.data, NX, NY, THREE.RGBAFormat, THREE.HalfFloatType); this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.U = { tVal: { value: this.tex }, uMaat: { value: new THREE.Vector2(B, H) }, uNat: { value: 0.6 } }; this.nr = 0; this.X = V(); this.Y = V(); this.Z = V(); this.p = V(); this.d = V();
    this.group = new THREE.Group(); this.group.name = 'warme_doek'; this.group.matrixAutoUpdate = false; this.group.visible = false; node.updateWorldMatrix(true, true); const inv = node.matrixWorld.clone().invert(), M = new THREE.Matrix4(), nm = new THREE.Matrix3();
    node.traverse(o => {
      if (!o.isMesh) return; M.multiplyMatrices(inv, o.matrixWorld).premultiply(new THREE.Matrix4().makeScale(scale, scale, scale)); nm.getNormalMatrix(M); const g = o.geometry.clone(), P = g.attributes.position, N = g.attributes.normal, p = new Float32Array(P.count * 3), n = new Float32Array(P.count * 3), v = V(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M).toArray(p, i * 3); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(n, i * 3); } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.morphAttributes = {};
      const m = new THREE.Mesh(g, this.stof(o.material)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.group.add(m);
    });
  }
  stof(from) {
    const m = from.clone(), was = from.onBeforeCompile, key = from.customProgramCacheKey?.() ?? '', U = this.U; m.onBeforeCompile = (s, r) => {
      was?.call(from, s, r); Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
uniform sampler2D tVal; uniform vec2 uMaat;
vec4 val( vec2 q ) { vec2 n = vec2( ${NX}.0, ${NY}.0 ), u = ( clamp( q / uMaat + 0.5, 0.0, 1.0 ) * ( n - 1.0 ) + 0.5 ) / n; return textureLod( tVal, u, 0.0 ); }`)
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n	{ vec2 g = val( position.xy ).yz; objectNormal = normalize( vec3( objectNormal.xy - g * objectNormal.z, objectNormal.z ) ); }').replace('#include <begin_vertex>', '#include <begin_vertex>\n	transformed.z += val( position.xy ).x * 0.01;').replace('#include <project_vertex>', '#include <project_vertex>\n	gl_Position = projectionMatrix * ( mvPosition + vec4( normalize( - mvPosition.xyz ) * 0.003, 0.0 ) );   // it lags a little behind the hand: her skin never comes through');
    }; m.customProgramCacheKey = () => key + '-doek'; return m;
  }
  /** surface: Surface of the skin. point, normal, right: head rest space. off: metres above the skin. dt: it falls into shape in about 0.05 s. */
  leg(surface, point, normal, right, off, dt) {
    const { X, Y, Z, p, d, h, doel, B, H } = this, eerst = !this.group.visible; Z.copy(normal).normalize(); X.copy(right).addScaledVector(Z, -right.dot(Z)).normalize(); Y.crossVectors(Z, X); d.copy(Z).negate(); const ver = 0.05;
    // half of the net each frame: rays from outside down to her skin
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i; if (!eerst && (i + j + this.nr) % 2) continue; p.copy(point).addScaledVector(X, (i / (NX - 1) - 0.5) * B).addScaledVector(Y, (j / (NY - 1) - 0.5) * H).addScaledVector(Z, ver); const c = surface.cast(p.x, p.y, p.z, d.x, d.y, d.z); doel[k] = c ? Math.max(-0.016, ver - c[0]) : -0.016; } this.nr++;
    // it does not follow every hollow
    const a = this._a ||= new Float32Array(NX * NY); a.set(doel); for (let n = 0; n < 5; n++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i, g = (a[j * NX + Math.max(0, i - 1)] + a[j * NX + Math.min(NX - 1, i + 1)] + a[Math.max(0, j - 1) * NX + i] + a[Math.min(NY - 1, j + 1) * NX + i]) / 4; a[k] = Math.max(doel[k], a[k] + (g - a[k]) * 0.75); }
    const f = eerst ? 1 : 1 - Math.exp(-dt / 0.045), los = Math.max(0.25, 1 - off / 0.02); for (let k = 0; k < h.length; k++) h[k] += (a[k] * los - h[k]) * f;
    const sx = (NX - 1) / B, sy = (NY - 1) / H, D = this.data; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i, l = Math.max(0, i - 1), r = Math.min(NX - 1, i + 1), o = Math.max(0, j - 1), b = Math.min(NY - 1, j + 1); D[k * 4] = half(h[k] * 100); D[k * 4 + 1] = half((h[j * NX + r] - h[j * NX + l]) * sx / (r - l)); D[k * 4 + 2] = half((h[b * NX + i] - h[o * NX + i]) * sy / (b - o)); } this.tex.needsUpdate = true;
    this.group.matrix.makeBasis(X, Y, Z).setPosition(p.copy(point).addScaledVector(Z, off)); this.group.matrixWorldNeedsUpdate = true; this.group.visible = true;
  }
  hide() { this.group.visible = false; }
  dispose() { this.group.removeFromParent(); this.group.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); this.tex.dispose(); }
}
