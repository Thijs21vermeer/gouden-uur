// Bodily sound: pressing on skin, something moist that opens, thick cream that is pushed out.
// Flesh has no edge. Nothing here starts within less than a few milliseconds, there are no bursts of noise,
// and everything is heard as if through tissue: weight at 100 to 900 Hz, hardly anything above 3.5 kHz.

import { Rng, SR, secs, make, db, clamp, pink, drift, filt, sweep, mix, gainBy, scale, modulate, fade, unit, peak, body } from './dsp.js';

const TAU = 2 * Math.PI, ring = true;
export const top = (x) => scale(x, 1 / (peak(x) || 1));
export const ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
/** Two gentle low-passes in a row: a layer of tissue. */
export const tissue = (x, f, r = false) => filt(filt(x, 'lp', f, 0.6, 0, r), 'lp', f * 1.25, 0.6, 0, r);

/** A push without an edge, `w` seconds wide. */
export function push(o, t, w, amp, r = false) {
  const n = o.length, a = Math.round(t * SR), len = Math.max(8, Math.round(w * SR));
  for (let i = 0; i < len; i++) { const p = a + i, v = amp * 0.5 * (1 - Math.cos(TAU * i / len)); if (r) o[((p % n) + n) % n] += v; else if (p >= 0 && p < n) o[p] += v; }
}

/** Two moist surfaces letting go of each other, like lips or a tongue from the palate: a very small hollow that opens. */
export function smack(o, t, f, amp, rng, r = false) {
  const q = rng.r(3.2, 5.5), tau = 2.2 * q / f / 6.9, up = rng.r(1.12, 1.55), rise = rng.r(0.0022, 0.005), len = Math.round((rise + tau * 7) * SR), a = Math.round(t * SR), n = o.length, rough = drift(Math.max(len, 64), rng, 180);
  let ph = rng.r(0, TAU);
  for (let i = 0; i < len; i++) {
    const s = i / SR, e = (s < rise ? 0.5 - 0.5 * Math.cos(Math.PI * s / rise) : Math.exp(-(s - rise) / tau)) * (1 + 0.35 * rough[i]); ph += TAU * f * (1 + (up - 1) * ease(s / (rise + tau * 4))) * (1 + 0.05 * rough[i]) / SR;
    const p = a + i, v = amp * e * (Math.sin(ph) + 0.22 * Math.sin(2.35 * ph)); if (r) o[((p % n) + n) % n] += v; else if (p >= 0 && p < n) o[p] += v;
  }
}

/** The sticky trail: such contacts one after another, each different, ever further apart and softer. Never a roll. */
export function trail(o, rng, { from, span, count, lo, hi, amp }) {
  let t = from; const mean = span / count;
  for (let i = 0; i < count; i++) { const u = i / count; smack(o, t, lo * Math.pow(hi / lo, rng.f()), Math.min(0.42, amp * Math.exp(-1.9 * u) * rng.ln(0.65)), rng); t += mean * (0.45 + 1.1 * u) * clamp(rng.ln(0.8), 0.25, 3); }
}

/** A moist hollow that opens: air and cream squeeze through it while its pitch climbs, with tissue moving underneath. */
export function plop(rng, { f, up, glide, attack, decay, tone, second, thud, hz }) {
  const o = make(attack + decay * 7 + 0.02), n = o.length, hzAt = (t) => f * Math.pow(up, ease(t / (attack * 0.6 + glide)));
  const e = (t, k = 1) => (t < attack ? 0.5 - 0.5 * Math.cos(Math.PI * t / attack) : Math.exp(-(t - attack) / (decay * k)));
  const wet = filt(filt(pink(n, rng), 'lp', 1500), 'hp', 110); modulate(wet, drift(n, rng, 38), 0.55, 0.08);
  mix(o, gainBy(unit(sweep(wet, hzAt, 3)), (t) => e(t)), 0.5 * (1 - tone));
  mix(o, gainBy(unit(sweep(wet, (t) => 2.35 * hzAt(t), 3)), (t) => e(t, 0.7)), 0.5 * db(second));
  const j = drift(n, rng, 30); let ph = 0, a = 0; // the wall itself: a tone, but a loose and unsteady one
  for (let i = 0; i < n; i++) { const t = i / SR; ph += TAU * hzAt(t) * (1 + 0.035 * j[i]) / SR; a += TAU * hz * (1 - 0.18 * ease(t / 0.12)) / SR; o[i] += e(t, 0.8) * (1 + 0.25 * j[i]) * tone * 0.8 * Math.sin(ph) + thud * 0.6 * e(t, 1.15) * Math.sin(a); }
  return o;
}

