// Continuous sounds. Everything is computed on a ring: what runs off the end comes back in at the start,
// so the loop point is an ordinary spot in the sound and there is no seam to hide.
// `seconds` differs per copy; the player overlays two copies of unequal length so the mix never repeats audibly.

import {
  Rng, SR, secs, make, db, white, pink, drift, filt, filtered, mix, gainBy, scale, modulate, unit, mode, grain, bubble, body,
} from './dsp.js';

const ring = true;
const F = (x, type, f, q = 0.707, g = 0) => filt(x, type, f, q, g, ring);
const Fc = (x, type, f, q = 0.707, g = 0) => filtered(x, type, f, q, g, ring);

/** Poisson shower of tiny noise bursts on the ring. */
export function crackle(seconds, perSecond, rng, tau, sigma = 0.8) {
  const o = make(seconds);
  for (let k = Math.round(seconds * perSecond); k--;) grain(o, seconds * rng.f(), rng.r(tau[0], tau[1]), rng.ln(sigma), rng, ring);
  return o;
}
export function bubbles(seconds, perSecond, rng, lo, hi, sigma = 0.7, rise = 0.12) {
  const o = make(seconds), span = Math.log(hi / lo);
  for (let k = Math.round(seconds * perSecond); k--;) {
    const f = lo * Math.exp(span * rng.f()); bubble(o, seconds * rng.f(), f, rng.ln(sigma) * Math.pow(lo / f, 0.35), rng, rise, ring);
  }
  return o;
}

// ---------------------------------------------------------------- water

/** Hand shower on a head of hair: soft, dense, no hard splashes. */
export function waterHair(seed, s) {
  const rng = new Rng(seed), n = secs(s), w = pink(n, rng, ring), o = make(s);
  const spray = body(w, [[950, 0.6, -5], [2300, 0.6, 0], [4600, 0.7, -3]], ring); F(spray, 'hs', 7000, 0.7, -8);
  modulate(spray, drift(n, rng, 9, ring), 0.13, 0.2); modulate(spray, drift(n, rng, 0.9, ring), 0.08, 0.2);
  mix(o, unit(spray), 1);
  mix(o, unit(F(crackle(s, 1500, rng, [0.0003, 0.0014]), 'bp', 1900, 0.5)), 0.42);
  mix(o, unit(F(bubbles(s, 95, rng, 420, 1900), 'lp', 2600)), 0.38);
  const flow = unit(F(pink(n, rng, ring), 'bp', 330, 0.8)); modulate(flow, drift(n, rng, 5, ring), 0.35, 0.1); mix(o, flow, 0.20);
  return F(o, 'hp', 160);
}

/** The same water falling into the ceramic basin and running away. */
export function waterBasin(seed, s) {
  const rng = new Rng(seed), n = secs(s), w = white(n, rng), o = make(s);
  const splash = body(w, [[1700, 0.7, -3], [3600, 0.6, 0], [7200, 0.7, -5]], ring); modulate(splash, drift(n, rng, 13, ring), 0.17, 0.2);
  mix(o, unit(splash), 0.85);
  mix(o, unit(bubbles(s, 340, rng, 520, 4200, 0.8)), 0.62);
  mix(o, unit(F(crackle(s, 900, rng, [0.0002, 0.0009]), 'hp', 1500)), 0.25);
  // Ceramic bowl resonances and the drain gulping underneath
  mix(o, unit(body(w, [[265, 7, 0], [440, 8, -2], [745, 8, -4], [1210, 7, -8]], ring)), 0.22);
  const drain = unit(F(bubbles(s, 22, rng, 150, 420, 0.8, 0.3), 'lp', 900)), gulp = drift(n, rng, 2.2, ring);
  gainBy(drain, (t, u, i) => Math.max(0, 0.7 + 0.6 * gulp[i])); mix(o, drain, 0.24);
  return F(o, 'hp', 120);
}

/** Foam: countless tiny bubbles giving way, with soft fingers underneath. */
export function latherBed(seed, s) {
  const rng = new Rng(seed), n = secs(s), o = make(s), fizz = crackle(s, 2600, rng, [0.00006, 0.0004], 0.9);
  mix(o, unit(F(Fc(fizz, 'bp', 4300, 0.55), 'lp', 9000)), 0.8);
  mix(o, unit(bubbles(s, 160, rng, 1300, 5200, 0.8, 0.2)), 0.35);
  const soft = unit(F(pink(n, rng, ring), 'bp', 900, 0.6)); modulate(soft, drift(n, rng, 3, ring), 0.45, 0.05); mix(o, soft, 0.35);
  modulate(o, drift(n, rng, 2.4, ring), 0.2, 0.2);
  return F(o, 'hp', 300);
}

