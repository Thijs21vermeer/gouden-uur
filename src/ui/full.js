// Full screen: one button at the bottom left (icon and words on the start screen, only the icon while playing) and the F key.
// Stands on its own: it belongs to the page and not to a client, so it stays when the next client comes in.
const doc = document, page = doc.documentElement;
const inFull = () => !!(doc.fullscreenElement || doc.webkitFullscreenElement);
const can = !page.classList.contains('tel') && (page.requestFullscreen || page.webkitRequestFullscreen);   // a phone has no such thing: there the game stands on the home screen
const ART = {
  open: '<path d="M5 12V5h7M20 5h7v7M27 20v7h-7M12 27H5v-7"/>',
  close: '<path d="M12 5v7H5M27 12h-7V5M20 27v-7h7M5 20h7v7"/>',
};
const TEXT = { open: 'Volledig scherm', close: 'Volledig scherm sluiten', no: 'Volledig scherm lukt hier niet. Probeer Ctrl + Cmd + F op je Mac, of F11 op Windows.' };

const css = `
.full{position:fixed;left:var(--gap);bottom:14px;z-index:30;display:flex;align-items:center;gap:10px;min-height:50px;padding:0 20px 0 14px;border-radius:25px;background:var(--panel);transition:opacity .5s}
.full:hover{background:var(--plum)}
.full svg{width:26px;height:26px;flex:none;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
#load[hidden]~.full,#load.out~.full{width:50px;padding:0;justify-content:center}
#load[hidden]~.full span,#load.out~.full span{display:none}
#ui.quiet:not([hidden])~.full{opacity:0;pointer-events:none}
.fullno{position:fixed;left:var(--gap);bottom:76px;z-index:30;max-width:min(420px,calc(100vw - 32px));background:var(--cream);color:var(--ink);padding:10px 18px;border-radius:12px;font-weight:600}
@media(max-width:900px){#load[hidden]~.full{left:12px;bottom:244px}}`;

if (can) {
  const style = doc.createElement('style'); style.textContent = css; doc.head.append(style);
  const b = doc.createElement('button'), no = doc.createElement('p'); b.type = 'button'; b.className = 'full'; no.className = 'fullno'; no.hidden = true; no.setAttribute('role', 'status'); no.textContent = TEXT.no;
  const show = () => { const k = inFull() ? 'close' : 'open'; b.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true">${ART[k]}</svg><span>${TEXT[k]}</span>`; b.title = TEXT[k] + ' (F)'; b.setAttribute('aria-label', TEXT[k]); };
  let timer = 0; const refused = () => { no.hidden = false; clearTimeout(timer); timer = setTimeout(() => { no.hidden = true; }, 6000); };
  const swap = async () => {
    try { if (inFull()) await (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc); else { await can.call(page, { navigationUI: 'hide' }); no.hidden = true; } } catch (e) { console.warn('[spel] full screen', e?.message || e); refused(); }
  };
  b.addEventListener('click', () => { b.blur(); swap(); });   // without the focus, space and enter stay with the game
  addEventListener('keydown', e => { if (e.key.toLowerCase() !== 'f' || e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input,select,textarea')) return; e.preventDefault(); swap(); });
  for (const n of ['fullscreenchange', 'webkitfullscreenchange']) doc.addEventListener(n, show);
  show(); doc.body.append(b, no);
}
