// Work that has to reach all of her hair: washing, combing, cream. Counted per side of her head instead of per touch, so one long stroke is never enough and nobody has to scrub one spot.
// Sides: 0 = before her face, then every 45 degrees towards her left ear (the same order as the hair module). Each side has a crown and lengths.
//   seen: this work is visible in the hair, and only counts where it can really be seen: s.seen[key] = share of the hair per side (see feelSides in game.js); `seen` is the share that is plenty
//   [crown, lengths]: metres of stroking that a side needs there; 0 = does not count.   sec: metres that a second of holding still is worth
export const COVER = {
  nat: { need: [.1, .26], sec: .07 }, shampoo: { need: [.07, .15], sec: 0, seen: .42 }, masseren: { need: [.34, 0], sec: .05 }, spoel: { need: [.1, .26], sec: .07 },
  conditioner: { need: [0, .24], sec: 0 }, spoel2: { need: [.1, .26], sec: .07 }, kleurspoel: { need: [.03, .08], sec: .07 }, fohn: { need: [.13, .36], sec: .05 }, handdoek: { need: [.08, .2], sec: .02 },
  glad: { need: [.05, .27], sec: 0 }, creme: { need: [0, .22], sec: 0 }, kneden: { need: [0, .2], sec: .03 },
};
export const N = 8, WEIGHT = [0, .7, 1, 1, 1, 1, 1, .7];   // before her face there is no hair to do
const HALF = 22.5, END = 70, DONE = .72, FULL = .94, turn = a => Math.atan2(Math.sin(a), Math.cos(a));

// one touch at world point p. head = middle of her head, chair = how far the chair is turned
export function touch(s, key, p, head, moved, sec) {
  const K = COVER[key], c = (s.cover ||= {})[key] ||= Array(N * 2).fill(0), x = p.x - head.x, z = p.z - head.z, r = Math.hypot(x, z), up = p.y > head.y + .035, ring = up ? 0 : 1, az = Math.atan2(x, z) - (s.chair || 0), d = Math.min(.045, moved) + K.sec * sec;
  for (let q = 0; q < N; q++) {
    const off = Math.abs(turn(az - q * Math.PI / 4)) * 180 / Math.PI; let w = Math.max(0, Math.min(1, (END - off) / (END - HALF))); if (up && r < .055) w = Math.max(w, .45);   // on top of her head every side is near
    if (!w) continue; for (const k of [0, 1]) if (K.need[k]) c[q * 2 + k] = Math.min(1, c[q * 2 + k] + d * w * (k === ring ? 1 : .5) / K.need[k]);
  }
  return share(s, key);
}
// how far each side is, 0..1; null where nothing has to be done
export function sides(s, key) { const K = COVER[key], c = s.cover?.[key], real = K.seen && s.seen?.[key], cap = q => (real && real[q] != null ? real[q] / K.seen * DONE : 1), a = K.need[0] ? .4 : 0, b = K.need[1] ? 1 - a : 0; return WEIGHT.map((w, q) => (w ? (c ? Math.min(cap(q), (c[q * 2] * a + c[q * 2 + 1] * b) / (a + b)) : 0) : null)); }
// Bar, dial and turn button tell one story: a side is done at DONE, and when all sides are done the task is. Nobody has to hunt for the last bit.
export function share(s, key) { const l = sides(s, key); let a = 0, w = 0, bare = false; l.forEach((v, q) => { if (v == null) return; a += Math.min(1, v / DONE) * WEIGHT[q]; w += WEIGHT[q]; if (v < DONE * .8) bare = true; }); return Math.min(COVER[key].seen && bare ? .96 : 1, a / w / FULL); }   // what you can see has to be on every side
// how far the work is at world point p: 0..1, 1 = this side is done; null where nothing has to be done
export function spot(s, key, p, head) { const l = sides(s, key), a = (Math.atan2(p.x - head.x, p.z - head.z) - (s.chair || 0)) / (Math.PI / 4) + N * 2, q = Math.floor(a), f = a - q, v = l[q % N], w = l[(q + 1) % N]; if (v == null && w == null) return null; return Math.min(1, (v == null ? w : w == null ? v : v + (w - v) * f) / DONE); }
// directions round her head that still need work
export const open = (s, key) => sides(s, key).map((v, q) => [v, q]).filter(x => x[0] != null && x[0] < DONE).map(x => x[1] * Math.PI / 4 + (s.chair || 0));
