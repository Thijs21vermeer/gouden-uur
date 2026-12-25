// One spot: its shape on the skin, how far it is, and what the fingers do to it.
import * as THREE from 'three';
import { SOORTEN, KETEN } from './soorten.js';
import { Matter, noise } from './matter.js';
import { Parel, Haar } from './klein.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), to = (a, b, t, dt) => b + (a - b) * Math.exp(-dt / t);

const D0 = p => p.K.druk;
/** How far the red has gone by itself, rust 0..1 in twenty seconds: most of it in the first ten, at the end a soft pink is left. */
const bedaard = rust => 0.86 * (1 - (1 - rust) ** 2);
export class Plek {
  constructor(H, id, soort, hit, maat = 1) {
    const K = this.K = SOORTEN[soort]; Object.assign(this, { H, id, soort, maat, hit, at: hit.rest.clone(), normal: hit.restNormal.clone() }); this.stap = 0; this.k = 0; this.strain = 0; this.v = 0; this.kalm = 0; this.nat = 0; this.open = 0; this.dak = 1; this.given = false; this.leeg = false; this.rood = 0; this.puls = 0; this.side = clamp(this.at.x / 0.05, -1, 1); this.plaats = this.at.clone(); this.stand = this.normal.clone(); this.schuif = V(); this.F = { point: V(), normal: V() }; this.zacht = this.stil(); this.rust = 0; this.veer = 0; this.straal = []; this.slag = 0; this.warmte = 0; this.los = 0; this.bl = 0; this.wel = 0; this.loop = 0; this.smeer = 0; this.bloedt = false; this.lucht = 0;
    this.zeer = clamp(K.zeer * (0.75 + 0.25 * maat) + (H.ctx.rand() - 0.5) * 0.3);   // how much this one hurts, 0..1
    this.fields = { ...K.look, id, point: hit }; for (const n of ['radius', 'height', 'head', 'hole']) if (this.fields[n]) this.fields[n] *= maat;
    const s = H.licht ? null : K.stof; this.stof = s && new Matter({ surface: H.surface, gravity: H.ctx.feel.gravity, material: H.mat(s.colour), ...s, radius: s.radius * maat, plug: s.plug * maat, max: Math.min(390, Math.ceil(s.lengte / (s.radius * 0.80)) + 8), eind: s.eind ? s.lengte * maat : 0, seed: H.ctx.rand() * 99 }); if (this.stof) { this.stof.klont.plaats(this.at, this.normal); H.ctx.onHead.add(this.stof.mesh); H.ctx.feel.keep(this.stof); }
    if (K.parel && !H.licht) this.klein = this.parel = new Parel({ surface: H.surface, gravity: H.ctx.feel.gravity, radius: K.parel * maat }); if (K.haar && !H.licht) this.klein = this.haar = new Haar({ length: K.haar * maat }); if (this.klein) { H.ctx.onHead.add(this.klein.mesh); H.ctx.feel.keep(this.klein); } if (this.parel) this.parel.tik = k => { H.ctx.feel.tick('click'); H.ctx.audio.play('huid_tik', { intensity: k }); };
  }
  get nu() { return this.K.keten[this.stap] || (this.bloedt ? 'dep' : null); }
  /** Something lies on her skin that has to be wiped away. */
  get vuil() { return !!(this.bloed > 0.04 || this.stof?.los || this.parel?.n || this.H.kruimels.a.some(k => k.p.distanceToSquared(this.at) < 4e-4)); }
  /** Cared for from start to end; and also nothing that bleeds again. */
  get gedaan() { return this.stap >= this.K.keten.length; }
  get klaar() { return this.gedaan && !this.bloedt; }
  /** Blood: what stands on her skin (bl) and what is still on its way (wel), in parts of the most this kind gives. */
  get bloed() { return this.bl + this.wel; }
  /** It wells up again, some time after it was cared for. */
  nabloeden(hoeveel) { this.wel = Math.max(this.wel, hoeveel); this.bloedt = true; }
  /** A pad on it: takes away what stands there, and the pressure stops the rest. Gives how much it took. */
  depBloed(dt, met) { const was = this.bl, k = dt * 1.5 + met * 45; this.bl = Math.max(0, this.bl - k); this.wel = Math.max(0, this.wel * Math.exp(-dt / 0.45) - met * 12 - dt * 0.2); this.loop = Math.max(0, this.loop - k * 0.012); this.lucht = 0.5; if (was > 0.03) this.smeer = Math.max(this.smeer, Math.min(0.8, 0.25 + was * 0.6)); if (this.bl < 0.012) this.bl = this.loop = 0; return was - this.bl; }
  /** The mouth, on top of the swelling as it stands now. */
  mond(out = V()) { return out.copy(this.plaats).add(this.H.skin.drag(this.at)).addScaledVector(this.stand, this.H.skin.lift(this.at) - this.b.dome * this.b.head * 0.5); }
  verder(naar) { if (this.nu !== naar) return false; if (naar === 'dep') this.bloedt = false; else this.stap++; this.H.keten(this); return true; }

