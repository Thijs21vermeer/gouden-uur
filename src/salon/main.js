// The start of the salon: two doors, then a visit, then back again. See BEAUTY.md, section 1.
//   ?klant=, as in src/clients/index.js     ?behandeling=huid,proef or alle: also treatments that are not in ready.js     ?stil: without sound
import { loadPrefs } from '../game/prefs.js';
import { clients } from '../clients/index.js';
import { open as openKinds, comesFor, week, KINDS } from './agenda.js';
import { Pages } from './pages.js';
import { Visit } from './visit.js';
import { Eisen } from './eisen.js';
import { shelf, works } from './store.js';
import { keep } from '../game/save.js';
import { t } from './text.js';
import { EigenZaak } from './eigenzaak.js';
import { AANRAAK } from '../tel/telefoon.js';
import { ahead, forget } from '../look/pictures.js';
import { draad } from './draad.js';

const $ = id => document.getElementById(id), q = new URLSearchParams(location.search), prefs = loadPrefs(), layer = document.createElement('div'); let list = [], kinds = [], visits = {}, shots = {}, seen = {}, looks = [], visit = null, audio = null, canvas = $('scene'); const root = $('ui'), hairRoot = document.createElement('div'); root.after(hairRoot, layer); let sound = null;
/** While the player is still reading `shall we begin?` her files come in. On a phone only hers: the salon itself is a lot to keep for somebody who may say no. */
const SALON = ['salon.glb', 'tools.glb', 'beauty/stations.glb'].map(f => new URL('../../assets/' + f, import.meta.url).href);
const pages = new Pages($('load'), layer, n => audio?.play?.(n, { intensity: 0.5 }));
{ const sure = pages.sure.bind(pages); pages.sure = async o => { ahead(...(AANRAAK ? [] : SALON), o.c?.urls?.client); const yes = await sure(o); if (!yes) forget(); return yes; }; } 

async function boot() {
  pages.coming(t('start.sub'), 0.02); sound = q.has('stil') ? null : import('../audio/audio.js').then(m => { audio = m.createAudio(); }).catch(e => console.warn('[salon] no sound', e)); [list, kinds] = await Promise.all([clients(), openKinds()]); if (!list.length || !kinds.length) return pages.coming(t('start.none'));
  const kept = await shelf.visits(list.map(c => c.id)); visits = kept.visits; for (const c of list) { const b = kept.book[c.id]; if (b) { seen[c.id] = b.photo ? b.seen || 0 : 0; if (b.photo) shots[c.id] = b.photo; } } looks = await shelf.looks(); window.__salon = { get visit() { return visit; }, pages, shelf, prefs, get audio() { return audio; }, list, kinds, KINDS, start, sit };
  // the sound may only begin at a touch; the first one on this page is always one of the doors
  const wake = () => { if (!audio) return; try { audio.start?.(); volume(); } catch (e) { console.warn('[salon] sound', e); } removeEventListener('pointerdown', wake, true); removeEventListener('keydown', wake, true); }; addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true); if (draad.gevallen && (await verder(draad.gevallen))) return; start();
  let id = null; try { id = sessionStorage.getItem(BACK); sessionStorage.removeItem(BACK); } catch { /* no storage */ } const c = id && visits[id] && list.find(c => c.id === id); if (c) { day(); pages.notice(t('lost.back', { name: c.name })); }
}
/** The phone closed the page in the middle of something: on with that. Falls it at the same thing again and again, then not to that thing any more. */
async function verder(f) {
  const c = list.find(c => c.id === f.id); if (f.keer > 3) { start(); pages.notice(t('lost.krap')); return true; }
  if (f.eigen && ZAAK) { await zaak(c && f.keer < 3 ? { who: c, kind: f.kind } : null); if (f.keer > 2) pages.notice(t('lost.krap')); return true; }
  if (c && (f.loose || visits[c.id])) { sit(c, { loose: visits[c.id] ? null : f.loose }); return true; } return false;
}
const volume = () => { for (const g of ['tools', 'client', 'room', 'ui']) audio?.setVolume?.(g, prefs.sound); audio?.setVolume?.('music', prefs.music); audio?.music?.(prefs.music > 0); };
const comes = c => (visits[c.id]?.wants || comesFor(c, kinds)).filter(k => kinds.includes(k));

