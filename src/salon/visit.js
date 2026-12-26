// One visit: she comes in, goes from station to station, and sees herself in the mirror at the end. Holds the salon, her hair, the host of the treatments and the loop.
import { faceOf } from '../strands/face.js';
import * as THREE from 'three';
import { createLook } from '../look/look.js';
import { strandsOf } from '../strands/index.js';
import { addStations } from '../look/stations.js';
import haar from '../treatments/haar/index.js';
import { Host, wrapOf } from './host.js';
import { bring, sorted, PHOTO, KINDS } from './agenda.js';
import { shelf, jpeg, works } from './store.js';
import { t, raw } from './text.js';
import { remember, letGo } from './letgo.js';
import { updateVeil } from '../look/veil.js';

const SHOT = { width: 1400, height: 1000 }, LEVEL = haar.LEVEL, wait = s => new Promise(r => setTimeout(r, s * 1000)), breathe = () => wait(0.012), PART = { look: 0.45, hair: 0.25, places: 0.12, treatment: 0.18 };
const warn = (k, e) => console.warn('[salon]', k, e);

export class Visit {
  /** rec: what was kept of this visit, or null.  end(why): 'away' (she stays in the chair) or 'done'. */
  constructor({ who, prefs, audio, pages, kinds, comes, canvas, root, hairRoot, rec, loose, seen = 0, onProgress, end }) {
    Object.assign(this, { who, prefs, audio, pages, kinds, canvas, root, hairRoot, loose, onProgress, end }); this.life = new AbortController(); this.errors = 0; this.old = !!rec; this.gone = new Promise(ok => { this.fall = ok; });
    this.rec = rec && !rec.old ? rec : { form: 1, id: who.id, wants: rec?.wants || (loose ? [loose] : comes), done: {}, now: rec?.now || null, seed: Date.now().toString(36), pairs: {}, before: null, met: !!rec?.old, seen }; if (loose && !this.rec.wants.includes(loose)) this.rec.wants = sorted([...this.rec.wants, loose]);
  }
  bar(k, v) { (this.got ||= {})[k] = v; this.onProgress?.(Object.entries(PART).reduce((a, [n, w]) => a + w * Math.min(1, this.got[n] || 0), 0)); }

