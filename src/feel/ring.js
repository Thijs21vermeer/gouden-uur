// The thin ring round a spot. It follows a place in the picture: a point in the world, or something that gives one.
//   gold while it resists, a short beat when it lets go, then it fills again in cream, and turns green when it is clean.
const NS = 'http://www.w3.org/2000/svg', C = 2 * Math.PI * 46;
const el = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
export class Ring {
  /** toScreen(point) => { x, y, scale (pixels per metre there), seen } */
  constructor(root, toScreen) {
    this.toScreen = toScreen; const e = this.el = document.createElement('div'); e.className = 'fring'; e.hidden = true; const s = el('svg', { viewBox: '0 0 100 100' }); this.back = el('circle', { cx: 50, cy: 50, r: 46, class: 'b' }); this.arc = el('circle', { cx: 50, cy: 50, r: 46, class: 'a' }); this.arc.style.strokeDasharray = C; s.append(this.back, this.arc); this.lab = document.createElement('span'); e.append(s, this.lab); root.append(e); this.k = 0; this.t = 0;
  }
  /** at: Vector3 or () => Vector3.  r: pixels, or metres when below 1. */
  show({ at, r = 38, text = '' }) { this.at = at; this.r = r; this.el.hidden = false; this.state('press'); this.text(text); this.set(0); this.place(0); return this; }
  set(k) { this.k = Math.min(1, Math.max(0, k)); this.arc.style.strokeDashoffset = C * (1 - this.k); }
  state(s) { if (this.is === s) return; this.is = s; this.el.dataset.s = s; if (s === 'give') { this.el.classList.remove('beat'); void this.el.offsetWidth; this.el.classList.add('beat'); } }
  text(s) { if (this.said === s) return; this.said = s; this.lab.textContent = s; this.lab.hidden = !s; }
  hide() { this.el.hidden = true; this.at = null; this.is = null; }
  /** strain 0..1: how near it is to letting go; the ring trembles a little with it. */
  place(dt, strain = 0) {
    if (!this.at) return; this.t += dt; const p = typeof this.at === 'function' ? this.at() : this.at; if (!p) return; const s = this.toScreen(p), r = this.r < 1 ? Math.max(20, Math.min(170, this.r * s.scale)) : this.r, j = strain * strain * 1.1;
    this.el.style.visibility = s.seen ? '' : 'hidden'; this.el.style.width = this.el.style.height = r * 2 + 'px'; this.el.style.transform = `translate(${(s.x - r + Math.sin(this.t * 61) * j).toFixed(2)}px,${(s.y - r + Math.sin(this.t * 73 + 1) * j).toFixed(2)}px)`; this.lab.classList.toggle('left', s.x > innerWidth - 330); this.lab.classList.toggle('up', false);
  }
}
