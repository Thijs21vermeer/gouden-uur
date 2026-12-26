// Which treatments there are, in the order of a real salon, and who comes in for what.  own: it runs without the host.  apart: nothing of it is on her in the chair or in the mirror, so it never has to be put back on her.  skin: it keeps what it paints on her skin itself.
import READY from './ready.js';

const line = d => `<path d="${d}"/>`, fill = d => `<path d="${d}" class="f"/>`;
export const ORDER = ['huid', 'wenkbrauwen', 'wimpers', 'nagels', 'haar', 'makeup'];
export const KINDS = {
  huid: { icon: fill('M16 4c6 0 9 4 9 10 0 7-4 14-9 14S7 21 7 14C7 8 10 4 16 4z') + line('M16 4c6 0 9 4 9 10 0 7-4 14-9 14S7 21 7 14C7 8 10 4 16 4zM11.500 14.500c1 1 2.500 1 3.500 0M17 14.500c1 1 2.500 1 3.500 0M13 21.500c2 1.300 4 1.300 6 0M7.500 11c4 0 7-1.500 8.500-4 1.500 2.500 4.500 4 8.500 4'), skin: true },
  wenkbrauwen: { icon: fill('M4 15C8 8 17 6 28 12c-9-2-17-1-22 5z') + line('M4 15C8 8 17 6 28 12c-9-2-17-1-22 5zM8 12l1.800-3.500M12 10l1.300-3.200M16.500 9l.900-3.200M21 9.500l.500-3M7 23c5-4 13-4 18 0') },
  wimpers: { icon: fill('M4 13c6 7 18 7 24 0-6 4-18 4-24 0z') + line('M4 13c6 7 18 7 24 0M6.500 15.500L3.500 20M11 18l-1.800 5M16 18.800V24.500M21 18l1.800 5M25.500 15.500l3 4.500') },
  nagels: { icon: fill('M11.500 15V9c0-3 2-5 4.500-5s4.500 2 4.500 5v6c-2.500-1.300-6.500-1.300-9 0z') + line('M11.500 15V9c0-3 2-5 4.500-5s4.500 2 4.500 5v6c-2.500-1.300-6.500-1.300-9 0zM9 29V13.500c0-1.500 1-2.500 2.500-2.500M23 29V13.500c0-1.500-1-2.500-2.500-2.500M12.500 24c2-1.200 5-1.200 7 0'), apart: true },
  haar: { icon: 'schaar', own: true },
  makeup: { icon: fill('M8.500 16h7v11.500h-7zM22 4.500c3.500 2.500 4.500 6 2.500 9.500h-5C17.500 10.500 18.500 7 22 4.500z') + line('M8.500 16h7v11.500h-7zM9.500 16v-4h5v4M9.800 12V7.500l4.400-3V12M8.500 19.500h7M22 4.500c3.500 2.500 4.500 6 2.500 9.500h-5C17.500 10.500 18.500 7 22 4.500zM19.500 14h5l-.500 4h-4zM20.500 18l.500 9.500h2l.500-9.500'), skin: true },
  proef: { icon: line('M7 7h18v18H7z'), file: '../../test/salon/proef.js' }
};
// The place a treatment is photographed from, before and after, when it does not say so itself (`photo` in its default export).
export const PHOTO = { huid: { at: 'face', az: 10, el: 3, dist: 0.40, fov: 26 }, wenkbrauwen: { at: 'brows', down: 0.036, az: 0, el: 4, dist: 0.235, fov: 26 }, wimpers: { at: 'eyes', az: 0, el: 2, dist: 0.20, fov: 26 }, makeup: { at: 'face', az: 0, el: 2, dist: 0.42, fov: 26 }, proef: { at: 'face', az: 0, el: 2, dist: 0.40, fov: 26 } };
// What they come for (BEAUTY.md, section 7). A client file may say it itself with `treatments: ['huid', 'haar']`; that goes first.
const COMES = { fenna: ['huid', 'haar'], yasmin: ['wenkbrauwen', 'haar', 'makeup'], amara: ['nagels', 'haar', 'makeup'], noor: ['huid', 'haar'], meilin: ['wimpers', 'nagels'], daan: ['huid', 'wenkbrauwen'], elif: ['wenkbrauwen', 'haar'], ingrid: ['huid', 'haar'], priya: ['wimpers', 'nagels'], sofia: ['wimpers', 'haar'], zola: ['huid', 'nagels'], lotte: ['huid', 'nagels'] };

/**
 * The treatments that can be done today: those in ready.js whose folder is there.
 * ?behandeling=alle: everything that exists, finished or not; ?behandeling=huid,proef: only these.
 */
export async function open(query = new URLSearchParams(globalThis.location?.search || '')) {
  const q = query.get('behandeling'), ask = q === 'alle' ? ORDER : q ? q.split(',').filter(k => ORDER.includes(k) || (k === 'proef' && /\/test\//.test(globalThis.location?.pathname || ''))) : ORDER.filter(k => READY.includes(k)), there = async k => { try { return (await fetch(file(k), { method: 'HEAD' })).status !== 404; } catch { return true; } };
  const ok = await Promise.all(ask.map(there)); return ask.filter((k, i) => ok[i]);
}
const file = k => new URL(KINDS[k].file || `../treatments/${k}/index.js`, import.meta.url).href;
export const bring = async k => (await import(file(k))).default;
/** What this client asks for, as far as we can do it today. While some of it cannot be done yet she takes something that can, so that nobody comes for less than two things. */
export const comesFor = (who, kinds) => { const l = (who.treatments || COMES[who.id] || []).filter(k => kinds.includes(k)); for (const k of kinds) if (l.length < 2 && !l.includes(k)) l.push(k); return sorted(l); };
/**
 * The book: the clients in days of four, always the same four together. Today is the first day with somebody who was here least often, so finishing a day turns the page by itself;
 * and as long as somebody is still in the chair, today is her day. Every other day can be leafed to, and everybody on it can come in now as well.
 * Gives { days: [[{ c, time }]], today }. The times are her own when they fit in one afternoon, else those of the salon.
 */
const HOURS = ['15.00', '16.00', '17.00', '18.15'], clock = s => { const [h, m] = String(s || '').split(/[.:]/); return h * 60 + +(m || 0); };
export function week(list, { seen = {}, visits = {} } = {}) {
  const days = []; for (let i = 0; i < list.length; i += HOURS.length) days.push(list.slice(i, i + HOURS.length)); if (days.length > 1 && days.at(-1).length === 1) days.at(-1).unshift(days.at(-2).pop());   // nobody has a day all to herself
  const often = d => Math.min(...d.map(c => seen[c.id] || 0)), least = Math.min(...days.map(often)), sits = days.findIndex(d => d.some(c => visits[c.id])), today = Math.max(0, sits >= 0 ? sits : days.findIndex(d => often(d) === least));
  return { today, days: days.map(d => { const own = d.map(c => (c.time ? clock(c.time) : NaN)), good = own.every(Number.isFinite) && own.every((a, i) => own.every((b, j) => i === j || Math.abs(a - b) >= 45)); return good ? d.map(c => ({ c, time: c.time })).sort((a, b) => clock(a.time) - clock(b.time)) : d.map((c, i) => ({ c, time: HOURS[i + (d.length < 4 ? 1 : 0)] || HOURS[i] })); }) };
}
export const sorted = l => [...new Set(l)].sort((a, b) => rank(a) - rank(b));
const rank = k => { const i = ORDER.indexOf(k); return i < 0 ? 9 : i; };
