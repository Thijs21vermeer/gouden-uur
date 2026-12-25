// Everything the hairdresser holds or touches: scissors, clips, comb, spray, switches, colour, cloth, chair.
// Each function returns one finished mono sound as a Float32Array (48 kHz).

import {
  Rng, secs, make, clamp, white, pink, drift, filt, filtered, sweep, mix, gainBy, scale,
  modulate, env, fade, unit, mode, strike, grain, bubble, stickSlip, body, peak,
} from './dsp.js';

const noise = (s, rng) => white(secs(s), rng);

// ---------------------------------------------------------------- scissors

// Resonances of a pair of steel blades held in the hand: [Hz, dB, ring time]
const BLADE = [[2380, -7, 0.030], [3710, -3, 0.042], [5230, -2, 0.060], [6890, -3, 0.075], [8640, -6, 0.066], [11200, -10, 0.045]];
// Closing: rubber stop and finger ring (low, short) followed by the blade tips (high, a touch longer).
const STOP = [[690, -7, 0.014], [1180, -5, 0.015], [1930, -4, 0.018], [2870, -3, 0.022], [4360, -5, 0.028], [6480, -9, 0.045], [9050, -13, 0.050]];

/** Steel edge running over steel edge; the contact point moves to the tip, so the colour rises. */
function bladeSlide(seconds, rng, { from = 3300, to = 7200, wet = 0, reverse = false, grit = 1 } = {}) {
  const pulses = stickSlip(seconds, (u) => rng.r(520, 760) * (1 + 0.7 * u), rng, { jitter: 0.38, tau: 0.00012, sigma: 0.75, amp: () => 1 });
  const hiss = noise(seconds, rng);
  const src = make(seconds);
  mix(src, unit(pulses), 0.75 * grit); mix(src, unit(hiss), 0.55);
  const f = (t, u) => { const v = reverse ? 1 - u : u; return (from + (to - from) * v * v) * (1 - 0.3 * wet); };
  const moving = unit(sweep(src, f, 1.1));
  const fixed = unit(body(src, BLADE.map(([hz, d], i) => [hz * (1 + 0.012 * rng.g()), 14 + 3 * i, d])));
  const o = make(seconds);
  mix(o, moving, 0.8); mix(o, fixed, 0.5 * (1 - 0.6 * wet));
  filt(o, 'hp', 1900, 0.7); filt(o, 'hs', 11000, 0.7, -8);
  if (wet) filt(o, 'lp', 6500 - 2500 * wet, 0.7);
  const wob = drift(o.length, rng, 38);
  return modulate(o, wob, 0.22, 0.2);
}

/** The crunch: strands sit in small bundles, each bundle gives way hair by hair. */
function hairCrunch(seconds, hairs, rng, wet = 0) {
  const total = seconds + 0.03, ex = make(total), low = make(total);
  const bundles = Math.max(6, Math.round(Math.sqrt(hairs) * (wet ? 0.85 : 1.1)));
  // Bundles are met one after another by the closing blades: evenly spread with a human wobble.
  const times = [];
  for (let b = 0; b < bundles; b++) times.push(clamp((b + 0.5 + 0.42 * rng.g()) / bundles, 0.01, 0.99));
  const weights = times.map(() => rng.ln(0.65));
  const sum = weights.reduce((a, b) => a + b, 0);
  times.forEach((u, b) => {
    const n = Math.max(1, Math.round(hairs * weights[b] / sum)), at = u * seconds;
    const wide = (wet ? 0.0022 : 0.0012) * rng.r(0.5, 1.6) * Math.sqrt(seconds / 0.12);
    const press = 0.7 + 0.5 * Math.sin(Math.PI * Math.min(1, u * 1.15));
    for (let i = 0; i < n; i++) {
      const t = at + wide * rng.g(); if (t < 0) continue;
      grain(ex, t, (wet ? rng.r(0.00022, 0.0007) : rng.r(0.00006, 0.00026)), press * rng.ln(0.7), rng);
    }
    // The bundle as a whole bends and springs back: the soft body under the grain.
    grain(low, at, rng.r(0.0012, 0.0028), press * Math.sqrt(n) * rng.r(0.6, 1.2), rng);
  });
  const o = make(total);
  if (!wet) {
    const tilt = rng.r(0.9, 1.12);
    mix(o, unit(body(ex, [[2500 * tilt, 0.8, 0], [4200 * tilt, 0.9, 0], [7000 * tilt, 0.8, -4]])), 1);
    filt(o, 'hs', 10500, 0.7, -9);
    mix(o, unit(filt(filtered(low, 'bp', 1450 * tilt, 0.8), 'hp', 600)), 0.30 + 0.20 * clamp(hairs / 650, 0, 1));
    mix(o, unit(body(ex, BLADE.map(([f, d], i) => [f * (1 + 0.01 * rng.g()), 16 + 2 * i, d]))), 0.22);
  } else {
    const tilt = rng.r(0.9, 1.1);
    mix(o, unit(body(ex, [[1500 * tilt, 0.8, -1], [2500 * tilt, 0.9, 0], [4100 * tilt, 0.9, -6]])), 1);
    mix(o, unit(filt(filtered(low, 'bp', 820 * tilt, 0.8), 'hp', 350)), 0.42);
    const drops = make(total);
    for (let i = 0; i < 9; i++) bubble(drops, rng.r(0, seconds), rng.r(900, 2600), rng.ln(0.5), rng, 0.2);
    mix(o, unit(drops), 0.16);
    filt(o, 'hs', 5200, 0.7, -9);
  }
  return o;
}

