import * as THREE from 'three';
import { Spring, clamp, smooth, minJerk, lerp, damp, rand, around, gauss, fbm1, noise1 } from './util.js';

/*
 * Behaviour of the client. Everything is layered: mood (seconds), reactions (tenths of seconds to seconds),
 * speech, gaze and blinks (milliseconds), breath and posture (all the time). Waiting times are drawn from
 * skewed distributions and every reaction is drawn again with other strengths, so nothing repeats visibly.
 * Angles in radians; yaw + = her left, pitch + = up, roll + = towards her right shoulder.
 */
const D = Math.PI / 180, both = (n, l, r = l) => ({ [n + 'Left']: l, [n + 'Right']: r });
const mix = (...o) => Object.assign({}, ...o);

const MOODS = {
  neutral: { f: mix(both('mouthSmile', 0.06), both('eyeSquint', 0.03)), blink: 3.7, breath: 13.5, depth: 1, pitch: 0, away: 11, fix: 1.1 },
  happy: { f: mix(both('mouthSmile', 0.66), both('cheekSquint', 0.56), both('eyeSquint', 0.28), both('mouthDimple', 0.16), both('mouthUpperUp', 0.10), both('browOuterUp', 0.07), { browInnerUp: 0.05 }), blink: 3.2, breath: 14.5, depth: 1.05, pitch: 1.5, away: 10, fix: 0.9 },
  delighted: { f: mix(both('mouthSmile', 0.80), both('cheekSquint', 0.72), both('eyeSquint', 0.40), both('mouthUpperUp', 0.24), both('mouthLowerDown', 0.10), both('mouthDimple', 0.14), both('browOuterUp', 0.20), { browInnerUp: 0.24, jawOpen: 0.09 }), blink: 2.7, breath: 17, depth: 1.25, pitch: 3, away: 14, fix: 0.65 },
  nervous: { f: mix(both('mouthPress', 0.26), both('mouthStretch', 0.12), both('eyeWide', 0.12), both('browDown', 0.06), both('cheekSquint', 0.04), { browInnerUp: 0.40, mouthRollLower: 0.12 }), blink: 1.9, breath: 19, depth: 0.85, pitch: -2, away: 4.5, fix: 0.5 },
  sad: { f: mix(both('mouthFrown', 0.42), both('browDown', 0.10), both('eyeSquint', 0.10), both('eyeBlink', 0.10), { browInnerUp: 0.62, mouthShrugLower: 0.24, mouthRollLower: 0.06 }), blink: 3.4, breath: 12, depth: 1.2, pitch: -6, away: 5, fix: 1.6 },
  relaxed: { f: mix(both('mouthSmile', 0.16), both('cheekSquint', 0.10), both('eyeBlink', 0.24), { jawOpen: 0.015 }), blink: 5.2, breath: 10.5, depth: 1.3, pitch: -1, away: 9, fix: 2.2 },
  surprised: { f: mix(both('browOuterUp', 0.60), both('eyeWide', 0.55), both('mouthLowerDown', 0.05), { browInnerUp: 0.62, jawOpen: 0.20, mouthFunnel: 0.08 }), blink: 4.2, breath: 16, depth: 0.8, pitch: 2, away: 30, fix: 0.8 }
};

