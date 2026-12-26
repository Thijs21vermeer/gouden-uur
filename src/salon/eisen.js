// What a client asks of the work: two to four demands for each treatment, in her own words. A card beside her ticks them off by itself, and at the mirror she says what she thinks of it, in hearts.
// The words are in the file of each client: text.nl.eisen = { intro, vrij, harten: [0, 1, 2, 3 hearts], huid: [[check, sentence], ...], ... }.   check: 'kleur:donker', a name from CHECKS and what it needs.
//   Add a demand: a line in the file of a client.   Add a check: a line in CHECKS, two sentences in strings.nl.js (eisen.ja and eisen.nee).
// Free play ('Vrij'): no demands, no card, no hearts. A visit that was kept without demands (older versions) is free play too.
import { icon } from '../ui/icons.js';
import { savePrefs } from '../game/prefs.js';
import { asked, shadeName } from '../game/colour.js';
import { look as kapsel } from '../game/kapsel.js';
import { GOOD } from '../game/barber.js';
import { shelf } from './store.js';
import { t, raw } from './text.js';
import { over } from './hij.js';
import { TELEFOON } from '../tel/telefoon.js';
import { HART } from '../tel/leeg.js';

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }, esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const sum = a => { let n = 0; if (a) for (const v of a) n += v; return n; }, one = v => (Array.isArray(v) ? v[Math.floor(Math.random() * v.length)] : v), warn = (k, e) => console.warn('[salon] demands', k, e);
/** The same order for the same visit. */
const mixed = (list, seed) => { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return list.map((x, i) => { let a = Math.imul(h ^ (i + 1) * 0x9e3779b1, 0x85ebca6b); a ^= a >>> 13; return [Math.imul(a, 0xc2b2ae35) >>> 0, x]; }).sort((a, b) => a[0] - b[0]).map(x => x[1]); };

// ---- what there is to see: plain values, read from what a treatment keeps ----
// The curves of STYLES in treatments/wimpers/index.js: how long the new lashes are along the eye.
const sm = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); }, STYLES = { natuurlijk: u => 0.72 + 0.28 * Math.sin(Math.PI * Math.min(1, 0.12 + 0.72 * u)), kat: u => 0.62 + 0.42 * Math.pow(u, 1.3) - 0.10 * sm(0.93, 1, u), pop: u => 0.68 + 0.36 * Math.exp(-(((u - 0.52) / 0.24) ** 2)), open: u => 0.78 + 0.22 * Math.exp(-(((u - 0.62) / 0.4) ** 2)) + 0.03 * Math.cos(u * 60) };
// make-up: the pan that lies ready when she names a colour (treatments/makeup/producten.js)
const LIP = { rood: 'klassiek', roze: 'pioen', nude: 'nude', koraal: 'koraal', bes: 'framboos', bruin: 'kaneelbruin' }, OOG = { goud: 'goud', koper: 'koper', bruin: 'cacao', groen: 'smaragd', blauw: 'kobalt', paars: 'amethist', roze: 'fuchsia' };
const LASHCOL = { zwart: [0.0050, 0.0044, 0.0042], bruin: [0.030, 0.0165, 0.010], blauw: [0.0060, 0.0105, 0.030], bordeaux: [0.032, 0.0060, 0.0095] }, most = l => { const n = {}; for (const x of l) n[x] = (n[x] || 0) + 1; return Object.keys(n).sort((a, b) => n[b] - n[a])[0] ?? null; };
/** Which colour was in the brush while the amount changed: the swatch alone says nothing yet. */
const used = (mem, k, amount, colour) => { if (Math.abs(amount - (mem[k]?.[0] || 0)) > 1e-3) mem[k] = [amount, amount > 1e-3 ? colour : null]; return mem[k]?.[1] ?? null; };

