// Huid: a facial from start to end. This file is the frame: steps, tools and what the pointer does. The spots are in plek.js and soorten.js.
import * as THREE from 'three';
import { SOORTEN, KETEN, PLEKKEN, PIJN } from './soorten.js';
import { Plek } from './plek.js';
import { Vingers } from './vingers.js';
import { klontMaterial } from './klont.js';
import { Lap } from './lappen.js';
import { force } from '../../feel/tick.js';
import { Masker, GUARD, KWAST } from './masker.js';
import { Strip } from './strip.js';
import { Reinigen, Stomen } from './reinigen.js';
import { Verzorgen, TOOL as ZORG } from './verzorgen.js';
import { Bovenlip, heeftLip, lipVan, lipTerug, lipSchoon, SPATEL } from './bovenlip.js';
import { salonTools } from '../wenkbrauwen/stand.js';
const MODELLEN = new URL('../../../assets/beauty/tools_huid.glb', import.meta.url).href;
// what is held under a finger: model, size, how far it works, thickness of the soft stuff under the fingertip
const ONDER = { warm: { model: 'warm_compress', scale: 0.42, r: 0.014, werk: 0.0150, dik: 0.0078 }, ontsmet: { model: 'cotton_pad', scale: 0.36, r: 0.0090, werk: 0.0080, dik: 0.0016, terug: 0.0082 }, watje: { model: 'cotton_pad', scale: 0.36, r: 0.0090, werk: 0.0084, dik: 0.0016, terug: 0.0082 }, kalm: { model: 'cotton_pad', scale: 0.36, r: 0.0090, werk: 0.0080, dik: 0.0016, terug: 0.0082 }, pleister: { model: 'plaster_round', scale: 0.8, r: 0.0075, werk: 0.009, dik: 0.0004, skip: /backing/ } };
// what is held in the hand: model, grip, half the thickness of its handle, how it leans on the skin
const HAND = { lus: { model: 'loop_extractor', pose: 'spatel', r: 0.0022, lean: 0.83, bocht: 0.35, plat: true, schuif: 0.0019, ver: 0.030 }, pincet: { model: 'tweezers_fine', pose: 'pincet', r: 0.0042, lean: 0.80, ver: 0.020 } };
const ROODWEG = 12;   // seconds: the red of pressing goes away by itself, after some twenty seconds only a soft pink is left
// the handling that is held down until something gives way, and with what
const VAST = { vingers: 'druk', lus: 'lus', pincet: 'pluk' };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), to = (a, b, t, dt) => b + (a - b) * Math.exp(-dt / t);

// the steps round the spots that are open to the player
const OPEN = ['reinigen', 'stomen', 'masker', 'verzorgen'];
/** Her own spots, each on its place. Those that are on her already are used again: she never gets them twice. */
function zetPlekken(H) {
  const { ctx, skin } = H, U = skin.surface, B = skin.bumps, L = (PLEKKEN[ctx.who?.id] || PLEKKEN['*']).map(([s, x, y, m], i) => { const van = yy => U.cast(U.mid.x + x * U.gap, U.mid.y + yy * U.gap, 0.3, 0, 0, -1); for (let a = -1, was = null; a > y - 0.055 && y < -1.2; a -= 0.04) { const c = van(a); if (was && (!c || c[0] - was[0] > 0.10 * U.gap)) { y = a + 0.22; break; } was = c; }   // with a short chin this would be on her neck: then up to the edge of her jaw
    const h = van(y), hit = h && U.hit(h[1], h[2], h[3]); return hit && new Plek(H, 'plek' + i, s, hit, m); }).filter(Boolean);
  for (const p of L) { const o = B.get(p.id); if (!o) continue; if (o.at.distanceToSquared(p.at) < 1e-10) p.b = o; else B.remove(o); }
  const nieuw = L.filter(p => !p.b); if (nieuw.length) { const b = B.addAll(nieuw.map(p => p.fields)); nieuw.forEach((p, i) => { p.b = b[i]; }); } return L;
}
/** Only what belongs to her: the spots as they stand, and what was done to her skin. No tools, no hands, no matter. data null: as she came in. */
function terug(ctx, data) {
  lipTerug(ctx.look, ctx.who, data?.delen?.bovenlip);   // the fine hairs on her upper lip are there from the moment she comes in, and what was waxed stays smooth
  const skin = ctx.client.skin, H = { ctx, skin, licht: true, bezig: null, hand: null, t: 0, kruimels: { a: [] } }, L = zetPlekken(H);
  L.forEach((p, i) => { const d = data?.plek?.[i]; if (d) { p.load([...d.slice(0, 5), null, d[3] ? 1 : d[6], d[7], null, d[9]]); } for (let k = 0; k < 40; k++) p.update(0.1); }); if (data?.huid) { skin.restore(data.huid); for (const l of ['wet', 'press', 'foam', 'mask', 'dry']) skin.clear(l); lipSchoon(ctx.look, ctx.who, skin, data.delen?.bovenlip); }
}
class Huid {
  constructor(ctx, vingers, vind) {
    this.ctx = ctx; this.vingers = vingers; this.vind = vind; this.lappen = {}; this.mik = null; this.hoog = 1; this.lig = V(); this.ligN = V(0, 0, 1); this.t = 0; this.bezig = null; this.hand = null; this.tip = V(); this.near = null; this.na = null; this.naN = 0; this.pijnT = -99; this.gezegd = {}; const skin = this.skin = ctx.client.skin, U = skin.surface; this.mats = new Map();
    // her skin as it stands now, with spots and dents: what comes out of her lies on that
    this.surface = (p, far) => { const s = ctx.touch.skinNear(p, far); if (!s) return null; const q = this._p ||= V(); q.copy(p); if (this.druk) q.sub(this.druk.schuif); const d = s.d - skin.lift(q); return { point: s.point, normal: s.normal, d }; };
    this.kruimels = ctx.feel.bits({ surface: (p, far) => this.surface(p, far), max: 160, stick: 0.95, material: this.mats.set('kruim', new THREE.MeshPhysicalMaterial({ color: 0xfaf0d2, roughness: 0.45, clearcoat: 0.3 })).get('kruim') }); ctx.onHead.add(this.kruimels.mesh); this.V = { dicht: 0, kijk: V(1, 0, 0), as: V(1, 0, 0), at: null };
    this.plekken = zetPlekken(this);
    // where nothing that is spread on her may come: eyes, brows, lips, nostrils, and outside the oval of her face
    const g = U.gap, m = U.mid, vrij = (x, y, z, a, b, c, out = false) => ({ c: V(m.x + x * g, m.y + y * g, m.z + z * g), r: V(a * g, b * g, c * g), out }); this.guard = GUARD.map(q => vrij(...q)); this.roodvrij = this.guard.filter((_, i) => i < 2 || (i > 3 && i < 8));   // red skin runs on under her brows and over her jaw
    this.delen = {}; for (const [n, K] of [['reinigen', Reinigen], ['stomen', Stomen], ['strip', Strip], ['masker', Masker], ['verzorgen', Verzorgen]]) if (OPEN.includes(n)) this.delen[n] = new K(this); const lip = lipVan(ctx.look, ctx.who); if (lip) this.delen.bovenlip = new Bovenlip(this, lip); this.masker = this.delen.masker; this.deel = null;
  }
  midden() { const U = this.skin.surface; return V(U.mid.x, U.mid.y - 0.45 * U.gap, U.mid.z + 0.5 * U.gap); }
  /** The other steps of the facial have their own file; here is what they share: hands, pads and her skin. */
  enter(st) { this.binnen = true; this.naar = this.tik = null; this.deel = this.delen[st?.id] || null; if (this.deel) { this.bezig = this.hand = this.near = null; this.wacht = null; this.V.dicht = 0; for (const p of this.plekken) if (p.pleister) { p.pleister.dispose(); p.pleister = null; } this.na = this.onderbroken = null; for (const p of this.plekken) { p.bl = p.wel = p.loop = 0; p.bloedt = false; } } this.deel?.enter?.(); if (st?.id === 'plekjes') this.verderop();
    // a step that was skipped halfway leaves nothing on her
    if (st?.id !== 'reinigen' && this.skin.any('foam')) { this.skin.fade('foam', 0.8); this.skin.fade('dirt', 0.8); } if (st?.id !== 'masker' && this.skin.any('mask')) this.masker?.opruimen();
  }
  setting(tool, k, v) { for (const n in this.delen) if (this.delen[n].tools[tool]) this.delen[n].setting?.(tool, k, v); }
  mat(colour) { let m = this.mats.get(colour); if (!m) this.mats.set(colour, m = klontMaterial(colour)); return m; }
  lap(tool) { const o = ONDER[tool]; if (!o) return null; const L = this.lappen[o.model] ||= new Lap(this.vind(o.model), o); if (!L.group.parent) this.ctx.onHead.add(L.group); return L; }

