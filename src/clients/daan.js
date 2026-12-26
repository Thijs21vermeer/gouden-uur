// Daan Bakker: a cook with short brown hair, stubble and a nose that hangs over hot pans all day. The first man in the chair, and he has never been to a place like this.
// He comes in with grown out hair and gets a barber's cut. The old wishes are cut round, along the shape of his head, like the coils of Zola. The other fields are explained in fenna.js.
import { S, task, p } from '../game/steps.js';
import { roundJudge, barberJudge } from './common.js';
import { barber } from '../game/barber.js';

// stijl: a barber's cut (game/barber.js). top, side, nape: centimetres that stay. fade: where the bare skin ends
const cuts = {
  kuif: { stijl: 'kuif', top: 8, side: 1, nape: 1, fade: 'midden', pasta: 'mat', off: 2 }, midden: { stijl: 'midden', top: 9, side: 1.3, nape: 1.3, fade: 'laag', pasta: 'mat', off: 1 }, opzij: { stijl: 'opzij', top: 8, side: 1, nape: 1, fade: 'laag', pasta: 'glans', off: 2 },
  buzz: { stijl: 'buzz', top: 1, side: 1, nape: 1, fade: 'laag', bold: true, off: 8 }, mullet: { stijl: 'mullet', top: 7, side: 1, fade: 'oor', pasta: 'mat', bold: true, off: 1 },
};

