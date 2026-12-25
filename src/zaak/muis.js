// Looking round without pressing, as in other games: the pointer is put away and every movement of the finger over the trackpad (or of the mouse) turns the eyes.
// In the Mac app the window itself does this (app/main.swift, 'muis'); in a browser the page asks for the pointer, which needs a click first and is not allowed everywhere.
// Where it is not allowed everything stays as it was: dragging, or two fingers over the trackpad.
import { AANRAAK } from '../tel/telefoon.js';
const app = () => globalThis.webkit?.messageHandlers?.muis;

export class Muis {
  /** kijk(dx, dy): the movement in points. los(): the player freed the pointer himself (Escape in a browser). */
  constructor(canvas, { kijk, los, signal }) {
    this.canvas = canvas; this.wens = this.vast = this.nee = false; if (AANRAAK) { this.nee = true; return; } this.app = app();   // a finger is no pointer: nothing to put away, and nothing to ask for
    if (this.app) { window.__muis = (dx, dy) => { if (this.wens) kijk(dx, dy); }; window.__muisVast = on => { this.vast = !!on && this.wens; }; signal.addEventListener('abort', () => { this.wil(false); window.__muis = window.__muisVast = null; }); return; }
    if (!canvas.requestPointerLock) { this.nee = true; return; }
    document.addEventListener('pointerlockchange', () => { const was = this.vast; this.vast = document.pointerLockElement === canvas; if (was && !this.vast && this.wens) los?.(); }, { signal });
    document.addEventListener('pointerlockerror', () => { if (performance.now() - (this.klikte || -1e9) < 1500) this.nee = true; }, { signal });
    canvas.addEventListener('pointermove', e => { if (this.vast) kijk(e.movementX, e.movementY); }, { signal });
    canvas.addEventListener('pointerup', () => { if (this.wens && !this.vast) { this.klikte = performance.now(); this.vraag(); } }, { signal }); signal.addEventListener('abort', () => this.wil(false));
  }
  vraag() { if (this.nee || this.vast) return; try { this.canvas.requestPointerLock()?.catch?.(() => {}); } catch { this.nee = true; } }
  /** Should the eyes follow the finger now? Asked every picture; only a change does something. */
  wil(on) {
    if (on === this.wens) return; this.wens = on; if (this.app) { this.app.postMessage(on); if (!on) this.vast = false; return; }
    if (on) this.vraag(); else if (this.vast) { this.vast = false; document.exitPointerLock?.(); }   // after a page that was closed with a click the browser gives it back without asking
  }
}