/* Reactions: face = channel weights, a/h/r = attack, hold, release (s), head = [pitch, yaw, roll] in degrees, lids = extra lid closure. */
export const WINCE = [['browDown', 0.74], ['eyeSquint', 0.70], ['cheekSquint', 0.16], ['noseSneer', 0.44], ['mouthPress', 0.40], ['mouthStretch', 0.20], ['mouthFrown', 0.26], ['mouthSmile', -0.30]];
const REACT = {
  cutSmall: [
    { f: mix(both('browOuterUp', 0.12), { browInnerUp: 0.10 }), a: 0.14, h: 0.25, r: 0.7, look: 'tool', lookT: 0.55 },
    { f: mix(both('mouthPress', 0.16), both('cheekSquint', 0.10)), a: 0.18, h: 0.3, r: 0.8, blink: 1 },
    { f: mix(both('eyeSquint', 0.18), { mouthRollLower: 0.10 }), a: 0.10, h: 0.18, r: 0.6, look: 'mirror', lookT: 1.0, blink: 0.5 }],
  cutLarge: [
    { f: mix(both('eyeWide', 0.62), both('browOuterUp', 0.50), both('mouthStretch', 0.18), { browInnerUp: 0.62, jawOpen: 0.13 }), a: 0.10, h: 0.75, r: 1.3, head: [2.5, 0, 0], look: 'mirror', lookT: 2.4, gasp: 1, then: { f: mix(both('mouthPress', 0.35), { mouthRollLower: 0.25, browInnerUp: 0.3 }), a: 0.35, h: 0.7, r: 1.2 } },
    { f: mix(both('eyeWide', 0.50), both('browOuterUp', 0.36), { browInnerUp: 0.70, mouthFunnel: 0.16, jawOpen: 0.08 }), a: 0.12, h: 0.9, r: 1.1, head: [-1.5, 2, 1], look: 'mirror', lookT: 2.0, gasp: 0.8, blink: 0.4 }],
  tangle: [
    { f: mix(both('eyeSquint', 0.62), both('browDown', 0.62), both('cheekSquint', 0.52), both('mouthStretch', 0.40), both('mouthUpperUp', 0.14), both('noseSneer', 0.34)), a: 0.07, h: 0.22, r: 0.75, lids: 0.45, pull: 5, breath: 1 },
    { f: mix(both('eyeSquint', 0.5), both('browDown', 0.45), both('mouthPress', 0.35), both('noseSneer', 0.20), both('cheekSquint', 0.4)), a: 0.08, h: 0.30, r: 0.9, lids: 0.62, pull: 4 }],
  // something hurts for a moment while she lies still: a sharp grimace, and it ebbs away
  // (brows down and together, eyes shut tight, nose drawn up, corners of the mouth wide and down; less than no smile: what is left of her relaxed face would turn it into one)
  pijn: [
    { f: mix(both('eyeSquint', 0.85), both('browDown', 0.92), both('cheekSquint', 0.46), both('mouthStretch', 0.52), both('mouthFrown', 0.34), both('mouthUpperUp', 0.16), both('mouthLowerDown', 0.14), both('noseSneer', 0.62), both('mouthSmile', -0.40), { browInnerUp: 0.22, jawOpen: 0.05 }), a: 0.07, h: 0.62, r: 1.0, lids: 0.9, head: [-1.0, 0, 1.0], gasp: 0.5 },
    { f: mix(both('eyeSquint', 0.80), both('browDown', 0.95), both('mouthPress', 0.62), both('mouthFrown', 0.46), both('noseSneer', 0.60), both('cheekSquint', 0.34), both('mouthSmile', -0.40), { mouthRollLower: 0.34, mouthShrugLower: 0.30 }), a: 0.08, h: 0.70, r: 1.1, lids: 0.95, head: [-0.6, 0, -1.0] }],
  pijnErg: [
    { f: mix(both('eyeSquint', 1), both('browDown', 1), both('cheekSquint', 0.62), both('mouthStretch', 0.85), both('mouthFrown', 0.42), both('mouthUpperUp', 0.30), both('mouthLowerDown', 0.42), both('noseSneer', 0.90), both('mouthSmile', -0.45), { browInnerUp: 0.42, jawOpen: 0.13 }), a: 0.05, h: 0.95, r: 1.4, lids: 1, head: [-1.8, 0, 1.6], gasp: 1, shrug: 0.4, then: { f: mix(both('mouthPress', 0.42), both('eyeSquint', 0.4), both('browDown', 0.4), both('mouthFrown', 0.22), both('mouthSmile', -0.30), { browInnerUp: 0.45, mouthRollLower: 0.2 }), a: 0.4, h: 0.6, r: 1.2, lids: 0.5, sigh: 0.7 } },
    { f: mix(both('eyeSquint', 1), both('browDown', 1), both('cheekSquint', 0.50), both('mouthPress', 0.82), both('mouthStretch', 0.30), both('mouthFrown', 0.60), both('noseSneer', 0.92), both('mouthSmile', -0.45), { mouthRollLower: 0.42, mouthShrugLower: 0.42 }), a: 0.06, h: 1.05, r: 1.3, lids: 1, head: [-1.4, 0, -1.6], shrug: 0.5, then: { f: mix(both('browDown', 0.25), both('mouthSmile', -0.25), { browInnerUp: 0.45, jawOpen: 0.08, mouthFunnel: 0.14 }), a: 0.35, h: 0.7, r: 1.1, lids: 0.45, sigh: 1 } }],
  water: [
    { f: mix(both('mouthSmile', 0.12), both('cheekSquint', 0.14), { browInnerUp: 0.12, jawOpen: 0.02 }), a: 0.35, h: 2.8, r: 1.4, lids: 0.98, head: [4, 0, 1], sigh: 1 },
    { f: mix(both('eyeSquint', 0.3), both('browOuterUp', 0.22), both('mouthStretch', 0.10), { browInnerUp: 0.25 }), a: 0.12, h: 0.35, r: 0.8, lids: 0.6, head: [2, 0, -1], shrug: 0.5, then: { f: both('mouthSmile', 0.18), a: 0.5, h: 2, r: 1.2, lids: 0.95, sigh: 0.8 } }],
  warmAir: [
    { f: mix(both('eyeSquint', 0.38), both('cheekSquint', 0.24), both('mouthSmile', 0.20)), a: 0.28, h: 1.7, r: 1.0, lids: 0.42, head: [1.5, 0, 2] },
    { f: mix(both('eyeSquint', 0.22), both('mouthSmile', 0.12), both('browOuterUp', 0.1)), a: 0.3, h: 2.2, r: 1.2, lids: 0.80, head: [3, 0, -2] }],
  tickle: [
    { f: mix(both('mouthSmile', 0.72), both('cheekSquint', 0.74), both('eyeSquint', 0.56), both('mouthUpperUp', 0.22), both('noseSneer', 0.16), { jawOpen: 0.12 }), a: 0.11, h: 0.65, r: 1.2, lids: 0.25, head: [-3, 0, 7], shrug: 1, giggle: 1 },
    { f: mix(both('mouthSmile', 0.60), both('cheekSquint', 0.60), both('eyeSquint', 0.45), both('mouthPress', 0.22), both('browOuterUp', 0.15)), a: 0.13, h: 0.5, r: 1.1, lids: 0.35, head: [-4, 0, -6], shrug: 0.8, giggle: 0.6 }],
  reveal: [
    { f: mix(both('eyeWide', 0.50), both('browOuterUp', 0.52), { browInnerUp: 0.52, jawOpen: 0.20, mouthFunnel: 0.05 }), a: 0.16, h: 0.65, r: 0.8, look: 'mirror', lookT: 7, gasp: 1, admire: 1, then: { f: mix(both('mouthSmile', 0.86), both('cheekSquint', 0.82), both('eyeSquint', 0.42), both('mouthUpperUp', 0.30), both('mouthLowerDown', 0.12), both('browOuterUp', 0.14), { browInnerUp: 0.16, jawOpen: 0.08 }), a: 0.55, h: 4.2, r: 2.2 } }]
};

