// The list of all sounds, with the loudness each is set to. Without a `set` a sound is made at start-up and stays.
// `loud` is the loudest 0.1 s (one-shots) or the average (loops) in LUFS at intensity 1.

import { Rng, db, loudness, averageLoudness, peak, rms, scale, soften } from './dsp.js';
import * as T from './synth-tools.js';
import * as L from './synth-loops.js';
import * as R from './synth-room.js';
import * as M from './synth-music.js';
import { sample, SAMPLES } from './samples.js';
import { STEMMEN } from './stemmen.js';

const one = (name, count, loud, fn, extra) => ({ name, count, loud, fn, kind: 'one', ...extra });
/** Noise-like loops come in two copies of unequal length, which only line up again after minutes.
 *  Motors have one: two of the same motor would beat against each other like two machines. */
const loop = (name, loud, lengths, fn) => ({ name, count: lengths.length, loud, fn: (seed, i) => fn(seed, lengths[i]), kind: 'loop' });
/** Takes of a recording. `set`: the treatment it belongs to; it is only in memory while that treatment is open. */
const real = (set, name, loud) => one(name, SAMPLES[name].length, loud, (seed, i) => sample(SAMPLES[name][i]), { set });

/** A short cry: kept at half the rate, made whole again here (every second point lies between its neighbours). */
const dubbel = x => { const n = x.length, o = new Float32Array(n * 2), a = i => x[i < 0 ? 0 : i >= n ? n - 1 : i]; for (let i = 0; i < n; i++) { o[2 * i] = x[i]; o[2 * i + 1] = 0.6035 * (a(i) + a(i + 1)) - 0.1278 * (a(i - 1) + a(i + 2)) + 0.0243 * (a(i - 2) + a(i + 3)); } return o; };
const stem = (name, loud) => one('stem_' + name, STEMMEN[name].length, loud, (seed, i) => dubbel(sample(STEMMEN[name][i])), { set: 'huid' });

export const EPIANO_NOTES = [41, 45, 49, 53, 57, 61, 65, 69, 73, 77, 81, 85];
export const BASS_NOTES = [28, 31, 34, 37, 40, 43, 46, 49, 52, 55];

