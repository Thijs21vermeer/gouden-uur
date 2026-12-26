import * as THREE from 'three';
import { patchShadows } from './shadows.js';
import { GpuTimer, clamp, damp, smooth, minJerk, patchOutput, discard } from './util.js';
import { Pipeline } from './post.js';
import { Mirror } from './mirror.js';
import { CameraRig, STOPS } from './cameras.js';
import { loadRoom, makeLights, makeEnvironment, sunOnWall, HEAD, KEY_BOX } from './room.js';
import { Effects } from './effects.js';
import { loadClient } from './client.js';
import { Tools } from './tools.js';
import { groundShadow } from './ground.js';
import { UV_LAYER, BAKE_LAYER } from './skin.js';
import { Governor } from './governor.js';
import { LightMood } from './light.js';
import { updateVeil, hairMesh } from './veil.js';
import { hairShape } from './shoulder.js';
import { Aside } from './aside.js';
import { lightRadius } from './shadows.js';
import { wake, sleep, sleeps, seenIn, texturesOf, ahead, ready } from './pictures.js';
import { AANRAAK } from '../tel/telefoon.js';
import { Weg } from './weg.js';

const LEVELS = {
  low: { shadow: 1024, rim: true, uv: 640, samples: 4, mirror: 0.8, dof: false, bloom: true, max: 1.25 },
  medium: { shadow: 2048, rim: true, uv: 768, samples: 4, mirror: 0.9, dof: false, bloom: true, max: 1.75 },
  high: { shadow: 2048, rim: true, uv: 768, samples: 4, mirror: 1.0, dof: false, bloom: true, max: 2 }
};
const NAMES = { laag: 'low', middel: 'medium', gemiddeld: 'medium', hoog: 'high', auto: 'high', ultra: 'high' };

/**
 * Everything you see except the hair. See CONTRACT.md for the API.
 * Extra, not in the contract: `options` (assets path), `lighting` (key, rim, directions), `info` (what is real and
 * what is a stand-in), `exposure`.
 */