const FACTS = {
  wimpers({ d, set, S, mem }) {
    const L = S?.lashes; if (!L || !d) return null; const row = [[], []], u = new Map(); for (let i = 0; i < S.lash0; i++) if (L.kind[i] === 3) row[L.side[i]].push(i); for (const r of row) { r.sort((a, b) => Math.abs(L.root[a * 3]) - Math.abs(L.root[b * 3])); r.forEach((i, k) => u.set(i, k / Math.max(1, r.length - 1))); }
    const A = d.hair?.added || [], on = new Map(), cols = []; for (let k = 0; k + 9 <= A.length; k += 9) { const i = Math.round(A[k]); if (!on.has(i)) on.set(i, []); on.get(i).push(A[k + 1]); const c = [A[k + 6], A[k + 7], A[k + 8]]; cols.push(Object.keys(LASHCOL).sort((p, q) => LASHCOL[p].reduce((s, v, j) => s + Math.abs(v - c[j]), 0) - LASHCOL[q].reduce((s, v, j) => s + Math.abs(v - c[j]), 0))[0]); }
    const all = [...on].flatMap(([i, l]) => l.map(v => [u.get(i) ?? 0.5, v])); let stijl = null, lengte = null, best = 1e9; if (all.length > 12) for (const k in STYLES) { const e = all.map(([x, v]) => v / STYLES[k](x)), m = sum(e) / e.length, r = sum(e.map(v => Math.abs(v / m - 1))) / e.length; if (r < best) { best = r; stijl = k; lengte = m * 1000; } }
    const share = q => row.map(r => r.filter(q).length / Math.max(1, r.length)), tint = used(mem, 'tint', sum(d.tint), set?.kleur?.verf), inkt = used(mem, 'inkt', sum(d.dark), set?.mascara?.inkt), vol = share(i => on.has(i)), dark = share(i => d.dark?.[i] > 0.4), dyed = share(i => d.tint?.[i] > 0.4);
    return { nieuw: on.size, vol, stijl, lengte, soort: { 1: 'enkel', 3: 'drie', 5: 'vijf' }[most([...on.values()].map(l => l.length))] || null, lift: !!(d.lifted?.[0] && d.lifted?.[1]), mascara: Math.max(...dark) > 0.25, kleuren: [...new Set([on.size && most(cols), Math.min(...dyed) > 0.3 && tint, Math.max(...dark) > 0.25 && inkt].filter(Boolean))] };
  },
  wenkbrauwen({ d, S, mem, goal }) {
    const B = S?.brows; if (!B || !d) return null; const soak = [0, 0], geld = [0, 0], n = [0, 0]; let own = 0; for (let i = 0; i < S.main; i++) { if (!B.alive[i]) continue; own++; const s = B.side[i]; n[s]++; soak[s] += d.soak?.[i] || 0; geld[s] += d.geld?.[i] > 0.5; }
    const kleur = used(mem, 'verf', sum(d.soak), d.dye), part = a => a.map((v, s) => v / Math.max(1, n[s])), dyed = Math.min(...part(soak)) > 0.3, lam = goal('lamineren', 'vast') >= 0.99, geknipt = !!(d.done?.cut && d.neat?.[0] && d.neat?.[1]), los = goal('epileren', 'trek');
    return { kleur: dyed ? kleur : null, geverfd: Math.max(...part(soak)) > 0.05, over: own / Math.max(1, S.main), dikte: (d.want?.dikte || 0) * 1000, boog: (d.want?.boog || 0) * 1000, hars: !!d.done?.wax, geplukt: d.plucked > 0, los: los >= 0.99, geknipt, lam: lam ? (d.stand ? 'omhoog' : 'natuurlijk') : null, gel: Math.min(...part(geld)) > 0.5, gelijk: goal('gel', 'ander') >= 0.99 };
  },
  haar({ H }) {
    const g = H?.game, s = g?.s; if (!s || !H.opened) return null; const Z = g.hair.styled(), W = g.wishOf, cut = g.steps.find(x => x.cut), all = l => l.filter(k => !k.opt).every(k => k.goal(s) >= 0.999), now = g.hair.outline(), drop = (g.out0 || []).map((a, i) => (a != null && now[i] != null ? (a - now[i]) * 100 : null)).filter(x => x != null).sort((a, b) => a - b), mean = Math.max(0, drop[drop.length >> 1] || 0), hem = s.hem != null && s.ends0 != null && !s.n.clip ? (s.hem - s.ends0) * 100 : 0, c = s.curls || [], own = c.length ? c.reduce((a, x) => a + x.off, 0) / c.length : 0;
    // The line itself counts, as in her verdict: curls and a brush make hair look shorter than it was cut.
    const off = own || ((s.rest || 0) < .4 && hem > .6 ? hem : mean), ends = s.hem != null && !s.n.clip ? s.hem : g.cutting.ends();
    const K = W.stijl ? kapsel(g, W) : null; if (K) return { ...FACTS.haarRest(g, s, Z), wens: K.lijkt >= GOOD && (K.done.side ?? 1) > 0.6 && !(K.rest > 0.1) && (W.stijl === 'buzz' || (K.done.top ?? 1) > 0.55) && s.n.clip > 0, off: mean, onder: (g.headC.y - ends) * 100, lijkt: K.lijkt, fade: K.bald >= 0.45 && K.smooth >= 0.7, rand: K.bald > 0.1, geknipt: s.n.cuts + s.n.clip + s.shapeCuts > 0 };
    const did = !cut || !!W.colour || all(g.tasksIn(cut)), dye = !W.colour || (s.colour.rinsed && asked(W).has(shadeName(s.colour.tone || g.hair.measure().colour, s.colour.called))), right = W.stay && g.shape?.short ? s.shapeCuts > 0 && Math.abs(g.shape.stays * 100 - W.stay) < 0.8 : W.shoulder ? Math.abs((ends - (g.headC.y - 0.195)) * 100) < 4.5 : !W.strict || !W.off || s.shapeCuts || Math.abs(off - W.off) < 1.8;
    return { wens: did && dye && right && s.n.cuts + s.shapeCuts + s.n.untwist + (s.twists?.length || 0) + (W.colour ? 1 : 0) > 0, off, onder: (g.headC.y - ends) * 100, ...FACTS.haarRest(g, s, Z), geknipt: s.n.cuts > 0 || s.shapeCuts > 0 };
  },
  // what counts for every haircut
  haarRest(g, s, Z) {
    return { lagen: s.n.layers > 0, pony: s.n.fringe > 0, kleur: s.colour.rinsed, pijn: s.care.pain, los: s.knotsMade ? s.tangles.every(k => k.v <= 0.35) : null, ontward: !!s.knotsMade && s.tangles.some(k => k.v <= 0.35), nat: s.wet, olie: s.n.oil > 0, lak: s.n.spray > 0, gewassen: s.n.wash > 0, gefohnd: (s.prog.fohn || 0) > 0.3 || (s.prog.borstel || 0) > 0.3, krul: !!Z && Z.curl > 0.085, steil: !!Z && Z.straight > 0.12, vol: !!Z && Z.full > (g.m0?.full ?? 1) + 0.04, wax: (s.n.wax || 0) > 3 };
  }
};

