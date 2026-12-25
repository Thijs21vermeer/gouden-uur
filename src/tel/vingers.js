// Fingers on the picture. One finger works, looks round or taps; two fingers turn the view and pinch it nearer. The treatments, the hair and the walk through the salon only know one pointer: here the
// touches are caught before they get there, and what comes through is that one pointer, in peace. So a second finger never leaves a stroke behind.
//   kijkt({ wil: () => is it my turn, draai(dx, dy) in pixels as if the picture is dragged, zoom(d, x, y) as rig.zoom: minus is nearer, and where the fingers are, twee(on)? }, signal)      the last one that wants it gets the two fingers
//   vinger = { neer, x, y, soort: null | 'een' | 'twee' }      where the finger is now, for the loupe
import { AANRAAK } from './telefoon.js';

const WACHT = 55, RUST = 6, KNIJP = 0.05, eigen = new WeakSet(), kijkers = new Set(), P = new Map();
export const vinger = { neer: false, x: 0, y: 0, soort: null };
let modus = null, een = null, klok = 0, op = null, m = null, glij = null, laatst = 0;

/** The words for what a finger does, where the text of the Mac speaks of a mouse. */
const TAAL = [['Klik', 'Tik'], ['klik', 'tik'], ['Klikken', 'Tikken'], ['klikken', 'tikken'], ['Sleep', 'Veeg'], ['sleep', 'veeg'], ['Slepen', 'Vegen'], ['slepen', 'vegen'], ['Scroll', 'Veeg'], ['Scrollen', 'Vegen']].map(([a, b]) => [new RegExp(`\\b${a}\\b`, 'g'), b]);
export const taal = s => (AANRAAK && typeof s === 'string' ? TAAL.reduce((q, [a, b]) => q.replace(a, b), s) : s);
export function kijkt(h, signal) { kijkers.add(h); signal?.addEventListener('abort', () => kijkers.delete(h), { once: true }); return () => kijkers.delete(h); }
const kijker = () => { let k = null; for (const h of kijkers) if (h.wil?.() !== false) k = h; return k; };
/** The picture itself, not a small drawing on a card. */
const beeld = t => t instanceof HTMLCanvasElement && t.clientWidth > innerWidth * 0.8 && t.clientHeight > innerHeight * 0.8;