export const BANK = [
  one('ui_tap', 3, -33, R.uiTap), one('ui_done', 3, -32, R.uiDone),
  one('snip_dry_1', 14, -21.5, (s) => T.snip(s, { size: 1 })), one('snip_dry_0', 12, -25.5, (s) => T.snip(s, { size: 0 })), one('snip_dry_2', 12, -19.5, (s) => T.snip(s, { size: 2 })),
  one('snip_empty', 12, -27, T.snipEmpty), one('blade_open', 10, -37, T.bladeOpen),
  one('snip_wet_1', 12, -23.5, (s) => T.snip(s, { size: 1, wet: 1 })), one('snip_wet_0', 12, -27, (s) => T.snip(s, { size: 0, wet: 1 })), one('snip_wet_2', 12, -21.5, (s) => T.snip(s, { size: 2, wet: 1 })),
  one('thin_snip', 12, -23.5, T.thinSnip),
  one('comb_smooth', 8, -30, T.combSmooth), one('comb_tangle', 7, -27, T.combTangle),
  one('clip_open', 5, -31, T.clipOpen), one('clip_close', 5, -27.5, T.clipClose),
  one('spray', 6, -25, T.spray), one('switch_on', 3, -29, (s) => T.switchClick(s, true)), one('switch_off', 3, -29.5, (s) => T.switchClick(s, false)), one('iron_click', 4, -28, T.ironClick),
  one('brush_colour', 7, -31, T.brushColour), one('bowl', 5, -28, T.bowl), one('foil', 5, -27, T.foil), one('cape', 3, -26, T.cape), one('towel', 8, -29, T.towelRub),
  one('chair_turn', 4, -29, T.chairTurn), one('chair_pump', 4, -26, T.chairPump), one('leather', 5, -31, T.leather), one('hair_fall', 6, -38, T.hairFall),
  one('footstep', 8, -30, R.footstep), one('door_bell', 3, -26.5, R.doorBell), one('breath', 5, -36, R.breath), one('camera', 3, -26, R.camera),
  one('sweep_stroke', 9, -30, T.sweepStroke),
  loop('water_hair', -29, [6.1, 8.3], L.waterHair), loop('water_basin', -28, [5.7, 7.9], L.waterBasin),
  loop('lather', -33, [6.7, 9.1], L.latherBed), one('squish', 9, -31, T.latherSquish),
  loop('dryer_low_motor', -34, [7.3], (s, d) => L.dryerMotor(s, d, { rev: 168, whine: 0.8 })), loop('dryer_low_air', -28, [5.3, 7.1], (s, d) => L.dryerAir(s, d, 0)),
  loop('dryer_high_motor', -31.5, [7.3], (s, d) => L.dryerMotor(s, d, { rev: 236, whine: 1 })), loop('dryer_high_air', -24.5, [5.3, 7.1], (s, d) => L.dryerAir(s, d, 1)),
  loop('dryer_hair', -27, [5.9, 8.3], L.dryerHair),
  loop('clippers_air', -28, [6.1], (s, d) => L.clippers(s, d, 0)), loop('clippers_hair', -26, [9.7], (s, d) => L.clippers(s, d, 1)),
  loop('iron_sizzle', -36.5, [5.3, 7.7], L.sizzle), loop('comb_stroke', -30.5, [4.3, 6.1], L.combStroke),
  loop('room', -50, [12.7, 17.9], L.roomTone),
  one('creak', 7, -47, (s) => R.creak(s)), one('bike_bell', 4, -45, R.bikeBell), one('car', 4, -46, R.carPass),
  one('clock', 6, -55, (s, i) => R.clockTick(s, i % 2 === 1)), one('coffee', 3, -48, R.coffee),
  { name: 'epiano_soft', count: EPIANO_NOTES.length, loud: -30, fn: (s, i) => M.epiano(EPIANO_NOTES[i], 0), kind: 'note' },
  { name: 'epiano_hard', count: EPIANO_NOTES.length, loud: -27, fn: (s, i) => M.epiano(EPIANO_NOTES[i], 1), kind: 'note' },
  { name: 'bass', count: BASS_NOTES.length * 2, loud: -27, fn: (s, i) => M.uprightBass(BASS_NOTES[i >> 1], i & 1), kind: 'note' },
  one('brush_stir', 7, -36, M.brushStir), one('brush_tap', 7, -33, M.brushTap), one('hat_foot', 4, -39, M.hatFoot), one('kick_soft', 3, -36, M.kickSoft),
  { name: 'impulse', count: 1, loud: null, fn: () => R.roomImpulse(5), kind: 'impulse' },

  // ---- The beauty treatments: real recordings only (samples.js, made from the table in test/audio/knippen.js).
  // New sounds go at the end: the seed of everything above is its place in this list.
  ...['au', 'ai', 'auau', 'oef', 'laag_au', 'laag_ai', 'laag_auau', 'laag_oef'].map(n => stem(n, n.endsWith('oef') ? -29 : -26)),
  real('huid', 'pop_0', -27), real('huid', 'pop_1', -24), real('huid', 'pop_2', -23), real('huid', 'flow', -30), real('huid', 'press', -35),
  real('huid', 'wipe', -35.5), real('huid', 'foam', -31), real('huid', 'brush', -30), real('huid', 'cream', -31), real('huid', 'drop', -27),
  real('huid', 'cloth', -31), real('huid', 'serum', -32), real('huid', 'lash', -33), real('huid', 'gel', -31), real('huid', 'tik', -42),
  real('huid', 'flow_droog', -35), real('huid', 'flow_dik', -28.5),
  real('huid', 'pel', -32), real('huid', 'los', -26.5), real('huid', 'losje', -32), real('huid', 'trek', -36), { ...real('huid', 'stoom', -36.5), kind: 'loop' },
  real('wenkbrauwen', 'pluk', -30), real('wimpers', 'haartjes', -36),
  real('nagels', 'vijl', -31), real('nagels', 'poets', -34), real('nagels', 'riem', -35), real('nagels', 'lak', -37), real('nagels', 'glitter', -38), real('nagels', 'klik', -38), real('nagels', 'druppel', -30),
];

/** How many buffers belong to each name. */
export const COPIES = Object.fromEntries(BANK.map((b) => [b.name, b.count]));

/** The treatments that bring their own sounds. */
export const SETS = [...new Set(BANK.map((b) => b.set).filter(Boolean))];

/** One entry per finished buffer, in the order they should become available. No set = everything that stays in memory. */
export function jobs(set = undefined) {
  const list = [];
  BANK.forEach((b, k) => { if (b.set === set) for (let i = 0; i < b.count; i++) list.push({ bank: k, name: b.name, index: i }); });
  // The room response is needed before anything can sound right.
  list.sort((a, b) => (b.name === 'impulse') - (a.name === 'impulse'));
  return list;
}

/** Renders one buffer: an array with one Float32Array per channel. */
export function render(job) {
  const b = BANK[job.bank], seed = (job.bank + 1) * 1009 + job.index * 17 + 3, out = b.fn(seed, job.index), channels = Array.isArray(out) ? out : [out];
  if (b.loud !== null) {
    // A loop may not contain one crackle that stands out: the ear would recognise it every time round.
    if (b.kind === 'loop') channels.forEach((c) => soften(c, 6 * rms(c)));
    const now = b.kind === 'loop' ? averageLoudness(channels) : loudness(channels, 0.1);
    const human = b.kind === 'one' ? new Rng(seed + 5).r(-0.7, 0.7) : 0;
    const g = db(b.loud + human - now); channels.forEach((c) => scale(c, g));
    if (channels.some((c) => peak(c) > 0.5)) channels.forEach((c) => soften(c, 0.8));
  }
  return channels;
}