export async function createLook({ canvas, quality = 'high', onProgress = () => {}, assets = new URL('../../assets/', import.meta.url).href, clientUrls, skinMap, toolsLater = false, picturesLater = false, beard = null, environment = new URLSearchParams(globalThis.location?.search || '').get('env') || 'jpg' }) {
  const level = n => LEVELS[NAMES[n] || n] || LEVELS.high; let q = level(quality); patchShadows(); patchOutput();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;                        // the tone curve sits in the last pass
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false;
  // shadow casters are looked up through the camera's layers; the texture-space camera has none of them on
  let weg = null;   // phone: what is not in the picture (weg.js); its shadow may be
  { const sm = renderer.shadowMap, draw = sm.render.bind(sm); sm.render = (l, s, c) => { const m = c.layers.mask; c.layers.mask = 1; if (weg && sm.needsUpdate) weg.whole(() => draw(l, s, c)); else draw(l, s, c); c.layers.mask = m; }; }
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1.6, 0.03, 20); scene.name = 'salon_scene';
  const timer = new GpuTimer(renderer.getContext()), step = (a, b) => p => onProgress(a + (b - a) * clamp(p));
  onProgress(0.02); ready(renderer);
  // picturesLater: her pictures, those of the room and the shaders arrive while the caller goes on with her hair. Before the first drawing he waits for `look.arrived()`.
  const under = picturesLater ? [] : null; if (picturesLater) ahead(assets + 'salon.glb', ...(clientUrls || []), assets + 'tools.glb', assets + 'beauty/stations.glb');

  // ---- room, light
  const room = await loadRoom({ renderer, url: assets + 'salon.glb', onProgress: step(0.02, 0.45), later: under }); scene.add(room.group);
  const lights = makeLights(scene, { shadowSize: q.shadow, rimShadow: q.rim });
  const turntable = new THREE.Group(); turntable.name = 'turntable'; scene.add(turntable); if (room.chair) { turntable.attach(room.chair); if (room.chairBase) scene.attach(room.chairBase); }
  const env = await makeEnvironment({ renderer, scene, base: assets, room, prefer: environment, keep: picturesLater }); scene.environment = env.texture; scene.environmentIntensity = room.real ? 1.45 : 0.8; if (room.real) { lights.key.intensity = 1.9; lights.key.color.setRGB(1.0, 0.87, 0.73); }
  onProgress(0.5);

  // ---- client
  const C = await loadClient({ renderer, scene, parent: turntable, urls: clientUrls || [assets + 'client.glb'], beard, lights, onProgress: step(0.5, 0.85), uvSize: skinMap || (AANRAAK ? 608 : q.uv),   /* the light in her skin is spread over more than half a millimetre anyway */ later: under }); const client = C.api;
  const mirror = room.mirror ? new Mirror(renderer, scene, room.mirror, { samples: q.samples, scale: q.mirror }) : null;
  const tools = new Tools(scene), hairTools = (await tools.load(assets + 'tools.glb', step(0.85, 0.97))) || [];
  // toolsLater: the pictures of the hair tools (185 MB on the card) wait until somebody wakes them
  const all = l => ({ traverse: f => [].concat(l).forEach(o => o?.traverse(f)) }), pictures = { hairTools, wake: l => wake(renderer, texturesOf(all(l))), sleep: l => sleep(texturesOf(all(l)), scene), asleep: l => sleeps(all(l)), seen: () => wake(renderer, seenIn(scene)) }; tools.wake = pictures; if (!toolsLater) await pictures.wake(hairTools);
  C.ctx.camera = camera; C.ctx.tool = () => tools.point; C.ctx.busy = () => tools.busy; if (mirror) C.ctx.mirror = (v, o) => mirror.reflectPoint(v, o);
  if (C.skin) C.skin.bake([C.skinMesh, ...C.meshes(C.parts.clothing), ...C.meshes(C.parts.lashes).filter(() => false), ...(C.eyes?.eyes.map(e => e.mesh) || [])]);

  if (room.real) groundShadow(renderer, scene, [room.chair, room.chairBase, client.object]);

  // ---- the light of the big moment
  const glow = new LightMood(lights, scene, a => lightRadius(KEY_BOX.width, KEY_BOX.depth, a)); let lightWish = null;

  // ---- camera and picture
  const rig = new CameraRig(camera, { bounds: room.bounds, mirrorZ: mirror ? mirror.point.z : 1.25 }); rig.hair = () => hairShape(hairMesh(), turntable.rotation.y);
  const aside = new Aside(room.group, HEAD); for (const [name, y] of [['trolley', 1.45], ['station_top', 1.30]]) { const o = room.group.getObjectByName(name); if (!o) continue; const box = new THREE.Box3().setFromObject(o); rig.over.push({ box, y }); if (name === 'trolley') rig.solid.push(box); }
  let focus = 0; const pipe = new Pipeline(renderer, q); pipe.grade.exposure = 1.0;
  let W = 1, H = 1, pr = Math.min(q.max, globalThis.devicePixelRatio || 1), frame = 0, time = 0, last = 0, chair = null; const size = new THREE.Vector2();
  const cpu = { ms: 0 }, gov = new Governor(pr, (canvas.clientWidth || innerWidth) * (canvas.clientHeight || innerHeight)), seen = { cam: new THREE.Matrix4(), proj: new THREE.Matrix4() };
  function resize() {
    const w = Math.max(2, canvas.clientWidth || globalThis.innerWidth || 1280), h = Math.max(2, canvas.clientHeight || globalThis.innerHeight || 800); W = w; H = h;
    const cap = Math.min(q.max, globalThis.devicePixelRatio || 1); if (cap !== gov.cap || Math.abs(w * h / gov.points - 1) > 0.15) { gov.fit(cap, w * h); api?.onDetail?.(gov.now.hair); } pr = api?.fixedPixelRatio || gov.pixelRatio;
    renderer.setPixelRatio(pr); renderer.setSize(w, h, false); renderer.getDrawingBufferSize(size); pipe.setSize(size.x, size.y); rig.aspect = w / h; camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  /**
   * Sharper when there is time left, lighter when there is not; governor.js decides. Another size wipes the canvas, and a wiped canvas is an empty picture for the player. So whoever wants another size
   * (the governor, the window, the settings) only says so, and it happens here: at the start of a frame, before that frame is drawn.
   */
  let stale = false; const later = () => { stale = true; };
  function adapt(dt) {
    if (dt > 0 && !api.fixedPixelRatio && gov.tick(dt, timer.ms.total || 0)) { if (gov.pixelRatio !== pr) stale = true; api.onDetail?.(gov.now.hair); }
    if (stale) { stale = false; resize(); }
  }

  if (AANRAAK) weg = new Weg({ scene, client, room: room.group, head: HEAD });
  lights.key.shadow.autoUpdate = lights.rim.shadow.autoUpdate = false;
  const sunPatch = sunOnWall(room, lights.rim), anchor = room.group.getObjectByName('anchor_water'), effects = new Effects(scene, tools, { head: HEAD, basin: anchor ? anchor.getWorldPosition(new THREE.Vector3()) : null });
  /**
   * How much is going on. `still`: nothing the player could see moving in the mirror, so it can do with every other
   * frame. `calm`: that for a while and no tool at work (hair has come to rest too), so the light need not hurry either.
   */
  const motion = { fixed: false, still: false, calm: false, since: 0, cam: new THREE.Matrix4(), pts: [0, 1, 2].map(() => new THREE.Vector3()), now: [0, 1, 2].map(() => new THREE.Vector3()), morphs: null };
  function watch(dt) {
    const M = motion, C1 = camera.matrixWorld.elements, C0 = M.cam.elements; let cam = 0; for (let i = 0; i < 16; i++) cam = Math.max(cam, Math.abs(C1[i] - C0[i])); M.cam.copy(camera.matrixWorld);
    // two points of her head and the tool, in metres per second
    const [face1, crown, tool] = M.now; face1.set(0, 1.25, 0.15); crown.set(0, 1.40, 0); if (client.headMatrix) { face1.applyMatrix4(client.headMatrix); crown.applyMatrix4(client.headMatrix); } if (tools.holder.visible) tool.setFromMatrixPosition(tools.holder.matrixWorld); else tool.set(0, -5, 0);
    let speed = 0; for (let i = 0; i < 3; i++) { speed = Math.max(speed, M.pts[i].distanceTo(M.now[i]) / Math.max(dt, 1e-3)); M.pts[i].copy(M.now[i]); }
    let face = 0; const f = C.skinMesh?.morphTargetInfluences; if (f) { M.morphs ??= new Float32Array(f.length); for (let i = 0; i < f.length; i++) { face += Math.abs(f[i] - M.morphs[i]); M.morphs[i] = f[i]; } }
    M.fixed = cam < 3e-5; const rest = M.fixed && !chair && speed < 0.06; M.speed = speed; M.face = face; M.still = rest && face < 0.05; M.since = rest && !(tools.holder.visible && (tools.goal || 0) > 0.05) ? M.since + dt : 0; M.calm = M.still && M.since > 0.8;
  }

  function drawScene(cam, pipeline, w, h, mirrorScale, all = false) {
    // Light changes far slower than the picture: every other frame refreshes the main shadow, and in between the light
    // inside the skin and the window's shadow take turns. The first view that needs a shadow map draws it.
    // every place in the room was worked out just before this; without this three does it again for each of the four or five pictures
    scene.matrixWorldAutoUpdate = false;
    const every = Math.max(gov.now.lightEvery, (AANRAAK || motion.calm) && !all ? 4 : 0), turn = frame % (every * 2), even = turn % every === 0, skinTurn = turn === every >> 1, odd = turn === every + (every >> 1); if (all || frame < 4) lights.key.shadow.needsUpdate = lights.rim.shadow.needsUpdate = true; else if (even) lights.key.shadow.needsUpdate = true; else if (odd) lights.rim.shadow.needsUpdate = true;
    timer.begin('shadows+skin'); renderer.shadowMap.needsUpdate = all || frame < 4 || even || odd;
    if (C.skin && !(weg && cam === camera && !all && weg.see(cam))) { // after a jump of the camera at once, otherwise it would see skin that was skipped so far
      const eye = seen.eye ??= new THREE.Vector3(), was = seen.was ??= new THREE.Vector3(0, -9, 0); eye.setFromMatrixPosition(cam.matrixWorld).sub(HEAD); const held = tools.holder.visible && /mirror/i.test(tools.name || ''), jump = eye.angleTo(was) > 0.14 || held !== seen.held; seen.held = held;   // a mirror in the hand shows her from yet another side
      // a blink, an opening mouth or a turning chair cannot wait for its turn
      const inf = C.skinMesh.morphTargetInfluences, lid = inf?.[seen.lid ??= C.skinMesh.morphTargetDictionary?.eyeBlinkLeft] || 0, jaw = inf?.[seen.jaw ??= C.skinMesh.morphTargetDictionary?.jawOpen] || 0, quick = !!chair || Math.abs(lid - (seen.lidAt || 0)) > 0.3 || Math.abs(jaw - (seen.jawAt || 0)) > 0.12;
      if (C.skin.due && !all && !jump) C.skin.finish(); else if (all || skinTurn || quick || jump || frame < 4) { seen.lidAt = lid; seen.jawAt = jaw; was.copy(eye); C.skin.update(cam, mirror?.visible || jump ? mirror?.reflectPoint(eye.add(HEAD)) : null, held, AANRAAK && !all && !jump && frame >= 4); }
    } timer.end('shadows+skin');
    if (mirror) {
      // when the machine is short of time, a still camera gets a new mirror picture every other frame
      const still = !all && frame > 4 && mirror.visible && seen.cam.equals(cam.matrixWorld) && seen.proj.equals(cam.projectionMatrix); if (!all) { seen.cam.copy(cam.matrixWorld); seen.proj.copy(cam.projectionMatrix); }
      const half = !all && mirror.visible && ((still && gov.now.mirrorEvery > 1) || motion.still);                 // the odd frames: the even ones have the shadows
      if (!half || frame % 2) { timer.begin('mirror'); mirror.render(cam, w, h, mirrorScale ?? Math.min(mirror.scale * gov.now.mirrorScale, 1.1)); timer.end('mirror'); }
    }
    timer.begin('scene'); renderer.setRenderTarget(pipeline.main); renderer.setClearColor(0x1a1512, 1); renderer.autoClear = true; const draw = weg && cam === camera ? () => weg.without(() => renderer.render(scene, cam)) : () => renderer.render(scene, cam); if (cam === camera) aside.around(draw); else aside.photo(cam.position, draw); discard(renderer, pipeline.main); timer.end('scene'); scene.matrixWorldAutoUpdate = true;
  }

  // The chair turns at the start of the client's step, so that her head, the hair that follows it and the chair are in the
  // same place in the picture. One picture later it would be up to 13 mm at the arm rests during a quick turn.
  const stepClient = client.update; client.update = dt => {
    if (chair) { chair.t += clamp(dt || 0, 0, 0.1); const k = minJerk(chair.t / chair.T); turntable.rotation.y = chair.from + (chair.to - chair.from) * k; if (k >= 1) chair = null; rig.chair = turntable.rotation.y; } turntable.updateWorldMatrix(true, false);
    stepClient.call(client, dt);
  };

  function render(dt = 1 / 60) {
    const t0 = performance.now(); dt = clamp(dt, 0, 0.1); time += dt; frame++; renderer.info.reset(); timer.poll();
    adapt(last ? (t0 - last) / 1000 : 0); last = t0;
    tools.update(dt); if (!client.updated) client.update(dt); client.updated = false;
    rig.update(dt, { hold: tools.busy, reveal: /^(reveal|mirror)$/.test(rig.stop) && !tools.holder.visible });
    aside.update(camera.position, dt);
    // by itself: the reveal gets its own light, and keeps it for the photo and the last card, until the work goes on
    const auto = rig.floorGoal ? 'day' : /^(reveal|mirror)$/.test(rig.stop) ? 'reveal' : glow.name === 'reveal' && /^(front|consult|close)$/.test(rig.stop) && !tools.holder.visible ? 'reveal' : 'day', wish = lightWish || auto;
    if (wish !== glow.name) glow.to(wish, 1.4); const relit = glow.update(dt); if (relit) lights.key.shadow.needsUpdate = true;
    // over her shoulder the lens is set on her reflection: her real hair goes out of focus as the camera comes close to it
    focus = damp(focus, rig.stop === 'mirror' ? smooth(0.95, 0.62, Math.hypot(camera.position.x - HEAD.x, camera.position.z - HEAD.z)) : 0, 0.2, dt); pipe.near = rig.stop === 'mirror' ? Math.max(focus, 0.001) : focus < 0.01 ? 0 : focus; pipe.setSize(size.x, size.y);
    effects.update(dt, size.y); sunPatch(); scene.updateMatrixWorld(); C.hold?.update(); updateVeil(scene); watch(dt); if (relit) motion.calm = motion.still = motion.fixed = false; for (const d of C.deform) d.update(); C.layers?.update(dt); C.makeup?.update(dt);
    if (frame % 3 === 0) timer.begin('total');                                    // one frame in three as a whole, the others per part
    drawScene(camera, pipe, size.x, size.y); api.onBeforePost?.();
    timer.begin('post'); pipe.finish(camera, null, time, motion.fixed && frame > 4 && frame % (motion.calm ? 4 : 2) !== 0); timer.end('post'); timer.end('total');
    renderer.setRenderTarget(null); cpu.ms += (performance.now() - t0 - cpu.ms) * 0.08;
  }

  const api = {
    renderer, scene, camera, salon: room.group, tools: { show: n => tools.show(n), hide: () => tools.hide(), setPose: (p, d, u) => tools.setPose(p, d, u), setAction: v => tools.setAction(v), setCream: c => tools.setCream(c), get name() { return tools.name; } }, client,
    setCameraStop: (n, s = 0.9) => rig.setStop(n, s), orbit: (dx, dy) => rig.orbit(dx, dy), zoom: d => rig.zoom(d), focusOn: p => rig.focusOn(p),
    turnChair(angle, seconds = 1.2) { const from = turntable.rotation.y; if (!(seconds > 0)) { turntable.rotation.y = rig.chair = angle; chair = null; return; } chair = { from, to: angle, t: 0, T: seconds }; },
    render, resize: later, effects, pictures,
    stats: () => ({ frameMs: +gov.ms.toFixed(2), cpuMs: +cpu.ms.toFixed(2), gpu: timer.summary(), pixelRatio: pr, step: gov.now.name, width: size.x, height: size.y, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, mirror: mirror?.visible ? mirror.size : null, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries, standins: api.info.standins }),
    photo({ width = 1200, height = 1500, stop, fov } = {}) {
      const w = Math.round(clamp(width, 16, 4096)), h = Math.round(clamp(height, 16, 4096)), p = new Pipeline(renderer, { ...q, samples: 4 }), cam = camera.clone(); Object.assign(p.grade, pipe.grade, { gain: p.grade.gain.copy(pipe.grade.gain) });
      const ss = w * h < 1.6e6 ? 1.5 : 1; p.setSize(w * ss, h * ss); const s = { ...rig.s, look: rig.s.look.clone() }; if (stop && STOPS[stop]) Object.assign(s, { az: STOPS[stop].az * Math.PI / 180 + turntable.rotation.y, el: STOPS[stop].el * Math.PI / 180, dist: STOPS[stop].dist, fov: STOPS[stop].fov, ax: STOPS[stop].aim?.[0] || 0, ay: STOPS[stop].aim?.[1] || 0, look: new THREE.Vector3(...STOPS[stop].look) }); if (fov) s.fov = fov;
      // nobody keeps a photo with closed or half closed eyes: for the picture they are open, also in a laugh. Long lashes in front of a narrow slit would be a black spot.
      const D = C.skinMesh?.morphTargetDictionary, F = C.skinMesh?.morphTargetInfluences, lids = [['eyeBlinkLeft', 0.03], ['eyeBlinkRight', 0.03], ['eyeSquintLeft', 0.16], ['eyeSquintRight', 0.16]].map(([n, most]) => [n, F?.[D?.[n]] || 0, most]), blink = lids.some(l => l[1] > l[2]);
      // she may have moved since the last picture on the screen: bones, skin and eyes go together, or her eyes sit beside their lids
      const setLids = open => { if (blink) { for (const [n, v, most] of lids) C.living.io.morph(n, open ? Math.min(v, most) : v); C.eyes?.updateLids(F); } scene.updateMatrixWorld(); C.hold?.update(); for (const d of C.deform) d.update(); }; setLids(true);
      rig.place(cam, s, w / h); const shown = tools.holder.visible, air = effects.mesh.visible; tools.holder.visible = effects.mesh.visible = false; scene.updateMatrixWorld();
      const en = timer.enabled; timer.enabled = false; const out = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, type: THREE.UnsignedByteType }); drawScene(cam, p, p.w, p.h, 1, true); p.finish(cam, out, time); timer.enabled = en; tools.holder.visible = shown; effects.mesh.visible = air; setLids(false);
      const px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(out, 0, 0, w, h, px); renderer.setRenderTarget(null); out.dispose(); p.dispose();
      const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h), row = w * 4; for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * row, (h - y) * row), y * row); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; x.putImageData(im, 0, 0); return c;
    },
    // ---- extras
    lighting: { key: lights.key, rim: lights.rim, keyDirection: lights.keyDir, rimDirection: lights.rimDir, environment: env.texture }, info: { salon: room.real, client: C.real, tools: !!tools.real, environment: env.kind, missing: C.missing, morphs: C.names, standins: [!room.real && 'salon', C.missing.includes('client.glb') && 'client', !tools.real && 'tools'].filter(Boolean) },
    /** Other quality while running: everything except the size of the skin light maps. */
    setQuality(n) {
      q = level(n); pipe.dof = q.dof; pipe.bloom = q.bloom; if (mirror) mirror.scale = q.mirror;
      for (const [l, s, on] of [[lights.key, q.shadow, true], [lights.rim, q.shadow >> 1, q.rim]]) { if (l.shadow.mapSize.x !== s) { l.shadow.mapSize.set(s, s); l.shadow.map?.dispose(); l.shadow.map = null; } l.castShadow = on; l.shadow.needsUpdate = true; }
      gov.fit(Math.min(q.max, globalThis.devicePixelRatio || 1), gov.points); later();
    },
    /** 'day', 'reveal', or null: let the look decide (reveal at the stop with that name, and after it as long as nobody picks up a tool). */
    setLight(name = null, seconds = 1.4) { lightWish = name; if (name && name !== glow.name) glow.to(name, seconds); },
    fixedPixelRatio: 0, setPixelRatio(v) { api.fixedPixelRatio = v > 0 ? Math.min(v, 2) : 0; later(); },
    /** Called with 0.6 to 1 when the governor wants fewer or more hairs; for hair.setDetail or the like. */
    onDetail: null, dispose() { pipe.dispose(); renderer.dispose(); },
    _: { env, aside, glow, gov, motion, rig, pipe, mirror, tools, C, lights, room, timer, turntable }
  };
  resize(); rig.setStop('consult', 0); rig.update(0); scene.updateMatrixWorld(); renderer.setRenderTarget(pipe.main); for (const p of [pipe.pNear, pipe.pSpread]) renderer.compile(p.scene, camera); if (!under) try { await Promise.all([renderer.compileAsync(scene, camera), aside.prepare(() => renderer.compileAsync(scene, camera))]); } catch { /* compiled on first use */ }   // else the caller does it, once everything that changes a shader is there: look.compile() in stations.js
  const here = under && Promise.allSettled(under).then(l => l.forEach(r => { if (r.status === 'rejected') console.warn('look: pictures', r.reason); })); api.arrived = async () => { await here; };
  onProgress(1); return api;
}
