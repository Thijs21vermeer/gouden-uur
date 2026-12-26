// The third door: your own salon. Walking (src/zaak), the career (src/carriere) and the treatments that exist, joined together. See ZAAK.md.
// The career keeps its clients in a storage of its own, so a visit here never touches a loose visit of the same client.
import { shelf } from './store.js';
import { keep } from '../game/save.js';
import { t } from './text.js';
import { draad } from './draad.js';
import { AANRAAK } from '../tel/telefoon.js';

const warn = (k, e) => console.warn('[zaak]', k, e), STATUS = ['verwacht', 'binnen', 'wacht', 'bezig', 'klaar', 'betaald', 'weg'];

const EXTRA = { microblading: 'blad', bovenlip: 'lip' }, VRAAGT = { blad: ['blad', 'dikker'], lip: ['bovenlip'] };
/** What the career hears of one treatment: hearts by the same measure as the whole visit (eisen.js), or by how well the work went when she had no wishes. */
export function uitslag(rec, k) {
  const l = (rec.eisen?.slot?.lijst || []).filter(x => x.k === k), sums = rec.done[k] || [], ok = l.filter(x => x.ok).length, van = l.length, m = sums.length ? sums.reduce((a, s) => a + s.good, 0) / sums.length : 0, gedaan = rec.eisen?.gedaan?.[k] ?? sums.some(s => s.did && s.good > 0);
  return { harten: !gedaan ? 0 : van ? (!ok ? 0 : ok === van ? 3 : ok / van >= 0.6 ? 2 : 1) : m > 0.82 ? 3 : m > 0.55 ? 2 : 1, ok, van, gedaan, kleur: k === 'haar' && sums.some(s => s.key === 'colour'),
    // work with a price of its own. Nobody pays for what she did not ask for: that is a present of the house
    extra: sums.flatMap(s => (s.did && s.good > 0 && EXTRA[s.key] ? [[EXTRA[s.key], !van || l.some(x => VRAAGT[EXTRA[s.key]].includes(x.c))]] : [])) };
}

export class EigenZaak {
  /** door: { canvas(c?), sit(who, options), home(), refresh() } from main.js; it owns the canvas and the visit. */
  constructor({ list, kinds, prefs, audio, pages, layer, door }) { Object.assign(this, { list, kinds, prefs, audio, pages, door }); this.root = layer.parentNode.insertBefore(document.createElement('div'), layer.nextSibling); this.root.className = 'zaaklaag'; }
  who(id) { return this.list.find(c => c.id === id); }
  get klant() { return this.C.dag().klanten; }

  async open(naar) {
    this.pages.eigen = true;
    this.pages.coming(t('zaak.open'), 0.02); const [c, s, z] = await Promise.all([import('../carriere/index.js'), import('../carriere/schermen.js'), import('../zaak/zaak.js')]); this.Zaak = z.Zaak;
    if (!(await keep.room('zaak'))) return false; await this.door.refresh(); this.C = await c.Carriere.laden(shelf, { list: this.list, kinds: this.kinds });
    const page = C => { this.S?.dispose?.(); return (this.S = new s.Schermen({ root: this.root, carriere: C, list: this.list, shots: this.door.shots, sfx: (n, o) => this.audio?.play?.(n, { intensity: 0.5, ...o }), prefs: this.prefs })); };
    if (!this.C) {
      this.C = c.Carriere.nieuw({ naam: t('zaak.naam'), seed: Date.now() % 1e9, list: this.list, kinds: this.kinds }); page(this.C); this.pages.uncover(); const naam = await this.S.begin(); if (naam === null) { await this.weg(); return true; }
      if (naam) this.C.staat.naam = naam; await this.C.bewaar(); await this.S.seizoen(); await this.morgen();
    } else { page(this.C); const mine = naar && this.klant.find(k => k.id === naar.who.id && k.status !== 'verwacht' && k.status !== 'betaald' && k.status !== 'klaar'); if (mine) { await this.erheen(naar.who, naar.kind, mine); return true; } this.pages.uncover(); if (!this.klant.some(k => k.status !== 'verwacht')) await this.morgen(); else await this.binnen(); }
    return true;
  }
  async morgen() { if ((await this.S.ochtend()) === 'terug') return this.weg(); await this.binnen(); }