const VISEMES = [
  mix(both('mouthLowerDown', 0.16), { jawOpen: 0.34 }), mix(both('mouthStretch', 0.22), both('mouthLowerDown', 0.16), both('mouthUpperUp', 0.10), { jawOpen: 0.13 }), { jawOpen: 0.24, mouthFunnel: 0.38 }, { jawOpen: 0.08, mouthPucker: 0.50, mouthFunnel: 0.14 },
  mix(both('mouthPress', 0.30), { jawOpen: 0.0, mouthRollLower: 0.18, mouthRollUpper: 0.14 }), mix(both('mouthUpperUp', 0.18), { jawOpen: 0.05, mouthRollLower: 0.24 }), mix(both('mouthLowerDown', 0.12), both('mouthUpperUp', 0.06), { jawOpen: 0.19 })
];
const SPEED = n => /^jaw|Funnel|Pucker|Press|Roll|LowerDown|UpperUp|mouthClose/.test(n) ? 0.13 : /^brow/.test(n) ? 0.26 : /^eyeWide/.test(n) ? 0.20 : /Squint/.test(n) ? 0.42 : /Smile|Dimple|Frown/.test(n) ? 0.38 : 0.28;

export class Living {
  /** io: { names:Set, morph(name, v), pose({chest, neck, head, lift, shift, ahead}), gaze(side, yaw, pitch), headPose(): {pos, inv}, camera, tool(): Vector3|null, busy(): bool, mirror(v, out), pupil(v) } */
  constructor(io) {
    this.io = io; this.t = rand(100); this.mood = 'neutral'; this.moodK = 1; this.target = 'mirror'; this.acts = []; this.ch = new Map(); this.asym = rand(-0.09, 0.09); this.w = {};
    for (const m in MOODS) this.w[m] = m === 'neutral' ? 1 : 0;
    this.blinkAt = 1.5; this.blink = null; this.fixAt = 0; this.awayAt = around(8); this.away = null; this.fixPoint = new THREE.Vector3(0, 1.25, 2.5); this.sac = { y: 0, p: 0, t: 1, T: 0.03 }; this.eye = { y: 0, p: 0 };
    this.hy = new Spring(0, 0.62); this.hp = new Spring(0, 0.62); this.hr = new Spring(0, 0.8); this.hGoal = { y: 0, p: 0 }; this.hWait = 0;
    this.breathPhase = rand(1); this.breathAmp = 1; this.breathRate = 13.5; this.sighAt = around(45); this.sigh = 0; this.depth = 1; this.shiftAt = around(12); this.sh = { p: new Spring(0, 1.5), y: new Spring(0, 1.7), r: new Spring(0, 1.6), x: new Spring(0, 1.5) }; this.shG = { p: 0, y: 0, r: 0, x: 0, hp: 0, hr: 0 }; this.poise = { p: new Spring(0, 1.1), r: new Spring(0, 1.2) };
    this.react3 = { p: new Spring(0, 0.30, 0.85), y: new Spring(0, 0.30, 0.85), r: new Spring(0, 0.34, 0.8), s: new Spring(0, 0.30) }; this.lid = new Spring(0, 0.22); this.talkLeft = 0; this.syl = null; this.sylAt = 0; this.phrase = 0; this.nod = new Spring(0, 0.28); this.nodG = 0; this.steady = 1; this.pup = new Spring(0.36, 0.7); this.breathOut = 0;
  }
  setMood(name, k = 1) { if (!MOODS[name]) { console.warn('look: unknown mood ' + name); return; } this.mood = name; this.moodK = clamp(k, 0, 1.4); this.asym = clamp(gauss() * 0.07, -0.14, 0.14); }
  lookAt(v) { this.target = v?.isVector3 ? v.clone() : v || 'mirror'; this.fixAt = 0; this.away = null; this.awayAt = Math.max(this.awayAt || 0, 0.6); }
  /** How somebody carries himself (clients/<id>.js, aard): op = head up (+) or bowed (-) in degrees, scheef = tilted to his right shoulder in degrees, lach = how easily he smiles (1 = as everybody). */
  aard = {};
  /** A tool is in the hand of the player: from then on her head stays where it is. */
  hold(on) { this.hands = !!on; }
  talk(s) { this.talkLeft = Math.max(this.talkLeft, s); this.sylAt = 0; this.phrase = Math.round(rand(5, 11)); }
  /** Held for as long as something presses: 0..1, side -1 (her right) to 1 (her left). 0 lets go. */
  wince(k, side = 0, soft = null) { this.press.k = clamp(k); if (k > 0) { this.press.side = clamp(side, -1, 1); this.press.soft = soft; } }
  press = { k: 0, now: 0, side: 0 };
  /** soft: { channel: 0..1 }, how much of each expression may show, so that skin under a hand stays in place; dicht: her mouth stays shut. */
  react(name, k = 1, soft = null) {
    const set = REACT[name]; if (!set) { console.warn('look: unknown reaction ' + name); return; }
    k = clamp(k, 0, 1.5); let i = Math.floor(Math.random() * set.length); if (set.length > 1 && i === this['last_' + name]) i = (i + 1) % set.length; if (soft?.dicht && name.startsWith('pijn')) i = 1; this['last_' + name] = i;
    for (const a of this.acts) a.cut = true;   // one thing at a time: a new event takes over from the last one, faces do not add up
    this.start(set[i], k, name, soft); if (name === 'reveal') this.rapt = 12;
  }
  start(d, k, name, soft = null) {
    const v = () => rand(0.82, 1.18), f = {}; const lr = gauss() * 0.08;
    for (const n in d.f) f[n] = d.f[n] * (soft?.[n] ?? 1) * k * v() * (n.endsWith('Left') ? 1 + lr : n.endsWith('Right') ? 1 - lr : 1);
    // the same reaction again fades: people get used to things
    for (const a of this.acts) if (a.name === name && a.t > 0.1) a.cut = true;
    const act = { name, d, f, k, t: 0, a: d.a * v(), h: d.h * v() * lerp(0.7, 1.15, clamp(k)), r: d.r * v(), dir: Math.random() < 0.5 ? -1 : 1, hs: v() };
    if (d.pull) { const t = this.io.tool(), h = this.io.headPose(); const l = t ? t.clone().applyMatrix4(h.inv) : new THREE.Vector3(rand(-1, 1), 0.3, -1); l.y -= 1.25; l.normalize(); act.pull = [-l.z * d.pull * 0.7 + 1, l.x * d.pull * 0.8, -l.x * d.pull * 0.6]; }
    this.acts.push(act);
    if (d.blink && Math.random() < d.blink) this.doBlink(); if (d.look) { this.away = { to: d.look, left: d.lookT * v() }; this.fixAt = 0; } if (d.gasp) this.gasp = d.gasp * k; if (d.sigh) this.sigh = Math.max(this.sigh, d.sigh * k);
    if (this.acts.length > 8) this.acts.shift();
  }
  doBlink(depth = 1) { if (!this.blink) this.blink = { t: 0, close: rand(0.055, 0.085), hold: rand(0.012, 0.04), open: rand(0.13, 0.22), depth: depth * rand(0.94, 1), lag: rand(-0.012, 0.012) }; }

