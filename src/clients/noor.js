// Noor Jansen: long red waves, freckles, and a study that keeps her up at night. Her red is her own and may stay: colour is only a step when she asks for it.
// The fields are explained in fenna.js.
import { S } from '../game/steps.js';
import { lineTasks, lineJudge } from './common.js';

const kinds = { layers: ['golflaag'] };

export default {
  id: 'noor', name: 'Noor', full: 'Noor Jansen', age: 24, job: 'student', time: '15.00', trait: 'nieuwsgierig', treatments: ['huid', 'haar'],
  files: { client: 'assets/clients/noor/client.glb', scalp: 'assets/clients/noor/scalp.glb', colliders: 'assets/clients/noor/colliders.json', fields: 'assets/clients/noor/body-fields.bin' },
  look: { skin: '#efcbb8', hair: '#b4582c', shape: 'straight', top: '#7d9a72' }, cape: null,
  hair: { type: 'wavy', length: .54, thickness: .5, colour: [.36, .135, .052] }, knots: 6,
  tools: {}, extra: [], hide: [],
  steps: [S.welkom, S.cape, S.wassen, S.ontwarren, S.verdelen, { ...S.knippen, tasks: lineTasks(kinds) }, { ...S.kleuren, wish: ['dieprood', 'verras'] }, S.drogen, S.stylen, S.afronden],
  wishes: { golf: { off: 5, strict: true }, golflaag: { off: 5 }, golfkort: { shoulder: true, bold: true, mood: 'surprised' }, dieprood: { off: 2, colour: 'warm' }, verras: { off: 5, bold: true, free: true, mood: 'surprised' } },
  moods: { slaap: 'neutral' },

  visits: [{ hair: { length: .5 }, knots: 6, lean: 'golf' }, { hair: { length: .47, thickness: .54 }, knots: 4, lean: 'golflaag' }, { hair: { length: .56 }, knots: 5, lean: 'dieprood' }],
  judge: lineJudge(kinds),

  text: { nl: {
    line: 'Sproeten en lange rode golven',
    // what she asks of the work (src/salon/eisen.js): a few of these each visit
    eisen: {
      intro: 'Ik heb een paar eisen. Eh, wensen. Hypotheses.', vrij: 'Geen eisen vandaag. Jij doet de proef, ik ben de proefpersoon.',
      harten: ['Deze uitkomst had ik niet voorspeld. Wel lekker gezeten.', 'Een deel klopt met mijn verwachting. Best netjes.', 'Bijna alles bewezen! De rest is een volgende proef.', 'Alles klopt. Dit moet in een tijdschrift.'],
      huid: [['soort:meeeter', 'Mijn neus zonder zwarte puntjes'], ['soort:bult', 'Die reus op mijn wang, weg ermee'], ['soort:puistje', 'Alle tentamenpuistjes'], ['maskerheel', 'Het masker in één keer eraf. Ik tel mee.'], ['maskerkleur:munt', 'Het groene masker, alsjeblieft']],
      wenkbrauwen: [['blad', 'Fijne streepjes erbij, dan lijken ze voller'], ['kleur:henna', 'Henna, dat past bij mijn haar'], ['kleur:lichtbruin', 'Iets donkerder, maar geen zwart'], ['nietdunner', 'Niet dunner, er is al zo weinig'], ['gel', 'Met gel, want ik slaap op mijn gezicht'], ['dikker', 'Een beetje voller']],
      wimpers: [['kleur:bruin', 'Bruin, zwart is te hard bij mij'], ['alleenlift', 'Alleen een lift, ik wrijf in mijn ogen'], ['stijl:natuurlijk', 'Heel natuurlijk, niemand mag het merken'], ['lengte:9', 'Negen millimeter, niet meer']],
      nagels: [['kort', 'Kort, ik typ de hele nacht'], ['kleur:nacht', 'Zo blauw als de lucht om drie uur'], ['kunst:glitter', 'Een beetje glitter. Sterren dus.'], ['kunst:steentje', 'Een klein steentje, mijn poolster']],
      haar: [['pijnloos', 'Zonder au, achterin zit een nest'], ['droog', 'Helemaal droog, het vriest op het dak'], ['geenlak', 'Geen lak, dat ruikt naar scheikunde'], ['schouders', 'Wel onder mijn schouders blijven'], ['kleurvrij', 'Mijn rood blijft mijn rood'], ['olie', 'Iets waardoor het glanst']],
      makeup: [['glitter', 'Glitter, een halve melkweg graag'], ['steentjes', 'Steentjes, mijn eigen sterrenbeeld'], ['oogkleur:blauw', 'Nachtblauw op mijn ogen'], ['look:ijs', 'IJskoningin. Op het dak is het toch al koud'], ['sproeten', 'Extra sproeten, dat zijn ook sterren']],
    },
    // what she says in the salon: hello, and what she wants of each treatment
    intake: {
      makeup: 'Er is een feest op de sterrenwacht. Het thema is het heelal. Ik neem dat serieus.',
      hello: ['Hoi, Noor! Sorry dat ik zo ren, de brug stond open.', 'Hé, ik ben Noor. Ik heb vannacht drie uur geslapen, dus wees lief.'],
      huid: 'Eerst mijn huid, alsjeblieft. Drie weken tentamens, en je kunt ze op mijn voorhoofd tellen.',
      wenkbrauwen: 'Mijn wenkbrauwen zijn zo licht dat niemand ze ziet. Kun jij ze tevoorschijn halen?',
      wimpers: 'Ik heb wimpers, echt waar. Je ziet ze alleen niet. Doe jij daar iets aan?',
      nagels: 'Mijn nagels hebben alle tentamens meegeschreven. Dat zie je.',
      haar: 'Mijn haar komt tot halverwege mijn rug en luistert nergens meer naar.',
    },
    wishes: {
      golf: { name: 'Frisse punten', sub: 'Vijf centimeter korter' },
      golflaag: { name: 'Lange lagen', sub: 'Zodat de golven loskomen' },
      golfkort: { name: 'Tot haar schouders', sub: 'Een heel stuk korter' },
      dieprood: { name: 'Dieper rood', sub: 'Kastanje door haar eigen kleur' },
      verras: { name: 'Verras me', sub: 'Jij mag alles bepalen' },
    },
    talk: {
      hello: 'Hoi, Noor. Ik studeer sterrenkunde, dus ik zie bijna nooit daglicht. Dit is best bijzonder.',
      helloR: [['sterren', 'Sterrenkunde? Vertel!'], ['rood', 'Wat een prachtig rood.'], ['slaap', 'Heb je wel geslapen?']],
      sterren: 'Ik kijk de hele nacht naar een stipje. En ’s ochtends schrijf ik op dat het er nog was.',
      rood: 'Dank je! Vroeger noemden ze me peentje. Nu vraagt iedereen welke verf ik gebruik.',
      slaap: 'Geslapen? Ik heb even met mijn hoofd op een boek gelegen. Telt dat?',
      sits: ['O, daar ben je! Ik was bijna in slaap gevallen.', 'Gaan we verder? Ik zit hier heerlijk.'],
      toWish: 'Het moet anders, maar wel van mij blijven. Snap je wat ik bedoel?',
      wish: {
        golf: 'Vijf centimeter van de punten. Dan voelt het weer als haar en niet als touw.',
        golflaag: 'Lange lagen. Ik wil dat die golven eindelijk eens iets doen.',
        golfkort: 'Tot mijn schouders. O jee. Ja. Nu, voor ik me bedenk.',
        dieprood: 'Donkerder rood, als een ster die bijna op is. Dat is een compliment, trouwens.',
        verras: 'Doe maar iets wat ik zelf nooit zou bedenken. Ik hou van onverwachte uitkomsten.',
      },
      ready: [['go', 'Leun maar achterover.'], ['other', 'Toch liever iets anders']],
      readyGo: 'Als ik begin te snurken, gewoon doorgaan.',
    },
    say: {
      back: ['Ik heb ondertussen de flesjes op die plank geteld.'],
      capeOn: ['Ha, een zwart gat met een hoofd erboven.', 'Hier kan ik wel in slapen.'], capeNone: ['Moet er niet iets om? Dit vest is van mijn huisgenoot.'], capeOff: ['Vrij! O, het is hier best fris.'],
      cold: ['Hoei! Nu ben ik wakker.', 'IJskoud! Net de douche in ons studentenhuis.'], hot: ['Heet, heet, heet!'], tempOk: ['O ja. Laat maar zo staan. Voor altijd.', 'Dit is warmer dan het bij ons thuis ooit wordt.'],
      water: ['Dit is beter dan slapen.', 'Ik voel de tentamens wegspoelen.'], lather: ['Niet schrikken als ik wegzak.', 'Kun jij niet bij ons in huis komen wonen?', 'Mijn hersenen worden vloeibaar. Heerlijk.'], rinse: ['Dag, schuim.'], cond: ['O, dat glijdt. Thuis gebruik ik de fles van iemand anders.'], towel: ['Zo zie ik er na elke fietstocht uit.'],
      dryFoam: ['Ik ben geen expert, maar hoort daar geen water bij?'],
      tangle: ['Ai! Die zat er al sinds dinsdag.', 'Au. Mijn schuld, ik kam nooit.', 'Oeh. Van onder naar boven, toch?'], tangleOk: ['Was dat er een? Niks gemerkt.', 'Hoe doe je dat zonder dat het pijn doet?'], tanglesGone: ['Alles los? Dat is voor het eerst sinds september.'],
      comb: ['Hier word ik zo rustig van.'], part: ['Hé, zo zit hij vast de goede kant op.'], clip: ['Nu lijk ik op een satelliet.', 'Hoeveel van die dingen heb je?'],
      cutFirst: ['Knip. En we zijn vertrokken.', 'O, dat hoorde ik.'], cutFirstBig: ['Zo! Jij draait er niet omheen.', 'Dat was in één klap een heel semester.'], cutMuch: ['Mijn nek wordt ineens licht!', 'Er ligt daar meer dan mijn kat heeft.'], cutSmall: ['Wist je dat haar ruim een centimeter per maand groeit?', 'Dag, dode puntjes. Het was leuk.', 'Wat een fijn geluid is dat.'], cutLarge: ['Oei. Hoeveel was dat?', 'Dat waren wel een paar jaar, hè?'], cutLargeOk: ['Ja! Weg met dat gewicht.', 'O, dit had ik veel eerder moeten doen.'],
      tooMuch: ['Volgens mijn berekening is dit meer dan vijf centimeter.', 'Hm. Ik had iets minder in gedachten.'],
      layers: ['Hé, die golf springt omhoog!'], fringe: ['Een pony! Dag, voorhoofd.', 'Nu zie je mijn sproeten nog beter.'], fringeSide: ['Schuin over mijn voorhoofd. Dat vind ik mooi.'], fringeShort: ['O. Die zit wel erg hoog. Haha. Oké.'], thin: ['Er is genoeg, hoor. Ga je gang.'], point: ['Dat klinkt als een heel klein vogeltje.'], clippers: ['Dat voel ik tot in mijn tanden!'], clippersBig: ['Nou. Dit wordt een verhaal voor thuis.'],
      uneven: ['Hangt het links nou lager, of zit ik scheef?'],
      mixNatural: ['O, dat past bij mijn sproeten.', 'Dat is bijna mijn eigen kleur, maar dan met slaap.'], mixBold: ['Wauw. Dat zie je vanuit de ruimte.', 'Mijn huisgenoten gaan gillen.'], mixBleach: ['Wat gebeurt er eigenlijk in dat bakje? Scheikundig, bedoel ik.'], paint: ['Brr, dat is koud. Ga door, ga door.', 'Mag ik straks alles aanraken?'], foil: ['Nu kan ik de sterrenwacht ontvangen.'], bal: ['Je doet het gewoon op gevoel. Knap, hoor.'],
      waitStart: ['Dan doe ik mijn ogen even dicht. Heel even maar.'], waitLong: ['Dit is de langste pauze die ik in weken heb gehad.'], colourOk: ['O! Dat is rood met een geheim.', 'Kijk dat eens glanzen.'], colourPatchy: ['Hier is het anders dan daar. Zie jij dat ook?', 'Het lijkt een beetje op een landkaart.'], colourOdd: ['Interessant resultaat. Dat had ik niet voorspeld.'], colourSurprise: ['Dit heb ik nog nergens gezien. Ik ben om.'],
      dryer: ['Zonnewind. Lekker.', 'Zo warm heb ik het sinds augustus niet gehad.'], tooHot: ['Au, mijn oor smelt.'], volume: ['Er is ineens twee keer zoveel van mij!'], curl: ['O, een spiraal. Net een melkweg.', 'Doe er nog zo een!'], wetIron: ['Dat dampt. Is dat niet nog te nat?'], straight: ['Steil! Ik herken mezelf niet.'], tease: ['Hoeveel hoger kan het?'], spray: ['Hatsjie. Sorry.'], oil: ['Wat ruikt dat lekker. Wat is het?'],
      neck: ['Nee, niet mijn nek! Haha!', 'Hihi, stop, stop. Nee, ga door.'], mirror: ['Dus dat hangt er al die tijd achter mij.'], spin: ['Ha! Nog een rondje?'], sweep: ['Dat is genoeg rood voor een vossenstaart.'], nothing: ['Is er iets gebeurd? Ik heb misschien geslapen.'],
      undo: ['Wacht. Kun jij de tijd terugdraaien?'],
      poke: ['Kijk je ook even naar mijn sproeten? Links is er een sterrenbeeld.'],
    },
    visits: [
      { hello: 'Geslaagd! Alle tentamens. Ik heb daarna veertien uur geslapen.', helloR: [['knap', 'Gefeliciteerd!'], ['wakker', 'En nu ben je weer wakker?']], knap: 'Dank je! Mijn moeder heeft een taart gestuurd. Per post. Dat was geen succes.', wakker: 'Klaarwakker. Ik zie zelfs overdag de vogels.', toWish: 'De punten zijn weer pluizig. Een stukje eraf, of zullen we gekker doen?' },
      { hello: 'Ik ga een maand naar een sterrenwacht. Boven op een berg!', helloR: [['berg', 'Wat ga je daar doen?'], ['wind', 'Daar waait het vast.']], berg: 'Kijken. Wachten tot de wolken weg zijn. En heel veel soep eten.', wind: 'Zo hard dat je je eigen haar in je mond hebt.', toWish: 'Het moet dus tegen wind kunnen, en toch leuk zijn. Lagen, dacht ik?' },
      { hello: 'Ik heb een stipje gevonden dat nog niemand had gezien. Echt waar.', helloR: [['naam', 'Krijgt het jouw naam?'], ['trots', 'Wat knap van je!']], naam: 'Het krijgt een nummer van elf cijfers. Maar ik noem het Noor.', trots: 'Ik heb het drie keer nagekeken en toen heel hard gegild.', toWish: 'Er komt een foto van me in de krant. Mag mijn rood wat dieper, zodat het knalt?' },
    ],
    small: [
      { q: 'Weet je dat het licht van sommige sterren ouder is dan deze stad?', r: [['Daar word ik stil van.', 'Ik ook. Elke nacht weer.'], ['En hoe oud is dit licht?', 'Van de zon? Acht minuten. Vers dus.']] },
      { q: 'Mijn huisgenoot probeerde vorige week zelf mijn haar te knippen.', r: [['O nee.', 'Met de keukenschaar. Daarom ben ik hier.'], ['Hoe ging dat?', 'Hij heeft één plukje gedaan en toen kregen we allebei de slappe lach.']] },
      { q: 'Heb jij ook sproeten? Ik tel de mijne elke zomer.', r: [['Hoeveel zijn het er?', 'Bij tweehonderd raak ik altijd de tel kwijt.'], ['Ze staan je goed.', 'Dank je. Vroeger wilde ik ze weg hebben. Nu mis ik ze in de winter.']] },
      { q: 'Wat doe jij als je niet kunt slapen?', r: [['Thee drinken.', 'Slim. Ik ga dan naar buiten. Dat helpt dus niet.'], ['Aan niets denken.', 'Kun je dat? Leer het me.']] },
      { q: 'Straks ga ik nog naar het dak van de universiteit. Het wordt een heldere nacht.', r: [['Wat is er te zien?', 'Saturnus. Met ringen en al. Je gelooft je ogen niet.'], ['Doe een muts op.', 'Over dit kapsel? Nooit.']] },
      { q: 'Dit licht hier duurt maar een uurtje, hè?', r: [['Daarom genieten we ervan.', 'En daarna is het mijn beurt. Het donker.'], ['Het komt morgen terug.', 'Dat kan ik uitrekenen, ja. Tot op de minuut.']] },
    ],
    final: {
      open: { delighted: 'Wat? Ho. Ben ik dat? Dit is geweldig!', happy: 'O, leuk! Echt leuk. Ik blijf kijken.', neutral: 'Hm. Even laten bezinken.', nervous: 'O jee. Dat had ik anders voor me gezien.' },
      lenGood: 'Vijf centimeter, op de millimeter. Ik heb verstand van meten.', lenLess: 'Er had nog een stukje af gemogen.', lenMore: 'Het is korter dan ik zei. Een centimeter per maand, dus ik weet wanneer het terug is.', lenShoulder: 'Tot op mijn schouders, en geen spijt!', lenFreeShort: 'Zo kort was het voor het laatst op de basisschool. Het voelt fantastisch.', lenFreeLong: 'En het is nog steeds lekker lang.',
      even: 'De onderkant ligt recht als een horizon.', missed: 'Hé, hier is een pluk ontsnapt. Zie je?', uneven: 'Onderaan golft het een beetje, of dat zijn mijn golven.', side: 'Links en rechts zijn het nog niet eens.',
      layersYes: 'Zie je die golven? Ze doen eindelijk mee!', layersNo: 'En de lagen? Die houden we te goed.', fringeYes: 'Die pony had ik nooit durven vragen. Wat leuk!', fringeNo: 'Mijn voorhoofd mag ook gezien worden.',
      colourYes: '{Shade}. Dieper, warmer, en toch nog van mij.', colourOther: 'Het is {shade} geworden. Onverwacht, maar ik kijk er graag naar.', colourPatchy: 'De kleur zit niet overal even diep. Noem het een nevel.', colourNo: 'Mijn rood is nog hetzelfde rood. Ook goed, hoor.', colourPart: 'Dat {shade} ertussen, daar blijf je naar kijken.', colourFree: '{shade}! Dat had niemand kunnen voorspellen.',
      curl: 'Mijn golven hebben er spiralen bij gekregen.', volume: 'Zoveel haar! Ik pas niet meer onder mijn fietshelm.', smooth: 'Het glijdt gewoon tussen mijn vingers door.', wet: 'Ik ga zo naar buiten. Mag het nog iets droger?', cape: 'Mag ik die cape houden? Nee? Oké.',
      gentle: 'En het deed nergens pijn. Hoe dan?', rough: 'Mijn hoofdhuid klopt nog een beetje na.', knots: 'Achterin zit er nog een. Die ken ik, die komt altijd terug.', nothing: 'Er is niets veranderd, geloof ik. Maar ik heb wel heerlijk gezeten.',
      end: { delighted: 'Ik vertel het de hele faculteit. Dank je!', happy: 'Dank je wel! Hier word ik vrolijk van.', neutral: 'Dank je. Ik kijk er morgen nog eens naar, met daglicht.', nervous: 'Kunnen we nog iets bijstellen, denk je?' },
    },
  } },
};
