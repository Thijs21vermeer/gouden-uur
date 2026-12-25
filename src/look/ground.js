import * as THREE from 'three';
import { Pass, makeRT } from './util.js';

const LAYER = 27, SIZE = 2.6, HIGH = 1.2;
const SOFT = /* glsl */`in vec2 vUv; out vec4 o; uniform sampler2D tC; uniform vec2 uDir;
void main(){ vec3 s=vec3(0.); float w=0.; for(int i=-16;i<=16;i++){ float x=float(i)/16.*2.4, g=exp(-.5*x*x); s+=g*vec3(texture(tC,vUv+uDir*x*.011).x,texture(tC,vUv+uDir*x*.055).y,texture(tC,vUv+uDir*x*.17).z); w+=g; } o=vec4(s/w,1.); }`;

/**
 * Soft shadow under chair and client. The floor's own light is baked without them and takes no live shadows, so once,
 * at load, everything above it is seen from below: close things darken a small sharp patch, high things a wide faint one.
 */
export function groundShadow(renderer, scene, objects) {
  const N = 512, a = makeRT(N, N, { depthBuffer: true }), b = makeRT(N, N), c = makeRT(N, N);
  const seen = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, vertexShader: `#include <common>
      #include <morphtarget_pars_vertex>
      #include <skinning_pars_vertex>
      void main(){
      #include <begin_vertex>
      #include <skinbase_vertex>
      #include <skinning_vertex>
      #include <project_vertex>
      }`,
    fragmentShader: `void main(){ float h=gl_FragCoord.z*${HIGH.toFixed(2)}; gl_FragColor=vec4(exp(-h/.05),exp(-h/.22),exp(-h/1.1),1.); }`
  });
  const cam = new THREE.OrthographicCamera(-SIZE / 2, SIZE / 2, SIZE / 2, -SIZE / 2, 0, HIGH); cam.up.set(0, 0, 1); cam.position.set(0, -0.004, 0); cam.lookAt(0, 1, 0); cam.layers.set(LAYER); cam.updateMatrixWorld();
  const list = []; for (const o of objects) o?.traverse(m => { if (m.isMesh && m.layers.isEnabled(0)) list.push(m); }); list.forEach(m => m.layers.enable(LAYER));
  const old = { over: scene.overrideMaterial, bg: scene.background, auto: renderer.autoClear, colour: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), sm: renderer.shadowMap.needsUpdate };
  scene.overrideMaterial = seen; scene.background = null; renderer.autoClear = true; renderer.shadowMap.needsUpdate = false; renderer.setClearColor(0, 1); scene.updateMatrixWorld();
  renderer.setRenderTarget(a); renderer.render(scene, cam);
  scene.overrideMaterial = old.over; scene.background = old.bg; list.forEach(m => m.layers.disable(LAYER));
  const blur = new Pass(SOFT, { tC: null, uDir: null }), k = 1 / SIZE; blur.render(renderer, b, { tC: a.texture, uDir: new THREE.Vector2(k, 0) }); blur.render(renderer, c, { tC: b.texture, uDir: new THREE.Vector2(0, k) });
  renderer.setRenderTarget(null); renderer.autoClear = old.auto; renderer.setClearColor(old.colour, old.alpha); renderer.shadowMap.needsUpdate = old.sm; a.dispose(); b.dispose(); blur.dispose(); seen.dispose();
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { tC: { value: c.texture }, uAmount: { value: 1 } },
    vertexShader: 'varying vec2 vU; void main(){ vU=vec2(uv.x,1.-uv.y); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vU; uniform sampler2D tC; uniform float uAmount; void main(){ vec3 s=texture2D(tC,vU).xyz; vec2 e=min(vU,1.-vU); float dark=1.-(1.-.72*s.x)*(1.-.62*s.y)*(1.-.95*s.z); gl_FragColor=vec4(.012,.007,.004,dark*uAmount*smoothstep(0.,.08,min(e.x,e.y)));
      #include <colorspace_fragment>
    }`
  }));
  plane.name = 'ground_shadow'; plane.position.y = 0.003; plane.renderOrder = 1; plane.castShadow = plane.receiveShadow = false; plane.raycast = () => {}; scene.add(plane); return plane;
}
