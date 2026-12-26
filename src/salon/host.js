// The host of a treatment: everything that is the same in all five of them. A treatment only knows its own work (BEAUTY.md, section 4).
//   const host = new Host({ look, audio, who, prefs, root, canvas });   await host.open(module, { state, seed, step })   host.frame(dt)   host.close()
import { Swipe, SLIP } from '../feel/swipe.js';
import * as THREE from 'three';
import { Feel } from '../feel/feel.js';
import { force, tick } from '../feel/tick.js';
import { releaseTicks, flowGap, flowKind } from '../audio/feel.js';
import { HostUI } from './hostui.js';
import { addStations } from '../look/stations.js';
import { t } from './text.js';
import { AANRAAK, TELEFOON } from '../tel/telefoon.js';
import { vinger, kijkt } from '../tel/vingers.js';
import { zicht, scheef } from '../tel/zicht.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), UNDO = 24;
/** The same numbers for the same client and visit. */
export function dice(seed) { let h = 1779033703; for (const c of String(seed)) { h = Math.imul(h ^ c.charCodeAt(0), 3432918353); h = h << 13 | h >>> 19; } let a = h >>> 0; return () => { a = a + 0x6d2b79f5 | 0; let x = Math.imul(a ^ a >>> 15, 1 | a); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }; }
export const idOf = o => (o && typeof o === 'object' ? o.id : o);
const defaults = tools => Object.fromEntries(Object.entries(tools || {}).map(([id, d]) => [id, Object.fromEntries(Object.entries(d.settings || {}).map(([k, s]) => [k, s.def ?? (s.options ? idOf(s.options[0]) : s.min)]))]));

/** Her own towel lies beside her other files, assets/clients/<id>/wrap.glb. A borrowed body has none. */
export const wrapOf = who => (who.borrowed ? null : who.urls?.wrap || new URL(`../../assets/clients/${who.id}/wrap.glb`, import.meta.url).href);

// What a treatment does here it does by itself, while the player works or right after: the camera then stays where it is. Only what the player chose with a click turns the view (view, below).
const VANZELF = new Set(['down', 'move', 'up', 'update', 'hover']);
const FIJN = new Set(['wenkbrauwen', 'wimpers', 'makeup']), LIGT = new Set(['wenkbrauwen', 'wimpers', 'huid', 'makeup']);
// On a phone: which tools do work that disappears under a finger, and how much nearer the camera stands at the start of a step than on a large screen
const GROF = new Set(['watje', 'strip', 'kant', 'verdoof', 'masker', 'balsem', 'gelpad', 'plaat', 'spiegel', 'open', 'warm', 'lamp']), LOEP = { wenkbrauwen: () => true, wimpers: () => true, nagels: () => true, huid: h => h.step?.id === 'plekjes' || h.tool === 'lippincet', makeup: h => !!h.def?.loep }, NABIJ = { wenkbrauwen: 0.72, wimpers: 0.78, nagels: 0.86, huid: 0.87, makeup: 0.84 };
export class Host {
  /** onSave(id, data), onDone(id, summary) and onLeave() belong to the shell; the bench leaves them out. */
  constructor({ look, audio = null, who, prefs, root, canvas, onSave, onDone, onLeave, onWrap, onFris, onProgress }) {
    Object.assign(this, { look: addStations(look, { wrap: wrapOf(who) }), audio, who, prefs, root, canvas, onSave, onDone, onLeave, onWrap, onFris, onProgress }); this.camera = look.camera; this.sets = {}; this.used = new Set(); this.t = 0; this.paused = false; this.warned = new Set(); this.loops = new Map(); this.told = new Set(); this.taps = []; audio?.onStroke?.((name, sec) => { this.told.add(name); if (this.loops.has(name)) this.tap(flowKind(name) || 'soft', sec); }); this.tool = null; this.stepI = -1; this.undos = []; this.gravity = V(0, -9.8, 0); this.turn = new THREE.Matrix4();
    this.ptr = { x: 0, y: 0, over: false, mode: null, dx: 0, dy: 0 }; this.path = []; this.paid = 0; this.frameAt = this.ranAt = performance.now(); this.rc = new THREE.Raycaster(); this.nd = new THREE.Vector2(); this.ui = new HostUI(this, root); this.life = new AbortController(); this.listen();
    // things that stay in their place on her head, in head rest space; and things that stand in the salon
    this.onHead = new THREE.Group(); this.onHead.name = 'on_head'; this.onHead.matrixAutoUpdate = false; this.stage = new THREE.Group(); this.stage.name = 'treatment'; look.scene.add(this.onHead, this.stage);
  }
  warn(k, e) { if (this.warned.has(k)) return; this.warned.add(k); console.warn('[salon]', k, e); }
  /** A mistake in a treatment never stops the game: it is said once in the console, and the rest goes on. */
  ask(name, ...a) { const T = this.T; if (!T?.[name]) return undefined; const was = this.vanzelf; this.vanzelf = was || VANZELF.has(name); try { return T[name](...a); } catch (e) { this.warn(`${this.mod?.id}.${name}`, e); return undefined; } finally { this.vanzelf = was; } }

