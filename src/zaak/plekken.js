// The one table of places for hall and salon. Metres, the axes of assets/salon.glb; on the floor a point is [x, z].
// Checked against the real meshes by blender/zaak/controle.py.

/** Radius of a body on the floor: LOOPT is already this much smaller than the rooms, BOTS are not. */
export const STRAAL = 0.22;

/**
 * p     where they stand; for a seat: the floor under the hips
 * kijk  the way they face in degrees: 0 = +z, 90 = +x, 180 = -z, 270 = -x
 * zit   height of the seat (its top, not pressed in), or null
 * voor  for a seat: about the point from which they sit down and to which they stand up (mens.js works it out for every body: voorPunt)
 * Of a seat, seen from p along kijk and measured on the mesh: achter: how far back the backrest begins (at the height of the hips), rand: how far to the front edge, helling: how far her back leans to rest against it (degrees),
 * zink: how deep one sinks in, arm: { h, b, d } top of the armrest, how far aside and how far forward the hand lies, voet: { d, h, th } the footrest: ankle forward, its height and slope,
 * in: { sta, kijk, zit } for a seat you do not get into from the front: where she stands, which way she faces, where her hips come down first; lig: lying: p head (its joint), romp and hoofd degrees back, voet: what the heels lie on, steun: where a hand leans
 * punt  the nearest point of PADEN
 * koop  only there when this has been bought (names as in hal.js, spullen)
 */
