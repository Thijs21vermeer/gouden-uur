// Fenna de Wit: the first client of the afternoon, and the example for the others.
//
//   files     where her model lives, from the root of the game (see index.js)      look   for the drawn portrait in the appointment book
//   hair      what goes to createHair: type, length in metres (stretched), thickness, colour, and anything else setStyle takes
//   knots     how many knots there are to comb out                                 tools  changes to settings of tools: { tool: { setting: { min, max, def } } }
//   wishes    off = centimetres that may come off, shoulder = the golden line lies on her shoulders, strict = she minds when it is much more,
//             bold = she likes a big cut, colour: 'warm' = she asked for a warm shade, free = you may decide everything
//   steps     her appointment, from the library in src/game/steps.js               judge  her honest look at the cut at the end (colour, styling and care are judged in guest.js)
//   photo     (optional) direction in degrees the photo at the end is taken from; without it the usual one
//   text      everything she says. A key that is missing here is taken from src/ui/strings.<language>.js
import { S, task, p } from '../game/steps.js';

const cutTasks = s => {
  const w = s.wish, line = task('lijn', 'schaar', p('lijn'), { set: { soort: 'recht' } }), round = task('rondom', 'schaar', p('rondom'), { set: { soort: 'recht' } }), soft = task('zacht', 'punten', p('zacht'), { opt: true });
  const rest = s.lineCuts ? [task('rondom', 'schaar', p('rondom'), { opt: true, set: { soort: 'recht' } })] : [];   // own choice to cut a straight line: the game shows where it still hangs longer, but going on is fine too
  if (w === 'laagjes') return [task('laag', 'schaar', p('laag'), { set: { soort: 'laagjes' }, say: s => (s.n.layers ? 'laagMeer' : null) }), task('pony', 'schaar', p('pony'), { cam: 'front', set: { soort: 'pony' } }), ...rest, soft];   // no camera move after the fringe: first look at it. Picking up the point-cutting scissors turns to the ends.
  if (w === 'verras') return [task('vrijknip', 'schaar', s => Math.min(1, (s.prog.vrijknip || 0) + (s.prog.lijn || 0) + (s.prog.laag || 0) + (s.prog.pony || 0))), ...rest, soft];
  return [line, round, soft];
};

