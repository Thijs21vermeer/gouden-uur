// The mask: brushed on thick, it dries from the edges, and comes off in one piece that stretches, holds and lets go.
import * as THREE from 'three';
import { force } from '../../feel/tick.js';
import { Vel } from './vel.js';
import { bereik, gedekt, kaal } from './deel.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), to = (a, b, t, dt) => b + (a - b) * Math.exp(-dt / t), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// colour wet and dry (linear), and how much it shines like metal
export const KLEUREN = [
  { id: 'rose', name: 'Roségoud', colour: '#dc8a88', nat: [0.60, 0.185, 0.185], droog: [0.74, 0.30, 0.295], metaal: 0.72 },
  { id: 'kool', name: 'Houtskool', colour: '#222024', nat: [0.011, 0.011, 0.013], droog: [0.026, 0.025, 0.028], metaal: 0 },
  { id: 'munt', name: 'Munt', colour: '#a8d6c2', nat: [0.36, 0.66, 0.52], droog: [0.46, 0.72, 0.60], metaal: 0 }
];
/** Where no mask comes, in eye distances from the middle between her eyes: middle x y z, radii, and true for: nothing outside this one. Eyes, brows, lips, nostrils, ears, neck. */
export const GUARD = [[0.50, 0.08, 0.15, 0.37, 0.25, 0.6], [-0.50, 0.08, 0.15, 0.37, 0.25, 0.6], [0.54, 0.41, 0.2, 0.42, 0.115, 0.6], [-0.54, 0.41, 0.2, 0.42, 0.115, 0.6], [0, -1.03, 0.5, 0.50, 0.205, 0.6], [0, -0.82, 0.70, 0.24, 0.10, 0.22], [1.42, -0.34, -1.32, 0.52, 1.08, 1.02], [-1.42, -0.34, -1.32, 0.52, 1.08, 1.02], [0, -0.40, 0.0, 1.27, 1.52, 9, true]];
/** Where it runs out from, in eye distances: together these reach all of her face. */
const VLOEI = [[0, 0.55, -0.1], [0.85, 0.2, -0.6], [-0.85, 0.2, -0.6], [0.75, -0.85, -0.5], [-0.75, -0.85, -0.5], [0, -0.75, 0.2], [0, -1.65, -0.3]];
const WAAR = ['forehead', 'nose', 'cheek_L', 'cheek_R', 'chin'], DROOG = 11;
export const KWAST = { model: 'mask_brush', pose: 'kwast', r: 0.0052, lean: 0.78 };

