import * as THREE from 'three';
import { loadPacked, open, wake, texturesOf } from './pictures.js';
import { buiten } from './buiten.js';
import { lightRadius } from './shadows.js';
import { UV_LAYER } from './skin.js';
import { Pass } from './util.js';

export const KEY_BOX = { width: 1.5, depth: 4 };
export const HEAD = new THREE.Vector3(0, 1.25, 0);

/** Loads a GLB, or gives null when the file is not there yet. packed: its pictures stay packed until somebody opens or wakes them (pictures.js); keep: and they can be put to sleep again. */
export async function tryGLB(url, onProgress, { packed = false, keep = false } = {}) {
  try {
    const g = await loadPacked(url, onProgress, { keep }); if (!packed) await open(texturesOf(g.scene)); return g;
  } catch (e) { console.info('look: ' + url.split('/').pop() + ' not available, using a stand-in'); return null; }
}

const rounded = (w, h, d, r = 0.02) => {
  const s = new THREE.Shape(), x = -w / 2 + r, y = -h / 2 + r, W = w - 2 * r, H = h - 2 * r;
  s.absarc(x, y, r, Math.PI, 1.5 * Math.PI); s.absarc(x + W, y, r, 1.5 * Math.PI, 2 * Math.PI); s.absarc(x + W, y + H, r, 0, Math.PI / 2); s.absarc(x, y + H, r, Math.PI / 2, Math.PI);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelSize: r * 0.4, bevelThickness: r * 0.4, bevelSegments: 3, curveSegments: 6 }); g.translate(0, 0, -d / 2); return g;
};

/** Plain room with the right layout, for as long as assets/salon.glb is missing. */
function standInRoom() {
  const G = new THREE.Group(); G.name = 'salon_standin';
  const M = (c, r = 0.8, m = 0, x = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...x });
  const add = (g, m, x, y, z, ry = 0, p = G, name = '') => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.y = ry; o.name = name; o.receiveShadow = true; p.add(o); return o; };
  const wall = M('#cdb9a6', 0.92), wood = M('#7b5337', 0.45), brass = M('#b48a4a', 0.28, 1), marble = M('#e6e0d8', 0.22);
  add(new THREE.PlaneGeometry(4.6, 4.5).rotateX(-Math.PI / 2), wood, 0, 0, -0.9);
  add(new THREE.PlaneGeometry(4.6, 4.5).rotateX(Math.PI / 2), M('#efe7dd', 0.95), 0, 3.2, -0.9);
  add(new THREE.PlaneGeometry(4.6, 3.2), wall, 0, 1.6, -3.15); add(new THREE.PlaneGeometry(4.6, 3.2), wall, 0, 1.6, 1.34, Math.PI);
  add(new THREE.PlaneGeometry(4.5, 3.2), wall, -2.3, 1.6, -0.9, Math.PI / 2); add(new THREE.PlaneGeometry(4.5, 3.2), wall, 2.3, 1.6, -0.9, -Math.PI / 2);
  const sky = new THREE.MeshBasicMaterial({ color: new THREE.Color(7.5, 8.4, 9.6) });
  for (const [x, z, r] of [[1.15, -3.13, 0], [2.28, -1.75, -Math.PI / 2], [2.28, 0.0, -Math.PI / 2]]) {
    add(new THREE.PlaneGeometry(1.05, 2.2), sky, x, 1.65, z, r);
    const n = new THREE.Vector3(0, 0, 0.02).applyAxisAngle(new THREE.Vector3(0, 1, 0), r);
    for (const k of [-0.36, 0, 0.36]) { const t = new THREE.Vector3(k, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), r); add(new THREE.BoxGeometry(0.03, 2.2, 0.03), M('#f3ede4', 0.6), x + n.x + t.x, 1.65, z + n.z + t.z, r); }
    for (const k of [-0.55, 0, 0.55]) add(new THREE.BoxGeometry(1.05, 0.03, 0.03), M('#f3ede4', 0.6), x + n.x, 1.65 + k, z + n.z, r);
  }
  const mir = add(new THREE.PlaneGeometry(0.86, 1.3), M('#ffffff', 0.05, 1), 0, 1.5, 1.25, Math.PI, G, 'mirror_glass');
  add(rounded(0.96, 1.4, 0.05, 0.03), brass, 0, 1.5, 1.305); add(rounded(1.5, 0.05, 0.34, 0.012), marble, 0, 0.8, 1.17); add(rounded(1.4, 0.7, 0.3, 0.02), wood, 0, 0.42, 1.2);
  const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 6.4, 4.0) });
  for (const x of [-0.62, 0.62]) { add(new THREE.CapsuleGeometry(0.035, 0.26, 8, 20), lamp, x, 1.72, 1.24); add(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 24), brass, x, 1.55, 1.24); }
  for (const [x, z, h, c] of [[-1.7, -2.7, 1.9, '#5d3b2a'], [-0.9, -3.0, 0.9, '#46584c'], [-2.05, -0.9, 1.5, '#6b4a36'], [0.2, -2.95, 0.55, '#8d5a4a']]) add(rounded(0.55, h, 0.4, 0.03), M(c, 0.6), x, h / 2, z);
  const chair = new THREE.Group(); chair.name = 'chair'; G.add(chair); const leather = M('#5a2f22', 0.42);
  add(rounded(0.52, 0.56, 0.1, 0.05), leather, 0, 0.74, -0.27, 0, chair); add(rounded(0.54, 0.12, 0.52, 0.05), leather, 0, 0.5, 0, 0, chair);
  for (const s of [-1, 1]) add(rounded(0.07, 0.05, 0.42, 0.02), leather, s * 0.31, 0.69, -0.03, 0, chair);
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 32), brass, 0, 0.24, 0, 0, chair); add(new THREE.CylinderGeometry(0.29, 0.31, 0.035, 48), brass, 0, 0.018, 0, 0, chair);
  G.traverse(o => { if (o.isMesh && o.parent === chair) o.castShadow = true; });
  return { group: G, chair, mirror: mir };
}

