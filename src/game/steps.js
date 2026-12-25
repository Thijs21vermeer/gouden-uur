// The appointment. A step has a camera stop, the tools that lie in front, and tasks in order.
//   task: id (text in strings: tasks.<id>), tool to light up, goal(s) from 0 to 1, cam (optional), opt = nice to have
//   cam: a stop of the look module, or 'whole' / 'side' / 'high' from game.js: all of her hair in the picture.
//   s.prog[key] is filled by g.work(key) in tools.js; NEED says how many touches make a task complete.
//   wish: ['x']  the step is only there when she wished for x.   knots: this is where the knots are combed out.   cut: the golden line starts here.
//   say(s): another line of text (tasks.<key>) for the same task, when the situation asks for it
// S is the library. Which steps a client gets, and in which order, is in her own file: src/clients/<id>.js.
// Add a step: put it in S (or in the file of one client), give it a name in strings (steps.<id>) and task texts. Nothing else has to change.
import { tempWord } from './tools.js';
// Washing, combing smooth and cream are counted per side of her head, see cover.js.
// Curls on one side of her head only look unfinished: half way the view goes to the side where nothing has been styled yet. Direction of that side, or null.
export const styleRest = s => { const w = s.styled, i = w ? (w[0] < w[1] ? 0 : 1) : 0; return w && (s.prog.stijl || 0) >= .45 && w[i] < 8 && w[1 - i] >= 8 ? (i ? -1 : 1) * 1.5 + (s.chair || 0) : null; };
export const NEED = { smeren: 70, borstel: 24, stijl: 45, afwerk: 7, nek: 10, vegen: 14, zacht: 10, wax: 14, vrijknip: 12, vocht: 10, voedolie: 14, optil: 16, strak: 26 };
// paint on a part of the hair: how many touches make each technique complete (foils are counted per sheet)
export const PARTIAL = { folie: 4, balayage: 40, aanzet: 45, dipdye: 34 };
export const p = k => s => Math.min(1, s.prog[k] || 0);
export const task = (id, tool, goal, x) => ({ id, tool, goal: goal || p(id), ...x });

const loose = s => (s.tangles.length ? 1 - s.tangles.reduce((a, k) => a + Math.max(0, k.v), 0) / s.tangles.length : 1);

