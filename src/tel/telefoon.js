// Is this a phone? Everything that differs on one hangs on this, so that the Mac never notices.
//   AANRAAK   fingers instead of a mouse (phone or tablet)      TELEFOON   and a small screen as well
//   <html class="aanraak tel">  and the style sheets of src/tel, which are only fetched here      --vl --vr --vt --vb: how far the notch and the bar at the bottom reach into the picture
// The game is played lying: standing up a page asks to turn the phone. ?telefoon=1 or 0 decides by hand; the proof app counts as a phone when its window is as low as one.
const q = new URLSearchParams(location.search), hand = q.get('telefoon') ?? globalThis.__telefoon ?? (globalThis.proef && innerHeight < 520 ? 1 : null), coarse = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
export const AANRAAK = hand != null ? !!+hand : coarse, TELEFOON = AANRAAK && (hand != null || Math.min(screen.width, screen.height) < 600);
/** Opened from the home screen: the whole glass is ours. There innerHeight is at times 62 short after turning, and only comes right when the page is as high as the glass. */
const OM = (() => { try { return parent !== self && parent.__liggend || null; } catch { return null; } })();   // the frame that keeps the game lying (app/web/liggend.html)
export const LOS = !!navigator.standalone || !!OM;
/** The app round the game on an iPhone or iPad, when there is one: it can let the phone tick under the finger. */
export const EIGEN_APP = !!globalThis.webkit?.messageHandlers?.voel;

if (AANRAAK) {
  OM?.();
  const H = document.documentElement; H.classList.add('aanraak'); if (TELEFOON) H.classList.add('tel');
  for (const n of ['basis', 'salon', 'haar', 'zaak', 'leeg']) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL(`./${n}.css`, import.meta.url).href; document.head.append(l); }
  // A finger does not hover, but the phone keeps the hover colour on what was tapped last, so the wrong button stays lit. Every :hover rule becomes one for while it is pressed.
  const druk = s => { let R; try { R = s?.cssRules; } catch { return; } for (const r of R || []) { if (r.selectorText?.includes(':hover')) r.selectorText = r.selectorText.replaceAll(':hover', ':active'); if (r.cssRules?.length) druk(r); } };
  const blad = e => { if (e.nodeName !== 'STYLE' && !(e.nodeName === 'LINK' && e.rel === 'stylesheet')) return; druk(e.sheet); e.addEventListener('load', () => druk(e.sheet)); };
  document.querySelectorAll('link,style').forEach(blad); new MutationObserver(M => M.forEach(m => m.addedNodes.forEach(blad))).observe(document.head, { childList: true });
  for (const n of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick']) addEventListener(n, e => e.preventDefault(), { passive: false });   // the page itself never zooms
  // The height that can be seen. In Safari 100vh reaches on behind its bars: the picture was taller than the glass, the lowest buttons were gone and a tool touched something else than the finger did.
  let maat = innerWidth + 'x' + innerHeight; const stand = () => { maat = innerWidth + 'x' + innerHeight; const h = LOS && !OM ? (innerWidth > innerHeight ? Math.min : Math.max)(screen.width, screen.height) : innerHeight; H.style.setProperty('--hoog', h + 'px'); H.style.setProperty('--vh1', h / 100 + 'px'); H.classList.toggle('staand', TELEFOON && innerHeight > innerWidth); }; addEventListener('resize', stand); stand();
  setInterval(() => { if (scrollX || scrollY) scrollTo(0, 0); if (maat !== innerWidth + 'x' + innerHeight) dispatchEvent(new Event('resize')); }, 500);   // turned while it opens: the phone then changes the size without a word
  const p = document.createElement('div'); p.className = 'draai'; p.setAttribute('role', 'status'); p.innerHTML = '<svg viewBox="0 0 64 64" width="64" height="64" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="20" y="8" width="24" height="44" rx="5"/><path d="M50 30a20 20 0 0 1-14 24M36 54l5-4M36 54l4 5"/></svg><b>Draai je telefoon</b><span>Lukt het niet? Zet dan het draaislot uit.</span>'; (document.body || H).append(p);
}