  get steps() {
    const all = this.plekken, deel = () => (all.length ? all.reduce((s, p) => s + p.stap / p.K.keten.length - (p.gedaan && p.bloedt ? 0.2 : 0), 0) / all.length : 1);
    const D = this.delen; return [D.reinigen?.step(), D.bovenlip?.step(), D.stomen?.step(), { id: 'plekjes', name: 'Onzuiverheden', cam: 'gezichtR', shine: 0.011, tools: ['warm', 'ontsmet', 'vingers', 'lus', 'pincet', 'watje', 'kalm', 'pleister'], tasks: [{ id: 'plek', text: () => this.tekst(), tool: this.kies ? null : this.volgende()?.tool, goal: deel, act: () => this.actie() }] }, D.strip?.step(), D.masker?.step(), D.verzorgen?.step()].filter(Boolean);
  }
  /** What the next handling is, for the spot at hand or the first that is not ready. */
  aanDeBeurt() { const b = this.bloeder(); if (b && (this.nu === b || !this.nu || this.nu.klaar)) return b; const o = this.onderbroken; if (o && !o.klaar && (!this.nu || this.nu.klaar)) return o; const p = (this.nu && !this.nu.klaar ? this.nu : null) || this.nabij(this.vorige); return p?.nu === 'veeg' && this.samen(p).find(q => KETEN[q.nu]?.vast) || p; }   // blackheads: first all of them, then wipe
  /** An earlier spot that bleeds again, so much that it is seen. */
  bloeder() { return this.plekken.find(q => q.gedaan && q.bloedt && q.bl > 0.10); }
  /** The game never takes another tool, spot or step by itself here (host.follow, hostui.markTiles): the next thing lights up, the player clicks. */
  get zelf() { return true; }
  /** The button in the bar: where one can go now. */
  actie() {
    if (this.deel) return null; const b = this.bloeder(); if (b && b !== this.nu) return { text: 'Naar dat plekje', run: () => this.terugNaar(b) }; if (!this.kies) return null; const o = this.onderbroken;
    if (o && !o.klaar) return { text: 'Terug naar je plekje', run: () => { this.onderbroken = null; this.nu = o; this.keten2(o); this.zoom(o); this.ctx.ui.refresh(); } };
    const n = this.nabij(this.vorige); return n ? { text: 'Volgend plekje', run: () => { this.kies = false; this.nu = n; this.keten2(n); this.zoom(n); this.wijs(n, 1.0); this.ctx.ui.refresh(); } } : null;
  }
  /** Back to an earlier spot that bleeds; after that we go on where we were. */
  terugNaar(b) { const was = this.nu; if (was && was !== b && !was.klaar) this.onderbroken = was; this.nu = b; this.keten2(b); this.zoom(b); this.ctx.ui.refresh(); this.wacht = { over: 0.8, f: () => this.ctx.ui.label(b.zeiDat ? 'Dep het bloed weg' : 'Dit plekje bloedt nog na. Dep het even', b.anker, 3, 'plek') }; }
  /** Once in a while a spot that was ready bleeds again, while we are busy somewhere else. Not too often, never the same one twice, and never right at the end. */
  nabloed(dt) {
    const b = this.bloeder(); if (b && !b.zeiDat && b !== this.nu) { b.zeiDat = true; this.ctx.feel.tick('soft'); }
    const n = this.na; if (!n || !this.nu || this.nu === n.p || this.nu.klaar) return; if ((n.t -= dt) > 0) return; this.na = null; this.naN++; n.p.nabloeden(n.k);
  }
  planNa(p) {
    if (this.na || !p.K.bloed?.na || p.gebloed || this.naN >= 3) return; const nog = this.plekken.filter(q => q !== p && !q.gedaan).length; if (nog < 1) return; const r = this.ctx.rand; if (this.naN && r() > 0.62) return; p.gebloed = true; this.na = { p, t: 5 + 9 * r(), k: 0.55 + 0.4 * r() };
  }
  /** It hurts: her face, and now and then a word. wat: 'los' it gives way, 'nog' a deeper bit, 'klaar' it is out, 'dep' a pad on a sore place. */
  pijn(p, wat) {
    const C = this.ctx.client, U = C.skin.surface, z = p.zeer, r = this.ctx.rand; if (wat === 'los' || wat === 'nog') { const k = wat === 'nog' ? z * 0.8 : z; if (k > 0.34) C.react?.(k > 0.72 ? 'pijnErg' : 'pijn', clamp(0.45 + 0.65 * k), p.at.y < U.mid.y - 0.55 * U.gap && Math.abs(p.at.x) < 0.036 ? { ...p.zacht, dicht: 1 } : p.zacht); }
    const sinds = this.t - this.pijnT, kans = wat === 'los' ? clamp((z - 0.30) * 1.55) : wat === 'nog' ? (z > 0.7 ? 0.30 : 0) : wat === 'klaar' ? (z > 0.7 ? 0.6 : 0) : 0.35; if (sinds < (wat === 'los' ? 11 : 5) || r() > kans) return;
    const naam = wat === 'los' ? (PIJN[p.soort] ? p.soort : 'los') : wat, L = PIJN[naam], i = (this.gezegd[naam] = ((this.gezegd[naam] ?? Math.floor(r() * L.length)) + 1) % L.length), [zin, stem] = L[i]; this.pijnT = this.t; this.ctx.ui.say(zin, 1.6 + zin.length * 0.05);
    if (stem) { const who = this.ctx.who || {}; this.ctx.audio.play((who.hij ? 'client_laag_' : 'client_') + stem, { intensity: 0.45 + 0.5 * z, rate: this.toon ||= 0.95 + 0.13 * ([...(who.id || 'x')].reduce((s, c) => s * 31 + c.charCodeAt(0) >>> 0, 7) % 100) / 100 }); } else if (wat === 'klaar') this.ctx.audio.play('client_sigh', { intensity: 0.6 });
  }
  leeg(p) { this.zucht = { p, t: 1.1 }; }
  /** The one to go on with after spot v: close by, first on the same side of her face, so that the view does not go to and fro. The big one comes last. */
  nabij(v) {
    const L = this.plekken.filter(q => !q.klaar), wil = this.ctx.asked?.('soort') || []; if (!v) return L.find(q => q.stap) || L.find(q => wil.includes(q.soort)) || L[0]; const U = this.skin.surface, kant = q => { const x = (q.at.x - U.mid.x) / U.gap; return Math.abs(x) < 0.25 ? 0 : Math.sign(x); }; let best, min = 1e9; for (const q of L) { const w = q.at.distanceTo(v.at) + (kant(q) * kant(v) < 0 ? 0.06 : 0) + (q.K.keten[0] === 'warm' ? 0.5 : 0) - (q.stap ? 0.08 : 0) - (wil.includes(q.soort) ? 0.8 : 0); if (w < min) { min = w; best = q; } } return best;
  }
  /** Her face, turned so that spot p is well in sight, with the hint beside it. */
  kijk(p, sec = 1.2) { const n = V(), at = V(), G = [p, ...this.samen(p)]; for (const q of G) { n.add(q.normal); at.add(q.at); } n.normalize(); at.multiplyScalar(1 / G.length); this.ctx.view({ at: { rest: this.midden().lerp(at, 0.45) }, az: clamp(Math.atan2(n.x, n.z) * 57.3 * 0.75, -42, 42), el: clamp(Math.asin(clamp(n.y, -1, 1)) * 57.3 * 0.65 + 3, -28, 30), dist: 0.50, fov: 26 }, sec); }
  wijs(p, over = 1.3) { this.wacht = { over, f: () => this.ctx.ui.label(this.samen(p).length && p.K.meer || p.K.nu, p.anker, 2.4, 'plek') }; }
  /** Back at this step: to the spot that was begun, or to the next one. */
  verderop() { if (!this.plekken.some(q => q.stap)) return; const b = this.bloeder(); if (b) return this.terugNaar(b); const p = this.aanDeBeurt(); if (!p) return; if (p.stap) { this.nu = p; this.keten2(p); this.zoom(p); } else this.kijk(p); this.wijs(p, 1.8); }
  volgende() { const p = this.aanDeBeurt(); return p && KETEN[p.nu]; }
  tekst() { const b = this.bloeder(); if (b && b !== this.nu) return 'Een eerder plekje bloedt nog na.'; if (this.kies) return this.onderbroken && !this.onderbroken.klaar ? 'Het bloeden is gestopt. Ga verder waar je was.' : 'Dit plekje is klaar. Kies het volgende.'; const p = this.aanDeBeurt(); return p ? KETEN[p.nu].tekst || p.K.tekst : 'Alles is rustig.'; }
  get tools() {
    return {
      warm: { name: 'Warm kussentje', pose: 'none', icon: '<rect x="6" y="12" width="20" height="13" rx="5" class="f"/><path d="M12 9c-1.500-2 1.500-3 0-5M17 9c-1.500-2 1.500-3 0-5M22 9c-1.500-2 1.500-3 0-5"/>', radius: 0.013 },
      lus: { name: 'Lus', pose: 'none', icon: '<circle cx="9" cy="23" r="4" class="f"/><path d="M12 20 26 6"/>', radius: 0.008 }, pincet: { name: 'Pincet', pose: 'none', icon: '<path d="M6 26 17 11c2-3 5-5 9-5M6 26l15-11c3-2 5-5 5-9" class="f"/>', radius: 0.008 },
      ontsmet: { name: 'Ontsmetten', pose: 'none', icon: '<rect x="6" y="9" width="20" height="14" rx="6" class="f"/><path d="M16 12v8M12 16h8"/>', radius: 0.011 }, vingers: { name: 'Vingers', icon: 'handen', pose: 'none' },
      watje: { name: 'Watje', pose: 'none', icon: '<circle cx="16" cy="16" r="10" class="f"/><path d="M11 13c2 2 4-1 6 1s3 0 4 1M12 19c2-1 4 1 7-1"/>', radius: 0.011 }, kalm: { name: 'Lotion', pose: 'none', icon: 'olie', radius: 0.011 }, pleister: { name: 'Pleister', pose: 'none', icon: '<circle cx="16" cy="16" r="9" class="f"/><circle cx="16" cy="16" r="3.500"/>', radius: 0.011 },
      ...Object.assign({}, ...Object.values(this.delen).map(d => d.tools))
    };
  }