function closeClick(o, t, amp, rng, { wet = 0, ring = 1 } = {}) {
  const b = rng.r(0.94, 1.07);
  // Two contacts a moment apart: blades first, then the finger ring on its stop.
  const click = make(0.16);
  grain(click, 0.0005, 0.00022, 0.9 * (1 - 0.5 * wet), rng);
  strike(click, 0.0005, STOP, 0.5, rng, { base: b, levels: 2 });
  const second = 0.0005 + rng.r(0.0025, 0.0065);
  grain(click, second, 0.0004, 0.45, rng);
  strike(click, second, STOP.slice(0, 5), 0.42, rng, { base: b * 0.93, levels: 3 });
  strike(click, 0.001, [[4870, -20, 0.09], [6730, -17, 0.13], [9310, -21, 0.11]], ring * (1 - 0.7 * wet), rng, { base: b, levels: 3 });
  if (wet) filt(click, 'hs', 4000, 0.7, -8 * wet);
  scale(click, 1 / peak(click));
  return mix(o, click, amp, t);
}

/** One snip. size 0 = a few hairs, 1 = a handful, 2 = a thick lock. */
export function snip(seed, { size = 1, wet = 0 } = {}) {
  const rng = new Rng(seed);
  const lead = rng.r(0.012, 0.024);
  const long = [rng.r(0.055, 0.080), rng.r(0.095, 0.130), rng.r(0.145, 0.195)][size] * (wet ? 1.12 : 1);
  const hairs = [rng.r(28, 60), rng.r(170, 280), rng.r(520, 820)][size];
  const o = make(lead + long + 0.17);
  const slide = bladeSlide(lead + long + 0.004, rng, { wet, from: rng.r(2900, 3700), to: rng.r(6400, 8200) });
  const T = lead + long;
  gainBy(slide, env([[0, 0], [0.006, 0.7], [lead, 1], [lead + long * 0.3, 0.55], [T * 0.8, 0.6], [T, 1], [T + 0.004, 0]]));
  mix(o, slide, [0.12, 0.10, 0.095][size] * (wet ? 0.7 : 1));
  const crunch = hairCrunch(long, hairs, rng, wet);
  const shape = env([[0, 0.45], [long * 0.12, 0.85], [long * rng.r(0.35, 0.6), 1], [long * 0.86, rng.r(0.65, 0.85)], [long, 0.3], [long + 0.02, 0]]);
  mix(o, gainBy(crunch, shape), [0.13, 0.22, 0.30][size], lead);
  closeClick(o, T + rng.r(0.004, 0.010), [0.72, 1.0, 1.15][size] * (wet ? 0.72 : 1), rng, { wet: wet ? 0.8 : 0, ring: size === 0 ? 1 : 0.6 });
  filt(o, 'hp', wet ? 260 : 420, 0.7);
  return fade(o, 0.001, 0.05);
}

