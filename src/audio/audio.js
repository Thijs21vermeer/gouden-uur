// Sound of the salon. The hairdresser's sounds are synthesised at start-up, the skin sounds are cut from real recordings
// (see bank.js); nothing is downloaded.
//
//   const audio = createAudio();              // starts rendering the sounds in the background straight away
//   button.onclick = () => audio.start();     // browsers only allow sound after a click
//   audio.setListener(camera);                // every frame
//   audio.play('snip_dry', { position, intensity });          // intensity 0..1 = how much hair / how hard
//   audio.loop('dryer_low', true, { position, intensity });   // may be called every frame to move or change it
//   audio.loop('dryer_low', false);
//   audio.setVolume('music', 0.6);            // tools, client, room, music, ui (and master)
//   audio.music(true);
//   audio.prepare('huid');  audio.release('huid');            // the sounds of one treatment: when it opens, when it closes
//
// Sounds of the beauty treatments (huid_, brow_, lash_, nail_, client_) are recorded close: without a position they
// sound right in front of the listener, wherever the camera is. Loops marked `follow` answer to the hand within a frame.

import { jobs, render, BANK, SETS, COPIES, EPIANO_NOTES, BASS_NOTES } from './bank.js';
import { FLOW } from './samples.js';
import { compose } from './music.js';
import { SR } from './dsp.js';

const dB = (d) => Math.pow(10, d / 20);
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const between = (a, b) => a + (b - a) * Math.random();

const HEAD = [0, 1.25, 0], FACE = [0, 1.2, 0.12], DOOR = [-2.2, 1.9, -1.2], CHAIR = [0, 0.55, 0], FLOOR = [0.5, 0.05, 0.3];

// ---------------------------------------------------------------- what the game can ask for

// from: buffers to choose from (several = light, medium, full). at: default place. send: amount of room in dB.
// range: how many dB softer at intensity 0. gap: shortest time between two of the same, in seconds.
// trim: dB extra; rate: speed and pitch; low: lowpass in Hz; part: [from, how long, fade in, fade out] of the sound, in seconds.
const ONCE = {
  snip_dry: { from: ['snip_dry_0', 'snip_dry_1', 'snip_dry_2'], group: 'tools', at: HEAD, send: -13, range: 4, gap: 0.05, duck: true, reopen: true },
  snip_wet: { from: ['snip_wet_0', 'snip_wet_1', 'snip_wet_2'], group: 'tools', at: HEAD, send: -13, range: 4, gap: 0.05, duck: true, reopen: true },
  snip_empty: { from: ['snip_empty'], group: 'tools', at: HEAD, send: -12, range: 6, gap: 0.05, duck: true, reopen: true },
  thin_snip: { from: ['thin_snip'], group: 'tools', at: HEAD, send: -13, range: 8, gap: 0.05, duck: true, reopen: true },
  clip_open: { from: ['clip_open'], group: 'tools', at: HEAD, send: -12, range: 8 },
  clip_close: { from: ['clip_close'], group: 'tools', at: HEAD, send: -12, range: 8 },
  comb_smooth: { from: ['comb_smooth'], group: 'tools', at: HEAD, send: -15, range: 12, gap: 0.12 },
  comb_tangle: { from: ['comb_tangle'], group: 'tools', at: HEAD, send: -14, range: 12, gap: 0.18 },
  spray: { from: ['spray'], group: 'tools', at: HEAD, send: -13, range: 8, gap: 0.08 },
  switch_on: { from: ['switch_on'], group: 'tools', at: HEAD, send: -12, range: 6 },
  switch_off: { from: ['switch_off'], group: 'tools', at: HEAD, send: -12, range: 6 },
  iron_click: { from: ['iron_click'], group: 'tools', at: HEAD, send: -12, range: 8 },
  brush_colour: { from: ['brush_colour'], group: 'tools', at: HEAD, send: -15, range: 10, gap: 0.12 },
  bowl: { from: ['bowl'], group: 'tools', at: [0.45, 1.0, 0.25], send: -11, range: 8 },
  foil: { from: ['foil'], group: 'tools', at: HEAD, send: -13, range: 10, gap: 0.12 },
  cape: { from: ['cape'], group: 'tools', at: [0, 1.05, 0.05], send: -11, range: 8 },
  towel: { from: ['towel'], group: 'tools', at: HEAD, send: -14, range: 10, gap: 0.1 },
  hair_fall: { from: ['hair_fall'], group: 'tools', at: [0, 0.7, 0.15], send: -12, range: 10, gap: 0.09 },
  chair_turn: { from: ['chair_turn'], group: 'room', at: CHAIR, send: -10, range: 10, gap: 0.25 },
  chair_pump: { from: ['chair_pump'], group: 'room', at: CHAIR, send: -10, range: 8, gap: 0.12 },
  leather: { from: ['leather'], group: 'room', at: [0, 0.8, -0.1], send: -11, range: 10, gap: 0.2 },
  footsteps: { walk: 'footstep', group: 'room', at: [-1.4, 0.05, -0.6], send: -8, range: 10, gap: 1.2 },
  footstep: { from: ['footstep'], group: 'room', at: [0, 0.05, -0.6], send: -8, range: 8, gap: 0.12 },   // one step, for who walks through the salon
  door_bell: { from: ['door_bell'], group: 'room', at: DOOR, send: -7, range: 8, gap: 0.5 },
  breath: { from: ['breath'], group: 'client', at: FACE, send: -16, range: 10, gap: 1.5 },
  // A synthesised voice could not be judged by ear, so these stay silent on purpose (see the report).
  hum: null, laugh: null,
  camera: { from: ['camera'], group: 'ui', send: -16, range: 6 },
  ui_tap: { from: ['ui_tap'], group: 'ui', send: -20, range: 8, gap: 0.03 },
  ui_done: { from: ['ui_done'], group: 'ui', send: -12, range: 6, gap: 0.2 },

  // ---- The beauty treatments. Real recordings only; what has none yet is null and stays silent.
  // huid_pop: intensity 0 = a blackhead, 0.5 = a pimple, 1 = a deep bump
  huid_pop: { from: ['pop_0', 'pop_1', 'pop_2'], group: 'tools', send: -44, range: 4, usual: 0.5, gap: 0.05, duck: true },
  huid_pearl: { from: ['pop_0'], group: 'tools', send: -44, range: 6, trim: 5, gap: 0.08 },
  huid_wipe: { from: ['wipe'], group: 'tools', send: -26, range: 8, gap: 0.3 },
  huid_tik: { from: ['tik'], group: 'tools', send: -34, range: 6, gap: 0.03 },
  // the tiny brow scissors: the smallest cut of the hair scissors, higher, rounder and much softer; the gap keeps two from overlapping
  brow_snip: { from: ['snip_dry_0'], group: 'tools', send: -30, range: 4, gap: 0.24, trim: -12, rate: 1.12, low: 7000, part: [0, 0.23, 0.012, 0.06] },
  // the woven strip pressed on the skin
  brow_strip_press: { from: ['cloth'], group: 'tools', send: -30, range: 5, gap: 0.3, trim: -6, part: [0.05, 0.28, 0.06, 0.14] },
  huid_drop: { from: ['drop'], group: 'tools', send: -26, range: 8, gap: 0.09 },
  // something sticky that lets go: the first corner of the mask, the whole mask, the wax strip, one hair, a lash shield
  huid_strip_off: { from: ['losje'], group: 'tools', send: -34, range: 6, gap: 0.1, trim: 2 },
  huid_peel_off: { from: ['los'], group: 'tools', send: -32, range: 5, gap: 0.3, trim: -4, rate: 0.84, low: 3800 },
  brow_wax_rip: { from: ['los'], group: 'tools', send: -30, range: 5, gap: 0.2 },
  brow_pluck: { from: ['pluk'], group: 'tools', send: -34, range: 5, gap: 0.04 },
  lash_shield_off: { from: ['losje'], group: 'tools', send: -34, range: 6, gap: 0.15, trim: -3 },
  // laid down: the plaster is pressed on like the woven strip; wax, glue and oil are drops
  huid_plaster: { from: ['cloth'], group: 'tools', send: -30, range: 5, gap: 0.3, trim: -4, part: [0.05, 0.28, 0.06, 0.14] },
  brow_wax_lay: { from: ['drop'], group: 'tools', send: -30, range: 6, gap: 0.15, trim: -6, rate: 0.8, low: 2600 },
  lash_dip: { from: ['drop'], group: 'tools', send: -34, range: 6, gap: 0.1, trim: -9, rate: 1.1 },
  oil_drop: { from: ['druppel'], group: 'tools', send: -30, range: 6, gap: 0.2, trim: -3 },
  // a palette, a cap or a jar that clicks shut
  makeup_klik: { from: ['klik'], group: 'tools', send: -32, range: 6, gap: 0.08 },
  lash_set: { from: ['tik'], group: 'tools', send: -36, range: 6, gap: 0.05 },
  // the cuticle nipper: as brow_snip, smaller still
  nail_nip: { from: ['snip_dry_0'], group: 'tools', send: -30, range: 4, gap: 0.12, trim: -13, rate: 1.3, low: 7500, part: [0, 0.16, 0.008, 0.05] },
  // no convincing recording yet: silent on purpose
  huid_peel_tick: null, brow_wax_thread: null, brow_string_lay: null, brow_string_snap: null, lash_tweezers: null, lash_open: null, lash_pad_lay: null, lash_pad_stick: null, nail_stone: null, nail_tap: null,
  // the game also asks for these when a tool takes hold; the loop of the same name, which starts at that moment, is the sound
  nail_file: null, nail_buff: null, nail_cuticle: null, nail_polish: null,
  // she says it hurts: laag_ is a man
  client_au: { from: ['stem_au'], group: 'client', at: FACE, send: -17, range: 8, gap: 2, low: 7000 },
  client_ai: { from: ['stem_ai'], group: 'client', at: FACE, send: -17, range: 8, gap: 2, low: 7000 },
  client_auau: { from: ['stem_auau'], group: 'client', at: FACE, send: -17, range: 8, gap: 2, low: 7000 },
  client_oef: { from: ['stem_oef'], group: 'client', at: FACE, send: -17, range: 8, gap: 2, low: 7000 },
  client_laag_au: { from: ['stem_laag_au'], group: 'client', at: FACE, send: -17, range: 8, gap: 2, low: 7000 },
  client_laag_ai: { from: ['stem_laag_ai'], group: 'client', at: FACE, send: -17, range: 8, gap: 2, low: 7000 },
  client_laag_auau: { from: ['stem_laag_auau'], group: 'client', at: FACE, send: -17, range: 8, gap: 2, low: 7000 },
  client_laag_oef: { from: ['stem_laag_oef'], group: 'client', at: FACE, send: -17, range: 8, gap: 2, low: 7000 },
  client_sigh: null, client_breath: null, client_intake: null,
};