function stuur(type, q, extra = {}) {
  if (!op) return; const e = new PointerEvent(type, { clientX: q.x, clientY: q.y, pointerId: een, pointerType: 'touch', isPrimary: true, bubbles: type !== 'pointerleave', cancelable: true, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' || type === 'pointerleave' || type === 'pointercancel' ? 0 : 1, pressure: q.druk ?? 0.5, width: 1, height: 1, ...extra }); eigen.add(e); op.dispatchEvent(e);
}
function begin() { clearTimeout(klok); if (modus !== 'wacht') return; modus = vinger.soort = 'een'; const q = P.get(een); stuur('pointerdown', { ...q, x: q.x0, y: q.y0 }); if (modus === 'een' && Math.hypot(q.x - q.x0, q.y - q.y0) > 0.5) stuur('pointermove', q); }
function klaar(type, q) { stuur(type, q); stuur('pointerleave', q); }
const midden = () => { const [a, b] = [...P.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, l: Math.max(24, Math.hypot(a.x - b.x, a.y - b.y)) }; };

function neer(e) {
  if (P.size && !P.has(e.pointerId) && e.target !== op) return; glij = null; const q = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, druk: e.pressure }; P.set(e.pointerId, q);
  if (P.size === 1) { op = e.target; een = e.pointerId; modus = 'wacht'; Object.assign(vinger, { neer: true, x: q.x, y: q.y, soort: null }); clearTimeout(klok); klok = setTimeout(begin, WACHT); return; }
  if (P.size === 2) { clearTimeout(klok); if (modus === 'een') klaar('pointerup', P.get(een)); modus = vinger.soort = 'twee'; m = { ...midden(), h: kijker(), l0: 0, vx: 0, vy: 0, t: performance.now(), knijpt: false, d: 0 }; m.l0 = m.l; m.h?.twee?.(true); }
}
function langs(e) {
  const q = P.get(e.pointerId); if (!q) return;
  if (modus === 'een' && e.pointerId === een) { const l = e.getCoalescedEvents?.() || []; for (const c of l.length > 1 ? l.slice(0, -1) : []) stuur('pointermove', { x: c.clientX, y: c.clientY, druk: c.pressure }); }
  q.x = e.clientX; q.y = e.clientY; q.druk = e.pressure; if (e.pointerId === een) { vinger.x = q.x; vinger.y = q.y; }
  if (modus === 'wacht' && Math.hypot(q.x - q.x0, q.y - q.y0) > RUST) return begin(); if (modus === 'een' && e.pointerId === een) return stuur('pointermove', q);
  if (modus !== 'twee' || P.size < 2) return; const n = midden(), dx = n.x - m.x, dy = n.y - m.y, now = performance.now(), dt = Math.max(1, now - m.t), k = Math.min(1, dt / 60); m.vx += (dx / dt - m.vx) * k; m.vy += (dy / dt - m.vy) * k; m.t = now; if (dx || dy) m.h?.draai?.(dx, dy);
  if (!m.knijpt && Math.abs(Math.log(n.l / m.l0)) > KNIJP) { m.knijpt = true; m.l = n.l; } if (m.knijpt && n.l !== m.l) m.h?.zoom?.(Math.log(m.l / n.l), n.x, n.y); Object.assign(m, n);
}
function los(e) {
  const q = P.get(e.pointerId); if (!q) return; if (e.type === 'pointerup') { q.x = e.clientX; q.y = e.clientY; } P.delete(e.pointerId);
  if (modus === 'wacht') { P.set(e.pointerId, q); begin(); P.delete(e.pointerId); } if (modus === 'een' && e.pointerId === een) { klaar(e.type === 'pointercancel' ? 'pointercancel' : 'pointerup', q); modus = null; }
  // the view glides on for a moment, as everything on a phone does
  if (modus === 'twee' && P.size < 2) { const v = Math.hypot(m.vx, m.vy); if (performance.now() - m.t < 60 && v > 0.15) { glij = { h: m.h, vx: m.vx, vy: m.vy }; laatst = performance.now(); requestAnimationFrame(verder); } m.h?.twee?.(false); modus = 'uit'; }
  if (!P.size) { modus = null; op = null; Object.assign(vinger, { neer: false, soort: null }); }
}
function verder(t) { if (!glij) return; const now = performance.now(), dt = Math.min(50, now - laatst), k = Math.exp(-dt / 140); laatst = now; glij.h?.draai?.(glij.vx * dt, glij.vy * dt); glij.vx *= k; glij.vy *= k; if (Math.hypot(glij.vx, glij.vy) > 0.015) requestAnimationFrame(verder); else glij = null; }

if (AANRAAK) {
  const vang = f => e => { if (e.pointerType !== 'touch' || eigen.has(e) || !(P.has(e.pointerId) || beeld(e.target))) return; e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); f?.(e); }, on = (n, f) => addEventListener(n, vang(f), { capture: true, passive: false });
  on('pointerdown', neer); on('pointermove', langs); on('pointerup', los); on('pointercancel', los); for (const n of ['pointerleave', 'pointerenter', 'pointerover', 'pointerout', 'lostpointercapture', 'gotpointercapture']) on(n, null);
  for (const n of ['touchstart', 'touchmove']) addEventListener(n, e => { if (beeld(e.target) && e.cancelable) e.preventDefault(); }, { capture: true, passive: false });   // no scrolling, no magnifying glass of the phone
  addEventListener('blur', () => { for (const id of [...P.keys()]) los({ type: 'pointercancel', pointerId: id }); });
}
