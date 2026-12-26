// Lotte Visser: a baker with rosy cheeks and honey blonde waves that have been under a hat since four this morning. Always warm, always flour somewhere.
// The fields are explained in fenna.js.
import { S } from '../game/steps.js';
import { lineTasks, lineJudge } from './common.js';

const kinds = { layers: ['laagjes', 'gordijn'], fringe: ['gordijn'] };

export default {
  id: 'lotte', name: 'Lotte', full: 'Lotte Visser', age: 40, job: 'bakker', time: '17.00', trait: 'goedlachs', treatments: ['huid', 'nagels'],
  files: { client: 'assets/clients/lotte/client.glb', scalp: 'assets/clients/lotte/scalp.glb', colliders: 'assets/clients/lotte/colliders.json', fields: 'assets/clients/lotte/body-fields.bin' },
  look: { skin: '#f0cbb6', hair: '#c39a5c', shape: 'straight', top: '#d9b77e' }, cape: null,
  hair: { type: 'wavy', length: .37, thickness: .55, colour: [.40, .245, .108] }, knots: 5,
  tools: {}, extra: [], hide: [],
  steps: [S.welkom, S.cape, S.wassen, S.ontwarren, S.verdelen, { ...S.knippen, tasks: lineTasks(kinds) }, { ...S.kleuren, wish: ['honing', 'verras'] }, S.drogen, S.stylen, S.afronden],
  wishes: { golf: { off: 3, strict: true }, laagjes: { off: 3 }, gordijn: { off: 2 }, honing: { off: 1.5, colour: 'warm' }, verras: { off: 4, bold: true, free: true, mood: 'happy' } },
  moods: {},

  visits: [{ hair: { length: .39 }, knots: 5, lean: 'golf' }, { hair: { length: .37 }, knots: 4, lean: 'gordijn' }, { hair: { length: .4 }, knots: 6, lean: 'honing' }],
  judge: lineJudge(kinds),

  text: { nl: {
    line: 'Bakt sinds vier uur, lacht nog steeds',
    // what she asks of the work (src/salon/eisen.js): a few of these each visit
    eisen: {
      intro: 'Ik heb een bestelling! Drie dingen, om mee te nemen.', vrij: 'Verras me maar. Ik lust alles.',
      harten: ['Dit had ik niet besteld. Maar ik neem het lekker mee.', 'Een paar dingen goed gerezen. Smaakt naar meer!', 'Bijna het hele recept. Op een snufje na.', 'Precies volgens het recept. Ik ben helemaal goudbruin!'],
      huid: [['soort:puistje', 'Die rode puistjes van de warmte'], ['maskerkleur:munt', 'Het koele masker, ik gloei zo'], ['maskerheel', 'In één keer eraf, als bakpapier'], ['soort:bult', 'Die ene bult. Hij rijst nog steeds.']],
      wenkbrauwen: [['blad', 'Voller met fijne streepjes, ik heb zo weinig'], ['kleur:lichtbruin', 'Een tintje donkerder, geen chocola'], ['gel', 'Met gel, dan blijft het meel eraf'], ['los', 'Geen losse haartjes, die vallen in het deeg'], ['nietdunner', 'Niet dunner, ik heb al bijna niks']],
      wimpers: [['stijl:pop', 'Grote ogen, vrolijk en rond'], ['kleur:bruin', 'Bruin, als kaneel'], ['geenmascara', 'Geen mascara, dat smelt bij de oven'], ['alleenlift', 'Alleen een lift, de rest valt in het beslag']],
      nagels: [['kort', 'Kort, voor het kneden'], ['riem', 'Het deeg eruit en de randjes netjes'], ['kleur:melkwit', 'Melkwit, als glazuur'], ['kleur:balletroze', 'Roze als een spekje'], ['geenkunst', 'Niets wat in het brood kan vallen']],
      haar: [['volume', 'Goed gerezen, met veel lucht'], ['droog', 'Lekker droog en warm'], ['pijnloos', 'Zachtjes, mijn hoofd is gauw rood'], ['kleurvrij', 'Mijn eigen blond houden'], ['schouders', 'Lang genoeg voor een staart']],
      makeup: [['blos', 'Wangen als net uit de oven'], ['kringen', 'Ik bak elke nacht. Dat hoef je niet te zien'], ['gloss', 'Lippen met glazuur'], ['look:festival', 'Festival, met alle hagelslag erop'], ['sproeten', 'Sproetjes erbij, als maanzaad']],
    },
    intake: {
      makeup: 'Meestal zit er bloem op mijn gezicht. Doe vandaag eens iets anders.',
      hello: ['Hallo hallo! Lotte. Ik heb broodjes bij me, voor straks.', 'Dag! Ik ben Lotte. Als er meel van me afvalt, dat hoort zo.'],
      huid: 'Mijn wangen staan altijd op stand oven. Kun jij ze een beetje blussen?',
      wenkbrauwen: 'Mijn wenkbrauwen? Die zijn blond. En meestal wit, van het meel.',
      wimpers: 'Laatst kwam ik iets te dicht bij de oven. Sindsdien zijn mijn wimpers wat, eh, geroosterd.',
      nagels: 'Onder mijn nagels woont deeg. Al twintig jaar. Zeg maar gedag.',
      haar: 'Mijn haar zit de hele nacht onder een muts. Zo ziet het er ook uit.',
    },
    wishes: {
      golf: { name: 'Frisse punten', sub: 'Drie centimeter korter' },
      laagjes: { name: 'Luchtige laagjes', sub: 'Zodat het weer opveert' },
      gordijn: { name: 'Lokken langs haar wangen', sub: 'Laagjes, en een zachte pony' },
      honing: { name: 'Honing erdoor', sub: 'Warm goud in haar blond' },
      verras: { name: 'Verras me', sub: 'Jij mag alles bepalen' },
    },
    talk: {
      hello: 'Lotte! Van de bakker op de hoek. Je kent me vast, maar dan met een muts op.',
      helloR: [['brood', 'Van die kaneelbroodjes?'], ['vroeg', 'Hoe laat sta jij op?'], ['warm', 'Wat gezellig dat je er bent.']],
      brood: 'Ja! Ik heb er twee bij me. Eerlijk gezegd waren het er drie.',
      vroeg: 'Om drie uur. De merels en ik, verder niemand.',
      warm: 'Vind ik ook. Zitten, en iemand anders die iets doet. Feest.',
      sits: ['Ik heb net mijn ogen dichtgedaan. Heel even.', 'Zullen we verder kneden?'],
      toWish: 'Het moet onder een muts passen en daarna weer leuk opspringen. Kan dat?',
      wish: {
        golf: 'Drie centimeter van de punten. De korstjes eraf, zeg maar.',
        laagjes: 'Laagjes! Daar weet ik alles van. Maar dan van bladerdeeg.',
        gordijn: 'Iets zachts langs mijn wangen. Dan zie je dat rood niet zo.',
        honing: 'Honing erdoor. Dat maakt alles beter, dat is bij koek ook zo.',
        verras: 'Bak er maar iets moois van. Ik eet alles.',
      },
      ready: [['go', 'We gaan beginnen, Lotte.'], ['other', 'Toch liever iets anders']],
      readyGo: 'Heerlijk. Ik ruik nu al iets goeds.',
    },
    say: {
      back: ['Daar ben je! Ik heb nog een half broodje voor je bewaard.'],
      capeOn: ['Nu ben ik een soes.'], capeNone: ['Er zit al meel op deze trui, maar haar erbij? Nee, toch?'], capeOff: ['Uit de vorm!'],
      cold: ['Hoei! Dat is water uit de koelcel.'], hot: ['Ho, dat is oventemperatuur!'], tempOk: ['Lauw, precies goed voor gist.'],
      water: ['Er spoelt een half pak bloem mee.'], lather: ['Dat is kneden! Je doet het goed.', 'O, ik rijs er helemaal van.', 'Nog een minuutje, dan ben ik gaar.'], rinse: ['Alles schoon. Zelfs achter mijn oren?'], cond: ['Dat glijdt als roomboter.'], towel: ['Lekker onder een doek. Rusten en rijzen.'],
      dryFoam: ['Volgens het recept hoort daar water bij.'],
      tangle: ['Au! Een krentje.', 'Oef. Die is van onder de muts.'], tangleOk: ['Hé, die kwam los als een koekje van bakpapier.'], tanglesGone: ['Geen klontje meer te vinden!'],
      comb: ['Zo glad strijk ik glazuur ook.'], part: ['Doormidden, als een pistolet.'], clip: ['Die gebruik ik voor zakken meel.'],
      cutFirst: ['Het eerste plakje.'], cutFirstBig: ['Zo, dat was meteen een halve taart.'], cutMuch: ['Er ligt daar genoeg voor een kat.'], cutSmall: ['Dunne plakjes. Netjes.', 'Knip knip. Net eierschalen.'], cutLarge: ['Oei, dat was een dikke snee.'], cutLargeOk: ['Hup, weg ermee! Lucht erin.'],
      tooMuch: ['Ho, laat je nog wat over voor morgen?'],
      layers: ['Millefeuille! Ik ben een millefeuille.'], fringe: ['Een pony! Past die onder mijn muts?'], fringeSide: ['Schuin. Als een plakje cake.'], fringeShort: ['Haha, die is een beetje gekrompen in de oven.'], thin: ['Luchtiger. Ja, dat wil ik altijd.'], point: ['Dat klinkt als hagelslag strooien.'], clippers: ['Mijn mixer zegt ook altijd zoiets.'], clippersBig: ['Nou, dan heb ik ook geen muts meer nodig.'],
      uneven: ['Hier is het een beetje scheef gerezen.'],
      mixNatural: ['Karamel! Mag ik proeven? Nee? Goed.'], mixBold: ['Dat is een feesttaart!'], mixBleach: ['Net eiwit. Kloppen tot er pieken in staan?'], paint: ['Koud! Net slagroom.'], foil: ['Klaar voor de oven.'], bal: ['Je glaceert me gewoon.'],
      waitStart: ['Rijzen. Nooit aan de deur komen, hè?'], waitLong: ['Ik ben hier goed in. Brood leert je wachten.'], colourOk: ['Goudbruin! Eruit, hij is klaar!'], colourPatchy: ['Hier wat lichter, daar wat bruiner. Marmercake.'], colourOdd: ['Dat staat in geen enkel kookboek.'], colourSurprise: ['Ha! De klanten laten hun brood vallen!'],
      dryer: ['Warme lucht. Ik voel me thuis.'], tooHot: ['Au! Mijn oor krijgt een korstje.'], volume: ['Hij rijst, hij rijst!'], curl: ['Een krul, als een kaneelbroodje.'], wetIron: ['Er komt stoom af, hoort dat?'], straight: ['Plat als een pannenkoek. Grappig.'], tease: ['Een bruidstaart! Nog een laag!'], spray: ['Hatsjoe! Net poedersuiker.'], oil: ['Een likje boter voor de glans.'],
      neck: ['Haha! Haha! O, ik doe het bijna in mijn broek!'], mirror: ['Van achteren ben ik ook een lekker ding.'], spin: ['Wiee! Net de deegmachine.'], sweep: ['Dat doe ik elke dag, met kruimels.'], nothing: ['Is hij al gaar? Ik zie nog niks.'],
      undo: ['Terug in het beslag. Handig.'], poke: ['Ja, dat is meel. Dat gaat er nooit af.'],
    },
    visits: [
      { hello: 'Vanochtend stond er een rij tot aan de brug. Voor mijn krentenbollen!', helloR: [['rij', 'Tot aan de brug?'], ['trots', 'Dat heb je verdiend.']], rij: 'Ik dacht dat er brand was. Maar nee. Krenten.', trots: 'Ik heb de hele dag gelachen. Mijn wangen doen er pijn van.', toWish: 'De puntjes zijn weer droog als oud brood. Snij jij de korstjes eraf?' },
      { hello: 'Mijn dochter wil ook bakker worden. Ze is negen en heel streng.', helloR: [['streng', 'Streng voor wie?'], ['leuk', 'Wat leuk!']], streng: 'Voor mij! Er zat gisteren te weinig kaneel in, zei ze. Ze had gelijk.', leuk: 'Ze heeft al een eigen schort. Met zakken, voor de kruimels.', toWish: 'Ze heeft een tekening van me gemaakt, met een pony. Zullen we hem laten uitkomen?' },
      { hello: 'We bestaan twintig jaar! Er komt een taart van een meter.', helloR: [['taart', 'Een meter hoog?'], ['jaar', 'Gefeliciteerd!']], taart: 'Hoog, ja. Mijn man staat nu met zijn armen eromheen. Ik moet zo terug.', jaar: 'Dank je! Twintig jaar, en één keer het zout vergeten. Eén keer.', toWish: 'Voor het feest wil ik glanzen als een geglazuurde bol. Honing, dacht ik?' },
    ],
    small: [
      { q: 'Wat is het lekkerste wat jij ooit gegeten hebt?', r: [['Brood van mijn oma.', 'Altijd het goede antwoord. Oma’s winnen.'], ['Jouw kaneelbroodje.', 'Slijmerd! Je krijgt er nog een.']] },
      { q: 'Om vier uur ’s nachts is de stad helemaal van mij.', r: [['Is dat niet eenzaam?', 'Nee hoor. De melkman zwaait, en de kat van nummer zes.'], ['Dat lijkt me mooi.', 'Het is het enige moment dat je de grachten hoort.']] },
      { q: 'Mijn deeg heeft een naam. Gerrit. Hij is elf jaar oud.', r: [['Gerrit?', 'Zuurdesem. Je moet hem voeren, anders gaat hij mopperen.'], ['Wat eet hij?', 'Meel en water. Hij is makkelijker dan mijn man.']] },
      { q: 'Kun jij een ei met één hand breken?', r: [['Nee, dat wordt een ramp.', 'Bij mij de eerste honderd ook. Mijn vader werd er dol van.'], ['Ja, hoor.', 'Dan kun je zaterdag beginnen. Om drie uur.']] },
      { q: 'Er is een meneer die elke dag één puntje bestelt. Elke dag hetzelfde.', r: [['Wat lief.', 'Ik bewaar altijd de mooiste voor hem. Hij weet het niet.'], ['Elke dag?', 'Al negentien jaar. Toen hij ziek was, bracht ik het langs.']] },
      { q: 'Dit licht. Zo kleurt een korst als hij bijna klaar is.', r: [['En dan?', 'Dan nog één minuut wachten. Dat is de kunst.'], ['Nu krijg ik honger.', 'Broodjes staan in de gang. Pak maar.']] },
    ],
    final: {
      open: { delighted: 'O! O, kijk nou! Ik ben een feestje!', happy: 'Wat leuk! Zo vers uit de oven.', neutral: 'Hm. Even laten afkoelen, denk ik.', nervous: 'O jee. Is dat hoe het moest worden?' },
      lenGood: 'Drie centimeter, afgewogen op de gram.', lenLess: 'Er had nog een korstje af gekund.', lenMore: 'Oei, dat is een dikke plak meer dan besteld.', lenShoulder: 'Precies op mijn schouders. Wat een lekkere lengte.', lenFreeShort: 'Zo kort! Dat scheelt een hoop onder de muts.', lenFreeLong: 'En nog lekker veel over. Dat vind ik fijn.',
      even: 'De onderkant is zo recht als een bakplaat.', missed: 'Hier is een stukje niet meegesneden.', uneven: 'Onderaan is het een beetje kartelig, als een taartrand.', side: 'Aan de ene kant is hij hoger gerezen dan aan de andere.',
      layersYes: 'Die laagjes! Bladerdeeg is er niks bij.', layersNo: 'De laagjes doen we in de volgende baksessie.', fringeYes: 'Mijn pony! Mijn dochter gaat gillen.', fringeNo: 'Zonder pony pas ik ook nog in mijn muts.',
      colourYes: '{Shade}! Zo warm, ik wil er een hap van nemen.', colourOther: '{Shade}. Ander recept, maar het smaakt.', colourPatchy: 'De kleur is nog een beetje klonterig verdeeld.', colourNo: 'De honing is in de pot gebleven. Volgende keer!', colourPart: 'Straaltjes {shade}, als honing van een lepel.', colourFree: '{shade}! De hele straat komt kijken. En dan verkoop ik ook nog brood.',
      curl: 'Al die krullen, net een schaal kaneelbroodjes.', volume: 'Dubbel zo groot. Zo hoort het na het rijzen.', smooth: 'Glad als vers glazuur.', wet: 'Hij is vanbinnen nog nat. Nog vijf minuutjes?', cape: 'Moet ik nog in de vorm blijven?',
      gentle: 'En zo zacht gedaan. Jij zou goed zijn met deeg.', rough: 'Het kneden ging er stevig aan toe, zeg.', knots: 'Achterin zit nog een klontje.', nothing: 'Hij is nog helemaal rauw! Haha. Maar het was gezellig.',
      end: { delighted: 'Gratis kaneelbroodjes. Voor altijd. Dank je!', happy: 'Dank je! Hier ga ik de hele nacht van glimlachen.', neutral: 'Dank je. Ik vraag morgen wat Gerrit ervan vindt.', nervous: 'Mag hij nog heel even terug de oven in?' },
    },
  } },
};
