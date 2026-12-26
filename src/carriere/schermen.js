// The pages of the career. Each returns a Promise of what was chosen and takes itself away; the rules are in index.js.
import { SOORTEN, STUKPRIJS, SPULLEN, tijdTekst } from './index.js';
import W, { vul, klantWoorden } from './woorden.nl.js';
import { over } from '../salon/hij.js';
import { MANNEN } from './dagen.js';
import { savePrefs } from '../game/prefs.js';
import { AANRAAK } from '../tel/telefoon.js';

const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.flat().filter(k => k != null && k !== false)); return e; };
const knop = (text, f, cls = '') => { const b = el('button', 'cr-knop ' + cls, text); b.type = 'button'; b.onclick = e => f(e, b); return b; };
const pic = n => new URL(`../salon/pics/${n}.jpg`, import.meta.url).href;
const euro = n => `€ ${n}`, komma = n => n.toFixed(1).replace('.', ',');
const wat = kinds => kinds.map((k, i) => i ? W.soort[k].toLowerCase() : W.soort[k]).join(' en ');
let css = null;
const stijl = () => css ||= new Promise(ok => { const l = el('link'); l.rel = 'stylesheet'; l.href = new URL('./carriere.css', import.meta.url).href; l.onload = l.onerror = () => ok(); document.head.append(l); });

/** Five stars, the first n of them filled; with `een` they light up one after another. */
function sterren(n, een = false) {
  const s = el('span', 'cr-sterren' + (een ? ' cr-een' : ''));
  s.setAttribute('role', 'img'); s.setAttribute('aria-label', vul(W.kassa.sterren, { n: komma(n).replace(',0', '') }));
  for (let i = 0; i < 5; i++) { const x = el('i', i < Math.round(n) ? 'vol' : '', '★'); x.style.setProperty('--i', i); x.setAttribute('aria-hidden', 'true'); s.append(x); }
  return s;
}
/** A bar from `was` to `nu` (both 0..1); it grows when it comes on screen. */
function balk(nu, was = 0) {
  const i = el('i'), b = el('span', 'cr-balk', i), p = v => Math.round(Math.min(1, Math.max(0, v)) * 100) + '%';
  i.style.width = p(was); setTimeout(() => { i.style.width = p(nu); }, 120); return b;
}
const deel = d => d.doel ? d.nu / d.doel : 0;
const cijfer = d => d.id.endsWith("naam") && d.doel <= 5 ? `${komma(d.nu)} / ${komma(d.doel)}` : `${d.nu} / ${d.doel}`;
const gezicht = (id, cls = '') => {
  const f = el('span', 'cr-gezicht ' + cls, el('b', '', klantWoorden(id).naam[0])), i = new Image();
  i.alt = ''; i.draggable = false; i.onload = () => f.replaceChildren(i); i.src = pic('klant-' + id); return f;
};
const doelRij = (d, was, extra) => el('li', 'cr-doel' + (d.gehaald ? ' af' : ''),
  el('span', 'cr-soort', W.doelsoort[d.soort], el('small', '', W.gewicht[d.gewicht])),
  el('span', 'cr-wat', d.tekst, balk(deel(d), was == null ? 0 : d.doel ? was / d.doel : 0)),
  el('span', 'cr-stand', extra || cijfer(d)));

/** The goal of the day with how far she is. */
const dagStand = d => (d.gehaald ? W.hud.dagAf : d.doel > 1 ? `${d.tekst} (${Math.min(d.nu, d.doel)} van ${d.doel})` : d.tekst);
export class Schermen {
  constructor({ root, carriere, list = [], shots = {}, sfx = () => {}, prefs = {} }) { Object.assign(this, { root, C: carriere, list, shots, sfx, prefs }); this.blad = null; this.kaart = null; this.los = []; stijl(); }
  naam(id) { return this.list.find(c => c.id === id)?.name || klantWoorden(id).naam; }
  zin(id, s) { return over(s, this.list.find(c => c.id === id) || { hij: MANNEN.includes(id) }); }
  geluid(n) { try { this.sfx(n); } catch { /* no sound */ } }
  get klasse() { return `${this.prefs.big ? ' cr-groot' : ''}${this.prefs.calm ? ' cr-stil' : ''}`; }

