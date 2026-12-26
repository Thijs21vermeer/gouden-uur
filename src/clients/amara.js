// Amara Okafor: dense coily hair, a photo shoot tonight with the light behind her, so the outline is everything. What makes her different:
//   nothing is measured in length here but in shape: the golden line is a round outline, and scissors and clippers follow it.
//   washing and moisture come first, detangling is done wet with conditioner and a wide comb, and the hair is dried and picked out before it is cut.
//   shrinkage belongs to the hair; it is never called a problem, and nothing is ever "tamed".
// The fields are explained in fenna.js.
import { S, task, p } from '../game/steps.js';

const washed = s => Math.max(p('nat')(s), s.wet > .8 ? 1 : 0), twisting = s => s.wish === 'twist';

export default {
  id: 'amara', name: 'Amara', full: 'Amara Okafor', age: 38, job: 'advocaat', time: '18.15', trait: 'droge humor',
  files: { client: 'assets/clients/amara/client.glb', scalp: 'assets/clients/amara/scalp.glb', colliders: 'assets/clients/amara/colliders.json', fields: 'assets/clients/amara/body-fields.bin' },
  look: { skin: '#7b4a33', hair: '#1d1310', shape: 'round', top: '#3d2a3f' }, cape: '#efe5d9',
  // flat: how far the hair lies pressed down when she comes in (0..1), and on which side she slept (direction round her head, 0 = front, + = her left)
  hair: { type: 'coily', length: .24, thickness: .95, colour: 'black', flat: { all: .16, side: 1.7, more: .14 } }, knots: 5, curls: true,
  shape: { c: [0, 1.262, -.012], r: [.150, .160, .158] },          // the round outline: middle and proportions of an egg shape round her head, in metres
  photo: -27,                                                      // the photo at the end is taken from this side (degrees), with the window behind her
  tools: { vorm: { vormaf: { def: 1 } }, tondeuse: { manier: { def: 'omtrek' } }, afrokam: { slag: { def: 'helemaal' } }, borstel: { kracht: { def: 40 } } },
  extra: ['grovekam', 'creme', 'diffuser', 'vorm', 'afrokam', 'twist'], hide: ['krultang', 'schaar', 'toupeer', 'rondeborstel'],
  wishes: { rond: { off: 1, strict: true }, twist: { off: 1 }, korter: { off: 4, bold: true, vormaf: 4 }, verras: { off: 2, bold: true, free: true, mood: 'surprised' } },
  moods: {},
  steps: [S.welkom, S.cape,
    { ...S.wassen, tools: ['douche', 'shampoo', 'handen'], keys: ['temp', 'nat', 'shampoo', 'masseren', 'spoel'], tasks: [S.wassen.tasks[0], task('nat', 'douche', washed), task('shampoo', 'shampoo'), task('masseren', 'handen'), task('uitspoelen', 'douche', p('spoel'))] },
    S.verzorgen,
    { id: 'voeden', cam: 'whole', chat: true, mood: ['relaxed', .5], tools: ['creme', 'olie', 'plantenspuit', 'grovekam'], keys: ['creme', 'voedolie'], tasks: [task('vocht', 'creme', p('creme')), task('voedolie', 'olie')] },
    { id: 'twisten', wish: ['twist', 'verras'], cam: 'side', chat: true, tools: ['twist', 'creme', 'grovekam'], keys: ['twist'], tasks: [task('twist', 'twist', p('twist'), { set: { manier: 'draai' } })] },
    { id: 'drogen', cam: 'whole', chat: true, tools: ['diffuser', 'fohn', 'twist'], keys: ['fohn'], tasks: [task('diffuus', 'diffuser', s => (s.wet < .08 ? 1 : p('fohn')(s)))] },
    { id: 'uitkammen', cam: 'voor', chat: true, tools: ['afrokam', 'twist', 'olie'], keys: ['uitkam'], tasks: s => [...(s.twists.length || s.n.untwist ? [task('los', 'twist', q => (q.twists.length ? Math.min(.95, q.n.untwist / Math.min(8, (q.n.untwist + q.twists.length) * .5)) : 1), { set: { manier: 'los' } })] : []), task('uitkam', 'afrokam')] },
    { ...S.knippen, cam: 'voor', tools: ['vorm', 'tondeuse', 'afrokam', 'punten', 'twist'], keys: ['omtrek', 'omrond', 'strak'], tasks: [task('omtrek', 'vorm'), task('omrond', 'vorm'), task('strak', 'tondeuse', p('strak'), { set: { manier: 'omtrek' } })] },
    { id: 'stylen', cam: 'voor', chat: true, tools: ['olie', 'afrokam', 'haarlak', 'puntkam', 'kwast'], keys: ['afwerk'], tasks: [task('afwerk', 'olie')] },
    S.afronden],

  visits: [{ hair: { length: .3 }, knots: 5, lean: 'rond' }, { hair: { length: .26, thickness: 1 }, knots: 4, lean: 'twist' }],
  judge({ s, W, g, add }) {
    const o = g.shape.measure(), off = s.shapeCuts ? Math.max(0, (s.shape0 - s.shapeK) * g.shape.R * 100) : 0, rest = s.shapeRest ?? 1;
    if (s.shapeCuts) {
      const d = off - W.off; if (W.free) add(1.2, off > 3 ? 'lenFreeShort' : 'lenFreeLong'); else if (Math.abs(d) < Math.max(1, W.off * .3)) add(1.8, W.bold ? 'lenShort' : 'lenGood'); else if (d < 0) add(-.4, 'lenLess'); else add(d > 3 ? -2 : -1, 'lenMore');
      if (rest > .14) add(-1.3 - rest, 'missed'); else if (o && o.rough < .75) add((s.prog.strak || 0) > .6 ? 2.4 : 1.9, 'round'); else if (o && o.rough < 1.3) add(.5, 'almost'); else add(-.8, 'uneven');
    } else add(W.free ? -.2 : -1.2, 'noShape');
    if (s.n.untwist > 5) add(1.6, 'twistYes'); else if (twisting(s)) add(-1, s.twists.length ? 'twistIn' : 'twistNo');
    if (s.prog.creme > .5 && s.n.oil > 3) add(1, 'soft'); if ((s.prog.uitkam || 0) < .5 && !s.twists.length) add(-.6, 'flat');
    return { off, cut: s.shapeCuts > 0 || s.n.clip > 0 };
  },

  text: { nl: {
    line: 'Volle bos, vanavond een fotoshoot',
    intake: { makeup: 'Er komt een foto in de krant. Ik wil eruitzien alsof ik al gewonnen heb.' },
    // what she asks of the work (src/salon/eisen.js): a few of these each visit
    eisen: {
      intro: 'Ik heb drie punten. Ze zijn niet onderhandelbaar.', vrij: 'U krijgt een volmacht. Dat doe ik zelden.',
      harten: ['Dit staat niet in ons akkoord. Maar de stoel was uitstekend.', 'Gedeeltelijk toegewezen. Ik ga niet in beroep.', 'Bijna alle punten. Voor minder heb ik getekend.', 'Op alle punten akkoord. Ik heb geen vragen meer.'],
      huid: [['alle', 'Geen plekje op de foto'], ['soort:bult', 'Die ene bult, vóór vanavond'], ['maskerheel', 'Het masker in één keer eraf, netjes'], ['maskerkleur:kool', 'Het zwarte masker. Uiteraard.']],
      wenkbrauwen: [['kleur:zwart', 'Zwart. Geen discussie.'], ['boog', 'Een hogere boog, streng mag'], ['strak', 'De bovenkant kaarsrecht'], ['gelijk', 'Links en rechts gelijk']],
      wimpers: [['stijl:kat', 'Kattenoog'], ['lengte:11', 'Elf millimeter'], ['kleur:zwart', 'Zwart, zoals het hoort'], ['vol', 'Vol, de flitser is genadeloos']],
      nagels: [['vorm:amandel', 'Amandelvorm'], ['kleur:robijn', 'Robijnrood'], ['kleur:aubergine', 'Aubergine, bijna zwart'], ['glans', 'Glans die je van een meter ziet'], ['geenkunst', 'Geen steentjes, ik ben advocaat']],
      haar: [['olie', 'Olie, het moet glanzen op de foto'], ['gewassen', 'Eerst goed gewassen'], ['kleurvrij', 'Van de kleur blijf je af'], ['pijnloos', 'Zonder trekken. Ik onthoud alles.']],
      makeup: [['look:zakelijk', 'Zakelijk. Ik win liever met argumenten'], ['lipkleur:rood', 'Rode lippen. De tegenpartij mag het weten'], ['gelijk', 'Links en rechts gelijk, zoals het hoort'], ['vast', 'Het blijft zitten tot het vonnis'], ['geenglitter', 'Geen glitter. De rechter ziet alles']],
    },
    wishes: {
      rond: { name: 'Rond en strak', sub: 'De lengte blijft staan' },
      twist: { name: 'Een twist-out', sub: 'Twists erin, drogen, los' },
      korter: { name: 'Een slag korter', sub: 'Rond blijft rond' },
      verras: { name: 'Verras me', sub: 'Binnen redelijke grenzen' },
    },
    talk: {
      hello: 'Goedemiddag. Amara. Ik heb vanavond een fotoshoot, dus geen druk.',
      helloR: [['shoot', 'Een fotoshoot! Waarvoor?'], ['hair', 'Wat een prachtige volle bos.'], ['warm', 'Welkom Amara. Ga lekker zitten.']],
      shoot: 'Voor de site van ons kantoor. Met tegenlicht, zei de fotograaf. Dan zie je vooral mijn omtrek.',
      hair: 'Dank je. Vier jaar geduld. Ik heb zaken gehad die korter duurden.',
      warm: 'Graag. Dit is de eerste stoel vandaag waarin niemand iets van me wil.',
      toWish: 'Ik luister naar je advies. Daarna beslis ik zelf. Wat wordt het?',
      wish: {
        rond: 'Rond en strak, en laat de lengte staan. De omtrek is alles vanavond.',
        twist: 'Twists erin, drogen, en dan weer los. Veel vorm, veel volume. Goed plan.',
        korter: 'Een slag korter mag. Maar rond blijft rond.',
        verras: 'Verras me. Binnen redelijke grenzen. Ik ken mijn rechten.',
      },
      ready: [['go', 'Duidelijk. We beginnen met wassen.'], ['other', 'Toch liever iets anders']],
      readyGo: 'Mooi. Geen verdere vragen.',
    },
    say: {
      back: ['Mooi. We waren nog niet klaar, jij en ik.'],
      capeOn: ['Net een toga. Daar kan ik mee werken.', 'Staat me goed, wit.'], capeNone: ['Deze blouse moet vanavond op de foto. Mag er een cape om?'], capeOff: ['Dank je. Weer in burger.'],
      cold: ['Dat is koud. Voor de goede orde.', 'Fris. Zeer fris.'], hot: ['Bezwaar! Dat is te heet.'], tempOk: ['Toegewezen. Precies goed.', 'Zo mag het blijven.'],
      water: ['Hier zet ik mijn telefoon voor uit.', 'Dit had ik nodig.'], lather: ['Neem gerust de tijd.', 'Als mijn cliënten dit konden, had ik geen werk meer.', 'Ga door. Ik luister met mijn ogen dicht.'], rinse: ['Heerlijk, dat warme water.'], cond: ['Ruim aanbrengen, hè? Mijn haar drinkt het op.'], towel: ['Knijpen, niet wrijven. Jij weet wat je doet.'],
      dryFoam: ['Water lijkt me een logische eerste stap.'],
      tangle: ['Au. Genoteerd.', 'Rustig aan. Van onderaf, graag.'], tangleOk: ['Keurig. Niets gevoeld.', 'Zo hoort het. Van de punten omhoog.'], tanglesGone: ['Alle knopen eruit, zonder schade. Complimenten.'],
      brushDry: ['Droog kammen? Daar ga ik tegen in beroep.', 'Eerst water en conditioner, alsjeblieft.'],
      comb: ['Prettig tempo.'], part: ['Een scheiding. Alleen in mijn haar, hoop ik.'], clip: ['Ik ben even in delen, zie ik.'],
      creme: ['Ja, dat had het nodig.', 'Ruikt naar kokos. Goede keuze.'], moist: ['Eerst vocht, dan olie. Precies in die volgorde.'], scrunch: ['Stevige handen. Fijn.'],
      diffuser: ['Zacht en warm. Geen haast.', 'Zo blijft de vorm netjes.'], blown: ['Iets minder storm mag ook.'], dried: ['Droog. En meteen weer kleiner. Zo doet het dat.', 'Nat was het langer. Dat heet karakter.'],
      twist: ['Netjes twee aan twee.', 'Mijn moeder deed dit op zondagavond. Bij de radio.'], untwist: ['O, dat veert mooi open.', 'Kijk, daar komt de vorm.'],
      pick: ['Van de wortel naar buiten. Precies.', 'Hoger mag. Ik sta graag boven de zaak.'],
      outline: ['Volg de omtrek maar, rustig aan.', 'Kijk naar die lijn. Precies zo.', 'Ik hoor de schaar. Ik zie de foto al.'], outlineDone: ['Rondom rond. Zaak gesloten.'], crisp: ['Dat zoemen klinkt naar precisie.'],
      cutFirst: ['Akkoord. De eerste snede.'], cutFirstBig: ['Akkoord. Meteen een stevige opening.'], cutMuch: ['Dat is een duidelijk besluit. Ga verder.'], cutSmall: ['Kleine beetjes. Verstandig.'], cutLarge: ['Dat was een flink stuk. Was dat overlegd?'], cutLargeOk: ['Doortastend. Daar houd ik van.'],
      curls: ['Zorgvuldig werk.'], wetCut: ['Droog knippen is veiliger, dacht ik.'],
      tooMuch: ['Ik zei toch dat de lengte moest blijven?'],
      layers: ['Interessant.'], fringe: ['Een pony. Onverwacht bewijs.'], fringeShort: ['Dat is kort. Heel kort.'], thin: ['Liever niet te veel. Dichtheid is mijn handelsmerk.'], point: ['Dat klinkt precies.'], clippers: ['Volg de lijn, dan komt het goed.'], clippersBig: ['Dit is kort. Ik neem aan dat er een plan is.'],
      uneven: ['Bijna rond. Loop de rand nog eens na.'],
      mixNatural: ['Beschaafde tint.'], mixBold: ['Gedurfd. De rechtbank zal opkijken.'], mixBleach: ['Bleken? Dan wil ik eerst de kleine lettertjes.'], paint: ['Koud. Maar ik geef geen krimp.'], foil: ['Ik ontvang nu vast ook de regionale radio.'], bal: ['Uit de losse hand. Knap.'],
      waitStart: ['Tijd voor mijn mail. Of nee. Toch niet.'], waitLong: ['Zo lang? Ik heb pleidooien gehoord die korter waren.'], colourOk: ['Dat staat. Zonder twijfel.'], colourPatchy: ['Niet overal gelijk. Bewust, neem ik aan?'], colourOdd: ['Dat is niet wat we hadden afgesproken. Maar ik hoor je verhaal graag.'], colourSurprise: ['Nou. Daar heb ik geen precedent voor.'],
      dryer: ['Aangename warmte.'], tooHot: ['Iets verder van mijn oor, graag.'], volume: ['Volume. Eindelijk iemand die durft.'], curl: ['Nog meer krul? Overbodig, maar charmant.'], wetIron: ['Dat sist. Dat lijkt me geen goed teken.'], straight: ['Steil is niet de opdracht, toch?'], tease: ['Hoger. Ja.'], spray: ['Kuch. Dat zit.'], oil: ['Die glans mag op de foto.', 'Mooi. Niet te veel.'],
      neck: ['Ha! Goed, daar ben ik kietelig.'], mirror: ['Dus zo ziet de tegenpartij me als ik wegloop. Prima.'], spin: ['Een draaiende stoel. Dat wil ik op kantoor.'], sweep: ['Alles weg. Geen sporen.'], nothing: ['Ik zie geen verschil. En ik kijk goed.'],
      undo: ['Ingetrokken. Dat kan dus gewoon hier.'], poke: ['Kijk gerust rond.'],
    },
    visits: [
      { hello: 'De foto’s zijn er. Een collega dacht dat mijn haar een beeldhouwwerk was.', helloR: [['mooi', 'Dat neem ik als compliment.'], ['foto', 'Welke hangt er nu?']], mooi: 'Zo was het bedoeld. Bij haar weet je het nooit.', foto: 'Die met het licht van achteren. Natuurlijk.', toWish: 'Het is weer gegroeid. Halen we de vorm terug?' },
      { hello: 'Ik heb een week vrij. Mijn agenda begrijpt er niets van.', helloR: [['waar', 'Ga je weg?'], ['rust', 'Goed zo.']], waar: 'Naar een eiland zonder vergaderzaal. Er is wel een hangmat.', rust: 'Dat zei mijn moeder ook. Alleen harder.', toWish: 'Ik wil er een week niet naar omkijken. Twists, dacht ik.' },
    ],
    small: [
      { q: 'Vandaag gewonnen, trouwens. De tegenpartij was zijn eigen bewijs vergeten.', r: [['Gefeliciteerd!', 'Dank je. Ik heb niet gelachen. Tot in de lift.'], ['Dat meen je niet.', 'Ik verzin nooit iets. Beroepshalve.']] },
      { q: 'Zie jij aan iemands haar of hij liegt?', r: [['Meestal wel.', 'Interessant. Wat doe je op dinsdagen?'], ['Nee, helaas.', 'Jammer. Dat had me veel zittingen gescheeld.']] },
      { q: 'Vroeger zat ik op zondag tussen de knieën van mijn moeder. Twee uur, en niet bewegen.', r: [['Dat klinkt lief.', 'Dat was het ook. Al vond ik dat toen niet.'], ['Lukte dat?', 'Nooit. Daar heb ik leren onderhandelen.']] },
      { q: 'De fotograaf vroeg of ik ook kan lachen. Ik heb hem mijn uurtarief gestuurd.', r: [['En? Kwam er een lach?', 'Alleen bij mij.'], ['Je lacht nu ook.', 'Strikt vertrouwelijk.']] },
      { q: 'Is het hier altijd zo rustig?', r: [['Alleen in het gouden uur.', 'Dan reserveer ik dat. Wekelijks.'], ['Je had eens moeten horen wie er voor je was.', 'Nee, nee. Beroepsgeheim. Heel goed.']] },
      { q: 'Mijn dochter wil nu ook haar afro laten staan. Ze is acht.', r: [['Wat leuk!', 'Ze zegt dat ze eruit wil zien als ik. Daar heb ik geen verweer tegen.'], ['Neem haar eens mee.', 'Doe ik. Zij stelt meer vragen dan ik. Je bent gewaarschuwd.']] },
    ],
    final: {
      open: { delighted: 'Kijk nou. Dat is een omtrek.', happy: 'Zeer goed. Hier kan ik mee op de foto.', neutral: 'Hm. Ik neem het in beraad.', nervous: 'Juist. Dit is niet helemaal wat we bespraken.' },
      lenGood: 'En de lengte staat er nog. Precies volgens afspraak.', lenShort: 'Een slag korter, en nog steeds vol. Goed gedaan.', lenLess: 'Er mocht nog iets meer af. Geen bezwaar, een opmerking.', lenMore: 'Ik zei toch dat de lengte moest blijven?', lenFreeShort: 'Korter dan ik ooit ging. Het staat me, en dat weet ik.', lenFreeLong: 'En je hebt de lengte met rust gelaten. Verstandig.',
      round: 'Rond, aan alle kanten. Met het licht erachter wordt dit prachtig.', almost: 'Bijna rond. Daar steekt nog een klein stukje uit.', uneven: 'De omtrek golft een beetje. Met tegenlicht zie je dat.', missed: 'Aan deze kant is de omtrek nog niet gedaan. Voel maar.', noShape: 'De omtrek is nog zoals ik binnenkwam.',
      twistYes: 'En die twist-out. Zie je hoe elke krul zijn eigen vorm heeft?', twistNo: 'De twists bewaren we voor een andere keer.', twistIn: 'De twists zitten er nog in. Ook mooi, eerlijk gezegd.', soft: 'Het voelt zacht en gevoed. Dat krijgt mijn badkamer niet voor elkaar.', flat: 'Hier ligt het nog wat plat. Een paar halen met de kam?',
      layersYes: 'Mooie opbouw.', fringeYes: 'Zelfs dat deel klopt.', fringeNo: '',
      colourYes: '{Shade}. Overtuigend.', colourOther: 'Het is {shade}. Niet gevorderd, wel toegewezen.', colourPatchy: 'De kleur is het nog niet met zichzelf eens.', colourNo: '', colourPart: 'Dat {shade} aan de randen, dat licht straks op. Slim.', colourFree: '{shade}. Ik kom ermee weg. Denk ik.',
      curl: 'Die vorm is precies goed.', volume: 'En dat volume. Niemand overstemt mij vanavond.', smooth: 'Netjes.', wet: 'Het is nog nat. De fotograaf komt om acht uur.', cape: 'Houd ik de toga om?',
      gentle: 'En je hebt me geen enkele keer pijn gedaan. Dat is zeldzaam.', rough: 'Mijn hoofdhuid heeft nog wel een klacht.', knots: 'Hier achter zit nog een klit, voel maar.', nothing: 'Er is niets veranderd. Maar het gesprek was uitstekend.',
      end: { delighted: 'Mijn dochter wil hier ook heen. Tot snel.', happy: 'Dank je. Factuur mag naar kantoor.', neutral: 'Dank je. Je hoort van me.', nervous: 'Dank je. Kunnen we schikken en de rand nog eens nalopen?' },
    },
    tasks: {
      gesprek: 'Praat met Amara en kies samen wat het wordt.', shampoo: 'Verdeel shampoo, vooral bij de hoofdhuid.',
      conditioner: 'Verdeel ruim conditioner door haar haar.', vocht: 'Strijk leave-in door het vochtige haar, aan alle kanten.', ontwar: 'Houd de grove kam bij een knoop tot hij loslaat. Begin onderaan.', uitspoelen2: 'Spoel de conditioner eruit. Kammen hoeft nu niet meer.', handdoek: 'Knijp het water eruit met de handdoek. Niet wrijven.', diffuus: 'Droog rustig met de diffuser, dan blijft de vorm heel.',
      afwerk: 'Een beetje olie voor de glans. Straks komt het licht van achteren.', foto: 'Maak de foto. Het licht staat achter haar.',
    },
    tools: { creme: 'Leave-in' },
  } },
};