  /** Into the salon, on foot. at: the place where the player stands. */
  async binnen(at = null) {
    draad.zet({ eigen: true, fase: 'zaak' }); this.pages.coming(t('zaak.open'), 0.02); const Z = this.Z = new this.Zaak({ canvas: this.door.canvas(), root: this.root, prefs: this.prefs, audio: this.audio, carriere: this.C, list: this.list, haar: id => this.kapsel(id), huid: id => this.plekjes(id) }); let ok = false;
    Z.on('behandel', e => this.behandel(e)); Z.on('balie', () => this.balie()); Z.on('afrekenen', e => this.kassa(e.who)); Z.on('dicht', () => this.dicht()); Z.on('pauze', () => this.pauze()); Z.on('weg', () => this.opnieuw(Z));
    try { ok = await Z.open(v => this.pages.coming(null, v)); } catch (e) { warn('open', e); } if (!ok) { this.shut(); await this.weg(); this.pages.notice(t('come.failed')); return; }
    if (at) Z.plaats(at); this.S.hud(true); this.pages.uncover(); if ((this.C.staat.uitleg || 0) < 2) { this.C.staat.uitleg = 2; setTimeout(() => this.Z === Z && Z.zin(t(Z.loper.muis.nee || this.prefs.vrij === false ? 'zaak.lopen' : 'zaak.kijken'), 9), 1400); }
  }
  /** The computer took the picture away (sleep, too little memory): build the salon again, at most once in a while. */
  async opnieuw(Z) { while (this.stilte && this.Z === Z) await new Promise(r => setTimeout(r, 300)); if (this.Z !== Z) return; const at = performance.now(); if (at - (this.laatst || -1e9) < 30000) { this.shut(); return this.weg(); } this.laatst = at; this.shut(); await this.binnen(); }
  shut() { if (!this.Z) return; this.S?.hud(false); const Z = this.Z; this.Z = null; this.door.canvas(Z.close()); return Z.weggeruimd; }
  /** A page over the salon: walking stands still behind it. */
  async stil(f) { if (this.stilte) return; this.stilte = true; const Z = this.Z; Z?.rust?.(true); this.S.hud(false); try { return await f(); } finally { this.stilte = false; if (this.Z === Z && Z) { Z.rust?.(false); this.S.hud(true); } } }

