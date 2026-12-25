// ctx.feel: what makes a treatment pleasant to the hand. The host makes one per treatment and runs it every frame.
import { tick, force, ticks } from './tick.js';
import { Ring } from './ring.js';
import { Hold } from './hold.js';
import { Rope } from './rope.js';
import { Bits } from './bits.js';
import { RELEASE, FLOW } from '../audio/feel.js';

export class Feel {
  constructor({ root, toScreen, sfx, loop, touch, gravity, shine }) {
    Object.assign(this, { sfx, loop, touch, gravity, shineAt: shine }); this.ring = new Ring(root, toScreen); this.holds = new Map(); this.active = null; this.loose = new Set(); this.things = new Set();
  }
  tick(kind) { return tick(kind); }
  get force() { return force(); }
  /** Say once what happens: the sound, the tick that belongs to it, and with `ring: true` a beat of the ring, all in the same frame. */
  play(name, { position, intensity = 0.7, ring = false } = {}) { this.sfx(name, intensity, position); if (ring) this.ring.state('give'); }
  /** Has this sound a tick of its own? Then nobody else has to give one. */
  has(name) { return !!name && (name in RELEASE || name in FLOW); }
  /**
   * Call it in down(c). It runs until the button is let go; the host does the rest.
   *   { at, size, need, resist, flow, onPress, onGive, onFlow, onClean, onOver, onSlip, onRelease, id, r, sounds: { press, give, flow, clean }, clean, text, ticks }
   * With an `id` a spot remembers how far it was: whoever comes back to it goes on there. Gives the hold back.
   */
  hold(o) { let h = o.id != null ? this.holds.get(o.id) : null; if (h) h.o = { ...h.o, ...o }; else { h = new Hold(o, this); if (o.id != null) this.holds.set(o.id, h); } this.active?.release(); this.active = h.press(); return h; }
  /** What spot `id` still knows, for snapshot(); and back, for restore(). */
  saveHolds() { return [...this.holds].map(([id, h]) => [id, h.v, +h.given, +h.isClean]); }
  loadHolds(list) { this.active?.release(); this.active = null; this.holds.clear(); for (const [id, v, given, clean] of list || []) { const h = new Hold({ id }, this); h.v = v; h.given = !!given; h.isClean = !!clean; if (given) h.u = 1; this.holds.set(id, h); } }
  release() { if (!this.active) return; this.loose.add(this.active); this.active.release(); this.active = null; }
  /** A string or loose bits with her skin to lie on and the pull of the earth in the space of ctx.onHead. The host moves them and throws them away at the end. */
  rope(o = {}) { return this.keep(new Rope({ surface: this.surface, gravity: this.gravity, ...o })); }
  bits(o = {}) { return this.keep(new Bits({ surface: this.surface, gravity: this.gravity, ...o })); }
  get surface() { return (p, far) => this.touch.skinNear(p, far); }
  keep(t) { this.things.add(t); return t; }
  drop(t) { if (this.things.delete(t)) t.dispose(); }
  /** The short light over a finished part. at: world point, r: metres. */
  shine(at, r = 0.05) { this.shineAt?.(at, r); }
  step(dt) { if (this.active) this.active.step(dt, force()); for (const h of this.loose) if (h.held || !h.step(dt, null)) this.loose.delete(h); for (const t of this.things) t.step(dt); }
  quiet() { this.release(); this.ring.hide(); }
  dispose() { this.quiet(); for (const t of this.things) t.dispose(); this.things.clear(); this.holds.clear(); this.ring.el.remove(); }
}
export { tick, force, ticks, Rope, Bits, Hold, Ring };
