// Mouse, trackpad, touch and keys. One rule: with a tool in hand, dragging on the hair works; dragging beside her turns the view.
import * as THREE from 'three';
import { TOOLS, radiusOf } from './tools.js';
import { CLIPS } from './steps.js';
import { HandMirror } from './handmirror.js';
import { Swipe } from '../feel/swipe.js';
import { t } from '../ui/text.js';
import { AANRAAK } from '../tel/telefoon.js';
import { kijkt } from '../tel/vingers.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = new THREE.Vector3(0, 1, 0), DEEP = { comb: .012, pick: .02, neck: .02, round: .008 };   // teeth and bristles may touch her skin
// just beside the hair still counts. A wide tool reaches further, mostly upwards: the last centimetres of loose tips on her cape are too thin to point at
const RUIM = AANRAAK ? 22 : 14, CLOSE = [[RUIM, 0], [-RUIM, 0], [0, -RUIM], [0, RUIM]], WIDE = [...CLOSE, [0, -30], [24, -20], [-24, -20], [0, -46]];
const HOLD = AANRAAK ? 46 : 32;   // pixels round a golden line that belong to it
const OVER = new Set(['vingers', 'kam', 'borstel', 'grovekam', 'puntkam', 'rondeborstel']);   // tools that go on over her crown, see crown()
// Fingers. What a small tool does would be hidden under the finger, so its working point runs this many pixels above it, with a mark (ui.mik). Everything with a wide ring works right where it is touched.
const BOVEN = 44, FIJN = new Set(['puntkam', 'schaar', 'punten', 'effileer', 'tondeuse', 'krultang', 'stijltang']);
// two fingers, and one finger beside her: a picture this small needs a little more turn per pixel than a desk does
const DRAAI = AANRAAK ? 1.4 : 1, KANTEL = AANRAAK ? 1.7 : 1;
export class Input {
  constructor(game, canvas, ui) {
    Object.assign(this, { g: game, canvas, ui }); this.t = { x: -1, y: -1 }; this.p = { x: 0, y: 0 }; this.mode = null; this.rc = new THREE.Raycaster(); this.hit = null; this.world = V(); this.plane = new THREE.Plane(); this.nd = new THREE.Vector2(); this.acc = 0; this.last = { x: 0, y: 0 }; this.tp = V(); this.td = V();
    this.wijk = 0; this.swipe = new Swipe((dx, dy) => this.turn(dx, dy), () => game.lifted()); this.off = new AbortController(); const signal = this.off.signal, on = (e, f, o) => canvas.addEventListener(e, f, { signal, ...o }); on('pointerdown', e => this.down(e)); on('pointermove', e => { this.t.x = e.clientX; this.t.y = e.clientY - this.wijk; this.over = true; }); on('pointerleave', () => { if (!this.mode) this.over = false; }); const up = AANRAAK ? e => this.til(e) : e => this.up(e); on('pointerup', up); on('pointercancel', up); on('lostpointercapture', up); on('contextmenu', e => e.preventDefault());
    on('wheel', e => { if (game.asleep) return; e.preventDefault(); this.wheel(e); }, { passive: false }); let pinch = 1; on('gesturestart', e => { if (game.asleep) return; e.preventDefault(); pinch = 1; }); on('gesturechange', e => { if (game.asleep) return; e.preventDefault(); if (!game.paused && e.scale > 0) game.safeLook('zoom', Math.log(pinch / e.scale)); pinch = e.scale; });   // two fingers on the trackpad: a wheel event in Chrome, an event of its own in Safari
    addEventListener('keydown', e => this.key(e), { signal }); addEventListener('blur', () => this.up(), { signal });
    if (AANRAAK) kijkt({ wil: () => !game.asleep && !game.paused && !ui.o, draai: (dx, dy) => { ui.touched(); this.draai(dx, dy); }, zoom: (d, x, y) => this.knijp(d, x, y), twee: on => { this.kn = null; if (on) this.tweede(); } }, signal);
  }
  // the canvas may go to the next client or to another treatment
  close() { this.off.abort(); }
  tool() { return TOOLS[this.g.tool]; }

