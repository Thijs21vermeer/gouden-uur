// Kwame Boateng: airline pilot, calm voice, speaks as if there are two hundred people behind him. Very short coils that want a new fade every other week.
// The way of working is Omar's (omar.js): the coils on top stay, the clipper and the outline do the rest. The fields are explained in fenna.js.
import { roundJudge, barberJudge } from './common.js';
import { stappen } from './omar.js';

// stijl: a barber's cut (game/barber.js). top, side, nape: centimetres that stay. fade: where the bare skin ends
const cuts = {
  fade: { stijl: 'natuur', side: .6, nape: .6, fade: 'midden', off: .5 }, hoog: { stijl: 'natuur', side: .6, nape: .6, fade: 'hoog', off: .5 }, laag: { stijl: 'natuur', side: 1, nape: 1, fade: 'laag', off: .5 },
  buzz: { stijl: 'buzz', top: .9, side: .6, nape: .6, fade: 'laag', bold: true, off: 2 },
};
const OLD = ['rand', 'honing', 'verras'], NAT = ['fade', 'hoog', 'laag'];

export default {
  id: 'kwame', name: 'Kwame', full: 'Kwame Boateng', age: 36, job: 'piloot', time: '12.30', trait: 'bedaard', treatments: ['huid', 'haar', 'makeup'], hij: true,
  files: { client: 'assets/clients/kwame/client.glb', scalp: 'assets/clients/kwame/scalp.glb', colliders: 'assets/clients/kwame/colliders.json', fields: 'assets/clients/kwame/body-fields.bin' },
  aard: { op: 2.5, lach: .55 },   // upright, calm, he smiles with his eyes (look/living.js)
  look: { skin: '#5a3b2c', hair: '#14100e', shape: 'round', top: '#c9c0ae' }, cape: '#efe5d9',
  beard: { stijl: 'sik', wang: 3, kin: 4, snor: 3.4, dik: .11, dicht: 96, krul: .55, sta: .85, kleur: [.0120, .0100, .0092], licht: [.040, .026, .018], lichtdeel: .06, schaduw: [.42, .40, .40], grond: [.0062, .0050, .0045, .85], glad: 1, kaal: [.075, .027, .012] },   // a small neat goatee, look/baard.js
  hair: { type: 'coily', length: .062, man: { top: .06, side: .036, nape: .034 }, thickness: 1, colour: 'black' }, knots: 1, curls: true,
  shape: { c: [0, 1.262, -.012], r: [.100, .120, .114], short: { floor: .02, side: .6, nape: .4 } },
  tools: { vorm: { vormaf: { def: .5, max: 2.5 } }, tondeuse: { manier: { def: 'opzet' } }, afrokam: { slag: { def: 'helemaal' } }, borstel: { kracht: { def: 40 } } },
  extra: ['grovekam', 'creme', 'diffuser', 'vorm', 'afrokam'], hide: ['krultang', 'stijltang', 'schaar', 'toupeer', 'rondeborstel'],
  wishes: { ...cuts, rand: { off: .5, strict: true }, honing: { off: .5, colour: 'warm' }, verras: { off: 1, bold: true, free: true, mood: 'surprised' } },
  moods: {},
  steps: stappen(cuts, OLD, NAT),

  visits: [{ hair: { length: .058, man: { top: .056, side: .033, nape: .032 } }, knots: 1, lean: 'laag' }, { hair: { length: .068, man: { top: .066, side: .042, nape: .04 } }, knots: 2, lean: 'hoog' }, { hair: { length: .06, man: { top: .058, side: .035, nape: .034 } }, knots: 1, lean: 'fade' }],
  judge: barberJudge(roundJudge),

  text: { nl: {
    line: 'Piloot, vannacht geland uit Accra',
    // what he asks of the work (src/salon/eisen.js): a few of these each visit
    eisen: {
      intro: 'Ik loop altijd een lijst af voor vertrek. Dit is de lijst.', vrij: 'Vandaag geen lijst. Jij hebt de besturing.',
      harten: ['We zijn wat afgeweken van de route. Maar we staan aan de grond.', 'De helft van de lijst is afgevinkt. We gaan door.', 'Bijna alles in orde. Een rustige vlucht.', 'Alle punten afgevinkt. Perfecte landing.'],
      huid: [['soort:haartje', 'Ingegroeide haartjes in mijn nek, van de boord'], ['maskerkleur:kool', 'Het zwarte masker, graag'], ['soort:meeeter', 'Mijn neus, die droogt uit op tien kilometer hoogte'], ['alle', 'Alles nalopen. Ik sla nooit iets over']],
      wenkbrauwen: [['strak', 'Strakke lijn, zoals een landingsbaan'], ['nietdunner', 'Niet dunner maken'], ['geenkleur', 'Geen kleur nodig'], ['gelijk', 'Links en rechts op gelijke hoogte']],
      wimpers: [['geenmascara', 'Geen mascara, er is een kledingvoorschrift'], ['alleenlift', 'Een klein beetje stijgen, meer niet'], ['stijl:natuurlijk', 'Natuurlijk, dat niemand het omroept']],
      nagels: [['kort', 'Kort, ik zit de hele dag aan knopjes'], ['glans', 'Een nette glans, passagiers kijken naar je handen'], ['geenkunst', 'Geen versiering, dat leidt af'], ['riem', 'De nagelriemen, die drogen uit in de lucht']],
      haar: [['fade', 'Een vloeiende overgang, zonder turbulentie'], ['olie', 'Een beetje olie, de lucht daarboven is droog'], ['kleurvrij', 'Mijn eigen kleur houden'], ['geenlak', 'Geen lak'], ['gewassen', 'Wassen, ik heb elf uur een koptelefoon op gehad']],
      makeup: [['kringen', 'De nachtvlucht onder mijn ogen mag weg'], ['mat', 'Mat, er zitten veel lampjes in een cockpit'], ['naturel', 'Zo dat het tegen een uniform kan'], ['geenlip', 'Mijn lippen niet, die moeten straks omroepen'], ['contour', 'Een beetje schaduw. Voor het portret op kantoor']],
    },
    intake: {
      makeup: 'De maatschappij wil een foto. Ik heb vannacht zeshonderd kilometer per uur gevlogen, en dat zie je.',
      hello: ['Goedemiddag. Kwame. Fijn dat u vandaag met mij vliegt. Sorry, macht der gewoonte.', 'Dag. Ik ben op tijd. Ik ben altijd op tijd.'],
      huid: 'Boven de wolken is de lucht zo droog als beschuit. Mijn huid heeft dorst.',
      wenkbrauwen: 'Mijn copiloot zegt dat ik boos kijk. Ik kijk alleen naar de hoogtemeter.',
      wimpers: 'Mijn dochter zegt dat ik mooie wimpers heb. Ze is zes, dus het klopt.',
      nagels: 'Er kijken elke dag mensen naar mijn handen. Die handen mogen er netjes uitzien.',
      haar: 'Elke twee weken een nieuwe fade. Dat staat in mijn agenda, tussen Accra en Oslo.',
    },
    wishes: {
      fade: { name: 'Fade', sub: 'Halverwege kaal, bovenop blijft het' },
      hoog: { name: 'Hoge fade', sub: 'Tot aan de slapen, heel strak' },
      laag: { name: 'Lage fade', sub: 'Alleen rond het oor en de nek' },
      buzz: { name: 'Heel kort', sub: 'Nog geen centimeter, overal' },
      rand: { name: 'Alleen de rand', sub: 'Heel weinig eraf, rondom strak' },
      honing: { name: 'Honing', sub: 'Goud op de puntjes' },
      verras: { name: 'Verras me', sub: 'Jij mag alles bepalen' },
    },
    talk: {
      hello: 'Kwame. Ik vlieg op Afrika en terug. In deze stoel zit ik eindelijk eens niet vooraan.',
      helloR: [['ver', 'Wat was je verste vlucht?'], ['bang', 'Ben je weleens bang daarboven?'], ['welkom', 'Welkom aan boord.']],
      ver: 'Elf uur en veertig minuten. Aan het einde weet je alles van je copiloot.',
      bang: 'Nee. Op de snelweg, daar ben ik bang.',
      welkom: 'Ha. Dat hoor ik nooit andersom. Dank je.',
      sits: ['Ik hoor geen motoren. Dat is wennen.', 'Neem rustig de tijd. We hebben geen haast, we zijn al geland.'],
      toWish: 'Mijn pet zit strak, dus de zijkant moet strak. Welke koers kiezen we?',
      wish: {
        fade: 'Een fade tot halverwege. Vloeiend, zoals een goede daling.',
        hoog: 'Hoger dan anders. Tot aan mijn slapen. Mijn dochter vindt dat ik wel wat durf mag.',
        laag: 'Laag houden vandaag. Alleen de nek en rond de oren netjes.',
        buzz: 'Alles kort, van voor tot achter. Dan past de pet eindelijk echt.',
        rand: 'Alleen de rand bijwerken. Een klein onderhoud, zeg maar.',
        honing: 'Honing op de puntjes. Ik heb twee weken vrij. Wat in Oslo gebeurt, blijft in Oslo.',
        verras: 'Ik geef de besturing aan jou. Dat doe ik bijna nooit.',
      },
      ready: [['go', 'Komt goed. Riemen vast.'], ['other', 'Toch liever iets anders']],
      readyGo: 'Begrepen. We zijn klaar voor vertrek.',
    },
    say: {
      back: ['Welkom terug. Ik heb mijn stoel rechtop gezet.'],
      capeOn: ['Een deken. Businessclass.'], capeNone: ['Mag ik een deken? Anders valt het op mijn overhemd.'], capeOff: ['Dank je. Het was een prettig verblijf.'],
      cold: ['Ho. Dat is de buitentemperatuur op grote hoogte.'], hot: ['Dat is te warm. Mag het een paar graden lager?'], tempOk: ['Aangename temperatuur aan boord.'],
      water: ['Zo klinkt regen op de voorruit.'], lather: ['Ik val bijna in slaap. Dat mag, ik ben niet aan de beurt.', 'Dit zit bij geen enkel ticket in.'], rinse: ['Alles spoelt netjes weg.'], cond: ['Dat heeft het nodig, na elf uur lucht.'], towel: ['Een warme doek. Die kreeg je vroeger ook aan boord.'],
      dryFoam: ['Volgens de lijst komt eerst het water.'],
      tangle: ['Lichte turbulentie.', 'Rustig daar. Dat zat vast.'], tangleOk: ['Niets van gemerkt. Knap gestuurd.'], tanglesGone: ['We zijn uit de wolken.'],
      comb: ['Met zo weinig haar? Heel grondig.'], part: ['Een scheiding. Net een landingsbaan.'], clip: ['Klem erin, prima.'],
      creme: ['Eindelijk iets te drinken.', 'Dat ruikt naar vakantie.'], moist: ['Precies. Vocht is alles, daarboven.'], scrunch: ['Zachtjes knijpen, ja.'],
      diffuser: ['Klinkt als een motor in de verte. Rustgevend.'], blown: ['Zijwind. Hou je hem vast?'], dried: ['Droog en gecontroleerd.'], brushDry: ['Droog borstelen? Dat staat niet in het handboek.'],
      pick: ['Iets meer hoogte. Heel goed.'], twist: ['Doet mijn dochter ook, met haar poppen.'],
      outline: ['Volg de lijn maar. Ik zit stil.', 'Koers houden. Mooi zo.'], outlineDone: ['Rondom strak. Dat hoor ik aan je tondeuse.'], crisp: ['Dat is een zuiver geluid.'],
      curls: ['Klein, maar met karakter.'], wetCut: ['Kun je beter droog doen, dan zie je de vorm.'],
      cutFirst: ['We zijn los van de grond.'], cutFirstBig: ['Zo! Steile start.'], cutMuch: ['We zijn een stuk lichter nu.'], cutSmall: ['Kleine correcties. De beste manier.'], cutLarge: ['Dat was een flinke bocht.'], cutLargeOk: ['Goed zo. Doorzetten.'],
      tooMuch: ['Denk aan de brandstof. Er moet wat overblijven.'],
      layers: ['Lagen, net als wolken.'], fringe: ['Een pony? Bij mij? Interessante route.'], fringeSide: ['Een beetje scheef hangen we wel.'], fringeShort: ['Dat is laag bij de grond.'], thin: ['Uitdunnen mag.'], point: ['Tik, tik, tik. Netjes.'], clippers: ['Motor één gestart.'], clippersBig: ['Alles eraf? Dan daalt mijn luchtweerstand.'],
      uneven: ['Links hangt hij iets lager, geloof ik.'],
      mixNatural: ['Exact afmeten. Zo hoort het.'], mixBold: ['Dat is de kleur van een zonsopgang boven de Sahara.'], mixBleach: ['Dit is serieus spul. Raampje open?'], paint: ['Koud. Net de vleugels ontdooien in Oslo.'], foil: ['Zilver. Nu ben ik zelf het vliegtuig.'], bal: ['Mooi egaal. Rustige hand.'],
      waitStart: ['Hoe lang is de vluchttijd?'], waitLong: ['We cirkelen nu al een tijdje.'], colourOk: ['Dat vangt het licht. Prachtig.'], colourPatchy: ['Hier zit nog een gat in het wolkendek.'], colourOdd: ['Deze bestemming stond niet op mijn ticket.'], colourSurprise: ['Hahaha. De copiloot gaat dit de hele vlucht noemen.'],
      dryer: ['Warme lucht van achteren. Meewind.'], tooHot: ['Mijn oor geeft een waarschuwingslampje.'], volume: ['We stijgen!'], curl: ['Nog een krul? Er is plek genoeg.'], wetIron: ['Dat sissen klinkt niet goed. Even controleren?'], straight: ['Steil? Dat haalt hij niet.'], tease: ['Daar past geen pet meer overheen.'], spray: ['Ho, mist.'], wax: ['Een klein laagje. Prima.'], oil: ['Dat glanst als een nieuwe motor.', 'Precies genoeg. Dank je.'],
      neck: ['Ha! Nee. Daar zit het knopje voor lachen.'], mirror: ['De achterkant zie ik nooit. Ziet er goed uit.'], spin: ['Een bocht naar rechts. Heel soepel.'], sweep: ['Cabine schoon. Heel netjes.'], nothing: ['Zijn we er al?'],
      undo: ['Even doorstarten. Heel verstandig.'], poke: ['Zegt u het maar.'],
    },
    visits: [
      { hello: 'Mijn dochter mocht gisteren mee in de cockpit. Op de grond, hoor.', helloR: [['leuk', 'Wat vond ze ervan?'], ['later', 'Wordt ze ook piloot?']], leuk: 'Ze drukte op het knopje voor de riemen. Veertien keer.', later: 'Nee. Ze wordt het vliegtuig, zegt ze.', toWish: 'Twee weken voorbij. Tijd voor onderhoud. Laag houden, denk ik.' },
      { hello: 'Vandaag ben ik gezagvoerder geworden. Vier strepen op mijn mouw.', helloR: [['gefeliciteerd', 'Gefeliciteerd, kapitein!'], ['vieren', 'Hoe ga je dat vieren?']], gefeliciteerd: 'Dank je. Mijn vader heeft gehuild, en die huilt nooit.', vieren: 'Hier, bij jou. En daarna met jollof bij mijn ouders.', toWish: 'Er komt een nieuwe pasfoto. Doe hem hoog. Ik durf het aan.' },
      { hello: 'Ik vloog vannacht boven het noorderlicht. Tweehonderd mensen sliepen.', helloR: [['wakker', 'Heb je ze wakker gemaakt?'], ['mooi', 'Dat moet mooi zijn geweest.']], wakker: 'Heel zachtjes, over de speaker. Niemand heeft geklaagd.', mooi: 'Groen, van links naar rechts. Ik heb er geen woorden voor, en ik praat voor mijn werk.', toWish: 'Terug op aarde groeit het gewoon door. Zelfde fade als anders?' },
    ],
    small: [
      { q: 'Waar wil jij naartoe, als je morgen kon vertrekken?', r: [['Ergens met zon.', 'Dan raad ik Accra aan. Neem een hoed mee.'], ['Nergens, ik zit hier goed.', 'Dat hoor ik niet vaak. Mooi antwoord.']] },
      { q: 'Weet je wat passagiers altijd vragen?', r: [['Of het veilig is?', 'Nee. Of er nog tomatensap is.'], ['Hoe laat we landen?', 'Precies. En dan zeg ik: na het opstijgen.']] },
      { q: 'Ik slaap het beste in een stoel. Dat is geen grap.', r: [['Beroepsafwijking?', 'Ja. Thuis zit ik ook weleens rechtop in bed.'], ['Ga je gang.', 'Straks. Ik wil dit niet missen.']] },
      { q: 'Mijn oma dacht dat ik buschauffeur was. Een bus met vleugels.', r: [['Had ze gelijk?', 'Helemaal. Alleen kun je onderweg niet uitstappen.'], ['Is ze ooit meegevlogen?', 'Eén keer. Ze heeft voor iedereen kip meegenomen.']] },
      { q: 'Jij praat rustig. Je zou het goed doen op de radio van de toren.', r: [['Wat moet ik dan zeggen?', 'Zeg eens: u mag landen.'], ['Liever niet, zeg.', 'Snap ik. Hier vallen alleen haren naar beneden.']] },
      { q: 'Heb jij weleens iets op de verkeerde plek geland?', r: [['Een kam in de koffie.', 'Kan gebeuren. Dat noemen wij een incident.'], ['Nooit.', 'Keurig. Dan mag je bij ons solliciteren.']] },
    ],
    final: {
      open: { delighted: 'Dames en heren, we zijn geland. Dit is prachtig.', happy: 'Strak. Zo kan ik weer voor de spiegel van de cockpit.', neutral: 'Even de instrumenten controleren.', nervous: 'Hier spreekt uw gezagvoerder. We hebben een klein probleem.' },
      lenGood: 'Precies zoveel eraf als gepland.', lenShort: 'Heerlijk kort. De pet glijdt er zo overheen.', lenLess: 'Er had nog iets meer af gekund.', lenMore: 'We zijn lager uitgekomen dan gepland. Het groeit terug.', lenFreeShort: 'Kort! Dat voelt snel.', lenFreeLong: 'Je hebt hoogte gehouden. Mooi.',
      stijlJa: 'Precies de koers die we hadden afgesproken.', stijlBijna: 'Bijna op koers. Nog een kleine correctie.', stijlNee: 'We zijn ergens anders uitgekomen dan gepland.', zijNiet: 'De zijkant is nog zoals bij vertrek.', zijLang: 'Aan de zijkant is het nog wat zwaar.',
      fadeJa: 'Die fade. Daar zit geen hobbel in.', fadeStreep: 'Aan de zijkant voel ik nog een randje.', fadeNee: 'Onderaan had het nog kaler gemogen.', topKort: 'Bovenop is er wel veel af.', topLang: 'Bovenop had er nog iets af gemogen.', topGoed: 'Bovenop precies op hoogte.',
      round: 'De rand is rondom strak. Vakwerk.', almost: 'Bijna rond. Daar nog een klein stukje.', uneven: 'De rand slingert iets. Zijwind, zeker.', missed: 'Aan die kant ben je nog niet geweest.', noShape: 'De rand is nog zoals bij vertrek.',
      soft: 'En zacht. Mijn dochter gaat voelen.', layersYes: 'Er zit ineens vorm in.', fringeYes: 'Van voren klopt het ook.', fringeNo: '',
      colourYes: '{Shade}. Dat glimt als de ochtend.', colourOther: '{Shade}. Andere bestemming, wel mooi weer.', colourPatchy: 'De kleur is hier wat dunner.', colourNo: 'De kleur bewaren we voor de volgende vlucht.', colourPart: 'Dat {shade} ertussen vangt het licht.', colourFree: '{shade}! Daar gaat mijn uniform van blozen.',
      curl: 'De krul staat er goed op.', volume: 'We hebben flink hoogte gewonnen.', smooth: 'Glanzend als een nieuwe vleugel.', wet: 'Er valt nog een bui in mijn nek. Even drogen?', cape: 'Mag de deken af?',
      gentle: 'Ik heb niets gevoeld. Zachte landing.', rough: 'Er was wat turbulentie. Maar we zijn er.', knots: 'Achterop zit nog iets vast, geloof ik.', nothing: 'Volgens mij zijn we nog niet opgestegen. Wel goed gezeten.',
      end: { delighted: 'Bedankt voor deze vlucht. Ik boek meteen de volgende.', happy: 'Dank je wel. Tot over twee weken.', neutral: 'Bedankt. Thuis kijk ik nog een keer goed.', nervous: 'Kunnen we nog een rondje maken? Morgen zie ik tweehonderd mensen.' },
    },
    tasks: {
      gesprek: 'Praat met Kwame en kies samen wat het wordt.', omtrek: 'Volg de gouden lijn en knip zijn haar rond in vorm.', omrond: 'Draai om hem heen en maak de rest net zo kort.', strak: 'Trek de rand strak met de tondeuse, langs zijn voorhoofd, oren en nek.', vocht: 'Wrijf crème door zijn haar, dat is droog van het vliegen.', diffuus: 'Droog zijn haar rustig met de diffuser.', afwerk: 'Wrijf een beetje olie in, dan glanst het.',
    },
  } },
};