  // ---- sound, and the tick that belongs to it (src/audio/feel.js says which) ----
  // Within one picture a stroke is cut into steps (run); what can be heard and felt of it comes once.
  tap(kind, sec = 0) { if (this.batch) { if (this.batch.taps.has(kind)) return; this.batch.taps.add(kind); } if (sec > 0.008) this.taps.push({ at: this.t + sec, kind }); else tick(kind); }
  sfx(name, intensity = 0.7, position, rate) { if (!name || this.batch?.sfx.has(name)) return; this.batch?.sfx.add(name); for (const k of releaseTicks(name, intensity)) this.tap(k.kind, k.at); try { this.audio?.play(name, { position, intensity, rate }); } catch (e) { this.warn('play ' + name, e); } }
  loop(name, on, position, intensity = 0.7) { if (!name || (!on && !this.loops.has(name))) return; if (!on) this.loops.delete(name); else if (this.loops.has(name)) this.loops.get(name).x = intensity; else this.loops.set(name, { x: intensity, next: flowGap(name, intensity) }); if (this.batch) this.batch.loops.set(name, [!!on, position, intensity]); else this.flow(name, !!on, position, intensity); }
  flow(name, on, position, intensity) { try { this.audio?.loop(name, on, { position, intensity }); } catch (e) { this.warn('loop ' + name, e); } }
  quiet() { this.taps.length = 0; for (const n of [...this.loops.keys()]) this.loop(n, false); }

  // ---- places ----
  /** Where a world point is in the picture: { x, y, scale (pixels per metre there), seen }. */
  toScreen(p) { const r = this.canvas.getBoundingClientRect(), q = (this._s ??= V()).copy(p).project(this.camera), d = Math.max(0.01, (this._e ??= V()).copy(p).sub(this.camera.position).dot(this.camera.getWorldDirection(this._f ??= V()))); return { x: r.left + (q.x + 1) / 2 * r.width, y: r.top + (1 - q.y) / 2 * r.height, scale: r.height / (2 * d * Math.tan(this.camera.fov * Math.PI / 360)), seen: q.z < 1 }; }
  /** A place that stays on her skin: give a hit, get a function that says where it is now. */
  anchor(hit) { const p = hit.rest?.clone(); return p ? () => this.look.touch.world(p) : () => hit.point; }