  /** One page at a time. bouw(klaar) fills it; klaar(value) closes it. */
  async #pagina(soort, bouw) {
    await stijl(); this.#weg();
    const vel = el('div', 'cr-vel'), p = el('section', `cr cr-pagina cr-${soort}${this.klasse}`, vel);
    p.style.setProperty('--foto', `url("${pic('salon')}")`);
    return new Promise(ok => {
      const klaar = v => { if (this.blad?.p !== p) return; this.blad = null; removeEventListener('keydown', toets, true); p.remove(); ok(v); };
      let terug = null;
      const toets = e => { if (e.key === 'Escape' && terug) { e.preventDefault(); e.stopPropagation(); terug(); } };
      this.blad = { p, weg: () => klaar(null) }; addEventListener('keydown', toets, true);
      const hoofd = bouw(vel, klaar, f => { terug = f; }, p);
      this.root.append(p); (hoofd || p.querySelector('.cr-hoofd'))?.focus({ preventScroll: true });
    });
  }
  #weg() { this.blad?.weg(); }
  dispose() { this.#weg(); this.hud(false); }

  // ---- the first time ----
  begin() {
    return this.#pagina('begin', (v, klaar, escape) => {
      let i = 0; const B = W.begin, veld = el('input');
      Object.assign(veld, { type: 'text', maxLength: 32, value: B.voorstel[0], spellcheck: false, autocomplete: 'off' }); veld.id = 'cr-naam'; if (AANRAAK) veld.enterKeyHint = 'done';
      const open = () => klaar(veld.value.trim() || B.voorstel[0]), label = el('label', '', B.vraag); label.htmlFor = veld.id;
      veld.onkeydown = e => { if (e.key === 'Enter') AANRAAK ? veld.blur() : open(); e.stopPropagation(); if (e.key === 'Escape') klaar(null); };
      escape(() => klaar(null));
      v.append(el('h1', '', B.kop), el('blockquote', '', el('p', '', W.vera.welkom[0]), el('p', '', W.vera.welkom[1]), el('cite', '', 'Vera')),
        el('div', 'cr-veld', label, el('div', '', veld, knop(B.ander, () => { veld.value = B.voorstel[++i % B.voorstel.length]; }, 'cr-zacht'))),
        el('div', 'cr-voet', knop(B.terug, () => klaar(null), 'cr-zacht'), knop(B.knop, open, 'cr-hoofd')));
    });
  }

  // ---- a new season ----
  seizoen() {
    return this.#pagina('seizoen', (v, klaar) => {
      const S = W.seizoen, C = this.C, T = C.thema, D = C.doelen(), orde = { belangrijk: 0, gewoon: 1, bonus: 2 };
      v.append(el('header', '', el('p', 'cr-boven', `${vul(S.kop, { n: C.staat.seizoen })} · ${C.rangnaam}`), el('h1', '', T.naam), el('p', 'cr-onder', `${T.zin} ${vul(S.groot, { dag: T.groot })}`)),
        el('ul', 'cr-doelen', D.seizoen.sort((a, b) => orde[a.gewicht] - orde[b.gewicht]).map(d => el('li', 'cr-doel',
          el('span', 'cr-soort', W.doelsoort[d.soort]), el('span', 'cr-wat', d.tekst), el('span', 'cr-gewicht ' + d.gewicht, W.gewicht[d.gewicht])))),
        el('div', 'cr-voet', el('div', 'cr-trouw', el('span', '', S.vertrouwen), balk(D.vertrouwen / 100), el('b', '', String(D.vertrouwen))), knop(S.knop, () => { this.geluid('ui_tap'); klaar('verder'); }, 'cr-hoofd')));
    });
  }

  // ---- the morning ----
  ochtend() {
    this.tab = 'vandaag';
    return this.#pagina('ochtend', (v, klaar) => {
      const O = W.ochtend, C = this.C, s = C.staat;
      const cijfers = el('dl', 'cr-cijfers'), meet = () => cijfers.replaceChildren(
        ...[[O.kas, euro(s.geld)], [O.naam, el('span', '', sterren(C.naamsterren), el('em', '', komma(C.naamsterren)))], [O.netjes, `${Math.round(C.netjes * 100)}%`]].map(([a, b]) => el('div', '', el('dt', '', a), el('dd', '', b))));
      const inhoud = el('div', 'cr-inhoud'), tabs = this.#tabs(O.tabs, inhoud, () => { meet(); });
      meet();
      v.append(el('header', 'cr-kop', el('div', '', el('h1', '', s.naam), el('p', 'cr-onder', `${C.rangnaam} · ${vul(O.dag, { weekdag: W.weekdag(C.dag().weekdag), n: s.dag })} · ${C.thema.naam}`)), cijfers),
        tabs, inhoud, el('div', 'cr-voet', knop(O.terug, () => klaar('terug'), 'cr-zacht'), knop(O.knop, () => { this.geluid('door_bell'); klaar('open'); }, 'cr-hoofd')));
    });
  }
  #tabs(namen, inhoud, veranderd) {
    const nav = el('nav', 'cr-tabs'), toon = id => {
      this.tab = id; for (const b of nav.children) b.setAttribute('aria-pressed', b.dataset.tab === id);
      inhoud.replaceChildren(this['tab_' + id](() => { const i = [...inhoud.querySelectorAll('button')], at = i.indexOf(document.activeElement); this.C.bewaar(); veranderd(); toon(id); (inhoud.querySelectorAll('button')[at] || nav.querySelector('[aria-pressed=true]'))?.focus({ preventScroll: true }); }));
    };
    for (const [id, naam] of Object.entries(namen)) { const b = knop(naam, () => { this.geluid('ui_tap'); toon(id); }, 'cr-tab'); b.dataset.tab = id; nav.append(b); }
    toon(this.tab); return nav;
  }
  tab_vandaag() {
    const O = W.ochtend, D = this.C.dag(), d = this.C.doelen().dag, l = D.klanten.filter(k => k.status !== 'weg');
    return el('div', 'cr-vandaag',
      el('ul', `cr-klanten n${l.length}`, l.map(k => el('li', k.status === 'betaald' ? 'geweest' : '', gezicht(k.id), el('time', '', tijdTekst(k.tijd)), el('b', '', this.naam(k.id)), el('span', '', wat(k.kinds))))),
      el('div', 'cr-onderaan', el('p', 'cr-dagdoel', el('small', '', O.vandaagdoel), d.tekst), el('p', 'cr-nieuws', this.C.nieuwsregel)));
  }
  tab_doelen() {
    const D = this.C.doelen();
    return el('div', '', el('ul', 'cr-doelen', D.seizoen.map(d => doelRij(d))), el('div', 'cr-trouw cr-breed', el('span', '', W.seizoen.vertrouwen), balk(D.vertrouwen / 100), el('b', '', String(D.vertrouwen))));
  }
  tab_vakwerk() {
    const s = this.C.staat;
    return el('div', '', el('ul', 'cr-kaarten', this.C.open.map(k => el('li', s.vak[k] >= 75 ? 'goud' : s.vak[k] >= 60 ? 'brons' : '', el('b', '', String(Math.floor(s.vak[k]))), el('span', '', W.soort[k]), balk(s.vak[k] % 1), el('small', '', vul(W.ochtend.prijs, { p: this.C.prijsVan(k) }))))),
      el('p', 'cr-uitleg', W.ochtend.nieuwkaart));
  }
  tab_voorraad(anders) {
    const O = W.ochtend, s = this.C.staat, N = 8;
    return el('div', '', el('p', 'cr-uitleg', `${O.voorraadUitleg} ${vul(O.bestedbaar, { n: s.geld })}.`), el('ul', 'cr-rijen', this.C.open.map(k => {
      const extra = [s.doos[k] && vul(O.indoos, { n: s.doos[k] }), s.besteld[k] && vul(O.onderweg, { n: s.besteld[k] })].filter(Boolean).join(', ');
      return el('li', s.voorraad[k] < 3 ? 'weinig' : '', el('b', '', W.soort[k]), el('span', '', vul(O.opvoorraad, { n: s.voorraad[k] }), extra && el('small', '', extra)),
        knop(vul(O.bestel, { n: N, p: N * STUKPRIJS[k] }), () => { this.C.bestel(k, N); this.geluid('ui_tap'); anders(); }));
    })));
  }
  tab_inrichten(anders) {
    const O = W.ochtend, C = this.C;
    return el('div', '', el('p', 'cr-uitleg', vul(O.bestedbaar, { n: C.staat.geld }) + '.'), el('ul', 'cr-spullen', Object.entries(SPULLEN).map(([id, x]) => {
      const kan = C.koopbaar(id), [naam, wat] = W.spullen[id];
      const actie = kan === 'kan' ? knop(vul(O.koop, { p: x.prijs }), () => { C.koop(id); this.geluid('ui_done'); anders(); })
        : el('em', '', kan === 'heeft' ? O.heeft : kan === 'rang' ? vul(O.vanaf, { rang: W.rangen[x.rang] }) : `${euro(x.prijs)} · ${vul(O.tekort, { n: x.prijs - C.staat.geld })}`);
      return el('li', kan, el('div', '', el('b', '', naam), el('span', '', wat)), actie);
    })));
  }

  // ---- at the counter ----
  tab_afspraken() {
    const l = this.C.dag().klanten, B = W.balie;
    return el('ul', 'cr-boek', l.map(k => el('li', k.status, el('time', '', tijdTekst(k.tijd)), gezicht(k.id, 'klein'),
      el('div', '', el('b', '', this.naam(k.id)), el('span', '', wat(k.kinds)), ['binnen', 'wacht'].includes(k.status) && el('q', '', this.zin(k.id, k.groet))), el('em', '', B.status[k.status]))));
  }
  balie() {
    this.tab = 'afspraken';
    return this.#pagina('balie', (v, klaar, escape) => {
      const B = W.balie, inhoud = el('div', 'cr-inhoud'), tabs = this.#tabs(B.tabs, inhoud, () => {});
      escape(() => klaar('terug'));
      v.append(el('header', '', el('h1', '', B.kop)), tabs, inhoud, el('div', 'cr-voet', el('span'), knop(B.knop, () => klaar('terug'), 'cr-hoofd')));
    });
  }

  // ---- the bill ----
  afrekenen(id) {
    const bon = this.C.betaal(id); if (!bon) return Promise.resolve(null);
    this.C.bewaar();
    return this.#pagina('kassa', (v, klaar, escape, p) => {
      const K = W.kassa; let i = 0; const regel = (node, na = 1) => { node.classList.add('cr-regel'); node.style.setProperty('--i', i); i += na; return node; };
      const lijn = (a, b, cls = '') => el('p', 'cr-post ' + cls, el('span', '', a), el('i'), el('b', '', b));
      const posten = bon.regels.length ? [...bon.regels.map(([t, n]) => regel(lijn(t, euro(n)))), bon.fooi > 0 && regel(lijn(K.fooi, euro(bon.fooi), 'fooi')), regel(lijn(K.totaal, euro(bon.totaal), 'totaal'))] : [regel(el('p', 'cr-niets', K.niets))];
      const oordeel = regel(el('div', 'cr-oordeel', bon.sterren != null && sterren(bon.sterren, true), el('blockquote', '', el('p', '', bon.zin), el('cite', '', this.naam(id)))), 2);
      const groei = bon.groei.length ? regel(el('div', 'cr-groei', el('small', '', K.groei), bon.groei.map(([k, was, nu]) => el('p', '', el('span', '', W.soort[k]), balk((nu - 40) / 59, (was - 40) / 59), el('b', '', nu > was ? `${was} → ${nu}` : String(nu)))))) : null;
      const af = bon.afgelost ? regel(el('p', 'cr-uitleg', vul(K.lening, { n: bon.afgelost }))) : null;
      const weg = knop(vul(K.knop, { naam: this.naam(id) }), () => klaar('klaar'), 'cr-hoofd');
      v.append(el('article', 'cr-bon', el('header', '', gezicht(id, 'rond'), el('div', '', el('h1', '', this.C.staat.naam), el('p', '', `${K.kop} · ${this.naam(id)} · ${tijdTekst(this.C.dag().klok)}`))), posten, af), el('div', 'cr-naast', oordeel, groei, el('div', 'cr-voet', weg)));
      escape(() => klaar('klaar'));
      // the lines are written one after another; a click shows them all at once
      p.style.setProperty('--n', i); p.addEventListener('pointerdown', () => p.classList.add('cr-nu'), { once: true });
      if (!this.prefs.calm) { posten.forEach((_, n) => setTimeout(() => this.blad?.p === p && this.geluid('ui_tap'), 350 + n * 420)); }
      return weg;
    });
  }

  // ---- the evening ----
  avond(rapport) {
    const C = this.C; let r = rapport || C.staat.avond; if (!r) { r = C.sluit(); C.bewaar(); }
    return this.#pagina('avond', (v, klaar) => {
      const A = W.avondpagina, d = r.dagdoel;
      v.append(el('div', 'cr-bordje', el('span', '', r.bordje)), el('h1', '', A.kop),
        el('div', 'cr-regels', r.regels.map((t, i) => { const p = el('p', 'cr-regel', t); p.style.setProperty('--i', i); return p; })),
        el('div', 'cr-blad', el('p', 'cr-dagdoel' + (d.gehaald ? ' af' : ''), el('small', '', A.dagdoel), d.tekst, el('em', '', d.gehaald ? vul(A.gehaald, { n: r.beloning }) : A.gemist)),
          r.bewogen.length > 0 && el('ul', 'cr-doelen', r.bewogen.slice(0, 3).map(x => doelRij(x, x.was)))),
        el('div', 'cr-voet', knop(r.einde ? A.oordeel : A.morgen, () => { this.geluid('ui_tap'); klaar(r.einde ? 'oordeel' : 'morgen'); }, 'cr-hoofd')));
    });
  }

  // ---- the end of a season ----
  oordeel(oordeel) {
    const o = oordeel || this.C.staat.oordeel; if (!o) return Promise.resolve(null);
    return this.#pagina('oordeel', (v, klaar, escape, p) => {
      const O = W.oordeel; if (o.omhoog) p.classList.add('cr-feest');
      this.geluid(o.omhoog ? 'bell' : 'page');
      v.append(el('header', '', el('p', 'cr-boven', `${vul(W.seizoen.kop, { n: o.seizoen })} · ${o.thema}`), o.omhoog ? [el('p', 'cr-promo', O.promotie), el('h1', '', W.rangen[o.nieuweRang])] : el('h1', '', O.kop), el('blockquote', '', el('p', '', o.zin), el('cite', '', 'Vera'))),
        el('ul', 'cr-doelen', o.doelen.map((d, i) => { const li = doelRij(d, null, el('span', '', el('em', '', d.gehaald ? O.gehaald : O.net), el('small', '', cijfer(d)))); li.classList.add('cr-regel'); li.style.setProperty('--i', i); return li; })),
        el('div', 'cr-voet', el('div', 'cr-trouw', el('span', '', O.vertrouwen), balk(o.vertrouwen / 100, o.was / 100), el('b', '', `${o.was} → ${o.vertrouwen}`), el('small', '', vul(O.bonus, { n: o.bonus }))), knop(O.knop, () => klaar('verder'), 'cr-hoofd')));
    });
  }

  // ---- pause ----
  pauze() {
    return this.#pagina('pauze', (v, klaar, escape, p) => {
      const P = W.pauze, pr = this.prefs, houd = () => savePrefs(pr);
      const schuif = (k, naam, gewoon = 0.8) => { const i = el('input'); Object.assign(i, { type: 'range', min: 0, max: 1, step: 0.05, value: pr[k] ?? gewoon }); i.oninput = () => { pr[k] = +i.value; houd(); }; return el('label', 'cr-rij', el('span', '', naam), i); };
      const schakel = (k, naam) => { const b = knop(pr[k] ? P.aan : P.uit, () => { pr[k] = !pr[k]; houd(); document.documentElement.classList.toggle('big', !!pr.big); b.textContent = pr[k] ? P.aan : P.uit; b.setAttribute('aria-pressed', !!pr[k]); if (k !== 'vrij') p.classList.toggle(k === 'big' ? 'cr-groot' : 'cr-stil', !!pr[k]); }, 'cr-schakel'); b.setAttribute('aria-pressed', !!pr[k]); b.setAttribute('aria-label', naam); return el('div', 'cr-rij', el('span', '', naam), b); };
      const verder = knop(P.verder, () => klaar('verder'), 'cr-hoofd'); escape(() => klaar('verder'));
      v.append(el('h1', '', P.kop), schuif('sound', P.geluid), schuif('music', P.muziek), schuif('kijk', P.kijk, 0.5), ...(AANRAAK ? [] : [schakel('vrij', P.vrij)]), schakel('big', P.groot), schakel('calm', P.rustig), el('div', 'cr-voet', knop(P.weg, () => klaar('weg'), 'cr-zacht'), verder));
      return verder;
    });
  }

  // ---- while walking ----
  hud(on) {
    this.kaart?.remove(); this.kaart = null; for (const f of this.los) f(); this.los = [];
    if (!on) return Promise.resolve(null);
    stijl();
    const H = W.hud, k = this.kaart = el('aside', 'cr cr-hud' + this.klasse);
    const teken = () => {
      const C = this.C, D = C.dag(), n = C.volgende(), dicht = !!this.dicht, had = k.contains(document.activeElement);
      const b = knop(dicht ? '‹' : '›', () => { this.dicht = !dicht; teken(); }, 'cr-vouw'); b.setAttribute('aria-label', dicht ? H.uitklappen : H.inklappen); b.setAttribute('aria-expanded', !dicht);
      k.classList.toggle('dicht', dicht);
      k.replaceChildren(el('p', 'cr-nu', el('time', '', tijdTekst(D.klok)), !dicht && el('b', '', euro(C.staat.geld)), b),
        ...(dicht ? [] : [n ? el('p', 'cr-wie', gezicht(n.id, 'rond'), el('span', '', el('b', '', this.naam(n.id)), el('small', '', n.status === 'verwacht' && n.tijd > D.klok ? vul(H.straks, { t: tijdTekst(n.tijd) }) : W.balie.status[n.status]))) : el('p', 'cr-wie', H.klaar), el('p', 'cr-klein' + (C.doelen().dag.gehaald ? ' af' : ''), dagStand(C.doelen().dag))]));
      if (had) b.focus({ preventScroll: true });
    };
    this.los = ['klant', 'uitslag', 'klus', 'geld', 'koop'].map(e => this.C.on(e, teken));
    teken(); this.root.append(k); return Promise.resolve(null);
  }
}
export { SOORTEN };