function start() { draad.los(); pages.start({ looks: looks.length, day, one, book: () => pages.looks({ list: looks, back: start }), zaak: ZAAK ? zaak : null }); }
/** Your own salon: walking and the career. While it is open every visit comes back to it. */
const ZAAK = !q.has('zonderzaak'); let eigen = null, opening = false; 
async function refresh() { visits = {}; shots = {}; seen = {}; const kept = await shelf.visits(list.map(c => c.id)); visits = kept.visits; for (const c of list) { const b = kept.book[c.id]; if (b) { seen[c.id] = b.photo ? b.seen || 0 : 0; if (b.photo) shots[c.id] = b.photo; } } looks = await shelf.looks(); }
/** naar: { who, kind } straight to that treatment, without walking through the salon first. */
async function zaak(naar) {
  if (opening || eigen) return; opening = true; naar = naar?.who ? naar : null; draad.zet({ eigen: true, id: naar?.who.id, kind: naar?.kind, fase: 'laden' }); await sound; const E = eigen = new EigenZaak({ list, kinds, prefs, audio, pages, layer, door: { canvas: c => (c ? (canvas = c) : canvas), get shots() { return shots; }, get visits() { return visits; }, sit, refresh, volume, home: () => { eigen = null; start(); } } }); window.__salon.eigen = E; let ok = false;
  try { ok = await E.open(naar); } catch (e) { console.error(e); } opening = false; if (!ok) { eigen = null; await keep.room(''); await refresh(); start(); pages.notice(t('come.failed')); }
}
function day() { pages.day({ ...week(list, { seen, visits }), visits, shots, comes, calm: prefs.calm, back: start, pick: (c, fresh) => sit(c, { fresh }) }); }
let last = null;   // with whom the player worked last
function one() { pages.one({ kinds, list, visits, shots, back: start, first: last || list[0], pick: (c, kind, fresh) => sit(c, { loose: kind, fresh }) }); }

const oneOf = v => (Array.isArray(v) ? v[Math.floor(Math.random() * v.length)] : v);   // she says one of the things she can say
let coming = false, next = null;
async function sit(who, { loose = null, fresh = false, fell = false, zaak: job = null } = {}) {
  if (coming) { if (visit?.cancelled) { next = [who, { loose, fresh }]; pages.coming(t('come.in', { name: who.name }), 0.01); } return; } coming = true; if (visit) { canvas = visit.close(); visit = null; } /* never two in the chair: they would paint on each other's skin */ const rec = fresh ? null : visits[who.id]; let text = fell ? t('lost.on') : t(rec ? 'come.on' : 'come.in', { name: who.name }), part = 0; pages.coming(text, 0.01); try { audio?.play?.('door_bell', { intensity: 0.5 }); } catch { /* without a bell */ }
  draad.zet({ eigen: !!eigen, id: who.id, kind: job?.first || loose || rec?.now || null, loose, fase: 'laden' });
  if (rec) { rec.wants = rec.wants.filter(k => kinds.includes(k)); if (!kinds.includes(rec.now)) rec.now = null; }
  if (eigen && !job) job = { kinds: comesFor(who, kinds), first: null }; visit = new Visit({ who, prefs, audio, hairRoot, pages, kinds, comes: job?.kinds || comesFor(who, kinds), canvas, root, rec, loose, seen: seen[who.id] || 0, onProgress: v => { if (v !== part) V.moved = performance.now(); part = v; if (visit === V && !V.cancelled && !V.lost && !V.seen) pages.coming(text, v); }, end: leave }); const V = visit; try { new Eisen(V, { pages, prefs }); } catch (e) { console.warn('[salon] no demands', e); } V.onBye = () => pages.coming(t('start.sub'), 1); V.onLost = () => { if (!coming) again(V, loose); }; if (fell) guard(V);
  // she is on the page at once, and the talk can begin while the salon is made ready behind it
  const talk = !loose && !V.rec.met && !V.rec.now; pages.hello(who, rec ? oneOf(who.text?.nl?.talk?.sits) || t('come.again') : loose ? t('wish.' + loose) : V.greeting(), shots[who.id], loose ? t('come.with', { kind: t(`kind.${loose}.name`), name: who.name }) : who.name);
  V.onBegin = k => { text = t('come.for', { kind: t(`kind.${k}.name`) }); pages.coming(text, part); }; V.onCancel = () => { pages.coming(t('start.sub')); if (!eigen) start(); }; if (job) { V.rec.met = true; if (job.first && !V.rec.now && !V.rec.done[job.first]) V.begun = job.first; } else if (talk) V.meet();
  await new Promise(r => setTimeout(r, 60)); if (fresh) { await shelf.clear(who.id); delete visits[who.id]; } await sound; V.audio = audio; let ok = false; try { ok = await Promise.race([V.open(), V.gone]); } catch (e) { if (!V.cancelled && !V.lost) console.error(e); } if (V.lost && !V.cancelled) return again(V, loose);
  if (!ok || V.cancelled) { const bad = !V.look && !V.cancelled, gone = V.cancelled; pages.clear(); canvas = V.close(); visit = null; if (gone && !rec) await shelf.clear(who.id); coming = false; if (next) { const n = next; next = null; return sit(...n); } if (eigen) return eigen.terug(who, 'cancel'); if (gone) return; if (bad) return pages.coming(t('come.failed')); (loose ? one : day)(); return pages.notice(t('come.away', { name: who.name })); }
  visits[who.id] = V.rec; last = who;
  // chosen already while we were loading: then she lies ready when the page opens. Hair begins with a question, so there she sits.
  const k = V.begun; if (k && k !== 'haar') { V.host.quick = true; try { await Promise.race([V.enter(k).then(() => V.look.settled()), V.gone]); } finally { V.host.quick = false; } if (V.lost) return again(V, k); }
  V.seen = true; pages.uncover(); coming = false; draad.zet({ eigen: !!eigen, id: who.id, kind: V.now || job?.first || loose || null, loose, fase: 'bezig' }); if (V.now) return; const go = V.first || V.begun; if (go) V.go(go); else if (V.rec.met) V.choose(); else V.meet();
}
/**
 * The picture fell away. She is taken up again from the last save, in the same visit and at the same step, the way every visit is opened. When that falls away as well, twice, this page may be in the way
 * itself: then it is loaded again, once, and the book lies open at her. After that nothing more is tried by itself.
 */