  // ---- the spot under the pointer: generous, 7 mm or 46 pixels
  bij(c, f = () => true) { if (!c.hit) return null; let best = null, d = 1e9; for (const p of this.plekken) { if (!f(p)) continue; const a = p.at.distanceTo(c.hit.rest), s = this.ctx.toScreen(p.F.point), q = Math.hypot(s.x - c.x, s.y - c.y), l = Math.min(a / 0.007, q / 46); if (l < 1 && l < d) { d = l; best = p; } } return best; }
  keten(p) {
    // blackheads sit together: first all of them, then wipe once
    const r = p.K.samen && p.nu === 'veeg' && this.plekken.find(q => q.K.samen && KETEN[q.nu]?.vast && q.at.distanceTo(p.at) < 0.03); if (r) { this.nu = r; this.keten2(r); this.ctx.ui.refresh(); return; }
    // and as long as something lies there the view stays on them
    const nog = p.klaar && this.samen(p).find(q => q.nu === 'veeg'); if (nog) { this.ctx.feel.shine(p.F.point, 0.008); this.nu = nog; this.keten2(nog); this.ctx.ui.refresh(); this.wacht = { over: 0.7, f: () => this.ctx.ui.label('Ook hier', nog.anker, 2.4, 'plek') }; return; }
    this.nu = p; this.schakels(p); this.ctx.ui.refresh(); if (p.klaar) { this.planNa(p); p.parel?.clear(); this.ctx.feel.shine(p.F.point, 0.006); this.vorige = p; this.wacht = { over: 0.9, f: () => { this.ctx.ui.chain(null); this.nu = null; if (this.aanDeBeurt()) { this.kies = true; this.ctx.ui.refresh(); } else { this.onderbroken = null; this.slot(0); } } }; } else this.wacht = null; }
  /** All of them done: she breathes out, and each place lights up for a moment, one after the other, and then her whole face. */
  slot(i) {
    this.wacht = { over: i ? 0.13 : 1.3, f: () => { const p = this.plekken[i]; if (!i) this.ctx.audio.play('client_sigh', { intensity: 0.6 }); if (p) { this.ctx.feel.shine(p.F.point, 0.006); this.slot(i + 1); } else this.ctx.feel.shine(this.skin.surface.toWorld(this.midden(), V()), 0.045); } };
  }
  /** The others of a group that goes together, as far as they are not ready. */
  samen(p) { return p.K.samen ? this.plekken.filter(q => q !== p && q.K.samen && !q.klaar && q.at.distanceTo(p.at) < 0.045) : []; }
  /** Close enough to work on p: the camera was brought to it (or to its group), or it is large enough in the picture as it is now. */
  dichtbij(p) { const n = this.naar, s = this.ctx.toScreen(p.F.point); return n === p || (!!n && p.K.samen && n.K.samen && n.at.distanceTo(p.at) < 0.045) || s.scale > innerHeight / 0.105; }
  /** A press on a spot that is still far away works like any other. Only a short tap means: go there. The camera does, when the finger is up again. */
  tikt(p, c) { this.tik = { p, x: c.x, y: c.y, t: this.t }; }
  kiezen(p) { if (p.klaar) return; this.nu = p; this.keten2(p); this.zoom(p, undefined, true); this.wijs(p, 0.9); this.ctx.ui.refresh(); }
  /** Only after a click or a tap (koos), never because of a stroke. */
  zoom(p, dist = p.K.ver || 0.14, koos = false) {
    this.naar = p;
    let n = p.normal, at = p.at; if (p.K.samen && p.nu === 'veeg') { const G = this.plekken.filter(q => q === p || (q.K.samen && q.at.distanceTo(p.at) < 0.045)); if (G.length > 1) { n = V(); at = V(); for (const q of G) { n.add(q.normal); at.add(q.at); } n.normalize(); at.multiplyScalar(1 / G.length); dist = 0.19; } } else if (p.K.naar) at = V().copy(at).lerp(this.midden(), p.K.naar);   // what hurts is seen from a little further away, with her eyes and mouth in the picture too.   to wipe: all of them in one picture
    this.ctx.view({ at: { rest: at }, az: Math.atan2(n.x, n.z) * 57.3 * 0.72, el: Math.asin(clamp(n.y, -1, 1)) * 57.3 * 0.7 + 4, dist, fov: 26 }, 0.8, koos); }

