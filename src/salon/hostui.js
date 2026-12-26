// What is drawn round the picture during a treatment: step bar, instruction, tools, settings, undo, pause. The look is that of src/ui/style.css; salon.css only adds what is new.
import { icon, handSvg } from '../ui/icons.js';
import { savePrefs } from '../game/prefs.js';
import { t, num } from './text.js';
import { free, marks } from './eisen.js';
import { over as zijhij } from './hij.js';
import { AANRAAK, TELEFOON } from '../tel/telefoon.js';
import { taal } from '../tel/vingers.js';
import { Leeg, krimp, stap } from '../tel/leeg.js';

const over = AANRAAK ? (s, who) => taal(zijhij(s, who)) : zijhij;

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const btn = (html, f, cls) => { const b = el('button', cls, html); b.type = 'button'; b.onclick = e => { b.blur?.(); f(e); }; return b; };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), idOf = o => (o && typeof o === 'object' ? o.id : o), nameOf = o => (o && typeof o === 'object' ? o.name : o);
/** An icon by name (src/ui/icons.js), or your own lines in a 32 x 32 box: '<path d="..."/>'. */
export const art = (i, size = 34) => (i?.startsWith?.('<') ? `<svg class="ic" viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true">${i}</svg>` : icon(i, size));

export class HostUI {
  constructor(host, root) {
    this.h = host; this.r = root; root.classList.add('shell'); root.replaceChildren(); const mk = (cls, p = root) => p.appendChild(el('div', cls)); this.box = mk('hostbox'); this.box.hidden = true; const B = this.box; this.prefs = host.prefs;
    this.left = mk('left', B); this.stepB = btn('', () => this.toggleSteps(), 'stepbtn'); this.left.append(this.stepB); if (globalThis.ResizeObserver) new ResizeObserver(() => root.style.setProperty('--stepw', this.stepB.offsetWidth + 'px')).observe(this.stepB); this.stepsEl = mk('steps', this.left); this.stepsEl.hidden = true; this.sayEl = mk('say', this.left); this.sayEl.hidden = true; this.sayEl.setAttribute('aria-live', 'polite');
    this.top = mk('top', B); this.undoB = btn(icon('undo', 26) + `<span>${t('undo')}</span>`, () => host.undo()); this.undoB.title = t('undoTip'); this.undoB.setAttribute('aria-label', t('undo')); this.undoB.disabled = true; this.pauseB = btn(icon('pause', 26) + `<span>${t('pause')}</span>`, () => this.pause()); this.pauseB.setAttribute('aria-label', t('pause')); this.wrapB = btn(icon('check', 26) + `<span>${t('rond.knop')}</span>`, () => { host.sfx('ui_tap', 0.5); host.onWrap?.(); }); this.wrapB.title = t('rond.tip', { name: host.who?.name || '' }); this.wrapB.setAttribute('aria-label', t('rond.knop')); this.wrapB.hidden = !host.onWrap; this.top.append(this.wrapB, this.undoB, this.pauseB); if (globalThis.ResizeObserver) new ResizeObserver(() => root.style.setProperty('--topw', this.top.offsetWidth + 'px')).observe(this.top); this.panel = mk('panel', B); this.panel.hidden = true;
    this.now = mk('now', B); this.nowP = this.now.appendChild(el('p')); this.nowP.setAttribute('aria-live', 'polite'); this.nextB = btn('', () => { host.sfx('ui_tap', 0.5); host.next(); }); this.actB = btn('', () => { host.sfx('ui_tap', 0.5); host.task?.act?.()?.run(); this.nowKey = null; this.showTask(); }, 'go'); this.actB.hidden = true; this.now.append(this.actB, this.nextB); this.chainEl = mk('chain', B); this.chainEl.hidden = true; this.bottom = mk('bottom', B); this.tabs = mk('tabs', this.bottom); this.tabs.hidden = true; this.tray = mk('tray', this.bottom);
    this.viewEl = mk('view', B); for (const [i, k, f] of [['turnL', 'turnL', () => this.swing(1)], ['turnR', 'turnR', () => this.swing(-1)], ['plus', 'closer', () => host.look.zoom(-0.18)], ['minus', 'further', () => host.look.zoom(0.18)]]) { const b = btn(icon(i, 28), f); b.title = t(k); b.setAttribute('aria-label', t(k)); this.viewEl.append(b); }
    if (TELEFOON) this.phone(mk); this.ring = mk('ring', B); this.ring.hidden = true; this.nudgeEl = mk('nudge', B); this.nudgeEl.setAttribute('role', 'status'); this.handEl = mk('hand', B); this.handEl.innerHTML = `<div>${handSvg}</div>`; this.handEl.hidden = true; this.glow = mk('shine', B); this.labels = new Map(); this.swung = 0; this.idle = 0; this.applyPrefs();
  }
  /**
   * A phone, held in two hands: the tools under the left thumb, on and undo at the right, her face free between them. Next stands by the right thumb, and the settings of the tool are one small
   * button that says how it is set; they open beside her and fold away as soon as a finger touches her.
   */
  phone(mk) {
    const B = this.box; this.leeg = new Leeg(B, this.tray, this.nowP); this.naamEl = el('small', 'stapnaam'); this.now.prepend(this.naamEl); this.now.append(this.chainEl); this.wrapB.remove(); mk('gaan', B).append(this.actB, this.nextB); this.setB = btn('', () => { this.h.sfx('ui_tap', 0.4); this.fold(!this.vouw); }, 'instel'); this.setB.hidden = true; B.insertBefore(this.setB, this.panel);
    // more tools than fit: the edge where they go on is soft
    const T = this.tray, edge = () => { T.classList.toggle('op', T.scrollTop > 4); T.classList.toggle('neer', T.scrollTop + T.clientHeight < T.scrollHeight - 4); }; T.addEventListener('scroll', edge, { passive: true }); this.edge = () => { edge(); T.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', behavior: this.prefs.calm ? 'auto' : 'smooth' }); }; if (globalThis.ResizeObserver) new ResizeObserver(edge).observe(T);
    this.chip = () => {
      const h = this.h, S = h.def?.settings, set = h.set?.[h.tool] || {}, l = S && this.rows ? Object.entries(S).map(([k, v]) => { if (v.chip) return { name: v.name, ...v.chip(set[k]) }; const o = v.options?.find(x => idOf(x) === set[k]); return { name: v.name, text: v.options ? nameOf(o) : this.text(v, set[k]), colour: o?.colour, image: o?.image }; }) : []; if (this.pal) { const o = this.pal.items.find(i => i.id === this.pal.value); l.unshift({ name: this.pal.title || '', text: nameOf(o) || '', colour: o?.colour, image: o?.image }); }
      this.setB.hidden = !l.length || this.panel.hidden; if (this.setB.hidden && this.vouw) this.fold(false); const html = l.slice(0, 2).map(x => `<span class="r"><small>${esc(x.name)}</small><b>${x.colour || x.image ? `<i style="--c:${x.colour || '#888'}${x.image ? `;background-image:url(${x.image})` : ''}"></i>` : ''}${esc(x.text)}</b></span>`).join('') + icon('down', 20); if (html !== this.chipHtml) { this.chipHtml = html; this.setB.innerHTML = html; }
      this.setB.classList.toggle('wenst', [...this.panel.querySelectorAll('button.wil')].some(b => b.getAttribute('aria-pressed') !== 'true'));
    }; new MutationObserver(() => this.chip()).observe(this.panel, { attributes: true, attributeFilter: ['hidden', 'aria-pressed'], childList: true, subtree: true });
  }
  fold(on) { if (on) this.seen?.(); this.vouw = on; this.box.classList.toggle('open', on); document.documentElement.classList.toggle('tel-open', on); this.setB?.setAttribute('aria-expanded', on); }
  applyPrefs() { document.documentElement.classList.toggle('big', !!this.prefs.big); this.r.classList.toggle('calm', !!this.prefs.calm); savePrefs(this.prefs); }
  opening() { this.box.hidden = true; }
  attach() {
    this.box.hidden = false; this.undoCount(0); this.leeg?.names(4); if (!TELEFOON || (this.prefs.seen ||= {}).vingers) return; this.prefs.seen.vingers = 1; savePrefs(this.prefs);
    setTimeout(() => { if (!this.box.hidden) { this.nudge('Draaien: met twee vingers. Dichterbij: knijp ze open.'); this.nudgeT = 6; this.seen = () => { this.nudgeT = Math.min(this.nudgeT, 0.2); this.seen = null; }; } }, 1800);
  }
  detach() { if (this.o && this.eigen) this.h.paused = false; this.leeg?.stop(); if (this.vouw) this.fold(false); this.closeOver(); this.box.hidden = true; for (const l of this.labels.values()) l.el.remove(); this.labels.clear(); this.chain(null); this.palette(null); this.hint(null); this.sayEl.hidden = true; this.panel.hidden = true; }
  swing(d) { this.swung += d * Math.PI / 8; this.h.sfx('ui_tap', 0.3); }
  undoCount(n) { this.undoB.disabled = !n; }

  // ---- what a treatment may use ----
  forTreatment() {
    return {
      /** Ring without a hold: ring({ at, r }) gives { set(0..1), state('press' | 'flow' | 'clean' | 'bad'), text(s), hide() }. `feel.hold` runs the same ring by itself. */
      ring: o => { const R = this.h.feel.ring; R.show({ ...o, at: this.live(o.at) }); (this.h.feel.things).add(this.mover ||= { step: dt => R.at && !this.h.feel.active && R.place(dt), dispose() {} }); return { set: v => R.set(v), state: s => R.state(s), text: s => R.text(s), hide: () => R.hide() }; },
      /** A small label at a spot, or at the pointer when `at` is left out. Same id: replaces the last one. Without text: away. */
      label: (text, at, seconds = 2, id = 'x') => this.label(text, at, seconds, id),
      /** Colours or looks to choose from: palette({ title, items: [{ id, name, colour, image }], value, pick(id) }); null: away. Gives { set(id) }. */
      palette: o => this.palette(o),
      /** The row of small steps for one spot: chain([{ id, name, tool }], now). The tool of that step lights up. null: away. */
      chain: (list, now) => this.chain(list, now),
      nudge: s => this.nudge(s), say: (s, sec) => this.say(s, sec), hint: (gesture, at) => this.hint(gesture, at), shine: (at, r) => this.shine(at, r), refresh: () => { this.nowKey = null; this.showTask(); },
      /** Draw the row of tools again (a tile that changed its name or came along). A card of the treatment itself in front of everything, or null; meanwhile the work waits. */
      tray: () => { if (this.h.T && this.h.step) this.drawTray(); }, kaart: c => { if (!c) return this.resume(); this.h.endStroke(true); this.h.quiet(); this.h.paused = true; this.eigen = true; this.over(c); }
    };
  }
  live(at) { return typeof at === 'function' ? at : at?.rest ? this.h.anchor(at) : at?.point ? () => at.point : at; }
  label(text, at, sec, id) { let l = this.labels.get(id); if (!text) { l?.el.remove(); this.labels.delete(id); return; } if (!l) this.labels.set(id, l = { el: this.box.appendChild(el('div', 'lab')) }); l.at = this.live(at) || null; l.left = sec; if (AANRAAK) text = taal(text); if (l.el.textContent !== text) l.el.textContent = text; this.placeLabel(l); }
  placeLabel(l) { let p = this.h.ptr; if (l.at) { const w = typeof l.at === 'function' ? l.at() : l.at; if (!w) return; p = this.h.toScreen(w); } l.el.style.transform = `translate(${Math.min(innerWidth - l.el.offsetWidth - 12, p.x + (AANRAAK ? 34 : 24)).toFixed(1)}px,${Math.max(AANRAAK ? 64 : 80, p.y - (AANRAAK ? 44 : 50)).toFixed(1)}px)`; }
  chain(list, now = 0) { this.links = list || null; this.link = now; const e = this.chainEl; e.hidden = !list; if (list) e.replaceChildren(...list.map((s, i) => { const html = `<i>${i < now ? icon('check', 16) : ''}</i>${esc(s.name)}`, b = s.tool ? btn(html, () => { this.idle = 0; this.h.setTool(s.tool); }) : el('span', '', html); b.dataset.k = i < now ? 'was' : i === now ? 'is' : ''; b.className = b.dataset.k; return b; })); this.markTiles(); }
  palette(o) { try { this.h.guide?.palette(o); } catch (e) { this.h.warn('guide', e); } this.pal = o || null; this.palEl?.remove(); this.palEl = null; if (!o) { if (!this.rows) this.panel.hidden = true; return null; } const w = this.palEl = el('div', 'pal'); if (o.title) w.append(el('p', '', esc(o.title))); const g = el('div', 'swatches'); w.append(g); const out = el('output'); w.append(out); const mark = v => { o.value = v; g.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === String(v))); out.textContent = nameOf(o.items.find(i => i.id === v)) || ''; }; for (const i of o.items) g.append(this.swatch(i, () => { mark(i.id); this.h.sfx('ui_tap', 0.4); o.pick?.(i.id); })); this.panel.hidden = false; this.panel.append(w); mark(o.value); this.wanted(w, null, null); return { set: mark }; }
  swatch(i, f) { const b = btn('', f, 'sw'); b.dataset.v = i.id; b.title = i.name || ''; b.setAttribute('aria-label', i.name || i.id); b.style.setProperty('--c', i.colour || '#888'); if (i.image) b.style.backgroundImage = `url(${i.image})`; if (i.finish) b.dataset.f = i.finish; return b; }
  say(text, sec = 5) { if (!text) { this.sayEl.hidden = true; return; } this.sayEl.hidden = false; this.sayEl.innerHTML = `<b>${esc(this.h.who.name)}</b>${esc(text)}`; this.sayEl.style.animation = 'none'; void this.sayEl.offsetWidth; this.sayEl.style.animation = ''; this.sayT = sec; try { this.h.look.client.talk(Math.min(sec, 0.6 + text.length * 0.055)); } catch { /* she only says it in writing */ } }
  nudge(s) { this.nudgeEl.textContent = over(s, this.h.who); if (TELEFOON) krimp(this.nudgeEl, 30); this.nudgeEl.classList.add('on'); this.nudgeT = 2.2; }
  hint(gesture, at) { if (!gesture || !this.prefs.help) { this.handEl.hidden = true; this.hand = null; return; } this.hand = { at: this.live(at), until: 9 }; this.handEl.className = 'hand ' + gesture; this.handEl.hidden = false; }
  touched() { if (this.vouw) this.fold(false); this.idle = 0; this.hint(null); if (!this.stepsEl.hidden) this.toggleSteps(); }
  shine(at, r = 0.05) { const p = this.h.toScreen(typeof at === 'function' ? at() : at?.point || at), R = Math.max(90, Math.min(innerHeight * 0.42, r * p.scale)); if (this.prefs.calm) return; const g = this.glow; g.style.width = g.style.height = R * 2 + 'px'; g.style.transform = `translate(${p.x - R}px,${p.y - R}px)`; g.classList.remove('on'); void g.offsetWidth; g.classList.add('on'); }

  // ---- steps ----
  showStep() { const h = this.h, all = h.steps, way = all.map((s, i) => i).filter(i => i === h.stepI || !h.refused(all[i])); this.nowKey = null; this.stepB.innerHTML = `<small>${esc(h.mod.name)}${h.steps.length > 1 ? ` · ${t('step', { n: way.indexOf(h.stepI) + 1, total: way.length })}` : ''}</small><span class="ttl">${esc(h.step.name)}</span>${icon('down', 22)}`; if (TELEFOON) { stap(this.stepB, way.indexOf(h.stepI) + 1, way.length, h.step.name); this.naamEl.textContent = h.step.name; this.leeg.names(3.4); } this.stepB.setAttribute('aria-expanded', 'false'); this.stepsEl.hidden = true; this.drawTray(); this.showTask(); }
  toggleSteps() { const h = this.h, open = this.stepsEl.hidden; if (open) this.seen?.(); this.stepB.setAttribute('aria-expanded', open); this.stepsEl.hidden = !open; if (!open) return; let n = 0; this.stepsEl.replaceChildren(...h.steps.map((s, i) => { const no = h.refused(s), done = h.finished(s) && h.tasks(s).length, k = no && i !== h.stepI ? '–' : ++n, b = btn(`${done ? icon('check', 22) : `<i>${k}</i>`}<span>${esc(s.name)}${no ? `<small>${esc(t('eisen.lieverKort'))}</small>` : ''}</span>`, () => { this.toggleSteps(); h.enter(i); }); if (done) b.classList.add('done'); if (i === h.stepI) b.setAttribute('aria-current', 'step'); return b; })); if (h.onLeave) this.stepsEl.append(el('hr'), btn(`${icon('all', 22)}<span>${t('other')}</span>`, () => { this.toggleSteps(); h.onLeave(); })); if (TELEFOON && h.onWrap) this.stepsEl.append(btn(`${icon('check', 22)}<span>${t('rond.knop')}</span>`, () => { this.toggleSteps(); h.onWrap(); })); }
  showTask() {
    const h = this.h; if (!h.step) return; const k = h.task, need = !h.finished(), text = over(k ? (typeof k.text === 'function' ? k.text() : k.text) : h.refused() && !h.tool ? h.guide.note() : (!h.tasks().length && h.step.zin) || t(h.last ? 'last' : 'done'), h.who), act = k?.act?.() || null, key = text + need + h.last + free() + (act?.text || ''); if (key !== this.nowKey) { if (this.nowP.textContent !== text) { this.nowP.textContent = text; if (TELEFOON) krimp(this.nowP); this.now.classList.remove('pop'); void this.now.offsetWidth; this.now.classList.add('pop'); } this.nowKey = key; this.actB.hidden = !act; if (act) this.actB.innerHTML = `<span>${esc(act.text)}</span>${icon('right', 20)}`; const own = free(); this.nextB.className = need && !own ? 'skip' : 'go'; this.nextB.innerHTML = `<span>${t(need && !own ? 'skip' : h.last ? 'ready' : 'next')}</span>${icon('right', 20)}`; } this.markTiles();
  }
  taskDone() { this.idle = 0; }

  // ---- tools ----
  drawTray() { const h = this.h, D = h.T.tools || {}, ids = (h.step.tools || []).filter(id => D[id] && !D[id].weg); if (h.tool && !ids.includes(h.tool)) ids.push(h.tool); this.tray.replaceChildren(...ids.map(id => { const b = btn(`${art(D[id].icon)}<span>${esc(D[id].name)}</span><span class="pr" hidden><i></i></span>`, () => { this.idle = 0; if (D[id].doe) { h.sfx('ui_tap', 0.5); D[id].doe(); return; } h.setTool(id); }, 'tile'); b.dataset.id = id; b.ondragstart = e => e.preventDefault(); return b; })); this.tray.hidden = !ids.length; this.markTiles(); this.drawTabs(); this.edge?.(); }
  /** Free play: every step of the treatment lies open above the tools, in any order. */
  drawTabs() { const h = this.h, on = (free() || h.T?.tabs) && h.steps.length > 1; this.tabs.hidden = !on; if (on) this.tabs.replaceChildren(...h.steps.map((s, i) => { const b = btn(esc(s.name), () => { h.sfx('ui_tap', 0.4); if (i !== h.stepI) h.enter(i); }); b.setAttribute('aria-pressed', i === h.stepI); return b; })); }
  markTiles() { const h = this.h, k = h.task, want = this.links?.[this.link]?.tool || k?.tool; if (h.T?.zelf && this.links) [...this.chainEl.children].forEach((b, i) => { if (b.dataset.k === 'is') b.className = this.links[i].tool === h.tool ? 'is' : 'roept'; }); this.tray.querySelectorAll('.tile').forEach(b => { const id = b.dataset.id, hint = id === want; b.setAttribute('aria-pressed', id === h.tool); b.classList.toggle('hint', hint); const p = b.querySelector('.pr'), show = !!k && k.tool === id; p.hidden = !show; if (show) p.firstChild.style.width = Math.round(h.goal(k) * 100) + '%'; });
    if (TELEFOON && this.wants !== want) { this.wants = want; const b = want && want !== h.tool && this.tray.querySelector('.tile.hint'), T = this.tray; if (b) requestAnimationFrame(() => { const r = b.getBoundingClientRect(), q = T.getBoundingClientRect(), d = Math.min(0, r.top - q.top - 6) + Math.max(0, r.bottom - q.bottom + 6); if (d) T.scrollBy({ top: d, behavior: this.prefs.calm ? 'auto' : 'smooth' }); }); }   /* the tool that is asked for comes into sight */
  }
  number(n) { this.tray.querySelectorAll('.tile')[n - 1]?.click(); }
  setTool() {
    this.drawTray(); this.buildPanel(); if (!TELEFOON) return; const d = this.h.def; if (d?.settings && !d.model && !d.pose && !d.radius && this.h.choseAt === this.h.t) this.fold(true);   // a tool that is nothing but settings
  }
  buildPanel() {
    const h = this.h, d = h.def, S = d?.settings, P = this.panel; this.rows = null; P.replaceChildren(); if (!S || !Object.keys(S).length) { if (this.pal) this.palette(this.pal); else P.hidden = true; return; } P.hidden = false; P.append(el('div', 'ttl', esc(d.name))); this.rows = {};
    for (const [k, v] of Object.entries(S)) {
      const row = el('div', 'set'); if (v.teken) row.vers = v.teken(row, { get: () => h.set[h.tool][k], sfx: n => h.sfx(n, 0.4) });   /* a setting that draws itself, such as a palette */
      else if (v.options && v.options.some(o => o?.colour || o?.image)) { row.append(el('label', '', `<span>${esc(v.name)}</span><output></output>`)); const g = el('div', 'swatches'); v.options.forEach(o => g.append(this.swatch(o, () => { h.sfx('ui_tap', 0.4); h.setting(k, o.id); }))); row.append(g); }
      else if (v.options) { row.append(el('p', '', esc(v.name))); const s = el('div', 'seg' + (v.options.length > 3 ? ' many' : '')); v.options.forEach(o => { const b = btn(esc(nameOf(o)), () => { h.sfx('ui_tap', 0.4); h.setting(k, idOf(o)); }); b.dataset.v = idOf(o); s.append(b); }); row.append(s); }
      else { const l = el('label', '', `<span>${esc(v.name)}</span><output></output>`), i = el('input'); i.type = 'range'; i.min = v.min; i.max = v.max; i.step = v.step || (v.max - v.min) / 100; i.id = 'host-' + k; l.htmlFor = i.id; i.oninput = () => h.setting(k, +i.value); i.onchange = () => i.blur(); row.append(l, i); }
      this.rows[k] = row; P.append(row); this.wanted(row, h.tool, k, v);
    } if (this.pal) this.palette(this.pal); this.refreshPanel();
  }
  /** What she asked for gets a small mark at that choice: a dot at a colour or a name, a line at a slider. */
  wanted(box, tool, key, v) {
    for (const [a, b, x] of marks()) { if (a !== tool || b !== key) continue; const e = [...box.querySelectorAll('[data-v]')].find(q => q.dataset.v === String(x)), title = t('eisen.merk', { name: this.h.who.name }); if (e) { e.classList.add('wil'); e.title = `${e.title ? e.title + '. ' : ''}${title}`; } else if (v && !v.options && !v.teken && box.querySelector('input')) { const m = el('i', 'wil'), w = el('div', 'schaal'), i = box.querySelector('input'); m.style.setProperty('--x', Math.min(1, Math.max(0, (x - v.min) / (v.max - v.min)))); m.title = title; i.replaceWith(w); w.append(i, m); } }
  }
  text(v, x) { if (v.show) return v.show(x); const st = v.step || (v.max - v.min) / 100, d = st >= 1 ? 0 : st >= 0.1 ? 1 : 2; return `${num(x, d)}${v.unit ? (v.unit === '%' ? '%' : ' ' + v.unit) : ''}`; }
  refreshPanel() { const h = this.h, S = h.def?.settings; if (!S || !this.rows) return; const set = h.set[h.tool]; for (const [k, row] of Object.entries(this.rows)) { const v = S[k]; if (!v) continue; /* a treatment may set things while the panel is still that of the tool before */ if (v.teken) row.vers?.(set[k]); else if (v.options) { row.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === String(set[k]))); const o = row.querySelector('output'); if (o) o.textContent = nameOf(v.options.find(x => idOf(x) === set[k])) || ''; } else { const i = row.querySelector('input'); if (!i) continue; i.value = set[k]; i.style.setProperty('--v', (set[k] - v.min) / (v.max - v.min) * 100 + '%'); row.querySelector('output').textContent = this.text(v, set[k]); } } this.chip?.(); }
  /** Scrolling changes the first setting of the tool in hand. */
  wheel(dir) { const h = this.h, S = h.def?.wheel !== false && h.def?.settings, k = S && (h.def.wheel || Object.keys(S)[0]); if (!k) return false; const v = S[k], now = h.set[h.tool][k]; if (v.options) { const i = v.options.findIndex(o => idOf(o) === now); h.setting(k, idOf(v.options[Math.max(0, Math.min(v.options.length - 1, i + dir))])); } else h.setting(k, now + dir * Math.max(v.step || 0, (v.max - v.min) / 20)); const x = h.set[h.tool][k]; this.label(v.options ? nameOf(v.options.find(o => idOf(o) === x)) : this.text(v, x), null, 0.9, 'wheel'); return true; }

  // ---- pause ----
  over(card) { const e = this.eigen; this.closeOver(); this.eigen = e; const o = this.o = el('div', 'over'); o.append(card); this.r.append(o); card.querySelector('button')?.focus({ preventScroll: true }); return o; }
  closeOver() { this.o?.remove(); this.o = null; this.eigen = false; }
  escape() { if (this.o) this.resume(); else if (!this.stepsEl.hidden) this.toggleSteps(); else if (this.h.tool) this.h.setTool(null); else this.pause(); }
  resume() { this.closeOver(); this.h.paused = false; }
  pause() {
    const h = this.h, P = this.prefs; h.endStroke(true); h.quiet(); h.paused = true; const c = el('div', 'card'); c.append(el('h2', '', t('pause'))); const row = (k, sub, ctl) => { const r = el('div', 'row'); ctl.setAttribute('aria-label', t(k)); r.append(el('div', '', `${t(k)}${sub ? `<small>${t(sub)}</small>` : ''}`), ctl); c.append(r); };
    const slider = k => { const i = el('input'); i.type = 'range'; i.min = 0; i.max = 1; i.step = 0.05; i.value = P[k]; i.style.setProperty('--v', P[k] * 100 + '%'); i.oninput = () => { P[k] = +i.value; i.style.setProperty('--v', P[k] * 100 + '%'); this.volume(); savePrefs(P); }; return i; }, yn = k => { const s = el('div', 'seg'); for (const v of [true, false]) { const b = btn(t(v ? 'on' : 'off'), () => { P[k] = v; s.childNodes.forEach(x => x.setAttribute('aria-pressed', x === b)); this.applyPrefs(); }); b.setAttribute('aria-pressed', P[k] === v); s.append(b); } return s; };
    row('sound', null, slider('sound')); row('music', null, slider('music')); row('help', 'helpSub', yn('help')); row('big', null, yn('big')); row('calm', 'calmSub', yn('calm')); const b = el('div', 'btns'); b.append(btn(t('resume'), () => this.resume(), 'go')); if (TELEFOON && h.onWrap) b.append(btn(t('rond.knop'), () => { this.resume(); h.onWrap(); })); if (h.onLeave) b.append(btn(t('other'), () => { this.resume(); h.onLeave(); })); if (h.onFris) b.append(btn(t('fris.knop'), () => { this.resume(); h.onFris(); })); c.append(b); this.over(c);
  }
  volume() { const a = this.h.audio, P = this.prefs; try { for (const g of ['tools', 'client', 'room', 'ui']) a?.setVolume?.(g, P.sound); a?.setVolume?.('music', P.music); a?.music?.(P.music > 0); } catch (e) { this.h.warn('volume', e); } }

  // ---- every frame ----
  tick(dt, c) {
    if (this.leeg) { this.leeg.tick(dt, !!this.h.stroke || !!this.h.feel?.active); if (this.leeg.on) this.seen?.(); }
    // while the player presses on a spot, only the ring stays: nothing lies over what comes out
    this.away = this.h.feel?.active ? 0.4 : Math.max(0, (this.away || 0) - dt); if (!!this.away !== this.wasAway) { this.wasAway = !!this.away; this.box.classList.toggle('holding', this.wasAway); }
    if (this.swung) { const s = this.prefs.calm ? this.swung : Math.sign(this.swung) * Math.min(Math.abs(this.swung), dt * 2.2); this.swung -= s; this.h.look.orbit(s, 0); } if (this.nudgeT > 0 && (this.nudgeT -= dt) <= 0) this.nudgeEl.classList.remove('on'); if (!this.sayEl.hidden && !this.h.paused && (this.sayT -= dt) <= 0) this.sayEl.hidden = true;
    for (const [id, l] of this.labels) { if ((l.left -= dt) <= 0) { l.el.remove(); this.labels.delete(id); } else this.placeLabel(l); }
    if (TELEFOON && this.labels.size > 1) { const L = [...this.labels.values()].map(l => [l.el, l.el.getBoundingClientRect()]); L.forEach(([e, r], i) => { for (const [, q] of L.slice(0, i)) if (r.left < q.right && q.left < r.right && r.top < q.bottom && q.top < r.bottom) { e.style.transform = `translate(${r.left}px,${q.top > 110 ? q.top - r.height - 4 : q.bottom + 4}px)`; break; } }); }
    // the brush: a circle as big as the tool reaches on her skin
    const d = this.h.def, R = c?.hit && d?.radius ? (typeof d.radius === 'function' ? d.radius(c.set) : d.radius) : 0; this.ring.hidden = !R || !!this.h.feel?.active; if (!this.ring.hidden) { const s = this.h.toScreen(c.hit.point), r = Math.max(5, R * s.scale); this.ring.style.width = this.ring.style.height = r * 2 + 'px'; this.ring.style.transform = `translate(${c.x - r}px,${c.y - r}px)`; this.ring.classList.toggle('down', !!this.h.stroke); }
    if (this.hand) { this.hand.until -= dt; const p = this.hand.at && (typeof this.hand.at === 'function' ? this.hand.at() : this.hand.at); if (this.hand.until <= 0) this.hint(null); else if (p) { const s = this.h.toScreen(p); this.handEl.style.transform = `translate(${s.x}px,${s.y}px)`; } }
  }
}
