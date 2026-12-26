// One appointment per client is kept: she stays in the chair while somebody else is played. In the box: nu-<id> her last save, [<id>, save, n] the big arrays of it, boek-<id> her photo and how often she came.
// Keeps the running appointment in the browser (IndexedDB: her hair is about 16 MB, too much for localStorage), so that a reload does not throw it away. After every stroke only what changed is written: see thrift.js.
// The storage may be closed off, for example inside a published page: it cannot be opened, `works` is false, and the player is asked before leaving. The game itself never waits for it or fails on it.
// A write that fails or takes long is something else: it is tried again, with the newest state, for as long as she sits in the chair.
import * as THREE from 'three';
import { split, join, write, read } from './thrift.js';

let DB = 'gouden-uur'; const HOME = DB, BOX = 'afspraak', OLD = 'nu', FORM = 3, ROW = id => 'nu-' + id, BOOK = id => 'boek-' + id, SIT = id => 'zit-' + id, PART = (id, n) => `beh-${id}-${n}`, LOOK = n => 'look-' + n, FULL = 16e6;   // after FULL bytes of changes a new base is written. OLD: the one appointment of earlier versions (form 1 and 2)
const ask = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }), wait = ms => new Promise(r => setTimeout(r, ms)), within = (p, ms) => Promise.race([p, wait(ms).then(() => { throw new Error('storage does not answer yet'); })]);
let box = null; export const kept = { works: null, closed: false };   // works: could the last try be written? closed: this browser does not give us a storage at all
async function db() {
  if (box) return box; let r; try { r = indexedDB.open(DB, 1); } catch (e) { kept.closed = true; throw e; }
  r.onupgradeneeded = () => r.result.createObjectStore(BOX); r.onblocked = () => {}; let b; try { b = await ask(r); } catch (e) { kept.closed = true; throw e; } if (box) { b.close(); return box; } box = b; box.onversionchange = () => { b.close(); if (box === b) box = null; }; box.onclose = () => { if (box === b) box = null; }; return box;
}
const done = tx => new Promise((ok, no) => { tx.oncomplete = ok; tx.onabort = tx.onerror = () => no(tx.error || new Error('not written')); });
const store = async mode => { const b = await db(); try { return b.transaction(BOX, mode).objectStore(BOX); } catch (e) { if (box === b) box = null; throw e; } };   // the browser may have closed the connection: open it again next time
const said = e => { kept.works = false; console.info(kept.closed ? '[spel] the appointment cannot be kept in this browser:' : '[spel] this save did not get through, it is tried again:', e?.name || e); };

// three.js objects lose their kind in the storage: write down what they were
export function pack(o) { if (o == null || typeof o !== 'object' || ArrayBuffer.isView(o) || o instanceof Blob) return typeof o === 'function' ? undefined : o; if (o.isMatrix4) return { __: 'Matrix4', a: [...o.elements] }; if (o.isVector3) return { __: 'Vector3', a: o.toArray() }; if (o.isQuaternion) return { __: 'Quaternion', a: o.toArray() }; if (Array.isArray(o)) return o.map(pack); if (o instanceof Map) return { __: 'Map', a: [...o].map(pack) }; if (o instanceof Set) return { __: 'Set', a: [...o].map(pack) }; return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, pack(v)])); }
export function unpack(o) { if (o == null || typeof o !== 'object' || ArrayBuffer.isView(o) || o instanceof Blob) return o; if (Array.isArray(o)) return o.map(unpack); if (o.__ === 'Map') return new Map(o.a.map(unpack)); if (o.__ === 'Set') return new Set(o.a.map(unpack)); if (o.__) return new THREE[o.__]().fromArray(o.a); return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, unpack(v)])); }
// is this hair made with the same numbers as the hair that is on her head now? (another version of the game or another quality: no)
export function fits(a, b) { if (!a || !b) return false; for (const k of ['sim', 'str', 'pig']) for (const n in b[k] || {}) if (ArrayBuffer.isView(b[k][n]) && a[k]?.[n]?.length !== b[k][n].length) return false; return true; }

