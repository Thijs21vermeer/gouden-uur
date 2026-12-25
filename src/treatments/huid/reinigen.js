// Cleansing: foam that grows under the fingers, a warm cloth that takes it away with a rim of foam in front of it, and then steam.
import * as THREE from 'three';
import { Deel, V, clamp, to, sm, GEZICHT, gedekt } from './deel.js';
import { Doek } from './doek.js';
import { Damp } from './damp.js';

const WARM = 0.78, VOL = 0.82;   // so much of what a hand reaches easily is enough
export class Reinigen extends Deel {
  constructor(H) { super(H); this.vuil = 0; this.schuim = 0; this.weg = 0; this.klaar = false; this.guard = H.guard; this.rand = 0; this.v = V(); this.vorig = null; }
  step() {
    return { id: 'reinigen', name: 'Reinigen', cam: 'gezicht', tools: ['schuim', 'doek'], tool: this.ingezeept ? 'doek' : 'schuim', tasks: [
      { id: 'schuimen', text: 'Masseer het schuim over haar gezicht.', tool: 'schuim', goal: () => this.ingezeept ? 1 : clamp(gedekt(this.S, this.guard, 'foam', GEZICHT, 0.18) / VOL) },
      { id: 'afnemen', text: 'Veeg haar huid schoon met de warme doek.', tool: 'doek', goal: () => this.klaar ? 1 : this.ingezeept ? clamp((1 - this.S.cover('foam', GEZICHT, 0.12)) / 0.94) * 0.99 : 0 }] };
  }
  get tools() { return { schuim: { name: 'Schuim', icon: '<circle cx="12" cy="19" r="6" class="f"/><circle cx="20" cy="15" r="5" class="f"/><circle cx="21" cy="23" r="3.500" class="f"/><circle cx="14" cy="10" r="2.500"/>', pose: 'none', radius: 0.017 }, doek: { name: 'Warme doek', icon: '<path d="M6 9h20v14c-3 2-7-1-10 0s-7 2-10 0z" class="f"/><path d="M6 19c4 2 6-1 10 0s7 1 10 0"/>', pose: 'none', radius: 0.022 } }; }
  /** The dirt of the day is there from the start: greyish in the pores, so that you see what clean is. */
  enter() { this.S.thick = true; if (!this.vuil && !this.klaar) { this.vuil = 1; for (const l of ['foam', 'dirt', 'oil']) this.S.fade(l, 0); this.S.fill('dirt', 0.62); this.S.fill('oil', 0.45); } if (!this.lijn) { this.lijn = new Doek(this.H.vind('warm_cloth')); this.ctx.onHead.add(this.lijn.group); } }
  pick() { super.pick(); this.lijn?.hide(); }
  /** Not washed off? Then nothing of this step stays behind on her face, and it begins anew when she comes back to it. */
  leave() { super.leave(); this.lijn?.hide(); if (this.vuil && !this.klaar) { this.vuil = 0; this.ingezeept = false; for (const l of ['foam', 'dirt', 'oil']) this.S.fade(l, 0.9); } }
  down(c) {
    if (!c.hit) return false; this.set = c.set; if (c.tool === 'doek' && !this.ingezeept) { if (gedekt(this.S, this.guard, 'foam', GEZICHT, 0.18) < VOL * 0.5) { this.zeg('Eerst inzepen', c); return false; } this.ingezeept = true; this.ctx.ui.refresh(); }   // taking up the cloth says: enough foam. Then it counts, or she would wipe for nothing
    if (c.tool === 'schuim' && this.klaar) return false;
    this.richt(c); this.drukt = true; this.vorig = c.hit.rest.clone(); this.zaad = this.ctx.rand() * 60; if (c.tool === 'schuim') { this.S.paint('foam', c.hit, 0.018, 0.34, { hardness: 0.1, guard: this.guard }); this.lus('huid_foam', true, 0.35); } else this.lus('huid_cloth', true, 0.4); return true;
  }
  move(c) {
    if (!this.drukt || !c.hit) return; this.richt(c); const p = c.hit.rest, l = p.distanceTo(this.vorig), S = this.S; if (l < 0.0012) return; this.v.subVectors(p, this.vorig).divideScalar(l);
    if (c.tool === 'schuim') { // it grows by rubbing, and it is thickest where the fingers have just pushed it
      const n = V().crossVectors(this.v, c.hit.restNormal).normalize(); S.paint('foam', p, 0.0250, clamp(l * 34, 0.04, 0.42), { hardness: 0.12, from: this.vorig, guard: this.guard }); for (const s of [-1, 1]) S.paint('foam', V().copy(p).addScaledVector(n, s * 0.0165), 0.0065, clamp(l * 24, 0.02, 0.28), { hardness: 0.1, guard: this.guard }); S.paint('foam', p, 0.0085, clamp(l * 30, 0.04, 0.28), { mode: 'wipe', from: this.vorig, hardness: 0.2 }); S.paint('dirt', p, 0.024, clamp(l * 14, 0.02, 0.2), { mode: 'wipe', from: this.vorig }); this.lus('huid_foam', true, clamp(0.25 + c.speed * 2.5));
      if (!this.ingezeept && gedekt(S, this.guard, 'foam', GEZICHT, 0.18) > VOL) { this.ingezeept = true; this.ctx.feel.tick('click'); this.ctx.ui.refresh(); }
    } else {
      // clean behind it, a rim of foam before it that grows with what it takes along
      const R = 0.0205, m = S.read('foam', V().copy(p).addScaledVector(this.v, R)); this.rand = clamp(this.rand + m * l * 22 - l * 3.0); S.paint('foam', p, R, 0.97, { mode: 'wipe', from: this.vorig, hardness: 0.75 }); if (S.any('dirt')) S.paint('dirt', p, R, 0.95, { mode: 'wipe', from: this.vorig, hardness: 0.6 }); if (S.any('oil')) S.paint('oil', p, R, 0.8, { mode: 'wipe', from: this.vorig }); S.paint('wet', p, R * 0.95, 0.55, { from: this.vorig, hardness: 0.5, grain: 'hairs', seed: this.zaad }); S.paint('red', p, R, 0.05, { from: this.vorig, hardness: 0.1 });
      this.sinds = (this.sinds || 0) + l; if (this.rand > 0.05 && this.sinds > 0.007) { this.sinds = 0; const n = V().crossVectors(this.v, c.hit.restNormal).normalize(); for (const a of [-0.8, 0, 0.8]) { const q = V().copy(p).addScaledVector(this.v, R * Math.cos(a) * 1.02).addScaledVector(n, R * Math.sin(a) * 1.02); S.paint('foam', q, 0.0060, this.rand * 0.75 * Math.cos(a), { hardness: 0.2, guard: this.guard }); } }
      this.lus('huid_cloth', true, clamp(0.25 + c.speed * 2)); if (!this.klaar && this.ingezeept && S.cover('foam', GEZICHT, 0.12) < 0.06) this.schoon();
    } this.vorig.copy(p);
  }
  schoon() { this.klaar = true; this.S.fade('foam', 1.6); this.S.fade('dirt', 1.2); this.ctx.audio.play('client_breath', { intensity: 0.5 }); this.ctx.feel.shine(this.U.toWorld(this.H.midden(), V()), 0.06); }
  up() { super.up(); this.rand = 0; }
  update(dt) {
    this.t += dt; const doek = this.H.toolNu === 'doek', er = this.volg(dt, doek ? 0.03 : 0.018); if (!er) { this.lijn?.hide(); return; }
    const M = this.U.headMatrix, r = this.rechts, x = this.U.dirToRest(r.clone(), V()), k = 1 - this.hoog;
    if (doek) { // two fingers through the cloth
      this.lijn.leg(this.U, this.lig, this.ligN, x, 0.0008 + 0.016 * this.hoog, dt); this.deuk(0, this.U.nearest(this.mik.rest), 0.016, 0.0016 * k); const h = this.lijn.h[82] || 0, p = V().copy(this.lig).addScaledVector(this.ligN, 0.0036 + 0.016 * this.hoog + Math.max(0, h * 0.5)).applyMatrix4(M); this.H.vingers.dep(p, V().copy(this.ligN).transformDirection(M), r, 0.5 * k, 0.03);
    } else { this.lijn?.hide(); const p = V().copy(this.lig).applyMatrix4(M), n = V().copy(this.ligN).transformDirection(M); this.H.vingers.dep(p.addScaledVector(n, 0.0004 + 0.012 * this.hoog), n, r, 0.45 * k, 0.03); this.deuk(0, this.U.nearest(this.mik.rest), 0.013, 0.0012 * k, null, 0, V().copy(this.v).multiplyScalar(0.0012 * k)); }
  }
  warm(aan) { if (this.lijn) this.lijn.group.visible = aan; }
  save() { return [this.vuil, +!!this.ingezeept, +this.klaar]; }
  load([v, i, k]) { this.vuil = v; this.ingezeept = !!i; this.klaar = !!k; this.drukt = false; this.straks = 0; }
  dispose() { this.lijn?.dispose(); }
}

