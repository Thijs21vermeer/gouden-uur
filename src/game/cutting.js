// Scissors. A comb holds a straight golden line; what will fall is shown before anything is cut; drag along the line to cut.
// recht: one line at the height you point at (it snaps to the golden line, so the whole round becomes even)
// laagjes: lifts the lock under the pointer, in sight, and cuts it at the chosen length      pony: the same for the fringe, combed forward.
//   Any drag direction will do, and whoever lets go early sees the rest of the lock being cut.
// Nothing has to be held or confirmed: every cut can be undone.
import * as THREE from 'three';
import { t, num } from '../ui/text.js';
import { CLIPS, styleRest } from './steps.js';
import { open } from './cover.js';
import { AANRAAK } from '../tel/telefoon.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), SNAP = .032, BIG = .08, MUCH = .035, FAR = .08, STEP = AANRAAK ? .02 : .013, LIFT = AANRAAK ? .26 : .34, UP = new THREE.Vector3(0, 1, 0);
// Where a fringe of so many centimetres ends once it has fallen, in metres above the middle of her head. Measured on straight hair: it bends over the forehead, so this is not a straight line.
const TEMPLE = .06, MIDDLE = .042, FRINGE = [[3, .048], [5, .034], [7.5, .022], [10, -.002], [13, -.033], [20, -.099]], fringeEnd = (cm, T = FRINGE) => { let i = 1; while (i < T.length - 1 && T[i][0] < cm) i++; const [a, b] = T[i - 1], [c, d] = T[i]; return b + (d - b) * (cm - a) / (c - a); };
export class Cutting {
  constructor(g) { this.g = g; this.a = V(); this.b = V(); this.live = null; this.off = 0; this.pt = 0; }
  get st() { return this.g.s.set.schaar; }
  tilt(p, y0) { const a = this.st.hoek * Math.PI / 180; if (!a) return y0; const c = this.g.cam, u = (p.x - this.g.headC.x) * c.right.x + (p.z - this.g.headC.z) * c.right.z; return y0 + Math.tan(a) * u; }
  dirLine(right) { const a = this.st.hoek * Math.PI / 180; return V().copy(right).multiplyScalar(Math.cos(a)).addScaledVector(UP, Math.sin(a)); }

  // the slider or wheel changed the length: move the golden line
  // Is the camera where this way of cutting needs it? Asked of the picture itself, because the player can turn and zoom away from a view.
  // Fringe: her face towards you, with the golden line on her forehead between the bar and the tray. Layers: all of her hair, from its own distance.
  sees(want, face = .75) {
    const g = this.g, rig = g.L._?.rig, at = rig?.move?.to || rig?.goal; if (!at) return g.stop === want;
    if (want === 'laag') return g.stop === 'laag' && Math.abs(at.dist - g.wide) < .15 * g.wide && Math.abs(at.el - .1) < .3; if (rig.move) return g.stop === want;
    const a = g.s.chair || 0, f = V(Math.sin(a), 0, Math.cos(a)), cam = g.camera, p = V().copy(g.headC).addScaledVector(f, .115).setY(this.browY()); if (V().copy(cam.position).sub(p).normalize().dot(f) < face) return false;
    p.project(cam); const u = innerHeight, y = (1 - p.y) / 2 * u, b = g.ui.band?.() || { top: 84, low: u - 128 }; if (!(p.z < 1 && Math.abs(p.x) < .7 && y > b.top + 20 && y < b.low - 40)) return false;
    if (face < .7) return true; p.copy(g.headC).addScaledVector(f, .09); p.y += .1; return (1 - p.project(cam).y) / 2 * u > b.top;   // the player asked for the fringe: then all of her forehead has to show, up to her hairline
  }
  // straight hair in front that is longer than this falls beside her face, like curtain bangs; curls roll up on her forehead instead
  get aside() { const w = this.g.who; return !w.shape && !w.spring && this.st.ponylang > 13; }
  onBar(p, c) { return Math.abs(p.y - this.browY()) < .016 && Math.abs(V().copy(p).sub(this.g.headC).dot(V().copy(c.right).setY(0).normalize())) < (this.aside ? .1 : .07); }
  browY() { return this.g.headC.y + this.fringeY(); }
  // where the ends of the fringe will be, above the middle of her head: the golden line. Curls have a table of their own, `fringe` in the file of the client.
  fringeY() { const w = this.g.who, k = this.st.ponylang; return w.spring ? fringeEnd(k, w.fringe) : fringeEnd(k); }
  setChanged(k) { if (k === 'ponylang' || k === 'hoek') this.browTill = this.g.t + 2.5; if (k === 'eraf') { this.g.s.guide = this.base() + this.st.eraf / 100; this.g.s.ownLine = true; this.fresh = 1.6; } if (k === 'soort') { this.g.hair.preview(null); this.g.props.hideLines(); const want = { pony: 'front', laagjes: 'laag' }[this.st.soort]; if (want && !this.sees(want)) this.g.view(want, .9); else if (this.g.stop === 'laag' && !want) this.g.view('whole', .9); } this.pt = 0; }
  ends() { return this.g.s.ends ??= this.g.hair.endsY(); }
  // "Eraf" is counted from here: where the hair ended when this line was laid. It stays put until the whole round is cut, so slider, line and label tell one story.
  base() { return this.g.s.base ??= this.ends(); }
  // the slider says how high the golden line lies above that point (after a cut, an undo or a new line)
  sync() { const s = this.g.s; if (s.guide == null) return; this.st.eraf = Math.min(40, Math.max(.5, Math.round((s.guide - this.base()) * 200) / 2)); if (this.g.tool === 'schaar') this.g.ui.refreshPanel(); }
  // Until the first cut the golden line belongs to the hair that hangs now: clips going in or out and combing move the ends, so the line moves along.
  refit() { const s = this.g.s; if (s.n.cuts || s.guide == null || this.live) return; s.ends = s.base = null; if (s.ownLine || !this.g.wishOf.shoulder) { s.ends0 = this.base(); s.guide = s.ends0 + this.st.eraf / 100; if (!s.ownLine) s.wishY = s.guide; } else { s.guide = s.ends0 = null; this.wishGuide(); } }
  wishGuide() { const s = this.g.s, W = this.g.wishOf; s.ends0 ??= this.ends(); if (s.guide != null) return; this.warned = null; if (W.shoulder) { s.guide = Math.max(this.base() + .02, this.g.headC.y - .195); s.guide = this.base() + Math.round((s.guide - this.base()) * 200) / 200; } else s.guide = this.base() + (W.off ?? 5) / 100; this.sync(); s.wishY = s.guide; }