const FELL = 'goudenuur.viel', BACK = 'goudenuur.terug'; let falls = 0, fellAt = 0;
/** After a loss a picture or a shader may never arrive, and then nothing fails either. Not here within 45 s and nothing moving for 20 s: then straight to loading the page again. A phone gets longer, it is slower at making everything ready. */
const LATE = AANRAAK ? 120000 : 45000, STILL = AANRAAK ? 60000 : 20000;
function guard(v) {
  const t0 = v.moved = performance.now(), id = setInterval(() => {
    if (visit !== v || v.seen || v.cancelled || v.lost) return clearInterval(id); const now = performance.now(); if (now - t0 < LATE || now - v.moved < STILL) return; clearInterval(id);
    console.warn('[salon] she does not come back', { at: v.got }); v.lost = true; falls = 2; fellAt = Date.now(); v.fall('stuck');
  }, 2000);
}
async function again(v, loose) {
  const who = v.who, now = Date.now(), soon = p => Promise.race([p, new Promise(r => setTimeout(r, 5000))]); coming = true; falls = now - fellAt < 180000 ? falls + 1 : 1; fellAt = now; audio?.stopAll?.(); pages.coming(t('lost.on'), 0); pages.hello(who, t('come.again')[0], shots[who.id]); canvas = v.close(); visit = null; next = null;
  await new Promise(r => setTimeout(r, 1400)); const all = await soon(shelf.visits([who.id])), kept = all ? all.visits[who.id] : visits[who.id]; if (kept) visits[who.id] = kept; else delete visits[who.id]; coming = false; if (falls <= 2) return sit(who, { loose: kept ? null : loose, fell: true });
  let last = Infinity; try { last = +sessionStorage.getItem(FELL) || 0; } catch { /* no storage: then not */ } if (works() && now - last > 600000) try { sessionStorage.setItem(FELL, now); if (kept) sessionStorage.setItem(BACK, who.id); return location.reload(); } catch { /* then as below */ }
  falls = 0; if (eigen) return eigen.terug(who, 'cancel'); day(); pages.notice(t('lost.stop', { name: who.name }));
}
async function leave(why, v) {
  const id = v.who.id; if (why === 'done') { delete visits[id]; seen[id] = (seen[id] || 0) + 1; shelf.note(id, { seen: seen[id] });   // a visit counts when it is finished: begun again, she is still here for the first time
    if (v.shot?.width) { const c = document.createElement('canvas'), p = v.shot, h = p.height * 0.63, w = h * 168 / 196; c.width = 168; c.height = 196; c.getContext('2d').drawImage(p, (p.width - w) / 2, p.height * 0.06, w, h, 0, 0, 168, 196); shots[id] = c; shelf.note(id, { photo: c }); } looks = shelf.fresh(looks); } else { visits[id] = v.rec; pages.coming(t('start.sub'), 1); }
  await new Promise(r => setTimeout(r, prefs.calm ? 60 : 900)); if (v.closed) return;   /* somebody else sits here already */ const kept = v.rec; if (eigen) await eigen.knipte(v); canvas = v.close(); visit = null; if (eigen) return eigen.terug(v.who, why, kept); if (v.nogEens) return sit(v.who, { loose: v.nogEens.loose, fresh: true }); start();
}
addEventListener('beforeunload', e => { visit?.save(); if (!works() && (visit || Object.keys(visits).length)) { e.preventDefault(); e.returnValue = ''; } });
boot().catch(e => { console.error(e); pages.coming(t('come.failed')); });
