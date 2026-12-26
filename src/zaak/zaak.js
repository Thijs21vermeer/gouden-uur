// The mode in which you walk through your own salon. See ZAAK.md, sections 5 and 6, and src/salon/eigenzaak.js, which opens and closes it.
// The room, its light, the mirror and the way the picture is made are those of src/look: nothing of them is made again here, so the salon looks as it does during a treatment.
//   new Zaak({ canvas, root, prefs, audio, carriere, list, delen })   delen: { hal, mens, plekken } modules to use instead of hal.js, mens.js and plekken.js (tests)
//   await open(onProgress), on(event, f), plaats(name), rust(on), spullen(), betaald(id), close() -> a fresh canvas
//   events: 'behandel' {who, kind}, 'afrekenen' {who}, 'balie', 'dicht', 'pauze'
import * as THREE from 'three';
import { patchShadows, lightRadius } from '../look/shadows.js';
import { GpuTimer, patchOutput, discard, damp, clamp } from '../look/util.js';
import { Pipeline } from '../look/post.js';
import { Mirror } from '../look/mirror.js';
import { loadRoom, makeLights, makeEnvironment, sunOnWall, sunFor, tryGLB } from '../look/room.js';
import { groundShadow } from '../look/ground.js';
import { Governor } from '../look/governor.js';
import { wake, texturesOf } from '../look/pictures.js';
import { remember, letGo } from '../salon/letgo.js';
import { Ruimte, Loper, OOG } from './lopen.js';
import { Klusjes, gereedschap } from './klusjes.js';
import { W } from './woorden.nl.js';
import { Verkeer } from './verkeer.js';
import { AANRAAK } from '../tel/telefoon.js';
import { Stick } from './stick.js';
import { Zien, UIT } from './zien.js';
import { vergeet } from './haren.js';
import { sluit } from './lezer.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = Math.PI / 180, warn = (k, e) => console.warn('[zaak]', k, e), rest = s => new Promise(r => setTimeout(r, s * 1000)), ASSETS = new URL('../../assets/', import.meta.url).href;
const LEVEL = { laag: { max: 1.25, mirror: 0.8, shadow: 1024 }, middel: { max: 1.75, mirror: 0.9, shadow: 2048 }, hoog: { max: 2, mirror: 1, shadow: 2048 } };
if (AANRAAK) for (const l of Object.values(LEVEL)) { l.shadow = 1024; l.mirror = Math.min(l.mirror, 0.9); }   // two shadow pictures of 2048 are 32 MB, and nobody sees the difference on six inches
const PLACE = { huid: 'bed', wenkbrauwen: 'bed', wimpers: 'bed' };                  // the rest is done in the chair
const SHADOW = { width: 5, depth: 7 };                                               // metres: everybody in the room stands in the light of the same lamp, not only who sits in the chair

/** What stands in the salon, as simple shapes: measured from the furniture itself, so a chair that is moved in the file is moved here. grow: metres to add. */
const FURNITURE = [
  ['station', 'doos', 0], ['station_top', 'doos', 0], ['vase', 'doos', 0, { from: 0.77 }], ['cabinet', 'doos', 0], ['basin_cabinet', 'doos', 0], ['basin', 'doos', 0], ['basin_seat', 'doos', -0.02], ['trolley', 'doos', 0], ['stool', 'rond', -0.02], ['plant_olive', 'rond', -0.10],
  ['curtain_side_back_drape', 'doos', 0], ['curtain_side_front_drape', 'doos', 0], ['curtain_back_drape', 'doos', 0], ['shelf', 'doos', 0, { from: 1.23 }],
  ['bed_cushion', 'doos', 0], ['steamer_stand', 'rond', -0.05], ['beauty_trolley_body', 'doos', 0], ['loupe_stand', 'rond', -0.05]
];

/** The furniture of the bed made ready, as src/look/stations.js does it: what has its light baked in gets the exposure of the room and no fill light. */
async function dress(G, scene) {
  G.name = 'stations'; const seen = new Set(); G.traverse(o => {
    if (!o.isMesh) return; const live = /^bed/.test(o.name) && !o.material.emissiveMap; o.castShadow = o.receiveShadow = live && !/loops/.test(o.name); if (/loops/.test(o.name)) o.receiveShadow = true;
    for (const m of [].concat(o.material)) {
      if (seen.has(m)) continue; seen.add(m); for (const k of ['map', 'emissiveMap', 'normalMap']) if (m[k]) m[k].anisotropy = 8;
      if (m.emissiveMap) { m.emissiveIntensity *= 1.7; m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\t#if ( UNROLLED_LOOP_INDEX >= NUM_DIR_LIGHT_SHADOWS )\n\t\t\tdirectLight.color = vec3( 0.0 );\n\t\t#endif')); }; m.customProgramCacheKey = () => 'stations-no-fill'; }
      else if (/ring_light/.test(m.name)) m.emissiveIntensity *= 1.4; if (/shadow/.test(m.name)) { m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -2; o.renderOrder = 1; }
    }
  });
  try { await (await import('../../assets/beauty/finish.js')).finish(G, scene); } catch (e) { warn('metal and glass stay plain', e); }
  const show = (n, v) => { const o = G.getObjectByName(n); if (o) o.visible = v; }; show('bed_blanket', false); show('bed_blanket_folded', true); for (const n of ['bed_towel', 'bed_towel_loops']) { const o = G.getObjectByName(n); if (o?.isMesh) { o.material = o.material.clone(); o.material.side = THREE.FrontSide; } }
  const arm = G.getObjectByName('steamer_arm'); if (arm) arm.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), 222 * D)); return G;   // turned away, as it stands when nobody lies there
}

/** The green door is one mesh in the file: leaf, frame, hinges and a backing. Taken apart into its loose pieces, so that the leaf can turn on its hinges. Returns { as, blad, open(k) }. */
function hang(door) {
  const g = door.geometry, P = g.attributes.position, ix = g.index.array, up = new Int32Array(P.count).map((_, i) => i), find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, key = new Map(), S = door.matrixWorld, v = V();
  const at = []; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(S); at.push(v.clone()); const k = `${Math.round(v.x * 5e3)},${Math.round(v.y * 5e3)},${Math.round(v.z * 5e3)}`; if (key.has(k)) up[find(i)] = find(key.get(k)); else key.set(k, i); }
  for (let i = 0; i < ix.length; i += 3) { up[find(ix[i])] = find(ix[i + 1]); up[find(ix[i + 1])] = find(ix[i + 2]); }
  const B = new Map(); at.forEach((p, i) => { const r = find(i); (B.get(r) || B.set(r, new THREE.Box3()).get(r)).expandByPoint(p); }); const all = new THREE.Box3().setFromPoints(at), mid = (all.min.z + all.max.z) / 2, kind = new Map(), hinges = [];
  for (const [r, b] of B) { const h = b.max.y - b.min.y, w = b.max.z - b.min.z; if (w < 0.03 && h > 0.08 && h < 0.13 && Math.abs(b.min.z - mid) > 0.43) { hinges.push(b.getCenter(V())); kind.set(r, 'vast'); } else if (b.max.x - b.min.x < 1e-3 && h > 2) kind.set(r, 'achter'); else kind.set(r, Math.max(b.max.z - mid, mid - b.min.z) < 0.455 ? 'blad' : 'vast'); }
  const as = hinges.length ? hinges.reduce((a, b) => a.add(b), V()).divideScalar(hinges.length) : V(all.max.x, 0, mid + 0.449); as.y = 0; const parts = { blad: [], vast: [], achter: [] }; for (let i = 0; i < ix.length; i += 3) parts[kind.get(find(ix[i]))].push(ix[i], ix[i + 1], ix[i + 2]);
  const piece = n => { const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(parts[n]); q.computeBoundingSphere(); q.computeBoundingBox(); const m = new THREE.Mesh(q, door.material); m.name = 'door_' + n; m.castShadow = m.receiveShadow = false; return m; };
  const G = new THREE.Group(), blad = new THREE.Group(); G.name = 'groene_deur'; blad.name = 'groene_deur_blad'; blad.position.copy(as); G.add(blad); const M = S.clone(), leaf = piece('blad'); leaf.applyMatrix4(new THREE.Matrix4().makeTranslation(-as.x, 0, -as.z).multiply(M)); blad.add(leaf); const back = piece('achter'), frame = piece('vast'); for (const m of [back, frame]) { m.applyMatrix4(M); G.add(m); }
  const side = Math.sign(mid - as.z) || -1; return { group: G, blad, leaf, back, as, breed: Math.abs(mid - as.z) * 2, side, hoek: 0, open(k) { this.hoek = k * 96 * D; blad.rotation.y = side * this.hoek; back.visible = k < 0.002; } };   // it opens into the salon, where its hinges are
}

