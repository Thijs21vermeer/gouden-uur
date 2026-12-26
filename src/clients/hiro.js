// Hiro Tanaka: draws comics, 24, shy, sees everything in panels with sound effects. Straight black hair over his ears that nobody cut for a year.
// Worked like Daan and Sven: a barber's cut (game/barber.js), or a round shape. The other fields are explained in fenna.js.
import { S, task, p } from '../game/steps.js';
import { roundJudge, barberJudge } from './common.js';
import { barber } from '../game/barber.js';

// stijl: a barber's cut. top, side, nape: centimetres that stay. fade: where the bare skin ends. natuur: only the sides, the top stays as long as it is
const cuts = {
  midden: { stijl: 'midden', top: 12, side: 2, nape: 2, fade: 'laag', pasta: 'mat', off: 3, bold: true, mood: 'surprised' }, voren: { stijl: 'voren', top: 6, side: 1.2, nape: 1.2, fade: 'midden', pasta: 'mat', off: 8, bold: true, mood: 'surprised' },
  onder: { stijl: 'natuur', side: 1, nape: 1, fade: 'laag', off: 1, bold: true },
};
const OLD = ['punten', 'blauw', 'verras'], LANG = ['onder', ...OLD];

export default {
  id: 'hiro', name: 'Hiro', full: 'Hiro Tanaka', age: 24, job: 'striptekenaar', time: '16.30', trait: 'verlegen', treatments: ['nagels', 'haar', 'makeup'], hij: true,
  files: { client: 'assets/clients/hiro/client.glb', scalp: 'assets/clients/hiro/scalp.glb', colliders: 'assets/clients/hiro/colliders.json', fields: 'assets/clients/hiro/body-fields.bin' },
  aard: { op: -3, scheef: 3.5, lach: .8 },   // shy: looks up from under his hair (look/living.js)
  look: { skin: '#dcb594', hair: '#15100f', shape: 'straight', top: '#7a2622' }, cape: null,
  hair: { type: 'straight', length: .155, man: { top: .15, side: .1, nape: .072 }, thickness: .66, colour: [.0100, .0090, .0094] }, knots: 3,
  shape: { c: [0, 1.262, -.012], r: [.103, .120, .114], short: { floor: .02, side: .66, nape: .44 } },
  tools: { vorm: { vormaf: { def: 2, max: 9 } }, schaar: { soort: { def: 'laagjes' }, laaglang: { min: 2, max: 14, def: 12 } } },
  extra: ['vorm'], hide: ['krultang', 'toupeer'],
  wishes: { ...cuts, punten: { off: 2, strict: true }, blauw: { off: 1, colour: 'cool' }, verras: { off: 3, bold: true, free: true, mood: 'surprised' } },
  moods: {},
  steps: [S.welkom, S.cape, S.wassen, { ...S.kleuren, wish: ['blauw', 'verras'] }, ...barber(cuts),
    { ...S.knippen, wish: OLD, cam: 'voor', tools: ['vorm', 'tondeuse', 'kam', 'punten'], keys: ['omtrek', 'omrond', 'strak'], tasks: [task('omtrek', 'vorm'), task('omrond', 'vorm'), task('strak', 'tondeuse', p('strak'), { set: { manier: 'omtrek' } })] },
    { ...S.drogen, wish: LANG, tools: ['fohn', 'kam', 'vingers'], keys: ['fohn'], tasks: S.drogen.tasks.slice(0, 1) }, { id: 'stylen', wish: LANG, cam: 'voor', chat: true, tools: ['olie', 'wax', 'kam', 'haarlak', 'vingers'], keys: ['afwerk'], tasks: [task('afwerk', 'olie')] }, S.afronden],

  visits: [{ hair: { length: .16, man: { top: .155, side: .105, nape: .078 } }, knots: 3, lean: 'onder' }, { hair: { length: .145, man: { top: .14, side: .09, nape: .064 } }, knots: 2, lean: 'midden' }, { hair: { length: .165, man: { top: .16, side: .11, nape: .08 } }, knots: 4, lean: 'voren' }],
  judge: barberJudge(roundJudge),

  text: { nl: {
    line: 'Tekent strips, vergeet de kapper',
    // what he asks of the work (src/salon/eisen.js): a few of these each visit
    eisen: {
      intro: 'Ik heb het getekend. Zes plaatjes. Kijk maar.', vrij: 'Vandaag heb ik een leeg vel. Jij mag tekenen.',
      harten: ['Het werd een ander verhaal. Maar er gebeurde wel wat.', 'De helft van de plaatjes klopt. Mooie helft.', 'Bijna de hele pagina af. Wauw.', 'Alle zes de plaatjes! Precies zoals getekend.'],
      huid: [['soort:puistje', 'Die op mijn voorhoofd heeft een eigen tekstballon'], ['soort:meeeter', 'De puntjes op mijn neus, net een raster'], ['maskerkleur:rose', 'Het roze masker. Voor de kleur'], ['maskerheel', 'In één keer eraf. Met geluid erbij']],
      wenkbrauwen: [['nietdunner', 'Dik laten, dat tekent lekker'], ['natuurlijk', 'Gewoon een beetje netter'], ['gelijk', 'Links en rechts gelijk'], ['geenkleur', 'Zwart is al goed']],
      wimpers: [['stijl:open', 'Grote ogen. Zoals ik ze zelf teken'], ['soort:enkel', 'Een voor een, heel precies'], ['lengte:9', 'Niet te lang, ik draag soms een bril'], ['stijl:natuurlijk', 'Zo dat alleen ik het weet']],
      nagels: [['kleur:nacht', 'Nachtblauw, als inkt'], ['kort', 'Kort, anders kras ik in het papier'], ['riem', 'Er zit inkt langs mijn nagels'], ['glans', 'Glans, als een kaft'], ['geenkunst', 'Zonder plaatjes, die teken ik zelf']],
      haar: [['kleurvrij', 'Zwart houden, dat is mijn lijn'], ['steil', 'Mooi steil'], ['gewassen', 'Eerst wassen, sorry'], ['knopen', 'De knopen eruit, zonder drama'], ['geenlak', 'Geen lak']],
      makeup: [['oogkleur:blauw', 'Blauw op mijn ogen, als een superheld'], ['eyeliner', 'Een lijn, zo strak als met mijn pen'], ['kringen', 'De deadline onder mijn ogen mag weg'], ['steentjes', 'Een paar steentjes, als sterren in een lucht'], ['lipkleur:nude', 'Mijn lippen heel rustig']],
    },
    intake: {
      makeup: 'Er is een beurs voor strips. Iedereen gaat verkleed, en ik kom als mezelf. Maar dan met inkt.',
      hello: ['Hoi. Eh, Hiro. Ik had een zin geoefend, maar die ben ik kwijt.', 'Hallo. Ben ik te vroeg? Ik ben te vroeg.'],
      huid: 'Ik leef op noedels en drop. Dat staat nu op mijn gezicht.',
      wenkbrauwen: 'Mijn wenkbrauwen zeggen altijd meer dan ik. Maak ze een beetje rustiger.',
      wimpers: 'In mijn strips heeft iedereen grote ogen. Ik wil het ook een keer proberen.',
      nagels: 'Overal inkt. Ik was mijn handen echt wel. Het is gewoon sterke inkt.',
      haar: 'De laatste kapper was voor hoofdstuk één. Ik ben nu bij hoofdstuk negen.',
    },
    wishes: {
      midden: { name: 'Middenscheiding', sub: 'Valt als een gordijn, zij kort' },
      voren: { name: 'Kort en warrig', sub: 'Zes centimeter, naar voren' },
      onder: { name: 'Onderkant kort', sub: 'Zijkant opgeschoren, bovenop lang' },
      punten: { name: 'Alleen de punten', sub: 'Twee centimeter eraf, mooi recht' },
      blauw: { name: 'Blauwzwart', sub: 'Een koele gloed, als inkt' },
      verras: { name: 'Verras me', sub: 'Jij mag alles bepalen' },
    },
    talk: {
      hello: 'Hiro. Ik teken strips. Vandaag heb ik niemand gesproken, dus als ik raar praat, dat is het.',
      helloR: [['strip', 'Waar gaat je strip over?'], ['teken', 'Teken je mij straks ook?'], ['rustig', 'Praten hoeft niet, hoor.']],
      strip: 'Over een kat die een nachtwinkel heeft. Hij verkoopt dromen. En batterijen.',
      teken: 'Dat heb ik al gedaan. In de wachtkamer. Sorry.',
      rustig: 'O. Dank je. Dat zegt nooit iemand.',
      sits: ['Ik zat aan plaatje vier te denken.', 'Tik, tik, tik. Zo zou ik je schaar tekenen.'],
      toWish: 'Lang is handig, dan kan ik me verstoppen. Maar mijn uitgever wil een foto. Wat zou jij doen?',
      wish: {
        midden: 'Een scheiding in het midden, en dan valt het naar twee kanten. Zoals bij de held in deel drie.',
        voren: 'Kort. Een beetje warrig, naar voren. Dan zie je mijn gezicht. Eh, ja. Doe maar.',
        onder: 'De zijkant opgeschoren en bovenop lang, er half overheen. Een geheim. Alleen als het waait, zie je het.',
        punten: 'Alleen de punten. Twee centimeter. Ik moet er even naartoe groeien, naar meer.',
        blauw: 'Zwart, maar met blauw erin als het licht erop valt. Zo kleur ik het altijd in.',
        verras: 'Ik weet het zelf nooit. Bedenk jij het vervolg maar.',
      },
      ready: [['go', 'Komt goed. Leun maar achterover.'], ['other', 'Toch liever iets anders']],
      readyGo: 'Oké. Volgende plaatje.',
    },
    say: {
      back: ['Je bent terug. Ik heb ondertussen je planten getekend.'],
      capeOn: ['Een cape. Nu ben ik officieel een held.'], capeNone: ['Straks zit mijn trui vol. Heb je een cape? Ik wilde altijd al een cape.'], capeOff: ['Weer gewoon Hiro.'],
      cold: ['Iek. Bibberlijntjes.'], hot: ['Te heet. Er komen stoomwolkjes uit mijn oren.'], tempOk: ['Precies goed. Zacht potlood.'],
      water: ['Sjjjj. Zo schrijf ik regen.'], lather: ['Ik lig in een wolk. Dit moet ik onthouden.', 'Als ik niks zeg, is het goed. Dan is het heel goed.'], rinse: ['Alles spoelt weg. Ook mijn deadline.'], cond: ['Zacht. Net gummen.'], towel: ['Mmpf. Donker plaatje.'],
      dryFoam: ['Moet daar geen water bij?'],
      tangle: ['Au. Dat was een au met een uitroepteken.', 'Daar zat een knoop. En een potlood, misschien.'], tangleOk: ['Hé. Dat voelde ik niet.'], tanglesGone: ['Een rechte lijn. Van boven tot onder.'],
      comb: ['Het lijkt langer als je kamt.'], part: ['Een lijn in het midden. Netjes langs de liniaal.'], clip: ['Een klem. Nu lijk ik op mijn zusje.'],
      cutFirst: ['Knip. Dat is het geluid. Knip.'], cutFirstBig: ['Oei. KNIP. In hoofdletters.'], cutMuch: ['Er ligt een heel hoofdstuk op de grond.'], cutSmall: ['Kleine stukjes. Zo teken ik ook.'], cutLarge: ['Dat was een grote stap voor een klein plaatje.'], cutLargeOk: ['Ja. Doorgaan. Nu durf ik.'],
      tooMuch: ['Laat je een beetje over? Om me achter te verstoppen?'],
      layers: ['Het beweegt! Kijk dan.'], fringe: ['Een pony. Zo tekende ik mezelf vroeger.'], fringeSide: ['Schuin over één oog. Heel mysterieus.'], fringeShort: ['Nu zie je mijn wenkbrauwen. O nee.'], thin: ['Dunnere lijntjes. Mooi.'], point: ['Arceren. Dat doe je. Je arceert.'], clippers: ['Bzzzz. Drie z\'en minstens.'], clippersBig: ['O. O! Dat is veel. Dat is goed. Is het goed?'],
      uneven: ['Links is een halve centimeter langer. Ik zie zulke dingen. Sorry.'],
      mixNatural: ['Dat ken ik. Oost-Indische inkt.'], mixBold: ['Dat is de kleur van een explosie.'], mixBleach: ['Dat ruikt als mijn stiften, maar dan boos.'], paint: ['Koud. En jij schildert netjes binnen de lijntjes.'], foil: ['Ik zie eruit als een robot. Mag ik een foto?'], bal: ['Je penseelvoering is echt goed.'],
      waitStart: ['Hoe lang? Dan maak ik een schets.'], waitLong: ['Ik ben al bij pagina drie.'], colourOk: ['Als het licht erop valt. Precies zo.'], colourPatchy: ['Hier is de inkt niet gedekt.'], colourOdd: ['Dat potlood had ik niet in mijn doos.'], colourSurprise: ['Wauw. Ik ben ineens een ander personage.'],
      outline: ['Een gouden lijn. Jij hebt ook kaderlijnen.'], outlineDone: ['Rond. Net een tekstballon.'], crisp: ['Zo strak als met een kroontjespen.'],
      dryer: ['Woesj. Ik word een bladzijde die omslaat.'], tooHot: ['Au, mijn oor. Rode ster erbij.'], volume: ['Dat is hoog. Ik pas niet meer in het plaatje.'], curl: ['Een krul? Grappig. Even uitproberen.'], wetIron: ['Tsss. Dat hoort niet, toch?'], straight: ['Zo recht als een kaderlijn.'], tease: ['Nu lijk ik op de schurk.'], spray: ['Pssst. Met drie s\'en.'], wax: ['Plakt het? O, het blijft staan. Handig.', 'Warrig, maar expres. Dat is het moeilijkst.'], oil: ['Het glimt als een kaft.'],
      neck: ['Hihi. Sorry. Hihi.'], mirror: ['Mijn achterkant. Die teken ik altijd verkeerd.'], spin: ['Woei. Bewegingsstrepen.'], sweep: ['Laat maar liggen, het is net een inktvlek. O, je veegt al.'], nothing: ['Is er iets veranderd? Ik kijk nog een keer. Nee?'],
      undo: ['Gummen. Fijn dat dat kan.'], poke: ['Ja? O. Hoi.'],
    },
    visits: [
      { hello: 'Mijn strip staat in de krant. Klein. Onder het weer.', helloR: [['knap', 'In de krant! Wat knap.'], ['weer', 'En wat zei het weer?']], knap: 'Mijn vader heeft er zestien gekocht.', weer: 'Regen. Dat paste er precies bij.', toWish: 'Er komt een interview. Mijn haar hangt voor mijn mond, zei mijn uitgever.' },
      { hello: 'Ik heb iemand durven groeten. In de lift. Uit mezelf.', helloR: [['goed', 'Goed gedaan!'], ['wie', 'Wie was het?']], goed: 'Ik zei goedenavond. Het was ochtend. Maar toch.', wie: 'De buurvrouw van vier hoog. Ze heeft een kat. Die zit nu in de strip.', toWish: 'Ik denk dat ik een ander kapsel aankan. Echt een ander.' },
      { hello: 'Het boek is af. Tweehonderdtwaalf pagina\'s. Ik weet niet meer hoe slapen gaat.', helloR: [['trots', 'Wat ben ik trots op je.'], ['slaap', 'Doe hier dan je ogen dicht.']], trots: 'O. Eh. Nu moet ik even naar buiten kijken.', slaap: 'Mag dat? Dan ben jij pagina tweehonderddertien.', toWish: 'Een nieuw begin, zeg maar. Maar niet te. Een beetje te.' },
    ],
    small: [
      { q: 'Als jij een stripfiguur was, wat was dan je geluid?', r: [['Knip knap.', 'Ja. Dat past. In heel dunne letters.'], ['Eh, tadaa?', 'Dat is mooi. Met een sterretje erachter.']] },
      { q: 'Ik teken altijd eerst de handen. Die zijn het moeilijkst.', r: [['En de mijne?', 'Die heb ik nu drie keer. Ze blijven nooit stil.'], ['Waarom eerst?', 'Dan is het ergste voorbij. Dat doe ik ook met spruitjes.']] },
      { q: 'Praat jij de hele dag met mensen? Elke dag?', r: [['Ja, heerlijk.', 'Wauw. Dat is mijn superheld.'], ['Soms ben ik ook moe.', 'O. Dan zeg ik even niks. Zie je? Kan ik goed.']] },
      { q: 'Mijn kat zit altijd op het vel dat ik nodig heb.', r: [['Hoe heet ze?', 'Vlek. Ze heette eerst Sneeuw. Toen viel de inkt om.'], ['Slimme kat.', 'Ze heeft ook al drie pagina\'s ondertekend. Met haar poot.']] },
      { q: 'Vind je het erg als ik naar je kijk? Ik oefen gezichten.', r: [['Kijk maar.', 'Je hebt een concentratierimpel. Die is goed.'], ['Alleen van links!', 'Hahaha. Oké. Links dan.']] },
      { q: 'Wat vind jij het mooiste moment? Van je werk?', r: [['Als ze in de spiegel kijken.', 'Ja. Dat is de laatste bladzijde. Die wil iedereen.'], ['De eerste knip.', 'Snap ik. Leeg vel. Alles kan nog.']] },
    ],
    final: {
      open: { delighted: 'O. Wauw. Dat ben ik. Dat ben ik?', happy: 'Mooi. Ik zie mijn ogen weer.', neutral: 'Even kijken. Ik moet mezelf opnieuw leren tekenen.', nervous: 'Eh. Is er ook een gum?' },
      lenGood: 'Precies de lengte die ik getekend had.', lenShort: 'Zo kort! Mijn nek heeft het koud. Leuk koud.', lenLess: 'Er had nog een stukje af gemogen, geloof ik.', lenMore: 'Dat is meer dan ik dacht. Nieuw hoofdstuk dan maar.', lenFreeShort: 'Kort! Ik kan me nergens meer verstoppen. Dat is, eh, goed.', lenFreeLong: 'Nog steeds lang. Fijn. Dank je.',
      stijlJa: 'Dat is hem. De held uit deel drie.', stijlBijna: 'Bijna het plaatje. Er mist nog een lijntje.', stijlNee: 'Dit is een ander personage dan ik bedoelde.', zijNiet: 'De zijkant is nog hetzelfde.', zijLang: 'Aan de zijkant hangt nog wat over mijn oor.',
      fadeJa: 'Dat verloop! Dat krijg ik met potlood niet zo mooi.', fadeStreep: 'Ik zie nog een lijntje aan de zijkant.', fadeNee: 'Onderaan had het lichter gemogen.', topKort: 'Bovenop is er wel veel weg.', topLang: 'Bovenop mocht het nog iets korter.', topGoed: 'Bovenop is precies goed.',
      even: 'En zo recht, helemaal rondom. Langs de liniaal.', side: 'Eén kant is iets langer. Ik zie zulke dingen. Sorry.', layersNo: 'De laagjes zie ik nog niet.', round: 'Rondom mooi. Aan alle kanten.', almost: 'Bijna recht. Ik zie één haar. Sorry.', uneven: 'De lijn loopt een beetje schuin. Kan een stijl zijn.', missed: 'Daar achter ben je nog niet geweest.', noShape: 'De vorm is nog zoals hij was.',
      soft: 'Zacht. Dat kan ik niet tekenen, zacht.', layersYes: 'Het beweegt als ik nee schud. En als ik ja knik.', fringeYes: 'En van voren zie je mijn ogen. Spannend.', fringeNo: 'De voorkant hangt er nog voor.',
      colourYes: '{Shade}. Als inkt in het licht. Wauw.', colourOther: '{Shade}. Dat had ik niet bedacht. Goede wending.', colourPatchy: 'De kleur is hier niet helemaal ingekleurd.', colourNo: 'De kleur komt in deel twee.', colourPart: 'Dat {shade} ertussen. Net een highlight.', colourFree: '{shade}! Dit wordt de kaft.',
      curl: 'Er zit een golf in. Nieuw. Leuk nieuw.', volume: 'Het staat omhoog. Actiescène.', smooth: 'Glad als fotopapier.', wet: 'Het drupt nog. Drup. Drup.', cape: 'Mag ik de cape houden? Grapje. Of nou ja.',
      gentle: 'Ik heb niks gevoeld. Je bent heel zacht.', rough: 'Dat trok wel. Ik heb een klein sterretje gezien.', knots: 'Achterop zit nog een knoop.', nothing: 'Er is niks af, geloof ik. Maar ik zat lekker.',
      end: { delighted: 'Ik zet je achterin het boek. Bij de bedankjes. Bovenaan.', happy: 'Dank je. Echt. Ik ga naar huis en teken het na.', neutral: 'Dank je wel. Ik laat het aan Vlek zien.', nervous: 'Kunnen we nog één versie maken? Morgen is de foto.' },
    },
    tasks: {
      gesprek: 'Praat met Hiro en kies samen wat het wordt.', omtrek: 'Sleep langs de gouden lijn en knip zijn haar in vorm.', omrond: 'Draai om hem heen en maak de rest net zo lang.', bovenkort: 'Til het haar bovenop op en knip het pluk voor pluk korter.', strak: 'Trek de rand strak met de tondeuse, langs zijn oren en nek.', fohn: 'Föhn zijn haar droog en steil.', afwerk: 'Wrijf een beetje olie door zijn haar, dan glanst het als inkt.',
    },
  } },
};
