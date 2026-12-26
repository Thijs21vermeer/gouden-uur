// The rules of the career. Pure: no DOM, no clock, no Math.random. Everything that is kept is plain JSON in `staat` (form 1).
import { toeval, kies } from './toeval.js';
import { PRIJS, DUUR, KLUSTIJD, SOORTEN, STUKPRIJS, BEGIN, HUUR, SPULLEN, meer, prijs } from './geld.js';
import { DAGEN, OPEN, WEEKDAGEN, DREMPEL, MANNEN, kringVan, maakDag, bekend } from './dagen.js';
import { GEWICHT, groei, maakDoelen, maakDagdoel, stand } from './doelen.js';
import W, { vul, klantWoorden } from './woorden.nl.js';

export const STATUS = ['verwacht', 'binnen', 'wacht', 'bezig', 'klaar', 'betaald', 'weg'];
export const tijdTekst = m => `${Math.floor(m / 60)}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
const DELEN = ['vloer', 'handdoeken', 'spiegel', 'planten'];
const KLUS = { vloer: ['vegen', 'stoel'], handdoeken: ['handdoeken', 'bed'], spiegel: ['spiegel', 'spiegel'], planten: ['planten', 'plant1'] };
const nul = () => ({ omzet: 0, fooi: 0, bediend: 0, blij: 0, vijf: 0, wensen: 0, perfect: 0, schoon: 0, klussen: 0, ruim: 0, gekocht: 0 });
const kopie = x => JSON.parse(JSON.stringify(x));
const klem = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/** A career from before a treatment existed: she starts it with the steady hand she has by now and one full box, and an objective that counts the growth does not jump by it. */
function bijgewerkt(s) {
  const oud = Object.keys(s.vak), gem = oud.reduce((a, k) => a + s.vak[k], 0) / Math.max(1, oud.length);
  for (const k of SOORTEN) { if (s.vak[k] == null) { s.vak[k] = Math.max(BEGIN.vak, Math.floor(gem) - 5); for (const d of s.doelen || []) if (d.variant === 'groei') d.begin += s.vak[k]; } s.voorraad[k] ??= BEGIN.voorraad; }
  return s;
}

export class Carriere {
  constructor(staat, { shelf = null, list = null, kinds = null } = {}) {
    this.staat = staat; this.shelf = shelf; this.wie = {}; this.kring = kringVan(list, kinds); this.open = SOORTEN.filter(k => !kinds?.length || kinds.includes(k));
  }
  static async laden(shelf, opties = {}) {
    const s = await shelf.part('_zaak', 'carriere');
    return s?.form === 1 ? new Carriere(bijgewerkt(s), { ...opties, shelf }) : null;
  }
  /** list: the clients that exist (default all twelve); kinds: the treatments that are open. */
  static nieuw({ naam, seed, list, kinds, shelf }) {
    const s = {
      form: 1, naam: String(naam || '').trim().slice(0, 32) || W.begin.voorstel[0], seed: seed >>> 0, seizoen: 1, dag: 1, rang: 0, herhaling: 0, vertrouwen: 50,
      geld: BEGIN.geld, lening: 0, vak: Object.fromEntries(SOORTEN.map(k => [k, BEGIN.vak])), reviews: [], netheid: { vloer: 70, handdoeken: 80, spiegel: 75, planten: 90 },
      voorraad: Object.fromEntries(SOORTEN.map(k => [k, BEGIN.voorraad])), besteld: {}, doos: {}, spullen: [], klant: {},
      teller: nul(), doelen: [], vorige: null, vandaag: null, avond: null, oordeel: null, erelijst: [],
    };
    const c = new Carriere(s, { shelf, list, kinds });
    s.doelen = maakDoelen(s); c.#morgen();
    return c;
  }
  async bewaar() {
    this.shelf ||= (await import('../salon/store.js')).shelf;
    return this.shelf.put('_zaak', 'carriere', kopie(this.staat));
  }
  on(event, f) { (this.wie[event] ||= new Set()).add(f); return () => this.wie[event].delete(f); }
  #zeg(event, data) { for (const f of this.wie[event] || []) f(data); }

  // ---- looking ----
  get gemiddeld() { return SOORTEN.reduce((a, k) => a + this.staat.vak[k], 0) / SOORTEN.length; }
  /** Stars, 1..5, from the last reviews; a new salon counts as three. */
  get naamsterren() { const l = this.staat.reviews; return (l.reduce((a, b) => a + b, 0) + 3 * Math.max(0, 4 - l.length)) / Math.max(4, l.length); }
  get netjes() { return DELEN.reduce((a, d) => a + this.staat.netheid[d], 0) / DELEN.length / 100; }
  get bekend() { return bekend(this.staat, this.gemiddeld, this.kring); }
  get thema() { return W.themas[(this.staat.seizoen - 1) % 4]; }
  get rangnaam() { return W.rangen[this.staat.rang]; }
  prijsVan(kind, wie) { return prijs(kind === 'haar' && MANNEN.includes(wie) ? 'fade' : kind, this.staat.vak[kind], this.staat.spullen); }
  dag() {
    const s = this.staat, v = s.vandaag;
    return { nr: s.dag, seizoen: s.seizoen, weekdag: WEEKDAGEN[(s.dag - 1) % 4], klok: v.klok, klanten: v.klanten.map(k => ({ id: k.id, tijd: k.tijd, kinds: [...k.kinds], status: k.status, groet: k.groet })) };
  }
  volgende() { const k = this.staat.vandaag.klanten.find(k => STATUS.indexOf(k.status) < STATUS.indexOf('betaald')); return k ? this.dag().klanten.find(x => x.id === k.id) : null; }
  klantKaart(id) { return this.staat.klant[id] || null; }
  #klant(id) { return this.staat.vandaag.klanten.find(k => k.id === id); }

  // ---- the day ----
  zet(id, status) {
    const k = this.#klant(id), v = this.staat.vandaag; if (!k || !STATUS.includes(status)) return false;
    k.status = status;
    if (status !== 'verwacht' && status !== 'weg' && v.klok < k.tijd) v.klok = k.tijd;
    this.#zeg('klant', { id, status }); return true;
  }
  /** One treatment is over. gedaan false: skipped. van 0: no wishes ('Vrij'). kleur: the hair was coloured. extra: [['blad' | 'lip', did she ask for it?], ...], work with a line of its own on the bill. */
  uitslag(id, kind, { harten = 0, ok = 0, van = 0, gedaan = true, kleur = false, extra = [] } = {}) {
    const s = this.staat, v = s.vandaag, k = this.#klant(id);
    if (!k || !SOORTEN.includes(kind) || k.werk?.[kind] || k.bon) return { groei: 0 };
    if (!k.kinds.includes(kind)) k.kinds.push(kind);
    const w = (k.werk ||= {})[kind] = { gedaan: !!gedaan, harten: klem(Math.round(harten), 0, 3), ok, van, kleur: !!kleur && kind === 'haar', ...(extra.length && { extra }) };
    if (!gedaan) { this.#zeg('uitslag', { id, kind, groei: 0 }); return { groei: 0 }; }
    v.klok = Math.max(v.klok, k.tijd) + DUUR[kind];
    this.#verbruik(kind);
    const q = van ? 0.55 * w.harten / 3 + 0.45 * klem(ok / van) : 0.7;
    const was = s.vak[kind]; s.vak[kind] = was + groei(was, q);
    w.was = Math.floor(was); w.nu = Math.floor(s.vak[kind]);
    if (van) { s.teller.wensen += ok; if (w.harten >= 3) { s.teller.perfect++; v.perfect++; } }
    const slijt = kind === 'haar' ? { vloer: 17, handdoeken: 9, spiegel: 4 } : { vloer: 3, handdoeken: 6, spiegel: 5 };
    for (const [d, n] of Object.entries(slijt)) s.netheid[d] = klem(s.netheid[d] - n * (d === 'vloer' && s.spullen.includes('vloerkleed_salon') ? SPULLEN.vloerkleed_salon.vloer : 1), 0, 100);
    v.basis = {}; v.stoel = 1;
    const g = Math.round((s.vak[kind] - was) * 10) / 10;
    this.#zeg('uitslag', { id, kind, groei: g }); return { groei: g };
  }
  #verbruik(kind) {
    const s = this.staat;
    if (s.voorraad[kind] <= 0 && s.doos[kind] > 0) { s.voorraad[kind] += s.doos[kind]; delete s.doos[kind]; }
    if (s.voorraad[kind] > 0) { s.voorraad[kind]--; return; }
    // never stuck: the supplier runs one over, at twice the price
    const p = STUKPRIJS[kind] * 2; this.#uit(p); s.vandaag.spoed += p;
  }
  #uit(bedrag) { const s = this.staat; if (s.vandaag) s.vandaag.kosten += bedrag; if (s.geld < bedrag) { s.lening += bedrag - s.geld; s.geld = 0; } else s.geld -= bedrag; }
  #in(bedrag) { const s = this.staat, terug = Math.min(s.lening, Math.ceil(bedrag / 2)); s.lening -= terug; s.geld += bedrag - terug; return terug; }

  /** The bill. Asking twice gives the same bill and takes the money once. */
  betaal(id) {
    const s = this.staat, v = s.vandaag, k = this.#klant(id); if (!k) return null;
    if (k.bon) return kopie(k.bon);
    const r = x => toeval(s.seed, 'bon', s.seizoen, s.dag, id, x), werk = Object.entries(k.werk || {}).filter(([, w]) => w.gedaan), Z = klantWoorden(id);
    let bon;
    if (!werk.length) bon = { regels: [], fooi: 0, totaal: 0, sterren: null, zin: kies(W.later, r('z')), groei: [] };
    else {
      const regels = werk.flatMap(([kind, w]) => {
        const soort = w.kleur ? 'kleur' : kind === 'haar' && MANNEN.includes(id) ? 'fade' : kind;
        return [[W.bon.regel[soort], prijs(soort, w.was, s.spullen)], ...(w.extra || []).map(([x, vroeg]) => [W.bon.regel[x] + (vroeg ? '' : W.bon.cadeau), vroeg ? prijs(x, w.was, s.spullen) : 0])];
      });
      const som = regels.reduce((a, x) => a + x[1], 0), met = werk.map(([, w]) => w).filter(w => w.van);
      const hart = met.length ? met.reduce((a, w) => a + w.harten / 3, 0) / met.length : 0.7, wens = met.length ? met.reduce((a, w) => a + klem(w.ok / w.van), 0) / met.length : 0.7;
      const q = klem(0.5 * hart + 0.3 * wens + 0.2 * this.netjes + meer(s.spullen, 'sfeer') + (r('bui') - 0.5) * 0.08);
      const fooi = Math.round(som * 0.2 * klem((q - 0.35) / 0.55) * (s.dag === DAGEN ? 1.25 : 1));
      const sterren = q >= 0.82 ? 5 : q >= 0.62 ? 4 : q >= 0.42 ? 3 : q >= 0.22 ? 2 : 1;
      const trap = sterren >= 5 ? Z.top : sterren >= 4 ? Z.goed : sterren >= 3 ? Z.redelijk : Z.matig;
      const zin = sterren >= 3 && this.netjes < 0.4 ? kies(W.rommel, r('z')) : kies(trap, r('z'));
      bon = { regels, fooi, totaal: som + fooi, sterren, zin, groei: werk.map(([kind, w]) => [kind, w.was, w.nu]) };
      bon.afgelost = this.#in(bon.totaal);
      s.reviews.push(sterren); if (s.reviews.length > 12) s.reviews.shift();
      const t = s.teller; t.omzet += bon.totaal; t.fooi += fooi; t.bediend++; if (sterren >= 4) { t.blij++; v.blij++; } if (sterren === 5) t.vijf++;
      v.verdiend += bon.totaal; v.fooi += fooi; v.sterren.push(sterren);
      const kaart = s.klant[id] ||= { keer: 0 };
      Object.assign(kaart, { keer: kaart.keer + 1, dagnr: (s.seizoen - 1) * DAGEN + s.dag, soort: werk.at(-1)[0], sterren });
    }
    k.bon = bon; this.zet(id, 'betaald'); this.#zeg('geld', s.geld); return kopie(bon);
  }

  // ---- chores, supplies, things ----
  klusjes() {
    const s = this.staat, l = [];
    for (const d of DELEN) if (s.netheid[d] < 85) l.push({ id: KLUS[d][0], soort: KLUS[d][0], plek: KLUS[d][1], vuil: Math.round(klem(1 - s.netheid[d] / 100) * 100) / 100 });
    return l;
  }
  /** deel: how much of this chore is done, 0..1 (counted from when it was begun). */
  klus(id, deel) {
    const s = this.staat, v = s.vandaag, d = DELEN.find(x => KLUS[x][0] === id), p = klem(deel);
    if (!this.klusjes().some(k => k.id === id)) return false;
    if (d) { const b = v.basis[d] ??= s.netheid[d]; s.netheid[d] = Math.max(s.netheid[d], b + (100 - b) * p); }
    else if (id === 'stoel') v.stoel = 1 - p;
    if (p >= 1) {
      if (id === 'doos') { for (const [k, n] of Object.entries(s.doos)) s.voorraad[k] += n; s.doos = {}; }
      if (d) delete v.basis[d];
      v.klok += KLUSTIJD; v.klussen++; s.teller.klussen++;
    }
    this.#zeg('klus', { id, deel: p }); return true;
  }
  /** Order supplies; the box comes the next morning. Vera lends when the till is short. */
  bestel(id, n = 1) {
    const s = this.staat; n = Math.floor(n); if (!STUKPRIJS[id] || !(n > 0) || n > 40) return false;
    this.#uit(STUKPRIJS[id] * n); s.besteld[id] = (s.besteld[id] || 0) + n; this.#zeg('geld', s.geld); return true;
  }
  heeft(id) { return this.staat.spullen.includes(id); }
  /** 'kan' | 'heeft' | 'rang' | 'geld' */
  koopbaar(id) { const s = this.staat, x = SPULLEN[id]; return !x ? 'rang' : this.heeft(id) ? 'heeft' : s.rang < x.rang ? 'rang' : s.geld < x.prijs ? 'geld' : 'kan'; }
  koop(id) {
    if (this.koopbaar(id) !== 'kan') return false;
    this.#uit(SPULLEN[id].prijs); this.staat.spullen.push(id); this.staat.teller.gekocht++; this.#zeg('koop', id); return true;
  }
  get nieuwsregel() {
    const s = this.staat, v = s.vandaag;
    if (s.nieuwBinnen) return W.nieuws.doos;
    if (s.lening) return vul(W.nieuws.lening, { n: s.lening });
    const op = this.open.find(k => s.voorraad[k] + (s.besteld[k] || 0) < 3); if (op) return vul(W.nieuws.op, { iets: W.soort[op].toLowerCase() });
    if (s.dag === DAGEN) return vul(W.nieuws.groot, { dag: this.thema.groot });
    if (v.nieuw) return vul(W.nieuws.nieuw, { naam: klantWoorden(v.nieuw).naam });
    if (s.dag === 1) return s.seizoen === 1 ? W.nieuws.eerste : vul(W.nieuws.seizoen, { thema: this.thema.naam.toLowerCase() });
    return kies(W.nieuws.gewoon, toeval(s.seed, 'nieuws', s.seizoen, s.dag));
  }

  // ---- objectives ----
  #doel(d) {
    const s = this.staat, nu = stand(s, d, this.naamsterren);
    return { id: d.id, soort: d.soort, gewicht: d.gewicht, tekst: vul(W.doel[d.variant], { n: d.variant === 'naam' ? d.doel.toFixed(1).replace('.', ',') : d.doel }), nu, doel: d.doel, gehaald: nu >= d.doel };
  }
  #dagdoel() {
    const s = this.staat, v = s.vandaag, d = v.doel;
    const nu = d.variant === 'blij' ? v.blij : d.variant === 'verdien' ? v.verdiend : d.variant === 'perfect' ? v.perfect : d.variant === 'klussen' ? v.klussen : (this.netjes >= 0.8 && v.sterren.length ? 1 : 0);
    return { id: 'dag', tekst: vul(W.dagdoel[d.variant][d.doel === 1 ? 0 : 1], { n: d.doel }), nu, doel: d.doel, gehaald: nu >= d.doel };
  }
  doelen() { return { dag: this.#dagdoel(), seizoen: this.staat.doelen.map(d => this.#doel(d)), vertrouwen: this.staat.vertrouwen }; }

  // ---- the evening ----
  sluit() {
    const s = this.staat, v = s.vandaag, voor = v.voor;
    for (const k of v.klanten) if (k.status !== 'betaald') { if (!k.bon && k.werk && Object.values(k.werk).some(w => w.gedaan)) this.betaal(k.id); if (k.status !== 'betaald') k.status = 'weg'; }
    const dagdoel = this.#dagdoel(); let beloning = 0;
    if (dagdoel.gehaald) { beloning = 15; this.#in(beloning); s.vertrouwen = Math.min(100, s.vertrouwen + 1); }
    if (this.netjes >= 0.8) s.teller.schoon++;
    if (!v.spoed) s.teller.ruim++;
    const huur = s.dag % 4 === 0 ? HUUR[s.rang] : 0; if (huur) this.#uit(huur);
    const bewogen = s.doelen.map(d => this.#doel(d)).map(d => ({ ...d, was: voor[d.id] })).filter(d => d.nu !== d.was);
    const geholpen = v.sterren.length, gem = geholpen ? v.sterren.reduce((a, b) => a + b, 0) / geholpen : 0, einde = s.dag === DAGEN;
    const avond = {
      seizoen: s.seizoen, dag: s.dag, klanten: geholpen, gemist: v.klanten.length - geholpen, verdiend: v.verdiend, fooi: v.fooi, kosten: v.kosten, huur, sterren: Math.round(gem * 10) / 10,
      dagdoel, beloning, bewogen, einde, seizoenKlaar: einde, oordeel: null,
      regels: [
        geholpen ? vul(geholpen === 1 ? W.avond.een : W.avond.klanten, { n: geholpen }) : W.avond.niemand,
        vul(v.fooi ? W.avond.geld : W.avond.zonderfooi, { n: v.verdiend, f: v.fooi }),
        geholpen ? (gem >= 4.5 ? W.avond.stralend : gem >= 3.5 ? W.avond.blij : gem >= 2.5 ? W.avond.gewoon : W.avond.matig) : W.avond.rustig,
        huur ? vul(W.avond.huur, { n: huur }) : this.netjes >= 0.8 ? W.avond.schoon : W.avond.rommel,
      ],
      bordje: W.avond.bordje,
    };
    s.nieuwBinnen = Object.keys(s.besteld).length > 0; for (const l of [s.doos, s.besteld]) for (const [k, n] of Object.entries(l)) s.voorraad[k] += n; s.doos = {}; s.besteld = {};   // the order is in the cupboard before the first client comes
    s.netheid.planten = klem(s.netheid.planten - (s.spullen.includes('grote_plant') ? 4 : 8), 0, 100);
    if (einde) avond.oordeel = this.#oordeel(); else s.dag++;
    s.avond = avond; this.#morgen(); this.#zeg('dag', avond); return kopie(avond);
  }
  #oordeel() {
    const s = this.staat, uit = s.doelen.map(d => this.#doel(d));
    const vast = uit.reduce((a, d) => a + (d.gewicht === 'bonus' ? 0 : GEWICHT[d.gewicht]), 0);
    const score = uit.reduce((a, d) => a + (d.gehaald ? GEWICHT[d.gewicht] : 0.4 * GEWICHT[d.gewicht] * klem(d.nu / d.doel) ** 2), 0) / vast;
    const was = s.vertrouwen, rang = s.rang, bonus = 60 + 40 * uit.filter(d => d.gehaald).length;
    const nu = klem(Math.round(was + (score - 0.5) * 44 + 3 * Math.min(3, s.herhaling)), 30, 100), nodig = Math.max(30, 78 - 17 * s.herhaling), omhoog = rang < 2 && (s.herhaling >= 4 || (nu >= nodig && score >= Math.max(0.3, 0.6 - 0.12 * s.herhaling)));
    this.#in(bonus);
    const o = { seizoen: s.seizoen, thema: this.thema.naam, doelen: uit, score: Math.round(score * 100) / 100, was, vertrouwen: nu, bonus, rang, nieuweRang: omhoog ? rang + 1 : rang, omhoog };
    o.zin = omhoog ? W.vera.omhoog[rang] : score >= 0.85 ? W.vera.top : score >= 0.55 ? W.vera.goed : W.vera.milder;
    s.erelijst.push({ seizoen: s.seizoen, rang, score: o.score, omhoog });
    s.herhaling = omhoog ? 0 : score < 0.7 || rang < 2 ? s.herhaling + 1 : Math.max(0, s.herhaling - 1);
    s.rang = o.nieuweRang; s.vertrouwen = omhoog ? 52 : nu;
    s.vorige = Object.fromEntries(s.doelen.map(d => [d.soort, d.variant]));
    s.oordeel = o; s.seizoen++; s.dag = 1; s.teller = nul();
    s.doelen = maakDoelen(s);
    return o;
  }
  #morgen() {
    const s = this.staat, klanten = maakDag(s, this.gemiddeld, this.kring);
    for (const k of klanten) {
      const r = toeval(s.seed, 'groet', s.seizoen, s.dag, k.id), c = s.klant[k.id], z = klantWoorden(k.id);
      const zin = !c ? z.nieuw : r < 0.6 ? vul(c.sterren >= 4 ? kies(z.terug, r / 0.6) : W.terugMatig, { iets: W.vorige[c.soort] }) : kies(z.hallo, (r - 0.6) / 0.4);
      k.groet = zin.charAt(0).toUpperCase() + zin.slice(1);
    }
    const nieuw = Object.keys(DREMPEL).find(id => !s.klant[id] && klanten.some(k => k.id === id));
    s.vandaag = { klok: OPEN, klanten, doel: maakDagdoel(s, klanten), nieuw: nieuw || null, verdiend: 0, fooi: 0, kosten: 0, spoed: 0, blij: 0, perfect: 0, klussen: 0, sterren: [], basis: {}, stoel: 0 };
    s.vandaag.voor = Object.fromEntries(s.doelen.map(d => [d.id, stand(s, d, this.naamsterren)]));
  }
}
export { PRIJS, SPULLEN, STUKPRIJS, SOORTEN, HUUR, DAGEN };
