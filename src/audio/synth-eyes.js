// Brows and lashes from ten centimetres: wax, strips, tweezers, tiny scissors, spoolies and the click of a lash that sits.

import { Rng, secs, make, pink, white, drift, filt, filtered, sweep, mix, gainBy, modulate, fade, unit, body } from './dsp.js';
import { crackle } from './synth-loops.js';
import { top, tissue, push, smack, film, touch, cling, puff, thump, sweepOff } from './synth-flesh.js';

const ring = true;
const R = (x, type, f, q = 0.707, g = 0) => filt(x, type, f, q, g, ring);
/** Thin spring steel of tweezers and brow scissors, held in the hand: it ticks, it does not ring. */
const FINE = [[1480, -6, 0.008], [2650, 0, 0.013], [3900, -3, 0.015], [5400, -9, 0.012]];

/** The strip coming off in one quick sweep: cloth, wax, and skin that comes along and falls back. */
export const waxRip = (seed) => sweepOff(seed, { T: [0.13, 0.20], hz: [760, 1900], rate: 900, w: [0.0003, 0.0014], lp: 5200, cloth: -5, skin: 0.5, sticky: [2, 5], wet: -15 });
/** One hair out of its root: a tiny soft "tk" and the skin jumping back. */
export function pluck(seed) {
  const rng = new Rng(seed), o = make(0.13), f = rng.r(980, 1650);
  smack(o, 0.002, f, 0.5, rng); smack(o, 0.002 + rng.r(0.0005, 0.003), f * rng.r(1.9, 2.4), 0.20, rng); thump(o, 0.003, rng.r(200, 290), 0.006, 0.011, 0.30);
  if (rng.f() < 0.45) smack(o, rng.r(0.018, 0.045), f * rng.r(0.6, 0.9), rng.r(0.05, 0.12), rng); touch(o, rng.r(0.006, 0.011), FINE, 0.022, rng, 0.0015);
  return fade(film(filt(tissue(o, 4400), 'hp', 140), rng, -14), 0.0015, 0.03);
}
/** Warm wax drawn out with a small wooden spatula: thick, slow, a little wood on skin. */
export function waxSpread(seed, s) {
  const rng = new Rng(seed), n = secs(s), w = pink(n, rng, ring), o = make(s);
  const wax = unit(body(w, [[300, 0.9, -1], [680, 0.9, 0], [1300, 0.8, -7]], ring)); modulate(wax, drift(n, rng, 10, ring), 0.32, 0.1); modulate(wax, drift(n, rng, 2, ring), 0.28, 0.1); mix(o, wax, 0.8);
  mix(o, unit(R(filtered(crackle(s, 170, rng, [0.0005, 0.0018], 0.7), 'bp', 1250, 0.8, 0, ring), 'lp', 3000)), 0.45);
  const wood = unit(R(body(w, [[2100, 1.2, 0], [3400, 1.4, -4]], ring), 'lp', 5200)); modulate(wood, drift(n, rng, 24, ring), 0.3, 0.05); mix(o, wood, 0.14);
  return R(o, 'hp', 140);
}
/** A cloth strip laid on the wax and rubbed down. */
export function stripPress(seed) {
  const rng = new Rng(seed), T = rng.r(0.28, 0.38), o = make(T + 0.09);
  thump(o, 0.001, rng.r(145, 190), 0.010, 0.026, 0.40); mix(o, puff(rng, { f: rng.r(420, 640), attack: 0.010, decay: 0.018 }), 0.36, 0.001);
  const v = (t, u) => Math.sin(Math.PI * Math.pow(u, 0.7)) ** 1.3, n = pink(secs(T), rng), rub = make(T);
  mix(rub, unit(sweep(n, (t, u) => 620 + 780 * v(t, u), 0.7)), 0.8); mix(rub, unit(filt(filtered(n, 'bp', 2600, 0.6), 'lp', 4600)), 0.30); modulate(rub, drift(rub.length, rng, 30), 0.22, 0.1);
  mix(o, gainBy(rub, v), 0.085, 0.035);
  return fade(filt(o, 'hp', 110), 0.0008, 0.05);
}
/** Small brow scissors: a thin slide and a light closing. feel.js knows the closing comes a little later. */
export function browSnip(seed) {
  const rng = new Rng(seed), o = make(0.17), T = rng.r(0.028, 0.038);
  mix(o, top(gainBy(unit(sweep(white(secs(T), rng), (t, u) => 2700 + 1700 * u, 1)), (t, u) => Math.sin(Math.PI / 2 * u) ** 1.3)), 0.15, 0.001); mix(o, top(filt(filtered(cling(T, () => 260, rng, { w: [0.0003, 0.0009] }), 'bp', 2400, 0.7), 'lp', 5000)), 0.20, 0.001);
  touch(o, T, FINE, 0.42, rng, 0.0016); touch(o, T, [[760, 0, 0.012]], 0.16, rng, 0.003);
  return fade(filt(tissue(o, 6000), 'hp', 420), 0.002, 0.03);
}
/** Bristles over short hairs. fine = 0 for a brow spoolie, 1 for a lash comb. */
function bristles(seed, s, fine) {
  const rng = new Rng(seed), n = secs(s), w = white(n, rng), o = make(s), hz = fine ? 4300 : 3100;
  mix(o, unit(R(filtered(crackle(s, fine ? 700 : 1000, rng, [0.0001, fine ? 0.0003 : 0.0005], 0.6), 'bp', hz, 0.6, 0, ring), 'lp', 7000)), 0.60);
  const rush = unit(body(w, [[hz * 0.62, 0.7, 0], [hz * 1.25, 0.7, -3]], ring)); modulate(rush, drift(n, rng, 15, ring), 0.3, 0.1); mix(o, rush, fine ? 0.28 : 0.42);
  modulate(o, drift(n, rng, 5, ring), 0.24, 0.12);
  return R(R(o, 'lp', 6800), 'hp', fine ? 900 : 480);
}
export const browBrush = (seed, s) => bristles(seed, s, 0);
export const lashComb = (seed, s) => bristles(seed, s, 1);
/** One stroke of the little brush: hairs springing back one after another. */
export function brushFlick(seed, fine = 0) {
  const rng = new Rng(seed), T = rng.r(0.07, 0.13), o = make(T + 0.03), ex = make(T), v = (u) => Math.sin(Math.PI * Math.pow(u, 0.65));
  for (let i = Math.round(T * (fine ? 380 : 620)); i--;) { const u = rng.f(); push(ex, T * u, rng.r(0.00025, 0.0009), (rng.f() < 0.5 ? -1 : 1) * v(u) * rng.ln(0.5)); }
  mix(o, top(filt(filtered(ex, 'bp', fine ? 3900 : 2700, 0.6), 'lp', 6500)), 0.55);
  mix(o, gainBy(unit(filtered(white(secs(T), rng), 'bp', fine ? 3600 : 2300, 0.7)), (t, u) => v(u) ** 1.5), 0.05);
  return fade(filt(o, 'hp', fine ? 800 : 420), 0.006, 0.025);
}

