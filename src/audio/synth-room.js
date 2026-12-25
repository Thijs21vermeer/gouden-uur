// The client, the shop and the interface: single events.

import {
  Rng, SR, secs, make, db, white, pink, drift, filt, filtered, sweep, mix, gainBy, scale, modulate, env, fade, unit, mode, strike, grain, bubble, stickSlip, body,
} from './dsp.js';

/** A quiet breath in through the nose and out again. Only air, no voice. */
export function breath(seed) {
  const rng = new Rng(seed), inn = rng.r(0.85, 1.15), gap = rng.r(0.12, 0.25), out = rng.r(1.2, 1.7), o = make(inn + gap + out + 0.1);
  const air = (d, bands, bell, lvl, at) => {
    const n = pink(secs(d), rng), b = unit(body(n, bands)); modulate(b, drift(b.length, rng, 7), 0.10, 0.2);
    mix(o, gainBy(b, bell), lvl, at);
  };
  const k = rng.r(0.93, 1.08);
  air(inn, [[720 * k, 1.1, -4], [1650 * k, 1.4, 0], [3300 * k, 1.3, -3], [5600, 1.0, -8]], (t, u) => Math.sin(Math.PI * Math.pow(u, 1.25)) ** 1.5, 0.05, 0.01);
  air(out, [[480 * k, 1.0, 0], [1180 * k, 1.3, -3], [2600 * k, 1.2, -9], [4300, 1.0, -16]], (t, u) => Math.sin(Math.PI * Math.pow(u, 0.55)) ** 1.6, 0.042, 0.01 + inn + gap);
  return fade(filt(o, 'hp', 220), 0.03, 0.15);
}

const FLOOR = [[78, -3, 0.10], [128, -2, 0.09], [205, -2, 0.08], [335, -4, 0.06], [540, -7, 0.05], [910, -11, 0.03], [1650, -17, 0.018]];
/** One step of a leather-soled shoe on floorboards; the walk is put together while playing. */
export function footstep(seed) {
  const rng = new Rng(seed), o = make(0.4), b = rng.r(0.9, 1.12), roll = rng.r(0.075, 0.105);
  const put = (t, a, soft) => {
    strike(o, t, FLOOR, 0.22 * a, rng, { base: b, spread: 0.03, levels: 3 });
    const c = make(0.05); grain(c, 0.001, soft, 1, rng); mix(o, unit(filt(filt(c, 'lp', 3200), 'hp', 300)), 0.055 * a, t);
  };
  put(0.004, 1, 0.0012); put(0.004 + roll, 0.42, 0.003);
  const sole = make(0.12), nz = unit(filt(white(secs(0.12), rng), 'bp', 1900, 0.6)); mix(sole, nz, 0.012); mix(o, gainBy(sole, (t, u) => Math.sin(Math.PI * u)), 1, roll * 0.6);
  if (rng.f() < 0.35) mix(o, scale(creak(seed + 77, 0.16), 0.3), 1, 0.05);
  return fade(filt(o, 'hp', 48), 0.001, 0.1);
}

/** Floorboard or beam giving a little. */
export function creak(seed, d0 = 0) {
  const rng = new Rng(seed), d = d0 || rng.r(0.25, 0.7), f = rng.r(0.8, 1.3), peak = rng.r(35, 95);
  const p = stickSlip(d, (u) => 16 + peak * Math.sin(Math.PI * Math.pow(u, 0.7)), rng, { jitter: 0.25, tau: 0.0006, sigma: 0.5 });
  const o = unit(body(p, [[290 * f, 9, -2], [520 * f, 11, 0], [870 * f, 10, -2], [1390 * f, 9, -6], [2150 * f, 7, -12]]));
  return fade(scale(gainBy(o, (t, u) => Math.sin(Math.PI * u) ** 0.6), 0.08), 0.004, 0.05);
}

/** Small brass bell on a spring above the shop door. */
export function doorBell(seed) {
  const rng = new Rng(seed), o = make(2.6), f0 = rng.r(1720, 1800);
  // Latch and door first
  strike(o, 0.004, [[210, -3, 0.06], [480, -5, 0.05], [1300, -8, 0.03], [2600, -12, 0.02]], 0.07, rng); grain(o, 0.004, 0.0006, 0.03, rng);
  const hits = [0.09]; for (let i = 0; i < rng.int(5, 7); i++) hits.push(hits[hits.length - 1] + rng.r(0.075, 0.17) * (1 + i * 0.18));
  hits.forEach((t, i) => {
    const a = 0.16 * Math.pow(0.76, i) * rng.r(0.75, 1.15), hard = rng.r(-2, 2);
    for (const [r, d, t60] of [[1, 0, 1.5], [1.0035, -5, 1.3], [2.63, -4 + hard, 0.85], [2.641, -9 + hard, 0.8], [4.55, -11 + hard, 0.42], [6.7, -17 + hard, 0.22]]) mode(o, t, f0 * r, a * db(d + rng.g()), t60);
    grain(o, t, 0.0001, a * 0.5, rng);
  });
  return fade(filt(o, 'hp', 140), 0.001, 0.4);
}

