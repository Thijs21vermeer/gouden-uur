/*
 * Poses in degrees, on top of the hand as it was modelled (fingers a little bent, spread).
 * wrist: [bend down, turn to the little finger, roll]; 1: thumb [[bend, spread, twist], bend, bend];
 * 2..5: [bend of the hand bone, bend at the knuckle, spread (+ is towards the little finger), bend, bend].
 */
export const POSES = {
  model: { wrist: [0, 0, 0], 1: [[0, 0, 0], 0, 0], 2: [0, 0, 0, 0, 0], 3: [0, 0, 0, 0, 0], 4: [0, 0, 0, 0, 0], 5: [0, 0, 0, 0, 0] },
  // palm down on a cushion, fingers loose over its edge
  rest: { wrist: [-4, 0, 0], 1: [[-18, 34, -30], 9, -2], 2: [0, -14, 4, 14, 3], 3: [0, -11, -0.7, 17, 4], 4: [1, -10, -5.5, 17, 4], 5: [3, -11, -10.5, 16, 5] },
  flat: { wrist: [-4, 0, 0], 1: [[0, 0, -12], -4, -4], 2: [0, -20, 1, -8, -13], 3: [0, -19, 0, -8, -13], 4: [0, -19, -2, -8, -13], 5: [0, -20, -4, -7, -11] }
};
// one finger shown, the others lower and a little out of the way
const show = f => { const p = structuredClone(POSES.rest); for (let k = 2; k <= 5; k++) if (k === f) { p[k][1] -= 7; p[k][3] -= 5; p[k][4] -= 2; } else { p[k][1] += 9; p[k][3] += 8; p[k][2] += k < f ? -2.5 : 2.5; } if (f === 1) p[1] = [[-2, 2, 14], -6, -6]; return p; };
for (let f = 1; f <= 5; f++) POSES['finger' + f] = show(f);