  /** Where the hand is going, on her skin as it is now. */
  richtHand(c) { if (!(ONDER[c.tool] || HAND[c.tool]) || !c.hit) { this.mik = null; return; } const U = this.skin.surface, m = this.mik ||= { tool: c.tool, at: V(), n: V(), rest: V(), nieuw: true }; m.tool = c.tool; m.rest.copy(c.hit.rest); U.toRest(c.hit.point, m.at); U.dirToRest(c.hit.normal, m.n).normalize(); m.t = this.t; }
  pick(tool) { this.toolNu = tool; for (const k in this.lappen) this.lappen[k].schoon(); if (tool === 'watje' && !this.deel && this.nu?.K.samen && this.nu.nu === 'veeg') this.zoom(this.nu); else if (tool && !this.deel && this.nu && !this.nu.klaar && KETEN[this.nu.nu]?.tool === tool && !this.dichtbij(this.nu)) this.zoom(this.nu);   // blackheads: all of them in one picture to wipe
    this.rustT = 1; this.mik = null; this.hoog = 1; for (const k in this.lappen) this.lappen[k].hide(); if (!this.bezig) this.vingers.weg(); for (const p of this.plekken) p.stof?.schoon(); for (const p of this.plekken) if (!p.klaar && p.leeg) p.haar?.clear(); this.deel?.pick(tool); }

  hover(c) {
    if (this.deel) return this.deel.hover(c);
    if (Math.hypot(c.x - (this.muis?.x ?? -99), c.y - (this.muis?.y ?? -99)) > 2) { this.rustT = 0; this.muis = { x: c.x, y: c.y }; }
    this.richtHand(c);
    const p = this.zoek(c); this.near = p; if (!p) return; const need = KETEN[p.nu]; if (need.tool === c.tool && need.vast && !p.vanzelf) this.ctx.ui.label(p.nogWat || p.K.label, p.anker, 0.3, 'plek'); if (c.tool === 'vingers') this.richt(p, c);
  }
  /** The spot under the pointer: rather one that waits for this tool. */
  zoek(c) { return this.bij(c, q => !q.klaar && KETEN[q.nu].tool === c.tool) || this.bij(c, q => !q.klaar); }
  /** Along her skin, down with the pull of the earth: head rest space. */
  opzij(p) { const g = V().copy(this.ctx.feel.gravity); g.addScaledVector(p.stand, -g.dot(p.stand)); return g.lengthSq() < 1e-4 ? g.set(1, 0, 0) : g.normalize(); }
  /** The fingers come low from left and right in the picture, turned so far that what runs down has a free way between them. */
  richt(p) {
    const M = this.ctx.look.camera.matrixWorld, U = this.skin.surface, n = p.normal, x = U.dirToRest(V().setFromMatrixColumn(M, 0), V()), g = V().copy(this.ctx.feel.gravity).normalize(); x.addScaledVector(n, -x.dot(n)).normalize(); g.addScaledVector(n, -g.dot(n)); const l = g.length();
    if (l > 0.12) { const y = V().crossVectors(g.multiplyScalar(-1 / l), n), t = clamp((l - 0.12) / 0.4) * 0.85; const h = Math.atan2(V().crossVectors(x, y).dot(n), x.dot(y)); x.applyAxisAngle(n, clamp(h, -0.75, 0.75) * t); } { const U = this.skin.surface, onder = 0.84 - 0.8 * Math.max(0, Math.abs(p.at.x - U.mid.x) / U.gap - 0.35) - (p.at.y - U.mid.y) / U.gap; x.applyAxisAngle(n, -0.62 * clamp((0.42 - onder) / 0.25)); } this.V.as.copy(x);   // close under her towel the right finger comes from lower down, not from beneath it this.V.at = p;
  }

