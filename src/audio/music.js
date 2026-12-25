// The house trio: an original slow lounge tune that writes itself while it plays.
// Every tune picks a key, a tempo around 76, chord paths and small melodic ideas that it repeats and changes.
// compose() is an endless generator of bars: { seconds, notes: [{ t, inst, midi, vel, dur, pan }] }.

const SWING = 0.63; // where the second half of a swung beat falls

// Chords as [steps above the key note, kind, beats]
const A_PATHS = [
  [[0, 'maj9', 4], [9, 'm9', 4], [2, 'm9', 4], [7, '13', 4], [4, 'm7', 4], [9, 'alt', 4], [2, 'm9', 2], [7, 'sus', 2], [0, 'maj9', 4]],
  [[0, 'maj9', 4], [5, 'maj9', 4], [4, 'm7', 4], [9, 'alt', 4], [2, 'm9', 4], [5, 'm6', 4], [0, '69', 4], [7, 'sus', 4]],
  [[0, 'maj9', 4], [10, '13', 4], [0, 'maj9', 4], [9, 'alt', 4], [2, 'm9', 4], [4, 'm7', 4], [5, 'maj9', 4], [7, 'sus', 4]],
];
const B_PATHS = [
  [[5, 'maj9', 4], [5, 'm6', 4], [4, 'm7', 4], [9, 'm9', 4], [2, 'm9', 4], [2, '13', 4], [7, 'sus', 4], [7, '13', 4]],
  [[9, 'm9', 4], [2, '13', 4], [9, 'm9', 4], [2, '13', 4], [2, 'm9', 4], [7, '13', 4], [4, 'm7', 2], [9, 'alt', 2], [2, 'm9', 2], [7, '13', 2]],
  [[8, 'maj9', 4], [10, '13', 4], [0, 'maj9', 4], [0, '69', 4], [5, 'maj9', 4], [11, 'm7b5', 2], [4, 'alt', 2], [9, 'm9', 2], [2, '13', 2], [2, 'm9', 2], [7, 'sus', 2]],
];
// Left-hand shapes without the root (the bass has it), as steps above the root
const SHAPES = {
  maj9: [[4, 7, 11, 14], [11, 14, 16, 19]], 69: [[4, 9, 14, 19], [9, 14, 16, 19]], m9: [[3, 7, 10, 14], [10, 14, 15, 19]], m7: [[3, 7, 10, 14], [10, 15, 17, 19]],
  13: [[4, 10, 14, 21], [10, 14, 16, 21]], sus: [[5, 10, 14, 19], [10, 14, 17, 21]], alt: [[4, 10, 15, 20], [10, 16, 20, 25]], m6: [[3, 7, 9, 14], [9, 14, 15, 19]], m7b5: [[3, 6, 10, 17], [10, 15, 18, 20]],
};
const TONES = { maj9: [0, 4, 7, 11, 2], 69: [0, 4, 7, 9, 2], m9: [0, 3, 7, 10, 2], m7: [0, 3, 7, 10], 13: [0, 4, 10, 2, 9], sus: [0, 5, 10, 2, 7], alt: [0, 4, 10, 3, 8], m6: [0, 3, 7, 9, 2], m7b5: [0, 3, 6, 10] };
const FIFTH = { alt: 8, m7b5: 6 };

