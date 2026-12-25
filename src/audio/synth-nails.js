// Hands on the cushion: file, buffer, cuticle pusher and nippers, polish, lamp, glitter, stones, and nails on the table.

import { Rng, SR, secs, make, db, pink, white, drift, filt, filtered, sweep, mix, gainBy, modulate, env, fade, unit, grain, body } from './dsp.js';
import { crackle, bubbles } from './synth-loops.js';
import { top, tissue, push, smack, touch, cling } from './synth-flesh.js';

const ring = true;
const R = (x, type, f, q = 0.707, g = 0) => filt(x, type, f, q, g, ring);
const STEEL = [[1340, -5, 0.010], [2380, 0, 0.015], [3600, -3, 0.018], [5100, -9, 0.014]];
/** A fingernail plate on its finger: short, bony, damped by flesh. */
const PLATE = [[940, -3, 0.008], [1720, 0, 0.009], [2900, -5, 0.007], [4300, -12, 0.005]];

/** Grit on nail, running on: the strokes are laid over it. */
export function fileBed(seed, s) {
  const rng = new Rng(seed), n = secs(s), w = white(n, rng), o = make(s);
  mix(o, unit(R(filtered(crackle(s, 2600, rng, [0.00008, 0.0004], 0.5), 'bp', 3500, 0.55, 0, ring), 'lp', 7500)), 0.5);
  const grit = unit(body(w, [[2200, 0.8, 0], [3900, 0.8, -2], [6000, 0.8, -9]], ring)); modulate(grit, drift(n, rng, 40, ring), 0.32, 0.08); mix(o, grit, 0.42);
  modulate(o, drift(n, rng, 6, ring), 0.2, 0.15);
  return R(R(o, 'lp', 7500), 'hp', 600);
}
/** One stroke of the file: it bites, runs and lifts. Nail and finger give it a small wooden body. */
export function fileStroke(seed) {
  const rng = new Rng(seed), T = rng.r(0.10, 0.17), o = make(T + 0.03), up = rng.f() < 0.5 ? 1 : 0.86, v = env([[0, 0], [T * 0.2, 0.75], [T * rng.r(0.4, 0.6), 1], [T * 0.88, 0.6], [T, 0]]), ex = make(T);
  for (let t = 0.001; t < T;) { push(ex, t, rng.r(0.00018, 0.0006), (rng.f() < 0.5 ? -1 : 1) * v(t) * rng.ln(0.45)); t += rng.exp(1 / (1200 + 2600 * v(t))); }
  mix(o, unit(filt(filtered(ex, 'bp', 3500 * up, 0.55), 'lp', 7500)), 0.08); mix(o, gainBy(unit(sweep(white(secs(T), rng), (t) => (2000 + 1500 * v(t)) * up, 0.9)), (t) => v(t) ** 1.3), 0.055); mix(o, unit(body(ex, [[1080 * up, 5, 0], [1900 * up, 5, -4]])), 0.028);
  return fade(filt(filt(o, 'lp', 7500), 'hp', 520), 0.005, 0.025);
}
/** The buffer block: soft foam and a fine grain, back and forth. */
export function buffBed(seed, s) {
  const rng = new Rng(seed), n = secs(s), w = pink(n, rng, ring), o = make(s), turns = Math.round(s * 2.6);
  const rub = unit(body(w, [[800, 0.7, 0], [1700, 0.7, -1], [3300, 0.7, -5]], ring)); gainBy(rub, (t, u) => 0.45 + 0.55 * Math.abs(Math.sin(Math.PI * turns * u)) ** 0.8); modulate(rub, drift(n, rng, 18, ring), 0.2, 0.1); mix(o, rub, 0.8);
  mix(o, unit(R(filtered(crackle(s, 1500, rng, [0.0001, 0.0004], 0.6), 'bp', 2800, 0.6, 0, ring), 'lp', 5500)), 0.24);
  return R(o, 'hp', 260);
}
/** The pusher along the edge of the nail: thin dry skin letting go of the plate. */
export function cuticleBed(seed, s) {
  const rng = new Rng(seed), n = secs(s), w = white(n, rng), o = make(s);
  const scr = unit(body(w, [[2500, 1.1, 0], [4200, 1.1, -5]], ring)); modulate(scr, drift(n, rng, 28, ring), 0.42, 0.04); mix(o, scr, 0.36);
  mix(o, unit(R(filtered(crackle(s, 190, rng, [0.0002, 0.0009], 0.55), 'bp', 1900, 0.7, 0, ring), 'lp', 4400)), 0.55);
  mix(o, unit(body(pink(n, rng, ring), [[620, 0.8, 0], [1300, 0.8, -4]], ring)), 0.22);
  return R(R(o, 'lp', 6000), 'hp', 260);
}
/** A few layers coming loose at once: crisp, but as small as it is. */
export function cuticleTick(seed) {
  const rng = new Rng(seed), o = make(0.12); let t = 0.002, a = 0.4;
  for (let i = rng.int(3, 7); i--;) { touch(o, t, [[rng.r(1100, 1900), 0, 0.007], [rng.r(2300, 3600), -5, 0.005]], a * rng.ln(0.45), rng, rng.r(0.0009, 0.002)); t += rng.r(0.003, 0.02); a *= 0.85; }
  return fade(filt(tissue(o, 5200), 'hp', 380), 0.001, 0.03);
}
/** Cuticle nippers: a small crisp bite, and the jaws just touching. */
export function nip(seed) {
  const rng = new Rng(seed), o = make(0.14), d = rng.r(0.007, 0.013), b = rng.r(0.9, 1.12);
  mix(o, top(gainBy(unit(filt(filtered(cling(d + 0.006, () => 900, rng, { w: [0.0003, 0.0011] }), 'bp', 2300 * b, 0.7), 'lp', 5200)), (t, u) => Math.sin(Math.PI * Math.pow(u, 0.8)))), 0.40, 0.001);
  touch(o, 0.001 + d * 0.6, [[1050 * b, 0, 0.010], [1900 * b, -3, 0.009]], 0.34, rng, 0.0018); touch(o, 0.001 + d, STEEL, 0.17, rng, 0.0014); touch(o, 0.001 + d + rng.r(0.04, 0.055), STEEL, 0.018, rng, 0.003);
  return fade(filt(tissue(o, 6000), 'hp', 280), 0.0015, 0.03);
}
/** A loaded brush gliding: nearly nothing, thick and wet. */
export function polishBed(seed, s) {
  const rng = new Rng(seed), n = secs(s), w = pink(n, rng, ring), o = make(s);
  const wet = unit(body(w, [[560, 0.8, 0], [1200, 0.8, -1], [2300, 0.8, -7]], ring)); modulate(wet, drift(n, rng, 7, ring), 0.3, 0.1); mix(o, wet, 0.8);
  mix(o, unit(R(bubbles(s, 26, rng, 600, 1900, 0.6, 0.08), 'lp', 2600)), 0.16); mix(o, unit(R(filtered(crackle(s, 500, rng, [0.0002, 0.0008], 0.5), 'bp', 2600, 0.7, 0, ring), 'lp', 4600)), 0.20);
  return R(R(o, 'lp', 4800), 'hp', 260);
}
/** The lamp: a little transformer and its LEDs. Every partial fits the loop exactly, so it cannot tick. */
export function lampHum(seed, s) {
  const rng = new Rng(seed), n = secs(s), o = make(s), whole = (f) => Math.round(f * n / SR) * SR / n;
  for (const [f, d] of [[100, 0], [200, -5], [300, -10], [400, -13], [600, -19], [800, -24], [1200, -30]]) { const w = 2 * Math.PI * whole(f) / SR, a = db(d), p = rng.r(0, 6.28); for (let i = 0; i < n; i++) o[i] += a * Math.sin(w * i + p); }
  unit(o); mix(o, unit(R(body(white(n, rng), [[1100, 0.5, 0], [2600, 0.5, -6]], ring), 'lp', 5000)), 0.10);
  return R(o, 'hp', 70);
}
/** A small piezo behind plastic: friendly, short, not shrill. */
export function lampBeep() {
  const o = make(0.22), n = secs(0.12), f = 1975; for (let i = 0; i < n; i++) { const t = i / SR, e = Math.min(1, t / 0.006) * Math.min(1, (0.12 - t) / 0.03); o[i] = e * (Math.sin(2 * Math.PI * f * t) + 0.16 * Math.sin(4 * Math.PI * f * t) + 0.09 * Math.sin(6 * Math.PI * f * t)); }
  return fade(filt(o, 'lp', 6000), 0.002, 0.03);
}
/** A pinch of glitter raining on wet gel. */
export function glitter(seed) {
  const rng = new Rng(seed), T = rng.r(0.38, 0.55), o = make(T + 0.05), ex = make(T);
  for (let i = rng.int(110, 190); i--;) { const u = Math.pow(rng.f(), 1.4); push(ex, 0.004 + (T - 0.012) * u, rng.r(0.00014, 0.0004), (rng.f() < 0.5 ? -1 : 1) * rng.ln(0.5) * (1 - 0.5 * u)); }
  mix(o, top(filt(filtered(ex, 'bp', 5200, 0.6), 'lp', 8000)), 0.5); mix(o, top(filtered(ex, 'bp', 2300, 1)), 0.14);
  return fade(filt(o, 'hp', 900), 0.004, 0.06);
}
/** A little stone set down in gel: a small hard touch that is caught at once. */
export function stone(seed) {
  const rng = new Rng(seed), o = make(0.11), b = rng.r(0.93, 1.08);
  touch(o, 0.001, PLATE.map(([f, d, t]) => [f * 1.35 * b, d, t]), 0.42, rng, 0.0012); smack(o, 0.004, 620 * b, 0.22, rng); if (rng.f() < 0.6) smack(o, rng.r(0.018, 0.035), 900 * b, 0.07, rng);
  return fade(filt(tissue(o, 5000), 'hp', 240), 0.001, 0.02);
}
/** Finished nails on the table. size 0 = one nail, 1 = a roll of four fingers, 2 = two rolls. */
export function tap(seed, size) {
  const rng = new Rng(seed), at = [], gap = rng.r(0.056, 0.078); let t = 0.001;
  for (let r = 0; r < [1, 1, 2][size]; r++) { for (let k = 0; k < (size ? 4 : 1); k++) { at.push([t, k]); t += gap * rng.r(0.88, 1.12); } t += rng.r(0.10, 0.15); }
  const o = make(at.at(-1)[0] + 0.14), nail = [1.10, 1.0, 0.95, 0.88].map((x) => x * rng.r(0.98, 1.02));
  for (const [when, k] of at) {
    const a = [0.72, 0.85, 1, 0.92][k] * rng.r(0.8, 1.1);
    touch(o, when, PLATE.map(([f, d, t]) => [f * nail[k], d, t]), 0.30 * a, rng, 0.0011); touch(o, when, [[205, 0, 0.050], [370, -3, 0.036], [690, -7, 0.022]], 0.30 * a, rng, 0.003); // the wooden table answers
  }
  return fade(filt(tissue(o, 5200), 'hp', 100), 0.001, 0.05);
}
