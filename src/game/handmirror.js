// A real reflection in the hand mirror. The glass is drawn from the mirrored eye, just before the glass itself is drawn, for every
// camera that sees it: the player's, the wall mirror's and the photo's. Only works while the mirror is in hand, so it costs nothing otherwise.
import * as THREE from 'three';

const V = () => new THREE.Vector3(), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const VERT = 'uniform mat4 uTex; varying vec4 vT; varying vec2 vL; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vT = uTex * w; vL = position.xy; gl_Position = projectionMatrix * viewMatrix * w; }';
// The look module stores its scene buffers as c / (1 + max c); hdrIn comes with three's output chunk there, hdrOut is the way back.
const frag = hdr => `uniform sampler2D tR; uniform float uOn, uR; varying vec4 vT; varying vec2 vL; ${hdr ? 'vec3 back(vec3 c){ return c / (1. - min(max(c.r, max(c.g, c.b)), .96)); }' : 'vec3 back(vec3 c){ return c; }'}
void main(){ vec3 c = mix(vec3(.16, .15, .14), back(texture2D(tR, vT.xy / vT.w).rgb) * vec3(.93, .95, .935), uOn); c *= mix(.72, 1., smoothstep(0., .05, 1. - length(vL) / uR)); ${hdr ? 'gl_FragColor = vec4(hdrIn(c), 0.);' : 'gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>'} }`;