/** A soft light over a thing you can use: brightest along its edges, added to what is there. Works on moving people too. */
class Gloed {
  constructor(scene) { this.scene = scene; this.map = new Map(); this.now = null; }
  static material(U) {
    return new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: `#include <common>
        #include <morphtarget_pars_vertex>
        #include <skinning_pars_vertex>
        varying vec3 vN, vE;
        void main(){
        #include <beginnormal_vertex>
        #include <morphnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        #include <morphtarget_vertex>
        #include <skinning_vertex>
        #include <project_vertex>
        vN=transformedNormal; vE=mvPosition.xyz; }`,
      fragmentShader: `varying vec3 vN, vE; uniform float uK; void main(){ float f=1.-abs(dot(normalize(vN),normalize(vE))); vec3 c=vec3(1.,.74,.46)*uK*(.035+.34*pow(f,2.6)); gl_FragColor=vec4(c/(1.+c.r),0.); }`
    });
  }
  of(o) {
    let g = this.map.get(o); if (g) return g; const U = { uK: { value: 0 } }, list = [], m = Gloed.material(U); g = { U, list, k: 0, goal: 0 }; this.map.set(o, g);
    for (const root of [].concat(o)) root.traverse(q => { if (!q.isMesh || q.userData.gloed || [].concat(q.material).some(x => x.transparent && x.opacity < 0.5) || q.material.isShaderMaterial && !q.isSkinnedMesh) return; list.push(q); });
    g.meshes = list.map(q => { const c = q.isSkinnedMesh ? new THREE.SkinnedMesh(q.geometry, m) : new THREE.Mesh(q.geometry, m); if (q.isSkinnedMesh) c.bind(q.skeleton, q.bindMatrix); if (q.morphTargetInfluences) { c.morphTargetInfluences = q.morphTargetInfluences; c.morphTargetDictionary = q.morphTargetDictionary; } c.userData.gloed = true; c.frustumCulled = q.frustumCulled; c.renderOrder = 6; c.visible = false; c.raycast = () => {}; q.add(c); return c; }); g.material = m; return g;
  }
  to(o) { if (o === this.now) return; if (this.now) this.of(this.now).goal = 0; this.now = o; if (o) this.of(o).goal = 1; }
  forget(o) { const g = this.map.get(o); if (!g) return; for (const m of g.meshes) m.removeFromParent(); g.material.dispose(); this.map.delete(o); if (this.now === o) this.now = null; }
  update(dt, t) { for (const g of this.map.values()) { if (g.k === g.goal && !g.k) continue; g.k = damp(g.k, g.goal, 0.12, dt); if (Math.abs(g.k - g.goal) < 0.01) g.k = g.goal; g.U.uK.value = g.k * (0.92 + 0.08 * Math.sin(t * 2.4)); for (const m of g.meshes) m.visible = g.k > 0; } }
}

