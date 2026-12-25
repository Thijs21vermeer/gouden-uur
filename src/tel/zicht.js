// On a phone a card or the line at the top takes a good part of the picture. The camera then looks a little past her, so that she stands in the middle of what is left; from where it looks does not change.
//   zicht(camera, who, { x, y })   parts of the width and the height the picture moves to the left and down; softly. null: who has no wish any more. A page goes before a treatment.      scheef(): how far it is now
const wens = { blad: null, werk: null }, doel = { x: 0, y: 0 }, nu = { x: 0, y: 0 }; let cam = null, loop = 0, was = 0;
export const scheef = () => nu;
export function zicht(camera, wie, wil) {
  wens[wie] = wil; const { x = 0, y = 0 } = wens.blad || wens.werk || {}; doel.x = x; doel.y = y; if (camera && camera !== cam) { if (cam?.view) cam.clearViewOffset(); cam = camera; const kopie = cam.clone.bind(cam); if (!cam.recht) { cam.recht = true; cam.clone = (...a) => { const c = kopie(...a); c.clearViewOffset(); return c; }; } zet(); }   // a photo is always taken straight
  if (!loop && cam && (nu.x !== doel.x || nu.y !== doel.y)) { was = performance.now(); loop = requestAnimationFrame(gaan); }
}
function zet() { if (!nu.x && !nu.y) { if (cam.view?.enabled) cam.clearViewOffset(); } else cam.setViewOffset(innerWidth, innerHeight, nu.x * innerWidth, -nu.y * innerHeight, innerWidth, innerHeight); }
function gaan(t) { const k = 1 - Math.exp(-Math.min(0.05, (t - was) / 1000) / 0.15); was = t; loop = 0; for (const n of ['x', 'y']) { nu[n] += (doel[n] - nu[n]) * Math.max(0, k); if (Math.abs(doel[n] - nu[n]) < 4e-4) nu[n] = doel[n]; } zet(); if (nu.x !== doel.x || nu.y !== doel.y) loop = requestAnimationFrame(gaan); }
addEventListener('resize', () => { if (cam) zet(); });