export const S = {
  welkom: { id: 'welkom', cam: 'consult', tools: [], tasks: [task('gesprek', null, s => (s.wish && s.talked ? 1 : 0))] },
  cape: { id: 'cape', cam: 'consult', tools: ['cape'], tasks: [task('cape', 'cape', s => (s.cape ? 1 : 0))] },
  wassen: { id: 'wassen', cam: 'high', chat: true, mood: ['relaxed', .6], tools: ['douche', 'shampoo', 'handen', 'conditioner', 'handdoek'], keys: ['temp', 'nat', 'shampoo', 'masseren', 'spoel', 'conditioner', 'spoel2', 'handdoek'], tasks: [
    task('temp', 'douche', s => (s.tempOk || tempWord(s.set.douche.temp) === 2 || s.prog.nat >= 1 ? 1 : 0)), task('nat', 'douche'), task('shampoo', 'shampoo'), task('masseren', 'handen'), task('uitspoelen', 'douche', p('spoel')), task('conditioner', 'conditioner'), task('uitspoelen2', 'douche', p('spoel2')), task('handdoek', 'handdoek')] },
  ontwarren: { id: 'ontwarren', knots: true, cam: 'whole', chat: true, tools: ['borstel', 'kam', 'plantenspuit'], keys: ['glad'], tasks: [task('ontwar', 'borstel', loose), task('glad', 'kam')] },
  // wash and care of curls and coils: detangling is done wet, with conditioner, a wide comb and from the ends up
  verzorgen: { id: 'verzorgen', knots: true, cam: 'whole', chat: true, mood: ['relaxed', .6], tools: ['conditioner', 'grovekam', 'douche', 'handdoek', 'plantenspuit'], keys: ['conditioner', 'spoel2', 'handdoek'], tasks: [
    task('conditioner', 'conditioner'), task('ontwar', 'grovekam', loose), task('uitspoelen2', 'douche', p('spoel2'), { cam: 'high' }), task('handdoek', 'handdoek', undefined, { cam: 'whole' })] },
  verdelen: { id: 'verdelen', cam: 'top', chat: true, tools: ['puntkam', 'klem', 'kam'], keys: ['scheiding'], tasks: [task('scheiding', 'puntkam', s => (!(s.prog.scheiding >= 1) ? s.prog.scheiding || 0 : s.partOk === false ? .9 : 1), { say: s => (s.partOk === false ? 'scheidingNog' : null), ready: s => s.partOk === false, readyText: 'partOk', close: s => { s.partOk = true; } }), task('klem', 'klem', s => Math.min(1, s.clips.length / 2), { cam: 'left' })] },
  knippen: { id: 'knippen', cut: true, cam: 'whole', chat: true, tools: ['schaar', 'punten', 'effileer', 'tondeuse', 'kam', 'klem'], keys: ['lijn', 'rondom', 'laag', 'pony', 'vrijknip', 'zacht'], tasks: [] },
  kleuren: { id: 'kleuren', cam: 'whole', chat: true, tools: ['kom', 'kwast', 'folie', 'balayage', 'wekker', 'douche'], keys: ['smeren', 'kleurspoel'], tasks: [task('mengen', 'kom', s => (Object.values(s.bowl.parts).some(x => x) ? 1 : 0)), task('roeren', 'kom', s => (s.bowl.stirred >= 1 ? 1 : 0)), task('smeren', 'kwast', undefined, { say: s => (Object.entries(s.dye.kinds).some(([k, n]) => k !== 'alles' && n) ? (s.dye.bare && s.dye.front ? 'smerenVoor' : 'smerenMeer') : null) }), task('wachten', 'wekker', s => (s.dye.waited ? 1 : 0)), task('kleurspoel', 'douche', p('kleurspoel'), { cam: 'high' })] },
  drogen: { id: 'drogen', cam: 'whole', chat: true, tools: ['fohn', 'rondeborstel', 'kam'], keys: ['fohn', 'borstel'], tasks: [task('fohn', 'fohn', s => (s.wet < .08 ? 1 : p('fohn')(s))), task('borstel', 'rondeborstel')] },
  stylen: { id: 'stylen', cam: 'side', chat: true, tools: ['kam', 'vingers', 'krultang', 'stijltang', 'toupeer', 'puntkam', 'haarlak', 'olie'], keys: ['stijl', 'afwerk'], tasks: [task('stijl', 'krultang', undefined, { say: s => (s.styleTurn ? 'stijlMeer' : null) }), task('afwerk', 'haarlak')] },
  afronden: { id: 'afronden', cam: 'back', tools: ['nekkwast', 'cape', 'spiegel', 'stoel', 'camera', 'bezem'], keys: ['nek', 'spiegel', 'vegen'], tasks: [
    task('nek', 'nekkwast'), task('capeaf', 'cape', s => (s.cape ? 0 : 1), { cam: 'consult' }), task('spiegel', 'spiegel'), task('draaien', 'stoel', s => (s.revealed ? 1 : 0)), task('foto', 'camera', s => (s.photoTaken ? 1 : 0)), task('vegen', 'bezem', s => (s.floor < .3 ? 1 : p('vegen')(s)))] },
};
// clips that are still in when the cutting is done: that hair has its old length. Added by game.js.
export const CLIPS = task('losklem', null, s => (s.clips.length ? 0 : 1), { say: s => (s.lineCuts ? null : 'losklem0') });
export const tasksOf = (step, s) => (typeof step.tasks === 'function' ? step.tasks(s) : step.tasks);
