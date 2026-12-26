// Omar Benali: night nurse on the children's ward, always just off a night shift. Thick black curls that grew over his ears, a short beard, broad. The first man with curls:
// the top keeps its own curl, the clipper does the sides (stijl 'natuur'), and his old wishes are cut round like Zola's. The fields are explained in fenna.js.
import { S, task, p } from '../game/steps.js';
import { roundJudge, barberJudge } from './common.js';
import { barber } from '../game/barber.js';

// stijl: a barber's cut (game/barber.js). top, side, nape: centimetres that stay. fade: where the bare skin ends
const cuts = {
  fade: { stijl: 'natuur', side: 1, nape: 1, fade: 'midden', off: 1 }, laag: { stijl: 'natuur', side: 1.5, nape: 1.5, fade: 'laag', off: 1 }, buzz: { stijl: 'buzz', top: 1.2, side: 1, nape: 1, fade: 'laag', bold: true, off: 8 },
};
const OLD = ['rond', 'kort', 'gloed', 'verras'], NAT = ['fade', 'laag'], washed = s => Math.max(p('nat')(s), s.wet > .8 ? 1 : 0);

/** The way of working with short curls on a man: wash, food for the curl, dry with the diffuser, then clipper and shape. */
export const stappen = (cuts, OLD, NAT, kleur = OLD.slice(-2)) => [S.welkom, S.cape, { ...S.kleuren, wish: kleur },
  { ...S.wassen, tools: ['douche', 'shampoo', 'handen'], keys: ['temp', 'nat', 'shampoo', 'masseren', 'spoel'], tasks: [S.wassen.tasks[0], task('nat', 'douche', washed), task('shampoo', 'shampoo'), task('masseren', 'handen'), task('uitspoelen', 'douche', p('spoel'))] },
  { id: 'voeden', cam: 'whole', chat: true, mood: ['relaxed', .5], tools: ['creme', 'olie', 'plantenspuit', 'grovekam'], keys: ['creme'], tasks: [task('vocht', 'creme', p('creme'))] },
  { id: 'drogen', cam: 'whole', chat: true, tools: ['diffuser', 'fohn'], keys: ['fohn'], tasks: [task('diffuus', 'diffuser', s => (s.wet < .08 ? 1 : p('fohn')(s)))] },
  ...barber(cuts).filter(x => x.id === 'opscheren'),
  { ...S.knippen, wish: Object.keys(cuts), cut: false, cam: 'voor', tools: ['tondeuse', 'vorm', 'afrokam', 'punten'], keys: ['strak'], tasks: [task('strak', 'tondeuse', p('strak'), { set: { manier: 'omtrek' } })] },
  { ...S.knippen, wish: OLD, cam: 'voor', tools: ['vorm', 'tondeuse', 'afrokam', 'punten'], keys: ['omtrek', 'omrond', 'strak'], tasks: [task('omtrek', 'vorm'), task('omrond', 'vorm'), task('strak', 'tondeuse', p('strak'), { set: { manier: 'omtrek' } })] },
  { id: 'stylen', cam: 'voor', chat: true, tools: ['olie', 'afrokam', 'wax', 'vingers', 'kwast'], keys: ['afwerk'], tasks: [task('afwerk', 'olie')] }, S.afronden];