const BIJNA = 0.85;   // from here on she says what is still bare
export class Masker {
  constructor(H) {
    this.H = H; this.ctx = H.ctx; this.S = H.skin; this.guard = H.guard;
    this.leeftijd = 0; this.stil = 0; this.vol = 0; this.af = 0; this.klaar = false; this.mik = null; this.hoog = 1; this.lig = V(); this.ligN = V(0, 0, 1); this.rit = V(); this.lading = 1; this.F = 0; this.span = 0; this.t = 0; this.vloei = 0; this.na = 0; this.kleur('rose'); this.grens = 0.045;
  }
  kleur(id) { const k = KLEUREN.find(q => q.id === id) || KLEUREN[0], U = this.S.U; this.k = k; U.uMaskWet.value.setRGB(...k.nat); U.uMaskDry.value.setRGB(...k.droog); U.uMaskKind.value.set(0.0011, this.leeftijd, k.metaal, 0); }
  /** What is easy to reach counts; 74 percent of that is enough, for left alone it runs out over the rest. */
  get dekking() { return this.klaar || this.leeftijd > 0.02 || this.genoeg ? 1 : clamp(gedekt(this.S, this.guard, 'mask', WAAR, 0.12) / 0.736); }
  /** In words where this place is. */
  plaats(p) { const U = this.S.surface, x = Math.abs(p.x - U.mid.x) / U.gap, y = (p.y - U.mid.y) / U.gap, z = U.zoneOf?.(p) || ''; return z === 'forehead' || y > 0.35 ? 'op haar voorhoofd' : z === 'nose' ? 'op haar neus' : y < -1.35 && x < 0.40 ? 'op haar kin' : y < -0.95 || (x > 0.85 && y < -0.55) ? 'langs de kaak' : x > 0.85 ? 'langs de zijkant' : 'op haar wang'; }
  step() {
    return { id: 'masker', name: 'Masker', cam: 'gezicht', tools: ['kwast', 'trekken'], tool: this.leeftijd >= 1 ? 'trekken' : 'kwast', tasks: [
      { id: 'smeren', text: () => this.waar ? `Nog een beetje ${this.waar}, met de maskerkwast.` : 'Strijk het masker met de maskerkwast op haar gezicht.', tool: 'kwast', act: () => (this.zie && this.waar && this.dekking < 1 ? { text: 'Laat zien', run: () => { const v = this.zie; this.zie = null; this.ctx.view(v, 1.0); this.ctx.ui.refresh(); } } : null), goal: () => this.dekking },
      { id: 'drogen', text: 'Even wachten, het masker droogt vanaf de randen.', goal: () => this.klaar ? 1 : this.leeftijd },
      { id: 'trekken', text: 'Lostrekken: pak de rand bij haar voorhoofd en houd vast.', tool: 'trekken', goal: () => this.klaar ? 1 : this.af * 0.98 }] };
  }
  get tools() {
    return {
      kwast: { name: 'Maskerkwast', icon: 'kwast', pose: 'none', radius: 0.011, settings: { kleur: { name: 'Masker', options: KLEUREN.map(({ id, name, colour }) => ({ id, name, colour })) }, breed: { name: 'Breedte', min: 16, max: 34, def: 25, unit: 'mm' }, dik: { name: 'Laagje', min: 0.6, max: 1, def: 0.85, step: 0.05 } } },
      trekken: { name: 'Lostrekken', icon: 'handen', pose: 'none' }
    };
  }
  setting(tool, k, v) { if (k === 'kleur') this.kleur(v); }
  get vel() { if (!this._vel) { this._vel = new Vel(this.S, null, this.guard); this.ctx.onHead.add(this._vel.mesh); } return this._vel; }
  enter() { this.S.thick = true; this.vel; }
  leave() { this.loslaten(); }
  /** Lostrekken in the hand: her face a little from the side. After that the camera stays, until the next step. */
  pick(tool) { if (tool === 'trekken') this.ctx.view({ at: { rest: this.midden() }, az: -15, el: 3, dist: 0.57, fov: 26 }, 1.2); this.mik = null; this.hoog = 1; this.H.vingers.weg(); }

