// Care, at the end: drops of serum that fall and run, a cool roller, long strokes with the gua sha, and cream until she glows.
import * as THREE from 'three';
import { Deel, V, clamp, to, sm, GEZICHT, gedekt, vrij } from './deel.js';
export const TOOL = { serum: { model: 'pipette', pose: 'pincet', r: 0.0040, lean: 0.70, ons: 0.60 }, roller: { model: 'jade_roller', pose: 'spatel', r: 0.0036, lean: 0.86, ver: 0.028, ons: 0.45 }, guasha: { model: 'gua_sha', pose: 'pincet', r: 0.0030, lean: 0.95, ons: 0.45 } };
const DRUPPELS = 6, HALEN = 6, WANGEN = ['forehead', 'cheek_L', 'cheek_R', 'chin'];

export class Verzorgen extends Deel {
  constructor(H) { super(H); this.drup = 0; this.halen = 0; this.rol = 0; this.gerold = 0; this.creme = 0; this.klaar = false; this.vallen = []; this.v = V(); this.a = 0; this.pers = 0; }
  step() {
    return { id: 'verzorgen', name: 'Verzorgen', cam: 'gezicht', tools: ['serum', 'roller', 'guasha', 'creme'], tool: this.drup < DRUPPELS ? 'serum' : this.gerold < 1 ? 'roller' : this.halen < HALEN ? 'guasha' : 'creme', tasks: [
      { id: 'druppels', text: 'Laat zes druppels serum op haar huid vallen.', tool: 'serum', goal: () => this.drup / DRUPPELS },
      { id: 'rollen', text: 'Rol het serum koel in haar huid.', tool: 'roller', goal: () => this.gerold },
      { id: 'halen', text: 'Maak lange halen met de gua sha, van binnen naar buiten.', tool: 'guasha', goal: () => this.halen / HALEN },
      { id: 'creme', text: 'Wrijf de crème zacht in tot alles is opgenomen.', tool: 'creme', goal: () => this.klaar ? 1 : Math.min(0.99, this.creme) }] };
  }
  get tools() {
    return { serum: { name: 'Serum', icon: 'olie', pose: 'none', radius: 0.006 }, roller: { name: 'Roller', icon: '<rect x="5" y="6" width="17" height="8" rx="4" class="f"/><path d="M22 10h4v6l-9 3v8"/>', pose: 'none', radius: 0.020 }, guasha: { name: 'Gua sha', icon: '<path d="M6 13c0-6 8-7 11-3 3 3 9 1 9 7 0 7-8 9-13 8-5-1-7-6-7-12z" class="f"/>', pose: 'none', radius: 0.013 }, creme: { name: 'Crème', icon: '<rect x="6" y="14" width="20" height="11" rx="3" class="f"/><path d="M8 14c2-5 5-3 8-7 1 4 6 3 8 7"/>', pose: 'none', radius: 0.018 } };
  }
  /** Her towel is where the hand stops: nothing slides under it. */
  richt(c) {
    const m = super.richt(c); if (!m) return m; const U = this.U, g = U.gap, x = Math.abs(m.rest.x - U.mid.x) / g, top = U.mid.y + g * ((c.tool === 'roller' ? 0.64 : 0.80) - 0.8 * Math.max(0, x - 0.35)); if (m.rest.y > top) { const h = U.nearest(V(m.rest.x, top, m.rest.z), 0.05); if (h) { m.rest.copy(h.rest); m.at.copy(h.rest); m.n.copy(h.restNormal); } } this.zacht = vrij(this.H.guard, m.rest); return m;
  }
  enter() { if (!this.druppel) { const g = new THREE.SphereGeometry(1, 28, 20), m = new THREE.MeshPhysicalMaterial({ color: 0xf0c987, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.62, envMapIntensity: 1.4 }); this.druppel = Array.from({ length: 8 }, () => { const o = new THREE.Mesh(g, m); o.visible = false; o.castShadow = true; o.renderOrder = 6; this.ctx.onHead.add(o); return o; }); this.dm = m; this.dg = g; } }
  leave() { super.leave(); for (const o of this.druppel || []) o.visible = false; this.vallen.length = 0; }
  down(c) {
    if (!c.hit) return false; this.richt(c); this.set = c.set; this.drukt = true; this.vorig = c.hit.rest.clone(); this.v.set(0, 0, 0); this.lang = 0; this.raak = false; this.start = c.hit.rest.clone();
    if (c.tool === 'serum') { this.pers = 1; this.wacht = 0.24; } else if (c.tool === 'roller') this.lus('huid_roller', true, 0.3); else if (c.tool === 'creme') { this.smeer = 1; if (this.creme < 0.85) this.S.paint('cream', c.hit, 0.0075, 0.9, { hardness: 0.6, guard: this.H.guard }); this.lus('huid_cream', true, 0.18); } else this.lus('huid_roller', true, 0.15); return true;
  }
  move(c) {
    if (!this.drukt || !c.hit) return; this.richt(c); const p = c.hit.rest, l = p.distanceTo(this.vorig), S = this.S; if (l < 0.0010) return; const d = V().subVectors(p, this.vorig).divideScalar(l); this.v.lerp(d, 0.35); this.lang += l; const G = this.H.guard;
    if (c.tool === 'roller') { this.a += l / 0.0098; S.paint('oil', p, 0.0205, 0.34, { hardness: 0.35, from: this.vorig, guard: G }); S.paint('wet', p, 0.0205, 0.30, { mode: 'wipe', from: this.vorig }); S.paint('red', p, 0.021, 0.14, { mode: 'wipe', from: this.vorig }); S.paint('steam', p, 0.021, 0.5, { mode: 'wipe', from: this.vorig }); S.paint('press', p, 0.016, 0.10, { from: this.vorig, hardness: 0.1 }); this.gerold = clamp(gedekt(S, G, 'oil', WANGEN, 0.22) / 0.74); this.lus('huid_roller', true, clamp(0.2 + c.speed * 2)); this.lus('huid_serum', !this.rolt && S.read('wet', p) > 0.08, clamp(0.15 + c.speed)); if (this.gerold >= 1 && !this.rolt) { this.rolt = true; this.ctx.feel.shine(this.U.toWorld(this.H.midden(), V()), 0.05); } }
    else if (c.tool === 'guasha') { S.paint('red', p, 0.0125, 0.17, { hardness: 0.2, from: this.vorig, guard: G }); S.paint('press', p, 0.010, 0.22, { hardness: 0.2, from: this.vorig }); S.paint('glow', p, 0.0145, 0.22, { hardness: 0.1, from: this.vorig, guard: G }); this.lus('huid_roller', true, clamp(0.1 + c.speed)); const weg = this.start.distanceTo(p); if (!this.raak && weg > 0.040) { this.raak = true; const uit = Math.abs(p.x - this.U.mid.x) - Math.abs(this.start.x - this.U.mid.x) + 0.7 * (p.y - this.start.y); this.goed = uit > 0.006; if (this.goed) this.ctx.feel.tick('soft'); else this.zeg('Van binnen naar buiten', c); } }
    else if (c.tool === 'creme') { if ((this.smeer -= l / 0.055) > 0 && this.creme < 0.85) S.paint('cream', p, 0.0070 + 0.0030 * this.smeer, clamp(l * 60 * this.smeer, 0.03, 0.6), { from: this.vorig, hardness: 0.35, guard: G }); else S.paint('cream', p, 0.0170, clamp(l * 26, 0.03, 0.3), { mode: 'wipe', from: this.vorig, hardness: 0.1 }); S.paint('glow', p, 0.0200, clamp(l * 32, 0.04, 0.45), { from: this.vorig, hardness: 0.1, guard: G }); S.paint('oil', p, 0.018, 0.05, { mode: 'wipe', from: this.vorig }); this.creme = clamp(gedekt(S, G, 'glow', GEZICHT, 0.35) / 0.74); this.lus('huid_cream', true, clamp(0.10 + c.speed)); if (this.creme >= 1 && !this.klaar) this.straal(); }
    this.vorig.copy(p);
  }
  up(c) { super.up(); this.pers = 0; if (this.H.toolNu === 'guasha' && this.raak && this.goed) { this.halen = Math.min(HALEN, this.halen + 1); this.ctx.feel.shine(this.U.toWorld(this.U.nearest(this.vorig).rest, V()), 0.02); } this.raak = false; }
  straal() { this.klaar = true; const druk = this.H.plekken.filter(p => p.leeg).length / Math.max(1, this.H.plekken.length); this.S.fade('cream', 2.5); this.S.fade('red', 9); this.S.fade('press', 2); for (const z of GEZICHT) { const q = this.U.zone(z), h = this.U.nearest(q.centre, 0.09); if (h) this.S.paint('glow', h, q.radii.x * 1.6, 0.6 * (1 - 0.8 * druk), { hardness: 0.05, guard: this.H.guard }); } this.ctx.audio.play('client_sigh', { intensity: 0.7 }); this.ctx.feel.shine(this.U.toWorld(this.H.midden(), V()), 0.09); if (druk > 0.2) { this.S.fade('glow', 9); this.dof = 1.2 + 2.2 * druk; } }   // skin that was squeezed does not shine today: only a soft, moist look stays