// The pictures are kept as plain bytes, { type, bytes }: some browsers (a private window of Safari) cannot keep a file, and after that one fault their whole storage stands still.
const made = new WeakMap();   // the pictures stay the same: made into bytes once, so that the last save before the page closes need not wait for it
const flat = async f => (f ? { type: f.type || 'image/jpeg', bytes: await f.arrayBuffer() } : null);
const ready = p => (p?.bytes ? p : (p && typeof p === 'object' && made.get(p)) || null);
const blob = async q => { try { const p = await q; if (!p) return null; if (p.bytes) return p; if (!made.has(p)) made.set(p, await flat(p instanceof Blob ? p : await file(p))); if (q !== p) made.set(q, made.get(p)); return made.get(p); } catch { return null; } };
const file = async p => { let c = p; if (!(p instanceof HTMLCanvasElement)) { c = document.createElement('canvas'); c.width = p.width; c.height = p.height; c.getContext('2d').drawImage(p, 0, 0); } return await new Promise(r => c.toBlob(r, 'image/jpeg', .9)); };
export async function picture(b) { if (!b) return null; try { const k = b instanceof Blob ? await flat(b) : b.bytes ? b : null, i = await createImageBitmap(k ? new Blob([k.bytes], { type: k.type }) : b), c = document.createElement('canvas'); c.width = i.width; c.height = i.height; c.getContext('2d').drawImage(i, 0, 0); if (k) made.set(c, k); return c; } catch { return null; } }   // older saves have files

