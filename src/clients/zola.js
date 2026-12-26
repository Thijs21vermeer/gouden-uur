// Zola Mensah: very short coils, close to her head. As with Amara the shape is what counts and nothing is measured in length; but it is so short that a few millimetres show.
// The fields are explained in fenna.js.
import { S, task, p } from '../game/steps.js';
import { roundJudge, barberJudge } from './common.js';
import { barber } from '../game/barber.js';

const cuts = { fade: { stijl: 'natuur', side: 1, nape: 1, fade: 'midden', off: 1, bold: true } }, OLD = ['rand', 'korter', 'honing', 'verras'];   // a barber's cut under her own coils

const washed = s => Math.max(p('nat')(s), s.wet > .8 ? 1 : 0);

export default {
  id: 'zola', name: 'Zola', full: 'Zola Mensah', age: 45, job: 'zangeres', time: '18.15', trait: 'warm en rustig', treatments: ['nagels', 'huid', 'makeup'],
  files: { client: 'assets/clients/zola/client.glb', scalp: 'assets/clients/zola/scalp.glb', colliders: 'assets/clients/zola/colliders.json', fields: 'assets/clients/zola/body-fields.bin' },
  look: { skin: '#5e3b2b', hair: '#17100d', shape: 'round', top: '#d08a2a' }, cape: '#efe5d9',
  hair: { type: 'coily', length: .1, thickness: .95, colour: 'black' }, knots: 3, curls: true,
  shape: { c: [0, 1.262, -.012], r: [.105, .127, .118], short: { wish: true, floor: .025, side: .8, nape: .55, rise: .42, back: 0 } },          // the round outline, much closer to her head than Amara's; short: only for "Nog korter", close to her head
  tools: { vorm: { vormaf: { def: .5, max: 3 } }, tondeuse: { manier: { def: 'omtrek' } }, afrokam: { slag: { def: 'helemaal' } }, borstel: { kracht: { def: 40 } } },
  extra: ['grovekam', 'creme', 'diffuser', 'vorm', 'afrokam'], hide: ['krultang', 'stijltang', 'schaar', 'toupeer', 'rondeborstel'],
  wishes: { ...cuts, rand: { off: .5, strict: true }, korter: { off: 6.5, stay: 3.5, most: 7.5, bold: true, vormaf: 6.5 }, honing: { off: .5, colour: 'warm' }, verras: { off: 1, bold: true, free: true, mood: 'surprised' } },
  moods: {},
  steps: [S.welkom, S.cape, { ...S.kleuren, wish: ['honing', 'verras'] },
    { ...S.wassen, tools: ['douche', 'shampoo', 'handen'], keys: ['temp', 'nat', 'shampoo', 'masseren', 'spoel'], tasks: [S.wassen.tasks[0], task('nat', 'douche', washed), task('shampoo', 'shampoo'), task('masseren', 'handen'), task('uitspoelen', 'douche', p('spoel'))] },
    S.verzorgen,
    { id: 'voeden', cam: 'whole', chat: true, mood: ['relaxed', .5], tools: ['creme', 'olie', 'plantenspuit', 'grovekam'], keys: ['creme', 'voedolie'], tasks: [task('vocht', 'creme', p('creme')), task('voedolie', 'olie')] },
    { id: 'drogen', cam: 'whole', chat: true, tools: ['diffuser', 'fohn'], keys: ['fohn'], tasks: [task('diffuus', 'diffuser', s => (s.wet < .08 ? 1 : p('fohn')(s)))] },
    { id: 'uitkammen', cam: 'voor', chat: true, tools: ['afrokam', 'olie'], keys: ['uitkam'], tasks: [task('uitkam', 'afrokam')] },
    ...barber(cuts).filter(x => x.id === 'opscheren'),
    { ...S.knippen, wish: Object.keys(cuts), cut: false, cam: 'voor', tools: ['tondeuse', 'vorm', 'afrokam', 'punten'], keys: ['strak'], tasks: [task('strak', 'tondeuse', p('strak'), { set: { manier: 'omtrek' } })] },
    { ...S.knippen, wish: OLD, cam: 'voor', tools: ['vorm', 'tondeuse', 'afrokam', 'punten'], keys: ['omtrek', 'omrond', 'strak'], tasks: [task('omtrek', 'vorm'), task('omrond', 'vorm'), task('strak', 'tondeuse', p('strak'), { set: { manier: 'omtrek' } })] },
    { id: 'stylen', cam: 'voor', chat: true, tools: ['olie', 'afrokam', 'haarlak', 'puntkam', 'kwast'], keys: ['afwerk'], tasks: [task('afwerk', 'olie')] },
    S.afronden],

  visits: [{ hair: { length: .12 }, knots: 3, lean: 'rand' }, { hair: { length: .13, thickness: 1 }, knots: 4, lean: 'korter' }, { hair: { length: .1 }, knots: 2, lean: 'honing' }],
  judge: barberJudge(roundJudge),

  text: { nl: {
    line: 'Zingt vanavond, met mooie handen',
    // what she asks of the work (src/salon/eisen.js): a few of these each visit
    eisen: {
      intro: 'Ik heb er even over nagedacht, lieverd. Dit wil ik graag.', vrij: 'Doe maar wat je mooi vindt, lieverd. Ik vertrouw je.',
      harten: ['Het is iets anders geworden, lieverd. Maar wat zat ik hier fijn.', 'Er zit veel moois in. De rest zingen we een andere keer.', 'Bijna alles, en zo zacht gedaan.', 'Alles, lieverd. Alles. Ik word er stil van.'],
      huid: [['soort:meeeter', 'De puntjes op mijn neus'], ['alle', 'Alles rustig, geen plekje meer'], ['maskerheel', 'Het masker heel eraf, als een sjaal'], ['maskerkleur:rose', 'Het masker dat glanst als goud']],
      wenkbrauwen: [['kleur:zwart', 'Zwart, voor het licht van het podium'], ['boog', 'Een mooie hoge boog'], ['nietdunner', 'Niet te dun, lieverd'], ['gelijk', 'Links en rechts hetzelfde']],
      wimpers: [['vol', 'Vol, zodat de achterste rij ze ziet'], ['stijl:pop', 'Grote open ogen'], ['kleur:zwart', 'Diep zwart'], ['lengte:12', 'Lang, twaalf millimeter']],
      nagels: [['kleur:kers', 'Rood, zoals mijn eerste plaat'], ['lang', 'Lang, ze moeten de microfoon sieren'], ['vorm:amandel', 'Amandelvorm'], ['kunst:chroom', 'Een spiegelglans, voor het licht'], ['glans', 'Glanzend tot in de rand']],
      haar: [['pijnloos', 'Zachtjes, mijn hoofd zingt mee'], ['olie', 'Wat olie, dat vind ik heerlijk'], ['gewassen', 'Eerst lekker wassen'], ['kleurvrij', 'Zwart blijft zwart, lieverd'], ['fade', 'Laat het zacht overlopen, zonder streep']],
      makeup: [['oogkleur:goud', 'Goud op mijn ogen, lieverd'], ['lipkleur:bes', 'Donkere lippen, daar zingt het mooier mee'], ['glans', 'Licht op mijn jukbeenderen, voor de spot'], ['nepwimpers', 'Lange wimpers, die laat ik dansen'], ['vast', 'En dat het blijft tot het laatste lied']],
    },
    intake: {
      makeup: 'Ik heb een nieuwe plaat, lieverd. En op de hoes sta ik. Maak er iets moois van.',
      hello: ['Dag lieverd. Ik ben Zola.', 'Goedemiddag. Zola. Wat ruikt het hier heerlijk.'],
      huid: 'Vijfentwintig jaar theaterschmink, en vanavond weer. Geef mijn huid eens een uurtje vrij.',
      wenkbrauwen: 'Mijn wenkbrauwen moeten tot achter in de zaal te lezen zijn.',
      wimpers: 'Doe iets met mijn wimpers. De mensen op het balkon willen ook wat.',
      nagels: 'Als ik zing, praten mijn handen mee. Dus daar mag iets moois op.',
      haar: 'Mijn haar is kort en dat blijft zo. Maar de rand moet scherp zijn.',
    },
    wishes: {
      fade: { name: 'Fade onder de krullen', sub: 'Kaal overlopend, bovenop alles laten' },
      rand: { name: 'Een scherpe rand', sub: 'Heel weinig eraf, rondom strak' },
      korter: { name: 'Nog korter', sub: 'Dicht op haar hoofd' },
      honing: { name: 'Honing in de krulletjes', sub: 'Een warme kleur voor onder de lampen' },
      verras: { name: 'Verras me', sub: 'Jij mag alles bepalen' },
    },
    talk: {
      hello: 'Dag lieverd. Zola. Ik sta om negen uur op het podium, en tot die tijd ben ik van jou.',
      helloR: [['zingen', 'Wat ga je zingen?'], ['kort', 'Dat korte haar staat je prachtig.'], ['welkom', 'Welkom. Neem je tijd.']],
      zingen: 'Oude liedjes. Die van mijn vader. En één nieuwe, maar dat weet de band nog niet.',
      kort: 'Op mijn veertigste ging alles eraf. Beste besluit van mijn leven, op mijn kinderen na.',
      welkom: 'Dat ga ik doen. Haast heb ik in het vliegtuig laten liggen.',
      sits: ['Ik zat even te neuriën. Ga maar door.', 'Kom, lieverd. We hebben nog tijd.'],
      toWish: 'Kort is het al. Dus alles wat je doet, zie je. Waar begin jij?',
      wish: {
        fade: 'Aan de zijkant kaal, en dan langzaam terug naar mijn krullen. Alsof het licht opkomt.',
        rand: 'Alleen de rand, scherp en rond. Meer heeft een mooi hoofd niet nodig.',
        korter: 'Nog korter. Ik wil vanavond de lampen op mijn hoofd voelen.',
        honing: 'Honing. Onder het podiumlicht wordt dat goud, let maar op.',
        verras: 'Ik vertrouw je handen. Die heb ik goed bekeken toen ik binnenkwam.',
      },
      ready: [['go', 'We beginnen rustig.'], ['other', 'Toch liever iets anders']],
      readyGo: 'Rustig. Dat woord hoor ik te weinig.',
    },
    say: {
      back: ['Daar ben je weer. Ik had het goed hier.'],
      capeOn: ['Wit! Net een koorkleed.', 'Zacht. Dank je, lieverd.'], capeNone: ['Deze trui gaat straks mee het podium op. Leg er iets overheen, wil je?'], capeOff: ['Zo, daar is Zola weer.'],
      cold: ['Oef! Daar schrikt mijn stem van.', 'Koud, lieverd!'], hot: ['Nee, nee. Te heet.'], tempOk: ['Mmm. Precies zo.', 'Lauwwarm en geduldig. Mooi.'],
      water: ['Even geen telefoon, geen koffer, geen podium.', 'Laat maar lopen.'], lather: ['Hier krijg ik kippenvel van.', 'Mijn moeder deed dat ook zo. Met dezelfde kracht.', 'Als je stopt, ga ik zingen.'], rinse: ['Dat voelt schoon tot in mijn tenen.'], cond: ['Gul zijn, hè? Dat vindt het fijn.'], towel: ['Deppen. Goed zo.'],
      dryFoam: ['Water, lieverd. Eerst water.'],
      tangle: ['Au. Zo kort, en toch een knoop.', 'Zachtjes. Zachtjes.'], tangleOk: ['Dat deed je mooi.', 'Je hebt geduld. Dat voel ik.'], tanglesGone: ['Alles los. Zo hoort een middag te gaan.'],
      brushDry: ['Niet droog, lieverd. Maak het eerst nat.', 'Oei. Daar houdt het niet van.'],
      comb: ['Dat mag je de hele dag doen.'], part: ['Een lijn in zo weinig haar. Dat kan alleen jij.'], clip: ['Waar houd je die aan vast?'],
      creme: ['Dat zakt er zo in.', 'Ruik ik kokos?'], moist: ['Eerst drinken, dan glanzen. Net als ik.'], scrunch: ['Ja, wek ze maar.'],
      diffuser: ['Een warme wind. Dan denk ik aan Accra.', 'Lekker zacht.'], blown: ['Iets rustiger mag ook.'], dried: ['Droog, en vol. Kijk aan.'],
      pick: ['Een klein beetje lucht erin. Mooi.', 'Van onder af. Jij kent het.'],
      outline: ['Langs de rand. Geen haast.', 'Ik zit stil als een standbeeld.', 'Volg mijn hoofd maar. Het is een goed hoofd.'], outlineDone: ['Rond. Ik voel het zonder te kijken.'], crisp: ['Dat zoemt een mooie toon.'],
      cutFirst: ['Daar gaan we.'], cutFirstBig: ['Zo. Jij bent niet bang.'], cutMuch: ['Er was al weinig. Nu is er bijna niets. Heerlijk.'], cutSmall: ['Een millimeter. Meer hoeft niet.'], cutLarge: ['O! Dat was wel een hap.'], cutLargeOk: ['Goed zo. Durven.'],
      curls: ['Klein spul, hè?'], wetCut: ['Knip het liever droog, dan zie je de vorm.'],
      tooMuch: ['Lieverd, laat je wel iets staan?'],
      layers: ['Grappig. Zelfs hier.'], fringe: ['Een pony? In dit haar? Je hebt humor.'], fringeShort: ['Dat is nu wel heel weinig.'], thin: ['Er is niet veel te geven, maar pak maar.'], point: ['Dat tikt als regen op een dak.'], clippers: ['Langs de rand, en rustig ademen.'], clippersBig: ['Alles eraf dan? Goed. Ik heb het hoofd ervoor.'],
      uneven: ['Hier steekt nog een krulletje uit.'],
      mixNatural: ['Dat is een kleur om bij te gaan zitten.'], mixBold: ['Ha! De band valt van het podium.'], mixBleach: ['Doe voorzichtig. Het is het enige haar dat ik heb.'], paint: ['Fris. Ga je gang.'], foil: ['Folie op dit korte haar. Dat wil ik zien.'], bal: ['Kleine streekjes. Mooi.'],
      waitStart: ['Dan doe ik mijn stemoefeningen. Heel zacht.'], waitLong: ['Ik heb pauzes gehad die korter waren.'], colourOk: ['O, kijk toch. Dat gloeit.'], colourPatchy: ['Hier donker, daar licht. Als een luipaard.'], colourOdd: ['Dat had ik niet bedacht. Laat me even kijken.'], colourSurprise: ['Lieve help. Prachtig brutaal.'],
      dryer: ['Warm. Fijn.'], tooHot: ['Mijn oor, lieverd.'], volume: ['Kijk, het kan ook groot.'], curl: ['Nog kleiner krullen? Lukt nooit.'], wetIron: ['Dat sist gevaarlijk.'], straight: ['Laat het maar krullen. Dat wil het.'], tease: ['Hoger dan dit wordt het niet.'], spray: ['Hm-hm. Even mijn keel.'], oil: ['Een beetje glans voor straks.', 'Dat vangt het licht.'],
      neck: ['Hahaha! Hou op!'], mirror: ['Van achteren ben ik dus ook de moeite waard.'], spin: ['Een rondje! Dat doe ik op het podium niet meer.'], sweep: ['Zo weinig! Dat veeg je met één hand.'], nothing: ['Hetzelfde als net. Dat was ook goed.'],
      undo: ['Kon dat maar met alles.'], poke: ['Kijk maar, lieverd.'],
    },
    visits: [
      { hello: 'De zaal bleef gisteren staan. Alle vierhonderd.', helloR: [['nieuw', 'Heb je dat nieuwe lied gezongen?'], ['mooi', 'Wat moet dat mooi zijn.']], nieuw: 'Ja. En de band deed alsof ze het altijd al speelden.', mooi: 'Je hoort eerst even niets. En dan komt het.', toWish: 'De rand is weer zacht geworden. Maak je hem scherp?' },
      { hello: 'Drie weken op reis geweest. Mijn haar is zo lang dat ik het kan pakken.', helloR: [['waar', 'Waar was je?'], ['lang', 'Dat noem ik niet lang.']], waar: 'Veertien steden. Ik heb er twee gezien, en verder alleen kleedkamers.', lang: 'Jij niet. Ik wel.', toWish: 'Het mag er weer af. Korter dan de vorige keer, denk ik.' },
      { hello: 'Mijn dochter trouwt. En ik mag niet zingen, zegt ze. Dan moet ze huilen.', helloR: [['toch', 'Je gaat het toch doen.'], ['gefeliciteerd', 'Gefeliciteerd, Zola!']], toch: 'Natuurlijk. Maar pas bij de taart.', gefeliciteerd: 'Dank je, lieverd. Ik ben trotser dan op al mijn platen.', toWish: 'Iets feestelijks. Honing in mijn haar, dat had ze als kind zo mooi gevonden.' },
    ],
    small: [
      { q: 'Je neuriet. Wist je dat?', r: [['O, sorry.', 'Niet stoppen. Je zit alleen een beetje laag.'], ['Dat doe ik altijd.', 'Goed zo. Handen werken beter met een liedje.']] },
      { q: 'Thee met honing en gember. Elke dag, al vijfentwintig jaar.', r: [['Voor je stem?', 'Dat zeg ik altijd. Eigenlijk is het gewoon lekker.'], ['Zal ik er een zetten?', 'Straks, als mijn handen vrij zijn. Je bent een schat.']] },
      { q: 'Mijn eerste optreden was in een wasserette. Echt waar.', r: [['Voor hoeveel mensen?', 'Vier. En één was in slaap gevallen.'], ['Hoe klonk dat?', 'Alles galmde. Ik heb nooit meer zo mooi geklonken.']] },
      { q: 'Weet je wat ik het liefste doe na een avond zingen?', r: [['Slapen?', 'Eerst toast. Met heel veel boter. Dan slapen.'], ['Nog meer zingen?', 'Ha! Alleen in de taxi.']] },
      { q: 'Ben jij wel eens zenuwachtig?', r: [['Soms.', 'Dan geef je erom. Zo simpel is dat.'], ['Nooit.', 'Dan lieg je, of je bent heel gelukkig.']] },
      { q: 'Dit licht hebben ze in het theater nooit goed na kunnen maken.', r: [['Het duurt maar even.', 'Daarom is het zo mooi.'], ['Het staat je goed.', 'Dat weet ik, lieverd. Maar zeg het nog eens.']] },
    ],
    final: {
      open: { delighted: 'O, lieverd. Kijk toch eens.', happy: 'Mooi. Heel mooi, dit.', neutral: 'Hm. Ik moet hem nog leren kennen.', nervous: 'Ai. Zo kom ik het podium niet op, vrees ik.' },
      lenGood: 'Je hebt bijna niets weggehaald, en toch is alles anders.', lenShort: 'Zo dicht op mijn hoofd. Ik voel elke lamp.', lenLess: 'Er kon nog een heel klein beetje af.', lenMore: 'Er is wel erg weinig over, hè? Over een maand is het er weer.', lenFreeShort: 'Korter dan kort. Ik vind het schitterend.', lenFreeLong: 'En je hebt het zacht gelaten. Fijn.',
      stijlJa: 'Mijn krullen hebben nu een podium.', stijlBijna: 'Bijna, lieverd. Nog een klein beetje.', stijlNee: 'Dit is een ander liedje dan ik vroeg.', zijNiet: 'Aan de zijkant is er niets veranderd.', zijLang: 'De zijkant is nog wat zwaar.', fadeJa: 'Voel eens hoe zacht dat overloopt. Prachtig.', fadeStreep: 'Er staat nog een lijntje aan de zijkant.', fadeNee: 'Onderaan mag het nog kaler.', topKort: 'Bovenop is er wel veel weg.', topLang: 'Bovenop is het nog wat vol.', topGoed: 'En mijn krullen heb je met rust gelaten.',
      round: 'De rand is scherp, helemaal rond. Dat zien ze op het balkon.', almost: 'Bijna helemaal rond. Daar nog een klein tikje.', uneven: 'De rand slingert een beetje, als een oud liedje.', missed: 'Die kant heb je nog niet gehad.', noShape: 'De rand is nog zoals hij was.',
      soft: 'Zacht! Voel zelf maar.', layersYes: 'Je hebt er vorm in gekregen.', fringeYes: 'En zelfs dat stukje klopt.', fringeNo: '',
      colourYes: '{Shade}. Straks, onder de lampen, wordt dat goud.', colourOther: 'Het is {shade}. Een andere kleur, maar wel een goede.', colourPatchy: 'De kleur is een beetje onrustig. Net als ik voor een optreden.', colourNo: 'Van de kleur is het niet gekomen. Volgende keer, lieverd.', colourPart: 'Dat {shade} op de puntjes, dat danst.', colourFree: '{shade}! Op mijn leeftijd! Juist op mijn leeftijd.',
      curl: 'Al die kleine krulletjes, precies goed.', volume: 'Er is ineens zoveel van. Prachtig.', smooth: 'Netjes en zacht.', wet: 'Het is nog wat nat, en buiten waait het.', cape: 'Zing ik vanavond in deze cape?',
      gentle: 'En wat heb jij zachte handen.', rough: 'Je was soms wat haastig, lieverd.', knots: 'Achterin zit nog een knoopje.', nothing: 'Je hebt niets gedaan, en ik ben helemaal uitgerust.',
      end: { delighted: 'Vanavond zing ik er een voor jou. Dank je.', happy: 'Dank je, lieverd. Tot gauw.', neutral: 'Dank je. We leren elkaar nog wel kennen.', nervous: 'Heb je nog een kwartiertje voor me?' },
    },
    tasks: {
      gesprek: 'Praat met Zola en kies samen wat het wordt.', shampoo: 'Verdeel shampoo, vooral bij de hoofdhuid.', conditioner: 'Verdeel conditioner door haar korte krulletjes.', vocht: 'Strijk leave-in door het vochtige haar, aan alle kanten.', ontwar: 'Houd de grove kam bij een knoopje tot het loslaat.', uitspoelen2: 'Spoel de conditioner eruit. Kammen hoeft nu niet meer.', handdoek: 'Dep het water eruit met de handdoek. Niet wrijven.', diffuus: 'Droog rustig met de diffuser, dan blijft de vorm heel.',
      afwerk: 'Een beetje olie, voor straks onder de lampen.',
    },
    tools: { creme: 'Leave-in' },
  } },
};