// Where the chords fall within a bar: [beat, length]. 'S' marks the swung second half.
const S = SWING;
const COMP = [
  [[0, 3.6]], [[0, 1.4], [1 + S, 2.1]], [[0, 2.4], [2 + S, 1.2]], [[S, 1.7], [2 + S, 1.2]], [[1, 0.45], [2 + S, 1.3]], [[0, 0.5], [1 + S, 0.45], [3, 0.9]], [[0, 3.0], [3 + S, 0.3]],
];
// Melodic cells over two bars: [beat, length, accent]
const CELLS = [
  [[S, 0.3, 0], [1, 0.9, 1], [2 + S, 1.6, 1]],
  [[1 + S, 0.3, 0], [2, 0.6, 0], [2 + S, 0.35, 0], [3, 1.9, 1]],
  [[0, 1.5, 1], [1 + S, 0.35, 0], [2, 2.2, 1]],
  [[2, 0.6, 0], [2 + S, 0.35, 0], [3, 0.6, 0], [3 + S, 2.1, 1]],
  [[S, 0.35, 0], [1, 0.6, 0], [1 + S, 0.35, 0], [2, 0.6, 1], [4, 2.0, 1]],
  [[0, 0.6, 1], [S, 0.35, 0], [1 + S, 1.4, 1], [4 + S, 0.35, 0], [5, 1.8, 1]],
  [[2 + S, 0.35, 0], [3, 0.6, 0], [3 + S, 0.35, 0], [4, 1.4, 1], [5 + S, 1.6, 1]],
  [[1, 2.6, 1]],
];

