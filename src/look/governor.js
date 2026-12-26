/**
 * Keeps the game fluent on a machine without a fan. It only decides; look.js carries out what it says.
 *
 * One ladder, best picture first. On a sharp (retina) screen the first rungs only take away pixels nobody can see, down to
 * 1.5 per point of the screen. Then come the savings the eye hardly notices (STEPS 1 and 2), then 1.25 and 1 pixel per
 * point. All of that is spent to hold 60 frames per second. Only when the rate stays under about 40 the picture itself gets
 * softer. It goes down in one jump, to the rung that should fit the time measured, and up again rung by rung. A change that
 * turns out not to help is taken back (then the processor is the slow part, not the picture), and a rung that did not hold
 * is tried again later and later, so a warm machine settles instead of going up and down.
 */
import { AANRAAK } from '../tel/telefoon.js';

// mirrorScale is relative to the picture. Below about 0.85 of the screen's own points thin hair turns into a stipple pattern, so it never gets there on purpose.
export const STEPS = [
  { name: 'full', mirrorEvery: 1, mirrorScale: 1, lightEvery: 2, pixels: 1, hair: 1 },
  { name: 'lighter mirror', mirrorEvery: 2, mirrorScale: 0.92, lightEvery: 2, pixels: 1, hair: 1 },
  { name: 'lighter shadows', mirrorEvery: 2, mirrorScale: 0.88, lightEvery: 4, pixels: 1, hair: 0.85 },
  { name: 'softer', mirrorEvery: 2, mirrorScale: 1, lightEvery: 4, pixels: 0.85, hair: 0.7 },
  { name: 'softest', mirrorEvery: 2, mirrorScale: 1.1, lightEvery: 4, pixels: 0.72, hair: 0.6 }
];

const SMOOTH = 18.6, SOFTER = 25, AIM = 16, CLIMB = 15, KNOWN = 4.2e6;    // milliseconds; and the picture, in pixels, that it dares to begin with
const FIXED = [0.43, 0.37, 0.34, 0.31, 0.29];                      // the part of the work, per step, that does not grow with the pixels: the first is measured (on a busy machine), the savings of the other steps are estimates
const cost = r => FIXED[r.step] + 0.57 * r.ratio * r.ratio;

// On a phone a point is three pixels wide and is held close to the eyes: one pixel per point, fine on a laptop, looks blurred there. So it never goes that far down; and it begins lower, for the card is smaller.
const LOW = AANRAAK ? 1.25 : 1, BEGIN = AANRAAK ? 1.7e6 : KNOWN;

/**
 * The beat of the screen. An iPhone that saves its battery shows thirty pictures a second and not one more, however little there is to do. That was taken for a slow machine: the picture became softer and softer, and
 * it helped nothing. So on a phone the beat is taken where nothing is drawn, on the pages, and thirty is good enough when there is no more to be had.
 */
export const beat = { k: 1 };
if (AANRAAK) {
  for (const s of STEPS) s.hair = 1;   // fewer strands win next to nothing there since the hair itself became light, and the eye does see them go
  const take = () => { if (document.hidden) return; const l = []; let v = 0; const f = t => { if (v) l.push(t - v); v = t; if (l.length < 24) return requestAnimationFrame(f); l.sort((a, b) => a - b); beat.k = l[4] > 27 ? 2 : 1; }; requestAnimationFrame(f); };
  const page = () => { const c = document.getElementById('load'); return c && !c.hidden && c.dataset.page !== 'coming'; }; setTimeout(take, 1200); setInterval(() => { if (page()) take(); }, 5000);
}
/** The rung on which this phone came to rest the last time: it begins there, so that the picture need not change under the player's hands. */
const RUNG = 'goudenuur.trede', kept = () => { try { return AANRAAK ? JSON.parse(localStorage.getItem(RUNG)) : null; } catch { return null; } }, keep = r => { try { localStorage.setItem(RUNG, JSON.stringify({ ratio: r.ratio, step: r.step })); } catch { /* no storage */ } };

function ladder(cap) {
  const L = [], add = (ratio, step) => L.push({ ratio, step }); let r = cap;
  for (; r > 1.51; r = Math.max(1.5, r - 0.25)) add(r, 0);
  add(r, 0); add(r, 1); add(r, 2); while (r > LOW + 0.01) add(r = Math.max(LOW, r - 0.25), 2);
  add(STEPS[3].pixels * (AANRAAK ? 1.4 : 1), 3); add(STEPS[4].pixels * (AANRAAK ? 1.4 : 1), 4); return L;
}

