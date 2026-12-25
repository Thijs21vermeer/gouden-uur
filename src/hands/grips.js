/*
 * How the gloved hand is held (degrees, see poses.js) and with what it touches.
 * near: metres from the spot to the middle of each finger when it is pressed fully (0.0031 when left out).
 * finger + touch: which part lies on the skin (pad, tip, end); lean: how far that push points to the other hand; from: the side
 * the finger comes from [out from the spot, upwards, down into the skin]. tool: a line in the space of the hand along which a
 * tool lies: a point on it, its direction, how far the working point is from there, and how it leans on the skin; legs: thumb and
 * index press on both sides, so X of the tool runs from the thumb to the index finger.
 */
export const GRIPS = {
  rust: { hand: { wrist: [0, 0, 0], 1: [[0, 10, 0], 8, 6], 2: [0, 4, 0, 14, 4], 3: [0, 8, 0, 16, 6], 4: [0, 12, 0, 18, 8], 5: [0, 16, 0, 20, 8] }, finger: 2, touch: 'pad', lean: 0, from: [0.6, 0.7, 0.2] },
  twee: { hand: { wrist: [-6, 0, 0], 1: [[30, 6, 8], 26, 30], 2: [0, -28, -6, 6, -10], 3: [2, 82, 1, 98, 46], 4: [4, 84, 0, 98, 48], 5: [7, 86, -2, 92, 46] }, both: true, finger: 2, touch: 'tip', lean: 0.05, from: [0.77, 0.46, 0.78] },
  duimen: { hand: { wrist: [-4, 0, 0], 1: [[-20, 20, 20], -6, 5], 2: [0, 84, 2, 92, 44], 3: [2, 78, 1, 96, 46], 4: [4, 80, 0, 96, 48], 5: [7, 84, -2, 92, 46] }, both: true, near: 0.0074, finger: 1, touch: 'rub', lean: 0.45, from: [0.55, 0.60, 0.62] },
  vinger: { hand: { wrist: [-6, 0, 0], 1: [[30, 6, 8], 26, 30], 2: [0, -30, -4, 4, -3], 3: [2, 88, 1, 98, 46], 4: [4, 86, 0, 98, 48], 5: [7, 86, -2, 92, 46] }, finger: 2, touch: 'rub', lean: 0.0, from: [0.34, 0.86, 0.80] },
  kwast: { tool: { reach: 0.040, lean: 0.85 } }, spatel: { tool: { reach: 0.045, lean: 1.0 } }, pincet: { tool: { reach: 0.038, lean: 0.75, legs: true } }
};
// The pen grip, worked out by test/nagels/glovepage.js (solve) on the surface of the glove: three fingertips on a rod that rests on the web of the thumb. Two rods, 5.2 and 10.4 mm; everything between is mixed.
const THIN = { r: 0.0026, f: [35.4, -2.6, 5.7, 8.7, -0.9, -0.8, 37.5, -3.1, 27.1, -2.8, -3.3, 36.9, -3.7, 46.6, -5], at: [-0.0106, -0.0504, 0.0961], axis: [0.378, -0.779, 0.5] };
const THICK = { r: 0.0052, f: [38.4, -1.8, 1.4, 3.2, -1.1, -3.1, 33.9, -8.7, 27.3, 17.4, -3.5, 34.9, 0.1, 50.2, -3.9], at: [-0.0112, -0.0492, 0.0984], axis: [0.433, -0.727, 0.533] };
// The same for something that is pressed together between thumb and index finger, with the middle finger under it.
const PIN = { r: 0.0011, f: [36.2, 1, 3.9, 7.6, 6, -1.4, 38.5, 4.5, 25.9, -5.8, -2.3, 34.4, -5.6, 42.2, 9.3], at: [-0.0085, -0.0503, 0.0989], axis: [0.329, -0.742, 0.585] }, PINCH = { r: 0.0026, f: [35.2, 2.5, 3.6, 8.8, 8.6, -2.1, 31.8, 3.6, 29.5, 9.7, -1.2, 33.6, -5.4, 47.9, -4.7], at: [-0.0084, -0.0497, 0.0997], axis: [0.625, -0.7, 0.346] };
export const RODS = [THIN, THICK, PIN, PINCH];
/** The grip for a tool with a handle of radius r (metres) where the fingers hold it. */
export function gripOf(name, r = 0.0036) {
  const g = GRIPS[name] || GRIPS.rust; if (!g.tool) return g; const [a0, b0] = g.tool.legs ? [PIN, PINCH] : [THIN, THICK], k = Math.min(1.2, Math.max(-0.2, (r - a0.r) / (b0.r - a0.r))), mix = (a, b) => a.map((v, i) => v + (b[i] - v) * k), f = mix(a0.f, b0.f);
  return { ...g, hand: { wrist: [0, 0, 0], 1: [f.slice(0, 3), f[3], f[4]], 2: f.slice(5, 10), 3: f.slice(10, 15), 4: [2, 46, -7, 80, 36], 5: [5, 56, -9, 78, 38] }, tool: { top: [0, 0.4, 1], ...g.tool, at: mix(a0.at, b0.at), axis: mix(a0.axis, b0.axis) } };
}