export function* compose(random = Math.random) {
  const r = (a, b) => a + (b - a) * random(), pick = (a) => a[Math.floor(random() * a.length)], chance = (p) => random() < p;
  const human = (s) => (random() + random() - 1) * s;
  const mod = (n) => ((n % 12) + 12) % 12;
  let key = 5, lastTune = '';
  let hand = [57, 60, 64, 67], bassAt = 36, tune = 72, idea = null;

  /** Closest shape to where the hand already is, kept in the warm middle of the keyboard. */
  const voice = (root, kind) => {
    let best = null, cost = 1e9;
    for (const s of SHAPES[kind]) for (let o = 36; o <= 60; o += 12) {
      const v = s.map((x) => o + root + x), mid = v.reduce((a, b) => a + b) / v.length;
      const c = v.reduce((a, n, i) => a + Math.abs(n - hand[i]), 0) + 1.4 * Math.abs(mid - 59) + (v[0] < 50 ? 12 : 0) + (v[3] > 71 ? 9 : 0) + random();
      if (c < cost) { cost = c; best = v; }
    }
    return (hand = best);
  };
  /** Notes that sound at home over a chord: the key, bent to fit the chord. */
  const scaleOf = (root, kind) => {
    const chord = TONES[kind].map((x) => mod(root + x)), home = [0, 2, 4, 5, 7, 9, 11].map((x) => mod(key + x));
    return { chord, all: [...new Set([...chord, ...home.filter((n) => chord.includes(n) || !chord.some((c) => mod(c - n) === 1 || mod(n - c) === 1))])] };
  };
  const step = (from, dir, n, set) => { let p = from; for (let i = 0; i < n; i++) { do p += dir; while (!set.includes(mod(p))); } return p; };
  const nearest = (from, set) => { for (let d = 0; d < 7; d++) { if (set.includes(mod(from + d))) return from + d; if (set.includes(mod(from - d))) return from - d; } return from; };

  /** Turns a chord path into bars with everyone's part. */
  function* section(path, mood, beat) {
    // Lay the chords out per bar
    const bars = []; let left = 0;
    for (const [d, kind, n] of path) { if (left === 0) { bars.push([]); left = 4; } bars[bars.length - 1].push({ root: mod(key + d), kind, at: 4 - left, beats: n }); left -= n; }
    let carry = []; // melody that runs into the next bar
    for (let b = 0; b < bars.length; b++) {
      const chords = bars[b], next = (bars[b + 1] || bars[0])[0], notes = [], at = (q) => q * beat, chordAt = (q) => [...chords].reverse().find((c) => c.at <= q % 4) || chords[0];
      const add = (inst, q, midi, vel, dur, late = 0) => notes.push({ t: Math.max(0, at(q) + late), inst, midi, vel, dur: dur * beat });

      // Electric piano, left hand
      const rhythm = chords.length > 1 ? [[0, 1.6], [2, 1.7]] : mood.calm ? COMP[0] : pick(COMP);
      let previous = null;
      for (const [q, len] of rhythm) {
        const c = chordAt(q), v = previous && previous.c === c ? hand : voice(c.root, c.kind), roll = mood.calm || chance(0.22) ? r(0.02, 0.045) : r(0.002, 0.007), lev = (mood.calm ? 0.42 : 0.5) + (q === 0 ? 0.06 : 0) + human(0.08);
        v.forEach((m, i) => { if (len < 0.6 && i === 0) return; add('keys', q, m, lev * (i === 3 ? 1.08 : 0.92), len, 0.008 + i * roll + human(0.004)); }); previous = { c };
      }

      // Melody: a small idea, answered, repeated a little differently, and often simply silence
      carry.forEach((n) => add('lead', n.q, n.m, n.v, n.d, 0.012 + human(0.01))); carry = [];
      if (mood.lead && b % 2 === 0 && chance(mood.lead)) {
        const again = idea && chance(0.55), cell = again ? idea.cell : pick(CELLS), dirs = again ? idea.dirs : cell.map(() => [chance(0.5) ? 1 : -1, chance(0.72) ? 1 : chance(0.7) ? 2 : 3]);
        if (again && chance(0.4)) dirs[dirs.length - 1] = [-dirs[dirs.length - 1][0], 1];
        idea = { cell, dirs };
        if (tune > 81) tune -= 7; if (tune < 70) tune += 5;
        cell.forEach(([q, d, strong], i) => {
          const c = q < 4 ? chordAt(q) : next, sc = scaleOf(c.root, c.kind);
          let [dir, size] = dirs[i]; if (tune > 81) dir = -1; if (tune < 71) dir = 1;
          tune = step(tune, dir, size, sc.all); if (strong) { // long notes rest on the chord, never a half step above a sounding note
            const free = sc.chord.slice(1).filter((n) => !sc.chord.includes(mod(n - 1)) && !(q < 4 && hand.some((k) => mod(n - k) === 1))); tune = nearest(tune, free.length ? free : sc.chord.slice(1, 2)); }
          const v = (strong ? 0.62 : 0.46) + human(0.07), n = { q, m: tune, v, d: d * r(0.85, 1.05) };
          if (q < 4) add('lead', q, tune, v, n.d, 0.012 + human(0.012)); else carry.push({ ...n, q: q - 4 });
          if (strong && d > 1.2 && chance(0.18)) { const low = step(tune, -1, 2, sc.chord); if (tune - low > 2) (q < 4 ? add('lead', q, low, v * 0.7, n.d, 0.016) : carry.push({ q: q - 4, m: low, v: v * 0.7, d: n.d })); }
        });
      }

      // Bass
      if (mood.bass) {
        const low = (pc, near) => { let m = 24 + pc; while (m < 28) m += 12; const opts = [m, m + 12].filter((x) => x <= 50); return opts.sort((x, y) => Math.abs(x - near) - Math.abs(y - near))[0]; };
        const touch = () => 0.72 + human(0.1);
        const to = low(next.root, bassAt), lead = () => to + (chance(0.6) ? 1 : -1) * (chance(0.75) ? 1 : 2);
        chords.forEach((c) => {
          const root = low(c.root, bassAt), five = root + (FIFTH[c.kind] || 7) - (root + 7 > 50 ? 12 : 0); bassAt = root;
          if (c.beats === 2) { add('bass', c.at, root, touch(), 1.7, human(0.006)); if (mood.walk) add('bass', c.at + 1, chance(0.5) ? five : lead(), touch() * 0.9, 0.95, human(0.006)); return; }
          if (mood.walk) {
            const third = root + (['m9', 'm7', 'm6', 'm7b5'].includes(c.kind) ? 3 : c.kind === 'sus' ? 5 : 4);
            const line = pick([[root, third, five, lead()], [root, five, third, lead()], [root, root + 12 > 52 ? five : root + 12, five, lead()], [root, third, step(five, 1, 1, scaleOf(c.root, c.kind).all), lead()]]);
            line.forEach((m, i) => add('bass', i, m, touch() * (i & 1 ? 1.03 : 0.95), 0.96, human(0.006)));
            if (chance(0.12)) add('bass', 2 + S, line[2], 0.35, 0.25, human(0.005));
          } else {
            add('bass', 0, root, touch() + 0.05, 2.3, human(0.006));
            if (chance(0.85)) add('bass', 2, chance(0.7) ? five : root, touch() * 0.92, chance(0.4) ? 1.5 : 1.9, human(0.006));
            if (chance(0.35)) add('bass', 3 + S, lead(), touch() * 0.8, 0.4, human(0.005));
          }
        });
      }

      // Brushes
      if (mood.drums) {
        for (let q = 0; q < 4; q++) add('stir', q, 0, (q & 1 ? 0.95 : 0.62) * mood.drums * r(0.88, 1.1), 1, -0.06 + human(0.012));
        if (mood.drums > 0.6) {
          for (const q of [1, 3]) { add('hat', q, 0, 0.75 * r(0.8, 1.1), 0.2, human(0.004)); add('tap', q, 0, 0.42 * r(0.7, 1.2), 0.3, 0.004 + human(0.006)); }
          if (chance(0.4)) add('tap', pick([S, 1 + S, 2 + S, 3 + S]), 0, 0.26 * r(0.7, 1.2), 0.3, human(0.006));
          for (const q of [0, 2]) if (chance(0.75)) add('kick', q, 0, 0.6 * r(0.7, 1.1), 0.3, human(0.004));
          if (b === bars.length - 1 && chance(0.7)) [2 + S, 3, 3 + S].forEach((q, i) => add('tap', q, 0, 0.38 + 0.12 * i, 0.3, human(0.006)));
        }
      }
      notes.sort((a, c) => a.t - c.t);
      yield { seconds: 4 * beat, notes };
    }
  }

  for (;;) {
    // A new tune: other key, other paths, other small ideas
    let a, b, name; do { a = pick(A_PATHS); b = pick(B_PATHS); key = pick([5, 5, 10, 3, 0]); name = key + ':' + A_PATHS.indexOf(a) + B_PATHS.indexOf(b); } while (name === lastTune);
    lastTune = name; idea = null;
    const beat = 60 / r(74.5, 77.5);
    yield* section(a.slice(0, 4), { calm: true, lead: 0, bass: false, drums: 0 }, beat);
    const choruses = chance(0.5) ? 2 : 3;
    for (let c = 0; c < choruses; c++) {
      const walk = c > 0 && chance(0.6), solo = c === 1 && chance(0.6);
      yield* section(a, { lead: c === 0 ? 0.75 : 0.9, bass: true, walk: false, drums: c === 0 ? 0.55 : 1 }, beat);
      yield* section(a, { lead: solo ? 0.25 : 0.85, bass: true, walk, drums: 1 }, beat);
      yield* section(b, { lead: 0.7, bass: true, walk, drums: 1 }, beat);
      yield* section(a, { lead: 0.6, bass: true, walk: false, drums: 0.85 }, beat);
      if (c < choruses - 1 && chance(0.6)) yield* section(b.slice(0, 4), { calm: true, lead: 0.5, bass: chance(0.5), drums: 0.5 }, beat);
    }
    // Last chord, and then the band takes a breath
    const v = voice(mod(key), 'maj9'), end = v.map((m, i) => ({ t: 0.05 + i * 0.09, inst: 'keys', midi: m, vel: 0.5, dur: 6 })); end.push({ t: 0.45, inst: 'lead', midi: nearest(79, [mod(key + 2)]), vel: 0.45, dur: 5 });
    let root = 24 + mod(key); if (root < 28) root += 12; end.push({ t: 0.03, inst: 'bass', midi: root, vel: 0.75, dur: 5 });
    end.sort((x, y) => x.t - y.t);
    yield { seconds: r(9, 15), notes: end };
  }
}