export const PLEKKEN = {
  // hall
  buiten:       { p: [-6.12, -4.35], kijk: 0,   zit: null, punt: 'buiten' },        // on the doorstep, where a client appears
  straatdeur:   { p: [-6.05, -1.86], kijk: 185, zit: null, punt: 'straatdeur' },    // to turn the sign; clear of the door that swings in
  binnen:       { p: [-5.45, -1.80], kijk: 35,  zit: null, punt: 'binnen' },        // a client has come in and looks round
  kassa:        { p: [-4.85, -0.74], kijk: 0,   zit: null, punt: 'kassa' },         // the client's side of the counter
  balie:        { p: [-4.85, 0.62],  kijk: 180, zit: null, punt: 'balie' },         // your side of the counter
  wacht:        { p: [-3.42, -1.72], kijk: 305, zit: null, punt: 'koffie' },        // a second client who stands
  rij:          { p: [-4.12, -1.36], kijk: 310, zit: null, punt: 'kassa' },         // next in line at the counter
  rij2:         { p: [-4.80, -1.80], kijk: 357, zit: null, punt: 'midden' },
  bank1:        { p: [-6.68, -0.665], kijk: 90,  zit: 0.44, voor: [-6.24, -0.665], punt: 'bank1', achter: 0.12, rand: 0.34, helling: 18, zink: 0.03 },
  bank2:        { p: [-6.68, -1.30], kijk: 90,  zit: 0.44, voor: [-6.24, -1.30], punt: 'bank2', achter: 0.12, rand: 0.34, helling: 18, zink: 0.03 },
  fauteuil:     { p: [-6.70, 0.78],  kijk: 135, zit: 0.44, voor: [-6.40, 0.48], punt: 'fauteuil', achter: 0.28, rand: 0.31, helling: 26, zink: 0.035 },
  bank3:        { p: [-4.17, -2.55], kijk: 0,   zit: 0.46, voor: [-4.17, -2.08], punt: 'bank3', koop: 'bank2', achter: 0.27, rand: 0.37, helling: 5, zink: 0.045 },
  bank4:        { p: [-3.57, -2.55], kijk: 0,   zit: 0.46, voor: [-3.57, -2.08], punt: 'bank4', koop: 'bank2', achter: 0.27, rand: 0.37, helling: 5, zink: 0.045 },
  wacht2:       { p: [-5.20, -2.40], kijk: 30,  zit: null, punt: 'kapstok' },       // everything taken: by the coat rack, in nobody's way
  // the same two when the second sofa stands there: nobody who sits on it, stands at the counter or waits is then shut in
  rij_bank2:    { p: [-4.10, -0.95], kijk: 292, zit: null, punt: 'kassa' },
  wacht_bank2:  { p: [-5.10, -2.35], kijk: 30,  zit: null, punt: 'kapstok' },
  kapstok:      { p: [-5.02, -2.58], kijk: 180, zit: null, punt: 'kapstok' },
  koffie:       { p: [-3.30, -1.72], kijk: 90,  zit: null, punt: 'koffie' },        // the coffee corner; an empty wall until it is bought
  rek:          { p: [-4.30, 0.62],  kijk: 0,   zit: null, punt: 'balie' },         // the shelves with products behind the counter
  platen:       { p: [-3.22, 0.50],  kijk: 0,   zit: null, punt: 'platen' },        // the record player; needs the green door closed or wide open
  plant2:       { p: [-3.24, -1.90], kijk: 155, zit: null, punt: 'koffie', koop: 'grote_plant' },
  doorgang:     { p: [-2.41, -0.42], kijk: 90,  zit: null, punt: 'doorgang' },
  // salon
  salon:        { p: [-1.95, -0.12], kijk: 75,  zit: null, punt: 'salon' },         // just through the green door
  stoel:        { p: [0, 0],         kijk: 0,   zit: 0.51, voor: [-0.30, 0.58], punt: 'stoel', achter: 0.175, rand: 0.33, helling: 14, zink: 0.028, arm: { h: 0.712, b: 0.30, d: 0.17 }, voet: { d: 0.52, h: 0.15, th: 6 }, in: { sta: [-0.30, 0.58], kijk: -33, zit: [-0.07, 0.24] } },
  naast:        { p: [0.66, 0.30],   kijk: 262, zit: null, punt: 'achter_r' },      // a client who is done, beside the chair
  naast2:       { p: [1.32, -0.40],  kijk: 255, zit: null, punt: 'achter_r' },
  naast_bed:    { p: [0.46, -1.22],  kijk: 300, zit: null, punt: 'bed' },
  naast_stoel:  { p: [-0.70, -0.30], kijk: 66,  zit: null, punt: 'achter_l' },      // the player after a treatment, the client in the chair in front of you
  achter_stoel: { p: [0, -0.84],     kijk: 0,   zit: null, punt: 'achter' },
  spiegel:      { p: [0.74, 0.55],   kijk: 335, zit: null, punt: 'spiegel' },       // to clean the mirror
  voorraad:     { p: [-1.45, 0.72],  kijk: 270, zit: null, punt: 'voorraad' },      // the linen press
  bed:          { p: [0.08, -2.0],   kijk: 270, zit: 0.54, voor: [-0.12, -1.53], punt: 'bed', in: { sta: [-0.12, -1.53], kijk: 0, zit: [-0.12, -1.80] }, lig: { p: [0.574, 1.028, -2.0], romp: 52, hoofd: 50, voet: 0.64, steun: [0.24, 0.60, -1.77], steunKijk: 20 } },   // they lie with the head to +x
  wasbak:       { p: [-0.93, -1.22], kijk: 245, zit: null, punt: 'wasbak' },
  plant1:       { p: [1.50, -1.92],  kijk: 152, zit: null, punt: 'plant1' }
};

/** Where the middle of a body may be: polygons that together make one floor (they overlap in the doorway). Walls and door posts are taken off already, furniture is in BOTS. */
export const LOOPT = [
  [[-6.98, -2.93], [-2.69, -2.93], [-2.69, 1.11], [-6.98, 1.11]],                     // hall
  [[-2.80, -0.65], [-1.95, -0.65], [-1.95, -0.19], [-2.80, -0.19]],                   // through the green door
  [[-2.13, -2.93], [2.03, -2.93], [2.03, 1.11], [-2.13, 1.11]]                        // salon
];
/** Through the street door: for clients only, the player stays inside. */
export const STOEP = [[-6.44, -4.8], [-5.86, -4.8], [-5.86, -2.8], [-6.44, -2.8]];

