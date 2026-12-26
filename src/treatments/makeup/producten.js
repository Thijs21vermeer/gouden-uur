// What lies on the make-up table: every product with its pans (name, colour, finish), and how its brush behaves. Colours are what one sees (sRGB).
//   PANS[tool] = [{ name: 'Naakt', pans: [[id, name, '#rrggbb', finish?], ...] }, ...]      BRUSH[tool] = what look/makeup.js gets in begin()

/** How a colour dries up. gloss: a wet coat; metal: shines in its own colour; glitter: loose flakes; matt: takes the shine of the skin away. */
export const FINISH = {
  mat: { name: 'Mat', gloss: 0, metal: 0, glitter: 0, matt: 0.92 }, creme: { name: 'Crème', gloss: 0.22, metal: 0, glitter: 0, matt: 0.15 }, satijn: { name: 'Satijn', gloss: 0.10, metal: 0.34, glitter: 0, matt: 0.25 },
  metallic: { name: 'Metallic', gloss: 0.16, metal: 0.92, glitter: 0.05, matt: 0 }, glitter: { name: 'Glitter', gloss: 0.10, metal: 0.45, glitter: 0.95, matt: 0 }, lak: { name: 'Lak', gloss: 1, metal: 0, glitter: 0, matt: 0 }, natuur: { name: 'Natuurlijk', gloss: 0.05, metal: 0, glitter: 0, matt: 0.35 }, glans: { name: 'Stralend', gloss: 0.30, metal: 0.06, glitter: 0, matt: 0 }
};
export const keuze = (...l) => l.map(id => ({ id, name: FINISH[id].name }));

// ---- skin shades: twelve depths, each warm, neutral and cool. Between two real ones the colour runs on, so that everybody has a match.
const DIEP = [['Porselein', '#f3d9c6'], ['Ivoor', '#edccb4'], ['Schelp', '#e6bfa3'], ['Zand', '#dcb092'], ['Beige', '#d09f7f'], ['Honing', '#c28e6c'], ['Amber', '#b07a58'], ['Karamel', '#9b6747'], ['Kastanje', '#845439'], ['Hazelnoot', '#6d432d'], ['Espresso', '#553324'], ['Ebben', '#40261c']], TOON = { warm: ['warm', [1.02, 1.0, 0.90]], neutraal: ['neutraal', [1, 1, 1]], koel: ['koel', [1.0, 0.975, 1.045]] };
export const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), hex = c => '#' + c.map(v => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('');
const tint = (h, k) => hex(rgb(h).map((v, i) => v * k[i]));
export const HUID = Object.entries(TOON).flatMap(([t, [n, k]]) => DIEP.map(([name, c], i) => ({ id: `${t}${i}`, name: `${name} ${n}`, colour: tint(c, k), toon: t, diep: i })));
const KAAL = HUID.map(h => rgb(h.colour));
/** The shades are tuned to who sits here: the one nearest to her skin becomes exactly her skin, and those around it move along, less the further they are. Gives that shade. */
export function stem(c) { HUID.forEach((h, i) => { h.colour = hex(KAAL[i]); }); const eigen = past(c), was = rgb(eigen.colour); HUID.forEach((h, i) => { const k = Math.exp(-(((h.diep - eigen.diep) / 3) ** 2)) * (h.toon === eigen.toon ? 1 : 0.8); h.colour = hex(KAAL[i].map((v, e) => v + (c[e] - was[e]) * k)); }); return eigen; }
export const huid = id => HUID.find(h => h.id === id) || HUID[16];
/** The shade that disappears on this skin (sRGB [r, g, b]): nearest in lightness first, then in warmth. */
export function past(c) { const f = c => { const l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; return [l, (c[0] - c[2]) / l, (c[0] - c[1]) / l]; }, a = f(c); let b = null, d = 9; for (const h of HUID) { const q = f(rgb(h.colour)), e = Math.abs(q[0] - a[0]) * 2.2 + Math.abs(q[1] - a[1]) * 0.35 + Math.abs(q[2] - a[2]) * 0.35; if (e < d) { d = e; b = h; } } return b; }
/** Her own row of foundations: from one lighter to two darker, in the three tones; the rest lies behind it. */
const rij = (h, l, u) => HUID.filter(x => x.diep >= Math.max(0, h.diep + l) && x.diep <= Math.min(11, h.diep + u)).sort((a, b) => a.diep - b.diep || Object.keys(TOON).indexOf(a.toon) - Object.keys(TOON).indexOf(b.toon)).map(x => [x.id, x.name, x.colour]);
const alles = HUID.filter(h => h.toon === 'neutraal').map(x => [x.id, x.name, x.colour]);
export const huidRijen = (h, licht = 0) => [{ name: 'Voor deze huid', pans: rij({ diep: Math.min(10, Math.max(1, h.diep - licht)) }, -1, 1) }, { name: 'Alle tinten', pans: alles }];
const mix = (a, b, k) => hex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * k));

