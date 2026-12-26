// Elif Yildiz: thick dark hair, full brows, and a coffee bar that opens at six. She knows what she wants and says it straight away.
// The fields are explained in fenna.js.
import { S } from '../game/steps.js';
import { lineTasks, lineJudge, barberJudge } from './common.js';
import { barber } from '../game/barber.js';

// a short pixie with a taper: first the length off, then the top, then the sides with the clipper
const cuts = { pixie: { stijl: 'opzij', eerst: 'boven', top: 9, side: 1.3, nape: 1, fade: 'laag', kant: 'links', pasta: 'mat', off: 28, bold: true, mood: 'surprised' } }, OLD = ['strak', 'lagen', 'gordijn', 'schouder', 'kastanje', 'verras'];
const kinds = { layers: ['lagen', 'gordijn'], fringe: ['gordijn'] };

export default {
  id: 'elif', name: 'Elif', full: 'Elif Yildiz', age: 29, job: 'barista', time: '16.00', trait: 'recht door zee', treatments: ['wenkbrauwen', 'haar'],
  files: { client: 'assets/clients/elif/client.glb', scalp: 'assets/clients/elif/scalp.glb', colliders: 'assets/clients/elif/colliders.json', fields: 'assets/clients/elif/body-fields.bin' },
  look: { skin: '#d9ab86', hair: '#2f1d15', shape: 'straight', top: '#5b7c9c' }, cape: null,
  hair: { type: 'straight', length: .46, thickness: 1, colour: [.021, .0132, .0092] }, knots: 5,
  tools: { schaar: { laaglang: { min: 3 } } }, extra: [], hide: [],
  steps: [S.welkom, S.cape, S.wassen, S.ontwarren, S.verdelen, { ...S.knippen, tasks: lineTasks(kinds) }, { ...S.kleuren, wish: ['kastanje', 'verras'] }, ...barber(cuts), { ...S.drogen, wish: OLD }, { ...S.stylen, wish: OLD }, S.afronden],
  wishes: { ...cuts, strak: { off: 3, strict: true }, lagen: { off: 4 }, gordijn: { off: 3 }, schouder: { shoulder: true, bold: true, mood: 'happy' }, kastanje: { off: 2, colour: 'warm' }, verras: { off: 4, bold: true, free: true, mood: 'surprised' } },
  moods: {},

  visits: [{ hair: { length: .48 }, knots: 5, lean: 'gordijn' }, { hair: { length: .43 }, knots: 3, lean: 'kastanje' }, { hair: { length: .5 }, knots: 6, lean: 'schouder' }],
  judge: barberJudge(lineJudge(kinds)),

  text: { nl: {
    line: 'Dik donker haar en volle wenkbrauwen',
    // what she asks of the work (src/salon/eisen.js): a few of these each visit
    eisen: {
      intro: 'Ik bestel graag precies. Hier komt het.', vrij: 'Verras me. De barista mag ook eens niet kiezen.',
      harten: ['Dit was niet mijn bestelling. Maar ik drink hem op.', 'De helft klopt. Voor de rest kom ik terug.', 'Bijna precies mijn bestelling. Ik ben tevreden.', 'Precies wat ik bestelde. Dat gebeurt bijna nooit.'],
      huid: [['bovenlip', 'Mijn bovenlip glad, graag'], ['soort:puistje', 'De puistjes eraf, dat is de melkstoom'], ['soort:meeeter', 'Een schone neus'], ['maskerkleur:munt', 'Het groene masker, het koele'], ['maskerheel', 'In één keer eraf, niet pulken']],
      wenkbrauwen: [['nietdunner', 'Vol laten. Niet dunner maken.'], ['kleur:donker', 'Donkerbruin, geen tint zwarter'], ['strak', 'Bovenaan strak, geen rafels'], ['los', 'Geen haartje tussen mijn wenkbrauwen'], ['geenkleur', 'Geen verf, ze zijn donker genoeg'], ['omhoog', 'De haartjes omhoog']],
      wimpers: [['alleenlift', 'Alleen een lift, ze zijn lang genoeg'], ['geenmascara', 'Geen mascara, die zakt uit door de stoom'], ['kleur:zwart', 'Zwart, dat is mijn eigen kleur'], ['stijl:kat', 'Een kattenoog, voor mijn vrije avond']],
      nagels: [['kort', 'Kort, ik sta de hele dag af te wassen'], ['kleur:karamel', 'Karamel, je raadt nooit waarom'], ['riem', 'De randjes netjes, die zijn kapot'], ['geenkunst', 'Geen versiering, dat komt in de koffie']],
      haar: [['droog', 'Droog, ik moet morgen om vijf uur op'], ['knopen', 'Alle klitten eruit, ook van de knot'], ['schouders', 'Het moet nog in een staart passen'], ['olie', 'Een druppel olie, geen plas'], ['geenlak', 'Geen lak'], ['kleurvrij', 'Mijn eigen kleur houden'], ['fade', 'De nek zonder streep, dat zie ik in de spiegel']],
      makeup: [['kringen', 'Kringen weg. Ik sta om vijf uur op'], ['oogkleur:koper', 'Koper op mijn ogen, zoals mijn machine'], ['wenkbrauw', 'Wenkbrauwen strak, de rest rustig'], ['lipkleur:bruin', 'Lippen als een espresso'], ['mat', 'Mat, ik sta de hele dag in de stoom']],
    },
    intake: {
      makeup: 'Vanavond sta ik eens aan de andere kant van de bar. Dat mag je zien.',
      hello: ['Dag! Elif. Ik ruik nog naar koffie, dat gaat er niet meer uit.', 'Hoi, ik ben Elif. Ik heb precies de hele middag, dus we doen het goed.'],
      huid: 'Mijn huid staat de hele dag in de stoom van de melk. Daar mag iets rustigs op.',
      wenkbrauwen: 'Mijn wenkbrauwen mogen vol blijven, maar ze moeten wel weten waar ze ophouden.',
      wimpers: 'Mijn wimpers zijn lang en kaarsrecht. Een beetje krul, dat zou wat zijn.',
      nagels: 'Mijn handen staan de hele dag in het water. Red wat er te redden valt.',
      haar: 'Mijn haar zit al sinds vanochtend vijf uur in een knot. Bevrijd het.',
    },
    wishes: {
      pixie: { name: 'Korte pixie met fade', sub: 'Alles eraf, lok opzij, nek loopt uit' },
      strak: { name: 'Strakke punten', sub: 'Drie centimeter eraf' },
      lagen: { name: 'Lagen erin', sub: 'Minder zwaar, meer vorm' },
      gordijn: { name: 'Lagen en een pony', sub: 'Losse lokken om haar gezicht' },
      schouder: { name: 'Op schouderlengte', sub: 'Past nog net in een staart' },
      kastanje: { name: 'Een kastanjegloed', sub: 'Warm bruin door het donker' },
      verras: { name: 'Verras me', sub: 'Jij mag alles bepalen' },
    },
    talk: {
      hello: 'Dag! Elif. Vandaag schenkt iemand anders de koffie. Ik zit.',
      helloR: [['zit', 'Groot gelijk. Ga lekker zitten.'], ['koffie', 'Waar werk je?'], ['dik', 'Wat heb jij dik haar!']],
      zit: 'Hoor je dat? Dat was mijn rug. Die zegt ook bedankt.',
      koffie: 'In het zaakje op de hoek, met het blauwe luik. Kom eens langs, dan maak ik er een voor je.',
      dik: 'Van mijn vader. Hij is het kwijt, ik heb het gekregen. Eerlijk ruilen.',
      sits: ['Ik zit nog. Ik beweeg pas als het af is.', 'Daar ben je. We waren net lekker bezig.'],
      toWish: 'Het moet mooi zijn als het los hangt en overeind blijven als het druk wordt. Wat raad je aan?',
      wish: {
        pixie: 'Alles eraf. Kort, een lok opzij en de nek geschoren. Ik denk er al een jaar over na.',
        strak: 'Drie centimeter, een strakke lijn, klaar. Zo heb ik het graag.',
        lagen: 'Lagen, ja. Het hangt nu als een gordijn van drie kilo.',
        gordijn: 'Lagen en een pony. Als mijn knot dan losraakt, lijkt het tenminste expres.',
        schouder: 'Schouderlengte. Doen we. Niet over nadenken, dan ga ik twijfelen.',
        kastanje: 'Een warme gloed erdoor, als verse bonen in de zon. Niet te licht.',
        verras: 'Ik kies de hele dag voor andere mensen. Kies jij nu maar eens voor mij.',
      },
      ready: [['go', 'Dan gaan we aan de slag.'], ['other', 'Toch liever iets anders']],
      readyGo: 'Top. Ik kijk niet op mijn horloge. Bijna niet.',
    },
    say: {
      back: ['Neem de tijd. Ik zit hier prima.'],
      capeOn: ['Een schort dat eindelijk iemand anders voor mij omdoet.', 'Goed. Alles bedekt.'], capeNone: ['Heb je iets voor over mijn trui? Die is nieuw.'], capeOff: ['Zo. Armen weer in dienst.'],
      cold: ['Hé! IJskoffie bestel je er apart bij.', 'Koud! Koud, koud.'], hot: ['Au. Zo heet schenk ik niet eens thee.'], tempOk: ['Dat is hem. Niet meer aankomen.', 'Perfect. Je hebt er gevoel voor.'],
      water: ['Eindelijk water waar ik niet zelf in hoef te staan.', 'Mijn schouders zakken. Zie je het?'], lather: ['Daar. Ja. Precies die plek.', 'Dat schuim is mooier dan het mijne, en ik ben goed.', 'Zeg maar niks. Ik ben er even niet.'], rinse: ['Lekker. Alles eraf.'], cond: ['Ruim nemen, hoor. Er is veel van.'], towel: ['Stevig mag. Ik breek niet.'],
      dryFoam: ['Eerst water, zou ik zeggen. Net als bij thee.'],
      tangle: ['Au! Die had zich verstopt.', 'Rustig. Hij gaat nergens heen.', 'Oei. Punten eerst, dan omhoog.'], tangleOk: ['Netjes. Daar zat er toch een?', 'Jij hebt dit vaker gedaan.'], tanglesGone: ['Alles los en nog vrienden. Goed zo.'],
      comb: ['Kun jij elke ochtend om vijf uur komen?'], part: ['Strakke lijn. Zo hoort het.'], clip: ['Hou jij het vast, haar? Mooi.'],
      cutFirst: ['Ja. Begonnen. Fijn.', 'Daar valt de eerste.'], cutFirstBig: ['Zo, jij weet wat je wilt!', 'Geen half werk. Mooi.'], cutMuch: ['Dat scheelt weer in de knot.', 'Ik voel mijn nek terugkomen.'], cutSmall: ['Rustig en recht. Goed.', 'Weg met die droge puntjes.', 'Hoor je dat? Dat is een goede schaar.'], cutLarge: ['Oké. Dat was geen puntje.', 'Hm! Die was raak.'], cutLargeOk: ['Doorgaan! Dit voelt goed.', 'Weg, zwaar ding.'],
      tooMuch: ['Drie, zei ik. Dit is geen drie.', 'Stop. Dit is al meer dan genoeg.'],
      layers: ['Het wordt lichter. Letterlijk.'], fringe: ['O! Hallo, pony.', 'Kijk aan, ik heb ineens een heel ander gezicht.'], fringeSide: ['Schuin. Ja, dat staat bij mijn wenkbrauwen.'], fringeShort: ['Dat is kort. Nu ziet iedereen mijn wenkbrauwen. Ook goed.'], thin: ['Haal er maar wat uit. Er blijft genoeg over.'], point: ['Lekker precies. Daar hou ik van.'], clippers: ['Trilt als onze oude molen.'], clippersBig: ['Kijk, dat is een besluit.'],
      uneven: ['Hier hangt nog iets lager. Voel je dat?'],
      mixNatural: ['Dat is een kleur die je kunt proeven.', 'Mooi donker. Niet te braaf.'], mixBold: ['Zo! Mijn vaste klanten laten hun kopje vallen.'], mixBleach: ['Hoe lang duurt dat? Eerlijk zeggen.'], paint: ['Koud. Maar ik zit stil.', 'Dat gaat er dik op. Goed zo.'], foil: ['Ik voel me een broodje om mee te nemen.'], bal: ['Mooie lange halen. Vaste hand.'],
      waitStart: ['Wachten. Dat doen mijn klanten ook altijd.'], waitLong: ['In die tijd zet ik veertig cappuccino’s.'], colourOk: ['Ja. Warm en diep. Precies.', 'Dit is hem. Kijk dan.'], colourPatchy: ['Daar is hij niet goed gepakt, zie je?'], colourOdd: ['Dat staat niet op het menu. Even wennen.'], colourSurprise: ['Goed gekozen. Dat had ik zelf nooit besteld.'],
      dryer: ['Warme lucht. Net achter de oven.'], tooHot: ['Ho, mijn oor is geen toast.'], volume: ['Kijk eens hoeveel dat is als het mag!'], curl: ['Die krul zit. Volgende.'], wetIron: ['Dat sist als mijn machine. Klopt dat?'], straight: ['Strak. Heel strak.'], tease: ['Nog een beetje. Ik zeg wel stop.'], spray: ['Dat moet een hele ochtend houden.'], oil: ['Glans! Ja.'],
      neck: ['Haha! Niemand weet dat ik daar niet tegen kan.'], mirror: ['Dus dit zien ze als ik me omdraai. Tevreden.'], spin: ['Hop!'], sweep: ['Laat mij maar vegen. Nee? Echt niet? Wat een luxe.'], nothing: ['Ik zie nog niks. Jij wel?'],
      undo: ['O, dat kan ook? Handig.'],
      poke: ['Kijk gerust. Ik zit goed.'],
    },
    visits: [
      { hello: 'Zelfde stoel, zelfde ik, twee maanden meer haar.', helloR: [['druk', 'Druk gehad?'], ['terug', 'Fijn dat je terug bent.']], druk: 'Er is een kantoor naast ons gekomen. Zestig man, en allemaal havermelk.', terug: 'Ik ben een vaste klant van vaste adressen.', toWish: 'Mijn knot raakt steeds los. Als ik er een pony bij neem, lijkt het expres. Toch?' },
      { hello: 'Zondag is mijn neefje jarig. Honderdtwintig man, en ik doe de baklava.', helloR: [['baklava', 'Zelfgemaakt?'], ['feest', 'Dan moet je er mooi uitzien.']], baklava: 'Recept van mijn tante. Ik mag het niet verklappen. Er zit iets in met sinaasappel.', feest: 'Mijn hele familie maakt foto’s. Van alles. Ook van mijn achterhoofd.', toWish: 'Een beetje warmte in dat donker, dacht ik. Kastanje, zoiets.' },
      { hello: 'Ik neem de zaak over! Volgende maand hangt mijn naam op het raam.', helloR: [['trots', 'Wat geweldig, Elif!'], ['spannend', 'Spannend?']], trots: 'Mijn vader heeft al drie keer naar het lege raam staan kijken.', spannend: 'Ik slaap slecht en ik lach de hele dag. Dus ja.', toWish: 'Nieuwe zaak, nieuw begin. Mag het korter? Ik wil het kunnen schudden.' },
    ],
    small: [
      { q: 'Wat drink jij? Nee, wacht. Ik raad het.', r: [['Ga je gang.', 'Zwart. Geen suiker. Je hebt vaste handen.'], ['Dat raad je nooit.', 'Warme chocolademelk. Je keek even weg. Ik wist het.']] },
      { q: 'Om zes uur staat er altijd een oude meneer voor het luik. Elke dag dezelfde grap.', r: [['Welke grap?', 'Of de koffie al wakker is. En ik lach. Elke dag.'], ['Dat klinkt gezellig.', 'Als hij er niet is, ga ik kijken of alles goed is.']] },
      { q: 'Mijn wenkbrauwen, die heb ik ook van mijn vader. Op hem staan ze boos.', r: [['En op jou?', 'Beslist. Dat is iets anders.'], ['Ze zijn prachtig.', 'Dat zeg ik ook altijd tegen hem.']] },
      { q: 'Hoeveel uur sta jij op een dag?', r: [['Te veel.', 'Goede schoenen. Dat is het hele geheim.'], ['Ik zit ook wel eens.', 'Dat moet je me leren.']] },
      { q: 'Er tekende gisteren iemand een hartje in zijn schuim terug voor mij.', r: [['En toen?', 'Niks. Hij kreeg er een koekje bij. Dat krijgt niet iedereen.'], ['Hoe zag het eruit?', 'Als een aardappel. Heel lief.']] },
      { q: 'Deze zon. Bij ons valt hij ’s ochtends precies op de kopjes.', r: [['Dan is dat jouw gouden uur.', 'Kwart over zeven. Kom maar kijken.'], ['Welke is mooier?', 'Die van jou. Want hier zit ik.']] },
    ],
    final: {
      open: { delighted: 'Ja! Dat is hem. Dat ben ik.', happy: 'Kijk, daar kan ik mee voor de dag komen.', neutral: 'Goed. Even laten staan, dan proef je het beter.', nervous: 'Hm. Dat was niet wat ik besteld had.' },
      stijlJa: 'Kort, en precies zoals ik het voor me zag.', stijlBijna: 'Het model komt in de buurt. Nog even kammen.', stijlNee: 'De lok valt niet zoals ik wilde.', zijNiet: 'De zijkant is nog lang.', zijLang: 'Hier aan de zijkant zit nog een lang stuk.', fadeJa: 'En die nek loopt mooi uit. Strak werk.', fadeStreep: 'In de nek zie ik nog een streep.', fadeNee: 'De nek mocht nog kaler.', topKort: 'Bovenop is het korter dan ik zei.', topLang: 'Bovenop mag er nog wat af.', topGoed: 'Bovenop is de lengte precies goed.',
      lenGood: 'Precies zoveel eraf als ik zei. Zo zie ik het graag.', lenLess: 'Er kon nog wat af. Volgende keer.', lenMore: 'Dat is korter dan afgesproken. Het groeit bij mij gelukkig als onkruid.', lenShoulder: 'Schouderlengte. En het past nog in een staart, ik heb het gevoeld.', lenFreeShort: 'Zo kort! Mijn nek weet niet wat hem overkomt.', lenFreeLong: 'En de lengte zit er nog aan. Slim van je.',
      even: 'Strakke lijn, rondom. Vakwerk.', missed: 'Hier hangt er nog een. Zie je hem?', uneven: 'De lijn is niet helemaal recht, maar wel gezellig.', side: 'Deze kant is langer. Of ik zit scheef. Nee, die kant is langer.',
      layersYes: 'Het hangt niet meer, het valt. Dat is een groot verschil.', layersNo: 'De lagen zijn we vergeten. Ik kom er wel voor terug.', fringeYes: 'Die pony bij mijn wenkbrauwen, dat is een goed stel.', fringeNo: 'Geen pony geworden. Ook prima.',
      colourYes: '{Shade}. Warm, diep, precies sterk genoeg.', colourOther: 'Het is {shade} geworden. Niet besteld, wel lekker.', colourPatchy: 'De kleur is nog niet goed geroerd, zeg maar.', colourNo: 'Er zou nog kleur in. Schrijf je het op voor de volgende keer?', colourPart: 'Dat {shade} erdoor, alleen als het licht erop valt. Mooi.', colourFree: '{shade}! Goede keus. Ik neem hem.',
      curl: 'En die krullen veren gewoon terug.', volume: 'Dat is een bos haar. Zo mag iedereen het zien.', smooth: 'Glad als vers geschonken espresso.', wet: 'Het is nog nat van onderen. Voel maar.', cape: 'Die cape hou ik niet, hè?',
      gentle: 'Je was zorgvuldig. Dat merk ik.', rough: 'Je hebt stevige handen. Iets te stevig, soms.', knots: 'Daar zit nog een knoop. Links achter.', nothing: 'We hebben eigenlijk niks gedaan. Maar ik heb gezeten, dat telt ook.',
      end: { delighted: 'Jij krijgt bij mij nooit meer een rekening. Dank je!', happy: 'Dank je. Goed werk.', neutral: 'Dank je. Morgen om vijf uur weet ik wat ik ervan vind.', nervous: 'Kunnen we dit samen nog even rechtzetten?' },
    },
  } },
};
