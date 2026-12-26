// The clients of the salon. Add one: write <id>.js next to this file (fenna.js explains the fields), add the id to ALL, and to ready.js once her files exist.
//   ?klant=yasmin   try a client who is not in ready.js: with her own files when they exist, otherwise on Fenna's body and scalp, with her own hair, words and steps
//   ?klant=alle     the appointment book with everybody in it, borrowed bodies included
import ready from './ready.js';

// four a day (salon/agenda.js), in this order, with a man on every day
export const ALL = ['fenna', 'yasmin', 'omar', 'amara', 'noor', 'daan', 'elif', 'zola', 'meilin', 'kwame', 'ingrid', 'sven', 'priya', 'hiro', 'sofia', 'lotte'];
const ROOT = new URL('../../', import.meta.url), url = f => new URL(f, ROOT).href;

async function read(id) { try { const c = (await import(`./${id}.js`)).default; return { ...c, urls: Object.fromEntries(Object.entries(c.files).map(([k, f]) => [k, url(f)])) }; } catch (e) { console.warn(`client ${id}: her data file could not be read`, e); return null; } }
const there = async u => { try { return (await fetch(u, { method: 'HEAD' })).status !== 404; } catch { return true; } };   // only "not there" counts: when asking is not allowed (403, 405), trust the list; loading still notices a missing file

// everyone who can come in, in the order of the afternoon
export async function clients(query = new URLSearchParams(globalThis.location?.search || '')) {
  const want = query.get('klant'), test = want && (want === 'alle' ? ALL : ALL.filter(id => want.split(',').includes(id))), ids = test?.length ? test : ALL.filter(id => ready.includes(id));
  const list = (await Promise.all(ids.map(read))).filter(Boolean), first = ids.includes('fenna') ? list.find(c => c.id === 'fenna') : null, out = [];
  // with one client there is nothing to choose, so nothing to ask either: a missing file is dealt with while loading
  for (const c of list) { if (c === first || (list.length === 1 && ready.includes(c.id)) || ((test || ready.includes(c.id)) && await there(c.urls.client) && await there(c.urls.scalp))) out.push(c); else if (test) { const f = first || await read('fenna'); out.push({ ...c, urls: f.urls, borrowed: true }); } }
  if (!out.length) { const f = await read('fenna'); if (f) out.push(f); } return out;
}
