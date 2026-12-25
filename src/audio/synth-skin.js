// Skin treatments at ten centimetres: cleaning, steam, masks, strips and care. And the client's breath.
// Pressing, popping and flowing live in synth-flesh.js; its rule holds here too: skin and wet things have no hard edges.

import { Rng, secs, make, db, white, pink, drift, filt, filtered, sweep, mix, gainBy, modulate, env, fade, unit, body } from './dsp.js';
import { crackle, bubbles } from './synth-loops.js';
import { top, ease, tissue, smack, trail, plop, film, touch, cling, puff, thump, sweepOff } from './synth-flesh.js';

const ring = true;
const R = (x, type, f, q = 0.707, g = 0) => filt(x, type, f, q, g, ring);

/** A hard little pearl coming free: a tiny moist "tik", and the skin closing behind it. */
export function pearl(seed) {
  const rng = new Rng(seed), o = make(0.16), f = rng.r(1250, 1950);
  smack(o, 0.002, f, 0.6, rng); smack(o, 0.002 + rng.r(0.001, 0.004), f * rng.r(0.42, 0.55), 0.42, rng); thump(o, 0.002, rng.r(210, 290), 0.006, 0.010, 0.16);
  if (rng.f() < 0.7) smack(o, rng.r(0.028, 0.065), f * rng.r(0.5, 0.8), rng.r(0.08, 0.18), rng);
  return fade(film(filt(tissue(o, 3000), 'hp', 170), rng, -13), 0.002, 0.03);
}

// ---------------------------------------------------------------- cleaning and steaming

/** One pass of a warm wet cloth over skin: broad, soft, with water in it. */
export function wipe(seed) {
  const rng = new Rng(seed), T = rng.r(0.42, 0.62), o = make(T + 0.12), v = env([[0, 0], [T * 0.16, 0.5], [T * rng.r(0.36, 0.52), 1], [T * 0.8, 0.55], [T, 0]]), n = pink(secs(T), rng), s = make(T);
  const rub = sweep(n, (t) => 330 + 620 * v(t), 0.7); modulate(rub, drift(rub.length, rng, 19), 0.34, 0.1); mix(s, unit(rub), 0.75); mix(s, unit(filt(filtered(n, 'bp', 1900, 0.7), 'lp', 3000)), 0.20); mix(s, unit(filt(filtered(n, 'lp', 240), 'hp', 90)), 0.28);
  mix(o, top(gainBy(s, (t) => v(t) ** 1.15)), 0.75);
  for (let t = T * 0.12; t < T * 0.98; t += 0.018 + rng.exp(0.05)) smack(o, t, rng.r(420, 1500), Math.min(0.3, 0.13 * rng.ln(0.6)) * (0.4 + 0.6 * v(t)), rng); // drops and film squeezed under the cloth
  trail(o, rng, { from: T * 0.96, span: 0.09, count: rng.int(1, 3), lo: 500, hi: 1300, amp: 0.13 });
  return fade(film(filt(tissue(o, 3000), 'hp', 110), rng, -15), 0.012, 0.06);
}
/** Creamy cleansing foam under circling fingers: more cream than fizz. */
export function foamBed(seed, s) {
  const rng = new Rng(seed), n = secs(s), o = make(s);
  mix(o, unit(R(filtered(crackle(s, 3600, rng, [0.0001, 0.0005], 0.6), 'bp', 2700, 0.55, 0, ring), 'lp', 5200)), 0.42);
  mix(o, unit(R(bubbles(s, 110, rng, 900, 3000, 0.6, 0.1), 'lp', 3600)), 0.30);
  const skin = unit(body(pink(n, rng, ring), [[420, 0.8, 0], [950, 0.8, -3]], ring)); modulate(skin, drift(n, rng, 2.6, ring), 0.45, 0.05); modulate(skin, drift(n, rng, 12, ring), 0.25, 0.1); mix(o, skin, 0.72);
  modulate(o, drift(n, rng, 1.9, ring), 0.2, 0.2);
  return R(R(o, 'lp', 6000), 'hp', 200);
}
export function foamSwirl(seed) {
  const rng = new Rng(seed), T = rng.r(0.32, 0.56), o = make(T + 0.06), v = (t, u) => Math.sin(Math.PI * Math.pow(u, 0.85)) ** 1.4, n = pink(secs(T), rng), q = sweep(n, (t, u) => 420 + 520 * v(t, u), 1);
  modulate(q, drift(q.length, rng, 16), 0.4, 0.08); mix(o, top(gainBy(unit(q), v)), 0.6); mix(o, top(gainBy(unit(filt(filtered(cling(T, () => 1500, rng, { w: [0.0003, 0.0009] }), 'bp', 2500, 0.6), 'lp', 4800)), v)), 0.22);
  for (let i = rng.int(2, 6); i--;) smack(o, T * rng.r(0.15, 0.9), rng.r(600, 1700), 0.10 * rng.ln(0.5), rng);
  return fade(filt(o, 'hp', 180), 0.02, 0.06);
}
/** Facial steamer: a soft steady plume, and water simmering inside the housing. */
export function steam(seed, s) {
  const rng = new Rng(seed), n = secs(s), w = white(n, rng), o = make(s);
  const plume = unit(body(w, [[1500, 0.5, -5], [3400, 0.5, 0], [6400, 0.6, -4]], ring)); modulate(plume, drift(n, rng, 6, ring), 0.055, 0.3); modulate(plume, drift(n, rng, 0.7, ring), 0.09, 0.3); mix(o, plume, 0.85);
  mix(o, unit(R(pink(n, rng, ring), 'bp', 420, 0.7)), 0.22);
  const simmer = unit(R(bubbles(s, 26, rng, 170, 560, 0.7, 0.2), 'lp', 800)), g = drift(n, rng, 1.5, ring); gainBy(simmer, (t, u, i) => Math.max(0, 0.6 + 0.6 * g[i])); mix(o, simmer, 0.20);
  return R(R(o, 'hs', 8000, 0.7, -7), 'hp', 130);
}