  down(c) {
    if (this.deel) return this.deel.down(c);
    if (!c.hit) return false; this.richtHand(c); const p = this.zoek(c);
    if (VAST[c.tool]) { if (!p) return false; const nu = p.nu; if (nu !== VAST[c.tool] && !(p.leeg && nu === 'veeg' && p.K.keten.includes(VAST[c.tool]))) { return this.anders(p, c); } if (!this.dichtbij(p)) this.tikt(p, c); this.hand = c.tool; this.bezig = this.druk = this.nu = p; this.keten2(p); if (c.tool === 'vingers') this.richt(p); this.ctx.feel.hold(p.greep(p.anker)); return true; }
    this.drukt = true; this.streek = 0; if (c.tool === 'pleister') { if (p?.nu !== 'pleister') { this.drukt = false; return false; } this.plak = { p, t: 0 }; return true; }
    if (p && KETEN[p.nu].tool !== c.tool && !(p.vuil && c.tool === 'watje') && !(p.leeg && c.tool === 'kalm')) return this.anders(p, c);
    if (p) { if (p !== this.nu && p.gedaan && p.bloedt && this.nu && !this.nu.klaar) this.onderbroken = this.nu; this.nu = p; this.keten2(p); if (!this.dichtbij(p)) this.tikt(p, c); } this.veeg(c.tool, c.hit.rest, c.hit.rest, 0, 0.016, true); return true;
  }
  /** This spot needs something else first: say it, and let the right thing light up. */
  anders(p, c) { const t = KETEN[p.nu]; this.drukt = false; this.stil = true; this.nu = p; this.keten2(p); if (!this.dichtbij(p)) this.tikt(p, c); this.ctx.ui.label(`Eerst ${t.eerst}`, p.anker, 1.6, 'plek'); this.ctx.ui.refresh(); return true; }
  keten2(p) { this.wacht = null; this.kies = false; this.schakels(p); }
  schakels(p) { const L = p.gedaan && p.bloedt ? ['dep'] : p.K.keten; this.ctx.ui.chain(L.map(k => ({ id: k, name: KETEN[k].naam, tool: KETEN[k].tool })), p.gedaan && p.bloedt ? 0 : p.stap); }
  move(c) { if (this.tik && Math.hypot(c.x - this.tik.x, c.y - this.tik.y) > 14) this.tik = null;   // a stroke, not a tap
    if (this.deel) return this.deel.move(c); if (VAST[c.tool] || !c.hit || this.stil) return; this.richtHand(c); if (c.tool === 'pleister') return; this.veeg(c.tool, c.hit.rest, c.prev?.rest || c.hit.rest, c.moved || 0, c.dt, true); }
  /** Pads: what they do depends on what is in them. Also held still they work on: then `verf` is false, for nothing new is touched. */
  veeg(tool, p, from, met, dt, verf) {
    const R = ONDER[tool].werk, S = this.skin; this.geveegd = true; const raak = this.plekken.filter(q => q.at.distanceTo(p) < R * 0.95); this.streek += met + dt * 0.006;
    if (tool !== 'warm') for (const q of raak) { if (q.bloed > 0) { const n = q.depBloed(dt, met); if (n > 0) { this.lappen.cotton_pad?.vlek(q.mond(), q.b.blood + 0.5 * q.loop, n); if (!q.depte) { q.depte = true; if (q.zeer > 0.4) this.pijn(q, 'dep'); } } } if (q.nu === 'dep' && q.bloed < 0.01) { q.dept = (q.dept || 0) + dt + met * 5; if (q.dept > 0.7) { q.dept = 0; q.verder('dep'); this.ctx.feel.tick('click'); } } }
    if (tool === 'warm') { if (verf) S.paint('red', p, R, 0.10, { hardness: 0.1, from }); for (const q of raak) { q.warmte = clamp(q.warmte + dt * 0.6); if (q.warmte > 0.97 && q.nu === 'warm') { q.nat = 0.5; q.verder('warm'); this.ctx.feel.tick('click'); } } }
    else if (tool === 'ontsmet') { if (verf) { S.paint('wet', p, R, 0.5, { hardness: 0.6, from, grain: 'cloth' }); S.paint('dirt', p, R, 0.4, { mode: 'wipe', from }); } for (const q of raak) { q.dep = (q.dep || 0) + dt * 0.7 + met * 14; if (q.dep > 1 && q.nu === 'ontsmet') { q.nat = 0.6; q.verder('ontsmet'); this.ctx.audio.play('huid_wipe', { intensity: 0.4 }); } } }
    else if (tool === 'watje') {
      // the pad itself takes what lies loose (see onder); behind it her skin is clean and shines
      for (const q of this.plekken) q.parel?.push(p, R); this.kruimels.wipe(p, R * 1.3); if (verf) { S.paint('wet', p, R * 0.92, 0.62, { hardness: 0.62, from, grain: met > 1e-5 ? 'hairs' : null }); S.paint('dirt', p, R, 0.5, { mode: 'wipe', from }); } for (const q of raak) q.aan = true; for (const q of raak) if (q.nu === 'veeg' && !q.vuil && !q.K.samen) { q.dep = (q.dep || 0) + dt + met * 12; if (q.dep > 0.4) { q.dep = 0; q.verder('veeg'); this.ctx.feel.tick('click'); } }
    } else if (tool === 'kalm') { if (verf) { S.paint('wet', p, R, 0.5, { hardness: 0.5, from, grain: 'cloth' }); S.paint('red', p, R * 1.3, clamp(dt * 1.6 + met * 9), { mode: 'wipe', from }); } for (const q of this.plekken) if (q.parel?.n && !q.parel.push(p, R * 1.25) && q.leeg && raak.includes(q)) q.parel.rol(); this.kruimels.wipe(p, R); for (const q of raak) if (q.leeg) { q.kalm = clamp(q.kalm + dt * 0.55 + met * 6); if (q.kalm > 0.96 && q.nu === 'kalm' && q.bloed < 0.02) { if (q.soort === 'bult') { q.wel = 0.22; q.lucht = 0.4; } q.verder('kalm'); } } }
  }
  up(c) { this.stil = false; const k = this.tik; this.tik = null; if (this.deel) return this.deel.up(c); if (k && !c?.hard && this.t - k.t < 0.35) { this.drukt = false; if (this.bezig) { this.bezig = null; this.ctx.client.wince?.(0); } return this.kiezen(k.p); } this.drukt = false; if (this.bezig) { const p = this.bezig; this.bezig = null; this.ctx.client.wince?.(0); if (!this.wacht) this.straks(p); } }
  /** One blackhead of a group: first the others. */
  straks(p) {
    const rest = this.samen(p).find(q => KETEN[q.nu]?.vast); if (rest && p.nu === 'veeg') { this.nu = rest; this.keten2(rest); this.ctx.ui.refresh(); }
  }

