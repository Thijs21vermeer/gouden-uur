// The kinds of spots: what they look like, how they feel, what comes out, and the small chain of handling that goes with them.
// Lengths in metres, times in seconds. `look` are the fields of look.client.skin.bumps.
//   ver, naar: how far away the camera stands, and how far the middle of the picture moves from the spot to the middle of her face
//   druk: need = seconds until it gives way, flow = seconds that it keeps coming, greep = from the spot to each fingertip (the spot stays in sight),
//         bol = how much the skin rises, tweede = where in the flow (0..1) it gives way once more
//   bloed: druppel = radius of the bead, loop = how far a thread may run, hoeveel = how much comes (1 = all that it can), wacht = seconds until it starts, na = it may bleed again later
//   zeer: how much it hurts, 0..1.   irri: how red her skin round it stays.   rust: how far it calms down today: after squeezing skin stays red and a little thick
//   stof: see Matter; lengte = all that is in it, tint = colour of the firm front
//         drop = how much thicker the first drop is than the thread, eind = the last bit is thin moisture, week = how soft it gets where it lies (0..1)
const CREME = { colour: 0xf8f0dc, radius: 0.00033, lengte: 0.021, plug: 0.0015, drop: 1.95, tint: [0.90, 0.76, 0.50], eind: true, week: 1, wander: 0.9, helling: 0.9, lumps: 0.07, weight: 0.15, firm: 0.05, stiff: 0.20, creep: 0.12, grip: 0.40 };
export const SOORTEN = {
  puistje: {
    naam: 'Puistje', nu: 'Nu dit puistje', keten: ['ontsmet', 'druk', 'veeg', 'kalm'], zeer: 0.42, irri: 0.48, rust: 0.34, ver: 0.165, naar: 0.24, bloed: { druppel: 0.00130, loop: 0.0036, hoeveel: 0.72, wacht: 0.15, na: true }, label: 'Houd ingedrukt', tekst: 'Druk met je vingers tot het puistje loslaat.',
    look: { radius: 0.0037, height: 0.00125, head: 0.00130, dome: 0.60, core: 0xffe8cc, red: 0.72, gloss: 0.62, hole: 0.00046 },
    druk: { need: 1.1, resist: 0.7, flow: 3.2, size: 0.5, diep: 0.0034, greep: 0.0098, bol: 0.9, burst: 0.12, tweede: [0.80], golf: [3, 0.30] }, stof: { ...CREME, afstand: 0.0024, lees: 0.0042, geel: 0.003 }
  },
  bult: {
    naam: 'Dikke bult', nu: 'Nu deze dikke bult', keten: ['warm', 'druk', 'veeg', 'kalm', 'pleister'], zeer: 0.95, irri: 0.66, rust: 0.28, ver: 0.215, naar: 0.40, bloed: { druppel: 0.00235, loop: 0.0125, hoeveel: 1.35, wacht: 0 }, label: 'Lang ingedrukt houden', tekst: 'Druk lang met je vingers. Deze zit diep.',
    look: { radius: 0.0062, height: 0.0021, head: 0.0011, dome: 0.34, core: 0xf6cfae, red: 0.92, gloss: 0.80, hole: 0.00066, deep: 0.45 },
    stroom: 'huid_flow_dik', druk: { need: 1.9, resist: 0.85, flow: 5.6, size: 1, diep: 0.0038, greep: 0.0128, bol: 0.6, burst: 0.09, tweede: [0.36, 0.62, 0.86], golf: [7, 0.62] }, stof: { ...CREME, radius: 0.00050, lengte: 0.072, plug: 0.0024, drop: 1.7, geel: 0.012, afstand: 0.0048, lees: 0.024, kern: 1.02, helling: 0.7, wander: 0.6, stiff: 0.34, firm: 0.13, creep: 0.26, weight: 0.13 }
  },
  meeeter: {
    naam: 'Mee-eter', nu: 'Nu deze mee-eter', meer: 'Nu deze mee-eters', keten: ['lus', 'veeg'], zeer: 0.16, irri: 0.30, rust: 0.55, samen: true, label: 'Kort drukken', tekst: 'Zet de lus om de mee-eter en druk kort.',
    look: { radius: 0.0016, height: 0.00022, head: 0, dome: 0, core: 0x34261b, red: 0.16, gloss: 0.1, hole: 0.00046, open: 1, onder: 0xe2c193 }, ver: 0.10,
    stroom: 'huid_flow_droog', druk: { need: 0.4, resist: 0.5, flow: 0.75, size: 0, diep: 0.0008, greep: 0.0030, bol: 1.2, burst: 0.25, tweede: [] }, stof: { colour: 0xf4e2bd, radius: 0.00040, lengte: 0.0085, plug: 0.0021, tint: [0.17, 0.115, 0.075], wander: 0.7, lumps: 0.06, weight: 0.05, firm: 0.10, stiff: 0.22, creep: 0.12, grip: 0.97, swell: 0.92, week: 0.25 }
  },
  gerst: {
    naam: 'Gerstekorrel', nu: 'Nu deze gerstekorrel', keten: ['ontsmet', 'druk', 'kalm'], zeer: 0.22, irri: 0.20, rust: 0.55, label: 'Druk tot het pareltje springt', tekst: 'Druk met je vingers tot het pareltje springt.',
    look: { radius: 0.0014, height: 0.00035, head: 0.00086, dome: 0.80, core: 0xfff6e8, red: 0.10, gloss: 0.35, hole: 0.00050 }, ver: 0.11,
    druk: { need: 0.75, resist: 0.9, flow: 0, size: 0, diep: 0.0016, greep: 0.0082, bol: 0.8, give: 'huid_pearl', tweede: [] }, parel: 0.00078
  },
  haartje: {
    naam: 'Ingegroeid haartje', nu: 'Nu dit ingegroeide haartje', nog: ['Bijna los, nog een keer trekken', 'Het zit nog vast, nog een keer trekken'], keten: ['ontsmet', 'pluk', 'kalm'], zeer: 0.62, irri: 0.36, rust: 0.42, naar: 0.22, bloed: { druppel: 0.00062, loop: 0, hoeveel: 0.5, wacht: 0.5 }, label: 'Pak vast en trek rustig', tekst: 'Pak het haartje met het pincet en houd vast.',
    look: { radius: 0.0026, height: 0.00075, head: 0, dome: 0, core: 0xe8b79c, red: 0.55, gloss: 0.55, hole: 0.00026, hair: 1 }, ver: 0.155,
    druk: { need: 0.8, resist: 0.6, flow: 2.4, size: 0, diep: 0.0004, greep: 0.0060, bol: 0.7, give: null, tweede: [] }, haar: 0.026
  }
};
export const KETEN = {
  ontsmet: { naam: 'Ontsmetten', tool: 'ontsmet', eerst: 'ontsmetten', tekst: 'Ontsmet het plekje.' }, warm: { naam: 'Verwarmen', tool: 'warm', eerst: 'het warme kussentje', tekst: 'Houd het warme kussentje erop tot de huid zacht is.' },
  druk: { naam: 'Drukken', eerst: 'je vingers', tool: 'vingers', vast: true }, lus: { naam: 'Lus', eerst: 'de lus', tool: 'lus', vast: true }, pluk: { naam: 'Pakken', eerst: 'het pincet', tool: 'pincet', vast: true },
  veeg: { naam: 'Schoonvegen', tool: 'watje', eerst: 'het watje', tekst: 'Veeg schoon met het watje.' }, kalm: { naam: 'Kalmeren', tool: 'kalm', eerst: 'de lotion', tekst: 'Dep met lotion. Dat verzacht het rood.' }, dep: { naam: 'Deppen', tool: 'watje', eerst: 'het watje', tekst: 'Dit plekje bloedt nog na. Dep het met het watje.' }, pleister: { naam: 'Pleister', tool: 'pleister', eerst: 'de pleister', tekst: 'Plak er een pleister op.' }
};
/** Where they are: kind, x and y in eye distances from the middle between the eyes (her right is -x), size. Per client, by her own problem. */
// In the order in which she shows them: no kind twice in a row (the blackheads sit together), and the big one last.
export const PLEKKEN = {
  fenna: [['puistje', -0.76, -0.72, 1], ['meeeter', -0.09, -0.36, 1], ['meeeter', 0.08, -0.40, 1.1], ['meeeter', -0.01, -0.25, 0.9], ['meeeter', 0.13, -0.28, 0.9], ['gerst', -0.70, -0.34, 1], ['haartje', 0.36, -1.52, 1], ['puistje', 0.20, 0.62, 0.85], ['gerst', 0.66, -0.36, 0.9], ['puistje', -0.24, -1.60, 0.9], ['bult', 0.78, -0.92, 1]],
  // very fair and freckled, three weeks of exams: her forehead and nose first, the big one low on her other cheek
  noor: [['puistje', -0.22, 0.60, 1], ['meeeter', 0.10, -0.38, 1.1], ['meeeter', -0.08, -0.40, 1], ['meeeter', 0.02, -0.26, 0.9], ['gerst', 0.68, -0.35, 1], ['puistje', 0.74, -0.78, 1], ['gerst', -0.66, -0.37, 0.9], ['puistje', 0.24, -1.58, 0.9], ['haartje', -0.34, -1.51, 1], ['puistje', 0.30, 0.66, 0.8], ['bult', -0.76, -0.90, 1]],
  // full brows and a low hairline: the one on her forehead sits right between her brows, free of the wrap
  elif: [['puistje', 0.09, 0.44, 0.9], ['meeeter', -0.10, -0.37, 1], ['meeeter', 0.09, -0.39, 1.1], ['meeeter', 0.0, -0.24, 0.9], ['gerst', -0.65, -0.36, 1], ['puistje', -0.74, -0.80, 1], ['haartje', 0.30, -1.53, 1], ['gerst', 0.68, -0.35, 0.9], ['bult', 0.76, -0.88, 0.9]],
  // a cook, long evenings over the pans: his nose above all
  daan: [['meeeter', -0.12, -0.38, 1.1], ['meeeter', 0.10, -0.40, 1.1], ['meeeter', 0.0, -0.26, 1], ['meeeter', 0.14, -0.27, 0.9], ['meeeter', -0.14, -0.25, 0.9], ['meeeter', 0.02, -0.42, 1], ['puistje', 0.09, 0.44, 0.9], ['haartje', -0.38, -1.54, 1], ['haartje', 0.30, -1.58, 1], ['puistje', 0.72, -0.74, 1], ['bult', -0.76, -0.90, 1]],
  // a mask on his nose twelve hours a night, and hairs that grow in under his beard
  omar: [['meeeter', -0.11, -0.38, 1.1], ['meeeter', 0.10, -0.40, 1], ['meeeter', 0.0, -0.26, 1], ['haartje', -0.40, -1.50, 1], ['puistje', 0.09, 0.44, 0.9], ['haartje', 0.34, -1.55, 1], ['meeeter', 0.13, -0.28, 0.9], ['puistje', -0.72, -0.72, 0.9], ['bult', 0.76, -0.88, 0.9]],
  // calm, dry skin; the collar of his uniform rubs under his jaw
  kwame: [['haartje', 0.36, -1.52, 1], ['meeeter', -0.10, -0.38, 1], ['meeeter', 0.11, -0.40, 1.1], ['haartje', -0.34, -1.56, 1.1], ['meeeter', 0.01, -0.26, 0.9], ['puistje', 0.72, -0.74, 0.9], ['haartje', 0.10, -1.60, 0.9], ['bult', -0.74, -0.90, 0.9]],
  // wind and rain for twenty-five years: little pearls, and red on the cheeks
  sven: [['gerst', -0.66, -0.36, 1], ['meeeter', 0.10, -0.38, 1.1], ['meeeter', -0.09, -0.40, 1], ['puistje', 0.72, -0.72, 1], ['gerst', 0.65, -0.35, 1], ['meeeter', 0.02, -0.26, 1], ['gerst', 0.73, -0.41, 0.9], ['puistje', -0.70, -0.78, 0.9], ['haartje', 0.32, -1.54, 1]],
  // twenty-four, sweets and too little sleep before a deadline
  hiro: [['puistje', -0.22, 0.58, 1], ['meeeter', 0.09, -0.38, 1], ['meeeter', -0.08, -0.40, 1], ['puistje', 0.72, -0.76, 1], ['meeeter', 0.0, -0.26, 0.9], ['puistje', -0.70, -0.70, 1], ['gerst', 0.66, -0.36, 0.9], ['puistje', 0.18, -1.50, 0.9], ['bult', -0.76, -0.92, 1]],
  // mature, calm skin: little pearls under her eyes, hardly anything red
  ingrid: [['gerst', -0.66, -0.36, 1], ['gerst', 0.64, -0.35, 1], ['gerst', 0.72, -0.40, 0.9], ['meeeter', -0.09, -0.36, 1], ['meeeter', 0.09, -0.38, 1], ['gerst', -0.74, -0.41, 0.9], ['puistje', 0.68, -0.76, 0.8]],
  zola: [['meeeter', 0.11, -0.37, 1], ['meeeter', -0.09, -0.40, 1.1], ['meeeter', 0.01, -0.26, 0.9], ['puistje', -0.72, -0.74, 0.9], ['gerst', 0.66, -0.36, 1], ['haartje', 0.32, -1.52, 1], ['bult', 0.74, -0.88, 0.9]],
  // rosy cheeks, and the warmth of the oven every morning
  lotte: [['puistje', 0.72, -0.72, 1], ['puistje', -0.68, -0.78, 0.9], ['meeeter', 0.10, -0.37, 1], ['meeeter', -0.08, -0.40, 1], ['gerst', -0.67, -0.36, 1], ['puistje', 0.09, 0.44, 0.8], ['gerst', 0.65, -0.35, 0.9], ['puistje', -0.22, -1.58, 0.9], ['bult', -0.78, -0.92, 0.9]],
  '*': [['puistje', -0.70, -0.70, 1], ['meeeter', -0.09, -0.36, 1], ['meeeter', 0.08, -0.40, 1.1], ['meeeter', 0.0, -0.25, 0.9], ['gerst', 0.64, -0.36, 1], ['haartje', 0.34, -1.50, 1], ['puistje', 0.10, 0.44, 0.9], ['bult', 0.74, -0.90, 0.9]]
};
PLEKKEN.amara = PLEKKEN['*'].map(p => p[0] === 'haartje' ? ['haartje', 0.34, -1.28, 1] : p);   // her chin is shorter

/** What she says when it hurts: now and then, never at every spot. The first sound is also heard. `stem`: which one. */
export const PIJN = {
  los: [['Auw!', 'au'], ['Au!', 'au'], ['Ai!', 'ai'], ['Au. Die voelde ik.', 'au']], bult: [['Auw, auw, auw!', 'auau'], ['Auw! Die zit diep.', 'au'], ['Au! Is hij er al uit?', 'au']], nog: [['Au, au, au!', 'auau'], ['Oef.', 'oef'], ['Ai, nog meer?', 'ai']],
  haartje: [['Au! Dat trekt.', 'au'], ['Ai! Die zat vast.', 'ai']], klaar: [['Pff. Die is eruit.'], ['Hè hè. Dat lucht op.'], ['Oké. Gaat wel weer.']], dep: [['Bloedt het nog?'], ['Zacht, hoor.'], ['Dat prikt een beetje.']]
};