/** The points of the tweezers meeting, softly. */
export function tweezers(seed) {
  const rng = new Rng(seed), o = make(0.09), b = rng.r(0.95, 1.12), M = FINE.map(([f, d, t]) => [f * b, d, t]);
  touch(o, 0.001, M, 0.4, rng, 0.0014); if (rng.f() < 0.5) touch(o, rng.r(0.007, 0.014), M, 0.12, rng, 0.0014); touch(o, 0.001, [[620, 0, 0.010]], 0.12, rng, 0.003);
  return fade(filt(tissue(o, 6000), 'hp', 380), 0.001, 0.02);
}
/** The root of a lash through a bead of glue: hardly a sound, soft and thick. */
export function dip(seed) {
  const rng = new Rng(seed), o = make(0.2), f = rng.r(520, 860), T = rng.r(0.05, 0.09); smack(o, 0.002, f, 0.42, rng);
  mix(o, top(gainBy(unit(sweep(pink(secs(T), rng), (t, u) => f * (0.9 + 0.5 * u), 1.4)), (t, u) => Math.sin(Math.PI * u) ** 1.3)), 0.12, 0.012); smack(o, 0.014 + T, f * rng.r(1.3, 1.8), 0.24, rng);
  return fade(film(filt(tissue(o, 2400), 'hp', 180), rng, -18), 0.002, 0.03);
}
/** A lash that sits. Two soft contacts a few milliseconds apart, the second one neat: together one small click. */
export function lashSet(seed) {
  const rng = new Rng(seed), o = make(0.08), d = rng.r(0.0045, 0.0075), b = rng.r(0.94, 1.07);
  smack(o, 0.001, 820 * b, 0.34, rng); touch(o, 0.001 + d, [[1350 * b, -3, 0.008], [2600 * b, 0, 0.009], [3950 * b, -7, 0.007]], 0.5, rng, 0.0011, 0.012);
  return fade(filt(tissue(o, 5200), 'hp', 260), 0.001, 0.02);
}