export default {
  id: 'omar', name: 'Omar', full: 'Omar Benali', age: 28, job: 'verpleger', time: '17.15', trait: 'hartelijk', treatments: ['wenkbrauwen', 'haar', 'makeup'], hij: true,
  files: { client: 'assets/clients/omar/client.glb', scalp: 'assets/clients/omar/scalp.glb', colliders: 'assets/clients/omar/colliders.json', fields: 'assets/clients/omar/body-fields.bin' },
  aard: { op: 1, scheef: 2.5, lach: .9 },   // his head a little to one side, he listens (look/living.js)
  look: { skin: '#b98a6a', hair: '#15100d', shape: 'round', top: '#33503f' }, cape: null,
  beard: { wang: 6.5, kin: 9, snor: 7, bakkebaard: 5, dik: .115, dicht: 92, krul: .60, sta: .90, nek: 'strak', kleur: [.0135, .0112, .0100], licht: [.062, .037, .023], lichtdeel: .08, schaduw: [.34, .31, .30], grond: [.0066, .0052, .0046, .94], glad: 1, kaal: [.41, .200, .115] },   // look/baard.js: lengths in mm
  hair: { type: 'curly', length: .115, man: { top: .11, side: .055, nape: .06 }, thickness: 1, colour: [.0125, .0098, .0085] }, knots: 2, curls: true,
  shape: { c: [0, 1.262, -.012], r: [.110, .130, .122], short: { floor: .03, side: .6, nape: .4 } },
  tools: { vorm: { vormaf: { def: 1.5, max: 7 } }, tondeuse: { manier: { def: 'opzet' } }, afrokam: { slag: { def: 'punten' } } },
  extra: ['grovekam', 'creme', 'diffuser', 'vorm', 'afrokam'], hide: ['krultang', 'stijltang', 'toupeer', 'rondeborstel'],
  wishes: { ...cuts, rond: { off: 1.5, strict: true }, kort: { off: 4, stay: 4, bold: true, vormaf: 4 }, gloed: { off: .5, colour: 'warm' }, verras: { off: 1.5, bold: true, free: true, mood: 'surprised' } },
  moods: {},
  steps: stappen(cuts, OLD, NAT),

  visits: [{ hair: { length: .12, man: { top: .115, side: .05, nape: .055 } }, knots: 2, lean: 'laag' }, { hair: { length: .13, man: { top: .125, side: .065, nape: .075 } }, knots: 3, lean: 'buzz' }, { hair: { length: .115, man: { top: .11, side: .045, nape: .05 } }, knots: 2, lean: 'fade' }],
  judge: barberJudge(roundJudge),

  text: { nl: {
    line: 'Verpleegt kinderen, net uit de nachtdienst',
    // what he asks of the work (src/salon/eisen.js): a few of these each visit
    eisen: {
      intro: 'Ik heb een recept geschreven. Voor de verandering voor mezelf.', vrij: 'Geen recept vandaag. Jij mag het zeggen.',
      harten: ['De behandeling sloeg nog niet helemaal aan. Volgende keer beter.', 'Een deel is genezen. Dat is een begin.', 'Bijna alles van mijn lijstje. Knap werk.', 'Alles van het recept! Jij krijgt een sticker.'],
      huid: [['soort:meeeter', 'Mijn neus, daar zit altijd een mondkapje op'], ['soort:haartje', 'Onder mijn baard groeien er een paar naar binnen'], ['maskerkleur:munt', 'Het groene masker, net een krokodil'], ['maskerheel', 'In één ruk eraf, net een pleister']],
      wenkbrauwen: [['los', 'Het midden mag open'], ['nietdunner', 'Wel vol laten, kinderen lezen eraan of het meevalt'], ['natuurlijk', 'Gewoon verzorgd'], ['geenkleur', 'Ze zijn zwart genoeg']],
      wimpers: [['geenmascara', 'Geen mascara, ik heb er al genoeg van mezelf'], ['alleenlift', 'Een beetje omhoog, dan zie ik er wakker uit'], ['kleur:zwart', 'Zwart, dat zijn ze toch al']],
      nagels: [['kort', 'Kort, ik voel de hele dag aan buikjes'], ['geenkunst', 'Zonder lak, dat moet van het ziekenhuis'], ['riem', 'De velletjes, dat komt van al dat wassen'], ['glans', 'Een beetje glans mag wel']],
      haar: [['gewassen', 'Goed wassen, ze ruiken naar ziekenhuis'], ['fade', 'Een nette overloop, geen streep'], ['kleurvrij', 'Zwart is goed'], ['pijnloos', 'Rustig met de kam. Zo zeg ik het ook altijd'], ['geenlak', 'Geen lak, er wordt aan getrokken']],
      makeup: [['kringen', 'Vier nachtdiensten. Poets die kringen weg'], ['dier', 'Een tijger! Dat heb ik kamer zeven beloofd'], ['naturel', 'Dat mijn moeder denkt dat ik slaap'], ['mat', 'Mat, voor de foto op de afdeling'], ['geenlip', 'Mijn lippen mogen zo blijven']],
    },
    intake: {
      makeup: 'Er hangt een foto van me op de afdeling. Daarop lijk ik zelf de patiënt.',
      hello: ['Hallo! Omar. Als ik in slaap val: gewoon doorgaan.', 'Dag. Ik kom net van mijn werk. Of ik ga erheen, dat weet ik niet meer.'],
      huid: 'Twaalf uur per nacht een mondkapje op. Mijn neus wil even praten.',
      wenkbrauwen: 'Volgens een meisje van vijf heb ik rupsen op mijn hoofd. Lieve rupsen, zei ze.',
      wimpers: 'Mijn collega\'s zijn jaloers op mijn wimpers. Wat kun je er nog aan doen?',
      nagels: 'Ik was mijn handen tachtig keer per dag. Dat zie je. Kun je ze troosten?',
      haar: 'Er zat gisteren een plastic dinosaurus in mijn haar. Die zat er al sinds de ochtend.',
    },
    wishes: {
      fade: { name: 'Fade met krullen', sub: 'Zij kaal overlopend, krullen blijven' },
      laag: { name: 'Lage fade', sub: 'Alleen rond oor en nek opgeschoren' },
      buzz: { name: 'Heel kort', sub: 'Ruim een centimeter, overal' },
      rond: { name: 'Bijwerken', sub: 'Anderhalve centimeter eraf, mooi rond' },
      kort: { name: 'Kort met krul', sub: 'Vier centimeter blijft staan' },
      gloed: { name: 'Warme gloed', sub: 'Kastanje door zijn zwart' },
      verras: { name: 'Verras me', sub: 'Jij mag alles bepalen' },
    },
    talk: {
      hello: 'Omar. Ik werk met kinderen, dus ik ben gewend dat niemand stilzit. Ik doe mijn best.',
      helloR: [['werk', 'Wat doe je precies?'], ['nacht', 'Heb je vannacht gewerkt?'], ['rust', 'Hier mag je even niks.']],
      werk: 'Ik ben verpleegkundige, bij de kinderen. Pleisters, prikjes en heel veel moppen.',
      nacht: 'Ja. Acht oorontstekingen en een knikker in een neus. Een blauwe.',
      rust: 'Niks. Dat woord ken ik uit een boek.',
      sits: ['Ik was even weg. Zei ik iets geks?', 'Ga door, ik ben wakker. Bijna.'],
      toWish: 'De krullen wil ik houden, daar mogen de kinderen aan voelen. Maar de zijkant loopt uit de hand. Wat raad je aan?',
      wish: {
        fade: 'De zijkant kort en overlopend, bovenop laten we ze los. Dat heet geloof ik een fade.',
        laag: 'Alleen rond mijn oren en in mijn nek opscheren. Dan zit de stethoscoop ook beter.',
        buzz: 'Alles kort. Dan win ik elke ochtend een kwartier slaap. Dat is veel, voor mij.',
        rond: 'Een beetje eraf en weer mooi rond. Nu lijk ik een paardenbloem.',
        kort: 'Kort, maar je moet nog zien dat het krult. Anders herkent niemand me.',
        gloed: 'Iets warms erdoor. Kastanje. Als de zon er straks op schijnt, dan zie je het.',
        verras: 'Ik beslis de hele nacht al over alles. Nu jij. Verras me.',
      },
      ready: [['go', 'Komt goed. Doe je ogen maar dicht.'], ['other', 'Toch liever iets anders']],
      readyGo: 'Dat is gevaarlijk, dan slaap ik. Prima. Doe maar.',
    },
    say: {
      back: ['Ik heb niet geslapen. Misschien heel even.'],
      capeOn: ['Een jas die van achteren dichtgaat. Net als bij ons.'], capeNone: ['Zonder cape heb ik straks haar in mijn stethoscoop.'], capeOff: ['Weer een gewoon mens.'],
      cold: ['Brr! Dat is de kou van een stethoscoop. Nu weet ik hoe dat voelt.'], hot: ['Ai, heet. Eerst even op de binnenkant van je pols voelen.'], tempOk: ['Perfect. Badwater voor een baby.'],
      water: ['Als je nu stopt met praten, ben ik weg.'], lather: ['Dit zouden ze op recept moeten geven.', 'Mmm. Drie keer per dag, graag.'], rinse: ['Het schuim zakt achter mijn oor. Kriebelt.'], cond: ['Daar houden ze van.'], towel: ['Knijpen, niet wrijven. Heel goed, zuster.'],
      dryFoam: ['Er moet eerst water bij, denk ik.'],
      tangle: ['Au. Is daar nog een dinosaurus?', 'Ho. Rustig aan, zeg ik dan altijd.'], tangleOk: ['Knap, dat voelde ik niet.'], tanglesGone: ['Helemaal los. Jij krijgt een sticker.'],
      comb: ['Mijn oma deed dat met een hele fles olie erbij.'], part: ['Die scheiding houdt het vijf seconden.'], clip: ['Handig. Zoiets moet ik hebben voor slangetjes.'],
      creme: ['Net zalf. Goed insmeren.', 'Dat trekt erin. Ruikt ook lekker.'], moist: ['Drinken, drinken, drinken. Zeg ik ook altijd.'], scrunch: ['Knijp maar. Ze springen vanzelf terug.'],
      diffuser: ['Dat ding ziet eruit als iets van de afdeling. Maar dan warm.'], blown: ['Pas op, dan pluizen ze alle kanten op.'], dried: ['Kijk, daar zijn ze weer. Allemaal wakker.'], brushDry: ['Droog borstelen? Dan word ik een schaap.'],
      pick: ['Een beetje lucht erin. Goed voor ze.'], twist: ['Dat doet mijn zusje ook altijd als ik niet oplet.'],
      outline: ['Netjes om me heen. Ik beweeg niet.', 'Rond als een ballon. Mooi.'], outlineDone: ['Dat voelt een stuk lichter.'], crisp: ['Dat geluid. Nu weet ik waarom kleine Sam ervan schrikt.'],
      curls: ['Voel maar, ze bijten niet.'], wetCut: ['Pas op, droog zijn ze de helft korter.'],
      cutFirst: ['Eerste knip. Niet gehuild, hè?'], cutFirstBig: ['Zo! Dat was een flinke operatie.'], cutMuch: ['Daar ligt een compleet lammetje op de grond.'], cutSmall: ['Precies. Met kleine hapjes.'], cutLarge: ['Oei. Was dat de bedoeling?'], cutLargeOk: ['Weg ermee. Ik voel me al beter.'],
      tooMuch: ['Laat er nog een paar zitten, voor de kinderen.'],
      layers: ['Nu vallen ze pas goed.'], fringe: ['Krullen op mijn voorhoofd. Dan lijk ik achttien.'], fringeSide: ['Schuin. Een beetje stoer.'], fringeShort: ['Die springt wel erg omhoog.'], thin: ['Daar zit genoeg. Neem maar.'], point: ['Tik, tik. Bijna een wiegelied.'], clippers: ['Zoem, zoem. Een grote hommel.'], clippersBig: ['Alles kort. Mijn moeder gaat iets zeggen.'],
      uneven: ['Links voelt voller dan rechts. Of ben ik scheef?'],
      mixNatural: ['Precies afwegen. Dat herken ik.'], mixBold: ['Dat is de kleur van hoestdrank.'], mixBleach: ['Dat is sterk spul. Lees je de bijsluiter?'], paint: ['Koud! Als gel voor een echo.'], foil: ['Nu heb ik ontvangst, geloof ik.'], bal: ['Alsof je een wond verzorgt. Zo voorzichtig.'],
      waitStart: ['Hoe lang? Dan doe ik een heel klein dutje.'], waitLong: ['Moet dat er niet eens uit? Ik vraag het als collega.'], colourOk: ['Hé, daar zit gloed in. Mooi!'], colourPatchy: ['Op deze plek heeft het niet gepakt.'], colourOdd: ['Dat heb ik nog in geen boek gezien.'], colourSurprise: ['Ha! Daar gaan ze op kamer zeven van gillen.'],
      dryer: ['Lekker warm. Nu val ik echt om.'], tooHot: ['Ai, mijn oor. Eerst koelen met water, tien minuten.'], volume: ['Hoger! Dan ben ik langer dan mijn broer.'], curl: ['Nog een krul erbij? Gezellig.'], wetIron: ['Dat sist. Daar krijg ik het warm van.'], straight: ['Steil? Dat ben ik niet. Wel grappig.'], tease: ['Dit haar heeft geen hulp nodig, hoor.'], spray: ['Kuch. Nu heb ik zelf een pufje nodig.'], wax: ['Voor de zijkant, zeker? Fijn.'], oil: ['Glans! Alsof ik acht uur heb geslapen.', 'Ruikt naar de keuken van mijn oma.'],
      neck: ['Haha! Daar kan ik niet tegen!'], mirror: ['Zo netjes ben ik van achteren nog nooit geweest.'], spin: ['Hui! Mag dat nog een keer?'], sweep: ['Ik kan ook vegen, hoor. Ik kan van alles.'], nothing: ['Is het al klaar? Of heb ik het gemist?'],
      undo: ['Kon dat bij ons ook maar.'], poke: ['Ja? Ik ben er. Ik ben wakker.'],
    },
    visits: [
      { hello: 'Ik ben geslaagd! Sinds gisteren mag ik echt alles op de kinderafdeling.', helloR: [['gefeliciteerd', 'Gefeliciteerd, Omar!'], ['feest', 'Hoe heb je het gevierd?']], gefeliciteerd: 'Dank je. Mijn moeder heeft het al aan de hele markt verteld.', feest: 'Met taart op de afdeling. Iemand heeft de kaarsjes met zuurstof willen uitblazen. Dat mag dus niet.', toWish: 'De grote krullen blijven. De rest groeit over mijn kraag.' },
      { hello: 'Kamer zeven heeft een liedje over me gemaakt.', helloR: [['zing', 'Zing het eens?'], ['lief', 'Wat lief van ze.']], zing: 'Zuster Omar, waar is je haar, het zit in de war. Ze zeggen zuster, ja. Dat laat ik zo.', lief: 'Ja. Ik deed alsof ik iets in mijn oog had.', toWish: 'Het wordt zomer en ik heb een muts van haar op. Durf jij het heel kort?' },
      { hello: 'Vannacht heb ik negen uur geslapen. Achter elkaar.', helloR: [['wauw', 'Negen uur!'], ['uitgerust', 'Dat zie ik aan je.']], wauw: 'Ik werd wakker en dacht dat ik iets vergeten was.', uitgerust: 'Echt? Dan ga ik dat vaker doen.', toWish: 'Nu mijn haar nog. Daar heeft niemand op gepast.' },
    ],
    small: [
      { q: 'Mag ik iets vragen? Heb jij weleens iets in je neus gestopt?', r: [['Een erwt. Ik was vier.', 'Zie je, iedereen. Dat stelt me gerust.'], ['Natuurlijk niet.', 'Dat zeggen ze allemaal. Tot we gaan kijken.']] },
      { q: 'Mijn moeder belt elke dag of ik gegeten heb.', r: [['En heb je gegeten?', 'Een cracker. Dat vertellen we haar niet.'], ['Lief toch?', 'Heel lief. Soms belt ze de afdeling.']] },
      { q: 'Ik heb altijd stickers in mijn zak. Wil je er een?', r: [['Ja, een dino graag!', 'Goede keus. Die kiezen de dapperen altijd.'], ['Heb je die nu ook bij je?', 'Altijd. Ik ga er zelfs mee naar de bakker.']] },
      { q: 'Weet je wat het moeilijkste is van mijn werk?', r: [['De nachten?', 'Nee. Een prikje geven aan iemand die je net heeft leren vertrouwen.'], ['Vertel eens.', 'Weggaan, als ze vragen of je nog even blijft.']] },
      { q: 'Jij hebt rustige handen. Dat zie ik meteen.', r: [['Oefenen, heel veel.', 'Bij mij ook. Eerst op een sinaasappel, toen op een collega.'], ['Jij ook, vast.', 'Behalve na de derde koffie.']] },
      { q: 'Waarom slaapt iedereen in een kappersstoel?', r: [['Het is de warmte.', 'Ik schrijf het voor. Op recept: één kapper.'], ['Dat komt door mij.', 'Bescheiden. Maar het klopt wel.']] },
    ],
    final: {
      open: { delighted: 'O, wauw. Van hem zou ik een prikje durven krijgen.', happy: 'Kijk nou. Ik zie er uitgeslapen uit!', neutral: 'Eens kijken. Mag ik een tweede mening?', nervous: 'Oei. Is dit nog te behandelen?' },
      lenGood: 'Precies de juiste dosis eraf.', lenShort: 'Lekker kort! Dat scheelt een kwartier.', lenLess: 'Er had wel iets meer af gemogen.', lenMore: 'Dat is meer dan ik voorschreef. Het groeit, zeg ik dan altijd.', lenFreeShort: 'Zo kort was het niet sinds mijn schoolfoto.', lenFreeLong: 'Je hebt ze laten leven. Mooi.',
      stijlJa: 'De krullen blijven de baas. Precies zo.', stijlBijna: 'Bijna wat ik bedoelde. Nog een klein beetje.', stijlNee: 'Dit is een ander recept dan het mijne.', zijNiet: 'Aan de zijkant is er nog niets gebeurd.', zijLang: 'De zijkant kriebelt nog over mijn oren.',
      fadeJa: 'Voel eens, dat loopt over als fluweel.', fadeStreep: 'Er zit nog een streepje aan de zijkant.', fadeNee: 'Onderaan had het nog kaler gemogen.', topKort: 'Bovenop is er wel veel weg.', topLang: 'Bovenop had het korter gemogen.', topGoed: 'Bovenop is het precies goed.',
      round: 'Helemaal rond, van alle kanten. Vakwerk.', almost: 'Bijna overal rond. Daar zit nog een eigenwijze.', uneven: 'Er zit een hobbel in. Kan gebeuren.', missed: 'Aan die kant ben je nog niet geweest.', noShape: 'De vorm is nog zoals vanochtend. Na de nacht, bedoel ik.',
      soft: 'En zo zacht! De kinderen gaan voelen.', layersYes: 'Ze vallen ineens allemaal een andere kant op. Mooi.', fringeYes: 'En van voren valt het precies goed.', fringeNo: '',
      colourYes: '{Shade}! In de zon ga ik ervoor lopen.', colourOther: '{Shade} dus. Niet voorgeschreven, wel leuk.', colourPatchy: 'De kleur zit hier iets minder dan daar.', colourNo: 'De kleur doen we een volgende keer.', colourPart: 'Dat {shade} ertussen, dat maakt het af.', colourFree: '{shade}! Kamer zeven gaat uit zijn dak.',
      curl: 'Kijk eens hoe ze springen.', volume: 'Zo groot! Ik pas niet meer onder de lamp.', smooth: 'Glanzend. Alsof ik vitamines slik.', wet: 'Het druppelt nog in mijn nek. Even drogen?', cape: 'Mag de jas uit, zuster?',
      gentle: 'En ik heb niks gevoeld. Dat zeg ik niet vaak.', rough: 'Dat trok wel een beetje. Ik was heel dapper.', knots: 'Achterop zit nog een klitje, denk ik.', nothing: 'Volgens mij is er niks af. Wel heerlijk gezeten.',
      end: { delighted: 'Ik ga nu slapen en dan blijft het vast zo. Dank je!', happy: 'Dank je wel. Je hebt een zieke beter gemaakt.', neutral: 'Bedankt. Ik kijk morgen nog een keer, als ik wakker ben.', nervous: 'Kunnen we nog iets doen? Morgen heb ik kinderen die alles zeggen.' },
    },
    tasks: {
      gesprek: 'Praat met Omar en kies samen wat het wordt.', omtrek: 'Knip langs de gouden lijn. Volg hem rustig rond zijn hoofd.', omrond: 'Draai om hem heen en maak de rest net zo rond.', strak: 'Trek de rand strak met de tondeuse, langs zijn oren en nek.', vocht: 'Wrijf crème door zijn natte krullen, van de punten omhoog.', diffuus: 'Droog zijn krullen met de diffuser, rustig en van onderen.', afwerk: 'Wrijf een beetje olie door de krullen, dan glanzen ze.',
    },
  } },
};