export function snipEmpty(seed) {
  const rng = new Rng(seed), T = rng.r(0.075, 0.115), o = make(T + 0.24);
  const slide = bladeSlide(T + 0.004, rng, { from: rng.r(3300, 4100), to: rng.r(7600, 9200), grit: 0.8 });
  gainBy(slide, env([[0, 0], [0.012, 0.3], [T * 0.6, 0.65], [T, 1], [T + 0.004, 0]]));
  mix(o, slide, 0.17);
  closeClick(o, T + 0.002, 0.85, rng, { ring: 1.8 });
  return fade(filt(o, 'hp', 420), 0.001, 0.08);
}

/** The blades opening again after a cut: quiet, reversed colour, no click. */
export function bladeOpen(seed) {
  const rng = new Rng(seed), T = rng.r(0.07, 0.12);
  const s = bladeSlide(T, rng, { from: 2900, to: 6200, reverse: true, grit: 0.6 });
  return fade(gainBy(s, env([[0, 0], [T * 0.18, 1], [T * 0.5, 0.5], [T, 0]])), 0.002, 0.02);
}

/** Thinning shears: the comb-like blade meets the straight one tooth by tooth. */
export function thinSnip(seed) {
  const rng = new Rng(seed), T = rng.r(0.11, 0.15), o = make(T + 0.2);
  const teeth = rng.int(26, 31), ex = make(T + 0.03), hair = make(T + 0.03);
  for (let i = 0; i < teeth; i++) {
    const t = 0.012 + (T - 0.012) * Math.pow((i + 0.12 * rng.g()) / teeth, 0.92); if (!(t >= 0)) continue;
    grain(ex, t, 0.00016, 0.8 * rng.ln(0.3), rng);
    if (rng.f() < 0.75) for (let k = rng.int(2, 6); k--;) grain(hair, t + rng.r(0, 0.0022), rng.r(0.00008, 0.00028), rng.ln(0.8), rng);
  }
  mix(o, unit(body(ex, BLADE.map(([f, d]) => [f * 1.06, 12, d]))), 0.11);
  mix(o, unit(body(hair, [[2600, 0.8, 0], [4400, 0.9, 0], [7400, 0.8, -5]])), 0.19);
  const slide = bladeSlide(T, rng, { from: 3600, to: 7000 });
  mix(o, gainBy(slide, env([[0, 0], [0.01, 0.4], [T, 1]])), 0.09);
  gainBy(o, env([[0, 0], [0.012, 0.7], [T * 0.6, 1], [T * 0.88, 0.8], [T, 0.4], [T + 0.02, 0.1], [T + 0.05, 0]]));
  filt(o, 'hs', 9000, 0.7, -9);
  closeClick(o, T + 0.004, 0.85, rng, { ring: 1 });
  return fade(filt(o, 'hp', 420), 0.001, 0.06);
}

// ---------------------------------------------------------------- clips and comb

const CLIP = [[540, -8, 0.018], [910, -3, 0.020], [1720, 0, 0.022], [2840, -2, 0.020], [4210, -6, 0.018], [6050, -11, 0.014]];
const SPRING = [[1530, -16, 0.10], [2310, -13, 0.12], [3420, -15, 0.09], [5120, -19, 0.07]];

function creakTicks(seconds, rate, bands, rng, opt) { return unit(body(stickSlip(seconds, rate, rng, opt), bands)); }

export function clipOpen(seed) {
  const rng = new Rng(seed), o = make(0.26), b = rng.r(0.93, 1.08);
  const squeeze = creakTicks(0.10, (u) => 95 + 140 * u, [[1700 * b, 5, 0], [2900 * b, 6, -2], [4600, 4, -5]], rng, { jitter: 0.25, tau: 0.0002 });
  mix(o, gainBy(squeeze, env([[0, 0], [0.03, 0.5], [0.08, 1], [0.1, 0]])), 0.05);
  grain(o, 0.098, 0.0004, 0.2, rng);
  strike(o, 0.098, CLIP, 0.26, rng, { base: b * 1.05 });
  strike(o, 0.099, SPRING, 0.5, rng, { base: b });
  return fade(filt(o, 'hp', 300), 0.001, 0.05);
}
export function clipClose(seed) {
  const rng = new Rng(seed), o = make(0.28), b = rng.r(0.93, 1.08), gap = rng.r(0.007, 0.013);
  grain(o, 0.002, 0.0003, 0.5, rng);
  strike(o, 0.002, CLIP, 0.62, rng, { base: b });
  grain(o, 0.002 + gap, 0.0003, 0.2, rng);
  strike(o, 0.002 + gap, CLIP, 0.30, rng, { base: b * 0.96 });
  strike(o, 0.0025, SPRING, 0.6, rng, { base: b });
  // Hair caught between the jaws gives a short soft crunch.
  const h = make(0.05); for (let i = 0; i < 22; i++) grain(h, 0.004 + rng.exp(0.009), 0.0002, rng.ln(0.7), rng);
  mix(o, unit(filt(h, 'bp', 3800, 0.7)), 0.035);
  return fade(filt(o, 'hp', 260), 0.001, 0.05);
}

