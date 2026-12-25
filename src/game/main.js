// The hair game by itself: choose a client (only when there is more than one), load every part with real progress, wait for a click (needed for sound), then run the loop.
// Everything that belongs to one appointment is made in open() and taken down again in close(), so that the next client starts with free memory. The game itself is put together in mount.js; the beauty salon (src/salon) does that too.
import * as THREE from 'three';
import { load, used } from './modules.js';
import { loadHair, mountHair, LEVEL } from './mount.js';
import { loadPrefs } from './prefs.js';
import { bookPage } from '../ui/book.js';
import { t, setGuest } from '../ui/text.js';
import { clients } from '../clients/index.js';
import { keep, kept, picture } from './save.js';

const $ = id => document.getElementById(id), prefs = loadPrefs(), cover = $('load');
const PART = { engine: .06, look: .5, scalp: .08, hair: .3, audio: .06 }; let got = {}, audio, session = null, list = []; const visits = {}, seen = {}, chairs = {};   // photos for the book, how often each client came in, and who was not finished yet
const bar = (k, v, text) => { got[k] = v; const sum = Object.entries(PART).reduce((a, [n, w]) => a + w * Math.min(1, got[n] || 0), 0); $('bar').style.width = Math.round(sum * 100) + '%'; if (text) $('loadtext').textContent = t('load.' + text); };
const breathe = () => new Promise(r => setTimeout(r, 16));

async function boot() {
  const was = keep.all(); list = await clients(); if (!list.length) throw new Error('no client could be read');
  const { chairs: sat, book } = await was, asked = new URLSearchParams(location.search).get('klant'); for (const c of list) if (sat[c.id]?.at && (!c.borrowed || asked)) chairs[c.id] = sat[c.id];
  await Promise.all(list.map(async c => { const b = book[c.id]; if (!b) return; seen[c.id] = b.sure || b.photo ? b.seen || 0 : 0; const p = await picture(b.photo); if (p) visits[c.id] = p; }));
  if (list.length < 2) return seat(list[0]); const p = await choose(); return seat(p.c, p.fresh);
}
// the book on the start screen: { c, fresh }, or null when the player goes back
const choose = back => new Promise(done => { const shut = p => { page.remove(); cover.classList.remove('choose'); done(p); }, page = bookPage({ list, visits, chairs, pick: (c, fresh) => shut({ c, fresh }), back: back && (() => shut(null)) }); cover.append(page); cover.classList.add('choose'); });
// she goes on where she was, or begins anew
async function seat(c, fresh) { const was = !fresh && chairs[c.id], old = was ? await keep.get(c.id) : null; return open(c, old, !!was && !old); }

