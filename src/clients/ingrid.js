// Ingrid de Boer: forty years in front of a class, a silver bob and an opinion about commas. Kind, exact and quietly naughty.
// The fields are explained in fenna.js.
import { S } from '../game/steps.js';
import { lineTasks, lineJudge } from './common.js';

const kinds = { layers: ['laagjes'], fringe: ['pony'] };

export default {
  id: 'ingrid', name: 'Ingrid', full: 'Ingrid de Boer', age: 63, job: 'lerares met pensioen', time: '15.00', trait: 'fijne spot', treatments: ['huid', 'haar'],
  files: { client: 'assets/clients/ingrid/client.glb', scalp: 'assets/clients/ingrid/scalp.glb', colliders: 'assets/clients/ingrid/colliders.json', fields: 'assets/clients/ingrid/body-fields.bin' },
  look: { skin: '#ecc7b2', hair: '#b9b6b2', shape: 'straight', top: '#5d6f8c' }, cape: null,
  hair: { type: 'straight', length: .21, thickness: .45, colour: [.50, .485, .465] }, knots: 3,
  tools: {}, extra: [], hide: [],
  steps: [S.welkom, S.cape, S.wassen, S.ontwarren, S.verdelen, { ...S.knippen, tasks: lineTasks(kinds) }, { ...S.kleuren, wish: ['kleur', 'verras'] }, S.drogen, S.stylen, S.afronden],
  wishes: { recht: { off: 2, strict: true }, laagjes: { off: 2 }, pony: { off: 2 }, kleur: { off: 1, colour: 'cool' }, verras: { off: 2.5, bold: true, free: true, mood: 'surprised' } },
  moods: {},

  visits: [{ hair: { length: .215 }, knots: 2, lean: 'recht' }, { hair: { length: .22 }, knots: 4, lean: 'laagjes' }, { hair: { length: .21 }, knots: 2, lean: 'kleur' }],
  judge: lineJudge(kinds),

  text: { nl: {
    line: 'Zilveren bob, veertig jaar voor de klas',
    // what she asks of the work (src/salon/eisen.js): a few of these each visit
    eisen: {
      intro: 'Ik heb mijn wensen genummerd. Gewoonte.', vrij: 'Een vrije opdracht. Daar kwamen altijd de mooiste dingen uit.',
      harten: ['De opdracht was een andere, maar ik waardeer de moeite.', 'Een ruime voldoende. Je kunt meer, dat zie ik.', 'Een negen. Voor een tien moet er iets te wensen blijven.', 'Een tien. Die gaf ik vroeger maar één keer per jaar.'],
      huid: [['bovenlip', 'De haartjes boven mijn lip, die zie ik in de zon'], ['soort:gerst', 'Die witte korreltjes bij mijn ogen'], ['maskerkleur:rose', 'Het masker dat laat stralen'], ['maskerheel', 'Het masker rustig en heel eraf'], ['soort:meeeter', 'Mijn neus mag weer schoon zijn']],
      wenkbrauwen: [['blad', 'Voller met van die fijne haarstreepjes'], ['dikker', 'Iets voller, zoals op mijn trouwfoto'], ['kleur:lichtbruin', 'Een zachte kleur, geen donkere strepen'], ['gelijk', 'Allebei gelijk, graag'], ['natuurlijk', 'Netjes gekamd, niet opgewonden']],
      wimpers: [['kleur:bruin', 'Bruin. Zwart is zo streng.'], ['stijl:natuurlijk', 'Zo, dat ze denken dat ik goed slaap'], ['vol', 'Een beetje vol, er zijn er weinig over'], ['lengte:9', 'Negen millimeter, dat past achter mijn bril']],
      nagels: [['kort', 'Kort, ik speel piano bij het koor'], ['kleur:oudroze', 'Oudroze, als mijn pioenen'], ['kleur:kers', 'Rood als een nakijkpen'], ['glans', 'Met glans. Ik ben geen krijtbord.']],
      haar: [['pijnloos', 'Voorzichtig, ik ben er zuinig op'], ['volume', 'Een beetje hoger boven op mijn hoofd'], ['droog', 'Goed droog, het koor zit in een koude kerk'], ['olie', 'Een druppel olie voor het zilver']],
      makeup: [['lipkleur:roze', 'Roze, zoals mijn pioenen'], ['blos', 'Een blos, alsof ik net gefietst heb'], ['wenkbrauw', 'Mijn wenkbrauwen terug, die zijn vertrokken'], ['geenglitter', 'Geen glitter, dat doen de kleinkinderen al'], ['naturel', 'Verzorgd. Niet verkleed']],
    },
    intake: {
      makeup: 'Het koor heeft een uitvoering. Ik sta achteraan, maar wel onder een lamp.',
      hello: ['Goedemiddag. Ingrid de Boer. Zeg maar je.', 'Dag. Ik ben Ingrid. Ik kom op tijd, dat zit erin gebakken.'],
      huid: 'Mijn huid heeft drieënzestig jaar gelachen. Die lijntjes blijven, de rest mag je verzorgen.',
      wenkbrauwen: 'Mijn wenkbrauwen worden wat vaag, als krijt op een oud bord.',
      wimpers: 'Mijn wimpers zijn op vakantie gegaan. Kun jij ze terugroepen?',
      nagels: 'Er zit potgrond onder mijn nagels. Ik kan het uitleggen.',
      haar: 'Mijn haar is zilver, en dat blijft het. Het mag alleen wel een kapsel worden.',
    },
    wishes: {
      recht: { name: 'De bob bijpunten', sub: 'Twee centimeter eraf' },
      laagjes: { name: 'Lichte laagjes', sub: 'Meer lucht en beweging' },
      pony: { name: 'Een pony', sub: 'Zoals op een foto van vroeger' },
      kleur: { name: 'Helder zilver', sub: 'Het geel eruit, de glans erin' },
      verras: { name: 'Verras me', sub: 'Jij mag alles bepalen' },
    },
    talk: {
      hello: 'Dag. Ingrid. Ik heb veertig jaar Nederlands gegeven, maar ik let vandaag niet op.',
      helloR: [['pensioen', 'En nu geniet je van je rust?'], ['zilver', 'Wat een prachtig zilver.'], ['fouten', 'Dan let ik op mijn woorden.']],
      pensioen: 'Rust? Ik heb een moestuin, een koor en een buurman met plannen.',
      zilver: 'Dank je. Ik heb er zestig jaar over gedaan.',
      fouten: 'Heel verstandig. Al vind ik een foutje op zijn tijd wel gezellig.',
      sits: ['Ik zat een beetje naar buiten te kijken. Dat mocht vroeger niet in mijn klas.', 'Waar waren we gebleven?'],
      toWish: 'Ik draag het al dertig jaar zo. Misschien is dat lang genoeg. Of niet?',
      wish: {
        recht: 'Twee centimeter eraf, en netjes op één lijn. Rechte regels, daar hou ik van.',
        laagjes: 'Een paar laagjes. Er mag best wat meer leven in.',
        pony: 'Ik vond een foto uit 1979. Met een pony. Ik keek heel ondeugend.',
        kleur: 'Mijn zilver wordt een beetje geel. Maak het maar weer helder, als vorst.',
        verras: 'Verras me. Ik heb al die jaren gezegd wat er moest gebeuren. Dat is klaar.',
      },
      ready: [['go', 'Dan pak ik de cape erbij.'], ['other', 'Toch liever iets anders']],
      readyGo: 'Uitstekend. Ik zal mijn vinger opsteken als er iets is.',
    },
    say: {
      back: ['Je bent er weer. Ik heb geen kattenkwaad uitgehaald.'],
      capeOn: ['Een toga. Eindelijk geslaagd.'], capeNone: ['Deze blouse komt net uit de was. Is er een cape?'], capeOff: ['Dank je. Dat was een warme les.'],
      cold: ['Oei! Dat is een koude overhoring.'], hot: ['Te heet, alsjeblieft.'], tempOk: ['Heerlijk. Daar geef ik een negen voor.'],
      water: ['Wat een fijn geluid. Het koor zou jaloers zijn.'], lather: ['Dat doet niemand meer voor je, op mijn leeftijd.', 'Je hebt aandachtige handen.'], rinse: ['Schoon. Bladzijde om.'], cond: ['Dat is nodig, het is zo droog als een spraakkunstboek.'], towel: ['Goed zo. Niet wrijven.'],
      dryFoam: ['Kijk nog eens naar de volgorde. Eerst water.'],
      tangle: ['Au. Voorzichtig, daar zit een lastige zin.', 'Zachtjes, alsjeblieft.'], tangleOk: ['Heel netjes ontleed.'], tanglesGone: ['Geen knoop meer te vinden. Knap.'],
      comb: ['Zo deed mijn moeder het op zondag.'], part: ['Een keurige kantlijn.'], clip: ['Die moest ik vroeger afpakken in de klas.'],
      cutFirst: ['De eerste komma.'], cutFirstBig: ['Dat was geen komma, dat was een hele alinea.'], cutMuch: ['Lieve help, daar ligt een dik boek.'], cutSmall: ['Dat klinkt precies goed.', 'Een klein puntje, waar het hoort.'], cutLarge: ['Dat was een forse streep door de tekst.'], cutLargeOk: ['Schrappen maakt alles beter. Dat zei ik altijd.'],
      tooMuch: ['Twee centimeter, hadden we gezegd. Of heb ik niet opgelet?'],
      layers: ['Kijk, het beweegt al.'], fringe: ['Daar is ze weer. 1979!'], fringeSide: ['Schuin. Dat is ondeugender dan recht.'], fringeShort: ['Die is wel erg kort van stof.'], thin: ['Er is minder dan vroeger, dus wees zuinig.'], point: ['Dat klinkt als breinaalden.'], clippers: ['Dat ding maakt lawaai voor drie leerlingen.'], clippersBig: ['Nou. Dat wordt een nieuw hoofdstuk.'],
      uneven: ['Hier is de regel nog niet recht.'],
      mixNatural: ['Beschaafd. Met een klein lachje erin.'], mixBold: ['Mijn oud-leerlingen vallen van hun fiets!'], mixBleach: ['Is dat verstandig? Vertel eerst eens waarom.'], paint: ['Fris. Net een nat krijtbord.'], foil: ['Ik word ingepakt als een boterham.'], bal: ['Je hebt een mooi handschrift.'],
      waitStart: ['Dan lees ik een hoofdstuk. In mijn hoofd, want mijn bril ligt daar.'], waitLong: ['Een heel lesuur. Zonder bel.'], colourOk: ['O, dat is helder als januari.'], colourPatchy: ['Hier staat nog een vlek in de kantlijn.'], colourOdd: ['Dat antwoord had ik niet verwacht. Maar je hebt het goed uitgelegd.'], colourSurprise: ['Drieënzestig, en nu dit. Geweldig.'],
      dryer: ['Wat zeg je? Ik hoor je niet!'], tooHot: ['Ho, mijn oor.'], volume: ['Dat is meer haar dan ik in jaren heb gezien.'], curl: ['Een krul, als een vraagteken.'], wetIron: ['Het rookt. Dat lijkt me geen goed teken.'], straight: ['Kaarsrecht. Met een tien.'], tease: ['Zo ging ik naar mijn eerste schoolfeest.'], spray: ['Even mijn adem inhouden.'], oil: ['Een beetje glans kan geen kwaad.'],
      neck: ['Hihi! Hou op, ik ben lerares geweest.'], mirror: ['Zo zag de klas mij dus, als ik op het bord schreef.'], spin: ['Een draaimolen! Nog eens.'], sweep: ['Netjes. Je mag naar huis.'], nothing: ['Ik zie geen verschil met het voorbeeld.'],
      undo: ['Gummen mag. Dat zei ik al veertig jaar.'], poke: ['Ja, dat ben ik. Helemaal echt.'],
    },
    visits: [
      { hello: 'Ik heb een oud-leerling gezien. Hij is nu zelf leraar.', helloR: [['trots', 'Dan ben je vast trots.'], ['herken', 'Herkende hij je?']], trots: 'Heel. Hij schreef vroeger alles met één t.', herken: 'Aan mijn haar, zei hij. Dus wees zorgvuldig.', toWish: 'De onderkant wordt slordig. Zet jij de puntjes weer op de i?' },
      { hello: 'Ons koor gaat naar Italië. Ik mag een stukje alleen zingen.', helloR: [['zing', 'Zing eens iets.'], ['italie', 'Wat heerlijk, Italië.']], zing: 'Nee hoor. Dan stop jij met knippen en dan kom ik nooit klaar.', italie: 'De buurman gaat ook mee. Dat is toeval, zegt hij.', toWish: 'Het mag losser. Iets wat meebeweegt als er wind staat.' },
      { hello: 'Ik ben oma geworden. Van twee tegelijk!', helloR: [['naam', 'Hoe heten ze?'], ['feest', 'Dubbel gefeliciteerd!']], naam: 'Fien en Teun. Kort en goed te spellen.', feest: 'Dank je. Ik heb twee mutsjes gebreid, en één is gelukt.', toWish: 'Er komen veel foto’s. Mag mijn zilver nog wat meer glanzen?' },
    ],
    small: [
      { q: 'Wat las jij als kind het liefst?', r: [['Spannende boeken.', 'Onder de dekens, met een lampje. Ik zie het aan je.'], ['Ik las bijna niet.', 'Dan heb je het juiste boek nog tegoed. Wat een geluk.']] },
      { q: 'Mijn buurman brengt elke week courgettes. Ik heb er nu elf.', r: [['Misschien vindt hij je leuk.', 'Dat dacht ik bij de zevende ook.'], ['Maak er soep van.', 'Dat heb ik gedaan. Die brengt hij nu ook.']] },
      { q: 'Weet je wat ik het meest mis aan school?', r: [['De kinderen?', 'Ja. En het krijt. Vooral de kinderen.'], ['De vakanties?', 'Ha! Die heb ik nu altijd.']] },
      { q: 'Iemand schreef laatst op de ruit van de bakker: broodjes, vers en warme.', r: [['Heb je er iets van gezegd?', 'Nee. Ik heb er drie gekocht. Ze waren heerlijk.'], ['Oei.', 'Ik heb twee keer moeten slikken.']] },
      { q: 'Vroeger verfde ik mijn haar. En op een dag was ik er klaar mee.', r: [['Was dat eng?', 'Een halfjaar leek ik op een das. Daarna op mezelf.'], ['Het staat je prachtig.', 'Dank je. Daar hoef je niet eens een stempel voor te hebben.']] },
      { q: 'Dit is het mooiste uur van de dag. Dan liepen ze allemaal naar huis.', r: [['En jij?', 'Ik bleef nog even zitten, in de zon, tussen de lege stoelen.'], ['Het is nu net zo mooi.', 'Ja. En ik hoef niets meer na te kijken.']] },
    ],
    final: {
      open: { delighted: 'O! Maar dat is een heel vrolijk iemand, daar.', happy: 'Kijk nou. Dat is keurig gedaan.', neutral: 'Hm. Ik geef het even de tijd.', nervous: 'O hemel. Dat is een verrassende wending.' },
      lenGood: 'Twee centimeter, geen haar meer of minder. Een tien.', lenLess: 'Er had nog een regeltje af gekund.', lenMore: 'Het is korter dan de opdracht. Je hebt wel je best gedaan.', lenShoulder: 'Tot op mijn schouders. Wat deftig.', lenFreeShort: 'Kort en krachtig! Zo hoort een goede zin ook te zijn.', lenFreeLong: 'Je hebt het niet te kort gemaakt. Dank je.',
      even: 'De onderkant is zo recht als een schriftlijn.', missed: 'Hier heb je een stukje overgeslagen, zie je?', uneven: 'De lijn golft een beetje. Dat halen we de volgende keer op.', side: 'De linkerkant en de rechterkant lezen verschillend.',
      layersYes: 'Er zit weer leven in. Het doet gezellig mee.', layersNo: 'De laagjes bewaren we voor het volgende hoofdstuk.', fringeYes: 'Die pony! Ik ben weer achttien, met betere schoenen.', fringeNo: 'Dan blijft mijn voorhoofd gewoon meepraten.',
      colourYes: '{Shade}. Zo mooi was mijn zilver nog nooit.', colourOther: 'Het is {shade} geworden. Buiten de lijntjes, maar vrolijk.', colourPatchy: 'De kleur is hier en daar vergeten, geloof ik.', colourNo: 'De kleur hebben we overgeslagen. Het is nog altijd mijn eigen zilver.', colourPart: 'Die plukjes {shade}, wat geestig.', colourFree: '{shade}! De buurman zal opkijken van zijn courgettes.',
      curl: 'Al die krullen! Net uitroeptekens.', volume: 'Het lijkt wel twee keer zoveel. Goocheltruc?', smooth: 'Zo glad als nieuw papier.', wet: 'Het is nog vochtig. Zo mag ik van mijn dochter niet naar buiten.', cape: 'Moet ik deze toga nog inleveren?',
      gentle: 'En je was zo zachtzinnig. Dat onthoud ik.', rough: 'Bij het kammen was je een beetje ongeduldig.', knots: 'Achterin staat nog een knoop. Die telt mee.', nothing: 'Je hebt een leeg blad ingeleverd. Maar het was wel gezellig.',
      end: { delighted: 'Een tien met een griffel. Dank je wel.', happy: 'Dank je. Hier word ik echt blij van.', neutral: 'Dank je. Ik denk er thuis nog over na.', nervous: 'Mogen we dit nog een keer overdoen?' },
    },
  } },
};
