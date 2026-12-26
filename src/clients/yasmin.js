// Yasmin Haddad: natural curls, worn for the first time. What makes her different:
//   curls shrink. Wet or stretched hair is longer, so a cut made then jumps up: cutting is done dry, curl by curl.
//   combing is done wet, with conditioner, a wide comb and from the ends up. A dry brush pulls the curls apart.
// The fields are explained in fenna.js.
import { S, task, p } from '../game/steps.js';

const washed = s => Math.max(p('nat')(s), s.wet > .8 ? 1 : 0);
const cutTasks = s => {
  const curl = task('krul', 'krul', p('krul'), { cam: 'side' }), round = task('krulrond', 'krul', p('krulrond')), fringe = x => task('pony', 'schaar', p('pony'), { cam: 'front', set: { soort: 'pony' }, ...x });
  if (s.wish === 'pony') return [curl, round, fringe()]; if (s.wish === 'verras') return [curl, round, fringe({ opt: true })]; return [curl, round];
};

export default {
  id: 'yasmin', name: 'Yasmin', full: 'Yasmin Haddad', age: 26, job: 'muzikant', time: '17.00', trait: 'dromerig',
  files: { client: 'assets/clients/yasmin/client.glb', scalp: 'assets/clients/yasmin/scalp.glb', colliders: 'assets/clients/yasmin/colliders.json', fields: 'assets/clients/yasmin/body-fields.bin' },
  look: { skin: '#c98f69', hair: '#3a2419', shape: 'curly', top: '#8a5a3c' }, cape: '#efe5d9',
  hair: { type: 'curly', length: .42, thickness: .62, colour: 'darkBrown' }, knots: 6, curls: true,
  // the fringe is cut on stretched hair: what the slider says is the stretched length, `spring` is the share of it that is left when it has curled up.
  // fringe: where those curls end once they have sprung up, in metres above the middle of her head, measured per length; the golden line lies there, and curls that hang lower are trimmed to it
  tools: { schaar: { ponylang: { min: 9, max: 15, def: 14 } }, krul: { krulaf: { def: 2 } }, borstel: { kracht: { def: 40 } }, afrokam: { slag: { def: 'wortel' } } }, spring: .34, fringe: [[9, .046], [14, .035], [15, .034]],
  extra: ['grovekam', 'creme', 'kneden', 'diffuser', 'krul', 'afrokam'], hide: [],
  wishes: { pony: { off: 2 }, punten: { off: 1.5, strict: true }, kort: { off: 9, bold: true, mood: 'surprised', krulaf: 8 }, gloed: { off: 2, colour: 'warm' }, verras: { off: 3, bold: true, free: true, mood: 'surprised' } },
  moods: { first: 'nervous' },
  steps: [S.welkom, S.cape, { ...S.kleuren, wish: ['gloed', 'verras'] },
    { ...S.wassen, tools: ['douche', 'shampoo', 'handen'], keys: ['temp', 'nat', 'shampoo', 'masseren', 'spoel'], tasks: [S.wassen.tasks[0], task('nat', 'douche', washed), task('shampoo', 'shampoo'), task('masseren', 'handen'), task('uitspoelen', 'douche', p('spoel'))] },
    S.verzorgen,
    { id: 'vormen', cam: 'whole', chat: true, mood: ['relaxed', .5], tools: ['creme', 'kneden', 'plantenspuit', 'grovekam'], keys: ['creme', 'kneden'], tasks: [task('creme', 'creme'), task('kneden', 'kneden')] },
    { id: 'drogen', cam: 'whole', chat: true, tools: ['diffuser', 'fohn', 'kneden'], keys: ['fohn'], tasks: [task('diffuus', 'diffuser', s => (s.wet < .08 ? 1 : p('fohn')(s)))] },
    { ...S.knippen, tools: ['krul', 'schaar', 'punten', 'effileer', 'plantenspuit', 'klem'], keys: ['krul', 'krulrond', 'pony'], tasks: cutTasks },
    { id: 'stylen', cam: 'side', chat: true, tools: ['afrokam', 'kneden', 'olie', 'krultang', 'haarlak', 'puntkam'], keys: ['optil', 'voedolie'], tasks: [task('optil', 'afrokam'), task('voedolie', 'olie')] },
    S.afronden],

  visits: [{ hair: { length: .48 }, knots: 6, lean: 'punten' }, { hair: { length: .36, thickness: .7 }, knots: 4, lean: 'gloed' }],
  judge({ s, w, W, cut, m, m0, g, hem, mean, part, add }) {
    const c = s.curls || [], line = s.lineCuts || s.n.clip ? Math.max(hem, mean, 0) : 0, off = Math.max(line, c.length ? c.reduce((a, x) => a + x.off, 0) / c.length : 0), bare = (s.curlBare || []).length, defined = g.hair.defined();
    if (c.length || line > .6) {   // curl by curl, or all of them along a straight line
      const d = off - W.off; if (W.free) add(off > 7 ? 1.4 : 1.1, off > 7 ? 'lenFreeShort' : 'lenFreeLong'); else if (Math.abs(d) < Math.max(1.2, W.off * .25)) add(bare > 2 ? .4 : 2, w === 'kort' ? 'lenShort' : 'lenGood'); else if (d < 0) add(-.4, 'lenLess'); else add(d > 5 ? -2.2 : -1, 'lenMore');
      if (bare > 2 || (!c.length && part > .12)) add(-1.4, 'missed'); else if (!s.n.wetCuts) add(1.3, 'even');
    } else if (s.n.cuts && part > .12) add(-1, 'missed'); else if (w !== 'gloed' && w !== 'verras') add(-1, 'lenLess');
    if (s.n.wetCuts > 2) add(-.9, 'jumped');
    // the fringe: where do the ends of the curls lie, compared with her brows (about 3 cm above the middle of her head)?
    if (s.n.fringe) { const y = g.hair.fringeEnds(), h = y == null ? 0 : (y - g.headC.y) * 100; if (h > 6) add(-.9, 'fringeShort'); else if (h < -2) add(-.3, 'fringeLong'); else add(1.6, 'fringeYes'); } else if (w === 'pony') add(-.8, 'fringeNo');
    if (s.care.frizz > 5) add(-.9, 'frizz'); else if (defined > .86 && (s.prog.creme || 0) > .5) add(1.4, 'defined');
    void m; void m0; return { off, cut: cut || c.length > 0 || line > .6 || s.n.fringe > 0 || s.n.clip > 0 };
  },

  text: { nl: {
    line: 'Haar eigen krullen, voor het eerst',
    intake: { makeup: 'Vanavond speel ik. Ik wil iets in mijn ogen wat je op de achterste rij nog ziet.' },
    // what she asks of the work (src/salon/eisen.js): a few of these each visit
    eisen: {
      intro: 'Ik heb er een lijstje van gemaakt. Drie regels, net een refrein.', vrij: 'Improviseer maar. Ik luister wel waar je heen gaat.',
      harten: ['Een heel ander lied dan ik vroeg. Maar ik zat hier fijn.', 'Een paar noten zijn raak. Dat hoor ik graag.', 'Bijna het hele lijstje. Zo dichtbij, en al zo mooi.', 'Het hele lijstje, zuiver van begin tot eind.'],
      huid: [['bovenlip', 'Mijn bovenlip harsen, dat doe ik altijd'], ['soort:meeeter', 'De zwarte puntjes op mijn neus'], ['soort:bult', 'Die ene bult, voor het optreden'], ['maskerkleur:kool', 'Het zwarte masker, dat past bij me'], ['maskerheel', 'In één lange beweging eraf']],
      wenkbrauwen: [['nietdunner', 'Vol laten, dunner hoeft niet'], ['kleur:donker', 'Donkerbruin, niet zwart'], ['omhoog', 'Een beetje omhoog, een beetje wild'], ['strak', 'De bovenkant strak'], ['geenhars', 'Liever geen hars, alleen het pincet']],
      wimpers: [['stijl:open', 'Een open blik, alsof ik net wakker ben'], ['soort:enkel', 'Los gezet, een voor een'], ['alleenlift', 'Alleen een krul erin, net als mijn haar'], ['lengte:10', 'Tien millimeter, niet langer']],
      nagels: [['kort', 'Kort, anders raak ik de snaren niet'], ['kleur:nacht', 'Nachtblauw'], ['geenkunst', 'Niets erop wat kan loslaten'], ['riem', 'De randjes zacht, die zijn kapot gespeeld']],
      haar: [['olie', 'Een beetje olie, ze hebben dorst'], ['geenlak', 'Geen lak, ze moeten bewegen'], ['kleurvrij', 'Mijn eigen kleur blijft'], ['pijnloos', 'Rustig met de knopen, alsjeblieft']],
      makeup: [['donker', 'Donkere ogen, als een langzaam nummer'], ['oogkleur:paars', 'Paars, zoals de lucht na een optreden'], ['lipkleur:bes', 'Lippen als bramen'], ['mat', 'Mat, onder de lampen glim ik al genoeg'], ['vast', 'Het moet drie toegiften blijven zitten']],
    },
    wishes: {
      pony: { name: 'Een krullende pony', sub: 'En twee centimeter eraf' },
      punten: { name: 'Alleen de puntjes', sub: 'De lengte mag blijven' },
      kort: { name: 'Korter en licht', sub: 'Dan springen ze verder op' },
      gloed: { name: 'Een warme gloed', sub: 'Balayage door de krullen' },
      verras: { name: 'Verras me', sub: 'Jij mag alles bepalen' },
    },
    talk: {
      hello: 'Hoi, ik ben Yasmin. En dit is mijn echte haar. Voor het eerst sinds mijn zestiende.',
      helloR: [['curls', 'Wat een prachtige krullen.'], ['first', 'Waarom nu pas?'], ['warm', 'Welkom Yasmin. Ga lekker zitten.']],
      curls: 'Echt? Ik moet er nog aan wennen dat iemand dat zegt.',
      first: 'Tien jaar lang elke ochtend steil gemaakt. En op een dag had ik er gewoon geen zin meer in.',
      warm: 'Dank je. Deze stoel kraakt heel mooi. Een lage D, denk ik.',
      toWish: 'Ik weet nog niet goed wat ze willen, die krullen. Wat hoor jij erin?',
      wish: {
        pony: 'Een pony die gewoon mag krullen. Dat heb ik nog nooit gedurfd.',
        punten: 'Alleen de puntjes. Ik wil zien hoe lang ze worden als ik ze met rust laat.',
        kort: 'Korter, zodat ze alle kanten op kunnen. Heerlijk.',
        gloed: 'Een beetje warmte erdoor. Alsof de zon er net uit komt.',
        verras: 'Verras me maar. Op het podium improviseer ik ook altijd.',
      },
      ready: [['go', 'Komt goed. Knippen doen we straks, als je haar droog is.'], ['other', 'Toch liever iets anders']],
      readyGo: 'Droog? O, dan zie je meteen waar ze uitkomen. Slim.',
    },
    say: {
      back: ['Daar ben je weer. Ik heb geen krul verroerd.'],
      capeOn: ['Mooi, zo’n lichte cape. Net een wolk.', 'Ik voel me een spook. Een zacht spook.'], capeNone: ['Mag ik nog een cape om?'], capeOff: ['Hé, ik heb weer armen.'],
      cold: ['Oeh! Dat is een hoge noot.', 'Brr, koud!'], hot: ['Au, dat is te heet.'], tempOk: ['Ja. Daar mag hij blijven.', 'Precies goed. Net een warm bad.'],
      water: ['Ik hoor de regen.', 'Mmm. Hier zou ik een liedje over kunnen maken.'], lather: ['Dit ritme. Niet stoppen.', 'Ik zweef een beetje.', 'Mijn hoofd zingt.'], rinse: ['Net een zomerbui.'], cond: ['Ze worden meteen zachter, voel je dat?'], towel: ['Knijpen, niet wrijven. Dat wist ik nooit.'],
      dryFoam: ['Moet er niet eerst water bij?'],
      tangle: ['Au. Daar zat er eentje.', 'Oei, zachtjes alsjeblieft.'], tangleOk: ['Hé, ik voelde hem niet eens.', 'Van onderaf. Zo simpel dus.'], tanglesGone: ['Alle knopen eruit, en geen traan gelaten. Dat is nieuw.'],
      brushDry: ['O, nu waaien ze uit elkaar. Doe maar nat, denk ik.', 'Zo word ik een paardenbloem.'],
      comb: ['Dit klinkt als branding.'], part: ['Die lijn staat me wel, geloof ik.'], clip: ['Ik lijk wel een kunstwerk.'],
      creme: ['Dat ruikt naar amandel.', 'Ik voel ze al trekken.'], scrunch: ['Ze springen gewoon in je handen!', 'Knijp, knijp. Dat heeft wel wat van een accordeon.'],
      diffuser: ['Warm en zacht. Ik ga even weg, hoor.', 'Net een zeebriesje.'], blown: ['Oei, ze waaien alle kanten op.'], dried: ['O, kijk. Ze zijn opgesprongen!', 'Nat waren ze veel langer. Grappig, hè?'],
      cutFirst: ['De eerste krul. Dag, klein puntje.'], cutFirstBig: ['De eerste knip, en meteen een grote. Dag, lange krullen!'], cutMuch: ['Wat springen ze op! Ze worden zo licht.', 'Hoor je dat? Dat was een heel refrein.'], cutSmall: ['Alleen de puntjes. Ze springen op, hè?', 'Tik. Tik. Dat is precies de maat.', 'Iets meer mag, denk ik.'], cutLarge: ['O! Die was groot.', 'Dat was een heel couplet.'], cutLargeOk: ['Wauw, wat worden ze licht.', 'Weg ermee. Ze dansen!'],
      curls: ['Elke krul apart. Ik wist niet dat dat zo ging.', 'Ze zijn allemaal anders, hè?'], wetCut: ['Hij is nu nog lang. Droog springt hij op, toch?'],
      tooMuch: ['We zouden toch alleen de puntjes doen?'],
      layers: ['Ik voel ze lichter worden.'], fringe: ['Hij krult! Mijn pony krult!', 'Kijk hem springen. Hallo daar.'], fringeShort: ['O. Die is wel heel ver opgesprongen.'], thin: ['Voorzichtig, hè? Ze horen bij elkaar.'], point: ['Dat fluistert, die schaar.'], clippers: ['Die zoemt in b mineur.'], clippersBig: ['Oké. Dit is een heel nieuw nummer.'],
      uneven: ['Ik voel daar nog een langere krul.'],
      mixNatural: ['Wat een zachte kleur.', 'Dat is de kleur van laat licht.'], mixBold: ['Durf ik dat? Ja. Ik denk het wel.'], mixBleach: ['Een klein beetje maar, toch?'], paint: ['Koud! Maar spannend.'], foil: ['Ik ritsel.'], bal: ['Je schildert gewoon. Mooi om te zien.'],
      waitStart: ['Dan sluit ik even mijn ogen.'], waitLong: ['Zo lang? Dan schrijf ik intussen een liedje.'], colourOk: ['O. Het gloeit.', 'Alsof er een lampje in brandt.'], colourPatchy: ['Het is een beetje een patroon geworden. Hoort dat?'], colourOdd: ['Dat had ik niet verwacht. Even luisteren wat ik ervan vind.'], colourSurprise: ['Wat een kleur! Dit is een heel album.'],
      dryer: ['Ik hoor niks meer. Ook fijn.'], tooHot: ['Au, mijn oor.'], volume: ['Zo veel! Ik wist niet dat ik dit had.'], pick: ['Ja, daar mag lucht in.', 'Nu komen ze omhoog. Mooi.'], curl: ['Nog een krul erbij? Gezellig.'], wetIron: ['Het sist. Is dat goed?'], straight: ['Hé, dat is de oude ik. Liever niet te veel.'], tease: ['Nog hoger. Waarom niet.'], spray: ['Kuch. Blijft ze zo staan?'], oil: ['Ze glanzen. Kijk nou.'],
      neck: ['Haha, dat kietelt!'], mirror: ['Zijn dat er zo veel? Van achteren zie ik ze nooit.'], spin: ['Woei!'], sweep: ['Kijk, allemaal kleine kommaatjes.'], nothing: ['Klinkt hetzelfde als net.'],
      undo: ['Terug naar het begin van het liedje.'], poke: ['Kijk maar rustig rond.'],
    },
    visits: [
      { hello: 'Zes weken krullen. En ik heb niet één keer een stijltang gepakt.', helloR: [['trots', 'Kijk jou nou.'], ['hoe', 'Hoe bevalt het?']], trots: 'Mijn moeder huilde. Van blijdschap, zei ze.', hoe: 'Elke ochtend een verrassing. Net als jazz.', toWish: 'De punten worden wat droog. Een klein beetje eraf, of hoor jij iets anders?' },
      { hello: 'Vrijdag speel ik in een echt theater. Met een gordijn en alles.', helloR: [['licht', 'Dan moet het licht in je krullen vallen.'], ['zenuwen', 'Zenuwachtig?']], licht: 'Dat dacht ik ook. Alleen zeg jij het mooier.', zenuwen: 'Alleen als ik eraan denk. Dus de hele dag.', toWish: 'Iets warms in mijn krullen, zodat het podiumlicht erin blijft hangen. Kan dat?' },
    ],
    small: [
      { dryer: true, q: 'Hoor je dat de föhn en de radio bijna dezelfde toon hebben?', r: [['Nu je het zegt.', 'Bijna. Net niet. Dat is het mooiste.'], ['Ik hoor alleen de föhn.', 'Dan heb je geluk. Mij laat het niet meer los.']] },
      { q: 'Mijn oma had precies deze krullen. Dat zag ik pas op een oude foto.', r: [['Wat mooi.', 'Ja. Ik draag een beetje oma. Dat voelt fijn.'], ['Wat zei ze ervan?', 'Dat ze op me gewacht hadden. Zo is mijn oma.']] },
      { q: 'Zaterdag speel ik voor het eerst met los haar op het podium.', r: [['Spannend?', 'Heel. Straks kijkt iedereen, en dan is het echt mijn haar.'], ['Dat wordt prachtig.', 'Als ik maar niet met mijn snaren vast kom te zitten.']] },
      { q: 'Welk instrument zou jij zijn, denk je?', r: [['Een piano.', 'Rustig en overal voor te vinden. Ja, dat klopt.'], ['Een trommel.', 'Ha! Dat hoor ik wel aan hoe je knipt.']] },
      { q: 'Ik schrijf mijn beste liedjes in de bus. Gek, hè?', r: [['Waarom daar?', 'Niemand praat tegen je en alles beweegt.'], ['Komt er een over de kapper?', 'Misschien. Knip nog eens? Ja, dat is het intro.']] },
      { q: 'Dit licht. Daar zou je toch een kleur naar noemen?', r: [['Die heet Gouden Uur.', 'O ja. Zo heet het hier. Ik ben ook laat vandaag.'], ['Jouw krullen vangen het.', 'Echt? Dan blijf ik nog even zitten.']] },
    ],
    final: {
      open: { delighted: 'O. Dat ben ik. Helemaal ik.', happy: 'Hé. Ze dansen weer. Prachtig.', neutral: 'Hm. Ik moet er even naar luisteren.', nervous: 'O, wat zijn ze opgesprongen…' },
      lenGood: 'De lengte klopt precies, ook nu ze droog zijn.', lenShort: 'Zo licht! Ze springen alle kanten op.', lenLess: 'Er mocht van mij nog iets meer af.', lenMore: 'Korter dan ik dacht. Maar krullen groeien ook gewoon door.', lenFreeShort: 'Zo kort durfde ik nooit. Ik voel de wind in mijn nek.', lenFreeLong: 'En ze zijn nog lang. Fijn.',
      even: 'Elke krul ligt op zijn plek. Dat zie je echt.', missed: 'Ik voel daar nog een langere krul.', jumped: 'Nat leken ze zo lang. En toen sprongen ze op.',
      layersYes: 'Je ziet de vorm nu pas goed.', fringeYes: 'En die pony. Hij krult precies boven mijn ogen!', fringeNo: 'De pony komt een andere keer, goed?', fringeShort: 'De pony is wel erg opgesprongen. Hij groeit vanzelf weer mee.', fringeLong: 'De pony prikt nog een beetje in mijn ogen.',
      defined: 'Voel eens hoe zacht. En ze houden allemaal hun vorm.', frizz: 'Ze zijn een beetje uit elkaar gevallen. Volgende keer nat kammen, hè?',
      colourYes: 'Die gloed, {shade}. Alsof ik in de zon zit.', colourOther: 'Het is {shade} geworden. Anders dan in mijn hoofd, maar het heeft wel iets.', colourPatchy: 'Het is een patroon geworden, half licht en half donker.', colourNo: 'De gloed bewaren we voor de volgende keer?', colourPart: 'Dat {shade} tussen de krullen. Alsof er licht doorheen valt.', colourFree: '{shade}! Dat verzin je niet. Nou ja, jij wel.',
      curl: 'Wat een krullen.', volume: 'En zo veel volume. Allemaal van mezelf.', smooth: 'Wat valt het zacht.', wet: 'Het is nog wel een beetje nat, voel ik.', cape: 'Mag de wolk nog af?',
      gentle: 'En het deed nergens pijn. Dat is me nog nooit gebeurd.', rough: 'Mijn hoofd gloeit nog wat van het kammen.', knots: 'Hier achter zit nog een klit, voel maar.', nothing: 'Het is nog precies hetzelfde. Maar het was wel een mooi uur.',
      end: { delighted: 'Zaterdag speel ik los. Dank je wel!', happy: 'Dank je. Ik draag ze zo naar huis.', neutral: 'Dank je. Ik slaap er een nachtje over.', nervous: 'Dank je. Zullen we er nog even samen naar kijken?' },
    },
    tasks: {
      gesprek: 'Praat met Yasmin en kies samen wat het wordt.',
      conditioner: 'Verdeel ruim conditioner door haar krullen.', ontwar: 'Houd de grove kam bij een knoop tot hij loslaat. Begin onderaan.', uitspoelen2: 'Spoel de conditioner eruit. Kammen hoeft nu niet meer.', handdoek: 'Knijp het water eruit met de handdoek. Niet wrijven.',
      pony: 'Sleep over de gouden lijn op haar voorhoofd. De pony springt op tot die lijn.', voedolie: 'Werk het af met een druppel olie voor de glans.',
    },
  } },
};
