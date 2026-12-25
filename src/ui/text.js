// Text lookup. Add a language: import it and put it in LANGS. The client in the chair comes first: her own texts (src/clients/<id>.js) win from the shared ones.
import nl from './strings.nl.js';
import { over } from '../salon/hij.js';
import { AANRAAK, TELEFOON } from '../tel/telefoon.js';
const LANGS = { nl };
let cur = nl, own = {}, who = {}; const last = {};
export const setLanguage = l => { cur = LANGS[l] || nl; document.documentElement.lang = cur.lang; setGuest(who); };
export const setGuest = c => { who = c || {}; own = who.text?.[cur.lang] || who.text?.nl || {}; for (const k in last) delete last[k]; };
const find = (o, key) => key.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
export const raw = key => find(own, key) ?? find(cur, key);
export const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : k === 'name' && who.name ? who.name : m));
// the same sentences for a finger: nobody clicks or scrolls on a phone, and there the tools stand at the left
const ZO = [[/Klik op Ongedaan/g, 'Tik bovenin op het pijltje terug'], [/\bKlik/g, 'Tik'], [/\bklik/g, 'tik'], [/Scrollen verandert de lengte/g, 'Met de schuif kies je de lengte'], [/Scrollen verandert de stand/g, 'Met de schuif kies je de stand'], ...(TELEFOON ? [[/\bonderin\b/g, 'links'], [/tragere computer/g, 'tragere telefoon']] : [])], vinger = s => ZO.reduce((a, [b, c]) => a.replace(b, c), s);
export function t(key, vars) {
  let s = raw(key);
  if (Array.isArray(s)) { let i = Math.floor(Math.random() * s.length); if (s.length > 1 && i === last[key]) i = (i + 1) % s.length; last[key] = i; s = s[i]; }
  if (s == null) { console.warn('text missing:', key); return ''; }
  if (AANRAAK && typeof s === 'string') s = vinger(s);
  s = fill(s, vars); return who.hij && find(own, key) === undefined ? over(s, who) : s;
}
export const num = (x, d = 0) => Number(x).toFixed(d).replace('.', ',');