const blok = (id, x0, x1, z0, z1, h, x = {}) => ({ id, vorm: 'blok', x0, x1, z0, z1, h, ...x }), rond = (id, x, z, r, h, y = {}) => ({ id, vorm: 'rond', x, z, r, h, ...y });
/** Things to walk into, seen from above, with their height. koop: only when bought. deur: the leaf when that door stands open. station: only when the furniture of src/look/stations.js stands there. */
export const BOTS = [
  blok('balie', -5.76, -3.94, -0.34, 0.24, 1.10), blok('rek', -5.82, -3.88, 1.02, 1.33, 2.3), blok('bank', -7.20, -6.32, -1.96, 0.06, 0.82), rond('fauteuil', -6.72, 0.80, 0.42, 0.8),
  rond('tafel', -5.50, -0.95, 0.34, 0.42), blok('kapstok', -5.52, -4.52, -3.15, -2.88, 1.98), blok('gordijn_hal', -4.66, -3.04, -3.15, -2.90, 3),
  blok('bank2', -4.72, -3.18, -2.98, -2.14, 0.8, { koop: 'bank2' }), rond('grote_plant', -2.86, -2.72, 0.24, 1.9, { koop: 'grote_plant' }), blok('koffie', -2.94, -2.47, -2.36, -1.14, 1.4, { koop: 'koffiemachine' }), blok('platen', -3.46, -2.54, 0.91, 1.33, 0.9, { koop: 'platenspeler' }),
  blok('deur_groen', -3.40, -2.47, -0.02, 0.06, 2.3, { deur: 'groen' }), blok('deur_straat', -6.78, -6.68, -3.15, -2.02, 2.3, { deur: 'straat' }),
  // salon
  rond('stoel', 0, 0, 0.36, 0.87), blok('voetsteun', -0.17, 0.17, 0.1, 0.68, 0.3), blok('station', -0.98, 0.98, 0.93, 1.33, 2.4), blok('trolley', 1.48, 2.00, 0.83, 1.26, 1.02), blok('kast', -2.35, -1.95, 0.29, 1.20, 2.0),
  blok('wasstoel', -1.90, -1.22, -2.05, -0.88, 0.94), blok('wasbak', -1.82, -1.30, -2.66, -2.0, 1.1), rond('kruk', 1.02, -1.32, 0.27, 0.58), rond('olijf', 1.83, -2.72, 0.30, 1.9), blok('gordijn_zij', 2.03, 2.25, -2.52, 0.76, 3), blok('gordijn_achter', 0.41, 1.96, -3.15, -2.94, 3),
  blok('bed', -0.95, 0.86, -2.38, -1.62, 1.07, { station: true }), blok('werkwagen', -0.72, -0.13, -2.89, -2.49, 1.0, { station: true }), rond('stoomlamp', 0.12, -2.58, 0.16, 1.4, { station: true }), rond('loep', 1.0, -2.42, 0.17, 1.0, { station: true })
];