const TINES = [[1880, 7, -5], [2760, 8, -4], [3950, 8, -5], [5600, 7, -8]];

/** Teeth gliding through loose hair: a soft rush with very fine grain. */
export function combSmooth(seed) {
  const rng = new Rng(seed), T = rng.r(0.42, 0.62), o = make(T + 0.05), ex = make(T);
  const speed = env([[0, 0], [T * 0.22, 0.75], [T * rng.r(0.45, 0.6), 1], [T * 0.85, 0.55], [T, 0]]);
  for (let t = 0.004; t < T;) { const v = speed(t); grain(ex, t, rng.r(0.00008, 0.0004), v * rng.ln(0.7), rng); t += rng.exp(1 / (300 + 1500 * v)); }
  const rush = sweep(noise(T, rng), (t) => 3000 + 3400 * speed(t), 0.7);
  gainBy(rush, (t) => speed(t) ** 1.5);
  mix(o, unit(rush), 0.055); mix(o, unit(filt(filtered(ex, 'hp', 1500), 'lp', 9500)), 0.05); mix(o, unit(body(ex, TINES)), 0.024);
  filt(o, 'hs', 7500, 0.7, -8);
  modulate(o, drift(o.length, rng, 14), 0.16, 0.2);
  return fade(filt(o, 'hp', 900), 0.01, 0.06);
}

/** Teeth catching in a knot: tension creaks, then the knot gives way in a small burst. */
export function combTangle(seed) {
  const rng = new Rng(seed), o = make(0.85);
  let t = 0.01; const snags = rng.int(4, 6);
  for (let s = 0; s < snags && t < 0.62; s++) {
    const pull = rng.r(0.035, 0.095), force = rng.r(0.45, 1);
    const c = creakTicks(pull, (u) => 70 + 190 * u * force, [[1250, 2.5, -3], [2300, 3, 0], [3900, 3, -3]], rng, { jitter: 0.35, tau: 0.00025, sigma: 0.5 });
    mix(o, gainBy(c, (x, u) => 0.25 + 0.75 * u * u), 0.055 * force, t);
    const at = t + pull, burst = make(0.06);
    for (let i = rng.int(14, 44) * force; i > 0; i--) grain(burst, rng.exp(0.008), rng.r(0.0001, 0.0005), rng.ln(0.8), rng);
    mix(o, unit(body(burst, [[1700, 0.9, -3], [3300, 0.9, 0], [6200, 0.8, -3]])), 0.09 * force, at);
    // A bent tooth springs back.
    strike(o, at + 0.001, [[rng.r(780, 980), -4, 0.028], [rng.r(1500, 1900), -3, 0.022], [rng.r(2700, 3300), -7, 0.016]], 0.13 * force, rng);
    t = at + rng.r(0.03, 0.10);
  }
  const rush = filt(noise(0.78, rng), 'bp', 4200, 0.6);
  mix(o, gainBy(unit(rush), env([[0, 0], [0.1, 0.4], [0.5, 0.6], [0.65, 1], [0.78, 0]])), 0.018);
  filt(o, 'hs', 8000, 0.7, -8);
  return fade(filt(o, 'hp', 420), 0.003, 0.08);
}

// ---------------------------------------------------------------- spray, switches, iron

