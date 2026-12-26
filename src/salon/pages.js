// The pages of the salon: the start with its two doors, the book, the choice of a treatment, the plan beside her, the pictures at the end and the lookbook. Only what is on screen; what happens is in main.js and visit.js.
import { art } from './hostui.js';
import { icon, portraitArt, wishArt } from '../ui/icons.js';
import { KINDS } from './agenda.js';
import { picUrl } from './store.js';
import { t, raw } from './text.js';
import { hearts, lines as demands } from './eisen.js';
import { TELEFOON } from '../tel/telefoon.js';
import { zicht } from '../tel/zicht.js';

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const btn = (html, f, cls) => { const b = el('button', cls, html); b.type = 'button'; b.onclick = e => { b.blur?.(); f(e); }; return b; };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), kindName = k => t(`kind.${k}.name`), pic = n => new URL(`./pics/${n}.jpg`, import.meta.url).href;
/** Pictures made in the game itself (test/salon/plaatjes.mjs). One that is missing leaves the drawing that stands there. */
const photo = (box, url, alt = '', then) => { if (!url) return box; const i = new Image(); i.alt = alt; i.draggable = false; i.decoding = 'async'; i.onload = () => { box.append(i); box.classList.add('has'); then?.(i); }; i.src = url; return box; };
const canvasOf = (box, c) => { if (!c?.width) return box; const k = el('canvas'); k.width = c.width; k.height = c.height; k.getContext('2d').drawImage(c, 0, 0); box.replaceChildren(k); return box; };
/** The picture on the front of a look: with her hair done the whole of her, else the treatment in which the most was done, as it is now. */
const front = l => { const k = l.kinds || []; return k.includes('haar') ? l.after : l.pairs?.[k.filter(q => l.pairs?.[q]?.[1]).sort((a, b) => (l.much?.[b] ?? 0) - (l.much?.[a] ?? 0))[0]]?.[1] || l.after; };
/** Her face for the book: as she went home the last time, else her portrait, else the drawing. shot: a canvas or a kept picture. */
const face = (c, shot) => { const f = el('span', 'face'); if (shot?.getContext) return canvasOf(f, shot); f.innerHTML = portraitArt(c.look || {}); const i = new Image(), next = [picUrl(shot), c.portrait && new URL('../../' + c.portrait, import.meta.url).href, pic('klant-' + c.id)].filter(Boolean); i.alt = ''; i.draggable = false; i.onload = () => f.replaceChildren(i); i.onerror = () => { const u = next.shift(); if (u) { i.className = u.includes('/klant-') ? 'klant' : ''; i.src = u; } }; i.onerror(); return f; };