  /** The hold on this spot, for ctx.feel.hold. */
  greep(anchor) {
    const D = this.K.druk, H = this.H, { ctx } = H, klap = this.K.stof ? D.burst : 0, gelijk = 1 - klap * (1 + D.tweede.length), sounds = { press: 'huid_press' }; if (D.give !== null) sounds.give = D.give || 'huid_pop'; if (this.K.stof) sounds.flow = this.K.stroom || 'huid_flow'; return {
      id: this.id, at: anchor, need: D.need, resist: D.resist, flow: D.flow, size: D.size, r: 0.0075, sounds,
      onPress: (k, strain) => { this.k = k; this.strain = strain; },
      onGive: () => {
        this.given = true; H.pijn?.(this, 'los'); this.k = 1; this.strain = 0; this.puls = 1; const out = this.stand, p = this.mond(); if (D.size > 0) H.kruimels.burst({ at: p.clone().addScaledVector(out, 0.0004), dir: out, n: 3 + Math.round(4 * D.size), speed: 0.36, spread: 0.7, size: 0.00015 }); this.parel?.spring(p.clone().addScaledVector(out, 0.0005), out.clone().addScaledVector(H.opzij(this), 0.25).normalize(), ctx.rand, out);
        H.skin.paint('wet', this.at, 0.0030, 0.6, { hardness: 0.3 }); H.skin.paint('red', this.at, 0.013, 0.34, { hardness: 0.05 }); if (klap) this.spuit(klap, D.size > 0 ? 0.15 : 0.08);
      },
      onFlow: (v, dv, dt) => {
        const w = dv * D.flow / Math.max(dt, 1e-3); this.v = v; this.druk = clamp(w, 0, 2); this.puls = Math.max(this.puls, 0.55 * clamp(w - 0.35)); this.uit((this.golf(v) - this.golf(v - dv)) * gelijk); this.blos = (this.blos || 0) + dt; if (this.blos > 0.15) { H.skin.paint('red', this.at, 0.012, this.blos * 0.13, { hardness: 0.05 }); this.blos = 0; }
        if (v > D.tweede[this.slag]) { this.slag++; this.puls = 1; this.stof?.breek(); this.spuit(klap, 0.13); ctx.feel.tick('click'); H.pijn?.(this, 'nog'); }   // a deeper bit lets go at once
      },
      onClean: () => { this.leeg = true; this.v = 1; H.leeg?.(this); if (this.K.bloed) { this.wel += this.K.bloed.hoeveel * (0.8 + 0.4 * ctx.rand()); this.lucht = this.K.bloed.wacht; } this.stof?.cut(); if (this.K.stof?.drop) { H.skin.paint('wet', this.at, 0.0026, 0.9, { hardness: 0.35 }); this.nat = Math.max(this.nat, 0.6); } },
      onSlip: () => { ctx.ui.label('Iets langer vasthouden', anchor, 1.6, 'plek'); }, onRelease: h => {
        if (this.leeg) { if (KETEN[this.nu]?.vast) this.verder(this.nu); return; } if (!this.given) return;
        // let go too early: nothing is lost. Nearly empty, then the last bit comes by itself
        if (this.v > 0.85) this.vanzelf = h; else ctx.ui.label(this.nogWat, anchor, 2.4, 'plek');
      }
    };
  }

