// The client in the chair: what she says, how she looks, and her honest reaction at the end. Her words are in src/clients/<id>.js under "say" and "final".
// A client without words for an event only shows it on her face.
import { t, raw } from '../ui/text.js';
import * as C from './colour.js';

// event: [mood, strength 0..1, seconds before it may be said again, priority, extra]
//   extra: react = look.client.react event, snd = sound, need = chance that she says it out loud
const E = {
  capeOn: ['happy', .5, 5, 2], capeNone: ['nervous', .5, 60, 2], capeOff: ['happy', .7, 5, 2],
  cold: ['surprised', .8, 5, 3, { react: 'water', snd: 'breath' }], hot: ['nervous', .9, 5, 3, { react: 'water', snd: 'breath' }], tempOk: ['relaxed', .8, 20, 2],
  water: ['relaxed', .8, 40, 1, { react: 'water' }], lather: ['relaxed', 1, 25, 1, { snd: 'hum' }], rinse: ['relaxed', .9, 40, 1], cond: ['relaxed', .9, 40, 1], towel: ['happy', .7, 40, 1], dryFoam: ['neutral', .5, 12, 2],
  tangle: ['nervous', .9, 4, 3, { react: 'tangle', snd: 'breath' }], tangleOk: ['happy', .6, 18, 1], tanglesGone: ['happy', .8, 30, 2], comb: ['relaxed', .8, 60, 0], part: ['happy', .5, 30, 1], clip: ['happy', .7, 30, 1],
  cutFirst: ['surprised', .6, 999, 2, { react: 'cutSmall' }], cutFirstBig: ['surprised', .7, 999, 2, { react: 'cutLarge' }], cutSmall: ['happy', .6, 22, 1, { react: 'cutSmall' }], cutMuch: ['happy', .7, 22, 1, { react: 'cutLarge' }], cutLarge: ['surprised', 1, 9, 3, { react: 'cutLarge', snd: 'breath' }], cutLargeOk: ['delighted', .8, 14, 3, { react: 'cutLarge', snd: 'laugh' }], tooMuch: ['nervous', .9, 45, 3, { react: 'cutLarge' }],
  layers: ['happy', .8, 40, 1], fringe: ['delighted', .7, 60, 2], fringeSide: ['happy', .8, 60, 2], fringeShort: ['nervous', .8, 60, 3], thin: ['neutral', .6, 40, 1], point: ['happy', .5, 40, 1], clippers: ['surprised', .7, 25, 1, { react: 'tickle' }], clippersBig: ['surprised', 1, 60, 3, { react: 'cutLarge', snd: 'breath' }], uneven: ['nervous', .4, 90, 1],
  mixNatural: ['happy', .5, 40, 1], mixBold: ['surprised', .7, 40, 1], mixBleach: ['nervous', .5, 60, 1], paint: ['happy', .5, 40, 1, { react: 'water' }], foil: ['happy', .8, 60, 1, { snd: 'laugh' }], bal: ['happy', .5, 60, 1], waitStart: ['relaxed', .8, 5, 2], waitLong: ['neutral', .6, 30, 1], colourOk: ['delighted', 1, 10, 3, { snd: 'laugh' }], colourOdd: ['nervous', .6, 10, 3], colourPatchy: ['surprised', .8, 10, 3], colourSurprise: ['delighted', .9, 10, 3, { snd: 'laugh' }],
  dryer: ['relaxed', .8, 45, 1, { react: 'warmAir' }], tooHot: ['nervous', .9, 5, 3, { react: 'warmAir', snd: 'breath' }], volume: ['delighted', .7, 50, 1], curl: ['happy', .9, 35, 1], wetIron: ['nervous', .7, 8, 3], straight: ['happy', .7, 45, 1], tease: ['happy', .6, 45, 1], spray: ['neutral', .5, 40, 1, { snd: 'breath' }], wax: ['happy', .7, 45, 1], oil: ['happy', .7, 45, 1],
  neck: ['happy', .9, 12, 2, { react: 'tickle', snd: 'laugh' }], mirror: ['delighted', .7, 30, 2], spin: ['happy', .9, 30, 2, { snd: 'laugh' }], sweep: ['happy', .5, 60, 1], undo: ['surprised', .4, 120, 1],
  // curls and coils
  brushDry: ['nervous', .7, 14, 3, { react: 'tangle' }], creme: ['relaxed', .8, 30, 1], moist: ['relaxed', .8, 40, 1], scrunch: ['happy', .6, 30, 1], diffuser: ['relaxed', .8, 40, 1], blown: ['nervous', .5, 25, 2], dried: ['delighted', .6, 60, 2],
  curls: ['happy', .6, 40, 1], wetCut: ['surprised', .6, 40, 2], twist: ['relaxed', .7, 30, 1], untwist: ['delighted', .7, 30, 2], pick: ['happy', .6, 30, 1], outline: ['happy', .6, 20, 1, { react: 'cutSmall' }], outlineDone: ['delighted', .8, 60, 2], crisp: ['relaxed', .7, 40, 1],
};