export class HandMirror {
  constructor(renderer, glass, { size = 640, wide = 1.9, wall = null } = {}) {
    this.wall = wall; this.plain = new THREE.MeshStandardMaterial({ color: '#dfe4e0', metalness: 1, roughness: .05, side: THREE.DoubleSide });   // the big mirror as seen in the small one: its own picture is made for another eye
    this.glass = glass; this.wide = wide; this.size = size; const hdr = /hdrIn/.test(THREE.ShaderChunk.colorspace_pars_fragment); glass.geometry.computeBoundingBox(); glass.geometry.computeBoundingSphere(); const b = glass.geometry.boundingBox, n = glass.geometry.attributes.normal;
    this.c = b.getCenter(V()); this.half = b.getSize(V()).multiplyScalar(.5); this.n = V(); for (let i = 0; i < n.count; i++) { this.n.x += n.getX(i); this.n.y += n.getY(i); this.n.z += n.getZ(i); } this.n.normalize();
    this.rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, samples: 4, depthBuffer: true, colorSpace: hdr ? THREE.SRGBColorSpace : THREE.NoColorSpace }); if (hdr) this.rt.isXRRenderTarget = true;   // the same switch look/util.js uses to get that form
    this.uTex = new THREE.Matrix4(); this.camera = new THREE.PerspectiveCamera(); this.old = glass.material; this.draws = 0;
    this.material = glass.material = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag(hdr), side: THREE.DoubleSide, blending: hdr ? THREE.NoBlending : THREE.NormalBlending, uniforms: { tR: { value: this.rt.texture }, uTex: { value: this.uTex }, uOn: { value: 0 }, uR: { value: Math.max(this.half.x, this.half.y) } } });
    glass.castShadow = glass.receiveShadow = false; glass.onBeforeRender = (r, scene, cam) => { try { this.draw(r, scene, cam); } catch (e) { glass.onBeforeRender = () => {}; this.material.uniforms.uOn.value = 0; console.warn('[spel] hand mirror', e); } };
  }
  normal(out = V()) { return out.copy(this.n).transformDirection(this.glass.matrixWorld); }
  centre(out = V()) { return out.copy(this.c).applyMatrix4(this.glass.matrixWorld); }

  draw(r, scene, cam) {
    const U = this.material.uniforms; U.uOn.value = 0; this.material.uniformsNeedUpdate = true; if (this.busy || !cam.isPerspectiveCamera) return;
    const n = this.normal(), p = this.centre(), eye = V().setFromMatrixPosition(cam.matrixWorld); if (eye.sub(p).dot(n) < .01) return;
    // mirror the eye in the glass; F flips x once more, so that the camera stays a proper (not inside out) one
    const k = 2 * p.dot(n), R = new THREE.Matrix4().set(1 - 2 * n.x * n.x, -2 * n.x * n.y, -2 * n.x * n.z, k * n.x, -2 * n.x * n.y, 1 - 2 * n.y * n.y, -2 * n.y * n.z, k * n.y, -2 * n.x * n.z, -2 * n.y * n.z, 1 - 2 * n.z * n.z, k * n.z, 0, 0, 0, 1), F = new THREE.Matrix4().makeScale(-1, 1, 1);
    const c = this.camera, view = F.clone().multiply(cam.matrixWorldInverse).multiply(R); c.matrixWorld.copy(view).invert(); c.matrixWorld.decompose(c.position, c.quaternion, c.scale); c.scale.set(1, 1, 1); c.near = cam.near; c.far = cam.far; c.updateMatrixWorld(true);
    const PV = F.clone().multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);          // of a point on the glass, x flipped
    let x0 = 9, y0 = 9, x1 = -9, y1 = -9; const q = new THREE.Vector4(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; q.set(this.c.x + Math.cos(a) * this.half.x * 1.02, this.c.y + Math.sin(a) * this.half.y * 1.02, this.c.z, 1).applyMatrix4(this.glass.matrixWorld).applyMatrix4(PV); if (q.w < .02) return; x0 = Math.min(x0, q.x / q.w); x1 = Math.max(x1, q.x / q.w); y0 = Math.min(y0, q.y / q.w); y1 = Math.max(y1, q.y / q.w); }
    if (x1 < -1.05 || x0 > 1.05 || y1 < -1.05 || y0 > 1.05 || x1 - x0 < .004) return;
    const crop = s => { const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, w = (x1 - x0) * s, h = (y1 - y0) * s; return new THREE.Matrix4().set(2 / w, 0, 0, -2 * mx / w, 0, 2 / h, 0, -2 * my / h, 0, 0, 1, 0, 0, 0, 0, 1); };
    // the glass is slightly convex, as salon mirrors are: it shows `wide` times more than a flat one
    const P = c.projectionMatrix.copy(crop(this.wide)).multiply(F).multiply(cam.projectionMatrix).multiply(F);
    const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, p).applyMatrix4(c.matrixWorldInverse), cp = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant - .004), Pi = P.clone().invert();   // nothing behind the glass
    const I = Pi.elements, col = i => I[i] * cp.x + I[i + 1] * cp.y + I[i + 2] * cp.z + I[i + 3] * cp.w, Q = new THREE.Vector4(Math.sign(col(0)), Math.sign(col(4)), 1, 1).applyMatrix4(Pi); cp.multiplyScalar(2 / cp.dot(Q)); const e = P.elements; e[2] = cp.x - e[3]; e[6] = cp.y - e[7]; e[10] = cp.z - e[11]; e[14] = cp.w - e[15]; c.projectionMatrixInverse.copy(P).invert();
    this.uTex.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(crop(1)).multiply(PV);
    const rt = r.getRenderTarget(), auto = r.autoClear, sh = r.shadowMap.autoUpdate, need = r.shadowMap.needsUpdate, top = this.root(), vis = top.visible, wall = this.wall?.material; this.busy = true; top.visible = false; if (wall) this.wall.material = this.plain; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; r.autoClear = true;
    try { r.setRenderTarget(this.rt); r.render(scene, c); U.uOn.value = 1; this.draws++; } finally { if (wall) this.wall.material = wall; top.visible = vis; r.autoClear = auto; r.shadowMap.autoUpdate = sh; r.shadowMap.needsUpdate = need; r.setRenderTarget(rt); this.busy = false; }
  }
  root() { let o = this.glass; while (o.parent && !o.parent.isScene) o = o.parent; return o; }

  // Where to hold it: behind her on the side the player points at, turned so that the eye sees `target` in it.
  // Returns position, direction and up for tools.setPose; h = the group those are given to.
  pose(h, at, eye, target) {
    h.updateWorldMatrix(true, true); const inv = h.matrixWorld.clone().invert(), nl = this.normal().transformDirection(inv), cl = this.centre().applyMatrix4(inv), N = V().copy(eye).sub(at).normalize().add(V().copy(target).sub(at).normalize()).normalize();
    // the handle hangs down: in the model it is -Y
    const basis = (n, up) => { const x = V().crossVectors(up, n).normalize(), y = V().crossVectors(n, x); return new THREE.Matrix4().makeBasis(x, y, n); }, W = basis(N, V().set(0, 1, 0)), L = basis(nl, V().set(0, 1, 0)), R = W.multiply(L.invert());
    return { p: at.clone().sub(cl.applyMatrix4(R)), dir: V().set(0, 0, 1).applyMatrix4(R), up: V().set(0, 1, 0).applyMatrix4(R), n: N };
  }
  // pointer in the picture -> place of the glass: always beside her head, never hidden behind it
  static place(ray, cam, head, chair = 0) {
    const f = cam.fwd.clone().setY(0).normalize(), pl = new THREE.Plane().setFromNormalAndCoplanarPoint(f, V().copy(head).addScaledVector(f, .42)), hit = ray.ray.intersectPlane(pl, V()) || V().copy(head), r = cam.right.clone().setY(0).normalize(); let u = V().copy(hit).sub(head).dot(r); const y = clamp(hit.y - head.y, -.16, .1), side = u < 0 ? -1 : 1; u = side * clamp(Math.abs(u), .25, .38);
    const back = V().set(Math.sin(chair + Math.PI), 0, Math.cos(chair + Math.PI)); return { at: V().copy(head).addScaledVector(f, .42).addScaledVector(r, u).setY(head.y + y), target: V().copy(head).addScaledVector(back, .1).setY(head.y - .04 + clamp((hit.y - head.y) * .8, -.2, .08)) };
  }
}