// ---------------------------------------------------------------- dryer

/** Motor only: rotation, its harmonics and the whistle of the fan blades. */
export function dryerMotor(seed, s, { rev = 170, blades = 9, whine = 1 } = {}) {
  const rng = new Rng(seed), n = secs(s), o = make(s), wob = drift(n, rng, 6, ring);
  const cycles = Math.round(rev * s);
  // Phase follows a slightly unsteady motor; the unsteadiness averages out over the ring.
  const ph = new Float64Array(n); let acc = 0; for (let i = 0; i < n; i++) { ph[i] = i / n * cycles + acc; acc += wob[i] * 0.0025 * rev / SR; }
  for (let i = 0; i < n; i++) ph[i] -= acc * i / n;
  const parts = [[1, 0], [2, -2], [3, -7], [4, -6], [5, -13], [6, -11], [8, -14], [blades, -8 * (2 - whine)], [blades * 2, -17], [blades - 1, -19], [blades + 1, -18], [blades * 3, -25]];
  for (const [h, d] of parts) {
    const a = db(d + rng.g()), p0 = rng.f(), am = drift(n, rng, 4, ring);
    for (let i = 0; i < n; i++) o[i] += a * (1 + 0.12 * am[i]) * Math.sin(2 * Math.PI * (h * ph[i] + p0));
  }
  const brush = unit(F(crackle(s, rev * 4, rng, [0.0001, 0.0003], 0.6), 'bp', 3900, 0.8)); mix(o, brush, 0.12);
  return F(F(o, 'pk', 520, 1.2, 4), 'hp', 110);
}

/** Air leaving the nozzle. */
export function dryerAir(seed, s, bright = 0) {
  const rng = new Rng(seed), n = secs(s), w = pink(n, rng, ring);
  const o = body(w, [[420, 0.6, -7], [980 + 350 * bright, 0.7, 0], [2300 + 700 * bright, 0.6, -1], [5200, 0.6, -5 + 3 * bright]], ring);
  mix(o, Fc(w, 'bp', 960, 6), 0.35); mix(o, Fc(w, 'bp', 1900, 7), 0.25);
  F(o, 'hs', 8000, 0.7, -5 + 2 * bright);
  modulate(o, drift(n, rng, 7, ring), 0.07, 0.3);
  return F(o, 'hp', 170);
}

/** The same air when it runs into hair: it flutters, turns softer, and strands rustle. */
export function dryerHair(seed, s) {
  const rng = new Rng(seed), n = secs(s), w = pink(n, rng, ring), o = make(s);
  const buffet = unit(body(w, [[260, 0.8, -1], [620, 0.7, 0], [1350, 0.7, -4]], ring)), fl = drift(n, rng, 15, ring), slow = drift(n, rng, 1.6, ring);
  gainBy(buffet, (t, u, i) => Math.max(0.12, 1 + 0.30 * fl[i] + 0.20 * slow[i])); mix(o, buffet, 0.9);
  const rustle = unit(F(Fc(crackle(s, 2200, rng, [0.0001, 0.0007]), 'bp', 4200, 0.55), 'lp', 9000)); gainBy(rustle, (t, u, i) => Math.max(0.1, 1 + 0.36 * fl[i] + 0.25 * slow[i])); mix(o, rustle, 0.42);
  return F(o, 'hp', 130);
}

// ---------------------------------------------------------------- clippers