  /**
   * The graphics card can take the picture away: too little memory, another program, a Mac that went to sleep. three.js then goes on without drawing, and everything that is read back is empty.
   * So from that moment nothing of this visit is kept any more, and main.js takes her up again from the last save.
   */
  watch() {
    shelf.blind = () => this.blind; this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (this.lost) return; warn('the picture is gone', { now: this.now, step: this.host?.step?.id }); this.lost = true; this.fall('lost'); this.onLost?.(); }, { signal: this.life.signal });
  }
  get blind() { return !!this.lost || !!this.closed || !!this.look?.renderer.getContext().isContextLost(); }

  // ---- in ----
  /** Everything behind the cover. False when her own files are not there: then she does not come today. Never another face with her name. */
  async open() {
    const { who, prefs, canvas } = this, R = this.rec, signal = this.life.signal, first = this.loose || R.now; this.watch(); remember(); for (const k of new Set([...this.kinds, ...R.wants, first])) if (k && !KINDS[k]?.own) this.mod(k); await breathe();   // the treatments themselves come in meanwhile
    const look = this.look = await createLook({ canvas, quality: LEVEL[prefs.quality], toolsLater: true, picturesLater: true, clientUrls: [who.urls.client], beard: who.beard, onProgress: v => this.bar('look', v) }); if (!who.borrowed && look.info?.client === false) return false; if (who.aard) look.client.aard?.(who.aard); try { this.strands = await strandsOf(look); } catch (e) { warn('no single hairs, the old strips stay', e); } addStations(look, { wrap: wrapOf(who) }); try { void look.client.skin; } catch (e) { warn('skin', e); } look.furniture().catch(e => warn('furniture', e));   /* first everything that changes the shader of her skin: then it is made once, while her hair is being made */ this.bar('look', 1); await breathe(); if (signal.aborted) { if (this.lost) try { look.dispose(); } catch { /* it was half made */ } return false; }
    if (!(await this.hairIn())) return false; this.bar('hair', 1); if (signal.aborted) return false; look.compile();   // the shaders of her hair are made while she is given her spots and brows
    this.host = new Host({ look, audio: this.audio, who, prefs, root: this.root, canvas, onProgress: v => { this.bar('treatment', v); if (this.seen) this.pages.busy(this.loadText, 0.3 + v * 0.7); }, onSave: (id, d) => this.keep(id, d), onDone: (id, sum) => this.finished(id, sum), onLeave: () => this.choose(), onWrap: () => this.rondAf(), onFris: this.pages.eigen ? null : () => this.fris() });
    await this.arrives(); await look.arrived(); if (R.before) this.settle(24); else await this.firstPictures(); this.bar('places', 0.2); await breathe(); if (signal.aborted) return false;
    // what was done before is put back on her, without anybody seeing it
    await this.past(first); if (signal.aborted) return false;
    if (first === 'haar') await this.hairTools(true); const go = [...new Set([...R.wants, first].filter(Boolean))], mods = await Promise.all(go.filter(k => k !== 'haar').map(k => this.mod(k))); await look.warm([...new Set(mods.map(m => m?.station).filter(s => s && s !== 'kapstoel'))]); this.bar('places', 1); if (signal.aborted) return false; this.host.quick = true;
    this.first = first === 'haar' && !this.H.opened ? first : null;   // hair begins with a question, and that has to wait until she can be seen
    if (first && !this.first && (await this.enter(first))) { /* the work can begin at once */ } else { this.host.close(); await look.station('kapstoel', 0); look.setCameraStop('consult', 0); } this.host.quick = false; if (signal.aborted) return false; this.bar('treatment', 1);
    this.start(); await breathe(); await look.settled(); this.keep(); return true;
  }
  /** Her hair, for the whole visit; and the hair game round it, which sleeps until it is its turn. False when her own scalp did not arrive. */
  async hairIn() {
    const { who, prefs, look, rec: R } = this, saved = this.old ? await shelf.hair(who.id) : null, set = this.set = await haar.load({ look, who, strict: !who.borrowed, quality: saved?.quality || LEVEL[prefs.quality], onProgress: (k, v) => k === 'hair' && this.bar('hair', v) }); if (!set) return false;
    const H = this.H = haar.mount({ look, set, audio: this.audio, prefs, who, visit: saved?.visit ?? R.seen ?? 0, root: this.hairRoot, canvas: this.canvas, salon: true, onDone: s => this.finished('haar', s), onLeave: () => this.choose(), onWrap: () => this.rondAf(), onFris: this.pages.eigen ? null : () => this.fris() }); look.attachHair(set.raw); this.saved = saved;
    // a save of an older version has no first picture: then that is made of her hair as she walked in, before her own comes back on her head
    if (saved && !R.before) try { await H.prepare(); await this.firstPictures(); } catch (e) { warn('first picture', e); } if (!(await H.prepare(saved)) && saved) { this.saved = null; delete R.done.haar; } return true;
  }
  /** Her pictures before anything is done: from the front, and her hair from behind. */
  async firstPictures() { const { look, rec: R } = this; await look.arrived(); await look.furniture(); this.settle(24, true); R.before = await jpeg(this.portrait()); R.pairs.haar ||= [await jpeg(this.portrait('back')), null]; look.still(0, 1); look.setLight(null); }
  /** Let her hair come to rest. photo: exactly as she will sit for the picture at the end, with the same face and in the same light. */
  settle(n, photo) { const { look } = this; look.setCameraStop('consult', 0); look.client.lookAt(this.lens()); if (photo) { look.setLight('reveal', 0); look.client.setMood?.('happy', 0.45); look.still(1); for (let i = 0; i < 80; i++) look.client.update(1 / 40); } for (let i = 0; i < n; i++) { look.client.update(1 / 60); this.H.after(1 / 60); if (i > n - 4) look.render(1 / 60); } }
  mod(k) { return ((this.mods ||= {})[k] ||= bring(k).catch(e => { warn('treatment ' + k, e); return null; })); }

  // ---- the loop ----
  start() {
    const { look, host, life } = this; let last = performance.now(); this.running = true; this.frames = 0; addEventListener('resize', () => look.resize(), { signal: life.signal }); look.resize();
    // a click while she is on her way to another place: be there at once
    this.canvas.addEventListener('pointerdown', () => look.stationMoving && look.hurry(), { signal: life.signal }); const loop = now => {
      if (life.signal.aborted || this.lost) return; requestAnimationFrame(loop); const real = Math.max(0.001, (now - last) / 1000), dt = Math.min(0.05, real), n = Math.ceil(Math.min(0.25, real) / 0.05 - 1e-6); last = now; this.frames++;
      try { host.frame(real); this.H.frame(real); for (let i = 0; i < n; i++) look.client.update(Math.min(0.25, real) / n); this.H.after(dt); look.render(Math.min(0.1, real)); this.audio?.setListener?.(look.camera); } catch (e) { if (!this.errors++) warn('loop', e); }
    }; requestAnimationFrame(loop); const s = this.life.signal, leave = () => this.save(); document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); }, { signal: s }); addEventListener('pagehide', leave, { signal: s });
  }

  // ---- keeping ----
  /** The visit itself, and with `id` the state of one treatment. */
  keep(id, d) { const R = this.rec; R.when = Date.now(); if (id === 'huid' && d?.data?.plek) this.plekNu = d.data.plek.map(p => [p[0], p[2], p[3]]); if (id === 'nagels' && d?.data?.S) this.lakNu = { S: d.data.S.map(s => ({ f: s.f, coat: s.coat, colour: s.colour })) }; if (id && d) { R.step = d.step; d.when = R.when; if (!KINDS[id]?.skin && !this.blind) d.skin = this.painted(); shelf.put(this.who.id, id, d); } shelf.put(this.who.id, 'bezoek', R); }
  /**
   * Her single hairs and everything on her skin belong to her, and not to one treatment: every treatment keeps them as they were when IT stopped. So what is on her when a
   * treatment closes is kept apart, and that goes over the older memory of a treatment that is opened again: brows stay in shape when the lashes were done after them, or before.
   */
  /** What is painted on her skin while a treatment is still open, for the treatment keeps only its own part of it: the stain of the dye under her brows. Not what is gone in a minute anyway, nor what undo is just taking away. */
  painted() { const s = this.look.client.skin; try { const d = s?.snapshot?.(); if (!d?.layers) return null; for (const k of ['wet', 'press', 'foam', 'steam']) delete d.layers[k]; for (const [k, f] of s.fades || []) if (f.s < 5) delete d.layers[k]; return Object.keys(d.layers).length ? d : null; } catch (e) { warn('skin', e); return null; } }
  /** Put back, and a red spot still goes away by itself. */
  paint(d) { const s = this.look.client.skin; if (!d || !s?.restore) return; s.restore(d); for (const [k, sec] of [['red', 40], ['wet', 60], ['tint', 1500]]) if (d.layers?.[k]) s.fade?.(k, sec); }
  /** The pictures of the hair tools are on the graphics card while her hair is being done, and not longer: 185 MB. */
  hairTools(on) { const P = this.look.pictures; return on ? P?.wake(P.hairTools) : P?.sleep(P.hairTools); }
  shut() { const { host, look } = this; if (!host.T) return host.close(); if (host.dirty) host.save(); host.close(); try { this.mine = { when: Date.now(), hair: this.strands?.snapshot?.() ?? null, skin: look.client.skin?.snapshot?.() ?? null }; shelf.put(this.who.id, 'zelf', this.mine); } catch (e) { warn('hers', e); } }
  wear() { const m = this.mine; if (m) try { if (m.hair) this.strands?.restore?.(m.hair); this.paint(m.skin); } catch (e) { warn('hers', e); } }
  save() { if (!this.host || this.blind) return; if (this.host.T) this.host.save(); this.H.save(true); this.keep(); }

  // ---- treatments ----
  get loadText() { return this.now ? t('loading', { name: t(`kind.${this.now}.name`) }) : ''; }
  /**
   * Everything that can be done to her is there to see when she comes in, and in the first picture: spots, brows that grow every way. Also what she does not come for today, for the player
   * may choose that later, and it must not appear on her at that moment. A treatment that has something like that exports `comes` or `back`, and gets no data here.
   */
  async arrives() { const { who, rec: R } = this; for (const k of new Set([...this.kinds, ...R.wants])) if (!KINDS[k].own && !KINDS[k].apart) { const mod = await this.mod(k); if ((mod?.comes || mod?.back) && !(await shelf.part(who.id, k))) await this.host.putBack(mod, { data: null }, R.seed); } }
  /**
   * What was done before, also halfway, without a treatment being opened for it. `mine` holds her hairs and her skin as they were when the last treatment closed. So what is older than that only has to come back
   * when it is something else (spots: `back`), and what is newer, a treatment that was still open when the page closed, goes over it.
   */
  async past(first) {
    const { who, rec: R } = this, l = [], m = this.mine = await shelf.part(who.id, 'zelf'); for (const k of new Set([...this.kinds, ...Object.keys(R.done), ...(R.now ? [R.now] : [])])) if (k !== first && !KINDS[k].own && !KINDS[k].apart) { const s = await shelf.part(who.id, k); if (s) l.push([k, s, m && (s.when || 0) <= m.when]); }
    l.sort((a, b) => (a[1].when || 0) - (b[1].when || 0)); const put = async old => { for (const [k, s, o] of l) if (o === old) { const mod = await this.mod(k); if (mod && (!o || mod.back)) await this.host.putBack(mod, s, R.seed); if (!o) this.paint(s.skin); } }; for (const x of l) x[2] = !!x[2]; await put(true); this.wear(); await put(false);
  }
  /** To a treatment. False when it could not be opened. */
  async enter(k) {
    const mod = await this.mod(k), R = this.rec; if (!mod) return false; this.now = R.now = k; if (!R.wants.includes(k)) R.wants = sorted([...R.wants, k]); if (mod.own) { this.shut(); const tools = this.hairTools(true); await this.look.station('kapstoel', this.host.quick ? 0 : 2); await tools; this.pages.busy(null); if (this.H.opened) await this.H.back(); else { const wish = await this.wish(); if (wish === null) { this.now = R.now = null; return false; } await this.H.open(null, { wish }); } this.keep(); return true; } this.hairTools(false); const state = await shelf.part(this.who.id, k); this.pages.busy(null);
    const ok = await this.host.open(mod, { state, seed: R.seed, step: 0, hers: () => (this.mine?.when > (state.when || 0) ? this.wear() : this.paint(state.skin)), ready: async () => { if (!R.pairs[k]) R.pairs[k] = [await jpeg(this.closeUp(mod, k)), null]; } }); this.pages.busy(null); if (!ok) { this.now = R.now = null; return false; } this.keep(); return true;
  }
  /** What shall we do with her hair? She asks, the player says. */
  async wish() {
    const { look, who, pages } = this, list = haar.wishes(who, this.rec.seen); if (!list.length) return undefined; look.setCameraStop('consult', 1); look.client.lookAt('player'); pages.say(who, haar.ask(who), look.client);
    return new Promise(done => pages.wish(list, w => { pages.say(who, w?.says, look.client); setTimeout(() => pages.say(who, null), 4500); done(w ? w.id : null); }));
  }
  async go(k) { if (this.moving) return; this.moving = true; this.pages.clear(); try { if (this.now === k && this.host.T) { this.host.paused = false; this.look.view(null, 0.8); } else { this.shut(); this.host.paused = false; if (!(await this.enter(k))) this.choose(); } } finally { this.moving = false; } }
  /** The picture after is of her as she leaves the place: with the work put away, so without wax that was left or pads under her eyes. Only her hand goes away with the table, so that picture comes first. */
  async finished(k, sum) {
    const R = this.rec, mod = await this.mod(k); if (mod.own) this.H.away(); R.done[k] = (sum || []).map(s => ({ key: s.key, good: +s.good || 0, text: s.text, did: s.did, left: s.left })); const pic = async () => { if (R.pairs[k] && !mod.own) R.pairs[k][1] = await jpeg(this.closeUp(mod, k)); }; if (KINDS[k].apart) await pic(); this.now = R.now = null; if (!mod.own) this.schoon(); this.shut(); if (!KINDS[k].apart) await pic(); this.keep(); this.audio?.play?.('ui_done', { intensity: 0.6 }); this.pages.say(this.who, this.says(k), this.look.client); this.look.client.setMood?.(this.look.stationName === 'bed' ? 'relaxed' : 'happy', 0.7);
    const rond = this.rond; this.rond = false; if (rond || (this.loose === k && R.wants.every(w => R.done[w]))) { await wait(this.prefs.calm ? 0.3 : 1.2); return this.mirror(); } this.choose();
  }
  /** The player stops with her, at any step: nobody has to walk through all of them. What was done stays as it is, and only that is looked at in the mirror and on the bill. */
  async rondAf() {
    const { who, pages, rec: R, now: k } = this; if (!k || this.moving || this.asking) return; const own = KINDS[k].own, G = own ? this.H.game : this.host; this.asking = true; G.endStroke(true); G.quiet(); G.paused = true;
    const v = await pages.rond({ kind: k, c: who, left: own ? this.H.left : G.left, rest: R.wants.filter(w => w !== k && !R.done[w]) }); this.asking = false; if (this.life.signal.aborted || this.now !== k) return; G.paused = false; if (v) await this.af(v === 'alles');
  }
  /** Close the treatment that is open, the way it closes after its last step. all: and then straight to the mirror. */
  async af(all) { const k = this.now; this.rond = all; if (KINDS[k].own) { await this.H.back(); this.H.wrap(); } else { this.host.paused = false; this.host.finish(); } }
  /** Finished halfway: what was only on her skin for the work is wiped off, before the picture and before it is kept. Not the colour, the redness or the glow: those are hers now. */
  schoon() { const s = this.look.client.skin; for (const l of ['foam', 'mask', 'dry', 'press']) try { s?.clear?.(l); } catch (e) { warn('clean', e); } }
  /** What she says of it: a whole sentence. The short lines of the treatment itself are for the card. */
  says(k) { const own = k === 'haar' && this.H.mirror()?.lines?.[0]; if (own) return own; const g = (this.rec.done[k] || []).map(s => s.good), m = g.length ? g.reduce((a, b) => a + b, 0) / g.length : 0.6; return t(`said.${k}.${m > 0.75 ? 'good' : m > 0.4 ? 'fair' : 'poor'}`); }
  /** What was done, always kind: 'Strak geharst en bruin geverfd'. A treatment may say it itself (did); else its own good news; else that she was looked after. What could still be better is never a verdict, only an offer (more). */
  best(k) { const l = this.rec.done[k] || [], did = l.map(s => s.did).filter(Boolean), good = l.filter(s => s.text && s.good > 0.85).map(s => s.text), a = (did.length ? did : good).slice(0, 2); if (!a.length) return t('did.' + k); const line = a.map((s, i) => (i ? s[0].toLowerCase() + s.slice(1) : s)).join(a.some(s => s.includes(t('and'))) ? ', ' : t('and')); return line[0].toUpperCase() + line.slice(1); }
  get more() { return [...new Set(Object.values(this.rec.done).flat().filter(s => s.good < 0.85 && s.left).map(s => s.left))].slice(0, 2).join(t('and')); }

  // ---- the talk and the plan ----
  /** What she comes for, in her own words. The same words all through this visit. */
  greeting() {
    const { who, rec: R } = this, own = who.text?.nl?.intake || {}, one = v => (Array.isArray(v) ? v[Math.floor(Math.random() * v.length)] : v), first = R.wants[0], more = R.wants.slice(1).map(k => t('ask.' + k));
    return this.hello ||= [R.seen ? t('helloAgain') : one(own.hello) || who.text?.nl?.talk?.hello || t('hello', { name: who.name }), one(own[first]) || t('wish.' + first), more.length ? t('also', { list: more.join(t('and')) }) : ''].filter(Boolean).join(' ');
  }
  /** She tells it, and the player may add or leave out: on the page while the salon is being made ready, and again when she sits there. */
  meet() { const { look, who, pages } = this; if (!pages.o) this.choose(true); if (!look || !this.running) return; look.client.lookAt('player'); look.client.setMood?.('happy', 0.6); pages.say(who, this.greeting(), look.client); }
  choose(ask = false) {
    const R = this.rec, host = this.host; this.H?.away(); if (host?.T) { host.save(); host.endStroke(true); host.quiet(); host.paused = true; } else if (this.running && !this.now) { if (this.look.stationName === 'kapstoel') { this.look.setCameraStop('consult', 1); this.look.client.lookAt('player'); } else this.look.view({ at: { rest: this.look.touch.at.face.clone().add(new THREE.Vector3(0.05, 0, 0)) }, az: 0, el: 2, dist: 0.68, fov: 26 }, 1.2); }   // a little to the left, for the plan stands on the right
    this.pages.plan({ who: this.who, kinds: this.kinds, wants: () => R.wants, done: R.done, now: this.now, ask, toggle: k => { R.wants = R.wants.includes(k) ? R.wants.filter(x => x !== k) : sorted([...R.wants, k]); this.keep(); }, begin: k => { R.met = true; if (this.seen) this.go(k); else this.onBegin?.(this.begun = k); }, mirror: () => (this.now ? this.af(true) : this.mirror()), away: () => (this.running ? this.leave('away') : this.cancel()), fris: this.running && !ask && !this.pages.eigen ? () => this.fris() : null });
  }

  // ---- the mirror ----
  /** Her whole head and shoulders, always from the same place. lens: where that camera stands, for her to look at. */
  lens() { const a = (this.who.photo ?? 16) * Math.PI / 180; return new THREE.Vector3(Math.sin(a) * 0.98, 1.25, Math.cos(a) * 0.98); }
  /** The picture of one treatment, close by: the same spot and the same pose before and after. Lashes: with her eyes shut, both times. */
  closeUp(mod, k) { const { look } = this; look.still(1); look.client.front?.(true); let shut = null; if (k === 'wimpers') { const f = faceOf(look); shut = f.lids; f.lids = f.lid = 0; look.lids?.(0, 0); look.client.setMood?.('neutral'); } for (let i = 0; i < (shut === null ? 14 : 48); i++) look.client.update(1 / 40); try { const p = mod.photo || PHOTO[k] || 'gezicht'; return this.host.alone(() => look.shot(p.down ? { ...p, at: look.touch.at[p.at].clone().add(new THREE.Vector3(0, -p.down, 0)) } : p, SHOT)); } finally { look.client.front?.(false); if (shut !== null) { const f = faceOf(look); f.lids = f.lid = shut; look.client.setMood?.('relaxed'); } look.still(0, 0.6); } }
  portrait(side) { const back = side === 'back', rig = this.look._.rig, was = rig.s; try { rig.s = { ...was, az: (back ? 158 : this.who.photo ?? 16) * Math.PI / 180, el: back ? 0.12 : 0.05, dist: back ? 1.02 : 0.98, fov: back ? 34 : 31, ax: 0, ay: 0, look: new THREE.Vector3(0, back ? -0.08 : -0.045, 0) }; return this.look.photo(SHOT); } catch (e) { warn('photo', e); return null; } finally { rig.s = was; } }
  get mood() { const h = this.rec.done.haar && Object.keys(this.rec.done).length === 1 && this.H.mirror(); if (h?.mood) return h.mood; const g = Object.values(this.rec.done).flat().map(s => s.good); const m = g.length ? g.reduce((a, b) => a + b, 0) / g.length : 0.7; return m > 0.82 ? 'delighted' : m > 0.55 ? 'happy' : m > 0.3 ? 'neutral' : 'nervous'; }
  async mirror() {
    if (this.moving) return; this.moving = true; const { look, who, pages, rec: R, host } = this, C = look.client, m = this.mood, own = who.text?.nl?.final || {}; if (host.T) host.save(); this.H.away(); this.shut(); this.now = R.now = null; host.paused = false; pages.clear(); let skip = null; const hop = () => skip?.(), rest = s => Promise.race([wait(s), new Promise(r => { skip = r; })]); this.canvas.addEventListener('pointerdown', hop, { signal: this.life.signal }); await Promise.all([look.station('kapstoel', 1.5), look.pictures?.seen()]); if (C.caped) { const off = () => { try { this.H.game?.hair?.shakeOff?.(); } catch (e) { warn('cape', e); } }; C.cape(false); this.audio?.play?.('cape', { intensity: 0.6 }); off(); wait(0.9).then(() => { if (!this.life.signal.aborted && !C.caped) off(); }); }   // the picture is of her, not of the cape: also when the last step was skipped. Back at her hair the game puts it on again
    look.setCameraStop('mirror', 1.2); C.lookAt('mirror'); await rest(0.7); if (this.life.signal.aborted) return;
    C.setMood?.(m === 'nervous' ? 'neutral' : m, 0.9); C.react?.('reveal', { delighted: 1, happy: 0.85, neutral: 0.5, nervous: 0.2 }[m]); if (m === 'delighted' || m === 'happy') this.audio?.play?.('laugh', { intensity: 0.6 });
    // a few sentences and no speech: the picture is what they are both waiting for
    const real = k => R.done[k].some(s => s.did && s.good > 0), all = R.wants.filter(k => R.done[k]), did = all.some(real) ? all.filter(real) : all, talk = did.flatMap(k => (k === 'haar' && this.H.mirror()?.lines?.slice(0, 1)) || this.says(k)).filter(Boolean).slice(0, 1);   // the card says the rest
    for (const line of [own.open?.[m] || t('mirror.open.' + m), ...(talk.length ? talk : [own.end?.[m] || t('mirror.end.' + m)])]) { pages.say(who, line, C); await rest(0.9 + line.length * 0.028); if (this.life.signal.aborted) return; } this.canvas.removeEventListener('pointerdown', hop);
    pages.say(who, null); look.setCameraStop('reveal', 1.2); C.lookAt(this.lens()); C.setMood?.('happy', 0.45); look.setLight('reveal', 0.8); look.still(1, 0.9); await wait(1.3); if (this.life.signal.aborted) return; for (let i = 0; i < 58; i++) { if (i === 50) C.lookAt(this.lens()); C.update(1 / 40); }   // on a slow machine her laugh is not over yet by then
    const after = this.portrait(); if (R.done.haar && R.pairs.haar) R.pairs.haar[1] = await jpeg(this.portrait('back')); look.still(0, 1); look.setLight(null); this.audio?.play?.('camera', { intensity: 0.7 }); pages.flash(); C.lookAt('player'); R.after = await jpeg(after); this.shot = after; this.keep(); this.moving = false; this.card();
  }
  /** The same client from the beginning, as she came in. */
  async fris() {
    const { pages, who, rec: R, host } = this, k = this.now || this.loose || R.wants[0]; if (this.moving || this.leaving || this.vraagt) return; this.vraagt = true; const H = this.H.active ? this.H.game : host, was = H.paused; H.paused = true; const n = Object.keys(R.done).filter(x => x !== k).length;
    const yes = await pages.vraag({ kind: k, c: who, title: t('fris.vraag', { name: who.name }), text: [t('fris.uitleg', { name: who.name })], small: [t(n ? 'fris.meer' : 'fris.boek')], buttons: [[t('fris.ja'), true], [t('fris.nee'), false]] }); this.vraagt = false; if (!yes) { H.paused = was; return; }
    pages.closeOver(); this.nogEens = { loose: this.loose }; this.leave('away');
  }
  card() {
    const { pages, rec: R, who } = this, lines = Object.fromEntries(Object.keys(R.done).map(k => [k, this.best(k)])), b = (n, f, c) => { const e = document.createElement('button'); e.type = 'button'; e.textContent = n; e.className = c || ''; e.onclick = f; return e; };
    pages.over(pages.prints({ ...R, lines }, { title: t('mirror.title', { name: who.name }), calm: this.prefs.calm, note: [this.more && t('mirror.left', { list: this.more }), t(works() ? 'mirror.kept' : 'mirror.notKept')].filter(Boolean).join(' '), buttons: [b(t('mirror.done'), () => this.leave('done'), 'go'), b(t('mirror.more'), () => { pages.closeOver(); this.look.setCameraStop('consult', 0.8); this.choose(); }), ...(this.loose && !pages.eigen ? [b(t('mirror.again'), () => { this.nogEens = { loose: this.loose }; this.leave('done'); })] : [])] }));
  }

  // ---- out ----
  /** Away again before the salon was ready. */
  cancel() { this.cancelled = true; this.life.abort(); this.pages.clear(); this.onCancel?.(); }
  async leave(why) {
    if (this.leaving) return; this.leaving = true; const R = this.rec, who = this.who; if (why === 'done') { this.onBye?.(); const soon = q => Promise.race([q, wait(0.4)]);   /* written behind her back: the storage can be busy with her hair for many seconds */ await soon(shelf.addLook({ id: who.id, name: who.name, when: Date.now(), kinds: Object.keys(R.done), before: R.before, after: R.after, pairs: R.pairs, much: Object.fromEntries(Object.keys(R.done).map(k => [k, R.done[k].reduce((a, s) => a + s.good, 0)])), lines: Object.fromEntries(Object.keys(R.done).map(k => [k, this.best(k)])) })); this.host.close(); await soon(shelf.clear(who.id)); } else { this.save(); await this.H.leave(); } this.end(why, this);
  }
  /** Everything away again, so that the next client starts with free memory. Gives a fresh canvas for the next look. */
  close() {
    this.life.abort(); this.pages.clear(); const { look } = this, old = this.canvas, fresh = old.cloneNode(false); for (const a of ['style', 'width', 'height']) fresh.removeAttribute(a);
    const was = this.blind; shelf.blind = () => was;   // the shelf must not hold on to this visit
    for (const f of [() => this.host?.dispose(), () => this.H?.close(), () => this.set?.dispose?.(), letGo, () => look?.dispose?.(), () => look?.renderer?.forceContextLoss?.(), () => { look?.scene?.clear?.(); if (look) { look.onDetail = null; updateVeil(look.scene); } }]) try { f(); } catch (e) { warn('close', e); }
    document.querySelector('.station-veil')?.remove(); old.width = old.height = 1; this.closed = true; for (const k of ['look', 'host', 'H', 'set', 'strands', 'mods', 'mine', 'saved', 'shot', 'canvas']) this[k] = null; old.replaceWith(fresh); return fresh;
  }
}
export { raw };