export function spray(seed) {
  const rng = new Rng(seed), T = rng.r(0.15, 0.21), o = make(T + 0.36), t0 = 0.026;
  // Trigger travel
  grain(o, 0.002, 0.0006, 0.10, rng); strike(o, 0.002, [[620, -6, 0.018], [1350, -5, 0.016], [2500, -8, 0.012]], 0.13, rng);
  // Mist: starts sharp, pressure falls, colour drops with it
  const p = env([[0, 0], [0.007, 1], [0.05, 0.9], [T * 0.75, 0.62], [T, 0.12], [T + 0.07, 0]]);
  const jet = noise(T + 0.07, rng), a = sweep(jet, (t) => 2700 + 2600 * p(t), 0.55), c = filt(filtered(jet, 'hp', 5000), 'lp', 11000);
  const mist = make(T + 0.07); mix(mist, unit(a), 0.85); mix(mist, unit(c), 0.33); filt(mist, 'hs', 9000, 0.7, -5);
  modulate(mist, drift(mist.length, rng, 90), 0.16, 0.2); gainBy(mist, (t) => p(t));
  mix(o, mist, 0.16, t0);
  // Fine drops landing on hair
  const d = make(0.3); for (let i = 0; i < 90; i++) grain(d, 0.03 + rng.r(0, T) + rng.exp(0.03), rng.r(0.0002, 0.0008), rng.ln(0.7), rng);
  mix(o, unit(filt(filt(d, 'bp', 2600, 0.6), 'lp', 6000)), 0.018, t0);
  // Trigger springs back and the pump draws water
  const back = t0 + T + rng.r(0.05, 0.08);
  strike(o, back, [[480, -5, 0.022], [1120, -4, 0.018], [2150, -7, 0.014], [3900, -12, 0.01]], 0.16, rng); grain(o, back, 0.0007, 0.08, rng);
  for (let i = 0; i < 4; i++) bubble(o, back + 0.01 + i * 0.013 + rng.r(0, 0.006), rng.r(480, 900), 0.035 * rng.ln(0.3), rng, 0.25);
  return fade(filt(o, 'hp', 220), 0.001, 0.06);
}

export function switchClick(seed, on = true) {
  const rng = new Rng(seed), o = make(0.16), b = (on ? 1.04 : 0.93) * rng.r(0.97, 1.03);
  const M = [[430, -6, 0.022], [880, -5, 0.018], [1650, -1, 0.014], [2720, 0, 0.012], [4300, -4, 0.009], [6900, -10, 0.007]];
  grain(o, 0.002, 0.0005, 0.06, rng); strike(o, 0.002, M, 0.10, rng, { base: b * 1.2 });
  const t = 0.002 + (on ? 0.017 : 0.012);
  grain(o, t, 0.00025, 0.35, rng); strike(o, t, M, 0.5, rng, { base: b });
  strike(o, t + 0.0035, M, 0.16, rng, { base: b * 0.9 });
  return fade(filt(o, 'hp', 160), 0.001, 0.04);
}

export function ironClick(seed) {
  const rng = new Rng(seed), o = make(0.3), b = rng.r(0.95, 1.06);
  const M = [[760, -6, 0.020], [1480, -3, 0.028], [2650, 0, 0.040], [4120, -3, 0.055], [6300, -7, 0.050], [8700, -13, 0.035]];
  grain(o, 0.002, 0.0003, 0.4, rng); strike(o, 0.002, M, 0.5, rng, { base: b });
  strike(o, 0.002 + rng.r(0.012, 0.02), M, 0.22, rng, { base: b * 1.03 });
  strike(o, 0.003, SPRING, 0.45, rng, { base: b * 0.9 });
  return fade(filt(o, 'hp', 260), 0.001, 0.06);
}

// ---------------------------------------------------------------- colour, foil, cloth

/** Brush with thick colour cream: soft bristles, a sticky start and a small wet let-go. */
export function brushColour(seed) {
  const rng = new Rng(seed), T = rng.r(0.32, 0.5), o = make(T + 0.1);
  const v = env([[0, 0], [T * 0.2, 0.7], [T * 0.55, 1], [T * 0.9, 0.5], [T, 0]]);
  const n = noise(T, rng), cream = sweep(n, (t, u) => 650 + 900 * v(t) + 250 * Math.sin(9 * u), 0.9), bristle = filt(filtered(n, 'bp', 3300, 0.7), 'lp', 5200);
  modulate(cream, drift(cream.length, rng, 34), 0.35, 0.1);
  const s = make(T); mix(s, unit(cream), 0.085); mix(s, unit(bristle), 0.034);
  mix(o, gainBy(s, (t) => v(t)));
  const slip = unit(body(stickSlip(T, (u) => 60 + 60 * u, rng, { tau: 0.0009, sigma: 0.6, jitter: 0.4 }), [[720, 2, 0], [1500, 2, -5]]));
  mix(o, gainBy(slip, (t) => v(t)), 0.018);
  for (let i = 0; i < 7; i++) bubble(o, rng.r(0.02, T * 0.4), rng.r(500, 1300), 0.022 * rng.ln(0.4), rng, 0.3);
  for (let i = 0; i < 3; i++) bubble(o, T * 0.93 + i * rng.r(0.006, 0.014), rng.r(700, 1500), 0.05 * rng.ln(0.3), rng, 0.45);
  return fade(filt(o, 'hp', 220), 0.006, 0.05);
}

