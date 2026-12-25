// The three instruments of the trio, rendered as single notes. music.js plays them.

import { Rng, SR, secs, make, white, drift, filt, filtered, sweep, mix, gainBy, modulate, fade, unit, mode, strike, grain } from './dsp.js';

export const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

/** Electric piano: a steel tine swinging in front of a magnetic pickup. Harder touch swings wider and barks more. */
export function epiano(midi, hard) {
  const f = midiHz(midi), T = Math.min(3.6, 1.9 + (84 - midi) * 0.045), n = secs(T), o = make(T), rng = new Rng(midi * 7 + hard * 131);
  const low = (84 - midi) / 48, swing = (hard ? 0.95 : 0.52) * (0.75 + 0.45 * low), off = 0.42;
  const t60 = 3.2 + 3.6 * low, bell60 = 0.35 + 0.5 * low, w = 2 * Math.PI * f / SR;
  const d1 = Math.exp(-6.9078 / (t60 * SR)), d2 = Math.exp(-6.9078 / (bell60 * SR)), d3 = Math.exp(-6.9078 / (0.09 * SR)), d0 = Math.exp(-6.9078 / (0.9 * SR));
  let a1 = swing, a2 = (hard ? 0.085 : 0.045), a3 = (hard ? 0.03 : 0.010), a0 = swing * 0.35, prev = 1 / (1 + (off * 1.7) ** 2);
  const r2 = 6.27 * (1 + 0.01 * rng.g()), r3 = f * 17.3 < 16000 ? 17.3 : 0, at = secs(0.0025);
  for (let i = 0; i < n; i++) {
    const x = ((a1 + a0) * Math.sin(w * i) + a2 * Math.sin(w * r2 * i) + (r3 ? a3 * Math.sin(w * r3 * i) : 0)) * (i < at ? i / at : 1);
    const flux = 1 / (1 + ((x + off) * 1.7) ** 2); // field seen by the pickup
    o[i] = (flux - prev) / w; prev = flux;
    a1 *= d1; a0 *= d0; a2 *= d2; a3 *= d3;
  }
  const thud = make(0.05); grain(thud, 0.001, 0.003, 1, rng); mix(o, unit(filt(thud, 'lp', 700)), hard ? 0.014 : 0.008);
  filt(o, 'hp', 55); filt(o, 'pk', 280, 0.8, 2); filt(o, 'lp', hard ? 4600 : 3600, 0.6);
  return fade(o, 0.001, 0.5);
}

/** Upright bass plucked with the side of the finger. */
export function uprightBass(midi, take) {
  const rng = new Rng(midi * 13 + take * 97), f = midiHz(midi), T = 1.75, o = make(T), pos = rng.r(0.19, 0.25), depth = (55 - midi) / 27;
  for (let k = 1; k <= 18; k++) {
    const hz = f * k * Math.sqrt(1 + 0.00018 * k * k); if (hz > 3000) break;
    const a = Math.sin(Math.PI * k * pos) / Math.pow(k, 1.15) * (1 + 0.15 * rng.g()), t60 = (2.0 + 0.9 * depth) / (1 + 0.16 * k + 0.012 * k * k);
    mode(o, 0.001 * rng.r(0, 1), hz, a * 0.4, t60, false, -0.0022 / Math.sqrt(k));
  }
  gainBy(o, (t) => 1 - Math.exp(-t / 0.0045));
  // Wooden body and the finger leaving the string
  const top = mix(mix(Float32Array.from(o), filtered(o, 'bp', 104, 2.2), 0.7), filtered(o, 'bp', 215, 2), 0.5), touch = make(0.12);
  grain(touch, 0.002, 0.004, 1, rng); strike(touch, 0.002, [[98, 0, 0.09], [182, -3, 0.07], [420, -10, 0.04]], 1.2, rng);
  mix(top, filt(filt(touch, 'lp', 900), 'hp', 60), 0.10);
  filt(top, 'lp', 2100, 0.6); filt(top, 'hp', 36);
  return fade(top, 0.001, 0.35);
}

/** Wire brush circling on the snare head for about one beat. */
export function brushStir(seed) {
  const rng = new Rng(seed), T = 1.0, n = white(secs(T), rng), peak = rng.r(0.38, 0.5);
  const v = (t, u) => (u < peak ? Math.sin(Math.PI / 2 * u / peak) : Math.cos(Math.PI / 2 * (u - peak) / (1 - peak))) ** 1.5;
  const o = make(T), a = sweep(n, (t, u) => 2100 + 1700 * v(t, u), 0.55); mix(o, unit(a), 1); mix(o, unit(filtered(n, 'bp', 5600, 0.7)), 0.3); filt(o, 'hs', 7000, 0.7, -9);
  modulate(o, drift(o.length, rng, 22), 0.13, 0.2); filt(o, 'hp', 650);
  return fade(gainBy(o, (t, u) => v(t, u)), 0.02, 0.05);
}
/** Brush tapped on the snare: a short papery slap with the wires fanning out. */
export function brushTap(seed) {
  const rng = new Rng(seed), T = 0.3, o = make(T), g = make(T);
  for (let i = 0; i < 70; i++) grain(g, 0.002 + rng.exp(0.011), rng.r(0.0003, 0.0012), rng.ln(0.5), rng);
  mix(o, unit(filt(filtered(g, 'bp', 3000, 0.45), 'lp', 8500)), 0.55);
  strike(o, 0.003, [[188, -8, 0.10], [312, -11, 0.08], [505, -15, 0.05]], 1.0, rng);
  const wires = unit(filt(white(secs(T), rng), 'bp', 4300, 0.6)); mix(o, gainBy(wires, (t) => Math.exp(-t / 0.045)), 0.10);
  return fade(filt(o, 'hp', 120), 0.001, 0.08);
}
/** Hi-hat closed with the foot. */
export function hatFoot(seed) {
  const rng = new Rng(seed), T = 0.16, o = make(T), n = white(secs(T), rng);
  for (const f of [3170, 4230, 5410, 6890, 8210, 9730]) mix(o, filtered(n, 'bp', f * rng.r(0.98, 1.02), 9), 1);
  gainBy(o, (t) => (t < 0.004 ? t / 0.004 : Math.exp(-(t - 0.004) / 0.018)));
  return fade(filt(filt(o, 'hp', 2200), 'lp', 9500), 0.001, 0.04);
}
/** Bass drum barely touched. */
export function kickSoft(seed) {
  const rng = new Rng(seed), o = make(0.35);
  mode(o, 0.002, 58 * rng.r(0.98, 1.02), 1, 0.28, false, -0.12); mode(o, 0.002, 117, 0.25, 0.12); const c = make(0.05); grain(c, 0.002, 0.003, 1, rng); mix(o, filt(c, 'lp', 600), 0.3);
  return fade(filt(o, 'lp', 900), 0.002, 0.08);
}