export default {
  id: 'fenna', name: 'Fenna', full: 'Fenna de Wit', age: 29, job: 'lerares', time: '16.00', trait: 'praat graag',
  files: { client: 'assets/client.glb', scalp: 'assets/scalp.glb', colliders: 'assets/colliders.json', fields: 'src/hair/body-fields.bin' },
  look: { skin: '#e9b99a', hair: '#d9b26c', shape: 'straight', top: '#7c4a3f' }, cape: null,
  hair: { type: 'straight', length: .44, thickness: .3, colour: 'blonde' }, knots: 6,
  tools: {}, extra: [], hide: [],
  steps: [S.welkom, S.cape, S.wassen, S.ontwarren, S.verdelen, { ...S.knippen, tasks: cutTasks }, S.kleuren, S.drogen, S.stylen, S.afronden],
  wishes: { recht: { off: 5, strict: true }, lob: { shoulder: true, bold: true, mood: 'surprised' }, laagjes: { off: 5 }, kleur: { off: 2.5, colour: 'warm' }, verras: { off: 5, bold: true, free: true, mood: 'surprised' } },
  moods: { week: 'nervous' },

  // the next times she comes in: another day, other hair, and the wish she has in her head (lean). What she says then is in text.visits, in the same order.
  visits: [{ hair: { type: 'wavy', length: .46, colour: 'blonde' }, knots: 6, lean: 'recht' }, { hair: { length: .38, thickness: .36, colour: 'darkBlonde' }, knots: 3, lean: 'laagjes' }, { hair: { length: .5, thickness: .32, colour: 'darkBlonde' }, knots: 4, lean: 'kleur' }],
  judge({ s, w, g, cm, hem, mean, off, part, cut, m, m0, add }) {
    const lob = cm((s.hem ?? s.ends0 ?? 1) - (g.headC.y - .195));
    // length
    if (w === 'recht' || w === 'kleur') { const d = off - (w === 'recht' ? 5 : 2.5); if (off > .6) { if (Math.abs(d) < 1.6) add(part > .12 ? .4 : 2, 'lenGood'); else if (d < 0) add(-.4, 'lenLess'); else add(d > 6 ? -2.4 : -1.2, 'lenMore'); } else if (w === 'recht' && !(s.n.cuts && part > .12)) add(-1, 'lenLess'); }
    else if (w === 'lob') { if (s.n.clip && mean > hem + 4) add(-1.6, 'lenMore'); else if (Math.abs(lob) < 3.5) add(part > .12 ? .4 : 2.2, 'lenShoulder'); else add(lob < 0 ? -1 : -1.6, lob < 0 ? 'lenLess' : 'lenMore'); }
    else if (off > 14) add(1.6, 'lenFreeShort'); else if (off < 8 && part <= .12) add(w === 'verras' ? 1 : .7, 'lenFreeLong');
    // line and balance: how level the line was all the way round, and in how many of the twelve directions it was cut
    const ys = Object.values(s.sectors || {}), my = ys.reduce((a, y) => a + y, 0) / (ys.length || 1), sd = Math.sqrt(ys.reduce((a, y) => a + (y - my) ** 2, 0) / (ys.length || 1));
    if (cut && !s.n.clip) { const o = g.hair.outline(), o0 = g.out0 || [], side = s.lineCuts && !(s.prog.rondom >= .999) && [o, o0].every(q => q[0] != null && q[1] != null) ? Math.abs(cm((o[0] - o0[0]) - (o[1] - o0[1]))) : 0;   // only for a line that was not finished: a complete round has been levelled, and layers are meant to differ
      if (part > .12) add(-1.6 - part, 'missed'); else if (side > 2.2) add(-1.1, 'side'); else if (ys.length) { if (sd < .008 && s.below0) add(1.3, 'even'); else if (sd > .02) add(-.7, 'uneven'); } }
    if (w === 'laagjes') { add(s.n.layers ? 1.6 : -1, s.n.layers ? 'layersYes' : 'layersNo'); add(s.n.fringe ? 1.4 : .1, s.n.fringe ? 'fringeYes' : 'fringeNo'); } else { if (s.n.layers) add(.9, 'layersYes'); if (s.n.fringe) add(.9, 'fringeYes'); }
  },

  text: { nl: {
    line: 'Lang blond haar, al drie jaar niet geknipt',
    intake: { makeup: 'Morgen is de schoolfoto. Achtentwintig kinderen kijken netjes, en ik heb wallen.' },
    // what she asks of the work (src/salon/eisen.js): a few of these each visit
    eisen: {
      intro: 'Ik heb mijn wensen op een briefje gezet. Van mijn klas geleerd.', vrij: 'Jij mag kiezen! Ik kies al de hele dag voor achtentwintig kinderen.',
      harten: ['Het is heel anders dan op mijn briefje, maar ik heb heerlijk gezeten.', 'Een paar dingen van mijn briefje kan ik afstrepen. Leuk!', 'Bijna mijn hele briefje. Jij krijgt een sticker!', 'Alles van mijn briefje! De klas gaat dit niet geloven.'],
      huid: [['soort:meeeter', 'Alle mee-eters van mijn neus'], ['soort:bult', 'Die dikke op mijn wang moet echt weg'], ['maskerheel', 'Zo\'n masker in één keer eraf'], ['maskerkleur:rose', 'Het roze masker, dat is zo vrolijk'], ['soort:haartje', 'Dat haartje op mijn kin, zucht']],
      wenkbrauwen: [['blad', 'Microblading, zodat je ze eindelijk ziet'], ['kleur:lichtbruin', 'Lichtbruin, niet donkerder'], ['nietdunner', 'Niet dunner, ze zijn al zo licht'], ['natuurlijk', 'Netjes, maar het blijven mijn eigen'], ['los', 'Geen losse haartjes meer']],
      wimpers: [['alleenlift', 'Alleen een lift, geen nieuwe wimpers'], ['stijl:natuurlijk', 'Nieuwe wimpers, maar heel natuurlijk'], ['kleur:bruin', 'Bruin, geen zwart'], ['geenmascara', 'Geen mascara, ik wrijf altijd']],
      nagels: [['kort', 'Kort, ik knutsel de hele dag'], ['kleur:koraal', 'Koraalrood, dat vinden de kinderen mooi'], ['kleur:balletroze', 'Zacht balletroze'], ['glans', 'Met een echte glanslaag'], ['riem', 'Nette randjes, er zit altijd lijm']],
      haar: [['knopen', 'Alle klitten eruit, ook die ene'], ['pijnloos', 'Voorzichtig, mijn hoofd is gevoelig'], ['geenlak', 'Geen haarlak, daar moet ik van niezen'], ['schouders', 'Niet korter dan mijn schouders'], ['droog', 'Goed droog, ik ga nog op de fiets']],
      makeup: [['naturel', 'Gewoon ik, maar dan uitgeslapen'], ['kringen', 'Die wallen weg, het was rapportenweek'], ['lipkleur:koraal', 'Koraal op mijn lippen, dat lacht zo lekker'], ['look:vlinder', 'Een vlinder! Voor het lentefeest op school'], ['geenlijn', 'Geen eyeliner, ik wrijf altijd in mijn ogen']],
    },
    wishes: {
      recht: { name: 'Een rechte lijn', sub: 'Vijf centimeter eraf' },
      lob: { name: 'Kort tot haar schouders', sub: 'Een strakke lob' },
      laagjes: { name: 'Laagjes en een pony', sub: 'Meer beweging' },
      kleur: { name: 'Een nieuwe kleur', sub: 'Warm, zoals herfstblad' },
      verras: { name: 'Verras me', sub: 'Jij mag alles bepalen' },
    },
    // the welcome conversation: her line, then what the player can say
    talk: {
      hello: 'Hoi! Ik ben Fenna. Eindelijk even een uurtje voor mezelf.',
      helloR: [['warm', 'Welkom Fenna. Ga lekker zitten.'], ['hair', 'Wat een mooi lang haar heb je.'], ['week', 'Drukke week gehad?']],
      warm: 'Dank je. O, wat zit deze stoel heerlijk.',
      hair: 'Ach, lief. Al drie jaar niet geknipt, eerlijk gezegd.',
      week: 'Achtentwintig kleuters en een lijmpot. Zegt dat genoeg?',
      toWish: 'Ik twijfel al weken wat ik wil. Waar heb jij zin in?',
      wish: {
        recht: 'Doe maar vijf centimeter, mooi recht. Niet te veel, hè?',
        lob: 'Tot mijn schouders. Spannend! Maar ik durf het.',
        laagjes: 'Laagjes en een pony, zodat het beweegt als ik loop.',
        kleur: 'Een warme kleur, met een beetje koper erin. En alleen de puntjes eraf.',
        verras: 'Echt alles? Oké. Ik vertrouw je. Leef je uit!',
      },
      ready: [['go', 'Komt goed, we beginnen.'], ['other', 'Toch liever iets anders']],
      readyGo: 'Fijn. Ik doe mijn ogen al bijna dicht.',
    },
    // her words. Each key is an event in src/game/guest.js
    say: {
      back: ['Hé, waar was je? Ik zit hier nog, hoor.'],
      capeOn: ['Zo, nu ben ik een tent.', 'Lekker zacht, deze cape.'], capeNone: ['Krijg ik geen cape om? Dit is mijn goede trui.'], capeOff: ['Hè, daar ben ik weer.'],
      cold: ['Brr! Dat is fris.', 'Oeh, koud!'], hot: ['Au, dat is echt te heet.'], tempOk: ['Ja, zo. Precies goed.', 'O, dat is een fijne temperatuur.'],
      water: ['Mmm, lekker.', 'Hier kom ik eigenlijk voor.'], lather: ['Je mag hier de hele middag mee doorgaan.', 'Oh, dit is het fijnste stuk.', 'Ik val zo in slaap.'], rinse: ['Heerlijk, dat warme water.'], cond: ['Dat ruikt naar vijgen. Lekker!'], towel: ['Nu ben ik net een natte kat.'],
      dryFoam: ['Volgens mij moet het eerst nat, toch?'],
      tangle: ['Au! Daar zit een knoop.', 'Oei. Zachtjes, alsjeblieft.', 'Au, au. Begin maar bij de punten.'], tangleOk: ['Hé, dat voelde ik niet eens.', 'Jij hebt zachte handen.'], tanglesGone: ['Geen klit meer. Dat lukt mij thuis nooit.'],
      comb: ['Dit is rustgevend.'], part: ['Ja, die scheiding staat me wel.'], clip: ['Ik voel me net een ananas.', 'Mag ik zo naar buiten?'],
      cutFirst: ['Daar gaat hij. Het echte begin.', 'Oké, de eerste knip. Geen weg terug.'], cutFirstBig: ['Daar gaat hij, en meteen een flink stuk!', 'Zo, dat is een echt begin.'], cutMuch: ['Dat scheelt! Mijn hoofd voelt al lichter.', 'Ik hoor het vallen. Spannend.'], cutSmall: ['Dat klinkt mooi, die schaar.', 'Lekker, de dode puntjes eraf.', 'Het voelt nu al lichter.'], cutLarge: ['O! Dat was een flink stuk.', 'Slik. Dat ligt nu op de grond.'], cutLargeOk: ['Weg ermee! Wat een bevrijding.', 'Ha, dat scheelt een kilo.'],
      tooMuch: ['We zeiden toch vijf centimeter?', 'Eh, dat is wel iets meer dan ik dacht.'],
      layers: ['Ik voel het nu al bewegen.'], fringe: ['Ik zie ineens haartjes boven mijn ogen!', 'Een pony! Mijn klas gaat gek doen.'], fringeSide: ['O, die valt zo langs mijn gezicht. Mooi!'], fringeShort: ['O. Die pony is wel heel kort.'], thin: ['Dat scheelt gewicht.'], point: ['Dat kriebelt een beetje.'], clippers: ['Hoeoe, dat trilt!'], clippersBig: ['Dit is echt kort. Wauw. Oké.'],
      uneven: ['Is deze kant iets langer dan die?'],
      mixNatural: ['Mooie tint. Heel zacht.', 'Die past bij mijn ogen, denk je niet?'], mixBold: ['Wat een kleur! Durf ik dat?', 'De kinderen gaan dit geweldig vinden.'], mixBleach: ['Blonderen? Spannend. Doe je voorzichtig?'], paint: ['Het is koud op mijn hoofd!', 'Ik ben benieuwd.'], foil: ['Met al die folie vang ik vast radio op.'], bal: ['Uit de losse hand? Knap.'],
      waitStart: ['Tijd voor een tijdschrift.', 'Mooi, dan drink ik mijn thee op.'], waitLong: ['Moet het echt zo lang?'], colourOk: ['O wauw. Kijk die kleur!', 'Dit is precies waar ik op hoopte.'], colourPatchy: ['Eh, een deel heeft nog de oude kleur. Hoort dat zo?', 'Ik zie twee kleuren. Is dat de bedoeling?'], colourOdd: ['Dat is… niet wat ik in mijn hoofd had. Maar wel bijzonder.'], colourSurprise: ['Ha! Dit had ik zelf nooit gedurfd.'],
      dryer: ['Lekker warm.', 'Ik hoor niks, maar ik geniet!'], tooHot: ['Au, mijn oor wordt warm.'], volume: ['Wat een bos haar ineens!'], curl: ['O, wat een mooie krul.', 'Hij veert!'], wetIron: ['Het sist. Hoort dat zo?'], straight: ['Zo glad als een spiegel.'], tease: ['Hoger mag ook, hoor.'], spray: ['Kuch. Zit goed!'], oil: ['Dat glanst zeg.'],
      neck: ['Haha, dat kietelt!', 'Hihi, mijn nek!'], mirror: ['O, zit het zo van achteren? Dat zie ik nooit.'], spin: ['Woei!'], sweep: ['Zoveel haar… was dat allemaal van mij?'], nothing: ['Dat is hetzelfde als net, geloof ik.'],
      undo: ['Hé, het zit er weer aan. Hoe doe je dat?'],
      poke: ['Kijk maar rustig rond.'],
    },
    visits: [
      { hello: 'Daar ben ik weer! Drie weken zee gehad, en dat zie je.', helloR: [['zee', 'Je straalt.'], ['klit', 'Ik zie vooral knopen.'], ['warm', 'Fijn dat je er weer bent.']], zee: 'Van buiten wel. Mijn haar is één groot vogelnest.', klit: 'Sst. Gisteren zat er nog een schelpje in.', warm: 'Ik heb hier de hele terugreis aan gedacht.', toWish: 'Het zout heeft de punten droog gemaakt. Mogen die eraf? Of heb jij een beter plan?' },
      { hello: 'Morgen is de schoolfoto. Achtentwintig kleuters, en ik in het midden.', helloR: [['foto', 'Dan moet je haar goed zitten.'], ['kleuters', 'Zijn ze er klaar voor?'], ['warm', 'Ga zitten, we maken er iets moois van.']], foto: 'Precies. Vorig jaar had ik mijn ogen dicht en een blaadje in mijn haar.', kleuters: 'Eentje wil alleen met zijn dinosaurus op de foto. Groot gelijk.', warm: 'Graag. Die foto hangt tien jaar in de gang.', toWish: 'Ik zat te denken aan laagjes en een pony. Dan beweegt het een beetje, zelfs op een foto.' },
      { hello: 'Mijn zus trouwt zaterdag! En ik moet een speech houden.', helloR: [['speech', 'Weet je al wat je gaat zeggen?'], ['zus', 'Gefeliciteerd!'], ['warm', 'Dan ga je er stralend bij staan.']], speech: 'De eerste zin: lieve mensen. Daarna wordt het spannend.', zus: 'Dank je! Zij is de rustigste van ons twee. Altijd al.', warm: 'Dat hoop ik. Mijn jurk is groen, trouwens.', toWish: 'Bij dat groen droom ik van een warme kleur. Koper misschien. Wat vind jij?' },
    ],
    small: [
      { q: 'Een leerling vroeg gisteren of ik op school slaap.', r: [['En? Slaap je er?', 'Soms voelt het zo. Achter de knutselkast.'], ['Wat schattig.', 'Hè? Ze bracht ook een kussen mee.']] },
      { q: 'Ga jij nog weg deze zomer?', r: [['Ik blijf lekker hier.', 'Groot gelijk. Deze stad is op zijn mooist in juli.'], ['Naar zee, denk ik.', 'O ja. Zout water en warm zand. Neem me mee!']] },
      { q: 'Zie je dat licht? Dit is het mooiste uur van de dag.', r: [['Daarom heet het hier zo.', 'Gouden Uur. Nu snap ik hem pas!'], ['Jouw haar glanst erin.', 'Stop, straks ga ik blozen.']] },
      { q: 'Vertel eens, knip jij je eigen haar?', r: [['Nooit meer.', 'Haha. Daar zit een verhaal achter.'], ['Alleen mijn pony.', 'Dapper. Bij mij werd dat een ramp in groep zes.']] },
      { q: 'Ik heb straks een etentje. Met iemand.', r: [['Spannend! Wie?', 'De nieuwe muziekleraar. Niet verder vertellen.'], ['Dan maken we het extra mooi.', 'Kijk, daarom kom ik bij jou.']] },
      { q: 'Mijn oma had vroeger ook een salon. Ik rook het meteen toen ik binnenkwam.', r: [['Wat bijzonder.', 'Ja. Haarlak en koffie. Heel gelukkig word ik daarvan.'], ['Knipte zij jou ook?', 'Altijd. Met een bloempot, denk ik nu.']] },
    ],
    // final reaction: built from what was measured
    final: {
      open: { delighted: 'O. Ben ik dat? Wauw!', happy: 'Hé, wat leuk. Echt leuk!', neutral: 'Oké. Even wennen, hoor.', nervous: 'O. Dat is anders dan ik dacht.' },
      lenGood: 'De lengte is precies goed.', lenLess: 'Er mocht van mij nog wel iets meer af.', lenMore: 'Het is een stuk korter dan we zeiden. Dat groeit wel weer.', lenShoulder: 'Precies op mijn schouders. Zo wilde ik het.', lenFreeShort: 'Zo kort heb ik het nog nooit gehad. Ik voel me tien jaar lichter.', lenFreeLong: 'En ik heb mijn lengte nog. Fijn.',
      even: 'En die lijn is kaarsrecht.', missed: 'Hier hangt nog een lange pluk. Voel maar, daar.', uneven: 'De onderkant loopt een beetje speels.', side: 'Deze kant is iets langer, zie je dat?',
      layersYes: 'Kijk hoe het beweegt!', layersNo: 'De laagjes ben je vergeten, geloof ik.', fringeYes: 'En die pony, die maakt het af.', fringeNo: 'Zonder pony vind ik het ook mooi.',
      colourYes: 'Die kleur, {shade}. Alsof de zon erin zit.', colourOther: 'Het is {shade} geworden. Anders dan ik zei, maar ik vind het wat hebben.', colourPatchy: 'Half gekleurd, half niet. Dat heeft niemand anders.', colourNo: 'We zouden nog kleuren, toch? Volgende keer dan.', colourPart: 'En dat {shade} erdoorheen, dat is zo leuk gedaan.', colourFree: '{shade}! Dat had ik nooit zelf bedacht.',
      curl: 'En die krullen dansen gewoon mee.', volume: 'Zoveel volume, dat krijg ik thuis nooit.', smooth: 'Het valt als zijde.', wet: 'Het is alleen nog een beetje nat.', cape: 'Moet de cape om blijven?',
      gentle: 'En je was zo voorzichtig. Ik voelde niks.', rough: 'Mijn hoofd is nog wat gevoelig van het borstelen.', knots: 'Hier achter zit nog een klit, voel maar.', nothing: 'Wacht, er is eigenlijk niets veranderd. Maar het was wel gezellig!',
      end: { delighted: 'Ik kom zeker terug. Dank je wel!', happy: 'Dank je wel. Ik ben er blij mee.', neutral: 'Dank je. Ik ga er even aan wennen.', nervous: 'Dank je. Kunnen we er nog iets aan doen?' },
    },
  } },
};