/** Magnetic clippers: a hard tick every half mains cycle ringing through the housing. */
export function clippers(seed, s, inHair = 0) {
  const rng = new Rng(seed), n = secs(s), o = make(s), hz = inHair ? 97 : 100, count = Math.round(s * hz), dt = s / count;
  const box = [[310, -5, 0.020], [590, -3, 0.016], [1080, 0, 0.012], [1890, -1, 0.010], [3050, -2, 0.008], [4700, -4, 0.006], [7100, -8, 0.004]].map(([f, d, t]) => [f * (1 + 0.01 * rng.g()), d - inHair * (f > 2500 ? 6 : 0), t]);
  const load = drift(count, rng, SR / 60, ring); // slow in units of strokes
  for (let i = 0; i < count; i++) {
    const a = (i & 1 ? 0.84 : 1) * (1 + 0.05 * rng.g()) * (1 + (inHair ? 0.10 : 0.03) * load[i]), t = (i + 0.5) * dt + 0.00005 * rng.g();
    for (const [f, d, t60] of box) mode(o, t, f, a * db(d + 0.5 * rng.g()), t60, ring);
    grain(o, t, 0.00025, 0.5 * a, rng, ring);
  }
  // Hum of the coil
  for (let i = 0; i < n; i++) { const p = 2 * Math.PI * i / n * count; o[i] += 0.17 * Math.sin(p) + 0.12 * Math.sin(2 * p + 1) + 0.07 * Math.sin(3 * p + 2); }
  unit(o);
  if (inHair) {
    // Each stroke of the blade takes a few hairs with it
    const c = make(s), thick = drift(count, rng, SR / 24, ring);
    for (let i = 0; i < count; i++) { const k = Math.max(0, Math.round(6 + 1.7 * thick[i] + rng.g())); for (let j = 0; j < k; j++) grain(c, (i + 0.5) * dt + dt * 0.35 * rng.f(), rng.r(0.00008, 0.0004), rng.ln(0.8), rng, ring); }
    const crunch = unit(body(c, [[2200, 0.8, -3], [4100, 0.8, 0], [7300, 0.8, -4]], ring)); scale(o, 0.8); mix(o, crunch, 0.62);
  }
  F(o, 'hs', 7000, 0.7, -5);
  return F(o, 'hp', 90);
}

// ---------------------------------------------------------------- small textures

export function sizzle(seed, s) {
  const rng = new Rng(seed), n = secs(s), o = make(s), gust = drift(n, rng, 1.1, ring);
  const hiss = unit(body(white(n, rng), [[5200, 0.7, 0], [9000, 0.7, -2]], ring)); gainBy(hiss, (t, u, i) => Math.max(0.15, 1 + 0.4 * gust[i])); mix(o, hiss, 0.5);
  const pops = make(s); for (let c = Math.round(s * 7); c--;) { const at = s * rng.f(), a = rng.ln(0.8); for (let k = rng.int(3, 16); k--;) grain(pops, at + rng.exp(0.03), rng.r(0.00005, 0.0004), a * rng.ln(0.7), rng, ring); }
  mix(o, unit(body(pops, [[3400, 0.8, -2], [6800, 0.8, 0]], ring)), 0.85);
  F(o, 'hs', 9000, 0.7, -5);
  return F(o, 'hp', 1600);
}

/** A comb that keeps moving; loudness and brightness follow the hand while playing. */
export function combStroke(seed, s) {
  const rng = new Rng(seed), n = secs(s), o = make(s), ex = crackle(s, 1500, rng, [0.00008, 0.00045], 0.75);
  mix(o, unit(body(white(n, rng), [[3300, 0.6, -1], [6200, 0.6, 0]], ring)), 0.62);
  mix(o, unit(F(Fc(ex, 'hp', 1400), 'lp', 9500)), 0.66);
  mix(o, unit(body(ex, [[1880, 7, -5], [2760, 8, -4], [3950, 8, -5], [5600, 7, -8]], ring)), 0.25);
  F(o, 'hs', 7500, 0.7, -8);
  modulate(o, drift(n, rng, 16, ring), 0.17, 0.2); modulate(o, drift(n, rng, 2.3, ring), 0.12, 0.3);
  return F(o, 'hp', 850);
}

// ---------------------------------------------------------------- the house

/** Room tone: old walls, a far street behind closed windows. Stereo. */
export function roomTone(seed, s) {
  const rng = new Rng(seed), n = secs(s), out = [];
  const swell = drift(n, rng, 0.16, ring), shared = pink(n, rng, ring);
  for (let ch = 0; ch < 2; ch++) {
    const own = pink(n, rng, ring), x = make(s); mix(x, own, 0.8); mix(x, shared, 0.6);
    const o = make(s);
    const street = unit(F(Fc(x, 'lp', 210, 0.7), 'hp', 45)); gainBy(street, (t, u, i) => Math.max(0.35, 1 + 0.28 * swell[i])); mix(o, street, 0.55);
    mix(o, unit(F(Fc(x, 'lp', 1100, 0.6), 'hp', 160)), 0.42);
    mix(o, unit(Fc(own, 'hp', 2500)), 0.05);
    out.push(o);
  }
  return out;
}
