// The book of looks: ten finished ones (looks.js) and the player's own. A look is put on by a quick and steady hand, or followed layer by layer with a soft light where the colour belongs.
import * as THREE from 'three';
import { shelf } from '../../salon/store.js';
import { FINISH, BRUSH, rgb } from './producten.js';
import { WERK } from './werk.js';
import { Sjabloon, masker } from './kunst.js';
import { overHuid } from './gids.js';
import { LOOKS, look as lookVan, lagen } from './looks.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, over = p => V(-p.x, p.y, p.z), MIJN = ['_looks', 'makeup'], GENOEG = 0.86;

export function boek(E) {
  const { ctx, m, H, K, st, vel, gids, eigen, lichter, brauw, kleur, zeg, wassen } = E, { look, ui, audio, feel } = ctx, bij = (p, r = 0.03) => look.client.skin.surface.nearest(p, r), wie = { man: !!ctx.who?.hij, brauw, huid: eigen, vlekjes: () => K.vlekjes().length, /* a heavy jaw leaves room under the mouth for one more stencil */ kaak: K.lip(true, 1, 0).y - K.kaak('L', 0.55, 0).y > 0.0235 }, kast = {}, lagenVan = id => (kast[id] ||= lagen(lookVan(id), wie)), zelfde = (tool, k) => (k === 'lichter' ? lichter.colour : k === 'licht' ? lichter.id : k ?? (tool === 'foundation' ? eigen.id : null));
  const druk = (d, u) => (d === 'uit' ? 0.32 + 0.60 * smooth(1.02, 0.72, u) : d === 'punt' ? 0.28 + 0.64 * Math.min(1, Math.sin(Math.PI * clamp(u, 0.02, 0.98)) * 1.5) : 0.85), vorm = Object.create(Sjabloon.prototype);

  // ---- put on by itself
  const gat = o => { const h = bij(o.at(K)); if (!h) return null; Object.assign(vorm, { at: h.rest, n: h.restNormal, turn: o.turn }); return { id: o.soort, mask: masker(o.soort), at: h.rest.clone(), normal: h.restNormal.clone(), up: vorm.assen().op, size: o.size }; };
  const kwastVan = l => { const B = BRUSH[l.t], k = kleur(l.t, zelfde(l.t, l.k)); return { product: B.product, colour: k.colour, cover: clamp(B.cover * (l.st ?? 0.8) / 0.75, 0.03, 1), finish: { ...(FINISH[l.a] || FINISH[k.finish] || FINISH[B.finish]) }, kind: WERK[l.t].met?.[l.met]?.[2] || B.kind, radius: l.r / 1000, hard: B.hard, mirror: !l.een, clip: B.clip || (['lippenstift', 'gloss'].includes(l.t) ? 'lips' : null), stencil: l.sj ? gat(l.sj) : null, dry: l.t !== 'gloss' }; };
  /** what is no paint: lashes, stones, spray */
  const zelf = l => {
    st.soorten.add(l.t === 'wimper' ? 'nepwimper' : l.t); if (l.t === 'krul') return H.alles({ krul: 1 }); if (l.t === 'browgel') return H.alles({ wenk: l.ink }); if (l.t === 'mascara') return H.alles({ mascara: l.ink, dik: l.dik }); if (l.t === 'wimper') return H.alles({ stijl: l.stijl, bandInkt: l.ink }); if (l.t === 'fixeer') return E.vast(l.soort);
    if (l.plak) for (const [p, d] of l.plak(K)) for (const q of Math.abs(p.x) < 0.002 ? [p] : [p, over(p)]) { const h = bij(q); if (h) { m.place({ product: l.vorm === 'parel' ? 'pareltje' : 'steentje', shape: l.vorm === 'parel' ? 'rond' : l.vorm, colour: kleur('steentje', l.k).colour, hit: h, turn: l.vorm === 'druppel' ? -Math.sign(q.x) * 0.9 : 0, size: d / 1000 }); st.steentje++; } }
  };
  const robot = {
    q: null, klank: null, geluid(n) { if (this.klank && this.klank !== n) audio.loop(this.klank, false); this.klank = n || null; if (n) audio.loop(n, true, { intensity: 0.35 }); },
    start(id, klaar) { const L = lagenVan(id).map(l => ({ l, P: l.p ? l.p(K).map(P => (P[0]?.uv ? P : overHuid(look, P, Math.max(0.0007, l.r * 0.00030)))).filter(p => p.length) : null })); this.n = L.reduce((n, x) => n + (x.P ? x.P.reduce((a, b) => a + b.length, 0) : 40), 0); this.q = { L, i: 0, j: 0, k: 0, open: false, klaar, id }; },
    /** so much of it that the whole look takes some six seconds; alles: the rest at once */
    tik(dt, alles) {
      const Q = this.q; if (!Q) return; let nog = alles ? 1e9 : Math.max(6, this.n * Math.min(dt, 0.05) / (ctx.prefs?.calm ? 1.5 : 6));
      while (nog > 0 && Q.i < Q.L.length) {
        const { l, P } = Q.L[Q.i]; if (!P) { zelf(l); if (!alles) audio.play(l.t === 'fixeer' ? 'spray' : 'lash_set', { intensity: 0.4 }); Q.i++; nog -= 40; continue; } if (Q.j >= P.length) { if (l.sj) st.soorten.add('sj:' + l.sj.soort); st.soorten.add(BRUSH[l.t].product); Q.i++; Q.j = Q.k = 0; continue; }
        const p = P[Q.j]; if (!Q.open) { const b = kwastVan(l); m.begin(l.t === 'gloss' && l.k === 'helder' && E.glas ? E.glas(b, p[p.length >> 1]) : b); Q.open = true; } m.move(p[Q.k], druk(l.d, p.length > 1 ? Q.k / (p.length - 1) : 0.5), BRUSH[l.t].kind === 'spray' ? 0.07 : 0.016); nog--; if (++Q.k >= p.length) { m.end(); Q.open = false; Q.j++; Q.k = 0; }
      }
      if (Q.i < Q.L.length) { if (!alles) this.geluid(WERK[Q.L[Q.i].l.t]?.klank); return; } this.geluid(null); this.q = null; st.looks[Q.id] = 1; Q.klaar?.();
    }, stop() { if (this.q?.open) m.end(); this.q = null; this.geluid(null); }
  };

  // ---- followed step by step: the layers are the tasks
  const G = { l: [], per: new Map(), nu: null, id: null, langs: new Set() }, volg = id => { G.langs = new Set([E.stap]); G.id = st.gids = id || null; G.l = id ? lagenVan(id) : []; G.per.clear(); G.nu = null; gids.weg(); ui.refresh(); };
  const stuk = l => { let g = G.per.get(l.i); if (!g) { const P = l.p ? l.p(K) : l.plak ? l.plak(K).map(([p]) => [p, p.clone().add(V(0.0008, 0, 0))]) : null, r = Math.max(0.0012, (l.r || 2.5) / 1000 * (l.r > 6 ? 0.85 : 1)); g = { vol: 0, L: P && (l.een ? P : [...P, ...P.map(q => q.map(over))]).map(q => ({ hits: overHuid(look, q, Math.max(0.0012, Math.min(0.004, r * 0.6))).filter(h => r < 0.005 || h.restNormal.z > 0.25), /* what turns away to the side of the head nobody can reach from in front */ r })) }; G.per.set(l.i, g); } return g; };
  const deel = l => (l.t === 'browgel' ? clamp(H.gelDekking() / 0.6) : l.t === 'mascara' ? clamp((H.dekking(0) + H.dekking(1)) / 1.5) : l.t === 'krul' ? clamp((H.gekruld(0) + H.gekruld(1)) / 1.6) : l.t === 'wimper' ? [0, 1].reduce((n, s) => n + (H.vals[s] ? H.vals[s].on.size / H.row[s].length : 0), 0) / 2 : l.t === 'fixeer' ? (st.vast ? 1 : 0) : G.per.get(l.i)?.vol || 0);
  const nu = () => (st.gids ? G.l.find(l => l.s === E.stap && deel(l) < GENOEG) || null : null), hoort = tool => { const l = nu(); return !!l && (l.t === tool || (!!BRUSH[l.t] && BRUSH[l.t].product === BRUSH[tool]?.product)); };
  /** What the layer wants lies ready when the player takes that tool. */
  const klaar = tool => {
    const l = nu(); if (!l || l.t !== tool) return; const D = ctx.nu().set[tool] || {}, zet = (k, v) => { if (k in D && v != null) ctx.set(tool, k, v); }, k = zelfde(tool, l.k); zet('kleur', k); zet('af', l.a || (k && kleur(tool, k).finish) || BRUSH[tool]?.finish); zet('maat', l.r); zet('sterkte', l.st); zet('met', l.met); if (BRUSH[tool]) zet('spiegel', l.een ? 'uit' : 'aan'); zet('stijl', l.stijl); zet('inkt', l.ink); if (l.vorm !== 'parel') zet('vorm', l.vorm); if (l.plak) zet('spiegel', 'aan'); zet('soort', l.soort);
    if (l.sj) { const at = l.sj.at(K); if (!(vel.on && vel.soort === l.sj.soort && vel.at.distanceTo(at) < 0.02)) { const h = bij(at); if (h) { vel.kleur(l.sj.soort); vel.size = l.sj.size; vel.turn = l.sj.turn; vel.leg(h); E.lade(); } } } else if (vel.on) { vel.weg(); E.lade(); }
  };
  const tik = dt => { if (st.gids) { const l = nu(), g = l && stuk(l); if ((l?.i ?? null) !== G.nu) { G.nu = l?.i ?? null; if (l) klaar(ctx.nu().tool); } if (g?.L) { gids.zet(g.L, st.gids + l.i); if (gids.deel > g.vol) g.vol = gids.deel; } else gids.weg(); st.looks[st.gids] = Math.max(st.looks[st.gids] || 0, G.l.reduce((n, x) => n + Math.min(1, deel(x) / GENOEG), 0) / Math.max(1, G.l.length)); } gids.tik(dt); };
  const taken = s => (st.gids ? G.l.filter(l => l.s === s).map(l => ({ id: `${st.gids}.${l.i}`, text: l.txt, tool: l.t, goal: () => clamp(deel(l) / GENOEG) })) : []);

  // ---- the card
  const el = (n, c, x) => { const e = document.createElement(n); if (c) e.className = c; if (x != null) e.textContent = x; return e; }, knop = (x, f, c) => { const b = el('button', c, x); b.type = 'button'; b.onclick = () => { audio.play('ui_tap', { intensity: 0.5 }); f(); }; return b; };
  let mijn = null; const haal = async () => (mijn ??= (await shelf.part(...MIJN))?.l || []), berg = () => shelf.put(...MIJN, { v: 1, l: mijn });
  const blij = () => { ctx.save(); audio.play('ui_done', { intensity: 0.5 }); feel.shine(look.placeOf('face')(), 0.16); look.client.setMood?.('happy', 0.8); zeg(wie.man ? 'Zo. Dit had ik niet verwacht.' : 'O, wat gaaf!'); };
  const doe = (id, stap) => { ui.kaart(null); ctx.snap(); if (stap) { volg(id); ctx.step(G.l[0].s); ui.nudge('Volg het zachte licht op het gezicht.'); return; } wassen(); volg(null); E.kijk('open'); robot.start(id, blij); };
  /** The colours that belong to a skin (foundation, concealer, powder, contour) move along to the skin that sits here now. */
  const HUIDS = new Set(['foundation', 'concealer', 'corrector', 'poeder', 'contour', 'bronzer', 'sproet']), opMaat = o => { if (!o.huid || o.huid === eigen.colour) return o.recept; const a = rgb(o.huid), b = rgb(eigen.colour); return { ...o.recept, strokes: o.recept.strokes.map(s => (HUIDS.has(s.b.product) && s.b.colour ? { ...s, b: { ...s.b, colour: '#' + rgb(s.b.colour).map((v, i) => Math.round(clamp(v * b[i] / Math.max(0.04, a[i])) * 255).toString(16).padStart(2, '0')).join('') } } : s)) }; };
  const zetMijn = async o => { ui.kaart(null); ctx.snap(); wassen(); volg(null); st.soorten = new Set(o.soorten || []); st.steentje = o.steen || 0; /* first, or halfway her wishes think it is a natural look */ await m.apply(opMaat(o), { animate: !ctx.prefs?.calm }); H.zet(o.haar, o.wie !== ctx.who.id); if (o.vast) E.vast(o.vast); blij(); };
  async function open(tab = 'klaar') {
    const own = await haal(), c = el('div', 'card looks'), tabs = el('div', 'seg'), g = el('div', 'lookrij'), onder = el('div', 'btns'); c.append(el('h2', '', 'Looks'), tabs, g, onder);
    const vul = () => {
      tabs.childNodes.forEach(b => b.setAttribute('aria-pressed', b.dataset.v === tab)); const rij = n => { const r = el('div', 'lookk'); r.append(...n); return r; };
      g.replaceChildren(...(tab === 'klaar' ? LOOKS.map(l => { const s = el('i', 'stalen'); for (const x of l.kleur) { const b = el('b'); b.style.color = x; s.append(b); } const r = rij([s, el('strong', '', l.name), el('small', '', l.tekst), knop('Opdoen', () => doe(l.id), 'go'), knop('Stap voor stap', () => doe(l.id, true))]); r.dataset.id = l.id; return r; }) : !own.length ? [el('p', 'leeg', 'Nog geen eigen looks. Maak iets moois en kies bij Vastzetten voor Bewaar look.')] : own.map((o, i) => { const p = el('i', 'foto'), n = el('input'); if (o.foto) p.style.backgroundImage = `url(${o.foto})`; n.value = o.naam; n.maxLength = 24; n.setAttribute('aria-label', 'Naam van de look'); n.onchange = () => { o.naam = n.value.trim() || o.naam; berg(); }; const w = knop('Weggooien', () => { if (w.dataset.weg) { own.splice(i, 1); berg(); vul(); } else { w.dataset.weg = 1; w.textContent = 'Zeker weten?'; } }); return rij([p, n, knop('Opdoen', () => zetMijn(o), 'go'), w]); })));
    };
    for (const [id, n] of [['klaar', 'Klaar om te doen'], ['mijn', 'Mijn looks']]) { const b = knop(n, () => { tab = id; vul(); }); b.dataset.v = id; tabs.append(b); }
    if (st.gids) onder.append(knop('Stoppen met stap voor stap', () => { volg(null); ui.kaart(null); })); if (st.soorten.size) onder.append(knop('Alles eraf', () => { ui.kaart(null); ctx.snap(); wassen(); volg(null); ctx.save(); audio.play('huid_wipe', { intensity: 0.6 }); ui.nudge('Een schoon gezicht.'); })); onder.append(knop('Zelf aan de slag', () => ui.kaart(null), 'go')); vul(); ui.kaart(c);
  }
  const plaatje = () => { const l = [vel.mesh, gids.mesh].map(o => [o, o.visible]); for (const [o] of l) o.visible = false; try { const c = look.shot({ at: 'face', az: 0, el: 2, dist: 0.40, fov: 26 }, { width: 320, height: 360 }); if (!c) return null; const k = document.createElement('canvas'); k.width = 320; k.height = 360; k.getContext('2d').drawImage(c, 0, 0, 320, 360); return k.toDataURL('image/jpeg', 0.82); } catch (e) { ctx.warn('plaatje', e); return null; } finally { for (const [o, v] of l) o.visible = v; } };
  async function bewaren() {
    await haal(); const foto = plaatje(), c = el('div', 'card looks bewaar'), n = el('input'), p = el('i', 'foto'), b = el('div', 'btns'); if (foto) p.style.backgroundImage = `url(${foto})`; n.value = `Look ${mijn.length + 1}`; n.maxLength = 24; n.setAttribute('aria-label', 'Naam van de look');
    const ok = () => { mijn.unshift({ naam: n.value.trim() || 'Look', foto, recept: m.recipe(), haar: H.bewaar(), wie: ctx.who.id, huid: eigen.colour, vast: st.vast, soorten: [...st.soorten], steen: st.steentje }); mijn.length = Math.min(24, mijn.length); berg(); ui.kaart(null); audio.play('camera', { intensity: 0.5 }); ui.nudge('Bewaard. Je kunt hem ook bij iemand anders opdoen.'); };
    n.onkeydown = e => { if (e.key === 'Enter') ok(); }; b.append(knop('Terug', () => ui.kaart(null)), knop('Bewaar', ok, 'go')); c.append(el('h2', '', 'Look bewaren'), p, n, b); ui.kaart(c);
  }
  return { robot, volg, nu, hoort, langs: s => G.langs.add(s), /* the steps this look still needs, in its own order: painting over the whole face comes before the eyes */ verder: () => (st.gids ? [...new Set(G.l.filter(l => !G.langs.has(l.s) && deel(l) < GENOEG).map(l => l.s))] : []), klaar, tik, taken, open, bewaren, doe, G, bestaat: id => !!lookVan(id), merk: () => [...G.per].map(([i, g]) => [i, g.vol]), terug(l) { G.per.forEach(g => { g.vol = 0; }); for (const [i, v] of l) { const x = G.l.find(q => q.i === i); if (x) stuk(x).vol = v; } gids.sleutel = null; } };
}
