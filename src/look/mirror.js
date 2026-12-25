import * as THREE from 'three';
import { sceneRT, discard, HDR_OUT } from './util.js';

const VERT = `uniform mat4 uTex; varying vec4 vT; varying vec2 vQ; varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vT=uTex*w; vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
// hdrIn() comes with the output chunk that three puts in front of every shader
const FRAG = `
${HDR_OUT}
uniform sampler2D tR; uniform vec4 uBox; uniform float uOn; varying vec4 vT; varying vec3 vW;
void main(){ vec2 u=vT.xy/vT.w; vec3 c=hdrOut(texture2D(tR,u).rgb);
  // silver behind glass: slightly green, a little loss, a bevel along the edge
  vec2 e=min(vW.xy-uBox.xy,uBox.zw-vW.xy); float b=smoothstep(.0,.018,min(e.x,e.y));
  c*=vec3(.925,.945,.93); c*=mix(.86,1.,b); c+=vec3(.004,.005,.005);
  gl_FragColor=vec4(hdrIn(mix(vec3(.05),c,uOn)),0.); }`;   // alpha 0 = keep out of the background blur

/** One live mirror. Only the part you can see is drawn, at the size it takes on screen. */
export class Mirror {
  constructor(renderer, scene, mesh, { samples = 4, scale = 0.85, maxHeight = 1100 } = {}) {
    this.renderer = renderer; this.scene = scene; this.mesh = mesh; this.scale = scale; this.maxHeight = maxHeight; this.samples = samples; this.floor = 900;
    this.camera = new THREE.PerspectiveCamera(); this.rt = null; this.uTex = new THREE.Matrix4(); this.visible = false;
    mesh.updateWorldMatrix(true, false); const box = new THREE.Box3().setFromObject(mesh); this.box = box;
    this.z = (box.min.z + box.max.z) / 2; this.normal = new THREE.Vector3(0, 0, -1); this.point = new THREE.Vector3((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, box.min.z);
    this.material = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, blending: THREE.NoBlending, uniforms: { tR: { value: null }, uTex: { value: this.uTex }, uOn: { value: 1 }, uBox: { value: new THREE.Vector4(box.min.x, box.min.y, box.max.x, box.max.y) } } });
    mesh.material = this.material; mesh.castShadow = mesh.receiveShadow = false;
    this.corners = [[box.min.x, box.min.y], [box.max.x, box.min.y], [box.max.x, box.max.y], [box.min.x, box.max.y]].map(([x, y]) => new THREE.Vector3(x, y, box.min.z));
  }
  reflectPoint(v, out = new THREE.Vector3()) { return out.copy(v).addScaledVector(this.normal, -2 * (v.clone().sub(this.point).dot(this.normal))); }

  /** Screen rectangle of the glass in NDC, or null when it is out of sight. */
  rect(camera) {
    const v = new THREE.Vector3(), poly = this.corners.map(c => { v.copy(c).applyMatrix4(camera.matrixWorldInverse); return v.clone(); }), n = camera.near + 0.01, out = [];
    for (let i = 0; i < 4; i++) { const a = poly[i], b = poly[(i + 1) % 4], ia = -a.z > n, ib = -b.z > n; if (ia) out.push(a); if (ia !== ib) out.push(a.clone().lerp(b, (-a.z - n) / (b.z - a.z))); }
    if (out.length < 3) return null;
    let x0 = 1, y0 = 1, x1 = -1, y1 = -1; for (const p of out) { v.copy(p).applyMatrix4(camera.projectionMatrix); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
    x0 = Math.max(-1, x0 - 0.004); y0 = Math.max(-1, y0 - 0.004); x1 = Math.min(1, x1 + 0.004); y1 = Math.min(1, y1 + 0.004);
    return x1 - x0 > 0.01 && y1 - y0 > 0.01 ? { x0, y0, x1, y1 } : null;
  }

  render(camera, pxW, pxH, scale = this.scale) {
    this.visible = false; if (this.rt && ++this.unseen > 90) { this.rt.dispose(); this.rt = null; this.material.uniforms.tR.value = null; }   // nobody has looked at it for a while: its picture need not stay on the card
    const eye = this._e ??= new THREE.Vector3(); eye.setFromMatrixPosition(camera.matrixWorld);
    if (eye.clone().sub(this.point).dot(this.normal) <= 0.02) return false;
    const q = this.rect(camera); if (!q) return false;
    // below about 900 lines for the whole picture hairs in the mirror are thinner than half a pixel and fall apart into dots
    const k = Math.max(Math.min(1, this.maxHeight / (pxH * scale)) * scale, Math.min(1.2, this.floor / pxH));
    const w = Math.max(16, Math.ceil((q.x1 - q.x0) / 2 * pxW * k)), h = Math.max(16, Math.ceil((q.y1 - q.y0) / 2 * pxH * k));
    // grow in steps, so orbiting does not reallocate every frame
    const W = Math.ceil(w / 128) * 128, H = Math.ceil(h / 128) * 128;
    if (!this.rt || W > this.rt.width || H > this.rt.height || W * H < this.rt.width * this.rt.height * 0.35) {
      const nw = this.rt && W * H >= this.rt.width * this.rt.height * 0.35 ? Math.max(W, this.rt.width) : W, nh = this.rt && W * H >= this.rt.width * this.rt.height * 0.35 ? Math.max(H, this.rt.height) : H;
      this.rt?.dispose(); this.rt = sceneRT(nw, nh, { samples: this.samples }); this.material.uniforms.tR.value = this.rt.texture;
    }
    const c = this.camera, up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion), fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion), n = this.normal;
    c.position.copy(this.reflectPoint(eye)); const rf = v => v.addScaledVector(n, -2 * v.dot(n)); rf(up); rf(fwd);
    c.up.copy(up); c.lookAt(c.position.clone().add(fwd)); c.updateMatrixWorld(); c.near = camera.near; c.far = camera.far;
    // reflection flips left and right: mirror the rectangle, then blow it up to fill the target
    const x0 = -q.x1, x1 = -q.x0, sx = 2 / (x1 - x0), sy = 2 / (q.y1 - q.y0), M = new THREE.Matrix4().set(sx, 0, 0, -(x0 + x1) / (x1 - x0), 0, sy, 0, -(q.y0 + q.y1) / (q.y1 - q.y0), 0, 0, 1, 0, 0, 0, 0, 1);
    const P = c.projectionMatrix.multiplyMatrices(M, camera.projectionMatrix);
    // near plane = glass, so nothing behind it shows up
    const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, this.point).applyMatrix4(c.matrixWorldInverse), cp = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant - 0.002);
    const Pi = P.clone().invert(), I = Pi.elements, col = i => I[i] * cp.x + I[i + 1] * cp.y + I[i + 2] * cp.z + I[i + 3] * cp.w;
    const Q = new THREE.Vector4(Math.sign(col(0)), Math.sign(col(4)), 1, 1).applyMatrix4(Pi); cp.multiplyScalar(2 / cp.dot(Q));
    const e = P.elements; e[2] = cp.x - e[3]; e[6] = cp.y - e[7]; e[10] = cp.z - e[11]; e[14] = cp.w - e[15];
    c.projectionMatrixInverse.copy(P).invert();
    const s = [w / this.rt.width, h / this.rt.height];
    this.uTex.set(0.5 * s[0], 0, 0, 0.5 * s[0], 0, 0.5 * s[1], 0, 0.5 * s[1], 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(P).multiply(c.matrixWorldInverse);
    const r = this.renderer, vis = this.mesh.visible, auto = r.autoClear; this.mesh.visible = false;
    this.rt.viewport.set(0, 0, w, h); this.rt.scissor.set(0, 0, w, h); this.rt.scissorTest = true;
    r.setRenderTarget(this.rt); r.autoClear = true; r.render(this.scene, c); discard(r, this.rt); r.autoClear = auto; this.mesh.visible = vis;
    this.size = [w, h]; this.unseen = 0; return this.visible = true;
  }
}
