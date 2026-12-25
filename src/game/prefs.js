// Small preferences only; storage may be blocked, then they simply last for this visit.
const KEY = 'gouden-uur-voorkeuren', DEF = { sound: .8, music: .5, help: true, big: false, calm: false, quality: 'hoog', vrij: true, kijk: .5, seen: {} };
export function loadPrefs() { let p = {}; try { p = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { /* storage not available */ } const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches; return { ...DEF, calm, ...p, seen: { ...(p.seen || {}) } }; }
export function savePrefs(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* storage not available */ } }
