// The tick under the finger. In the Mac app it reaches the trackpad, everywhere else nothing happens.
// At most forty a second get through there; here a soft one gives way to a clear one that comes at the same moment.
let last = -1e9, rank = 0; const RANK = { soft: 1, click: 2, pop: 3 };
export const ticks = { sent: 0, log: null };   // log: set an array to see them in a test
export function tick(kind = 'soft') {
  const now = performance.now(), r = RANK[kind]; if (!r || (now - last < 26 && r <= rank)) return false; last = now; rank = r; ticks.sent++; ticks.log?.push({ kind, at: now });
  try { window.webkit?.messageHandlers?.voel?.postMessage(kind); } catch { /* no trackpad to feel */ } return true;
}
/** 0..1 on a pressure trackpad, null without one. */
export const force = () => { const f = window.__druk; return typeof f === 'number' && Number.isFinite(f) ? Math.min(1, Math.max(0, f)) : null; };