// ---- colour
const OOG = [
  { name: 'Naakt', pans: [['roomwit', 'Roomwit', '#efe2d2'], ['perzikhuid', 'Perzik', '#dfae8f'], ['taupe', 'Taupe', '#a58674'], ['kaneel', 'Kaneel', '#a5694a'], ['cacao', 'Cacao', '#6e4634'], ['mokka', 'Mokka', '#4a2f26'], ['espresso', 'Espresso', '#2c1c18'], ['houtskool', 'Houtskool', '#26252a'], ['roest', 'Roest', '#8f4125'], ['mauve', 'Mauve', '#8d6570']] },
  { name: 'Metaal', pans: [['champagne', 'Champagne', '#ecd0a8', 'metallic'], ['rosegoud', 'Roségoud', '#d99a80', 'metallic'], ['goud', 'Oud goud', '#c8963e', 'metallic'], ['koper', 'Koper', '#b1613a', 'metallic'], ['brons', 'Brons', '#7d5030', 'metallic'], ['maanlicht', 'Maanlicht', '#dcdde2', 'metallic'], ['staal', 'Staal', '#7d838d', 'metallic'], ['pauw', 'Pauw', '#1f6f73', 'metallic'], ['amethist', 'Amethist', '#7a4a8c', 'metallic'], ['smaragd', 'Smaragd', '#1c6a47', 'metallic']] },
  { name: 'Kleur', pans: [['zonnebloem', 'Zonnebloem', '#f0b41e'], ['mandarijn', 'Mandarijn', '#e8702a'], ['koraal', 'Koraal', '#ea6a5a'], ['fuchsia', 'Fuchsia', '#cf2a78'], ['druif', 'Druif', '#6b2a7e'], ['kobalt', 'Kobalt', '#1f3fae'], ['hemel', 'Hemelsblauw', '#6fb4e2'], ['turkoois', 'Turkoois', '#16a39a'], ['gras', 'Grasgroen', '#3f8f3a'], ['wit', 'Wit', '#f7f5f0']] },
  { name: 'Glitter', pans: [['g_goud', 'Goudregen', '#e5b44f', 'glitter'], ['g_zilver', 'Sterrenstof', '#e3e6ee', 'glitter'], ['g_roze', 'Roze maan', '#efa1b6', 'glitter'], ['g_ijs', 'IJskristal', '#c5e2f4', 'glitter'], ['g_paars', 'Middernacht', '#7c62b8', 'glitter']] }
];
const LIP = [
  { name: 'Nude', pans: [['beige', 'Beige', '#c08a74'], ['nude', 'Nude', '#b4746a'], ['karamelroze', 'Karamel', '#a9614e'], ['oudroze', 'Oudroze', '#b0606c'], ['rozenhout', 'Rozenhout', '#954a4b'], ['kaneelbruin', 'Kaneel', '#8a4233'], ['chocola', 'Chocola', '#5f2c25']] },
  { name: 'Roze', pans: [['suiker', 'Suikerroze', '#ea9db2'], ['pioen', 'Pioenroos', '#d8638a'], ['framboos', 'Framboos', '#b8325f'], ['fuchsia', 'Fuchsia', '#cc1c74'], ['koraal', 'Koraal', '#e4614f'], ['perzik', 'Perzik', '#e68b70']] },
  { name: 'Rood', pans: [['klassiek', 'Klassiek rood', '#ad1420'], ['robijn', 'Robijn', '#8e0f26'], ['kers', 'Kers', '#a30d2f'], ['tomaat', 'Tomaat', '#c92a18'], ['baksteen', 'Baksteen', '#8f2a1c'], ['bordeaux', 'Bordeaux', '#5e1020']] },
  { name: 'Donker en bont', pans: [['pruim', 'Pruim', '#4c1836'], ['zwartkers', 'Zwarte kers', '#2e0d16'], ['inkt', 'Inkt', '#17131a'], ['violet', 'Violet', '#64338a'], ['nacht', 'Nachtblauw', '#1f2d66'], ['goud', 'Goud', '#c99540', 'metallic'], ['koper', 'Koper', '#a85a38', 'metallic']] }
];
export const VERF = [
  { name: 'Basis', pans: [['wit', 'Wit', '#f6f4ef'], ['zwart', 'Zwart', '#121114'], ['rood', 'Rood', '#c4161c'], ['oranje', 'Oranje', '#ee7414'], ['geel', 'Geel', '#f7cb16'], ['groen', 'Groen', '#1f9a3c'], ['blauw', 'Blauw', '#1450b8'], ['paars', 'Paars', '#6a2c93'], ['roze', 'Roze', '#f0699c'], ['bruin', 'Bruin', '#5b3420']] },
  { name: 'Zacht', pans: [['zand', 'Zand', '#dcae72'], ['zalm', 'Zalm', '#f0a48c'], ['lila', 'Lila', '#b99ad6'], ['mint', 'Mint', '#9bd6bd'], ['ijs', 'IJsblauw', '#a9d5ee'], ['citroen', 'Citroen', '#f8ea86'], ['grijs', 'Grijs', '#8f9096'], ['turkoois', 'Turkoois', '#17a8a4'], ['wijn', 'Wijnrood', '#6d1226'], ['nacht', 'Nacht', '#141c45']] },
  { name: 'Metaal', pans: [['goud', 'Goud', '#d0a03c', 'metallic'], ['zilver', 'Zilver', '#cfd3da', 'metallic'], ['koper', 'Koper', '#b9683f', 'metallic'], ['parel', 'Parelmoer', '#ecdfe6', 'metallic'], ['pauw', 'Pauw', '#17727c', 'metallic']] }
];
const GLIT = [{ name: 'Glitter', pans: [['goud', 'Goud', '#e8b64c', 'glitter'], ['zilver', 'Zilver', '#e4e7ef', 'glitter'], ['rose', 'Rosé', '#f0a78f', 'glitter'], ['roze', 'Roze', '#ee7fa6', 'glitter'], ['rood', 'Rood', '#d42a35', 'glitter'], ['paars', 'Paars', '#8c62c4', 'glitter'], ['blauw', 'Blauw', '#3f74d6', 'glitter'], ['turkoois', 'Turkoois', '#2cb8b0', 'glitter'], ['groen', 'Groen', '#35a04f', 'glitter'], ['zwart', 'Zwart', '#2a2830', 'glitter']] }];
const FOLIE = [{ name: 'Folie', pans: [['goud', 'Bladgoud', '#dcae4a', 'metallic'], ['zilver', 'Bladzilver', '#dfe2e8', 'metallic'], ['rose', 'Roségoud', '#d99a82', 'metallic'], ['koper', 'Koper', '#bb6a43', 'metallic']] }];
const STEEN = [{ name: 'Steentjes', pans: [['helder', 'Helder', '#f4f7fb', 'lak'], ['champagne', 'Champagne', '#eccf9e', 'lak'], ['roze', 'Roze', '#ef8fb0', 'lak'], ['robijn', 'Robijn', '#b3122e', 'lak'], ['amethist', 'Amethist', '#8752b8', 'lak'], ['saffier', 'Saffier', '#2a55c2', 'lak'], ['aqua', 'Aqua', '#6fd0dc', 'lak'], ['smaragd', 'Smaragd', '#138a56', 'lak'], ['git', 'Git', '#17161b', 'lak'], ['parel', 'Parel', '#f3e9df', 'creme']] }];