  // ---- fingers ----
  // A finger that lets go: a moment later, because it may be a second finger that ended the stroke (tel/vingers.js). After it nothing is left hanging in the picture.
  til(e) { if (!this.mode) { this.over = false; return; } this.straks = e; queueMicrotask(() => { if (this.straks !== e) return; this.straks = null; this.up(e); this.over = false; }); }
  // Two fingers that did not land together: the first one was never meant to work, so what it did in that instant is taken back.
  tweede() {
    const g = this.g, st = g.stroke, e = this.straks; if (!e) return; this.straks = null; const kort = performance.now() - this.sinds < 280 && Math.hypot(this.t.x - this.x0, this.t.y - this.y0) < 16; if (!kort || !st) { this.up(e); this.over = false; return; }
    this.mode = null; this.anchor = null; this.over = false; const n = st.n, d = st.d; g.endStroke(true); if (n && st.snapped && d.group === 'knippen') g.undo();
  }
  // Two fingers. Nearer goes towards the place between them, and further away comes back to the whole of her hair; what was moved aside turns along with her.
  // The two fingers never report at the same moment, so their distance trembles: it is added up first, and only a real pinch counts. Otherwise every turn would creep a little closer.
  knijp(d, x, y) {
    const g = this.g, rig = g.L._?.rig, K = this.kn ||= { som: 0, aan: false }; K.som += d; if (!rig?.goal || rig.stop === 'mirror' || g.onFloor || (!K.aan && Math.abs(K.som) < .09)) return; if (!K.aan) { K.aan = true; K.som = 0; rig.take(); K.van = Math.log(rig.goal.dist); }
    const o = rig.goal, was = o.dist; if (this.thuis?.n !== g.gezien) this.thuis = { n: g.gezien, dist: was, look: o.look.clone() }; g.mine = g.swung = true; g.safeLook('zoom', K.van + K.som - Math.log(was)); const f = o.dist / was, H = this.thuis; if (f === 1) return;
    if (f > 1) { o.look.lerp(H.look, H.dist > was ? Math.min(1, (o.dist - was) / (H.dist - was)) : 1); return; } if (x == null) return; this.basis(); const r = this.canvas.getBoundingClientRect(); this.ray(x, y); const p = this.onPlane(g.headC, g.cam.fwd); this.ray(r.left + r.width / 2, r.top + r.height / 2); const c = this.onPlane(g.headC, g.cam.fwd); if (!p || !c) return;
    o.look.addScaledVector(p.sub(c), 1 - f); const q = o.look.clone().sub(H.look), l = Math.hypot(q.x, q.z); if (l > .11) { q.x *= .11 / l; q.z *= .11 / l; } q.y = Math.max(-.3, Math.min(.26, q.y)); o.look.copy(H.look).add(q);
  }
  draai(dx, dy) { const o = this.g.L._?.rig?.goal, az = o?.az, H = this.thuis; this.turn(dx, dy); if (o?.look && H?.n === this.g.gezien && o.az !== az) { const q = o.look.clone().sub(H.look).applyAxisAngle(UP, Math.atan2(Math.sin(o.az - az), Math.cos(o.az - az))); o.look.copy(H.look).add(q); } }
  // How far above the finger the work is done; it stays the same for the whole stroke. A golden line pulls: with the finger on it, or just below it, the scissors go exactly along it.
  boven(x, y) {
    const g = this.g, id = g.tool; if (!AANRAAK || !id) return 0; if (id === 'schaar') { const a = this.onDrawn(x, y, g.cutting.drawn); if (a && a.d < 90) { const q = this.toScreen(a.p), dy = y - q.y; if (dy > -30 && dy < 80 && Math.abs(q.x - x) < 60) return dy; } if (g.s.set.schaar.soort !== 'recht') return 0; }
    if (!FIJN.has(id) || g.shape.holds) return 0; for (const b of [BOVEN, 30, 16, 0]) if (this.probe(x, y - b, false).on) return b; return BOVEN;
  }
  // Carried to the golden line: from here on the scissors are held by that line, as with a finger that lands on it.
  bij(pr) { if (!AANRAAK || this.g.tool !== 'schaar') return pr; const y = this.t.y + this.wijk; this.wijk = this.boven(this.t.x, y); this.y0 = this.t.y = this.p.y = y - this.wijk; return this.probe(this.p.x, this.p.y, false); }
  // Dragged from the column: scissors and clippers only begin where the hand slows down, not at the first hair they pass.
  rustig(dt) { const v = Math.hypot(this.p.x - this.last.x, this.p.y - this.last.y) / Math.max(.004, dt); this.vaart = (this.vaart ?? 900) + (v - (this.vaart ?? 900)) * (1 - Math.exp(-dt * 14)); return this.tool()?.group !== 'knippen' || this.vaart < 170; }

