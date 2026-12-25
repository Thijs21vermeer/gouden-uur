// Cutting a round shape. The golden line is the outline of an egg shape round her head, as you see it from where you stand; whatever sticks out can go.
// Dragging along the outline or over the hair trims to that shape, so the round becomes even all the way round. Used by the shaping scissors and by the clippers ("omtrek").
// Short hair (who.shape.short) lies along the head: there the line follows the skin and says how long the hair may stay, at least `floor`, softly shorter to the ears and the nape. Strokes and count use the same sum (src/hair: crop).
//   s.shape0  how far her hair reached when the line was laid (in units of the egg)      s.shapeK  the line       s.shapeRest  share that still sticks out      s.shapeAz  where
import * as THREE from 'three';
import { t, num } from '../ui/text.js';
import { tick } from './feel.js';
import { alongShape } from './fade.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), LOOSE = .035;
export class Shape {
  constructor(g) { this.g = g; this.live = null; this.tag = null; this.c = V(); this.r = V(); this.at = 0; }
  get E() { return this.g.who.shape || { c: [0, 1.262, -.012], r: [.15, .16, .158] }; }
  get R() { const r = this.E.r; return (r[0] + r[1] + r[2]) / 3; }
  get holds() { return this.g.tool === 'vorm' || (this.g.tool === 'tondeuse' && this.g.s.set.tondeuse.manier === 'omtrek' && alongShape(this.g)); }
  // ---- short hair ----
  get short() { const q = this.g.who.shape?.short; return q && (!q.wish || this.g.wishOf.stay) ? q : null; }   // wish: only for a look that says how much stays, the other looks keep the round outline
  get stays() { const s = this.g.s; return Math.max(this.short.floor, (s.shapeK ?? s.shape0 ?? 1) * this.R); }   // metres that stay on the crown
  offFor(cm) { return Math.max(.5, Math.round((this.g.s.shape0 * this.R * 100 - cm) * 10) / 10); }                 // so much has to come off to leave this
  // what the mirror card calls it
  word() { const s = this.g.s; return this.E.short && !(s.prog.omrond >= 1) && (s.shapeRest ?? 1) > .27 ? 'some' : this.short ? 'short' : 'shape'; }
  gap(p) { return this.g.hair.overSkin(p, this.stays, this.short); }
  // the place on the line in this direction from the middle of the head; `from` is a first guess of how far
  onLine(dir, from = .09) { const p = V(); let r = from; for (let i = 0; i < 14; i++) { const h = this.gap(p.copy(this.c).addScaledVector(dir, r)); r -= h; if (Math.abs(h) < 4e-4 || r < .02 || r > .24) break; } r = Math.min(.2, Math.max(.05, r)); return { r, point: p.copy(this.c).addScaledVector(dir, r) }; }
  probeShort(rc) {
    const { origin: o, direction: d } = rc.ray, p = V(); let t = Math.max(0, this.c.clone().sub(o).dot(d) - .24), b = 9, q = null; const end = t + .48; for (let i = 0; i < 60 && t < end; i++) { const h = this.gap(p.copy(o).addScaledVector(d, t)); if (h < b) { b = h; q = p.clone(); } if (h < 8e-4) break; t += Math.max(h * .85, 1e-3); }
    if (!q || b > .04) return null; const side = b >= 8e-4, u = q.clone().sub(this.c); if (side) q = this.onLine(u.clone().normalize(), u.length()).point; u.divide(this.r).normalize(); if (!this.g.hair.grows(q, .034)) return null; return { point: q, normal: u.clone().divide(this.r).normalize(), u, side, section: null, zone: 1 };
  }
  // the line as you see it: in every direction on the screen the place where head and hair reach farthest
  drawShort() {
    const e = this.g.camera.position.clone().sub(this.c), key = [...e.toArray(), this.stays].map(v => v.toFixed(3)).join(); if (key === this.seen) return this.pts; this.seen = key; const l = e.length(), n = e.clone().divideScalar(l), a = UP.clone().addScaledVector(n, -n.y).normalize(), b = n.clone().cross(a), N = 60, tilt = [-.2, .1, .4, .7], from = tilt.map(() => .1), r = [], w = V();
    for (let i = 0; i <= N; i++) { const f = (i / N - .5) * Math.PI * 1.5; let m = -1, best = null; tilt.forEach((k, j) => { w.copy(a).multiplyScalar(Math.cos(f)).addScaledVector(b, Math.sin(f)).multiplyScalar(Math.cos(k)).addScaledVector(n, Math.sin(k)); const q = this.onLine(w, from[j]); from[j] = q.r; const see = q.r * Math.cos(k) / (l - q.r * Math.sin(k)); if (see > m) { m = see; best = q.point.clone(); } }); r.push(best); }
    return r.map((p, i) => (i && i < N ? p.clone().multiplyScalar(2).add(r[i - 1]).add(r[i + 1]).multiplyScalar(.25) : p)).filter(p => this.g.hair.grows(p, .03));
  }
  hairs() { return this.g.hair.reachOut(this.E); }
  // where the hair ends now: nine out of ten hairs stay inside
  size() { if (this.short) return (this.g.hair.cropTop() || .05) / this.R; const l = this.hairs()?.map(q => q[0]).sort((a, b) => a - b); return l?.length > 40 ? l[Math.floor(l.length * .9)] : 1.25; }
  lay() { const s = this.g.s; if (s.shape0 == null) { s.shape0 = this.size(); if (this.short && this.g.wishOf.stay) s.set.vorm.vormaf = this.offFor(this.g.wishOf.stay); } if (s.shapeK == null) this.setChanged(); }
  setChanged() { const s = this.g.s; if (s.shape0 == null) return; s.shapeK = s.shape0 - s.set.vorm.vormaf / 100 / this.R; s.shapeOver0 = this.been = null; }
  // until the first cut the line belongs to the hair as it stands now: picking out makes it bigger
  refit() { const s = this.g.s; if (s.shapeCuts || this.live) return; s.shape0 = this.size(); this.setChanged(); }
  sync() { const s = this.g.s; if (s.shape0 != null && s.shapeK != null) s.set.vorm.vormaf = Math.max(.5, Math.min(9, Math.round((s.shape0 - s.shapeK) * this.R * 200) / 2)); }
  egg() { const m = this.g.L.client?.headMatrix, { c, r } = this.E; this.c.set(...c); if (m) this.c.applyMatrix4(m); this.r.set(...r).multiplyScalar(this.g.s.shapeK || 1.2); }
  // the point of the outline that belongs to the pointer, and the direction outwards there. null: too far away, or on her face.
  probe(rc) {
    const s = this.g.s; if (s.shapeK == null) this.lay(); this.egg(); if (this.short) return this.probeShort(rc); const o = rc.ray.origin.clone().sub(this.c).divide(this.r), d = rc.ray.direction.clone().divide(this.r), a = d.dot(d), b = o.dot(d), k = o.dot(o) - 1, D = b * b - a * k; let u, side = false;
    if (D > 0) u = o.clone().addScaledVector(d, (-b - Math.sqrt(D)) / a); else { u = o.clone().addScaledVector(d, -b / a); const far = u.length(), slack = Math.max(s.shape0 / s.shapeK, 1) + .22; if (far > slack) return null; u.divideScalar(far); side = true; }
    if (u.length() > 1e-3) u.normalize(); if (u.z > .72 && u.y < .5) return null; const p = u.clone().multiply(this.r).add(this.c), normal = u.clone().divide(this.r).normalize(); if (p.y < 1.15) return null; return { point: p, normal, u, side, section: null, zone: 1 };
  }
  // Taken hold of the drawn outline where no hair is, before her face or low in her neck: the stroke begins there and cuts as soon as it reaches her hair.
  held(q, near) { if (!q || q.d > near) return null; const u = q.p.clone().sub(this.c).divide(this.r).normalize(); return { point: q.p, normal: u.clone().divide(this.r).normalize(), u, side: true, idle: true, section: null, zone: 1 }; }
  // the outline as you see it: the points where the line of sight just touches the egg
  draw() {
    const g = this.g, s = g.s, P = g.props; if (!this.holds || s.shapeK == null) return this.hide(); this.egg(); if (this.short) { const l = this.drawShort(); if (l.length < 4) return this.hide(); this.pts = l; P.outline(l); this.tag = l[Math.round(l.length * .68)]; return; } const e = g.camera.position.clone().sub(this.c).divide(this.r), l = e.length(); if (l < 1.05) return this.hide(); const n = e.clone().divideScalar(l), h = 1 / l, q = Math.sqrt(1 - h * h), a = UP.clone().addScaledVector(n, -n.y).normalize(), b = n.clone().cross(a), pts = [];
    for (let i = 0; i <= 72; i++) { const f = (i / 72 - .5) * Math.PI * 1.62, u = n.clone().multiplyScalar(h).addScaledVector(a, Math.cos(f) * q).addScaledVector(b, Math.sin(f) * q), p = u.multiply(this.r).add(this.c); if (p.y > 1.15) pts.push(p); }
    this.pts = pts; P.outline(pts); const i = pts.reduce((m, p, k) => (p.clone().sub(this.c).dot(g.cam.right) + (p.y - this.c.y) * .9 > pts[m].clone().sub(this.c).dot(g.cam.right) + (pts[m].y - this.c.y) * .9 ? k : m), 0); this.tag = pts[i] || null;
  }
  hide() { this.g.props.outline(null); this.tag = this.pts = this.seen = null; }
  blade(h, dir, half, reach) { const side = dir.clone().addScaledVector(h.normal, -dir.dot(h.normal)); if (side.lengthSq() < 1e-6) side.copy(UP).cross(h.normal); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize(); return { a: h.point.clone().addScaledVector(side, -half), b: h.point.clone().addScaledVector(side, half), normal: h.normal, reach }; }
  hover(c) { const g = this.g; if (g.stroke || this.short) return; const now = performance.now(); if (!c.hit?.normal || !c.hit.u || c.hit.idle) { if (this.had) { g.hair.preview(null); this.had = false; } return; } if (now < this.at) return; this.at = now + 90; g.hair.preview(this.blade(c.hit, c.right, .036, .036)); this.had = true; }

