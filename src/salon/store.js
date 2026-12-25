// What the salon keeps: in the one database of the game (src/game/save.js), beside her hair. That file also keeps everything in memory where the browser gives no storage.
//   part(id, 'bezoek')      the visit: what she wants, what is done, what is going on
//   part(id, <treatment>)   the saved state of one treatment
//   looks                   finished looks, with their pictures
import { keep, kept } from '../game/save.js';

const safe = async (f, d = null) => { try { return await f() ?? d; } catch (e) { console.info('[salon] not kept:', e?.message || e); return d; } };
/** Is it really written, or only remembered until the page closes? */
export const works = () => kept.works !== false;
let blind = () => false;
export const shelf = {
  /** f(): is the graphics card gone? What is read back from it is empty then, and that may never go over a good save. */
  set blind(f) { blind = f || (() => false); },
  part: (id, k) => safe(() => keep.part(id, k)), put: (id, k, v) => (blind() ? Promise.resolve(false) : safe(() => keep.putPart(id, k, v), false)), hair: id => safe(() => keep.get(id)), clear: id => safe(() => keep.clear(id)), note: (id, o) => safe(() => keep.note(id, o)), get owes() { return keep.owes; },
  /** Every visit that is not finished, by client; one of the hair game alone (older versions) is a visit too. And the book: { id: { seen, photo } }. */
  async visits(ids) { const all = await safe(() => keep.all(), { chairs: {}, book: {} }), out = {}; for (const id of ids) { const sat = all.chairs[id], v = sat?.parts?.bezoek && await shelf.part(id, 'bezoek'); if (v) out[id] = v; else if (sat?.at) out[id] = { old: true, wants: ['haar'], done: {}, now: 'haar', step: sat.at, when: sat.when }; } return { visits: out, book: all.book || {} }; },
  async looks() { return (await safe(() => keep.looks(), [])).reverse(); }, /** The finished looks of this session that `l` does not hold yet, before the others. The storage is not asked: it may still be busy with her hair. */ fresh(l) { const has = new Set(l.map(x => x.n)); return [...keep.mine.filter(x => !has.has(x.n)).reverse(), ...l]; }, /** more(): what else belongs to the look that is put away (her hearts, eisen.js). */
  more: null, addLook: r => safe(() => keep.addLook({ ...r, ...shelf.more?.(r) }))
};
// A picture is kept as plain bytes: not every browser can keep files.
export const jpeg = (c, q = 0.9) => new Promise(ok => { if (!c?.width) return ok(null); try { c.toBlob(async b => ok(b ? { type: 'image/jpeg', bytes: await b.arrayBuffer() } : null), 'image/jpeg', q); } catch { ok(null); } });
const urls = new WeakMap(); export const picUrl = p => { const b = p instanceof Blob ? p : p?.bytes ? new Blob([p.bytes], { type: p.type }) : null; if (!b) return ''; if (!urls.has(p)) urls.set(p, URL.createObjectURL(b)); return urls.get(p); };
