// The interface: draws everything around the 3D view. It only reads the game and calls its public functions.
import { t, raw, num } from './text.js';
import { icon, wishArt, handSvg } from './icons.js';
import { TOOLS, GROUPS, COMBS, hasTool, mainOf, tempWord } from '../game/tools.js';
import { CLIPS } from '../game/steps.js';
import { savePrefs } from '../game/prefs.js';
import { BowlPanel } from './bowl.js';
import { bookPage } from './book.js';
import { AANRAAK, TELEFOON } from '../tel/telefoon.js';
import { Leeg, krimp, stap } from '../tel/leeg.js';

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const btn = (html, f, cls) => { const b = el('button', cls, html); b.type = 'button'; b.onclick = e => { b.blur?.(); f(e); }; return b; };
// a button that goes on for as long as it is held, for the settings on a touch screen
const houd = (html, f, cls) => { let t = 0, down = false; const b = el('button', cls, html), los = () => { clearInterval(t); t = 0; }; b.type = 'button'; b.onpointerdown = e => { if (e.button > 0) return; los(); down = true; f(); const t0 = performance.now(); let n = 0; t = setInterval(() => { if (!b.isConnected) return los(); const s = (performance.now() - t0) / 1000 - .36; if (s < 0) return; for (let k = Math.floor(1 + s * 9 + s * s * 5), i = 0; n < k && i < 4; i++) { n++; f(); } }, 40); }; b.onpointerup = b.onpointerleave = b.onpointercancel = los; b.onclick = () => { if (!down) f(); down = false; }; return b; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fmt = (d, v) => (d.value ? d.value(v) : d.of ? t('set.v.' + v) : t('unit.' + d.fmt, { x: num(v, d.step < 1 ? 1 : 0) }));

// her head from above, with eight sides round it; the player stands at the bottom
const arc = (q, r) => { const p = a => `${(r * Math.sin(a)).toFixed(2)} ${(r * Math.cos(a)).toFixed(2)}`, c = q * Math.PI / 4; return `M${p(c - .33)}A${r} ${r} 0 0 0 ${p(c + .33)}`; };
const dialSvg = `<svg viewBox="-24 -24 48 48" aria-hidden="true"><g class="turn">${Array.from({ length: 8 }, (_, q) => `<path d="${arc(q, 19)}"/>`).join('')}<path class="nose" d="M-3.200 8.500L0 13L3.200 8.500Z"/><circle r="10"/></g></svg>`;

export class UI {
  constructor(root, prefs) {
    this.r = root; this.prefs = prefs; const mk = (cls, p = root) => p.appendChild(el('div', cls));
    this.left = mk('left'); this.stepB = btn('', () => this.toggleSteps(), 'stepbtn'); this.left.append(this.stepB); if (globalThis.ResizeObserver) { const seen = new ResizeObserver(() => this.r.style.setProperty('--stepw', this.stepB.offsetWidth + 'px')); seen.observe(this.stepB); } this.stepsEl = mk('steps', this.left); this.stepsEl.hidden = true; this.sayEl = mk('say', this.left); this.sayEl.hidden = true; this.sayEl.setAttribute('aria-live', 'polite'); this.reps = mk('reps', this.left);
    this.topEl = mk('top'); this.undoB = btn(icon('undo', 26) + `<span>${t('ui.undo')}</span>`, () => this.g.undo()); this.undoB.title = t('ui.undoTip'); this.undoB.setAttribute('aria-label', t('ui.undo')); this.pauseB = btn(icon('pause', 26) + `<span>${t('ui.pause')}</span>`, () => this.pause()); this.pauseB.setAttribute('aria-label', t('ui.pause')); this.wrapB = btn(icon('check', 26) + `<span>${t('ui.wrap')}</span>`, () => { this.g.sfx('ui_tap', .5); this.onWrap?.(); }); this.wrapB.title = t('ui.wrapTip'); this.wrapB.setAttribute('aria-label', t('ui.wrap')); this.wrapB.hidden = true; this.topEl.append(this.wrapB, this.undoB, this.pauseB); if (globalThis.ResizeObserver) new ResizeObserver(() => this.r.style.setProperty('--topw', this.topEl.offsetWidth + 'px')).observe(this.topEl);
    this.panel = mk('panel'); this.panel.hidden = true;
    this.now = mk('now'); this.bottom = mk('bottom'); this.dialEl = this.now.appendChild(el('div', 'dial', dialSvg)); this.dialEl.hidden = true; this.nowP = this.now.appendChild(el('p')); this.nowP.setAttribute('aria-live', 'polite'); this.nextB = btn('', () => this.next()); this.actB = btn('', () => { this.g.sfx('ui_tap', .5); const o = this.g.offer(); this.offer(null); o?.run(); this.g.offerAt = 0; }, 'go'); this.actB.hidden = true; this.now.append(this.actB, this.nextB); this.tabs = mk('tabs', this.bottom); this.tabs.hidden = true; this.tray = mk('tray', this.bottom);
    this.viewEl = mk('view'); [['turnL', -1, 'turnL'], ['turnR', 1, 'turnR']].forEach(([i, d, k]) => this.viewBtn(i, k, () => this.turn(d))); [['plus', -.14, 'zoomIn'], ['minus', .14, 'zoomOut']].forEach(([i, d, k]) => this.viewBtn(i, k, () => this.g.safeLook('zoom', d)));
    this.glow = mk('glans'); this.ring = mk('ring'); this.lab = mk('lab'); this.tag = mk('lab tag'); this.beatEl = mk('knot green fills'); this.ring.hidden = this.lab.hidden = this.tag.hidden = this.beatEl.hidden = true;
    this.knots = Array.from({ length: 6 }, () => { const k = mk('knot'); k.hidden = true; return k; }); this.nudgeEl = mk('nudge'); this.nudgeEl.setAttribute('role', 'status'); this.handEl = mk('hand'); this.handEl.innerHTML = `<div>${handSvg}</div>`; this.handEl.hidden = true; this.flashEl = mk('flits');
    this.cx = this.cy = 0; this.idle = 0; this.turning = 0; this.applyPrefs();
    if (AANRAAK) { root.classList.add('vinger'); this.mikEl = mk('mik'); this.mikEl.hidden = true; } this.open = {}; if (TELEFOON) { this.leeg = new Leeg(root, this.tray, this.nowP); this.naamEl = el('small', 'stapnaam'); this.now.prepend(this.naamEl); this.wrapB.remove(); this.setB = btn('', () => { this.g.sfx('ui_tap', .4); this.toon(!this.getoond); }, 'instel'); this.setB.hidden = true; root.insertBefore(this.setB, this.panel); mk('gaan').append(this.actB, this.nextB); this.tray.addEventListener('scroll', () => this.rand2(), { passive: true }); }
  }
  /** Phone: how many pixels the bars and the column take at every side. null on a desk: there the camera keeps its own measures. */
  get rand() {
    if (!TELEFOON) return null; const now = performance.now(); if (this.randV && now < this.randT) return this.randV; this.randT = now + 400; const b = e => e.getBoundingClientRect(), p = b(this.topEl);
    return (this.randV = { top: (p.top || 8) + 60, low: 14, left: (b(this.left).left || 10) + 58, right: Math.max(0, innerWidth - p.right) + 58 });
  }
  // the column fades out where it goes on
  rand2() { const T = this.tray, o = T.scrollTop > 4, n = T.scrollHeight - T.scrollTop - T.clientHeight > 4; T.classList.toggle('op', o); T.classList.toggle('neer', n); }
  attach(game, canvas) { this.g = game; this.canvas = canvas; }
  viewBtn(i, k, f) { const b = btn(icon(i, 28), f); b.title = t('ui.' + k); b.setAttribute('aria-label', t('ui.' + k)); this.viewEl.append(b); }
  applyPrefs() { document.documentElement.classList.toggle('big', this.prefs.big); this.r.classList.toggle('calm', this.prefs.calm); if (!this.prefs.help) this.hint(null); savePrefs(this.prefs); }

  // ---- the client ----
  say(text, sec) { this.sayEl.hidden = false; this.sayEl.innerHTML = `<b>${esc(this.g.who.name)}</b>${esc(text)}`; this.sayEl.style.animation = 'none'; void this.sayEl.offsetWidth; this.sayEl.style.animation = ''; this.sayT = sec + (this.reps.childElementCount ? 60 : .4); }
  hush() { this.sayEl.hidden = true; this.replies(null); }
  replies(list, cb) { this.reps.replaceChildren(...(list || []).map(r => btn(esc(r.text), () => { this.g.sfx('ui_tap', .5); cb(r.id); }))); if (list) { this.stepsEl.hidden = true; this.sayT = 60; } else this.sayT = Math.min(this.sayT || 0, 3); this.repOpen = !!list; }
  // lean: the wish she came in with goes first
  wishes(cb, lean) { if (!cb) return this.reps.replaceChildren(); this.stepsEl.hidden = true; this.sayT = 600; this.reps.replaceChildren(...Object.entries(raw('wishes')).sort((a, b) => (b[0] === lean) - (a[0] === lean)).map(([id, w]) => btn(`${wishArt(id)}<span><b>${w.name}</b><span>${w.sub}</span></span>`, () => { this.g.sfx('ui_tap', .5); cb(id); }, 'wish'))); }

  // ---- steps ----
  showStep(g) { this.browse = null; this.stepB.innerHTML = g.free ? `<small>${t('ui.freeSub')}</small><span class="ttl">${t('ui.free')}</span>${icon('down', 22)}` : `<small>${t('ui.step', { n: g.steps.slice(0, g.stepI + 1).filter(s => s === g.step || !g.refused?.(s)).length, total: g.steps.filter(s => s === g.step || !g.refused?.(s)).length })}</small><span class="ttl">${t('steps.' + g.step.id)}</span>${icon('down', 22)}`; if (TELEFOON) { const w = g.steps.filter(s => s === g.step || !g.refused?.(s)), name = g.free ? t('ui.free') : t('steps.' + g.step.id); if (g.free) { this.stepB.innerHTML = icon('all', 22); this.stepB.style.setProperty('--p', '100%'); this.stepB.setAttribute('aria-label', name); } else stap(this.stepB, w.indexOf(g.step) + 1, w.length, name); this.naamEl.textContent = name; this.leeg.names(3.6); } this.stepB.setAttribute('aria-expanded', 'false'); this.stepsEl.hidden = true; this.group = g.free ? this.group || 'knippen' : null; this.drawTray(); this.showTask(g); }
  toggleSteps() { const g = this.g, open = this.stepsEl.hidden; this.stepB.setAttribute('aria-expanded', open); this.stepsEl.hidden = !open; this.sayEl.style.display = this.reps.style.display = open ? 'none' : ''; if (!open) return; let n = 0; const list = g.steps.map((s, i) => { const no = g.refused?.(s), ts = g.tasksIn(s).filter(k => !k.opt), done = !no && ts.every(k => k.goal(g.s) >= .999), k = no && i !== g.stepI ? '–' : ++n, b = btn(`${done ? icon('check', 22) : `<i>${k}</i>`}<span>${t('steps.' + s.id)}${no ? `<small>${t('ui.lieverKort')}</small>` : ''}</span>`, () => { this.closeSteps(); g.enter(i); }); if (done) b.classList.add('done'); if (!g.free && i === g.stepI) b.setAttribute('aria-current', 'step'); return b; }); const free = btn(`${icon('all', 22)}<span>${g.free ? t('ui.guided') : t('ui.free')}<small>${g.free ? '' : t('ui.freeSub')}</small></span>`, () => { this.closeSteps(); g.setFree(!g.free); }); this.stepsEl.replaceChildren(...list, el('hr'), free); if (TELEFOON && this.onWrap) this.stepsEl.append(btn(`${icon('check', 22)}<span>${t('ui.wrap')}</span>`, () => { this.closeSteps(); this.onWrap(); })); }
  closeSteps() { this.stepsEl.hidden = true; this.stepB.setAttribute('aria-expanded', 'false'); this.sayEl.style.display = this.reps.style.display = ''; }
  showTask(g) {
    const k = g.free ? null : g.task, all = g.tasks, need = all.filter(x => !x.opt).some(x => x.goal(g.s) < .999), last = g.stepI === g.steps.length - 1; const key = g.free ? 'vrij' : k ? k.say?.(g.s) || k.id : g.refused?.(g.step) && !g.tool ? 'liever' : last ? (g.salon ? 'eindeSalon' : 'einde') : 'klaar'; if (key !== this.nowKey) { this.nowKey = key; this.nowP.textContent = t('tasks.' + key); if (TELEFOON) { krimp(this.nowP); this.r.classList.toggle('vrij', !!g.free); } this.now.classList.remove('pop'); void this.now.offsetWidth; this.now.classList.add('pop'); }
    const own = k?.ready?.(g.s); const over = g.free && g.salon; this.nextB.hidden = g.free && !over; this.nextB.className = need && !own && !over ? 'skip' : 'go'; this.nextB.innerHTML = `<span>${own ? t('ui.' + k.readyText) : need && !over ? t('ui.skip') : last || over ? t('load.ready') : t('ui.next')}</span>${icon('right', 20)}`; this.markTiles();
  }
  // what the game can do next, but only when she clicks it: { text } or null, see offer() in game.js
  offer(o) { const x = o?.text || ''; if (x === this.offered) return; this.offered = x; this.actB.hidden = !x; if (x) this.actB.innerHTML = `<span>${esc(x)}</span>${icon('right', 20)}`; }
  refreshSteps() { if (this.g) this.showTask(this.g); }
  next() { if (!this.nextB.hidden) { this.g.sfx('ui_tap', .5); if (this.g.free) this.g.finish(); else if (!this.g.closeTask()) this.g.nextStep(); } }
  taskDone() { this.idle = 0; this.shine(); }

  // ---- tray ----
  drawTray() {
    if (this.sleept) { this.straks = true; return this.markTiles(); }   // a finger is still on a tile: a tile that goes away would take the drag along
    const g = this.g, step = g.step, held = g.tool; let ids = this.group ? Object.keys(TOOLS).filter(k => TOOLS[k].group === this.group && hasTool(k, g.who)) : [...step.tools]; if (!this.group && step.id === 'stylen' && g.s.wet > .35) ids.unshift('fohn'); if (!this.group && held && !ids.includes(held)) ids.push(held);
    this.tabs.hidden = !this.group; if (this.group) this.tabs.replaceChildren(...GROUPS.map(n => { const b = btn(t('groups.' + n), () => { this.group = n; this.lijst = false; this.drawTray(); }); b.setAttribute('aria-pressed', n === this.group); return b; })); if (TELEFOON) this.tabs.hidden ||= !this.lijst;
    const kop = TELEFOON && this.group ? [btn(`${icon('all', 21)}<span>${t('groups.' + this.group)}</span>`, () => { this.lijst = !this.lijst; this.drawTray(); }, 'tile groep')] : []; kop[0]?.setAttribute('aria-expanded', !!this.lijst); const tiles = ids.map(id => { const b = btn(`${icon(id)}<span>${t('tools.' + id)}</span><span class="pr" hidden><i></i></span>`, () => { this.idle = 0; g.setTool(id); }, 'tile'); b.dataset.id = id; this.dragOut(b, id); return b; });
    if (!g.free && step.id !== 'welkom') tiles.push(btn(`${icon(this.group ? 'close' : 'all', 30)}<span>${t(this.group ? 'ui.less' : 'ui.all')}</span>`, () => { this.group = this.group ? null : (TOOLS[g.tool || step.tools[0]]?.group || 'wassen'); this.lijst = !!this.group; this.drawTray(); }, 'tile all')); tiles.unshift(...kop); if (TELEFOON && this.group && !g.free) tiles.splice(1, 0, tiles.pop()); this.tray.replaceChildren(...tiles); this.tray.hidden = !tiles.length; this.markTiles(); if (TELEFOON && held + this.group !== this.rolde) { this.rolde = held + this.group; this.tray.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' }); } if (TELEFOON) this.rand2();
  }
  // A tool may also be dragged from the tray straight onto her: that is the first thing people try.
  dragOut(b, id) {
    // By finger the column scrolls up and down (that is the browser's own work, and it ends the press); a drag towards her takes the tool along.
    if (AANRAAK) {
      b.onpointerdown = e => {
        if (e.button > 0 || this.sleept) return; const x = e.clientX, y = e.clientY, A = new AbortController(), o = { capture: true, signal: A.signal }; let mee = false; this.sleept = true;
        const af = () => { A.abort(); this.sleept = false; if (this.straks) { this.straks = false; requestAnimationFrame(() => this.drawTray()); } };
        addEventListener('pointermove', m => { if (mee || m.pointerId !== e.pointerId) return; const dx = m.clientX - x, dy = m.clientY - y; if (Math.hypot(dx, dy) < 14 || (TELEFOON && Math.abs(dy) > Math.abs(dx) * 1.4)) return; mee = true; this.idle = 0; this.hint(null); try { this.r.setPointerCapture(m.pointerId); } catch { /* made up touches have no capture */ } this.input?.carry(m, id); }, o);
        for (const n of ['pointerup', 'pointercancel']) addEventListener(n, m => { if (m.pointerId === e.pointerId) { if (mee) b.dataset.mee = performance.now(); af(); } }, o);
      };
      b.addEventListener('click', e => { if (performance.now() - (b.dataset.mee || -1e9) < 400) e.stopImmediatePropagation(); }, true); b.ondragstart = e => e.preventDefault(); return;
    }
    b.onpointerdown = e => { if (e.button > 0) return; const x = e.clientX, y = e.clientY, off = () => { removeEventListener('pointermove', move, true); removeEventListener('pointerup', off, true); removeEventListener('pointercancel', off, true); }, move = m => { if (m.pointerId !== e.pointerId || Math.hypot(m.clientX - x, m.clientY - y) < 16) return; off(); this.idle = 0; this.hint(null); this.input?.carry(m, id); }; addEventListener('pointermove', move, true); addEventListener('pointerup', off, true); addEventListener('pointercancel', off, true); };
    b.ondragstart = e => e.preventDefault();
  }
  markTiles() { const g = this.g, k = g.free ? null : g.task; this.tray.querySelectorAll('.tile[data-id]').forEach(b => { const id = b.dataset.id, hint = k?.tool === id; b.setAttribute('aria-pressed', id === g.tool); b.classList.toggle('hint', hint); const p = b.querySelector('.pr'); p.hidden = !hint; if (hint) p.firstChild.style.width = Math.round(k.goal(g.s) * 100) + '%'; }); }
  number(n) { const T = this.tray.hidden ? [] : this.tray.querySelectorAll('.tile'); (T.length ? T : this.reps.querySelectorAll('button'))[n - 1]?.click(); }
  setTool(id) { this.g.L?.client?.hands?.(!!id); this.drawTray(); this.lab.hidden = true; this.buildPanel(id); }

  // ---- settings of the tool in hand ----
  buildPanel(id) {
    const g = this.g, d = TOOLS[id]; this.bowl?.stop(); this.bowl = null; if (TELEFOON) document.documentElement.classList.toggle('tel-open', d?.panel === 'bowl'); this.panel.className = 'panel'; this.rows = {}; this.toon(false); if (this.setB) this.setB.hidden = true; if (!d || (!d.set && d.panel !== 'bowl')) { this.panel.hidden = true; return; } this.panel.hidden = false; this.panel.replaceChildren(el('div', 'ttl', d.panel === 'bowl' ? t('bowl.title') : t('tools.' + id)));
    if (d.panel === 'bowl') { this.panel.classList.add('bowl'); this.bowl = new BowlPanel(this.panel, g); return; }
    for (const [k, v] of Object.entries(d.set)) {
      if (v.needs && !g.who[v.needs]) continue;
      const row = el('div', 'set' + (k === 'temp' ? ' temp' : '')); if (v.act) { const b = btn(t('set.' + k), () => v.act(g), v.primary ? 'go pbtn' : 'pbtn'); row.append(b); }
      else if (v.of) { row.append(el('p', '', t('set.' + k))); const s = el('div', 'seg'); if (v.cols) { s.style.gridAutoFlow = 'row'; s.style.gridTemplateColumns = `repeat(${v.cols}, 1fr)`; } if (v.value) row.firstChild.append(el('output')); v.of.forEach(o => { const b = btn(v.name ? v.name(o) : t('set.v.' + o), () => { g.sfx('ui_tap', .4); g.setting(k, o, id, true); if (id === 'puntkam') { g.snap(); g.setPart(o); } }); b.dataset.v = o; s.append(b); }); row.append(s); }
      else { const l = el('label', '', `<span>${t('set.' + k)}</span><output></output>`), i = el('input'); i.type = 'range'; i.min = v.min; i.max = v.max; i.step = v.step; i.id = 'set-' + k; l.htmlFor = i.id; i.oninput = () => g.setting(k, +i.value); i.onchange = () => i.blur(); row.append(l, AANRAAK ? this.duim(id, k, v, i) : i); }
      if (TELEFOON && v.of?.length > 5) { row.classList.add('lang'); row.append(this.duim(id, k, v)); }
      this.rows[k] = row; this.panel.append(row);
    } if (TELEFOON) { this.meer = btn('', () => { this.open[id] = !this.open[id]; this.vouw(); }, 'meer'); this.panel.append(this.meer); }
    this.refreshPanel(); if (TELEFOON && Object.values(d.set).some(v => v.act)) this.toon(true);   // something to press belongs in sight
  }
  /** Phone: the settings lie folded behind one small button that says how the tool is set. */
  toon(on) { if (!TELEFOON || !!this.getoond === !!on) return; this.getoond = !!on; this.r.classList.toggle('toon', this.getoond); this.setB?.setAttribute('aria-expanded', this.getoond); }
  chip(top) {
    const id = this.g.tool, S = TOOLS[id]?.set || {}, k = [mainOf(id, this.g.s.set[id]), ...top].find(k => this.rows[k] && !this.rows[k].hidden && !S[k]?.act), r = this.rows[k], s = !r ? '' : (S[k].of ? r.querySelector('.seg [aria-pressed=true]')?.textContent : r.querySelector('output')?.textContent) || '', act = Object.keys(this.rows).find(q => S[q]?.act), text = s || (act ? this.rows[act].textContent : t('ui.meerStand'));
    this.setB.hidden = false; if (this.setB.dataset.t === text) return; this.setB.dataset.t = text; this.setB.innerHTML = `<span class="r"><b>${esc(text)}</b></span>`; this.setB.setAttribute('aria-label', `${t('ui.meerStand')}: ${text}`);
  }
  // minus and plus for the thumb, with the slider in between when there is one
  duim(id, k, v, i) {
    const g = this.g, stap = d => { if (g.tool !== id) return; const st = g.s.set[id]; if (v.of) { const n = v.of.indexOf(v.near ? v.near(st[k]) : st[k]) + d; if (v.of[n] !== undefined) g.setting(k, v.of[n], id, true); } else g.setting(k, st[k] + d * v.step); g.sfx('ui_tap', .25); }, r = el('div', i ? 'duim' : 'duim stap'), a = houd(icon('minus', 24), () => stap(-1), 'rond'), b = houd(icon('plus', 24), () => stap(1), 'rond');
    a.setAttribute('aria-label', t('ui.minder')); b.setAttribute('aria-label', t('ui.meer')); r.append(a, i || el('output'), b); return r;
  }
  // Phone: beside the column stand only the one or two settings that matter most for this tool; the arrow opens the others. It stays the way the player left it.
  vouw() {
    const g = this.g, id = g.tool, P = this.panel; if (!TELEFOON || !this.meer || !this.rows || !TOOLS[id]?.set) return; const st = g.s.set[id], m = mainOf(id, st), top = { kam: g.hair.short() ? ['richting'] : [m], schaar: ['soort', m], tondeuse: ['manier', m], kwast: ['deel', m], twist: ['manier', m], krultang: [m], wax: ['pasta', m], wekker: ['minuten', 'go'] }[id] || [m || Object.keys(this.rows)[0]];
    let more = false; for (const [k, r] of Object.entries(this.rows)) { const in1 = top.includes(k); r.classList.toggle('extra', !in1); more ||= !in1 && !r.hidden; } const open = !!this.open[id] && more; P.classList.toggle('dicht', !open); document.documentElement.classList.toggle('tel-open', open); this.meer.hidden = !more; const x = open ? 'open' : 'dicht'; if (this.meer.dataset.x !== x) { this.meer.dataset.x = x; this.meer.innerHTML = `<span>${t(open ? 'ui.less' : 'ui.meerStand')}</span>${icon('down', 18)}`; this.meer.setAttribute('aria-expanded', open); } this.chip(top);
  }
  refreshPanel() { const g = this.g, id = g.tool, d = TOOLS[id]; if (!d?.set || !this.rows) return; const st = g.s.set[id]; for (const [k, row] of Object.entries(this.rows)) { const v = d.set[k]; if (!v) continue; row.hidden = !!v.when && !v.when(st, g); if (v.of) { const at = String(v.near ? v.near(st[k]) : st[k]); row.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === at)); if (v.value) row.querySelectorAll('output').forEach(o => { o.textContent = o.closest('.stap') && v.name ? `${v.name(+at)}  ·  ${v.value(+at)}` : v.value(+at); }); } else if (!v.act) { const i = row.querySelector('input'); i.value = st[k]; i.style.setProperty('--v', (st[k] - v.min) / (v.max - v.min) * 100 + '%'); row.querySelector('output').textContent = k === 'temp' ? `${fmt(v, st[k])} ${raw('set.tempWord')[tempWord(st[k])].toLowerCase()}` : fmt(v, st[k]); } } this.vouw(); }
  flashMain() { const g = this.g, r = this.rows?.[mainOf(g.tool, g.s.set[g.tool])]; if (r) { r.classList.remove('flash'); void r.offsetWidth; r.classList.add('flash'); } if (this.setB) { this.setB.classList.remove('flash'); void this.setB.offsetWidth; this.setB.classList.add('flash'); } const v = TOOLS[g.tool].set[mainOf(g.tool, g.s.set[g.tool])]; if (!v || ['schaar', 'krul', 'vorm'].includes(g.tool)) return; this.cursorLabel(fmt(v, g.s.set[g.tool][mainOf(g.tool, g.s.set[g.tool])])); this.labT = .9; }

  // ---- pointer ----
  cursor(c, css) { if (AANRAAK) { const m = this.mikEl, on = !!c?.mik; m.hidden = !on; if (on) { m.style.transform = `translate(${c.x}px,${c.y}px)`; m.style.setProperty('--w', Math.max(0, (this.input?.wijk || 0) - 24) + 'px'); } if (c?.r) c.r = Math.max(c.r, c.mik ? 17 : 36); } this.canvas.style.cursor = css || 'default'; this.ring.hidden = !c || !c.r; if (c) { this.cx = c.x; this.cy = c.y; if (c.r) { this.ring.style.width = this.ring.style.height = c.r * 2 + 'px'; this.ring.style.transform = `translate(${c.x - c.r}px,${c.y - c.r}px)`; } this.ring.classList.toggle('down', !!c.down); this.fill(this.ring, c.k); } else this.lab.hidden = true; this.placeLab(); }
  // the thin ring fills while the work goes on, and turns green when this spot is done
  fill(e, k) { const v = k == null ? -1 : Math.round(Math.min(1, k) * 100) / 100; if (e.k === v) return; e.k = v; e.classList.toggle('fills', v >= 0); e.classList.toggle('green', v >= 1); if (v >= 0) e.style.setProperty('--k', v); }
  beat() { const e = this.ring; e.classList.remove('beat'); void e.offsetWidth; e.classList.add('beat'); }
  // the short light over what is finished
  // something small is done, right here: a green ring that lets go, the same as at a knot
  beat(p) { if (this.prefs.calm || !this.input || !p) return; const s = this.input.toScreen(p), e = this.beatEl; if (s.z > 1) return; e.hidden = false; e.style.transform = `translate(${s.x}px,${s.y}px)`; e.style.setProperty('--k', 1); e.classList.remove('beat'); void e.offsetWidth; e.classList.add('beat'); this.beatT = .55; }
  shine() { const g = this.g; if (this.prefs.calm || g.onFloor || !this.input) return; const p = this.input.toScreen(g.headC.clone().setY(g.headC.y - .03)), R = Math.min(innerHeight * .5, Math.max(170, this.input.px(.24, g.headC))), e = this.glow; e.style.width = e.style.height = R * 2 + 'px'; e.style.transform = `translate(${p.x - R}px,${p.y - R}px)`; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  placeLab() { if (AANRAAK) { if (this.lab.hidden) return; const w = this.lab.offsetWidth, M = this.rand, hoog = (this.input?.wijk || 0) > 12 ? 62 : 104; this.lab.style.transform = `translate(${Math.max((M?.left || 0) + 8, Math.min(innerWidth - (M?.right || 0) - w - 8, this.cx - w / 2))}px,${Math.max((M?.top || 66) - 6, this.cy - hoog)}px)`; return; } if (!this.lab.hidden) this.lab.style.transform = `translate(${Math.min(innerWidth - 210, this.cx + 22)}px,${this.cy - 48}px)`; }
  cursorLabel(s) { if (this.labT > 0 && !s) return; this.lab.hidden = !s; if (s && this.lab.textContent !== s) this.lab.textContent = s; this.placeLab(); }
  nudge(s) { this.nudgeEl.textContent = s; if (TELEFOON) krimp(this.nudgeEl, 30); this.nudgeEl.classList.add('on'); this.nudgeT = 2.2; this.nudgeHeld = 0; }   // the time to read it begins when the button is let go

  // ---- the moving hand ----
  hint(id, gesture) { if (!id || !this.prefs.help) { this.handEl.hidden = true; this.hand = null; return; } this.hand = { gesture, at: 'head', until: 12 }; this.handEl.className = 'hand ' + gesture; this.handEl.hidden = false; }
  touched() { this.idle = 0; if (this.hand?.at === 'tile') this.hint(null); }
  // The hand points at the thing the instruction names: a slider, a tube, the bowl, the golden line, a knot, a twist. Otherwise it shows the stroke on her hair. null: nothing left to show.
  handAt(input) {
    const h = this.hand, g = this.g, s = g.s, k = g.task?.id, id = g.tool, box = (e, fx, fy, gesture) => { const r = e?.getBoundingClientRect(); return r?.width ? { x: r.left + r.width * fx, y: r.top + r.height * fy, gesture } : null; }, at = (p, gesture) => { const q = input.toScreen(p); return { x: q.x, y: Math.min(innerHeight - (TELEFOON ? 84 : 200), q.y), gesture }; }, V = p => g.headC.clone().fromArray(p);
    if (h.at === 'tile') { const e = this.tray.querySelector('.tile.hint'), r = e?.getBoundingClientRect(); return r ? { x: r.right - 16, y: r.top + r.height * .52 } : null; }
    if (id === 'kom') return Object.values(s.bowl.parts || {}).some(Boolean) ? (s.bowl.stirred > .05 || !input.bowlAt ? null : at(input.bowlAt, 'circle')) : box(this.panel.querySelectorAll('.tubes button')[4], .8, .55, 'tap');
    if (id === 'wekker') return s.dye.waited || g.waiting ? null : box([...this.panel.querySelectorAll('button')].at(-1), .8, .6, 'tap');
    if (id === 'douche' && k === 'temp') { const v = TOOLS.douche.set.temp, q = box(this.rows?.temp?.querySelector('input'), (s.set.douche.temp - v.min) / (v.max - v.min), .5, 'side'); if (q) return q; if (this.setB) return box(this.setB, .5, .6, 'tap'); }
    if (id === 'schaar' && g.cutting.brow) return at(g.cutting.brow.m, 'side'); if (g.shape.holds && g.shape.tag) return at(g.shape.tag, 'down');
    if (id === 'twist' && s.set.twist.manier === 'los' && s.twists.length) { const c = g.camera.position, x = s.twists.map(q => [V(q.p).distanceTo(c), q]).sort((a, b) => a[0] - b[0])[0][1]; return at(V(x.p), 'tap'); }
    if (k === 'ontwar' && COMBS.includes(id)) { let b = null; this.knots.forEach((e, i) => { const q = s.tangles[i]; if (!e.hidden && q?.p && q.v > 0 && (!b || q.y < b.y)) b = q; }); if (b) return at(V(b.p), 'down'); }
    if (id === 'punten') { const f = g.stop === 'front' && s.n.fringe; return at(f ? g.headC.clone().setY(g.cutting.browY()).addScaledVector(g.cam.fwd, -.11) : g.headC.clone().setY(g.cutting.ends() + .03).addScaledVector(g.cam.right, .06).addScaledVector(g.cam.fwd, -.1), 'side'); }
    const q = g.headC.clone(), a = TOOLS[id]?.area, up = g.stop === 'wash' || g.stop === 'top'; if (a === 'floor') q.set(0, .02, .25); else if (a === 'neck') q.y -= .14; else if (k === 'capeaf') q.y -= .3; else if (!up && g.who.shape && a !== 'cape' && !['cape', 'spiegel', 'stoel', 'camera'].includes(id)) { q.addScaledVector(g.cam.right, .1); q.y += .05; } else if (!up) { q.addScaledVector(g.cam.right, .035); q.y -= id === 'schaar' ? .2 : .1; if (id === 'schaar' && s.guide != null && s.set.schaar.soort === 'recht') q.y = s.guide; }
    const p = input.toScreen(q); return { x: p.x, y: Math.min(innerHeight - (TELEFOON ? 110 : 250), p.y), gesture: h.gesture };
  }
  placeHand(input) { const h = this.hand; if (!h) return; const q = this.handAt(input); if (!q) return this.hint(null); if (q.gesture && q.gesture !== h.now) { h.now = q.gesture; this.handEl.className = 'hand ' + q.gesture; h.until = Math.max(h.until, 9); } this.handEl.style.transform = `translate(${q.x}px,${q.y}px)`; }

  // ---- turning ----
  // what is free between the instruction bar and the tray, in pixels
  band() { const a = this.now.getBoundingClientRect(), b = this.tray.getBoundingClientRect(), u = innerHeight; return { top: a.height && a.bottom < u / 2 ? a.bottom : 0, low: b.height && b.top > u / 2 ? b.top : u }; }
  turn(d) { this.turning += d * Math.PI / 4; this.g.sfx('ui_tap', .3); }
  undoCount(n) { this.undoB.disabled = !n; }
  quietMode(on) { this.r.classList.toggle('quiet', on); }
  flash() { this.flashEl.classList.remove('on'); void this.flashEl.offsetWidth; this.flashEl.classList.add('on'); }

  // ---- overlays ----
  over(card, low) { this.closeOver(); const o = this.o = el('div', 'over' + (low ? ' low' : '')); o.append(card); this.r.append(o); card.querySelector('button')?.focus({ preventScroll: true }); return o; }
  closeOver() { this.o?.remove(); this.o = null; this.isPause = false; this.wayBack = null; }
  escape() { if (this.o) { if (this.isPause) this.resume(); else if (this.wayBack) this.wayBack(); else this.closeOver(); } else if (!this.stepsEl.hidden) this.closeSteps(); else if (this.g.tool) this.g.setTool(null); else this.pause(); }
  resume() { this.closeOver(); this.g.paused = false; }
  pause() {
    const g = this.g, P = this.prefs; g.endStroke(true); g.quiet(); g.paused = true; const c = el('div', 'card'); c.append(el('h2', '', t('ui.pause'))); const row = (k, sub, ctl) => { const r = el('div', 'row'), l = el('div', '', `${t('ui.' + k)}${sub ? `<small>${t('ui.' + sub)}</small>` : ''}`); ctl.setAttribute('aria-label', t('ui.' + k)); r.append(l, ctl); c.append(r); };
    const slider = (key, f) => { const i = el('input'); i.type = 'range'; i.min = 0; i.max = 1; i.step = .05; i.value = P[key]; i.style.setProperty('--v', P[key] * 100 + '%'); i.oninput = () => { P[key] = +i.value; i.style.setProperty('--v', P[key] * 100 + '%'); f(); savePrefs(P); }; return i; };
    const seg = (key, opts, f) => { const s = el('div', 'seg'); s.setAttribute('role', 'group'); opts.forEach(([v, n]) => { const b = btn(n, () => { P[key] = v; s.childNodes.forEach(x => x.setAttribute('aria-pressed', x === b)); this.applyPrefs(); f?.(); }); b.setAttribute('aria-pressed', P[key] === v); s.append(b); }); return s; }; const yn = [[true, t('ui.on')], [false, t('ui.off')]];
    row('sound', null, slider('sound', () => this.onVolume?.())); row('music', null, slider('music', () => this.onVolume?.())); row('help', 'helpSub', seg('help', yn, () => { if (P.help) P.seen = {}; })); row('big', null, seg('big', yn)); row('calm', 'calmSub', seg('calm', yn)); row('quality', 'qualitySub', seg('quality', Object.entries(raw('ui.q')), () => this.onQuality?.()));
    const b = el('div', 'btns'), again = this.onLeave ? btn(t('ui.toSalon'), () => { this.resume(); this.onLeave(); }) : btn(t('ui.restart'), () => { if (again.dataset.sure || this.book?.list.length > 1) { this.resume(); this.newOne(); } else { again.dataset.sure = 1; again.textContent = t('ui.restartSure'); } }); b.append(btn(t('ui.resume'), () => this.resume(), 'go'), again); if (this.onFris) b.append(btn(t('ui.fresh'), () => { this.resume(); this.onFris(); })); if (TELEFOON && this.onWrap) again.before(btn(t('ui.wrap'), () => { this.resume(); this.onWrap(); })); c.append(b); this.over(c); this.isPause = true;
  }
  async photo(before, after, line) {
    const pic = async p => { try { if (p instanceof Blob) { p = URL.createObjectURL(p); } if (typeof p === 'string') { const i = new Image(); i.src = p; return i; } if (p instanceof HTMLCanvasElement || p instanceof HTMLImageElement) return p.cloneNode ? copy(p) : p; if (p && typeof ImageBitmap !== 'undefined' && p instanceof ImageBitmap) return copy(p); if (p?.canvas) return copy(p.canvas); } catch { /* fall through to an empty print */ } return el('canvas'); }, copy = s => { const c = el('canvas'); c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); return c; };
    const c = el('div', 'card prints'), two = el('div', 'two'); for (const [p, k] of [[before, 'before'], [after, 'after']]) { const f = el('figure'), i = await pic(p); i.setAttribute('aria-label', t('photo.' + k)); f.append(i, el('figcaption', '', t('photo.' + k))); two.append(f); } const b = el('div', 'btns'); b.append(btn(t('photo.close'), () => this.closeOver(), 'go'), btn(t('photo.again'), () => { this.closeOver(); this.g.setTool('camera'); })); c.append(two, el('p', '', esc(line)), b); this.over(c);
  }
  // the card at the end: her photo, and what was done today in her own words. No marks, no stars.
  end(happy, photo, rows = []) {
    const c = el('div', 'card end'), side = el('div', 'txt'); if (photo?.width) { const k = el('canvas'); k.width = 480; k.height = 600; const w = photo.width * .86, h = w * 1.25; try { k.getContext('2d').drawImage(photo, (photo.width - w) / 2, photo.height * .05, w, h, 0, 0, 480, 600); const f = el('figure'); f.append(k); c.append(f); } catch { /* then without a picture */ } }
    side.append(el('h2', '', t(happy ? 'end.title' : 'end.titleSoft'))); if (rows.length) { const d = el('dl'); for (const [k, v] of rows) d.append(el('dt', '', k === 'said' ? this.g.who.name : t('end.' + k)), el('dd', '', esc(v[0].toUpperCase() + v.slice(1)))); side.append(d); }
    const b = el('div', 'btns'); b.append(btn(t('end.new'), () => { this.closeOver(); this.newOne(); }, 'go'), btn(t('end.go'), () => { this.closeOver(); this.g.s.revealed = false; this.g.setFree(true); })); side.append(b); c.append(side); this.over(c).classList.add('foot');
  }
  // the next appointment: straight on with one client, otherwise the book. book = { list, visits, chairs, open(client, fresh) } is set by main.js
  newOne() {
    const B = this.book, g = this.g; if (!B || B.list.length < 2) return g.again(); g.paused = true; g.quiet(); const me = g.who.id, on = () => { this.closeOver(); g.paused = false; }, chairs = { ...B.chairs }; if (g.running) chairs[me] = { at: g.at, step: g.stepI, free: g.free }; else delete chairs[me];
    this.over(bookPage({ list: B.list, visits: B.visits, chairs, now: me, title: t('book.next'), pick: (c, fresh) => { if (c.id === me && g.running && !fresh) return on(); this.closeOver(); if (c.id === me) g.again(); else B.open(c, fresh); }, back: on })).classList.add('desk'); this.wayBack = on;
  }
  waiting(w) {
    this.r.classList.toggle('waits', !!w);
    if (!w) { this.waitEl?.remove(); this.waitEl = null; this.r.classList.remove('quiet'); return; } if (!this.waitEl) { const e = this.waitEl = el('div', 'wait', `<span class="ttl">${t('wait.title')}</span><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="#fffaf4"/><path class="pie" fill="#f4cd84"/><g stroke="#2a0f18" stroke-linecap="round">${Array.from({ length: 12 }, (_, i) => `<path d="M60 14v6" stroke-width="3" transform="rotate(${i * 30} 60 60)"/>`).join('')}<path class="hh" d="M60 60V38" stroke-width="5"/><path class="mm" d="M60 60V22" stroke-width="3.500"/></g><circle cx="60" cy="60" r="4" fill="#2a0f18"/></svg><output></output>`); e.append(btn(t('set.stop'), () => this.g.endWait())); this.r.append(e); }
    const a = w.done * 6 + (this.prefs.calm ? 0 : 0), left = Math.ceil(w.min - w.done), A = w.min * 6 * Math.PI / 180, p = x => `${60 + 46 * Math.sin(x)} ${60 - 46 * Math.cos(x)}`, q = a * Math.PI / 180; this.waitEl.querySelector('.mm').setAttribute('transform', `rotate(${a} 60 60)`); this.waitEl.querySelector('.hh').setAttribute('transform', `rotate(${120 + a / 12} 60 60)`); this.waitEl.querySelector('.pie').setAttribute('d', left > 0 ? `M60 60L${p(q)}A46 46 0 ${A - q > Math.PI ? 1 : 0} 1 ${p(A)}Z` : ''); this.waitEl.querySelector('output').textContent = t('wait.left', { x: left });
  }

  // which sides of her head are done: gold is done, the bottom is the side you are looking at
  drawDial() {
    const g = this.g, l = g.paused || g.waiting ? null : g.dial(); if (this.dialEl.hidden !== !l) this.dialEl.hidden = !l; if (!l) return; const P = this.dialEl.querySelectorAll('path'), p = g.camera.position, h = g.headC, me = (Math.atan2(p.x - h.x, p.z - h.z) - (g.coverKey ? g.s.chair || 0 : 0)) * 180 / Math.PI;
    this.dialEl.querySelector('.turn').setAttribute('transform', `rotate(${me.toFixed(1)})`); l.forEach((v, q) => { const e = P[q]; e.style.display = v == null ? 'none' : ''; if (v != null) { e.style.stroke = v > .72 ? '#f4cd84' : v > .04 ? '#c08a5e' : ''; e.style.strokeWidth = v > .72 ? 5.5 : 4; } });
  }

  // ---- every frame ----
  tick(dt, input) {
    if (AANRAAK) { const w = input?.mode === 'stroke' || input?.mode === 'carry'; if (this.leeg) { this.leeg.tick(dt, w); if (w && this.getoond) this.toon(false); } else if (w !== this.werkt) { this.werkt = w; this.r.classList.toggle('werkt', w); } }   // what lies in the picture steps aside while the hand is at work
    const g = this.g, rs = this.turning ? 0 : g.cutting.restSide(); if (rs !== this.rs) { this.rs = rs; this.viewEl.children[0].classList.toggle('hint', rs < 0); this.viewEl.children[1].classList.toggle('hint', rs > 0); }
    // the golden line carries its own label, so line, label and slider can be compared without pointing at anything
    const round = g.shape.holds, q = round ? !g.paused && g.shape.tag : g.tool === 'schaar' && g.task !== CLIPS && !g.paused && !g.stroke && (this.lab.hidden || !g.cutting.snapped) && g.cutting.tag; this.tag.hidden = !q; if (q) { const s = input.toScreen(q), x = g.s.set.schaar.eraf, txt = round ? g.shape.label() : t('unit.off', { x: num(x, 1) }); if (this.tag.textContent !== txt) this.tag.textContent = txt; const M = this.rand; this.tag.style.transform = M ? `translate(${Math.min(innerWidth - M.right - this.tag.offsetWidth - 8, s.x - 24)}px,${Math.max(M.top - 8, s.y - 44)}px)` : `translate(${Math.min(innerWidth - (s.y < 330 ? 400 : 150), s.x - 24)}px,${Math.max(92, s.y - 50)}px)`; }
    if (this.turning) { const s = this.prefs.calm ? this.turning : Math.sign(this.turning) * Math.min(Math.abs(this.turning), dt * 2.4); this.turning -= s; g.orbit(-s, 0); }
    if (!input?.mode) this.nudgeHeld = 9; if (this.nudgeT > 0 && (this.nudgeHeld += dt) > 6 && (this.nudgeT -= dt) <= 0) this.nudgeEl.classList.remove('on'); if (this.beatT > 0 && (this.beatT -= dt) <= 0) this.beatEl.hidden = true; if (this.labT > 0 && (this.labT -= dt) <= 0) this.lab.hidden = true; if (!g.paused && !this.sayEl.hidden && (this.sayT -= dt) <= 0) this.sayEl.hidden = true;
    if ((this.dT = (this.dT || 0) + dt) > .09) { this.dT = 0; this.drawDial(); }
    if ((this.mT = (this.mT || 0) + dt) > .1) { this.mT = 0; if (g.stroke || g.s.tangles.length) this.markTiles(); }
    // no tool yet: after a while the hand points at the lit one
    if (!g.paused && !g.tool && !g.waiting && !g.revealing && !this.o && g.task?.tool) { this.idle += dt; if (this.idle > 3.5 && !this.hand && this.prefs.help) { this.hand = { gesture: 'tap', at: 'tile', until: 9 }; this.handEl.className = 'hand tap'; this.handEl.hidden = false; } } else if (this.hand?.at === 'tile') this.hint(null);
    if (this.hand) { this.hand.until -= dt; if (this.hand.until <= 0) { this.hint(null); this.idle = -20; } else this.placeHand(input); }
    const clips = !g.paused && !g.stroke && (g.task === CLIPS || g.tool === 'klem') ? g.s.clips : null, show = COMBS.includes(g.tool) && !g.paused && !clips?.length; let lowest = null; if (show) g.s.tangles.forEach(k => { if (k.v > 0 && k.p && (!lowest || k.y < lowest.y)) lowest = k; }); this.knots.forEach((e, i) => { const k = clips?.length ? clips[i] : show && g.s.tangles[i], out0 = !!k && !clips?.length && g.freed?.k === k && g.t - g.freed.t < .55; if (!k || (k.v <= 0 && !out0) || !k.p) { e.hidden = true; return; } if (!clips?.length) { this.fill(e, out0 ? 1 : k.v < 1 ? 1 - k.v : null); if (e.classList.contains('beat') !== out0) e.classList.toggle('beat', out0); } else if (e.k >= 0) this.fill(e, null); const p = clips?.length ? g.clipPos(k) : g.headC.clone().fromArray(k.p), out = p.clone().sub(g.headC).setY(0).normalize(), cam = g.camera.position.clone().sub(p).normalize(); if (out.dot(cam) < .1) { e.hidden = true; return; } const s = input.toScreen(p); e.hidden = false; e.style.transform = `translate(${s.x}px,${s.y}px)`; const lab = clips?.length ? t('clip') : k === lowest && !out0 ? t('knot') : ''; if (e.dataset.lab !== lab) { e.dataset.lab = lab; e.innerHTML = lab && `<span>${lab}</span>`; } });
  }
}