// one appointment: from an empty chair to a running game
async function open(who, old, lost) {
  const level = old?.quality || LEVEL[prefs.quality]; got = {}; setGuest(who); const life = new AbortController(), signal = life.signal, canvas = $('scene');
  bar('engine', 1, 'look'); await breathe();
  const look = await load('look', m => m.createLook({ canvas, quality: LEVEL[prefs.quality], onProgress: (a, b) => bar('look', typeof a === 'number' ? (b ? a / b : a) : a?.progress ?? .5), clientUrls: [who.urls.client] })); bar('look', 1, 'scalp'); if (!look) { $('loadtext').textContent = t('app.noWebgl'); return; }
  const warn = (k, e) => console.warn('[spel]', k, e);
  // Her own model did not arrive: then she does not come today. Never another face with her name.
  const others = list.length > 1 && !who.borrowed; if (others && look.info?.client === false) return notToday(who, look);
  // the stand-in chair is taller than the real one (its back ends at .872 m) and would hide the ends of her hair
  try { if (look.stats?.().standins?.includes('salon')) look.scene.getObjectByName('chair')?.scale.setY(.855); } catch { /* only cosmetic */ }
  const set = await loadHair({ look, who, quality: level, strict: others, onProgress: (k, v) => bar(k, v, v < 1 ? undefined : { scalp: 'hair', hair: 'audio' }[k]) }); if (!set) return notToday(who, look); await breathe();
  if (audio === undefined) audio = await load('audio', m => m.createAudio()); bar('audio', 1, 'ready');

  const H = mountHair({ look, set, audio, prefs, who, visit: old?.visit ?? seen[who.id] ?? 0, root: $('ui'), canvas, book: { list, visits, chairs, open: (c, fresh) => change(c, fresh) },
    // a client who comes back has a new day, see visits in src/clients. Only a finished visit counts.
    onBegin() { delete chairs[who.id]; }, onFinish() { seen[who.id] = game.visit + 1; keep.note(who.id, { seen: seen[who.id] }); portrait(); } }), { game, ui, input, hair } = H;
  const size = () => { try { look.resize(); } catch (e) { game.warn('resize', e); } }; addEventListener('resize', size, { signal }); size(); game.view('consult', 0);

  let last = performance.now(), frames = 0, started = false; const ms = { game: 0, hair: 0, look: 0 }; const mark = (k, a) => { ms[k] += (performance.now() - a - ms[k]) * .05; };
  // On a slow machine the talk, the waiting and the tools keep real time; hair and picture take smaller steps (dt).
  const loop = now => { if (signal.aborted) return; requestAnimationFrame(loop); const real = Math.max(.001, (now - last) / 1000), dt = Math.min(.05, real); last = now; frames++; try { let a = performance.now(); H.frame(real); game.client.update(dt); mark('game', a); a = performance.now(); H.after(dt); mark('hair', a); a = performance.now(); const px = look.canvas ?? look.renderer?.domElement, pw = px?.width; game.safeLook('render', dt); if (px && px.width !== pw) game.safeLook('render', 0);   // a new resolution empties the picture: draw it again at once, no black flash
    mark('look', a); audio?.setListener?.(look.camera); } catch (e) { game.warn('loop', e); } };
  game.been = seen[who.id] ?? 0; H.prepare(); requestAnimationFrame(loop); window.__spel = { game, ui, input, hair, look, audio, used, ms, prefs, who, H, get frames() { return frames; }, THREE };

  // her photo afterwards goes into the appointment book, small
  const portrait = () => { try { const p = game.last || game.snapPhoto(); if (!p?.width) return; const c = document.createElement('canvas'); c.width = 168; c.height = 196; const w = p.width * .72, h = w * 196 / 168; c.getContext('2d').drawImage(p, (p.width - w) / 2, p.height * .06, w, h, 0, 0, 168, 196); visits[who.id] = c; keep.note(who.id, { photo: c }); } catch (e) { game.warn('portrait', e); } };
  session = {
    // somebody else comes in: this client stays in the chair until the player comes back to her
    async leave() { if (!started || !game.running) return; chairs[who.id] = { at: game.at, step: game.stepI, free: game.free, when: Date.now() }; await H.leave(); },
    close() {
    life.abort(); H.close(); const old = canvas, fresh = old.cloneNode(false); fresh.removeAttribute('style'); fresh.removeAttribute('width'); fresh.removeAttribute('height');
    // Shapes that the look module keeps for good (one triangle for all its filters) remember every renderer that drew them, and with it the whole old salon. Disposing of them breaks that link; the next renderer uploads them again.
    const shapes = () => { const seenIt = new Set(), walk = (o, d) => { if (!o || typeof o !== 'object' || seenIt.has(o) || d > 3) return; seenIt.add(o); if (o.isMesh) { o.geometry?.dispose(); return; } if (o.isObject3D || o.isTexture || o.isMaterial || ArrayBuffer.isView(o)) return; for (const k of Object.keys(o)) walk(o[k], d + 1); }; walk(look._?.pipe, 0); look.scene?.traverse?.(o => o.geometry?.dispose?.()); };
    for (const f of [shapes, () => set.dispose(), () => look.dispose?.(), () => look.renderer?.forceContextLoss?.(), () => { look.scene?.clear?.(); look.onDetail = null; }]) try { f(); } catch (e) { warn('close', e); } old.replaceWith(fresh); window.__spel = null;
  } };

  await breathe(); await breathe();
  cover.classList.add('ready'); const go = $('go'), more = $('more'), how = $('how'), step = old && game.who.steps.length ? t('steps.' + old.at) : '';
  const start = async again => { go.onclick = more.onclick = null; try { audio?.start?.(); } catch (e) { game.warn('audio.start', e); } H.volume(); cover.classList.add('out'); setTimeout(() => { if (cover.classList.contains('out')) cover.hidden = true; }, 1000); started = true; const ok = await H.open(again ? old : null); if (!ok || (lost && !again)) ui.nudge(t('app.keptBad')); };
  go.textContent = t(old ? 'app.resume' : 'app.start'); go.hidden = false; how.textContent = old ? t(old.free ? 'app.keptFree' : 'app.kept', { n: old.step + 1, step }) : t('ui.how'); how.hidden = false; go.focus(); go.onclick = () => start(!!old);
  // somebody else, or the same client from the start. With more clients the book opens and nobody loses her place; with one the player is asked first.
  const several = list.length > 1; more.hidden = !old && !several; more.textContent = t(several ? 'app.other' : 'app.fresh'); delete more.dataset.sure;
  more.onclick = async () => {
    if (!several) { if (more.dataset.sure) start(false); else { more.dataset.sure = 1; more.textContent = t('ui.restartSure'); } return; }
    const p = await choose(true); if (!p) return go.focus(); if (p.c === who) start(!!old && !p.fresh); else change(p.c, p.fresh);
  };
  // keep it when the page goes away; where nothing can be kept, ask first
  const leave = () => { if (started && (game.dirty || game.stroke || keep.owes || game.handsMoved)) game.store(true); };   // also when the last save is still being written
  document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); }, { signal }); addEventListener('pagehide', leave, { signal });
  addEventListener('beforeunload', e => { leave(); if (kept.works === false && ((started && game.running) || Object.keys(keep.held).length)) { e.preventDefault(); e.returnValue = ''; } }, { signal });
}

// a client whose files could not be fetched leaves the book, the others are still there
async function notToday(who, look) {
  list = list.filter(c => c !== who); try { look.dispose?.(); look.renderer?.forceContextLoss?.(); } catch (e) { console.warn('[spel] close', e); } const old = $('scene'), fresh = old.cloneNode(false); for (const a of ['style', 'width', 'height']) fresh.removeAttribute(a); old.replaceWith(fresh);
  setGuest(who); $('loadtext').textContent = t('load.away'); await new Promise(r => setTimeout(r, 2600)); return seat(list.find(c => c.id === 'fenna') || list[0]);
}

// the next client: first empty the salon, then load only her files
async function change(who, fresh) {
  const gone = session?.leave?.();
  $('go').hidden = $('more').hidden = $('how').hidden = true; cover.hidden = false; cover.classList.remove('ready'); got = {}; bar('engine', 0); setGuest(who); $('loadtext').textContent = t('load.scalp'); void cover.offsetWidth; cover.classList.remove('out'); await new Promise(r => setTimeout(r, prefs.calm ? 60 : 700));
  await gone; session?.close(); session = null; await breathe(); await breathe(); await seat(who, fresh).catch(fail);
}
const fail = e => { console.error(e); $('loadtext').textContent = t('app.noWebgl'); };
boot().catch(fail);