const KEEP = 7;   // from this priority on nothing interrupts her
export class Guest {
  constructor(game) { this.g = game; this.next = {}; this.until = 0; this.prio = -1; this.t = 0; this.base = ['neutral', .6]; this.moodEnd = 0; this.queue = []; this.smallAt = 45; this.smallUsed = new Set(); this.smallOpen = false; }
  reset() { this.next = {}; this.until = 0; this.prio = -1; this.queue = []; this.pend = null; this.smallAt = this.t + 45; this.smallOpen = false; this.setBase('neutral', .6); this.g.ui.hush(); }

  // for the kept appointment: which questions she has asked, and what she has just said
  keep() { return { used: [...this.smallUsed], next: Object.fromEntries(Object.entries(this.next).map(([k, v]) => [k, v - this.t]).filter(x => x[1] > 0)) }; }
  back(d) { for (const i of d?.used || []) this.smallUsed.add(i); for (const [k, v] of Object.entries(d?.next || {})) this.next[k] = this.t + v; }

  setBase(m, s) { this.base = [m, s]; if (this.t > this.moodEnd) this.g.client.setMood(m, s); }
  mood(m, s, sec = 3) { this.g.client.setMood(m, s); this.moodEnd = this.t + sec; }

  // An event happened. Expression always follows; words only when she is not already saying something more important.
  on(name, force) {
    const e = E[name]; if (!e) return false; const [m, s, cool, prio, x = {}] = e;
    if (!force && (this.next[name] || 0) > this.t) return false;
    const talking = this.t < this.until, whole = talking && this.prio >= KEEP; if (talking && prio <= this.prio && !force && !whole) return false;
    if (whole && !force && prio < 2) return false; this.next[name] = this.t + cool; this.mood(m, s, 3.2);
    if (x.react) this.g.client.react(x.react, s); if (x.snd) this.g.sfx(x.snd, .7);
    // she finishes a story, a joke or an answer first; what she wants to say about this comes right after it
    if (raw('say.' + name)) { if (whole) this.pend = { text: t('say.' + name), prio, at: this.t }; else this.speak(t('say.' + name), prio); } return true;
  }
  speak(text, prio = 2, sec) {
    if (!text || this.g.asleep) return 0; sec = sec || 1.5 + text.length * .052; this.until = this.t + sec; this.prio = prio; if (this.smallOpen) { this.smallOpen = false; this.g.ui.replies(null); }
    this.g.ui.say(text, sec); this.g.client.talk(Math.min(sec * .75, 1 + text.length * .045)); return sec;
  }
  // several lines after each other: [text, mood, strength, before()] ; done() at the end
  script(lines, done) { this.queue = lines.slice(); this.qDone = done; this.until = 0; this.runQueue(); }
  runQueue() {
    if (!this.queue.length) { const d = this.qDone; this.qDone = null; d?.(); return; }
    const [text, m, s, before] = this.queue.shift(); before?.(); if (m) this.mood(m, s ?? .8, 6); this.qAt = this.t + this.speak(text, 9) + .25;
  }
  quiet(sec = 0) { return this.t > this.until + sec; }
  get busy() { return !!(this.queue.length || this.qDone); }
  // forget a running conversation, for example when the player jumps to another step
  cancel() { if (this.busy) { this.until = 0; this.prio = -1; } this.queue = []; this.qDone = null; this.pend = null; this.smallOpen = false; }
  skip() { if (this.qDone || this.queue.length) this.qAt = 0; }

  // small talk now and then, never in the way: ignoring it is fine
  // `dryer`: what she can only say while it blows
  chat(dryer) {
    if (this.smallOpen || this.busy || this.t < this.until + 1 || this.g.paused) return;
    const all = raw('small'), left = all.map((_, i) => i).filter(i => !this.smallUsed.has(i) && !!all[i].dryer === !!dryer); if (!left.length) return;
    const i = left[Math.floor(Math.random() * left.length)]; this.smallUsed.add(i); this.g.dirty = true; const c = all[i];
    this.speak(c.q, KEEP, 13); this.mood('happy', .6, 6); this.smallOpen = true; this.smallAt = this.t + 75;
    this.g.ui.replies(c.r.map((r, k) => ({ id: k, text: r[0] })), k => { this.g.ui.replies(null); this.smallOpen = false; this.mood('happy', .9, 4); if (Math.random() < .6) this.g.sfx('laugh', .5); this.speak(c.r[k][1], KEEP + 1); });
  }
  update(dt) {
    this.t += dt;
    if (this.busy && this.t >= (this.qAt || 0)) this.runQueue();
    if (this.moodEnd && this.t > this.moodEnd) { this.moodEnd = 0; this.g.client.setMood(...this.base); }
    if (this.smallOpen && this.t > this.until) { this.smallOpen = false; this.g.ui.replies(null); }
    if (this.t > this.until) { this.prio = -1; const P = this.pend; if (P && !this.busy && this.t > this.until + .3) { this.pend = null; if (this.t - P.at < 9) this.speak(P.text, P.prio); } }
    if (this.g.s?.wish && this.t > this.smallAt && this.g.step?.chat) { const st = this.g.stroke; if (!st) this.chat(); else if (/^dryer/.test(st.d.loop || '') && st.held > 1) this.chat(true); }
  }

