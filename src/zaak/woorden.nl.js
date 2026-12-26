// Everything the player reads while walking through the salon. One label, one sentence.
export const W = {
  deur: { open: 'Deur open', dicht: 'Deur dicht' },
  straat: 'Bordje omdraaien',
  balie: 'De balie', afrekenen: n => `Afrekenen met ${n}`,
  stoel: 'De stoel', bed: 'Het bed', verder: n => `Verder met ${n}`,
  begin: { haar: 'Beginnen met haar', huid: 'Beginnen met huid', wenkbrauwen: 'Beginnen met wenkbrauwen', wimpers: 'Beginnen met wimpers', nagels: 'Beginnen met nagels', makeup: 'Beginnen met make-up' },
  klant: { hallo: n => `Begroet ${n}`, mee: 'Kom maar mee', kassa: 'Loop maar mee naar de balie' },
  mee: 'Kom maar mee.', langs: 'Mag ik er even langs?',
  hallo: ['Hoi, wat fijn dat ik terecht kan.', 'Goedemorgen, ik heb er zin in.', 'Hallo, ik ben een beetje vroeg.'],
  leeg: 'Er is nog niemand voor deze plek.',
  klus: { vegen: 'Haar opvegen', spiegel: 'Spiegel poetsen', handdoeken: 'Schone handdoeken', planten: 'Plant water geven' },
  doe: {
    vegen: 'Sleep de bezem en veeg al het haar op een hoopje.', blik: 'Nu het hoopje in het blik.', schoon: 'De vloer is weer schoon.',
    spiegel: 'Wrijf de vlekken van het glas.', helder: 'Kraakhelder.',
    handdoeken: 'Pak een gebruikte handdoek en laat hem in de mand vallen.', vers: 'Leg nu de schone op de stapel.', klaar: 'Fris en netjes.',
    planten: 'Houd ingedrukt en geef de aarde overal water.', gedronken: 'Die kan er weer tegen.'
  },
  terug: 'Stoppen',
  // on a phone or tablet (stick.js)
  tel: { uitleg: 'Loop met het rondje linksonder. Veeg over het beeld om rond te kijken en tik aan wat je wilt doen.', lopen: 'Lopen', pauze: 'Pauze' }
};