// ---- the checks ----
// groep: two demands of one group never come together.   ok(f, v): is it so?   pas(f): from when on that says something (a demand not to do something is ticked only after there was a chance to do it)
// niet: what she would rather not have, steps (stap) or tools (gereedschap): never picked, named or needed by the game itself. The player still may.
// doe(v): the task that belongs to it, when it is done in another way than usual: { 'step.task': { tool, tekst (eisen.doe), zeg (a text of the hair), opt, goal(set), los: a task of its own } }
// altijd: she always asks for this one, it is what she came for.   zelf: the mark is not set by itself; the task asks the player for it.   merk(v): the choice in the tool panel that belongs to it: [tool, setting, value], or [null, null, value] for the colours and shapes of the nails
const CHECKS = {
  huid: {
    soort: { groep: v => [v, 'alle'], ok: (f, v) => !!f.per[v] && f.per[v][0] >= f.per[v][1] }, alle: { groep: ['alle', 'meeeter', 'puistje', 'bult', 'gerst', 'haartje'], ok: f => f.klaar >= f.n },
    bovenlip: { groep: ['lip'], altijd: true, ok: f => !!f.lip?.heeft && f.lip.weg >= 0.9 }, maskerheel: { groep: ['masker'], ok: f => f.masker.klaar }, maskerkleur: { groep: ['kleur'], ok: (f, v) => f.masker.op && f.masker.kleur === v, merk: v => [['kwast', 'kleur', v]] }
  },
  wenkbrauwen: {
    kleur: { groep: ['kleur'], ok: (f, v) => f.kleur === v, merk: v => [['kwastje', 'kleur', v]] }, geenkleur: { groep: ['kleur'], niet: { stap: ['verven'] }, ok: f => !f.geverfd, pas: f => f.los || f.gel || f.lam },
    nietdunner: { groep: ['dikte'], ok: f => f.dikte > -0.15 && f.over > 0.6, pas: f => f.geplukt || f.hars || f.geverfd || f.gel }, blad: { groep: ['dikte', 'gel', 'lam'], ok: f => Math.min(...(f.blad?.dekking || [0, 0])) >= 0.6 }, dikker: { groep: ['dikte'], zelf: true, doe: () => ({ 'opmeten.vorm': { los: true, tekst: 'dikker', opt: false, goal: set => +(set.vorm.dikte >= 0.45) } }), ok: f => (f.dikte >= 0.45 && f.los) || Math.min(...(f.blad?.dekking || [0, 0])) >= 0.6, merk: () => [['vorm', 'dikte', 0.8]] }, fijner: { groep: ['dikte'], zelf: true, doe: () => ({ 'opmeten.vorm': { los: true, tekst: 'fijner', opt: false, goal: set => +(set.vorm.dikte <= -0.25) } }), ok: f => f.dikte <= -0.25 && f.los, merk: () => [['vorm', 'dikte', -0.5]] }, boog: { groep: ['boog'], zelf: true, doe: () => ({ 'opmeten.vorm': { los: true, tekst: 'boog', opt: false, goal: set => +(set.vorm.boog >= 0.45) } }), ok: f => f.boog >= 0.45 && f.los, merk: () => [['vorm', 'boog', 1]] },
    strak: { groep: ['los'], ok: f => f.geknipt && f.los }, los: { groep: ['los'], ok: f => f.los }, geenhars: { groep: ['hars'], niet: { stap: ['harsen'] }, ok: f => !f.hars, pas: f => f.geplukt },
    omhoog: { groep: ['lam'], ok: f => f.lam === 'omhoog', merk: () => [['lift', 'stand', 'omhoog']] }, natuurlijk: { groep: ['lam'], ok: f => f.lam === 'natuurlijk', merk: () => [['lift', 'stand', 'natuurlijk']] }, gel: { groep: ['gel'], ok: f => f.gel }, gelijk: { groep: ['gelijk'], ok: f => f.gelijk && f.los }
  },
  wimpers: {
    stijl: { groep: ['nieuw', 'stijl'], doe: v => (v === 'natuurlijk' ? { 'extensions.pak': { tekst: 'rij', v: 9 } } : {}), ok: (f, v) => f.stijl === v && Math.min(...f.vol) > 0.3 && (v !== 'natuurlijk' || (f.soort === 'enkel' && f.lengte < 10.5)), merk: v => [['extension', 'stijl', v], ...(v === 'natuurlijk' ? [['extension', 'soort', 'enkel'], ['extension', 'lengte', 9]] : [])] }, lengte: { groep: ['nieuw', 'lengte'], doe: v => ({ 'extensions.pak': { tekst: 'rij', v } }), ok: (f, v) => f.lengte != null && Math.abs(f.lengte - v) < 0.55, merk: v => [['extension', 'lengte', +v]] }, soort: { groep: ['nieuw', 'soort'], ok: (f, v) => f.soort === v, merk: v => [['extension', 'soort', v]] },
    vol: { groep: ['nieuw', 'vol'], ok: f => Math.min(...f.vol) >= 0.55 }, alleenlift: { groep: ['nieuw', 'stijl', 'lengte', 'soort', 'vol'], alleen: true, niet: { stap: ['extensions'] }, ok: f => f.lift && !f.nieuw }, kleur: { groep: ['kleur'], ok: (f, v) => f.kleuren.length > 0 && f.kleuren.every(k => k === v), merk: v => [['extension', 'kleur', v], ['kleur', 'verf', v], ['mascara', 'inkt', v]] }, geenmascara: { groep: ['mascara'], niet: { gereedschap: ['mascara'] }, ok: f => !f.mascara, pas: f => f.lift || f.nieuw }
  },
  nagels: {
    kleur: { groep: ['kleur'], ok: (f, v) => f.kleur === v, merk: v => [[null, null, v]] }, vorm: { groep: ['vorm'], ok: (f, v) => f.vorm === v, merk: v => [[null, null, v]] }, kort: { groep: ['lengte'], ok: f => f.gevijld && f.lengte < 3.6, merk: () => [['vijl', 'lengte', 'kort']] }, lang: { groep: ['lengte'], ok: f => f.gevijld && f.lengte > 3.8, merk: () => [['vijl', 'lengte', 'lang']] },
    kunst: { groep: ['kunst'], doe: v => ({ 'kunst.kunst': { tool: v, ...(v === 'frans' && { tekst: 'frans' }) } }), ok: (f, v) => f.kunst.includes(v) }, geenkunst: { groep: ['kunst'], niet: { stap: ['kunst'] }, ok: f => !f.kunst.length, pas: f => f.kleur || f.glans }, glans: { groep: ['glans'], ok: f => f.glans }, riem: { groep: ['riem'], ok: f => f.riem }
  },
  haar: {
    wens: { groep: ['wens'], ok: f => f.wens }, pijnloos: { groep: ['pijn'], ok: f => f.pijn <= 1, pas: f => f.los !== false && (f.los || f.gewassen) }, knopen: { groep: ['pijn'], ok: f => f.los === true }, droog: { groep: ['nat'], ok: f => f.nat < 0.1 && f.gewassen }, olie: { groep: ['olie'], doe: () => ({ 'stylen.afwerk': { tool: 'olie', zeg: 'afwerkOlie' } }), ok: f => f.olie }, geenlak: { groep: ['lak'], niet: { gereedschap: ['haarlak'] }, doe: () => ({ 'stylen.afwerk': { tool: 'olie', zeg: 'afwerkOlie' } }), ok: f => !f.lak, pas: f => f.gefohnd || f.krul || f.steil || f.olie, bij: W => !W.stijl || W.stijl === 'buzz' || W.stijl === 'natuur' }, lak: { groep: ['lak'], ok: f => f.lak },
    volume: { groep: ['model'], ok: f => f.vol }, krul: { groep: ['model'], ok: f => f.krul }, steil: { groep: ['model'], doe: () => ({ 'stylen.stijl': { tool: 'stijltang', zeg: 'stijlSteil' } }), ok: f => f.steil }, schouders: { groep: ['lengte'], ok: f => f.onder >= 18, pas: f => f.geknipt, bij: W => !W.shoulder && !W.free }, geenpony: { groep: ['pony'], niet: { taak: ['pony'] }, ok: f => !f.pony, pas: f => f.geknipt }, kleurvrij: { groep: ['kleur'], niet: { stap: ['kleuren'] }, ok: f => !f.kleur, pas: f => f.geknipt || f.gewassen, bij: W => !W.colour }, gewassen: { groep: ['was'], ok: f => f.gewassen },
    fade: { groep: ['fade'], ok: f => !!f.fade, pas: f => f.geknipt, bij: W => !!W.fade }, wax: { groep: ['lak', 'olie'], ok: f => f.wax, bij: W => !!W.stijl && W.stijl !== 'buzz' }
  },
  // Make-up is read from what lies on her now (treatments/makeup/meten.js): meet(name) says 0..1, from a half on it counts. `stil`: goes with nothing loud. A finished look says it all, so it stands alone.
  makeup: {
    look: { groep: ['kunst', 'oog', 'lip', 'lijn', 'stil', 'blos', 'glitter'], ok: (f, v) => f.meet('look:' + v) >= 0.6 }, dier: { groep: ['kunst', 'oog', 'lijn', 'stil', 'glitter', 'blos'], ok: f => f.meet('dier') >= 0.5 }, kunst: { groep: ['kunst', 'stil'], ok: f => f.meet('creatief') >= 0.5 },
    naturel: { groep: ['kunst', 'stil', 'oog', 'glitter'], ok: f => f.meet('naturel') >= 0.5 }, donker: { groep: ['oog', 'stil'], ok: f => f.meet('donker') >= 0.5 }, oogkleur: { groep: ['oog', 'stil'], ok: (f, v) => f.meet('oogkleur:' + v) >= 0.5, merk: v => [['oogschaduw', 'kleur', OOG[v]]] },
    lipkleur: { groep: v => (['rood', 'bes', 'bruin'].includes(v) ? ['lip', 'stil'] : ['lip']), ok: (f, v) => f.meet('lipkleur:' + v) >= 0.5, merk: v => [['lippenstift', 'kleur', LIP[v]]] }, gloss: { groep: ['lip'], ok: f => f.meet('gloss') >= 0.5 }, geenlip: { groep: ['lip'], niet: { stap: ['lippen'] }, ok: f => f.meet('lippen') < 0.15 && f.meet('gloss') < 0.15, pas: f => f.meet('klaar') > 0.3 },
    eyeliner: { groep: ['lijn'], ok: f => f.meet('eyeliner') >= 0.5 }, vleugel: { groep: ['lijn', 'stil'], ok: f => f.meet('vleugel') >= 0.5 }, geenlijn: { groep: ['lijn'], niet: { gereedschap: ['eyeliner'] }, ok: f => f.meet('eyeliner') < 0.15 && f.meet('vleugel') < 0.15, pas: f => f.meet('klaar') > 0.3 },
    mascara: { groep: ['wimper'], ok: f => f.meet('mascara') >= 0.5 }, geenmascara: { groep: ['wimper'], niet: { gereedschap: ['mascara', 'wimper'] }, ok: f => f.meet('mascara') < 0.15 && f.meet('nepwimpers') < 0.15, pas: f => f.meet('klaar') > 0.3 }, nepwimpers: { groep: ['wimper', 'stil'], ok: f => f.meet('nepwimpers') >= 0.8 },
    dekking: { groep: ['huid'], ok: f => f.meet('dekking') >= 0.5 }, kringen: { groep: ['kringen'], ok: f => f.meet('kringen') >= 0.5 }, mat: { groep: ['glim'], ok: f => f.meet('mat') >= 0.5 }, glans: { groep: ['glim'], ok: f => f.meet('glans') >= 0.5 }, blos: { groep: ['blos'], ok: f => f.meet('blos') >= 0.5 }, contour: { groep: ['blos'], ok: f => f.meet('contour') >= 0.5 }, wenkbrauw: { groep: ['brauw'], ok: f => f.meet('wenkbrauw') >= 0.5 },
    glitter: { groep: ['glitter', 'stil'], ok: f => f.meet('glitter') >= 0.5 }, steentjes: { groep: ['glitter', 'stil'], ok: f => f.meet('steentjes') >= 0.5 }, geenglitter: { groep: ['glitter'], niet: { gereedschap: ['glitter', 'steentje'] }, ok: f => f.meet('glitter') < 0.15 && f.meet('steentjes') < 0.1, pas: f => f.meet('klaar') > 0.3 }, sproeten: { groep: ['sproet'], ok: f => f.meet('sproeten') >= 0.5 },
    gelijk: { groep: ['gelijk'], ok: f => f.meet('symmetrie') >= 0.6 && f.meet('klaar') > 0.3 }, vast: { groep: ['vast'], ok: f => f.meet('vast') >= 0.5 && f.meet('klaar') > 0.2 }
  }
};
// When may she say a word of regret? Only about work that was done, and done in another way than she asked. What was not touched at all she keeps quiet about; the grey line on the card is enough.
const ANDERS = {
  huid: { bovenlip: f => f.lip?.weg > 0, soort: f => f.klaar > 0, alle: f => f.klaar > 0, maskerheel: f => f.masker.op, maskerkleur: f => f.masker.op },
  wenkbrauwen: { kleur: f => f.geverfd, geenkleur: f => f.geverfd, nietdunner: f => f.geplukt || f.hars, blad: f => f.blad?.n[0] + f.blad?.n[1] > 0, dikker: f => f.geplukt || f.hars || f.blad?.n[0] + f.blad?.n[1] > 0, fijner: f => f.geplukt || f.hars, boog: f => f.geplukt || f.hars, strak: f => f.geplukt || f.geknipt, los: f => f.geplukt || f.hars, geenhars: f => f.hars, omhoog: f => f.lam, natuurlijk: f => f.lam, gelijk: f => f.geplukt || f.geverfd || f.lam },
  wimpers: { stijl: f => f.nieuw, lengte: f => f.nieuw, soort: f => f.nieuw, vol: f => f.nieuw, alleenlift: f => f.nieuw, kleur: f => f.kleuren.length, geenmascara: f => f.mascara },
  nagels: { kleur: f => f.gelakt, vorm: f => f.gevijld, kort: f => f.gevijld, lang: f => f.gevijld, kunst: f => f.kunst.length, geenkunst: f => f.kunst.length, riem: f => f.randjes },
  haar: { wens: f => f.geknipt || f.kleur, pijnloos: f => f.pijn > 1, knopen: f => f.ontward, droog: f => f.gewassen, geenlak: f => f.lak, volume: f => f.gefohnd || f.krul || f.steil, krul: f => f.gefohnd || f.steil, steil: f => f.gefohnd || f.krul, schouders: f => f.geknipt, geenpony: f => f.pony, kleurvrij: f => f.kleur, fade: f => f.rand, wax: f => f.lak || f.olie },
  makeup: { look: f => f.meet('klaar') > 0.4, dier: f => f.meet('schmink') > 0.2, kunst: f => f.meet('creatief') > 0.2, naturel: f => f.meet('klaar') > 0.4 || f.meet('creatief') > 0.3, donker: f => f.meet('oogschaduw') > 0.3, oogkleur: f => f.meet('oogschaduw') > 0.3, lipkleur: f => f.meet('lippen') > 0.3, gloss: f => f.meet('lippen') > 0.3, geenlip: f => f.meet('lippen') > 0.15 || f.meet('gloss') > 0.15, eyeliner: f => f.meet('eyeliner') > 0.1, vleugel: f => f.meet('eyeliner') > 0.1, geenlijn: f => f.meet('eyeliner') > 0.15, mascara: f => f.meet('mascara') > 0.05, geenmascara: f => f.meet('mascara') > 0.15 || f.meet('nepwimpers') > 0.15, nepwimpers: f => f.meet('nepwimpers') > 0.1, dekking: f => f.meet('dekking') > 0.1, kringen: f => f.meet('kringen') > 0.1 || f.meet('dekking') > 0.4, mat: f => f.meet('dekking') > 0.4 || f.meet('mat') > 0.1, glans: f => f.meet('glans') > 0.1, blos: f => f.meet('dekking') > 0.4 || f.meet('blos') > 0.1, contour: f => f.meet('contour') > 0.1, wenkbrauw: f => f.meet('wenkbrauw') > 0.1, glitter: f => f.meet('glitter') > 0.05, steentjes: f => f.meet('steentjes') > 0.1, geenglitter: f => f.meet('glitter') > 0.15 || f.meet('steentjes') > 0.1, sproeten: f => f.meet('sproeten') > 0.1, gelijk: f => f.meet('klaar') > 0.3, vast: f => f.meet('klaar') > 0.4 }
};
const parse = s => { const [n, v] = s.split(':'); return [n, v]; }, checkOf = (kind, s) => CHECKS[kind]?.[parse(s)[0]], groups = (c, v) => (typeof c.groep === 'function' ? c.groep(v) : c.groep);
/** For the check of the texts (test): is this a demand that can be met? */
export const known = (kind, s) => !!checkOf(kind, s);
const HEART = '<path d="M16 27C9 21.500 4 17 4 11.500 4 7.500 7 5 10.300 5c2.500 0 4.500 1.300 5.700 3.400C17.200 6.300 19.200 5 21.700 5 25 5 28 7.500 28 11.500 28 17 23 21.500 16 27z"/>';
/** Three hearts, n of them full. */
export const hearts = (n, size = 26) => `<span class="harten" role="img" aria-label="${esc(t('eisen.aria', { n }))}">${[0, 1, 2].map(i => `<svg viewBox="0 0 32 32" width="${size}" height="${size}" class="${i < n ? 'vol' : ''}">${HEART}</svg>`).join('')}</span>`;
/** The lines under a treatment on the card with the pictures, there and in the lookbook. */
export const lines = (slot, kind) => { const l = (slot?.lijst || []).filter(x => x.k === kind); return l.length ? `<ul class="eislijst">${l.map(x => `<li class="${x.ok ? 'ja' : ''}">${icon(x.ok ? 'check' : 'minus', 16)}<span>${esc(x.tekst)}</span></li>`).join('')}</ul>` : ''; };