  start(c) { const s = this.g.s; if (!c.hit?.u) return false; this.lay(); if (s.shapeOver0 == null) { s.shapeOver0 = Math.max(this.short ? 400 : 12, this.over().n); s.shapeRest = 1; } this.live = { last: null, n: 0, sum: 0, clip: this.g.tool === 'tondeuse' }; if (!c.hit.idle) this.snip(c.hit, c.right); return true; }
  move(c) { const L = this.live; if (!L || !c.hit?.u) return; if (c.hit.idle) { L.last = null; return; } const d = L.last ? c.hit.point.clone().sub(L.last.point) : null, l = d?.length() ?? 0, step = L.clip ? .026 : .02; if (!d) { this.snip(c.hit, c.right); return; } if (l < step) return; if (l > .16) { L.last = c.hit; return; } const k = Math.min(4, Math.floor(l / step)); for (let i = 1; i <= k; i++) { const h = i === k ? c.hit : { ...c.hit, ...this.onEgg(L.last.point.clone().addScaledVector(d, i / k)) }; this.snip(h, d); } L.last = c.hit; }
  onEgg(p) { if (this.short) { const d = p.clone().sub(this.c), l = d.length(), q = this.onLine(d.divideScalar(l), l).point.clone(), u = q.clone().sub(this.c).divide(this.r).normalize(); return { u, point: q, normal: u.clone().divide(this.r).normalize() }; } const u = p.clone().sub(this.c).divide(this.r).normalize(); return { u, point: u.clone().multiply(this.r).add(this.c), normal: u.clone().divide(this.r).normalize() }; }
  snip(h, dir) {
    const g = this.g, L = this.live, s = g.s, r = this.short ? g.hair.crop(h.point, L.clip ? .032 : .038, this.stays, this.short, L.clip ? .5 : 0) : g.hair.cut(this.blade(h, dir, L.clip ? .04 : .036, .036), null, L.clip ? 0 : .003); L.last ||= h; g.act(1); L.count = (L.count || 0) + 1;
    if (this.E.short && !this.short) (this.been ||= []).push(h.u.clone()); if (r.n) { L.n += r.n; L.sum += r.removed * r.n; if (!L.clip) g.sfx(s.wet > .3 ? 'snip_wet' : 'snip_dry', Math.min(1, .35 + r.n / 250), h.point); s.floor += r.n / 40; s.neck = Math.min(1, s.neck + .02); } else if (!L.clip) g.sfx('snip_empty', .35, h.point);
    if (L.clip) { const q = g.hair.clipper(h.point, dir, 0, 'lijn'); L.n += q; r.n += q; g.loop('clippers_hair', r.n > 0); const key = `${Math.round(Math.atan2(h.u.x, h.u.z) * 2.4)},${Math.round(h.u.y * 2.5)}`, C = s.cells.strak ||= {}, n = C[key] = (C[key] || 0) + 1; if (n < 3) g.work('strak', { fresh: n === 1 ? 1 : .3 }); }
  }
  end() {
    const g = this.g, s = g.s, L = this.live; this.live = null; if (!L) return 0; g.hair.preview(null); this.had = false; if (!L.count) { g.nudge('noHair'); return 0; } if (!L.n) { if (L.clip) return (s.prog.strak || 0) > 0 ? 1 : 0; g.nudge('evenShape'); this.count(); return 0; }
    s.shapeCuts = (s.shapeCuts || 0) + 1; s.n.cuts++; if (L.clip) s.n.shaved = (s.n.shaved || 0) + 1; this.count(); const avg = L.sum / L.n, F = g.guest, done = s.prog.omrond >= 1;
    if (done && !this.said) { this.said = true; F.on('outlineDone'); } else if (L.clip) F.on('crisp'); else if (s.shapeCuts === 1) F.on('cutFirst'); else if (avg > .08) F.on(g.wishOf.bold ? 'cutLargeOk' : 'cutLarge'); else F.on('outline'); return L.n;
  }
  // the player did the round: the few hairs that still stick out go in one breath, along the same line
  finish() { this.egg(); this.rest = []; const N = 110; for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + .5) / N, q = Math.sqrt(1 - y * y), f = i * 2.39996, u = V(Math.cos(f) * q, y, Math.sin(f) * q); if (u.z > .72 && u.y < .5) continue; const point = this.short ? this.onLine(u).point.clone() : u.clone().multiply(this.r).add(this.c); if (point.y >= 1.15) this.rest.push({ point, normal: u.clone().divide(this.r).normalize() }); } }
  update() { if (this.pts && !this.holds) this.hide(); const l = this.rest; if (!l || this.live || this.g.paused) return; for (let k = 0; k < 4 && l.length; k++) { const h = l.pop(); if (this.short) this.g.hair.crop(h.point, .045, this.stays, this.short); else this.g.hair.cut(this.blade(h, h.normal.clone().cross(UP), .045, .045), null, .003); } if (!l.length) { this.rest = null; this.count(); this.g.s.shapeAz = null; } }
  // what still sticks out, and on which side
  over() { if (this.short) { const q = this.g.hair.cropLeft(this.stays, this.short); if (!q || q.n < 100) return { n: 0, az: null }; const m = q.bins.reduce((a, v, i) => (v > q.bins[a] ? i : a), 0); return { n: q.n, az: m * Math.PI / 6 + (this.g.s.chair || 0) }; } const k = this.g.s.shapeK + LOOSE, all = this.hairs() || [], B = this.E.short && this.been?.length ? this.been : null, l = B ? all.filter(([q, x, y, z]) => q <= k || !B.some(u => (u.x - x) ** 2 + (u.y - y) ** 2 + (u.z - z) ** 2 < .055)) : all; let n = 0; const b = new Float64Array(12); for (const [q, x, y, z] of l) if (q > k && !(z > .72 && y < .5)) { n++; b[(Math.round(Math.atan2(x, z) / (Math.PI / 6)) + 12) % 12]++; } let m = 0; for (let i = 1; i < 12; i++) if (b[i] > b[m]) m = i; return { n, az: n ? m * Math.PI / 6 : null }; }
  count() { const s = this.g.s, o = this.over(); s.shapeRest = Math.min(1, o.n / (s.shapeOver0 || 1)); s.shapeAz = s.shapeRest > .27 ? o.az : null; const d = Math.min(1, (1 - s.shapeRest) / .73); s.prog.omtrek = Math.max(s.prog.omtrek || 0, Math.min(1, d / .3)); s.prog.omrond = Math.max(s.prog.omrond || 0, d); }
  // how round it is: in 40 directions the farthest hair, and how much those differ from each other, in centimetres
  measure() { if (this.short) { const l = this.g.hair.cropLeft(this.stays, this.short)?.parts; if (!l?.length) return null; const avg = l.reduce((a, x) => a + x, 0) / l.length; return { size: this.stays / this.R, rough: Math.sqrt(l.reduce((a, x) => a + (x - avg) ** 2, 0) / l.length) * 100, parts: l.length }; } const l = this.hairs(); if (!l || l.length < 60) return null; const b = {}; for (const [q, x, y, z] of l) { if (z > .6 && y < .5) continue; if (y < -.45) continue; const k = `${Math.round(Math.atan2(x, z) / (Math.PI / 6))},${Math.round(y * 2.2)}`; (b[k] ||= []).push(q); } const m = Object.values(b).filter(a => a.length > 4).map(a => a.sort((x, y) => x - y)[Math.floor(a.length * .85)]); if (m.length < 8) return null; const avg = m.reduce((a, x) => a + x, 0) / m.length; return { size: avg, rough: Math.sqrt(m.reduce((a, x) => a + (x - avg) ** 2, 0) / m.length) * this.R * 100, parts: m.length }; }
  label() { if (this.short) return t('unit.offStay', { x: num(Math.max(0, this.g.s.shape0 * this.R - this.stays) * 100, 1), y: num(this.stays * 100, 1) }); return t('unit.off', { x: num(this.g.s.set.vorm.vormaf, 1) }); }
  drop() { this.live = null; this.hide(); }
}

