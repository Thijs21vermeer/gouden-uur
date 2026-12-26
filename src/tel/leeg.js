// The picture has the glass, the buttons only borrow it. Two states on the root of a treatment (.hostbox or .uiroot), looks in tel/leeg.css:
//   namen   a step has just begun, or a finger lies on the column: what the small round things are called stands beside them, and folds away by itself
//   werkt   a finger is at work on her: everything that is not her steps aside, and is back a moment after the last touch (so that ten short strokes do not make it blink ten times)
const IN = 0.12, UIT = 0.45;
export class Leeg {
  constructor(root, tray, line) {
    this.r = root; this.p = line; this.n = this.druk = this.na = 0; this.on = this.vast = false; const LOS = ['pointerup', 'pointercancel'], los = () => { this.vast = false; for (const n of LOS) removeEventListener(n, los, true); };
    // Only while a finger is on the tray does the window know of it: a listener that stays keeps this whole client in memory after she left, and a phone has no room for three.
    tray.addEventListener('pointerdown', () => { this.vast = true; this.names(1.5); for (const n of LOS) addEventListener(n, los, true); });
  }
  names(sec) { this.n = Math.max(this.n, sec); this.r.classList.add('namen'); }
  tick(dt, busy) {
    if (!this.p.style.width && this.p.offsetWidth) krimp(this.p);   // the first line was written while the page before it was still in front
    if (busy) { this.druk += dt; this.na = UIT; } else { this.druk = 0; this.na -= dt; }
    const on = this.on ? busy || this.na > 0 : this.druk > IN; if (on !== this.on) { this.on = on; this.r.classList.toggle('werkt', on); if (on) { this.vast = false; this.n = Math.min(this.n, 0.01); } }
    if (this.n > 0 && !this.vast && (this.n -= dt) <= 0) this.r.classList.remove('namen');
  }
  stop() { this.on = this.vast = false; this.n = this.druk = this.na = 0; this.r.classList.remove('werkt', 'namen'); }
}
/** A line that breaks keeps the width of the whole room; this makes the bar as narrow as the words in it. `rand`: what stands beside them inside the same element. */
export const krimp = (p, rand = 0) => { p.style.width = ''; const r = document.createRange(); r.selectNodeContents(p); const w = r.getBoundingClientRect().width; if (w) p.style.width = Math.ceil(w) + 1 + rand + 'px'; };
/** The step as a small ring that fills: 3/5. */
export const stap = (b, n, total, name) => { b.innerHTML = `<b class="nr">${n}<i>/${total}</i></b>`; b.style.setProperty('--p', Math.round(n / total * 100) + '%'); b.setAttribute('aria-label', `${name}, ${n}/${total}`); };
export const HART = '<svg class="ic" viewBox="0 0 32 32" width="18" height="18" aria-hidden="true"><path d="M16 27C8 21 4 17 4 11.500a6.300 6.300 0 0 1 12-2.700 6.300 6.300 0 0 1 12 2.700C28 17 24 21 16 27z"/></svg>';
