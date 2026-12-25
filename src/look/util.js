import * as THREE from 'three';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const minJerk = t => { t = clamp(t); return t * t * t * (10 + t * (6 * t - 15)); };
/** Frame-rate independent exponential approach. */
export const damp = (a, b, tau, dt) => tau <= 0 ? b : b + (a - b) * Math.exp(-dt / tau);
export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2831853 * Math.random());
/** Log-normal draw around a median; used for every waiting time, so nothing becomes a rhythm. */
export const around = (median, spread = 0.35) => median * Math.exp(gauss() * spread);

const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
/** Smooth 1D noise in -1..1. */
export function noise1(x, seed = 0) {
  const i = Math.floor(x), f = x - i, u = f * f * f * (f * (f * 6 - 15) + 10);
  return (hash(i + seed * 57.3) * (1 - u) + hash(i + 1 + seed * 57.3) * u) * 2 - 1;
}
export const fbm1 = (x, seed) => noise1(x, seed) * 0.6 + noise1(x * 2.17 + 9, seed + 3) * 0.28 + noise1(x * 4.6 + 4, seed + 7) * 0.12;

/** Critically damped spring; tracks a moving goal without overshoot unless zeta < 1. */
export class Spring {
  constructor(x = 0, time = 0.3, zeta = 1) { this.x = x; this.v = 0; this.time = time; this.zeta = zeta; }
  step(goal, dt, time = this.time) {
    const w = 4.6 / Math.max(time, 1e-3), z = this.zeta;
    let left = Math.min(dt, 0.1);
    while (left > 1e-6) {
      const h = Math.min(left, 1 / 240);
      this.v += (w * w * (goal - this.x) - 2 * z * w * this.v) * h;
      this.x += this.v * h; left -= h;
    }
    return this.x;
  }
  set(x) { this.x = x; this.v = 0; return x; }
}

const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
tri.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
const flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

export const FS_VERT = /* glsl */`out vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Fullscreen pass. Uniform values are plain; textures are set by the caller. */
export class Pass {
  constructor(fragmentShader, uniforms = {}, opts = {}) {
    this.uniforms = {};
    for (const k in uniforms) this.uniforms[k] = { value: uniforms[k] };
    this.material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: FS_VERT, fragmentShader, uniforms: this.uniforms,
      depthTest: false, depthWrite: false, toneMapped: false, ...opts
    });
    this.mesh = new THREE.Mesh(tri, this.material); this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.mesh); this.scene.matrixWorldAutoUpdate = false; this.cam = flatCam;
  }
  render(renderer, target, values) {
    if (values) for (const k in values) this.uniforms[k].value = values[k];
    renderer.setRenderTarget(target); renderer.render(this.scene, flatCam);
  }
  dispose() { this.material.dispose(); }
}

/*
 * Anti-aliasing that knows about bright light. Averaging the samples of a pixel in plain light values lets one
 * sample of a sunlit window win from three samples of hair: white crumbs along every strand. So scene buffers hold
 * c / (1 + max c), the samples are averaged like that, and the first pass that reads them turns it back.
 */
// not-a-number is recognised by its bits: a plain comparison is optimised away by some drivers
export const HDR_IN = `bool notFinite(vec3 c){ uvec3 b=floatBitsToUint(c)&uvec3(0x7f800000u); return b.x==0x7f800000u||b.y==0x7f800000u||b.z==0x7f800000u; }
vec3 hdrIn(vec3 c){ if(notFinite(c)) return vec3(0.); c=max(c,0.); float m=max(c.r,max(c.g,c.b)); return c/(1.+m); }`;
export const HDR_OUT = `vec3 hdrOut(vec3 c){ return c/(1.-min(max(c.r,max(c.g,c.b)),.96)); }`;
/** Every three.js material that ends with <colorspace_fragment> writes that form into targets made by sceneRT(). */
export function patchOutput() {
  const C = THREE.ShaderChunk, a = C.colorspace_pars_fragment; if (a.includes('hdrIn')) return;
  C.colorspace_pars_fragment = a.replace(/vec4 sRGBTransferOETF\([^)]*\)\s*\{[^}]*\}/, HDR_IN + '\nvec4 sRGBTransferOETF( in vec4 value ) { return vec4( hdrIn( value.rgb ), value.a ); }');
  if (!C.colorspace_pars_fragment.includes('hdrIn')) console.warn('look: output chunk not recognised');
}
/** The samples have been averaged and nobody reads them or their depth again: the graphics card need not write them to memory. */
export function discard(renderer, rt) {
  const gl = renderer.getContext(), f = renderer.properties.get(rt).__webglMultisampledFramebuffer; if (!f) return;
  renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, f); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
}
export function sceneRT(w, h, o) { const t = makeRT(w, h, { depthBuffer: true, resolveDepthBuffer: false, colorSpace: THREE.SRGBColorSpace, ...o }); t.isXRRenderTarget = true; return t; }

export function makeRT(w, h, o = {}) {
  const t = new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), {
    type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    depthBuffer: false, stencilBuffer: false, generateMipmaps: false, colorSpace: THREE.NoColorSpace, ...o
  });
  return t;
}

/** GPU time per named section, with EXT_disjoint_timer_query_webgl2 (one section open at a time). */
export class GpuTimer {
  constructor(gl) { this.gl = gl; this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.open = null; this.pending = []; this.ms = {}; this.raw = {}; this.enabled = true; }
  begin(name) { if (!this.ext || !this.enabled || this.open || this.pending.length > 80) return; const q = this.gl.createQuery(); this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q); this.open = { name, q }; }
  end(name) { if (!this.open || (name && this.open.name !== name)) return; this.gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.pending.push(this.open); this.open = null; }
  poll() {
    if (!this.ext) return;
    const gl = this.gl, bad = gl.getParameter(this.ext.GPU_DISJOINT_EXT);
    while (this.pending.length) {
      const p = this.pending[0]; if (!gl.getQueryParameter(p.q, gl.QUERY_RESULT_AVAILABLE)) break;
      const v = gl.getQueryParameter(p.q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(p.q); this.pending.shift();
      if (bad || v > 500) continue;
      this.ms[p.name] = this.ms[p.name] === undefined ? v : this.ms[p.name] * 0.92 + v * 0.08;
      (this.raw[p.name] ??= []).push(v); if (this.raw[p.name].length > 240) this.raw[p.name].shift();
    }
  }
  /** Median and 95th percentile per section over the last samples. */
  summary() {
    const o = {}; for (const k in this.raw) { const a = [...this.raw[k]].sort((x, y) => x - y); if (a.length) o[k] = { median: +a[a.length >> 1].toFixed(2), p95: +a[Math.floor(a.length * 0.95)].toFixed(2), n: a.length }; } return o;
  }
  clear() { this.raw = {}; }
}

export function disposeTree(o) {
  o.traverse(n => { n.geometry?.dispose(); for (const m of [].concat(n.material || [])) { for (const k in m) m[k]?.isTexture && m[k].dispose(); m.dispose(); } });
}