  ray(x, y) { const r = this.canvas.getBoundingClientRect(); this.nd.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1); this.rc.setFromCamera(this.nd, this.g.camera); return this.rc; }
  onPlane(pt, n) { this.plane.setFromNormalAndCoplanarPoint(n, pt); return this.rc.ray.intersectPlane(this.plane, V()); }
  toScreen(p) { const v = p.clone().project(this.g.camera), r = this.canvas.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height, z: v.z }; }
  // the nearest place on a drawn line, as you see it: { d, p } with d in pixels. A line is taken hold of within HOLD pixels, wherever it runs.
  onDrawn(x, y, pts) { let best = null, a = null; for (const w of pts || []) { const q = this.toScreen(w); if (q.z > 1) { a = null; continue; } if (a) { const dx = q.x - a.x, dy = q.y - a.y, f = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(a.x + dx * f - x, a.y + dy * f - y); if (!best || d < best.d) best = { d, p: a.w.clone().lerp(w, f) }; } a = { x: q.x, y: q.y, w }; } return best; }
  basis() { const e = this.g.camera.matrixWorld.elements, c = this.g.cam; c.right.set(e[0], e[1], e[2]).normalize(); c.up.set(e[4], e[5], e[6]).normalize(); c.fwd.set(-e[8], -e[9], -e[10]).normalize(); c.flat = c.fwd.clone().setY(0); if (c.flat.lengthSq() < .02) c.flat.copy(c.up); c.flat.normalize(); }
  // where does the tool touch? -> {on, world, hit}
  probe(x, y, slack) {
    const g = this.g, d = this.tool(), area = d?.area || 'hair', fwd = g.cam.fwd; this.ray(x, y);
    if (g.shape.holds) { const h = g.shape.probe(this.rc) || g.shape.held(this.onDrawn(x, y, g.shape.pts), this.mode === 'stroke' ? HOLD * 2 : HOLD); return h ? { on: true, world: h.point.clone(), hit: h } : { on: false, world: this.onPlane(this.anchor || g.headC, fwd) || g.headC.clone(), hit: null }; }
    if (area === 'any') return { on: true, world: this.onPlane(g.headC, fwd) || g.headC.clone(), hit: null };
    if (area === 'floor') { const w = this.onPlane(new THREE.Vector3(0, .002, 0), UP); return { on: !!w && Math.hypot(w.x, w.z) < 1.7, world: w || g.headC.clone(), hit: null }; }
    if (area === 'neck') { const n = g.headC.clone().add(new THREE.Vector3(0, -.14, -.02)), s = this.toScreen(n); let far = Math.hypot(s.x - x, s.y - y); const lim = this.px(.085, n); if (far > lim && far < this.px(.3, n)) { x = s.x + (x - s.x) * lim / far; y = s.y + (y - s.y) * lim / far; this.ray(x, y); }   // anywhere round her neck will do: the brush stays on it
      const w = this.onPlane(n.clone().addScaledVector(fwd, -.085), fwd), R = this.px(.1, n), h = g.hair.pick(this.rc); return { on: Math.hypot(s.x - x, s.y - y) < R, world: h?.point.clone() || w || n, hit: null }; }
    let h = g.hair.pick(this.rc, d?.skin); if (!h && slack) for (const [a, b] of d && radiusOf(d, g.s.set[g.tool]) >= .045 ? WIDE : CLOSE) { this.ray(x + a, y + b); h = g.hair.pick(this.rc); if (h) { h.near = true; break; } }
    if (h) { if (this.mode === 'stroke') this.rand = h.point.y > g.headC.y + .06 ? { x, y, p: h.point.clone() } : null; return { on: true, world: h.point.clone(), hit: h }; } if (this.mode === 'stroke' && (h = this.crown(x, y))) return h; this.ray(x, y); if (g.tool === 'schaar' && this.mode !== 'stroke' && (h = g.cutting.barHit(this.rc, g.cam, this.onDrawn(x, y, g.cutting.drawn), HOLD))) return { on: true, world: h.point.clone(), hit: h }; return { on: false, world: this.onPlane(this.anchor || g.headC, fwd) || g.headC.clone(), hit: null };
  }
  px(m, p) { const c = this.g.camera, d = Math.max(.1, p.distanceTo(c.position)); return m / (d * Math.tan(c.fov * Math.PI / 360)) * this.canvas.clientHeight / 2; }
  ctx(pr, dt) { const c = this.g.cam; return { ...pr, sx: this.p.x, sy: this.p.y, dx: this.p.x - this.last.x, dy: this.p.y - this.last.y, dt, right: c.right.clone().setY(0).normalize(), fwd: c.flat.clone(), view: c.fwd, moved: this.moved || 0, speed: this.speed || 0 }; }

  down(e) {
    if (this.g.paused || this.g.asleep) return; this.swipe.stop(); if (this.mode && (e.button > 0 || (AANRAAK && this.id !== e.pointerId))) return; this.id = e.pointerId; try { this.canvas.setPointerCapture(e.pointerId); } catch { /* synthetic events have no capture */ } this.t.x = this.p.x = this.last.x = e.clientX; this.t.y = this.p.y = this.last.y = e.clientY; this.over = true; this.basis(); this.moved = this.speed = 0; this.ui.touched(); if (AANRAAK) { this.x0 = e.clientX; this.sinds = performance.now(); this.wijk = this.g.waiting || this.g.revealing ? 0 : this.boven(e.clientX, e.clientY); this.y0 = this.t.y = this.p.y = this.last.y = e.clientY - this.wijk; } const Y = e.clientY - this.wijk;
    const g = this.g; if (g.waiting || g.revealing) { this.mode = 'orbit'; return; }
    if (e.button > 0 || e.shiftKey) { this.anchor = null; this.mode = g.stroke ? 'idle' : 'orbit'; return; }   // two fingers pressed on the trackpad, or the right button: always the view, also over her hair and with a tool in hand
    if (g.held && g.tool && (this.tool().area || 'hair') === 'hair') { this.mode = 'idle'; return; } if (g.stroke) { this.mode = 'idle'; return; } const cl = this.clipAt(e.clientX, e.clientY); if (cl) { g.openClip(cl); this.mode = 'idle'; return; }
    if (g.task === CLIPS && (!g.s.clips.some(c => c.p && this.clipSeen(c)) || g.s.clips.some(c => { if (!c.p) return false; const q = this.toScreen(g.clipPos(c)); return Math.hypot(q.x - e.clientX, q.y - e.clientY) < 70; }))) { g.nudge(g.s.clips.some(c => c.p && this.clipSeen(c)) ? 'clipMiss' : 'clipSide'); this.mode = 'idle'; return; }   // all clips are on the other side of her head: say so, do not cut
   
    if (g.tool === 'kom' && this.inBowl(e.clientX, e.clientY)) { this.mode = 'stir'; return; }
    // an empty hand, or a tool that does nothing on her hair, such as the bowl: a drag turns the view, and on her hair the words say what to click. No tool is taken by itself
    if (!g.tool || this.tool()?.gesture === 'none') { const h = g.free ? null : g.task?.tool; this.anchor = null; this.mode = 'orbit'; if (h !== g.tool && this.hairAt(e.clientX, e.clientY)) { if (h) g.nudge('clickFirst', { x: t('tools.' + h) }); else if (!g.tool) g.nudge('noTool'); } return; }
    this.anchor = null; let pr = this.probe(e.clientX, Y, true);
    // just missed the hair with a tool in hand: the hair was meant, not the view
    if (!pr.on && (this.tool().area || 'hair') === 'hair') { const mid = this.toScreen(g.headC), q = this.probe(e.clientX + Math.sign(mid.x - e.clientX) * 30, Y, true); if (q.on) { pr = q; if (q.hit && !q.hit.bar) q.hit.near = true; } }
    // Close to her hair, for example on the cape just below the tips: the tool comes along and starts working as soon as it touches her hair. The view stays where it is.
    if (!pr.on) { this.mode = (this.tool().area || 'hair') === 'hair' && (this.nearHair(e.clientX, Y) || this.onHead(e.clientX, Y) || (this.tool().skin && this.onNeck(e.clientX, Y))) ? 'carry' : 'orbit'; return; } this.rand = null; this.anchor = pr.world.clone(); this.lastWorld = pr.world.clone(); this.mode = g.startStroke(this.ctx(pr, 0)) ? 'stroke' : 'idle';
  }
  // Dragged straight from the tray: the tool is picked up on the way and starts working as soon as it is where it belongs.
  carry(e, id) {
    const g = this.g; if (g.paused || g.stroke) return; this.id = e.pointerId; if (AANRAAK) this.volg(e); else try { this.canvas.setPointerCapture(e.pointerId); } catch { /* synthetic events have no capture */ } this.t.x = this.p.x = this.last.x = e.clientX; this.t.y = this.p.y = this.last.y = e.clientY; this.over = true; this.basis(); this.moved = this.speed = 0; this.anchor = null;
    if (g.tool !== id) g.setTool(id); if (g.tool !== id || TOOLS[id].gesture === 'none') { this.mode = 'idle'; return; } this.mode = 'carry'; this.ui.touched(); if (AANRAAK) { this.vaart = null; this.wijk = FIJN.has(id) && !g.shape.holds ? BOVEN : 0; this.t.y = this.p.y = this.last.y = e.clientY - this.wijk; this.x0 = e.clientX; this.y0 = this.t.y; this.sinds = performance.now(); }
  }
  // A finger that came out of the column belongs to the column until it lets go: its moves are read from the window.
  volg(e) {
    const A = new AbortController(), o = { capture: true, signal: A.signal }, mij = f => m => { if (m.pointerId === e.pointerId) f(m); }; addEventListener('pointermove', mij(m => { this.t.x = m.clientX; this.t.y = m.clientY - this.wijk; this.over = true; }), o); this.off.signal.addEventListener('abort', () => A.abort(), { once: true });
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, mij(() => { A.abort(); this.up(); this.mode = null; this.over = false; }), o);
  }
  // may the carried tool start here?
  land(pr, let_go) {
    const g = this.g, d = this.tool(); if (!d || !pr.on) return false; if (d.area === 'any' && !let_go) { const c = this.toScreen(g.headC.clone().setY(g.headC.y - .08)); if (Math.hypot(c.x - this.p.x, c.y - this.p.y) > this.px(.3, g.headC)) return false; }
    this.rand = null; this.anchor = pr.world.clone(); this.lastWorld = pr.world.clone(); this.mode = g.startStroke(this.ctx(pr, 0)) ? 'stroke' : 'idle'; if (this.mode === 'stroke' && d.once) { g.endStroke(false, this.ctx(pr, 0)); this.mode = 'idle'; } return true;
  }
  // the clip under the pointer; when the clips have to come out, the nearest one counts
  clipSeen(c) { const g = this.g, p = g.clipPos(c); return p.clone().sub(g.headC).setY(0).dot(g.camera.position.clone().sub(p)) >= -.02; }
  clipAt(x, y) { const g = this.g, all = g.task === CLIPS; if (!g.s.clips.length || (!all && g.tool !== 'klem')) return null; let best = null, m = all ? (g.tool === 'klem' ? 900 : 95) : AANRAAK ? 54 : 42; for (const c of g.s.clips) { if (!c.p) continue; const p = g.clipPos(c); if (!this.clipSeen(c)) continue; const q = this.toScreen(p), d = Math.hypot(q.x - x, q.y - y); if (d < m) { m = d; best = c; } } return best; }
  // the big bowl in the hand can be stirred too, not only the one in the panel
  inBowl(x, y) { const m = this.bowlAt; if (!m) return false; const q = this.toScreen(m); return Math.hypot(q.x - x, q.y - y) < this.px(.125, m); }
  // is there hair within about 8 cm of this place? Looked for upwards first: below the tips is where most strokes start
  nearHair(x, y) { const R = AANRAAK ? Math.min(64, Math.max(40, this.px(.05, this.g.headC))) : Math.min(150, Math.max(60, this.px(.08, this.g.headC))); for (const r of [.35, .7, 1]) for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 4; if (this.hairAt(x + Math.cos(a) * R * r, y + Math.sin(a) * R * r)) return true; } return false; }
  // on her neck or the collar of the cape: that is where clippers start
  // On her face or her ear. Short hair is combed from the forehead backwards: such a stroke begins beside the hair and must not turn the view.
  /** A finger is less sure than a mouse: just beside a narrow head with short hair it still means the hair, not the view. */
  onHead(x, y) { const q = this.toScreen(this.g.headC), a = this.px(AANRAAK ? .13 : .1, this.g.headC), b = this.px(AANRAAK ? .165 : .15, this.g.headC); return ((x - q.x) / a) ** 2 + ((y - q.y) / b) ** 2 < 1; }
  onNeck(x, y) { const q = this.toScreen(this.g.headC.clone().add(new THREE.Vector3(0, -.13, 0))), r = this.px(.1, this.g.headC); return Math.abs(x - q.x) < r && Math.abs(y - q.y) < r; }
  hairAt(x, y) { this.ray(x, y); return this.g.hair.pick(this.rc); }
  up() { if (!this.mode) return; const m = this.mode; this.mode = null; if (m === 'carry') { this.p.x = this.t.x; this.p.y = this.t.y; if (!(AANRAAK && this.tool()?.group === 'knippen') && !document.elementFromPoint(this.p.x, this.p.y)?.closest?.('.tray')) this.land(this.probe(this.p.x, this.p.y, true), true); if (this.g.stroke) this.g.endStroke(false, this.ctx(this.probe(this.p.x, this.p.y, false), 0)); this.mode = null; } if (m === 'stroke' && this.g.stroke) { const { x, y } = this.t, far = Math.hypot(x - this.p.x, y - this.p.y); if (far > 3) { this.advance(this.p.x, this.p.y, x, y, Math.min(.25, far / 1500), 14); this.p.x = x; this.p.y = y; } const pr = this.probe(this.p.x, this.p.y, false); this.g.endStroke(false, this.ctx(pr, 0)); } this.anchor = null; }
  /** Turn the view as if it were dragged that many pixels. */
  turn(dx, dy) { const g = this.g; if (this.mode || g.stroke) return; const f = Math.exp(-0.12); this.ox = (this.ox || 0) * f + Math.abs(dx); this.oy = (this.oy || 0) * f + Math.abs(dy); const v = Math.max(0, Math.min(1, (this.oy / (this.ox + this.oy || 1) - .35) / .3)); g.orbit(dx * .0065 * DRAAI, dy * (0.0016 + .0022 * v * v * (3 - 2 * v)) * KANTEL); }
  wheel(e) { if (this.g.paused) return; this.ui.touched(); if (this.swipe.take(e)) return; if (e.ctrlKey || !this.g.tool) { this.g.safeLook('zoom', Math.max(-.2, Math.min(.2, e.deltaY * (e.ctrlKey ? .012 : .0016)))); return; } this.acc += e.deltaMode ? e.deltaY * 30 : e.deltaY; const S = 38; let n = 0; while (Math.abs(this.acc) >= S && n++ < 3) { const d = Math.sign(this.acc); this.acc -= d * S; this.g.wheel(-d); } if (n >= 3) this.acc = 0; }
  key(e) {
    if (this.g.asleep || e.target.closest?.('input,select,textarea')) return; const g = this.g, k = e.key.toLowerCase(); if (k === 'escape') { e.preventDefault(); return this.ui.escape(); } if (g.paused) return;
    if (k === 'z') { e.preventDefault(); g.undo(); } else if (k === 'arrowleft' || k === 'arrowright') { e.preventDefault(); this.ui.turn(k === 'arrowleft' ? -1 : 1); } else if (k === 'arrowup' || k === 'arrowdown') { e.preventDefault(); g.wheel(k === 'arrowup' ? 1 : -1); } else if (k === '+' || k === '=') g.safeLook('zoom', -.12); else if (k === '-') g.safeLook('zoom', .12); else if (/^[1-9]$/.test(k)) this.ui.number(+k); else if (k === 'n' && !e.metaKey && !e.ctrlKey) this.ui.next();
  }

  frame(dt) {
    const g = this.g; this.basis(); if (AANRAAK) g.props.dik = Math.max(1, Math.min(5, 1.7 / Math.max(.2, this.px(.001, g.headC))));   /* a line never thinner than the eye can follow beside a finger */ if (g.shape.holds && !g.paused) g.shape.draw(); if (!this.over || g.paused) { this.ui.cursor(null); if (!this.mode) { if (!g.cutting.live) { g.props.hideLines(); if (g.tool === 'schaar' && !g.paused) g.cutting.drawGuide(g.cam); } this.placeTool(null, dt); } return; }
    this.last.x = this.p.x; this.last.y = this.p.y; const k = this.mode === 'stroke' ? 1 - Math.exp(-dt * 24) : 1; this.p.x += (this.t.x - this.p.x) * k; this.p.y += (this.t.y - this.p.y) * k;   // smooths small shakes
    const dx = this.p.x - this.last.x, dy = this.p.y - this.last.y;
    if (this.mode === 'orbit') { if (dx || dy) { const f = Math.exp(-dt * 7); this.ox = (this.ox || 0) * f + Math.abs(dx); this.oy = (this.oy || 0) * f + Math.abs(dy); const v = Math.max(0, Math.min(1, (this.oy / (this.ox + this.oy) - .35) / .3)); if (AANRAAK) { this.mode = null; this.draai(dx, dy); this.mode = 'orbit'; } else g.orbit(dx * .0065, dy * (0.0016 + .0022 * v * v * (3 - 2 * v))); } this.ui.cursor(null, 'grab'); g.props.hideLines(); if (g.tool === 'schaar') { g.hair.preview(null); g.cutting.drawGuide(g.cam); } this.placeTool(null, dt); return; }
    if (this.mode === 'stir') { const l = Math.hypot(dx, dy); if (l) { g.stirBowl(l / 900); this.ui.bowl?.stir(l); this.stirA = (this.stirA || 0) + l * .012; } this.ui.cursor(null, 'grabbing'); this.placeTool(null, dt); return; }
    const d = this.tool(); if (!d || (this.mode !== 'stroke' && d.gesture === 'none')) { this.ui.cursor(null, g.tool === 'kom' && this.inBowl(this.p.x, this.p.y) ? 'grab' : 'auto'); this.placeTool(null, dt); return; }   // a tool may be laid down in the middle of a drag (cape, camera)
    if (this.mode === 'carry') { const pr = this.probe(this.p.x, this.p.y, false); if ((AANRAAK && !this.rustig(dt)) || !this.land(this.bij(pr))) { this.ui.cursor(AANRAAK ? { x: this.p.x, y: this.p.y, mik: this.wijk > 12 } : null, 'none'); this.placeTool(pr, dt); return; } }
    let pr = this.mode === 'stroke' ? this.advance(this.last.x, this.last.y, this.p.x, this.p.y, dt, d.skin ? 14 : 4) : this.probe(this.p.x, this.p.y, false);
    if (g.tool === 'krul') g.curls.hover(this.ctx(pr, dt)); if (g.shape.holds) g.shape.hover(this.ctx(pr, dt)); if (g.tool === 'schaar' && !g.stroke) g.cutting.hover(this.ctx(pr, dt)); if (g.tool === 'schaar' && g.stroke) g.cutting.drawGuide(this.ctx(pr, dt));
    const hot = pr.on || this.mode === 'stroke', rad = radiusOf(d, g.s.set[g.tool]), R = rad ? this.px(rad, pr.world) : 0; this.ui.cursor(hot ? { x: this.p.x, y: this.p.y, r: R, down: this.mode === 'stroke', k: this.mode === 'stroke' && !g.caught ? g.stroke?.ring : null, mik: Math.abs(this.wijk) > 12 && !(this.mode === 'stroke' && g.tool === 'schaar' && g.cutting.st.soort !== 'recht') } : null, hot ? (R || d.model ? 'none' : 'pointer') : (d.area || 'hair') === 'hair' && this.onHead(this.p.x, this.p.y) ? (d.model ? 'none' : 'auto') : 'grab'); if (d.area === 'any' && !d.model) this.ui.cursor(null, d.stroke === 'chair' ? 'ew-resize' : 'pointer');
    this.placeTool(pr, dt);
  }
  /**
   * Combing back over the top of her head. Whoever stands in front of her sees nothing of it behind the outline, but the hand simply goes on, and the picture stays exactly where it is: past the outline
   * a stroke follows the round of her head, away from the player, as far as the finger goes on. Coming back it goes the same way.
   */
  crown(x, y) {
    const g = this.g, E = this.rand; if (!E || !OVER.has(g.tool)) return null; const c = g.headC, k = 1 / Math.max(1, this.px(1, E.p)), up = (E.y - y) * k, side = (x - E.x) * k; if (up < .002 || Math.abs(side) > up * 1.6) return null;
    const u = E.p.clone().sub(c), R = u.length(), F = g.cam.flat, d = V().copy(g.cam.right).setY(0).normalize().multiplyScalar(side).addScaledVector(F, up), l = d.length(); u.applyAxisAngle(UP.clone().cross(d).normalize(), Math.min(1.75, l * 1.35 / R)).normalize();
    this.rc.ray.origin.copy(c).addScaledVector(u, .45); this.rc.ray.direction.copy(u).negate(); const h = g.hair.pick(this.rc); if (!h || h.point.distanceTo(c) < .05) return null; h.over = true; return { on: true, world: h.point.clone(), hit: h };
  }
  // long jumps are cut in pieces so that no hair is skipped
  advance(X, Y, x1, y1, dt, max) {
    const g = this.g, d = this.tool(), dx = x1 - X, dy = y1 - Y, n = d?.stroke !== 'chair' ? Math.min(max, Math.max(1, Math.ceil(Math.hypot(dx, dy) / 26))) : 1; let pr;
    for (let i = 1; i <= n; i++) { const x = X + dx * i / n, y = Y + dy * i / n; pr = this.probe(x, y, true); this.moved = this.lastWorld ? pr.world.distanceTo(this.lastWorld) : 0; this.speed = (this.speed || 0) * .7 + .3 * this.moved / Math.max(.004, dt / n); this.lastWorld = pr.world.clone(); if (pr.on) this.anchor = pr.world.clone(); const c = this.ctx(pr, dt / n); c.sx = x; c.sy = y; c.dx = dx / n; c.dy = dy / n; g.moveStroke(c); if (!g.stroke) break; }
    return pr;
  }
  // what she wears right now, for the shapes in body.js
  dress() { const g = this.g, B = g.body, n = g.s.cape ? 'cape' : 'clothing'; if (!B) return; B.turn = g.s.chair || 0; if (this.worn !== n) { this.worn = n; const o = g.L.scene?.getObjectByName?.(n); if (o?.geometry && !g.s.chair) B.wear(n, o, g.headC); else this.worn = null; } }
  // Every tool that comes near her goes through here: it slides along her skin and never through it.
  pose(T, p, dir, up, deep = 0) { const g = this.g, B = g.body; if (this.weg) { this.weg = false; if (g.L._?.tools) g.L._.tools.fresh = true; } if (B && p.distanceToSquared(g.headC) < .3) try { this.dress(); up = up.clone(); B.clear(p, dir, up, B.shape(g.tool, g.L._?.tools?.find?.(this.tool().model)), deep); } catch (e) { g.warn('tool outside her', e); } T.setPose(p, dir, up); }
  // Nothing under the pointer: the tool waits in her hand, in sight. The scissors lie ready at the end of the golden line, everything else at the lower right.
  restTool(d, T, c) {
    if (AANRAAK) { if (this.had === 'weg' + this.g.tool) return; this.had = 'weg' + this.g.tool; this.weg = true; try { T.setPose(V(0, -4, 0), V(0, 0, -1), UP); T.setAction(0); } catch (e) { this.g.warn('tools.setPose', e); } return; }   // on a phone it would lie over her hair; the lit tile tells which one is in hand
    const g = this.g, cam = g.camera, brow = g.tool === 'schaar' && g.cutting.brow, tag = brow ? brow.tag : g.tool === 'schaar' && g.cutting.tag, half = Math.tan(cam.fov * Math.PI / 360), z = 1; let p, dir, up = c.up; if (tag) { const m = brow ? brow.m : g.cutting.mid; let u = .22; p = tag.clone().lerp(m, u); while (u < .9 && Math.abs(V().copy(p).project(cam).x) > .84) p = tag.clone().lerp(m, u += .04); p.addScaledVector(c.fwd, -.02);   // zoomed in: as far along the line as the picture reaches
      dir = m.clone().sub(tag).normalize(); }
    else { p = cam.position.clone().addScaledVector(c.fwd, z).addScaledVector(c.right, z * half * cam.aspect * .5).addScaledVector(c.up, -z * half * .34); dir = c.fwd.clone().multiplyScalar(.55).addScaledVector(c.right, -.75).addScaledVector(c.up, .35).normalize(); }
    // only when it has to move: a tool at rest must not keep drawing her eyes
    if (this.had === g.tool && this.tp.distanceToSquared(p) < 1e-6) return; this.tp.copy(p); this.had = g.tool; try { this.pose(T, p, dir, up); T.setAction(0); } catch (e) { g.warn('tools.setPose', e); }
  }
  // Scissors lie along her, never with the points or the handles in her neck: at the sides of the picture they come from the front.
  along(p, dir, c) {
    const h = this.g.headC, n = V().set(p.x - h.x, 0, p.z - h.z); if (n.lengthSq() < 1e-6) return dir; n.normalize(); const into = -dir.dot(n); if (Math.abs(into) <= .1) return dir;
    if (into < -.35) return dir.copy(c.fwd).multiplyScalar(.9).addScaledVector(c.right, .4).addScaledVector(UP, .12).normalize();   // on that side the handles would lie across her: they come towards the player instead
    dir.addScaledVector(n, into); const l = dir.length(); return dir.addScaledVector(c.fwd.clone().addScaledVector(n, -c.fwd.dot(n)), Math.max(0, .7 - l)).addScaledVector(n, .12).normalize();
  }
  placeTool(pr, dt) {
    const g = this.g, T = g.L.tools, d = this.tool(); if (!T || !d?.model) return; const c = g.cam; let p, dir, up = c.up;
    if (d.pose === 'held') {                               // the mixing bowl: held low on the left, tilted so you can look into it
      const y = UP.clone().multiplyScalar(.72).addScaledVector(c.fwd, -.7).normalize(), z = c.fwd.clone().addScaledVector(y, -c.fwd.dot(y)).normalize(); p = g.camera.position.clone().addScaledVector(c.fwd, .8).addScaledVector(c.right, -.8 * Math.tan(g.camera.fov * Math.PI / 360) * Math.min(1.6, g.camera.aspect) * .6).addScaledVector(c.up, -.09); this.bowlAt = p.clone(); if (this.mode === 'stir') { const a = this.stirA || 0; y.addScaledVector(c.right, Math.cos(a) * .035).addScaledVector(c.fwd, Math.sin(a) * .035).normalize(); z.addScaledVector(y, -z.dot(y)).normalize(); } try { T.setPose(p, z, y); T.setAction(0); } catch (e) { g.warn('tools.setPose', e); } return;
    }
    if (d.pose === 'mirror') {
      const M = g.mirror(), h = g.L.scene.getObjectByName('hand_mirror_glass')?.parent?.parent; if (!M || !h) return; if (pr) this.ray(this.p.x, this.p.y); else { const q = this.toScreen(g.headC); this.ray(q.x + this.px(.27, g.headC), q.y); }
      const w = HandMirror.place(this.rc, c, g.headC, g.s.chair), o = M.pose(h, w.at, g.camera.position, w.target); try { T.setPose(o.p, o.dir, o.up); T.setAction(0); } catch (e) { g.warn('tools.setPose', e); } return;
    }
    const held = g.tool === 'schaar' && g.cutting.toolAt(); if (held) { this.tp.lerp(held.p, 1 - Math.exp(-dt * 22)); this.had = g.tool; try { this.pose(T, this.tp.clone(), held.dir, held.up); T.setAction(.15 + .85 * g.action); } catch (e) { g.warn('tools.setPose', e); } return; }
    if (!pr) return this.restTool(d, T, c);
    if (g.caught) pr = { ...pr, on: true, world: g.caughtAt(pr.world) };   // the comb hangs in a knot
    p = pr.world.clone(); const kind = g.shape.holds && pr.hit?.normal ? 'round' : d.pose === 'round' ? 'line' : d.pose || 'touch'; if (kind === 'line') { dir = this.along(p, c.right.clone().negate(), c); up = c.up; } else if (kind === 'round') { up = pr.hit.normal; dir = c.right.clone().negate().addScaledVector(up, c.right.dot(up)); if (dir.lengthSq() < .05) dir.copy(c.up).addScaledVector(up, -c.up.dot(up)); dir.normalize(); if (g.tool === 'tondeuse') { const q = up; up = dir.clone().cross(q); dir = up.clone().cross(q).lerp(q.clone().negate(), .55).normalize(); up = q.clone(); } } else if (kind === 'side') { /* beside her face the curling iron stands upright, its hot tip up and a little to the back */ const u = p.clone().sub(g.headC).dot(c.right), a = g.s.chair || 0, face = Math.sin(a) * c.right.x + Math.cos(a) * c.right.z; if (Math.abs(face) > .45) this.hand = face < 0 ? 1 : -1; else if (this.sideOf !== g.tool || Math.abs(u) > .028) this.hand = u < -.012 ? -1 : 1; this.sideOf = g.tool; dir = c.right.clone().multiplyScalar(-.9 * this.hand).addScaledVector(c.fwd, .3).addScaledVector(c.up, .24).normalize(); let k = 0; if (g.tool === 'krultang') { k = Math.max(0, Math.min(1, ((p.x - g.headC.x) * Math.sin(a) + (p.z - g.headC.z) * Math.cos(a) + .07) / .05)); dir.lerp(c.up.clone().multiplyScalar(.93).addScaledVector(c.right, .22 * this.hand).addScaledVector(c.fwd, .22), k).normalize(); } this.sd = this.had === g.tool && this.sd ? this.sd.lerp(dir, 1 - Math.exp(-dt * 12)).normalize() : dir.clone(); dir.copy(this.sd); up = k ? c.up.clone().lerp(c.fwd.clone().negate(), k).normalize() : c.up; } else if (kind === 'comb') { dir = c.fwd.clone().multiplyScalar(.74).addScaledVector(c.up, -.6).addScaledVector(c.right, -.16).normalize(); up = c.up.clone().addScaledVector(c.right, .22); p.addScaledVector(c.fwd, -.006); } else if (kind === 'neck') { dir = c.fwd.clone().multiplyScalar(.62).addScaledVector(c.right, -.55).addScaledVector(c.up, -.5).normalize(); p.addScaledVector(c.fwd, .01); } else if (kind === 'pick') { dir = g.headC.clone().sub(p).normalize(); up = c.up; p.addScaledVector(dir, this.mode === 'stroke' ? .012 : -.02); } else if (kind === 'air') { dir = c.fwd.clone().multiplyScalar(.8).addScaledVector(c.right, -.55).normalize(); p.addScaledVector(dir, -(d.away || .12)); } else dir = c.fwd.clone().multiplyScalar(.7).addScaledVector(c.right, -.6).addScaledVector(c.up, .35).normalize();
    if (!pr.on && g.body && d.area !== 'floor') { this.dress(); p.copy(g.body.front(g.camera.position, p)); }   // no hair under the pointer: the tool rests on what you see there, not inside her
    if (kind !== 'air') p.addScaledVector(c.fwd, -.008); this.tp.lerp(p, this.had === g.tool ? 1 - Math.exp(-dt * 30) : 1); this.had = g.tool; try { this.pose(T, this.tp.clone(), dir, up, DEEP[kind] || 0); T.setAction(this.mode !== 'stroke' ? 0 : d.pose === 'line' || d.pose === 'round' ? .15 + .85 * g.action : 1); } catch (e) { g.warn('tools.setPose', e); }
  }
}