/** The baked light, brought to the exposure the client is lit for. */
const ROOM_GAIN = 1.7;

/** Pixels of a texture, small, as numbers. */
function peek(tex, w = 32, h = 32) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(tex.image, 0, 0, w, h); return x.getImageData(0, 0, w, h); }
function finishMaterial(m) {
  if (m.userData.look) return; m.userData.look = 1; for (const k of ['map', 'emissiveMap', 'normalMap']) if (m[k]) m[k].anisotropy = 8;
  if (m.transparent && m.opacity < 0.3) m.depthWrite = false;
  if (m.emissiveMap) {
    m.emissiveIntensity *= ROOM_GAIN;
    // net curtains whose light did not make it into the file: daylight through thin cloth, folds from the occlusion map
    if (/sheer|vitrage/.test(m.name) && Math.max(...peek(m.emissiveMap).data.filter((v, i) => i % 4 < 3)) < 20) {
      const src = m.roughnessMap || m.aoMap; m.emissive.setRGB(1.0, 0.95, 0.87); m.emissiveIntensity = 1.55; m.emissiveMap = null;
      if (src) { const d = peek(src, 1024, 1024), c = document.createElement('canvas'); c.width = c.height = 1024; for (let i = 0; i < d.data.length; i += 4) d.data[i] = d.data[i + 1] = d.data[i + 2] = 255 * (0.32 + 0.68 * Math.pow(d.data[i] / 255, 1.6)); c.getContext('2d').putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.flipY = src.flipY; t.channel = src.channel; t.wrapS = src.wrapS; t.wrapT = src.wrapT; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; m.emissiveMap = t; }
      m.opacity = 0.78; m.depthWrite = false;
    }
  } else if (m.emissive && m.emissive.r + m.emissive.g + m.emissive.b > 0.1) {   // lamps
    if (!/globe/.test(m.name)) { m.side = THREE.DoubleSide; m.emissiveIntensity *= 1.4; return; }
    // opal glass is brightest where you look straight into it, or a globe turns into a white disc
    m.emissiveIntensity *= 0.62; m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= mix( vec3( 0.34, 0.27, 0.20 ), vec3( 1.0 ), pow( saturate( dot( normalize( vNormal ), normalize( vViewPosition ) ) ), 1.5 ) );'); }; m.customProgramCacheKey = () => 'look-globe';
  }
}