// layers: [buffers, volume(x, near), speed(near)]. x = intensity, near = 0..1 how close to the hair.
// strokes: separate movements laid on top at uneven moments, or, with `perSecond`, one after the other with silence between:
// so many a second at full intensity, half at half, none at rest; `after`: seconds before the first; quiet: not told to onStroke; spread: dB they differ; gain: dB extra; peak: seconds until it is at its loudest; rate: speed and pitch; even: how uneven the rhythm is (0.3 without it); slow: share of perSecond that a barely moving hand keeps; told: false = the game gives its own ticks; part: as above; still: silent when the game has not called for so many seconds (the hand lies still). follow: the intensity is a hand (speed or pressure), so
// answer at once, and let `every` run from [slowest, quickest].  reach: [distance where near = 1, where near = 0] in metres.
const full = () => 1;
const hand = (soft) => (x) => soft * Math.pow(9000 / soft, x); // a gentle hand sounds duller
const LOOPS = {
  water: { group: 'tools', at: HEAD, send: -10, reach: [0.17, 0.32], near: 0.5, attack: 0.09, release: 0.14, layers: [['water_hair', (x, n) => Math.sqrt(n)], ['water_basin', (x, n) => Math.sqrt(1 - 0.86 * n)]], tone: (x) => 3500 + 14000 * x },
  lather: { group: 'tools', at: HEAD, send: -14, attack: 0.08, release: 0.12, layers: [['lather', full]], strokes: { from: 'squish', every: [0.30, 0.62] } },
  towel: { group: 'tools', at: HEAD, send: -14, attack: 0.04, release: 0.06, layers: [], strokes: { from: 'towel', every: [0.24, 0.40] } },
  dryer_low: { group: 'tools', at: HEAD, send: -11, reach: [0.22, 0.60], near: 0.6, attack: 0.16, release: 0.24, spin: true, sibling: 'dryer_high', layers: [['dryer_low_motor', full, (n) => 1 + 0.03 * n], ['dryer_low_air', (x, n) => 1 - 0.35 * n], ['dryer_hair', (x, n) => 0.72 * n]] },
  dryer_high: { group: 'tools', at: HEAD, send: -11, reach: [0.22, 0.60], near: 0.6, attack: 0.18, release: 0.28, spin: true, sibling: 'dryer_low', layers: [['dryer_high_motor', full, (n) => 1 + 0.035 * n], ['dryer_high_air', (x, n) => 1 - 0.35 * n], ['dryer_hair', (x, n) => n]] },
  clippers_air: { group: 'tools', at: HEAD, send: -13, attack: 0.025, release: 0.03, sibling: 'clippers_hair', duck: true, layers: [['clippers_air', full]] },
  clippers_hair: { group: 'tools', at: HEAD, send: -13, attack: 0.025, release: 0.03, sibling: 'clippers_air', duck: true, layers: [['clippers_hair', full]] },
  iron_sizzle: { group: 'tools', at: HEAD, send: -15, attack: 0.15, release: 0.25, layers: [['iron_sizzle', full]] },
  comb_stroke: { group: 'tools', at: HEAD, send: -15, attack: 0.03, release: 0.05, layers: [['comb_stroke', full, (n, x) => 0.9 + 0.18 * x]], tone: (x) => 2600 + 11000 * x },
  sweep: { group: 'tools', at: FLOOR, send: -9, attack: 0.03, release: 0.12, layers: [], strokes: { from: 'sweep_stroke', every: [0.78, 1.16] } },

  // ---- Huid: no bed of sound, only separate real contacts
  huid_press: { group: 'tools', send: -44, follow: true, attack: 0.01, release: 0.05, layers: [], strokes: { from: 'press', perSecond: 4.4, after: 0.10, spread: 7, range: 8, quiet: true } }, // sticky skin: more ticks the harder she is pressed
  huid_flow: { group: 'tools', send: -38, follow: true, attack: 0.004, release: 0.05, layers: [], strokes: { from: 'flow', ...FLOW } }, // FLOW: from the switch in test/audio/knippen.js
  // the same for a blackhead (thin and dry) and for a deep bump (thick and long)
  huid_flow_droog: { group: 'tools', send: -38, follow: true, attack: 0.004, release: 0.05, layers: [], strokes: { from: 'flow_droog', ...FLOW, perSecond: 5.5, peak: 0.02 } },
  huid_flow_dik: { group: 'tools', send: -38, follow: true, attack: 0.004, release: 0.09, layers: [], strokes: { from: 'flow_dik', ...FLOW, perSecond: 3.4, peak: 0.06 } },
  // Care: the hand is everything. Faster or firmer = more often, louder and a little brighter; a hand that lies still is silent.
  huid_foam: { group: 'tools', send: -28, follow: true, attack: 0.004, release: 0.12, layers: [], tone: hand(2600), strokes: { from: 'foam', perSecond: 2.4, spread: 5, range: 8, slow: 0.35, still: 0.25 } },
  huid_cloth: { group: 'tools', send: -28, follow: true, attack: 0.004, release: 0.12, layers: [], tone: hand(5500), strokes: { from: 'cloth', perSecond: 1.5, spread: 3, range: 9, peak: 0.12, slow: 0.35, still: 0.25 } },
  huid_serum: { group: 'tools', send: -28, follow: true, attack: 0.004, release: 0.12, layers: [], tone: hand(3000), strokes: { from: 'serum', perSecond: 1.7, spread: 5, range: 8, slow: 0.35, still: 0.25 } },
  huid_brush: { group: 'tools', send: -28, follow: true, attack: 0.004, release: 0.07, layers: [], strokes: { from: 'brush', perSecond: 2.8, spread: 4 } },
  huid_cream: { group: 'tools', send: -28, follow: true, attack: 0.004, release: 0.12, layers: [], tone: hand(2600), strokes: { from: 'cream', perSecond: 1.3, spread: 4, range: 8, peak: 0.06, slow: 0.35, still: 0.25 } },
  // brows and lashes. brow_paste (dye, lotion) is the gel, thicker and slower; lash_wet (lotion) the lash foam, thicker and slower
  // a small dry brush through the brow: short light strokes. A dry woven strip rubbed on skin: the cloth, shorter and quicker (the game ticks itself)
  brow_brush: { group: 'tools', send: -30, follow: true, attack: 0.004, release: 0.1, layers: [], tone: hand(4000), strokes: { from: 'brush', perSecond: 4.2, spread: 5, range: 7, gain: -8, rate: 0.95, part: [0, 0.14, 0.012, 0.08], slow: 0.35, still: 0.25 } },
  brow_strip_rub: { group: 'tools', send: -30, follow: true, attack: 0.004, release: 0.1, layers: [], tone: hand(4500), strokes: { from: 'cloth', perSecond: 2.6, spread: 4, range: 8, gain: -7, rate: 1.12, part: [0.06, 0.27, 0.05, 0.12], told: false, slow: 0.35, still: 0.25 } },
  brow_wipe: { group: 'tools', send: -30, follow: true, attack: 0.004, release: 0.07, layers: [], strokes: { from: 'wipe', perSecond: 1.8, spread: 4, gain: -2 } },
  brow_gel: { group: 'tools', send: -30, follow: true, attack: 0.004, release: 0.12, layers: [], tone: hand(2800), strokes: { from: 'gel', perSecond: 2.2, spread: 5, range: 8, slow: 0.35, still: 0.25 } },
  brow_paste: { group: 'tools', send: -30, follow: true, attack: 0.004, release: 0.12, layers: [], tone: hand(1800), strokes: { from: 'gel', perSecond: 1.5, spread: 4, range: 8, gain: -2, rate: 0.86, slow: 0.35, still: 0.25 } },
  lash_foam: { group: 'tools', send: -30, follow: true, attack: 0.004, release: 0.12, layers: [], tone: hand(3000), strokes: { from: 'lash', perSecond: 3.8, spread: 7, range: 8, slow: 0.35, still: 0.25 } },
  lash_wet: { group: 'tools', send: -30, follow: true, attack: 0.004, release: 0.12, layers: [], tone: hand(1800), strokes: { from: 'lash', perSecond: 2.2, spread: 5, range: 8, rate: 0.86, slow: 0.35, still: 0.25 } },
  // Something sticky under tension: uneven ticks that come faster the harder it is pulled. Then the mask itself, bit by bit.
  huid_peel: { group: 'tools', send: -34, follow: true, attack: 0.004, release: 0.06, layers: [], strokes: { from: 'pel', perSecond: 5.5, after: 0.03, spread: 6, range: 8, peak: 0.01 } },
  brow_strip_pull: { group: 'tools', send: -34, follow: true, attack: 0.004, release: 0.05, layers: [], strokes: { from: 'trek', perSecond: 6.5, after: 0.05, spread: 6, range: 9, gain: 3, told: false } },
  brow_tweezer_pull: { group: 'tools', send: -36, follow: true, attack: 0.004, release: 0.04, layers: [], strokes: { from: 'trek', perSecond: 2.6, after: 0.12, spread: 6, range: 8, gain: -2, rate: 1.12, told: false } },
  lash_shield_pull: { group: 'tools', send: -36, follow: true, attack: 0.004, release: 0.05, layers: [], strokes: { from: 'trek', perSecond: 4, after: 0.06, spread: 6, range: 8, gain: -2, told: false } },
  lash_roll: { group: 'tools', send: -36, follow: true, attack: 0.004, release: 0.07, layers: [], strokes: { from: 'trek', perSecond: 2.4, spread: 6, range: 8, gain: -2, told: false, slow: 0.35, still: 0.25 } },
  // wax is thick and slow; the pad under the eye is smoothed like a tissue; the stone roller sticks a little to damp skin and lets go
  brow_wax_spread: { group: 'tools', send: -30, follow: true, attack: 0.004, release: 0.12, tone: hand(2600), layers: [], strokes: { from: 'cream', perSecond: 1.5, spread: 4, range: 8, gain: 0, rate: 0.86, told: false, slow: 0.35, still: 0.25 } },
  lash_pad_rub: { group: 'tools', send: -30, follow: true, attack: 0.004, release: 0.08, layers: [], strokes: { from: 'wipe', perSecond: 1.6, spread: 4, range: 8, gain: -1, told: false, slow: 0.35, still: 0.25 } },
  huid_roller: { group: 'tools', send: -34, follow: true, attack: 0.004, release: 0.08, layers: [], strokes: { from: 'press', perSecond: 2.4, spread: 5, range: 6, gain: 0, told: false, slow: 0.35, still: 0.25 } },
  // short soft hairs
  lash_comb: { group: 'tools', send: -34, follow: true, attack: 0.004, release: 0.06, layers: [], strokes: { from: 'haartjes', perSecond: 5, spread: 6, range: 8, gain: 0, rate: 1.12, slow: 0.35, still: 0.25 } },
  lash_mascara: { group: 'tools', send: -34, follow: true, attack: 0.004, release: 0.07, tone: hand(2600), layers: [], strokes: { from: 'haartjes', perSecond: 3.8, spread: 5, range: 8, rate: 0.9, told: false, slow: 0.35, still: 0.25 } },
  // Nails. The file goes there and back 2.7 times a second (nagels/vorm.js) and the buffer in circles: an even rhythm, only the strength differs.
  nail_file: { group: 'tools', send: -30, follow: true, attack: 0.004, release: 0.05, tone: hand(6000), layers: [], strokes: { from: 'vijl', perSecond: 5.4, even: 0.06, slow: 1, spread: 3, range: 6, peak: 0.045, still: 0.25 } },
  nail_buff: { group: 'tools', send: -30, follow: true, attack: 0.004, release: 0.07, layers: [], strokes: { from: 'poets', perSecond: 4.6, even: 0.1, slow: 1, spread: 3, range: 6, peak: 0.07, still: 0.25 } },
  nail_cuticle: { group: 'tools', send: -30, follow: true, attack: 0.004, release: 0.05, layers: [], strokes: { from: 'riem', perSecond: 3.4, spread: 4, range: 7, peak: 0.03, slow: 0.5, still: 0.25 } },
  nail_polish: { group: 'tools', send: -30, follow: true, attack: 0.004, release: 0.12, layers: [], strokes: { from: 'lak', perSecond: 1.9, spread: 4, range: 7, peak: 0.1, told: false, slow: 0.6, still: 0.25 } },
  nail_glitter: { group: 'tools', send: -30, follow: true, attack: 0.004, release: 0.12, layers: [], strokes: { from: 'glitter', perSecond: 3, spread: 4, range: 6, told: false, slow: 0.6, still: 0.25 } },
  nail_lamp: { group: 'tools', send: -30, follow: true, attack: 0.002, release: 0.1, layers: [], strokes: { from: 'klik', perSecond: 0.02, range: 0, told: false } }, // one click: the lamp goes on; then it is quiet
  // make-up: the thin air of the airbrush is the air of the dryer, small and quick; it hisses more the further the trigger is pulled
  makeup_lucht: { group: 'tools', send: -30, follow: true, attack: 0.02, release: 0.06, layers: [['dryer_low_air', (x) => 0.16 + 0.22 * x, () => 1.7]], tone: (x) => 6000 + 9000 * x },
  huid_steam: { group: 'tools', send: -30, attack: 0.3, release: 0.35, layers: [['stoom', full]] },
  // opening her eyes makes no sound
  lash_open_wait: null,

  room: { group: 'room', flat: true, send: null, attack: 0.8, release: 0.5, layers: [['room', full]], house: true },
};

