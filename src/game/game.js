// The appointment itself: state, steps, tools in use, undo, waiting for colour, reveal and photo.
import * as THREE from 'three';
import { look as kapsel, called } from './kapsel.js';
import { TOOLS, COMBS, defaults, mainOf, everyOf, strokeOf, tempWord } from './tools.js';
import { NEED, PARTIAL, CLIPS, tasksOf, styleRest } from './steps.js';
import { Cutting } from './cutting.js';
import { Shape, Curls, Twists } from './shape.js';
import { Guest } from './guest.js';
import { Props } from './props.js';
import { HandMirror } from './handmirror.js';
import * as C from './colour.js';
import { COVER, touch, sides, open, share, spot } from './cover.js';
import { t, raw, num } from '../ui/text.js';
import { savePrefs } from './prefs.js';
import { tick, TICK, FLOW } from './feel.js';
import { keep, kept, fits, unpack, picture } from './save.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UNDO_MAX = 24;
const fresh = () => ({
  wish: null, talked: false, cape: false, capeEver: false, wet: 0, foam: 0, cond: 0, condRinse: false, tempOk: false, tempWord: -1, prog: {}, cells: {}, cover: {}, tangles: [], knotsMade: false, clips: [], part: null,
  bowl: { parts: {}, stirred: 0 }, dye: { on: false, minutes: 0, kinds: {}, waited: false, rinsing: false }, colour: { rinsed: false }, guide: null, ends: null, base: null, sectors: {}, below0: null, lineY: null, rest: 0, restAz: null, layerZones: {}, removedMax: 0, neck: 0, floor: 0,
  care: { pain: 0, gentle: 0, frizz: 0 }, twists: [], curls: [], curlBare: null, shape0: null, shapeK: null, shapeOver0: null, shapeRest: null, shapeAz: null, shapeCuts: 0, n: { wash: 0, cuts: 0, layers: 0, fringe: 0, point: 0, thin: 0, clip: 0, curl: 0, straight: 0, brush: 0, tease: 0, spray: 0, oil: 0, untwist: 0, wetCuts: 0 }, revealed: false, photoTaken: false, chair: 0, set: defaults(),
});

const WHOLE = { whole: [2.83, .035], side: [1.3, .035], high: [2.5, .4], voor: [.32, .02], laag: [2.7, .1], klem: [2.83, .22], kruin: [0, .5] };   // direction round her head and height of the eye, in radians
const LAST = ['spiegel', 'stoel', 'camera'];   // in the salon these belong to the one mirror moment at the end of her visit
const MOVES = new Set(['fohn', 'diffuus', 'rondeborstel', 'kam', 'borstel', 'handdoek', 'stijltang']);   // tools that bring hair down from her shoulders
export class Game {
  // who: the data of the client, from src/clients
  // salon: the game is one of the treatments in the beauty salon (see mount.js); the salon itself has the mirror, the photo and the goodbye
  constructor({ look, hair, audio, ui, prefs, who, visit = 0, salon = false }) {
    Object.assign(this, { L: look, hair, audio, ui, prefs, who, visit, salon }); this.asleep = false;   // asleep: another treatment is open, nothing of this one may be heard or seen
    this.camera = look.camera; this.t = 0; this.free = false; this.paused = true; this.undos = []; this.tool = null; this.stepI = 0; this.loops = new Set(); this.headC = V(0, 1.25, 0); this.cam = { right: V(1, 0, 0), fwd: V(0, 0, -1), up: V(0, 1, 0) };
    const cl = look.client || {}, safe = k => (...a) => { if (this.asleep && k !== 'update') return; try { return cl[k]?.(...a); } catch (e) { this.warn('client.' + k, e); } };
    this.client = Object.fromEntries(['cape', 'lookAt', 'setMood', 'react', 'talk', 'update'].map(k => [k, safe(k)])); this.props = new Props(look.scene); this.props.way = (g, a) => this.hair.way?.(g, a); try { const T = look._?.tools; if (T?.find) this.props.use(n => T.find(n)); } catch (e) { this.warn('props.use', e); } this.s = fresh(); this.cutting = new Cutting(this); this.shape = new Shape(this); this.curls = new Curls(this); this.twists = new Twists(this); this.guest = new Guest(this); this.action = 0; this.warned = new Set();
  }
  warn(k, e) { if (this.warned.has(k)) return; this.warned.add(k); console.warn('[spel]', k, e); }
  safeLook(k, ...a) { if (this.asleep) return; try { return this.L[k]?.(...a); } catch (e) { this.warn('look.' + k, e); } }

  // ---- sound ----
  sfx(name, intensity = .7, position) { if (this.asleep) return; if (TICK[name] && intensity > .2) tick(TICK[name]); try { this.audio?.play(name, { position, intensity }); } catch (e) { this.warn('play ' + name, e); } }
  loop(name, on, position, intensity = .7) { if (!name || (on && this.asleep)) return; if (on === this.loops.has(name) && !on) return; on ? this.loops.add(name) : this.loops.delete(name); try { this.audio?.loop(name, on, { position, intensity }); } catch (e) { this.warn('loop ' + name, e); } }
  // The dryer is heard at its nozzle, everything else (water too) where it touches the hair.
  soundAt(d, c) { return d.model === 'dryer' && c.view ? c.world.clone().addScaledVector(c.view, -(d.away || 0)) : c.world; }
  quiet() { [...this.loops].forEach(n => n !== 'room' && this.loop(n, false)); }

  // ---- start ----
  // wish: the intake has already asked what she wants, so there is no talk at the start
  begin(wish) { this.onBegin?.(); keep.clearHair(this.who.id); this.noTalk = !!this.who.wishes[wish]; this.keptHands = null; this.ended = false; this.s = fresh(); this.list = null; this.verdict = this.last = null; if (this.noTalk) { this.setWish(wish); this.s.talked = true; } this.at = 'welkom'; this.stepI = 0; this.shape.said = false; this.twists.auto = this.shape.rest = null; this.undos = []; this.setTool(null); this.props.remove(() => true); this.props.hideLines(); this.free = false; this.guest.reset(); this.client.cape(false); this.client.setMood('neutral', .6); this.client.lookAt('player'); this.m0 = { ...this.hair.measure(), full: this.hair.styled()?.full }; this.out0 = this.hair.outline(); this.paused = false; this.before = null; this.beforeAt = this.t + .7;   // not at once: after a new start the hair must be drawn first
    if (!this.salon) { this.sfx('door_bell'); this.sfx('footsteps', .5); } this.loop('room', true, null, .4); this.enter(0); this.ui.undoCount(0); }
  // ---- keeping the appointment: a reload goes on where the player was (see save.js) ----
  get running() { return this.at !== 'welkom' && !this.ended; }
  // Shortly after everything the player does. `now` = the page is going away: finish the lock that is being cut and write at once.
  // What the player has in hand and where the camera stands (seen from the chair, which is straight again after a reload).
  hands() {
    const rig = this.L._?.rig, a = rig?.move?.to || rig?.goal, r = v => Math.round(v * 1e4) / 1e4; let view = null; if (a?.look && rig.stop !== 'mirror' && !this.onFloor && !this.s.revealed) view = { stop: this.stop, rig: rig.stop, az: r(a.az - (this.s.chair || 0)), el: r(a.el), dist: r(a.dist), fov: r(a.fov), ax: r(a.ax || 0), ay: r(a.ay || 0), look: a.look.toArray().map(r) }; return { tool: this.tool || null, view };
  }
  get handsMoved() { return !this.asleep && this.running && this.keptHands != null && this.keptHands !== JSON.stringify([this.hands(), this.s.set]); }
  takeBack(d, set, sec = 0) {
    if (!d) { this.keptHands = ''; return; } if (d.tool !== undefined && d.tool !== this.tool && (!d.tool || TOOLS[d.tool])) { this.quietPick = true; this.setTool(d.tool); this.quietPick = false; } if (set) for (const k in set) Object.assign(this.s.set[k] ||= {}, set[k]); this.ui.refreshPanel(); this.ui.hint(null); this.lastTask = this.free ? null : this.task || null; this.due = this.lastTask && this.lastTask.tool === this.tool && this.wants(this.lastTask).length ? this.lastTask : null; this.ui.showTask(this);
    const v = d.view, rig = this.L._?.rig; if (v && rig?.go && !this.asleep) try { this.stop = v.stop; this.L.setCameraStop(v.rig, sec); rig.go({ az: v.az, el: v.el, dist: v.dist, fov: v.fov, ax: v.ax, ay: v.ay, look: V(...v.look) }, sec); } catch (e) { this.warn('camera', e); }
    this.keptHands = JSON.stringify([this.hands(), this.s.set]);
  }
  // To another treatment and back, without loading anything: what she has in her hair stays in memory, and the player gets the same tool and view again.
  sleep(hands) {
    if (this.running && !hands) this.store(true); this.endStroke(true); this.rest = hands || this.hands(); this.guest.cancel(); this.ui.hush(); this.quiet(); this.setTool(null); this.props.hideLines(); this.props.outline(null); this.hair.preview(null); this.ui.hint(null); this.asleep = true;
  }
  wake() {
    const r = this.rest || {}; this.asleep = false; this.rest = null; this.client.cape(this.s.cape); this.client.lookAt(this.at === 'wassen' ? null : 'mirror'); if (!this.running) return this.enter(this.stepI); this.guest.setBase(...(this.step.mood || ['happy', .35]));
    const sec = this.prefs.calm ? .35 : 1.1; this.ui.showStep(this); if (!r.view) this.view(this.step.cam || 'whole', sec); this.takeBack(r, null, sec);
  }
  saveSoon(sec = .3) { this.dirty = true; this.saveAt = this.t + sec; }
  // `leaving`: another client is next; she is kept in memory as well, and her pictures go along
  store(now, leaving) {
    if (now) for (let i = 0; i < 90 && this.stroke && this.cutting.live?.auto; i++) { if (!this.cutting.live.up) this.hair.update(.05); this.cutting.update(.05); }
    if (!this.running || this.stroke || (this.revealing && !leaving)) return; this.dirty = false; this.keptAt = this.t; const h = this.hair.snapshot(); if (!h) return; keep.lean = this.hair.canRepack; const hands = this.hands(); this.keptHands = JSON.stringify([hands, this.s.set]);
    const d = { noTalk: this.noTalk || undefined, hands: this.asleep ? this.rest : hands, strands: this.hair.strands(), id: this.who.id, visit: this.visit, quality: this.hairQuality, at: this.at, step: this.stepI, free: this.free, s: structuredClone(this.s), hair: h, props: this.props.save(), m0: this.m0, out0: this.out0, floorN: this.floorN, before: this.before, last: this.last, talk: this.guest.keep() }; if (leaving) keep.hold(d); return keep.put(d, now);
  }
  // back to a kept appointment; false when it does not fit this version of the game
  async resume(d) {
    // older versions wrote no number of hairs: only Fenna was in the game then, and hers is still the same
    const h = unpack(d.hair); if (!fits(h, this.hair.snapshot()) || (d.strands != null ? d.strands !== this.hair.strands() : d.id !== 'fenna')) return false; const from = fresh(); this.onBegin?.(); this.s = { ...from, ...d.s, set: Object.fromEntries(Object.entries(from.set).map(([k, v]) => [k, { ...v, ...d.s.set?.[k] }])), n: { ...from.n, ...d.s.n } }; this.noTalk = !!d.noTalk; this.list = this.verdict = null; this.ended = false; this.undos = [];
    this.setTool(null); this.props.hideLines(); this.guest.reset(); this.guest.back(d.talk); this.hair.restore(h); if (d.gone && Object.keys(d.gone).length) this.hair.repack(h); this.props.load(d.props || []); this.m0 = d.m0; this.out0 = d.out0; this.floorN = d.floorN; this.beforeAt = 0; this.before = await picture(d.before); this.last = await picture(d.last); if (!this.before) this.before = null;
    this.client.cape(this.s.cape); this.client.setMood('happy', .5); this.client.lookAt('player'); this.s.chair = 0; this.s.ends = null; this.cutting.sync(); this.shape.sync(); this.shape.rest = null; this.twists.auto = this.twists.tour = null; this.paused = false; this.loop('room', true, null, .4); this.ui.undoCount(0);
    if (this.s.dye.on && !this.s.dye.waited) this.waiting = null; this.at = d.at; if (d.free) { this.stepI = Math.max(0, this.steps.findIndex(x => x.id === d.at)); this.setFree(true); } else this.enter(d.at, true); this.takeBack(d.hands, d.s.set); this.guest.speak(t('say.back')); delete keep.held[d.id];
    // Older versions did not write down that a visit was finished. Going on with a finished style, with the photo taken, tells it: put it in the book after all.
    if (!this.s.done && d.form < 3 && d.free && this.s.photoTaken && !this.salon) { this.s.done = true; this.onFinish?.(); } return true;
  }
  // Her hair as it is when she walks in; called once after loading, before the first snapshot.
  arrive() { const f = (this.today.hair || this.who.hair).flat ?? this.who.hair.flat; this.hair.keepRest(); if (f) this.hair.settle(az => f.all + (f.more || 0) * Math.max(0, Math.cos(az - (f.side || 0)))); }
  // The next appointment with the same client is another day: other hair, another story and another wish in her head. See `visits` in src/clients.
  // Starting over in the middle is the same visit once more; only after a finished one does she come back another day.
  again() { if (this.s.done) this.visit++; else this.visit = Math.min(this.visit, this.been ?? this.visit); this.prepare(); this.begin(); }
  get today() { const n = this.who.visits?.length || 0; return this.visit && n ? { ...this.who.visits[(this.visit - 1) % n], talk: raw('visits')?.[(this.visit - 1) % n] } : {}; }
  prepare() { this.fx('clear'); if (this.first) this.hair.restore(this.first); if (this.visit && this.today.hair) { const { flat, ...style } = { ...this.who.hair, ...this.today.hair }; void flat; this.hair.restyle(style); } this.arrive(); this.first = this.hair.snapshot(); }
  // her steps; some belong to one wish only
  get steps() {
    const w = this.s.wish; if (this.list && this.listFor === w) return this.list; this.listFor = w; let l = this.who.steps.filter(x => !x.wish || x.wish.includes(w)); if (this.noTalk) l = l.filter(x => x.id !== 'welkom');
    if (this.salon) l = l.map(x => (x.id === 'afronden' ? { ...x, tools: x.tools.filter(k => !LAST.includes(k)), keys: x.keys.filter(k => k !== 'spiegel'), tasks: x.tasks.filter(k => !LAST.includes(k.tool)) } : x)); return (this.list = l);
  }
  get wishOf() { return this.who.wishes[this.s.wish] || {}; }
  get step() { return this.free ? { id: 'vrij', chat: true, tools: [] } : this.steps[this.stepI]; }
  get tasks() { return this.free ? [] : this.tasksIn(this.steps[this.stepI]); }
  // clips that are still in when the cutting is done get a task of their own, before the extras: that hair is still long
  // guide: what she asked for and what she would rather not (src/salon/eisen.js); not there in the hair game on its own
  tasksIn(st) { const l = this.tasksOf(st); if (!this.guide || this.free) return l; try { return this.guide.tasks(st, l, this.tool, this.s.set); } catch (e) { console.warn('[hair] guide', e); return l; } }
  refused(st) { return !this.free && !!this.guide?.no(st); }
  tasksOf(st) { const l = tasksOf(st, this.s); if (!st.cut || !this.s.clips.length) return l; const w = l.findIndex(k => k.id === 'laag'), i = w >= 0 ? w + 1 : l.findIndex(k => k.opt), q = l.slice(); q.splice(i < 0 ? q.length : i, 0, CLIPS); return q; }   // layers: the hair that was up gets them too, before the fringe
  get task() { return this.tasks.find(k => k.goal(this.s) < .999) || null; }

