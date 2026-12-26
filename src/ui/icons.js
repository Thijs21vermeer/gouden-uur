// Hand-drawn line icons, 32 x 32, one stroke colour (currentColor). "f" marks a soft fill.
const I = {
  cape: '<path d="M12 5c1 2 7 2 8 0l3 2c1 7 3 13 5 18-4 3-20 3-24 0 2-5 4-11 5-18z" class="f"/><path d="M12 5c1 2 7 2 8 0l3 2c1 7 3 13 5 18-4 3-20 3-24 0 2-5 4-11 5-18zM13 13c0 5-1 9-2 13M19 13c0 5 1 9 2 13"/>',
  douche: '<path d="M27 5c-5 0-9 1-11 5" /><path d="M9 13l9-7 4 6-9 6z" class="f"/><path d="M9 13l9-7 4 6-9 6zM8 18l-2 4M12 19l-1 5M16 18l0 5M6 25l-1 2M11 27l0 2M16 26l0 2"/>',
  shampoo: '<path d="M10 14h12v12a3 3 0 0 1-3 3h-6a3 3 0 0 1-3-3z" class="f"/><path d="M10 14h12v12a3 3 0 0 1-3 3h-6a3 3 0 0 1-3-3zM13 14v-3h6v3M16 11V7M16 7H9v2M10 19h12M10 24h12"/>',
  conditioner: '<path d="M10 5h12l-1.5 18h-9z" class="f"/><path d="M10 5h12l-1.5 18h-9zM12 23h8v5h-8zM13 10h6M13.300 14h5.400M10 5h12"/>',
  handen: '<path d="M6 21c-1-5 0-8 1-11M10 18V8M14 17V6M18 18V8" /><path d="M6 21c1 5 5 7 10 7s8-4 9-8l2-5c-2-1-4 0-5 3v-8"/><circle cx="25" cy="7" r="2"/><circle cx="28" cy="11" r="1.200"/><path d="M6 21c1 5 5 7 10 7s8-4 9-8" class="f"/>',
  handdoek: '<path d="M8 6h13v20H8z" class="f"/><path d="M8 6h13a3 3 0 0 1 3 3v3h-3M8 6v20h13V6M8 21h13M8 23.500h13M11 26v2M14 26v2M17 26v2"/>',
  borstel: '<ellipse cx="12" cy="11" rx="6.500" ry="8" transform="rotate(-40 12 11)" class="f"/><ellipse cx="12" cy="11" rx="6.500" ry="8" transform="rotate(-40 12 11)"/><path d="M17 17l10 10M8 8l.1.100M12 7l.1.100M9 12l.1.100M13 11l.1.100M12 15l.1.100M16 13l.1.100"/>',
  kam: '<path d="M4 10h24v5H4z" class="f"/><path d="M4 10h24v5H4zM6 15v8M9 15v8M12 15v8M15 15v8M18 15v6M20.500 15v6M23 15v6M25.500 15v6"/>',
  puntkam: '<path d="M3 13h14v4H3z" class="f"/><path d="M3 13h14v4H3zM17 14l12 1-12 1M5 17v6M7.500 17v6M10 17v6M12.500 17v6M15 17v6"/>',
  klem: '<path d="M5 17l20-7c3-1 3 3 1 4L7 20z" class="f"/><path d="M5 17l20-7c3-1 3 3 1 4L7 20zM5 17l1 3 20 4c3 .6 3-3 1-4l-12-3M12 14.500l-1-6 6 4"/>',
  plantenspuit: '<path d="M11 14h9l2 5v8a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-8z" class="f"/><path d="M11 14h9l2 5v8a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-8zM13 14V9h9l1-3H11v3h2M19 9c0 2 2 3 3 3M8 6L5 4M8 8H4M8 10l-3 2"/>',
  lotion1: '<path d="M12 11h8l3 4v11a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3V15z" class="f"/><path d="M12 11h8l3 4v11a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3V15zM13 11V4h6v7M14.300 19l2.200-1.700V25.500"/>',
  lotion2: '<path d="M12 11h8l3 4v11a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3V15z" class="f"/><path d="M12 11h8l3 4v11a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3V15zM13 11V4h6v7M13.600 19.300a2.500 2.500 0 1 1 4.500 1.500l-4.500 4.700h5"/>',
  mascara: '<path d="M4 25l5-5 3 3-5 5a2 2 0 0 1-3-3z" class="f"/><path d="M4 25l5-5 3 3-5 5a2 2 0 0 1-3-3zM10.500 21.500L27 5M15 13l4 4M18 10l4 4M21 7l4 4M24 4l4 4"/>',
  schaar: '<circle cx="8" cy="24" r="3.500"/><circle cx="24" cy="24" r="3.500"/><path d="M10 21L22 4M22 21L10 4M16 12.500l.1.100"/>',
  punten: '<path d="M7 5v14l2 3M12 5v18M16 5v15l1 2M21 5v18M25 5v14l-1 3" /><path d="M10 29l3-5 3 4 3-4 3 5"/>',
  effileer: '<circle cx="8" cy="25" r="3"/><circle cx="24" cy="25" r="3"/><path d="M10 22.500L21 5M22 22.500L11 5M11.500 6l-2.500 1M13 8.500l-2.500 1M14.500 11L12 12M20.500 6l2.500 1M19 8.500l2.500 1"/>',
  tondeuse: '<path d="M12 11h8l1 15a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3z" class="f"/><path d="M12 11h8l1 15a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3zM10 7h12v4H10zM10 7V4M13 7V4M16 7V4M19 7V4M22 7V4M14.500 16h3"/>',
  kom: '<path d="M4 15h24c0 7-5 12-12 12S4 22 4 15z" class="f"/><path d="M4 15h24c0 7-5 12-12 12S4 22 4 15zM11 27h10M17 15L26 4M9 15c2-3 5-3 8 0"/>',
  kwast: '<path d="M6 21l5-5 5 5-5 6c-3 2-6 2-8 1 2-1 2-5 3-7z" class="f"/><path d="M6 21l5-5 5 5-5 6c-3 2-6 2-8 1 2-1 2-5 3-7zM11 16l3-3 5 5-3 3M16.500 15.500L28 4"/>',
  folie: '<path d="M8 4h14v21l-7 3-7-3z" class="f"/><path d="M8 4h14v21l-7 3-7-3zM8 9h14M12 13l2 3-2 3M18 13l-2 4 2 3M25 8v14"/>',
  balayage: '<path d="M7 4c-1 8 3 12 0 24M13 4c-1 8 3 12 0 24M19 4c-1 8 3 12 0 24M25 4c-1 8 3 12 0 24"/><path d="M7 17c1 4 1 7 0 11h6c1-5 1-6 .5-9zM19 15c1 5 1 8 0 13h6c1-5 1-9 .5-12z" class="f"/>',
  wekker: '<circle cx="16" cy="17" r="10" class="f"/><circle cx="16" cy="17" r="10"/><path d="M16 11v6l4 3M8 6L4 10M24 6l4 4M9 25l-2 3M23 25l2 3"/>',
  fohn: '<path d="M8 6h10a6 6 0 0 1 0 12H8z" class="f"/><path d="M8 6h10a6 6 0 0 1 0 12H8zM8 8H5v8h3M15 18l2 10h4l-1.500-11M18 12l.1.100"/><path d="M2.500 9.500v5"/>',
  rondeborstel: '<path d="M9 4h10v16H9z" class="f"/><path d="M9 4h10v16H9zM12 20h4v9h-4zM9 7H6M9 11H6M9 15H6M9 18.500H6M19 7h3M19 11h3M19 15h3M19 18.500h3M11 8h6M11 12h6M11 16h6"/>',
  krultang: '<path d="M4 27L20 11l3 3L7 30z" class="f"/><path d="M5 27L23 9l1.500 1.500L7 29zM23 9l3-3M13 19c-2-2 0-5 2-3s5 0 3-2 0-5 2-3"/>',
  stijltang: '<path d="M5 22L22 5l3 1-1 3L7 25zM8 27l18-13 2 2-1 3-16 11z" class="f"/><path d="M4 22L22 5l3 1-1 3L7 25M7 27l19-13 2 2-1 3L11 29M4 22c-1 3 1 6 3 7h4"/>',
  vingers: '<path d="M9 19V9M13.500 18V5M18 18V5M22.500 19V8"/><path d="M9 18c-1 0-2-2-4-2 1 7 5 12 11 12s8-4 6.500-10z" class="f"/><path d="M9 18c-1 0-2-2-4-2 1 7 5 12 11 12s8-4 6.500-10"/>',
  toupeer: '<path d="M5 24c-2-9 2-18 11-18s13 9 11 18" /><path d="M9 24c-1-7 2-12 7-12s8 5 7 12" class="f"/><path d="M9 24c-1-7 2-12 7-12s8 5 7 12M16 3v-1M9 5L8 3.500M23 5l1-1.500"/>',
  haarlak: '<path d="M11 12h10v15a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2z" class="f"/><path d="M11 12h10v15a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2zM11 12c0-3 2-4 3-4h4c1 0 3 1 3 4M14 8V5h4v3M11 17h10M11 6L8 4.500M11 7.500L7.500 8"/>',
  olie: '<path d="M16 4c4 6 7 10 7 15a7 7 0 0 1-14 0c0-5 3-9 7-15z" class="f"/><path d="M16 4c4 6 7 10 7 15a7 7 0 0 1-14 0c0-5 3-9 7-15zM12.500 19a4 4 0 0 0 3 4"/>',
  nekkwast: '<path d="M8 4c4-1 12-1 16 0l-2 14H10z" class="f"/><path d="M8 4c4-1 12-1 16 0l-2 14H10zM11 18h10v4H11zM14 22h4v6h-4zM12 6l1 9M16 5.500V15M20 6l-1 9"/>',
  spiegel: '<circle cx="16" cy="12" r="8.500" class="f"/><circle cx="16" cy="12" r="8.500"/><path d="M14 20.300h4V29h-4zM12 13l4-5M15 15l4-5"/>',
  stoel: '<path d="M10 5h12v11H10z" class="f"/><path d="M10 5h12v11H10zM8 16h16v4H8zM16 20v5M6 27c6 3 14 3 20 0M26 27l-3-.5M26 27l-1-3"/>',
  camera: '<path d="M4 10h6l2-4h8l2 4h6v16H4z" class="f"/><path d="M4 10h6l2-4h8l2 4h6v16H4z"/><circle cx="16" cy="17" r="5"/>',
  bezem: '<path d="M8 19h12l3 9H5z" class="f"/><path d="M14 19L22 3M8 19h12l3 9H5zM10 23l-1 5M14 23v5M18 23l1 5"/>',
  grovekam: '<path d="M4 8h24v6H4z" class="f"/><path d="M4 8h24v6H4zM6 14v11M11 14v11M16 14v11M21 14v11M26 14v11"/>',
  wax: '<path d="M5 16h22v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z" class="f"/><path d="M5 16h22v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM5 16c0-2.500 5-4 11-4s11 1.500 11 4M9 16c1-1.300 4-2 7-2M13 8c0-2 2-2 2-4M18 9c0-2 2-2 2-4"/>',
  creme: '<path d="M6 15h20v10a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z" class="f"/><path d="M6 15h20v10a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3zM5 11h22v4H5zM10 11c0-4 3-3 4-6 3 1 2 3 4 3s3 1 3 3M11 21h10"/>',
  kneden: '<path d="M5 20c2 6 6 9 11 9s9-3 11-9" class="f"/><path d="M5 18c1 7 5 11 11 11s10-4 11-11M9 22v-4M13 24v-4M19 24v-4M23 22v-4M11 14c-3-1-2-5 1-4s3-4 0-5M20 14c-3-1-2-5 1-4s3-4 0-5"/>',
  diffuser: '<path d="M4 9l9 3v8l-9 3z" class="f"/><path d="M4 9l9 3v8l-9 3zM13 13h9a5 5 0 0 1 0 8M13 20h6l1 8h4l-1-8M1.500 12v1M1.500 16v1M1.500 20v1"/>',
  krul: '<path d="M8 3c6 1 6 6 1 6s-5 6 1 6 5 6 0 6-4 5 0 6"/><circle cx="19" cy="26" r="2.500"/><circle cx="27" cy="24" r="2.500"/><path d="M20 23.500L25 12M26 21.500L19 13"/>',
  vorm: '<circle cx="16" cy="14" r="10" stroke-dasharray="3 3"/><path d="M12 24v4h8v-4" /><path d="M12 13c0-6 8-6 8 0s-2 8-4 8-4-2-4-8z" class="f"/><path d="M12 13c0-6 8-6 8 0s-2 8-4 8-4-2-4-8zM24 5l5 5M29 5l-5 5"/>',
  afrokam: '<path d="M8 19h16v5H8z" class="f"/><path d="M8 19h16v5H8zM9.500 19V5M12.700 19V4M16 19V4M19.300 19V4M22.500 19V5M13 24v4a3 3 0 0 0 6 0v-4"/>',
  twist: '<path d="M12 3c0 5 8 5 8 10s-8 5-8 10c0 3 2 5 4 6M20 3c0 5-8 5-8 10s8 5 8 10c0 3-2 5-4 6"/><path d="M12 3c0 5 8 5 8 10 0-5-8-5-8-10zM12 23c0-5 8-5 8-10 0 5-8 5-8 10z" class="f"/>',
  // interface
  undo: '<path d="M10 9L5 14l5 5M5 14h13a7 7 0 0 1 0 14h-4"/>', pause: '<path d="M11 7v18M21 7v18"/>', left: '<path d="M20 6L10 16l10 10"/>', right: '<path d="M12 6l10 10-10 10"/>',
  turnL: '<path d="M9 8L4 13l5 5M4 13c8-2 20-1 24 9"/>', turnR: '<path d="M23 8l5 5-5 5M28 13C20 11 8 12 4 22"/>', plus: '<path d="M16 7v18M7 16h18"/>', minus: '<path d="M7 16h18"/>',
  all: '<path d="M6 6h7v7H6zM19 6h7v7h-7zM6 19h7v7H6zM19 19h7v7h-7z"/>', down: '<path d="M8 12l8 8 8-8"/>', check: '<path d="M6 17l7 7L26 9"/>', close: '<path d="M8 8l16 16M24 8L8 24"/>',
};
export const icon = (n, size = 34) => `<svg class="ic" viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true">${I[n] || ''}</svg>`;

