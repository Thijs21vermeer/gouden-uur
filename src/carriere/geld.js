// Prices, costs and the things to buy. Numbers only; the words are in woorden.nl.js.
export const PRIJS = { haar: 38, fade: 28, kleur: 85, huid: 65, wenkbrauwen: 24, wimpers: 75, nagels: 42, makeup: 55, blad: 95, lip: 9 };
export const DUUR = { haar: 45, huid: 60, wenkbrauwen: 20, wimpers: 60, nagels: 45, makeup: 45 };   // minutes
export const KLUSTIJD = 5;
export const SOORTEN = ['huid', 'wenkbrauwen', 'wimpers', 'nagels', 'haar', 'makeup'];   // the order of a visit
export const STUKPRIJS = { huid: 7, wenkbrauwen: 3, wimpers: 9, nagels: 4, haar: 5, makeup: 6 };   // supplies for one treatment
export const BEGIN = { geld: 60, voorraad: 10, vak: 40 };
export const HUUR = [320, 520, 760];                                                    // per week, by rank
// rang: the lowest rank at which it can be bought
export const SPULLEN = {
  grote_plant: { prijs: 110, rang: 0, sfeer: 0.015 },
  koffiemachine: { prijs: 340, rang: 0, sfeer: 0.04 },
  platenspeler: { prijs: 420, rang: 0, sfeer: 0.03 },
  schilderijen: { prijs: 480, rang: 0, sfeer: 0.03 },
  vloerkleed_salon: { prijs: 520, rang: 0, vloer: 0.7 },
  bank2: { prijs: 650, rang: 1, drukte: 0.35 },
  kroonluchter_hal: { prijs: 1400, rang: 1, prijsplus: 0.06 },
};
export const meer = (heeft, veld) => heeft.reduce((s, id) => s + (SPULLEN[id]?.[veld] || 0), 0);
/** What a treatment costs with this craft rating. */
export const prijs = (soort, vak, heeft = []) => Math.round(PRIJS[soort] * (1 + Math.max(0, Math.floor(vak) - 40) * 0.005) * (1 + meer(heeft, 'prijsplus')));
