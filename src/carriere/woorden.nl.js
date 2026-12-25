// Every Dutch word of the career: for the rules (sentences, objectives) and for the pages.
export const vul = (s, o = {}) => String(s).replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');

const klant = (naam, nieuw, hallo, terug, top, goed, redelijk, matig) => ({ naam, nieuw, hallo, terug, top, goed, redelijk, matig });

const W = {
  rangen: ['Buurtzaak', 'Stadszaak', 'Topsalon'],
  weekdag: d => d.charAt(0).toUpperCase() + d.slice(1),
  soort: { huid: 'Huid', wenkbrauwen: 'Wenkbrauwen', wimpers: 'Wimpers', nagels: 'Nagels', haar: 'Haar' },
  vorige: { huid: 'mijn huid', wenkbrauwen: 'mijn wenkbrauwen', wimpers: 'mijn wimpers', nagels: 'mijn nagels', haar: 'mijn haar' },
  themas: [
    { naam: 'Lentebruiloften', groot: 'de grote bruiloft', zin: 'De buurt trouwt. Iedereen wil stralen op de foto.' },
    { naam: 'Zomerfestival', groot: 'het festival op het plein', zin: 'Lange avonden en muziek op het plein. Men wil er fris uitzien.' },
    { naam: 'Herfstpremière', groot: 'de première in de schouwburg', zin: 'De schouwburg opent weer. Dat vraagt om verzorging.' },
    { naam: 'Wintergala', groot: 'het wintergala', zin: 'Kaarsen, fluweel en aan het einde het gala. Alles mag glanzen.' },
  ],
  doel: {
    omzet: 'Verdien dit seizoen {n} euro', fooi: 'Ontvang {n} euro aan fooi', bediend: 'Help {n} klanten', blij: 'Laat {n} klanten met vier sterren of meer gaan',
    naam: 'Sluit af met een naam van {n} sterren', vijf: 'Krijg {n} keer vijf sterren', wensen: 'Vervul {n} wensen', perfect: 'Haal {n} keer drie harten',
    groei: 'Groei {n} punten in je vakwerk', schoon: 'Sluit {n} dagen af met een nette zaak', klussen: 'Doe {n} klusjes', voorraad: 'Zorg {n} dagen dat er niets op is', koop: 'Maak de zaak mooier met iets nieuws',
  },
  dagdoel: {
    blij: ['Eén klant met vier sterren of meer', '{n} klanten met vier sterren of meer'], schoon: ['Sluit af met een nette zaak', 'Sluit af met een nette zaak'],
    verdien: ['Verdien vandaag {n} euro', 'Verdien vandaag {n} euro'], perfect: ['Eén behandeling met drie harten', '{n} behandelingen met drie harten'], klussen: ['Doe één klusje', 'Doe vandaag {n} klusjes'],
  },
  doelsoort: { geld: 'Geld', klanten: 'Klanten', naam: 'Naam', vakwerk: 'Vakwerk', zaak: 'Zaak' },
  gewicht: { belangrijk: 'Belangrijk', gewoon: 'Gewoon', bonus: 'Bonus' },
  bon: { regel: { haar: 'Knippen', fade: 'Fade', kleur: 'Knippen en kleuren', huid: 'Huidbehandeling', wenkbrauwen: 'Wenkbrauwen', wimpers: 'Wimpers', nagels: 'Nagels', blad: 'Microblading', lip: 'Bovenlip harsen' }, cadeau: ' (cadeautje)' },
  spullen: {
    grote_plant: ['Grote plant', 'Meer sfeer, en de planten hebben minder vaak dorst.'],
    koffiemachine: ['Koffiemachine', 'Wie wacht, wacht met plezier. Meer fooi.'],
    platenspeler: ['Platenspeler', 'Zachte muziek. Klanten gaan blijer weg.'],
    schilderijen: ['Schilderijen', 'De wanden vertellen iets. Betere recensies.'],
    vloerkleed_salon: ['Vloerkleed', 'Er blijft minder haar op de vloer liggen.'],
    bank2: ['Tweede bank', 'Meer plek in de hal: vaker een vierde klant.'],
    kroonluchter_hal: ['Kroonluchter', 'Een entree die iets mag kosten. Prijzen iets hoger.'],
  },
  nieuws: {
    eerste: 'De verf is droog. Vandaag gaat de deur voor het eerst open.', seizoen: 'Een nieuw seizoen van {thema}.', doos: 'Je bestelling is binnen en staat in de kast.',
    lening: 'Vera heeft {n} euro voorgeschoten. De helft van elke bon gaat naar haar terug.', op: 'Bij {iets} raakt de voorraad op.', groot: 'Vandaag is het zover: {dag}. Het wordt druk.', nieuw: '{naam} heeft over je gehoord en komt voor het eerst.',
    gewoon: ['De bakker op de hoek zei dat je ramen mooi staan.', 'Het zonlicht valt vandaag precies op de spiegel.', 'In de straat ruikt het naar versgebakken brood.', 'Iemand bleef gisteravond lang voor je deur staan kijken.', 'Vera liep langs en knikte tevreden naar de gevel.'],
  },
  avond: {
    een: 'Eén klant ging de deur uit.', klanten: '{n} klanten gingen de deur uit.', niemand: 'Vandaag bleef de stoel leeg.',
    geld: '{n} euro verdiend, waarvan {f} euro fooi.', zonderfooi: '{n} euro verdiend.',
    stralend: 'Ze liepen stralend naar buiten.', blij: 'Ze gingen tevreden naar huis.', gewoon: 'Het was goed, niet bijzonder.', matig: 'Er viel nog wat te winnen.', rustig: 'Morgen weer een dag.',
    huur: 'Vera kwam de huur halen: {n} euro.', schoon: 'De zaak blijft netjes achter.', rommel: 'Er ligt nog wat voor morgen.', bordje: 'Gesloten',
  },
  vera: {
    omhoog: ['Dit is geen buurtzaakje meer. Vanaf nu ben je een Stadszaak.', 'Mensen komen er speciaal de stad voor in. Je bent een Topsalon.'],
    top: 'Prachtig seizoen. Ik heb niets te zeuren, en dat overkomt me zelden.', goed: 'Je staat er goed voor. Ga zo door.', milder: 'Een lastig seizoen. We doen het rustiger aan, ik heb alle tijd voor je.',
    welkom: ['Ik ben Vera, dit pand is van mij.', 'Maak er iets moois van, dan help ik je groeien.'],
  },
  begin: {
    kop: 'Je eigen zaak', vraag: 'Hoe gaat je salon heten?', voorstel: ['Salon Gouden Uur', 'Atelier Amber', 'Huis van Glans', 'Het Zachte Licht'], ander: 'Ander idee', knop: 'Open de deuren', terug: 'Terug',
  },
  seizoen: { kop: 'Seizoen {n}', groot: 'De laatste dag: {dag}.', vertrouwen: 'Vertrouwen van Vera', knop: 'Aan de slag', vera: 'Dit hoop ik van je, in acht dagen.' },
  ochtend: {
    dag: '{weekdag}, dag {n} van 8', knop: 'Open de zaak', terug: 'Naar het begin', klanten: 'Vandaag in het boek', vandaagdoel: 'Doel van vandaag', naam: 'Naam', kas: 'In kas', rang: 'Rang', netjes: 'De zaak',
    tabs: { vandaag: 'Vandaag', doelen: 'Doelen', vakwerk: 'Vakwerk', voorraad: 'Voorraad', inrichten: 'Inrichten' },
    voorraadUitleg: 'Wat je bestelt, staat morgenochtend in de kast.', opvoorraad: '{n} in de kast', onderweg: '{n} onderweg', indoos: '{n} in de doos', bestel: 'Bestel {n} voor {p} euro', bestedbaar: 'Te besteden: {n} euro',
    koop: 'Koop voor {p} euro', heeft: 'Staat in je zaak', vanaf: 'Vanaf {rang}', tekort: 'Nog {n} euro sparen', prijs: '{p} euro per behandeling', nieuwkaart: 'Cijfer van 40 tot 99. Het groeit bij elke klant en zakt nooit.',
  },
  balie: { kop: 'Aan de balie', tabs: { afspraken: 'Afspraken', voorraad: 'Bestellen', doelen: 'Doelen' }, knop: 'Terug de zaak in', geen: 'Niemand meer voor vandaag.', status: { verwacht: 'Komt nog', binnen: 'Is binnen', wacht: 'Wacht', bezig: 'In de stoel', klaar: 'Mag afrekenen', betaald: 'Geweest', weg: 'Niet geweest' } },
  kassa: { kop: 'Bon', fooi: 'Fooi', totaal: 'Totaal', niets: 'Niets te betalen', knop: 'Tot ziens, {naam}', door: 'Verder', groei: 'Vakwerk', lening: 'Waarvan {n} euro terug naar Vera', sterren: '{n} van 5 sterren' },
  avondpagina: { kop: 'De dag zit erop', bewogen: 'Doelen', dagdoel: 'Doel van vandaag', gehaald: 'Gehaald, {n} euro erbij', gemist: 'Morgen een nieuwe kans', morgen: 'Tot morgen', oordeel: 'Naar het oordeel van Vera' },
  oordeel: { kop: 'Het oordeel', gehaald: 'Gehaald', net: 'Niet gehaald', vertrouwen: 'Vertrouwen', bonus: 'Bonus van Vera: {n} euro', promotie: 'Promotie', knop: 'Naar het volgende seizoen' },
  hud: { dagAf: 'Doel van vandaag gehaald', volgende: 'Volgende', straks: 'om {t}', klaar: 'Alle klanten zijn geweest', inklappen: 'Inklappen', uitklappen: 'Uitklappen' },
  pauze: { kop: 'Pauze', geluid: 'Geluid', muziek: 'Muziek', kijk: 'Kijksnelheid', vrij: 'Kijken zonder drukken', groot: 'Grotere tekst', rustig: 'Rustig beeld', aan: 'Aan', uit: 'Uit', verder: 'Verder spelen', weg: 'Naar het begin' },
  rommel: ['Mooi gedaan. Alleen de vloer mag wel een bezem zien.', 'Fijn geholpen, al lag er nog wat rond.'],
  later: ['Geeft niet, ik kom een andere keer terug.', 'Vandaag kwam het niet uit. Tot gauw.'],
  terugMatig: 'Vorige keer ging het om {iets}. Vandaag krijgen we het vast mooier.',
  klant: {
    fenna: klant('Fenna', 'Hoi! Ik ben Fenna. Een collega zei dat ik hier moest zijn.', ['Hoi! Mijn klas vroeg of ik mooi terugkom.', 'Eindelijk vrij. Ik heb zo veel te vertellen.'], ['Vorige keer deed je {iets}. Zelfs groep vijf merkte het.', 'Ik denk nog aan de vorige keer, met {iets}.'],
      ['Ik ben zo blij! Morgen loop ik stralend de klas in.', 'Dit is echt de fijnste middag van de week.'], ['Heel mooi, dank je wel!'], ['Leuk geworden. Ik moet er even aan wennen.'], ['Niet helemaal wat ik dacht, maar lief geprobeerd.']),
    yasmin: klant('Yasmin', 'Hallo. Ik ben Yasmin. Het voelt hier als een rustig nummer.', ['Hallo weer. Ik heb de hele weg geneuried.', 'Vanavond speel ik. Maak me wakker en zacht.'], ['Sinds vorige keer, met {iets}, heb ik een liedje geschreven.'],
      ['Dit klinkt als een refrein dat blijft hangen.', 'Ik herken mezelf, maar dan in het zonlicht.'], ['Zacht en mooi. Dank je.'], ['Een fijn couplet, nog geen refrein.'], ['Het was een beetje vals, maar we oefenen.']),
    noor: klant('Noor', 'Hoi, ik ben Noor. Ik doe onderzoek naar goede salons.', ['Ik heb tentamenweek. Verwen me wetenschappelijk.', 'Hoi! Nieuwe hypothese: hier word je vrolijk.'], ['Proef van vorige keer geslaagd: {iets} bleef drie dagen mooi.'],
      ['Resultaat significant. Ik ben dolblij!', 'Dit is beter dan mijn hele scriptie.'], ['Mooie uitkomst. Ik noteer een acht.'], ['Voorlopige conclusie: aardig.'], ['De proef mag over, denk ik.']),
    meilin: klant('Mei-Lin', 'Goedemiddag. Mei-Lin. Ik kijk graag hoe iets gemaakt wordt.', ['Ik heb precies een uur. Dat past.', 'Goedemiddag. Het licht staat hier goed.'], ['Vorige keer was {iets} strak. Zo wil ik het weer.'],
      ['Geen millimeter ernaast. Indrukwekkend.', 'Dit zou ik zo op tekening zetten.'], ['Zorgvuldig werk. Dank je.'], ['Het klopt grotendeels. De details nog.'], ['De lijn loopt niet waar ik hem had.']),
    elif: klant('Elif', 'Elif. Ik sta de hele dag achter de bar, nu wil ik zitten.', ['Dubbele dienst gehad. Doe je ding.', 'Ik had koffie mee moeten nemen. Voor jou ook.'], ['Vorige keer, {iets}: vaste gasten vroegen waar ik was geweest.'],
      ['Raak. Precies zoals besteld.', 'Jij krijgt morgen koffie van het huis.'], ['Goed gedaan, ik ben tevreden.'], ['Kan ermee door. Eerlijk is eerlijk.'], ['Dit had ik niet zo besteld.']),
    ingrid: klant('Ingrid', 'Dag. Ingrid de Boer. Ik ben benieuwd, en ik let op.', ['Dag. Ik heb mijn leesbril niet op, dus wees eerlijk.', 'Zo, de juf is er weer.'], ['Over {iets} van vorige keer: mijn leesclub was onder de indruk.'],
      ['Een tien. En die geef ik nooit.', 'Kijk eens aan. Daar zit vakmanschap.'], ['Ruim voldoende, met een krul erbij.'], ['Een zesje. Dat kan beter, en dat weet je.'], ['We spreken dit na de les nog even door.']),
    lotte: klant('Lotte', 'Hoi, ik ben Lotte, van de bakkerij. Ik ruik nog naar kaneel.', ['Om vier uur opgestaan, nu ben ik aan de beurt.', 'Ik heb koekjes bij me. Voor straks.'], ['Van vorige keer bleef {iets} mooi tot na de zaterdagdrukte.'],
      ['Zoet! Ik ben helemaal opgeknapt.', 'Hier word ik net zo blij van als van vers brood.'], ['Lekker hoor, dank je wel.'], ['Niet slecht. Iets korter in de oven, zeg maar.'], ['Deze is een beetje ingezakt, geeft niet.']),
    amara: klant('Amara', 'Amara Okafor. Men zegt dat u goed bent. Dat toetsen we.', ['Ik heb een zware zitting gehad. Verras me aangenaam.', 'U weet het: ik houd van resultaat.'], ['Inzake {iets} van vorige keer: geen klachten. Uitzonderlijk.'],
      ['Ik rust mijn zaak. Voortreffelijk.', 'Dit is bewijs van vakmanschap.'], ['Akkoord, en met genoegen.'], ['Toelaatbaar. Niet meer dan dat.'], ['Ik teken bezwaar aan, vriendelijk.']),
    priya: klant('Priya', 'Hallo, ik ben Priya. Na de nachtdienst zoek ik rust.', ['Even niemand die mij piept. Heerlijk.', 'Hallo. Zorg jij nu eens voor mij.'], ['Na vorige keer, met {iets}, vroeg de hele afdeling je naam.'],
      ['Ik voel me genezen. Echt waar.', 'Zo zorgvuldig. Dank je, uit mijn hart.'], ['Heel prettig, ik kan er weer tegen.'], ['Het gaat. Met wat rust wordt het beter.'], ['Een beetje gevoelig nog, maar het komt goed.']),
    daan: klant('Daan', 'Daan. Ik ben kok. Mijn zus zei dat ik moest gaan.', ['Weer ik. Vanavond veertig couverts.', 'Ik heb een uurtje tussen lunch en diner.'], ['Door {iets} van vorige keer herkende mijn zus me bijna niet.'],
      ['Chef, dit is topklasse.', 'Hier kan mijn keuken nog wat van leren.'], ['Prima. Precies gaar.'], ['Kan. Volgende keer iets scherper.'], ['Er mist iets. Geen ramp.']),
    sofia: klant('Sofia', 'Hola! Sofia. Ik dans. Stilzitten kan ik ook, een beetje.', ['Vanavond optreden! Maak me vurig.', 'Hola! Mijn voeten doen pijn, de rest mag stralen.'], ['Met {iets} van vorige keer kreeg ik drie keer applaus.'],
      ['Olé! Dit is precies het vuur dat ik zocht.', 'Ik wil meteen dansen.'], ['Mooi, het beweegt met me mee.'], ['Aardig, maar het ritme mist nog.'], ['Hmm. We proberen het nog eens, met passie.']),
    zola: klant('Zola', 'Dag lieverd. Ik ben Zola. Vertel eens, voel je je hier thuis?', ['Dag lieverd. Ik heb je gemist.', 'Vanavond zing ik. Maak mijn handen en gezicht zacht.'], ['Vorige keer, {iets}: dat zag men tot op de achterste rij.'],
      ['Prachtig, lieverd. Ik ga hier een lied over zingen.', 'Zo warm en zo goed. Dank je.'], ['Heel fijn, schat.'], ['Lief gedaan. De volgende keer nog mooier.'], ['Ach, niet elke noot is raak.']),
  },
};
/** A client without words of their own (added later) still has something to say. */
const gewoon = klant('', 'Hallo! Ik ben hier voor het eerst.', ['Hallo, fijn om er weer te zijn.'], ['Vorige keer ging het om {iets}. Dat beviel.'], ['Prachtig, dank je wel!'], ['Mooi, dank je.'], ['Het is goed zo.'], ['Niet helemaal gelukt, geeft niet.']);
export const klantWoorden = id => W.klant[id] || { ...gewoon, naam: id.charAt(0).toUpperCase() + id.slice(1) };
export default W;