let current = null;
/** What the interface of a treatment asks: is this free play, and which choices does she mean? */
export const free = () => !!current?.vrij, marks = () => current?.marks() || [];

export class Eisen {
  /** One for each visit, laid round it: the visit itself knows nothing of it. */
  constructor(visit, { pages, prefs }) {
    this.V = visit; this.pages = pages; this.prefs = prefs; this.T = visit.who.text?.nl?.eisen || {}; const R = visit.rec; this.R = R.eisen ||= { vrij: visit.old || prefs.wensen === false, lijst: {}, mem: {}, slot: null }; current = pages.eisen = this; this.last = 0; this.busy = 0;
    const V = visit, wrap = (name, f) => { const was = V[name].bind(V); V[name] = (...a) => f(was, ...a); };
    wrap('greeting', was => [was(), this.vrij ? this.T.vrij || t('eisen.vrij') : this.T.intro || t('eisen.intro')].join(' '));
    wrap('keep', (was, id, d) => { if (id && d && id !== 'haar') this.look(id, d); return was(id, d); });
    wrap('wish', async was => { if (this.vrij) return 'verras'; const w = await was(); if (w) this.wished(w); return w; });
    wrap('enter', async (was, k) => { this.pick(k); const G = this.guide(k); if (V.host) V.host.guide = G; if (k === 'haar' && V.H?.game) V.H.game.guide = G; const ok = await was(k); if (ok && V.now === k) { this.pick(k); if (k === 'haar' && this.vrij && !V.H.game.free) V.H.game.setFree(true); this.busy = 3; } return ok; });
    wrap('finished', (was, k, s) => { const work = !Array.isArray(s) || s.some(x => x?.did && (x.good ?? 1) > 0); (this.R.gedaan ||= {})[k] = work; this.look(k, null, true, work); this.close(); return was(k, Array.isArray(s) ? s.map(x => (typeof x === 'string' ? over(x, visit.who) : x && typeof x === 'object' ? { ...x, ...Object.fromEntries(Object.entries(x).filter(([, v]) => typeof v === 'string' && v.includes(' ')).map(([q, v]) => [q, over(v, visit.who)])) } : x)) : s); });
    wrap('says', (was, k) => (this.R.gedaan?.[k] === false ? t('eisen.tegoed.' + k) : this.vrij || !this.list(k).length ? was(k) : this.react(k)));
    wrap('close', was => { this.stop(); return was(); });
    shelf.more = () => (this.vrij || !this.R.slot ? {} : { slot: this.R.slot });
    this.card = pages.layer.appendChild(el('div', 'eiskaart')); this.card.hidden = true; this.timer = setInterval(() => { try { this.tick(); } catch (e) { if (!this.bad) warn('card', e); this.bad = true; } }, 250);
  }
  stop() { clearInterval(this.timer); this.card.remove(); if (current === this) { current = this.pages.eisen = shelf.more = null; } }
  get vrij() { return !!this.R.vrij; }
  /** 'Met wensen' or 'Vrij', chosen on the plan page and remembered for the next client. */
  mode(vrij) { this.R.vrij = vrij; this.prefs.wensen = !vrij; savePrefs(this.prefs); this.shown = ''; const G = this.V.H?.game, h = this.V.host; if (h?.T) h.ui.showStep(); if (G && this.V.H.opened && G.running && G.free !== vrij) this.turn = vrij; this.V.keep(); }
  /** ' · 2 van 3 wensen' behind a treatment that is done. */
  count(k) { const l = this.vrij ? [] : this.R.lijst[k] || [], ok = this.R.ok?.[k]; return l.length && ok ? ' · ' + t('eisen.stand', { n: ok.filter(Boolean).length, total: l.length }) : ''; }
  /** She was put down for something else: then she greets with that. The hello itself stays the same. The new words, or null when they are still right. */
  regreet() {
    const V = this.V, old = V.hello, w = V.rec.wants; if (!old || !w.length || this.first === w.join()) return null; this.first = w.join(); const l = [...[V.who.text?.nl?.intake?.hello || []].flat(), ...[raw('helloAgain') || []].flat()], is = s => l.find(x => s.startsWith(x)); V.hello = null; const now = V.greeting(), a = is(old), b = is(V.hello);
    if (a && b && a !== b) { V.hello = a + V.hello.slice(b.length); return V.greeting(); } return now;
  }
  line() { return this.vrij ? this.T.vrij || t('eisen.vrij') : this.T.intro || t('eisen.intro'); }