// Dry cutting, curl by curl: click a curl, or drag past a row of them. The end of the curl under the pointer is marked before you cut.
export class Curls {
  constructor(g) { this.g = g; this.at = 0; this.spot = null; }
  get off() { return this.g.s.set.krul.krulaf / 100; }
  hover(c) { const g = this.g, P = g.props; if (g.stroke) return; if (!c.hit) { P.line.visible = false; this.spot = null; g.ui.cursorLabel(null); return; } const now = performance.now(); if (now > this.at) { this.at = now + 60; this.spot = g.hair.curlAt(c.hit, this.off); } this.mark(this.spot, c.right); g.ui.cursorLabel(this.spot?.short ? t('unit.short') : t('unit.off', { x: num(this.off * 100, 1) })); }
  mark(q, right) { const P = this.g.props; if (!q?.p) { P.line.visible = false; return; } const side = right.clone().addScaledVector(q.dir, -right.dot(q.dir)).normalize(); P.bar(P.line, q.p.clone().addScaledVector(side, -.02), q.p.clone().addScaledVector(side, .02)); }
  start(c) { if (!c.hit) return false; this.live = { done: new Set(), curls: 0, n: 0 }; this.snip(c); return true; }
  // the hair springs up after a snip and shows what lies behind it: only a pointer that moved on takes the next curl
  move(c) { const L = this.live; if (L && c.hit && (!L.at || c.world.distanceTo(L.at) > .018)) this.snip(c); }
  snip(c) {
    const g = this.g, s = g.s, L = this.live, q = g.hair.curlAt(c.hit, this.off); if (!q?.p || L.done.has(q.guide)) return; const r = g.hair.cutCurl(c.hit, this.off, c.right, L.done); L.at = c.world.clone(); if (r.n) L.curls++; else { g.sfx('snip_empty', .4, q.p); return; }
    this.mark(q, c.right); g.act(1); g.sfx(s.wet > .3 ? 'snip_wet' : 'snip_dry', .6, q.p); L.n += r.n; s.floor += r.n / 40; s.neck = Math.min(1, s.neck + .02); const az = Math.atan2(c.hit.point.x - g.headC.x, c.hit.point.z - g.headC.z); (s.curls ||= []).push({ az, off: this.off * 100 }); if (s.wet > .35) s.n.wetCuts = (s.n.wetCuts || 0) + 1;
    // all the way round, her face left out: in which of nine directions was no curl done yet?
    const bare = []; for (let k = -4; k <= 4; k++) { const a = Math.PI + k * Math.PI / 6; if (!s.curls.some(x => Math.abs(Math.atan2(Math.sin(x.az - a), Math.cos(x.az - a))) < .42)) bare.push(a); } s.curlBare = bare; s.prog.krul = Math.min(1, s.curls.length / 5); s.prog.krulrond = Math.min(1, (9 - bare.length) / 8);
  }
  end() { const g = this.g, s = g.s, L = this.live; this.live = null; g.props.line.visible = false; if (!L?.n) return 0; s.n.cuts++; const F = g.guest, x = this.off * 100, W = g.wishOf; if (s.wet > .35) { F.on('wetCut'); g.nudge('wetCurl'); } else if (W.strict && x > 3.5) F.on('tooMuch'); else if (x > 6) F.on(W.bold ? 'cutLargeOk' : 'cutLarge'); else if (s.n.cuts === 1) F.on(x > 3.5 ? 'cutFirstBig' : 'cutFirst'); else if (L.curls > 2) F.on('curls') || F.on(x > 3.5 ? 'cutMuch' : 'cutSmall'); else F.on(x > 3.5 ? 'cutMuch' : 'cutSmall'); return L.n; }
  drop() { this.live = null; this.g.props.line.visible = false; }
}

