// The thumbs of whoever walks through the salon on a phone. Only made where there are fingers (zaak.js); the Mac has keys for all of this.
//   left, below    the little stick: how far it is pushed is how fast you walk, any direction; pushed to its edge you walk on briskly. It comes to where the thumb lands, anywhere in the lower left corner,
//                  for nobody looks at his thumb; a short tap there is a tap on the picture. The outermost edges are of the phone itself (back, and the bar below): there it does not begin.
//   right, below   one gold button for what you are looking at (E on the Mac)          left, above: pause (Escape)
// The rest of the picture is for looking round (lopen.js). The stick keeps its own finger, so both thumbs work at the same time.
import S from '../salon/strings.nl.js';
import { AANRAAK } from '../tel/telefoon.js';
import { W } from './woorden.nl.js';

if (AANRAAK) S.zaak.lopen = W.tel.uitleg;   // what the salon says the first time you walk in

const RAND = { links: 20, onder: 24 }, VOET = 58, ARM = 44, STIL = 0.10, STEVIG = 0.86, VLUG = 1.7, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const HAND = '<svg viewBox="0 0 32 32" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.6 18.6V9.4a2.2 2.2 0 0 1 4.4 0v6.8M17 15.2a2.1 2.1 0 0 1 4.1 0v1.5a2 2 0 0 1 3.9.4v4.2c0 4.2-2.7 7.2-6.8 7.2-3 0-4.8-1.1-6.4-3.5l-3.7-5.5c-1.3-2 1.2-3.9 2.8-2.2l1.7 1.8"/><path d="M9.3 11.6a5.6 5.6 0 1 1 10.9-2.5" opacity=".55"/></svg>';
const PIJLEN = '<svg viewBox="-58 -58 116 116" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M-6-41 0-47 6-41M-6 41 0 47 6 41M-41-6-47 0-41 6M41-6 47 0 41 6"/></svg>';
const PAUZE = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.4"/><rect x="14" y="5" width="4" height="14" rx="1.4"/></svg>';

/** A press that also counts while the other thumb is busy: a phone makes no click then. */
function druk(b, f, neer = () => {}) {
  let id = null, at = -1e9; const in_ = on => b.classList.toggle('in', on);
  b.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { id = e.pointerId; in_(true); neer(); } }); b.addEventListener('pointercancel', () => { id = null; in_(false); });
  b.addEventListener('pointerup', e => { if (e.pointerId !== id) return; id = null; in_(false); const r = b.getBoundingClientRect(); if (e.clientX > r.left - 14 && e.clientX < r.right + 14 && e.clientY > r.top - 14 && e.clientY < r.bottom + 14) { at = performance.now(); f(); } });
  b.addEventListener('click', () => { if (performance.now() - at > 700) f(); });
}
const el = (tag, cls, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; if (tag === 'button') e.type = 'button'; return e; };

export class Stick {
  /** root: where the buttons go; loper: gets `stok` { x, y, v }: to the right, forward, and how fast (1 = walking). doe(), pauze(): the two buttons. */
  constructor({ root, loper, doe, pauze, mik }) {
    this.loper = loper; this.id = null; const v = this.vlak = el('div', 'stok'); v.setAttribute('aria-label', W.tel.lopen); v.append(this.voet = el('i', 'stok-voet', PIJLEN), this.knop = el('i', 'stok-knop')); this.voet.append(this.knop);
    this.doe = el('button', 'duim-doe', HAND); druk(this.doe, doe, mik); this.pauze = el('button', 'duim-pauze', PAUZE); this.pauze.setAttribute('aria-label', W.tel.pauze); druk(this.pauze, pauze); root.append(v, this.doe, this.pauze); v.style.width = 'min(38vw, 330px)'; v.style.height = 'min(68vh, 290px)';
    v.addEventListener('pointerdown', e => { e.preventDefault(); if (this.id !== null || e.clientX < RAND.links || e.clientY > innerHeight - RAND.onder) return; this.id = e.pointerId; try { v.setPointerCapture(e.pointerId); } catch { /* a test sends its own events */ } this.voet.style.transition = 'none'; this.voet.style.transform = ''; const r = this.voet.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; this.thuis = Math.hypot(e.clientX - x, e.clientY - y) < VOET; this.m = [clamp(e.clientX, RAND.links + VOET, innerWidth / 2), clamp(e.clientY, VOET, innerHeight - RAND.onder - VOET + 14)]; this.voet.style.transform = `translate3d(${(this.m[0] - x).toFixed(1)}px,${(this.m[1] - y).toFixed(1)}px,0)`; this.t0 = performance.now(); this.ver = 0; this.p0 = [e.clientX, e.clientY]; v.classList.add('vast'); this.duw(e); });
    v.addEventListener('pointermove', e => { if (e.pointerId === this.id) this.duw(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) v.addEventListener(n, e => { if (e.pointerId !== this.id) return; const tik = n === 'pointerup' && this.ver < 8 && !this.thuis && performance.now() - this.t0 < 280; this.los(); if (tik && !this.loper.bezet()) this.loper.tik(e.clientX, e.clientY); });
    addEventListener('blur', this.weg = () => this.los()); document.addEventListener('visibilitychange', this.weg);
  }
  duw(e) {
    this.ver = Math.max(this.ver, Math.hypot(e.clientX - this.p0[0], e.clientY - this.p0[1])); if (this.ver < 3 && !this.thuis) { this.knop.style.transform = ''; return; }   // a tap does not make you take a step
    const dx = e.clientX - this.m[0], dy = e.clientY - this.m[1], l = Math.hypot(dx, dy), k = l > ARM ? ARM / l : 1, m = clamp(l / ARM), u = clamp((m - STIL) / (STEVIG - STIL)), snel = clamp((m - STEVIG) / (1 - STEVIG));
    this.knop.style.transform = `translate3d(${(dx * k).toFixed(1)}px,${(dy * k).toFixed(1)}px,0)`; this.vlak.classList.toggle('vlug', snel > 0.7);
    this.loper.stok = m > STIL ? { x: dx / l, y: -dy / l, v: u * (0.35 + 0.65 * u) + (VLUG - 1) * snel } : null;
  }
  los() { this.id = null; this.loper.stok = null; this.knop.style.transform = ''; this.voet.style.transition = 'transform .22s cubic-bezier(.2,.8,.3,1)'; this.voet.style.transform = ''; this.vlak.classList.remove('vast', 'vlug'); }
  /** Every picture. ding: what you look at, or null; loopt: may the player walk now? werk: a chore is in hand. */
  toon(ding, loopt, werk) {
    if (loopt !== this.loopt) { this.loopt = loopt; this.vlak.classList.toggle('weg', !loopt); if (!loopt) this.los(); } const d = !!ding && !werk; if (d !== this.kan) { this.kan = d; this.doe.classList.toggle('aan', d); } if (d && ding.tekst !== this.naam) this.doe.setAttribute('aria-label', this.naam = ding.tekst);
    if (werk !== this.werk) { this.werk = werk; this.pauze.classList.toggle('weg', !!werk); }
  }
  dispose() { this.los(); removeEventListener('blur', this.weg); document.removeEventListener('visibilitychange', this.weg); }
}