const BOWL = [[612, -2, 0.085], [1370, 0, 0.060], [2290, -4, 0.040], [3420, -9, 0.026], [5100, -15, 0.016]];
export function bowl(seed) {
  const rng = new Rng(seed), o = make(1.0), b = rng.r(0.95, 1.05);
  const tap = (t, a) => { grain(o, t, 0.0006, a * 0.2, rng); strike(o, t, BOWL, a, rng, { base: b, levels: 3 }); };
  tap(0.004, 0.26);
  let t = rng.r(0.09, 0.13);
  for (let i = 0; i < rng.int(2, 3); i++) {
    const T = rng.r(0.17, 0.24), n = noise(T, rng), scrape = make(T);
    mix(scrape, unit(body(n, [[640 * b, 5, 0], [1400 * b, 5, 1], [2500, 1, -4]])), 0.045);
    mix(scrape, unit(sweep(n, (x, u) => 700 + 700 * Math.sin(Math.PI * u), 1)), 0.05);
    modulate(scrape, drift(scrape.length, rng, 28), 0.3, 0.1);
    mix(o, gainBy(scrape, (x, u) => Math.sin(Math.PI * u) ** 1.3), 1, t);
    for (let k = 0; k < 3; k++) bubble(o, t + rng.r(0.02, T), rng.r(450, 1000), 0.03 * rng.ln(0.4), rng, 0.3);
    t += T + rng.r(0.02, 0.05);
  }
  tap(t + 0.01, 0.34); if (rng.f() < 0.6) tap(t + rng.r(0.1, 0.14), 0.2);
  return fade(filt(o, 'hp', 200), 0.001, 0.1);
}

/** Aluminium foil: thousands of tiny buckles, each a very short, very bright ping. */
export function foil(seed) {
  const rng = new Rng(seed), T = rng.r(0.7, 1.0), o = make(T + 0.12);
  const moves = []; for (let t = 0; t < T;) { const d = rng.r(0.09, 0.22); moves.push([t, d, rng.r(0.4, 1)]); t += d * rng.r(0.7, 1.3); }
  for (const [t, d, a] of moves) {
    for (let k = Math.round(d * 900 * a); k--;) {
      const at = t + d * rng.f(), f = 2600 * Math.exp(rng.r(0, 1.55)), w = a * rng.ln(1.05) * 0.028;
      mode(o, at, f, w, rng.r(0.002, 0.010)); if (rng.f() < 0.35) grain(o, at, 0.00008, w * 1.6, rng);
    }
    // The whole sheet flexes: a short papery thump
    if (a > 0.7) strike(o, t + d * 0.4, [[310, -4, 0.03], [560, -3, 0.025], [1150, -4, 0.02]], 0.05 * a, rng, { spread: 0.1 });
  }
  return fade(filt(o, 'hp', 260), 0.004, 0.1);
}

/** Nylon cutting cape swung open and laid over the shoulders. */
export function cape(seed) {
  const rng = new Rng(seed), o = make(1.35), flaps = [[0.02, 0.34, 1], [rng.r(0.36, 0.44), 0.30, 0.62], [rng.r(0.72, 0.84), 0.36, 0.34]];
  for (const [t, d, a] of flaps) {
    const n = pink(secs(d), rng), bell = (x, u) => Math.sin(Math.PI * Math.pow(u, 0.62)) ** 1.6;
    mix(o, gainBy(unit(sweep(n, (x, u) => 240 + 760 * Math.sin(Math.PI * u) * a, 0.8)), bell), 0.16 * a, t);
    // The cloth snaps taut near the top of the swing
    const snap = make(0.09); grain(snap, 0.004, 0.006, 1, rng); mix(o, unit(filt(filt(snap, 'lp', 900), 'hp', 90)), 0.11 * a, t + d * 0.42);
    const rustle = make(d + 0.1);
    for (let k = Math.round(520 * a * d / 0.3); k--;) grain(rustle, (d + 0.08) * Math.pow(rng.f(), 0.9), rng.r(0.0001, 0.0006), rng.ln(0.8), rng);
    mix(o, gainBy(unit(body(rustle, [[2300, 0.7, -2], [4600, 0.7, 0], [8000, 0.8, -7]])), (x, u) => Math.sin(Math.PI * u) ** 0.8), 0.042 * a, t);
  }
  return fade(filt(o, 'hp', 70), 0.006, 0.2);
}