/** The pans of a tool. huid: her own skin shade (past), for what has to go with it. */
export function pannen(tool, h) {
  const d = h.colour, licht = h.diep < 4, diep = h.diep > 7;
  return {
    foundation: () => huidRijen(h), test: () => huidRijen(h), concealer: () => huidRijen(h, 1),
    corrector: () => [{ name: 'Kleurcorrectie', pans: [['groen', 'Groen: tegen rood', '#a9c79a'], ['perzik', 'Perzik: tegen kringen', diep ? '#d0703f' : '#eba987'], ['lila', 'Lila: tegen geel', '#c3b1d8'], ['geel', 'Geel: tegen paars', '#ecd598']] }],
    poeder: () => [{ name: 'Poeder', pans: [['door', 'Doorschijnend', mix(d, '#ffffff', 0.35)], ['banaan', 'Banaan', mix(d, '#f2d58c', 0.5)], ['roos', 'Zachtroze', mix(d, '#f3bcc0', 0.42)], ['huid', 'Huidkleur', d], ['zon', 'Zonnig', mix(d, '#a8683c', 0.35)]] }],
    contour: () => [{ name: 'Contour', pans: [['schaduw', 'Schaduw', mix(d, '#4a3630', 0.42)], ['taupe', 'Taupe', mix(d, '#5a4a48', 0.52)], ['koel', 'Koel bruin', mix(d, '#3b2a2a', 0.60)], ['warm', 'Warm bruin', mix(d, '#5e331c', 0.50)], ['diep', 'Diep', mix(d, '#22140f', 0.66)]] }],
    bronzer: () => [{ name: 'Bronzer', pans: [['strand', 'Strand', mix(d, '#b56a35', 0.42)], ['zon', 'Zongekust', mix(d, '#a0532a', 0.52)], ['terra', 'Terracotta', mix(d, '#8f3f20', 0.60)], ['goud', 'Gouden gloed', mix(d, '#b8783a', 0.55), 'satijn'], ['laat', 'Late zomer', mix(d, '#5b2a14', 0.58)]] }],
    blos: () => [{ name: 'Blos', pans: [['perzik', 'Perzik', '#ea9474'], ['abrikoos', 'Abrikoos', '#e0774c'], ['roos', 'Roos', '#e2788a'], ['pioen', 'Pioen', '#d4567a'], ['bes', 'Bes', '#a93a5c'], ['wijn', 'Wijn', '#84243f'], ['baksteen', 'Baksteen', '#b1523c'], ['koraal', 'Koraal', '#ec6a5c'], ['pruim', 'Pruim', '#7c3355'], ['rosegoud', 'Roségoud', '#e29a86', 'satijn']] }],
    highlighter: () => [{ name: 'Highlighter', pans: [['champagne', 'Champagne', '#f3d9b4', 'metallic'], ['parel', 'Parel', '#f3e6e2', 'metallic'], ['goud', 'Goud', '#e4b766', 'metallic'], ['roze', 'Rozenkwarts', '#f0bcb8', 'metallic'], ['brons', 'Brons', '#c4854f', 'metallic'], ['ijs', 'IJs', '#dfe8f3', 'metallic'], ['lila', 'Lila gloed', '#d9c4e8', 'metallic'], ['room', 'Zachte glans', mix(d, '#ffffff', 0.45), 'satijn']] }],
    wenkbrauw: () => [{ name: 'Wenkbrauwen', pans: [['blond', 'Blond', '#a4835e'], ['asblond', 'Asblond', '#857260'], ['rood', 'Kastanje', '#7d4a2d'], ['lichtbruin', 'Lichtbruin', '#6f503a'], ['bruin', 'Bruin', '#4c3526'], ['donker', 'Donkerbruin', '#33241c'], ['zwart', 'Zachtzwart', '#201a19'], ['grijs', 'Grijs', '#77736f']] }],
    oogschaduw: () => OOG, potlood: () => [{ name: 'Potlood', pans: [['zwart', 'Zwart', '#141216'], ['bruin', 'Donkerbruin', '#38231b'], ['nude', 'Nude', '#ecc9ae'], ['wit', 'Wit', '#f6f2ec'], ['marine', 'Marine', '#1c2750'], ['groen', 'Olijf', '#3d4a26'], ['aubergine', 'Aubergine', '#401f3a'], ['goud', 'Goud', '#c79a48', 'metallic'], ['turkoois', 'Turkoois', '#118f8f'], ['bordeaux', 'Bordeaux', '#5a1a26']] }],
    eyeliner: () => [{ name: 'Eyeliner', pans: [['zwart', 'Zwart', '#0b0a0c', 'lak'], ['bruin', 'Bruin', '#2f1c14', 'lak'], ['wit', 'Wit', '#f6f4f0', 'mat'], ['blauw', 'Kobalt', '#1634a8', 'mat'], ['groen', 'Smaragd', '#0c6a4c', 'mat'], ['roze', 'Neonroze', '#f0408c', 'mat'], ['goud', 'Vloeibaar goud', '#cf9f3e', 'metallic'], ['zilver', 'Vloeibaar zilver', '#d3d7de', 'metallic']] }],
    liplijn: () => LIP.slice(0, 3).map(r => ({ name: r.name, pans: r.pans.map(([i, n, c]) => [i, n, mix(c, '#2a0c10', 0.18)]) })), lippenstift: () => LIP,
    gloss: () => [{ name: 'Gloss', pans: [['helder', 'Helder', '#f6e4e0', 'lak'], ['roze', 'Rozenblaadje', '#ec9aa8', 'lak'], ['perzik', 'Perzik', '#ef9f80', 'lak'], ['kers', 'Kers', '#a81830', 'lak'], ['karamel', 'Karamel', '#b06a4a', 'lak'], ['parelmoer', 'Parelmoer', '#f0d6dc', 'metallic'], ['goud', 'Goudstof', '#e6bd78', 'glitter']] }],
    penseel: () => VERF, plat: () => VERF, sponsje: () => VERF, airbrush: () => VERF, glitter: () => GLIT, folie: () => FOLIE, steentje: () => STEEN,
    sproeten: () => [{ name: 'Sproeten', pans: [['licht', 'Licht', mix(d, '#7a3f1f', licht ? 0.42 : 0.5)], ['warm', 'Warm', mix(d, '#6a2e14', 0.6)], ['donker', 'Donker', mix(d, '#2e150c', 0.7)]] }],
    vlekje: () => [{ name: 'Schoonheidsvlekje', pans: [['bruin', 'Bruin', '#3a2016'], ['zwart', 'Zwart', '#171113'], ['warm', 'Warm', '#5c3018']] }],
    balm: () => [{ name: 'Balsem', pans: [['helder', 'Helder', '#f3dcd2', 'glans'], ['roze', 'Zweempje roze', '#dd8a8c', 'glans']] }]
  }[tool]?.() || null;
}

