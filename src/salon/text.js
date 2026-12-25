import nl from './strings.nl.js';
const find = (o, k) => k.split('.').reduce((a, n) => (a == null ? a : a[n]), o);
export const raw = k => find(nl, k);
export const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m));
const last = {};
/** An array means: pick one, never the same twice in a row. */
export function t(k, v) { let s = raw(k); if (Array.isArray(s)) { let i = Math.floor(Math.random() * s.length); if (s.length > 1 && i === last[k]) i = (i + 1) % s.length; last[k] = i; s = s[i]; } if (s == null) { console.warn('[salon] text missing:', k); return ''; } return fill(s, v); }
export const num = (x, d = 0) => Number(x).toFixed(d).replace('.', ',');