// Things that happen in and around the house while `room` is on: [buffers, seconds between, dB, place]
const HOUSE = {
  creak: { every: [22, 70], gain: 0, place: () => [between(-2.4, 2.4), between(0, 2.8), between(-1.8, 1.2)], send: -5 },
  car: { every: [28, 80], gain: 0, place: () => [between(-5, 5), 0.8, -4], pass: true, send: -12 },
  bike_bell: { every: [55, 170], gain: 0, place: () => [between(-4, 4), 1, -4.5], send: -3 },
  coffee: { every: [100, 260], gain: 0, place: () => [3.4, 1.1, -0.5], send: -3 },
};

// ---------------------------------------------------------------- making the sounds

const OF = Object.fromEntries(BANK.map((b) => [b.name, b.set])), ALSO = { wenkbrauwen: ['huid'], wimpers: ['huid'], makeup: ['huid', 'nagels', 'wimpers', 'wenkbrauwen'] }, setsOf = (id) => SETS.filter((s) => !id || s === id || ALSO[id]?.includes(s)), KEEP = 15; // ALSO: treatments that borrow sounds of another. KEEP: seconds the sounds of a closed treatment stay, in case it opens again
let bank = null;

/** One bank for the whole page. What has no `set` is made straight away; the rest on need(set), and goes with drop(set). */
function loadBank() {
  if (bank) return bank;
  const sounds = new Map(), listeners = new Set(), open = new Map(), url = new URL('./worker.js', import.meta.url).href;
  let way = 0; // which kind of worker this page allows: 0 its own file, 1 a blob (inside a sandboxed page), 2 none
  bank = { sounds, listeners, need, drop, total: 0, count: 0, mb: 0, ready: null };

  const add = (group, { name, index, channels }) => {
    if (!group.live) return; // closed again while it was being made
    if (!sounds.has(name)) sounds.set(name, []);
    const list = sounds.get(name); if (list[index]) return;
    const b = new AudioBuffer({ length: channels[0].length, numberOfChannels: channels.length, sampleRate: SR });
    channels.forEach((c, i) => b.copyToChannel(c, i));
    list[index] = b; bank.count++; bank.mb += b.length * b.numberOfChannels * 4e-6; listeners.forEach((f) => f(name));
  };
  const missing = (group) => group.list.filter((j) => !sounds.get(j.name)?.[j.index]);
  const viaWorker = (group, create) => new Promise((resolve, reject) => {
    let alive = false; const w = create(), stop = (e) => { clearTimeout(timer); w.terminate(); reject(e); };
    const timer = setTimeout(() => { if (!alive) stop(new Error('worker silent')); }, 6000);
    w.onerror = (e) => { e.preventDefault?.(); stop(new Error('worker failed')); };
    w.onmessage = ({ data }) => {
      alive = true; if (data.hello) w.postMessage(missing(group)); else if (data.done) { clearTimeout(timer); resolve(); } else add(group, data);
      if (!group.live) { clearTimeout(timer); w.terminate(); resolve(); }
    };
  });
  async function make(group) {
    if (way === 0) { try { return await viaWorker(group, () => new Worker(url, { type: 'module' })); } catch { way = Math.max(way, 1); } }
    if (way === 1) {
      try {
        const blob = URL.createObjectURL(new Blob([`import ${JSON.stringify(url)};`], { type: 'text/javascript' }));
        try { return await viaWorker(group, () => new Worker(blob, { type: 'module' })); } finally { URL.revokeObjectURL(blob); }
      } catch { way = 2; }
    }
    let since = performance.now(); // no worker at all: in small slices here
    for (const job of missing(group)) {
      if (!group.live) return;
      add(group, { name: job.name, index: job.index, channels: render(job) });
      if (performance.now() - since > 6) { await new Promise((r) => setTimeout(r)); since = performance.now(); }
    }
  }
  function need(set) {
    if (open.has(set)) return open.get(set).ready;
    const group = { live: true, list: jobs(set), ready: null }; open.set(set, group); bank.total += group.list.length;
    return (group.ready = group.list.length ? make(group) : Promise.resolve());
  }
  function drop(set) {
    const group = open.get(set); if (!group || set === undefined) return;
    group.live = false; open.delete(set); bank.total -= group.list.length;
    for (const name of new Set(group.list.map((j) => j.name))) { for (const b of sounds.get(name) ?? []) if (b) { bank.count--; bank.mb -= b.length * b.numberOfChannels * 4e-6; } sounds.delete(name); }
  }
  bank.ready = need(undefined);
  return bank;
}