  lineAt(hit, right) {                                    // comb line under the pointer
    const s = this.g.s; let y = hit.point.y; const gy = s.guide == null ? null : this.tilt(hit.point, s.guide); this.snapped = gy != null && (Math.abs(y - gy) < SNAP || this.onLine(hit.point, gy, right)); if (this.snapped) y = gy;
    const c = hit.point.clone(); c.y = y; const d = this.dirLine(right); return { c, d };
  }
  // pointing at the golden line as you see it counts, even if the hair under the pointer lies nearer or further away than the line
  onLine(p, gy, right) { const cam = this.g.camera, o = this.mid; if (!o) return false; const q = V().copy(o).addScaledVector(right, V().copy(p).sub(o).dot(right)); q.y = gy; return Math.abs(q.project(cam).y - V().copy(p).project(cam).y) * innerHeight / 2 < 22; }
  blade(a, b, fwd, reach = .075) { const e = V().copy(b).sub(a), n = e.clone().cross(fwd).normalize(); if (n.y < 0) n.negate(); return { a: a.clone(), b: b.clone(), normal: n, reach }; }

  hover(c) {
    const { g, st } = { g: this.g, st: this.st }, s = g.s; if (this.live) return; this.overBrow = st.soort === 'pony' && !!c.world && this.onBrow(c.world, c); this.drawGuide(c);
    if (!c.hit || (st.soort === 'pony' && c.hit.zone !== 0)) { g.props.line.visible = false; this.browLine(c); this.off = this.n = 0; g.ui.cursorLabel(null); if (this.had) { g.hair.preview(null); this.had = false; } return; }
    if (st.soort === 'recht') {
      const { c: m, d } = this.lineAt(c.hit, c.right), a = m.clone().addScaledVector(d, -.06), b = m.clone().addScaledVector(d, .06); g.props.bar(g.props.line, a, b);
      const now = performance.now(); if (now > this.pt) { this.pt = now + 90; const r = g.hair.preview(this.blade(a, b, c.fwd)); this.had = true; this.n = r.n; this.off = this.amount(r, this.snapped ? s.guide : m.y - this.tilt(m, 0), m); }
      g.ui.cursorLabel(this.n ? this.label(this.off, !this.snapped) : null);
    } else {
      // the golden bar lies on the lock you point at, exactly where it would be cut
      const pony = st.soort === 'pony', len = pony ? st.ponylang : st.laaglang, now = performance.now(); if (now > this.pt || this.barLen !== len) { this.pt = now + 60; this.barLen = len; this.spot = g.hair.along(c.hit, len / 100); }
      if (pony) { this.browLine(c); this.had = false; g.ui.cursorLabel(t(g.who.spring ? 'unit.longCurl' : 'unit.long', { x: num(len, 1) }) + (this.aside ? t('unit.aside') : '')); return; }   // the fringe is combed forward first: the line shows where its ends will be
      const q = this.spot; if (q?.p) { const w = pony ? .045 : .035; g.props.bar(g.props.line, q.p.clone().addScaledVector(c.right, -w).addScaledVector(c.fwd, -.006), q.p.clone().addScaledVector(c.right, w).addScaledVector(c.fwd, -.006)); } else g.props.line.visible = false; this.had = false;
      g.ui.cursorLabel(q?.short ? t('unit.short') : t('unit.long', { x: num(len, pony ? 1 : 0) }));
    }
  }
  // What typically comes off at this height: the same number as the slider, or less where this side was cut before. One long lock does not count.
  amount(r, y, p) { if (!r.n || r.mid === 0) return 0; const want = Math.max(0, y - this.base()), done = this.g.s.sectors[this.side(p)] != null; return done && r.mid != null && r.mid < want - .012 ? Math.min(want, Math.max(r.mid, r.high ?? 0)) : want; }
  side(p) { return (Math.round(Math.atan2(p.x - this.g.headC.x, p.z - this.g.headC.z) / (Math.PI / 6)) + 12) % 12; }
  // The golden line itself can be taken hold of, also in a gap between two locks or just beside her hair.
  get drawn() { return this.st.soort === 'pony' ? this.brow?.ends : this.st.soort === 'recht' && this.tag ? this.g.props.guide.userData.ends : null; }
  barHit(ray, c, on, hold = 30) { if (this.st.soort === 'pony') { const m = this.g.headC.clone(), a = this.g.s.chair || 0, f = V(Math.sin(a), 0, Math.cos(a)); if (f.dot(c.fwd) > -.35) return null; m.addScaledVector(f, .1); const p = ray.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(f, m), V()); return p && ((this.onBrow(p, c) && p.y > m.y + .012) || this.onBar(p, c) || on?.d < hold) ? { point: p, normal: f, section: null, zone: 0, bar: true } : null; }
    const s = this.g.s, o = this.mid; if (this.st.soort !== 'recht' || s.guide == null || !this.tag || !o) return null; if (!on || on.d > hold) return null; const n = V().copy(c.fwd).setY(0).normalize(), q = on.p.clone(); q.y = this.tilt(q, s.guide); return { point: q, normal: n.negate(), section: null, zone: 5, bar: true }; }
  label(off, free) { return off < .004 ? null : t(free ? 'unit.offHere' : 'unit.off', { x: num(Math.round(off * 200) / 2, 1) }); }
  // is this place on her forehead, as you see it from the front? Only there a fringe can be cut.
  onBrow(p, c) { const g = this.g, o = g.headC, u = V().copy(p).sub(o).dot(V().copy(c.right).setY(0).normalize()), y = p.y - o.y; return Math.abs(u) < .098 && y > -.045 && y < .135; }
  // The fringe: as long as nobody points at it, the golden bar waits on her forehead at the chosen length, with the scissors next to it.
  // Once the fringe is cut her face is free again, until the player points at her forehead or changes the length.
  browLine(c) {
    this.brow = null; const { g, st } = this; if (st.soort !== 'pony' || (g.stroke && !this.live?.seek) || (g.s.n.fringe && !this.overBrow && g.t > (this.browTill || 0))) return; const o = g.headC, a = g.s.chair || 0, f = V().set(Math.sin(a), 0, Math.cos(a)); if (f.dot(c.fwd) > -.5) return;   // only when her face is towards you
    const m = V().copy(o).addScaledVector(f, .115).setY(this.browY()), w = V().copy(c.right).multiplyScalar(this.aside ? .085 : .05); g.props.bar(g.props.line, m.clone().sub(w), m.clone().add(w)); this.brow = { m, ends: [m.clone().sub(w), m.clone().add(w)], tag: m.clone().addScaledVector(c.right, this.aside ? .11 : .085) };   // hair that will fall beside her face: the line reaches to there
  }
  drawGuide(c) {
    const s = this.g.s, P = this.g.props; if (this.st.soort !== 'recht' || s.guide == null) { P.guide.visible = false; this.tag = null; this.browLine(c); return; }
    this.brow = null;   // the scissors wait at this line now, no longer beside her forehead
    // the line lies on the hair, so what you see is where the scissors go
    const o = this.g.headC, to = V().set(-c.fwd.x, 0, -c.fwd.z); if (to.lengthSq() < .01) to.set(0, 0, -1); to.normalize(); const now = performance.now(), key = s.guide.toFixed(3) + Math.round(Math.atan2(to.x, to.z) * 12);
    if (now > (this.reachAt || 0) || this.reachKey !== key) { this.reachAt = now + 400; this.reachKey = key; const r = this.g.hair.reach(s.guide, to, o) ?? this.g.hair.reach(this.ends() + .02, to, o); this.reachTo = r == null ? this.reachTo ?? .11 : r + .004; } this.depth = this.depth == null ? this.reachTo : this.depth + (this.reachTo - this.depth) * .25;
    const mid = this.mid = V().set(o.x, s.guide, o.z).addScaledVector(to, this.depth), d = this.dirLine(c.right); P.bar(P.guide, mid.clone().addScaledVector(d, -.2), mid.clone().addScaledVector(d, .2)); this.tag = mid.clone().addScaledVector(d, .2);
  }

  // ---- drag ----
  // Far above the golden line the first stroke only shows what would come off there. Whoever means it does it again.
  tooHigh(c) {
    const g = this.g, s = g.s; if (s.guide == null) return false; const { c: m } = this.lineAt(c.hit, c.right); if (this.snapped) return false; const y = m.y - this.tilt(m, 0); if (y - s.guide < FAR || (this.warned != null && Math.abs(y - this.warned) < .04)) return false;
    this.warned = y; g.nudge('bigCut', { x: num((y - this.base()) * 100, 0) }); return true;
  }
  start(c) {
    const g = this.g, st = this.st, s = g.s; if (!c.hit) return false; if (st.soort === 'recht' && !c.hit.near && this.tooHigh(c)) return false; if (!c.hit.near) this.warned = null; const L = this.live = { mode: st.soort, x0: c.sx, cut: 0, n: 0, sum: 0, max: 0, f: 0, wait: 0 };
    if (st.soort === 'recht') {
      const { c: m, d } = this.lineAt(c.hit, c.right); L.y = m.y; L.d = d; L.o = m.clone(); L.last = m.clone(); L.u = 0; L.right = c.right.clone(); L.fwd = c.fwd.clone(); L.y0 = this.snapped ? g.s.guide : m.y - (this.tilt(m, 0)); L.was = [s.lineY, s.below0, s.sides0, s.sidesNow]; if (s.below0 == null || s.lineY == null || Math.abs(s.lineY - L.y0) > .02) { s.lineY = L.y0; const b = g.hair.below(L.y0, g.headC); s.below0 = b?.left ?? null; s.sides0 = b?.sides || null; s.sidesNow = null; s.tried = {}; }
      L.snap = this.snapped; L.off = this.off; L.asked = this.snapped && !g.wishOf.shoulder && s.wishY === s.guide; L.sx = c.sx; L.sy = c.sy; L.beside = !!c.hit.near && !this.snapped;
    } else {
      const pony = st.soort === 'pony'; L.zone = pony ? 0 : c.hit.zone; L.at = c.hit.point.clone(); L.len = (pony ? st.ponylang : st.laaglang) / 100;
      // the fringe is cut from the front, with her face in sight
      if (pony) { if (!this.sees('front', .35)) { this.live = null; g.view('front', .8); g.hold(1.1); g.nudge('fringeFront'); return false; } L.seek = true; L.at = L.from = this.onFace(c); L.x0 = c.sx; return true; }
      return this.lock(L, c);
    }
    g.props.done.visible = false; return true;
  }
  // The lock is taken up and the cut can begin. For the fringe this waits until the stroke meets the golden line on her forehead.
  lock(L, c) {
    const g = this.g, st = this.st, pony = L.mode === 'pony';
    const short = !pony && g.hair.short(c.hit.point), off = !pony && !short && !g.s.free && !!g.wishOf?.stijl && L.len <= .12;   // off: long hair that becomes a short cut goes in big locks
    const sec = g.hair.section(pony ? 0 : { point: c.hit.point, width: off ? .09 : .068, height: off ? .085 : .06, foot: short || off ? g.hair.toHead(c.hit.point.clone()) : undefined }), F = sec != null && this.raise(sec, pony ? 38 : st.lift === 'laagt' ? 45 : 90, L.len); if (!F) { if (sec != null) g.hair.release(sec); this.live = null; g.nudge('notCut'); return false; }
    L.seek = false; L.even = short || off; L.sec = sec; L.dir = F.direction.clone(); L.side = F.across.clone(); if (L.side.dot(c.right) < 0) L.side.negate(); L.mid = F.centre.clone().addScaledVector(L.dir, L.len); L.half = (F.width || .1) / 2 + .02;
    if (pony) { const a = st.hoek * Math.PI / 180; L.side.addScaledVector(UP, Math.tan(a)).normalize(); }
    L.own = [L.mid, L.mid.clone().add(L.dir), L.mid.clone().add(L.side)].map(v => g.hair.toHead(v.clone())); L.pre = this.liftBlade(0, 1); L.t = L.path = 0; L.sx = c.sx; L.sy = c.sy; g.sfx('comb_smooth', .6);
    g.props.done.visible = false; return true;
  }
  // Where the pointer is on her face, seen from the front: u to the side and y above the middle of her head, in metres.
  onFace(c) {
    const g = this.g, cam = g.camera, o = g.headC, a = g.s.chair || 0, f = V(Math.sin(a), 0, Math.cos(a)), d = V(c.sx / innerWidth * 2 - 1, 1 - c.sy / innerHeight * 2, .5).unproject(cam).sub(cam.position), n = d.dot(f); if (Math.abs(n) < 1e-6) return null;
    const p = d.multiplyScalar((V().copy(o).addScaledVector(f, .1).sub(cam.position).dot(f)) / n).add(cam.position).sub(o); return { u: p.x * f.z - p.z * f.x, y: p.y };
  }
  // Does the stroke from p to q meet the fringe line, between her temples? Along the line counts as well. Hair beside her cheek never does,
  // and a stroke from high to low only does in the middle of her forehead: at the ends of the line it is about the hair beside her face.
  crosses(p, q, along, wide = TEMPLE) {
    if (!p || !q) return false; const y = this.fringeY(), a = p.y - y, b = q.y - y;
    if (a * b <= 0 && a !== b && Math.abs(p.u + (q.u - p.u) * a / (a - b)) < wide) return true; return !!along && Math.abs(b) < .016 && Math.abs(q.u) < TEMPLE;
  }
  // Lifts a lock as high as asked, or as high as it stays in the picture: the hands and scissors must be in sight.
  raise(sec, angle, len) {
    const g = this.g, cam = g.camera, v = V(), M = g.ui.rand, top = 1 - 2 * (M ? M.top + 6 : 104) / innerHeight, low = -1 + 2 * (M ? 30 : 150) / innerHeight, wide = 1 - (M ? 2 * M.right : 90) / innerWidth; let F = null;
    for (let a = angle; a >= 25; a -= 7) { F = g.hair.lift(sec, a); if (!F) return null; v.copy(F.centre).addScaledVector(F.direction, len + .015).project(cam); if (v.y < top && v.y > low && Math.abs(v.x) < wide && v.z < 1) return F; if (a > 25 && a - 7 < 25 && a !== 25) a = 32; }
    return F;
  }
  // She looks around while the lock is held up, and the lock goes with her head. So do the hands and the scissors: their place is kept on her head, not in the room.
  follow(L) { if (!L.own) return; const [m, d, s] = L.own.map(v => this.g.hair.toWorld(v.clone())); L.mid.copy(m); L.dir.copy(d.sub(m)); L.side.copy(s.sub(m)); L.pre = this.liftBlade(0, 1); }
  liftBlade(f0, f1) { const L = this.live, a = L.mid.clone().addScaledVector(L.side, -L.half + 2 * L.half * f0), b = L.mid.clone().addScaledVector(L.side, -L.half + 2 * L.half * f1), n = L.dir.clone(); return { a, b, normal: n, reach: .05 }; }

  move(c) {
    const L = this.live; if (!L) return; if (L.mode === 'recht') { this.track(c); return; }
    if (L.seek) { const q = this.onFace(c), from = L.from ||= q, steep = !!(q && from) && Math.abs(q.y - from.y) > Math.abs(q.u - from.u), on = this.crosses(L.at, q, !steep && Math.abs(c.sx - L.x0) > 10, steep ? MIDDLE : TEMPLE); if (q) L.at = q; if (on) { L.x0 = c.sx - Math.sign(c.sx - L.x0); if (!this.lock(L, c)) this.g.endStroke(true); } return; }
    const dx = c.sx - L.sx, dy = c.sy - L.sy; L.path += Math.hypot(dx, dy); L.sx = c.sx; L.sy = c.sy; if (!L.sgn && L.path > 8) L.sgn = Math.abs(c.sx - L.x0) > 4 ? Math.sign(c.sx - L.x0) : 1; L.want = Math.min(1, Math.max(L.want || 0, (L.path - 6) / (AANRAAK ? 120 : 170))); this.fwd = c.fwd;
  }
  // The lock comes up first, then the scissors go through it. Called every frame, also after letting go.
  update(dt) {
    const g = this.g, L = this.live; if (!L || L.mode === 'recht' || !L.pre) return; this.follow(L); dt = Math.min(dt, .05); const age = g.hair.clock - (L.clock ?? g.hair.clock); L.clock = g.hair.clock; L.t += L.done == null && L.t < LIFT ? age : dt; if (L.t >= LIFT && !L.up) { if (!g.hair.isUp(L.sec, L.dir) && (L.wait = (L.wait || 0) + age) < 1.2) { L.t = LIFT - .001; return; } L.up = true; } if (L.done != null) { L.done -= dt; if (L.done <= 0) g.endStroke(false); return; }
    if (L.t < LIFT) return; if (!L.shown) { L.shown = true; g.hair.preview(L.pre); } g.props.bar(g.props.line, L.pre.a, L.pre.b); if (L.auto) L.want = Math.min(1, (L.want || 0) + dt * (AANRAAK ? 4 : 2.4)); if (!(L.want > 0)) return; L.sgn ||= 1;
    if (L.want - L.f > .085 || (L.want === 1 && L.f < 1)) { const n = Math.min(1, L.f + .1), k = L.sgn > 0 ? [L.f, n] : [1 - n, 1 - L.f]; this.snip(this.liftBlade(k[0] - .01, k[1] + .01), L.sec, L.mode === 'laagjes' ? .022 : .003, L.even ? { even: L.len, lo: k[0] <= .001, hi: k[1] >= .999 } : null); L.f = n; const w = this.liftBlade(...(L.sgn > 0 ? [0, n] : [1 - n, 1])); g.props.bar(g.props.done, w.a, w.b); if (n >= 1) { g.hair.preview(null); if (L.auto) L.done = AANRAAK ? .2 : .35; } }
  }
  // let go before the lock was through? Then the game finishes it.
  busy() { const L = this.live; if (!L || L.mode === 'recht' || L.seek || L.done <= 0) return false; if (L.f >= 1) { if (L.done == null) L.done = .3; } L.auto = true; return true; }
  // where the scissors are while a lock is held up
  toolAt() { const L = this.live; if (!L?.pre) return null; const q = L.sgn < 0 ? 1 - L.f : L.f, sg = L.sgn || 1; return { p: L.pre.a.clone().lerp(L.pre.b, L.t < LIFT ? .5 - sg * .5 : q), dir: L.side.clone().multiplyScalar(-sg), up: L.dir }; }
  track(c, reset) {
    const g = this.g, L = this.live, p = c.world.clone(); p.y = this.tiltFrom(p, L); if (reset) { L.last.copy(p); L.o.copy(p); return; }
    // begun beside her hair: only a stroke that comes into it cuts, from there on. Straight down along her hair is not a cut either.
    if (L.beside) { if (!c.hit || c.hit.near) return; const s = g.s; [s.lineY, s.below0, s.sides0, s.sidesNow] = L.was; this.live = null; this.start(c); return; }
    if (!L.aside) { const x = Math.abs(c.sx - L.sx), y = Math.abs(c.sy - L.sy); L.far = Math.max(L.far || 0, x, y); if (x < 5 || y > x * 1.7) return; L.aside = true; }
    const du = V().copy(p).sub(L.last); const l = du.length(); g.props.bar(g.props.line, p.clone().addScaledVector(L.d, -.05), p.clone().addScaledVector(L.d, .05));
    L.tip = p; if (l < STEP) return; const k = Math.min(6, Math.floor(l / STEP)); for (let i = 0; i < k; i++) { const a = L.last.clone(), b = i === k - 1 ? p.clone() : a.clone().addScaledVector(du, 1 / k); const e = V().copy(b).sub(a).normalize().multiplyScalar(.0025); const r = this.snip(this.blade(a.clone().sub(e), b.clone().add(e), c.fwd)); L.last.copy(b); L.dist = (L.dist || 0) + a.distanceTo(b); if (r.n) this.sector(b); }
  }
  tiltFrom(p, L) { const a = this.st.hoek * Math.PI / 180; if (!a) return L.y; const u = (p.x - L.o.x) * L.right.x + (p.z - L.o.z) * L.right.z; return L.o.y + Math.tan(a) * u; }
  sector(p) { this.g.s.sectors[this.side(p)] = p.y; }
  // the honest measure of "all the way round": the share of the hair below the line that is still there, and on which side it hangs
  leftOver() { const s = this.g.s, b = s.guide != null && s.below0 ? this.g.hair.below(s.guide, this.g.headC) : null; s.rest = b ? Math.min(1, b.left / s.below0) : 0; s.restAz = b && s.rest > .07 ? b.az : null;
    // one side that was forgotten is not hidden by all the sides that are done
    s.sidesNow = b?.sides || null; const l = b?.sides && s.sides0 ? b.sides.map((n, q) => [s.sides0[q] > 5 && n > 3 ? n / s.sides0[q] : 0, q]).sort((x, y) => y[0] - x[0])[0] : null; s.sideLeft = l && l[0] > .4 ? l[1] : null; if (s.sideLeft != null) s.restAz = s.sideLeft * Math.PI / 4; }
  // The player cut along this side. What lies far out on her shoulder, just past the drag, goes along; a side that was hardly touched waits for a second go.
  along(L) {
    const g = this.g, s = g.s, h = g.headC, now = s.sidesNow, was = s.sides0; if (!now || !was || Math.abs(this.st.hoek) > .5 || Math.abs(L.y0 - s.guide) > .001) return false; const p = g.camera.position, me = Math.atan2(p.x - h.x, p.z - h.z); let n = 0;
    for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4, e = Math.atan2(Math.sin(a - me), Math.cos(a - me)); if (!now[q] || Math.abs(e) > .85) continue; const go = (s.tried ||= {})[q] = (s.tried[q] || 0) + 1; if (now[q] > was[q] * .6 && go < 2) continue; const m = V(h.x + Math.sin(a) * .2, s.guide, h.z + Math.cos(a) * .2), u = V(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(.17); g.hair.cut({ a: m.clone().sub(u), b: m.clone().add(u), normal: V(0, 1, 0), reach: .17 }, null, .003); n++; }
    return n > 0;
  }
  roundDone() { const s = this.g.s; return s.below0 ? Math.min(s.sideLeft == null ? 1 : .96, (1 - s.rest) / .85) : Math.min(1, Object.keys(s.sectors).length / 9); }
  // Curls that fall in front of her face after all belong to the fringe: they end at the same line.
  faceFree(y, tilt = 0) {
    const g = this.g, o = g.headC, a = g.s.chair || 0, f = V(Math.sin(a), 0, Math.cos(a)), r = V(f.z, 0, -f.x), m = o.clone().addScaledVector(f, .125), d = r.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(UP, Math.sin(tilt)), n = UP.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(r, -Math.sin(tilt)); m.y = o.y + y - .002; g.hair.cut({ a: m.clone().addScaledVector(d, -.056), b: m.clone().addScaledVector(d, .056), normal: n, reach: .04 }, null, .004);
  }
  // Layers belong all round her head as well. One lock does its own side and more than half of the sides next to it. Side 0, before her face, is the fringe.
  layered(p) {
    const s = this.g.s, l = s.layerSides ||= Array.from({ length: 8 }, (_, q) => (q ? 0 : null)); if (p) { const h = this.g.headC, az = Math.atan2(p.x - h.x, p.z - h.z) - (s.chair || 0), up = Math.hypot(p.x - h.x, p.z - h.z) < .055; for (let q = 1; q < 8; q++) { const e = Math.abs(Math.atan2(Math.sin(az - q * Math.PI / 4), Math.cos(az - q * Math.PI / 4))) / (Math.PI / 4); l[q] = Math.min(1, l[q] + (up ? .4 : Math.max(0, Math.min(1, 1.6 - e)))); } }
    s.prog.laag = Math.min(1, l.reduce((a, v) => a + (v == null ? 0 : Math.min(1, v / .72)), 0) / 7 / .94);
  }
  // hair that was clipped up while the rest got its layers still has none
  bareLayer(clips) { const s = this.g.s, h = this.g.headC; if (!s.layerSides || !s.n.layers) return; for (const c of clips) { if (!c.p) continue; const p = this.g.clipPos(c), az = Math.atan2(p.x - h.x, p.z - h.z) - (s.chair || 0), q = (Math.round(az / (Math.PI / 4)) + 8) % 8; for (const i of q ? [q] : [1, 7]) s.layerSides[i] = 0; } this.layered(); }
  // The player went all the way round: the few hairs that still hang below the line go along, so nobody has to hunt for the last lock.
  tidy() {
    const s = this.g.s; if (s.guide == null || !s.rest || s.rest > .2) return; if (!this.level(s.guide)) return; this.leftOver(); s.ends = s.base = null; s.restAz = null; this.sync(); this.g.later(1.6, () => { if (s === this.g.s && !this.g.stroke) this.trim(); });
  }
  // cuts everything that hangs below the golden line, all round at once
  level(y, clean) { const h = this.g.headC; if (Math.abs(this.st.hoek) > .5) return false; this.g.hair[clean ? 'cutClean' : 'cut']({ a: V(h.x - .36, y, h.z), b: V(h.x + .36, y, h.z), normal: V(0, 1, 0), reach: .36 }, null, .003); return true; }
  // Hair that lay on her shoulder or was combed to one side hangs lower once it has fallen straight. A hairdresser takes those ends along; so does the game, when the hair has moved: leaving the step, after drying, before the mirror.
  trim() { const s = this.g.s; if (!(s.prog.rondom >= .999) || s.lineY == null || s.clips.length || s.n.clip) return; const b = this.g.hair.below(s.lineY, this.g.headC);
    // no lock hangs too low, but one single hair can: it is not counted as a lock, and still goes along
    if (this.level(b?.left ? s.lineY : s.lineY - .012, !s.cape || this.g.step.id !== 'knippen')) s.ends = null; }
  settle(t = 1.2) { const s = this.g.s; if (!(s.prog.rondom >= .999) || this.settling) return; this.settling = true; this.g.later(t, () => { this.settling = false; if (s === this.g.s && !this.g.stroke) this.trim(); }); }
  // A clipped lock was let loose after the line was cut: it still has its old length, so the round goes on with this lock.
  loose() { const s = this.g.s; if (!s.lineCuts || s.guide == null) return; if (s.clips.length && s.prog.rondom >= .999) return;
    // the cutting step was left with this lock still up: the player is busy with something else now, so the ends are taken along without a word
    if (this.g.step.id !== 'knippen' && s.prog.rondom >= .999) return this.settle(1.7);
      // first all clips out, then one last round
    s.below0 = null; s.prog.rondom = 0; s.restAz = null; s.sectors = {}; this.g.later(1.5, () => { const b = s.below0 == null && s === this.g.s && this.g.hair.below(s.guide, this.g.headC); s.ends = s.base = null; if (b) { if (b.left > 3) { s.tried = {}; s.below0 = b.left; s.sides0 = b.sides; s.lineY = s.guide; s.ends = s.base = b.end; this.leftOver(); } else { s.rest = 0; s.prog.rondom = 1; } } this.sync(); this.g.ui.refreshSteps(); }); }
  // -1 or 1: which way to turn to get to the hair that is left, 0 when it is in front of you
  // directions round her where the running task still has work; null when it does not matter where
  left() { const s = this.g.s, id = this.g.task?.id, one = a => (a == null ? null : [a]), to = { rondom: () => one(s.restAz), smeren: () => s.dye.bare, laag: () => (s.layerSides || []).map((v, q) => [v, q]).filter(x => x[0] != null && x[0] < .72).map(x => x[1] * Math.PI / 4 + (s.chair || 0)), krulrond: () => s.curlBare, wash: () => open(s, this.g.coverKey), omrond: () => one(s.shapeAz), uitkam: () => s.flatSides, ontwar: () => s.tangles.filter(q => q.v > 0).map(q => q.a), los: () => s.twists.map(q => Math.atan2(q.p[0] - this.g.headC.x, q.p[2] - this.g.headC.z)), losklem: () => this.g.clipSides(), stijl: () => one(styleRest(s)) }[this.g.coverKey ? 'wash' : id]?.() ?? null; return to; }
  restSide() { const to = this.left(); if (!to?.length) return 0; const a = this.turnTo(to); return Math.abs(a) < .65 ? 0 : Math.sign(a); }
  // how far to turn to the nearest of these directions round her head
  turnTo(to) { const p = this.g.camera.position, h = this.g.headC, me = Math.atan2(p.x - h.x, p.z - h.z); let a = 9; for (const t of to) { const e = Math.atan2(Math.sin(t - me), Math.cos(t - me)); if (Math.abs(e) < Math.abs(a)) a = e; } return a; }
  snip(bl, sec, ragged, more) {
    const g = this.g, L = this.live, r = g.hair.cut(bl, sec, ragged, more); g.act(1); L.cut++;
    if (r.n) { L.n += r.n; L.sum += r.removed * r.n; L.max = Math.max(L.max, r.max || r.removed); g.sfx(g.s.wet > .3 ? 'snip_wet' : 'snip_dry', Math.min(1, .35 + r.n / 250), bl.a); g.s.floor += r.n / 40; g.s.neck = Math.min(1, g.s.neck + .02); if (r.removed > .06) g.sfx('hair_fall', .5, bl.a); }
    else g.sfx('snip_empty', .4, bl.a); return r;
  }
  end(c) {
    const g = this.g, s = g.s, L = this.live; if (!L) return 0; if (L.beside) this.warned = null;
    if (L.mode === 'recht' && !L.cut && c && L.snap && !(L.far > 12) && g.task !== CLIPS) { const p = L.o, a = p.clone().addScaledVector(L.d, -.011), b = p.clone().addScaledVector(L.d, .011); if (this.snip(this.blade(a, b, c.fwd)).n) this.sector(p); L.dist = .02; }
    // the last bit of the stroke, shorter than one snip, belongs to it as well
    if (L.mode === 'recht' && c && L.tip && L.tip.distanceTo(L.last) > .004) { const a = L.last.clone(), b = L.tip; if (this.snip(this.blade(a, b, c.fwd)).n) this.sector(b); L.dist = (L.dist || 0) + a.distanceTo(b); L.last.copy(b); }
    if (L.sec != null) { g.hair.preview(null); g.hair.release(L.sec); if (L.mode === 'pony' && L.n) { g.hair.fringeForward(); for (const w of [.55, 1.05]) g.later(w, () => { if (s === g.s && !this.live && s.n.fringe) { g.hair.fringeForward(); if (w < 1) g.sfx('comb_smooth', .4); else g.saveSoon(); } });   // once the lock has come down: comb it over her forehead, where a fringe belongs
      if (g.who.spring) { const y = this.fringeY(), tilt = this.st.hoek * Math.PI / 180; for (const w of [1.1, 2.4]) g.later(w, () => { if (s === g.s && !g.stroke && s.n.fringe) this.faceFree(y, tilt); }); } } else this.fall(L); }
    this.live = null; g.props.done.visible = g.props.line.visible = false; this.pt = 0; if (!L.n && L.mode === 'laagjes' && L.cut && s.n.layers) { this.layered(L.at); g.nudge('hasLayers'); return 0; }   // this lock came along with the one next to it: its side is done
    if (L.seek) { if (c) g.nudge('fringeBrow'); return 0; }
    if (!L.n) { if (L.was) [s.lineY, s.below0, s.sides0, s.sidesNow] = L.was; if (L.cut) g.nudge('notCut'); else if (L.mode === 'recht') g.nudge(g.task === CLIPS ? 'clipMiss' : 'aside'); return 0; }
    // what it did to her
    const avg = L.sum / L.n; s.n.cuts++; s.ends = null; s.removedMax = Math.max(s.removedMax, avg);
    if (L.mode === 'recht') { s.guide = L.y0; s.hem = Math.min(this.ends(), L.y0);   // shorter hair springs up a little, that was not cut off
      s.prog.lijn = Math.min(1, (s.prog.lijn || 0) + L.dist / .14); this.leftOver(); if (this.along(L)) this.leftOver(); s.prog.rondom = this.roundDone(); s.lineCuts = (s.lineCuts || 0) + 1; if (s.prog.rondom >= .999 && s.rest < .07) s.base = null; this.sync(); }   // all the way round: from here on the slider counts from the new ends
    if (L.mode === 'laagjes') { s.n.layers++; s.layerZones[L.zone] = 1; s.layerCuts = (s.layerCuts || 0) + 1; this.layered(L.at); }
    if (L.mode === 'pony') { s.n.fringe++; s.prog.pony = 1; }
    const F = g.guest, tot = s.hem != null ? s.hem - (s.ends0 ?? s.hem) : 0; if (L.mode === 'pony') F.on(this.aside ? 'fringeSide' : L.len < (g.who.spring ? .115 : .06) ? 'fringeShort' : 'fringe'); else if (L.mode === 'laagjes') F.on('layers'); else if (g.wishOf.strict && tot > g.wishOf.off / 100 + .035) F.on('tooMuch'); else if (!L.asked && (L.off || avg) > BIG) F.on(g.wishOf.bold ? 'cutLargeOk' : 'cutLarge'); else F.on((s.n.cuts === 1 ? ['cutFirst', 'cutFirstBig'] : ['cutSmall', 'cutMuch'])[(L.off || avg) > MUCH ? 1 : 0]); if ((L.mode === 'recht' && !L.asked && avg > BIG) || (L.mode === 'pony' && L.len < (g.who.spring ? .115 : .06))) { if (!s.undoTip) { s.undoTip = true; g.nudge('undoTip'); } }
    return L.n;
  }

  // a lock that is let go gets a comb through it on the way down, so that it falls smooth over the rest
  // The lock is combed down on its own side. Not at the front or on top of her head: combing down there would lay the hair over her forehead, and it falls back along the parting by itself.
  fall(L) { const g = this.g, s = g.s, o = g.headC, top = L.mid.clone().addScaledVector(L.dir, -L.len), out = top.clone().sub(o).setY(0); if (!g.who.spring) { const c = g.s.chair || 0, f = out.x * Math.sin(c) + out.z * Math.cos(c); if (f > .015 || top.y - o.y > .065) return; } if (out.lengthSq() < 1e-4) out.copy(L.dir).setY(0); out.normalize(); for (const [k, w] of [.25, .5, .8, 1.15].entries()) g.later(w, () => { if (g.stroke || g.s !== s) return; let a = top.clone().addScaledVector(out, .02); for (let i = 0; i < 5; i++) { const b = o.clone().addScaledVector(out, .1 + .012 * i).setY(a.y - .055); g.hair.comb(b, b.clone().sub(a).normalize(), L.half + .02, .5 + k * .1, a); a = b; } }); }

  // ---- point cutting: small slanted nicks in the last centimetres ----
  pointStart(c) { if (!c.hit) return false; const g = this.g; const a = c.hit.point.clone().addScaledVector(c.right, -.02), b = c.hit.point.clone().addScaledVector(c.right, .02), r = g.hair.probe(this.blade(a, b, c.fwd)); const tip = g.hair.lockLine(c.hit)?.at(-1)?.p.y, fringe = c.hit.zone === 0 && g.s.n.fringe > 0, off = tip == null ? r.removed || 0 : Math.max(0, c.hit.point.y - tip); this.live = { mode: 'punten', end: c.hit.point.y - off, last: c.hit.point.clone(), n: 0, reach: fringe ? .022 : .075 }; if (off > (fringe ? .06 : .09)) g.nudge('ends'); return true; }
  pointMove(c) { const g = this.g, L = this.live, p = c.world; if (!L || p.distanceTo(L.last) < .009) return; const d = g.s.set.punten.diep / 100, y = L.end + d * (.1 + Math.random() * .5), a = p.clone().addScaledVector(c.right, -.007), b = p.clone().addScaledVector(c.right, .007); a.y = y; b.y = y - d * .35; const r = g.hair.cut(this.blade(a, b, c.fwd, L.reach), null, d); L.last.copy(p); L.n += r.n; g.act(1); g.sfx(r.n ? (g.s.wet > .3 ? 'snip_wet' : 'snip_dry') : 'snip_empty', .3, a); if (r.n) { g.s.n.point++; g.s.floor += .4; g.guest.on('point'); } g.work('zacht', { ...c, fresh: 1 }); }
  pointEnd() { const n = this.live?.n || 0; this.live = null; this.g.s.ends = null; return n; }
  drop() { if (this.live?.sec != null) this.g.hair.release(this.live.sec); this.live = null; this.g.hair.preview(null); this.g.props.hideLines(); this.g.ui.cursorLabel(null); }
}