// little hair silhouettes on the wish cards
const face = '<path d="M20 19c0 7 3 12 8 12s8-5 8-12-3-10-8-10-8 3-8 10z" class="s"/>';
const W = {
  recht: '<path d="M28 6c-9 0-12 6-12 15l-2 27h28l-2-27c0-9-3-15-12-15z" class="h"/>' + face + '<path d="M11 48h34" class="g"/>',
  lob: '<path d="M28 6c-9 0-12 6-12 15l-1 14h26l-1-14c0-9-3-15-12-15z" class="h"/>' + face + '<path d="M11 35h34" class="g"/>',
  laagjes: '<path d="M28 6c-9 0-12 6-12 15l-1 9-4 5 5 0-4 9 5-1-1 6h24l-1-6 5 1-4-9 5 0-4-5-1-9c0-9-3-15-12-15z" class="h"/>' + face + '<path d="M19 19c3-5 6-7 9-7s6 2 9 7c-3-2-6-2-9-2s-6 0-9 2z" class="h"/>',
  kleur: '<path d="M28 6c-9 0-12 6-12 15l-2 25h28l-2-25c0-9-3-15-12-15z" class="k"/>' + face,
  verras: '<path d="M28 6c-9 0-12 6-12 15l-2 25h28l-2-25c0-9-3-15-12-15z" class="d"/>' + face + '<path d="M44 6l1.500 4 4 1.500-4 1.500-1.500 4-1.500-4-4-1.500 4-1.500z" class="k"/>',
};
// curls and coils, in the colour of dark hair
const cl = (a, r, n) => Array.from({ length: n }, (_, i) => { const w = a[0] + (a[1] - a[0]) * i / (n - 1); return `<circle cx="${(28 + Math.sin(w) * r[0]).toFixed(1)}" cy="${(r[2] - Math.cos(w) * r[1]).toFixed(1)}" r="${r[3]}" class="c"/>`; }).join('');
Object.assign(W, {
  pony: cl([-2.6, 2.6], [13, 15, 22, 5], 13) + face + '<circle cx="23" cy="15" r="3.500" class="c"/><circle cx="28" cy="16" r="3.500" class="c"/><circle cx="33" cy="15" r="3.500" class="c"/>',
  punten: cl([-2.7, 2.7], [13, 18, 24, 5], 15) + face + '<path d="M11 44h34" class="g"/>',
  kort: cl([-2.1, 2.1], [12.500, 13, 20, 5.500], 11) + face + '<path d="M11 34h34" class="g"/>',
  gloed: cl([-2.6, 2.6], [13, 15, 22, 5], 13).replace(/class="c"/g, (m, i) => (i % 3 ? m : 'class="k"')) + face,
  rond: '<circle cx="28" cy="20" r="16.500" class="c"/>' + face + '<circle cx="28" cy="20" r="18.500" class="g" fill="none"/>',
  korter: '<circle cx="28" cy="20" r="13" class="c"/>' + face + '<circle cx="28" cy="20" r="17.500" class="g" fill="none"/>',
  twist: Array.from({ length: 11 }, (_, i) => { const w = -1.9 + i * .38, x = 28 + Math.sin(w) * 11, y = 18 - Math.cos(w) * 11; return `<path d="M${x.toFixed(1)} ${y.toFixed(1)}q${(Math.sin(w) * 5).toFixed(1)} 4 ${(Math.sin(w) * 5).toFixed(1)} 15" class="t"/>`; }).join('') + '<path d="M28 6c-8 0-11 6-11 13h22c0-7-3-13-11-13z" class="c"/>' + face,
});
// the wishes of Noor (red waves), Elif (dark and thick) and Zola (very short coils)
const long = 'M28 6c-9 0-12 6-12 15l-2 27h28l-2-27c0-9-3-15-12-15z', short = 'M28 6c-9 0-12 6-12 15l-1 14h26l-1-14c0-9-3-15-12-15z', steps = 'M28 6c-9 0-12 6-12 15l-1 9-4 5 5 0-4 9 5-1-1 6h24l-1-6 5 1-4-9 5 0-4-5-1-9c0-9-3-15-12-15z';
const waves = 'M28 6c-9 0-12 6-12 15l-3 5 3 5-4 5 3 5-3 7h32l-3-7 3-5-4-5 3-5-3-5c0-9-3-15-12-15z', path = (d, c) => `<path d="${d}" class="${c}"/>`, disc = (r, c) => `<circle cx="28" cy="20" r="${r}" class="${c}"${c === 'g' ? ' fill="none"' : ''}/>`;
// the cuts of a barber: shaved sides (z) with the style on top
const zij = '<path d="M18 25c-1-9 2-13 10-13s11 4 10 13l-2 3c0-7-2-10-8-10s-8 3-8 10z" class="z"/>', kop = (d, v = '') => zij + face + `<path d="${d}" class="c"/>${v}`;
Object.assign(W, {
  kuif: kop('M19 19c-3-9 2-14 10-15 6 0 10 3 9 7-1 4-3 6-2 8-4-3-13-3-17 0z'), midden: kop('M28 7c-8-1-12 5-11 14 1 1 2 1 3 0 1-5 4-8 8-9 4 1 7 4 8 9 1 1 2 1 3 0 1-9-3-15-11-14z', '<path d="M28 7v5" class="g"/>'), opzij: kop('M36 9c-7-5-20-3-20 8 0 3 1 5 3 6 1-5 4-8 9-8 4 0 8 2 9 5 2-4 2-8-1-11z', '<path d="M36 9l-2 6" class="g"/>'), buzz: kop('M18 21c0-8 3-11 10-11s10 3 10 11c-2-4-5-6-10-6s-8 2-10 6z'), mullet: '<path d="M19 24c-4 6-3 14-6 19h9l1-12zM37 24c4 6 3 14 6 19h-9l-1-12z" class="c"/>' + kop('M18 20c-2-9 3-14 10-14s12 5 10 14l-3-3-2 4-3-4-3 4-3-4-2 4-2-4z'), opgeschoren: path(short, 'c') + '<path d="M37 13c4 3 5 9 4 15l-4-1c1-5 1-9 0-14z" class="z"/>' + face, pixie: kop('M17 20c-2-9 4-14 11-14s13 5 10 13c-3 0-5-1-7-3-3 4-8 6-13 7z'),
});
Object.assign(W, {
  golf: path(waves, 'k') + face + path('M11 45h34', 'g'), golflaag: path(steps, 'k') + face, golfkort: path('M28 6c-9 0-12 6-12 15l-3 5 3 4-3 6h30l-3-6 3-4-3-5c0-9-3-15-12-15z', 'k') + face + path('M11 36h34', 'g'),
  dieprood: path(waves, 'k') + path('M16 22l-3 26h6l1-22zM40 22l3 26h-6l-1-22z', 'c') + face,
  strak: path(long, 'c') + face + path('M11 46h34', 'g'), lagen: path(steps, 'c') + face, gordijn: path(steps, 'c') + face + path('M18 23c0-7 5-11 10-12-1 5-5 9-10 12zM38 23c0-7-5-11-10-12 1 5 5 9 10 12z', 'c'), schouder: path(short, 'c') + face + path('M11 35h34', 'g'),
  kastanje: path(long, 'c') + path('M16 22l-2 26h6l0-22zM40 22l2 26h-6l0-22z', 'k') + face,
  rand: disc(12, 'c') + face + disc(14.5, 'g'), honing: disc(12.5, 'k') + face,
});
export const wishArt = n => `<svg class="wa" viewBox="6 2 46 50" width="58" height="62" aria-hidden="true">${W[n] || ''}</svg>`;
export const handSvg = '<svg viewBox="0 0 48 56" width="58" height="68" aria-hidden="true"><path d="M17 27V8.500a4 4 0 0 1 8 0V22l12.500 3c3.500 1 5 3 4.500 7l-2 11c-1 5-4 8-9 8h-5c-4 0-7-2-9-5L8 35c-2-4 2.500-7 5.500-4z" fill="#fffaf4" stroke="#2a0f18" stroke-width="2.200" stroke-linejoin="round"/></svg>';