  // ---- which ----
  /** Hers for this treatment, today: [[check, sentence], ...]. Two to four, no two about the same thing. */
  list(k) { return this.vrij ? [] : this.R.lijst[k] || this.pick(k); }
  pick(k) {
    if (this.vrij) return []; if (this.R.lijst[k]) return this.R.lijst[k]; const pool = (this.T[k] || []).filter(([c]) => checkOf(k, c)), taken = new Set(), out = [], R = this.V.rec, max = k === 'haar' ? 2 : 3;
    for (const e of mixed(pool, `${this.V.who.id}/${k}/${R.seed}/${R.seen}`).sort((a, b) => !!checkOf(k, b[0]).altijd - !!checkOf(k, a[0]).altijd)) { const [n, v] = parse(e[0]), c = CHECKS[k][n], g = groups(c, v); if (out.length >= max || c.bij || g.some(x => taken.has(x))) continue; g.forEach(x => taken.add(x)); out.push(e); }
    return (this.R.lijst[k] = out);
  }
  /** Her hair: the wish she and the player agreed on comes first, and with it one that only goes with this wish. */
  wished(w) {
    const l = this.pick('haar'), W = this.V.who.wishes?.[w] || {}, own = this.V.who.text?.nl?.wishes?.[w]; if (l.some(e => e[0] === 'wens')) return; if (!W.free && own) l.unshift(['wens', own.sub]);
    const has = new Set(l.flatMap(e => groups(checkOf('haar', e[0]), parse(e[0])[1]))), more = mixed((this.T.haar || []).filter(([c]) => { const q = checkOf('haar', c); return q?.bij && q.bij(W) && !groups(q).some(g => has.has(g)); }), this.V.rec.seed)[0]; if (more && l.length < 4) l.push(more); this.shown = '';
  }

