// The book of a day: who comes, when and for what.
import { toeval } from './toeval.js';
import { DUUR, SOORTEN, meer } from './geld.js';

// id: what they can ask for (mirrors src/clients and COMES in salon/agenda.js; Daan also comes for his fade)
export const KLANTEN = {
  fenna: ['huid', 'haar'], yasmin: ['wenkbrauwen', 'haar'], noor: ['huid', 'haar'], meilin: ['wimpers', 'nagels'],
  elif: ['wenkbrauwen', 'haar'], ingrid: ['huid', 'haar'], lotte: ['huid', 'nagels'], amara: ['nagels', 'haar'],
  priya: ['wimpers', 'nagels'], daan: ['huid', 'wenkbrauwen', 'haar'], sofia: ['wimpers', 'haar'], zola: ['huid', 'nagels'],
};
// the last three hear of the salon when the craft is good enough
export const DREMPEL = { daan: 43, sofia: 46, zola: 50 };
export const WEEKDAGEN = ['dinsdag', 'woensdag', 'vrijdag', 'zaterdag'];
export const DAGEN = 8, OPEN = 600;   // 10:00

/** Who can come and for what, from the clients that exist (list) and the treatments that are open (kinds). */
export function kringVan(list, kinds) {
  const open = SOORTEN.filter(k => !kinds?.length || kinds.includes(k)), ids = list?.length ? list.map(c => c.id) : Object.keys(KLANTEN), uit = {};
  for (const id of ids) {
    const who = list?.find(c => c.id === id), eigen = [...(who?.treatments || []), ...(KLANTEN[id] || [])];
    const l = open.filter(k => eigen.includes(k));
    uit[id] = l.length ? l : open.slice(0, 2);
  }
  return uit;
}

export const bekend = (s, gemiddeld, kring) => {
  const alle = Object.keys(kring), l = alle.filter(id => !(gemiddeld < DREMPEL[id]) || s.klant[id]);
  return l.length >= Math.min(4, alle.length) ? l : alle;
};

export function maakDag(s, gemiddeld, kring) {
  const r = (...k) => toeval(s.seed, 'dag', s.seizoen, s.dag, ...k), groot = s.dag === DAGEN;
  let n = s.dag === 1 ? 2 : 3;
  if (s.dag > 1 && (groot || r('druk') < 0.08 + 0.1 * s.rang + meer(s.spullen, 'drukte'))) n = 4;
  const nu = (s.seizoen - 1) * DAGEN + s.dag;
  // who was away longest comes first, with a little chance so that the days differ
  const wie = bekend(s, gemiddeld, kring).map(id => { const l = s.klant[id]?.dagnr; return { id, w: (l == null ? 6 : Math.min(6, nu - l)) + r('wie', id) * 2.2 }; })
    .sort((a, b) => b.w - a.w).slice(0, n).map(x => x.id).sort((a, b) => r('orde', a) - r('orde', b));
  let tijd = OPEN;
  return wie.map(id => {
    const kinds = kring[id].slice(), twee = s.dag > 1 && (groot || r('twee', id) < 0.55) ? 2 : 1;
    while (kinds.length > twee) kinds.splice(Math.floor(r('soort', id, kinds.length) * kinds.length), 1);
    const k = { id, tijd, kinds, status: 'verwacht' };
    tijd += Math.ceil(kinds.reduce((m, x) => m + DUUR[x], 0) / 15) * 15 + 15;
    return k;
  });
}
