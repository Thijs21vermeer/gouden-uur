// Which tick on the trackpad belongs to which sound. Plain numbers, no audio needed: the shell reads this table.
//
//   for (const t of releaseTicks('huid_pop', 0.5)) wait(t.at, () => feel.tick(t.kind));      // when play() is called
//   next = flowGap('huid_flow', pressure);  feel.tick(flowKind('huid_flow'));                // while a loop runs
//
// Better than counting along: audio.onStroke((name, seconds) => ...) tells of every small release you will really hear.
// A sound can still be silent (waiting for a recording) while its tick is already here: touch does not wait for sound.

import { FLOW as SQUELCH } from './samples.js'; // how often matter comes out: follows the switch in test/audio/knippen.js

/** Closer together than this the trackpad runs its ticks into one buzz. */
export const SHORTEST = 0.07;

// kind: 'soft' | 'click' | 'pop', or three of them for light, middle and strong.
// at: seconds between the start of the sound and the moment it lets go. then: ticks that follow, [seconds, kind].
export const RELEASE = {
  huid_pop: { kind: ['click', 'pop', 'pop'], at: 0, then: [null, null, [[0.082, 'soft']]] }, // a deep bump lets go twice
  huid_pearl: { kind: 'click', at: 0 },
  huid_wipe: { kind: 'soft', at: 0.05 },
  huid_peel_tick: { kind: 'soft', at: 0 },
  huid_peel_off: { kind: 'pop', at: 0.03 },
  huid_strip_off: { kind: 'pop', at: 0.02, then: [[0.09, 'click'], [0.18, 'soft']] },
  huid_tik: { kind: 'soft', at: 0 },
  huid_drop: { kind: 'soft', at: 0 },
  huid_plaster: { kind: 'click', at: 0.15 },

  brow_strip_press: { kind: 'click', at: 0.06 },
  brow_wax_rip: { kind: 'pop', at: 0.02, then: [[0.09, 'click']] },
  brow_pluck: { kind: 'click', at: 0 },
  brow_snip: { kind: 'click', at: 0.03 },

  lash_tweezers: { kind: 'soft', at: 0 },
  lash_dip: { kind: 'soft', at: 0 },
  lash_set: { kind: 'click', at: 0 },

  nail_nip: { kind: 'click', at: 0 },
  nail_stone: { kind: 'click', at: 0 },
  nail_glitter: { kind: 'soft', at: 0.02 },
  nail_tap: { kind: 'soft', at: 0 },
};

// every: seconds between two ticks at the gentlest and at the strongest hand; from: below this the trackpad stays still.
export const FLOW = {
  huid_press: { kind: 'soft', every: [0.55, 0.10], from: 0.12 },
  huid_flow: { kind: 'soft', every: [6.5 / SQUELCH.perSecond, 1 / SQUELCH.perSecond], from: 0.05 },
  huid_flow_droog: { kind: 'soft', every: [1.2, 0.18], from: 0.05 },
  huid_flow_dik: { kind: 'soft', every: [1.9, 0.29], from: 0.05 },
  huid_foam: { kind: 'soft', every: [0.95, 0.42], from: 0.10 },
  huid_cloth: { kind: 'soft', every: [1.52, 0.67], from: 0.10 },
  huid_serum: { kind: 'soft', every: [1.34, 0.59], from: 0.10 },
  huid_brush: { kind: 'soft', every: [1.10, 0.36], from: 0.10 },
  huid_cream: { kind: 'soft', every: [1.76, 0.77], from: 0.10 },
  huid_peel: { kind: 'soft', every: [0.40, 0.08], from: 0.04 },
  huid_roller: { kind: 'soft', every: [0.75, 0.19], from: 0.08 },

  brow_wax_spread: { kind: 'soft', every: [0.50, 0.22], from: 0.12 },
  brow_brush: { kind: 'soft', every: [0.55, 0.24], from: 0.10 },
  brow_gel: { kind: 'soft', every: [1.04, 0.45], from: 0.10 },
  brow_paste: { kind: 'soft', every: [1.52, 0.67], from: 0.10 },
  brow_wipe: { kind: 'soft', every: [1.60, 0.56], from: 0.10 },
  lash_foam: { kind: 'soft', every: [0.60, 0.26], from: 0.10 },
  lash_wet: { kind: 'soft', every: [1.04, 0.45], from: 0.10 },
  lash_comb: { kind: 'soft', every: [0.36, 0.13], from: 0.10 },
  nail_file: { kind: 'soft', every: [0.34, 0.13], from: 0.06 },
  nail_buff: { kind: 'soft', every: [0.40, 0.18], from: 0.12 },
  nail_cuticle: { kind: 'soft', every: [0.45, 0.13], from: 0.08 },
  // huid_steam, nail_polish and nail_lamp: nothing to feel.
};

/** The ticks of one played sound: [{ at, kind }], empty when there is nothing to feel. */
export function releaseTicks(name, intensity = 0.5) {
  const r = RELEASE[name]; if (!r) return [];
  const size = Math.min(2, Math.floor(intensity * 3)), pick = (v) => (Array.isArray(v) && Array.isArray(r.kind) ? v[size] : v);
  return [{ at: r.at, kind: pick(r.kind) }, ...(pick(r.then) || []).map(([at, kind]) => ({ at: r.at + at, kind }))];
}

export const flowKind = (name) => FLOW[name]?.kind ?? null;

/** Seconds until the next tick of a running loop, a little uneven as real things are. Infinity = none. */
export function flowGap(name, intensity, random = Math.random) {
  const f = FLOW[name]; if (!f || intensity < f.from) return Infinity;
  return Math.max(SHORTEST, f.every[0] * Math.pow(f.every[1] / f.every[0], Math.min(1, intensity)) * (0.75 + 0.5 * random()));
}