  async behandel({ who, kind }) {
    if (this.stilte) return; const mine = this.klant.find(k => k.id === who.id), kinds = mine?.kinds?.filter(k => this.kinds.includes(k)) || [kind], first = kind || kinds[0];
    const yes = await this.stil(() => this.pages.sure({ kind: first, c: who, shots: this.door.shots, visits: this.door.visits })); if (!yes) return; await this.erheen(who, first, mine); }
  /**
   * From the salon to the chair. A phone cannot hold both at once: first everything of the salon goes, and the card gets the time to give it back. Has this phone closed the page on this way before (salon/draad.js),
   * then the page is opened anew first, which gives back everything there is, and it goes on from there by itself.
   */
  async erheen(who, first, mine) {
    const kinds = mine?.kinds?.filter(k => this.kinds.includes(k)) || [first]; first ||= kinds[0]; this.C.zet(who.id, 'bezig'); await this.C.bewaar(); const liep = !!this.Z; if (liep) this.pages.coming(t('come.in', { name: who.name }), 0.01); const weg = this.shut();
    if (AANRAAK && liep) { if (draad.krap) { draad.zet({ eigen: true, id: who.id, kind: first, fase: 'overstap' }); return draad.opnieuw(); } await weg; }
    this.door.sit(who, { zaak: { kinds, first } });
  }
  /** Her hair as it is now, light enough to walk with. Only for today: the next time she comes in as she is. */
  async knipte(V) { try { const was = await shelf.part(V.who.id, 'lichthuid'), { fijnUitSpel } = await import('../zaak/fijn.js'); await shelf.put(V.who.id, 'lichthuid', { dag: this.dagNr, plek: V.plekNu || (was?.dag === this.dagNr ? was.plek : null), fijn: fijnUitSpel(V.strands, V.who.look?.skin), lak: V.lakNu || (was?.dag === this.dagNr ? was.lak : null), verf: await import('../zaak/verf.js').then(m => m.verfUitSpel(V)).catch(e => (warn('paint', e), null)) || (was?.dag === this.dagNr ? was.verf : null) }); } catch (e) { warn('skin', e); } try { if (!V?.set?.raw || !(V.rec.done.haar || V.H?.opened)) return; const m = await import('../zaak/mens.js'); await shelf.put(V.who.id, 'lichthaar', { dag: this.dagNr, haar: m.haarUitSpel(V.set.raw) }); } catch (e) { warn('hair', e); } }
  /** Her spots, brows and lashes as they are after what was done today, as the people in the salon want them (zaak/puistjes.js, zaak/fijn.js). */
  async plekjes(id) { const d = await shelf.part(id, 'lichthuid'); if (d?.dag !== this.dagNr) return {}; let lak = null; if (d.lak) try { const [{ lakVan }, { COLOURS }] = await Promise.all([import('../zaak/lak.js'), import('../treatments/nagels/index.js')]); lak = lakVan(d.lak, COLOURS); } catch (e) { warn('polish', e); } return { huid: d.plek || null, fijn: d.fijn || null, lak, verf: d.verf || null }; }
  async kapsel(id) { const d = await shelf.part(id, 'lichthaar'); return d?.dag === this.dagNr ? d.haar : null; }
  get dagNr() { return this.C.staat.seizoen + '/' + this.C.dag().nr; }
  /** After the treatment, called by main.js. why: 'done', 'away' (she stays in the chair) or 'cancel'. */
  async terug(who, why, rec) {
    if (why === 'done' && rec) { for (const k of Object.keys(rec.done)) this.C.uitslag(who.id, k, uitslag(rec, k)); this.C.zet(who.id, 'klaar'); } await this.C.bewaar(); await this.binnen('stoel');
  }
  balie() { return this.stil(async () => { await this.S.balie(); this.Z?.spullen?.(); }); }
  kassa(who) { return this.stil(async () => { await this.S.afrekenen(who.id); this.C.zet(who.id, 'betaald'); await this.C.bewaar(); this.Z?.betaald?.(who.id); }); }
  /** The sign is turned: the day, now and then the end of a season, and the next morning. */
  async dicht() {
    if (this.stilte) return; this.stilte = true; this.shut(); this.stilte = false; const r = this.C.sluit(); await this.C.bewaar(); await this.S.avond(r); if (r?.seizoenKlaar || r?.oordeel) { await this.S.oordeel(r.oordeel); await this.C.bewaar(); await this.S.seizoen(); } await this.morgen();
  }
  async pauze() { const c = await this.stil(() => this.S.pauze()); this.door.volume(); if (c === 'weg') { this.shut(); await this.weg(); } }
  /** Back to the start page and to the storage of the loose visits. The looks that were made here go into the lookbook too. */
  async weg() { this.pages.eigen = false; this.pages.coming(t('start.sub'), 0.5); try { await this.C?.bewaar(); } catch (e) { warn('save', e); } const mine = await shelf.looks(), seen = this.C?.staat.boek || 0; this.S?.dispose?.(); this.root.remove(); await keep.room(''); for (const l of mine.filter(l => l.n > seen).reverse()) await shelf.addLook(l); if (mine.length && this.C) { await keep.room('zaak'); this.C.staat.boek = mine[0].n; await this.C.bewaar(); await keep.room(''); } await this.door.refresh(); this.door.home(); }
}
export { STATUS };