export class Governor {
  /** cap: the most pixels per point; points: the size of the window, width x height. */
  constructor(cap = 1, points = 0) { this.ms = 16.7; this.time = 0; this.fit(cap, points); }
  /** For another window, screen or quality. A big window begins at what a fanless machine is known to manage, and climbs from there. */
  fit(cap, points = 0) {
    this.cap = cap; this.points = points; this.L = ladder(cap); const k = this.L.findIndex(r => r.ratio <= LOW + 0.01 || r.ratio * r.ratio * points <= BEGIN); this.i = Math.max(0, k); { const b = kept(), j = b ? this.L.findIndex(r => r.ratio <= b.ratio + 0.01 && r.step >= b.step) : -1; if (j >= 0) this.i = j; this.calm = 0; }
    this.wait = {}; this.useless = 0; this.pause = 120; this.trial = this.streak = null; this.reset(2);
  }
  /** After a change it looks on for at least four seconds: a picture that keeps changing its sharpness is worse than a soft one. */
  reset(hold = 4) { this.slow = this.fast = 0; this.hold = hold; this.calm = 0; }
  /** This rung did not hold: not again for a while, and longer every time. The first seconds do not count, for then the game is still arriving. */
  later() { const w = this.wait[this.i] ??= { for: 60, till: 0 }; w.for = Math.min(600, w.for * 2); w.till = this.time + w.for; }
  get step() { return this.L[this.i].step; }
  get now() { return STEPS[this.step]; }
  get pixelRatio() { return this.L[this.i].ratio; }

  /**
   * One frame. dt: seconds since the last one; gpu: milliseconds the graphics card needed, or 0 when unknown.
   * Returns true when something has to change.
   */
  tick(dt, gpu = 0) {
    if (!(dt > 0) || dt > 0.25) return false;                                        // another tab, a dialog
    const B = AANRAAK ? beat.k : 1; dt = Math.min(dt, 0.25); this.time += dt; if (AANRAAK && (this.calm = (this.calm || 0) + dt) > 25) { this.calm = -120; keep(this.L[this.i]); }
    this.ms += (dt * 1000 - this.ms) * Math.min(1, dt * 3.5); this.hold -= dt; if (this.hold > 0) return false;
    const T = this.trial, L = this.L, soft = L.length - 2;
    if (T) { // the change has had time to show in the average
      this.trial = null;
      if (T.down) {                                                                  // no better: once more, further down, and then back to where it began
        const S = this.streak; if (this.ms < S.ms * 0.96 || this.ms < SMOOTH * B) this.streak = null;
        else if (S.tries > 1) { this.i = S.from; this.streak = null; this.useless = this.time + this.pause; this.pause = Math.min(1800, this.pause * 4); this.reset(); return true; }
      }
      if (!T.down && this.ms > (this.i >= soft ? 22 : SMOOTH) * B) { this.later(); this.i++; this.reset(); return true; }
    }
    const gpuSlow = !gpu || gpu > 13 || gpu > this.ms * 0.6;                         // otherwise the time goes elsewhere and a poorer picture would not help
    const free = this.i + 1 < soft, slow = this.ms > (free ? SMOOTH : SOFTER) * B && gpuSlow && this.time >= this.useless;
    this.slow = slow ? this.slow + dt : Math.max(0, this.slow - dt * 2);
    if (this.slow > (free ? 0.5 : 1.2)) {
      if (this.i < L.length - 1) {
        let to = this.i + 1; if (free) { const want = cost(L[this.i]) * AIM * B / Math.max(AIM * B, gpu || this.ms); while (to < soft - 1 && cost(L[to]) > want) to++; }
        if (this.time > 15) this.later(); (this.streak ??= { from: this.i, ms: this.ms, tries: 0 }).tries++; this.i = to; this.trial = { down: true }; this.reset(); return true;
      }
      this.slow = 0;
    }
    const up = this.i - 1, room = up >= 0 && this.ms < 17.6 * B && (!gpu || gpu * cost(L[up]) / cost(L[this.i]) < CLIMB); this.fast = room ? this.fast + dt : 0;
    if (this.fast > (AANRAAK ? 14 : 6)) { if (this.time < (this.wait[up]?.till || 0)) return false; this.i = up; this.trial = { down: false }; this.reset(); return true; }
    return false;
  }
}
