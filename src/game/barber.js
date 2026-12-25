// The steps of a barber's cut, in the order of a real barber: sides with the clipper, blend, top with the scissors, the edge, dry in the right direction, paste, finish.
// A wish in the file of a client asks for it: { stijl, top, side, nape (cm that stay), fade: 'laag' | 'midden' | 'hoog' | 'oor' | nothing }.
// What counts is what her or his hair looks like (kapsel.js, kept in s.kap), not how many touches it took. Any other way to get there is fine too.
import { S, task, p } from './steps.js';

const of = f => s => (s.kap ? Math.min(1, Math.max(0, f(s.kap))) : 0), done = (k, part) => (k.done?.[part] ?? 1) / (part === 'side' ? 0.66 : 0.8);   // up to where her head gets round; the last hairs there may stay for the blend
const once = (key, f) => s => { if (s.prog[key]) return 1; const v = f(s); if (v >= 1) s.prog[key] = 1; return v; };   // done stays done: a lock that comes loose under the clipper does not send the player back
const COMBED = { kuif: 'omhoog', opzij: 'opzij', achter: 'achter', voren: 'voren', mullet: 'voren' };
export const GOOD = 0.7;   // from here on a style is what was asked

const sides = W => [
  ...(W.stijl === 'buzz' || W.stijl === 'natuur' ? [] : [task('vrijkam', 'kam', once('vrij', of(k => Math.min((0.1 - k.z) / 0.65, (0.56 - k.hang) / 0.24))), { cam: 'voor', set: { richting: 'achter' } })]),
  task('opscheren', 'tondeuse', of(k => Math.min(done(k, 'side'), W.nape != null && W.nape <= 1.5 ? done(k, 'nape') : 1, (1 - (k.rest ?? 0)) / 0.82)), { cam: 'side', set: { manier: 'opzet', opzet: Math.round(W.side * 10) }, say: () => (W.stijl === 'mullet' ? 'opscherenOor' : W.stijl === 'buzz' ? 'opscherenBuzz' : null) }),
  ...(W.stijl === 'buzz' ? [task('alleslang', 'tondeuse', of(k => done(k, 'top')), { cam: 'high', set: { manier: 'opzet', opzet: Math.round(W.top * 10) } })] : []),
  ...(W.fade ? [task('kaal', 'tondeuse', of(k => k.bare / 0.6), { cam: 'side', set: { manier: 'opzet', opzet: 0, fade: W.fade }, say: () => (W.fade === 'oor' ? 'kaalOor' : null) }), task('overloop', 'tondeuse', of(k => (k.bare > 0.3 ? Math.min(k.smooth / 0.62, k.least / 0.55) : 0)), { set: { opzet: 1.5, fade: W.fade } })] : []),
];
const top = W => [task('bovenkort', 'schaar', of(k => done(k, 'top') * 1.35), { cam: 'voor', set: { soort: 'laagjes', laaglang: W.top } }), task('zacht', 'punten', undefined, { opt: true })];
const dry = W => [S.drogen.tasks[0], ...(W.stijl === 'kuif' ? [task('lift', 'rondeborstel', of(k => k.stand / 1.55), { cam: 'voor', set: { volume: 80 } })] : W.stijl === 'midden' || W.stijl === 'opzij' ? [task('lijnin', 'puntkam', s => (!s.prog.scheiding || !s.part ? 0 : (s.part === 'midden') === (W.stijl === 'midden') ? 1 : 0.3), { cam: 'kruin', set: { kant: W.stijl === 'midden' ? 'midden' : W.kant || 'links' }, say: s => (W.stijl === 'midden' ? (s?.part && s.prog.scheiding && s.part !== 'midden' ? 'lijninNaast' : 'lijninMidden') : s?.part === 'midden' && s.prog.scheiding ? 'lijninOpzij' : null) })] : [])];
const finish = W => [task('wax', 'wax', undefined, { set: { pasta: W.pasta || 'mat' } }), ...(COMBED[W.stijl] ? [task('model', W.stijl === 'voren' || W.stijl === 'mullet' ? 'vingers' : 'kam', of(k => k.lijkt / GOOD), { cam: 'voor', set: { richting: COMBED[W.stijl] }, say: () => 'model_' + W.stijl })] : [])];

/** The steps for every wish with a `stijl`. eerst: 'boven' for long hair that has to come off first. natuur: only the sides, the rest keeps its own steps. */
export function barber(wishes) {
  const all = Object.keys(wishes).filter(k => wishes[k].stijl), ids = all.filter(k => wishes[k].stijl !== 'natuur'), long = ids.filter(k => wishes[k].stijl !== 'buzz' && wishes[k].eerst !== 'boven'), off = ids.filter(k => wishes[k].eerst === 'boven'), w = s => wishes[s.wish] || {};
  const boven = wish => ({ id: 'bovenkant', wish, cam: 'voor', chat: true, tools: ['schaar', 'kam', 'punten', 'effileer', 'plantenspuit'], keys: ['zacht'], tasks: s => top(w(s)) });
  return [
    boven(off),
    { id: 'opscheren', wish: all, cam: 'side', chat: true, tools: ['tondeuse', 'kam', 'klem', 'nekkwast'], keys: ['vrij'], tasks: s => sides(w(s)) },
    boven(long),
    { id: 'drogen', wish: ids, cam: 'whole', chat: true, tools: ['fohn', 'rondeborstel', 'puntkam', 'kam', 'vingers'], keys: ['fohn', 'borstel', 'scheiding'], tasks: s => dry(w(s)) },
    { id: 'model', wish: ids.filter(k => wishes[k].stijl !== 'buzz'), cam: 'voor', chat: true, tools: ['wax', 'kam', 'vingers', 'haarlak', 'puntkam', 'tondeuse'], keys: ['wax'], tasks: s => finish(w(s)) },
  ];
}