// ---------------------------------------------------------------- masks and care

/** A wide brush laying down thick gel. */
export function gelBrush(seed, s) {
  const rng = new Rng(seed), n = secs(s), w = pink(n, rng, ring), o = make(s);
  const gel = unit(body(w, [[320, 0.9, 0], [700, 0.9, 0], [1500, 0.8, -8]], ring)); modulate(gel, drift(n, rng, 12, ring), 0.38, 0.08); modulate(gel, drift(n, rng, 2.8, ring), 0.30, 0.1); mix(o, gel, 0.8);
  for (let t = rng.exp(0.1); t < s; t += 0.015 + rng.exp(0.085)) smack(o, t, rng.r(360, 1300), 0.55 * rng.ln(0.6), rng, ring);
  mix(o, unit(R(filtered(crackle(s, 1300, rng, [0.0003, 0.0012], 0.5), 'bp', 2100, 0.6, 0, ring), 'lp', 3600)), 0.14);
  return R(R(o, 'lp', 3400), 'hp', 140);
}
/** A rubbery mask coming off: elastic, a little sticky, warm. Nothing tears. */
export function peelBed(seed, s) {
  const rng = new Rng(seed), n = secs(s), w = pink(n, rng, ring), o = make(s), force = drift(n, rng, 8, ring), slow = drift(n, rng, 1.5, ring);
  const pull = unit(body(w, [[270, 1.1, 0], [620, 1, -2], [1250, 0.9, -8]], ring)); gainBy(pull, (t, u, i) => Math.max(0.06, 1 + 0.42 * force[i] + 0.3 * slow[i])); mix(o, pull, 0.75);
  for (let t = rng.exp(0.04); t < s; t += 0.006 + rng.exp(0.034)) smack(o, t, 520 * Math.pow(3.6, rng.f()), 0.62 * rng.ln(0.65) * Math.max(0.2, 1 + 0.4 * force[Math.floor(t * 48000) % n]), rng, ring);
  return R(tissue(o, 2600, ring), 'hp', 130);
}
/** A small patch gives way inside the peel: two to five contacts, each a touch higher, as stretched rubber does. */
export function peelTick(seed) {
  const rng = new Rng(seed), o = make(0.2); let t = 0.003, f = rng.r(480, 900), a = 0.5;
  for (let i = rng.int(2, 5); i--;) { smack(o, t, f, a * rng.ln(0.3), rng); t += rng.r(0.009, 0.034); f *= rng.r(1.02, 1.28); a *= rng.r(0.6, 0.95); }
  return fade(film(filt(tissue(o, 2800), 'hp', 170), rng, -14), 0.002, 0.04);
}
/** The last edge of the mask: it stretches, lets go with a soft plop and folds over. feel.js counts on the plop at 0.085 s. */
export function peelOff(seed) {
  const rng = new Rng(seed), o = make(0.62), z = 0.07;
  const pull = sweep(mix(unit(cling(z + 0.02, () => 420, rng, { w: [0.001, 0.003] })), unit(pink(secs(z + 0.02), rng)), 0.6), (t, u) => 380 + 520 * u, 1.3); mix(o, top(gainBy(unit(pull), (t, u) => ease(u / 0.8) * (1 - ease((u - 0.85) / 0.15)))), 0.34, 0.001);
  mix(o, top(plop(rng, { f: rng.r(320, 440), up: rng.r(1.3, 1.5), glide: 0.055, attack: 0.020, decay: 0.034, tone: 0.3, second: -6, thud: 0.34, hz: rng.r(125, 150) })), 0.72, z);
  for (let i = rng.int(1, 2), t = z + rng.r(0.075, 0.11), a = 0.3; i--; t += rng.r(0.06, 0.1), a *= 0.5) mix(o, puff(rng, { f: rng.r(300, 560), attack: 0.016, decay: 0.032 }), a, t);
  trail(o, rng, { from: z + 0.05, span: 0.22, count: rng.int(3, 6), lo: 560, hi: 1800, amp: 0.17 });
  return fade(film(filt(tissue(o, 2800), 'hp', 90), rng, -15), 0.004, 0.08);
}
/** Nose strip: stiffer than a mask, yet it leaves the skin in one soft run. */
export const noseStrip = (seed) => sweepOff(seed, { T: [0.17, 0.25], hz: [620, 1500], rate: 520, w: [0.0004, 0.0018], lp: 4200, cloth: -7, skin: 0.42, sticky: [3, 6], wet: -16 });
/** A drop of serum landing on skin: a dull small touch, not a splash. */
export function serumDrop(seed) {
  const rng = new Rng(seed), o = make(0.18), f = rng.r(560, 880);
  smack(o, 0.002, f, 0.5, rng); thump(o, 0.002, rng.r(190, 260), 0.007, 0.012, 0.32); if (rng.f() < 0.6) smack(o, rng.r(0.03, 0.07), f * rng.r(1.2, 1.7), rng.r(0.07, 0.15), rng);
  return fade(film(filt(tissue(o, 2400), 'hp', 120), rng, -17), 0.002, 0.03);
}
/** Cool stone rolling over moist skin. */
export function rollerBed(seed, s) {
  const rng = new Rng(seed), n = secs(s), w = pink(n, rng, ring), o = make(s), turns = Math.round(s * 3.2), wob = rng.f();
  const roll = unit(body(w, [[120, 0.8, 0], [270, 0.8, -1], [600, 0.9, -7]], ring)); gainBy(roll, (t, u) => 1 + 0.26 * Math.sin(2 * Math.PI * (turns * u + wob)) + 0.12 * Math.sin(4 * Math.PI * (turns * u + wob) + 1)); mix(o, roll, 0.62);
  mix(o, unit(R(filtered(crackle(s, 230, rng, [0.0004, 0.0015], 0.6), 'bp', 1200, 0.8, 0, ring), 'lp', 2400)), 0.50); // skin letting go of the stone
  mix(o, unit(R(body(w, [[2900, 1, 0]], ring), 'lp', 5000)), 0.10);
  return R(o, 'hp', 85);
}
/** The little axle of the roller: stone against its metal fork, far away under the rolling. */
export function rollerTick(seed) {
  const rng = new Rng(seed), o = make(0.12), b = rng.r(0.95, 1.06), M = [[1240, -4, 0.018], [2180, 0, 0.024], [3350, -5, 0.022]].map(([f, d, t]) => [f * b, d, t]);
  touch(o, 0.001, M, 0.4, rng, 0.002); touch(o, rng.r(0.010, 0.022), M, 0.4 * rng.r(0.2, 0.55), rng, 0.002);
  return fade(filt(tissue(o, 4200), 'hp', 380), 0.001, 0.03);
}
/** A small round plaster: backing off, pressed on, stroked flat. */
export function plaster(seed) {
  const rng = new Rng(seed), o = make(0.6), pat = rng.r(0.14, 0.17), T = 0.24;
  mix(o, top(gainBy(unit(filt(filtered(cling(0.1, () => 380, rng, { w: [0.0003, 0.0011] }), 'bp', 2100, 0.6), 'lp', 4200)), (t, u) => Math.sin(Math.PI * u) ** 1.2)), 0.17, 0.001);
  thump(o, pat, rng.r(150, 195), 0.009, 0.022, 0.5); mix(o, puff(rng, { f: rng.r(420, 600), attack: 0.008, decay: 0.016 }), 0.42, pat);
  mix(o, top(gainBy(unit(filt(filtered(pink(secs(T), rng), 'bp', 850, 0.6), 'lp', 2600)), (t, u) => Math.sin(Math.PI * u) ** 1.5)), 0.16, pat + 0.08);
  return fade(filt(tissue(o, 4200), 'hp', 95), 0.002, 0.06);
}

