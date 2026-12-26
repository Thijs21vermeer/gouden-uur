// Priya Sharma: a doctor with nights behind her and dark waves down to her waist. She always looks after others; today it is her turn.
// The fields are explained in fenna.js.
import { S } from '../game/steps.js';
import { lineTasks, lineJudge } from './common.js';

const kinds = { layers: ['golflaag', 'gordijn'], fringe: ['gordijn'] };

export default {
  id: 'priya', name: 'Priya', full: 'Priya Sharma', age: 35, job: 'arts', time: '17.00', trait: 'zorgzaam', treatments: ['nagels', 'wimpers'],
  files: { client: 'assets/clients/priya/client.glb', scalp: 'assets/clients/priya/scalp.glb', colliders: 'assets/clients/priya/colliders.json', fields: 'assets/clients/priya/body-fields.bin' },
  look: { skin: '#a8734f', hair: '#1f1512', shape: 'straight', top: '#7a3b52' }, cape: null,
  hair: { type: 'wavy', length: .62, thickness: .85, colour: [.022, .0135, .0095] }, knots: 7,
  tools: {}, extra: [], hide: [],
  steps: [S.welkom, S.cape, S.wassen, S.ontwarren, S.verdelen, { ...S.knippen, tasks: lineTasks(kinds) }, { ...S.kleuren, wish: ['kastanje', 'verras'] }, S.drogen, S.stylen, S.afronden],
  wishes: { golf: { off: 6, strict: true }, golflaag: { off: 6 }, gordijn: { off: 4 }, kastanje: { off: 3, colour: 'warm' }, verras: { off: 8, bold: true, free: true, mood: 'surprised' } },
  moods: { nacht: 'neutral' },

  visits: [{ hair: { length: .6 }, knots: 6, lean: 'golf' }, { hair: { length: .57 }, knots: 5, lean: 'gordijn' }, { hair: { length: .64 }, knots: 7, lean: 'kastanje' }],
  judge: lineJudge(kinds),

  text: { nl: {
    line: 'Arts met haar tot aan haar middel',
    // what she asks of the work (src/salon/eisen.js): a few of these each visit
    eisen: {
      intro: 'Ik heb een korte lijst. Zonder bijwerkingen.', vrij: 'Geen voorschrift vandaag. Jij bent de dokter.',
      harten: ['De behandeling was anders. Maar ik voel me beter.', 'Gedeeltelijk hersteld. We zetten door.', 'Bijna helemaal genezen. Mooi werk.', 'Volledig herstel. Dit schrijf ik iedereen voor.'],
      huid: [['bovenlip', 'De haartjes boven mijn lip mogen weg'], ['soort:puistje', 'De puistjes van onder mijn mondkapje'], ['alle', 'Helemaal rustig, geen plekje meer'], ['maskerheel', 'Het masker eraf als een pleister: in één keer'], ['maskerkleur:munt', 'Het verkoelende groene masker']],
      wenkbrauwen: [['strak', 'De bovenkant strak, die zie je boven het kapje'], ['kleur:donker', 'Donkerbruin, geen zwart'], ['boog', 'Een beetje boog, dan lijk ik wakker'], ['nietdunner', 'Vol laten, alleen opruimen']],
      wimpers: [['stijl:open', 'Wakkere ogen, ook na een nachtdienst'], ['lengte:11', 'Elf millimeter, tot net onder mijn bril'], ['kleur:bruin', 'Bruin, dat is zachter voor de kinderen'], ['soort:drie', 'Kleine waaiertjes'], ['alleenlift', 'Alleen een lift, dat is het makkelijkst']],
      nagels: [['kort', 'Kort, dat is verplicht bij ons'], ['kleur:oudroze', 'Oudroze, voor mijn vrije week'], ['kleur:aubergine', 'Aubergine, mijn lievelingskleur'], ['riem', 'De randjes verzorgen, die zijn zo droog'], ['kunst:frans', 'Een wit randje, heel netjes']],
      haar: [['knopen', 'Alle knopen eruit, ook onder de vlecht'], ['pijnloos', 'Pijnvrij, dat beloof ik zelf ook altijd'], ['schouders', 'Lang genoeg houden voor mijn vlecht'], ['olie', 'Olie, zoals mijn oma deed'], ['kleurvrij', 'Van de kleur blijven we af']],
      makeup: [['kringen', 'Twee nachtdiensten wegwerken, graag'], ['eyeliner', 'Een lijntje, zoals mijn moeder het doet'], ['oogkleur:goud', 'Goud op mijn ogen, voor de bruiloft'], ['steentjes', 'Een paar steentjes, voor het feest'], ['lipkleur:roze', 'Diepe roze lippen, passend bij mijn sari']],
    },
    intake: {
      makeup: 'Mijn nicht trouwt, drie dagen lang. Mijn diensten zijn geruild en mijn sari is gestreken.',
      hello: ['Hoi, ik ben Priya. Mijn telefoon staat uit. Dat is al een behandeling op zich.', 'Goedemiddag, Priya. Jij ziet er moe uit. Sorry, beroepsafwijking.'],
      huid: 'Mijn huid ziet alleen ziekenhuislampen. Geef hem iets lekkers.',
      wenkbrauwen: 'Mijn wenkbrauwen zijn het enige wat je ziet boven een mondkapje. Ze moeten dus kloppen.',
      wimpers: 'Na een nachtdienst lijken mijn ogen dicht, ook als ze open zijn. Kun jij dat genezen?',
      nagels: 'Ik was mijn handen veertig keer per dag. Ze verdienen een wonder.',
      haar: 'Mijn haar zit altijd in een vlecht onder een kapje. Laat het eens ademen.',
    },
    wishes: {
      golf: { name: 'Gezonde punten', sub: 'Zes centimeter eraf' },
      golflaag: { name: 'Lange lagen', sub: 'Minder gewicht, meer golf' },
      gordijn: { name: 'Zacht om haar gezicht', sub: 'Lagen en een losse pony' },
      kastanje: { name: 'Kastanje erdoor', sub: 'Alleen in de zon te zien' },
      verras: { name: 'Verras me', sub: 'Jij mag alles bepalen' },
    },
    talk: {
      hello: 'Hoi, Priya. Ik werk met kinderen, dus als ik een sticker aan je geef, niet schrikken.',
      helloR: [['sticker', 'Ik wil wel een sticker.'], ['nacht', 'Heb je nachtdienst gehad?'], ['lang', 'Wat een prachtig lang haar.']],
      sticker: 'Een olifant of een raket? Jij krijgt ze allebei.',
      nacht: 'Vier achter elkaar. Ik heb vanochtend mijn sleutels in de koelkast gevonden.',
      lang: 'Mijn oma vlocht het elke avond. Ik kan er nog altijd niet zonder in slaap vallen.',
      sits: ['Ik was bijna weg. Heel gezond, zeggen ze.', 'Zijn we weer compleet? Fijn.'],
      toWish: 'Lang moet het blijven. Maar dood gewicht mag weg. Wat is jouw diagnose?',
      wish: {
        golf: 'Zes centimeter. Snijden in gezond weefsel, zeggen wij dan.',
        golflaag: 'Lagen, zodat ik geen hoofdpijn meer krijg van mijn eigen vlecht.',
        gordijn: 'Lagen, en iets zachts langs mijn gezicht. Voor als het kapje afgaat.',
        kastanje: 'Een beetje kastanje. Alleen te zien als ik eindelijk weer eens buiten loop.',
        verras: 'Ik neem de hele week beslissingen. Vandaag geen enkele.',
      },
      ready: [['go', 'Dan mag je nu niets meer.'], ['other', 'Toch liever iets anders']],
      readyGo: 'Niets. Dat heeft nog nooit iemand me voorgeschreven.',
    },
    say: {
      back: ['Fijn, daar ben je. Mijn hartslag is lekker laag.'],
      capeOn: ['Een schone jas. Voelt vertrouwd.'], capeNone: ['Bij ons begint niemand zonder jas. Heb je er een?'], capeOff: ['Dienst erop.'],
      cold: ['Oei! Reflexen werken.'], hot: ['Te warm! Dat is huid, geen theepot.'], tempOk: ['Zevenendertig graden. Ik voel het.'],
      water: ['Eindelijk iemand anders die wast.'], lather: ['Dit zou in elk ziekenhuis moeten.', 'Mijn schouders laten los. Hoor je ze?'], rinse: ['Alles schoon en rustig.'], cond: ['Een goede zalf.'], towel: ['Mooi ingepakt.'],
      dryFoam: ['Eerst water, dan zeep. Dat leer ik iedereen.'],
      tangle: ['Au. Op een schaal van tien: een vier.', 'Rustig aan, die zit diep.'], tangleOk: ['Geen pijn. Noteer dat maar.'], tanglesGone: ['Volledig hersteld. Wat een verschil.'],
      comb: ['Zo deed mijn oma het ook, voor de vlecht.'], part: ['Een nette lijn. Je hebt een vaste hand.'], clip: ['Klemmen heb ik ook, maar niet zo mooi.'],
      cutFirst: ['Eerste snede. Alles stabiel.'], cutFirstBig: ['Zo. Jij gaat meteen opereren.'], cutMuch: ['Ik voel me een kilo lichter.'], cutSmall: ['Precies en rustig. Zo zie ik het graag.', 'Daar gaan de droge puntjes.'], cutLarge: ['Dat was een flinke ingreep.'], cutLargeOk: ['Goed zo. Beter in één keer.'],
      tooMuch: ['Dit is meer dan we besproken hadden, dokter.'],
      layers: ['O, daar komt een golf vandaan die ik niet kende.'], fringe: ['Een pony. Mijn patiëntjes gaan lachen.'], fringeSide: ['Zacht opzij. Precies goed.'], fringeShort: ['Die is wat ver ingekort, denk ik.'], thin: ['Een beetje lucht. Dat helpt altijd.'], point: ['Kleine hapjes. Zorgvuldig.'], clippers: ['Dat geluid ken ik van de gipskamer.'], clippersBig: ['Goed. Dit is geen kleine ingreep meer.'],
      uneven: ['Links hangt iets lager. Of ik zit scheef van de nachtdienst.'],
      mixNatural: ['Thee met een beetje melk. Mooi.'], mixBold: ['Wauw. De kinderafdeling gaat juichen.'], mixBleach: ['Lees jij de bijsluiter even voor?'], paint: ['Koud, maar niet onaangenaam.'], foil: ['Ik lijk op een warmtedeken.'], bal: ['Je werkt uit de vrije hand. Knap.'],
      waitStart: ['Wachtkamer. Eindelijk zit ik er zelf eens in.'], waitLong: ['En er ligt niet eens een oud tijdschrift.'], colourOk: ['Kijk, warm! Alsof ik buiten ben geweest.'], colourPatchy: ['Hier pakt het minder dan daar, zie ik.'], colourOdd: ['Onverwachte bijwerking. Maar niet ernstig.'], colourSurprise: ['Zeldzaam geval. Schitterend geval.'],
      dryer: ['Lekker. Hier val ik van in slaap.'], tooHot: ['Au, oor! Eerstegraads bijna.'], volume: ['Dat past nooit meer onder een kapje.'], curl: ['Een krul erbij. Vrolijk.'], wetIron: ['Er komt damp af. Even drogen eerst?'], straight: ['Wat is het dan opeens lang!'], tease: ['Hoger! Dan ben ik langer dan de chirurg.'], spray: ['Even niet inademen.'], oil: ['Mm. Zo rook het vroeger bij oma.'],
      neck: ['Haha! Daar kan ik niet tegen!'], mirror: ['Zo ziet de gang mij dus weglopen.'], spin: ['Hé! Evenwicht is in orde.'], sweep: ['Opgeruimd. Hygiëne: voldoende.'], nothing: ['Geen verandering in het beeld.'],
      undo: ['Dat zou ik op mijn werk ook willen.'], poke: ['Controleer je mij, of ik jou?'],
    },
    visits: [
      { hello: 'Eén kind heeft vandaag voor het eerst weer gelopen. Zes stappen.', helloR: [['wauw', 'Wat bijzonder.'], ['jij', 'En hoe is het met jou?']], wauw: 'Ze deed ze naar de snoepautomaat. Heel gericht.', jij: 'Ik heb op de gang een beetje staan huilen. Van geluk, hoor.', toWish: 'Mijn punten zijn weer kapot van het kapje. Haal jij ze weg?' },
      { hello: 'Twee weken vrij. Ik heb de eerste dag geslapen en de tweede ook.', helloR: [['plan', 'Wat ga je doen?'], ['slaap', 'Goed zo.']], plan: 'Naar mijn tante, eten tot ik niet meer kan staan, en dan weer eten.', slaap: 'Dokters zijn vreselijke patiënten. Maar dit kan ik.', toWish: 'Ik wil er uitzien als iemand die vrij is. Iets zachts om mijn gezicht?' },
      { hello: 'Mijn broer trouwt. Drie dagen feest, vierhonderd mensen.', helloR: [['drie', 'Drie dagen?'], ['dans', 'Ga je dansen?']], drie: 'Dat is de korte versie. Mijn moeder is er een beetje verdrietig over.', dans: 'Met al mijn neven. Ik oefen al weken in de medicijnkamer.', toWish: 'Er komen lampjes overal. Een warme gloed zou dan mooi zijn, toch?' },
    ],
    small: [
      { q: 'Drink jij wel genoeg water op een dag?', r: [['Eerlijk? Nee.', 'Dat dacht ik al. We nemen samen een glas, straks.'], ['Twee liter.', 'Dan ben jij de eerste ooit die dat eerlijk zegt.']] },
      { q: 'Een jongetje vroeg gisteren of ik toveren kon.', r: [['Wat zei je?', 'Alleen op dinsdag. Hij komt nu dinsdag terug.'], ['Kun je het?', 'Een pleister met een dinosaurus werkt bijna net zo goed.']] },
      { q: 'Ik ken elk liedje van elke tekenfilm. Allemaal.', r: [['Zing er eens een.', 'Nee. Dan zit het morgen ook in jouw hoofd.'], ['Handig op je werk.', 'Bij een prik zing je altijd het refrein. Precies op tijd.']] },
      { q: 'Wat doe jij als je hoofd vol zit?', r: [['Wandelen.', 'Heel goed. Dat schrijf ik ook voor.'], ['Haren knippen.', 'Dan ben jij de hele dag aan het uitrusten. Slim.']] },
      { q: 'Ik kan slapen op elke stoel. Zelfs staand, als het moet.', r: [['Ook hier?', 'Hier zou het zonde zijn. Hier wil ik niets missen.'], ['Dat klinkt vermoeiend.', 'Is het ook. Maar het is mooi werk.']] },
      { q: 'Wat een licht. Op de afdeling hebben we geen ramen op het westen.', r: [['Neem een beetje mee.', 'Ik wou dat het in een flesje paste.'], ['Kom vaker.', 'Op recept, ja. Eén keer per maand.']] },
    ],
    final: {
      open: { delighted: 'Is dat mijn spiegelbeeld? Ik zie er uitgeslapen uit!', happy: 'O, dat doet me goed. Echt.', neutral: 'Hm. Ik observeer nog even.', nervous: 'O. Hier wil ik graag een tweede mening over.' },
      lenGood: 'Zes centimeter, keurig volgens afspraak.', lenLess: 'Er mocht nog wat dood gewicht af.', lenMore: 'Meer eraf dan besproken. Het geneest vanzelf, gelukkig.', lenShoulder: 'Tot mijn schouders! Mijn oma mag dit nog niet weten.', lenFreeShort: 'Wat een ingreep! En wat voel ik me licht.', lenFreeLong: 'Het is nog lang genoeg voor een vlecht. Heerlijk.',
      even: 'De onderkant loopt helemaal gelijk. Vaste hand.', missed: 'Er is hier een pluk over het hoofd gezien. Letterlijk.', uneven: 'Onderaan is het nog een beetje onregelmatig.', side: 'De ene kant is langer dan de andere. Dat meet ik zo.',
      layersYes: 'Al die golven! Die zaten dus gewoon verstopt.', layersNo: 'De lagen plannen we in voor de volgende afspraak.', fringeYes: 'Zo zacht langs mijn gezicht. Precies wat ik nodig had.', fringeNo: 'Zonder pony is het ook goed, hoor.',
      colourYes: '{Shade}. Zo warm. Ik lijk wel op vakantie geweest.', colourOther: '{Shade}? Andere uitslag dan verwacht, maar wel een goede.', colourPatchy: 'De kleur is op sommige plekken nog bleek.', colourNo: 'Van kleuren is het niet gekomen. Er is geen haast bij.', colourPart: 'Die lichtjes {shade} vallen precies goed.', colourFree: '{shade}! De kinderen gaan dit het mooiste van de wereld vinden.',
      curl: 'Echte krullen erin. Feestelijk.', volume: 'Er is een heleboel bij gekomen. Zonder wachttijd.', smooth: 'Zo zacht als babyhaar. Ik kan het weten.', wet: 'Het is nog nat. Dan vat je kou, zegt mijn moeder. Dat klopt niet, maar toch.', cape: 'Zit ik nog in mijn jas?',
      gentle: 'En helemaal pijnvrij. Ik ga je aanbevelen.', rough: 'Mijn hoofdhuid is wat gevoelig. Niets ernstigs.', knots: 'Achterin zit nog een knoop. Die houden we in de gaten.', nothing: 'Er is niets behandeld. Maar rust is ook een medicijn.',
      end: { delighted: 'Jij krijgt een olifant, een raket en een heel dikke knuffel.', happy: 'Dank je. Dit was precies wat ik nodig had.', neutral: 'Dank je. Ik kijk morgen hoe het zich ontwikkelt.', nervous: 'Kunnen we een vervolgafspraak maken? Nu meteen?' },
    },
  } },
};