  // again: the same step once more after a reload, with everything that was done in it
  enter(i, again) {
    const id = typeof i === 'string' ? i : this.steps[i]?.id, was = this.steps[this.stepI]?.id;
    // whoever skips the talk gets a free hand (first, because it may add a step)
    const free = id !== 'welkom' && !this.s.wish; if (free) this.setWish('verras'); i = this.steps.findIndex(s => s.id === id); if (i < 0) return;
    if (this.s.partOk === false) this.s.partOk = true; const st = this.steps[i], from = this.at; this.free = false; this.stepI = i; this.at = id; void was; this.setTool(null); this.guest.cancel(); if (id !== 'welkom') this.s.talked = true; this.ui.wishes?.(null);
    if (from === 'knippen' && st.id !== 'knippen') this.cutting.trim(); if (from !== st.id && !again && this.restIn) this.twists.rest('in', true); this.due = this.past = null;   // whoever goes on with half a head of twists has the rest made on the way
    // nor does soap: whoever leaves the wash too early has it rinsed out first. Cream may stay in for the step that combs it through.
    if (id !== 'welkom' && st.id !== 'wassen' && !again) { const soap = this.s.foam > 0 || this.hair.foamy(), cream = st.id !== 'verzorgen' && (this.s.cond > 0 || this.s.condRinse); if (soap || cream) { this.snap(from); this.hair.all('rinse'); this.s.foam = 0; if (soap) this.s.prog.spoel = 1; if (cream) { this.s.cond = 0; this.s.condRinse = false; this.s.prog.spoel2 = 1; } this.s.wet = 1; this.soapAt = 0; this.nudge('soapFirst'); } }
    // paint never stays in: leaving the colour step stops the clock and rinses first
    if (from === 'kleuren' && st.id !== 'kleuren') { if (this.s.dye.on) { this.snap(from); this.nudge('rinseFirst'); this.settlePaint(); } }
    // going back to a finished step means: do it again
    if (this.s.clips.length && !['verdelen', 'knippen'].includes(st.id)) { this.releaseClips(); this.nudge('clipsOut'); }
    const all = tasksOf(st, this.s); if (!again && st.keys && all.every(k => k.opt || k.goal(this.s) >= .999)) { st.keys.forEach(k => { delete this.s.prog[k]; delete this.s.cells[k]; delete this.s.cover[k]; }); if (st.id === 'wassen') { this.s.condRinse = false; this.s.cond = 0; } if (st.id === 'kleuren') this.s.dye.waited = false; if (st.id === 'knippen') { this.s.curls = []; this.s.curlBare = null; this.s.shape0 = this.s.shapeK = this.s.shapeOver0 = this.s.shapeAz = null; this.s.shapeCuts = 0; this.shape.said = false; this.s.sectors = {}; this.s.below0 = null; this.s.restAz = null; this.s.layerZones = {}; this.s.layerCuts = 0; this.s.layerSides = null; } }
    if (st.id === 'kleuren' && !this.s.tempOk) this.s.set.douche.temp = 37;   // finding the right temperature belongs to the wash, not to rinsing out colour
    if (st.id === 'kleuren' && !this.s.dye.on && !again) this.newPaint();
    if (st.id === 'afronden' && from !== id && this.s.revealed) { this.s.revealed = false; this.s.photoTaken = false; }
    this.guest.setBase(...(st.mood || ['happy', .35])); this.view(st.cam, 1.2); this.client.lookAt(['wassen'].includes(st.id) ? null : 'mirror'); this.lastTask = undefined; this.ui.replies(null); this.ui.showStep(this);
    if (free) this.guest.script([[raw('talk.wish').verras, 'surprised', .7]]); if (st.id === 'welkom') this.welcome(); if (st.knots) this.makeKnots(); if (st.cut) { if (!again && this.s.twists.length) { this.nudge('sitTwist'); this.twists.all(); } this.cutting.wishGuide(); this.refitAt = this.t + .5; }
    if (!this.s.cape && !this.s.capeEver && ['wassen', 'knippen', 'kleuren'].includes(st.id)) this.guest.on('capeNone');
    if (st.id === 'wassen' && this.s.set.douche.temp && this.s.tempWord < 0) this.s.tempWord = tempWord(this.s.set.douche.temp);
    // the first tool of the step is already in hand, with its settings open: what the instruction talks about is there to see. Only the cape is picked up by the player, as the first lesson.
    const first = this.task?.tool; if (st.id !== 'cape' && first) { this.quietPick = true; this.setTool(first); this.quietPick = false; } this.hold(TOOLS[this.tool]?.group === 'knippen' ? 1.2 : .5);
    if (!again && id !== 'welkom') this.later(1.5, () => this.store());
  }
  // a wish brings its own amounts, so the slider starts where she asked for
  setWish(id) { const was = this.shape?.short; this.s.wish = id; this.s.guide = null; if (this.shape && (was !== this.shape.short || !this.s.shapeCuts)) this.s.shape0 = this.s.shapeK = this.s.shapeOver0 = null; const W = this.wishOf, S = this.s.set; if (W.krulaf || W.off) S.krul.krulaf = W.krulaf || W.off; if (W.vormaf || W.off) S.vorm.vormaf = W.vormaf || W.off; TOOLS.vorm.set.vormaf.max = W.most || this.who.tools?.vorm?.vormaf?.max || 9; }
  // The button of a task that the player closes herself, such as the parting. The next tool lights up, she clicks it.
  closeTask() { const k = this.task; if (!k?.ready?.(this.s)) return false; k.close(this.s); this.ui.refreshSteps(); this.saveSoon(); return true; }
  nextStep() { const n = this.steps.findIndex((s, i) => i > this.stepI && !this.refused(s)); if (n >= 0) this.enter(n); else this.finish(); }
  setFree(on) { this.free = on; this.ended = false; this.setTool(null); this.guest.cancel(); this.ui.replies(null); if (on) { this.s.talked = true; if (!this.s.wish) this.setWish('verras'); this.lastTask = undefined; this.ui.showStep(this); } else this.enter(this.stepI); }
  // 'whole', 'side' and 'high' (for water) are ours: all of her hair in the picture, from the crown to the ends, between the instruction bar and the tray, as close as its length allows.
  // 'whole' stands a little to one side, so that her face is in the mirror next to her and you see how she takes it.
  view(name, sec = 1) {
    this.mine = this.swung = false; this.gezien = (this.gezien || 0) + 1; if (this.prefs.calm) sec = Math.min(sec, .35); this.stop = name; if (WHOLE[name]) return this.lookWhole(sec); this.safeLook('setCameraStop', name, sec); const rig = this.L._?.rig, az = this.who.photo; if (this.ui.rand && !['mirror', 'reveal'].includes(name) && !this.onFloor && !this.asleep) for (const o of new Set([rig?.move?.to || rig?.goal, rig?.move ? null : rig?.s])) if (o?.fov) o.ax += this.opzij(o.fov); if (name === 'reveal' && az != null && rig?.go) { const to = rig.move?.to || rig.goal; rig.go({ ...to, az: az * Math.PI / 180 + (this.s.chair || 0), look: to.look.clone() }, sec); }   // a client who wants the window behind her in the photo
  }
  lookWhole(sec = 1, from) {
    const rig = this.L._?.rig, [turn, el] = WHOLE[this.stop], az = from ?? turn + (this.s.chair || 0); this.seenEnds = Math.min(this.cutting.ends(), this.tool === 'schaar' && this.s.guide != null ? this.s.guide - .03 : 9, ...[this.hair.tips(this.headC)?.map(q => q[0]).sort((a, b) => a - b)].map(l => (l?.length ? l[Math.floor(l.length * .03)] - .015 : 9))); if (!rig?.go) { this.safeLook('setCameraStop', { side: 'left', voor: 'front' }[this.stop] || 'back', sec); return; }
    const M = this.ui.rand, u = innerHeight || 800, up = (M?.top ?? 84) / u, low = (M?.low ?? 128) / u, k = clamp(1.45 / (this.camera.aspect || 1.6), 1, 1.75), top = this.stop === 'laag' ? 1.52 : this.stop === 'klem' ? 1.46 : this.who.shape ? Math.max(1.39, (this.hair.reachOut(this.shape.E) || []).reduce((m, [q, , y]) => Math.max(m, this.shape.E.c[1] + q * y * this.shape.E.r[1]), 0) + .015) : 1.39, H = (top - Math.min(this.seenEnds, 1.02) + .035) / (1 - up - low), y = top + up * H - H / 2;
    this.wide = clamp(H / 2 / (Math.tan(Math.PI / 180 * 16) * k), .8, 1.7);
    try { rig.setStop('back', sec); rig.go({ ...rig.goal, az, el, fov: 32, ax: this.opzij(32), ay: 0, dist: this.wide, look: V(0, y - 1.25, 0) }, sec); } catch (e) { this.warn('camera', e); }
  }