  // ---- opening and closing ----
  async open(mod, { state = null, seed = '', step = 0, station, hers, ready } = {}) {
    const signal = this.make(mod, state, seed), { look, ctx, feel } = this;
    this.ui.opening(mod); try { Promise.resolve(this.audio?.prepare?.(mod.id)).catch(e => this.warn('prepare', e)); } catch (e) { this.warn('prepare', e); } if (look.station) await look.station(station || mod.station || 'kapstoel', this.quick ? 0 : 2); if (signal.aborted) return null;
    let T = null; try { T = await mod.create(ctx); } catch (e) { this.warn(mod.id + '.create', e); this.ui.nudge(t('failed')); return null; } if (signal.aborted) { try { T?.dispose?.(); } catch { /* it was closed meanwhile */ } return null; }
    this.T = T; await this.pictures('wake'); if (signal.aborted) return null; this.set = defaults(T.tools); if (state?.set) for (const k in state.set) if (this.set[k]) Object.assign(this.set[k], state.set[k]); this.undos = []; this.stepI = -1; this.done = new Set(); if (state) try { if (state.data != null) await T.restore?.(state.data); feel.loadHolds(state.holds); await hers?.(); } catch (e) { this.warn(mod.id + '.restore', e); }
    try { this.guide?.ready(this); } catch (e) { this.warn('guide', e); } look.calm?.(mod.calm ?? 1); this.opening = true; this.enter(state?.step ?? step, true); this.goals(true); try { await this.warmUp(); await ready?.(); } catch (e) { this.warn('warm', e); } this.opening = false; if (signal.aborted) return null; if (TELEFOON) zicht(this.camera, 'werk', mod.id === 'nagels' ? { x: 0.045, y: 0.06 } : { x: -0.03, y: 0.085 }); this.ui.attach(); this.ui.showStep(); return T;
  }
  /**
   * What was done in an earlier visit to the page is put back on her, without the treatment being opened: made, restored and closed again. What belongs to her
   * (layers on the skin, single hairs, nails) has to stay after dispose(); tools and matter go. A treatment that can do this more cheaply has `back(ctx, data)` in its default export,
   * and `comes(ctx)` when there is something on her that she walks in with.
   */
  async putBack(mod, state, seed = '') {
    const signal = this.make(mod, state, seed); try { if (!state.data && mod.comes) await mod.comes(this.ctx); else if (mod.back) await mod.back(this.ctx, state.data); else { const T = await mod.create(this.ctx); if (signal.aborted) return; this.T = T; this.set = defaults(T.tools); await T.restore?.(state.data); } } catch (e) { this.warn(mod.id + '.back', e); } this.close();
  }
  /** The pictures of its tools are on the graphics card while this treatment is open, and not longer: about 100 MB each. What can still be seen on her stays. */
  async pictures(what) {
    const own = new Set(Object.values(this.T?.tools || {}).map(d => this.look._.tools?.find(d.model || ''))), l = Object.entries(this.sets).filter(([u, s]) => this.used.has(u) || s.some(o => own.has(o))).flatMap(([u, s]) => { this.used.add(u); return s; }); if (what === 'sleep') this.used.clear(); if (l.length) try { await this.look.pictures?.[what](l); } catch (e) { this.warn('pictures', e); } }
  /** Everything a treatment gets to work with. */
  make(mod, state, seed) {
    this.close(); this.used.clear(); this.bare = new Set(this.look._.C?.skinMesh?.children);   /* what is on her face before the treatment puts something there: see alone() */ this.life2 = new AbortController(); const signal = this.life2.signal, look = this.look; this.mod = mod; const feel = this.feel = new Feel({ root: this.root, toScreen: p => this.toScreen(p), sfx: (n, i, p) => this.sfx(n, i, p), loop: (n, on, p, i) => this.loop(n, on, p, i), touch: look.touch, gravity: this.gravity, shine: (p, r) => this.ui.shine(p, r) });
    const ctx = this.ctx = {
      THREE, look, client: look.client, who: this.who, prefs: this.prefs, feel, state: state?.data ?? null, rand: dice(`${this.who.id}/${mod.id}/${seed}`), signal, asked: n => this.guide?.asked(n) || [], progress: v => this.onProgress?.(clamp(v)), warn: (k, e) => this.warn(`${mod.id}: ${k}`, e),
      audio: { play: (n, o = {}) => this.sfx(n, o.intensity, o.position, o.rate), loop: (n, on, o = {}) => this.loop(n, on, o.position, o.intensity) }, ui: this.ui.forTreatment(), touch: look.touch, stage: this.stage, onHead: this.onHead,
      // Camera: a name, { at, az, el, dist, fov }, or null for the place of this step. `at`: a mark ('nose'), a hit, or a point in head rest space.
      // From down, move, up, hover and update it does nothing, unless `koos` says that the player chose this place just now: with a tap, or with a click a moment ago.
      view: (v, sec, koos) => this.view(v, sec, false, koos), anchor: hit => this.anchor(hit), toScreen: p => this.toScreen(p),
      // Put a tool in the player's hand, or null. Change a setting. An undo point by hand (the host makes one at every press by itself). Another step.
      tool: id => this.setTool(id, true), set: (id, k, v) => this.setting(k, v, id), snap: () => this.snap(), nu: () => ({ tool: this.tool, set: this.set }), save: () => this.saveSoon(), step: id => this.enter(id),
      // Models: every root node of the file becomes a tool with its name, working direction -Z, origin at the working point (as in tools.glb). Gives find(name).
      loadTools: async url => { const T = look._.tools, was = T.real; let l = null; try { l = await T.load(new URL(url, location.href).href); } finally { T.real = was || T.real; } if (l) { this.sets[url]?.forEach(o => o.traverse(m => m.geometry?.dispose())); this.sets[url] = l; this.used.add(url); } return n => T.find(n); }
    };
    return signal;
  }
  /**
   * Everything this treatment may show is drawn once before the player sees anything: tools, and what still lies hidden or empty in onHead and stage.
   * Otherwise the first touch waits for the graphics card. Each thing is drawn and taken away again within one frame, so nobody sees it.
   */
  async warmUp() {
    const L = this.look, back = [], draw = () => { L.client.update(1e-3); L.render(1e-3); }; this.frame(1e-3); await L.compile?.();
    for (const g of [this.onHead, this.stage]) g.traverse(o => { if (!o.visible) { o.visible = true; back.push(() => { o.visible = false; }); } if (o.isInstancedMesh && !o.count) { o.count = 1; back.push(() => { o.count = 0; }); } const d = o.geometry?.drawRange; if (d && d.count === 0) { d.count = 3; back.push(() => { d.count = 0; }); } }); if (this.T.warm) back.push(() => this.ask('warm', false)); this.ask('warm', true);
    draw(); back.reverse().forEach(f => f()); const was = L.tools.name, at = L.placeOf('face')(), dir = this.camera.getWorldDirection(V());
    const models = [...new Set(Object.values(this.T.tools || {}).map(d => d.model).filter(Boolean))]; await L.pictures?.wake(models.map(m => L._.tools.find(m)).filter(Boolean)); for (const m of models) { L.tools.show(m); L.tools.setPose(at, dir, V(0, 1, 0)); draw(); } if (was) L.tools.show(was); else L.tools.hide(); draw(); this.inHand = null; await L.settled?.();
  }
  /**
   * For a picture of her: f() draws it, and meanwhile only she herself is there. Everything a treatment brought along stays out of it: gloves with what they hold, pads, strips, wax, lines.
   * Her own hand with its nails and the cushion under it are made by the treatment too, but those belong in the picture. Lights are left alone: one more or less, and every material has to be built again.
   */
  alone(f) {
    const off = [], hide = o => { if (/^(hand_([LR]$|cushion)|makeup_things$)/.test(o.name)) return; /* the stones on her face are part of the look */ if (o.visible && (o.isMesh || o.isLine || o.isPoints || o.isSprite)) { o.visible = false; off.push(o); } o.children.forEach(hide); }, face = this.look._.C?.skinMesh; hide(this.onHead); hide(this.stage); if (this.T && this.bare) for (const o of face?.children || []) if (!this.bare.has(o)) hide(o);
    try { return f(); } finally { for (const o of off) o.visible = true; }
  }
  close() {
    if (!this.T && !this.life2) return; if (TELEFOON) zicht(null, 'werk', null); this.life2?.abort(); this.life2 = null; this.endStroke(true); this.setTool(null, true); this.ask('leave', this.step); this.quiet(); try { this.T?.dispose?.(); } catch (e) { this.warn('dispose', e); }
    try { this.audio?.release?.(this.mod.id); } catch (e) { this.warn('release', e); } this.feel?.dispose(); this.feel = null; this.T = null; this.timers = []; this.dirty = false; for (const g of [this.onHead, this.stage]) for (const o of [...g.children]) g.remove(o); this.ui.detach(); this.look.calm?.(0); this.look.steady?.(0, 0.6); this.steadyK = 0; this.heldAt = -9; this.stepI = -1; this.pictures('sleep');
  }
  /** The canvas goes to somebody else: also take off what hangs on the window. */
  dispose() { this.close(); this.audio?.onStroke?.(null); this.life.abort(); this.look.scene.remove(this.onHead, this.stage); this.root.replaceChildren(); }