// ---- the brushes. r: metres (setting Maat is a share of [least, most]); cover: at setting Sterkte 1; soms: extra in the look of the stroke
export const BRUSH = {
  creme: { product: 'creme', kind: 'vinger', r: [0.010, 0.022], hard: 0.1, cover: 0.9, finish: 'glans', clip: 'skin' }, primer: { product: 'primer', kind: 'vinger', r: [0.010, 0.020], hard: 0.1, cover: 0.9, finish: 'satijn', clip: 'skin' }, balm: { product: 'balm', kind: 'vinger', r: [0.004, 0.008], hard: 0.3, cover: 0.7, finish: 'glans', clip: 'lips' },
  foundation: { product: 'foundation', kind: 'plat', r: [0.008, 0.018], hard: 0.35, cover: 0.85, finish: 'natuur', clip: 'skin' }, corrector: { product: 'corrector', kind: 'vinger', r: [0.0035, 0.009], hard: 0.15, cover: 0.6, finish: 'natuur', clip: 'skin' }, concealer: { product: 'concealer', kind: 'vinger', r: [0.0025, 0.009], hard: 0.15, cover: 0.85, finish: 'natuur', clip: 'skin' }, poeder: { product: 'poeder', kind: 'pluizig', r: [0.012, 0.026], hard: 0, cover: 0.55, finish: 'mat', clip: 'skin' },
  contour: { product: 'contour', kind: 'pluizig', r: [0.005, 0.014], hard: 0.05, cover: 0.6, finish: 'mat', clip: 'skin' }, bronzer: { product: 'bronzer', kind: 'pluizig', r: [0.010, 0.024], hard: 0, cover: 0.5, finish: 'mat', clip: 'skin' }, blos: { product: 'blos', kind: 'pluizig', r: [0.008, 0.020], hard: 0, cover: 0.6, finish: 'mat', clip: 'skin' }, highlighter: { product: 'highlighter', kind: 'pluizig', r: [0.003, 0.011], hard: 0.05, cover: 0.6, finish: 'metallic', clip: 'skin' },
  wenkbrauw: { product: 'wenkbrauw', kind: 'punt', r: [0.00018, 0.0006], hard: 0.7, cover: 0.8, finish: 'mat' }, brauwpoeder: { product: 'wenkbrauw', kind: 'pluizig', r: [0.0014, 0.0040], hard: 0.1, cover: 0.55, finish: 'mat' }, browgel: { product: 'browgel', kind: 'rond', r: [0.003, 0.006], hard: 0.2, cover: 0.5, finish: 'glans' },
  oogschaduw: { product: 'oogschaduw', kind: 'pluizig', r: [0.0018, 0.0090], hard: 0.1, cover: 0.75, finish: 'mat' }, potlood: { product: 'potlood', kind: 'punt', r: [0.0003, 0.0011], hard: 0.45, cover: 0.85, finish: 'creme' }, eyeliner: { product: 'eyeliner', kind: 'punt', r: [0.0002, 0.0012], hard: 0.9, cover: 1, finish: 'lak' },
  liplijn: { product: 'liplijn', kind: 'punt', r: [0.0004, 0.0012], hard: 0.6, cover: 0.85, finish: 'mat' }, lippenstift: { product: 'lippenstift', kind: 'rond', r: [0.0016, 0.0050], hard: 0.55, cover: 0.95, finish: 'creme' }, gloss: { product: 'gloss', kind: 'rond', r: [0.0020, 0.0055], hard: 0.4, cover: 0.45, finish: 'lak' },
  penseel: { product: 'schmink', kind: 'punt', r: [0.0004, 0.0030], hard: 0.85, cover: 1, finish: 'mat' }, plat: { product: 'schmink', kind: 'plat', r: [0.003, 0.012], hard: 0.7, cover: 0.95, finish: 'mat' }, sponsje: { product: 'schmink', kind: 'spons', r: [0.006, 0.022], hard: 0.15, cover: 0.75, finish: 'mat' }, airbrush: { product: 'airbrush', kind: 'spray', r: [0.003, 0.022], hard: 0, cover: 0.9, finish: 'mat' }, glitter: { product: 'glitter', kind: 'spray', r: [0.003, 0.014], hard: 0, cover: 0.85, finish: 'glitter' },
  sproeten: { product: 'sproet', kind: 'punt', r: [0.0003, 0.0010], hard: 0.35, cover: 0.8, finish: 'natuur' }, vlekje: { product: 'vlekje', kind: 'punt', r: [0.0005, 0.0014], hard: 0.6, cover: 0.95, finish: 'natuur' },
  test: { product: 'foundation', kind: 'plat', r: [0.0025, 0.006], hard: 0.35, cover: 0.95, finish: 'natuur', clip: 'skin' },
  blend: { kind: 'veeg', r: [0.0025, 0.014], hard: 0.05, cover: 0.7 }, remover: { kind: 'wis', r: [0.0135, 0.0135], hard: 0.6, cover: 1 }, wattenstaaf: { kind: 'wis', r: [0.0009, 0.0024], hard: 0.85, cover: 1 }
};