  update(dt) {
    if (this.deel) { this.t += dt; if (this.wacht && (this.wacht.over -= dt) <= 0) { const f = this.wacht.f; this.wacht = null; f(); } for (const p of this.plekken) p.update(dt); if (this.skin.data.wet) this.skin.fade('wet', 6); this.irritatie(dt); this.skin.fade('red', this.gloed ? 3 * ROODWEG : ROODWEG); this.deel.update(dt); this.handen(dt); return; }
    if (this.t > (this.laatst || 0) + 0.16) { const q = this.plekken.find(q => q.K.samen && q.nu === 'veeg' && q.aan && !q.vuil); if (q) { this.laatst = this.t; q.aan = false; q.verder('veeg'); this.ctx.feel.tick('click'); } }   // of a group each is ready as soon as nothing lies there any more
    this.t += dt; const F = this.V, b = this.hand === 'vingers' ? this.bezig : null, S = this.skin; if (this.drukt && this.mik && ONDER[this.mik.tool] && this.mik.tool !== 'pleister' && !this.geveegd) { const m = this.mik.rest; this.veeg(this.mik.tool, m, m, 0, dt, false); } this.geveegd = false; if (this.wacht && (this.wacht.over -= dt) <= 0) { const f = this.wacht.f; this.wacht = null; f(); } for (const p of this.plekken) p.update(dt);
    if (this.zucht && !this.bezig && (this.zucht.t -= dt) <= 0) { const z = this.zucht.p; this.zucht = null; this.pijn(z, 'klaar'); }
    this.nabloed(dt); this.irritatie(dt); if (S.data.wet) S.fade('wet', 2.6); S.fade('red', this.gloed ? 3 * ROODWEG : ROODWEG);
    // ---- fingers: they come in, press down and together, tremble a little when it gets tight, give way at the pop
    const p = b || F.at, uit = this.ctx && !b && !(this.near && this.near === F.at && this.near.nu === 'druk'); F.dicht = to(F.dicht, b ? 1 : uit ? 0 : 0.35, b ? 0.055 : 0.13, dt); const zie = F.dicht > 0.012 && p; if (!zie) { S.dents[0].off(); S.dents[1].off(); if (uit) F.at = null; }
    if (zie) {
      const D = p.K.druk, k = p.k, tr = p.strain * p.strain * 0.00009, as = F.as, gap = 0.0130 - (0.0130 - D.greep) * (0.35 * F.dicht + 0.65 * k) - 0.0009 * p.puls + Math.sin(this.t * 71) * tr, hard = this.hard = to(this.hard ?? 0.4, force() ?? 0.4, 0.05, dt), diep = D.diep * k * F.dicht * (0.86 + 0.36 * hard) * (1 + 0.10 * p.puls), weg = 0.016 * (1 - F.dicht) ** 1.3, n = p.F.normal, rechts = V().copy(as).transformDirection(S.surface.headMatrix); p.b.axis.copy(as);
      this.vingers.druk(p.F.point, n, rechts, { gap: gap + weg * 0.9, deep: diep + Math.sin(this.t * 63) * tr, off: weg, k: k * F.dicht * (0.86 + 0.24 * hard) });
      for (const [i, s] of [[0, -1], [1, 1]]) { const dent = S.dents[i]; if (diep < 1e-5) { dent.off(); continue; } const h = S.surface.nearest(V().copy(p.at).addScaledVector(as, s * gap)), wijs = V().copy(as).multiplyScalar(-s); dent.set({ point: h, radius: 0.0074, depth: diep, axis: wijs, length: 0.0006, move: V().copy(wijs).multiplyScalar(0.0017 * k) }); }
      if (b) { this.ctx.client.wince?.((0.18 + 0.62 * p.strain + 0.32 * (p.given && !p.leeg ? 1 : 0)) * (0.62 + 0.55 * p.zeer), p.side, p.zacht); }
    }
    if (!zie) { if (this.mik && HAND[this.mik.tool] || this.bezig && HAND[this.hand]) this.inHand(dt); else this.onder(dt); } else for (const k in this.lappen) this.lappen[k].hide();
    for (const q of this.plekken) if (q.haar?.n) this.haartje(q, dt);
    this.handen(dt);
  }
  /** Skin that was squeezed stays irritated for the rest of the day: uneven red patches round the spots, that no lotion takes away. They only sink so far. */
  irritatie(dt) {
    if ((this.irT = (this.irT || 0) + dt) < 0.7) return; this.irT = 0; const S = this.skin, U = S.surface, koel = 1 - 0.22 * (this.delen.verzorgen?.gerold || 0); for (const p of this.plekken) {
      if (!p.leeg || p === this.bezig) continue; const I = p.irri ||= this.vlekken(p); for (const v of I) { const wil = v.k * (1 - 0.35 * p.kalm) * koel, is = S.read('red', v.at); if (is < wil - 0.03) S.paint('red', v.at, v.r, Math.min(0.26, 1.3 * (wil - is)), { hardness: 0.0, guard: this.roodvrij }); }
    }
    // squeezed all over, her whole face glows a little: the cheeks most, uneven, and it goes down with the cold roller and the cream
    const druk = this.plekken.filter(p => p.leeg && !p.K.samen).length / Math.max(1, this.plekken.filter(p => !p.K.samen).length); if (druk > 0.2) for (const v of this.gloed ||= this.blos()) { const wil = v.k * druk * koel * (this.delen.verzorgen?.klaar ? 0.75 : 1), is = S.read('red', v.at); if (is < wil - 0.02) S.paint('red', v.at, v.r, Math.min(0.10, 1.3 * (wil - is)), { hardness: 0.0, guard: this.roodvrij }); }
  }
  /** Where her face flushes: beside the nose, over both cheeks, on forehead and chin; no two patches alike. */
  blos() { const U = this.skin.surface, r = this.ctx.rand; return [[0.62, -0.62, 0.30], [-0.62, -0.62, 0.30], [0.95, -0.95, 0.24], [-0.95, -0.95, 0.24], [0.30, -0.45, 0.24], [-0.34, -0.50, 0.24], [0.25, 0.85, 0.16], [-0.35, 0.95, 0.14], [0.10, -1.75, 0.20]].map(([x, y, k]) => { const q = U.nearest(V(U.mid.x + (x + 0.16 * (r() - 0.5)) * U.gap, U.mid.y + (y + 0.16 * (r() - 0.5)) * U.gap, U.mid.z + 0.02), 0.06); return q && { at: q, r: 0.012 + 0.008 * r(), k: k * (0.75 + 0.5 * r()) }; }).filter(Boolean); }
  vlekken(p) {
    const U = this.skin.surface, z = p.K.irri ?? 0.2, n = z > 0.3 ? 4 : z > 0.15 ? 3 : 1, x = V(1, 0, 0).addScaledVector(p.normal, -p.normal.x).normalize(), y = V().crossVectors(p.normal, x), s = p.b.seed * 40, h = i => { const q = Math.sin(s + i * 12.9898) * 43758.5453; return q - Math.floor(q); };
    return Array.from({ length: n }, (_, i) => { const a = 6.2831853 * (i / n + 0.2 * h(i)), d = i ? (0.0060 + 0.0080 * h(i + 9)) * (0.6 + z) : 0, q = U.nearest(V().copy(p.at).addScaledVector(x, Math.cos(a) * d).addScaledVector(y, Math.sin(a) * d), 0.02); return q && { at: q, r: (i ? 0.0065 + 0.0065 * h(i + 5) : 0.0110) * (0.75 + z), k: Math.min(0.85, z * 1.25) * (i ? 0.55 + 0.45 * h(i + 3) : 1) }; }).filter(Boolean);
  }
  /** A tool in the hand: it floats along with the pointer, comes to a spot by itself when it is near, and works there while the button is down. */
  inHand(dt) {
    for (const k in this.lappen) this.lappen[k].hide(); const b = this.bezig, m = this.mik, S = this.skin, U = S.surface, naam = b ? this.hand : m.tool, o = HAND[naam]; if (!b && this.t - m.t > 0.15) { this.mik = null; this.hoog = 1; this.vingers.weg(); return; } o.node = this.vind(o.model);
    const p = b || (this.near && KETEN[this.near.nu]?.tool === naam ? this.near : null), k = b ? b.k : 0, at = V(), n = V(); if (p) { p.mond(at); n.copy(p.stand); } else { at.copy(m.at); n.copy(m.n); } this.hoog = to(this.hoog, b ? 0 : p ? 0.35 : 1, b ? 0.045 : 0.10, dt); if (m?.nieuw) { m.nieuw = false; this.lig.copy(at); this.ligN.copy(n); } this.lig.lerp(at, 1 - Math.exp(-dt / (b ? 0.018 : 0.05))); this.ligN.lerp(n, 1 - Math.exp(-dt / 0.06)).normalize();
    const tip = this.tip.copy(this.lig).addScaledVector(this.ligN, 0.009 * this.hoog), r = V().setFromMatrixColumn(this.ctx.look.camera.matrixWorld, 0), st = b ? b.strain : 0, d = S.dents[0]; let dicht = 0;
    if (b && naam === 'lus') { const s = Math.min(1, k * 1.2); tip.addScaledVector(this.ligN, -0.0003 * s); d.set({ point: b.at, radius: 0.0042, depth: 0.0008 * s, axis: V(1, 0, 0), length: 0, move: V() }); this.ctx.client.wince?.(0.12 + 0.30 * st, b.side, b.zacht); }
    else if (b && naam === 'pincet') { // it takes hold, the skin comes along a little, then the hair slides out
      dicht = Math.min(1, k * 2.5); b.ver = to(b.ver || 0, b.given ? Math.min(0.017, 0.0015 + b.v * b.haar.L * 0.80) : 0.0010 * st, b.given ? 0.10 : 0.03, dt); tip.addScaledVector(this.trek(b), b.ver); d.set({ point: b.at, radius: 0.0030, depth: -0.0009 * (b.given ? 0.35 * (1 - b.v) : st), axis: V(1, 0, 0), length: 0, move: V() }); this.ctx.client.wince?.(0.14 + 0.45 * st + 0.15 * (b.given && !b.leeg ? 1 : 0), b.side, b.zacht); if (b.given && !b.haar.n) b.haar.toon(tip, tip, b.stand, 0.001, 0); }
    else d.off();
    const beef = st * st * 0.00007, w = V().copy(tip).addScaledVector(this.ligN, Math.sin(this.t * 67) * beef).applyMatrix4(U.headMatrix); this.vingers.tool(naam, o, w, V().copy(this.ligN).transformDirection(U.headMatrix), r, naam === 'pincet' ? dicht : b ? 0.3 + 0.7 * k : 0, { dicht, glide: 0.015 });
  }
  /** Which way a hair is pulled: up from the skin and a little towards the hand. */
  trek(p) { const C = this.ctx.look.camera.matrixWorld, U = this.skin.surface, x = U.dirToRest(V().setFromMatrixColumn(C, 0), V()), y = U.dirToRest(V().setFromMatrixColumn(C, 1), V()); return V().copy(p.stand).multiplyScalar(0.55).addScaledVector(x, 0.62).addScaledVector(y, 0.45).normalize(); }
  /** The hair between the pore and the tweezers; when it is out it curls up and hangs from the tweezers. */
  haartje(p, dt) {
    const h = p.haar, vast = this.bezig === p, M = p.mond(); if (!vast && !p.leeg) p.ver = to(p.ver || 0, Math.min(0.006, p.v * h.L * 0.35), 0.2, dt); if (p.leeg) p.los = clamp(p.los + dt / 0.22); if (!vast && p.leeg) { p.weg = (p.weg || 0) + dt; if (p.weg > 0.7) { h.clear(); return; } }
    const tip = p.leeg ? this.tip : V().copy(M).addScaledVector(this.trek(p), p.ver); if (vast) tip.copy(this.tip); const g = V().copy(this.ctx.feel.gravity).normalize(), los = p.leeg ? p.los * p.los * (3 - 2 * p.los) : 0, eind = V().copy(M).lerp(V().copy(tip).addScaledVector(g, 0.0028).addScaledVector(p.stand, 0.0030).addScaledVector(this.trek(p), 0.0048), los); h.toon(eind, tip, p.stand, Math.max(tip.distanceTo(eind) * 1.02, p.leeg ? h.L * (1 - 0.35 * los) : p.v * h.L), p.leeg ? 0 : 0.5);
  }
  /** Everything I have in the picture for one frame, so that the first touch does not stutter. */
  warm(aan) {
    for (const t in ONDER) { const L = this.lap(t); L.group.visible = aan; } for (const p of this.plekken) if (p.klein) p.klein.mesh.visible = aan || !!p.klein.n;
    for (const n in this.delen) this.delen[n].warm(aan); if (!aan) { this.vingers.warm(false); this.vingers.weg(); return; } const p = this.plekken[0]; if (!p) return; p.volg(); const r = V().setFromMatrixColumn(this.ctx.look.camera.matrixWorld, 0); const wat = [...Object.entries(HAND), ...(this.masker ? [['kwast', KWAST]] : []), ...(this.delen.verzorgen ? Object.entries(ZORG) : []), ...(this.delen.bovenlip ? [['liphars', SPATEL]] : [])]; for (const [, o] of wat) o.node = this.vind(o.model); this.vingers.warm(true, wat, p.F.point); this.vingers.druk(p.F.point, p.F.normal, r, { gap: 0.012, deep: 0, off: 0.004, k: 0 });
  }
  /** The pad or plaster under the finger: it floats along with the pointer, and presses the skin a little where it works. */
  onder(dt) {
    if (this.mik && !this.drukt && !this.plak && this.t - this.mik.t > 0.15) this.mik = null; const m = this.mik, S = this.skin, U = S.surface; if (this.bezig || this.V.dicht > 0.012) { for (const k in this.lappen) this.lappen[k].hide(); return; } if (!m) { if (this.hoog < 1) this.hoog = 1; for (const k in this.lappen) this.lappen[k].hide(); for (const p of this.plekken) p.stof?.schoon(); this.vingers.weg(); return; }
    const o = ONDER[m.tool], L = this.lap(m.tool), pl = this.plak; if (pl) { pl.t += dt; m.at.copy(pl.p.plaats); m.n.copy(pl.p.stand); m.rest.copy(pl.p.at); }
    const op = this.drukt || pl; this.hoog = to(this.hoog, op ? 0 : 1, op ? 0.05 : 0.12, dt); if (m.nieuw) { m.nieuw = false; this.lig.copy(m.at); this.ligN.copy(m.n); } this.lig.lerp(m.at, 1 - Math.exp(-dt / (op ? 0.022 : 0.05))); this.ligN.lerp(m.n, 1 - Math.exp(-dt / 0.06)).normalize();
    const druk = 1 - clamp(this.hoog * 3), x = U.dirToRest(V().setFromMatrixColumn(this.ctx.look.camera.matrixWorld, 0), V()), off = 0.011 * this.hoog, dent = S.dents[0]; if (druk > 0.01) dent.set({ point: U.nearest(m.rest), radius: m.tool === 'pleister' ? 0.0075 : 0.0105, depth: (m.tool === 'pleister' ? 0.0007 : 0.0011) * druk, axis: V(1, 0, 0), length: 0, move: V() }); else dent.off();
    const verschil = V().subVectors(m.at, m.rest); const mee = this.vingers.o.lengthSq() ? U.dirToRest(this.vingers.o, V()).multiplyScalar(this.vingers.o.length()) : V(); L.leg(S, V().copy(this.lig).sub(verschil).add(mee), this.ligN, x, off - 0.0008 * druk, 0.55, verschil.lengthSq() > 4e-8 ? verschil : null); const hoger = L.op || 0; L.mee(V().copy(this.lig).add(mee).addScaledVector(L.Z, off - 0.0008 * druk + hoger)); if (this.vingers.w > 0.9) L.hide(); L.druk((o.terug ? 0.78 : 0.55) * druk);
    const y = U.dirToRest(V().setFromMatrixColumn(this.ctx.look.camera.matrixWorld, 1), V()), back = V().copy(x).multiplyScalar(0.63).addScaledVector(y, -0.78); back.addScaledVector(this.ligN, -back.dot(this.ligN)).normalize(); L.krul(back.dot(L.X) * (o.terug || 0), back.dot(L.Y) * (o.terug || 0), -back.dot(L.X), -back.dot(L.Y), o.terug ? 0.0010 + 0.0026 * druk : 0.0012 * (1 - druk), o.werk * 0.95); back.multiplyScalar(o.terug || 0); const vp = V().copy(this.lig).add(back), sk = o.terug && this.surface(vp, 0.02); if (sk) vp.addScaledVector(sk.normal, -sk.d);
    // what lies on her skin sticks to the pad and goes along
    if (o.terug) { const c = V().copy(this.lig).addScaledVector(this.ligN, off).add(mee); let n = 0; for (const q of this.plekken) { const M = q.stof; if (!M?.n) continue; if (druk > 0.4 && m.tool !== 'ontsmet') n += M.dek(c, this.ligN, o.werk * 0.93, V().copy(back).normalize().negate()); else if (M.dekt) { M.pad.copy(c); M.padN.copy(this.ligN); } } if (n && this.t - (this.klonk || 0) > 0.25) { this.klonk = this.t; this.ctx.audio.play('huid_wipe', { intensity: 0.6 }); } }
    const at = vp.addScaledVector(this.ligN, off + o.dik * (1 - 0.5 * druk) - 0.0008 * druk).addScaledVector(L.Z, hoger).applyMatrix4(U.headMatrix), n = V().copy(this.ligN).transformDirection(U.headMatrix), r = V().setFromMatrixColumn(this.ctx.look.camera.matrixWorld, 0); this.vingers.dep(at, n, r, 0.7 * druk);
    if (pl && pl.t > 0.22 && !pl.vast) { pl.vast = true; this.zetPleister(pl.p); this.ctx.audio.play('huid_plaster', { intensity: 0.6 }); } if (pl && pl.t > 0.45) { this.plak = null; if (pl.p.nu === 'pleister') pl.p.verder('pleister'); }   // one is enough, also when the button stays down
    if (pl?.vast) L.hide(); else if (m.tool === 'pleister' && !this.plekken.some(q => q.nu === 'pleister')) { L.hide(); this.vingers.weg(); }
  }
  zetPleister(p) { if (p.pleister) return; const rood = p.bl; p.bl = p.wel = p.loop = 0; p.smeer = 0; const L = p.pleister = new Lap(this.vind('plaster_round'), ONDER.pleister); this.ctx.onHead.add(L.group); const x = this.skin.surface.dirToRest(V().setFromMatrixColumn(this.ctx.look.camera.matrixWorld, 0), V()); const D = this.skin.dents, zonder = q => { const diep = D.map(d => d.depth); for (const d of D) d.depth = 0; const h = this.skin.lift(q); D.forEach((d, i) => { d.depth = diep[i]; }); return h; }; L.plak(this.skin.surface, zonder, p.plaats, p.stand, x, 0.0001, p.at, p.normal); if (rood > 0.02 || p.K.bloed) L.vlek(null, 0.0011 + 0.0009 * rood, 0.5); }   // shaped to her skin without the dent of the finger that presses it on