// Drawn portrait for the appointment book, as long as there is no photo: look = { skin, hair, shape, top }
export function portraitArt({ skin = '#e0b090', hair = '#5a3a28', shape = 'straight', top = '#7c4a3f' } = {}) {
  const dot = (n, rx, ry, cy, r, a = 2.7) => Array.from({ length: n }, (_, i) => { const w = -a + 2 * a * i / (n - 1); return `<circle cx="${(60 + Math.sin(w) * rx).toFixed(1)}" cy="${(cy - Math.cos(w) * ry).toFixed(1)}" r="${r}"/>`; }).join('');
  const back = { straight: '<path d="M60 22c-24 0-31 17-31 39l-3 60h68l-3-60c0-22-7-39-31-39z"/>', curly: `<path d="M60 24c-24 0-31 17-30 36l-2 38h64l-2-38c1-19-6-36-30-36z"/>${dot(19, 31, 40, 62, 9)}`, round: `<circle cx="60" cy="54" r="42"/>${dot(34, 41, 41, 54, 5, 3.05)}`, short: '<path d="M60 25c-18 0-26 13-25 30l3 14h44l3-14c1-17-7-30-25-30z"/>' }[shape], front = { straight: '<path d="M41 62c1-15 8-22 20-24 11 2 17 9 18 24 3-4 3-14 0-21-4-8-10-12-19-12s-15 4-19 12c-3 7-3 17 0 21z"/>', curly: dot(7, 19, 13, 50, 6.500, 1.25), round: dot(11, 20, 15, 52, 5, 1.5), short: '<path d="M39 63c-3-17 6-28 21-28s24 11 21 28c-2-6-3-10-6-13-9 1-20 0-29-4-4 4-6 10-7 17z"/>' }[shape];
  return `<svg viewBox="0 0 120 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="120" height="140" fill="#d9c0ae"/><path d="M0 0h120v140H0z" fill="#f4cd84" opacity=".22"/><g fill="${hair}">${back}</g><path d="M50 84h20v20c12 5 27 8 32 36H18c5-28 20-31 32-36z" fill="${skin}"/><path d="M18 140c3-19 14-26 29-31 4 8 22 8 26 0 15 5 26 12 29 31z" fill="${top}"/><path d="M50 88c5 5 15 5 20 0v8c-6 6-14 6-20 0z" fill="#2a0f18" opacity=".16"/><path d="M40 60c0 20 9 33 20 33s20-13 20-33-8-25-20-25-20 5-20 25z" fill="${skin}"/><g fill="${hair}">${front}</g><g fill="none" stroke="#2a0f18" stroke-width="1.600" stroke-linecap="round" opacity=".72"><path d="M47 60c2-2 6-2 8 0M65 60c2-2 6-2 8 0M48 66c2 1.500 5 1.500 7 0M65 66c2 1.500 5 1.500 7 0M54 82c4 3 8 3 12 0M60 68l-1.500 7h3"/></g></svg>`;
}