  // On a phone the tools stand in a column on one side: the lens turns a little away from it, so that she sits in the middle of what is free. Degrees; 0 everywhere else.
  opzij(fov) { const M = this.ui.rand; return M ? Math.atan((M.right - M.left) / innerHeight * Math.tan(fov * Math.PI / 360)) * 180 / Math.PI : 0; }
  // In front of her the mirror stops the camera half a step too close: then the lens opens a little, so that nothing slides under the bars.
  keepWhole() { const rig = this.L._?.rig; if (!WHOLE[this.stop] || !rig?.goal || rig.move || this.onFloor) return; const at = this.lookAtP ||= V(), d = at.copy(rig.anchor).add(rig.s.look).distanceTo(this.camera.position); rig.goal.fov = clamp(2 * Math.atan(Math.tan(Math.PI / 180 * 16) * Math.max(1, rig.s.dist / d)) * 180 / Math.PI, 32, 44); }

  // Turning in the middle of a camera move: she turns at once, and the distance and height that were on their way are still reached.
  /** The player has tilted the view well above or below where it normally is. */
  lifted() { const el = this.L._?.rig?.goal?.el; return !!this.swung && el != null && (el > .55 || el < -.12); }
  orbit(dx, dy) {
    this.swung = true;
    const rig = this.L._?.rig, free = rig?.stop !== 'mirror', to = free && rig?.move?.to, was = (to || rig?.goal)?.el; if (!this.twists.auto) this.mine = true; this.safeLook('orbit', dx, dy); if (to && rig.goal && !rig.move) Object.assign(rig.goal, { dist: to.dist, fov: to.fov, el: to.el, ax: to.ax, ay: to.ay, look: to.look.clone() });
    const o = free && rig?.goal; if (!o?.look || was == null) return; const low = Math.asin(Math.max(-1, Math.min(1, (this.headC.y - .11 - rig.anchor.y - o.look.y) / o.dist))); if (o.el < low) o.el = Math.min(low, Math.max(was, o.el));   // dragging never brings the player below her chin
  }
  // The golden line has to be within reach. When it hides behind the tray or the bar, or outside the picture, the camera brings it back:
  // first by moving up or down, and when that is not enough by showing all of her hair again, from the same side.
  // Only just after a click, on a tool, a setting or the button in the bar. After a stroke the camera stays: then the bar has a button for it (offer). And not when she turned the view herself: then it stays where she put it.
  sight(dt) {
    const rig = this.L._?.rig, K = this.cutting, m = this.tool === 'schaar' && (K.tag ? K.mid : K.brow?.m); if (!m || !rig?.goal || !this.ui.band || this.stroke || this.waiting || this.revealing || this.onFloor || this.mine || rig.move || this.ui.turning || this.ui.input?.mode) { this.lostFor = 0; if (!m || this.mine) this.lijnWeg = false; return; }
    this.lostFor = (this.lostFor || 0) + dt; if (this.t < (this.sightAt || 0)) return; this.sightAt = this.t + .12;
    const u = innerHeight, B = this.ui.band(), cam = this.camera, p = V().copy(m).project(cam), y = (1 - p.y) / 2 * u, aside = p.z > 1 || Math.abs(p.x) > .92; if (!aside && y < B.low - 10 && y > B.top + 10) { this.lostFor = this.sightN = 0; this.lijnWeg = false; return; }
    if (this.t - (this.klikAt ?? -9) > 3) { if (this.lostFor > .8) this.lijnWeg = true; return; }
    if (this.lostFor < .5 || (this.sightN || 0) > 4) return; this.lostFor = 0; const n = this.sightN = (this.sightN || 0) + 1, sec = this.prefs.calm ? .35 : .7;
    if (n === 1 && !aside) { const room = (B.low - B.top) * .14, want = y > u / 2 ? B.low - room : B.top + room, z = V().copy(m).sub(cam.position).dot(cam.getWorldDirection(V())), look = rig.goal.look.clone(); look.y -= (y - want) * 2 / u * z * Math.tan(cam.fov * Math.PI / 360) / Math.max(.4, Math.cos(rig.goal.el)); if (Math.abs(look.y) < .4) { rig.go({ ...rig.goal, look }, sec); return; } }
    if (!WHOLE[this.stop]) this.stop = 'whole'; this.lookWhole(sec, rig.goal.az);
  }

  // ---- the conversation at the start ----
  welcome() {
    const F = this.guest, ui = this.ui; this.client.lookAt('player'); const opt = l => l.map(([id, text]) => ({ id, text })), T = k => this.today.talk?.[k] ?? raw('talk')[k], one = v => (Array.isArray(v) ? v[Math.floor(Math.random() * v.length)] : v);
    const wish = () => F.script([[one(T('toWish')), 'happy', .5]], () => ui.wishes(id => pick(id), this.today.lean));
    const pick = id => { this.setWish(id); ui.wishes(null); ui.replies(null); this.client.lookAt('player'); F.script([[raw('talk.wish')[id], this.wishOf.mood || 'happy', .7]], () => ui.replies(opt(raw('talk.ready')), k => { ui.replies(null); if (k === 'other') return ui.wishes(pick, this.today.lean); F.script([[t('talk.readyGo'), 'happy', .8]], () => { this.s.talked = true; if (this.step.id === 'welkom') this.nextStep(); }); })); };
    if (this.s.talked) return wish();
    F.script([[one(T('hello')), 'happy', .7]], () => ui.replies(opt(T('helloR')), k => { ui.replies(null); F.script([[one(T(k)), this.who.moods?.[k] || 'happy', .5]], wish); }));
  }

  // ---- tools ----
  setTool(id) {
    if (id && id === this.tool) return this.keepTool(id); if (id && this.task?.ready?.(this.s) && id !== this.task.tool) this.task.close(this.s); const old = TOOLS[this.tool]; this.endStroke(true); if (old) { this.cutting.drop(); this.twists.drop(); old.onDrop?.(this); this.quiet(); }
    this.tool = id; this.mine = false; this.klikAt = this.t; const d = TOOLS[id]; this.ui.setTool(id); this.still = 0; try { d?.model ? this.L.tools?.show(d.model) : this.L.tools?.hide(); } catch (e) { this.warn('tools.show', e); }
    if (!d) return; if (id === 'tondeuse') this.hair.clippersReady?.(); if (!this.quietPick) { this.choseAt = this.t; this.sfx('ui_tap', .5); } d.onPick?.(this); if (!this.quietPick && ['kam', 'borstel', 'vingers'].includes(id) && !this.who.curls && !this.s.combTip && !this.s.tangles.some(k => k.v > 0)) { this.s.combTip = true; this.nudge('combAny'); } const k = this.task; if (k && k.tool === id && k.set) Object.entries(k.set).forEach(([a, b]) => { if (this.s.set[id][a] !== b) this.setting(a, b); }); this.past = null; if (k && k.tool === id && this.lastTask !== undefined && (this.due?.id === k.id || this.lastTask?.id !== k.id)) { this.due = null; this.took = k.id; if (k.cam) { this.view(k.cam, 1.1); if (d.group === 'knippen') this.hold(); } }
    if (id === 'schaar') { if (this.s.guide == null) this.cutting.wishGuide(); this.cutting.setChanged('soort'); } if (d.gesture !== 'none' && this.prefs.help && !this.prefs.seen[id]) this.ui.hint(id, d.gesture); else if (this.prefs.help && ((id === 'kom' && !(C.parts(this.s.bowl) && this.s.bowl.stirred > .05)) || (id === 'wekker' && !this.s.dye.waited))) this.ui.hint(id, 'tap'); else this.ui.hint(null);
  }
  // A tap on the tool that is in her hand already leaves it there; only its settings come back when they were closed. Another tool or Escape puts it down.
  keepTool(id) { if (this.due && this.due.tool === id) return this.takeOn(); if (this.ui.panel.hidden) this.ui.buildPanel(id); }
  // `picked`: the player pressed the button of this choice, also when it was chosen already: then the view for it comes back
  setting(k, v, id = this.tool, picked) { this.mine = false; this.klikAt = this.t; const d = TOOLS[id]?.set?.[k]; if (!d || (d.needs && !this.who[d.needs])) return; if (d.min != null) v = clamp(Math.round((v - d.min) / d.step) * d.step + d.min, d.min, d.max); if (this.s.set[id][k] === v) { if (picked && d.of) TOOLS[id].onSet?.(this, k, v); return; } this.s.set[id][k] = v; TOOLS[id].onSet?.(this, k, v); this.ui.refreshPanel(); }
  wheel(dir) { const id = this.tool, k = id && mainOf(id, this.s.set[id]), d = TOOLS[id]?.set?.[k]; if (!d) return false; const v = this.s.set[id][k]; if (d.of) { const i = clamp(d.of.indexOf(d.near ? d.near(v) : v) + dir, 0, d.of.length - 1); this.setting(k, d.of[i]); } else this.setting(k, v + dir * d.step); this.ui.flashMain(); return true; }
  // The game itself changed what the next stroke does (another way of cutting, another view): a stroke that was already on its way must not do that. input.js waits for this moment and for a new press.
  hold(sec = 1.5) { this.holdTill = Math.max(this.holdTill || 0, this.t + sec); }
  get held() { return this.t < (this.holdTill || 0); }
  // this lock was thinned as far as it goes: no snipping sound any more, and she is told so once, not with every stroke
  thinEnough() { if (this.t < (this.thinSaid || 0) && this.t > (this.thinSaid || 0) - 31) return; this.thinSaid = this.t + 30; this.nudge('thinDone'); }
  nudge(k, o) { this.ui.nudge(t('nudge.' + k, o)); }
  act(v) { this.action = v; }

