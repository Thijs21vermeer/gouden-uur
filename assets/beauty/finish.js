// Finish for the beauty tools after loading: polished steel and clear glass. Call it once per loaded file:
//   import { finish } from '../../assets/beauty/finish.js';  await finish(gltf.scene, scene);
// Steel gets a reflection picture of its own (our room, neutral, bright windows). Glass keeps its full reflections where it is
// transparent, gets darker towards the rim, and needs no transmission pass, so it costs nothing extra.
// The light of the loupe lamp is in ringlight.js, on its own.
import * as THREE from 'three';
const BASE = new URL('.', import.meta.url).href; let env = null;
const picture = () => env ||= new THREE.TextureLoader().loadAsync(BASE + 'steel_env.jpg').then(t => { t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; return t; });

const GLASS = {   // clear: how much it hides when you look straight through, rim: how much at the edge, tint: colour of the thick edge
  glass_clear: { clear: .05, rim: .62, tint: [.10, .125, .105], power: 2.2 },
  lens_glass: { clear: .02, rim: .40, tint: [.10, .13, .12], power: 3.0 },
  serum_liquid: { clear: .66, rim: .96, tint: null, power: 1.4 },
};
function glass(m, g) {
  m.transparent = true; m.depthWrite = false; m.roughness = Math.min(m.roughness, .035);
  m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      float gRim = pow( 1. - clamp( abs( dot( normalize( normal ), normalize( vViewPosition ) ) ), 0., 1. ), ${g.power.toFixed(2)} );
      #ifdef USE_COLOR_ALPHA
        float gThick = clamp( vColor.a * 1.6, 0., 1. );
      #else
        float gThick = .5;
      #endif
      float gA = mix( ${g.clear.toFixed(3)} + ${g.tint ? '.16' : '0.'} * gThick, ${g.rim.toFixed(3)}, gRim );
      vec3 gBody = ${g.tint ? `vec3( ${g.tint.join(', ')} ) * ( .35 + totalDiffuse )` : 'totalDiffuse * mix( 1.25, .55, gRim )'};
      gl_FragColor = vec4( gBody * gA + totalSpecular + totalEmissiveRadiance, clamp( gA + max( totalSpecular.r, max( totalSpecular.g, totalSpecular.b ) ) * .35, 0., 1. ) );`);
  };
  m.customProgramCacheKey = () => 'beauty' + m.name; m.needsUpdate = true;
}
export async function finish(root, scene, { steel = 1, scale = 5.5 } = {}) {
  const t = await picture(), k = (scene?.environmentIntensity ?? 1) * scale * .5, done = new Set();
  root.traverse(o => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) {
      if (done.has(m)) continue; done.add(m); const n = m.name.replace(/\.\d+$/, '');
      if (/_(steel|knurl|polish)$/.test(n) || GLASS[n]) { m.envMap = t; m.envMapIntensity = k * steel * (n === 'serum_liquid' ? .35 : 1); }
      if (GLASS[n]) glass(m, GLASS[n]);
    }
    if (/glass_clear|serum_liquid|lens_glass/.test([].concat(o.material)[0].name)) { o.castShadow = false; o.renderOrder = /liquid/.test(o.name) ? 2 : 3; }
  });
  return root;
}

export { ringLight } from './ringlight.js';