// ---------------------------------------------------------------- the player

/** options.context is only for tests: an OfflineAudioContext to render into. */
export function createAudio({ context = null } = {}) {
  const store = loadBank(), offline = !!context;
  let ctx = null, started = false, fake = null, timer = 0, voices = 0, dead = false;
  let bus = null, listenerWas = Float32Array.of(0, 1.35, 0.9, 0, 0, -1, 0, 1, 0);
  const volume = { tools: 1, client: 1, room: 1, music: 1, ui: 1, master: 1 };
  const last = new Map(), bags = new Map(), running = new Map(), dying = new Map(), warned = new Set();
  const leaving = new Map(); // treatments that were closed: set -> timer
  let musicOn = false, tune = null, nextBar = 0, waiting = [], house = null, heard = null;
  const now = () => fake ?? (ctx ? ctx.currentTime : 0);

  // ---- wiring

  // The sounds are made at 48 kHz. The browser converts to what the speakers want (often 44.1 kHz); a browser that refuses that gets its own rate.
  const open = () => { const Ctx = window.AudioContext || window.webkitAudioContext; try { return new Ctx({ latencyHint: 'interactive', sampleRate: SR }); } catch { return new Ctx({ latencyHint: 'interactive' }); } };
  // A convolver only takes a buffer at the rate of its own context, and throws otherwise. Fewer samples add up to less, hence * k.
  const echo = (b) => {
    if (b.sampleRate === ctx.sampleRate) return b;
    const k = b.sampleRate / ctx.sampleRate, n = Math.max(1, Math.floor(b.length / k)), o = ctx.createBuffer(b.numberOfChannels, n, ctx.sampleRate);
    for (let c = 0; c < b.numberOfChannels; c++) { const from = b.getChannelData(c), to = o.getChannelData(c); for (let i = 0; i < n; i++) { const x = i * k, j = Math.floor(x), f = x - j; to[i] = k * (from[j] * (1 - f) + (from[j + 1] ?? 0) * f); } }
    return o;
  };

  function build() {
    const G = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    bus = { dry: {}, wet: {} };
    const sum = G(1), room = ctx.createConvolver(); room.normalize = false;
    const impulse = store.sounds.get('impulse')?.[0]; if (impulse) room.buffer = echo(impulse);
    for (const g of ['tools', 'client', 'room', 'music', 'ui']) { const v = volume[g] ** 2; bus.dry[g] = G(v); bus.wet[g] = G(v); bus.dry[g].connect(sum); bus.wet[g].connect(room); }
    room.connect(sum);
    // Gentle limiter: untouched below the threshold, then a soft ceiling that can never clip
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -9; comp.knee.value = 6; comp.ratio.value = 12; comp.attack.value = 0.002; comp.release.value = 0.14;
    const trim = G(0.5 * LIMITER_TRIM), shaper = ctx.createWaveShaper(); shaper.curve = ceiling(); const master = G(offline ? volume.master ** 2 : 0);
    sum.connect(comp); comp.connect(trim); trim.connect(shaper); shaper.connect(master); master.connect(ctx.destination);
    // Music: piano through a slow left-right tremolo, everything ducks together
    const duck = G(1), warm = ctx.createBiquadFilter(); warm.type = 'highshelf'; warm.frequency.value = 5200; warm.gain.value = -4;
    const musicSend = G(dB(-13)); warm.connect(duck); duck.connect(bus.dry.music); duck.connect(musicSend); musicSend.connect(bus.wet.music);
    const trem = ctx.createStereoPanner(), lfo = ctx.createOscillator(), depth = G(0.2); lfo.frequency.value = 4.3; lfo.connect(depth); depth.connect(trem.pan); trem.connect(warm); lfo.start();
    Object.assign(bus, { sum, room, comp, master, duck, warm, trem });
    placeListener(ctx.listener, ...listenerWas);
  }

  const hush = (v, tau) => bus.master.gain.setTargetAtTime(v, now(), tau);

  async function start() {
    if (dead) return false;
    if (!ctx) {
      ctx = context || open();
      build();
      if (!offline) {
        store.listeners.add((name) => { if (name === 'impulse' && !bus.room.buffer) bus.room.buffer = echo(store.sounds.get('impulse')[0]); });
        document.addEventListener('visibilitychange', onVisibility);
        for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, wake, { passive: true, capture: true });
        timer = setInterval(() => { if (ctx.state === 'running') tick(); }, 120);
      }
    }
    started = true;
    if (offline) return true;
    if (document.hidden) return false; // onVisibility starts it as soon as the page is looked at
    // resume() can stay pending for ever without a click; do not make the game wait for it
    await Promise.race([ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 400))]);
    if (ctx.state === 'running') { hush(volume.master ** 2, 0.02); tick(); }
    return ctx.state === 'running';
  }

  function wake() { if (started && !dead && !document.hidden && ctx.state !== 'running') ctx.resume().then(() => hush(volume.master ** 2, 0.03)).catch(() => {}); }
  function onVisibility() {
    if (!started || dead) return;
    if (document.hidden) { hush(0, 0.02); setTimeout(() => { if (document.hidden && ctx.state === 'running') ctx.suspend(); }, 110); }
    else { ctx.resume().catch(() => {}); hush(volume.master ** 2, 0.12); }
  }

  // ---- choosing and playing buffers

  /** Next variation: shuffled, and never the one that was just heard. */
  function variant(name) {
    const list = store.sounds.get(name); if (!list) { if (OF[name]) store.need(OF[name]); return null; } // somebody plays it without prepare(): make it now, for the next time
    let bag = bags.get(name); if (!bag) bags.set(name, (bag = { order: [], prev: -1 }));
    if (!bag.order.length) {
      for (let i = 0; i < list.length; i++) if (list[i]) bag.order.push(i);
      for (let i = bag.order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag.order[i], bag.order[j]] = [bag.order[j], bag.order[i]]; }
      if (bag.order.length > 1 && bag.order[bag.order.length - 1] === bag.prev) bag.order.unshift(bag.order.pop());
    }
    while (bag.order.length) { bag.prev = bag.order.pop(); if (list[bag.prev]) return list[bag.prev]; }
    return null;
  }

  /** Far things in the room: the browser's own simple panning. */
  function panner(at) {
    const p = ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 1.4; p.rolloffFactor = 0.7; p.maxDistance = 30;
    place(p, at);
    return { input: p, output: p, nodes: [p], node: p, move: (to) => place(p, to) };
  }

  /**
   * Things close to the listener: each ear gets its own delay, level and head shadow.
   * The browser's HRTF mode was measured first; it takes 10 dB off the 6-10 kHz where scissors live, so this stays neutral in front.
   */
  function ears(at) {
    const input = ctx.createGain(), output = ctx.createChannelMerger(2), nodes = [input, output], side = [0, 1].map((i) => {
      const d = ctx.createDelay(0.002), s = ctx.createBiquadFilter(), g = ctx.createGain(); s.type = 'highshelf'; s.frequency.value = 2800;
      input.connect(d); d.connect(s); s.connect(g); g.connect(output, 0, i); nodes.push(d, s, g); return { d: d.delayTime, s: s.gain, g: g.gain };
    });
    const move = (to, tau) => {
      const w = listenerWas, dx = to[0] - w[0], dy = to[1] - w[1], dz = to[2] - w[2], far = Math.max(0.05, Math.sqrt(dx * dx + dy * dy + dz * dz));
      // right = forward x up
      const rx = w[4] * w[8] - w[5] * w[7], ry = w[5] * w[6] - w[3] * w[8], rz = w[3] * w[7] - w[4] * w[6];
      const across = (dx * rx + dy * ry + dz * rz) / far, ahead = (dx * w[3] + dy * w[4] + dz * w[5]) / far;
      // The view is close up, so sideways movement is widened a little
      const x = Math.max(-1, Math.min(1, Math.sign(across) * 1.3 * Math.pow(Math.abs(across), 0.8))), angle = (0.6 * x + 1) * Math.PI / 4, level = 0.75 / (0.75 + 0.7 * Math.max(0, far - 0.75)), behind = ahead < 0 ? 4 * ahead : 0;
      for (let i = 0; i < 2; i++) {
        const toward = i ? x : -x, away = Math.max(0, -toward), v = [0.00031 * (1 - toward), behind - 9 * away, level * (i ? Math.sin(angle) : Math.cos(angle))], p = [side[i].d, side[i].s, side[i].g];
        for (let k = 0; k < 3; k++) if (tau) p[k].setTargetAtTime(v[k], now(), tau); else p[k].value = v[k];
      }
    };
    move(at, 0);
    return { input, output, nodes, node: null, move };
  }
  const space = (at, group) => (group === 'room' ? panner(at) : ears(at));

  /** One buffer once. `join` lets a second sound share the place and room of an earlier one, which saves half the work. */
  function sound(buffer, { t = now(), gain = 1, rate = 1, group, at = null, send = null, join = null, part = null, low = 0 }) {
    const s = ctx.createBufferSource(), g = ctx.createGain(), v = join || { outs: [], nodes: [], playing: 0, node: null };
    s.buffer = buffer; s.playbackRate.value = rate; g.gain.value = gain; let soft = null; if (low) { soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = low; soft.Q.value = 0.5; s.connect(soft); soft.connect(g); } else s.connect(g);
    if (!join) {
      if (at) { const w = space(at, group); w.output.connect(bus.dry[group]); v.outs.push(w.input); v.nodes.push(...w.nodes); v.node = w.node; } else v.outs.push(bus.dry[group]);
      if (send !== null) { const w = ctx.createGain(); w.gain.value = dB(send); w.connect(bus.wet[group]); v.outs.push(w); v.nodes.push(w); }
    }
    for (const o of v.outs) g.connect(o);
    voices++; v.playing++;
    s.onended = () => { voices--; s.disconnect(); soft?.disconnect(); g.disconnect(); if (--v.playing === 0) for (const n of v.nodes) n.disconnect(); };
    shape(s, g, buffer, Math.max(t, now()), rate, gain, part);
    return v;
  }

  /** Straight ahead at arm's length: where the work is when nobody says otherwise. */
  const front = () => { const w = listenerWas; return [w[0] + 0.3 * w[3], w[1] + 0.3 * w[4], w[2] + 0.3 * w[5]]; };
  const spot = (p, fallback) => (p ? (Array.isArray(p) ? [p[0], p[1], p[2]] : [p.x, p.y, p.z]) : fallback);
  function known(table, name) {
    if (name in table) return table[name];
    if (!warned.has(name)) { warned.add(name); console.warn(`audio: no sound called "${name}"`); }
    return null;
  }

  /** Plays a sound once. Returns true if something was really played. */
  function play(name, { position = null, intensity, rate: eigen = 1 } = {}) {
    const d = known(ONCE, name); if (!d || !started || dead || (!offline && ctx.state !== 'running') || voices > 90) return false;
    const t = now(); if (t - (last.get(name) ?? -9) < (d.gap ?? 0.04)) return false;
    const x = clamp01(intensity ?? d.usual ?? 0.7), at = d.group === 'ui' && !position ? null : spot(position, d.at ?? front()), gain = dB(d.range * (x - 1) + between(-0.6, 0.6));
    if (d.walk) {
      if (!store.sounds.has(d.walk)) return false;
      let s = t + 0.01; for (let i = 0; i < 4; i++) { const b = variant(d.walk); if (b) sound(b, { t: s, gain: gain * dB(between(-1.5, 0.5)), rate: between(0.95, 1.05), group: d.group, at: at && [at[0] + (i & 1 ? 0.08 : -0.08), at[1], at[2]], send: d.send }); s += between(0.50, 0.57); }
      last.set(name, t); return true;
    }
    // Several sizes: pick by amount, and let the volume move a little within a size
    const size = Math.min(d.from.length - 1, Math.floor(x * d.from.length)), b = variant(d.from[size]); if (!b) return false;
    const rate = (d.rate ?? 1) * eigen * between(0.965, 1.035), first = sound(b, { gain: gain * dB(d.trim ?? 0), rate, group: d.group, at, send: d.send, part: d.part, low: d.low }); last.set(name, t);
    if (d.duck && musicOn) duckMusic(t);
    if (d.reopen && Math.random() < 0.7) { const o = variant('blade_open'); if (o) sound(o, { t: t + b.duration / rate - 0.17 + between(0.05, 0.11), gain: dB(between(-3, 0) + 5 * (x - 0.8)), rate: between(0.95, 1.05), group: d.group, join: first }); }
    return true;
  }

  function duckMusic(t) { const g = bus.duck.gain; g.cancelScheduledValues(t); g.setTargetAtTime(0.66, t, 0.05); g.setTargetAtTime(1, t + 0.9, 0.7); }

  // ---- continuous sounds

  /** Switches a continuous sound on or off, or moves and changes it while it runs. */
  function loop(name, on, { position = null, intensity = 1, near = null } = {}) {
    const d = known(LOOPS, name); if (!d || dead) return false;
    let l = running.get(name);
    if (!on) { if (l) { running.delete(name); if (l.live) release(l); } return true; }
    if (!l && d.follow && d.strokes && !d.layers.length) l = resume(name);
    if (!l) { l = { name, d, seen: 0, x: 1, near: d.near ?? 0, at: d.at ? [...d.at] : null, live: null, stale: true, applied: -1 }; running.set(name, l); }
    const x = clamp01(intensity); let n = l.near; l.seen = now();
    if (position) {
      const X = Array.isArray(position) ? position[0] : position.x, Y = Array.isArray(position) ? position[1] : position.y, Z = Array.isArray(position) ? position[2] : position.z;
      if (!l.at) { l.at = [X, Y, Z]; l.moved = true; }
      else if (Math.abs(X - l.at[0]) + Math.abs(Y - l.at[1]) + Math.abs(Z - l.at[2]) > 0.002) { l.at[0] = X; l.at[1] = Y; l.at[2] = Z; l.moved = true; }
      if (d.reach) { const q = Math.sqrt((X - HEAD[0]) ** 2 + (Y - HEAD[1]) ** 2 + (Z - HEAD[2]) ** 2); n = clamp01((d.reach[1] - q) / (d.reach[1] - d.reach[0])); }
    }
    if (near !== null) n = clamp01(near);
    if (Math.abs(x - l.x) > 0.008 || Math.abs(n - l.near) > 0.008) { l.x = x; l.near = n; l.stale = true; }
    if (started) { if (!l.live) ignite(l); else if (l.stale || l.moved) adjust(l); if (d.follow && d.strokes && l.live) strokes(l, now(), 0.04); }
    return true;
  }

  function ignite(l) {
    if (!offline && ctx.state !== 'running') return;
    const d = l.d; if (d.layers.some(([n]) => !(store.sounds.get(n)?.length >= COPIES[n])) || (d.strokes && !store.sounds.has(d.strokes.from))) { for (const n of [...d.layers.map(([n]) => n), d.strokes?.from]) if (OF[n]) store.need(OF[n]); return; } // not made yet; tick() tries again
    const t = now(), out = ctx.createGain(), nodes = [out], live = (l.live = { out, layers: [], nodes, panner: null, tone: null, next: t + 0.02, last: t, wait: d.strokes?.perSecond ? (d.strokes.quiet ? between(0, 1.6) : 0) : between(0.3, 1), free: t + (d.strokes?.after ?? 0), hand: null });
    // Coming straight from the other speed or from air into hair: hand over instead of starting from rest
    const was = d.sibling && (dying.get(d.sibling) || null), quick = !!(was && t - was.at < 0.5) || (d.sibling && running.get(d.sibling)?.live);
    if (was && t - was.at < 0.5) { was.live.out.gain.cancelScheduledValues(t); was.live.out.gain.setTargetAtTime(0, t, d.spin ? 0.09 : 0.02); }
    out.gain.setValueAtTime(0, t); out.gain.setTargetAtTime(1, t, quick ? Math.min(0.09, d.attack) : d.attack);
    let end = out;
    if (d.tone) { live.tone = ctx.createBiquadFilter(); live.tone.type = 'lowpass'; live.tone.Q.value = 0.5; live.tone.frequency.value = d.tone(l.x); out.connect(live.tone); end = live.tone; nodes.push(end); }
    if (d.send !== null) { const w = ctx.createGain(); w.gain.value = dB(d.send); end.connect(w); w.connect(bus.wet[d.group]); nodes.push(w); }
    if (!d.flat) { live.panner = space(l.at ?? front(), d.group); end.connect(live.panner.input); end = live.panner.output; nodes.push(...live.panner.nodes); l.moved = false; }
    end.connect(bus.dry[d.group]);
    d.layers.forEach(([name, vol, speed], k) => {
      const g = ctx.createGain(); g.gain.value = 0; g.connect(out); nodes.push(g);
      // Copies of different length, started anywhere: together they never come round audibly
      const list = store.sounds.get(name), sources = list.map((b) => {
        const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.connect(g); s.start(t, Math.random() * b.duration);
        const r = speed ? speed(l.near, l.x) : 1; if (d.spin && k === 0) { s.playbackRate.setValueAtTime(quick ? 0.8 : 0.32, t); s.playbackRate.setTargetAtTime(r, t, quick ? 0.12 : 0.24); } else s.playbackRate.value = r;
        nodes.push(s); return s;
      });
      live.layers.push({ g, vol, speed, sources, share: 1 / Math.sqrt(list.length) }); voices += list.length;
    });
    if (d.follow && d.strokes) { live.hand = ctx.createGain(); live.hand.connect(out); nodes.push(live.hand); }
    if (d.house) openHouse(t);
    adjust(l, true);
  }

  function adjust(l, first = false) {
    const t = now(); if (!first && t - l.applied < (l.d.follow ? 0.012 : 0.045)) return; // tick() applies what is left over
    const { live, d } = l, x = l.x, ease = d.follow ? 0.018 : 0.045; l.applied = t;
    if (l.moved && live.panner) { live.panner.move(l.at ?? front(), 0.03); l.moved = false; }
    if (!l.stale && !first) return;
    l.stale = false;
    for (const y of live.layers) { // the root keeps a gentle hand audible
      const v = y.share * (d.follow ? Math.pow(x, 0.65) : x) * y.vol(x, l.near); if (first) y.g.gain.setValueAtTime(v, t); else y.g.gain.setTargetAtTime(v, t, ease);
      if (y.speed && !(first && d.spin)) for (const s of y.sources) s.playbackRate.setTargetAtTime(y.speed(l.near, x), t, 0.12);
    }
    if (live.tone && !first) live.tone.frequency.setTargetAtTime(d.tone(x), t, ease);
    if (live.hand && !first) live.hand.gain.setTargetAtTime(x > 0.02 ? 1 : 0, t, 0.015);
  }

  /** The game may let a hand-following loop go and take it up again within one movement: then it goes on where it was, and no second stroke starts on top of the first. */
  function resume(name) {
    const was = dying.get(name), t = now(); if (!was?.l || was.live !== was.l.live || t - was.at > 0.4) return null;
    dying.delete(name); was.live.ends++; was.live.out.gain.cancelScheduledValues(t); was.live.out.gain.setTargetAtTime(1, t, 0.012); running.set(name, was.l); return was.l;
  }
  function release(l) {
    const { live, d } = l, t = now(), tail = d.release * 6 + 0.05; dying.set(l.name, { live, at: t, l }); const turn = (live.ends = (live.ends ?? 0) + 1);
    live.out.gain.cancelScheduledValues(t); live.out.gain.setTargetAtTime(0, t, d.release);
    if (live.coming?.t > t) { live.coming.src.stop(t); if (live.before) [live.last, live.free] = live.before; live.coming = null; } // planned, but the hand let go first
    if (d.spin) for (const s of live.layers[0].sources) { s.playbackRate.cancelScheduledValues(t); s.playbackRate.setTargetAtTime(0.3, t, 0.42); }
    let left = live.layers.reduce((n, y) => n + y.sources.length, 0); const none = !left, done = () => { if (live.ends !== turn) return; for (const n of live.nodes) n.disconnect(); if (dying.get(l.name)?.live === live) dying.delete(l.name); };
    for (const y of live.layers) for (const s of y.sources) { s.onended = () => { voices--; if (--left === 0) done(); }; s.stop(t + tail); }
    if (none && !offline) setTimeout(done, tail * 1000 + 700);
    if (d.house) house = null;
  }

  // ---- the house around the salon

  function openHouse(t) { house = { next: {}, tick: t + 1.5, odd: false }; let first = 4; for (const k in HOUSE) { house.next[k] = t + first + between(0, HOUSE[k].every[0]); first += 7; } }

  function runHouse(t, horizon) {
    while (house.tick < t + horizon) { // the wall clock in the next room
      const list = store.sounds.get('clock'), b = list && list[(house.odd ? 1 : 0) + 2 * Math.floor(Math.random() * 3)];
      if (b && house.tick >= t) sound(b, { t: house.tick, gain: musicOn ? 0.3 : 0.6, group: 'room', at: [2.6, 1.9, -1.4], send: -3 }); house.odd = !house.odd; house.tick += 0.86;
    }
    for (const k in HOUSE) if (house.next[k] < t + horizon) {
      const h = HOUSE[k], b = variant(k), at = h.place(), when = Math.max(t, house.next[k]);
      if (b) { const v = sound(b, { t: when, gain: dB(h.gain + between(-3, 1)), rate: between(0.95, 1.06), group: 'room', at, send: h.send }); if (h.pass && v.node.positionX) { const s = Math.random() < 0.5 ? -1 : 1; v.node.positionX.setValueAtTime(-7 * s, when); v.node.positionX.linearRampToValueAtTime(7 * s, when + b.duration); } }
      house.next[k] = when + between(...h.every);
    }
  }

  // ---- music

  const PARTS = { keys: { gain: 0.86, pan: -0.14 }, lead: { gain: 1.05, pan: 0.16 }, bass: { gain: 0.92, pan: 0 }, stir: { gain: 0.72, pan: 0.22, from: 'brush_stir' }, tap: { gain: 0.95, pan: 0.18, from: 'brush_tap' }, hat: { gain: 0.7, pan: -0.24, from: 'hat_foot' }, kick: { gain: 0.95, pan: 0, from: 'kick_soft' } };
  const closest = (list, m) => { let k = 0; for (let i = 1; i < list.length; i++) if (Math.abs(list[i] - m) < Math.abs(list[k] - m)) k = i; return k; };

  function note(n, t) {
    const p = PARTS[n.inst]; let b, rate = 1, g = p.gain * Math.pow(n.vel, 1.35) * 1.5;
    if (n.inst === 'keys' || n.inst === 'lead') { const k = closest(EPIANO_NOTES, n.midi), hard = n.vel > 0.56; b = store.sounds.get(hard ? 'epiano_hard' : 'epiano_soft')?.[k]; rate = Math.pow(2, (n.midi - EPIANO_NOTES[k]) / 12); if (!hard) g *= 1.25; }
    else if (n.inst === 'bass') { const k = closest(BASS_NOTES, n.midi); b = store.sounds.get('bass')?.[k * 2 + (Math.random() < 0.5 ? 0 : 1)]; rate = Math.pow(2, (n.midi - BASS_NOTES[k]) / 12); }
    else { b = variant(p.from); rate = between(0.97, 1.03); }
    if (!b) return;
    const s = ctx.createBufferSource(), v = ctx.createGain(), pan = ctx.createStereoPanner(); s.buffer = b; s.playbackRate.value = rate; v.gain.value = g; pan.pan.value = p.pan;
    s.connect(v); v.connect(pan); pan.connect(n.inst === 'keys' || n.inst === 'lead' ? bus.trem : bus.warm);
    const life = b.duration / rate; if (n.dur && n.dur < life - 0.05 && (n.inst === 'keys' || n.inst === 'lead' || n.inst === 'bass')) { const damp = n.inst === 'bass' ? 0.05 : 0.09; v.gain.setTargetAtTime(0, t + n.dur, damp); s.start(t); s.stop(t + n.dur + damp * 8); } else s.start(t);
    voices++; s.onended = () => { voices--; s.disconnect(); v.disconnect(); pan.disconnect(); };
  }

  function runMusic(t, horizon) {
    if (!store.sounds.get('kick_soft')) return; // band not rendered yet
    if (!tune) { tune = compose(); nextBar = t + 0.25; waiting = []; }
    if (nextBar < t - 0.5) nextBar = t + 0.1;
    while (nextBar < t + horizon + 0.5) { const bar = tune.next().value; for (const n of bar.notes) waiting.push({ ...n, t: nextBar + n.t }); nextBar += bar.seconds; waiting.sort((a, b) => a.t - b.t); }
    // Only what is about to sound becomes audio nodes, so the work is spread evenly
    while (waiting.length && waiting[0].t < t + horizon) { const n = waiting.shift(); if (n.t > t - 0.05) note(n, Math.max(t, n.t)); }
  }

  /** Switches the house trio on or off. */
  function music(on) {
    on = !!on; if (on === musicOn) return; musicOn = on;
    if (started && bus) { const g = bus.warm; if (!on) { waiting = []; tune = null; g.gain.cancelScheduledValues(now()); bus.duck.gain.cancelScheduledValues(now()); bus.duck.gain.setTargetAtTime(0, now(), 0.35); } else { bus.duck.gain.cancelScheduledValues(now()); bus.duck.gain.setTargetAtTime(1, now(), 0.15); tick(); } }
  }

  // ---- regular work, about eight times a second

  function tick() {
    const t = now(), horizon = 0.32;
    for (const l of running.values()) {
      if (!l.live) { ignite(l); if (!l.live) continue; }
      if (l.stale || l.moved) adjust(l);
      if (l.d.strokes) strokes(l, t, l.d.follow ? 0.16 : horizon);
      if (l.d.duck && musicOn) duckMusic(t);
    }
    if (house) runHouse(t, horizon);
    if (musicOn) runMusic(t, horizon);
  }

  /** Plans the separate movements of a loop up to `horizon` seconds ahead. */
  function strokes(l, t, horizon) {
    const s = l.d.strokes, v = l.live, x = l.x;
    if (s.perSecond) { // one at a time: the next waits for its turn, and always for the end of the one before
      if (x <= 0.02 || (s.still && t - l.seen > s.still)) return;
      for (let k = 0; k < 4; k++) {
        const next = Math.max(t, v.free, v.last + v.wait / (s.perSecond * (s.slow ? s.slow + (1 - s.slow) * x : x))); if (next >= t + horizon) return;
        const long = stroke(l, s, next, dB((s.range ?? 6) * (x - 1) + (s.gain ?? 0))); if (!long) return; v.before = [v.last, v.free]; v.last = next; v.free = next + long + 0.012; v.wait = s.even ? between(1 - s.even, 1 + s.even) : between(0.7, 1.3);
      }
      return;
    }
    if (l.d.follow) { // the wait is recomputed from the hand as it is now, so speeding up is heard at once
      if (x <= 0.02) { v.last = Math.max(v.last, t - 0.2 * s.every[0]); return; }
      for (let k = 0; k < 6; k++) { const next = Math.max(t, v.last + v.wait * s.every[0] * Math.pow(s.every[1] / s.every[0], x)); if (next >= t + horizon) break; stroke(l, s, next, dB(9 * (x - 1))); v.last = next; v.wait = between(0.65, 1.4); }
      return;
    }
    if (v.next < t - 0.2) v.next = t;
    while (v.next < t + horizon) { stroke(l, s, v.next, x); v.next += between(s.every[0], s.every[1]) * (1.25 - 0.3 * x); }
  }
  /** Starts a sound, whole or only `part` of it: [from, how long, fade in, fade out] in seconds. Returns how long it lasts. */
  function shape(src, g, b, t, rate, level, part) {
    if (!part) { src.start(t); return b.duration / rate; }
    const [from, most, rise, fall] = part, long = Math.min(most, (b.duration - from) / rate - 0.002), p = g.gain;
    p.setValueAtTime(0, t); p.linearRampToValueAtTime(level, t + rise); p.setValueAtTime(level, t + long - fall); p.linearRampToValueAtTime(0, t + long); src.start(t, from, long * rate + 0.005);
    return long;
  }
  /** Returns how long it lasts, 0 when there was nothing to play. */
  function stroke(l, s, t, level) {
    const b = l.x > 0.02 && variant(s.from); if (!b) return 0;
    const src = ctx.createBufferSource(), g = ctx.createGain(), rate = s.perSecond ? (s.rate ?? 1) * between(0.965, 1.035) : between(0.93, 1.07), soft = s.spread ? between(-s.spread, 0) : between(-2.5, 0.5); src.buffer = b; src.playbackRate.value = rate; g.gain.value = level * dB(soft);
    const long = shape(src, g, b, t, rate, g.gain.value, s.part);
    src.connect(g); g.connect(l.live.hand || l.live.out); voices++; src.onended = () => { voices--; src.disconnect(); g.disconnect(); };
    l.live.coming = { src, t };
    if (heard && !s.quiet && s.told !== false) heard(l.name, Math.max(0, t - now()) + (s.peak ?? 0));
    return long;
  }

  // ---- place and volume

  /** Hears from where the camera is. Cheap enough to call every frame; accepts any three.js camera. */
  function setListener(camera) {
    if (!started) return; const e = camera.matrixWorld.elements, w = listenerWas;
    const fx = -e[8], fy = -e[9], fz = -e[10];
    if (Math.abs(e[12] - w[0]) + Math.abs(e[13] - w[1]) + Math.abs(e[14] - w[2]) + Math.abs(fx - w[3]) + Math.abs(fy - w[4]) + Math.abs(fz - w[5]) + Math.abs(e[4] - w[6]) + Math.abs(e[5] - w[7]) + Math.abs(e[6] - w[8]) < 1e-3) return;
    w[0] = e[12]; w[1] = e[13]; w[2] = e[14]; w[3] = fx; w[4] = fy; w[5] = fz; w[6] = e[4]; w[7] = e[5]; w[8] = e[6];
    placeListener(ctx.listener, w[0], w[1], w[2], fx, fy, fz, w[6], w[7], w[8]);
    for (const l of running.values()) if (l.live?.panner && !l.live.panner.node) l.moved = true; // tick() lets the running tools follow
  }

  /** value 0..1 as on a slider; 1 is the balance the salon was mixed at. */
  function setVolume(group, value) {
    if (!(group in volume)) return; volume[group] = clamp01(value); if (!bus) return; const v = volume[group] ** 2, t = now();
    if (group === 'master') { bus.master.gain.setTargetAtTime(v, t, 0.03); return; }
    bus.dry[group].gain.setTargetAtTime(v, t, 0.03); bus.wet[group].gain.setTargetAtTime(v, t, 0.03);
  }

  return {
    start, play, loop, setListener, setVolume, music,
    /** fn(name, seconds) is told of every small release inside a loop (a peel letting go, a file stroke), `seconds` before it sounds: for ticks on the trackpad. */
    onStroke(fn) { heard = fn; },
    /** Resolves when the sounds that are always there have been made (a few seconds after createAudio). */
    ready: store.ready,
    /** The treatment opens: makes its sounds (resolves when they are there) and lets those of another treatment go. Without a name: all of them, for tests. */
    prepare(id) {
      const mine = setsOf(id); for (const set of SETS) { if (leaving.has(set)) { clearTimeout(leaving.get(set)); leaving.delete(set); } if (!mine.includes(set)) store.drop(set); }
      return Promise.all(mine.map((s) => store.need(s))).then(() => {});
    },
    /** The treatment closes: its sounds go after a while, unless it opens again. */
    release(id) { if (id) for (const set of setsOf(id)) if (!leaving.has(set)) leaving.set(set, setTimeout(() => { leaving.delete(set); store.drop(set); }, KEEP * 1000)); },
    stats: () => ({ mb: Math.round(store.mb * 10) / 10, state: ctx ? ctx.state : 'not started', rendered: store.count / store.total, voices, loops: [...running.keys()], music: musicOn }),
    dispose() { dead = true; clearInterval(timer); for (const t of leaving.values()) clearTimeout(t); document.removeEventListener('visibilitychange', onVisibility); for (const e of ['pointerdown', 'keydown', 'touchend']) removeEventListener(e, wake, { capture: true }); if (ctx && !offline) ctx.close(); },
    /** For the sound check only: moves the clock of an offline rendering. */
    _advance(t) { fake = t; tick(); },
  };
}