/** The soft ring where you clicked, and the soft dark under somebody's feet. */
const FLAT = `varying vec2 vU; void main(){ vU=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
function flat(size, fragment, uniforms = {}) { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms, vertexShader: FLAT, fragmentShader: fragment })); m.position.y = 0.004; m.renderOrder = 1; m.raycast = () => {}; return m; }
const makeRing = () => flat(0.5, `varying vec2 vU; uniform float uK, uT; void main(){ float r=length(vU), p=.62+.05*sin(uT*3.), a=exp(-pow((r-p)/.055,2.))*.62+smoothstep(p,0.,r)*.10; a*=uK*smoothstep(1.,.85,r); vec3 c=vec3(1.,.86,.68)*.62; gl_FragColor=vec4(c/(1.+c.r),a); }`, { uK: { value: 0 }, uT: { value: 0 } });
const makeBlob = () => flat(1.0, `varying vec2 vU; uniform float uK; void main(){ float r=length(vU*vec2(1.,1.25)); float a=.50*exp(-r*r*7.)+.28*exp(-r*r*26.); gl_FragColor=vec4(.010,.006,.004,a*uK*smoothstep(1.,.7,length(vU))); }`, { uK: { value: 1 } });

// outside: the doorstep lies 3 cm lower than the floor, the pavement on both sides of it 17; and the ends of the pavement that cannot be seen from most of the hall
const VER = [[-1.75, -4.42], [-10.6, -4.42]], glad = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const stoepY = (x, z) => (z > -3.12 ? 0 : -0.03 * glad(-3.12, -3.34, z) - 0.14 * Math.max(glad(-7.28, -7.62, x), glad(-5.02, -4.68, x)) * glad(-3.6, -3.9, z));

/** A client whose body could not be loaded: nobody to see, but the day goes on. */
function zonder() { const object = new THREE.Group(), box = new THREE.Box3(), set = (x, z) => { object.position.set(x, 0, z); box.min.set(x - 0.3, 0.8, z - 0.3); box.max.set(x + 0.3, 1.6, z + 0.3); }; return { object, box, schaduw: true, bezig: false, plaats: set, async loop(l) { const e = l.at(-1); if (e) set(e[0], e[1]); return true; }, async zit(p) { set(p.p[0], p.p[1]); return true; }, async sta() { return true; }, kijk() {}, mood() {}, zeg() {}, update() {}, dispose() {} }; }

export class Zaak {
  constructor({ canvas, root, prefs = {}, audio = null, carriere = null, list = [], delen = {}, haar = null, huid = null }) {
    Object.assign(this, { canvas, root, prefs, audio, C: carriere, list, delen, haar, huid }); this.F = new Map(); this.life = new AbortController(); this.mensen = new Map(); this.dingen = []; this.time = 0; this.frame = 0; this.stilte = false; this.level = LEVEL[prefs.quality] || LEVEL.hoog; this.verkeer = new Verkeer(this); this.lijven = this.verkeer.lijven; this.wek = []; this.zien = AANRAAK ? new Zien(this) : null;   // lijven: where everybody is, [{ id, x, z, r }]
  }
  on(n, f) { (this.F.get(n) || this.F.set(n, []).get(n)).push(f); return this; }
  emit(n, d) { for (const f of this.F.get(n) || []) try { f(d); } catch (e) { warn(n, e); } }
  sfx(n, o) { try { this.audio?.play?.(n, o); } catch (e) { warn('sound', e); } }

  /** For close(): what is still being loaded has to come home before everything is really gone. */
  open(f) { return (this.laadt = this.openen(f)); }
  async openen(onProgress = () => {}) {
    const { canvas, prefs } = this, signal = this.life.signal, T0 = performance.now(), marks = this.marks = {}, mark = n => { marks[n] = Math.round(performance.now() - T0); }, parts = {}, step = (n, w) => p => { parts[n] = [clamp(p || 0), w]; onProgress(Math.min(0.98, Object.values(parts).reduce((a, [v, k]) => a + v * k, 0.02))); };
    remember(); patchShadows(); patchOutput(); this.assets = ASSETS;
    const renderer = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }), scene = this.scene = new THREE.Scene(), camera = this.camera = new THREE.PerspectiveCamera(58, 1.6, 0.05, 45); scene.name = 'zaak';
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (this.closed) return; this.lost = true; this.emit('weg'); }, { signal });
    renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false;
    { const sm = renderer.shadowMap, draw = sm.render.bind(sm); sm.render = (l, s, c) => { const m = c.layers.mask; c.layers.mask = AANRAAK ? 1 | UIT : 1; draw(l, s, c); c.layers.mask = m; }; }

    // ---- everything that has to come from the disk, side by side
    this.gereedschap = gereedschap(renderer, ASSETS); this.gereedschap.catch(() => {});
    const module = async (n, url) => this.delen[n] !== undefined ? this.delen[n] : import(url).catch(e => { console.info('[zaak] without ' + n); return null; });
    const [room, glb, plek, halM, mensM] = await Promise.all([
      loadRoom({ renderer, url: ASSETS + 'salon.glb', onProgress: step('room', 0.4) }).then(r => { step('room', 0.4)(1); mark('room'); return r; }),
      tryGLB(ASSETS + 'beauty/stations.glb', step('bed', 0.1), { packed: true }).then(async g => { if (!g) return null; await dress(g.scene, scene); await wake(renderer, texturesOf(g.scene)); mark('bed'); return g.scene; }),
      module('plekken', './plekken.js'), module('hal', './hal.js'), module('mens', './mens.js')
    ]); if (signal.aborted) return false;
    this.room = room; this.mensM = mensM; scene.add(room.group); if (glb) scene.add(glb); this.bedGroup = glb?.getObjectByName('bed'); const lights = this.lights = makeLights(scene, { shadowSize: this.level.shadow, rimShadow: true });
    const env = await makeEnvironment({ renderer, scene, base: ASSETS, room, prefer: 'jpg' }); scene.environment = env.texture; scene.environmentIntensity = room.real ? 1.45 : 0.8; if (room.real) { lights.key.intensity = 1.9; lights.key.color.setRGB(1.0, 0.87, 0.73); } mark('light');
    { // the lamp in front reaches everybody in the room
      const k = lights.key, c = k.shadow.camera, far = SHADOW.depth; k.target.position.set(0, 1.08, -0.9); k.position.copy(k.target.position).addScaledVector(lights.keyDir, far / 2); c.left = c.bottom = -SHADOW.width / 2; c.right = c.top = SHADOW.width / 2; c.far = far; c.updateProjectionMatrix(); k.shadow.radius = lightRadius(SHADOW.width, far, 13); k.shadow.bias = -0.0006; k.shadow.normalBias = 0.004; }
    this.sun = sunOnWall(room, lights.rim); lights.key.shadow.autoUpdate = lights.rim.shadow.autoUpdate = false; this.relight = 3;

    // ---- the hall behind the green door, when it is there
    this.P = plek?.PLEKKEN || {}; const door = room.group.getObjectByName('door'), old = room.group.getObjectByName('wall_door');
    if (halM?.loadHal) try { this.hal = await halM.loadHal({ renderer, scene, assets: ASSETS, onProgress: step('hal', 0.2) }); if (this.hal.group && !this.hal.group.parent) scene.add(this.hal.group); if (old && this.hal.group.getObjectByName('wand_doorgang')) old.visible = false; mark('hal'); } catch (e) { warn('hall', e); this.hal = null; }
    if (door) { if (this.hal?.deuren?.groen) { door.visible = false; if (old) old.visible = !this.hal.wand; this.deur = this.hal.deuren.groen; } else { room.group.updateMatrixWorld(true); this.deur = hang(door); door.visible = false; scene.add(this.deur.group); } }
    this.deurK = this.deurWil = 0;

    // ---- the floor and what stands on it
    const r0 = plek?.STRAAL || 0.22, own = [[-2.35 + r0, -3.15 + r0], [2.25 - r0, -3.15 + r0], [2.25 - r0, 1.33 - r0], [-2.35 + r0, 1.33 - r0]], far = this.hal && plek?.LOOPT; this.halM = plek; this.ruimte = new Ruimte(far || [own], this.furniture(room.group, glb), r0); if (far) { this.dicht = { id: 'deur_dicht', x: -2.42, z: -0.42, b: 0.10, d: 0.92, h: 2.3 }; this.obstacles(); this.ruimte.dingen.push(this.dicht); }
    const shade = room.real ? groundShadow(renderer, scene, [room.chair, room.chairBase]) : null; if (shade) this.shade = shade; mark('floor');

    // ---- the picture
    this.mirror = room.mirror ? new Mirror(renderer, scene, room.mirror, { samples: 4, scale: this.level.mirror }) : null; this.pipe = new Pipeline(renderer, { samples: 4, dof: false, bloom: true }); this.timer = new GpuTimer(renderer.getContext());
    this.gov = new Governor(Math.min(this.level.max, devicePixelRatio || 1), (canvas.clientWidth || innerWidth) * (canvas.clientHeight || innerHeight)); this.size = new THREE.Vector2(); this.resize(); addEventListener('resize', () => { this.stale = true; }, { signal });
    if (this.mirror && AANRAAK) this.mirror.floor = 560;
    if (this.zien) { scene.onBeforeRender = (r, s, cam) => { if (cam === camera || cam === this.mirror?.camera) this.zien?.voor(cam, cam !== camera); }; scene.onAfterRender = () => this.zien?.na(); }
    this.gloed = new Gloed(scene); this.ring = makeRing(); this.ring.visible = false; scene.add(this.ring); this.page();
    this.loper = new Loper({ canvas, camera, ruimte: this.ruimte, prefs, signal, klik: (x, y) => this.klik(x, y), toets: e => this.toets(e), bezet: () => this.stilte || !!this.closed, lijven: () => this.lijven }); this.loper.ring = (x, z, l) => { this.ring.position.set(x, 0.004, z); this.ring.k = 0; this.ring.visible = true; }; if (AANRAAK) this.stick = new Stick({ root: this.el, loper: this.loper, mik: () => { this.gemikt = this.ding; }, doe: () => { const d = this.gemikt; this.gemikt = null; if (d && !this.klusjes.bezig && !this.stilte && this.dingen.includes(d) && d.naam()) d.doe(); else this.toets({ code: 'KeyE' }); }, pauze: () => this.toets({ code: 'Escape' }) }); this.plaats('begin');
    this.klusjes = new Klusjes(this); this.things(); this.spullen();
    try { await this.klusjes.klaarzetten(); await this.present(); if (AANRAAK) await this.alvastKlaar(); } catch (e) { warn('people and chores', e); } if (signal.aborted) return false; mark('people');
    scene.updateMatrixWorld(); renderer.setRenderTarget(this.pipe.main); try { await renderer.compileAsync(scene, camera); } catch { /* made at first use */ } renderer.setRenderTarget(null); mark('shaders'); if (signal.aborted) return false;
    if (this.zien) { // once with everything in it, also what lies behind the door: a shape goes to the card when it is first drawn, and that is better done now than at the first step into the salon
      const z = this.zien, l = []; this.zien = null; scene.traverse(o => { if (o.isMesh && o.frustumCulled) { o.frustumCulled = false; l.push(o); } }); try { this.teken(1 / 60, true); } finally { this.zien = z; for (const o of l) o.frustumCulled = true; } }
    this.teken(1 / 60, true); this.opzij(); mark('first picture'); onProgress(1); this.last = performance.now(); const loop = now => { if (this.closed) return; this.raf = requestAnimationFrame(loop); this.tik(now); }; this.raf = requestAnimationFrame(loop); return true;
  }

  furniture(...roots) {
    const L = [], b = new THREE.Box3(), c = V(), s = V(); for (const [n, soort, grow, more] of FURNITURE) { let o = null; for (const r of roots) o ||= r?.getObjectByName(n); if (!o) continue; o.updateWorldMatrix(true, false); b.setFromObject(o); b.getCenter(c); b.getSize(s); L.push(soort === 'rond' ? { id: n, x: c.x, z: c.z, r: Math.max(s.x, s.z) / 2 + grow, h: b.max.y, ...more } : { id: n, x: c.x, z: c.z, b: s.x + 2 * grow, d: s.z + 2 * grow, h: b.max.y, ...more }); }
    if (roots[0]?.getObjectByName('chair') || this.room.chair) L.push({ id: 'chair', x: 0, z: -0.02, b: 0.64, d: 0.60, h: 0.87 }, { id: 'chair', x: 0, z: 0.44, b: 0.40, d: 0.44, h: 0.42 });   // seat with its arms, and the footrest in front of it
    const as = this.deur?.as; if (as) L.push(this.blad = { id: 'deur', x: as.x, z: as.z, b: 0.06, d: this.deur.breed, h: 2.3, uit: true }); return L;
  }

  /** What stands in the hall (plekken.js, BOTS); the salon is measured by furniture(). Again after something was bought, and when a door has moved. */
  obstacles() {
    const B = this.halM?.BOTS; if (!B) return; const R = this.ruimte; R.dingen = R.dingen.filter(o => !o.hal); for (const b of B) { const x = b.vorm === 'rond' ? b.x : (b.x0 + b.x1) / 2; if (x > -2.42 && !b.deur) continue; if (b.koop && !this.C?.heeft?.(b.koop)) continue; R.dingen.push({ id: b.id, x, z: b.vorm === 'rond' ? b.z : (b.z0 + b.z1) / 2, r: b.r, b: b.x1 - b.x0, d: b.z1 - b.z0, h: b.h, hal: true, deur: b.deur, uit: !!b.deur }); }
  }

  // ---- what you can use -------------------------------------------------------------------------------------------
  /** { id, box or punt, doel (what lights up), naam() -> label or null, doe(), sta: [x, z] } */
  things() {
    const { room, bedGroup } = this, L = this.dingen, box = o => new THREE.Box3().setFromObject(o), add = o => { L.push(o); return o; };
    const guest = place => [...this.mensen.values()].find(m => (m.status === 'mee' || m.status === 'bezig') && (PLACE[m.kind] || 'stoel') === place), start = m => { if (m) this.emit('behandel', { who: m.who, kind: m.status === 'bezig' ? null : m.kind }); }, name = m => m && (m.status === 'bezig' ? W.verder(m.who.name) : m.aan ? W.begin[m.kind] || W.stoel : null);
    if (room.chair) add({ id: 'stoel', box: box(room.chair), doel: room.chair, naam: () => name(guest('stoel')), doe: () => start(guest('stoel')) });
    if (bedGroup) add({ id: 'bed', box: box(bedGroup), doel: bedGroup, naam: () => name(guest('bed')), doe: () => start(guest('bed')) });
    if (this.deur) { const a = this.deur.as, B = new THREE.Box3(V(-2.44, 0.05, -0.88), V(-2.30, 2.3, 0.04)); if (a) add({ id: 'deur', get box() { return this.z.deurK > 0.5 ? this.open : B; }, get open() { return (this._o ??= new THREE.Box3()).setFromObject(this.z.deur.leaf); }, z: this, doel: this.deur.leaf, naam: () => (this.deurWil ? W.deur.dicht : W.deur.open), doe: () => this.deurZet(this.deurWil ? 0 : 1) }); else if (this.hal) add({ id: 'deur', box: B, doel: this.deur.doel || null, naam: () => (this.deurWil ? null : W.deur.open), doe: () => this.deurZet(1) }); }
    const S = this.hal?.spullen || {}, B = S.balie; if (B) { const own = box(B), both = new THREE.Box3(), z = this; add({ id: 'balie', get box() { const m = z.bij('kassa'); return m?.m.box ? both.copy(own).union(m.m.box) : own; }, doel: B, naam: () => { const m = this.bij('kassa'); return m ? W.afrekenen(m.who.name) : W.balie; }, doe: () => { const m = this.bij('kassa'); if (m) this.emit('afrekenen', { who: m.who }); else this.emit('balie'); } }); }
    const sd = this.hal && (S.straatdeur || S.bordje || this.hal.deuren?.straat?.doel); if (sd) add({ id: 'straat', box: box(sd), doel: S.bordje || sd, naam: () => (this.leeg() ? W.straat : null), doe: () => { this.hal.bord?.(false); this.emit('dicht'); } });
  }
  /** Everybody has been, and has gone. */
  leeg() { const l = this.C?.dag?.()?.klanten || []; return l.length > 0 && l.every(k => k.status === 'weg'); }
  bij(place) { return [...this.mensen.values()].find(m => m.status === 'klaar' && m.op === place); }
  deurZet(k) { this.deurWil = k; this.sfx('leather', { position: V(-2.35, 1, -0.42), intensity: 0.3 }); }

  /** What you look at, near enough to use: under the pointer if that has just moved, else in the middle of the picture. */
  /** Does the mouse point at something? Not when it only lies where it was before you walked on. */
  wijst() { const q = this.loper.ptr; if (this.loper.muis.vast) return false; if (this.loper.snelheid > 0.25) this.lag = [q.x, q.y]; else if (this.lag && Math.hypot(q.x - this.lag[0], q.y - this.lag[1]) > 4) this.lag = null; return !!q.over && !q.mode && !this.lag; }
  zoek() {
    const L = this.loper, p = V(L.p.x, 0, L.p.z), eye = this.camera.position, mouse = this.wijst(), ray = mouse ? L.straal() : null, fwd = this._f ??= V(), hit = this._h ??= V(), c = this._c ??= V(); this.camera.getWorldDirection(fwd); let best = null, score = 1e9;
    const wall = ray ? this.ruimte.raak(ray)?.t ?? 1e9 : 0; for (const d of this.dingen) {
      if (d.uit) continue; const naam = d.naam(); if (!naam) continue; const b = d.box; if (this.zien?.dicht && d.id !== 'deur' && (b.min.x + b.max.x > -4.84) !== (p.x > -2.42)) continue; const   /* not through the wall */ reach = Math.hypot(clamp(p.x, b.min.x, b.max.x) - p.x, clamp(p.z, b.min.z, b.max.z) - p.z); if (reach > (d.bereik || 2)) continue;
      let s = 1e9; if (ray?.intersectBox(b, hit)) { const t = hit.distanceTo(eye); if (t < wall + 0.6) s = t * 0.1; } if (s > 1e8) { let a = 9; for (let t = 0.4; t < 2.9; t += 0.35) a = Math.min(a, b.clampPoint(c.copy(eye).addScaledVector(fwd, t), c).sub(eye).normalize().angleTo(fwd)); /* the part of it nearest to the line of sight */ if (a < (d === this.ding ? 0.50 : 0.34)) s = 2 + a + reach * 0.15; } if (d === this.ding) s -= 0.12; if (/^(stoel|bed|klant)$/.test(d.id)) s -= 0.3; if (s < score) { score = s; best = d; best.tekst = naam; }
    } return best;
  }
  klik(x, y) {
    if (this.klusjes.klik(x, y)) return true; if (this.loper.muis.vast && this.ding) { this.ding.doe(); return true; } let best = null; const op = (x, y) => { const ray = this.loper.straal(x, y), hit = V(), wall = this.ruimte.raak(ray); let near = 1e9; for (const d of this.dingen) { if (d.uit || !d.naam()) continue; if (!ray.intersectBox(d.box, hit) || d.raak && !(wall?.punt && d.raak(wall.punt))) continue; const t = hit.distanceTo(ray.origin); if (t < near && t < (wall?.id === 'vloer' ? 1e9 : (wall?.t ?? 1e9)) + 0.6) { near = t; best = d; } } return best; };
    if (AANRAAK && this.ding && this.opLabel(x, y)) best = this.ding; else if (!op(x, y) && AANRAAK) for (const r of [12, 24]) for (let a = 0; a < 8 && !best; a++) op(x + Math.cos(a * 0.785) * r, y + Math.sin(a * 0.785) * r);   // a fingertip is no needle: also what lies just beside it
    if (!best) return false; const b = best.box, p = this.loper.p, far = Math.hypot(clamp(p.x, b.min.x, b.max.x) - p.x, clamp(p.z, b.min.z, b.max.z) - p.z); if (far <= (best.bereik || 2)) { best.doe(); return true; }
    const c = b.getCenter(V()), to = best.sta ? { x: best.sta[0], z: best.sta[1] } : c, go = this.loper.naar(to, { kijkNaar: c.setY(Math.min(1.4, c.y + 0.3)) }); go.then(ok => { if (ok && best.meteen && !this.closed) best.doe(); }); return true;   // too far: first walk up to it
  }
  /** Is the label at the thing under this finger? It lets every touch through, so that looking round can begin on it. */
  opLabel(x, y) { const e = this.labelEl; if (!e.classList.contains('aan')) return false; const r = e.getBoundingClientRect(); return x > r.left - 8 && x < r.right + 8 && y > r.top - 10 && y < r.bottom + 10; }
  toets(e) {
    if (e.code === 'Escape') { if (this.klusjes.bezig) this.klusjes.stop(); else { this.loper.stil(); this.emit('pauze'); } return true; }
    if (e.code === 'Tab') { (this.root || document).querySelector('.cr-vouw')?.click(); return true; }   // folds the little card, for there is no pointer to press its button
    if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') { if (this.ding && !this.klusjes.bezig) this.ding.doe(); return true; }
  }

  // ---- the clients ------------------------------------------------------------------------------------------------
  /** Where a place is now. With a second sofa or a coffee machine there is room for one in line, the next one waits beside the chair. */
  plek(n) { const koop = k => this.C?.heeft?.(k); if (n === 'rij2' && (koop('bank2') || koop('koffiemachine'))) return null; return koop('bank2') && this.P[n + '_bank2'] || this.P[n] || { begin: { p: [-1.55, -0.12], kijk: 78 }, stoel: { p: [0, 0], kijk: 0, zit: 0.52 }, bed: { p: [-0.5, -1.3], kijk: 20 }, bank1: { p: [1.02, -1.02], kijk: -40, zit: null }, kassa: { p: [-1.7, 0.1], kijk: -90 }, straatdeur: { p: [-2.1, -0.42], kijk: 90 }, binnen: { p: [-1.95, -0.2], kijk: 90 }, doorgang: { p: [-1.9, -0.18], kijk: 85 }, spiegel: { p: [-0.75, 0.45], kijk: 45 }, naast: { p: [0.66, 0.30], kijk: 262 } }[n]; }
  /** Is somebody there, or on the way to it? */
  bezet(n, not = null) { const P = this.plek(n); return [...this.mensen.values()].find(m => m !== not && (m.op === n || m.naar === n || m.van === n && P && (m.m.zittend || Math.hypot(this.waar(m).x - this.voor(P).x, this.waar(m).z - this.voor(P).z) < 0.7))) || null; }
  /** So many seconds of the salon: they go by with stap(), not with the clock on the wall. */
  even(s) { return new Promise(r => this.wek.push({ t: this.time + s, r })); }
  /** On a phone the first of the day is made ready behind the loading screen, up to her picture on the card: made while you walk, she held everything up for half a second and more. */
  async alvastKlaar() {
    const n = this.C?.volgende?.(); if (this.mensen.size || !n || n.status && n.status !== 'verwacht') return; const M = await this.mens(n, 'binnen'); if (!M) return; M.m.object.position.set(1, 0, 1.2); const U = M.m._?.uit;
    for (let i = 0; i < 500 && U && !U.gaar && !this.closed; i++) { M.m.update(1 / 60); await rest(0.004); } this.alvast = M;
  }
  /** After the first pictures: out of sight until she comes in. */
  opzij() { const M = this.alvast; if (!M) return; M.m.object.visible = false; if (M.blob) M.blob.visible = false; this.mensen.delete(M.id); this.dingen = this.dingen.filter(d => d !== M.ding); }
  async mens(k, status = k.status) {
    const A = this.alvast; if (A) { this.alvast = null; if (A.id === k.id) { A.k = k; A.status = status; A.m.object.visible = true; if (A.blob) A.blob.visible = true; this.mensen.set(k.id, A); this.dingen.push(A.ding); return A; } this.scene?.remove(A.m.object); if (A.blob) this.scene?.remove(A.blob); A.m.dispose?.(); }
    const who = this.list.find(c => c.id === k.id); if (!who) return null; let m; try { m = this.mensM ? await this.mensM.loadMens({ who, renderer: this.renderer, assets: ASSETS, hair: await this.haar?.(who.id) || undefined, ...await this.huid?.(who.id) }) : zonder(); } catch (e) { warn('no body for ' + k.id, e); m = zonder(); } if (this.closed) { m.dispose?.(); return null; }
    const M = { id: k.id, k, who, m, status, kind: (k.kinds || ['haar'])[0], aan: false, box: new THREE.Box3(), zon: { value: 1 } }; m.object.traverse(o => { if (o.isMesh) for (const x of [].concat(o.material)) sunFor(x, M.zon); }); this.scene.add(m.object); if (!m.schaduw) { M.blob = makeBlob(); this.scene.add(M.blob); } this.mensen.set(k.id, M);
    M.ding = { id: 'klant', z: this, get box() { return m.box || M.box.setFromCenterAndSize(m.object.position.clone().setY(0.85), V(0.55, 1.7, 0.55)); }, doel: m.object, naam: () => (M.druk ? null : M.status === 'wacht' ? (M.gegroet ? W.klant.mee : W.klant.hallo(who.name)) : M.status === 'klaar' && !/^(kassa|rij)/.test(M.op) ? W.klant.kassa : null), doe: () => this.spreek(M) }; this.dingen.push(M.ding); return M;
  }
  zet(M, plek) { const P = this.plek(plek); M.op = plek; M.naar = null; M.m.plaats(P.p[0], P.p[1], P.kijk); this.relight = 2; return P; }
  /** Sitting there already, for whoever was there before the picture came. */
  zitAl(M, P, hoe = 'rust') { M.m.zit(P, hoe)?.catch?.(() => {}); for (let i = 0; i < 40 && M.m.bezig !== false; i++) M.m.update(0.1); }
  waar(M) { const p = M.m.object.position; if (p.x || p.z) return { x: p.x, z: p.z }; const b = M.m.box; return { x: (b.min.x + b.max.x) / 2, z: (b.min.z + b.max.z) / 2 }; }
  /** As the day stands: who waits sits in the hall, who is being treated sits in the chair, who is done stands beside it. */
  async present() {
    const l = this.C?.dag?.()?.klanten || []; await Promise.all(l.filter(k => /^(binnen|wacht|bezig|klaar)$/.test(k.status)).map(async k => {
      const M = await this.mens(k, k.status === 'binnen' ? 'wacht' : k.status); if (!M) return; if (M.status === 'wacht') { const n = this.bank(); const P = this.zet(M, n); if (P.zit) this.zitAl(M, P); }
      if (M.status === 'bezig') { M.aan = true; const n = PLACE[M.kind] || 'stoel', P = this.zet(M, n); if (P.zit) this.zitAl(M, P); } if (M.status === 'klaar') { const n = PLACE[(k.kinds || []).at(-1)] === 'bed' && !this.bezet('bed') ? 'bed' : ['naast', 'naast2', 'naast_bed'].find(n => this.plek(n) && !this.bezet(n)) || 'naast', P = this.zet(M, n); if (P.zit) this.zitAl(M, P, 'rand'); }   // from the bed she still has to get up
    }).map(p => p.catch(e => warn('client', e))));
  }
  /** A free place to wait: one she can get to, and that shuts nobody else in. */
  bank(M = null) {
    const V = this.verkeer, free = n => this.plek(n) && !this.bezet(n, M) && (!this.plek(n).koop || this.C?.heeft?.(this.plek(n).koop)), seats = ['bank2', 'bank1', 'fauteuil', 'bank3', 'bank4'].filter(n => this.P[n] && free(n)), own = [...(M?.id || '')].reduce((a, c) => a + c.charCodeAt(0), this.C?.dag?.()?.nr || 0), l = seats.slice(own % 3 % Math.max(1, seats.length)).concat(seats), from = this.P.binnen?.p || [-5.45, -1.8], door = this.P.doorgang?.p || [-2.41, -0.42];
    for (const n of [...l, 'wacht', 'wacht2', 'rij2']) { if (!free(n) || n === 'wacht2' && this.C?.heeft?.('bank2')) continue; const P = this.plek(n), v = P.zit ? this.voor(P) : { x: P.p[0], z: P.p[1] }, body = [{ x: v.x, z: v.z, r: 0.25 }, { x: P.p[0], z: P.p[1], r: 0.25 }]; if (!P.zit || !this.hal || V.kan(from, [v.x, v.z], M) && ![...this.mensen.values()].some(o => { const s = o !== M && this.plek(o.op || (o.m.zittend ? o.van : o.naar)); const at = this.waar(o), seat = s?.zit && s.p[0] < -2.42; if (o === M || !seat && !(at.x < -5.6 && at.z > -1.7)) return false; const q = seat ? this.voor(s, o) : at; return !V.kan([q.x, q.z], door, o, body); })) return n; } return 'binnen';
  }
  zeg(M, text, seconds = 4) { this.zin(text, seconds, M?.who?.name); if (M) { M.m.zeg?.(true); clearTimeout(M.zegt); M.zegt = setTimeout(() => M.m.zeg?.(false), Math.min(seconds, 0.6 + text.length * 0.05) * 1000); } }
  /** To a place and, when that is a seat, down on it. False when she was sent somewhere else on the way. */
  async lopen(M, n, tempo = 1.1, kijk = null) {
    const P = this.plek(n), to = this.voor(P, M); M.druk = true; M.van = M.op || M.van; M.op = null; M.naar = n; if (this.hal && (this.waar(M).x < -2.42) !== (to.x < -2.42)) { this.deurZet(1); for (let i = 0; i < 60 && this.deurK < 0.6 && !this.closed; i++) await this.even(0.05); if (M.naar !== n || M.weg) return false; }   // nobody walks through a door that is still shut
    if (this.hal && (this.waar(M).z < -3.11) !== (to.z < -3.11)) { this.straat(1); for (let i = 0; i < 80 && (this.straatK || 0) < 0.4 && !this.closed; i++) await this.even(0.05); if (M.naar !== n || M.weg) return false; }
    const ok = await this.verkeer.ga(M, [to.x, to.z], { tempo, eind: P.zit ? to.yaw / D : kijk ?? P.kijk }); if (this.closed || !ok || M.naar !== n) return false;
    if (P.zit) await M.m.zit(P); if (this.closed || M.naar !== n) return false; M.op = n; M.naar = null; M.druk = false; this.relight = 2; return true;
  }
  /** Where somebody stands: at the place itself, or before the seat, with her back to it. */
  voor(P, M = null) { if (!P.zit) return { x: P.p[0], z: P.p[1], yaw: (P.kijk || 0) * D }; if (M?.m.voorPunt) return M.m.voorPunt(P); const a = P.kijk * D, q = P.voor ? { x: P.voor[0], z: P.voor[1] } : { x: P.p[0] + Math.sin(a) * 0.45, z: P.p[1] + Math.cos(a) * 0.45 }; q.yaw = a; return q; }
  async komt(k) {
    this.komend = true; try {
      const M = await this.mens(k, 'binnen'); if (!M) return; M.druk = true; M.m.object.visible = false; if (M.blob) M.blob.visible = false; while (this.bezet('buiten', M)) { await this.even(0.3); if (this.closed) return; } const out = this.hal && this.P.buiten, P = this.zet(M, out ? 'buiten' : 'straatdeur'); if (out) await this.vanVer(M); if (this.closed || M.weg) return; const at = V(out ? -6.1 : P.p[0], 1.2, out ? -3 : P.p[1]); this.C?.zet?.(k.id, 'binnen'); this.sfx('door_bell', { position: at }); this.hal?.bel?.(); this.straat(1); await this.even(0.45); if (this.closed) return; M.m.object.visible = true; if (M.blob) M.blob.visible = true;
      this.sfx('footsteps', { position: at, intensity: 0.6 }); await this.lopen(M, 'binnen', 1.0); if (this.closed) return; M.druk = true; this.straat(0); M.m.kijk?.(this.camera?.position); await this.even(0.7); if (this.closed) return; M.m.kijk?.(null); await this.lopen(M, this.bank(M)); if (this.closed) return; M.status = 'wacht'; this.C?.zet?.(k.id, 'wacht');
    } catch (e) { warn('coming in', e); } finally { this.komend = false; this.wacht = 0; }
  }
  straat(k) { this.straatWens = k; }
  /** The street door stays open for whoever is in it or nearly there, and waits while somebody stands where the leaf comes by. */
  straatDeur() {
    let open = !!this.straatWens, vast = false; const van = (this.straatK || 0) * 95 * D, naar = k => k * 95 * D; for (const M of this.mensen.values()) { if (!M.m.object.visible) continue; const p = this.waar(M), b = M.m.baan, in_ = (x, z) => Math.abs(x + 6.12) < 0.75 && z > -3.75 && z < -2.45; if (in_(p.x, p.z)) open = true; else if (b) for (let i = b.i; i < Math.min(b.n, b.i + (M.naar === 'buiten' ? 210 : 78)); i += 13) if (in_(b.x[i], b.z[i]) && (p.z < -3 || b.z[b.n - 1] < -3)) open = true; }
    this.straatWil = open ? 1 : 0; const to = naar(this.straatWil); if (Math.abs(to - van) < 0.01) return true; for (const M of this.mensen.values()) { if (!M.m.object.visible) continue; const p = this.waar(M), b = M.m.baan; for (const s of to > van ? [0, 0.3] : [0, 0.4, 0.8, 1.2]) { if (s && !b) break; const i = b ? Math.min(b.n - 1, b.i + Math.round(s / b.D)) : 0, dx = (s ? b.x[i] : p.x) + 6.66, dz = (s ? b.z[i] : p.z) + 3.11, l = Math.hypot(dx, dz); if (l > 1.5 || dz < 0.05) continue; const a = Math.atan2(dz, dx), m = Math.asin(Math.min(1, 0.33 / Math.max(l, 0.33))); if (a > Math.min(van, to) - m && a < Math.max(van, to) + m) vast = true; } } return !vast;
  }
  spreek(M) {
    if (M.druk) return; if (M.status === 'wacht' && !M.gegroet) { M.gegroet = true; M.m.kijk?.(this.camera.position); this.sfx('hum'); const own = M.who.text?.nl?.eisen; this.zeg(M, own?.intro || W.hallo[M.id.length % W.hallo.length], 6); return; }
    if (M.status === 'wacht') { const n = PLACE[M.kind] || 'stoel'; if (this.bezet(n, M)) { this.zeg(M, W.bezet?.[n] || (n === 'bed' ? 'Het bed is nog bezet. Ik wacht nog even.' : 'De stoel is nog bezet. Ik wacht nog even.'), 3.5); return; }
      M.status = 'mee'; this.zin(W.mee, 2.2); M.m.kijk?.(null); this.deurZet(1); this.lopen(M, n, 1.24).then(ok => { if (!this.closed && ok) M.aan = true; }).catch(e => warn('walk', e)); return; }
    if (M.status === 'klaar') this.naarKassa(M);
  }
  /** To the counter, or next in line when somebody is paying: behind the last one, never past somebody who was first. */
  naarKassa(M) {
    const Q = ['kassa', 'rij', 'rij2'].filter(n => this.plek(n)), mine = Q.includes(M.op) ? Q.indexOf(M.op) : Q.length; let i = mine; while (i > 0 && !/^(klaar|betaald)$/.test(this.bezet(Q[i - 1], M)?.status)) i--; while (i < mine && this.bezet(Q[i], M)) i++; const n = Q[i]; if (mine === 1 && i === mine && !M.naar) { const H = this.bezet('kassa', M), T = H?.naar === 'kassa' && this.verkeer.taken.get(H); if (T?.wacht > 6 && Math.hypot(this.waar(H).x + 4.85, this.waar(H).z + 0.74) > 1.5) { this.lopen(H, 'rij').catch(e => warn('walk', e)); this.lopen(M, 'kassa').catch(e => warn('walk', e)); return; } }   // she had the counter but cannot get there: the next one goes first
    if (!n || i === mine || M.naar) return; this.deurZet(1); M.m.kijk?.(null); this.lopen(M, n).then(ok => { if (ok && !this.closed) M.m.kijk?.(this.camera?.position); }).catch(e => warn('walk', e));
  }
  /** Can the player see somebody who stands there, outside? Through the open street door, or one of the two windows. */
  ziet(x, z) {
    const c = this.camera.position, f = this.camera.getWorldDirection(V()); if ((x - c.x) * f.x + (z - c.z) * f.z < 0) return false; const u = (-3.42 - c.z) / (z - c.z); if (!(u > 0 && u < 1)) return true;
    for (const d of [-0.4, 0, 0.4]) { const q = c.x + (x + d - c.x) * u; if (q > -6.7 && q < -5.55 || q > -4.35 && q < -3.35 || q > 0.68 && q < 1.96) return true; } return false;
  }
  /** Which way along the houses: a spot where nobody sees her appear or go. */
  ver() { const L = VER.filter(p => !this.ziet(...p)); return L[Math.random() * L.length | 0] || VER[1]; }
  /** She comes along the pavement to the doorstep. */
  async vanVer(M) { const [x, z] = this.ver(); M.m.plaats(x, z, x < -6 ? 90 : 270); M.m.object.position.y = stoepY(x, z); M.m.object.visible = true; if (M.blob) M.blob.visible = true; this.relight = 2; await M.m.loop([[x < -6 ? -7 : -5.2, z], this.P.buiten.p], { tempo: 1.12, eind: 0 }); }
  /** And goes on along it, until nobody sees her any more. */
  async naarVer(M, [x, z] = this.ver()) { await M.m.loop([[x < -6 ? -7 : -5.2, z], [x, z]], { tempo: 1.12 }); for (let i = 0; i < 40 && !this.closed && this.ziet(x, z); i++) await this.even(0.25); }
  /** Has paid: out by the street door. */
  async betaald(id) {
    const M = this.mensen.get(id); if (!M) { this.C?.zet?.(id, 'weg'); return; } M.status = 'betaald'; M.druk = true; M.m.kijk?.(null); try { while ([...this.mensen.values()].some(m => m !== M && (m.op === 'buiten' || m.naar === 'binnen' && this.waar(m).z < -2.3))) { await this.even(0.25); if (this.closed) return; } this.straat(1); this.sfx('door_bell', { intensity: 0.5 }); this.hal?.bel?.(); const out = this.hal && this.P.buiten, heen = this.ver(); await this.lopen(M, out ? 'buiten' : 'straatdeur', 1.1, out ? (heen[0] < -6 ? 270 : 90) : null); if (out && !this.closed && !M.weg) { M.op = 'buiten'; this.straat(0); await this.naarVer(M, heen); } } catch (e) { warn('leaving', e); } if (this.closed) return; this.weg(M); this.straat(0); this.C?.zet?.(id, 'weg');
  }
  weg(M) { M.weg = true; this.verkeer.weg(M); this.gloed.forget(M.m.object); this.dingen = this.dingen.filter(d => d !== M.ding); M.m.object.removeFromParent(); if (M.blob) { M.blob.removeFromParent(); M.blob.geometry.dispose(); } this.mensen.delete(M.id); try { M.m.dispose?.(); } catch (e) { warn('dispose', e); } this.relight = 2; }
  /** The day goes on by itself only in this: the next client comes in when nobody is waiting. */
  dagloop(dt) {
    if (!this.C || this.stilte || this.klusjes.bezig) return; this.wacht = (this.wacht || 0) + dt; for (const M of this.mensen.values()) if (M.status === 'klaar' && !M.druk && M.op !== 'kassa' && (/^rij/.test(M.op) || Math.hypot(this.loper.p.x - this.waar(M).x, this.loper.p.z - this.waar(M).z) > 2.3)) this.naarKassa(M);
    if (this.komend || this.wacht < 4) return; this.wacht = 3; if ([...this.mensen.values()].some(m => /^(binnen|wacht|mee|klaar|betaald)$/.test(m.status))) return; const n = this.C.volgende?.(); if (n && (!n.status || n.status === 'verwacht') && !this.mensen.has(n.id)) this.komt(n);
  }

  // ---- called by the shell ----------------------------------------------------------------------------------------
  plaats(n) {
    this.klusjes?.stop();
    if (n === 'stoel' || n === 'naast') { this.loper.zet(-0.80, -0.62, 52, -8); return; } if (n === 'bed') { this.loper.zet(-0.35, -1.08, 178, -14); return; } const P = this.plek(n) || this.plek('begin'); this.loper.zet(P.p[0], P.p[1], P.kijk, -4);
  }
  /** A page lies over the salon: nobody walks, the picture goes on. */
  rust(on) { this.stilte = !!on; if (on) { this.loper?.muis.wil(false); this.stick?.los(); } this.el?.classList.toggle('rust', this.stilte); if (on) { this.klusjes?.stop(); this.loper?.stil(); this.gloed?.to(null); this.ding = null; } this.canvas.style.cursor = ''; }
  /** Shows what was bought and hides what was not (names of src/carriere/geld.js; hal.toon knows the same ones). */
  spullen() { const names = new Set([...(this.halM?.BOTS || []).map(b => b.koop).filter(Boolean), ...(this.hal?.koopbaar || []), ...(this.C?.staat?.spullen || [])]); if (this.C?.heeft && this.hal?.toon) for (const n of names) try { this.hal.toon(n, !!this.C.heeft(n)); } catch (e) { warn('things', e); } this.hal?.muziek?.(!!this.C?.heeft?.('platenspeler')); if (this.ruimte && this.halM) this.obstacles(); if (this.ruimte) this.verkeer.warm(); this.relight = 2; this.klusjes?.bijwerken(); }

  // ---- on the screen ----------------------------------------------------------------------------------------------
  page() {
    if (!document.querySelector('link[data-zaak]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./zaak.css', import.meta.url).href; l.dataset.zaak = ''; document.head.append(l); }
    const e = this.el = document.createElement('div'); e.className = 'zaak'; this.labelEl = document.createElement('div'); this.labelEl.className = 'zaak-label'; this.zinEl = document.createElement('div'); this.zinEl.className = 'zaak-zin'; this.zinEl.setAttribute('role', 'status'); this.stopEl = document.createElement('button'); this.stopEl.className = 'zaak-stop'; this.stopEl.textContent = W.terug; this.stopEl.hidden = true; this.stopEl.onclick = () => this.klusjes.stop(); this.stip = document.createElement('i'); this.stip.className = 'zaak-stip'; e.append(this.stip, this.labelEl, this.zinEl, this.stopEl); (this.root || document.body).append(e);
  }
  zin(text, seconds = 4, name = '') { const e = this.zinEl; clearTimeout(this.zinT); if (!e) return; if (!text) { e.classList.remove('aan'); return; } e.textContent = ''; if (name) { const b = document.createElement('b'); b.textContent = name; e.append(b); } e.append(text); e.classList.add('aan'); if (seconds) this.zinT = setTimeout(() => e.classList.remove('aan'), seconds * 1000); }
  label(d) {
    const e = this.labelEl; if (!d) { e.classList.remove('aan'); return; } if (e.textContent !== d.tekst) e.textContent = d.tekst; const b = d.box, v = this._l ??= V(); b.getCenter(v); v.y = b.max.y + 0.16; if (d.punt) v.copy(d.punt); v.project(this.camera); if (v.z > 1) { e.classList.remove('aan'); return; }
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight, W2 = (this._w = e.offsetWidth || 120) / 2, rand = AANRAAK ? 72 : 14, x = clamp((v.x + 1) / 2 * w, W2 + rand, w - W2 - rand), q = AANRAAK && document.querySelector('.cr-hud')?.getBoundingClientRect(), y = clamp((1 - v.y) / 2 * h, !AANRAAK ? 60 : Math.max(x - W2 < 126 ? 86 : 34, q && x + W2 > q.left - 8 ? q.bottom + 28 : 0), h - (AANRAAK ? 120 : 150)); this.lx = e.classList.contains('aan') ? damp(this.lx, x, 0.05, 1 / 60) : x; this.ly = e.classList.contains('aan') ? damp(this.ly, y, 0.05, 1 / 60) : y; e.style.transform = `translate(${(this.lx - W2).toFixed(1)}px,${(this.ly - 20).toFixed(1)}px)`; e.classList.add('aan');
  }

  // ---- every picture ----------------------------------------------------------------------------------------------
  resize() {
    const c = this.canvas, w = Math.max(2, c.clientWidth || innerWidth || 1280), h = Math.max(2, c.clientHeight || innerHeight || 800), cap = Math.min(this.level.max, devicePixelRatio || 1); if (cap !== this.gov.cap || Math.abs(w * h / this.gov.points - 1) > 0.15) this.gov.fit(cap, w * h);
    this.pr = this.vast || this.gov.pixelRatio; this.renderer.setPixelRatio(this.pr); this.renderer.setSize(w, h, false); this.renderer.getDrawingBufferSize(this.size); this.pipe.setSize(this.size.x, this.size.y); const a = w / h, cam = this.camera; cam.aspect = a; cam.fov = 2 * Math.atan(Math.tan(29 * D) * clamp(1.35 / a, 1, 1.5) * Math.min(1, 1.87 / a)) / D; cam.updateProjectionMatrix();   // a narrow window sees a little higher, a phone on its side no wider than 92 degrees: beyond that people at the edge are pulled wide
  }
  /** Somebody cannot pass: she asks, and a player who stays put takes a step aside. */
  langs(M, dt) {
    const w = this.verkeer.opHoudt(M) === 'speler' && this.verkeer.taken.get(M)?.lijn, L = this.loper; if (!w) { M.vast = 0; return; } const was = M.vast || 0; M.vast = was + dt; if (this.stilte) return;
    if (was < 1.2 && M.vast >= 1.2) this.zeg(M, W.langs, 3); if (M.vast < 3.4 || L.keys.size || L.route && Math.hypot(this.verkeer.sp.vx, this.verkeer.sp.vz) > 0.15 || this.klusjes.bezig) return; M.vast = 1.3;
    const p = L.p, me = this.waar(M), line = [[me.x, me.z], ...w], far = (x, z) => { let d = 9; for (let i = 1; i < line.length; i++) { const [ax, az] = line[i - 1], bx = line[i][0] - ax, bz = line[i][1] - az, k = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1)); d = Math.min(d, Math.hypot(x - ax - bx * k, z - az - bz * k)); } return d; }; const spots = [];
    for (const r of [0.45, 0.7, 1.0, 1.4, 1.9, 2.5]) for (let a = 0; a < 16; a++) { const x = p.x + Math.cos(a * Math.PI / 8) * r, z = p.z + Math.sin(a * Math.PI / 8) * r; if (this.ruimte.vrij(x, z) < 0.212) continue; const d = Math.min(0.72, far(x, z)); if (d > 0.56) spots.push({ x, z, s: r - 6 * d }); }
    for (const c of spots.sort((a, b) => a.s - b.s).slice(0, 8)) { const l = this.verkeer.pad([p.x, p.z], [c.x, c.z], this.lijven, { r: 0.205, vrij: (x, z) => this.ruimte.vrij(x, z) }) || this.verkeer.pad([p.x, p.z], [c.x, c.z], this.lijven, { r: 0.16, vrij: (x, z) => this.ruimte.vrij(x, z) }); if (!l) continue; L.naar(c, { kijkNaar: { x: me.x, y: 1.5, z: me.z } }); const R = L.route; if (R) { R.L = l; R.i = 0; R.l = l.reduce((s, q, i) => s + Math.hypot(q[0] - (i ? l[i - 1][0] : p.x), q[1] - (i ? l[i - 1][1] : p.z)), 0); } break; }
  }
  /** The people for one step: who goes where, the doors that wait for them, and their bodies. */
  volk(dt) {
    if (this.wek.length) { const l = this.wek.filter(w => w.t <= this.time); if (l.length) { this.wek = this.wek.filter(w => w.t > this.time); for (const w of l) w.r(); } }
    this.verkeer.stap(dt); let move = false; for (const M of this.mensen.values()) {
      // who is behind a wall or behind your back only has to be in the right place in time: her joints and her hair are worked out some fifteen times a second
      if (this.zien && M.m._ && !this.zien.mens(M)) { if ((M.spaar = (M.spaar || 0) + dt) >= 0.06) { M.m.update(M.spaar); M.spaar = 0; } } else { M.m.update(dt + (M.spaar || 0)); M.spaar = 0; }
      const p = this.waar(M); this.stappen(M, p, 0.5, 0.58); M.zon.value = 0.14 + 0.86 * clamp((p.x + 2.75) / 0.9); this.langs(M, dt); const y = M.m.object.position.y = stoepY(p.x, p.z); if (M.blob) M.blob.position.set(p.x, y + 0.0045, p.z); if (M.m.bezig && (!AANRAAK || p.x > -3)) move = true; } this.verkeer.tel(dt);
    if (!this.deurWil && this.deurK > 0 && this.verkeer.doorgang()) this.deurWil = 1; return move;   // a door does not close on somebody
  }
  /** The sound of feet: one step for every length walked. who: anything that keeps its own count. */
  stappen(who, p, loud, length) {
    const q = who.voet ||= { x: p.x, z: p.z, d: 0 }, d = Math.hypot(p.x - q.x, p.z - q.z); q.x = p.x; q.z = p.z; if (d > 0.4) { q.d = 0; return; } q.d += d; if (q.d > length) { q.d -= length; this.sfx('footstep', { position: V(p.x, 0.05, p.z), intensity: loud }); }
  }
    tik(now) {
    const real = (now - this.last) / 1000; this.last = now; if (this.lost) return; const dt = clamp(real, 0, 0.1); this.fps = this.fps ? this.fps + (1 / Math.max(real, 1e-3) - this.fps) * 0.05 : 60;
    if (real > 0 && !this.vast && this.gov.tick(real, this.timer.ms.total || 0) && this.gov.pixelRatio !== this.pr) this.stale = true; if (this.stale) { this.stale = false; this.resize(); }
    try { this.stap(dt); } catch (e) { if (!this.fout) warn('step', e); this.fout = e; } this.teken(dt);
  }
  stap(dt) {
    this.time += dt; const L = this.loper; L.muis.wil(!this.stilte && !this.klusjes.bezig && this.prefs.vrij !== false); this.stip.classList.toggle('aan', L.muis.vast); L.update(dt); this.dagloop(dt); this.klusjes.update(dt);
    if (this.deurK !== this.deurWil) { // a door has weight: slow at both ends. It waits while somebody stands in its way
      this.deurV = damp(this.deurV || 0, Math.sign(this.deurWil - this.deurK) * 0.95, 0.18, dt); const k = clamp(this.deurK + this.deurV * dt * clamp(Math.abs(this.deurWil - this.deurK) * 5 + 0.12)); this.deurK = Math.abs(k - this.deurWil) < 0.004 ? this.deurWil : k; if (this.deurK === this.deurWil) this.deurV = 0; this.deur?.open(this.deurK);
      for (const o of this.ruimte.dingen) if (o.deur === 'groen') o.uit = this.deurK < 0.4; if (this.dicht) this.dicht.uit = this.deurK > 0.7; const B = this.blad, d = this.deur; if (B && d.as) { B.uit = this.deurK < 0.02; const a = d.side * d.hoek; B.draai = a / D; B.x = d.as.x + Math.sin(a) * d.side * d.breed / 2; B.z = d.as.z + Math.cos(a) * d.side * d.breed / 2; }
    }
    if (this.straatDeur() && this.straatK !== (this.straatWil || 0)) { this.straatK = damp(this.straatK || 0, this.straatWil || 0, 0.35, dt); if (Math.abs(this.straatK - (this.straatWil || 0)) < 0.004) this.straatK = this.straatWil || 0; this.hal?.deuren?.straat?.open?.(this.straatK); for (const o of this.ruimte.dingen) if (o.deur === 'straat') o.uit = this.straatK < 0.3; }
    this.stappen(this, this.loper.p, 0.32, 0.72); const move = this.volk(dt); if (move) this.relight = 2; else if (this.mensen.size && this.frame % (AANRAAK ? 30 : 6) === 0) this.relight = Math.max(this.relight, 1);
    const R = this.ring; if (R.visible) { const on = !!L.route; R.k = damp(R.k, on ? 1 : 0, on ? 0.08 : 0.16, dt); R.material.uniforms.uK.value = R.k; R.material.uniforms.uT.value = this.time; if (!on && R.k < 0.02) R.visible = false; }
    if (!this.stilte) { this.ding = this.klusjes.bezig ? null : this.zoek(); this.gloed.to(this.ding?.id === 'klant' ? null : this.ding?.doel || null); this.label(this.ding); this.stick?.toon(this.ding, !this.klusjes.S, !!this.klusjes.bezig); if (!L.ptr.mode && !this.klusjes.bezig) this.canvas.style.cursor = L.muis.vast ? 'none' : this.ding && L.ptr.over ? 'pointer' : ''; } else this.label(null);
    this.gloed.update(dt, this.time); if (this.frame % 4 === 0) this.audio?.setListener?.(this.camera);
  }
  teken(dt, all = false) {
    const { renderer, scene, camera, mirror, pipe, timer, size, gov, lights } = this, t0 = performance.now(), seen = this.seen ??= { cam: new THREE.Matrix4(), proj: new THREE.Matrix4() }; this.frame++; renderer.info.reset(); timer.poll(); scene.matrixWorldAutoUpdate = true; scene.updateMatrixWorld(); scene.matrixWorldAutoUpdate = false; this.sun();
    if (this.frame % 3 === 0) timer.begin('total'); const light = all || this.frame < 5 || this.relight > 0 && this.frame % (gov.now.lightEvery > 2 ? 3 : 2) === 0; if (this.zien && !all && this.frame >= 5) this.lampen(); else { if (light) { lights.key.shadow.needsUpdate = lights.rim.shadow.needsUpdate = true; this.relight = Math.max(0, this.relight - 1); } renderer.shadowMap.needsUpdate = light; }
    if (mirror && this.zien && !this.zien.spiegel(camera)) { mirror.visible = false; if (mirror.rt && ++mirror.unseen > 900) { mirror.rt.dispose(); mirror.rt = null; mirror.material.uniforms.tR.value = null; } }
    else if (mirror) { const still = !all && this.frame > 4 && mirror.visible && seen.cam.equals(camera.matrixWorld) && seen.proj.equals(camera.projectionMatrix); seen.cam.copy(camera.matrixWorld); seen.proj.copy(camera.projectionMatrix); if (!still || this.klusjes.bezig || this.frame % 2 || this.frame < 8) mirror.render(camera, size.x, size.y, Math.min(mirror.scale * gov.now.mirrorScale, 1.1)); }
    renderer.setRenderTarget(pipe.main); renderer.setClearColor(0x1a1512, 1); renderer.autoClear = true; renderer.render(scene, camera); discard(renderer, pipe.main); pipe.finish(camera, null, this.time, false); timer.end('total'); renderer.setRenderTarget(null); this.cpu = damp(this.cpu || 0, performance.now() - t0, 0.3, dt || 1 / 60);
  }
  /** On a phone the two lamps take turns with their shadows, and only while the salon can be seen: the hall has no sun of its own. */
  lampen() {
    const { renderer, lights, zien } = this, f = this.frame & 3; zien.stel(this.camera, false); const nu = this.relight > 0 && !(f & 1) && !(zien.hier === 2 && zien.dicht); if (nu) { (f ? lights.rim : lights.key).shadow.needsUpdate = true; this.relight = Math.max(0, this.relight - 0.5); } renderer.shadowMap.needsUpdate = nu;
  }
  stats() { return { fps: Math.round(this.fps || 0), cpu: +(this.cpu || 0).toFixed(1), gpu: this.timer?.summary().total, pr: this.pr, step: this.gov?.now.name, size: [this.size.x, this.size.y], calls: this.renderer?.info.render.calls, tri: this.renderer?.info.render.triangles, mem: this.renderer && { ...this.renderer.info.memory }, marks: this.marks }; }

  /**
   * Everything away again. Gives a fresh canvas, for a canvas that has lost its picture cannot be used again.
   * `weggeruimd` is then a promise: true when what was still loading has stopped, the card has let go of its context and the browser has had a moment to clear up. The next thing that is big begins after that.
   */
  close() {
    if (this.closed) return this.vers; this.closed = true; cancelAnimationFrame(this.raf); this.life.abort(); clearTimeout(this.zinT); const old = this.canvas, fresh = old.cloneNode(false); for (const a of ['style', 'width', 'height']) fresh.removeAttribute(a);
    for (const f of [() => this.klusjes?.dispose(), () => { for (const M of new Set([...this.mensen.values(), this.alvast].filter(Boolean))) { clearTimeout(M.zegt); M.m.dispose?.(); } }, () => this.hal?.dispose?.(), () => this.pipe?.dispose(), letGo, () => this.renderer?.dispose(), () => this.renderer?.forceContextLoss?.(), () => this.scene?.clear()]) try { f(); } catch (e) { warn('close', e); }
    const kwijt = new Promise(ok => { if (!old.getContext || !this.renderer) return ok(); old.addEventListener('webglcontextlost', () => ok(), { once: true }); setTimeout(ok, 400); }), laadt = this.laadt, tik = () => new Promise(ok => { let k = 0; const f = () => (k++ ? ok() : setTimeout(ok, 30)); requestAnimationFrame(f); setTimeout(f, 200); });
    this.weggeruimd = (async () => { await Promise.race([Promise.allSettled([laadt, kwijt]), rest(2.5)]); for (let i = 0; i < 4; i++) await tik(); return true; })();
    this.stick?.dispose(); this.stick = null; this.el?.remove(); old.width = old.height = 1; old.replaceWith(fresh); this.vers = fresh; for (const k of ['renderer', 'scene', 'camera', 'room', 'hal', 'mirror', 'pipe', 'lights', 'loper', 'klusjes', 'gloed', 'bedGroup', 'deur', 'ring', 'shade', 'canvas', 'seen', 'timer', 'sun']) this[k] = null; for (const M of this.mensen.values()) { M.weg = true; M.m = M.ding = M.blob = null; } this.mensen.clear(); this.dingen = [];
    // the walkers hold on to all of it by a few threads of their own: what they share, the reader beside the game, who was under way
    if (AANRAAK) { try { vergeet(); sluit(); this.verkeer.taken.clear(); this.verkeer.kaart = null; } catch (e) { warn('close', e); } this.wek = []; for (const k of ['zien', 'gereedschap', 'halM', 'mensM', 'P', 'ruimte', 'blad', 'dicht', 'lampjes', 'laadt', 'alvast', 'ding', 'gemikt', 'gov', 'size', 'haar', 'huid', '_f', '_h', '_c', '_l', 'el', 'labelEl', 'zinEl', 'lijven']) this[k] = null; this.verkeer.lijven = []; this.F.clear(); } return fresh;
  }
}
export { OOG };