/** The faint wet film on top, 1.6 to 3.4 kHz: it only follows what already moves, so it never starts on its own. level in dB under the sound itself. */
export function film(o, rng, level) {
  const n = o.length, w = unit(filt(filt(filt(pink(n, rng), 'hp', 1600), 'lp', 3000), 'lp', 3400)), k = 1 - Math.exp(-1 / (0.004 * SR)); let e = 0, e2 = 0;
  const g = db(level) * 1.4; for (let i = 0; i < n; i++) { e += k * (Math.abs(o[i]) - e); e2 += k * (e - e2); w[i] *= e2 * g; }
  return mix(o, w);
}

/** Two small hard things meeting while a hand holds them: damped modes [Hz, dB, seconds], all with a rounded start of `rise` seconds. */
export function touch(o, t, modes, amp, rng, rise = 0.0012, spread = 0.02) {
  for (const [f0, d, t60] of modes) {
    const f = f0 * (1 + spread * rng.g()), g = amp * db(d + 1.5 * rng.g()), tau = t60 * rng.r(0.85, 1.15) / 6.9, a = Math.round(t * SR), n = Math.round((rise + tau * 7) * SR), ph = rng.r(0, TAU);
    for (let i = 0; i < n && a + i < o.length; i++) { const s = i / SR; o[a + i] += g * (s < rise ? 0.5 - 0.5 * Math.cos(Math.PI * s / rise) : Math.exp(-(s - rise) / tau)) * Math.sin(TAU * f * s + ph); }
  }
}
/** Many small adhesions giving way, uneven in time and size. rate(u) per second, w: how wide each one is (narrow = drier). */
export function cling(seconds, rate, rng, { w = [0.0005, 0.002], sigma = 0.6 } = {}) {
  const ex = make(seconds); for (let t = rng.r(0, 0.002); t < seconds;) { push(ex, t, rng.r(w[0], w[1]), (rng.f() < 0.5 ? -1 : 1) * rng.ln(sigma)); t += rng.exp(1 / rate(t / seconds)); }
  return ex;
}
/** A soft puff of moved air or cloth around f. */
export function puff(rng, { f, q = 0.8, attack = 0.012, decay = 0.03 }) {
  const n = attack + decay * 6; return top(gainBy(unit(filt(filt(pink(secs(n), rng), 'bp', f, q), 'lp', f * 2.6)), (t) => (t < attack ? 0.5 - 0.5 * Math.cos(Math.PI * t / attack) : Math.exp(-(t - attack) / decay))));
}
/** Weight without a tone you could sing. */
export function thump(o, t, hz, attack, decay, amp) {
  const a = Math.round(t * SR), n = Math.round((attack + decay * 6) * SR); let ph = 0;
  for (let i = 0; i < n && a + i < o.length; i++) { const s = i / SR; ph += TAU * hz * (1 - 0.2 * ease(s / 0.08)) / SR; o[a + i] += amp * (s < attack ? 0.5 - 0.5 * Math.cos(Math.PI * s / attack) : Math.exp(-(s - attack) / decay)) * Math.sin(ph); }
}
/** Something that was stuck to skin comes off in one quick sweep: it takes hold, runs, and is loose. */
export function sweepOff(seed, { T, hz, rate, w, lp, cloth, skin, sticky, wet }) {
  const rng = new Rng(seed), len = rng.r(...T), o = make(len + 0.34), lift = rng.r(0.022, 0.034), at = rng.r(0.5, 0.72), k = rng.r(0.88, 1.14);
  const shape = (t, u) => (t < lift ? 0.5 - 0.5 * Math.cos(Math.PI * t / lift) : 1) * (0.72 + 0.28 * Math.sin(Math.PI * Math.pow(u, Math.log(0.5) / Math.log(at)))) * (1 - ease((u - 0.8) / 0.2));
  const src = make(len); mix(src, unit(cling(len, (u) => rate * (0.7 + 0.6 * u), rng, { w })), 0.6); mix(src, unit(pink(secs(len), rng)), 0.55); modulate(src, drift(src.length, rng, 34), 0.34, 0.12);
  const run = make(len); mix(run, unit(sweep(src, (t, u) => k * (hz[0] + (hz[1] - hz[0]) * ease(u)), 0.9)), 1); mix(run, unit(sweep(src, (t, u) => 2.5 * k * (hz[0] + (hz[1] - hz[0]) * ease(u)), 0.9)), db(cloth)); mix(run, unit(filt(filt(src.slice(), 'lp', 420), 'hp', 120)), skin);
  mix(o, top(gainBy(run, shape)), 0.8, 0.001);
  thump(o, len * 0.82, rng.r(125, 165), 0.014, 0.034, 0.30 * skin / 0.5); mix(o, puff(rng, { f: rng.r(380, 620), attack: 0.014, decay: 0.030 }), 0.20, len + rng.r(0.004, 0.02)); // skin falls back, the loose end folds
  trail(o, rng, { from: len + 0.02, span: 0.16, count: rng.int(...sticky), lo: 500, hi: 1700, amp: 0.10 });
  return fade(film(filt(tissue(o, lp), 'hp', 95), rng, wet), 0.004, 0.06);
}

