// hal.js: the reception hall behind the green door. The room and its light are baked (blender/zaak); here it is hung in the scene of the salon.
//   const hal = await loadHal({ renderer, scene, assets, onProgress })
//   { group, deuren: { groen, straat } with open(0..1), spullen: { name: Object3D }, koopbaar: [names], toon(name, on), bord(open), bel(), spiegel, licht, dispose() }
import * as THREE from 'three';
import { tryGLB } from '../look/room.js';
import { wake, texturesOf } from '../look/pictures.js';
import { AANRAAK } from '../tel/telefoon.js';

const D = Math.PI / 180, V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Same exposure as the baked light of the salon (room.js). */
const GAIN = 1.7;
/** The hall itself, for reflections: smallest and largest corner, and where they are seen from. */
const LAAG = V(-7.2, 0, -3.15), HOOG = V(-2.47, 3.25, 1.33), MIDDEN = V(-4.7, 1.55, -1.25);
/** What can be bought -> the pieces it is made of in the file. */
const KOOP = {
  koffiemachine: ['koffiemachine', 'schaduw_koffiemachine'], grote_plant: ['grote_plant', 'schaduw_grote_plant'], bank2: ['bank2', 'schaduw_bank2'],
  schilderijen: ['schilderijen', 'schaduw_schilderijen'], platenspeler: ['platenspeler', 'platenspeler_plaat', 'schaduw_platenspeler'], vloerkleed_salon: ['kleed_salon'], kroonluchter_hal: ['kroonluchter_hal', 'kroonluchter_hal_bol']
};

function extra(m, name, change) { const f = m.onBeforeCompile, key = m.customProgramCacheKey; m.onBeforeCompile = (s, r) => { f.call(m, s, r); change(s); }; m.customProgramCacheKey = () => key.call(m) + name; m.needsUpdate = true; }
/** The lamps of the salon do not shine through the wall: only what was baked, and reflections. */
const noSun = m => extra(m, 'hal-no-sun', s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replaceAll('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color = vec3( 0.0 );')); });