  resolve(to, out) {
    const io = this.io, h = io.headPose();
    if (to?.isVector3) return out.copy(to);
    const inFront = v => { const l = this._l ??= new THREE.Vector3(); l.copy(v).applyMatrix4(h.inv); l.y -= 1.25; return Math.atan2(Math.abs(l.x), l.z) < 1.25; };
    if (to === 'tool') { const t = io.tool(); if (t) { out.copy(t); if (!inFront(out)) io.mirror(out, out); return out; } to = 'mirror'; }
    if (to === 'player') { out.setFromMatrixPosition(io.camera.matrixWorld); if (!inFront(out)) io.mirror(out, out); return out; }
    if (to === 'room') return out.copy(this.roomPoint);
    if (to === 'down') return out.set(h.pos.x + rand(-0.1, 0.1), 0.55, h.pos.z + 0.45);
    return io.mirror(h.pos, out);
  }

  update(dt) {
    dt = Math.min(dt, 0.1); if (!(dt > 0)) return; this.t += dt; const io = this.io, t = this.t, M = MOODS[this.mood], k = this.moodK;
    const busy = io.busy() || this.hands; this.steady = damp(this.steady, busy ? 0.28 : 1, 0.35, dt);
    // ---- moods cross-fade; none of them is a frozen mask
    for (const m in this.w) this.w[m] = damp(this.w[m], m === this.mood ? 1 : 0, m === this.mood ? 0.42 : 0.30, dt);
    const sum = {}, add = (n, v) => { sum[n] = (sum[n] || 0) + v; };
    for (const m in MOODS) { const w = this.w[m]; if (w < 0.003) continue; const amp = w * (m === this.mood ? k : 1) * (1 + 0.16 * fbm1(t * 0.23, 11)); for (const n in MOODS[m].f) add(n, MOODS[m].f[n] * amp * (n.startsWith('mouthSmile') || n.startsWith('cheekSquint') ? this.aard.lach ?? 1 : 1) * (n.endsWith('Left') ? 1 + this.asym : n.endsWith('Right') ? 1 - this.asym : 1)); }
    // small things a face does by itself
    add('browInnerUp', 0.05 * Math.max(0, fbm1(t * 0.31, 21))); add('mouthPressLeft', 0.10 * Math.max(0, fbm1(t * 0.19, 31) - 0.15)); add('mouthPressRight', 0.10 * Math.max(0, fbm1(t * 0.19, 31.4) - 0.15)); add('mouthRollLower', 0.12 * smooth(0.45, 0.7, fbm1(t * 0.13, 41)) * (this.mood === 'nervous' ? 2.4 : 0.6));
    // ---- something presses on her skin: she holds still and squeezes her face; `soft` keeps the skin under the fingers in place
    { const o = this.press; o.now = damp(o.now, o.k, o.k > o.now ? 0.13 : 0.34, dt); if (o.now > 0.003) for (const [s, q] of [['Left', 1], ['Right', -1]]) { const w = o.now * (1 + 0.45 * q * o.side) * (1 + 0.10 * fbm1(t * 1.7, 71)); for (const [n, v] of WINCE) add(n + s, v * w * (o.soft?.[n + s] ?? 1)); } }
    // ---- reactions
    let hp = 0, hy = 0, hr = 0, shrug = 0, lids = 0, giggle = 0, admire = 0; const follow = [];
    for (const a of this.acts) {
      a.t += dt; const e = a.t < a.a ? minJerk(a.t / a.a) : a.t < a.a + a.h ? 1 : 1 - smooth(0, 1, (a.t - a.a - a.h) / a.r), m = a.cut ? (a.fade = damp(a.fade ?? 1, 0, 0.12, dt)) : 1, w = e * m;
      for (const n in a.f) add(n, a.f[n] * w);
      const H = a.d.head; if (H) { hp += H[0] * w * a.k * a.hs; hy += H[1] * w * a.k * a.dir; hr += H[2] * w * a.k * a.dir; } if (a.pull) { hp += a.pull[0] * w * a.k; hy += a.pull[1] * w * a.k; hr += a.pull[2] * w * a.k; }
      shrug = Math.max(shrug, (a.d.shrug || 0) * w * a.k); lids = Math.max(lids, (a.d.lids || 0) * w * Math.min(1, a.k)); giggle = Math.max(giggle, (a.d.giggle || 0) * w * a.k); if (a.d.admire) admire = Math.max(admire, 1); if (a.name === 'admire') admire = 1;
      if (a.d.then && !a.next && a.t > a.a + a.h) { a.next = true; follow.push([{ ...a.d.then }, a.k, a.d.admire ? 'admire' : a.name + '2']); }
    }
    this.acts = this.acts.filter(a => a.t < a.a + a.h + a.r && !(a.cut && (a.fade ?? 1) < 0.02)); for (const f of follow) this.start(...f);
    // ---- speech
    if (this.talkLeft > 0) {
      this.talkLeft -= dt; this.sylAt -= dt;
      if (this.sylAt <= 0) {
        if (this.phrase-- <= 0) { this.syl = null; this.sylAt = around(0.26, 0.4); this.phrase = Math.round(rand(4, 12)); this.nodG = rand(-0.6, 0.2) * D; if (Math.random() < 0.35) this.doBlink(); }
        else { let i; do i = Math.floor(rand(VISEMES.length)); while (i === this.vis); this.vis = i; const stress = Math.random() < 0.28; this.syl = { v: VISEMES[i], k: stress ? rand(1.05, 1.35) : rand(0.55, 1) }; this.sylAt = around(stress ? 0.17 : 0.115, 0.25); if (stress) { this.nodG = -rand(0.8, 2.3) * D; this.brow = rand(0.05, 0.28); } else this.nodG *= 0.5; }
      }
      if (this.syl) for (const n in this.syl.v) add(n, this.syl.v[n] * this.syl.k); this.brow = damp(this.brow || 0, 0, 0.25, dt); add('browOuterUpLeft', this.brow); add('browOuterUpRight', this.brow * 0.9); add('browInnerUp', this.brow * 0.7);
      const sm = 0.72; for (const n of ['mouthSmileLeft', 'mouthSmileRight', 'mouthPressLeft', 'mouthPressRight']) if (sum[n]) sum[n] *= sm;
    } else { this.nodG = 0; this.syl = null; }
    if (giggle > 0.05) { const g = Math.max(0, Math.sin(t * 27 + 2 * noise1(t * 3, 4))) * giggle; add('jawOpen', 0.10 * g); shrug += 0.10 * g; hp += 0.6 * g; }
    if (this.gasp) { this.breathPhase = 0.02; this.breathAmp = 1.5 * this.gasp; this.gasp = 0; }
    // pucker and smile share the same muscles
    const pk = clamp((sum.mouthPucker || 0) + (sum.mouthFunnel || 0)); for (const n of ['mouthSmileLeft', 'mouthSmileRight', 'mouthStretchLeft', 'mouthStretchRight']) if (sum[n]) sum[n] *= 1 - 0.6 * pk;
    for (const s of ['Left', 'Right']) { const sm = sum['mouthSmile' + s] || 0; sum['cheekSquint' + s] = Math.max(sum['cheekSquint' + s] || 0, sm * 0.8); sum['eyeSquint' + s] = Math.max(sum['eyeSquint' + s] || 0, sm * 0.42); }

    // ---- where she looks
    const h = io.headPose(); this.awayAt -= dt; this.fixAt -= dt;
    if (this.away) { this.away.left -= dt; if (this.away.left <= 0) { this.away = null; this.fixAt = 0; } }
    else if (this.awayAt <= 0) {
      this.awayAt = around(M.away, 0.45); const r = Math.random(); this.roomPoint = new THREE.Vector3(rand(-1.6, 1.6), rand(0.8, 2.1), rand(1.0, 2.6)); if (this.roomPoint.z < 1.6) this.roomPoint.x = Math.sign(this.roomPoint.x || 1) * rand(1.0, 1.9);
      this.away = { to: io.tool() && r < 0.45 ? 'tool' : r < (this.mood === 'sad' || this.mood === 'nervous' ? 0.8 : 0.58) ? 'down' : r < 0.8 && this.target !== 'mirror' ? 'mirror' : 'room', left: around(0.9, 0.4) }; this.fixAt = 0;
    }
    if (this.fixAt <= 0) {
      this.fixAt = around(M.fix, 0.55); const p = this._p ??= new THREE.Vector3(); this.resolve(this.away ? this.away.to : this.target, p);
      const face = !this.away && (this.target === 'mirror' || this.target === 'player'); const s = face ? 0.021 : 0.03;
      p.x += (face ? (Math.random() < 0.7 ? (Math.random() < 0.5 ? -0.031 : 0.031) : 0) : 0) + gauss() * s * 0.5; p.y += (face && Math.random() < 0.22 ? -0.06 : 0) + (admire ? rand(-0.02, 0.09) : 0) + gauss() * s * 0.5;
      this.saccade(p, h);
    } else { const p = this._p ??= new THREE.Vector3(); const to = this.away ? this.away.to : this.target; if ((to === 'player' || to === 'tool') && this._last) { this.resolve(to, p); const d = this._last.distanceTo(p); if (d > 0.03) this.fixAt = Math.min(this.fixAt, 0.12); } }
    this._last ??= new THREE.Vector3(); { const to = this.away ? this.away.to : this.target; if ((to === 'player' || to === 'tool') && this.fixAt > 0.11) this.resolve(to, this._last); }
    const a = this.angles(this.fixPoint, h), sc = this.sac; sc.t += dt; const sk = 1 - minJerk(sc.t / sc.T);
    let ey = a.y + sc.y * sk, ep = a.p + sc.p * sk;
    // ---- head follows the eyes, later and only part of the way
    const b = this.anglesBody(this.fixPoint, h), dead = 7 * D, part = v => Math.sign(v) * Math.max(0, Math.abs(v) - dead) * 0.74;
    if (Math.abs(part(b.y) - this.hGoal.y) + Math.abs(part(b.p) - this.hGoal.p) > 1.5 * D) { this.hWait += dt; if (this.hWait > 0.09) { this.hGoal.y = clamp(part(b.y), -52 * D, 52 * D); this.hGoal.p = clamp(part(b.p), -24 * D, 20 * D); this.hWait = 0; } } else this.hWait = 0;
    const gain = lerp(0.35, 1, this.steady), far = Math.abs(this.hGoal.y - this.hy.x); const ht = 0.55 + 0.25 * clamp(far / 0.6);
    // looking herself over: slow turns to either side while the eyes stay on the mirror
    const adm = this.adm = damp(this.adm || 0, admire, 0.5, dt); const tour = adm > 0.01 ? Math.sin((this.admT = (this.admT || 0) + dt * 1.25)) * 14 * D * adm : (this.admT = 0);
    if (this.rapt > 0) { this.rapt -= dt; this.awayAt = Math.max(this.awayAt, 1.5); }   // she cannot take her eyes off it
    const own = this.hands ? 0 : 1;   // someone has a tool at her hair: she sits straight and only her eyes wander, also between two strokes. Before, her head swung to the front at every stroke and back to the mirror after it
    const sits = this.hands || h.inv.elements[5] < 0.5 ? 0 : 1;   // the way he carries his head is for sitting by himself: under a tool and lying down it is straight, as with everybody
    const yaw = this.hy.step((this.hGoal.y * gain + tour) * own, dt, ht), pit = this.hp.step((this.hGoal.p * gain + M.pitch * k * D + (this.aard.op || 0) * D * sits) * own, dt, ht), rol = this.hr.step((fbm1(t * 0.11, 51) * 2.1 + (this.mood === 'relaxed' ? 1.2 : 0) + (this.aard.scheef || 0) * sits) * D * this.steady + tour * 0.16, dt);
    const R = this.react3; const rp = R.p.step(hp * D, dt), ry = R.y.step(hy * D, dt), rr = R.r.step(hr * D, dt), sg = R.s.step(shrug, dt), nod = this.nod.step(this.nodG, dt);
    const mj = this.steady * (1 - 0.88 * this.press.now); const np = fbm1(t * 0.33, 61) * 0.75 * D * mj, ny = fbm1(t * 0.27, 71) * 1.05 * D * mj, nr = fbm1(t * 0.24, 81) * 0.70 * D * mj;
    // lying down her head stays where it is: then the eyes alone do not go further than is comfortable. front: straight ahead, for a picture
    const wide = (h.inv.elements[5] < 0.5 ? 20 : 33) * D; ey = this.front ? 0 : clamp(ey, -wide, wide); ep = this.front ? 0 : clamp(ep, -30 * D, 24 * D);

    // ---- breath: in quicker than out, a rest, now and then a deep one
    this.breathRate = damp(this.breathRate, M.breath, 4, dt); this.depth = damp(this.depth, M.depth, 3, dt); this.sighAt -= dt; if (this.sighAt <= 0) { this.sighAt = around(50, 0.4); this.sigh = 1; }
    this.breathPhase += dt * this.breathRate / 60 * (this.talkLeft > 0 ? 1.25 : 1) / (1 + 0.5 * this.sigh * 0.6);
    if (this.breathPhase >= 1) { this.breathPhase -= 1; this.breathAmp = rand(0.80, 1.18) * (1 + this.sigh * 0.9); this.sigh = 0; }
    const q = this.breathPhase, br = (q < 0.38 ? minJerk(q / 0.38) : q < 0.86 ? 1 - minJerk((q - 0.38) / 0.48) : 0), goalB = br * this.breathAmp * this.depth; this.breathOut = damp(this.breathOut, goalB, 0.06, dt); const B = this.breathOut;
    if (this.breathAmp > 1.45) { add('jawOpen', 0.03 * br); }
    add('noseSneerLeft', 0.03 * br); add('noseSneerRight', 0.03 * br);

    // ---- posture
    this.shiftAt -= dt; if (this.shiftAt <= 0 && !busy) { this.shiftAt = around(this.mood === 'nervous' ? 9 : 19, 0.45); const s = this.shG; // she sits against the backrest with her arms on the rests: the trunk only leans forward, a little; the head moves freely
      s.p = -clamp(Math.abs(gauss()) * 0.35, 0, 0.6) * D; s.y = clamp(gauss() * 0.45, -0.6, 0.6) * D; s.r = clamp(gauss() * 0.35, -0.5, 0.5) * D; s.x = clamp(gauss() * 0.0012, -0.002, 0.002); s.hp = clamp(gauss() * 1.3, -2.6, 2.2) * D; s.hr = clamp(gauss() * 2.0, -4, 4) * D; if (Math.random() < 0.4) this.sigh = Math.max(this.sigh, 0.3); }
    const S = this.sh, sp = S.p.step(this.shG.p, dt), sy = S.y.step(this.shG.y, dt), sr = S.r.step(this.shG.r, dt), sx = S.x.step(this.shG.x, dt), tp = this.poise.p.step(this.shG.hp, dt), tr = this.poise.r.step(this.shG.hr, dt);
    const Y = yaw + ry + ny, P = pit + rp + np + nod + tp * lerp(0.3, 1, mj), Z = rol + rr + nr + tr * lerp(0.3, 1, mj);
    // the trunk turns about the hips; client.js keeps everything below the arm rests where it is. Breath lifts the chest and
    // carries it forward, away from the backrest; neck and head take back what the trunk does, so that the gaze stays level
    const cp = sp - sg * 0.3 * D, cy = clamp(sy + Y * 0.03, -0.9 * D, 0.9 * D), cr = sr;
    io.pose({ chest: [cp, cy, cr], neck: [P * 0.38 - cp * 0.55 + B * 0.30 * D - sg * 2.6 * D, Y * 0.40 - cy * 0.5, Z * 0.4 - cr * 0.55], head: [P * 0.62 - cp * 0.4 - B * 0.12 * D + sg * 3.1 * D, Y * 0.57 - cy * 0.4, Z * 0.6 - cr * 0.4], lift: B * 0.0026 + sg * 0.010, shift: sx, ahead: B * 0.0008 });

    // ---- lids: blinks, gaze, reactions, and the reflex when something comes close to the eyes
    this.blinkAt -= dt * (this.talkLeft > 0 ? 1.3 : 1); if (this.blinkAt <= 0 && lids < 0.6) { this.doBlink(Math.random() < 0.08 ? 0.6 : 1); this.blinkAt = Math.random() < 0.14 ? rand(0.25, 0.45) : 0.4 + around(M.blink, 0.5); }
    const tool = io.tool(); let near = 0; if (tool) { const l = this._n ??= new THREE.Vector3(); l.copy(tool).applyMatrix4(h.inv); l.sub(EYES); near = smooth(0.13, 0.055, l.length()) * (l.z > -0.02 ? 1 : 0.2) * (io.busy() ? 1 : 0.6); }
    const lidX = this.lid.step(Math.max(lids, near * 0.85), dt, near > lids ? 0.12 : 0.22); let bl = 0, br2 = 0;
    if (this.blink) { const o = this.blink; o.t += dt; const f = T => T < 0 ? 0 : T < o.close ? smooth(0, 1, T / o.close) : T < o.close + o.hold ? 1 : 1 - (1 - Math.pow(1 - clamp((T - o.close - o.hold) / o.open), 2.2)); bl = f(o.t) * o.depth; br2 = f(o.t + o.lag) * o.depth; if (o.t > o.close + o.hold + o.open + 0.02) this.blink = null; }
    const down = clamp(-ep / (30 * D)), up = clamp(ep / (24 * D)), hasLook = io.names.has('eyeLookDownLeft');
    for (const [s, b1] of [['Left', bl], ['Right', br2]]) {
      const base = clamp((sum['eyeBlink' + s] || 0) + (hasLook ? 0 : down * 0.34)), c = Math.max(b1, lidX), v = base + (1 - base) * c; sum['eyeBlink' + s] = v * (1 - 0.25 * (sum['eyeSquint' + s] || 0) * (v > 0.9 ? 1 : 0)) ; sum['eyeWide' + s] = (sum['eyeWide' + s] || 0) * (1 - c) + (hasLook ? 0 : up * 0.2);
      const out = s === 'Left' ? ey : -ey; sum['eyeLookDown' + s] = down * (1 - 0.5 * c); sum['eyeLookUp' + s] = up * (1 - c); sum['eyeLookOut' + s] = clamp(out / (36 * D)) * (1 - c); sum['eyeLookIn' + s] = clamp(-out / (36 * D)) * (1 - c);
      sum['cheekSquint' + s] = (sum['cheekSquint' + s] || 0) + 0.05 * b1; sum['browDown' + s] = (sum['browDown' + s] || 0) + 0.05 * b1 + 0.18 * near;
    }
    // eyes sink a little and turn down while the lids are shut
    const shut = Math.max(bl, lidX); ep -= shut * 3.5 * D; ey += shut * 0.8 * D; this.eye.y = ey; this.eye.p = ep;
    const vg = this._last && 0.0; io.gaze('L', ey - 0.35 * D + vg, ep); io.gaze('R', ey + 0.35 * D, ep);
    io.pupil(this.pup.step(0.35 + 0.05 * (this.w.delighted + this.w.surprised) - 0.03 * this.w.nervous + 0.012 * fbm1(t * 0.9, 91), dt));

    // ---- to the mesh, each muscle at its own speed; pain is a reflex: then all of them are quick
    const hurt = this.acts.some(a => a.name?.startsWith('pijn') && a.t < a.a + a.h);
    for (const n of io.names) {
      let g = clamp(sum[n] || 0); const m0 = n.replace(/Left$|Right$/, ''), top = hurt && m0 === 'noseSneer' ? 0.62 : MOST[m0]; if (top && g > top * 0.7) g = top * (0.7 + 0.3 * (1 - Math.exp(-(g / top - 0.7) / 0.3))); if (n.startsWith('eyeBlink') || n.startsWith('eyeLook')) { io.morph(n, g); continue; }
      let s = this.ch.get(n); if (!s) this.ch.set(n, s = new Spring(0, SPEED(n))); io.morph(n, clamp(s.step(g, dt, this.talkLeft > 0 && /^jaw|^mouth/.test(n) ? Math.min(s.time, 0.15) : g > s.x ? (hurt ? Math.min(s.time, 0.10) : s.time) : hurt ? Math.min(s.time, 0.16) : s.time * 1.35)));
    }
  }

