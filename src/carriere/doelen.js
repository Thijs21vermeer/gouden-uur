// Vera's five objectives of a season and the small one of a day. Targets come from what is really possible in 8 days.
import { toeval, kies } from './toeval.js';
import { PRIJS, SOORTEN, SPULLEN, prijs } from './geld.js';

export const GEWICHT = { belangrijk: 3, gewoon: 2, bonus: 1 };
const KLANTEN_PER_SEIZOEN = 24, BEHANDELINGEN = 36;
/** How much one treatment teaches: much at the start, little near the top. q: how well it went, 0..1 */
export const groei = (vak, q) => Math.max(0, Math.min(99 - vak, (0.35 + 1.7 * q) * (0.18 + 1.15 * (99 - vak) / 59)));
const rond = (x, n) => Math.max(n, Math.round(x / n) * n);

// each entry: [variant, (context) -> target]
const KEUZE = {
  geld: [['omzet', c => rond(c.omzet * [1.04, 1.08, 1.12][c.rang] * c.mild, 50)], ['fooi', c => rond(c.omzet * [0.14, 0.155, 0.165][c.rang] * c.mild, 10)]],
  klanten: [['bediend', c => Math.round([22, 23, 23][c.rang] * Math.max(0.8, c.mild))], ['blij', c => Math.round([19, 20, 21][c.rang] * c.mild)]],
  naam: [['naam', c => Math.max(2.5, Math.round(([4.4, 4.6, 4.7][c.rang] - 0.45 * c.her) * 10) / 10)], ['vijf', c => Math.max(2, Math.round([10, 13, 15][c.rang] * c.mild * c.mild))]],
  vakwerk: [['wensen', c => Math.round([78, 84, 88][c.rang] * c.mild)], ['perfect', c => Math.max(3, Math.round([15, 18, 20][c.rang] * c.mild * c.mild))], ['groei', c => Math.max(3, Math.round(c.groei * [1.25, 1.2, 1.2][c.rang] * c.mild))]],
  zaak: [['schoon', c => Math.max(2, Math.round([7, 8, 8][c.rang] * c.mild))], ['klussen', c => Math.round([46, 50, 52][c.rang] * c.mild * c.mild)], ['voorraad', c => Math.round(8 * Math.max(0.75, c.mild))], ['koop', () => 1]],
};

export function maakDoelen(s) {
  const r = (...k) => toeval(s.seed, 'doel', s.seizoen, ...k), her = s.herhaling, mild = 0.8 ** Math.min(5, her);
  const vak = SOORTEN.map(k => s.vak[k]), gem = vak.reduce((a, b) => a + b, 0) / vak.length;
  const perKlant = 1.5 * SOORTEN.reduce((a, k) => a + prijs(k, s.vak[k], s.spullen), 0) / SOORTEN.length;
  const c = { rang: s.rang, her, mild, omzet: KLANTEN_PER_SEIZOEN * perKlant, groei: groei(gem + 3, 0.65) * BEHANDELINGEN };
  const teKoop = Object.entries(SPULLEN).some(([id, x]) => !s.spullen.includes(id) && x.rang <= s.rang);
  const gewichten = ['belangrijk', 'belangrijk', 'gewoon', 'gewoon', 'bonus'].map((g, i) => ({ g, w: r('gew', i) })).sort((a, b) => a.w - b.w).map(x => x.g);
  return Object.keys(KEUZE).map((soort, i) => {
    let l = KEUZE[soort].filter(([v]) => (v !== 'koop' || teKoop) && v !== s.vorige?.[soort]);
    if (s.seizoen === 1) l = [KEUZE[soort][soort === 'klanten' ? 1 : 0]];
    const [variant, doel] = kies(l, r(soort));
    return { id: `s${s.seizoen}-${soort}`, soort, variant, gewicht: gewichten[i], doel: doel(c), begin: variant === 'groei' ? vak.reduce((a, b) => a + b, 0) : 0 };
  });
}

const TELLER = { omzet: 'omzet', fooi: 'fooi', bediend: 'bediend', blij: 'blij', vijf: 'vijf', wensen: 'wensen', perfect: 'perfect', schoon: 'schoon', klussen: 'klussen', voorraad: 'ruim', koop: 'gekocht' };
/** Where an objective stands now. */
export function stand(s, d, naam) {
  if (d.variant === 'naam') return Math.round(naam * 10) / 10;
  if (d.variant === 'groei') return Math.max(0, Math.floor(SOORTEN.reduce((a, k) => a + s.vak[k], 0) - d.begin));
  return s.teller[TELLER[d.variant]] || 0;
}

export function maakDagdoel(s, klanten) {
  const r = toeval(s.seed, 'dagdoel', s.seizoen, s.dag), n = klanten.length;
  const waarde = klanten.reduce((a, k) => a + k.kinds.reduce((b, x) => b + PRIJS[x], 0), 0);
  const l = [['blij', Math.max(1, n - 1)], ['schoon', 1], ['verdien', rond(waarde * 0.95, 10)], ['perfect', 1], ['klussen', 3]];
  const [variant, doel] = s.dag === 1 && s.seizoen === 1 ? ['klussen', 2] : kies(l, r);
  return { variant, doel };
}
