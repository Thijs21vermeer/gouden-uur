/*
 * The hands of every client. tone: middle of the skin as in blender/character/settings (sRGB); the rest see createHand.
 * nail.neglect: how much a nail needs a manicure at the start of the visit (uneven length, dry seam, faint yellow).
 */
const lin = v => v.map((x, i) => Math.pow((x + 0.055) / 1.055, 2.4) * [0.84, 0.82, 0.79][i]);
const P = (tone, o) => ({ tone: lin(tone), ...o, nail: { neglect: 0.8, ...o.nail } });
export const PEOPLE = {
  fenna: P([0.875, 0.715, 0.64], { seed: 1, age: 0.16, thin: 0.32, freckles: 0.12, build: { fine: 0.9 } }),
  yasmin: P([0.775, 0.592, 0.468], { seed: 2, age: 0.18, thin: 0.28, build: { fine: 0.8 } }),
  amara: P([0.445, 0.292, 0.212], { seed: 3, age: 0.34, thin: 0.38, build: { fine: 0.85, african: 0.4 } }),
  meilin: P([0.845, 0.69, 0.575], { seed: 4, age: 0.2, thin: 0.26, size: 0.95, build: { fine: 1, asian: 0.5 } }),
  noor: P([0.905, 0.765, 0.7], { seed: 5, age: 0.12, thin: 0.3, freckles: 0.7, build: { fine: 0.8 } }),
  elif: P([0.8, 0.635, 0.505], { seed: 6, age: 0.16, thin: 0.28, build: { fine: 0.8 } }),
  sofia: P([0.735, 0.545, 0.42], { seed: 7, age: 0.15, thin: 0.26, build: { fine: 0.75 } }),
  priya: P([0.625, 0.445, 0.335], { seed: 8, age: 0.24, thin: 0.35, build: { fine: 0.9 } }),
  zola: P([0.355, 0.228, 0.168], { seed: 9, age: 0.42, thin: 0.4, build: { fine: 0.45, african: 0.7 } }),
  lotte: P([0.885, 0.725, 0.655], { seed: 10, age: 0.32, thin: 0.25, freckles: 0.1, red: 1.3, build: { fine: 0.35, full: 0.35 } }),
  ingrid: P([0.862, 0.715, 0.645], { seed: 11, age: 0.9, thin: 0.9, dry: 0.6, build: { fine: 0.6 } }),
  daan: P([0.835, 0.665, 0.575], { seed: 12, age: 0.35, thin: 0.6, size: 1.12, build: { man: 1 }, nail: { neglect: 1 } }),
  omar: P([0.675, 0.495, 0.385], { seed: 13, age: 0.22, thin: 0.35, dry: 0.45, size: 1.10, build: { man: 1 }, nail: { neglect: 0.7 } }),
  kwame: P([0.315, 0.20, 0.145], { seed: 14, age: 0.32, thin: 0.45, size: 1.12, build: { man: 1, african: 0.7 }, nail: { neglect: 0.6 } }),
  sven: P([0.825, 0.655, 0.565], { seed: 15, age: 0.62, thin: 0.75, dry: 0.7, freckles: 0.2, red: 1.25, size: 1.14, build: { man: 1 }, nail: { neglect: 1 } }),
  hiro: P([0.805, 0.645, 0.53], { seed: 16, age: 0.12, thin: 0.5, size: 1.04, build: { man: 0.8, fine: 0.3, asian: 0.5 }, nail: { neglect: 0.8 } })
};
export const handOf = id => PEOPLE[id] || PEOPLE.fenna;