/** Terry towel rubbed over wet hair. */
export function towelRub(seed) {
  const rng = new Rng(seed), T = rng.r(0.2, 0.3), n = pink(secs(T), rng), v = (t, u) => Math.sin(Math.PI * Math.pow(u, 0.8)) ** 1.2;
  const o = make(T + 0.02), a = unit(sweep(n, (t, u) => 500 + 1100 * v(t, u), 0.7)), b = unit(filt(filtered(n, 'bp', 2900, 0.6), 'lp', 5000));
  mix(o, a, 0.11); mix(o, b, 0.035);
  modulate(o, drift(o.length, rng, 45), 0.3, 0.1);
  gainBy(o, (t) => v(t, clamp(t / T, 0, 1)));
  return fade(filt(o, 'hp', 180), 0.01, 0.03);
}

export function hairFall(seed) {
  const rng = new Rng(seed), T = rng.r(0.35, 0.6), o = make(T + 0.1), g = make(T + 0.1);
  for (let k = rng.int(45, 85); k--;) grain(g, 0.02 + (T - 0.02) * Math.pow(rng.f(), 1.4), rng.r(0.0006, 0.0026), rng.ln(0.7), rng);
  mix(o, unit(filt(filt(g, 'lp', 3800), 'hp', 500)), 0.05);
  const soft = unit(filt(noise(T, rng), 'bp', 2100, 0.6)); mix(o, gainBy(soft, (t, u) => Math.sin(Math.PI * u) ** 2), 0.016);
  return fade(o, 0.01, 0.1);
}

// ---------------------------------------------------------------- broom

/** One stroke of a soft broom over floorboards. */
export function sweepStroke(seed) {
  const rng = new Rng(seed), T = rng.r(0.42, 0.62), o = make(T + 0.08);
  const v = env([[0, 0], [T * 0.12, 0.55], [T * 0.5, 0.9], [T * 0.8, 1], [T, 0]]), n = noise(T, rng), s = make(T);
  mix(s, unit(sweep(n, (t) => 1500 + 2600 * v(t), 0.6)), 0.10);
  const scratch = make(T); for (let t = 0; t < T; t += rng.exp(1 / 800)) grain(scratch, t, rng.r(0.0002, 0.0009), rng.ln(0.8), rng);
  mix(s, unit(filt(filtered(scratch, 'bp', 2700, 0.6), 'lp', 7500)), 0.07);
  mix(s, unit(filt(pink(s.length, rng), 'bp', 210, 0.9)), 0.03);
  // Bristles tick over the joints between the boards
  for (let t = rng.r(0.05, 0.12); t < T * 0.9; t += rng.r(0.09, 0.15)) strike(s, t, [[170, 0, 0.04], [390, -4, 0.03], [820, -8, 0.02]], 0.05, rng, { spread: 0.05 });
  modulate(s, drift(s.length, rng, 18), 0.2, 0.2);
  mix(o, gainBy(s, (t) => v(t))); filt(o, 'hs', 8000, 0.7, -5);
  return fade(filt(o, 'hp', 110), 0.01, 0.06);
}

// ---------------------------------------------------------------- chair

const HIDE = [[230, 5, -3], [470, 6, 0], [830, 6, -1], [1420, 5, -4], [2350, 4, -9]];