  /** Her face moves under our hands: where this spot of skin is now, and how far that is from its place at rest. */
  volg() { const U = this.H.skin.surface, F = U.frame(this.hit, this.F); U.toRest(F.point, this.plaats); U.dirToRest(F.normal, this.stand).normalize(); this.schuif.subVectors(this.plaats, this.at); }
  /** Where it is in the salon, for ring, label and camera. */
  get anker() { return this._a ||= () => this.F.point; }

  /** It does not come evenly but in waves: how much is out at v, 0..1. And how fast it comes there, 1 = the mean. */
  golf(v) { const [k, A] = this.K.druk.golf || [1, 0]; return v + A * Math.sin(6.2831853 * k * v - 0.9) / (6.2831853 * k); }
  tempo(v) { const [k, A] = this.K.druk.golf || [1, 0]; return 1 + A * Math.cos(6.2831853 * k * v - 0.9); }
  /** A quick burst: this share of everything in it, in so many seconds. */
  spuit(deel, sec) { this.straal.push({ rest: deel, per: deel / sec }); }
  /** What to say when she was let go too early. */
  get nogWat() { const [bijna, nog] = this.K.nog || ['Bijna leeg, nog een keer drukken', 'Er zit nog wat in, nog een keer drukken']; return this.given && !this.leeg ? (this.v > 0.45 ? bijna : nog) : ''; }
  /** So much of what is in it comes out now, 0..1 of the whole. First a thick drop, then a thread that swells and narrows with every pulse of pressure and sometimes almost breaks, at the end hardly more than moisture. */
  uit(deel) {
    const s = this.K.stof, m = this.maat; if (!s || !(deel > 0)) return; const S = this.stof.total, g = S / (s.lengte * m), P = s.plug * m, seed = this.stof.seed; let dik;
    if (s.drop) { const x = S / P, drop = x < 1 ? 0.55 + (s.drop - 0.55) * Math.sin(Math.PI * Math.min(1, 0.12 + x * 0.80)) ** 0.8 : 0, puls = 0.60 + 0.62 * clamp((this.druk ?? 0.5) / 1.3) ** 0.8, vorm = (0.80 + 0.34 * noise(S / (s.radius * m) * 0.16, 0, 3, seed)) * (0.86 + 0.16 * Math.min(1.8, this.tempo(this.v))), z = noise(S * 300, 0, 3, seed + 4), breuk = 1 - (s.lees > 0.01 ? 0.55 : 0.30) * clamp((z - 0.76) / 0.14), uit = 1 - 0.55 * clamp((g - 0.72) / 0.28); dik = Math.max(drop, clamp((x - 0.7) / 0.4) * puls * vorm * breuk * uit); }
    else { const plug = clamp(S / (P * 1.3)); dik = 0.80 + 0.30 * plug - 0.14 * clamp(g / 0.5) - 0.42 * clamp((g - 0.62) / 0.38) ** 1.4 + 0.05 * (this.druk ?? 1); }
    this.stof.feed(this.mond(), this.stand, deel * s.lengte * m, s.radius * m * dik);
  }
  /** Her face may pull a grimace, but the skin under the fingers stays where it is: at most half a millimetre of each expression. */
  stil() { const w = this.H.skin.surface.sway(this.hit), out = {}; for (const n in w) if (w[n] > 0.0004) out[n] = 0.0004 / w[n]; return out; }