// The compressor adds make-up gain by itself; this takes it off again (measured in test/audio).
const LIMITER_TRIM = dB(-3.78);

/** Straight up to 0.7, then a rounded shoulder that ends at 0.96. The input is halved, so +6 dB still fits. */
function ceiling() {
  const n = 4097, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = ((i / (n - 1)) * 2 - 1) * 2, a = Math.abs(x); c[i] = Math.sign(x) * (a <= 0.7 ? a : 0.7 + 0.26 * Math.tanh((a - 0.7) / 0.26)); }
  return c;
}

function place(p, at) { if (p.positionX) { p.positionX.value = at[0]; p.positionY.value = at[1]; p.positionZ.value = at[2]; } else p.setPosition(at[0], at[1], at[2]); }
function placeListener(L, x, y, z, fx, fy, fz, ux, uy, uz) {
  if (L.positionX) { L.positionX.value = x; L.positionY.value = y; L.positionZ.value = z; L.forwardX.value = fx; L.forwardY.value = fy; L.forwardZ.value = fz; L.upX.value = ux; L.upY.value = uy; L.upZ.value = uz; }
  else { L.setPosition(x, y, z); L.setOrientation(fx, fy, fz, ux, uy, uz); }
}

export const SOUND_NAMES = { once: Object.keys(ONCE), loops: Object.keys(LOOPS), groups: ['tools', 'client', 'room', 'music', 'ui'], silent: [...Object.keys(ONCE).filter((k) => !ONCE[k] && !LOOPS[k]), ...Object.keys(LOOPS).filter((k) => !LOOPS[k])] };