/** Camera shutter: the curtain opens, travels and falls shut, each with a rustle of thin metal. */
export function camera(seed) {
  const rng = new Rng(seed), o = make(0.46), M = [[620, -9, 0.020], [1250, -3, 0.022], [2480, -1, 0.022], [3900, -2, 0.020], [6300, -4, 0.016], [9200, -7, 0.012]];
  const clack = (t, a, base, long) => {
    grain(o, t, 0.0006, 0.3 * a, rng); strike(o, t, M, 0.22 * a, rng, { base }); strike(o, t + rng.r(0.005, 0.009), M, 0.12 * a, rng, { base: base * 1.16 });
    const r = make(long * 5), n = white(r.length, rng); mix(r, unit(body(n, [[1600, 0.8, 0], [3400, 0.8, 0], [8800, 0.7, -1]]))); mix(o, gainBy(r, (x) => Math.min(1, x / 0.002) * Math.exp(-x / long)), 0.085 * a, t);
  };
  const g = rng.r(0.095, 0.115); clack(0.003, 1, 1, 0.016); clack(0.003 + g, 1.1, 0.9, 0.022); clack(0.003 + g * 1.75, 0.34, 1.12, 0.018);
  const motor = unit(body(stickSlip(g * 1.6, () => 330, rng, { jitter: 0.08, tau: 0.0002, sigma: 0.3 }), [[1800, 3, 0], [3600, 3, -3]])); mix(o, gainBy(motor, (t, u) => Math.sin(Math.PI * u)), 0.022, 0.012);
  return fade(filt(o, 'hp', 200), 0.001, 0.1);
}

export function uiTap(seed) {
  const rng = new Rng(seed), o = make(0.18), f = rng.pick([698.46, 783.99, 880]);
  mode(o, 0.001, f, 0.3, 0.075); mode(o, 0.001, f * 2.76, 0.06, 0.03); mode(o, 0.001, f * 0.5, 0.12, 0.06);
  const c = make(0.02); grain(c, 0.001, 0.0008, 1, rng); mix(o, unit(filt(c, 'lp', 2600)), 0.012);
  return fade(o, 0.001, 0.05);
}
/** Three soft felt-hammer notes in the key of the music. */
export function uiDone(seed) {
  const rng = new Rng(seed), o = make(1.7), notes = rng.pick([[523.25, 698.46, 880], [587.33, 698.46, 1046.5], [440, 523.25, 698.46]]);
  notes.forEach((f, i) => { const t = 0.004 + i * 0.105; for (const [r, a, d] of [[1, 0.2, 1.1], [2.0, 0.045, 0.6], [3.93, 0.028, 0.22], [9.2, 0.006, 0.07]]) mode(o, t, f * r, a * (i === 2 ? 1.1 : 0.85), d); });
  return fade(filt(o, 'lp', 7000), 0.001, 0.3);
}

// ---------------------------------------------------------------- far-away events for the room

/** Bicycle bell outside, heard through old glass: two quick thumb strokes. */
export function bikeBell(seed) {
  const rng = new Rng(seed), o = make(2.2), f = rng.r(2050, 2500), bursts = rng.f() < 0.7 ? 2 : 1;
  for (let b = 0; b < bursts; b++) {
    let t = 0.01 + b * rng.r(0.34, 0.42); const n = rng.int(5, 8), gap = rng.r(0.036, 0.048);
    for (let i = 0; i < n; i++) { const a = 0.12 * Math.sin(Math.PI * (i + 1) / (n + 1)) * rng.r(0.7, 1.2); mode(o, t, f, a, 0.75); mode(o, t, f * 1.004, a * 0.6, 0.7); mode(o, t, f * 2.66, a * 0.35, 0.35); t += gap * rng.r(0.9, 1.1); }
  }
  return fade(filt(filt(o, 'lp', 2600, 0.6), 'hp', 500), 0.002, 0.4);
}
/** A car or van passing in the street, only the low part comes through. */
export function carPass(seed) {
  const rng = new Rng(seed), T = rng.r(6, 8.5), n = pink(secs(T), rng), bell = (t, u) => Math.exp(-(((u - 0.47) / 0.17) ** 2));
  const o = unit(sweep(n, (t, u) => 130 + 300 * bell(t, u), 0.7, 'lp')); modulate(o, drift(o.length, rng, 3), 0.12, 0.2);
  const eng = make(T), f = rng.r(48, 66); let ph = 0;
  for (let i = 0; i < eng.length; i++) { const u = i / eng.length; ph += f * (1.05 - 0.10 * u) / SR; eng[i] = Math.sin(2 * Math.PI * ph) + 0.6 * Math.sin(4 * Math.PI * ph + 1) + 0.3 * Math.sin(6 * Math.PI * ph + 2); }
  mix(o, unit(eng), 0.25);
  return fade(scale(gainBy(filt(o, 'hp', 40), bell), 0.1), 0.4, 0.8);
}
/** One beat of a wall clock in the next room. */
export function clockTick(seed, tock = false) {
  const rng = new Rng(seed), o = make(0.12), b = (tock ? 0.86 : 1) * rng.r(0.99, 1.01);
  grain(o, 0.001, 0.0003, 0.12, rng); strike(o, 0.001, [[640, -6, 0.022], [1430, -2, 0.018], [2380, 0, 0.014], [3850, -6, 0.009]], 0.15, rng, { base: b, spread: 0.004, levels: 1 });
  strike(o, 0.009, [[1430, -8, 0.014], [2380, -8, 0.010]], 0.1, rng, { base: b, spread: 0.004, levels: 1 });
  return fade(filt(o, 'lp', 4200), 0.001, 0.03);
}
/** Coffee machine in the kitchen: gurgle, a sigh of steam, last drops. */
export function coffee(seed) {
  const rng = new Rng(seed), T = rng.r(3.6, 5), o = make(T + 0.3), gur = make(T);
  for (let k = Math.round(T * 26); k--;) { const u = rng.f(); bubble(gur, u * T, rng.r(170, 620), rng.ln(0.6) * (0.5 + 0.5 * Math.sin(9 * u + 2)), rng, 0.3); }
  mix(o, gainBy(unit(gur), env([[0, 0], [0.5, 0.8], [T * 0.7, 1], [T, 0.15]])), 0.05);
  const st = unit(filt(filtered(white(secs(T), rng), 'bp', 2300, 0.6), 'lp', 4200)); modulate(st, drift(st.length, rng, 6), 0.3, 0.1);
  mix(o, gainBy(st, env([[0, 0], [T * 0.35, 0.25], [T * 0.6, 1], [T * 0.8, 0.5], [T, 0]])), 0.045);
  for (let i = 0; i < 6; i++) bubble(o, T - 0.5 + i * rng.r(0.08, 0.13), rng.r(600, 1100), 0.05, rng, 0.2);
  return fade(filt(o, 'hp', 140), 0.05, 0.25);
}