const OLD = ['rond', 'kort', 'kleur', 'verras'];
export default {
  id: 'daan', name: 'Daan', full: 'Daan Bakker', age: 33, job: 'kok', time: '16.00', trait: 'nuchter', treatments: ['huid', 'wenkbrauwen', 'makeup'], hij: true,   // hij: the shared sentences say 'zijn' and 'hem' (salon/hij.js)
  files: { client: 'assets/clients/daan/client.glb', scalp: 'assets/clients/daan/scalp.glb', colliders: 'assets/clients/daan/colliders.json', fields: 'assets/clients/daan/body-fields.bin' },
  look: { skin: '#e8c0a4', hair: '#4a3020', shape: 'short', top: '#33404a' }, cape: null,
  beard: { wang: 2, kin: 2.4, snor: 2.3, bakkebaard: 2.2, dik: .105, dicht: 72, sta: .66, nek: 'los', kleur: [.072, .031, .016], licht: [.27, .115, .050], lichtdeel: .24, schaduw: [.66, .62, .62], glad: 1, kaal: [.66, .387, .278] },   // look/baard.js: a few days old, redder than his head
  hair: { type: 'straight', length: .11, man: { top: .1, side: .056, nape: .088 }, thickness: .7, colour: 'brown' }, knots: 1,
  shape: { c: [0, 1.262, -.012], r: [.102, .118, .112], short: { floor: .02, side: .62, nape: .36 } },   // short: cut by length, at least two centimetres stay on the crown
  tools: { vorm: { vormaf: { def: 2, max: 9 } }, schaar: { soort: { def: 'laagjes' }, laaglang: { min: 2, max: 12, def: 8 } } },
  extra: ['vorm'], hide: ['krultang', 'toupeer'],
  wishes: { ...cuts, rond: { off: 2, strict: true }, kort: { off: 5, stay: 4, bold: true, vormaf: 6 }, kleur: { off: .5, colour: 'warm' }, verras: { off: 1.5, bold: true, free: true, mood: 'surprised' } },
  moods: {},
  steps: [S.welkom, S.cape, S.wassen, { ...S.kleuren, wish: ['kleur', 'verras'] }, ...barber(cuts),
    { ...S.knippen, wish: OLD, cam: 'voor', tools: ['vorm', 'tondeuse', 'kam', 'punten'], keys: ['omtrek', 'omrond', 'strak'], tasks: [task('omtrek', 'vorm'), task('omrond', 'vorm'), task('strak', 'tondeuse', p('strak'), { set: { manier: 'omtrek' } })] },
    { ...S.drogen, wish: OLD, tools: ['fohn', 'kam', 'vingers'], keys: ['fohn'], tasks: S.drogen.tasks.slice(0, 1) }, { id: 'stylen', wish: OLD, cam: 'voor', chat: true, tools: ['wax', 'olie', 'kam', 'haarlak', 'vingers'], keys: ['afwerk'], tasks: [task('afwerk', 'olie')] }, S.afronden],

  visits: [{ hair: { length: .105, man: { top: .095, side: .05, nape: .08 } }, knots: 1, lean: 'opzij' }, { hair: { length: .12, man: { top: .11, side: .06, nape: .11 } }, knots: 2, lean: 'mullet' }, { hair: { length: .11, man: { top: .1, side: .052, nape: .085 } }, knots: 1, lean: 'midden' }],
  judge: barberJudge(roundJudge),

  text: { nl: {
    line: 'Kok, voor het eerst in een salon',
    // what he asks of the work (src/salon/eisen.js): a few of these each visit
    eisen: {
      intro: 'Mijn zus heeft het opgeschreven. Ik lees het maar gewoon voor.', vrij: 'Doe maar wat, chef. Ik eet alles.',
      harten: ['Niet wat er op het briefje stond. Maar ik zat goed.', 'Een paar dingen kloppen. Mijn zus zal het wel zeggen.', 'Bijna alles van het briefje. Netjes, hoor.', 'Het hele briefje. Mijn zus gaat me niet geloven.'],
      huid: [['soort:meeeter', 'Die zwarte puntjes, het zijn er veel'], ['soort:puistje', 'De puistjes weg, dat is het vet'], ['maskerheel', 'Dat velletje in één keer eraf, dat wil ik zien'], ['maskerkleur:kool', 'Het zwarte masker. Niet het roze.'], ['soort:haartje', 'De baardhaartjes die naar binnen groeien']],
      wenkbrauwen: [['nietdunner', 'Niet te dun, het moeten de mijne blijven'], ['los', 'Het stukje in het midden mag weg'], ['geenkleur', 'Geen verf, alsjeblieft'], ['natuurlijk', 'Dat niemand het in de keuken ziet']],
      wimpers: [['geenmascara', 'Geen mascara. Echt niet.'], ['alleenlift', 'Hooguit een beetje omhoog, verder niks'], ['kleur:bruin', 'Als het kleur moet, dan bruin']],
      nagels: [['kort', 'Heel kort, dat moet van de keuringsdienst'], ['geenkunst', 'Niks erop, dat valt in de soep'], ['riem', 'De velletjes netjes, die zijn stuk']],
      haar: [['gewassen', 'Eerst wassen, het ruikt naar friet'], ['kleurvrij', 'Gewoon bruin houden'], ['geenlak', 'Geen spul dat plakt'], ['droog', 'Droog, ik moet straks de vriescel in'], ['fade', 'Van kaal netjes overlopend, geen streep'], ['wax', 'Wax erin, dan blijft het onder de muts']],
      makeup: [['mat', 'Mat graag, onder die lampen glim ik als een eend'], ['kringen', 'De kringen weg, ik slaap in juni weer'], ['naturel', 'Niemand mag zien dat er iets op zit'], ['dier', 'Een tijger, voor het feestje van mijn nichtje'], ['geenlip', 'Van mijn lippen blijf je af, chef']],
    },
    intake: {
      makeup: 'Ik moet op tv met mijn prei. Ze zeggen dat ik glim. En daarna is er nog een kinderfeestje.',
      hello: ['Hoi. Daan. Mijn zus heeft dit voor me geboekt, dus eh, hier ben ik.', 'Dag, Daan. Ik ruik naar ui. Sorry, dat gaat er niet uit.'],
      huid: 'Mijn neus hangt al vijftien jaar boven een frituurpan. Kijk zelf maar.',
      wenkbrauwen: 'Mijn wenkbrauwen groeien naar elkaar toe. Volgens mijn zus mag dat niet.',
      wimpers: 'Mijn wimpers? Heb ik die dan? Nou ja, kijk maar wat je ermee kunt.',
      nagels: 'Mijn handen zijn mijn gereedschap. Netjes graag, en verder niks geks.',
      haar: 'Mijn haar moet onder een koksmuts passen. Dat is de hele opdracht.',
    },
    wishes: {
      kuif: { name: 'Fade met kuif', sub: 'Kaal overlopend, voorkant omhoog' },
      midden: { name: 'Middenscheiding', sub: 'Valt naar twee kanten, zij kort' },
      opzij: { name: 'Lok opzij', sub: 'Scheiding links, nek loopt uit' },
      buzz: { name: 'Buzzcut', sub: 'Eén centimeter, overal' },
      mullet: { name: 'Mullet', sub: 'Fade rond het oor, nek lang' },
      rond: { name: 'Gewoon netjes', sub: 'Twee centimeter eraf, strakke rand' },
      kort: { name: 'Lekker kort', sub: 'Vier centimeter blijft staan' },
      kleur: { name: 'Een beetje warmte', sub: 'Kastanje door zijn bruin' },
      verras: { name: 'Verras me', sub: 'Jij mag alles bepalen' },
    },
    talk: {
      hello: 'Daan. Ik sta normaal om deze tijd uien te snijden. Dit is, eh, rustiger.',
      helloR: [['koken', 'Wat kook je het liefst?'], ['eerst', 'Eerste keer bij ons?'], ['zit', 'Ga lekker zitten.']],
      koken: 'Bouillon. Dat duurt negen uur en niemand mag eraan zitten.',
      eerst: 'Ja. Thuis doet mijn zus het, met de keukenschaar. Dat zie je wel.',
      zit: 'Zitten. Overdag. Dat ik dat nog mag meemaken.',
      sits: ['Ik zat even niks te doen. Rare gewaarwording.', 'Zeg maar, chef.'],
      toWish: 'Kort is makkelijk. Verder heb ik er geen verstand van. Jij?',
      wish: {
        kuif: 'Opscheren aan de zijkant, en vooraan mag het omhoog. Zoals op het plaatje van mijn zus.',
        midden: 'Een scheiding in het midden. De afwasser heeft dat ook, en die is hip.',
        opzij: 'Alles netjes opzij. Als een ober, maar dan met uienlucht.',
        buzz: 'Alles kort. Dan kan die muts ook uit de was.',
        mullet: 'Kort vooraan, lang van achter. Mijn zus heeft tien euro ingezet dat ik het niet durf.',
        rond: 'Twee centimeter eraf en een nette rand. Dan is mijn moeder ook blij.',
        kort: 'Kort. Het is veertig graden in die keuken.',
        kleur: 'Mijn zus zei: doe er eens wat warms doorheen. Dus dat zeg ik dan maar.',
        verras: 'Aan mijn tafel zegt ook iedereen: doe maar wat, chef. Nu jij.',
      },
      ready: [['go', 'Komt goed. Leun maar achterover.'], ['other', 'Toch liever iets anders']],
      readyGo: 'Achterover. Oké. Dat moet ik even oefenen.',
    },
    say: {
      back: ['Daar ben je weer. Ik ben blijven zitten, zoals gezegd.'],
      capeOn: ['Een schort voor je hele lijf. Dat wil ik ook in de keuken.'], capeNone: ['Straks zit het in mijn trui. Heb je een schort voor me?'], capeOff: ['Hé, mijn trui. Die was ik al vergeten.'],
      cold: ['Ho! Dat is spoelwater voor de sla.'], hot: ['Auw. En ik ben wat gewend.'], tempOk: ['Lekker. Badje voor een ei.'],
      water: ['Normaal ben ik degene die afwast.'], lather: ['O. Dit is dus wat mensen bedoelen.', 'Nee, ik slaap niet. Ga maar door.'], rinse: ['Goed afgespoeld, chef.'], cond: ['Een soort boter, maar dan voor je hoofd.'], towel: ['Droogdeppen. Net als een biefstuk.'],
      dryFoam: ['Moet daar geen water bij? Bij deeg wel.'],
      tangle: ['Au. Zit daar een knoop? In dit beetje haar?'], tangleOk: ['Al klaar? Niks van gemerkt.'], tanglesGone: ['Kijk, schoon bord.'],
      comb: ['Mijn oma deed dat vroeger ook zo.'], part: ['Net een schoolfoto.'], clip: ['Waar hou je die aan vast? Knap hoor.'],
      outline: ['Netjes langs de rand. Als een taart.', 'Ik hou mijn hoofd stil. Dat kan ik.'], outlineDone: ['Dat voelt strak. Mooi werk.'], crisp: ['Klinkt als mijn staafmixer.'],
      cutFirst: ['En we zijn begonnen.'], cutFirstBig: ['Zo hé. Dat was meteen een hele hap.'], cutMuch: ['Er ligt meer op de grond dan ik dacht te hebben.'], cutSmall: ['Fijn gesneden. Dat zie ik graag.'], cutLarge: ['Oei. Grof gehakt.'], cutLargeOk: ['Lekker. Weg ermee.'],
      tooMuch: ['Laat je nog wel wat over voor onder de muts?'],
      layers: ['Laagjes. Net lasagne.'], fringe: ['Een pony? Mijn zus gaat dit fotograferen.'], fringeSide: ['Schuin. Heel deftig voor een kok.'], fringeShort: ['Die is wel heel kort. Nou ja, het is een muts.'], thin: ['Uitdunnen. Snap ik. Doe ik met peterselie.'], point: ['Tik tik tik. Bieslook.'], clippers: ['Dat ken ik. Dit is het enige wat ik ken.'], clippersBig: ['Alles eraf? Prima. Scheelt shampoo.'],
      uneven: ['Hier aan de zijkant voel ik nog een plukje.'],
      mixNatural: ['Karamel. Tien minuten op laag vuur.'], mixBold: ['Zo. Rode kool.'], mixBleach: ['Wat doet dat spul? Nee, zeg maar niet.'], paint: ['Koud. Net mayonaise.'], foil: ['Folie! Nou ben ik een gepofte aardappel.'], bal: ['Je kwast alsof je een kip bestrijkt. Netjes.'],
      waitStart: ['Hoe lang op de wekker? Ik ben goed met wekkers.'], waitLong: ['In deze tijd bak ik een brood.'], colourOk: ['Goudbruin. Precies gaar.'], colourPatchy: ['Aan deze kant is het minder gaar.'], colourOdd: ['Dat stond niet op de kaart.'], colourSurprise: ['Ha! Dit durf ik zo de keuken niet in. Of juist wel.'],
      dryer: ['Heteluchtstand. Bekend terrein.'], tooHot: ['Mijn oor bakt aan.'], volume: ['Het rijst!'], curl: ['Een krul. Bij mij. Nou moe.'], wetIron: ['Dat sist. Bij mij is dat een goed teken, hier ook?'], straight: ['Rechter wordt het niet, hoor.'], tease: ['Moet dat nog onder een muts?'], spray: ['Kuch. Bakspray.'], wax: ['Net reuzel. Maar het ruikt beter.', 'Even goed doorroeren, chef.'], oil: ['Olijfolie? Nee? Jammer.', 'Een klein beetje maar. Goed gedoseerd.'],
      neck: ['Haha! Nee! Niet doen! Haha!'], mirror: ['Dus zo zie ik er van achteren uit in de keuken.'], spin: ['Ik word duizelig. Nog een keer.'], sweep: ['Vloer schoon. Zo sluit je een keuken af.'], nothing: ['Is het klaar? Ik zie niks. Dat kan aan mij liggen.'],
      undo: ['Kon dat maar met aangebrande jus.'], poke: ['Ja? Zit er iets?'],
    },
    visits: [
      { hello: 'Ik ben er weer. Uit mezelf, dit keer. Zeg het niet tegen mijn zus.', helloR: [['zelf', 'Dat vind ik een compliment.'], ['zus', 'Ze weet het vast al.']], zelf: 'Is het ook. De afwasser vroeg waar ik geweest was.', zus: 'Ja. Ze weet alles. Ze zit om de hoek koffie te drinken.', toWish: 'Het groeit gewoon door, hè? Zelfde recept als vorige keer?' },
      { hello: 'Er is een recensent geweest. Hij heeft zijn bord leeggegeten.', helloR: [['goed', 'Dat klinkt goed!'], ['wat', 'Wat had hij gekozen?']], goed: 'Hij heeft zelfs met brood nageveegd. Toen moest ik even naar buiten.', wat: 'Prei. Alleen maar prei. Negen uur in de oven.', toWish: 'Het is bloedheet achter die ovens. Zo kort als jij durft.' },
      { hello: 'Ik ga een eigen zaakje beginnen. Zes tafels, meer niet.', helloR: [['naam', 'Hoe gaat het heten?'], ['wauw', 'Wat spannend!']], naam: 'Zes Tafels. Ik ben niet zo van de namen.', wauw: 'Ik slaap er niet van. Dat ruik je, want ik bak dan brood.', toWish: 'Ze willen een foto van me bij de deur. Dus eh, maak er iets van.' },
    ],
    small: [
      { q: 'Wat eet jij als je thuiskomt?', r: [['Boterham met kaas.', 'Ik ook. Vertel het niemand.'], ['Ik kook altijd uitgebreid.', 'Dan kom ik een keer eten.']] },
      { q: 'Is het hier altijd zo stil?', r: [['Meestal wel.', 'Bij mij roept iemand elke tien seconden: achter je!'], ['Zal ik iets roepen?', 'Achter je! Ja. Nu voel ik me thuis.']] },
      { q: 'Ik heb een litteken van een komkommer. Echt gebeurd.', r: [['Hoe dan?', 'De komkommer rolde weg. Het mes niet.'], ['Doet het nog pijn?', 'Alleen als ik komkommer zie.']] },
      { q: 'Mijn oma kookte op gevoel. Eén keer heb ik gevraagd: hoeveel zout?', r: [['Wat zei ze?', 'Tot het goed is. Daar heb ik later een opleiding voor gevolgd.'], ['Klinkt bekend.', 'Ja, jij meet ook niks. Mooi om te zien.']] },
      { q: 'Je hebt goeie handen. Rustig. Had je kok kunnen worden.', r: [['Ik laat alles aanbranden.', 'Dan ben je hier op je plek.'], ['En jij kapper?', 'Met deze worstenvingers? Nee joh.']] },
      { q: 'Dit licht zie ik nooit. Dan sta ik binnen, tussen de pannen.', r: [['Geniet er maar van.', 'Doe ik. Ik zeg er alleen niks over.'], ['Neem een raam in je keuken.', 'Dat schrijf ik op. Een raam.']] },
    ],
    final: {
      open: { delighted: 'Zo hé. Wie is dat? Die mag bij mij aan tafel.', happy: 'Nou. Dat ziet er goed uit, zeg.', neutral: 'Hm. Even proeven, dit.', nervous: 'Eh. Gelukkig heb ik een muts.' },
      lenGood: 'Precies genoeg eraf. Dat heet op smaak.', lenShort: 'Lekker kort! Kom maar op met die ovens.', lenLess: 'Er had nog een plakje af gemogen.', lenMore: 'Dat is korter dan besteld. Maar goed, het groeit terug.', lenFreeShort: 'Korter dan ooit. Voelt goed, zo met mijn hand eroverheen.', lenFreeLong: 'Je hebt er nog wat op laten zitten. Mooi.',
      stijlJa: 'Dat is precies wat er op het plaatje stond.', stijlBijna: 'Het model is er bijna. Nog een beetje kammen.', stijlNee: 'Bovenop zit het anders dan ik zei.', zijNiet: 'De zijkant is nog net zo lang als vanochtend.', zijLang: 'Aan de zijkant voel ik nog lange stukken.',
      fadeJa: 'En hoe dat overloopt. Als een goeie bouillon.', fadeStreep: 'Aan de zijkant zie ik nog een randje.', fadeNee: 'Onderaan had het nog kaler gemogen.', topKort: 'Bovenop is er wel veel af.', topLang: 'Bovenop had er nog wat af gemogen.', topGoed: 'De lengte bovenop is goed.',
      round: 'De rand is strak, helemaal rondom. Vakwerk.', almost: 'Bijna overal strak. Hier nog een kruimeltje.', uneven: 'De rand hobbelt een beetje, als zelfgemaakt brood.', missed: 'Aan deze kant ben je nog niet geweest.', noShape: 'De rand is nog hetzelfde als vanochtend.',
      soft: 'En zacht! Voel eens. Nou ja, dat heb je al gedaan.', layersYes: 'Er zit ineens model in.', fringeYes: 'Zelfs van voren klopt het.', fringeNo: '',
      colourYes: '{Shade}. Mijn zus had gelijk. Dat hoort ze nooit.', colourOther: '{Shade} is het geworden. Niet besteld, wel lekker.', colourPatchy: 'De kleur is hier wat minder doorgebakken.', colourNo: 'Die kleur doen we een andere keer. Of niet.', colourPart: 'Dat {shade} ertussen, dat is het zout.', colourFree: '{shade}! De afwasser laat zijn borden vallen.',
      curl: 'Een slag erin. Ik wist niet dat het kon.', volume: 'Het is twee keer zo hoog. Goed gerezen.', smooth: 'Glad als een goeie saus.', wet: 'Het druipt nog. Even laten uitlekken?', cape: 'Mag ik dit schort houden?',
      gentle: 'En ik heb niks gevoeld. Je hebt zachte handen.', rough: 'Dat trok wel een beetje. Maar ik klaag niet.', knots: 'Achterop zit nog een knoopje, geloof ik.', nothing: 'Volgens mij is er niks af. Wel lekker gezeten.',
      end: { delighted: 'Kom een keer eten. Ik meen het. Dank je.', happy: 'Top. Dank je wel. Ik kom terug.', neutral: 'Bedankt. Ik vraag het straks aan mijn zus.', nervous: 'Kun je er nog iets aan doen? Voor mijn zus het ziet?' },
    },
    tasks: {
      gesprek: 'Praat met Daan en kies samen wat het wordt.', omtrek: 'Sleep langs de gouden lijn en knip zijn haar rond in vorm.', omrond: 'Draai om hem heen en maak de rest net zo kort.', bovenkort: 'Til het haar bovenop op en knip het pluk voor pluk korter.', strak: 'Trek de rand strak met de tondeuse, langs zijn oren en nek.', fohn: 'Föhn zijn korte haar droog. Dat is zo gebeurd.', afwerk: 'Wrijf een beetje olie door zijn haar, dan blijft het zitten.',
    },
  } },
};