  /** After everything has its place: the hands move, and the matter knows where the fingers are. */
  handen(dt) {
    this.masker?.vooraf();     const w = !!(this.deel || this.bezig || this.drukt || this.plak || this.plekken.some(p => p.haar?.n && p.leeg)); this.rustT = w ? 0 : (this.rustT || 0) + dt; const P = this.deel ? null : (this.bezig || this.near)?.F.point || (this.mik && this.skin.surface.toWorld(this.mik.rest, V())); this.vingers.update(dt, w, this.rustT, P); this.skin.fingers = this.vingers.solids; for (const p of this.plekken) if (p.stof) { p.stof.solids = this.vingers.solids; if (p.stof.n && this.vingers.solids.length && !p.stof.awake) p.stof.wake(); } }
  snapshot() { return { nu: this.plekken.indexOf(this.nu), la: this.plekken.indexOf(this.vorige), na: this.na && [this.plekken.indexOf(this.na.p), this.na.t, this.na.k], naN: this.naN, tool: this.toolNu ?? null, plek: this.plekken.map(p => p.save()), kr: this.kruimels.save(), huid: this.skin.snapshot(), delen: Object.fromEntries(Object.entries(this.delen).map(([n, d]) => [n, d.save()])) }; }
  restore(d) { this.kies = false; this.bezig = this.nu = this.hand = this.onderbroken = null; this.na = d.na && this.plekken[d.na[0]] ? { p: this.plekken[d.na[0]], t: d.na[1], k: d.na[2] } : null; this.naN = d.naN || 0; this.vorige = this.plekken[d.la] || null; this.wacht = null; this.plekken.forEach((p, i) => d.plek[i] && p.load(d.plek[i])); for (const p of this.plekken) { if (!this.deel && p.klaar && p.K.keten.includes('pleister')) this.zetPleister(p); else if (p.pleister) { p.pleister.dispose(); p.pleister = null; } } this.plak = null; this.kruimels.load(d.kr); this.skin.restore(d.huid); for (const n in this.delen) if (d.delen?.[n]) this.delen[n].load(d.delen[n]); this.ctx.ui.chain(null); if (!this.binnen) return;
    // undo: the same spot, tool and text as just before that press; the host brings the view back
    if (!this.deel) { const p = this.nu = this.plekken[d.nu] || null; if (p && !p.klaar && p.stap) this.schakels(p); }
    const tool = d.tool || (this.deel ? null : this.volgende()?.tool); this.wacht = { over: 0.02, f: () => { if (tool) this.ctx.tool(tool); this.ctx.ui.refresh(); } }; }
  leave() { this.kies = false; this.ctx.ui.chain(null); this.deel?.leave?.(); this.deel = null; }
  /** What was done and what may still come: first the spots together, then the mask; the card shows the first two. */
  /** Plain values for what she asked (src/salon/eisen.js): per kind of spot [cared for, all], and the mask. */
  facts() { const per = {}, M = this.masker; let n = 0; for (const p of this.plekken) { const s = Object.keys(SOORTEN).find(k => SOORTEN[k] === p.K), q = per[s] ||= [0, 0]; q[1]++; if (p.gedaan) { q[0]++; n++; } } return { per, klaar: n, n: this.plekken.length, masker: { op: !!M && (M.klaar || M.leeftijd > 0 || M.dekking >= 0.85), klaar: !!M?.klaar, kleur: M?.k?.id || null }, lip: this.delen.bovenlip?.feiten() || { heeft: false, weg: 0 } }; }
  summary() {
    const D = this.delen, uit = [], n = this.plekken.length, a = this.plekken.filter(p => p.gedaan).length, rood = this.plekken.filter(p => p.leeg && p.soort !== 'gerst').length > 1, b = n - a, M = this.masker, Z = D.verzorgen;
    if (n) uit.push({ key: 'plekjes', good: a / n, text: !b ? 'Alle plekjes zijn leeg. De huid is nog rood, dat trekt weg' : a ? `Er ${b === 1 ? 'is nog een plekje' : 'zijn nog een paar plekjes'}` : 'De plekjes kunnen nog', ...(a ? { did: !b ? 'alle plekjes verzorgd' : a === 1 ? 'een plekje verzorgd' : a > n / 2 ? 'de meeste plekjes verzorgd' : 'een paar plekjes verzorgd' } : {}), ...(b ? { left: !a ? 'de plekjes' : b === 1 ? 'het laatste plekje' : 'de laatste plekjes' } : {}) });
    if (M) uit.push(M.klaar ? { key: 'masker', good: 1, did: 'het masker in één keer eraf', text: 'Het masker kwam er mooi af' } : { key: 'masker', good: M.leeftijd > 0 ? 0.5 : 0, ...(M.leeftijd > 0 ? { did: 'een masker opgebracht' } : {}), left: 'een verzorgend masker', text: 'Een masker kan nog' });
    if (D.reinigen?.klaar) uit.push({ key: 'reinigen', good: 1, did: 'huid diep gereinigd', text: 'De huid is schoon' }); else if (D.reinigen?.ingezeept) uit.push({ key: 'reinigen', good: 0.5, did: 'huid ingezeept met zacht schuim', left: 'een warme doek', text: 'De warme doek kan nog' });
    const lip = D.bovenlip?.verslag(); if (lip) uit.push(lip);
    if (D.stomen?.klaar) uit.push({ key: 'stomen', good: 1, did: 'poriën open gestoomd', text: 'De stoom maakte de huid zacht' }); if (D.strip?.klaar) uit.push({ key: 'strip', good: 1, did: 'neusstrip in één ruk eraf', text: 'De neusstrip nam alles mee' });
    if (Z) uit.push(Z.klaar ? { key: 'verzorgen', good: 1, did: rood ? 'geïrriteerde huid verzacht met crème' : 'huid verzorgd tot ze straalt', text: rood ? 'De crème verzacht. Morgen is het rood weg' : 'De huid straalt' } : { key: 'verzorgen', good: Z.drup / 12, ...(Z.halen ? { did: 'gezicht gemasseerd met de gua sha' } : Z.gerold > 0.5 ? { did: 'serum koel ingerold' } : Z.drup ? { did: 'serum opgebracht' } : {}), left: 'een laatste laagje crème', text: 'De crème kan nog' }); return uit;
  }
  dispose() { this.ctx.client.wince?.(0); for (const n in this.delen) this.delen[n].dispose(); for (const d of this.skin.dents) d.off(); for (const p of this.plekken) { p.dispose(); p.pleister?.dispose(); } for (const k in this.lappen) this.lappen[k].dispose(); /* her skin keeps what was done to it: spots, colour and glow stay */ for (const l of ['wet', 'press', 'foam', 'mask', 'dry']) this.skin.clear(l); this.vingers.dispose(); this.skin.fingers = []; this.mats.forEach(m => m.dispose()); }
}
export default { id: 'huid', name: 'Huid', station: 'bed', async create(ctx) { if (heeftLip(ctx.who)) await salonTools(ctx);   /* the spatula for the wax is with the tools of the brows; first those, so that the pads stay those of the skin */ const [vingers, vind] = await Promise.all([Vingers.maak(ctx), ctx.loadTools(MODELLEN)]); return new Huid(ctx, vingers, vind); }, back: terug };
