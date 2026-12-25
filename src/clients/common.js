// What clients share whose hair is cut along a line, and those whose hair is cut round. A client file uses it when nothing about her asks for something of its own.
import { task, p } from '../game/steps.js';

/** The tasks of the cutting step. layers: the wishes that are about layers. fringe: the wishes that also get a fringe. */
import { look } from '../game/kapsel.js';
import { GOOD } from '../game/barber.js';
export const lineTasks = ({ layers = [], fringe = [] } = {}) => s => {
  const w = s.wish, soft = task('zacht', 'punten', p('zacht'), { opt: true }), rest = s.lineCuts ? [task('rondom', 'schaar', p('rondom'), { opt: true, set: { soort: 'recht' } })] : [];   // an own choice for a straight line may be finished, but need not
  if (layers.includes(w)) return [task('laag', 'schaar', p('laag'), { set: { soort: 'laagjes' }, say: s => (s.n.layers ? 'laagMeer' : null) }), ...(fringe.includes(w) ? [task('pony', 'schaar', p('pony'), { cam: 'front', set: { soort: 'pony' } })] : []), ...rest, soft];
  if (fringe.includes(w)) return [task('lijn', 'schaar', p('lijn'), { set: { soort: 'recht' } }), task('rondom', 'schaar', p('rondom'), { set: { soort: 'recht' } }), task('pony', 'schaar', p('pony'), { cam: 'front', set: { soort: 'pony' } }), soft];
  if (w === 'verras') return [task('vrijknip', 'schaar', s => Math.min(1, (s.prog.vrijknip || 0) + (s.prog.lijn || 0) + (s.prog.laag || 0) + (s.prog.pony || 0))), ...rest, soft];
  return [task('lijn', 'schaar', p('lijn'), { set: { soort: 'recht' } }), task('rondom', 'schaar', p('rondom'), { set: { soort: 'recht' } }), soft];
};

/** Her look at a cut along a line: the length she asked for, how level it is all the way round, and layers or a fringe. */
export const lineJudge = ({ layers = [], fringe = [] } = {}) => ({ s, w, W, g, cm, hem, mean, off, part, cut, add }) => {
  const few = part > .12, clean = v => (few ? .4 : v);
  if (W.free) { if (off > 14) add(1.6, 'lenFreeShort'); else if (off < 8 && !few) add(1, 'lenFreeLong'); }
  else if (W.shoulder) { const d = cm((s.hem ?? s.ends0 ?? 1) - (g.headC.y - .195)); if (s.n.clip && mean > hem + 4) add(-1.6, 'lenMore'); else if (Math.abs(d) < 3.5) add(clean(2.2), 'lenShoulder'); else add(d < 0 ? -1 : -1.6, d < 0 ? 'lenLess' : 'lenMore'); }
  else if (layers.includes(w)) { if (off > W.off + 9) add(-1.2, 'lenMore'); else if (!few) add(.7, 'lenFreeLong'); }
  else if (off > .6) { const d = off - W.off; if (Math.abs(d) < 1.6) add(clean(2), 'lenGood'); else if (d < 0) add(-.4, 'lenLess'); else add(d > 6 ? -2.4 : -1.2, 'lenMore'); }
  else if (W.strict && !(s.n.cuts && few)) add(-1, 'lenLess');
  // the line itself: a piece forgotten, one side longer, or level in every direction it was cut
  if (cut && !s.n.clip) {
    const ys = Object.values(s.sectors || {}), my = ys.reduce((a, y) => a + y, 0) / (ys.length || 1), sd = Math.sqrt(ys.reduce((a, y) => a + (y - my) ** 2, 0) / (ys.length || 1)), o = g.hair.outline(), o0 = g.out0 || [];
    const side = s.lineCuts && !(s.prog.rondom >= .999) && [o, o0].every(q => q[0] != null && q[1] != null) ? Math.abs(cm((o[0] - o0[0]) - (o[1] - o0[1]))) : 0;
    if (few) add(-1.6 - part, 'missed'); else if (side > 2.2) add(-1.1, 'side'); else if (ys.length) { if (sd < .008 && s.below0) add(1.3, 'even'); else if (sd > .02) add(-.7, 'uneven'); }
  }
  if (layers.includes(w)) add(s.n.layers ? 1.6 : -1, s.n.layers ? 'layersYes' : 'layersNo'); else if (s.n.layers) add(.9, 'layersYes');
  if (fringe.includes(w)) add(s.n.fringe ? 1.4 : .1, s.n.fringe ? 'fringeYes' : 'fringeNo'); else if (s.n.fringe) add(.9, 'fringeYes');
};

/** A barber's cut: the style that was asked, the length of the sides and on top, and the fade. Other looks are judged as before. */
export const barberJudge = before => x => {
  const { s, g, W, add } = x; if (!W.stijl) return before?.(x); const k = look(g, W), cut = s.n.clip > 0 || s.n.cuts > 0 || s.shapeCuts > 0; if (!k) return { cut };
  if (k.lijkt >= GOOD) add(2, 'stijlJa'); else add(k.lijkt > 0.35 ? 0.3 : -1, k.lijkt > 0.35 ? 'stijlBijna' : 'stijlNee');
  const side = Math.min(k.done.side ?? 1, W.nape != null && W.nape <= 1.5 ? k.done.nape ?? 1 : 1); if (!s.n.clip) add(-1, 'zijNiet'); else if (side < 0.6 || k.rest > 0.1) add(-0.7, 'zijLang');
  if (W.fade && s.n.clip) { if (k.bald >= 0.45 && k.smooth >= 0.7) add(1.6, 'fadeJa'); else if (k.bald >= 0.3) add(k.smooth >= 0.5 ? 0.4 : -0.6, 'fadeStreep'); else add(-0.4, 'fadeNee'); }
  if (W.stijl !== 'buzz') { if (k.top < W.top * 0.62) add(-1, 'topKort'); else if ((k.done.top ?? 1) < 0.6) add(-0.4, 'topLang'); else add(0.6, 'topGoed'); }
  return { cut, off: Math.max(0, x.mean) };
};

/** Her look at a round outline. */
export const roundJudge = ({ s, W, g, add }) => {
  const o = g.shape.measure(), off = s.shapeCuts ? Math.max(0, (s.shape0 - s.shapeK) * g.shape.R * 100) : 0, rest = s.shapeRest ?? 1, d = W.stay && g.shape.short ? W.stay - g.shape.stays * 100 : off - W.off;
  if (!s.shapeCuts) add(W.free || W.colour ? -.2 : -1.2, 'noShape');
  else {
    if (W.free) add(1.2, off > 1.5 ? 'lenFreeShort' : 'lenFreeLong'); else if (Math.abs(d) < Math.max(.7, W.off * .4)) add(1.8, W.bold ? 'lenShort' : 'lenGood'); else add(d < 0 ? -.4 : d > 2 ? -2 : -1, d < 0 ? 'lenLess' : 'lenMore');
    if (rest > .14) add(-1.3 - rest, 'missed'); else if (o && o.rough < .75) add((s.prog.strak || 0) > .6 ? 2.4 : 1.9, 'round'); else if (o && o.rough < 1.3) add(.5, 'almost'); else add(-.8, 'uneven');
  }
  if (s.prog.creme > .5 && s.n.oil > 3) add(1, 'soft');
  return { off, cut: s.shapeCuts > 0 || s.n.clip > 0 };
};