// ---------------------------------------------------------------- three directions; each list runs from small to ordinary to deep

export const DIRECTIONS = {
  // soft and creamy
  A: { f: [580, 490, 390], up: [1.3, 1.48], glide: 0.075, attack: [0.030, 0.038, 0.046], decay: [0.026, 0.040, 0.062], tone: 0.42, second: -9, thud: [0.16, 0.26, 0.40], hz: 135, twice: [0.15, 0.3, 0.45], sticky: [2, 4, 6], span: [0.15, 0.25, 0.36], lo: 420, hi: 1100, stick: 0.13, lp: 1800, film: -19,
    flow: { f: [330, 700], T: [0.38, 0.75], density: 11, wet: 0.42, bubbles: 6, bed: 0.9, lp: 1300, every: [0.95, 0.5] }, creak: 1 },
  // wet and smacking
  B: { f: [610, 480, 370], up: [1.55, 1.95], glide: 0.045, attack: [0.019, 0.022, 0.026], decay: [0.019, 0.027, 0.040], tone: 0.36, second: -6, thud: [0.16, 0.28, 0.42], hz: 148, twice: [0.6, 0.85, 1], sticky: [6, 10, 16], span: [0.16, 0.28, 0.40], lo: 480, hi: 1800, stick: 0.30, lp: 2600, film: -13,
    flow: { f: [380, 820], T: [0.22, 0.5], density: 19, wet: 0.72, bubbles: 11, bed: 0.55, lp: 2300, every: [0.75, 0.36] }, creak: 1.15 },
  // deep and heavy
  C: { f: [380, 300, 235], up: [1.26, 1.42], glide: 0.090, attack: [0.036, 0.047, 0.058], decay: [0.050, 0.080, 0.125], tone: 0.46, second: -5, thud: [0.40, 0.60, 0.78], hz: 104, twice: [0.2, 0.4, 0.6], sticky: [3, 6, 9], span: [0.17, 0.30, 0.42], lo: 320, hi: 900, stick: 0.15, lp: 1500, film: -21,
    flow: { f: [190, 440], T: [0.5, 0.95], density: 8, wet: 0.5, bubbles: 4, bed: 1, lp: 1150, every: [1.15, 0.62] }, creak: 0.85 },
};
export const DIRECTION = 'A';
const D = DIRECTIONS[DIRECTION];

/** The release. depth 0 = small, 1 = ordinary, 2 = deep. */
export function pop(seed, depth) {
  const rng = new Rng(seed), big = rng.r(0.86, 1.16), way = { up: rng.r(...D.up), glide: D.glide * rng.r(0.8, 1.2), tone: D.tone * rng.r(0.7, 1.25), second: D.second + rng.r(-2, 2), hz: D.hz * rng.r(0.9, 1.12) };
  const o = make(0.12 + D.span[depth] * 1.9 + D.decay[depth] * 6), attack = D.attack[depth] * rng.r(0.85, 1.15), decay = D.decay[depth] * rng.r(0.8, 1.25);
  const first = plop(rng, { ...way, f: D.f[depth] / big, attack, decay, thud: D.thud[depth] * rng.r(0.8, 1.2) }), h = peak(first); mix(o, scale(first, 1 / h));
  let after = attack + decay * 0.8;
  if (rng.f() < D.twice[depth]) { const t = attack + rng.r(0.06, 0.13), two = plop(rng, { ...way, up: way.up * 0.95, f: D.f[depth] / big * rng.r(1.15, 1.5), attack: attack * 0.9, decay: decay * 0.7, thud: D.thud[depth] * 0.4 }); mix(o, top(two), rng.r(0.35, 0.65), t); }
  trail(o, rng, { from: after, span: D.span[depth] * rng.r(0.8, 1.25), count: Math.max(2, Math.round(D.sticky[depth] * rng.r(0.7, 1.35))), lo: D.lo, hi: D.hi, amp: D.stick * rng.r(0.75, 1.35) });
  const h2 = peak(o); for (let i = 0; i < o.length; i++) o[i] = Math.tanh(1.5 * o[i] / h2); // tissue gives way: the top is rounded, never a peak
  return fade(film(filt(tissue(o, D.lp), 'hp', 70), rng, D.film), 0.004, 0.06);
}