  // ---- progress of the task ----
  // back over her head or up: that is a way of wearing it, so it counts as styling
  combedBack(c) { const s = this.s, a = s.chair || 0, back = -(c.dir.x * Math.sin(a) + c.dir.z * Math.cos(a)), up = c.dir.y; if (c.dist < .004 || !(up > .35 || (back > .5 && c.point.y > this.headC.y + .05))) return; s.n.back = (s.n.back || 0) + c.dist; if (s.wet < .35) s.prog.stijl = Math.min(1, (s.prog.stijl || 0) + c.dist * .55); }
  work(key, c, f = 1) { const s = this.s, need = NEED[key]; if (COVER[key]) { const st = this.stroke, was = spot(s, key, c.point, this.headC); if ((s.prog[key] || 0) < 1) s.prog[key] = touch(s, key, c.point, this.headC, c.dist, c.since); const k = spot(s, key, c.point, this.headC); if (st) st.ring = k; if (was < 1 && k >= 1 && key !== 'shampoo') this.spotDone(); return; } if (!need) return; if (key === 'stijl' && c.point) { const x = Math.sin(Math.atan2(c.point.x - this.headC.x, c.point.z - this.headC.z) - (s.chair || 0)); if (Math.abs(x) > .25) (s.styled ||= [0, 0])[x > 0 ? 0 : 1] += f; } if ((s.prog[key] || 0) >= 1) return; s.prog[key] = Math.min(1, (s.prog[key] || 0) + f * (.25 + .75 * (c.fresh ?? 1)) / need); }
  // This side, or this lock, is done: a beat of the ring and a tick, in the same frame.
  spotDone() { if (this.t < (this.beatAt || 0)) return; this.beatAt = this.t + .25; tick('click'); this.ui.beat(); }
  // An iron on one lock: the ring fills while the lock winds itself up, from its end to where you hold it, and tells when the curl has set. Going on to the next lock starts again.
  setCurl(c, need, barrel) { const st = this.stroke; if (!st) return; if (!st.lock || st.lock.distanceTo(c.point) > .06) { st.lock = c.point.clone(); st.from = c.hit; st.hot = 0; st.set = false; } st.hot += c.since; st.ring = Math.min(1, st.hot / need);
    if (!st.set) { const l = (this.hair.lockLine(st.from) || []).map(q => q.p), at = l.reduce((b, p, i) => (p.distanceTo(st.lock) < l[b].distanceTo(st.lock) ? i : b), 0), end = l.length - 1, top = Math.round(end - (end - at) * st.ring); if (end > at) for (let i = 0; i < 2; i++) { st.wind = ((st.wind || 0) + 1) % (end - top + 1); this.hair.curl(l[end - st.wind], c.dir, .032, barrel, Math.min(.3, c.since * 7)); } }
    if (st.ring >= 1 && !st.set) { st.set = true; tick('pop'); this.work('stijl', c, 4); this.spotDone(); this.sfx('iron_click', .35, c.point); this.ui.cursorLabel(t('unit.curlSet')); this.ui.labT = .9; } }
  // The shower rinses for as long as there really is foam, whatever was counted before.
  soapLeft() { if (this.t >= (this.soapAt || 0) || this.t < (this.soapAt || 0) - 1) { this.soapAt = this.t + .4; this.soap = this.hair.foamy(); } return this.soap; }
  // Foam has to be there to count: look at her hair itself, a few times a second while the shampoo goes in.
  feelSides(now) { if (!now && this.t < (this.sidesAt || 0)) return; this.sidesAt = this.t + .2; const s = this.s, v = this.hair.foamSides(this.headC); if (!v) return; (s.seen ||= {}).shampoo = v; if ((s.prog.shampoo || 0) < 1 && s.cover?.shampoo) s.prog.shampoo = share(s, 'shampoo'); }
  // ---- which side of her head is done? ----
  // the key of the running task when it is counted per side
  get coverKey() { const id = this.free ? null : this.task?.id, k = { uitspoelen: 'spoel', uitspoelen2: 'spoel2', diffuus: 'fohn', vocht: 'creme', temp: this.s.prog.nat > .15 ? 'nat' : id }[id] || id; return COVER[k] ? k : null; }   // whoever goes on in cold water gets there too
  // for the small dial in the instruction bar: eight sides, 0..1, null = nothing to do there
  dial() {
    const s = this.s, k = this.coverKey; if (k) return sides(s, k); const id = this.free ? null : this.task?.id;
    if (id === 'rondom' && s.sides0) return s.sides0.map((n, q) => (n < 3 ? null : 1 - Math.min(1, (s.sidesNow?.[q] ?? n) / n)));
    if (id === 'laag') return s.layerSides || Array.from({ length: 8 }, (_, q) => (q ? 0 : null));
    if (id === 'smeren' && this.allOver() && s.dye.sides) return s.dye.sides.slice(0, 8).map(v => Math.min(1, v / .75)); if (id === 'smeren' && s.dye.front) return [null, s.dye.front[0], null, null, null, null, null, s.dye.front[1]]; return null;
  }
  // ---- the player clicks everything herself ----
  // No tool, setting, side or step changes by itself (asked for by the players). What comes next lights up in the tray, and what is not in the tray is a button in the bar:
  // the rest of her head, another way of cutting with the scissors that are in hand already, the other twists.
  /** The settings that a task needs and that stand differently. */
  wants(k) { const S = this.s.set[k.tool] || {}; return Object.entries(k.set || {}).filter(([a, b]) => S[a] !== b); }
  /** Eighths of a turn to what is left of this task, when there is nothing left to do in this view; 0 = stay here. */
  get around() { const k = this.free ? null : this.task, to = k && !this.twists.auto ? this.cutting.left() : null; if (!to?.length) return 0; const a = this.cutting.turnTo(to); return Math.abs(a) > (this.spotFull ? .36 : .75) ? Math.round(a / (Math.PI / 4)) : 0; }
  /** { text, run } for the button in the bar, or null. */
  offer() {
    const k = this.free ? null : this.task, W = this.twists; if (this.waiting || this.revealing || this.asleep) return null;
    if (this.lijnWeg && this.tool === 'schaar') return { text: t('ui.toLine'), run: () => { this.lijnWeg = false; this.klikAt = this.t; this.sightN = 0; this.lostFor = .5; } };
    if (this.elders && this.onFloor) return { text: t('ui.toRest'), run: () => { this.elders = false; this.aimFloor(this.hair.floorHair()); } };
    if (this.free) return null;
    if (this.restIn) return { text: t('ui.twistIn'), run: () => W.rest('in') }; if (this.restOut) return { text: t('ui.twistOut'), run: () => W.rest('out') }; if (!k) return null;
    if (this.due?.id === k.id && k.tool && k.tool === this.tool && (k.cam || this.wants(k).length)) return { text: t('ui.' + ({ laag: 'toLaag', pony: 'toPony' }[k.id] || 'toNext')), run: () => this.takeOn() };
    if (k === CLIPS) return this.s.clips.some(c => c.p && this.ui.input?.clipSeen(c)) ? null : { text: t('ui.toClip'), run: () => this.showClip() };
    const n = this.around; return n ? { text: t('ui.toRest'), run: () => { this.spotFull = false; this.ui.turn(n); } } : null;
  }
  /** The next task with the tool that is in hand already: its view and its settings. */
  takeOn() { const k = this.due; this.due = this.past = null; if (!k) return; if (k.cam) this.view(k.cam, 1.1); if (TOOLS[this.tool]?.group === 'knippen') this.hold(); for (const [a, b] of this.wants(k)) { if (a === 'soort') this.autoSoort = b; this.setting(a, b); } this.ui.refreshSteps(); }
  /** After a dozen twists, or eight that are loose again, the game can do the others. */
  get restIn() { const s = this.s, W = this.twists; return !this.free && !W.auto && (s.prog.twist || 0) >= 1 && !s.n.untwist && s.twists.length > 0 && !s.twistRest && s.twists.length <= 90 && this.hair.looseShare() >= .06; }
  get restOut() { const s = this.s; return !this.free && !this.twists.auto && this.task?.id === 'los' && s.twists.length > 0 && (s.n.untwist || 0) >= Math.min(8, ((s.n.untwist || 0) + s.twists.length) * .5); }
  // paint all over: progress is the share of the hair that is covered, and no side of her head may stay bare. Foil, balayage, roots and ends are partial on purpose and count touches.
  allOver() { const k = this.s.dye.kinds, n = Object.values(k).reduce((a, b) => a + b, 0); return n > 0 && (k.alles || 0) > n * .5; }
  // foil, balayage, roots, ends: complete after a few sheets or strokes, and in any mix of them
  partial(kind, c) { const s = this.s, n = PARTIAL[kind]; if (!n) return; { const a = Math.atan2(c.point.x - this.headC.x, c.point.z - this.headC.z) - (s.chair || 0), e = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(e) > .2 && Math.abs(e) < 1.75) (s.dye.near ||= {})[e > 0 ? 1 : 7] = 1; } s.dye.part = Math.min(1, (s.dye.part || 0) + (kind === 'folie' ? 1 : .25 + .75 * (c.fresh ?? 1)) / n); s.prog.smeren = Math.max(s.prog.smeren || 0, Math.min(.92, s.dye.part)); }
  // a new round of colour starts from nothing
  newPaint() { const s = this.s; s.dye.waited = false; s.dye.kinds = {}; s.dye.bare = null; s.dye.part = 0; s.dye.front = s.dye.near = null; for (const k of ['smeren', 'kleurspoel']) { delete s.prog[k]; delete s.cells[k]; delete s.cover[k]; } }
  // rinsing without the timer: then it has worked for a few minutes only, and the shade stays soft
  // Paint that is on her hair becomes colour, also when nobody waits for it: it never washes out unused. The colour needs a moment of the hair's own time before the water comes.
  settlePaint(quiet) {
    const s = this.s, early = !!this.waiting; if (early) this.endWait(); if (!s.dye.on) return false; const min = s.dye.minutes; if (!min || early) s.dye.minutes = Math.max(28, min); this.soak(Math.max(0, s.dye.minutes - min) / 40); this.colourResult(quiet); return true;
  }
  soak(share) { if (share > 0) this.hair.develop(share, .1); for (let i = 0; i < 10; i++) this.hair.update(.05); }
  shortDye() { const s = this.s; this.soak(.3); s.dye.minutes = 12; s.dye.waited = true; s.prog.smeren = 1; this.nudge('shortDye'); }
  painted() { const s = this.s, p = this.hair.painted(); s.dye.cover = p.even ?? p.share; s.dye.sides = p.sectors || null; s.dye.bare = null; if (p.share == null) { if (this.allOver()) s.prog.smeren = Math.min(1, s.dye.kinds.alles / 60); return; } if (!this.allOver()) return this.paintedPart(p); s.dye.front = null; s.dye.low = p.low ?? 1; let ok = s.dye.cover >= .94 && s.dye.low >= .55; if (ok && s.clips.length) { ok = false; this.releaseClips(); this.nudge('clipsPaint'); this.later(1.6, () => { if (this.s === s && s.dye.on) { this.painted(); this.ui.refreshSteps(); } }); } s.prog.smeren = ok ? 1 : Math.min(.97, s.dye.cover / .94); if (!ok) s.dye.bare = p.bare || (p.az == null ? null : [p.az]); }
  // Foil, balayage, roots or ends: a few will do, but the locks on both sides of her face have to be among them. Everybody looks there first.
  paintedPart(p) { const s = this.s; if (!s.dye.part) return; s.dye.front = p.sectors ? [1, 7].map(q => (s.dye.near?.[q] || p.sectors[q] >= .03 ? 1 : 0)) : [1, 1]; const open = [1, 7].filter((q, i) => !s.dye.front[i]); s.prog.smeren = open.length ? Math.min(.92, s.dye.part) : s.dye.part; if (open.length && s.dye.part > .7) s.dye.bare = open.map(q => (q === 1 ? 1 : -1) * Math.PI / 4); }
  // All sides are covered: the last thin strips between two strokes are filled in for her. Not when she used more than one mix, that would blur them.
  fillPaint() { const b = this.s.bowl, bl = C.bleachLevel(b), o = { radius: 1.6, from: 0, to: 1, strength: .7 }, p = V(0, 1.1, 0); if (bl > .05) this.hair.bleach(p, o, bl); if (C.pigment(b) > 0) this.hair.colour(p, o, C.mix(b, false), bl > .05 ? .55 : 1); }
  // How wet she is comes from the hair itself, several times a second. Drying is counted per side of her head, like washing (cover.js).
  // what hangs in the air: warm water steams, and so does wet hair under the dryer. The look module follows the tools by itself for the rest.
  fx(k, ...a) { try { this.L.effects?.[k]?.(...a); } catch (e) { this.warn('effects.' + k, e); } }
  air() {
    const s = this.s, dry = ['fohn', 'diffuser', 'rondeborstel'].includes(this.tool) && this.stroke && s.wet > .25 ? Math.min(.5, (s.wet - .2) * .7) : null;
    if (this.tool === 'douche') this.fx('water', null, Math.min(1, Math.max(0, (s.set.douche.temp - 28) / 12))); const hiss = this.t < (this.hiss || 0) && this.stroke; if (dry != null || hiss || this.damp) this.fx('steam', hiss ? .9 : dry && Math.min(1, dry * 1.5 + .15), this.stroke?.prev || null); this.damp = dry != null || !!hiss;
  }
  feelHair() { const s = this.s; this.feelAt = this.t + .25; this.air(); if ((this.kapN = (this.kapN || 0) + 1) % 2 && this.wishOf.stijl && !this.free) s.kap = kapsel(this, this.wishOf); const w = this.hair.now().wet; if (w == null) return; s.wet = w; if (w > .5 && this.stroke && s.prog.fohn && !['fohn', 'rondeborstel', 'diffuser'].includes(this.tool)) { delete s.prog.fohn; delete s.cover.fohn; } }
  freshness(key, p) { const c = this.s.cells[key] ||= {}, k = [p.x, p.y, p.z].map(v => Math.round(v / .04)).join(); const n = c[k] || 0; c[k] = n + 1; return n === 0 ? 1 : n < 3 ? .5 : 0; }
  taskDone(k) {
    const s = this.s; if (k.id === 'nat') { this.hair.all('wet'); s.wet = 1; } if (k.id === 'uitspoelen') { s.foam = 0; this.hair.all('rinse'); } if (k.id === 'uitspoelen2') { s.cond = 0; s.condRinse = false; this.hair.all('rinse'); } if (k.id === 'handdoek') { this.hair.all('towel'); s.wet = Math.min(s.wet, .55); } if (k.id === 'fohn' || k.id === 'diffuus') { this.hair.all('dry'); s.wet = 0; if (k.id === 'diffuus') { this.guest.on('dried'); this.pressed(.5); } } if (k.id === 'handdoek') this.pressed(.62); if (k.id === 'los') this.twists.rest('out', true);   /* the rest comes loose without walking round her */ if (k.id === 'omrond') this.shape.finish(); if (k.id === 'rondom') this.cutting.tidy(); if (k.id === 'vegen') { this.hair.sweep(null, 9); s.floor = 0; }
    if (k.id === 'smeren' && this.allOver()) { if (s.dye.multi) { const b = s.bowl, bl = C.bleachLevel(b); this.hair.fillBare(C.pigment(b) > 0 ? C.mix(b, false) : null, bl, bl > .05 ? .4 : .7); } else this.fillPaint(); }
    if (k.id === 'ontwar') this.guest.on('tanglesGone'); if (k.id === 'fohn' && !this.who.curls) s.tangles.forEach(t => { t.v = 0; }); if (k.id === 'kleurspoel') this.colourResult();
    this.sfx('ui_done', .5); this.ui.taskDone(k);
  }

  // Hair that stands out by itself lies flatter after water and a towel; the afro comb brings it back up. f: how flat, at least.
  pressed(f) { if (this.who.shape && !this.s.twists.length) { this.hair.settle(f); this.s.flat0 = null; this.refitAt = this.t + 1; } }
  // picked out all round? Measured at the ends of the hair, not counted in strokes.