/** One more shader change on top of what a material has already. */
export function also(m, name, change) { const f = m.onBeforeCompile, key = m.customProgramCacheKey; m.onBeforeCompile = (s, r) => { f.call(m, s, r); change(s); }; m.customProgramCacheKey = () => key.call(m) + name; m.needsUpdate = true; }

/** The fill light stands in for the wall beside her and is there for her alone: on the baked room it would only leave a grey sheen on floor and drawers. */
function noFill(m) {
  if (m.userData.noFill || !m.emissiveMap) return; m.userData.noFill = 1;
  also(m, 'look-no-fill', s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\t#if ( UNROLLED_LOOP_INDEX >= NUM_DIR_LIGHT_SHADOWS )\n\t\t\tdirectLight.color = vec3( 0.0 );\n\t\t#endif')); });
}

/** How much of the two suns reaches somebody who walks: the wall between the salon and the hall is not in the shadow picture. sun: { value: 0..1 }. */
export function sunFor(m, sun) {
  if (!m?.isMeshStandardMaterial || m.userData.sunFor) return; m.userData.sunFor = 1;
  also(m, 'look-sun-for', s => { s.uniforms.uSunFor = sun; s.fragmentShader = 'uniform float uSunFor;\n' + s.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= uSunFor;')); });
}

/** Room, chair, mirror glass and the bounds a camera has to respect. */
/** later: a list. Then the pictures come over while the rest goes on, and the promise of that is put in the list. */
export async function loadRoom({ url, onProgress, renderer, later }) {
  const glb = await tryGLB(url, onProgress, { packed: true }); let R;
  if (glb) {
    const g = glb.scene; g.name = 'salon'; let mirror = null, chair = null; const cand = [];
    g.traverse(o => {
      const n = o.name.toLowerCase();
      if (!chair && /chair|stoel/.test(n) && !/wait|side|arm/.test(n)) chair = o;
      if (o.isMesh && /mirror|spiegel/.test(n + ' ' + (o.material?.name || '').toLowerCase()) && !/frame|lijst|edge|back|wall|wand|mould|panel|hand/.test(n)) cand.push(o);
    });
    await open(texturesOf({ traverse: f => g.traverse(o => { if ([].concat(o.material || []).some(m => /sheer|vitrage/.test(m.name))) f(o); }) }));   // finishMaterial reads these
    g.updateMatrixWorld(true); const size = new THREE.Vector3(), c = new THREE.Vector3();
    let best = 0; for (const o of cand) { const b = new THREE.Box3().setFromObject(o); b.getSize(size); b.getCenter(c); const a = size.x * size.y * (/glass|glas|plane/.test(o.name.toLowerCase()) ? 3 : 1); if (size.z < 0.06 && size.x < 2 && Math.abs(c.z - 1.25) < 0.15 && a > best) { best = a; mirror = o; } }
    // light is baked into the room: only the chair, which turns, takes part in the live shadows
    const inChair = o => { for (let p = o; p; p = p.parent) if (p === chair) return true; return false; }; let base = null;
    g.traverse(o => {
      if (inChair(o) && !base && /base|voet|plate/.test(o.name.toLowerCase())) base = o; if (!o.isMesh) return; const live = inChair(o); o.castShadow = o.receiveShadow = live;
      for (const m of [].concat(o.material)) { finishMaterial(m); if (!live) noFill(m); if (m.transparent) o.renderOrder = m.opacity < 0.3 ? 1 : 2; }
    });
    if (renderer) { const w = wake(renderer, texturesOf(g)); if (later) later.push(w); else await w; } buiten(g); R = { group: g, chair, chairBase: base, mirror, real: true };
  } else R = { ...standInRoom(), real: false };
  R.group.updateMatrixWorld(true);
  R.bounds = new THREE.Box3(new THREE.Vector3(-2.2, 0.25, -3.0), new THREE.Vector3(2.12, 3.0, 1.1));
  return R;
}

export function makeLights(scene, { shadowSize = 2048, rimShadow = true } = {}) {
  const key = new THREE.DirectionalLight(new THREE.Color(1.0, 0.925, 0.84), 3.0), rim = new THREE.DirectionalLight(new THREE.Color(1.0, 0.90, 0.76), 3.2);
  const keyDir = new THREE.Vector3(0.62, 0.62, 0.72).normalize(), rimDir = new THREE.Vector3(0.7357, 0.3584, -0.5748).normalize();
  const set = (l, d, size, box, angle, on) => {
    l.target.position.set(0, 1.08, 0); l.position.copy(l.target.position).addScaledVector(d, box.depth / 2); scene.add(l, l.target); l.layers.enable(UV_LAYER); l.target.layers.enable(UV_LAYER);
    l.castShadow = on; const c = l.shadow.camera; c.left = c.bottom = -box.width / 2; c.right = c.top = box.width / 2; c.near = 0.01; c.far = box.depth; l.shadow.mapSize.set(size, size);
    l.shadow.radius = lightRadius(box.width, box.depth, angle); l.shadow.bias = -0.0003; l.shadow.normalBias = 0.0009; c.updateProjectionMatrix();
  };
  set(key, keyDir, shadowSize, KEY_BOX, 13, true); set(rim, rimDir, shadowSize >> 1, KEY_BOX, 3.5, rimShadow);
  key.name = 'key'; rim.name = 'rim'; key.shadow.intensity = 0.82;   // the panel is not her only light: its shadow never goes quite dark
  // light coming back from the wall on her right, so that side can be cut too while the window is behind it
  const fill = new THREE.DirectionalLight(new THREE.Color(1.0, 0.86, 0.72), 0.86); fill.name = 'fill'; fill.target.position.set(0, 1.08, 0); fill.position.set(-1.05, 1.62, 1.15); fill.castShadow = false;
  scene.add(fill, fill.target); fill.layers.enable(UV_LAYER); fill.target.layers.enable(UV_LAYER);
  // the lit panel that shows up as the catchlight in her eyes: tall and soft, where the key light comes from
  const centre = new THREE.Vector3().copy(HEAD).addScaledVector(keyDir, 1.9), w = new THREE.Vector3(0, 1, 0).cross(keyDir).normalize(), v = keyDir.clone().cross(w).normalize();
  return { key, rim, fill, keyDir, rimDir, panel: { centre, u: w.multiplyScalar(0.36), v: v.multiplyScalar(0.55), strength: 5.5 } };
}

/** Image-based light: the salon's own panorama, or a capture of the room itself. */
// keep: the maker stays until `done()`. three.js makes a second one for the picture in the polished steel, and as long as the first is there that one gets its shaders for nothing.
export async function makeEnvironment({ renderer, scene, base, hide = [], room, prefer = 'jpg', keep = false }) {
  const pm = new THREE.PMREMGenerator(renderer); let tex = null, kind = 'captured';
  const hdr = async () => {
    const A = await import('three/addons/loaders/HDRLoader.js'), t = await new A.HDRLoader().loadAsync(base + 'salon_env.hdr');
    t.mapping = THREE.EquirectangularReflectionMapping; tex = pm.fromEquirectangular(t).texture; t.dispose(); kind = 'salon_env.hdr';
  };
  // The picture file holds the light divided by 8, so that bright windows fit in it. The factor goes back in here, in the
  // light itself, and everything that uses the environment gets the same light by either road.
  const picture = async () => {
    const t = await new THREE.TextureLoader().loadAsync(base + 'salon_env.jpg'); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
    const rt = new THREE.WebGLRenderTarget(t.image.width, t.image.height, { type: THREE.HalfFloatType, depthBuffer: false }); rt.texture.mapping = THREE.EquirectangularReflectionMapping;
    const p = new Pass('in vec2 vUv; out vec4 o; uniform sampler2D tP; void main(){ o = vec4( texture( tP, vUv ).rgb * 8.0, 1.0 ); }', { tP: t }); p.render(renderer, rt); renderer.setRenderTarget(null);
    tex = pm.fromEquirectangular(rt.texture).texture; rt.dispose(); t.dispose(); p.dispose(); kind = 'salon_env.jpg';
  };
  if (room.real) for (const load of prefer === 'hdr' ? [hdr, picture] : [picture, hdr]) { try { await load(); break; } catch { /* the other file */ } }
  if (!tex) {
    const was = hide.map(o => o.visible); hide.forEach(o => { o.visible = false; });
    const amb = new THREE.AmbientLight(0xffe9d2, 0.55), pt = new THREE.PointLight(0xdfe9ff, 9, 9, 2), pt2 = new THREE.PointLight(0xffd2a0, 3, 6, 2); pt.position.set(1.7, 1.9, -1.6); pt2.position.set(0, 1.9, 0.9); scene.add(amb, pt, pt2);
    tex = pm.fromScene(scene, 0.02, 0.05, 20, { position: HEAD }).texture; scene.remove(amb, pt, pt2); hide.forEach((o, i) => { o.visible = was[i]; });
  }
  const done = () => pm.dispose(); if (!keep) done(); return { texture: tex, kind, done };
}

/**
 * The sun patch on the mirror wall (and on the skirting under it, wall_mirror_skirting) is baked without anybody in it. The
 * only shadow of the client there is this one: where the live shadow map of the sun is covered by her as she really is, hair
 * and all, the baked sun goes down to the level of the wall beside it. 0.062 is that level, between shade and sun in the
 * emissive pictures of all wall_mirror* materials: it belongs to the baked files, do not change one without the other.
 * Only pixels inside the sun patch look anything up. Call the returned function once per frame.
 */
export function sunOnWall(room, sun) {
  const U = { tSun: { value: null }, mSun: { value: sun.shadow.matrix }, uSunOn: { value: 0 } }; let found = 0;
  if (room.real) room.group.traverse(o => {
    if (!o.isMesh || !/^wall_mirror/.test(o.name)) return;
    for (const m of [].concat(o.material)) {
      if (!m.emissiveMap || m.userData.sun) continue; m.userData.sun = 1; found++;
      also(m, 'look-sun', s => {
        Object.assign(s.uniforms, U);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSunP;').replace('#include <project_vertex>', '#include <project_vertex>\n\tvSunP = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSunP; uniform sampler2D tSun; uniform mat4 mSun; uniform float uSunOn;')
          .replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
	#ifdef USE_EMISSIVEMAP
	{
		float lum = dot( emissiveColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ), sunny = step( 0.062, lum ) * uSunOn;
		if ( sunny > 0.0 ) {
			vec4 c = mSun * vec4( vSunP, 1.0 ); vec2 e = min( c.xy, 1.0 - c.xy );
			if ( min( e.x, e.y ) > 0.02 ) {
				vec2 j = fract( sin( vec2( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ), dot( gl_FragCoord.xy, vec2( 39.346, 11.135 ) ) ) ) * 43758.5453 ) - 0.5; float cover = 0.0;
				for ( int y = - 2; y <= 2; y ++ ) for ( int x = - 2; x <= 2; x ++ ) cover += step( unpackRGBAToDepth( textureLod( tSun, c.xy + ( vec2( float( x ), float( y ) ) + j ) * 0.0048, 0.0 ) ), min( c.z, 0.999 ) );
				float down = min( 1.0, 0.062 / lum );   // without the sun the wall is cooler too
				totalEmissiveRadiance *= mix( vec3( 1.0 ), down * mix( vec3( 0.937, 0.998, 1.217 ), vec3( 1.0 ), smoothstep( 0.8, 1.0, down ) ), sunny * smoothstep( 0.0, 1.0, cover / 25.0 ) );
			}
		}
	}
	#endif`);
      });
    }
  });
  return () => { if (!found) return; const t = sun.castShadow ? sun.shadow.map?.texture : null; U.tSun.value = t || null; U.uSunOn.value = t ? 1 : 0; };
}
