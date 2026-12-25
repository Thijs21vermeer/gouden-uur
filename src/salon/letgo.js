import { EventDispatcher } from 'three';

/*
 * three.js puts an ear on everything it brings to the graphics card: "tell me when you are thrown away". That ear works both ways. Whatever outlives a visit, a material or a picture that a module keeps for
 * good, holds the whole old salon by it: a gigabyte for every client. Looking for those things one by one is never finished. So during a visit everything that gets such an ear is written down, and at the
 * end all of it is told that it goes. The picture on the card is freed at once, without waiting for the browser to clean up, and what is kept is simply brought over again for the next client.
 */
const P = EventDispatcher.prototype, listen = P.addEventListener, stop = P.removeEventListener; let book = null;
P.addEventListener = function (type, f) { if (type === 'dispose') book?.add(this); return listen.call(this, type, f); };
P.removeEventListener = function (type, f) { const r = stop.call(this, type, f); if (type === 'dispose' && book?.has(this) && !this._listeners?.dispose?.length) book.delete(this); return r; };

/** From here on: a new visit. */
export function remember() { book = new Set(); }
/** Everything of this visit lets go of its renderer. While the context still lives, or nothing is really freed. */
export function letGo() { const all = book || []; book = null; for (const o of all) try { o.dispatchEvent({ type: 'dispose' }); } catch (e) { console.warn('[salon] let go', e); } }