export class Stomen extends Deel {
  constructor(H) { super(H); this.warmte = 0; this.klaar = false; this.kracht = 0; }
  step() { return { id: 'stomen', name: 'Stomen', cam: 'gezicht', tools: ['stoom'], tasks: [{ id: 'stoom', text: 'Houd vast en laat de warme stoom over haar huid gaan.', tool: 'stoom', goal: () => this.klaar ? 1 : clamp(gedekt(this.S, this.H.guard, 'steam', GEZICHT, 0.18) / WARM) }] }; }
  get tools() { return { stoom: { name: 'Stoom', icon: '<path d="M10 25c-4-5 4-7 0-13M16 25c-4-6 4-9 0-17M22 25c-4-5 4-7 0-13"/>', pose: 'none', radius: 0.026 } }; }
  maak() { if (!this.damp) { this.damp = new Damp(this.ctx); this.ctx.stage.add(this.damp.group); } }
  enter() { this.maak(); this.damp.toon(true); }
  leave() { super.leave(); this.damp?.toon(false); }
  down(c) { if (!c.hit) return false; this.richt(c); this.drukt = true; this.lus('huid_steam', true, 0.5); return true; }
  move(c) { if (!this.drukt || !c.hit) return; this.richt(c); }
  update(dt) {
    this.t += dt; const S = this.S; this.kracht = to(this.kracht, this.drukt ? 1 : 0.12, this.drukt ? 0.25 : 0.6, dt); const m = this.mik, doel = this.U.toWorld(m ? m.rest : this.H.midden(), V()), n = V().copy(m ? m.n : V(0, 0, 1)).transformDirection(this.U.headMatrix); if (!m || this.drukt || this.t - m.t < 0.2) this.volg(dt, 0.05);
    this.damp?.update(dt, doel, n, this.kracht); if (this.drukt && m && (this.tik = (this.tik || 0) + dt) > 0.05) { const w = this.tik; this.tik = 0; S.paint('steam', m.rest, 0.034, w * 1.05, { hardness: 0.05, guard: this.H.guard }); S.paint('wet', m.rest, 0.030, w * 0.30, { hardness: 0.05, guard: this.H.guard }); S.paint('red', m.rest, 0.036, w * 0.13, { hardness: 0.05 }); if (!this.klaar && gedekt(S, this.H.guard, 'steam', GEZICHT, 0.18) > WARM) { this.klaar = true; this.ctx.audio.play('client_sigh', { intensity: 0.6 }); this.ctx.feel.shine(this.U.toWorld(this.H.midden(), V()), 0.06); } }
  }
  save() { return [+this.klaar]; } load([k]) { this.klaar = !!k; this.drukt = false; } warm(aan) { this.maak(); this.damp.toon(aan || this.H.deel === this); } dispose() { this.damp?.dispose(); }
}