  // ---- steps ----
  get steps() { return this.T?.steps || []; }
  get step() { return this.steps[this.stepI] || null; }
  // guide: what this client asked for and what she would rather not (src/salon/eisen.js). Without it, and in free play, every step is as the treatment made it.
  tasks(st = this.step) { const l = (typeof st?.tasks === 'function' ? st.tasks() : st?.tasks) || []; if (!this.guide || !st) return l; try { return this.guide.tasks(st, l, this.tool, this.set); } catch (e) { this.warn('guide', e); return l; } }
  refused(st = this.step) { return !!this.guide?.no(st); }
  /** The step after this one, past what she would rather skip; -1: there is none. */
  get ahead() { /* a treatment may have an order of its own: the ids of what is left */ for (const id of this.T?.verder?.() || []) { const i = this.steps.findIndex(s => s.id === id); if (i >= 0 && i !== this.stepI && !this.refused(this.steps[i])) return i; } return this.steps.findIndex((s, i) => i > this.stepI && !this.refused(s)); }
  goal(k) { try { return clamp(+k.goal() || 0); } catch (e) { this.warn(`${this.mod.id}: goal ${k.id}`, e); return 0; } }
  get task() { return this.tasks().find(k => this.goal(k) < 0.999) || null; }
  get last() { return this.ahead < 0; }
  finished(st = this.step) { return this.tasks(st).filter(k => !k.opt).every(k => this.goal(k) >= 0.999); }
  enter(i, first) {
    if (typeof i === 'string') i = Math.max(0, this.steps.findIndex(s => s.id === i)); i = clamp(i | 0, 0, this.steps.length - 1); if (!this.T || !this.steps[i]) return; if (this.step) { this.endStroke(true); this.ask('leave', this.step); }
    this.stepI = i; const st = this.step; this.ui.chain(null); this.ui.palette(null); this.setTool(null, true); this.lit = this.finished(); this.view(st.cam ?? 'gezicht', first && this.quick ? 0 : 1.1, true); this.ask('enter', st); this.ui.showStep();
    const id = this.refused(st) ? null : st.tool !== undefined ? st.tool : this.task?.tool ?? st.tools?.find(x => !this.guide?.nee(x)); if (id && !this.tool) this.setTool(id, true); this.lastTask = this.task; if (!first) this.saveSoon();
  }
  /** The names of the steps with work that was not done. What she would rather not have does not count. */
  get left() { return this.steps.filter(s => !this.refused(s) && this.tasks(s).length && !this.finished(s)).map(s => s.name); }
  next() { if (!this.T) return; if (!this.last) this.enter(this.ahead); else this.finish(); }
  finish() { if (!this.T) return []; this.endStroke(true); this.setTool(null, true); this.save(); const s = this.ask('summary') || []; if (this.onDone) this.onDone(this.mod.id, s); else this.ui.nudge(t('ready')); return s; }
  view(v, sec = 0.9, own = false, koos = false) { if ((this.vanzelf && !koos) || this.stroke) return; if (this.prefs.calm) sec = Math.min(sec, 0.35); if (own) this.home = v; this.look.view(v == null ? this.home : v, sec); if (TELEFOON) { const cc = this.look.closecam, g = cc?.on && (cc.move?.to || cc.g); if (g?.dist < (this.mod?.id === 'huid' ? 0.66 : 0.6)) { g.dist = Math.max(0.08, g.dist * (this.mod?.id === 'wimpers' && typeof v === 'object' && v ? 1 : NABIJ[this.mod?.id] ?? 1)); if (!cc.move) cc.s.dist = g.dist; } } }
  // Is it done? Asked ten times a second.
  goals(quiet) {
    const st = this.step; if (!st) return; const now = this.tasks(); for (const k of now) { const key = st.id + '.' + k.id, ok = this.goal(k) >= 0.999; if (ok && !this.done.has(key)) { this.done.add(key); if (!quiet) { this.sfx('ui_done', 0.4); this.ui.taskDone(k); } } else if (!ok) this.done.delete(key); }
    const all = this.finished(); if (all && !this.lit && !quiet && !this.stroke) {
      this.lit = true; if (st.shine !== false) this.feel.shine(this.lastHit?.point || this.look.placeOf('face')(), st.shine || Math.max(0.02, (this.look.closecam?.g.dist || 0.5) * 0.16)); this.saveSoon();
    } else if (!all) this.lit = false; this.ui.showTask();
  }
  later(sec, f) { const T = this.T; (this.timers ||= []).push({ at: this.t + sec, f: () => { if (this.T === T) f(); } }); }

  // ---- tools ----
  get def() { return this.T?.tools?.[this.tool] || null; }
  setTool(id, quiet) {
    if (id && id === this.tool) return;   // clicking what is already in the hand keeps it there: the game may have picked it a moment before. Escape puts it down
     if (id && !this.T?.tools?.[id]) { this.warn('unknown tool ' + id, ''); id = null; } this.endStroke(true); const was = this.tool; this.tool = id || null; if (!quiet) this.choseAt = this.t; const d = this.def;
    try { if (d?.model && (this.ptr.over || d.pose === 'none')) { this.look.tools.show(d.model); this.inHand = true; } else { this.look.tools.hide(); this.inHand = false; } } catch (e) { this.warn('tools.show', e); } if (was !== this.tool && this.T) { this.ask('pick', this.tool, was); this.ui.setTool(); } if (id && !quiet) this.sfx('ui_tap', 0.5);
  }
  setting(k, v, id = this.tool) {
    const d = this.T?.tools?.[id]?.settings?.[k]; if (!d) return; if (!d.options && !d.teken) { const st = d.step || (d.max - d.min) / 100; v = clamp(Math.round((v - d.min) / st) * st + d.min, d.min, d.max); v = +v.toFixed(6); }
    if (this.set[id][k] === v) return; this.set[id][k] = v; this.ask('setting', id, k, v); this.ui.refreshPanel(); this.saveSoon(1.5);
  }