  update(dt) {
    const b = this.b, f = this.fields, H = this.H, held = H.bezig === this; this.volg(); if (this.pleister) { if (this.pleister.vast) this.pleister.zit(this.plaats, this.stand, this.at, this.normal); else this.pleister.mee((this._m ||= V()).copy(this.plaats).addScaledVector(this.stand, 0.00012 + (b ? b.height * 0.4 : 0))); } if (!held) { this.k = to(this.k, 0, 0.11, dt); this.strain = to(this.strain, 0, 0.09, dt); } if (!b) return; if (this.leeg && held) this.k = to(this.k, 0.62, 0.3, dt);
    if (this.vanzelf) { const h = this.vanzelf, o = h.o, dv = Math.min(1 - h.v, dt / Math.max(0.6, D0(this).flow) * 0.7); if (h.held || this.leeg) this.vanzelf = null; else { h.v += dv; o.onFlow(h.v, dv, dt, h); H.ctx.audio.loop('huid_flow', true, { intensity: 0.3 }); if (h.v > 0.9995) { h.v = 1; h.isClean = true; h.stage = 'clean'; this.vanzelf = null; H.ctx.audio.loop('huid_flow', false); o.onClean(h); H.ctx.feel.tick('click'); this.verder(this.nu); } } }
    for (const q of this.straal) { const d = Math.min(q.rest, q.per * dt); q.rest -= d; this.uit(d); } this.straal = this.straal.filter(q => q.rest > 1e-6);
    this.puls = to(this.puls, 0, 0.12, dt); this.dak = to(this.dak, this.given ? 0 : 1, this.given ? 0.030 : 0.2, dt); const pip = this.leeg ? 0.32 : 0.85; this.open = to(this.open, this.given ? pip * (1 - 0.85 * this.kalm) : f.open || 0, this.given ? 0.04 : 0.2, dt); this.nat = to(this.nat, 0, 5, dt);
    // left alone it calms down by itself in some twenty seconds; lotion does it at once
    if (this.leeg && !held) this.rust = clamp(this.rust + dt / 20); this.rood = to(this.rood, Math.max(this.kalm, bedaard(this.rust)), 0.5, dt);
    // let go: the skin springs back, a little too far, and settles
    if (this._vast && !held) this.veer = 0.3 + this._k; this._vast = held; this._k = this.k; this.veer = to(this.veer, 0, 0.11, dt); const terug = held ? 0 : this.veer * Math.sin(this.veer * 9) * 0.00022;
    if (this.parel && !this.given && !this.leeg) { if (held && this.strain > 0.25) this.parel.kijk(this.mond(), this.stand, 1.05 - 1.15 * this.strain); else this.parel.mesh.visible = false; }   // it already looks out before it jumps
    this.bloeden(dt, b);
    const k = this.k, v = this.v, r = this.rood * (this.leeg ? this.K.rust ?? 1 : 1), bol = this.K.druk.bol, st = this.strain;
    b.height = Math.max(0.00005, f.height * (1 - 0.80 * v) * (1 + bol * k * (1 - 0.7 * v)) * (1 - 0.75 * r) + 0.00016 * this.puls * (1 - 0.5 * v) + terug); b.radius = f.radius * (1 - 0.10 * v + 0.10 * k);
    b.head = f.head * (1 + 0.10 * k + 0.34 * st * st); b.dome = f.dome * this.dak * (1 + 0.40 * k + 0.55 * st * st + 0.06 * st * Math.sin(H.t * 58)); b.gloss = clamp(f.gloss * (1 - 0.75 * r) + (0.75 - 0.35 * v) * k); b.red = clamp(f.red * (1 + 0.12 * this.warmte + 0.30 * v - 0.30 * k * (1 - v)) * (1 - 0.85 * r)); 
    b.open = this.open; b.hole = f.hole * (0.62 + 0.38 * k + 0.35 * this.puls); b.fill = this.leeg ? to(b.fill, 0, 0.4, dt) : 1; b.squeeze = clamp((k * (0.95 - 0.40 * v) + 0.10 * this.puls) * (held || k > 0.02 ? 1 : 0)); b.mark = this.leeg ? 0.5 * (1 - 0.4 * r) : 0; if (f.onder && this.given && b.core !== f.onder) { b.core = f.onder; b.colour.set(f.onder); } else if (f.onder && !this.given && b.core !== f.core) { b.core = f.core; b.colour.set(f.core); }
    b.hair = (f.hair || 0) * clamp(1 - v * 1.6); b.deep = (f.deep || 0) * (1 - 0.7 * v) * (1 - r); const ring = H.hand === 'lus' && held ? k : 0; b.dent = to(b.dent, 0.00030 * ring, held ? 0.03 : 0.5, dt); b.dentRadius = 0.0023; b.wet = clamp(this.nat + (this.given ? 0.30 * (1 - r) : 0));
  }
  /** Slowly a bead swells on the mouth. What is too much for a bead runs down along her skin, in a thin thread. */
  bloeden(dt, b) {
    const B = this.K.bloed; this.smeer = to(this.smeer, 0, this.leeg ? 6 : 1, dt); b.smear = this.smeer; if (!B || (this.bl <= 0 && this.wel <= 0)) { b.blood = 0; b.runLength = 0; return; }
    if ((this.lucht -= dt) <= 0 && this.wel > 0) { const d = Math.min(this.wel, dt * (0.10 + 0.55 * this.wel) * (this.K.bloed.hoeveel > 1 ? 1.5 : 1)); this.wel = this.wel - d < 0.004 ? 0 : this.wel - d; this.bl += d; }
    // along her skin, down with the pull of the earth; on flat skin it stays a bead
    const g = (this._g ||= V()).copy(this.H.ctx.feel.gravity), G = g.length() || 1; g.addScaledVector(this.stand, -g.dot(this.stand)); const schuin = g.length() / G; if (schuin > 0.02) b.run.copy(g).normalize();
    const ver = B.loop * this.maat * clamp((this.bl - 0.42) / 0.55, 0, 1.25) * clamp(schuin * 1.7); if (ver > this.loop) this.loop = Math.min(ver, this.loop + dt * 0.0026 * (0.35 + schuin));
    b.blood = B.druppel * this.maat * Math.cbrt(Math.min(1.3, this.bl)); b.runLength = this.loop > b.blood * 0.9 ? this.loop : 0;
  }
  /** Emptied from outside, by the nose strip. */
  leegmaken() { Object.assign(this, { stap: this.K.keten.length, v: 1, given: true, leeg: true, kalm: 0.7, rust: 1, k: 0, strain: 0, vanzelf: null }); }
  save() { return [this.stap, this.v, +this.given, +this.leeg, this.kalm, this.stof?.save() || null, this.rust, this.slag, this.parel?.save() || null, this.warmte, this.bl, this.wel, this.loop, +this.bloedt]; }
  load([stap, v, given, leeg, kalm, stof, rust = 0, slag = 0, parel = null, warmte = 0, bl = 0, wel = 0, loop = 0, bloedt = 0]) { Object.assign(this, { stap: Math.min(stap, this.K.keten.length), bl, wel, loop, bloedt: !!bloedt, smeer: 0, lucht: 0, v, given: !!given, leeg: !!leeg, kalm, rust, slag, warmte, straal: [], los: 0, veer: 0, vanzelf: null, rood: Math.max(kalm, bedaard(rust)), k: 0, strain: 0, dak: given ? 0 : 1, open: 0 }); this.stof?.load(stof); this.parel?.load(parel); this.haar?.clear(); }
  dispose() { this.stof?.dispose(); this.klein?.dispose(); }
}