function finish(m) {
  if (m.userData.hal) return m; m.userData.hal = 1; for (const k of ['map', 'emissiveMap', 'normalMap']) if (m[k]) m[k].anisotropy = 8;
  if (m.name.startsWith('schaduw')) {   // contact shadow of something that was bought: how much light it takes away
    const a = m.emissiveMap; return new THREE.MeshBasicMaterial({ name: 'hal_schaduw', color: 0x000000, alphaMap: a, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  }
  if (m.transparent && m.opacity < 0.3) m.depthWrite = false;
  if (m.emissiveMap) { m.emissiveIntensity *= GAIN; if (/^h_(jas|gordijn|vitrage|kleed)/.test(m.name)) m.userData.glans = 0.4; noSun(m); return m; }   // cloth hardly shines
  if (/globe/.test(m.name)) {   // opal glass is brightest where you look straight into it
    m.emissiveIntensity *= 0.62; m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= mix( vec3( 0.34, 0.27, 0.20 ), vec3( 1.0 ), pow( saturate( dot( normalize( vNormal ), normalize( vViewPosition ) ) ), 1.5 ) );'); }; m.customProgramCacheKey = () => 'look-globe';
  } else if (/strip/.test(m.name)) { m.side = THREE.DoubleSide; m.emissiveIntensity *= 1.4; }
  noSun(m); return m;
}

/** A looking glass that shows a picture of the hall taken from its own place, put back on the walls so that it moves along with you. */
function glass(texture) {
  return new THREE.ShaderMaterial({
    name: 'hal_spiegelbeeld', uniforms: { tC: { value: texture }, uLo: { value: LAAG }, uHi: { value: HOOG }, uAt: { value: V(0, 0, 0) }, uTint: { value: new THREE.Color(0.90, 0.905, 0.89) } },
    vertexShader: 'varying vec3 vP; varying vec3 vN; void main(){ vec4 p = modelMatrix * vec4( position, 1.0 ); vP = p.xyz; vN = normalize( mat3( modelMatrix ) * normal ); gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `varying vec3 vP; varying vec3 vN; uniform samplerCube tC; uniform vec3 uLo, uHi, uAt, uTint;
      void main(){ vec3 r = reflect( normalize( vP - cameraPosition ), normalize( vN ) ), a = ( uHi - vP ) / r, b = ( uLo - vP ) / r, m = max( a, b ); float t = min( m.x, min( m.y, m.z ) );
        vec3 q = vP + r * t - uAt; gl_FragColor = vec4( textureCube( tC, q ).rgb * uTint, 1.0 );
        #include <colorspace_fragment>
      }`
  });
}

export async function loadHal({ renderer, scene, assets = 'assets/', onProgress } = {}) {
  const g = await tryGLB(assets + 'zaak/hal.glb', p => onProgress?.(p * 0.8), { packed: true }); if (!g) throw new Error('assets/zaak/hal.glb is not there');
  const group = g.scene, N = n => group.getObjectByName(n); group.name = 'hal'; group.updateMatrixWorld(true);

  // ---- materials
  const made = new Map(), all = new Set(); group.traverse(o => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = false; const f = m => { if (!made.has(m)) made.set(m, finish(m)); return made.get(m); }; o.material = Array.isArray(o.material) ? o.material.map(f) : f(o.material); for (const m of [].concat(o.material)) all.add(m); });
  for (const [a, b] of made) if (a !== b) a.dispose(); await wake(renderer, texturesOf(group)); onProgress?.(0.95);

  // ---- what can be bought, and what always stands here
  const spullen = {}, koopbaar = Object.keys(KOOP);
  for (const n of koopbaar) { const G = new THREE.Group(), L = KOOP[n].map(N).filter(Boolean); if (L.length) G.position.copy(L[0].position); G.name = 'koop_' + n; group.add(G); G.updateMatrixWorld(); for (const o of L) G.attach(o); G.visible = false; spullen[n] = G; }
  for (const n of ['balie', 'balie_spullen', 'rek', 'bank', 'fauteuil', 'tafel', 'kapstok', 'paraplu', 'kleed_hal', 'bordje', 'bel', 'hal_spiegel', 'plafondlamp']) { const o = N(n); if (o) spullen[n] = o; }

  // ---- the doors. as, breed, side and hoek tell where the leaf is: it stands along (sin a, cos a) * side with a = side * hoek
  const hung = (n, more, turn) => { const leaf = N(n); if (!leaf) return null; const k = leaf.getWorldPosition(V(0, 0, 0)); for (const q of more) { const o = N(q); if (o) leaf.attach(o); } return { leaf, doel: leaf, group: leaf, as: V(k.x, 0, k.z), hoek: 0, k: 0, open(v) { this.k = v = THREE.MathUtils.clamp(v, 0, 1); turn.call(this, v); leaf.rotation.y = this.draai; leaf.updateMatrixWorld(true); } }; };
  const groen = hung('deur_groen', [], function (v) { this.hoek = -v * 98 * D; this.draai = this.side * this.hoek; }); if (groen) Object.assign(groen, { breed: 0.90, side: -1 });
  const straat = hung('deur_straat', ['straat_ruit', 'bordje'], function (v) { this.hoek = v * 95 * D; this.draai = -this.hoek; if (v > 0.12 && !this.rang) { this.rang = true; rinkel(1); } if (v < 0.05) this.rang = false; }); if (straat) Object.assign(straat, { breed: 1.04, side: 1 });

  // ---- the shop bell on its spring, the sign, the record: they move by themselves
  const klok = N('bel'), plaat = N('platenspeler_plaat'), bordje = N('bordje'), staat = { slag: 0, t: 0, bord: 0, wil: 0, last: 0, plaat: true };
  const rinkel = (k = 1) => { staat.slag = Math.max(staat.slag, k); staat.t = 0; };
  const step = dt => {
    if (klok && staat.slag > 0) { staat.t += dt; staat.slag *= Math.exp(-dt * 1.7); const s = staat.slag > 0.004 ? staat.slag : (staat.slag = 0); klok.rotation.set(Math.sin(staat.t * 19) * 0.30 * s, 0, Math.sin(staat.t * 23 + 0.6) * 0.16 * s); }
    if (bordje && staat.bord !== staat.wil) { const w = staat.wil - staat.bord; staat.bord = Math.abs(w) < 0.004 ? staat.wil : staat.bord + w * (1 - Math.exp(-dt * 7)); bordje.rotation.y = staat.bord * Math.PI; }
    if (plaat && staat.plaat && spullen.platenspeler?.visible) plaat.rotation.y -= dt * 3.49;   // 33 1/3 turns a minute
  };

  // ---- the old door of the salon makes room, the wall with the opening stays
  const was = []; for (const n of ['door']) { const o = scene.getObjectByName(n); if (o) { was.push([o, o.visible]); o.visible = false; } }
  if (!group.parent) scene.add(group); group.updateMatrixWorld(true);

  // ---- reflections: the hall as it is now, seen from its middle, and from the place of the looking glass
  const spiegel = N('hal_spiegel'), cubeRT = new THREE.WebGLCubeRenderTarget(AANRAAK ? 384 : 640, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter }), cube = new THREE.CubeCamera(0.12, 40, cubeRT), back = spiegel ? glass(cubeRT.texture) : null; let env = null, stale = 2;
  if (spiegel) { spiegel.material.dispose(); all.delete(spiegel.material); spiegel.material = back; all.add(back); const b = new THREE.Box3().setFromObject(spiegel); b.getCenter(cube.position); cube.position.x = b.max.x + 0.02; back.uniforms.uAt.value.copy(cube.position); }
  const shine = m => 1.45 / GAIN * (m.userData.glans || 1), lit = [...all].filter(m => m.isMeshStandardMaterial);
  /** Everything in the scene that is not the hall or the view is put out for a moment. */
  const only = f => {
    const hidden = []; for (const o of scene.children) if (o !== group && o.visible && !o.isLight) { let zicht = false; o.traverse(q => { if (/^view_back/.test(q.name)) zicht = true; }); if (!zicht) { hidden.push(o); o.visible = false; } }
    const t = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; if (spiegel) spiegel.visible = false; try { f(); } finally { if (spiegel) spiegel.visible = true; for (const o of hidden) o.visible = true; renderer.shadowMap.autoUpdate = auto; renderer.setRenderTarget(t); }
  };
  const reflect = (full = true) => only(() => {
    if (full) { const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(scene, 0.012, 0.05, 40, { position: MIDDEN }); pm.dispose(); env?.dispose(); env = rt; for (const m of lit) { m.envMap = rt.texture; m.envMapIntensity = shine(m); m.needsUpdate = true; } }
    if (spiegel) { cube.updateMatrixWorld(true); cube.update(renderer, scene); }
  });
  try { reflect(); stale = 0; } catch (e) { console.warn('[hal] no reflections', e); }

  // ---- one step for every picture that is drawn, no matter who draws it
  const hart = N('hal_vloer') || group.children.find(o => o.isMesh); let clock = 0;
  if (hart) { hart.frustumCulled = false; hart.onBeforeRender = () => { const t = performance.now(); if (t - clock < 4) return; const dt = clock ? Math.min((t - clock) / 1000, 0.05) : 0; clock = t; step(dt); }; }
  let wait = 0; const again = () => { clearTimeout(wait); wait = setTimeout(() => { if (!closed) try { reflect(false); } catch { /* the last picture stays */ } }, 60); };
  let closed = false; onProgress?.(1);

  const base = new Map(); for (const m of all) if (m.emissiveIntensity !== undefined) base.set(m, m.emissiveIntensity);
  return {
    group, deuren: { groen, straat }, spullen, koopbaar, spiegel,
    /** Something was bought (or taken away): show it, with its shadow on the floor. */
    toon(name, on = true) {
      const G = spullen[name]; if (!G || G.visible === !!on) return !!G; G.visible = !!on;
      if (name === 'kroonluchter_hal') for (const n of ['plafondlamp', 'plafondlamp_bol']) { const o = N(n); if (o) o.visible = !on; }
      again(); return true;
    },
    /** The sign on the street door: you see from the inside how it stands now. */
    bord(open) { staat.wil = open ? 0 : 1; },
    bel: rinkel, muziek(on) { staat.plaat = !!on; },
    /** zet(k): how bright the hall is, 1 = late afternoon. For closing time. */
    licht: { zet(k = 1) { for (const [m, v] of base) m.emissiveIntensity = v * k; for (const m of lit) m.envMapIntensity = shine(m) * k; if (back) back.uniforms.uTint.value.setRGB(0.90 * k, 0.905 * k, 0.89 * k); }, vernieuw: () => reflect() },
    dispose() {
      if (closed) return; closed = true; clearTimeout(wait); for (const [o, v] of was) o.visible = v; group.removeFromParent();
      const T = new Set(); group.traverse(o => { if (!o.isMesh || o.userData.geleend) return; o.geometry.dispose(); for (const m of [].concat(o.material)) { for (const k in m) if (m[k]?.isTexture && k !== 'envMap') T.add(m[k]); m.dispose(); } }); for (const t of T) t.dispose(); env?.dispose(); cubeRT.dispose();
    }
  };
}
