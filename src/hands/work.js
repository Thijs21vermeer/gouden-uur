import * as THREE from 'three';
import { makeRT } from '../look/util.js';
import { VERT } from './bake.js';

/*
 * What happens to the skin of a hand while it is treated, painted into a small map over the skin: r pressed (paler), g flushed,
 * b dust or dry flakes, a oil and wetness. A dab is a soft ball round a place on the hand as it was modelled (see restOf).
 */
const MANY = 24;
export class SkinWork {
  constructor(hand, renderer, size = 1024) {
    this.renderer = renderer; this.hand = hand; this.rt = makeRT(size, size, { type: THREE.UnsignedByteType }); this.queue = []; const old = renderer.getRenderTarget(), c = renderer.getClearColor(new THREE.Color()), a = renderer.getClearAlpha(); renderer.setClearColor(0, 0); renderer.setRenderTarget(this.rt); renderer.clear(); renderer.setRenderTarget(old); renderer.setClearColor(c, a);
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: `in vec3 vP, vN; out vec4 o; uniform vec4 uAt[${MANY}], uAdd[${MANY}]; uniform int uN; void main(){ o=vec4(0.); for(int i=0;i<${MANY};i++){ if(i>=uN) break; float d=distance(vP,uAt[i].xyz)/uAt[i].w; o+=uAdd[i]*(1.-smoothstep(.45,1.,d)); } o=min(o,vec4(1.)); }`, uniforms: { uAt: { value: Array.from({ length: MANY }, () => new THREE.Vector4(0, 0, 0, 1)) }, uAdd: { value: Array.from({ length: MANY }, () => new THREE.Vector4()) }, uN: { value: 0 } }, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
    this.scene = new THREE.Scene(); const m = new THREE.Mesh(hand.shape.geometry, this.mat); /* her own shape, where the nails are too: the basic one lies up to 9 mm beside it */ m.frustumCulled = false; this.scene.add(m); this.cam = new THREE.Camera(); hand.skin.U.tWork.value = this.rt.texture;
  }
  /** Place on the modelled hand (mm) for a point in the space of nail f (mm). */
  restOf(f, p, out = new THREE.Vector3()) { const N = this.hand.shape.nails[f]; return out.copy(N.o).multiplyScalar(1000).addScaledVector(N.x, p.x).addScaledVector(N.y, p.y).addScaledVector(N.z, p.z); }
  /** at: place on the modelled hand (mm), r: mm, add: [r, g, b, a], below zero takes away */
  dab(at, r, add) { this.queue.push([at.x, at.y, at.z, r, ...add]); if (add[0] > 0 || add[1] > 0) this.tired = 18; }
  /** Blood comes back: pressed skin is pale for a few seconds, red for some ten more. */
  update(dt) { if (!(this.tired > 0)) return; this.tired -= dt; this.rest = (this.rest || 0) + dt; if (this.rest < 0.12) return; this.rest = 0; this.queue.push([0, 0, 0, 1e6, -0.02, -0.004, 0, 0]); }
  /** Before the hand is drawn. */
  flush() {
    if (!this.queue.length) return; const R = this.renderer, old = R.getRenderTarget(), auto = R.autoClear, U = this.mat.uniforms; R.autoClear = false; R.setRenderTarget(this.rt);
    for (const sg of [1, -1]) { const list = this.queue.map(q => [q.slice(0, 4), q.slice(4).map(v => Math.max(0, v * sg))]).filter(q => q[1].some(v => v > 0)); this.mat.blendEquation = this.mat.blendEquationAlpha = sg > 0 ? THREE.AddEquation : THREE.ReverseSubtractEquation; for (let i = 0; i < list.length; i += MANY) { const part = list.slice(i, i + MANY); part.forEach((q, k) => { U.uAt.value[k].set(...q[0]); U.uAdd.value[k].set(...q[1]); }); U.uN.value = part.length; R.render(this.scene, this.cam); } }
    this.queue.length = 0; R.setRenderTarget(old); R.autoClear = auto;
  }
  clear() { this.queue.length = this.tired = 0; const R = this.renderer, old = R.getRenderTarget(), c = R.getClearColor(new THREE.Color()), a = R.getClearAlpha(); R.setClearColor(0, 0); R.setRenderTarget(this.rt); R.clear(); R.setRenderTarget(old); R.setClearColor(c, a); }
  dispose() { this.rt.dispose(); this.mat.dispose(); }
}