// ---------------------------------------------------------------- the client's breath: air only, never a voice

/** Air through a mouth or nose. bands: [Hz at the start, Hz at the end, Q, dB]. */
function air(seconds, rng, bands, bell, flutter = 0.07) {
  const n = secs(seconds), w = pink(n, rng), o = make(seconds);
  for (const [a, b, q, d] of bands) mix(o, unit(sweep(w, (t, u) => a + (b - a) * u, q)), db(d));
  modulate(o, drift(n, rng, 9), flutter, 0.3); return gainBy(unit(o), bell);
}
const fall = (rise, k) => (t, u) => (u < rise ? Math.sin(Math.PI / 2 * u / rise) ** 1.6 : Math.pow(1 - (u - rise) / (1 - rise), k));

/** Letting go: a long soft breath out through a slightly open mouth. */
export function sigh(seed) {
  const rng = new Rng(seed), T = rng.r(1.15, 1.65), k = rng.r(0.94, 1.08);
  const o = air(T, rng, [[1500 * k, 1100 * k, 0.45, -3], [760 * k, 540 * k, 2.6, 0], [1380 * k, 1080 * k, 4, -2], [2650 * k, 2550 * k, 5, -7], [3800 * k, 3700 * k, 5, -11], [6500, 5200, 1, -17]], fall(rng.r(0.13, 0.2), rng.r(1.5, 1.9)));
  return fade(filt(o, 'hp', 200), 0.02, 0.2);
}
/** A small calm breath through the nose: in, and out again. */
export function smallBreath(seed) {
  const rng = new Rng(seed), a = rng.r(0.55, 0.8), g = rng.r(0.08, 0.18), b = rng.r(0.8, 1.15), k = rng.r(0.94, 1.08), o = make(a + g + b + 0.05);
  mix(o, air(a, rng, [[1700 * k, 1900 * k, 0.5, 0], [980 * k, 1050 * k, 2, -4], [2350 * k, 2450 * k, 3, -3], [5200, 5400, 1, -10]], (t, u) => Math.sin(Math.PI * Math.pow(u, 1.3)) ** 1.5), 0.8);
  mix(o, air(b, rng, [[1000 * k, 800 * k, 0.5, 0], [620 * k, 520 * k, 2, -2], [1750 * k, 1500 * k, 2.5, -7], [3300, 3000, 1.5, -14]], fall(0.24, 1.7)), 0.7, a + g);
  return fade(filt(o, 'hp', 240), 0.03, 0.15);
}
/** The tiny breath in when you know the strip is about to go. It swells and is held. */
export function intake(seed) {
  const rng = new Rng(seed), T = rng.r(0.21, 0.31), k = rng.r(0.95, 1.08);
  const o = air(T, rng, [[2300 * k, 2700 * k, 0.5, 0], [560 * k, 640 * k, 2.5, -8], [1720 * k, 1900 * k, 4, -2], [2750 * k, 2850 * k, 5, -3], [4000 * k, 4100 * k, 4, -6], [7000, 7400, 1, -10]], (t, u) => (u < 0.8 ? Math.sin(Math.PI / 2 * u / 0.8) ** 1.5 : Math.cos(Math.PI / 2 * (u - 0.8) / 0.2) ** 1.2), 0.05);
  return fade(filt(o, 'hp', 320), 0.012, 0.012);
}
