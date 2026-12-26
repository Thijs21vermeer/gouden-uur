// Mei-Lin Chen: a black bob down to her chin, as straight as her drawings. Every millimetre shows, and she sees it too.
// The fields are explained in fenna.js.
import { S } from '../game/steps.js';
import { lineTasks, lineJudge } from './common.js';

const kinds = { fringe: ['pony'] };

export default {
  id: 'meilin', name: 'Mei-Lin', full: 'Mei-Lin Chen', age: 31, job: 'architect', time: '15.00', trait: 'precies', treatments: ['wimpers', 'nagels'],
  files: { client: 'assets/clients/meilin/client.glb', scalp: 'assets/clients/meilin/scalp.glb', colliders: 'assets/clients/meilin/colliders.json', fields: 'assets/clients/meilin/body-fields.bin' },
  look: { skin: '#ecc9a4', hair: '#141010', shape: 'straight', top: '#3d4552' }, cape: null,
  hair: { type: 'straight', length: .205, thickness: .75, colour: [.012, .0095, .0085] }, knots: 3,
  tools: {}, extra: [], hide: [],
  steps: [S.welkom, S.cape, S.wassen, S.ontwarren, S.verdelen, { ...S.knippen, tasks: lineTasks(kinds) }, { ...S.kleuren, wish: ['kleur', 'verras'] }, S.drogen, S.stylen, S.afronden],
  wishes: { recht: { off: 1.5, strict: true }, pony: { off: 1.5 }, kort: { off: 4, strict: true, bold: true, mood: 'surprised' }, kleur: { off: 1, colour: 'cool' }, verras: { off: 2, bold: true, free: true, mood: 'surprised' } },
  moods: {},

  visits: [{ hair: { length: .21 }, knots: 2, lean: 'recht' }, { hair: { length: .205 }, knots: 3, lean: 'pony' }, { hair: { length: .22 }, knots: 3, lean: 'kort' }],
  judge: lineJudge(kinds),

  text: { nl: {
    line: 'Strakke zwarte lijn, kijkt overal naar',
    // what she asks of the work (src/salon/eisen.js): a few of these each visit
    eisen: {
      intro: 'Ik heb het uitgetekend. Drie punten, op schaal.', vrij: 'Vandaag geen tekening. Bouw maar wat jij wilt.',
      harten: ['Het gebouw is anders dan de tekening. Maar het staat.', 'Een deel klopt met de tekening. Daar kan ik mee leven.', 'Bijna op de millimeter. Heel netjes.', 'Alles klopt met de tekening. Dat maak ik nooit mee.'],
      huid: [['alle', 'Een glad oppervlak, zonder plekjes'], ['soort:meeeter', 'Mijn neus zonder stipjes'], ['maskerheel', 'Het masker eraf als één vel'], ['maskerkleur:munt', 'Het groene masker, dat past bij de tegels']],
      wenkbrauwen: [['boog', 'De boog iets hoger'], ['gelijk', 'Symmetrisch, links en rechts'], ['strak', 'De bovenkant als een liniaal'], ['kleur:zwart', 'Zwart, net als mijn haar']],
      wimpers: [['stijl:open', 'Meer raam: een open oog'], ['lengte:10', 'Tien millimeter, ik heb het gemeten'], ['soort:enkel', 'Eén voor één, dan blijft het licht'], ['kleur:zwart', 'Zwart, niets anders'], ['stijl:kat', 'Een scherpe punt aan de buitenkant']],
      nagels: [['vorm:vierkant', 'Vierkant, met rechte hoeken'], ['kleur:nude', 'De kleur van zandsteen'], ['kleur:salie', 'Saliegroen, van mijn nieuwe voordeur'], ['geenkunst', 'Geen versiering, alleen de vorm'], ['glans', 'Afgelakt, met glans']],
      haar: [['steil', 'Zo steil als het kan'], ['geenlak', 'Geen lak, dat plakt aan mijn kraag'], ['gewassen', 'Eerst wassen, dan pas meten'], ['kleurvrij', 'De kleur blijft zoals hij is']],
      makeup: [['vleugel', 'Een vleugel, met een strakke lijn'], ['gelijk', 'Symmetrisch. Ik zie een halve millimeter'], ['lipkleur:nude', 'Lippen in de kleur van klei'], ['contour', 'Licht en schaduw, zoals op een gevel'], ['geenglitter', 'Geen glitter, alleen lijnen']],
    },
    intake: {
      makeup: 'Mijn gebouw gaat open. Het gebouw is klaar, nu ik nog.',
      hello: ['Dag, Mei-Lin. Ik ben vier minuten te vroeg, dat doe ik altijd.', 'Goedemiddag. Mei-Lin. Wie heeft deze ramen getekend? Prachtig.'],
      huid: 'Mijn huid is rustig. Ik wil hem graag zo houden.',
      wenkbrauwen: 'Mijn wenkbrauwen lopen aan het eind naar beneden. Dat klopt niet met de rest.',
      wimpers: 'Mijn wimpers wijzen recht naar voren, als een afdakje. Ik wil ze omhoog.',
      nagels: 'Ik wijs de hele dag dingen aan op tekeningen. Iedereen kijkt naar mijn nagels.',
      haar: 'Er zit een lijn in mijn haar. Of liever, die zat er.',
    },
    wishes: {
      recht: { name: 'Weer strak', sub: 'Anderhalve centimeter, kaarsrecht' },
      pony: { name: 'Een rechte pony', sub: 'Tot net boven haar ogen' },
      kort: { name: 'Boven haar kaak', sub: 'Vier centimeter korter' },
      kleur: { name: 'Blauwzwart', sub: 'Een koele glans in het licht' },
      verras: { name: 'Verras me', sub: 'Jij mag alles bepalen' },
    },
    talk: {
      hello: 'Mei-Lin. Ik ontwerp huizen. Kleine, vooral, met veel licht.',
      helloR: [['huis', 'Hoe woon je zelf?'], ['lijn', 'Wat een mooie lijn, dit haar.'], ['welkom', 'Fijn dat je er bent.']],
      huis: 'Op achtendertig vierkante meter. Alles past, zolang niemand iets meebrengt.',
      lijn: 'Dank je. Hij is van mijn moeder. Zij knipte met een liniaal.',
      welkom: 'Ik ook. Ik kijk al de hele week uit naar deze stoel.',
      sits: ['Ik heb intussen het plafond nagemeten. Mooie hoogte.', 'Gaan we door? Ik zit goed.'],
      toWish: 'Eén ding moet kloppen: de lijn. Verder sta ik open voor alles.',
      wish: {
        recht: 'Anderhalve centimeter eraf, en dan zo recht als een vloer.',
        pony: 'Een pony, recht. Ik heb er een tekening van gemaakt, maar je mag hem zelf bedenken.',
        kort: 'Boven mijn kaak. Dan zie je de hoek pas goed.',
        kleur: 'Zwart met blauw erin. Alleen zichtbaar als je goed kijkt.',
        verras: 'Ik teken de hele week voor anderen. Nu mag jij.',
      },
      ready: [['go', 'Dan beginnen we bij het fundament.'], ['other', 'Toch liever iets anders']],
      readyGo: 'Ha. Jij spreekt mijn taal.',
    },
    say: {
      back: ['Je bent terug. Ik heb niets verplaatst.'],
      capeOn: ['Een tent met één bewoner. Efficiënt.'], capeNone: ['Deze bloes is van zijde. Mag er iets overheen?'], capeOff: ['Dank je. Nu heb ik weer een silhouet.'],
      cold: ['O! Dat is het koude leidingnet.'], hot: ['Te warm. Een kwartslag terug, graag.'], tempOk: ['Precies tussen warm en heel warm. Knap.'],
      water: ['Het klinkt als regen op een zinken dak.'], lather: ['Dit staat op geen enkele tekening, en toch klopt het.', 'Mijn schouders zakken. Merk je dat?'], rinse: ['Alles weer helder.'], cond: ['Dat glijdt als een goede schuifdeur.'], towel: ['Netjes gedept. Zo hoort het.'],
      dryFoam: ['Volgens mij komt water vóór schuim.'],
      tangle: ['Au. Een constructiefout.', 'Die zat er pas sinds vanochtend.'], tangleOk: ['Opgelost zonder schade. Mooi werk.'], tanglesGone: ['Geen enkele knoop meer. Daar word ik blij van.'],
      comb: ['Elke haar naast de andere. Heerlijk.'], part: ['Is dat het midden? Ja. Dat is het midden.'], clip: ['Tijdelijke steigers. Begrijpelijk.'],
      cutFirst: ['Daar gaat de eerste millimeter.'], cutFirstBig: ['Zo. Meteen een hele verdieping.'], cutMuch: ['Er ligt bijna een vloerkleed.'], cutSmall: ['Dat was precies op de lijn.', 'Ik hoor aan het geluid dat het recht is.'], cutLarge: ['Dat was meer dan op de tekening stond.'], cutLargeOk: ['Ja. Weghalen is ook ontwerpen.'],
      tooMuch: ['Mag ik even? We zitten onder de afgesproken hoogte.'],
      layers: ['Trapsgewijs. Interessant.'], fringe: ['Een raam met een luifel. Dat ben ik nu.'], fringeSide: ['Schuin. Dat had ik zelf nooit durven tekenen.'], fringeShort: ['Dat is een heel hoge luifel.'], thin: ['Minder massa, zelfde vorm. Slim.'], point: ['Zachte randen. Ik went er wel aan.'], clippers: ['Dat klinkt als de buren die verbouwen.'], clippersBig: ['We gaan dus voor sloop. Goed.'],
      uneven: ['Links ligt een halve centimeter lager. Ik zie het in het raam.'],
      mixNatural: ['Ingetogen. Dat past bij me.'], mixBold: ['Zo. Daar bouw je een museum omheen.'], mixBleach: ['Van zwart naar licht is een lange trap.'], paint: ['Koud, maar gelijkmatig. Ga door.'], foil: ['Aluminium gevelplaten. Ik herken ze.'], bal: ['Uit de losse hand. Daar heb ik bewondering voor.'],
      waitStart: ['Drogen en uitharden. Dat ken ik van beton.'], waitLong: ['Beton duurt achtentwintig dagen. Dit valt mee.'], colourOk: ['Kijk, daar zit blauw in. Alleen voor wie oplet.'], colourPatchy: ['Hier is een andere tint dan daar. Of komt dat door het licht?'], colourOdd: ['Dat is niet de kleur van het monster. Maar ik kijk er graag naar.'], colourSurprise: ['Ik had het nooit goedgekeurd. En nu wil ik niets anders.'],
      dryer: ['Goede ventilatie hier.'], tooHot: ['Mijn oor is niet hittebestendig.'], volume: ['Er komt een verdieping bij.'], curl: ['Een wenteltrap. Grappig.'], wetIron: ['Er komt stoom af. Is dat de bedoeling?'], straight: ['Ja. Zo recht heb ik het graag.'], tease: ['Hoogbouw!'], spray: ['Een laagje vernis.'], oil: ['Zijdeglans. Mooi afgewerkt.'],
      neck: ['Hihi. Neem me niet kwalijk. Dat kietelt.'], mirror: ['De achtergevel. Die vergeet iedereen altijd.'], spin: ['Een rondleiding!'], sweep: ['Opgeruimd. Zo laat je een bouwplaats achter.'], nothing: ['Ik zie geen verschil. En ik zie alles.'],
      undo: ['Een nieuwe versie van de tekening. Heel verstandig.'], poke: ['Kijk maar. Van deze kant ben ik het rechtst.'],
    },
    visits: [
      { hello: 'Het kleine huis aan het water is af. Er past een bed in, en een piano.', helloR: [['piano', 'Een piano?'], ['mooi', 'Wat zal dat mooi zijn.']], piano: 'De eigenares kon niet zonder. Dus slaapt ze eronder.', mooi: '’s Ochtends danst het water op het plafond. Dat had ik zo getekend.', toWish: 'Mijn eigen lijn is intussen verzakt. Kun jij hem herstellen?' },
      { hello: 'Ik heb een prijs gewonnen. Een heel lelijk beeldje, trouwens.', helloR: [['trots', 'Gefeliciteerd!'], ['lelijk', 'Hoe lelijk?']], trots: 'Dank je. Het staat nu op de wc, met de voorkant naar de muur.', lelijk: 'Een gouden driehoek op een poot. Mijn neefje dacht dat het een lamp was.', toWish: 'Ik wil iets nieuws aan de voorkant. Een pony, misschien?' },
      { hello: 'Vannacht heb ik gedroomd dat al mijn huizen rond waren.', helloR: [['rond', 'Was dat erg?'], ['slaap', 'Heb je wel uitgerust?']], rond: 'Nee, eigenlijk. Er rolde alleen steeds een kopje van tafel.', slaap: 'Ja. Ik werd wakker met zin om iets te veranderen.', toWish: 'Korter. Korter dan ooit. Zeg maar niets tegen mijn moeder.' },
    ],
    small: [
      { q: 'Mag ik iets vragen? Waarom staat die spiegel precies daar?', r: [['Voor het licht.', 'Dat dacht ik al. Twee uur eerder en hij verblindt je.'], ['Zo stond hij er.', 'De beste oplossingen ontstaan per ongeluk.']] },
      { q: 'Ik heb zeventien zwarte truien. Ze zijn allemaal verschillend.', r: [['Echt waar?', 'Zeker. Eén heeft een andere boord. Die is voor feestjes.'], ['Handig.', 'Ik win elke ochtend vier minuten. Daar maak ik thee van.']] },
      { q: 'Mijn oma vouwde papier. Kraanvogels, honderden.', r: [['Kun jij het ook?', 'Ja. Van bonnetjes, meestal. Kijk maar in mijn jaszak.'], ['Wat lief.', 'Er hangt er nog een boven mijn bureau. Hij kijkt mee.']] },
      { q: 'Welke kamer in jouw huis is de fijnste?', r: [['De keuken.', 'Altijd. Mensen wonen waar het naar soep ruikt.'], ['Bij het raam.', 'Dan heb je een goed raam. Hou het in ere.']] },
      { q: 'Ik kan niet tegen scheve schilderijen. Bij vreemden zet ik ze recht.', r: [['Zeggen ze er iets van?', 'Eén keer. Het was een museum.'], ['Dat snap ik.', 'Dan mag jij wel eens mee naar mijn tante.']] },
      { q: 'Zie je hoe dat licht nu over de vloer loopt?', r: [['Elke dag om deze tijd.', 'Dan heeft de architect goed opgelet.'], ['Net een pad.', 'Ja. En jij staat er precies in.']] },
    ],
    final: {
      open: { delighted: 'O. Dit is een ontwerp. Dit is echt een ontwerp.', happy: 'Mooi. Alles staat waar het hoort.', neutral: 'Hm. Ik loop er even omheen, als dat kan.', nervous: 'O. Dit moet ik even op me laten inwerken.' },
      lenGood: 'De lengte klopt met de afspraak. Dat waardeer ik zeer.', lenLess: 'Er had van mij nog een randje af gekund.', lenMore: 'Het is korter dan getekend. Gelukkig is haar geen baksteen.', lenShoulder: 'Tot op mijn schouders. Een nieuwe verhouding.', lenFreeShort: 'Wat een hoek! Ik zie mijn eigen kaak voor het eerst.', lenFreeLong: 'Je hebt de lengte gerespecteerd. Fijn.',
      even: 'De onderkant is waterpas. Ik heb het nagekeken.', missed: 'Daar hangt nog een stukje dat niet meedoet.', uneven: 'De lijn loopt hier een beetje weg.', side: 'Links en rechts verschillen. Een paar millimeter, maar toch.',
      layersYes: 'Die laagjes geven het lucht, zonder rommel.', layersNo: 'De laagjes komen in fase twee.', fringeYes: 'De pony is precies een raamkozijn. Prachtig.', fringeNo: 'De pony laten we nog even op papier.',
      colourYes: '{Shade}. Van dichtbij zie je pas hoe diep het is.', colourOther: 'Het werd {shade}. Niet volgens plan, wel met karakter.', colourPatchy: 'De kleur is niet overal even dik aangebracht, zie ik.', colourNo: 'De kleur schuift door naar een volgende oplevering.', colourPart: 'Die banen {shade} zijn precies genoeg.', colourFree: '{shade}! Mijn collega’s zullen hun potloden laten vallen.',
      curl: 'Krullen in een rechte vorm. Dat kan dus.', volume: 'Het staat hoger dan het lag. Slim opgelost.', smooth: 'Zo glad dat het licht erop staat.', wet: 'Het is nog niet helemaal droog. Daar trekt het krom van.', cape: 'Zullen we de tent afbreken?',
      gentle: 'En je hebt nergens aan getrokken.', rough: 'Het kammen mocht wat minder krachtig.', knots: 'Achterin zit nog een knoop in het ontwerp.', nothing: 'Er is niets gebouwd. Maar het was een fijne plek om te zitten.',
      end: { delighted: 'Ik loop straks langs elk raam in de straat. Dank je.', happy: 'Dank je wel. Dit is met aandacht gedaan.', neutral: 'Dank je. Ik bekijk het morgen in ochtendlicht.', nervous: 'Kunnen we hier nog één keer naar kijken, samen?' },
    },
  } },
};