/** Two pictures on top of each other with a line between them to drag: before on the left of it, after on the right. The first time the line goes over the picture by itself, so that it is clear at once what it does. */
function compare(calm) {
  const e = el('div', 'schuif'), layer = cls => e.appendChild(el('span', 'laag ' + cls)), was = layer('was'), now = layer('nu'), tagA = e.appendChild(el('span', 'tag links', t('mirror.before'))), tagB = e.appendChild(el('span', 'tag rechts', t('mirror.after'))), line = e.appendChild(el('i', 'lijn', '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M19 15l-9 9 9 9M29 15l9 9-9 9"/></svg>')), bar = e.appendChild(el('input')); let run = 0, x = 50;
  Object.assign(bar, { type: 'range', min: 0, max: 100, step: 1 }); bar.setAttribute('aria-label', t('mirror.slide'));
  const set = v => { x = Math.min(100, Math.max(0, v)); now.style.clipPath = now.style.webkitClipPath = `inset(0 0 0 ${x}%)`; line.style.left = x + '%'; tagA.style.opacity = Math.min(1, Math.max(0, (x - 8) / 12)); tagB.style.opacity = Math.min(1, Math.max(0, (92 - x) / 12)); bar.value = x; };
  const stop = () => { cancelAnimationFrame(run); run = 0; }, sweep = () => { stop(); if (calm) return set(50); const t0 = performance.now(), way = [[0, 100], [0.7, 100], [2.3, 12], [3.3, 50]], go = n => { if (!e.isConnected && n - t0 > 400) return; const s = (n - t0) / 1000; let i = 0; while (i < way.length - 2 && s > way[i + 1][0]) i++; const [a, va] = way[i], [b, vb] = way[i + 1], k = Math.min(1, Math.max(0, (s - a) / (b - a))); set(va + (vb - va) * k * k * (3 - 2 * k)); if (s < way.at(-1)[0]) run = requestAnimationFrame(go); }; set(100); run = requestAnimationFrame(go); };
  const at = ev => { const r = e.getBoundingClientRect(); set((ev.clientX - r.left) / r.width * 100); }; e.addEventListener('pointerdown', ev => { if (ev.button) return; stop(); try { e.setPointerCapture(ev.pointerId); } catch { /* the drag still works inside the picture */ } e.classList.add('vast'); at(ev); ev.preventDefault(); bar.focus({ preventScroll: true }); }); e.addEventListener('pointermove', ev => { if (e.classList.contains('vast')) at(ev); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(n, () => e.classList.remove('vast')); bar.addEventListener('input', () => { stop(); set(+bar.value); });
  const fill = (box, p) => { box.replaceChildren(); const shape = i => e.classList.toggle('hoog', (i.naturalWidth || i.width) < (i.naturalHeight || i.height) * 1.1); if (p?.getContext) { canvasOf(box, p); shape(p); } else photo(box, picUrl(p), '', shape); };   // pictures of older versions stand upright
  return { el: e, set, show(a, b, name) { fill(was, a); fill(now, b); e.setAttribute('aria-label', name); e.classList.remove('nieuw'); void e.offsetWidth; e.classList.add('nieuw'); sweep(); } };
}

/**
 * The bar of a wait. Files are unpacked and shaders are made in long stretches in which this page cannot do anything, and a bar that stands still looks broken. So with every
 * step it is sent a little further than that step, slowly: a transform goes on by itself while the page is busy. It never goes back and never says "done" too early.
 */
const creep = (i, v) => { if (v == null) { i.goal = -1; i.style.transition = 'none'; i.style.transform = 'scaleX(0)'; void i.offsetWidth; return; } const goal = v >= 1 ? 1 : v + (1 - v) * 0.22; if (goal <= (i.goal ?? -1) + 0.004) return; i.goal = goal; i.style.transition = `transform ${v >= 1 ? 0.35 : 7}s cubic-bezier(.12,.55,.3,1)`; i.style.transform = `scaleX(${goal.toFixed(3)})`; };

export class Pages {
  /** cover: the page before and between visits (#load). layer: over the picture during a visit. */
  constructor(cover, layer, sfx = () => {}) {
    this.cover = cover; this.layer = layer; this.sfx = sfx; cover.classList.add('salon'); cover.replaceChildren(); this.lead = cover.appendChild(el('div', 'lead', `<h1>${t('start.title')}</h1><p class="sub"></p><div class="track"><i></i></div>`)); this.title = this.lead.querySelector('h1'); this.sub = this.lead.querySelector('.sub'); this.bar = this.lead.querySelector('i'); this.page = cover.appendChild(el('div', 'page')); layer.classList.add('visitlayer'); this.sayEl = layer.appendChild(el('div', 'say')); this.sayEl.hidden = true; this.sayEl.setAttribute('aria-live', 'polite'); this.busyEl = layer.appendChild(el('div', 'busy', '<p></p><div class="track"><i></i></div>')); this.busyEl.hidden = true; this.flashEl = layer.appendChild(el('div', 'flits'));
  }
  // ---- the cover ----
  show(name, ...nodes) { const C = this.cover; C.dataset.page = name; this.page.replaceChildren(...nodes); C.hidden = false; void C.offsetWidth; C.classList.remove('out'); this.title.textContent = t('start.title'); this.lead.querySelector('.hello')?.remove(); this.sub.textContent = t('start.sub'); this.page.scrollTop = 0; this.page.querySelector('button')?.focus({ preventScroll: true }); }
  /** She is on her way in. v: 0..1 */
  coming(text, v = 0) { if (this.cover.dataset.page !== 'coming' || this.cover.classList.contains('out')) { this.show('coming'); this.title.textContent = t('start.title'); creep(this.bar); } if (text) this.sub.textContent = text; creep(this.bar, v); }
  /** The same page with her on it: who she is and what she says, while the salon is made ready behind it. */
  hello(who, text, shot, name = who.name) { this.title.textContent = name; this.lead.querySelector('.hello')?.remove(); const h = el('div', 'hello'); h.append(face(who, shot), el('p', 'say', `<b>${esc(who.name)}</b>${esc(text)}`)); this.title.after(h); }
  uncover() { const C = this.cover; C.classList.add('out'); setTimeout(() => { if (C.classList.contains('out')) C.hidden = true; }, 1000); }
  notice(text) { this.note?.remove(); this.note = this.page.appendChild(el('p', 'notice', esc(text))); }

  start({ looks, day, one, book, zaak }) {
    const door = (id, f) => { const b = btn(`<span class="arch">${art(id === 'one' ? 'handen' : 'stoel', 72)}</span><b>${t('start.' + id)}</b><span class="line">${t(`start.${id}Sub`)}</span>`, f, 'door'); photo(b.firstChild, pic('deur-' + id)); return b; }, doors = el('div', 'doors'); doors.append(door('day', day), door('one', one)); if (zaak) { doors.classList.add('drie'); doors.append(door('zaak', zaak)); } this.show('start', doors); this.lead.querySelector('.more')?.remove();
    if (looks) { const b = btn(`${icon('camera', 24)}<span>${t('start.looks')}</span><i>${looks}</i>`, book, 'more'); this.lead.append(b); }
  }
  /**
   * The diary: one day at a time, one row for each client, and in every row one clear button. days: [[{ c, time }]], today: which one is now. visits: { id: visit } who is still
   * there. shots: { id: picture }. comes(c): her treatments. pick(c, fresh). The days stand above it in their order; everybody on them can come in now as well.
   */
  day({ days, today, visits, shots, comes, pick, back, calm }) {
    const page = el('section', 'book wide dag'), head = el('header', '', `<h2>${t('day.title')}</h2>`), tabs = el('nav', 'dagen'), rows = el('div', 'rijen'), foot = el('footer'), known = Object.keys(shots).length > 0, order = days.map((d, i) => (today + i) % days.length); let at = -1;
    const isNew = c => known && !shots[c.id] && !visits[c.id];   // once somebody has been here, whoever never was is new
    const line = ({ c, time }) => {
      const v = visits[c.id], li = el('li', v ? 'sits' : ''), b = btn('', () => pick(c, false), 'visit'), who = el('span', 'who', `<b>${esc(c.full)}</b>`), text = el('span', '', esc(v ? (v.now ? t('day.sits', { kind: t('day.at.' + v.now) }) : t('day.sitsNone')) : c.text?.nl?.line || c.job || '')), kinds = el('span', 'soorten'), acts = el('div', 'acts');
      if (isNew(c)) who.firstChild.append(el('em', '', t('day.new'))); who.append(text);
      for (const k of comes(c)) { const done = v?.done?.[k]; kinds.append(el('span', done ? 'was' : '', `${art(KINDS[k].icon, 30)}<small>${kindName(k)}</small>${done ? `<i>${icon('check', 14)}</i>` : ''}`)); }
      // beginning all over is asked twice, in the place where it was pressed
      const usual = () => { li.classList.remove('vraag'); text.textContent = text.dataset.was; const go = btn(t(v ? 'day.go' : shots[c.id] ? 'day.again' : 'day.begin'), () => pick(c, false), v || !shots[c.id] ? 'doe' : 'doe nog'); acts.replaceChildren(go); if (v) acts.append(btn(t('day.fresh'), ask, 'stil')); }, ask = () => { li.classList.add('vraag'); text.textContent = t('day.sure'); acts.replaceChildren(btn(t('day.yes'), () => pick(c, true), 'doe'), btn(t('day.no'), usual, 'stil')); };
      text.dataset.was = text.textContent; usual(); b.append(el('time', '', time || ''), face(c, shots[c.id]), who, kinds); li.append(b, acts); return li;
    };
    const all = days.map(d => { const o = el('ol'); o.append(...d.map(line)); return o; });   // all of them now, so that every face is there when another day is chosen
    const tab = order.map((i, n) => { const k = days[i].filter(({ c }) => isNew(c)).length, b = btn(`${raw('day.names')[Math.min(3, n)]}${k ? `<small aria-label="${t('day.news', { n: k })}">+${k}</small>` : ''}`, () => { if (at !== i) { this.sfx('ui_tap'); show(i); } }); return b; });
    const show = i => { const way = order.indexOf(i) - order.indexOf(at); tab.forEach((b, n) => b.setAttribute('aria-pressed', order[n] === i)); const first = at < 0; at = i; rows.replaceChildren(all[i]); all[i].getAnimations().forEach(a => a.cancel()); if (!first && !calm && !matchMedia('(prefers-reduced-motion: reduce)').matches) all[i].animate([{ opacity: 0, transform: `translateX(${way > 0 ? 28 : -28}px)` }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.7,.3,1)' }); };
    rows.style.setProperty('--n', Math.max(...days.map(d => d.length))); tabs.append(...tab); if (days.length > 1) head.append(tabs); foot.append(btn(t('start.back'), back, 'plain')); page.append(head, rows, foot);
    page.onkeydown = e => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key], b = s && tab[order.indexOf(at) + s]; if (b) { b.click(); b.focus(); e.preventDefault(); } }; show(today); this.show('day', page);
  }
  /** Nothing begins by one click: first she and the treatment are named once more. Gives true or false. */
  /** fris: she may also begin as new; then the answer can be 'fris', and what was done this time goes. */
  sure({ kind: k, c, shots = {}, visits = {}, from = null, fris = false }) {
    const r = visits[c.id], what = t('day.at.' + k), was = r && (r.done?.[k] ? 'klaar' : r.now === k ? 'bezig' : null); if (fris && r) {
      const go = [t(was ? 'one.verder' : 'one.yes'), true], anew = [t(was ? 'one.fris' : 'one.alles'), 'fris']; return this.vraag({ kind: k, c, shots, from, title: t('one.sure', { kind: kindName(k), name: c.name }), text: [was ? t('one.' + was, { what, name: c.name }) : t('one.kept', { name: c.name })], small: [t('one.frisSub', { name: c.name })], buttons: [...(was === 'klaar' ? [anew, go] : [go, anew]), [t('one.no'), false]] });
    }
    return this.vraag({ kind: k, c, shots, from, title: t('one.sure', { kind: kindName(k), name: c.name }), text: [t('one.really', { what: t('day.at.' + k), name: c.name })], small: visits[c.id] ? [t('one.kept', { name: c.name })] : [], buttons: [[t('one.yes'), true], [t('one.no'), false]] });
  }
  /** The player stops with her here. left: names of steps that were not done; rest: treatments she still came for. Gives 'alles', 'deze' (only this treatment) or false. */
  rond({ kind: k, c, shots, left = [], rest = [] }) {
    const low = s => (/^.[a-zà-ÿ]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s), list = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + t('and') + l.at(-1)), names = left.length > 5 ? [...left.slice(0, 4), t('rond.meer', { n: left.length - 4 })] : left;
    return this.vraag({ kind: k, c, shots, title: t('rond.vraag', { name: c.name }), text: [t('rond.uitleg')], small: [names.length && t('rond.stappen', { list: list(names.map(low)) }), rest.length && t('rond.rest', { list: list(rest.map(r => t('day.at.' + r))) })].filter(Boolean), buttons: [[t(rest.length ? 'rond.alles' : 'rond.ja'), 'alles'], ...(rest.length ? [[t('rond.deze', { what: t('day.at.' + k) }), 'deze']] : []), [t('rond.nee'), false]] });
  }
  /** A question in the middle, over everything. buttons: [text, answer]; the first is the one that is asked for, the last one (and Escape, and a click beside it) leaves all as it was. */
  vraag({ kind: k, c, shots = {}, from = null, title, text = [], small = [], buttons }) {
    return new Promise(answer => {
      const since = performance.now(), cover = !this.cover.hidden && !this.cover.classList.contains('out'), o = el('div', 'over looking'), gone = v => { o.remove(); removeEventListener('keydown', key, true); answer(v); }, shut = () => { gone(false); from?.focus({ preventScroll: true }); }, key = e => { if (e.key === 'Escape' && o.isConnected) { e.stopPropagation(); shut(); } }, later = f => () => { if (performance.now() - since > 300) { this.sfx('ui_tap'); f(); } };   // the second half of a double click does nothing
      const card = el('div', 'card zeker'), arch = photo(el('span', 'arch', art(KINDS[k].icon, 60)), pic('soort-' + k)), side = el('div', 'tekst'), b = el('div', 'btns'), all = buttons.map(([name, v], i) => btn(esc(name), later(v === false ? shut : () => gone(v)), i ? '' : 'go')); arch.append(face(c, shots[c.id]));
      b.append(...all); side.append(el('h2', '', esc(title)), ...text.map(s => el('p', '', esc(s))), ...small.map(s => el('p', 'nog', esc(s))), b); card.append(arch, side);
      card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); addEventListener('keydown', key, true); o.onclick = e => { if (e.target === o) later(shut)(); }; o.append(card); (cover ? this.cover : this.layer).append(o); all[0].focus({ preventScroll: true });
    });
  }
  /** The treatments, large and in the middle: a press begins at once, with the client who stands below them. Somebody else is behind "Meer klanten", where all of them are. */
  one({ kinds, list, visits, shots, pick, back, first }) {
    const page = el('section', 'choice'), row = el('div', 'arches'); let c0 = first; row.style.setProperty('--n', kinds.length);
    for (const k of kinds) { const b = btn(`<span class="arch">${art(KINDS[k].icon, 60)}</span><b>${kindName(k)}</b><span class="line">${t(`kind.${k}.sub`)}</span>`, async () => { this.sfx('ui_tap'); const c = c0; const a = await this.sure({ kind: k, c, shots, visits, from: b, fris: true }); if (a) pick(c, k, a === 'fris'); }, 'door small'); photo(b.firstChild, pic('soort-' + k)); row.append(b); }
    const below = (go, ...more) => { const f = el('div', 'onder'); f.append(btn(t('start.back'), go, 'plain'), ...more); return f; }, about = c => (visits[c.id] ? t('one.sits') : t('one.is', { age: c.age, job: c.job }));
    const main = () => { const who = el('div', 'wie'); who.append(face(c0, shots[c0.id]), el('p', '', `<b>${esc(t('one.with', { name: c0.name }))}</b><small>${esc(about(c0))}</small>`)); if (list.length > 1) who.append(btn(t('one.more'), () => { this.sfx('ui_tap'); all(); }, 'plain')); page.classList.remove('keus'); page.replaceChildren(el('h2', '', t('one.what')), row, below(back, who)); };
    const all = () => { const who = el('div', 'faces'); who.style.setProperty('--c', Math.min(6, Math.ceil(list.length / 2))); for (const c of list) { const b = btn('', () => { this.sfx('ui_tap'); c0 = c; main(); page.querySelector('.wie button').focus({ preventScroll: true }); }, 'person'); b.setAttribute('aria-pressed', c === c0); b.append(face(c, shots[c.id]), el('b', '', esc(c.name)), el('small', '', esc(about(c)))); who.append(b); } page.classList.add('keus'); page.replaceChildren(el('h2', '', t('one.title')), who, below(main)); page.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true }); };
    main(); this.show('one', page);
  }
  looks({ list, back }) {
    const page = el('section', 'looks'), grid = el('div', 'prints-grid'); page.append(el('h2', '', t('looks.title'))); if (!list.length) page.append(el('p', '', t('looks.empty')));
    for (const [i, l] of list.entries()) { const b = btn('', () => { const o = el('div', 'over looking'), shut = () => { o.remove(); b.focus({ preventScroll: true }); }; o.onclick = e => { if (e.target === o) shut(); }; o.append(this.prints(l, { title: l.name, buttons: [btn(t('looks.close'), shut, 'go')] })); this.cover.append(o); o.querySelector('.go').focus({ preventScroll: true }); }, 'polaroid'), f = el('span', 'pic'); photo(f, picUrl(front(l))); b.append(f, el('b', '', esc(l.name) + (l.slot ? hearts(l.slot.harten, 18) : '')), el('span', 'kinds', (l.kinds || []).filter(k => KINDS[k]).map(k => art(KINDS[k].icon, 22)).join(''))); b.style.setProperty('--tilt', ((i * 7) % 5 - 2) * 0.55 + 'deg'); grid.append(b); }
    page.append(grid, btn(t('start.back'), back, 'plain')); this.show('looks', page);
  }

  // ---- beside her ----
  say(who, text, live) { const e = this.sayEl; e.hidden = !text; if (!text) return; e.innerHTML = `<b>${esc(who.name)}</b>${esc(text)}`; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; live?.talk?.(Math.min(5, 0.6 + text.length * 0.055)); }
  busy(text, v = 0) { const i = this.busyEl.querySelector('i'); if (!text || this.busyEl.hidden) creep(i); this.busyEl.hidden = !text; if (!text) return; this.busyEl.firstChild.textContent = text; creep(i, v); }
  over(node, cls = '') { this.closeOver(); if (TELEFOON && cls === 'beside') { const go = () => { if (this.o !== o) return; const c = this.eisen?.V.look?.camera; if (c) { zicht(c, 'blad', { x: 0.19 }); } else setTimeout(go, 200); }; setTimeout(go); }   /* she stands in the middle of what the card leaves free */ const o = this.o = el('div', 'over ' + cls); o.append(node); this.layer.append(o); node.querySelector('.go,button')?.focus({ preventScroll: true }); return o; }
  closeOver() { this.o?.remove(); this.o = null; if (TELEFOON) zicht(null, 'blad', null); }
  /**
   * The plan. ask: at the start, every treatment can be put on or off. Otherwise every line goes there.
   *   { who, kinds, wants, done, now, ask, begin(kind), toggle(kind), mirror(), away() }
   */
  plan(o) {
    const c = el('div', 'card plan'), spoken = s => { const p = this.lead.querySelector('.hello .say'); if (p && !this.cover.hidden) p.innerHTML = `<b>${esc(o.who.name)}</b>${esc(s)}`; else this.say(o.who, s, this.eisen?.V.look?.client); }, draw = () => {
      const { who, kinds, done, now, ask } = o, wants = o.wants(), next = now || wants.find(k => !done[k]), row = (k, on) => {
        const E = this.eisen, asks = ask && on && E ? E.list(k) : [], state = asks.length ? '' : done[k] ? t('plan.touch') + (E?.count(k) || '') : k === now ? t('plan.busy') : t(`kind.${k}.sub`), b = btn(`${art(KINDS[k].icon, 32)}<span><b>${kindName(k)}</b>${state ? `<small>${state}</small>` : ''}${asks.length ? `<ul>${asks.map(e => `<li>${esc(e[1])}</li>`).join('')}</ul>` : ''}</span><i>${ask ? (on ? icon('check', 18) : '') : icon(done[k] ? 'check' : 'right', 20)}</i>`, () => { this.sfx('ui_tap'); if (ask) { o.toggle(k); draw(); const s = E?.regreet(); if (s) spoken(s); } else { this.closeOver(); o.begin(k); } }, 'pk' + (done[k] ? ' was' : ''));
        if (ask) b.setAttribute('aria-pressed', on); return b;
      }, rest = kinds.filter(k => !wants.includes(k)); c.replaceChildren(el('h2', '', t(ask ? 'plan.ask' : 'plan.now'))); if (this.eisen) c.append(this.modes(() => { draw(); spoken(this.eisen.line()); }));
      if (ask) c.append(...kinds.map(k => row(k, wants.includes(k)))); else { c.append(...wants.map(k => row(k, true))); if (rest.length) c.append(el('p', 'rest', t('plan.extra')), ...rest.map(k => row(k, false))); }
      const b = el('div', 'btns'), any = Object.keys(done).length, go = next && btn(t(ask || !any && !now ? 'plan.begin' : 'plan.next', { kind: kindName(next).toLowerCase() }), () => { this.closeOver(); o.begin(next); }, 'go'), look = (any || now) && btn(t('plan.mirror'), () => { this.closeOver(); o.mirror(); }, next ? '' : 'go');
      if (go) b.append(go); else if (!any) b.append(el('p', '', t('plan.nothing'))); if (look) b.append(look); c.append(b); const leave = btn(t(this.eigen ? 'plan.awayZaak' : 'plan.away'), () => { this.closeOver(); o.away(); }, 'quietly'); leave.title = t('plan.awaySub', { name: who.name }); c.append(leave); if (o.fris) c.append(btn(t('fris.knop'), () => { this.sfx('ui_tap'); o.fris(); }, 'quietly'));
    }; draw(); this.over(c, 'beside'); c.querySelector('.go')?.focus({ preventScroll: true });
  }
  /** Her demands, or free play: two buttons. then(): what has to be drawn again. */
  modes(then) {
    const E = this.eisen, s = el('div', 'seg modus'); for (const v of [false, true]) { const b = btn(t(v ? 'eisen.modusVrij' : 'eisen.modusWens'), () => { if (E.vrij === v) return; this.sfx('ui_tap'); E.mode(v); then(); }); b.title = t(v ? 'eisen.modusVrijSub' : 'eisen.modusWensSub'); b.setAttribute('aria-pressed', E.vrij === v); s.append(b); } return s;
  }
  /** One of her wishes: [{ id, name, sub }]. */
  wish(list, pick) { const c = el('div', 'card plan wishes'); c.append(el('h2', '', t('plan.wish')), ...list.map(w => btn(`${wishArt(w.id)}<span><b>${esc(w.name)}</b><small>${esc(w.sub)}</small></span>`, () => { this.sfx('ui_tap'); this.closeOver(); pick(w); }, 'pk')), btn(t('start.back'), () => { this.closeOver(); pick(null); }, 'quietly')); this.over(c, 'beside'); }
  /**
   * Before and after. r = { before, after, pairs: { kind: [before, after] }, lines }. Pictures: canvas or kept.
   * One large picture with a line to drag; beside it the whole of her and every treatment, small, to put in that place.
   */
  prints(r, { title, note, buttons, calm }) {
    const c = el('div', 'card prints salonprints'), big = compare(calm), side = el('div', 'side'), rows = el('div', 'rows'), small = p => { const b = el('span', 'pic'); if (p?.getContext) canvasOf(b, p); else photo(b, picUrl(p)); return b; }, kinds = (r.kinds || Object.keys(r.done || {})).filter(k => KINDS[k]);
    const row = (pair, name, line, asked) => { const b = btn('', () => { this.sfx('ui_tap'); b.pick(); }, 'pairrow'); b.pick = () => { for (const x of rows.children) x.setAttribute('aria-pressed', x === b); big.show(...pair, name); }; if (pair) b.append(small(pair[0]), small(pair[1])); else b.disabled = true; b.append(el('span', 'txt', `<b>${name}</b>${line ? `<small>${esc(line)}</small>` : ''}`)); if (asked) b.append(el('span', 'eis', asked)); rows.append(b); return b; };
    const pair = k => (r.pairs?.[k]?.[0] && r.pairs[k][1] ? r.pairs[k] : null), much = k => (Array.isArray(r.done?.[k]) ? r.done[k].reduce((a, s) => a + s.good, 0) : r.much?.[k] ?? 0), order = [...kinds].sort((a, b) => much(b) - much(a));
    // first the picture with the most to see: with her hair done the whole of her, else the treatment in which the most was done
    const whole = () => row([r.before, r.after], t('mirror.whole')), each = () => { for (const k of order) row(pair(k), kindName(k), r.lines?.[k], demands(r.slot || r.eisen?.slot, k)); }; if (kinds.includes('haar') || !order.some(pair)) { whole(); each(); } else { each(); whole(); }
    const slot = r.slot || r.eisen?.slot; side.append(el('h2', '', esc(title))); if (slot) side.append(el('div', 'slot', `${hearts(slot.harten)}<p>${esc(slot.zegt)}</p>`)); side.append(rows); if (note) side.append(el('p', 'note', esc(note))); const b = el('div', 'btns'); b.append(...buttons); side.append(b); c.append(big.el, side); rows.dataset.n = Math.min(4, rows.children.length); rows.querySelector('.pairrow:not(:disabled)')?.pick();
    // all of it in sight when that can be: else smaller lines, and when that is not enough a soft edge and a bar that show there is more
    const over = () => rows.scrollHeight > rows.clientHeight + 3, end = () => rows.classList.toggle('eind', rows.scrollTop + rows.clientHeight > rows.scrollHeight - 6), fit = () => { if (!c.isConnected) return seen && removeEventListener('resize', fit); seen = true; c.classList.remove('krap', 'meer'); if (over()) c.classList.add('krap'); if (over()) c.classList.add('meer'); end(); }; let seen = false; rows.onscroll = end; addEventListener('resize', fit); requestAnimationFrame(fit); document.fonts?.ready.then(fit); return c;
  }
  flash() { const f = this.flashEl; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
  clear() { this.closeOver(); this.say({}, null); this.busy(null); }
}
export { btn, raw };