  richt(c) { if (!c.hit) return; const U = this.S.surface, m = this.mik ||= { at: V(), n: V(), rest: V(), nieuw: true }; m.rest.copy(c.hit.rest); U.toRest(c.hit.point, m.at); U.dirToRest(c.hit.normal, m.n).normalize(); m.t = this.t; }
  hover(c) { this.set = c.set; if (c.tool === 'kwast') this.richt(c); else if (c.tool === 'trekken' && this.leeftijd >= 1 && !this.klaar && !this.bezig) this.ctx.ui.label(this.F > 0.02 ? 'Verder trekken' : 'Houd vast', () => this.randpunt(), 0.3, 'masker'); }
  down(c) {
    this.set = c.set; if (!c.hit) return false; if (this.klaar) return false;
    if (c.tool === 'trekken') { if (this.leeftijd < 1) { const d = this.dekking; if (d >= BIJNA && d < 1) { this.ctx.ui.label('Eerst nog een randje insmeren', this.ctx.anchor(c.hit), 1.8, 'masker'); this.stilT = 9; if (this.wenk) this.wenk.t = 9; return false; } this.ctx.ui.label(d < 1 ? 'Eerst insmeren' : 'Nog even drogen', this.ctx.anchor(c.hit), 1.4, 'masker'); return false; } this.bezig = true; this.ctx.feel.hold(this.greep()); return true; }
    if (this.leeftijd > 0.35) { this.ctx.ui.label(this.leeftijd >= 1 ? 'Het is droog. Pak lostrekken' : 'Het is al aan het drogen', this.ctx.anchor(c.hit), 1.4, 'masker'); return false; }
    this.richt(c); this.drukt = true; this.lading = 1; this.weg = 0; this.vloei = 0; this.zaad = this.ctx.rand() * 90; this.eerst = true; this.rit.set(0, 0, 0); this.vorig = c.hit.rest.clone(); this.ctx.audio.loop('huid_brush', true, { intensity: 0.3 }); return true;
  }
  move(c) {
    if (!this.drukt || !c.hit) return; this.richt(c); const p = c.hit.rest, d = V().subVectors(p, this.vorig), l = d.length(); if (l < 0.0011) return; d.divideScalar(l); if (this.eerst) this.rit.copy(d); else this.rit.lerp(d, 1 - Math.exp(-l / 0.006)).normalize();
    // the brush gives off what it carries: after some twelve centimetres it leaves streaks
    const af = this.weg; this.weg += l; this.lading = 1 - sm(0.10, 0.19, this.weg); this.ruim = to(this.ruim ?? 0, /forehead|cheek/.test(this.S.surface.zoneOf?.(p) || '') ? 1 : 0, 0.10, c.dt || 0.016); const R = (this.set?.breed ?? 25) / 2000 * (1 + 0.25 * this.ruim), dik = this.set?.dik ?? 0.85;
    this.S.paint('mask', p, R, dik * (0.72 + 0.28 * this.lading), { mode: 'lay', from: this.vorig, dir: this.rit, along: af, more: !this.eerst, seed: this.zaad, dry: 0.52 * (1 - this.lading), guard: this.guard }); this.S.paint('foam', p, R, 1, { mode: 'wipe', from: this.vorig }); this.vorig.copy(p); this.eerst = false; this.stil = 0; if (this.leeftijd) { this.leeftijd = Math.max(0, this.leeftijd - 0.02); }
    this.ctx.audio.loop('huid_brush', true, { intensity: clamp(0.25 + c.speed * 3) });
  }
  /** While other things are being done: what the smearing will need. */
  vooraf() { if (this.S.sp && this.S.sz) bereik(this.S, this.guard, WAAR, 0.7); }
  /** From sixty percent on, when the brush has rested for four seconds, a soft outline in the colour of the mask shows where she is still bare. */
  wijs(dt) {
    const W = this.wenk; this.stilT = this.drukt || this.leeftijd > 0 ? 0 : (this.stilT || 0) + dt; if (W) { W.t += dt; W.m.material.opacity = 0.8 * Math.sin(Math.PI * clamp(W.t / 1.8)) ** 2; W.m.visible = W.t < 1.8 && (this.stilT > 0 || W.bijna) && !this.leeftijd; }
    // nearly done: at once, also under way, with words. What lies out of sight gets a button in the bar: the camera does not turn by itself
    if ((this.kijkT = (this.kijkT || 0) + dt) > 0.4 && !this.leeftijd && !this.klaar && (!W || W.t > 2.6)) {
      this.kijkT = 0; const d = this.S.sp ? this.dekking : 0; if (d >= BIJNA && d < 1) {
        let p = null; for (let i = 0; i < 4 && !p; i++) p = kaal(this.S, this.guard, 'mask', WAAR, 0.12, this.ctx.rand); if (!p) { this.genoeg = true; this.waar = null; this.ctx.ui.refresh(); return; }   // only crumbs left
        const U = this.S.surface, h = U.nearest(p, 0.02); if (!h) return; const n = h.restNormal, w = U.toWorld(p, V()), oog = V().setFromMatrixPosition(this.ctx.look.camera.matrixWorld).sub(w).normalize(), recht = n.clone().transformDirection(U.headMatrix).dot(oog), waar = this.plaats(p);
        this.zie = recht < 0.35 ? { at: { rest: this.midden().lerp(p, 0.3) }, az: clamp(Math.atan2(n.x, n.z) * 57.3 * 0.8, -58, 58), el: clamp(Math.asin(clamp(n.y, -1, 1)) * 57.3 * 0.6, -26, 26), dist: 0.52, fov: 26 } : null;
        this.omlijn(h); this.wenk.bijna = true; const vast = h.rest.clone(); this.ctx.ui.label(`Nog een beetje ${waar}`, () => U.toWorld(vast, this._w ||= V()), 2.2, 'masker'); if (waar !== this.waar || !!this.zie !== this.zei) { this.waar = waar; this.zei = !!this.zie; this.ctx.ui.refresh(); } return;
      } if (this.waar) { this.waar = null; this.ctx.ui.refresh(); }
    }
    if (this.stilT < 4 || (W && W.t < 3)) return; const d = this.dekking; if (d < 0.6 || d >= BIJNA || !this.S.sp) return; if (W) W.bijna = false; const p = kaal(this.S, this.guard, 'mask', WAAR, 0.12, this.ctx.rand), U = this.S.surface, h = p && U.nearest(p, 0.02); if (!h) return;
    const w = U.toWorld(p, V()), oog = V().setFromMatrixPosition(this.ctx.look.camera.matrixWorld).sub(w).normalize(); if (h.restNormal.clone().transformDirection(U.headMatrix).dot(oog) > 0.35) this.omlijn(h);   // only what is turned towards us
  }
  omlijn(h) {
    const R = [0, 0.52, 0.80, 1.06], A = [0.55, 0.60, 1, 0], N = 30, U = this.S.surface; if (!this.wenk) { const g = new THREE.BufferGeometry(), I = []; for (let i = 0; i < 3; i++) for (let k = 0; k < N; k++) { const a = i * N + k, b = i * N + (k + 1) % N; I.push(a, a + N, b, b, a + N, b + N); } g.setIndex(I); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(4 * N * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: 4 * N * 4 }, (_, i) => (i % 4 < 3 ? 1 : A[(i >> 2) / N | 0])), 4)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); m.name = 'huid_wenk'; m.frustumCulled = false; m.renderOrder = 3; this.ctx.onHead.add(m); this.wenk = { m, t: 0 }; }
    const { m } = this.wenk, P = m.geometry.attributes.position, n = h.restNormal, x = V().crossVectors(Math.abs(n.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0), n).normalize(), y = V().crossVectors(n, x), q = V(); this.wenk.t = 0; m.material.color.setRGB(0.50, 0.33, 0.14);   // a warm light, for every colour of mask
    for (let i = 0; i < 4; i++) for (let k = 0; k < N; k++) { const a = k / N * 6.2832, r = 0.014 * R[i] * (1 + 0.10 * Math.sin(a * 3 + 1)); q.copy(h.rest).addScaledVector(x, Math.cos(a) * r).addScaledVector(y, Math.sin(a) * r); const s = U.nearest(q, 0.02); if (s) q.copy(s.rest).addScaledVector(s.restNormal, 0.0005); q.toArray(P.array, (i * N + k) * 3); } P.needsUpdate = true;
  }
  /** Left alone it runs out a little: the last gaps close, and it becomes one skin with clean edges. */
  uitvloeien(dt) {
    this.vloei = Math.min(1, this.vloei + dt / 1.6); if (this.t - (this.vloeiT || 0) < 0.07 && this.vloei < 1) return; this.vloeiT = this.t; const U = this.S.surface, g = U.gap;
    for (const [x, y, z] of VLOEI) this.S.paint('mask', V(U.mid.x + x * g, U.mid.y + y * g, U.mid.z + z * g), 1.25 * g, 0.42 * this.vloei, { mode: 'max', hardness: 0.92, guard: this.guard });
  }
  up() { if (this.drukt) { this.drukt = false; this.ctx.audio.loop('huid_brush', false); } if (this.bezig) this.loslaten(); }
  loslaten() { this.bezig = false; this.ctx.client.wince?.(0); }

  // ---- pulling it off
  midden() { const U = this.S.surface; return V(U.mid.x, U.mid.y - 0.50 * U.gap, U.mid.z + 0.3 * U.gap); }
  /** Where she is taken hold of: the upper edge, a little to the right in the picture. It stays there, so the camera stays too. */
  randpunt() { const S = this.S.surface, h = this.rand0 ||= S.nearest(V(S.mid.x + 0.34 * S.gap, S.mid.y + 0.90 * S.gap, S.mid.z + 0.4 * S.gap), 0.08); return S.toWorld(h ? h.rest : this.midden(), V()); }
  greep() {
    const hold = this; return { id: 'masker', at: () => this.randpunt(), need: 1.1, resist: 0.7, flow: 7.5, size: 0.7, r: 0.011, sounds: { press: 'huid_press', give: 'huid_strip_off', flow: 'huid_peel' }, clean: 'Los!',
      onPress: (k, strain) => { this.span = strain; this.lip = k; }, onGive: () => { this.span = 0; this.gaf = true; this.ctx.client.wince?.(0.25, 0); }, onFlow: v => { this.doel = v; }, onClean: () => { this.doel = 1; }, onSlip: () => { this.ctx.ui.label('Iets langer vasthouden', () => hold.randpunt(), 1.4, 'masker'); }, onRelease: () => { this.bezig = false; } };
  }

  update(dt) {
    this.t += dt; const S = this.S, H = this.H, U = S.surface; if (this._vel) this._vel.t = this.t;
    // it dries as soon as it is all over her and left alone
    if (!this.klaar && !this.drukt && this.leeftijd < 1 && (this.leeftijd > 0 || this.dekking >= 1)) { this.stil += dt; if (this.stil > 0.5 && this.vloei < 1) this.uitvloeien(dt); if (this.stil > 0.9) { const was = this.leeftijd; this.leeftijd = Math.min(1, this.leeftijd + dt / DROOG); if (was < 1 && this.leeftijd >= 1) { this.ctx.audio.play('huid_plaster', { intensity: 0.3 }); } } } S.U.uMaskKind.value.y = this.leeftijd; S.U.uMaskKind.value.x = 0.0011 * (1 - 0.30 * this.leeftijd);
    if (this.klaar) { if (this.vrij !== undefined) this.uitzwaai(dt); return; }
    if (this.gaf || this.span > 0.001) this.trek(dt); else if (this._vel?.mesh.visible && this.F < 0.01) this._vel.weg(); this.kwastje(dt); this.wijs(dt);
  }
  /** It sticks, tightens, and jumps on: the front line follows the hand by fits and starts. */
  trek(dt) {
    const v = this.vel, S = this.S, doel = this.gaf ? this.doel || 0 : 0, k0 = 0.030, hard = force() ?? 0.4; const wil = k0 + (1 - k0) * doel, pull = wil - this.F;
    if (!this.gaf) this.F = k0 * 0.75 * (this.lip || 0); else {
      if (!this.glijdt && pull > this.grens) { this.glijdt = true; this.schok = 1; this.ctx.feel.tick('soft'); }
      if (this.glijdt) { this.F += pull * (1 - Math.exp(-dt / (0.055 - 0.02 * hard))); if (pull < 0.005) { this.glijdt = false; this.grens = 0.018 + 0.045 * this.ctx.rand(); } } else if (this.bezig || doel >= 1) this.F += Math.min(pull, dt * 0.030); if (doel >= 1) this.F = to(this.F, 1.0, 0.10, dt);
    }
    this.schok = to(this.schok || 0, 0, 0.14, dt); const rek = this.gaf ? clamp(pull / 0.06) : 0, open = sm(0, 0.10, this.F); this.rek = to(this.rek || 0, this.bezig ? rek : 0, 0.05, dt); const eind = sm(0.50, 0.90, this.F); this.lang = 0.082 - 0.038 * sm(0.50, 0.85, this.F); this.vouw = to(this.vouw ?? 1.2, this.bezig ? 2.36 + (this.naarOns(v) - 2.36) * eind - 0.30 * this.rek + 0.22 * this.schok : 2.55 - 0.5 * eind, this.bezig ? 0.09 : 0.35, dt);
    v.leg({ f: this.F, turn: this.vouw * (0.35 + 0.65 * open), los: 0.0085 + 0.0060 * (1 - this.rek) + 0.004 * this.schok, rek: 0.11 * this.rek, knijp: 0.86 * sm(0.02, 0.16, this.F), wind: 0.4 + 1.6 * this.schok, hand: this.lang + 0.006 * this.rek, opzij: this.opzij(), zw: this.zwaar() });
    // her skin comes along a little before it lets go
    const D = S.dents, tr = this.bezig ? 0.0004 + 0.0017 * Math.max(this.rek, this.span) : 0, X = V().crossVectors(v.T, v.uit).normalize(), f = v.front; for (let i = 0; i < 3; i++) { const h = tr > 1e-5 && this.F < 0.96 && U0(S, f, X, (i - 1) * 0.034); if (h) D[i].set({ point: h, radius: 0.0125, depth: -tr, axis: X, length: 0.014, move: V().copy(v.T).multiplyScalar(-0.0010 * this.rek) }); else D[i].off(); }
    this.ctx.client.wince?.(this.bezig ? 0.10 + 0.30 * this.rek + 0.35 * this.schok : 0, 0); this.af = this.F; if (this.bezig || this.F > 0.03) this.hand(v.eind, v.richt, v.uit);
    if (this.F > 0.985 && !this.klaar) { this.klaar = true; this.af = 1; this.vrij = 0; for (const d of D) d.off(); this.bezig = false; this.ctx.client.wince?.(0); this.ctx.audio.play('huid_peel_off', { intensity: 0.9 }); this.ctx.audio.play('client_sigh', { intensity: 0.5 }); this.ctx.feel.shine(S.surface.toWorld(this.midden(), V()), 0.06); }
  }
  /** How far it has to fold for the hand to come towards us: under her chin straight up from the skin would be down, out of the picture. */
  naarOns(v) { const M = this.ctx.look.camera.matrixWorld, U = this.S.surface, d = U.dirToRest(V().setFromMatrixColumn(M, 2), V()).normalize().addScaledVector(U.dirToRest(V().setFromMatrixColumn(M, 1), V()).normalize(), -0.30); return clamp(Math.atan2(d.dot(v.uit), -d.dot(v.T)), 0.35, 2.36); }
  /** The fingers begin at the side and come to the middle while it comes off. */
  opzij() { return -0.036 * (1 - sm(0.04, 0.45, this.F)); }
  zwaar() { return (this._zw ||= V()).copy(this.ctx.feel.gravity).normalize(); }
  /** Once it is off, the hand holds it up by its upper edge: the whole print of her face, to look at for a moment. Then it goes away. */
  uitzwaai(dt) {
    this.vrij += dt; const v = this.vel, M = this.ctx.look.camera.matrixWorld, U = this.S.surface, as = i => U.dirToRest(V().setFromMatrixColumn(M, i), V()).normalize(), x = as(0), y = as(1), z = as(2), t = this.vrij, op = clamp(t / 0.70), weg = sm(2.2, 3.0, t), H = this.midden().addScaledVector(y, 0.098 - 0.10 * weg).addScaledVector(z, 0.075 + 0.05 * weg).addScaledVector(x, -0.030 + 0.42 * weg), draai = 0.22 * Math.sin(t * 1.5) * sm(0.5, 1.2, t), c = Math.cos(draai), s = Math.sin(draai);
    v.leg({ f: 0.999, turn: this.vouw = to(this.vouw, 1.75, 0.4, dt), los: 0.014, rek: 0, knijp: 0.86, wind: 0.4, hand: this.lang = to(this.lang ?? 0.082, 0.082, 0.25, dt), zw: this.zwaar(), los2: { k: op, H, pak: V().addScaledVector(x, 0.044).addScaledVector(y, -0.007), X: V().addScaledVector(x, -c).addScaledVector(z, s), Y: y, Z: V().addScaledVector(z, -c).addScaledVector(x, -s), zwaai: 1.0 * Math.exp(-Math.max(0, t - 0.4) * 2.4) * Math.sin(t * 6.5) - 0.9 * weg } });
    this.hand(v.eind, v.richt, v.uit); v.mesh.material.userData.door.value = sm(0.15, 0.8, t); if (t > 3.0) { this.opruimen(); this.H.vingers.weg(); }
  }
  /** The mask is gone from her: what stays is fresh skin. */
  opruimen() { const S = this.S; this.vrij = undefined; for (const z of WAAR) { const q = S.surface.zone(z), h = S.surface.nearest(q.centre, 0.09); if (h) { S.paint('glow', h, q.radii.x * 1.5, 0.45, { hardness: 0.1 }); S.paint('red', h, q.radii.x * 1.2, 0.10, { hardness: 0.1 }); } } S.clear('mask'); S.clear('dirt'); this._vel?.weg(); this.leeftijd = 0; S.U.uMaskKind.value.y = 0; }
  hand(p, dir, uit) {
    // thumb and index finger hold the edge: the grip of the tweezers without the tweezers
    const U = this.S.surface, g = this.H.vingers, w = U.toWorld(p, V()), M = this.ctx.look.camera.matrixWorld, x = V().setFromMatrixColumn(M, 0), z = V().setFromMatrixColumn(M, 2); g.knijp(w, z, x);
  }

  /** The brush: it hangs just off her and bends its hairs when it strokes. */
  kwastje(dt) {
    const m = this.mik, H = this.H; if (!m || this.bezig || this.gaf || (this.H.toolNu && this.H.toolNu !== 'kwast')) return; if (!this.drukt && this.t - m.t > 0.15) { this.mik = null; H.vingers.weg(); return; }
    KWAST.node = H.vind(KWAST.model); this.hoog = to(this.hoog, this.drukt ? 0 : 1, this.drukt ? 0.045 : 0.12, dt); if (m.nieuw) { m.nieuw = false; this.lig.copy(m.at); this.ligN.copy(m.n); } this.lig.lerp(m.at, 1 - Math.exp(-dt / (this.drukt ? 0.02 : 0.05))); this.ligN.lerp(m.n, 1 - Math.exp(-dt / 0.07)).normalize();
    // the long handle stays towards us: the arm never lies across her face
    const U = this.S.surface, op = 0.008 * this.hoog - 0.0020 * (1 - this.hoog), p = V().copy(this.lig).addScaledVector(this.ligN, op).applyMatrix4(U.headMatrix), CM = this.ctx.look.camera.matrixWorld, n = V().copy(this.ligN).transformDirection(U.headMatrix).lerp(V().setFromMatrixColumn(CM, 2), 0.62).normalize(), r = V().setFromMatrixColumn(CM, 0);   H.vingers.tool('kwast', KWAST, p, n, r, 0.3 + 0.7 * (1 - this.hoog), { glide: 0.02 });
    H.vingers.haren?.(1 - this.hoog, this.lading, this.k); const d = this.S.dents[0]; if (this.drukt) d.set({ point: U.nearest(m.rest), radius: 0.010, depth: 0.0006 * (1 - this.hoog), axis: V(1, 0, 0), length: 0, move: V() }); else d.off();
  }
  warm(aan) { const v = this.vel; if (aan) v.leg({ f: 0.3, knijp: 0.8, hand: 0.082, zw: this.zwaar() }); else v.weg(); }
  save() { return [this.leeftijd, +this.klaar, this.k.id, this.F, +!!this.gaf, this.doel || 0]; }
  load([leeftijd, klaar, kleur, F = 0, gaf = 0, doel = 0]) { this.genoeg = false; this.waar = null; Object.assign(this, { leeftijd, klaar: !!klaar, F, gaf: !!gaf, doel, af: F, vrij: undefined, bezig: false, span: 0, stil: 0, vloei: leeftijd > 0.15 ? 1 : 0 }); this.kleur(kleur); this._vel?.weg(); if (this.gaf && !this.klaar) this.trek(1e-3); else for (const d of this.S.dents) d.off(); }
  dispose() { this._vel?.dispose(); this.S.thick = false; this.S.U.uPeel.value.w = -1e3; this.S.U.uMaskKind.value.y = 0; }
}
const U0 = (S, f, X, s) => S.surface.nearest(V().copy(f).addScaledVector(X, s), 0.03);
