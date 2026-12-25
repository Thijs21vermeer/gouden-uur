// Gouden Uur on a phone: every file comes from the phone itself once it has been fetched, so that the game opens at once and also without internet.
// tel/bijwerk.js fetches the files and writes down which version is complete. Here is only decided what to hand out. A new version starts with the next opening of the game, never in the middle of one.
//   cache "gu-bestanden":  _b/<hash>  the files themselves, kept by content, so a new version only brings what changed      _nu  the version in use      _klaar  a version that is complete and waits
const BAK = 'gu-bestanden', LETTERS = 'gu-letters', HIER = new URL('./', self.location).href, bij = n => HIER + n;
let nu = null;
const lees = async n => { const r = await (await caches.open(BAK)).match(bij(n)); return r ? r.json() : null; };
const schrijf = async (n, o) => (await caches.open(BAK)).put(bij(n), new Response(JSON.stringify(o), { headers: { 'Content-Type': 'application/json' } }));

/** The game is being opened: a version that is ready takes over, and what only the old one needed goes. */
async function open() {
  const bak = await caches.open(BAK), klaar = await lees('_klaar'); nu = await lees('_nu');
  if (klaar && klaar.versie !== nu?.versie) { nu = klaar; await schrijf('_nu', nu); const hou = new Set(Object.values(nu.bestanden).map(b => bij('_b/' + b[0]))); for (const r of await bak.keys()) if (r.url.startsWith(bij('_b/')) && !hou.has(r.url)) await bak.delete(r); }
  return nu;
}
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' && e.request.method !== 'HEAD') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return e.respondWith(letters(e.request));
  if (!u.href.startsWith(HIER) || u.pathname.endsWith('/versie.json') || u.pathname.endsWith('/sw.js') || u.searchParams.has('_vers') || u.href.startsWith(HIER + '_')) return; e.respondWith(geef(e.request, u));
});
async function geef(vraag, u) {
  const blad = vraag.mode === 'navigate'; if (blad) await open(); else nu ||= await lees('_nu'); const pad = decodeURI(u.pathname.slice(new URL(HIER).pathname.length)) || 'index.html', b = nu?.bestanden[pad];
  if (b) { const r = await (await caches.open(BAK)).match(bij('_b/' + b[0])); if (r) return vraag.method === 'HEAD' ? new Response(null, { headers: r.headers }) : r; }
  if (nu && !b && !blad) return new Response('', { status: 404 });   // the game asks for things that may not be there: answered here, also without internet
  return fetch(vraag);
}
/** The two fonts: kept as well, so that the pages look the same without internet. */
async function letters(vraag) { const c = await caches.open(LETTERS), was = await c.match(vraag); if (was) return was; const r = await fetch(vraag); if (r.ok || r.type === 'opaque') c.put(vraag, r.clone()); return r; }