  // ---- the way she wants it ----
  /** What the host and the hair ask while they lead the player on: nothing she refused is picked, named or needed by the game itself, and what she asked for comes first. In free play it changes nothing. */
  guide(k) {
    let key = '', rules = []; const now = () => { const l = this.vrij ? [] : this.R.lijst[k] || [], q = l.map(e => e[0]).join(); if (q !== key) { key = q; rules = l.map(([c]) => { const [n, v] = parse(c); return { c: CHECKS[k][n], n, v }; }); } return rules; };
    const any = (what, id) => now().some(r => r.c.niet?.[what]?.includes(id)), own = (x, o) => Object.create(x, Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined).map(([q, v]) => [q, { value: v, enumerable: true }]))), once = (id, f) => { const p = this.R.klaargezet ||= {}; if (!p[`${k}.${id}`]) { p[`${k}.${id}`] = 1; f(); } };
    const G = {
      /** Would she rather skip this step? Or this tool? What does she say about it: asked('soort') gives ['bult']. */
      no: st => !!st && any('stap', st.id), nee: tool => any('gereedschap', tool), asked: n => now().filter(r => r.n === n).map(r => r.v),
      /** The tasks of a step for her. hand: the tool the player holds; in a step she would rather skip it is only then explained. */
      tasks: (st, l, hand, set) => {
        if (!now().length) return l; if (G.no(st)) return hand && st.tools?.includes(hand) ? l.map(x => own(x, { opt: true })) : []; const out = [], set1 = now().filter(r => r.c.merk && ['kleur', 'vorm'].includes(r.n)).map(r => r.n).join('|'), clean = s => s.replace(new RegExp(t('eisen.kies', { wat: set1 }), 'i'), (m, a) => (a ? a.toUpperCase() : ''));   // 'Choose a colour' is not said when hers lies ready
        for (const x of l) {
          const d = now().map(r => r.c.doe?.(r.v)?.[`${st.id}.${x.id}`]).filter(q => q && (q.tekst || q.tool !== x.tool)), use = d.filter(q => q.los).length ? d.filter(q => q.los) : d.slice(0, 1);
          for (const q of use) out.push(own(x, { tool: q.tool, opt: q.opt, text: q.tekst && t('eisen.doe.' + q.tekst, { v: q.v }), say: q.zeg && (() => q.zeg), goal: q.goal && (() => q.goal(set)) }));
          if (!use.length && !G.nee(x.tool) && !any('taak', x.id)) out.push(set1 && x.text ? own(x, { text: () => clean(typeof x.text === 'function' ? x.text() : x.text) }) : x);
        } return out;
      },
      /** The colour, length or shape she asked for is chosen when the treatment opens for the first time; after that it is up to the player. */
      ready: h => { for (const r of now()) if (!r.c.zelf) for (const [tool, s, v] of r.c.merk?.(r.v) || []) if (tool) once(`${tool}.${s}`, () => h.setting(s, v, tool)); },
      palette: o => { if (o) for (const r of now()) for (const [tool, , v] of r.c.merk?.(r.v) || []) if (!tool && o.items.some(i => i.id === v)) once(v, () => { if (o.value !== v) { o.value = v; o.pick?.(v); } }); },
      note: () => t('eisen.liever', { name: this.V.who.name })
    }; return G;
  }

  // ---- are they met ----
  /** d: what the host keeps of this treatment ({ data, set }), or null to look at it as it stands now. */
  /** end: the treatment is over. worked: something was done in it; a promise like 'not thinner' is only kept by who did something. */
  look(k, d, end, worked) {
    const l = this.list(k); if (!l.length) return; const V = this.V, T = V.host?.T; let f = null; try {
      if (k === 'haar') f = FACTS.haar({ H: V.H }); else if (T && V.now === k) { const seen = FACTS[k]?.({ d: d?.data ?? V.host.shot().data, set: V.host.set, S: V.strands, mem: ((this.R.mem ||= {})[k] ||= {}), goal: (st, id) => { const s = T.steps.find(x => x.id === st), q = (typeof s?.tasks === 'function' ? s.tasks() : s?.tasks)?.find(x => x.id === id); return q ? +q.goal() || 0 : 0; } }), own = T.facts?.() ?? (T.meet ? { meet: n => +T.meet(n) || 0 } : undefined); f = FACTS[k] ? seen && { ...seen, ...own } : own; }
    } catch (e) { warn(k, e); } if (!f) return; this.facts = f; const ok = l.map(([c]) => { const [n, v] = parse(c), q = CHECKS[k][n]; return !!q.ok(f, v) && (!q.pas || (end && worked) || !!q.pas(f)); }), was = (this.R.ok ||= {})[k];
    (this.R.anders ||= {})[k] = l.map(([c]) => { const [n, v] = parse(c); return !!ANDERS[k]?.[n]?.(f, v); }); this.R.ok[k] = ok; if (was && !end) ok.forEach((v, i) => { if (v && !was[i]) { this.new = i; this.newT = performance.now(); try { V.audio?.play?.('ui_done', { intensity: 0.35 }); } catch { /* without a sound */ } } }); if (end) this.score();
  }
  /** Over everything that was done today. */
  score() {
    const lijst = Object.keys(this.R.ok || {}).flatMap(k => this.list(k).map(([c, s], i) => ({ k, c, tekst: s, ok: !!this.R.ok[k][i], anders: !!this.R.anders?.[k]?.[i] }))), n = lijst.length, a = lijst.filter(x => x.ok).length, h = !n || !a ? 0 : a === n ? 3 : a / n >= 0.6 ? 2 : 1, miss = lijst.find(x => !x.ok && x.anders), later = !miss && lijst.find(x => !x.ok && x.c.startsWith('masker')), niets = !a && !lijst.some(x => x.anders);
    return (this.R.slot = n ? { harten: h, lijst, zegt: niets ? t('eisen.tegoed.alles') : [this.T.harten?.[h] || raw('eisen.harten')[h], !a ? '' : miss ? this.said(miss, false) : later ? t('eisen.tegoed.masker') : ''].filter(Boolean).join(' ') } : null);
  }
  said(x, ok) { return one(raw(`eisen.${ok ? 'ja' : 'nee'}.${x.k}`)?.[parse(x.c)[0]]) || ''; }
  /** What she says of one treatment: what she is happiest with, or kindly what is not there yet. */
  react(k) { const l = (this.R.slot?.lijst || []).filter(x => x.k === k), good = l.filter(x => x.ok), bad = l.filter(x => !x.ok && x.anders), pick = good.length >= bad.length && good.length ? this.said(good[0], true) : bad.length ? this.said(bad[0], false) : ''; return pick || t(`said.${k}.fair`); }

  // ---- beside her, while there is work ----
  get kind() { return this.V.now; }
  marks() { const k = this.kind; return this.vrij || !k ? [] : this.list(k).flatMap(([c]) => { const [n, v] = parse(c); return CHECKS[k][n].merk?.(v) || []; }); }
  close() { this.card.hidden = true; this.shown = ''; }
  tick() {
    const V = this.V, k = this.kind, H = V.H, h = V.host; if (this.turn !== undefined && k === 'haar' && H?.active) { H.game.setFree(this.turn); this.turn = undefined; }
    const work = k === 'haar' ? H?.active && !H.game.paused && !H.ui.o : h?.T && h.mod?.id === k && !h.paused && !h.opening, open = k && [...document.querySelectorAll('.stepbtn')].some(b => b.getAttribute('aria-expanded') === 'true' && b.offsetWidth);
    if (this.vrij || !work || V.moving || this.pages.o || !V.seen || open || !this.list(k).length) { if (!this.card.hidden) this.close(); return; }
    // looked at when something was done: just after a stroke, and a few times more for what goes on by itself (a strip that comes off, lacquer that dries)
    const stroke = k === 'haar' ? H.game.stroke : h.stroke, now = performance.now(); if (stroke) this.busy = 4; else if (this.busy > 0 && now - this.last > (FACTS[k] || k === 'makeup' ? 1100 : 500)) { this.busy--; this.last = now; this.look(k); } else if (!this.R.ok?.[k]) this.look(k);
    this.card.classList.toggle('weg', !!h?.feel?.active); this.draw(k);
  }
  draw(k) {
    const l = this.list(k), ok = this.R.ok?.[k] || [], narrow = innerWidth < 1200, shut = this.prefs.wilDicht ?? narrow, fresh = this.new != null && performance.now() - this.newT < 2600 ? this.new : null, key = JSON.stringify([k, ok, shut, fresh]); if (this.shown === key && !this.card.hidden) return; this.shown = key; const n = ok.filter(Boolean).length, c = this.card, b = el('button', 'eiskop', TELEFOON && shut ? `<span>${HART}${n}/${l.length}</span>` : `<b>${esc(t('eisen.kop', { name: this.V.who.name }))}</b><span>${t('eisen.stand', { n, total: l.length })}</span>${icon(shut ? 'plus' : 'minus', 18)}`); if (TELEFOON && shut) b.setAttribute('aria-label', `${t('eisen.kop', { name: this.V.who.name })}, ${t('eisen.stand', { n, total: l.length })}`);
    b.type = 'button'; b.setAttribute('aria-expanded', !shut); b.onclick = () => { this.prefs.wilDicht = !shut; savePrefs(this.prefs); b.blur(); this.shown = ''; this.draw(k); };
    const rows = l.map(([, s], i) => [s, i]).filter(([, i]) => !shut || i === fresh).map(([s, i]) => `<li class="${ok[i] ? 'ja' : ''}${i === fresh ? ' nieuw' : ''}"><i>${ok[i] ? icon('check', 16) : ''}</i><span>${esc(s)}</span></li>`).join(''); c.replaceChildren(b, ...(rows ? [el('ul', '', rows)] : [])); c.classList.toggle('dicht', shut); c.hidden = false;
  }
}
