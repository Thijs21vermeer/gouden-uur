// Puts the game on the phone and keeps it up to date. Only on the page on the internet, where versie.json lies beside index.html and names every file with its hash: the Mac app does the same in app/bijwerk.swift.
// First time: a line at the bottom of the start page tells how far it is; the game can be played meanwhile. Later: only what changed is fetched, in silence, and the next opening has it.
// Only when it was opened from the home screen: an iPhone keeps that apart from Safari, so what Safari fetched would have to be fetched again. In Safari the line says how to put it on the home screen.
import { AANRAAK } from './telefoon.js';

const BAK = 'gu-bestanden', TEGELIJK = 6, basis = new URL('./', document.baseURI).href, bij = n => basis + n, WEB = /^https?:$/.test(location.protocol) && 'serviceWorker' in navigator && 'caches' in globalThis;
export const stand = { deel: 1, bezig: false, compleet: false, nieuw: null, fout: null }; const horen = new Set();
/** f(stand) at every change; at once as well. */
const om = (() => { try { return parent !== self && !!parent.__liggend; } catch { return false; } })(), los = () => !!navigator.standalone || om || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || new URLSearchParams(location.search).has('los');
export const volg = f => { horen.add(f); f(stand); return () => horen.delete(f); }; const meld = o => { Object.assign(stand, o); for (const f of horen) f(stand); };
const uit = async (bak, n) => { const r = await bak.match(bij(n)); return r ? r.json() : null; }, zet = (bak, n, o) => bak.put(bij(n), new Response(JSON.stringify(o), { headers: { 'Content-Type': 'application/json' } }));

const SOORT = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', svg: 'image/svg+xml', glb: 'model/gltf-binary', bin: 'application/octet-stream', woff2: 'font/woff2' };
async function haal(bak, pad, [hash, maat]) {
  for (let keer = 0; ; keer++) try {
    const r = await fetch(bij(encodeURI(pad)) + '?_vers=' + hash, { cache: 'no-store' }); if (!r.ok) throw new Error(r.status + ' ' + pad); const b = await r.arrayBuffer();
    const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 24); if (h !== hash) throw new Error('andere inhoud: ' + pad);   // the site is just being changed: this version is not completed
    return await bak.put(bij('_b/' + hash), new Response(b, { headers: { 'Content-Type': SOORT[pad.split('.').pop()] || 'application/octet-stream', 'Content-Length': String(maat) } }));
  } catch (e) { if (keer >= 3 || /andere inhoud/.test(e.message) || e.name === 'QuotaExceededError') throw e; await new Promise(r => setTimeout(r, 1500 * 2 ** keer)); }
}
let loopt = null, laatst = 0;
/** Somebody is playing: then only small things come in, one by one. Fetching, checking and keeping ten megabytes at a time made the picture stutter, and took the room the salon needs. */
const speelt = () => { const c = document.getElementById('load'); return !!c && (c.hidden || c.classList.contains('out') || c.dataset.page !== 'start'); }, even = ms => new Promise(r => setTimeout(r, ms));
/** Is there something newer? Then fetch it. Never two at the same time. */
export function kijk() { if (!WEB || !los()) return Promise.resolve(); return loopt ||= werk().catch(e => { console.warn('[bijwerk]', e.message); meld({ bezig: false, fout: e.name === 'QuotaExceededError' ? 'vol' : navigator.onLine ? 'net' : 'uit' }); }).finally(() => { loopt = null; laatst = performance.now(); }); }
async function werk() {
  await navigator.serviceWorker.register(bij('sw.js'), { updateViaCache: 'none' }); const bak = await caches.open(BAK), nu = await uit(bak, '_nu'), klaar = await uit(bak, '_klaar'); meld({ compleet: !!(nu || klaar), fout: null, versie: nu?.versie });
  const r = await fetch(bij('versie.json') + '?_vers=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('versie.json ' + r.status); const V = await r.json(); if (V.versie === (klaar || nu)?.versie) return meld({ deel: 1, bezig: false, nieuw: klaar && klaar.versie !== nu?.versie ? klaar.versie : null });
  const er = new Set((await bak.keys()).map(q => q.url)), alles = Object.entries(V.bestanden), mist = alles.filter(([, b]) => !er.has(bij('_b/' + b[0]))), som = mist.reduce((s, [, b]) => s + b[1], 0); let gedaan = 0; meld({ bezig: true, deel: 0, bytes: som });
  // small things first, then the salon, then the clients: whoever starts to play meanwhile has the most use of that
  mist.sort((a, b) => /clients/.test(a[0]) - /clients/.test(b[0]) || a[1][1] - b[1][1]); const rij = mist[Symbol.iterator](); let stuk = null;
  await Promise.all(Array.from({ length: TEGELIJK }, async (_, i) => { for (const [pad, b] of rij) { while (!stuk && speelt() && (i > 0 || b[1] > 1.5e6)) await even(1500); if (stuk) return; if (speelt()) await even(400); try { await haal(bak, pad, b); } catch (e) { stuk ||= e; return; } gedaan += b[1]; meld({ deel: som ? gedaan / som : 1 }); } })); if (stuk) throw stuk;
  await zet(bak, '_klaar', V); navigator.storage?.persist?.().catch(() => {}); meld({ bezig: false, deel: 1, compleet: true, nieuw: nu ? V.versie : null });
}

if (WEB) {
  addEventListener('load', () => setTimeout(kijk, 600)); if (document.readyState === 'complete') setTimeout(kijk, 600);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && performance.now() - laatst > 6e5) kijk(); }); addEventListener('online', () => kijk());
}
/** The Mac app fetches by itself (app/bijwerk.swift) and says here that a new version is ready. */
window.__nieuw = v => meld({ compleet: true, nieuw: v });

