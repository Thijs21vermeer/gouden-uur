// Two fingers over the trackpad, without pressing: a swipe that begins sideways turns the view, like dragging with two fingers does.
// Up and down stays what it was (nearer, or the size of the tool), so a mouse wheel never turns anything.
// Unless the player has lifted the view (looking down on the crown, for instance): then up and down brings it back as well.

/** So far a finger may slip while a tool is in the hand; right after a stroke twice as far, and then up and down as well. */
export const SLIP = 24;
export class Swipe {
  /** turn(dx, dy): pixels, as if the picture were dragged that far. lifted(): true while the player's own view is far from its usual height.
   *  slack(): how many pixels before it counts, for a hand at work whose second finger slips. */
  constructor(turn, lifted, slack) { this.turn = turn; this.lifted = lifted; this.slack = slack; this.at = -1e9; this.x = this.y = 0; this.is = null; this.need = 4; }
  /** A press ends it: what still glides on after the fingers left does nothing any more. */
  stop() { this.is = 'over'; }
  /** true: this wheel event was for the view. */
  take(e) {
    if (e.ctrlKey || e.deltaMode) return false; const now = performance.now(); if (now - this.at > 170) { this.x = this.y = 0; this.is = null; this.need = this.slack?.() || 4; } this.at = now; if (this.is === 'over') return true;
    if (!this.is) { this.x += e.deltaX; this.y += e.deltaY; const X = Math.abs(this.x), Y = Math.abs(this.y), need = this.need; if (Math.max(X, Y) < need) return X > Y || need > SLIP || !!this.lifted?.(); this.is = X > Y || this.lifted?.() ? 'turn' : 'rest'; }
    if (this.is !== 'turn') return false; const s = e.webkitDirectionInvertedFromDevice === false ? 1 : -1; this.turn(s * e.deltaX, s * e.deltaY); return true;
  }
}