  // ---- undo and saving ----
  /** For an undo point a treatment may have something lighter than for saving: mark() (make-up counts its strokes). restore() gets either. */
  shot(undo) { const d = this.ask(undo && this.T?.mark ? 'mark' : 'snapshot'); return { data: d === undefined ? null : d, holds: this.feel.saveHolds() }; }
  /** What was in the hand and in view: undo puts that back too. */
  scene() { const c = this.look.closecam, g = c?.on ? c.move?.to || c.g : null, deg = 180 / Math.PI; return { step: this.stepI, tool: this.tool, view: g && { at: g.live || g.at.clone(), az: g.az * deg, el: g.el * deg, dist: g.dist, fov: g.fov } }; }
  push(s) { this.undos.push(s); if (this.undos.length > UNDO) this.undos.shift(); this.ui.undoCount(this.undos.length); }
  snap() { this.push({ ...this.shot(true), scene: this.scene() }); }
  async undo() {
    if (this.stroke || !this.T || this.busyUndo) return; const u = this.undos.pop(); if (!u) return this.ui.nudge(t('noUndo')); this.busyUndo = true;
    const o = u.scene; try { this.quiet(); if (o && o.step !== this.stepI) this.enter(o.step); await this.T.restore?.(await u.data); this.feel?.loadHolds(u.holds); if (o && this.T) { if (o.tool !== this.tool) this.setTool(o.tool, true); if (o.view) this.look.view(o.view, this.prefs.calm ? 0.35 : 0.6, { keep: true }); } this.sfx('ui_tap'); this.ui.nudge(t('undone')); } catch (e) { this.warn('restore', e); }
    this.busyUndo = false; this.ui.undoCount(this.undos.length); this.goals(true); this.lit = this.step ? this.finished() : false; this.saveSoon();
  }
  saveSoon(sec = 0.5) { this.dirty = true; this.saveAt = this.t + sec; }
  /** What the shell keeps; also called when the page goes away. */
  save() { if (!this.T) return null; this.dirty = false; const d = { ...this.shot(), step: this.step?.id ?? 0, set: structuredClone(this.set) }; this.onSave?.(this.mod.id, d); return d; }