// How full it is, side by side. A side that has been combed out twice is done, also when it cannot get fuller: the view goes on to the next one.
  feelLift(at) {
    const s = this.s, f = this.hair.flatness(), QT = Math.PI / 4; if (f.mean > (s.flat0 || .004)) { s.flat0 = f.mean; s.lifts = null; } s.flat0 ||= .004; const n = s.lifts ||= Array(8).fill(0);
    if (at) { const q = Math.round((Math.atan2(at.x - this.headC.x, at.z - this.headC.z) - (s.chair || 0)) / QT); n[(q % 8 + 8) % 8]++; n[((q + 1) % 8 + 8) % 8] += .5; n[((q - 1) % 8 + 8) % 8] += .5; }
    const flat = v => v > .012 && v > s.flat0 * .45, all = f.sides && s.flat0 > .012 && n.some(v => v >= 1) ? f.sides.reduce((a, v, q) => a + (flat(v) ? Math.min(1, n[q] / 2) : 1), 0) / 8 : 0;
    s.prog.uitkam = Math.max(s.prog.uitkam || 0, Math.min(1, (1 - f.mean / s.flat0) / .6), all); s.flatSides = s.prog.uitkam < 1 && f.sides ? f.sides.map((v, q) => [v, q]).filter(x => flat(x[0]) && n[x[1]] < 2).map(x => x[1] * QT + (s.chair || 0)) : null;
    if (s.prog.uitkam < 1 && !s.flatSides?.length && f.worst > .012 && !all) s.flatSides = [f.az];
  }

  // ---- knots ----
  makeKnots() { const s = this.s; if (s.knotsMade) return; s.knotsMade = true; const rows = [[.0, .2], [.5, .3], [-.5, .26], [.95, .22], [-.95, .32], [.2, .42]].slice(0, this.today.knots ?? this.who.knots ?? 6); const ends = this.hair.endsY(this.headC), span = Math.max(.08, this.headC.y + .02 - ends); s.tangles = rows.map(([a, f], i) => ({ i, a: Math.PI + a, y: ends + span * f, v: 1, p: null })); }
  placeKnots() { const s = this.s; if (!s.tangles.length || !COMBS.includes(this.tool)) return; const k = s.tangles[this.kI = ((this.kI || 0) + 1) % s.tangles.length]; if (k.v <= 0) return; const rc = this.kRay ||= new THREE.Raycaster(), d = V(Math.sin(k.a), 0, Math.cos(k.a)), h = (rc.set(this.headC.clone().setY(k.y).addScaledVector(d, .6), d.clone().negate()), this.hair.pick(rc)); if (h && h.point.clone().sub(this.headC).setY(0).dot(d) > 0) { k.p = h.point.toArray(); k.miss = 0; } else if ((k.miss = (k.miss || 0) + 1) > 3) k.v = 0; }
  // A comb that meets a knot is caught in it and stays there, however far the hand goes on. Holding or pulling gently makes the knot give way (half a second to a second); then it lets go all at once and the comb runs on.
  // From the ends up it does not hurt. Started high above the knot, or in a rush, it pulls: she feels that, and it takes longer. Whoever tears on slips out, and the knot stays.
  brushKnots(c) {
    const s = this.s, st = this.stroke; if (this.caught || !st) return; for (const k of s.tangles) {
      if (k.v <= 0 || !k.p || st.past?.has(k)) continue; const p = V().fromArray(k.p); if (p.distanceTo(c.point) > .036) continue; const curls = this.who.curls, hurts = (c.start.y - k.y > .09 || (curls && s.wet < .3) || c.speed > 1.1) && k.v > .35, slip = !curls ? 1 : s.cond > .05 || s.condRinse ? 1.2 : .6;
      this.caught = { k, p, hurts, need: (hurts ? 1.15 : .6) / slip, t: 0, at: 0, was: c.prev.clone() }; this.quiet(); if (hurts) this.pullsHer(k, p); else this.sfx('comb_tangle', .28, p); return;
    }
  }
  pullsHer(k, p) { if ((k.hurt || 0) >= this.t) return; k.hurt = this.t + 1; this.s.care.pain++; this.guest.on('tangle'); this.client.react('tangle', .8); this.sfx('comb_tangle', .8, p); }
  // where the comb is while it is caught: at the knot, straining a little towards the hand
  caughtAt(to) { const K = this.caught, d = to.clone().sub(K.p), l = d.length(), give = .004 + .011 * (1 - K.k.v); return K.p.clone().addScaledVector(d, l > 1e-4 ? Math.min(l, give) / l : 0); }
  holdKnot(c) {
    const K = this.caught, k = K.k, s = this.s, st = this.stroke, far = c.world.distanceTo(K.p); K.t += c.dt; st.n++; st.ring = null;
    if (far > .17) { this.pullsHer(k, K.p); (st.past ||= new Set()).add(k); this.caught = null; st.prev.copy(c.world); return; }
    k.v -= c.dt / K.need; K.at += c.dt; const to = this.caughtAt(c.world), dir = to.clone().sub(K.p); if (dir.lengthSq() < 1e-8) dir.set(0, -1, 0); dir.normalize();
    if (K.at > .07) { K.at = 0; this.hair.comb(to, dir, .032, .28, K.was); K.was.copy(to); tick('soft'); } if (k.v > 0) return;
    // it lets go: the comb runs on to the hand, through hair that falls open behind it
    k.v = 0; this.caught = null; this.freed = { k, t: this.t }; tick('pop'); this.sfx('comb_smooth', .9, K.p); if (!K.hurts) { s.care.gentle++; this.guest.on('tangleOk'); } const end = far > .02 ? c.world : K.p.clone().add(V(0, -.06, 0)); let was = K.p.clone(); for (let i = 1; i <= 4; i++) { const q = K.p.clone().lerp(end, i / 4); this.hair.comb(q, dir.copy(q).sub(was).normalize(), .045, .7, was); was = q; } st.prev.copy(c.world); this.ui.refreshSteps(); this.saveSoon();
  }
  // Untangling was skipped: warm air and the round brush take the knots out as well, a little slower and without hurting.
  easeKnots(c) {
    const s = this.s; if (this.who.curls || !s.tangles.some(k => k.v > 0)) return; const a = Math.atan2(c.point.x - this.headC.x, c.point.z - this.headC.z);
    for (const k of s.tangles) if (k.v > 0 && Math.abs(c.point.y - k.y) < .2 && Math.cos(a - k.a) > .7) k.v = Math.max(0, k.v - 2.4 * c.since); this.hair.comb(c.point, V(0, -1, 0), .05, .2, c.prev);
  }
  uncomb() { this.snap(); this.hair.uncomb(this.headC); if (this.s.n.fringe) this.hair.fringeForward(); this.sfx('comb_smooth'); }

  // ---- clips and parting ----
  clipAt(hit) {
    const s = this.s, C0 = this.props; const near = s.clips.find(c => hit && (c.section === hit.section || (c.p && this.clipPos(c).distanceTo(hit.point) < .045))); this.snap();
    if (near) return this.openClip(near, true);
    const id = this.hair.section(hit.zone); if (id == null) { this.dropSnap(); return; } this.hair.lift(id, 70); this.sfx('comb_smooth'); s.clips.push({ section: id, zone: hit.zone, p: null });
    this.later(.45, () => { const e = this.s.clips.find(c => c.section === id); if (!e) return; const r = this.hair.clipIt(id), p = r?.position || hit.point; e.p = this.hair.toHead(p.clone()).toArray(); if (!this.hair.ownClips) C0.clip(id, p, r?.normal || V(0, 0, 1)); this.sfx('clip_close', .8, p); this.ui.beat?.(this.clipPos(e)); this.guest.on('clip'); });
  }
  clipPos(c) { return this.hair.toWorld(V().fromArray(c.p)); }
  clipSides() { return this.s.clips.filter(c => c.p).map(c => { const p = this.clipPos(c); return Math.atan2(p.x - this.headC.x, p.z - this.headC.z); }); }
  openClip(c, snapped) { const s = this.s; if (!snapped) this.snap(); this.cutting.bareLayer([c]); this.hair.unclip(c.section); this.props.remove(i => i.kind === 'clip' && i.id === c.section); s.clips = s.clips.filter(q => q !== c); this.sfx('clip_open'); this.sfx('comb_smooth', .4); this.refitAt = this.t + 1.4; this.cutting.loose(); this.ui.refreshSteps(); }
  // turn to the nearest clip and leave room above her head, so that the one she has to click is in sight, and the ends of that hair too
  showClip() { const p = this.camera.position, h = this.headC, me = Math.atan2(p.x - h.x, p.z - h.z), to = this.clipSides(); if (!to.length) return; const a = this.cutting.turnTo(to); WHOLE.klem[0] = me + (Math.abs(a) > .6 ? a - Math.sign(a) * .45 : 0) - (this.s.chair || 0); this.view('klem', 1); }
  releaseClips(say) { const s = this.s; if (!s.clips.length) { if (say) this.nudge('clipFull'); return; } this.snap(); this.cutting.bareLayer(s.clips); s.clips.forEach(c => this.hair.unclip(c.section)); this.props.remove(i => i.kind === 'clip'); s.clips = []; this.sfx('clip_open'); this.refitAt = this.t + 1.4; this.cutting.loose(); this.ui.refreshSteps(); }
  // The parting comb: the line grows on her hair under the comb, and her hair falls to both sides of it when you let go.
  partMove(c) { const l = this.stroke.line ||= []; if (c.on && c.world.y > this.headC.y + .045 && (!l.length || c.world.distanceTo(l.at(-1)) > .008)) { l.push(c.world.clone()); if (l.length > 1) this.props.outline(l); } }
  partEnd(st, c) {
    const H = this.hair, m = H.toHead(this.headC.clone()).x, l = (st.line || []).map(p => H.toHead(p.clone())); for (let n = 0; n < 5; n++) { const q = l.map(p => p.clone()); for (let i = 1; i < l.length - 1; i++) l[i].copy(q[i]).multiplyScalar(2).add(q[i - 1]).add(q[i + 1]).multiplyScalar(.25); } const a = l[0], b = l.at(-1);   // measured on her head, also when the chair is turned
    if (l.length < 3 || a.distanceTo(b) < .03) { const p = st.start.clone(); if (c) p.lerp(c.world, .5); const x = H.toHead(p).x - m; return this.setPart(Math.abs(x) < .02 ? 'midden' : x > 0 ? 'links' : 'rechts'); }   // down the side of her head no parting can lie: then she gets the usual one on that side
    if (Math.abs(a.z - b.z) > .02 ? a.z < b.z : false) l.reverse(); const x = l.reduce((s, p) => s + p.x - m, 0) / l.length, f = H.hairline(l[0].x), e = l.at(-1); if (f && f.distanceTo(l[0]) < .04) l.unshift(f); if (e.z > -.02) { const q = H.crown(e.x); if (q && q.z < e.z - .01) l.push(q); }   // it runs from the hairline on to the crown
    if (Math.abs(x) < .014) l.forEach(p => { p.x -= x; });   // aimed at the middle and a little beside it: her hair falls in two equal halves
    this.setPart(Math.abs(x) < .02 ? 'midden' : x > 0 ? 'links' : 'rechts', l);
  }
  setPart(k, line) { this.s.part = k; this.s.set.puntkam.kant = k; const x = { links: .032, midden: 0, rechts: -.032 }[k] * (this.hair.short() ? 1.5 : 1); line ? this.hair.partLine(line.map(p => this.hair.toWorld(p.clone()))) : this.hair.partAt(x, x * .8); if (this.task?.id === 'scheiding') this.s.partOk = false; this.s.prog.scheiding = 1; this.s.prog.stijl = Math.min(1, (this.s.prog.stijl || 0) + .3); this.sfx('comb_smooth'); this.guest.on('part'); this.ui.refreshPanel(); this.ui.refreshSteps(); }

  // ---- colour ----
  bowlAdd(n) { const b = this.s.bowl; if (C.parts(b) >= C.MAX_PARTS) return false; this.snap(); b.parts[n] = (b.parts[n] || 0) + 1; b.stirred = C.parts(b) === 1 ? 1 : Math.min(b.stirred, .25); this.sfx('bowl', .6); this.ui.bowl?.refresh(); this.ui.refreshSteps(); if (C.parts(b) === 1 || n === 'blondeer') this.later(1.2, () => this.guest.on(b.parts.blondeer ? 'mixBleach' : C.BOLD.has(C.shadeName(C.mix(b) || [1, 1, 1])) ? 'mixBold' : 'mixNatural')); return true; }
  bowlEmpty() { this.snap(); this.s.bowl = { parts: {}, stirred: 0 }; this.sfx('bowl', .4); this.ui.bowl?.refresh(); }
  // the cream in the bowl she can see takes the shade that is being mixed
  tintBowl() {
    const b = this.s.bowl, n = C.parts(b), key = JSON.stringify(b); if (this.bowlKey === key && this.cream?.parent) return; const o = this.L.scene?.getObjectByName?.('colour_bowl_cream'); if (!o) return; this.cream = o; this.bowlKey = key; o.visible = n > 0; if (!n) return; const lin = v => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    const m = C.mix(b).map((v, i) => v * (.55 + .45 * b.stirred) + [.93, .89, .83][i] * .45 * (1 - b.stirred)); if (!this.L.tools?.setCream?.(m.map(lin))) o.traverse(k => { if (!k.isMesh) return; if (!k.userData.own) { k.material = k.material.clone(); k.material.map = null; k.material.needsUpdate = true; k.userData.own = true; } k.material.color.setRGB(m[0], m[1], m[2], THREE.SRGBColorSpace); }); o.traverse(k => { if (k.isMesh) k.material.roughness = .34; }); o.scale.y = .8 + Math.min(1, n / C.MAX_PARTS) * .5;
  }
  stirBowl(d) { const b = this.s.bowl; if (!C.parts(b)) return; const w = b.stirred; b.stirred = Math.min(1, b.stirred + d); if (w < 1 && b.stirred >= 1) { this.sfx('bowl', .5); this.ui.refreshSteps(); } }
  wait() {
    const s = this.s; if (!s.dye.on) return this.nudge('noDye'); if (this.waiting) return; const min = s.set.wekker.minuten; this.snap(); s.prog.smeren = 1;   // whoever sets the timer is happy with the paint
     this.guest.on(min > 35 ? 'waitLong' : 'waitStart', true); this.waiting = { min, done: 0, dur: this.prefs.calm ? 2.6 : 5, slice: 0 }; this.sfx('ui_tap'); this.ui.waiting(this.waiting);
  }
  tickWait(dt) { const w = this.waiting; if (!w) return; const step = Math.min(w.min - w.done, w.min * dt / w.dur); w.done += step; if (w.done >= w.slice - .001 && w.slice < w.min) { const part = w.min / 10; w.slice += part; this.hair.develop(part / 40, w.dur / 10 * .85); } this.ui.waiting(w); if (w.done >= w.min - .001) this.endWait(); }
  endWait() { const w = this.waiting; if (!w) return; this.waiting = null; this.ui.waiting(null); if (w.done > .5) { this.s.dye.minutes += w.done; this.s.dye.waited = true; this.sfx('ui_done'); } }
  rinseDye() { const f = this.props; if (f.items.some(i => i.kind === 'foil') && Math.random() < .25) { const o = f.items.find(i => i.kind === 'foil'); f.remove(i => i === o); this.sfx('foil', .4); } }
  colourResult(quiet) { const s = this.s; this.hair.all('rinse'); this.props.remove(i => i.kind === 'foil'); s.dye.on = false; s.dye.rinsing = false; s.colour.called = s.dye.multi ? null : s.dye.called || null; s.dye.mix = null; s.dye.multi = false; s.wet = 1; if (!s.dye.minutes) return; s.colour.rinsed = true; s.dye.minutes = 0; s.colour.patchy = this.allOver() && s.dye.cover != null && (s.dye.cover < .7 || s.dye.low < .35); s.colour.tone = (!this.allOver() || s.colour.patchy) && (this.hair.tone(this.m0?.colour) || s.dye.tone) || null; const m = this.hair.measure(), sh = C.shadeName(s.colour.tone || m.colour, s.colour.called), w = s.wish; if (quiet) return; if (s.colour.patchy) return void this.guest.on('colourPatchy', true); this.guest.on(w === 'kleur' ? (C.WARM.has(sh) ? 'colourOk' : 'colourOdd') : C.BOLD.has(sh) ? 'colourSurprise' : 'colourOk', true); }

  // ---- the chair, the reveal, the photo, the floor ----
  chairDrag(dx) { this.chairMoved = (this.chairMoved || 0) + Math.abs(dx); this.s.chair += dx; this.safeLook('turnChair', this.s.chair, .25); if (Math.abs(dx) > .02) this.guest.on('spin'); }
  chairEnd() { const far = this.chairMoved > .9; this.chairMoved = 0; const to = Math.round(this.s.chair / (Math.PI * 2)) * Math.PI * 2; this.sfx('chair_turn', .7); this.s.chair = to; this.safeLook('turnChair', to, 1.2); if (far && !this.revealing) this.later(1.25, () => this.reveal()); }
  reveal() {
    if (this.revealing) return; this.revealing = true; this.cutting.trim(); if (!this.s.cape) this.hair.shakeOff(); this.setTool(null); this.view('mirror', 1.6); this.client.lookAt('mirror'); const v = this.verdict = this.guest.verdict(); this.client.react('reveal', { delighted: 1, happy: .85, neutral: .5, nervous: .2 }[v.mood] ?? .7); this.sfx('breath', .6); this.ui.quietMode(true);
    this.later(1.5, () => { if (v.mood === 'delighted' || v.mood === 'happy') this.later(.9, () => this.sfx('laugh', .8)); const m = v.mood; this.guest.script([[t('final.open.' + m), m === 'nervous' ? 'surprised' : m, 1], ...v.lines.map(x => [x, m === 'nervous' ? 'nervous' : m, .8]), [t('final.end.' + m), m === 'nervous' ? 'neutral' : 'happy', .9]], () => { this.revealing = false; this.s.revealed = true; this.view('reveal', 1.4); this.client.lookAt('player'); this.ui.quietMode(false); this.ui.refreshSteps(); this.guest.setBase(m === 'nervous' ? 'neutral' : 'happy', .6); }); });
  }
  // The 'before' photo waits until she has finished speaking, but is always there before anything happens to her hair.
  takeBefore() { if (!this.beforeAt) return; this.beforeAt = 0; this.before = this.snapPhoto(); }
  snapPhoto() { const rig = this.L._?.rig, az = this.who.photo, now = az != null && rig?.s; try { if (now) rig.s = { ...now, az: az * Math.PI / 180 + (this.s.chair || 0), el: .05, dist: 1.1, fov: 30, ax: 0, ay: 0, look: V(0, -.05, 0) }; const p = this.L.photo?.({ width: 720, height: 960, ...(now ? {} : { stop: 'reveal' }) }); return p || null; } catch (e) { this.warn('look.photo', e); return null; } finally { if (now) rig.s = now; } }
  // first she looks into the camera and smiles, then the picture is taken
  photo() {
    if (this.posing > this.t) return; this.posing = this.t + 1; const s = this.s; this.setTool(null); this.view('reveal', .7); this.client.lookAt('player'); this.guest.mood('happy', .9, 4); this.later(.45, () => this.client.lookAt('player')); this.later(1, () => { if (s === this.s) this.shoot(); });
  }
  async shoot() {
    this.sfx('camera'); this.ui.flash(); this.setTool(null); this.L.tools?.hide?.(); this.props.hideLines(); const v = this.guest.verdict(), after = this.snapPhoto(); this.s.photoTaken = true; this.last = after; this.saveSoon(0); const bits = [], n = this.s.n, only = n.layers || n.fringe ? [n.layers && t('end.did.layers'), n.fringe && t('end.did.fringe')].filter(Boolean) : null; if (this.shorter(v)) bits.push(t('photo.cut', { x: num(v.off, v.off < 10 ? 1 : 0) })); else if (only) bits.push(...only); else bits.push(t('photo.nocut')); if (v.changed) bits.push(v.part ? t('photo.part', { shade: v.shade }) : v.shade);
    this.ui.photo(await this.before, await after, t('photo.line', { what: bits.join(t('photo.and')) })); this.ui.refreshSteps(); this.saveSoon(0);
  }
  // the glass of the hand mirror gets a real reflection the first time it is picked up
  mirror() { if (this.glass !== undefined) return this.glass; const o = this.L.scene?.getObjectByName?.('hand_mirror_glass'); if (!o) return null; try { this.glass = new HandMirror(this.L.renderer, o, { size: { laag: 384, middel: 512 }[this.prefs.quality] || 768, wall: this.L._?.mirror?.mesh }); } catch (e) { this.warn('hand mirror', e); this.glass = null; } return this.glass; }
  viewFloor(on) {
    if (!on) { if (this.onFloor) { this.onFloor = false; this.view(this.stop || 'back', .8); } return; }
    this.onFloor = true; const F = this.hair.floorHair(), p = this.s.prog.vegen || 0; if (!p || !this.floorN) this.floorN = F?.n || 0; if (this.aimFloor(F)) return;
    this.safeLook('setCameraStop', 'reveal', .8); this.safeLook('focusOn', V(0, .12, .1));
  }
  // stand on the side where most of the hair lies, and look down at it
  aimFloor(F) { const rig = this.L._?.rig, sec = this.prefs.calm ? .35 : .9; if (!F?.n || !rig?.go) return false; try { rig.setStop('back', sec); rig.go({ ...rig.goal, az: Math.atan2(F.x, F.z) + .3, el: .72, fov: 38, ax: 0, ay: 0, dist: 1.5, look: V(F.x * 1.1, -1.2, F.z * 1.1) }, sec); return true; } catch (e) { this.warn('camera', e); return false; } }
  // a stroke with the broom is done: when most of what is left lies out of sight, the bar gets a button to walk round to it (offer)
  swept() {
    if (this.task?.id !== 'vegen' && !this.free) return; const l = this.hair.lying(), q = V(); this.elders = false; if (!l?.length) return;
    const seen = l.filter(p => { q.set(p.x, 0, p.z).project(this.camera); return q.z < 1 && Math.abs(q.x) < .8 && Math.abs(q.y) < .7; }).length; this.elders = seen < l.length * .4;
  }
  // "2 cm korter" is only said when her outline was really cut: layers leave it as it is and are named by themselves
  shorter(v) { return v.off > (this.s.n.layers && !this.s.lineCuts && !this.s.n.clip && v.off < 4 ? 99 : .6); }
  // what was done today, in words, for the card at the end
  summary() {
    const v = this.verdict || this.guest.verdict(), s = this.s, n = s.n, w = k => t('end.did.' + k), list = l => (l.length > 1 ? l.slice(0, -1).join(', ') + t('photo.and') + l[l.length - 1] : l[0]), cut = [], style = []; if (this.shorter(v)) cut.push(t('photo.cut', { x: num(v.off, v.off < 10 ? 1 : 0) }));
    if (n.layers) cut.push(w('layers')); if (n.fringe) cut.push(w('fringe')); if (s.shapeCuts) cut.push(w(this.shape.word())); if (n.point || n.thin) cut.push(w('soft')); if (n.clip) cut.push(w('clip')); if (n.cuts && !cut.length) cut.push(w('some')); if (n.untwist || s.twists.length) style.push(w('twist')); const Z = this.hair.styled(), curly = Z ? Z.curl > .085 : n.curl > 1; if (curly) style.push(w('curl')); if (n.straight > 1 && (this.who.curls ? !Z || Z.straight > .12 : !curly)) style.push(w('straight')); if ((n.tease > 1 || n.brush > 4) && (!Z || Z.full > (this.m0?.full ?? 1) + .04)) style.push(w('volume')); const K = n.wax || n.clip || (n.cuts && this.who.shape?.short) ? called(this) : null; if (K) style.unshift(w('stijl_' + K)); else if (n.wax) style.push(w('wax')); if (n.oil) style.push(w('oil')); if (n.spray) style.push(w('spray'));
    const said = v.lines?.[0]; return [['cut', list(cut)], ['colour', v.changed ? (v.part ? t('photo.part', { shade: v.shade }) : v.shade) : null], ['style', list(style.slice(0, 3))], ['said', said && `\u201c${said}\u201d`]].filter(r => r[1]);
  }
  // for the salon: how it turned out, and her photos. The hair stays on her head and in the save until she leaves.
  report() {
    if (this.settlePaint(true)) { this.hair.all('dry'); this.s.wet = 0; this.verdict = null; this.store(true); }
    const v = this.verdict || this.guest.verdict(), good = { delighted: 1, happy: .85, neutral: .6, nervous: .3 }[v.mood] ?? .7; return { mood: v.mood, lines: v.lines, before: this.before, photo: () => (this.last = this.snapPhoto()), rows: this.summary().filter(r => r[0] !== 'said').map(([key, text]) => ({ key, good, text: text[0].toUpperCase() + text.slice(1), ...this.words(key, v) })).concat(this.s.n.wash ? [{ key: 'care', good: 1, text: t('end.done.washed'), did: t('end.done.care') }] : [], this.small()) };
  }
  /** When nothing else was done with it: combed out, or dried. Else nothing, and then the card says that it was left as it is. */
  small() { const s = this.s, l = [], add = (key, k) => l.push({ key, good: 1, text: t('end.done.' + k)[0].toUpperCase() + t('end.done.' + k).slice(1), did: t('end.done.' + k) }); if (this.summary().some(r => r[0] !== 'said') || s.n.wash) return l; if (s.knotsMade && s.tangles.some(k => k.v <= .35)) add('comb', 'combed'); if ((s.prog.fohn || 0) > .3 || (s.prog.borstel || 0) > .3) add('dry', 'dried'); return l; }
  // the kind line at the end of the visit (BEAUTY.md, 12): what was done and what may still be added
  words(key, v) {
    const s = this.s, n = s.n, w = (k, o) => t('end.done.' + k, o), more = k => t('end.more.' + k), short = this.shorter(v), y = this.headC.y - this.cutting.ends(), near = (a, b) => !this.who.curls && short && y > a && y < b;
    if (key === 'cut') return { did: s.shapeCuts ? w(this.shape.word()) : near(.165, .225) ? w('shoulder') : near(.09, .14) ? w('chin') : n.layers ? w('layers') : n.fringe ? w('fringe') : short ? w('cut', { x: num(v.off, v.off < 10 ? 1 : 0) }) : n.point || n.thin ? w('soft') : n.clip ? w('clip') : w('some'), left: s.rest > .12 && !n.layers ? more('even') : n.point ? undefined : more('soft') };
    if (key === 'colour') return { did: w(v.part ? 'part' : 'colour', { shade: v.shade }), left: v.part ? more('part') : undefined };
    const Z = this.hair.styled(), curly = Z ? Z.curl > .085 : n.curl > 1;
    const K = n.wax || n.clip ? called(this) : null; if (K) return { did: w('stijl_' + K), left: undefined };
    return { did: s.twists.length ? w('twist') : n.untwist ? w('untwist') : curly ? w('curl') : n.straight > 1 ? w('straight') : n.tease > 1 || n.brush > 4 ? w('volume') : n.oil ? w('oil') : w('spray'), left: !n.oil ? more('oil') : !n.spray && !this.guide?.nee('haarlak') ? more('spray') : undefined };
  }
  /** The player stops before the last step. What may not stay in (soap, cream, paint, clips, half a head of twists) comes out by the way into the last step, and nobody goes out dripping: a towel, not a blow-dry. Then she is finished. */
  wrap() { this.paused = false; this.endStroke(true); if (this.free || this.at !== 'afronden') this.enter('afronden'); if (this.s.wet > .55) { this.hair.all('towel'); this.s.wet = .55; } this.finish(); }
  finish() {
    if (this.salon) { this.setTool(null); if (this.settlePaint(true)) { this.hair.all('dry'); this.s.wet = 0; } this.verdict = null; this.s.ready = true; this.store(true); this.onDone?.(); return; }
    this.ended = this.s.done = true; keep.clearHair(this.who.id); if (!this.last) this.last = this.snapPhoto(); const m = this.verdict?.mood; this.onFinish?.(); this.setTool(null); this.view('reveal', .9); this.client.lookAt('player'); { const b = m === 'nervous' ? ['neutral', .6] : ['happy', m === 'delighted' ? .9 : .75]; this.guest.setBase(...b); this.client.setMood(...b); } this.sfx('ui_done'); this.ui.end(m === 'happy' || m === 'delighted', this.last, this.summary()); }

  // ---- undo: hair and state together, before every action ----
  snap(at = this.at) { this.saveSoon(); const h = this.hair.snapshot(); this.undos.push({ h, s: structuredClone(this.s), props: this.props.save(), at, soort: this.tool === 'schaar' ? this.s.set.schaar.soort : null, tool: at === this.at ? this.tool : null }); if (this.undos.length > UNDO_MAX) this.undos.shift(); this.ui.undoCount(this.undos.length); }
  dropSnap() { this.undos.pop(); this.ui.undoCount(this.undos.length); }
  undo() {
    if (this.stroke || this.waiting || this.revealing) return; const u = this.undos.pop(); if (!u) return this.nudge('noUndo'); const keep = { set: this.s.set, wish: this.s.wish, talked: this.s.talked, done: this.s.done }, cape = this.s.cape; this.cutting.drop(); this.fx('clear'); this.hair.restore(u.h); this.s = { ...u.s, ...keep }; this.props.load(u.props); if (this.s.cape !== cape) this.client.cape(this.s.cape); this.s.ends = null; this.cutting.sync(); this.shape.sync(); this.twists.auto = this.shape.rest = null; if (u.s.part) this.s.set.puntkam.kant = u.s.part;
    this.sfx('ui_tap'); this.ui.undoCount(this.undos.length); this.ui.nudge(t('nudge.undone')); this.ui.bowl?.refresh(); this.ui.refreshSteps(); this.ui.refreshPanel(); this.saveSoon();
    // What is taken back belongs to the step where it was done: go back there, with the tasks as they were then and the same tool in hand. Knots are made at the start of their step, a state from before that has none.
    const back = !this.free && u.at !== this.at && this.steps.some(x => x.id === u.at); this.soapAt = 0;
    if (back) { this.enter(u.at, true); if (u.tool && u.tool !== this.tool && this.step.tools.includes(u.tool)) { this.quietPick = true; this.setTool(u.tool); this.quietPick = false; } this.ui.nudge(t('nudge.undoneStep', { step: t('steps.' + u.at) })); } else if (this.step?.knots) this.makeKnots();
    // the player keeps the view and the scissors' setting. Only a way of cutting that the game picked by itself after this stroke goes back with the stroke
    this.lastTask = this.free ? null : this.task || null; this.due = this.past = null; this.ui.showTask(this); if (this.tool === 'schaar' && u.soort && this.autoSoort && this.s.set.schaar.soort === this.autoSoort && u.soort !== this.autoSoort) { this.hold(); this.setting('soort', u.soort); } this.autoSoort = null; if (this.undos.length % 4 === 0) this.guest.on('undo');
  }

  // ---- strokes, fed by input.js ----
  startStroke(c) {
    const d = TOOLS[this.tool]; if (!d || d.panel || d.gesture === 'none') return false; this.takeBefore(); const k = strokeOf(d, this.s.set[this.tool]), own = this.owner(k); this.prefs.seen[this.tool] = 1; savePrefs(this.prefs); this.ui.hint(null); if (this.past && this.past.tool === this.tool && this.past.id === this.task?.id) { const o = this.due?.id === this.task.id && this.task.tool === this.tool && this.offer(); if (o || this.task.tool !== this.tool) this.nudge('clickNext', { x: o ? o.text : t('tools.' + this.task.tool) }); this.past = null; }
    const st = this.stroke = { d, k, own, id: this.tool, start: c.world.clone(), prev: c.world.clone(), acc: 0, tick: 0, held: 0, still: 0, n: 0, snapped: false, prog: JSON.stringify(this.s.prog) };
    if (d.once) { st.sx = c.sx; st.sy = c.sy; return true; }
    if (k === 'clip') { this.clipAt(c.hit); this.stroke = null; return false; }
    if (k !== 'chair') { this.snap(); st.snapped = true; } if (k === 'cut') { if (!this.cutting.start(c)) { this.dropSnap(); this.stroke = null; return false; } } if (k === 'point') this.cutting.pointStart(c); if (own && !own.start(c)) { this.dropSnap(); this.stroke = null; return false; } if (k === 'chair') this.sfx('chair_turn', .4);
    if (d.loop) { if (d.on) this.sfx(d.on, .6, c.world); this.loop(d.loop, true, this.soundAt(d, c)); } if (d.apply && !own) this.applyAt(c, st); return true;
  }
  // tools with a drag of their own (shape.js)
  owner(k) { return { shape: this.shape, curl: this.curls, twist: this.twists }[k] || null; }
  ctx(c, st) { const key = this.tool, p = c.world; const dir = p.clone().sub(st.prev); const dist = dir.length(); if (dist > 1e-4) dir.divideScalar(dist); else dir.set(0, -1, 0); const out = p.clone().sub(this.headC).setY(0).normalize(); return { g: this, s: this.s, st: this.s.set[key], hair: this.hair, point: p, hit: c.hit, count: st.count || 0, prev: st.prev.clone(), dir, dist, since: Math.min(.12, st.since || .03), speed: dist / Math.max(.001, st.since || .016), start: st.start, view: c.view, right: c.right, outward: out.lengthSq() ? out : c.fwd.clone().negate(), dt: c.dt, held: st.held, still: st.still, fresh: this.freshness(st.id + (this.step.id || ''), p) }; }
  applyAt(c, st) { const x = this.ctx(c, st), r = st.d.apply(x); st.n += r > 0 ? r : 0; st.count = (st.count || 0) + 1; if (st.d.sound && (st.snd = (st.snd || 0) + 1) % (st.d.tick ? 2 : 3) === 1) this.sfx(st.d.sound, .55, c.world); if (st.since > .002) st.prev.copy(c.world); st.since = 0; return r; }
  moveStroke(c) {
    const st = this.stroke; if (!st) return; const d = st.d; st.held += c.dt; st.since = (st.since || 0) + c.dt; st.still = c.moved < .002 ? st.still + c.dt : 0;
    if (d.once) { if (Math.hypot(c.sx - st.sx, c.sy - st.sy) > 60) this.endStroke(false, c); return; }
    if (st.own) { if (d.loop) this.loop(d.loop, true, this.soundAt(d, c), .6); return st.own.move(c); } if (d.stroke === 'cut') return this.cutting.move(c); if (d.stroke === 'point') return this.cutting.pointMove(c); if (d.stroke === 'chair') { this.chairDrag(c.dx * .0065); return; } if (d.stroke === 'part') return this.partMove(c);
    if (this.caught) return this.holdKnot(c);
    if (d.loop) this.loop(d.loop, true, this.soundAt(d, c), clamp(.45 + c.speed * .5, .4, 1)); this.flowTick(d, c);
    if (d.every) { const l = c.world.distanceTo(st.prev); if (l >= everyOf(d, this.s.set[st.id]) && c.on) this.applyAt(c, st); } else if (d.tick) { st.tick += c.dt; if (st.tick >= d.tick && c.on) { st.tick = 0; this.applyAt(c, st); } }
  }
  // small soft ticks while the work goes on, closer together when the hand goes faster
  flowTick(d, c) { const k = this.loops.has('clippers_hair') ? 'clippers_hair' : d.loop || d.sound, e = FLOW[k]; if (!e || (c.moved < .0008 && k !== 'clippers_hair')) return; const st = this.stroke; if ((st.flow = (st.flow || 0) + c.dt * (.6 + Math.min(1.4, c.speed * 2))) > e) { st.flow = 0; tick('soft'); } }
  endStroke(cancel, c) {
    const st = this.stroke; if (!st) return; if (!cancel && st.d.stroke === 'cut' && this.cutting.busy()) return;   // a lifted lock is cut to the end first, see cutting.js
    this.stroke = this.caught = null; this.spotFull = !!this.coverKey && st.ring >= 1; const d = st.d; this.saveSoon(); if (d.stroke === 'cut') this.later(2, () => this.saveSoon(0)); if (MOVES.has(st.id)) this.cutting.settle(); if (d.off && this.loops.has(d.loop)) this.sfx(d.off, .5); this.quiet(); if (st.id === 'bezem') this.later(.25, () => this.onFloor && !this.stroke && this.swept()); let n = st.n; if (d.once) { if (!cancel && c) d.apply(this.ctx(c, st)); return; }
    if (st.own) n = st.own.end(cancel ? null : c); if (d.stroke === 'cut') n = this.cutting.end(cancel ? null : c); if (d.stroke === 'point') n = this.cutting.pointEnd(); if (d.stroke === 'chair') return this.chairEnd();
    if (d.stroke === 'part') { this.props.outline(null); if (!cancel) { this.partEnd(st, c); n = 1; } }
    if (this.coverKey === 'shampoo') this.feelSides(true); if (['kwast', 'folie', 'balayage'].includes(st.id)) this.painted(); if (st.id === 'afrokam' && this.who.shape) this.feelLift(cancel ? null : c?.point || this.camera.position);
    if (!n && st.snapped && st.prog === JSON.stringify(this.s.prog)) this.dropSnap(); this.s.ends = null; if (d.group === 'kammen' || st.id === 'afrokam') this.refitAt = this.t + 1.2; this.ui.refreshSteps();
  }

  // ---- every frame ----
  update(dt) {
    this.t += dt; if (this.timers) { const due = this.timers.filter(x => x[0] <= this.t); if (due.length) { this.timers = this.timers.filter(x => x[0] > this.t); due.forEach(x => x[1]()); } }
    this.guest.update(dt); this.tickWait(dt); this.cutting.update(dt); this.twists.update(dt); this.shape.update(); if (this.stroke?.id === 'afrokam' && this.who.shape && this.t > (this.liftAt || 0)) { this.liftAt = this.t + .4; this.feelLift(); } this.action = Math.max(0, this.action - dt * 7); if ((this.kT = (this.kT || 0) + dt) > .12) { this.kT = 0; this.placeKnots(); }
    if (this.t > (this.feelAt || 0)) this.feelHair(); if (this.tool === 'kom') this.tintBowl();
    if (this.beforeAt && this.t > this.beforeAt && this.guest.quiet(.5)) this.takeBefore();
    if (this.t > (this.refitAt || 0) && !this.stroke && this.s.guide != null && !this.s.n.cuts && (this.tool === 'schaar' || this.step.id === 'knippen')) { this.refitAt = this.t + .5; this.cutting.refit(); }
    if (this.who.shape && this.refitAt && this.t > this.refitAt && !this.stroke && this.s.shapeK != null) { this.refitAt = 0; this.shape.refit(); }
    { const rig = this.ui.rand && this.stop !== 'back' && this.L._?.rig; if (rig && rig.stop !== 'mirror') rig.aimAz = undefined; }   // phone: the lens stays turned towards the free part of the picture from every side
    this.keepWhole(); this.sight(dt); if (this.dirty && !this.stroke && !this.waiting && this.t > (this.saveAt || 0) && (this.t > (this.saveAt || 0) + 2 || !this.hair.raw?.busy?.())) this.store();   // the hair may still be spreading a cut over the next pictures: a save would force all of it at once, so it waits, but never longer than two seconds
    const k = this.free ? null : this.task, id = k ? k.id : 'end'; if (this.lastTask && this.lastTask.id !== id && this.lastTask.goal(this.s) >= .999) this.taskDone(this.lastTask);
    if (this.lastTask === undefined || (this.lastTask?.id || 'end') !== id) {
      const first = this.lastTask === undefined, was = this.lastTask, took = this.took === id; this.took = null; this.lastTask = k; this.s.cells = {}; this.due = this.past = null;
      // she clicked this step: its view and settings come along. In the middle of a step they wait for her click, on the tool or on the button in the bar
      if (first) { if (k?.cam) this.view(k.cam, 1.1); if (this.tool && k?.tool === this.tool) for (const [a, b] of this.wants(k)) this.setting(a, b); }
      else if (k?.tool && was && !took) { if (k.cam || this.wants(k).length) this.due = k; if (was.tool === this.tool && was.goal(this.s) >= .999) this.past = { tool: this.tool, id }; }
      this.offerAt = 0; this.ui.showTask(this);
    }
    if (!this.stroke && this.t > (this.offerAt || 0)) { this.offerAt = this.t + .3; if (k?.id === 'stijl' && !this.s.styleTurn && styleRest(this.s)) { this.s.styleTurn = 1; this.ui.refreshSteps(); } this.ui.offer(this.offer()); }
  }
  later(sec, f) { (this.timers ||= []).push([this.t + sec, f]); }
}