// ---------------------------------------------------------------- acoustics of the salon

/** Impulse response of a living-room-sized salon (5.2 x 4.3 x 2.9 m): mirror images of the source plus a soft tail. */
export function roomImpulse(seed = 5) {
  const rng = new Rng(seed), len = 0.62, L = make(len), R = make(len), S = [5.2, 2.9, 4.3], src = [2.7, 1.25, 2.2], ears = [[2.52, 1.3, 2.75], [2.70, 1.3, 2.75]];
  const refl = [0.80, 0.80, 0.74, 0.82, 0.80, 0.78]; // -x +x floor ceiling -z +z
  const N = 3;
  for (let nx = -N; nx <= N; nx++) for (let ny = -N; ny <= N; ny++) for (let nz = -N; nz <= N; nz++) for (let q = 0; q < 8; q++) {
    const px = q & 1, py = (q >> 1) & 1, pz = (q >> 2) & 1, order = Math.abs(2 * nx - px) + Math.abs(2 * ny - py) + Math.abs(2 * nz - pz);
    if (order === 0 || order > 5) continue;
    const pos = [(1 - 2 * px) * src[0] + 2 * nx * S[0], (1 - 2 * py) * src[1] + 2 * ny * S[1], (1 - 2 * pz) * src[2] + 2 * nz * S[2]];
    const g = Math.pow(refl[0], Math.abs(nx - px) + Math.abs(nx)) * Math.pow(refl[2], Math.abs(ny - py)) * Math.pow(refl[3], Math.abs(ny)) * Math.pow(refl[4], Math.abs(nz - pz) + Math.abs(nz));
    const jit = [rng.r(-0.06, 0.06), rng.r(-0.06, 0.06), rng.r(-0.06, 0.06)];
    [L, R].forEach((o, c) => {
      const d = Math.hypot(pos[0] + jit[0] - ears[c][0], pos[1] + jit[1] - ears[c][1], pos[2] + jit[2] - ears[c][2]);
      const s = (d - 0.5) / 343 * SR; if (s < 1 || s > o.length - 12) return;
      // Every bounce off plaster, wood and curtains softens the highs: a short smear that widens with the order.
      const i = Math.floor(s), w = 1 + order; for (let k = 0; k < w; k++) o[i + k] += g / d * (k === 0 ? 0.6 : 0.4 / order) * (rng.f() < 0.12 ? -1 : 1);
    });
  }
  for (const o of [L, R]) {
    const tail = white(o.length, rng), hi = filtered(tail, 'hp', 2200), lo = filtered(tail, 'lp', 2200);
    gainBy(hi, (t) => Math.exp(-6.9 * t / 0.27)); gainBy(lo, (t) => Math.exp(-6.9 * t / 0.40));
    const mixT = make(len); mix(mixT, hi, 0.7); mix(mixT, lo, 1); gainBy(mixT, (t) => 0.045 * Math.min(1, (t / 0.025) ** 2));
    mix(o, mixT); filt(o, 'hp', 150); filt(o, 'hs', 6000, 0.7, -5); fade(o, 0, 0.12);
  }
  // Same energy whatever the settings above, so send levels keep their meaning.
  let e = 0; for (const o of [L, R]) for (const v of o) e += v * v; const g = 1 / Math.sqrt(e / 2); scale(L, g); scale(R, g);
  return [L, R];
}