  // ---- pointer ----
  listen() {
    const { canvas, ptr } = this, signal = this.life.signal, on = (e, f, o) => canvas.addEventListener(e, f, { signal, ...o });
    on('pointerdown', e => this.down(e)); on('pointermove', e => { if (ptr.mode === 'work') this.along(e); if (ptr.mode === 'view') { ptr.dx += e.clientX - ptr.x; ptr.dy += e.clientY - ptr.y; } ptr.x = e.clientX; ptr.y = e.clientY; ptr.over = true; }); on('pointerleave', () => { if (!ptr.mode) ptr.over = false; if (AANRAAK && !ptr.mode && this.T && !this.opening) this.ask('hover', this.sample(0)); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) on(n, e => this.up(e)); on('contextmenu', e => e.preventDefault());
    this.swipe = new Swipe((dx, dy) => { if (!ptr.mode) this.look.orbit(dx * 0.005, dy * 0.004); }, null, () => (!this.tool ? 4 : performance.now() - (this.liftedAt ?? -1e9) < 450 ? SLIP * 2 : SLIP));
    on('wheel', e => { e.preventDefault(); if (this.paused || !this.T || this.swipe.take(e)) return; const d = e.deltaY * (e.deltaMode ? 16 : 1); if (e.ctrlKey || !this.tool) return this.look.zoom(clamp(d * 0.0022, -0.3, 0.3)); this.acc = (this.acc || 0) + d; if (Math.abs(this.acc) < 24) return; const dir = this.acc > 0 ? -1 : 1; this.acc = 0; if (this.ask('wheel', dir) || this.ui.wheel(dir)) return; this.look.zoom(-dir * 0.06); }, { passive: false });
    let pinch = 1; on('gesturestart', e => { e.preventDefault(); pinch = 1; }); on('gesturechange', e => { e.preventDefault(); if (!this.paused && e.scale > 0) this.look.zoom(Math.log(pinch / e.scale)); pinch = e.scale; }); on('webkitmouseforcewillbegin', e => e.preventDefault());   // a hard press on a Mac must not look up a word
    if (AANRAAK) kijkt({ wil: () => !!this.T && !this.paused && !this.opening, draai: (dx, dy) => this.look.orbit(dx * 0.0068, dy * 0.0054), zoom: (d, x, y) => this.knijp(d, x, y), twee: on => { if (on) { this.ui.touched(); this.ui.seen?.(); this.knijpt = null; } } }, signal);
    addEventListener('keydown', e => this.key(e), { signal }); addEventListener('blur', () => this.up(), { signal });
  }
  /** Pinching: what is between the two fingers stays there while it comes nearer. Going back, the picture returns to the middle of this step. */
  knijp(d, x, y) {
    const cc = this.look.closecam; if (!cc?.on || x == null) return this.look.zoom(d); cc.take(); const g = cc.g, was = g.dist, K = this.knijpt ||= { p: this.look.touch.pick(this.ray(x, y).clone())?.point?.clone() || null }; this.look.zoom(d); const f = cc.g.dist / was; if (f === 1) return;
    const o = g.weg ||= V(), van = o.clone(); if (f < 1 && K.p) o.add(K.p.clone().sub(g.at).multiplyScalar(1 - f)); else if (f > 1) o.multiplyScalar(1 / f ** 2); o.clampLength(0, 0.11); g.at.add(o).sub(van);
  }
  /**
   * What the finger hides, beside the finger: only while it does fine work. It comes up out of the finger and goes aside where there is no room above. Fine work is many short strokes: so after each of them it
   * waits where it is for the next one, instead of going out and in all the time, and it glides to where the finger comes down again.
   */
  loep(dt) {
    const L = this.L ||= { k: 0, kant: -1, wacht: 0, x: 0, y: 0, r: 0, sx: 0, sy: 0, zoom: 1.6 }, d = this.def, on = this.ptr.mode === 'work' && vinger.soort === 'een' && !!d && d.loep !== false && (d.loep || (!GROF.has(this.tool) && !!LOEP[this.mod?.id]?.(this))); L.wacht = on ? L.wacht + dt : 0; L.na = on ? 0.9 : vinger.soort === 'twee' || this.paused || !d || L.tool !== this.tool ? 0 : Math.max(0, (L.na || 0) - dt); L.tool = this.tool;
    const goal = (on && L.wacht > 0.11) || (L.k > 0.5 && L.na > 0) ? 1 : 0; L.k = goal >= L.k && goal ? Math.min(1, L.k + dt / 0.16) : Math.max(0, L.k - dt / 0.12); const P = this.look._?.pipe; if (!P) return; if (!L.k) { P.loupe = null; return; }
    if (on) { const s = L.k > 0.2 && Math.hypot(L.sx - this.ptr.x, L.sy - this.ptr.y) > 40 ? 0.35 : 1; L.sx += (this.ptr.x - L.sx) * s; L.sy += (this.ptr.y - L.sy) * s; } const R = Math.min(64, innerHeight * 0.155), away = R + 54, top = R + 58, up = Math.min(away, Math.max(-R * 0.4, L.sy - top)), aside = Math.sqrt(Math.max(0, away * away - up * up)), room = L.sx < innerWidth * 0.36 ? 1 : L.sx > innerWidth * 0.42 ? -1 : Math.sign(L.kant) || -1; L.kant += clamp(room - L.kant, -dt * 9, dt * 9); const k = L.k * (2 - L.k);
    L.r = R * k; L.x = L.sx + L.kant * aside * k; L.y = L.sy - up * k; P.loupe = L;
  }
  key(e) {
    if (!this.T || this.opening || e.target.closest?.('input,select,textarea') || e.altKey) return; const k = e.key.toLowerCase(); if (k === 'z' && !this.paused) { e.preventDefault(); this.undo(); return; } if (e.metaKey || e.ctrlKey) return; if (k === 'escape') return this.ui.escape(); if (this.paused) return; if (/^[1-9]$/.test(k)) return this.ui.number(+k); if (k === 'p') return this.ui.pause();
    const o = { arrowleft: [0.14, 0], arrowright: [-0.14, 0], arrowup: [0, 0.1], arrowdown: [0, -0.1] }[k]; if (o) { e.preventDefault(); return this.look.orbit(...o); } if (k === '+' || k === '=') this.look.zoom(-0.14); if (k === '-') this.look.zoom(0.14); if (k === 'enter' && !e.target.closest?.('button')) this.next();
  }
  /** Nothing of her under the pointer, but close by there is: just past the edge, or with her on both sides, as between two fingers of her hand. Measured with the picture, because she grows with it. */
  close2her() {
    const R = AANRAAK ? 36 : Math.max(24, innerHeight * 0.065), her = (r, i) => !!this.look.touch.pick(this.ray(this.ptr.x + Math.cos(i * 0.7854) * r, this.ptr.y + Math.sin(i * 0.7854) * r).clone());
    for (const r of [R / 2, R]) for (let i = 0; i < 8; i++) if (her(r, i)) return true;
    for (const r of [R * 1.5, R * 2]) for (let i = 0; i < 4; i++) if (her(r, i) && her(r, i + 4)) return true; return false;
  }
  ray(x = this.ptr.x, y = this.ptr.y) { const r = this.canvas.getBoundingClientRect(); this.nd.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1); this.rc.setFromCamera(this.nd, this.camera); return this.rc.ray; }
  // c = { x, y, ray, hit, pressure, seconds, tool, set }, and while working: dt, start and prev (hits), moved (metres since the last picture), speed, dx, dy (pixels)
  sample(dt, x = this.ptr.x, y = this.ptr.y) {
    const p = this.ptr, ray = this.ray(x, y).clone(), hit = p.over || p.mode ? this.look.touch.pick(ray) : null, s = this.stroke, c = { x, y, ray, hit, pressure: 0, seconds: 0, tool: this.tool, set: this.set?.[this.tool] || {}, dt, start: null, prev: null, moved: 0, speed: 0, dx: 0, dy: 0 }; if (hit) this.lastHit = hit;
    if (s) { s.time += dt; c.seconds = s.time; c.pressure = Math.max(1 - Math.exp(-s.time / 0.4), force() ?? 0); c.start = s.start; c.prev = s.prev; if (hit && s.prev) { c.moved = hit.point.distanceTo(s.prev.point); c.speed = c.moved / Math.max(dt, 1e-3); } c.dx = x - s.x; c.dy = y - s.y; s.x = x; s.y = y; s.prev = hit || s.prev; } return (this.c = c);
  }
  down(e) {
    this.swipe?.stop(); if (this.paused || this.opening || !this.T || this.ptr.mode || this.busyUndo) return; const p = this.ptr; this.catchUp(); if (!this.T) return; this.path.length = 0; p.x = e.clientX; p.y = e.clientY; p.over = true; p.dx = p.dy = 0; this.ui.touched(); try { this.canvas.setPointerCapture(e.pointerId); } catch { /* a test sends its own events */ }
    const cc = this.look.closecam; if (this.tool && cc?.on && cc.moving && !(e.button > 0) && !e.shiftKey) { cc.hurry(); this.eerst = e; p.mode = 'wacht'; return; }   // the camera is still on its way to what was clicked: it gets there at once, and only then the tool touches her (frame)
    this.begin(e);
  }
  begin(e) {
    const p = this.ptr; if (AANRAAK && e.pointerType === 'touch') this.ask('hover', this.sample(0)); const view = () => { this.stroke = null; p.mode = 'view'; this.canvas.style.cursor = 'grabbing'; }, beside = c => { if (!this.tool || (!c.hit && !this.close2her())) return view(); this.stroke = null; p.mode = 'dood'; }; if (e.button > 0 || e.shiftKey) return view(); const s = this.stroke = { time: 0, start: null, prev: null, x: p.x, y: p.y }, c = this.sample(0); s.start = s.prev = c.start = c.hit;
    // beside her, or without a tool: the drag turns the view. With a tool on her, or just beside her, it never does, also when the tool has nothing to do there: that was meant as a stroke
    if (!this.T.down || (!c.hit && !this.def?.air) || (!this.tool && !this.step?.bare)) { if (c.hit && !this.tool && this.step?.tools?.length) this.ui.nudge(t('noTool')); return beside(c); }
    const was = { ...this.shot(true), scene: this.scene() }; p.mode = 'work'; this.look.closecam?.halt(); if (this.ask('down', c) === false) { this.feel.release(); return beside(c); } this.push(was); this.feel.step(0.001); if (FIJN.has(this.mod?.id)) { this.kalm = true; this.look.still?.(0.92, 0.2); }   // work of a tenth of a millimetre: she holds her head still as long as the hand is on her
  }
  up(e) { const p = this.ptr, m = p.mode; if (!m) return; if (m === 'work' && !this.paused) { if (e?.type === 'pointerup') { this.along(e); p.x = e.clientX; p.y = e.clientY; } this.catchUp(); } p.mode = null; this.canvas.style.cursor = ''; if (m === 'work') this.endStroke(); }
  endStroke(hard) { this.feel?.release(); if (this.kalm) { this.kalm = false; this.look.still?.(0, 0.7); } if (!this.stroke) return; const c = this.c; c.hard = !!hard; this.stroke = null; this.ptr.mode = null; this.liftedAt = performance.now(); this.ask('up', c); this.saveSoon(); }

