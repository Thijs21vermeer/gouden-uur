// Hold, resistance, release, flow. One hold belongs to one spot; the host runs it while the button is down.
//   press: something gives way, first quickly, then ever slower          onPress(k, strain, dt)
//   give:  it lets go, in one clear moment                                 onGive()
//   flow:  it keeps coming for as long as the player holds                 onFlow(v, dv, dt)
//   clean: nothing more comes: "Schoon, laat maar los"                     onClean()
//   over:  still pushing on a clean spot                                   onOver(seconds, dt)
//   let go too early: it springs back                                      onSlip(k)
// size: 0 a blackhead, 0.5 a pimple, 1 a deep bump: how heavy the release sounds and feels.
// Holding with an ordinary mouse is always enough. Pressing harder on a trackpad makes it quicker, by two thirds at most.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export class Hold {
  constructor(o, feel) {
    this.o = { need: 0.8, resist: 0.6, flow: 1.6, again: 0.4, size: 0.5, r: 38, ticks: true, clean: 'Schoon, laat maar los', text: '', ...o }; this.feel = feel; this.u = 0; this.v = 0; this.given = false; this.isClean = false; this.held = false; this.over = 0; this.stage = 'press'; this.t = 0; this.seed = Math.random() * 50; this.lastTick = 0; this.pulse = 1;
  }
  /** How far it has given way, 0..1: quick at first, then slower and slower. */
  get k() { const r = clamp(this.o.resist); return 1 - Math.pow(1 - clamp(this.u), 1 + 1.7 * r); }
  /** Tension, 0..1: rises until it lets go. */
  get strain() { return this.given ? 0 : Math.pow(clamp(this.u), 1.6); }
  get at() { return this.o.at; }
  press() {
    this.held = true; const R = this.feel.ring, o = this.o; R.show({ at: o.at, r: o.r, text: o.text }); if (this.isClean) { this.stage = 'clean'; R.state('clean'); R.set(1); R.text(o.clean); } else if (this.given) { this.stage = 'press'; this.u = 1 - o.again; R.set(this.v); R.state('flow'); } else this.stage = 'press'; if (o.sounds?.press && !this.isClean) this.feel.loop(o.sounds.press, true, this.where, 0.3); return this;
  }
  get where() { const a = this.o.at; return typeof a === 'function' ? a() : a; }
  release() {
    if (!this.held) return; this.held = false; const o = this.o, S = o.sounds || {}; for (const n of [S.press, S.flow]) if (n) this.feel.loop(n, false); if (!this.given) { o.onSlip?.(this.k, this); } this.feel.ring.hide(); o.onRelease?.(this);
  }
  /** Every frame. force: 0..1 on a pressure trackpad, otherwise null. */
  step(dt, force) {
    const o = this.o, R = this.feel.ring, S = o.sounds || {}; this.t += dt; const fast = 1 + 0.67 * (force ?? 0);
    if (!this.held) { if (!this.given && this.u > 0) { this.u *= Math.exp(-dt / 0.13); if (this.u < 0.004) this.u = 0; o.onPress?.(this.k, this.strain, dt, this); } return this.u > 0; }
    if (this.stage === 'press') {
      this.u += dt * fast / Math.max(0.05, o.need); if (this.u >= 1) { this.u = 1; const first = !this.given; this.given = true; this.stage = 'flow'; if (S.press) this.feel.loop(S.press, false); if (first) { if (o.ticks && !this.feel.has(S.give)) this.feel.tick(o.size < 0.25 ? 'click' : 'pop'); if (S.give) this.feel.sfx(S.give, clamp(o.size), this.where); R.state('give'); o.onPress?.(1, 1, dt, this); o.onGive?.(this); this.beat = 0.16; } else if (o.ticks && !this.feel.has(S.flow)) this.feel.tick('soft'); if (!(o.flow > 0)) return this.done(); if (S.flow) this.feel.loop(S.flow, true, this.where, 0.7); }
      else { if (!this.given) { R.set(this.k); o.onPress?.(this.k, this.strain, dt, this); if (S.press) this.feel.loop(S.press, true, this.where, 0.3 + 0.7 * this.strain); if (o.ticks && !this.feel.has(S.press) && this.strain > 0.25 && this.t - this.lastTick > 0.17 - 0.10 * this.strain) { this.lastTick = this.t; this.feel.tick('soft'); } } }
      R.place(dt, this.strain); return true;
    }
    if (this.stage === 'flow') {
      // it comes in small waves, never like water from a tap
      const t = this.t + this.seed, wave = 0.72 + 0.34 * Math.sin(t * 7.1) * Math.sin(t * 2.3 + 1) + 0.3 * Math.max(0, Math.sin(t * 3.7)); this.pulse = wave; const left = 1 - this.v, dv = Math.min(left, dt / o.flow * fast * wave * (left < 0.2 ? 0.45 + left * 2.75 : 1)); this.v += dv; this.beat = Math.max(0, (this.beat || 0) - dt); if (!this.beat) { R.state('flow'); R.set(this.v); }
      if (S.flow) this.feel.loop(S.flow, true, this.where, 0.35 + 0.5 * wave); if (o.ticks && !this.feel.has(S.flow) && this.t - this.lastTick > 0.15) { this.lastTick = this.t; this.feel.tick('soft'); } o.onFlow?.(this.v, dv, dt, this); if (this.v > 0.9995) return this.done(); R.place(dt); return true;
    }
    if (this.stage === 'clean') { this.over += dt; R.place(dt); if (this.over > 0.7) o.onOver?.(this.over - 0.7, dt, this); return true; } return true;
  }
  done() { const o = this.o, S = o.sounds || {}; this.v = 1; this.isClean = true; this.stage = 'clean'; this.over = 0; if (S.flow) this.feel.loop(S.flow, false); if (S.clean) this.feel.sfx(S.clean, 0.7, this.where); if (o.ticks && !this.feel.has(S.clean)) this.feel.tick('click'); const R = this.feel.ring; R.set(1); R.state('clean'); R.text(o.clean); o.onClean?.(this); R.place(0); return true; }
}