  // ---- the final reaction: a list of true observations, best first, weakest second to last. No score is ever shown. ----
  verdict() {
    if (this.g.s.below0 && this.g.s.rest > .07) this.g.cutting.leftOver();
    const { s, m0, who } = this.g, m = this.g.hair.measure(), w = s.wish || 'verras', W = who.wishes[w] || {}, L = [], cm = x => x * 100, add = (v, k, vars) => { const x = t('final.' + k, vars); if (x) L.push([v, x]); };
    // Lengths count at the outline: the longest hair at the left, the right and the back. Layers and a fringe leave it as it is, and are named separately.
    const now = this.g.hair.outline(), drop = (this.g.out0 || []).map((a, i) => (a != null && now[i] != null ? cm(a - now[i]) : null)).filter(x => x != null).sort((a, b) => a - b), shorter = drop.length ? Math.max(0, drop[drop.length >> 1]) : null;
    const hem = s.hem != null && s.ends0 != null ? cm(s.hem - s.ends0) : 0, mean = shorter ?? cm(m0.backLength - m.backLength), part = s.rest || 0; let off = part > .4 ? mean : hem > .6 && !s.n.clip ? hem : mean, some = s.n.cuts > 0 && part > .12, cut = off > .6 || some || s.n.layers > 0 || s.n.fringe > 0 || s.n.clip > 0;
    // tips, roots, foils: what counts is the colour of the locks she did, not the average of the whole head
    const tone = s.colour.tone, shade = C.shadeName(tone || m.colour, s.colour.called), changed = !!s.colour.rinsed && (C.dist(tone || m.colour, m0.colour) > (tone ? .018 : .055) || !!W.colour && C.asked(W).has(shade)), partly = !!(changed && tone), name = t('shade.' + shade), Name = name[0].toUpperCase() + name.slice(1);
    // the cut: every client looks at something else. She may count the length in her own way.
    const own = who.judge({ g: this.g, s, w, W, m, m0, cm, hem, mean, part, off, cut, add }); if (own) { off = own.off ?? off; cut = own.cut ?? cut; }
    // colour
    if (changed && s.colour.patchy) add(-1, 'colourPatchy'); else if (partly) add(W.colour && !C.asked(W).has(shade) ? .3 : 1.6, 'colourPart', { shade: name }); else if (changed) { if (W.colour) add(C.asked(W).has(shade) ? 2.4 : -.3, C.asked(W).has(shade) ? 'colourYes' : 'colourOther', { shade: name, Shade: Name }); else if (w === 'verras') add(1.8, 'colourFree', { shade: Name }); else add(C.BOLD.has(shade) ? -.4 : .8, C.BOLD.has(shade) ? 'colourOther' : 'colourYes', { shade: name, Shade: Name }); }
    else if (W.colour) add(-1.4, 'colourNo');
    // styling and care
    const knots = s.tangles.filter(k => k.v > .35).length > 1;
    const Z = this.g.hair.styled(); if (s.n.curl > 6 && (!Z || Z.curl > .085)) add(1.2, 'curl'); else if (m.volume - m0.volume > .12 || s.n.tease > 4) add(.9, 'volume'); else if ((s.n.straight > 6 || s.n.brush > 8) && !knots) add(.9, 'smooth'); if (knots) add(-.4, 'knots');
    if (m.wetness > .3) add(-.5, 'wet'); if (s.cape) add(-.1, 'cape');
    if (s.care.pain >= 4) add(-.8, 'rough'); else if (s.care.gentle >= 4 && s.care.pain <= 1) add(.8, 'gentle');
    const any = cut || changed || s.colour.rinsed || s.n.cuts || s.shapeCuts || s.n.point || s.n.thin || s.n.oil || s.n.spray || s.n.curl || s.n.straight || s.n.brush || s.n.tease || s.n.wash || s.n.untwist || s.twists.length; if (!any) return { mood: 'neutral', sum: 0, lines: [t('final.nothing')], off, shade: name, changed };
    const sum = L.reduce((a, x) => a + x[0], 0), mood = sum > 3.4 ? 'delighted' : sum > .8 ? 'happy' : sum > -1.2 ? 'neutral' : 'nervous';
    const pos = L.filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]), neg = L.filter(x => x[0] <= 0).sort((a, b) => a[0] - b[0]);
    const lines = [...pos.slice(0, 2), ...neg.slice(0, sum > 3.4 ? 1 : 2), ...pos.slice(2, 3)].map(x => x[1]);
    return { mood, sum, lines, off, shade: name, changed, part: partly };
  }
}