  // ---- every frame ----
  /** real: the seconds since the last picture. However few pictures a Mac draws, the work gets all of that time and the whole way of the pointer (run). */
  frame(real) {
    const dt = clamp(real, 0, 0.25), left = Math.max(0, dt - this.paid), H = this.look.client.headMatrix; this.paid = Math.max(0, this.paid - dt); this.frameAt = performance.now(); this.onHead.matrix.copy(H); this.onHead.matrixWorldNeedsUpdate = true; this.gravity.set(0, -1, 0).transformDirection(this.turn.copy(H).invert()).multiplyScalar(9.8);
    if (!this.T || this.paused) { this.t += left; this.path.length = 0; this.ranAt = this.frameAt; return this.ui.tick(dt); }
    this.steady(); if (AANRAAK) this.loep(dt); const p = this.ptr, T = this.T; if (p.mode === 'view' && (p.dx || p.dy)) { this.look.orbit(p.dx * (AANRAAK ? 0.0068 : 0.005), p.dy * (AANRAAK ? 0.0054 : 0.004)); p.dx = p.dy = 0; }
    if (p.mode === 'wacht' && !this.look.closecam?.moving) { p.mode = null; this.begin(this.eerst); }
    this.run(left); if (this.T !== T) return this.ui.tick(dt); if (!this.stroke) { const c = this.sample(dt); if (!p.mode && p.over && !this.opening) this.ask('hover', c); }
    const c = this.c, held = this.feel?.active; this.houvast(held); if (TELEFOON) { const P = this.look.closecam?.pin; if (P && !P.recht) { P.recht = true; P.x += scheef().x * 2; P.y += scheef().y * 2; } } this.pose(c);
    if ((this.gT = (this.gT || 0) + dt) > 0.1) { this.gT = 0; this.goals(); } if (this.dirty && !this.stroke && this.t > this.saveAt) this.save(); this.ui.tick(dt, c);
  }
  /** What is held stays where it is in the picture. That is a place on her head: when only the skin or a lash gives way under the tool, the picture stays. */
  houvast(held) { const cc = this.look.closecam, T = this.look.touch; if (held !== this.held0) { this.held0 = held; const w = held && LIGT.has(this.mod?.id) && held.where; this.heldP = w && T.inv ? w.clone().applyMatrix4(T.inv) : null; } cc?.lock(this.heldP ? () => T.world(this.heldP) : null, held); }
  /** With a tool in the hand she lies still, also between two strokes: at this distance a breath is already a centimetre in the picture. Without one she lives again. */
  steady() { if (this.tool || this.stroke) this.heldAt = this.t; const k = LIGT.has(this.mod?.id) && this.t - (this.heldAt ?? -9) < 2 ? 1 : 0; if (k !== this.steadyK) { this.steadyK = k; this.look.steady?.(k, k ? 0.6 : 1.6); } }
  /** Every place the pointer was since the last picture, also the ones the browser put together. */
  along(e) { const l = e.getCoalescedEvents?.(); for (const q of l?.length ? l : [e]) this.path.push({ x: q.clientX, y: q.clientY, at: q.timeStamp || performance.now() }); if (this.path.length > 400) this.path.splice(0, this.path.length - 400); }
  /** A press or a release between two pictures: first everything up to that moment, so that the last bit of a quick stroke counts too. */
  catchUp() { if (!this.T || this.paused || this.opening) return; const gone = clamp((performance.now() - this.frameAt) / 1000 - this.paid, 0, 0.25); this.paid += gone; if (gone > 0 || this.path.length) this.run(gone); }
  /**
   * The way of the pointer in this time, cut into steps: none longer than 2 mm on her skin (6 pixels where there is no skin) or than 33 ms, and at most twelve.
   * Each is { x, y, dt }; all dt together are the time.
   */
  way(dt) {
    const s = this.stroke, p = this.ptr, P = this.path.splice(0), now = performance.now(), span = (now - this.ranAt) / 1000, live = span > 0 && Math.abs(span - dt) < dt * 0.5 + 0.012, pts = []; let was = 0, x = s.x, y = s.y;
    P.forEach((q, i) => { const at = Math.max(was, live ? clamp((q.at - this.ranAt) / 1000 / span) * dt : dt * (i + 1) / P.length); pts.push({ x: q.x, y: q.y, dt: at - was, l: Math.hypot(q.x - x, q.y - y) }); was = at; x = q.x; y = q.y; }); pts.push({ x: p.x, y: p.y, dt: dt - was, l: Math.hypot(p.x - x, p.y - y) });
    const hit = this.c?.hit, far = hit ? Math.max(4, this.toScreen(hit.point).scale * 0.002) : 6, T = 0.0334; let out;
    for (let L = far; ; L *= 1.3) {
      out = []; let l = 0, t = 0, X = s.x, Y = s.y; for (const q of pts) { let ql = q.l, qt = q.dt; const x0 = X, y0 = Y; let f = 0; while (f < 1) { const g = Math.min(1 - f, ql > 0 ? (L - l) / ql : 1, qt > 0 ? (T - t) / qt : 1); f = 1 - f - g < 1e-6 ? 1 : f + g; l += ql * g; t += qt * g; X = x0 + (q.x - x0) * f; Y = y0 + (q.y - y0) * f; if (l > L - 1e-6 || t > T - 1e-9) { out.push({ x: X, y: Y, dt: t }); l = t = 0; } } }
      if (l > 0 || t > 0) out.push({ x: X, y: Y, dt: t }); if (out.length <= 12) return out;
    }
  }
  /** All of dt for the treatment. While somebody works, move(c) comes for every step of the way, each with its own hit, moved, speed, dx, dy and dt; feel and update(dt) at least every 33 ms. */
  run(dt) {
    const T = this.T, s = this.stroke, n = Math.max(1, Math.ceil(dt / 0.0334 - 1e-3)), steps = s ? this.way(dt) : Array.from({ length: n }, () => ({ dt: dt / n })), B = this.batch = { sfx: new Set(), taps: new Set(), loops: new Map() }; let due = 0; this.ranAt = performance.now();
    const go = () => { if (due > 0) { this.feel?.step(due); this.ask('update', due); due = 0; } };
    try {
      for (const q of steps) {
        if (due + q.dt > 0.034) go(); if (this.T !== T) return; this.t += q.dt; due += q.dt; if (this.timers?.length) { const now = this.timers.filter(x => x.at <= this.t); if (now.length) { this.timers = this.timers.filter(x => x.at > this.t); now.forEach(x => x.f()); } } if (this.T !== T || this.paused) return;
        if (s && this.stroke === s) this.ask('move', this.sample(q.dt, q.x, q.y));
      }
      go();
      // ticks: the sound itself tells when something lets go; where it does not, the table gives the pace
      for (const [name, l] of this.loops) if (!this.told.has(name)) { if (!(l.next < 1e6)) l.next = flowGap(name, l.x); else if ((l.next -= dt) <= 0) { this.tap(flowKind(name)); l.next = flowGap(name, l.x); } }
      if (this.taps.length) this.taps = this.taps.filter(k => k.at > this.t || (tick(k.kind), false));
    } finally { this.batch = null; for (const [name, [on, at, x]] of B.loops) this.flow(name, on, at, x); }
  }
  // The tool goes along with the pointer: a little free of her when it does nothing, on the skin when it works. A tool may say itself how it is held: pose(c) => { point, dir, up, action }.
  pose(c) {
    const d = this.def, L = this.look.tools; if (!d?.model || d.pose === 'none') return; const here = this.ptr.over || !!this.stroke; if (here !== this.inHand) { this.inHand = here; if (here) L.show(d.model); else L.hide(); } if (!here) return; let o = null; if (typeof d.pose === 'function') try { o = d.pose(c); } catch (e) { this.warn('pose ' + this.tool, e); }
    if (!o) {
      const M = this.camera.matrixWorld, right = V().setFromMatrixColumn(M, 0), up = V().setFromMatrixColumn(M, 1), ahead = V().setFromMatrixColumn(M, 2).negate(), at = c.hit ? c.hit.point.clone() : c.ray.at(this.reach || 0.4, V()), n = c.hit ? c.hit.normal : ahead.clone().negate(), lean = d.lean ?? 0.45; if (c.hit?.distance) this.reach = c.hit.distance;
      o = { point: at.addScaledVector(n, (d.away || 0) + (this.stroke ? 0 : Math.min(0.012, (this.reach || 0.4) * 0.05))), dir: ahead.multiplyScalar(0.45).addScaledVector(n, -0.55).addScaledVector(right, -lean).addScaledVector(up, lean).normalize(), up };
    }
    try { L.setPose(o.point, o.dir, o.up); L.setAction(o.action ?? (this.stroke ? 1 : 0)); } catch (e) { this.warn('setPose', e); }
  }
}