  saccade(p, h) {
    const a = this.eye, n = this.angles(p, h); const dy = clamp(a.y - n.y, -1.2, 1.2), dp = clamp(a.p - n.p, -0.8, 0.8), amp = Math.hypot(dy, dp) / D; this.fixPoint.copy(p); this.sac = { y: dy, p: dp, t: 0, T: 0.022 + 0.0023 * Math.min(amp, 40) }; if (amp > 16 && Math.random() < 0.6) this.doBlink(rand(0.7, 1));
  }
  /** Direction of a world point seen from between her eyes, in the head's own axes. */
  angles(p, h) { const l = this._a ??= new THREE.Vector3(); l.copy(p).applyMatrix4(h.inv).sub(EYES); return { y: Math.atan2(l.x, Math.max(0.02, l.z)), p: Math.atan2(l.y, Math.max(0.05, Math.hypot(l.x, l.z))) }; }
  anglesBody(p, h) { const l = this._b ??= new THREE.Vector3(); l.copy(p).applyMatrix4(h.body).sub(EYES); return { y: Math.atan2(l.x, l.z > 0 ? l.z : 0.02), p: Math.atan2(l.y, Math.hypot(l.x, l.z)) }; }
}
export const EYES = new THREE.Vector3(0, 1.262, 0.07);
// the furthest a face goes in a hairdresser's chair; beyond this the shapes turn into a mask
const MOST = { jawOpen: 0.42, mouthUpperUp: 0.5, mouthLowerDown: 0.5, mouthSmile: 0.92, mouthStretch: 0.5, mouthFrown: 0.7, noseSneer: 0.4, browInnerUp: 0.85 };
