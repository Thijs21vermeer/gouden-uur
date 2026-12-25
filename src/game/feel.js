// The tick under the finger that belongs to a sound of the hair game. In the Mac app it reaches the trackpad, everywhere else nothing happens.
// Sounds of the other treatments have their ticks in src/audio/feel.js and are not in this list.
let last = -1e9, rank = 0; const RANK = { soft: 1, click: 2, pop: 3 };
export function tick(kind = 'soft') {
  const now = performance.now(), r = RANK[kind]; if (!r || (now - last < 26 && r <= rank)) return false; last = now; rank = r; tick.log?.push([kind, now]);
  try { window.webkit?.messageHandlers?.voel?.postMessage(kind); } catch { /* no trackpad to feel */ } return true;
}
export const TICK = { snip_dry: 'click', snip_wet: 'click', thin_snip: 'soft', foil: 'click', iron_click: 'click', clip_close: 'pop', clip_open: 'click', switch_on: 'click', switch_off: 'soft', camera: 'click', cape: 'soft', comb_tangle: 'soft', spray: 'soft' };
// while something runs: seconds between two soft ticks
export const FLOW = { comb_smooth: .28, clippers_hair: .09, comb_stroke: .16, lather: .3, towel: .22, sweep: .24 };
