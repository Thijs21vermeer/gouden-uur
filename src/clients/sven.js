// Sven Hoekstra: forest ranger, 47, tall, laugh lines from the wind, grey coming through his fair brown hair. Says little, and then something dry about a badger.
// Worked like Daan: a barber's cut (game/barber.js), or a round shape. The other fields are explained in fenna.js.
import { S, task, p } from '../game/steps.js';
import { roundJudge, barberJudge } from './common.js';
import { barber } from '../game/barber.js';

// stijl: a barber's cut. top, side, nape: centimetres that stay. fade: where the bare skin ends
const cuts = {
  achter: { stijl: 'achter', top: 8, side: 2, nape: 2, fade: 'laag', pasta: 'glans', off: 1 }, opzij: { stijl: 'opzij', top: 6.5, side: 1.5, nape: 1.5, fade: 'laag', pasta: 'mat', off: 2 },
  voren: { stijl: 'voren', top: 5, side: 1.2, nape: 1.2, fade: 'midden', pasta: 'mat', off: 4 }, buzz: { stijl: 'buzz', top: 1.2, side: 1, nape: 1, fade: 'laag', bold: true, off: 9 },
};
const OLD = ['rond', 'kort', 'zilver', 'verras'];

export default {
  id: 'sven', name: 'Sven', full: 'Sven Hoekstra', age: 47, job: 'boswachter', time: '15.15', trait: 'droog en rustig', treatments: ['huid', 'haar', 'makeup'], hij: true,
  files: { client: 'assets/clients/sven/client.glb', scalp: 'assets/clients/sven/scalp.glb', colliders: 'assets/clients/sven/colliders.json', fields: 'assets/clients/sven/body-fields.bin' },
  aard: { op: 0, scheef: -1.5, lach: .75 },   // dry: it takes a lot before he smiles (look/living.js)
  look: { skin: '#dfb399', hair: '#8a7a68', shape: 'short', top: '#26344f' }, cape: null,
  beard: { wang: 4.4, kin: 6, snor: 5.4, bakkebaard: 4, dik: .105, dicht: 72, krul: .10, sta: .80, nek: 'strak', kleur: [.046, .040, .036], licht: [.145, .115, .088], lichtdeel: .14, grijs: [.62, .60, .57], grijswang: .58, grijskin: .86, schaduw: [.60, .61, .63], grond: [.070, .064, .060, .55], glad: 1, kaal: [.58, .312, .200] },   // look/baard.js: lengths in mm
  hair: { type: 'straight', length: .1, man: { top: .094, side: .046, nape: .046 }, thickness: .62, colour: [.098, .083, .069], grey: .03 }, knots: 1,
  shape: { c: [0, 1.262, -.012], r: [.103, .120, .114], short: { floor: .02, side: .62, nape: .36 } },
  tools: { vorm: { vormaf: { def: 2, max: 9 } }, schaar: { soort: { def: 'laagjes' }, laaglang: { min: 2, max: 13, def: 9 } } },
  extra: ['vorm'], hide: ['krultang', 'toupeer'],
  wishes: { ...cuts, rond: { off: 2, strict: true }, kort: { off: 6, stay: 5, bold: true, vormaf: 6 }, zilver: { off: 1, colour: 'cool' }, verras: { off: 2, bold: true, free: true, mood: 'surprised' } },
  moods: {},
  steps: [S.welkom, S.cape, S.wassen, { ...S.kleuren, wish: ['zilver', 'verras'] }, ...barber(cuts),
    { ...S.knippen, wish: OLD, cam: 'voor', tools: ['vorm', 'tondeuse', 'kam', 'punten'], keys: ['omtrek', 'omrond', 'strak'], tasks: [task('omtrek', 'vorm'), task('omrond', 'vorm'), task('strak', 'tondeuse', p('strak'), { set: { manier: 'omtrek' } })] },
    { ...S.drogen, wish: OLD, tools: ['fohn', 'kam', 'vingers'], keys: ['fohn'], tasks: S.drogen.tasks.slice(0, 1) }, { id: 'stylen', wish: OLD, cam: 'voor', chat: true, tools: ['wax', 'olie', 'kam', 'haarlak', 'vingers'], keys: ['afwerk'], tasks: [task('afwerk', 'olie')] }, S.afronden],

  visits: [{ hair: { length: .096, man: { top: .09, side: .046, nape: .052 } }, knots: 1, lean: 'opzij' }, { hair: { length: .108, man: { top: .102, side: .058, nape: .066 } }, knots: 2, lean: 'voren' }, { hair: { length: .1, man: { top: .094, side: .052, nape: .058 } }, knots: 1, lean: 'achter' }],
  judge: barberJudge(roundJudge),

  text: { nl: {
    line: 'Boswachter, met dennennaalden in zijn kraag',
    // what he asks of the work (src/salon/eisen.js): a few of these each visit
    eisen: {
      intro: 'Ik heb het op de achterkant van een plattegrond gezet.', vrij: 'Ga je gang. Ik loop ook altijd zonder pad.',
      harten: ['We zijn een beetje verdwaald. Maar het uitzicht was goed.', 'Ongeveer de helft gevonden. Dat is al wat.', 'Bijna het hele rondje gelopen. Mooi.', 'Alles gezien wat ik wilde zien. Dat gebeurt zelden.'],
      huid: [['soort:puistje', 'Die plekken, dat is van de wind'], ['maskerkleur:munt', 'Het groene masker, dan ziet de vos me niet'], ['soort:gerst', 'Die witte korrels onder mijn ogen'], ['soort:meeeter', 'De zwarte puntjes. Dat is geen aarde, zegt mijn vrouw'], ['alle', 'Alles nakijken, ook de rand']],
      wenkbrauwen: [['nietdunner', 'Dik laten, daar blijft de regen op liggen'], ['los', 'Die ene lange, die mag weg'], ['geenkleur', 'Grijs is ook een kleur'], ['natuurlijk', 'Laat het een beetje wild']],
      wimpers: [['geenmascara', 'Geen mascara, ik schrik de reeën al genoeg af'], ['alleenlift', 'Een tikje omhoog, voor het vogels kijken'], ['stijl:natuurlijk', 'Natuurlijk. Dat is mijn vak']],
      nagels: [['kort', 'Kort, anders zit het bos eronder'], ['geenkunst', 'Zonder versiering, graag'], ['riem', 'De velletjes, die zijn stuk van het hout'], ['kleur:nude', 'Als het moet, dan de kleur van een beuk']],
      haar: [['wax', 'Een beetje wax, het waait altijd'], ['fade', 'De zijkant mooi laten overlopen'], ['gewassen', 'Goed wassen, er zit bos in'], ['kleurvrij', 'Dat grijs heb ik verdiend'], ['droog', 'Droog graag, ik moet nog naar buiten']],
      makeup: [['naturel', 'Zo dat de hond me nog herkent'], ['mat', 'Mat. Glimmen doen kikkers al'], ['kringen', 'De wallen weg, ik heb vannacht op een uil gewacht'], ['dier', 'Een vos of een tijger, voor de kinderen in het bos'], ['geenglitter', 'Geen glitter. Dat vinden ze over honderd jaar nog']],
    },
    intake: {
      makeup: 'Er komt een filmploeg in het bos. Voor de das, maar ik moet er ook bij staan.',
      hello: ['Dag. Sven. Mijn schoenen staan buiten, die waren niet te redden.', 'Goedemiddag. Het is hier stil. Dat bevalt me.'],
      huid: 'Vijfentwintig jaar wind en regen. Kijk maar wat er nog van over is.',
      wenkbrauwen: 'Er zitten er een paar bij die hun eigen weg gaan. Dat snap ik, maar toch.',
      wimpers: 'Mijn wimpers. Daar heb ik in zevenenveertig jaar nog nooit over nagedacht.',
      nagels: 'Hier zit een halve boom onder. Een eik, denk ik.',
      haar: 'Het waait bij mij altijd achterover. Laten we doen alsof dat de bedoeling is.',
    },
    wishes: {
      achter: { name: 'Achterover', sub: 'Lang bovenop, glad naar achteren' },
      opzij: { name: 'Zijscheiding', sub: 'Klassiek, zijkant loopt uit' },
      voren: { name: 'Kort naar voren', sub: 'Vijf centimeter, zijkant strak' },
      buzz: { name: 'Heel kort', sub: 'Ruim een centimeter, overal' },
      rond: { name: 'Gewoon netjes', sub: 'Twee centimeter eraf, strakke rand' },
      kort: { name: 'Zomerkort', sub: 'Vijf centimeter blijft staan' },
      zilver: { name: 'Zilver', sub: 'Een koele glans door het grijs' },
      verras: { name: 'Verras me', sub: 'Jij mag alles bepalen' },
    },
    talk: {
      hello: 'Sven. Ik praat meer met bomen dan met mensen. Bomen vallen je niet in de rede.',
      helloR: [['bos', 'Hoe is het in het bos?'], ['beest', 'Wat heb je vandaag gezien?'], ['stil', 'Stil zijn mag hier ook.']],
      bos: 'Nat. Zo hoort het. Alleen de wandelaars klagen.',
      beest: 'Een das. Hij keek naar mij, ik keek naar hem. Toen gingen we allebei door.',
      stil: 'Kijk. Dan komen we er wel uit, samen.',
      sits: ['Ik zat te luisteren. Je hebt hier een mus op het dak.', 'Rustig aan. Een eik doet er honderd jaar over.'],
      toWish: 'Mijn vrouw zegt dat ik eruitzie als het bos na een storm. Kun je daar iets aan doen?',
      wish: {
        achter: 'Naar achteren, zoals de wind het al jaren wil. Maar dan expres.',
        opzij: 'Een nette scheiding. Mijn vader had dat ook, en die was notaris.',
        voren: 'Kort, en naar voren. Dan hangt er niks meer voor mijn verrekijker.',
        buzz: 'Alles kort. Net als het gras in mei.',
        rond: 'Gewoon snoeien. Twee centimeter en een nette rand.',
        kort: 'Een stuk korter, voor de zomer. Er zitten teken in het gras.',
        zilver: 'Het grijs is er toch. Laat het dan maar mooi grijs zijn. Zilver, zeg maar.',
        verras: 'Ik loop al heel mijn leven zonder kaart. Zeg jij het maar.',
      },
      ready: [['go', 'Komt goed. Ga maar zitten kijken.'], ['other', 'Toch liever iets anders']],
      readyGo: 'Dat kan ik. Urenlang.',
    },
    say: {
      back: ['Je bent er weer. Ik heb me niet bewogen. Oefening.'],
      capeOn: ['Een schuiltent. Goed bezig.'], capeNone: ['Heb je iets om over me heen te hangen? Deze trui is van mijn vrouw.'], capeOff: ['Zo. Weer onder de blote hemel.'],
      cold: ['Fris. Net het ven in maart.'], hot: ['Te warm. Daar zou een kikker van weglopen.'], tempOk: ['Dit is goed. Augustus.'],
      water: ['Ik kan de geluiden onderscheiden. Dit is een lichte bui.'], lather: ['Zo voelt een hond zich, denk ik. Nu snap ik hem.', 'Hier zou ik voor stilstaan.'], rinse: ['De beek loopt langs mijn oor.'], cond: ['Zacht. Als mos.'], towel: ['Droog. Dank je.'],
      dryFoam: ['Zonder regen groeit er niks. Eerst water.'],
      tangle: ['Au. Daar zat een braamstruik.', 'Een klit. Of een nestje. Kijk even goed.'], tangleOk: ['Dat ging vanzelf. Knap.'], tanglesGone: ['Het pad is weer vrij.'],
      comb: ['Kammen. Dat deed mijn moeder, voor de schoolfoto.'], part: ['Recht als een brandgang.'], clip: ['Handig. Die nemen wij voor de lijn.'],
      outline: ['Volg de rand maar. Ik blijf staan.', 'Zo doe ik de heg ook.'], outlineDone: ['Netjes afgezet.'], crisp: ['Klinkt als een bij, maar dan een drukke.'],
      cutFirst: ['Eerste tak eraf.'], cutFirstBig: ['Zo. Dat was een hele stam.'], cutMuch: ['Nu zie je het licht er weer doorheen.'], cutSmall: ['Beetje bij beetje. Goed snoeien heet dat.'], cutLarge: ['Dat was geen snoeien, dat was kappen.'], cutLargeOk: ['Weg ermee. Het groeit terug.'],
      tooMuch: ['Laat er een paar staan, voor de vogels.'],
      layers: ['Laagjes, net als bladeren in november.'], fringe: ['Een pony. Als een Schotse hooglander.'], fringeSide: ['Schuin. Zo waait het bij ons ook.'], fringeShort: ['Dat is wel heel kort gemaaid.'], thin: ['Uitdunnen. Doe ik elke winter, met dennen.'], point: ['Tik, tik. Een boomklever.'], clippers: ['Dat ding maakt minder lawaai dan het mijne.'], clippersBig: ['Alles eraf? Kale plek. Mag best.'],
      uneven: ['Links staat het nog hoger, geloof ik.'],
      mixNatural: ['De kleur van boomschors. Goed gekozen.'], mixBold: ['Dat zie je alleen bij paddenstoelen. Die eet je niet.'], mixBleach: ['Dat ruikt niet naar bos.'], paint: ['Koud en nat. Vertrouwd.'], foil: ['Dat hangen wij in de kersenboom, tegen de spreeuwen.'], bal: ['Mooi gelijkmatig. Als eerste sneeuw.'],
      waitStart: ['Wachten kan ik. Ik heb eens zes uur op een ijsvogel gezeten.'], waitLong: ['Zelfs de ijsvogel was sneller.'], colourOk: ['Zilver. Net rijp op een tak.'], colourPatchy: ['Hier is het nog een beetje kaal bos.'], colourOdd: ['Dat staat niet in mijn vogelgids.'], colourSurprise: ['Ha. De hond gaat blaffen.'],
      dryer: ['Zuidenwind, kracht vier.'], tooHot: ['Pas op, bosbrand bij mijn oor.'], volume: ['Dat is een flinke kruin.'], curl: ['Een krul. Net een varen.'], wetIron: ['Dat sist. Nat hout doet dat ook.'], straight: ['Recht als een spar.'], tease: ['Nu kan er een lijster in broeden.'], spray: ['Mist.'], wax: ['Net hars. Maar dan plakt het minder.', 'Hou je het tegen windkracht zes?'], oil: ['Een beetje glans. Als nat blad.'],
      neck: ['Ho! Daar. Ik dacht dat het een spin was.'], mirror: ['Dus dat zien de reeën van mij.'], spin: ['Ik wist even niet waar het noorden was.'], sweep: ['Laat het liggen, zeg ik altijd. Maar dit is een vloer.'], nothing: ['Is er iets gebeurd? Ik heb wel lekker gezeten.'],
      undo: ['Dat lukt bij een boom nooit.'], poke: ['Ja. Ik ben er nog.'],
    },
    visits: [
      { hello: 'De das is terug. Met drie jongen.', helloR: [['lief', 'Drie! Wat lief.'], ['naam', 'Hebben ze een naam?']], lief: 'Lief wel. Ze hebben mijn boterhammen opgegeten.', naam: 'Nee. Dat doe ik niet. Eén heet Gerrit.', toWish: 'Het haar is weer dichtgegroeid. Kun je er een net pad in maken?' },
      { hello: 'Ik ben op de radio geweest. Over eikels.', helloR: [['luister', 'Dat heb ik gemist!'], ['spannend', 'Vond je het spannend?']], luister: 'Geeft niet. Ik zei vooral niks. Dat vonden ze sterk.', spannend: 'Alleen dat rode lampje. Ik dacht steeds dat het een vos was.', toWish: 'Het wordt zomer. Kort graag, en niks meer voor mijn ogen.' },
      { hello: 'Mijn vrouw en ik zijn vijfentwintig jaar samen, zaterdag.', helloR: [['gefeliciteerd', 'Gefeliciteerd, allebei!'], ['feest', 'Komt er een feest?']], gefeliciteerd: 'Dank je. Ze heeft veel geduld, net als een beuk.', feest: 'We gaan wandelen. In een ánder bos. Dat is al heel wat.', toWish: 'Ze houdt ervan als het naar achteren zit. Maak er iets moois van.' },
    ],
    small: [
      { q: 'Weet je hoe oud een eik wordt?', r: [['Honderd jaar?', 'Dan is hij net volwassen. Een beetje zoals ik.'], ['Ouder dan ik, hoop ik.', 'Zeker. En hij gaat nooit naar de kapper.']] },
      { q: 'Er hangt altijd iemand de lampjes op in mijn bos. Kabouterlampjes.', r: [['Haal je ze weg?', 'Dat zou moeten. Maar ik loop altijd net de andere kant op.'], ['Wie doet dat?', 'Ik heb een vermoeden. Hij is zes en heeft een step.']] },
      { q: 'Hoor je dat? Buiten. Dat is een roodborst.', r: [['Wat zegt hij?', 'Ga weg. Dat zeggen ze bijna allemaal.'], ['Ik hoor alleen de föhn.', 'Die zingt ook aardig. Eén toon, wel.']] },
      { q: 'Mensen vragen altijd of ik niet bang ben, alleen in het donker.', r: [['En? Ben je dat?', 'Nee. In het donker zie je juist de meeste ogen.'], ['Ik zou dat wel zijn.', 'Neem dan een krentenbol mee. Helpt altijd.']] },
      { q: 'Ik snoei al vijfentwintig jaar. Jij doet het met meer gevoel.', r: [['Het is gewoon haar.', 'En een boom is gewoon hout, zeker. Nee hoor.'], ['Dank je, Sven.', 'Graag. Ik zeg dat niet snel.']] },
      { q: 'Zou jij in een bos kunnen wonen?', r: [['Dat lijkt me heerlijk.', 'Tot het oktober is en de muizen komen.'], ['Is er wel koffie?', 'In een thermosfles. Vanaf vijf uur.']] },
    ],
    final: {
      open: { delighted: 'Nou. Daar staat een heel andere kerel.', happy: 'Kijk aan. Netjes onderhouden.', neutral: 'Hm. Even van een afstandje kijken.', nervous: 'Tja. Er is flink gekapt, zie ik.' },
      lenGood: 'Precies goed gesnoeid.', lenShort: 'Lekker kort. Daar kan de zomer in.', lenLess: 'Er had nog een taaie tak af gemogen.', lenMore: 'Dat is wat dieper gekapt dan ik zei. Groeit terug.', lenFreeShort: 'Zo kort. Ik voel de wind weer.', lenFreeLong: 'Je hebt de kroon laten staan. Verstandig.',
      stijlJa: 'Zo bedoelde ik het. De wind had het niet beter gekund.', stijlBijna: 'Het gaat de goede kant op. Nog een beetje kammen.', stijlNee: 'Dit is een ander pad dan we hadden afgesproken.', zijNiet: 'De zijkant is nog net zo wild als vanochtend.', zijLang: 'Aan de zijkant staat het nog hoog.',
      fadeJa: 'Dat loopt over als mist op het veld.', fadeStreep: 'Er zit nog een randje aan de zijkant. Als een maaistreep.', fadeNee: 'Onderaan had het korter gemogen.', topKort: 'Bovenop is er wel veel gekapt.', topLang: 'Bovenop mocht er nog wat af.', topGoed: 'Bovenop is het precies goed.',
      round: 'Een strakke rand, helemaal rond. Vakwerk.', almost: 'Bijna overal recht. Daar staat nog een sprietje.', uneven: 'De rand golft een beetje. Als een bospad.', missed: 'Die kant heb je nog niet gehad.', noShape: 'De rand is nog zoals hij was.',
      soft: 'En zacht. Als een jonge das, zeggen ze.', layersYes: 'Er zit weer lucht in. Dat is goed voor alles.', fringeYes: 'Van voren klopt het ook.', fringeNo: '',
      colourYes: '{Shade}. Zo ziet een beuk er in de winter uit. Mooi.', colourOther: '{Shade} is het geworden. De natuur doet ook wat ze wil.', colourPatchy: 'De kleur is hier wat ijler.', colourNo: 'De kleur mag een ander seizoen.', colourPart: 'Dat {shade} ertussen, dat is het licht door de takken.', colourFree: '{shade}! Ze zien me nu vanaf de uitkijktoren.',
      curl: 'Een golf erin. Gek. Wel aardig.', volume: 'Dat is hoog. Ik moet bukken voor de takken.', smooth: 'Glad als een otter.', wet: 'Het druipt nog. Ik ben het gewend, maar toch.', cape: 'Mag het tentje af?',
      gentle: 'Ik heb niks gevoeld. Je zou een nest kunnen verplaatsen.', rough: 'Dat trok een beetje. Bramen zijn erger.', knots: 'Achterop zit nog een klit, denk ik.', nothing: 'Er is niks af, geloof ik. Wel fijn gezeten.',
      end: { delighted: 'Kom een keer langs. Dan laat ik je de das zien. Dank je.', happy: 'Dank je wel. Ik loop het laatste stuk zonder muts.', neutral: 'Bedankt. Ik vraag het de hond.', nervous: 'Kun je nog iets bijplanten? Zaterdag is het feest.' },
    },
    tasks: {
      gesprek: 'Praat met Sven en kies samen wat het wordt.', omtrek: 'Sleep langs de gouden lijn en knip zijn haar rond in vorm.', omrond: 'Draai om hem heen en maak de rest net zo kort.', bovenkort: 'Til het haar bovenop op en knip het pluk voor pluk korter.', strak: 'Trek de rand strak met de tondeuse, langs zijn oren en nek.', fohn: 'Föhn zijn haar droog, met de wind mee naar achteren.', afwerk: 'Wrijf een beetje olie door zijn haar, dan krijgt het grijs glans.',
    },
  } },
};