/** One slow squelch: cream finding its way out, thick, with a few pockets of air. */
export function squelch(seed) {
  const rng = new Rng(seed), F = D.flow, T = rng.r(...F.T), o = make(T + 0.12), n = secs(T), f = F.f[0] * Math.pow(F.f[1] / F.f[0], rng.f()), bend = rng.r(-0.3, 0.55), peakAt = rng.r(0.3, 0.6);
  const shape = (u) => Math.pow(Math.sin(Math.PI * Math.pow(clamp(u, 0, 1), Math.log(0.5) / Math.log(peakAt))), 1.4), ex = make(T);
  for (let t = 0.02; t < T - 0.02;) { push(ex, t, rng.r(0.0028, 0.008), (rng.f() < 0.5 ? -1 : 1) * rng.ln(0.7)); t += 0.008 + rng.exp(1 / F.density); }
  const slow = filt(filt(pink(n, rng), 'lp', 900), 'hp', 90); modulate(slow, drift(n, rng, 13), 0.6, 0.05); modulate(slow, drift(n, rng, 32), 0.35, 0.1);
  const src = make(T); mix(src, unit(ex), F.wet); mix(src, unit(slow), 1 - F.wet * 0.7);
  const at = (t, u) => f * (1 + bend * ease(u)), out = make(T); mix(out, unit(sweep(src, at, 2.6)), 1); mix(out, unit(sweep(src, (t, u) => 2.4 * at(t, u), 2.8)), db(-10)); mix(out, unit(filt(filt(slow.slice(), 'lp', 190), 'hp', 70)), 0.35);
  mix(o, top(gainBy(out, (t, u) => shape(u))), 0.8);
  for (let i = rng.int(1, 1 + Math.round(F.bubbles * T)); i--;) smack(o, T * rng.r(0.15, 0.95), f * rng.r(1.1, 2.6), Math.min(0.4, 0.22 * rng.ln(0.6)), rng);
  return fade(film(filt(tissue(o, F.lp), 'hp', 80), rng, D.film - 2), 0.02, 0.08);
}
/** What lies under the squelches: a warm thick mass that breathes. No hiss. */
export function creamBed(seed, s) {
  const rng = new Rng(seed), F = D.flow, n = secs(s), w = pink(n, rng, ring), o = make(s), f = F.f[0];
  const mass = unit(body(w, [[f * 0.8, 1, 0], [f * 1.7, 1, -5]], ring)); modulate(mass, drift(n, rng, 1.1, ring), 0.45, 0.06); modulate(mass, drift(n, rng, 9, ring), 0.42, 0.08); mix(o, mass, 0.8);
  for (let t = rng.exp(1 / F.bubbles); t < s; t += 0.02 + rng.exp(1 / F.bubbles)) smack(o, t, f * rng.r(1.3, 3.6), 1.3 * rng.ln(0.7), rng, ring);
  return filt(tissue(o, F.lp, ring), 'hp', 75, 0.707, 0, ring);
}

/** Skin and tissue under tension: low, slow, uneven. */
export function strainBed(seed, s) {
  const rng = new Rng(seed), n = secs(s), k = D.creak, w = pink(n, rng, ring), o = unit(body(w, [[135 * k, 0.9, 0], [310 * k, 1, -3], [640 * k, 1, -13]], ring));
  modulate(o, drift(n, rng, 0.9, ring), 0.4, 0.1); modulate(o, drift(n, rng, 7, ring), 0.42, 0.06);
  return filt(tissue(o, 900, ring), 'hp', 70, 0.707, 0, ring);
}
/** Now and then the glove catches on the skin and gives way in a few slow, uneven steps. Far too slow to squeak. */
export function creaks(seed, s) {
  const rng = new Rng(seed), ex = make(s), k = D.creak;
  for (let t = rng.r(0, 0.3); t < s - 0.1;) { let gap = rng.r(0.055, 0.10), a = rng.r(0.5, 1); for (let i = rng.int(3, 8); i--;) { push(ex, t, rng.r(0.004, 0.009), a * rng.ln(0.4) * (rng.f() < 0.5 ? -1 : 1), ring); t += gap * clamp(rng.ln(0.35), 0.5, 2); gap *= 0.93; a *= rng.r(0.8, 1.1); } t += rng.r(0.25, 0.8); }
  return filt(tissue(body(ex, [[290 * k, 3, 0], [560 * k, 3, -4], [1020 * k, 2.6, -12]], ring), 1300, ring), 'hp', 110, 0.707, 0, ring);
}
/** A fold of skin slipping a hair's breadth. */
export function slip(seed) {
  const rng = new Rng(seed), o = make(0.12); for (let i = rng.int(1, 2), t = 0.004; i-- >= 0; t += rng.r(0.012, 0.035)) smack(o, t, rng.r(380, 880) * D.creak, rng.ln(0.4), rng);
  return fade(film(filt(tissue(o, 1500), 'hp', 130), rng, -16), 0.002, 0.03);
}
