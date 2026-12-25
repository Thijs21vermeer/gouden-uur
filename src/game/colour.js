// Mixing hair dye the way paint mixes (absorption adds up), so yellow and blue give green and black takes over quickly.
export const TUBES = {
  licht: [.93, .81, .56], honing: [.83, .58, .27], koper: [.74, .33, .12], kastanje: [.38, .18, .09], bruin: [.22, .13, .08], zwart: [.06, .05, .06],
  roze: [.95, .45, .66], rood: [.72, .07, .11], paars: [.44, .18, .62], blauw: [.13, .3, .74], groen: [.16, .56, .36], zilver: [.75, .76, .81], blondeer: [.97, .95, .9],
};
export const NATURAL = ['licht', 'honing', 'koper', 'kastanje', 'bruin', 'zwart'], FASHION = ['roze', 'rood', 'paars', 'blauw', 'groen', 'zilver'];
export const MAX_PARTS = 10;
const lin = v => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), srgb = v => (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055);
const ks = r => { const x = Math.min(.995, Math.max(.004, lin(r))); return (1 - x) ** 2 / (2 * x); }, unks = k => srgb(1 + k - Math.sqrt(k * k + 2 * k));
export const parts = b => Object.values(b.parts).reduce((a, x) => a + x, 0);
export const pigment = b => parts(b) - (b.parts.blondeer || 0);
export const bleachLevel = b => (parts(b) ? Math.min(1, (b.parts.blondeer || 0) / parts(b) * 1.15) : 0);

// colour in the bowl, 0..1 sRGB
export function mix(b, withBleach = true) {
  let w = 0; const k = [0, 0, 0];
  for (const [n, c] of Object.entries(b.parts)) { if (!c || (n === 'blondeer' && !withBleach)) continue; const s = n === 'zwart' || n === 'bruin' ? .55 : 1; w += c; for (let i = 0; i < 3; i++) k[i] += c * s * ks(TUBES[n][i]); }
  return w ? k.map(x => unks(x / w)) : null;
}
// what the hair turns into: dye on top of what is there; bleach lifts first
export function onHair(base, b, strength = 1) {
  const bl = bleachLevel(b) * strength; let h = base.map((v, i) => v + ([.96, .91, .78][i] - v) * bl * .92);
  const m = mix(b, false); if (!m) return h; const s = strength * (bl ? .55 : 1);
  return h.map((v, i) => unks(ks(v) * (1 - .45 * s) + ks(m[i]) * .9 * s));
}
export const css = c => `rgb(${c.map(v => Math.round(Math.min(1, Math.max(0, v)) * 255)).join(' ')})`;

const REF = { platinum: [.93, .9, .82], light: [.88, .77, .55], honey: [.76, .56, .31], darkblond: [.58, .45, .29], copper: [.68, .33, .14], auburn: [.42, .16, .1], chestnut: [.34, .19, .11], brown: [.3, .2, .13], dark: [.17, .11, .08], black: [.05, .045, .05], red: [.65, .07, .09], pink: [.9, .48, .62], peach: [.93, .62, .47], purple: [.38, .16, .5], lilac: [.72, .58, .82], blue: [.14, .28, .62], ice: [.6, .75, .87], green: [.2, .48, .3], mint: [.6, .84, .7], silver: [.7, .7, .74], yellow: [.93, .82, .25] };
const lab = c => { const [r, g, b] = c.map(v => lin(Math.min(1, Math.max(0, v)))); const l = Math.cbrt(.4122 * r + .5363 * g + .0515 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .63 * b); return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s]; };
export const dist = (a, b) => { const x = lab(a), y = lab(b); return Math.hypot(x[0] - y[0], (x[1] - y[1]) * 1.6, (x[2] - y[2]) * 1.6); };
// shades that people call by one name but that cover a wide range get a second example
const MORE = [['copper', [.8, .47, .27]], ['copper', [.86, .5, .3]]];
// `called`: the name that was on the bowl. As long as the hair is about that colour it keeps that name.
// Dye on dark hair. It does not get lighter without bleach, but it does turn warm (`glow`), blue (`ink`) or cool (`ash`), and she asked for no more than that.
const DEEP = { glow: new Set(['black', 'dark', 'brown']), ink: new Set(['black', 'dark']), ash: new Set(['dark', 'brown']) };
const tint = m => (WARM.has(m) ? 'glow' : m === 'blue' || m === 'ice' ? 'ink' : m === 'silver' ? 'ash' : null);
export function shadeName(c, called) { let best = 'light', d = 9; for (const [n, r] of [...Object.entries(REF), ...MORE]) { const e = dist(c, r); if (e < d) { d = e; best = n; } } if (DEEP[called]) return DEEP[called].has(best) ? called : best; if (called && called !== best) { const e = Math.min(...[...Object.entries(REF), ...MORE].filter(x => x[0] === called).map(x => dist(c, x[1]))); if (e < d + .06) return called; } return best === 'green' && c[2] > c[1] ? 'blue' : best === 'mint' && c[2] > c[1] ? 'ice' : best; }   // blue on blond hair turns towards sea blue: people still call that blue
// one name for the dye, on the bowl and afterwards: what it becomes on her hair
export const bowlName = (base, b) => { const own = shadeName(mix(b)), s = shadeName(onHair(base, b), own), m = mix(b, false), k = m && tint(shadeName(m)); return k && DEEP[k].has(s) ? k : s; };
export const BOLD = new Set(['red', 'pink', 'peach', 'purple', 'lilac', 'blue', 'ice', 'green', 'mint', 'silver', 'yellow']);
export const WARM = new Set(['honey', 'copper', 'auburn', 'chestnut', 'red', 'peach', 'glow']);
export const COOL = new Set(['silver', 'ice', 'platinum', 'blue', 'black', 'ink', 'ash']);
/** The shades that go with a wish: { colour: 'warm' | 'cool' }. */
export const asked = W => (W.colour === 'cool' ? COOL : WARM);