/** Points and lines for people who walk by themselves; everywhere at least 0.45 m free. */
export const PADEN = {
  punten: {
    buiten: [-6.12, -4.35], drempel: [-6.12, -3.10], straatdeur: [-6.05, -1.86], binnen: [-5.45, -1.80], midden: [-4.35, -1.45], kassa: [-4.85, -0.74], kapstok: [-5.02, -2.58], bank2: [-6.08, -1.28], bank1: [-6.08, -0.62], fauteuil: [-6.07, 0.22],
    west: [-5.98, 0.60], balie: [-4.85, 0.62], oost: [-3.66, 0.58], oost_v: [-3.66, -0.30], koffie: [-3.30, -1.72], bank3: [-4.17, -1.88], bank4: [-3.57, -1.88], platen: [-3.22, 0.50], hal_deur: [-3.10, -0.62], doorgang: [-2.41, -0.42],
    salon: [-1.95, -0.12], stoel: [-0.70, 0.08], achter_l: [-0.66, -0.55], achter: [0, -0.84], achter_r: [0.70, -0.55], spiegel: [0.74, 0.55], voorraad: [-1.45, 0.72], bed: [-0.30, -1.30], wasbak: [-0.93, -1.22], raam: [1.62, -0.75], plant1: [1.50, -1.92]
  },
  lijnen: [
    ['buiten', 'drempel'], ['drempel', 'binnen'], ['drempel', 'straatdeur'], ['straatdeur', 'binnen'], ['binnen', 'midden'], ['binnen', 'kapstok'], ['binnen', 'bank2'], ['straatdeur', 'bank2'], ['bank2', 'bank1'], ['bank1', 'fauteuil'], ['fauteuil', 'west'], ['west', 'balie'], ['balie', 'oost'],
    ['oost', 'oost_v'], ['oost', 'platen'], ['oost_v', 'hal_deur'], ['midden', 'kassa'], ['midden', 'koffie'], ['midden', 'bank3'], ['midden', 'bank4'], ['midden', 'hal_deur'], ['kassa', 'hal_deur'], ['koffie', 'hal_deur'], ['hal_deur', 'doorgang'],
    ['doorgang', 'salon'], ['salon', 'stoel'], ['stoel', 'voorraad'], ['stoel', 'achter_l'], ['achter_l', 'achter'], ['achter', 'achter_r'], ['achter_r', 'spiegel'], ['achter_l', 'bed'], ['achter', 'bed'], ['achter_l', 'wasbak'], ['bed', 'wasbak'], ['achter_r', 'raam'], ['raam', 'plant1']
  ]
};

/** The way from one point of PADEN to another as [[x, z], ...], both ends included; null when there is none. */
export function route(van, naar) {
  const P = PADEN.punten, open = new Map([[van, 0]]), uit = new Map(), klaar = new Set(); if (!P[van] || !P[naar]) return null;
  while (open.size) {
    let a = null, best = Infinity; for (const [k, v] of open) if (v < best) { best = v; a = k; } open.delete(a); klaar.add(a);
    if (a === naar) { const l = [a]; while (uit.has(l[0])) l.unshift(uit.get(l[0])); return l.map(k => P[k].slice()); }
    for (const [i, j] of PADEN.lijnen) { const b = i === a ? j : j === a ? i : null; if (!b || klaar.has(b)) continue; const d = best + Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]); if (d < (open.get(b) ?? Infinity)) { open.set(b, d); uit.set(b, a); } }
  }
  return null;
}

const inside = (q, x, z) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const [a, b] = q[i], [d, e] = q[j]; if ((b > z) !== (e > z) && x < (d - a) * (z - b) / (e - b) + a) c = !c; } return c; };
/** Does this obstacle count now? heeft: names that were bought; deuren: { groen, straat } 0 closed .. 1 open; station: the bed stands there. */
export const telt = (b, { heeft = [], deuren = {}, station = true } = {}) => (!b.koop || heeft.includes(b.koop)) && (!b.deur || (deuren[b.deur] ?? 0) > 0.5) && (!b.station || station);
/** Distance from a point to an obstacle, negative inside it. */
export const afstand = (b, x, z) => { if (b.vorm === 'rond') return Math.hypot(x - b.x, z - b.z) - b.r; const dx = Math.max(b.x0 - x, x - b.x1), dz = Math.max(b.z0 - z, z - b.z1); return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz); };
/** May the middle of a body be here? The doorway is only open while the green door is. */
export const vrij = (x, z, staat = {}, r = STRAAL) => LOOPT.some((q, i) => (i !== 1 || (staat.deuren?.groen ?? 1) > 0.5) && inside(q, x, z)) && BOTS.every(b => !telt(b, staat) || afstand(b, x, z) >= r);