// the line on the start page
{
  const s = document.createElement('style'); s.textContent = `.bijwerk{position:fixed;right:calc(18px + var(--vr,0px));bottom:calc(12px + var(--vb,0px));z-index:31;display:flex;align-items:center;gap:12px;max-width:min(500px,calc(100vw - 110px));padding:9px 16px;border-radius:18px;background:rgba(52,19,29,.86);color:#f6e3cf;font:500 14px/1.3 Figtree,system-ui,sans-serif}
.bijwerk[hidden]{display:none}.bijwerk i{flex:none;width:90px;height:5px;border-radius:3px;background:rgba(246,227,207,.22);overflow:hidden}.bijwerk i::after{content:"";display:block;height:100%;width:var(--d,0%);background:#f4cd84;border-radius:3px;transition:width .3s}.bijwerk.vol i{display:none}
.bijwerk svg{width:15px;height:18px;vertical-align:-3px;fill:none;stroke:#f4cd84;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.bijwerk button{flex:none;min-height:40px;margin:-6px -8px -6px 0;padding:0 14px;border:0;border-radius:14px;background:#f4cd84;color:#3a1620;font:inherit;font-weight:600}
html.tel .bijwerk{right:calc(10px + var(--vr,0px));bottom:7px;padding:4px 14px;min-height:28px;max-width:min(560px,calc(100vw - 150px));font-size:13px}html.tel .bijwerk button{min-height:32px;margin:-2px -12px -2px 0;border-radius:15px;position:relative}html.tel .bijwerk button::after{content:"";position:absolute;inset:-8px -8px -6px}`; document.head.append(s);
  const d = document.createElement('div'); d.className = 'bijwerk'; d.hidden = true; d.setAttribute('role', 'status'); d.innerHTML = '<i></i><span></span>'; document.body.append(d); const zin = d.lastChild, cover = document.getElementById('load');
  const DEEL = '<svg viewBox="0 0 16 20"><path d="M5 7H3v11h10V7h-2M8 12V2M5 5l3-3 3 3"/></svg>', iOS = AANRAAK && (/iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
  // the link is opened with the phone upright: there the page that asks to turn it says first how to put the game on the home screen
  const D = document.querySelector('.draai'); if (WEB && iOS && !los() && D) D.innerHTML = `<b>Gouden Uur</b><span>Zet het spel op je beginscherm, dan speel je schermvullend en ook zonder internet.</span><ol><li>Tik onderin op <em>•••</em> en dan op <em>Deel ${DEEL}</em></li><li>Tik op <em>Toon meer</em> en dan op <em>Zet op beginscherm</em></li><li>Open <em>Gouden Uur</em> vanaf je beginscherm</li></ol><span class="klein">Eerst even proberen? Draai je telefoon.</span>`;
  volg(({ bezig, deel, bytes, fout, compleet, nieuw }) => {
    const mb = Math.round((bytes || 0) / 1e6), start = !cover.hidden && !cover.classList.contains('out') && cover.dataset.page === 'start'; let t = '';
    if (WEB && !los()) t = iOS ? `Speel vanaf je beginscherm: tik op Deel ${DEEL}, dan op Toon meer en Zet op beginscherm.` : '';
    else if (nieuw) t = 'Nieuwe versie staat klaar';
    else if (fout && !compleet) t = fout === 'vol' ? 'Je telefoon is te vol. Maak ongeveer 300 MB vrij en open het spel opnieuw.' : 'Geen goede verbinding. Opslaan op je telefoon gaat straks vanzelf verder.';
    else if (bezig && !compleet) t = `Spel op je telefoon zetten: ${Math.round(deel * mb)} van ${mb} MB`;
    if (zin.innerHTML !== t) zin.innerHTML = t; d.hidden = !t || !start; d.classList.toggle('vol', !bezig || compleet); d.style.setProperty('--d', deel * 100 + '%'); d.querySelector('button')?.remove();
    if (nieuw) { const b = document.createElement('button'); b.textContent = 'Openen'; b.onclick = () => (globalThis.webkit?.messageHandlers?.opnieuw ? webkit.messageHandlers.opnieuw.postMessage(0) : (om ? parent : self).location.reload()); d.append(b); }
  });
  new MutationObserver(() => meld({})).observe(cover, { attributes: true, attributeFilter: ['class', 'hidden', 'data-page'] });
}