  update(dt) {
    if (this.dof > 0 && (this.dof -= dt) <= 0) this.S.fade('glow', 0); this.t += dt; this.vallend(dt); const tool = this.H.toolNu; if (!this.volg(dt, 0.022)) { this.S.dents[1].off(); return; } const k = 1 - this.hoog, S = this.S, m = this.mik;
    if (tool === 'serum') { // the drop swells at the tip, lets go, falls
      const t = this.inHand('serum', TOOL.serum, 0.013 + 0.004 * this.hoog, 0.5, { glide: 0.02 }); this.knijpen(t, this.pers); if (this.drukt && this.wacht > 0) { this.wacht -= dt; const g = 1 - clamp(this.wacht / 0.24); this.toonDrup(0, this.tip(0.0115 + 0.004 * this.hoog), 0.0011 + 0.0011 * g, 1 + 0.25 * g); if (this.wacht <= 0) { this.druppel[0].visible = false; this.pers = 0; this.laatVallen(); } } else if (!this.drukt) this.druppel[0].visible = false; }
    else if (tool === 'roller') { const t = this.inHand('roller', TOOL.roller, 0.004 * this.hoog - 0.0012 * k, 0.35 + 0.65 * k, { glide: 0.02 }); (t.steen ||= this.zoekSteen(t))?.forEach(([o, r]) => { o.rotation.x = -this.a * 0.0098 / r; }); const as = V().crossVectors(this.ligN, this.v.lengthSq() > 0.01 ? this.v : V(0, 1, 0)).normalize(); this.deuk(0, this.U.nearest(m.rest), 0.0105, 0.0019 * k * this.zacht, as, 0.014, V().copy(this.v).multiplyScalar(0.0014 * k)); }
    else if (tool === 'guasha') { this.inHand('guasha', TOOL.guasha, 0.005 * this.hoog - 0.0008 * k, 0.35 + 0.6 * k, { glide: 0.02 }); const as = V().crossVectors(this.ligN, this.v.lengthSq() > 0.01 ? this.v : V(0, 1, 0)).normalize(); this.deuk(0, this.U.nearest(m.rest), 0.0070, 0.0020 * k * this.zacht, as, 0.011, V().copy(this.v).multiplyScalar(0.0022 * k)); }
    else { const M = this.U.headMatrix, n = V().copy(this.ligN).transformDirection(M), p = V().copy(this.lig).applyMatrix4(M); this.H.vingers.dep(p.addScaledVector(n, 0.0004 + 0.012 * this.hoog), n, this.rechts, 0.45 * k, 0.03); this.deuk(0, this.U.nearest(m.rest), 0.013, 0.0012 * k * this.zacht, null, 0, V().copy(this.v).multiplyScalar(0.0012 * k)); if (this.drukt) S.fade('cream', 5); }
  }
  zoekSteen(t) { const l = []; t.traverse(o => { if (/_stone$/.test(o.name)) l.push([o, 0.0098]); if (/_stone_small$/.test(o.name)) l.push([o, 0.0068]); }); return l; }
  knijpen(t, k) { t.bal ||= (() => { let b = null; t.traverse(o => { if (/_bulb$/.test(o.name)) b = o; }); return b; })(); if (t.bal) { t.bal.s0 ||= t.bal.scale.clone(); this.knijpt = (this.knijpt || 0) + (k - (this.knijpt || 0)) * 0.25; t.bal.scale.copy(t.bal.s0); t.bal.scale.x *= 1 - 0.30 * this.knijpt; t.bal.scale.y *= 1 - 0.10 * this.knijpt; } }
  tip(op) { return V().copy(this.lig).addScaledVector(this.ligN, op); }
  toonDrup(i, p, r, rek) { const o = this.druppel[i]; o.visible = true; o.position.copy(p); const g = this.U.dirToRest(V(0, -1, 0), V()).normalize(); o.quaternion.setFromUnitVectors(V(0, 1, 0), g); o.scale.set(r / Math.sqrt(rek), r * rek, r / Math.sqrt(rek)); }
  laatVallen() { const i = 1 + this.vallen.length % 7; this.druppel[i].visible = false; this.vallen.push({ i, p: this.tip(0.0105), v: V(), t: 0, op: false }); }
  /** A drop falls with the pull of the earth, lies down flat where it lands, and runs a little way. */
  vallend(dt) {
    const g = this.U.dirToRest(V(0, -9.8, 0), V()); for (const d of this.vallen) {
      d.t += dt; if (!d.op) { d.v.addScaledVector(g, dt * 0.5); d.p.addScaledVector(d.v, dt); const s = this.H.surface(d.p, 0.03); this.toonDrup(d.i, d.p, 0.0021, 1.15 + d.v.length() * 0.7); if (!s || s.d < 0.0012 || d.t > 0.5) { const h = this.U.nearest(d.p); d.op = true; d.t = 0; d.h = h; d.n = h.restNormal.clone(); d.p.copy(h.rest); d.r = this.ctx.rand() * 0.6 - 0.3; this.S.paint('wet', h, 0.0048, 0.95, { hardness: 0.72 }); this.S.paint('oil', h, 0.0055, 0.7, { hardness: 0.5 }); this.ctx.audio.play('huid_drop', { intensity: 0.6 }); this.ctx.feel.tick('soft'); this.drup = Math.min(DRUPPELS, this.drup + 1); if (this.drup === DRUPPELS) this.daarna = { t: 1.1, tool: 'roller' }; } continue; }
      // the bead: springs flat, then slides
      const o = this.druppel[d.i], plat = 0.34 + 0.22 * Math.exp(-d.t * 9) * Math.cos(d.t * 46), leeg = sm(1.2, 3.2, d.t); const s = V().copy(g).addScaledVector(d.n, -g.dot(d.n)), l = s.length(); if (d.t > 0.25 && leeg < 1 && l > 1.5) { const was = d.p.clone(); s.divideScalar(l).applyAxisAngle(d.n, d.r); d.p.addScaledVector(s, dt * 0.0075 * (l / 9.8) * (1 - leeg)); const h = this.U.nearest(d.p); d.p.copy(h.rest); d.n.copy(h.restNormal); if ((d.spoor = (d.spoor || 0) + was.distanceTo(d.p)) > 0.0008) { d.spoor = 0; this.S.paint('wet', d.p, 0.0024, 0.8, { hardness: 0.6 }); this.S.paint('oil', d.p, 0.003, 0.4, { hardness: 0.4 }); } }
      const R = 0.0030 * (1 - 0.75 * leeg); o.visible = leeg < 0.98; o.position.copy(d.p); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.n); o.scale.set(R * (1.16 - 0.3 * (plat - 0.34)), R * plat * (1 - leeg), R * (1.16 - 0.3 * (plat - 0.34)));
    } this.vallen = this.vallen.filter(d => !(d.op && d.t > 3.3));
  }
  save() { return [this.drup, this.gerold, this.halen, this.creme, +this.klaar, +!!this.rolt]; }
  load([a, b, c, d, e, f]) { Object.assign(this, { drup: a, gerold: b, halen: c, creme: d, klaar: !!e, rolt: !!f, drukt: false }); this.vallen.length = 0; for (const o of this.druppel || []) o.visible = false; }
  dispose() { for (const o of this.druppel || []) o.removeFromParent(); this.dm?.dispose(); this.dg?.dispose(); }
}