// Two-strand twists: a click makes one, dragging makes a row, a click on a twist (or "los") lets it go. After a dozen a button in the bar makes the rest, while the view walks round her.
const DOZEN = 12, PACE = 13;   // twists that the player makes, and how many a second the game makes after that
export class Twists {
  constructor(g) { this.g = g; }
  get w() { return this.g.s.set.twist.dikteTwist / 100; }
  // the twist you point at; when they have to come out, the nearest one counts, also when the pointer is between two
  near(c) { const l = this.g.s.twists, own = c.hit?.section && l.find(x => x.id === c.hit.section); if (own) return own; let b = null, bd = this.g.s.set.twist.manier === 'los' ? .085 : .034; for (const x of l) { const d = Math.hypot(x.p[0] - c.world.x, x.p[1] - c.world.y, x.p[2] - c.world.z); if (d < bd) { bd = d; b = x; } } return b; }
  // a click on a finished twist undoes it, but a row may start there
  start(c) { if (!c.hit) return false; const out = this.g.s.set.twist.manier === 'los', L = this.live = { n: 0, last: c.world.clone(), sx: c.sx, sy: c.sy, out, tap: !out && this.near(c) }; if (!L.tap) this.one(c); return true; }
  move(c) { const L = this.live; if (!L || !c.hit || c.world.distanceTo(L.last) < (L.out ? .02 : this.w * 1.05) || Math.hypot(c.sx - L.sx, c.sy - L.sy) < 6) return; L.sx = c.sx; L.sy = c.sy; L.last.copy(c.world); L.tap = null; this.one(c); }
  one(c) { const L = this.live; if (L.out) { const x = this.near(c); if (x) { this.open(x); L.n++; } } else if (!this.near(c) && this.make(c.hit.point)) L.n++; }
  make(p) { const g = this.g, s = g.s, r = g.hair.twist(p, this.w); if (!r) return false; s.twists.push({ id: r.id, p: r.p.toArray(), at: g.t }); this.spot = [r.id, p.clone()]; s.n.twist = (s.n.twist || 0) + 1; g.act(1); if (!this.auto || s.twists.length % 3 === 0) g.sfx('comb_smooth', this.auto ? .3 : .5, p); return true; }
  // It counts from the moment that you can see it: when the two strands really lie round each other.
  see() { const g = this.g, s = g.s; let news = 0; for (const x of s.twists) { if (x.ok) continue; x.at ??= g.t; if (g.hair.formed(x.id) < .6 && g.t - x.at < 1.6 && g.t >= x.at) continue; x.ok = 1; news++; if (!this.auto) this.seen = x; } if (this.seen) { g.ui.beat?.(this.spot?.[0] === this.seen.id ? this.spot[1] : new THREE.Vector3(...this.seen.p)); this.seen = null; } if (news) { if (!this.auto || this.tour?.n % 3 === 0) tick(this.auto ? 'soft' : 'click'); s.prog.twist = Math.min(1, s.twists.filter(x => x.ok).length / DOZEN); g.guest.on('twist'); g.saveSoon(); } }
  open(x) { const g = this.g, s = g.s; g.hair.untwist(x.id); s.twists = s.twists.filter(y => y !== x); s.n.untwist = (s.n.untwist || 0) + 1; g.act(1); g.sfx('comb_smooth', .6, V(...x.p)); if (s.n.untwist > 2) g.guest.on('untwist'); }
  end() { const L = this.live; if (L?.tap) { this.open(L.tap); L.n++; } const n = L?.n || 0; this.live = null; if (!n) this.g.nudge(this.g.s.set.twist.manier === 'los' ? 'noHair' : 'noTwist'); return n; }
  // The rest of her head, one after the other where you can see it, while the view walks once round her. As soon as the player does something else it goes on faster, without moving the view.
  rest(way, quick) { this.auto = way; this.tour = way && { t: 0, n: 0, turn: 0, step: this.g.stepI, quick: quick || this.g.prefs.calm }; if (way) this.g.nudge('restTwist'); }
  update(dt = .016) {
    const g = this.g, s = g.s; if (g.paused) return; this.see(); if (!this.auto) return; const T = this.tour ||= { t: 0, n: 0, turn: 0, step: g.stepI, quick: true }, end = () => { if (this.auto === 'in') s.twistRest = true; this.auto = this.tour = null; g.ui.refreshSteps(); g.saveSoon(); };
    const here = g.stepI === T.step, hand = g.stroke || g.ui.input?.mode; if (hand && here && !T.n && !T.quick) return;   // first the row that the player is making
    if (hand || g.ui.turning || !here) T.quick = true; T.t += Math.min(dt, .1); const full = Math.PI * 2;
    if (!T.quick && T.turn < full) { const v = Math.min(1, T.t / .7, (full - T.turn) / .5 + .08) * 1.15 * Math.min(dt, .1); T.turn += v; g.orbit(-v, 0); }
    if (T.n >= T.t * PACE && !T.quick) return; const c = g.camera.position, az = Math.atan2(c.x - g.headC.x, c.z - g.headC.z);
    for (let i = 0; i < (T.quick ? 2 : 1); i++) {
      T.n++; if (this.auto === 'out') { if (!s.twists.length) return end(); const off = x => { const a = Math.atan2(x.p[0] - g.headC.x, x.p[2] - g.headC.z) - az; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); }; this.open(s.twists.reduce((a, b) => (off(b) < off(a) ? b : a))); continue; }
      if (g.hair.looseShare() < .06 || s.twists.length > 90) return end(); const p = g.hair.looseSpot(.012, T.quick ? null : az); if (!p || !this.make(p)) return end();
    }
  }
  all() { const g = this.g; if (!g.s.twists.length) return; g.snap(); this.rest('out', true); }
  drop() { this.live = null; }
}