// One save at a time; a newer one that comes in meanwhile follows as soon as the first is through, or after SLOW when that takes long. Transactions wait for each other inside the browser, so the order stays right.
// What has changed is always counted from the last save that is certainly written: one that got lost or was overtaken leaves no gap.
const SLOW = 5000;
export const keep = {
  seq: 0, busy: 0, at: null, was: null, lastId: 0, lean: false, log: null, next: null, tries: 0,   // at: { id, n, size } of the last save that is certainly written, was: the hair in it. lean: the hair module can work out part of it again
  get owes() { return !!(this.busy || this.next || this.again || this.parting); },
  // Who sits in the chair, and what is in the book: { chairs: { id: { at, step, free, when } }, book: { id: { seen, photo } } }
  async all() {
    const out = { chairs: {}, book: {} };
    try {
      await within((async () => {
        const s = await store('readonly'), [rows, book, sits] = await Promise.all([ask(s.getAll(IDBKeyRange.bound(OLD, OLD + '~'))), ask(s.getAll(IDBKeyRange.bound(BOOK(''), BOOK('~')))), ask(s.getAll(IDBKeyRange.bound(SIT(''), SIT('~'))))]);
        for (const d of rows) { if (!d?.id || ![1, 2, FORM].includes(d.form)) continue; this.rows[d.id] = true; if (d.form !== FORM) this.old = d.id; if (!(out.chairs[d.id]?.when > (d.when || 0))) out.chairs[d.id] = { at: d.at, step: d.step, free: !!d.free, when: d.when || 0 }; }
        for (const b of book) out.book[b.id] = b; for (const d of sits) if (!this.sits[d.id]) this.sits[d.id] = d; this.sat = true;
      })(), 12000); kept.works = true;
    } catch (e) { said(e); }
    for (const [id, d] of Object.entries(this.sits)) { const c = out.chairs[id] ||= { when: 0 }; c.parts = { ...d.parts }; c.when = Math.max(c.when, d.when); } return out;
  },
  // ---- another shelf ----
  /** The career keeps its clients apart from the loose visits: the same rows in a storage of its own. Waits until everything is written; false when that does not end, then nothing has changed. */
  async room(name = '') { const to = HOME + (name ? '-' + name : ''); if (to === DB) return true; await this.through(20000); if (this.owes) return false; try { box?.close(); } catch { /* it was closed already */ } box = null; DB = to; this.seq++; clearTimeout(this.again); Object.assign(this, { again: 0, at: null, was: null, id: null, next: null, tries: 0, old: undefined, rows: {}, sits: {}, parts: {}, sat: false, held: {}, mine: [], lastLook: 0 }); return true; },
  // ---- the other treatments of the same visit ----
  // Each has a small row of its own beside her hair, so that a stroke with the nail file does not write her hair again. `data`: plain data, typed arrays and ArrayBuffers; data.step is what the book shows.
  // sits: { id: { id, when, parts: { name: { step, when } } } }, parts: the data itself, for when the browser gives us no storage. Hair and parts go away together, in clear().
  // What is not on the list is not asked for: the storage may be busy with the hair of the client before, and then every question waits seconds for its answer (she stood at the door for a minute).
  rows: {}, sits: {}, parts: {}, sat: false, parting: 0,   // rows: { id: true }, whose hair is kept
  async putPart(id, name, data) {
    this.parting++; try {
      if (!this.sat && !kept.closed) await this.all(); const when = Date.now(), sit = this.sits[id] ||= { id, when: 0, parts: {} }; sit.parts[name] = { step: data?.step ?? null, when }; sit.when = when; (this.parts[id] ||= {})[name] = data; if (kept.closed) return false;
      const s = await store('readwrite'); s.put({ id, name, when, data }, PART(id, name)); s.put(sit, SIT(id)); const end = done(s.transaction); s.transaction.commit?.(); await end; kept.works = true; return true;
    } catch (e) { said(e); return false; } finally { this.parting--; }
  },
  // what this treatment saved for this client, or null
  async part(id, name) { const h = this.parts[id]?.[name]; if (h !== undefined) return structuredClone(h); if (kept.closed || (this.sat && !this.sits[id]?.parts?.[name])) return null; try { const d = await within((async () => ask((await store('readonly')).get(PART(id, name))))(), 12000); return d?.data ?? null; } catch (e) { said(e); return null; } },
  // ---- the lookbook: finished looks, kept as the salon gives them; n is their number ----
  mine: [],
  async addLook(o) { const n = Math.max(Date.now(), (this.lastLook || 0) + 1), row = { ...o, n }; this.lastLook = n; this.mine.push(row); if (kept.closed) return n; this.parting++; try { const s = await store('readwrite'); s.put(row, LOOK(n)); const end = done(s.transaction); s.transaction.commit?.(); await end; kept.works = true; } catch (e) { said(e); } finally { this.parting--; } return n; },
  async looks() { let l = []; if (!kept.closed) try { l = await within((async () => ask((await store('readonly')).getAll(IDBKeyRange.bound(LOOK(''), LOOK('~')))))(), 12000); } catch (e) { said(e); } const has = new Set(l.map(x => x.n)); return [...l, ...this.mine.filter(x => !has.has(x.n))].sort((a, b) => a.n - b.n); },
  // her photo and the number of finished visits, small and apart from the appointment. sure: counted when the visit was finished; one earlier version counted it at the beginning, then only a photo tells that she was ready
  async note(id, o) { if (kept.closed) return; try { const photo = await blob(o.photo), s = await store('readwrite'), was = await ask(s.get(BOOK(id))); s.put({ ...was, id, seen: o.seen ?? was?.seen ?? 0, sure: o.seen != null || !!was?.sure, photo: photo || was?.photo || null }, BOOK(id)); await done(s.transaction); } catch (e) { said(e); } },
  // in this session she is also kept in memory, so that changing clients works where the browser gives us no storage
  held: {}, hold(d) { this.held[d.id] = { ...pack({ ...d, before: null, last: null }), before: d.before, last: d.last }; },
  // wait until the last save is through, but never long
  async through(ms = 4000) { const t = performance.now(); while (this.owes && performance.now() - t < ms) await wait(40); },
  // the appointment of this client that was not finished, or null
  async get(id) {
    const h = this.held[id]; if (h) { for (const k of ['before', 'last']) try { h[k] = await h[k]; } catch { h[k] = null; } return h; } if (this.sat && !this.rows[id]) return null;
    try {
      const d = await within((async () => {
        const s = await store('readonly'); let d = await ask(s.get(ROW(id))), own = d?.form === FORM; if (!own) { d = await ask(s.get(OLD)); if (d?.id !== id) return null; if (d.form === 1) return d; if (d.form !== 2) return null; }   // form 1: everything in one piece
        const key = n => (own ? [id, d.save, n] : [d.save, n]), [base, ...steps] = await ask(s.getAll(IDBKeyRange.bound(key(0), key(d.n)))); if (!base || steps.length !== d.n) return null; d.hair = join(d.hair, read(d, base, steps)); return d;
      })(), 12000); kept.works = true; return d;
    } catch (e) { said(e); return null; }
  },
  // `now` (the page is closing) does not wait for its turn or for a next frame. The transaction is closed by hand: a page that is gone can no longer answer.
  async put(d, now) {
    if (kept.closed) return false; if (this.busy && !now) { this.next = d; return true; } this.next = null; clearTimeout(this.again); this.again = 0; if (this.id !== d.id) { this.id = d.id; this.at = this.was = null; } this.rows[d.id] = true; const me = ++this.seq, late = () => this.seq !== me; this.busy++; let free = false, ok = false;
    const pass = () => { if (free) return; free = true; this.busy--; const n = this.next; if (n && !this.busy) this.put(n); }, slow = setTimeout(pass, SLOW);
    try {
      const before = now ? ready(d.before) : await blob(d.before), last = now ? ready(d.last) : await blob(d.last), { rest, parts } = split(d.hair), from = this.at && this.at.size < FULL ? this.at : null, job = write(parts, from && this.was, this.lean);
      let r = job.next(), t = performance.now(); while (!r.done && !late()) { if (!now && performance.now() - t > 2) { await wait(4); t = performance.now(); } r = job.next(); }
      if (!late()) {
        const w = r.value, id = from ? from.id : (this.lastId = Math.max(Date.now(), this.lastId + 1)), n = from ? from.n + 1 : 0, row = pack({ ...d, hair: rest, before: null, last: null, form: FORM, when: Date.now(), save: id, n, loose: w.loose, gone: w.gone }); row.before = before; row.last = last; if (this.tries > 1) row.before = row.last = null;   // some browsers cannot keep pictures: then rather without than not at all
        const s = await store('readwrite'); if (!late()) { s.put(w.base || w.step, [d.id, id, n]); if (from) s.delete(IDBKeyRange.bound([d.id, 0], [d.id, id], false, true)); s.put(row, ROW(d.id)); if (this.old === d.id) this.sweep(s); const end = done(s.transaction); s.transaction.commit?.(); await end; ok = true; kept.works = true; if (!late()) { this.at = { id, n, size: from ? from.size + w.size : 0 }; this.was = parts; this.tries = 0; } this.log?.({ bytes: w.all, base: !from, now: !!now }); }
      }
    } catch (e) { said(e); if (!late() && !kept.closed) { const n = this.next || d, ms = Math.min(20000, 700 * 2 ** this.tries++); clearTimeout(this.again); this.next = null; this.again = setTimeout(() => { this.again = 0; if (this.seq === me) this.put(n); }, ms); } }
    clearTimeout(slow); pass(); return ok;
  },
  // the save of an earlier version, once this client has one of her own
  sweep(s) { s.delete(OLD); s.delete(IDBKeyRange.bound([0], [''], false, true)); this.old = null; },
  // this client leaves the salon: her hair and all her treatments
  async clear(id) { delete this.sits[id]; delete this.parts[id]; await this.clearHair(id); if (kept.closed) return; try { const s = await store('readwrite'); s.delete(SIT(id)); s.delete(IDBKeyRange.bound(PART(id, ''), PART(id, '~'))); await done(s.transaction); } catch (e) { said(e); } },
  // only her hair: done, or once more from the start; the other clients stay where they are
  async clearHair(id) { this.seq++; this.next = this.at = this.was = null; clearTimeout(this.again); this.again = 0; delete this.held[id]; delete this.rows[id]; if (kept.closed) return; try { const s = await store('readwrite'); s.delete(ROW(id)); s.delete(IDBKeyRange.bound([id], [id, []])); if (this.old === id) this.sweep(s); await done(s.transaction); } catch (e) { said(e); } },
};