/** Leather creak: hide sticking and slipping over the seat frame. */
export function leather(seed) {
  const rng = new Rng(seed), o = make(1.0);
  let t = 0.01; const parts = rng.int(2, 3);
  for (let i = 0; i < parts; i++) {
    const d = rng.r(0.16, 0.34), top = rng.r(70, 135), b = rng.r(0.85, 1.2);
    const c = unit(body(stickSlip(d, (u) => 28 + top * Math.sin(Math.PI * Math.pow(u, 0.8)), rng, { jitter: 0.22, tau: 0.0007, sigma: 0.45 }), HIDE.map(([f, q, g]) => [f * b, q, g])));
    mix(o, gainBy(c, (x, u) => Math.sin(Math.PI * u) ** 0.7), 0.07 * rng.r(0.6, 1), t);
    t += d * rng.r(0.6, 1.0); if (t > 0.7) break;
  }
  const press = unit(filt(filt(pink(secs(0.6), rng), 'lp', 900), 'hp', 120)); mix(o, gainBy(press, (x, u) => Math.sin(Math.PI * u) ** 2), 0.03);
  return fade(filt(o, 'hp', 110), 0.006, 0.12);
}

export function chairTurn(seed) {
  const rng = new Rng(seed), T = rng.r(0.9, 1.15), o = make(T + 0.2), v = env([[0, 0], [T * 0.2, 0.8], [T * 0.6, 1], [T, 0]]);
  const roll = unit(body(pink(secs(T), rng), [[95, 1.6, 0], [210, 2, -4], [480, 2, -11], [1250, 1.5, -20]])); modulate(roll, drift(roll.length, rng, 11), 0.3, 0.1);
  mix(o, gainBy(roll, (t) => v(t)), 0.085);
  // Ball bearing: many small regular ticks
  const balls = unit(body(stickSlip(T, () => 88, rng, { jitter: 0.06, tau: 0.0004, sigma: 0.5 }), [[1100, 3, 0], [2400, 3, -4]])); mix(o, gainBy(balls, (t) => v(t)), 0.012);
  mix(o, leather(seed + 991), 0.5, 0.05);
  strike(o, T - 0.02, [[120, 0, 0.09], [260, -4, 0.07], [610, -10, 0.04], [1700, -17, 0.03]], 0.12, rng);
  return fade(filt(o, 'hp', 55), 0.01, 0.15);
}

export function chairPump(seed) {
  const rng = new Rng(seed), o = make(0.85), down = 0.02;
  const PEDAL = [[96, 0, 0.12], [184, -2, 0.10], [372, -5, 0.08], [790, -9, 0.06], [1640, -13, 0.05], [2900, -17, 0.04]];
  strike(o, down, PEDAL, 0.24, rng); grain(o, down, 0.0015, 0.07, rng);
  const T = 0.26, oil = make(T), n = noise(T, rng);
  mix(oil, unit(sweep(n, (t, u) => 620 + 1500 * u, 0.9)), 0.07); mix(oil, unit(filtered(n, 'bp', 4300, 0.8)), 0.022);
  modulate(oil, drift(oil.length, rng, 40), 0.25, 0.1); mix(o, gainBy(oil, env([[0, 0], [0.04, 0.8], [0.18, 1], [T, 0]])), 1, down + 0.02);
  const up = down + rng.r(0.36, 0.42);
  strike(o, up, PEDAL, 0.15, rng, { base: 1.16 }); strike(o, up, [[1270, -14, 0.16], [2140, -15, 0.13], [3380, -19, 0.1]], 0.5, rng); grain(o, up, 0.001, 0.05, rng);
  return fade(filt(o, 'hp', 50), 0.002, 0.15);
}

/** Foam squeezed between fingers and hair. */
export function latherSquish(seed) {
  const rng = new Rng(seed), T = rng.r(0.22, 0.42), o = make(T + 0.05), v = (t, u) => Math.sin(Math.PI * Math.pow(u, 0.8)) ** 1.3, up = rng.sign();
  const n = pink(secs(T), rng), wet = unit(sweep(n, (t, u) => 620 * Math.pow(2, up * 1.1 * Math.sin(Math.PI * u) + 0.25), 1.6)); modulate(wet, drift(wet.length, rng, 30), 0.4, 0.05);
  mix(o, gainBy(wet, v), 0.08);
  const fizz = make(T); for (let i = Math.round(T * 1500); i--;) grain(fizz, T * rng.f(), rng.r(0.00008, 0.0004), rng.ln(0.8), rng);
  mix(o, gainBy(unit(filt(filtered(fizz, 'bp', 3700, 0.6), 'lp', 8000)), v), 0.05);
  for (let i = rng.int(4, 9); i--;) bubble(o, rng.r(0.03, T * 0.9), rng.r(700, 2200), 0.022 * rng.ln(0.4), rng, 0.3);
  return fade(filt(o, 'hp', 260), 0.012, 0.05);
}
