// The colour of a tool, as the player sees it in the panel: its products as real pans, the last colours used, and behind the last pan a colour of your own: a ring of hues with light and
// saturation in it, and a pipette that takes a colour from the face. One setting of a tool (kleurkeus), drawn by itself in the panel of the host (hostui: `teken`), on the Mac and on a phone.
//   value: the id of a pan, or '#rrggbb'
const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }, knop = (c, h, f, n) => { const b = el('button', c, h); b.type = 'button'; if (n) { b.title = n; b.setAttribute('aria-label', n); } b.onclick = () => { b.blur(); f(); }; return b; };
const clamp = v => Math.min(1, Math.max(0, v)), KEY = 'gouden-uur-kleuren', DRUP = '<svg class="ic" viewBox="0 0 32 32" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 8l7 7M19 10l-9.5 9.5-2.5 5.5 5.5-2.5L22 13M20 11l3-3a2.6 2.6 0 0 1 3.7 3.7L23 15"/></svg>';
export function naarHsv(h) { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), v = Math.max(r, g, b), d = v - Math.min(r, g, b); return [d ? ((v === r ? (g - b) / d + 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4) % 6) / 6 : 0, v ? d / v : 0, v]; }
export function vanHsv(h, s, v) { const f = n => { const k = (n + h * 6) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return '#' + [f(5), f(3), f(1)].map(x => Math.round(clamp(x) * 255).toString(16).padStart(2, '0')).join(''); }

/** The colours of the last strokes, the same ones for every tool and kept for the next client: [['#rrggbb', finish], ...] */
export const laatst = { l: (() => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } })(), add(c, f) { const k = c.toLowerCase(); if (this.l[0]?.[0] === k && this.l[0][1] === f) return; this.l = [[k, f], ...this.l.filter(x => x[0] !== k)].slice(0, 8); try { localStorage.setItem(KEY, JSON.stringify(this.l)); } catch { /* only for now */ } } };

const S = { open: {}, rij: {} };   // per tool: is the own field open, and which row of pans lies in front
/**
 * rijen(): [{ name, pans: [[id, name, colour, finish]] }]      kies(id | '#..', finish): the player chose      pipet(): the next touch on the face takes a colour
 */
export function kleurkeus(tool, { rijen, def, kies, pipet, eigen = true, name = 'Kleur' }) {
  const zoek = id => { for (const [i, r] of rijen().entries()) { const p = r.pans.find(q => q[0] === id); if (p) return { p, i }; } return null; };
  return {
    name, def, van: id => (id?.[0] === '#' ? { colour: id, finish: null, name: 'Eigen kleur' } : (x => x && { colour: x.p[2], finish: x.p[3] || null, name: x.p[1] })(zoek(id)) || { colour: '#888888', name: '' }),
    chip(id) { const k = this.van(id); return { text: k.name, colour: k.colour }; },
    teken(box, api) {
      const w = el('div', 'verfdoos'), kop = el('div', 'verfkop'), tabs = el('div', 'seg vakjes'), pans = el('div', 'pans'), veld = el('div', 'veld'), rest = el('div', 'laatste'), naam = el('output'); let nu = api.get(), R = rijen(); const van = id => this.van(id);
      kop.append(el('p', '', name), naam); w.append(kop); if (R.length > 1) w.append(tabs); w.append(pans, veld, rest); box.append(w);
      const zet = (id, f) => { api.sfx('makeup_klik'); nu = id; kies(id, f); teken(); };
      const wiel = eigen && kleurveld(c => { nu = c; kies(c, null); naam.textContent = 'Eigen kleur'; });
      if (eigen) veld.append(wiel.el);
      const teken = () => {
        const open = eigen && !!S.open[tool], at = zoek(nu); S.rij[tool] ??= at?.i ?? 0; const i = Math.min(S.rij[tool], R.length - 1); w.classList.toggle('eigen', open); naam.textContent = van(nu).name;
        tabs.replaceChildren(...(R.length > 1 ? R.map((r, k) => { const b = knop('', r.name, () => { api.sfx('ui_tap'); S.rij[tool] = k; S.open[tool] = false; teken(); }); b.setAttribute('aria-pressed', !open && k === i); return b; }) : [])); tabs.classList.toggle('many', R.length > 3);
        const l = open ? [] : R[i].pans.map(p => { const b = knop('pan', '', () => zet(p[0], p[3] || ''), p[1]); b.dataset.v = p[0]; b.dataset.f = p[3] || 'mat'; b.style.setProperty('--c', p[2]); b.setAttribute('aria-pressed', p[0] === nu); return b; });
        if (eigen && !open) { const b = knop('pan zelf', '', () => { api.sfx('ui_tap'); S.open[tool] = true; wiel.zet(van(nu).colour); teken(); }, 'Eigen kleur maken'); b.setAttribute('aria-pressed', nu?.[0] === '#'); l.push(b); }
        pans.replaceChildren(...l); pans.hidden = open; veld.hidden = !open; if (open) wiel.teken();
        rest.replaceChildren(...laatst.l.map(([c, f]) => { const b = knop('klein', '', () => { if (open) wiel.zet(c); zet(c, f); }, 'Laatst gebruikt'); b.style.setProperty('--c', c); b.dataset.f = f || 'mat'; b.setAttribute('aria-pressed', c === nu); return b; }), ...(eigen && pipet ? [knop('pipet', DRUP, () => { api.sfx('ui_tap'); pipet(); }, 'Kleur van het gezicht pakken')] : []), ...(open ? [knop('terug', 'Potjes', () => { api.sfx('ui_tap'); S.open[tool] = false; teken(); }, 'Terug naar de potjes')] : []));
      };
      if (nu?.[0] === '#') wiel?.zet?.(nu); teken(); return v => { if (v === nu) return; nu = v; R = rijen(); const at = zoek(v); if (at) S.rij[tool] = at.i; if (v?.[0] === '#') wiel?.zet?.(v); teken(); };
    }
  };
}

/** The ring of hues with a square of light and saturation in it. Drags with mouse or finger; what is chosen is told at once. */
function kleurveld(op) {
  const N = 196, B = 17, dpr = Math.min(2, globalThis.devicePixelRatio || 1), c = el('canvas', 'kleurveld'), x = c.getContext('2d'); c.width = c.height = N * dpr; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Kleurveld: ring voor de kleur, vlak voor licht en diepte'); let [h, s, v] = [0.95, 0.7, 0.7], pak = null, ring = null; const R = N / 2, q = (R - B - 5) * Math.SQRT1_2;
  const teken = () => {
    if (!ring) { ring = document.createElement('canvas'); ring.width = ring.height = N * dpr; const g = ring.getContext('2d'); g.scale(dpr, dpr); const k = g.createConicGradient(-Math.PI / 2, R, R); for (let i = 0; i <= 12; i++) k.addColorStop(i / 12, vanHsv(i / 12 % 1, 0.92, 0.96)); g.lineWidth = B; g.strokeStyle = k; g.beginPath(); g.arc(R, R, R - B / 2 - 1, 0, 7); g.stroke(); }
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, N, N); x.drawImage(ring, 0, 0, N, N); x.save(); x.beginPath(); x.roundRect(R - q, R - q, 2 * q, 2 * q, 7); x.clip(); x.fillStyle = vanHsv(h, 1, 1); x.fillRect(R - q, R - q, 2 * q, 2 * q); let g = x.createLinearGradient(R - q, 0, R + q, 0); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#ffffff00'); x.fillStyle = g; x.fillRect(R - q, R - q, 2 * q, 2 * q); g = x.createLinearGradient(0, R - q, 0, R + q); g.addColorStop(0, '#00000000'); g.addColorStop(1, '#000000'); x.fillStyle = g; x.fillRect(R - q, R - q, 2 * q, 2 * q); x.restore();
    const punt = (px, py, r, f) => { x.beginPath(); x.arc(px, py, r, 0, 7); x.fillStyle = f; x.fill(); x.lineWidth = 2.5; x.strokeStyle = '#fff'; x.stroke(); x.lineWidth = 1; x.strokeStyle = '#00000088'; x.beginPath(); x.arc(px, py, r + 1.6, 0, 7); x.stroke(); }, a = h * Math.PI * 2 - Math.PI / 2; punt(R + Math.cos(a) * (R - B / 2 - 1), R + Math.sin(a) * (R - B / 2 - 1), 7.5, vanHsv(h, 0.92, 0.96)); punt(R - q + s * 2 * q, R - q + (1 - v) * 2 * q, 8, vanHsv(h, s, v));
  };
  const naar = e => { const r = c.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * N - R, py = (e.clientY - r.top) / r.height * N - R; if (pak === 'ring') h = ((Math.atan2(py, px) + Math.PI / 2) / (Math.PI * 2) + 1) % 1; else { s = clamp((px + q) / (2 * q)); v = clamp(1 - (py + q) / (2 * q)); } teken(); op(vanHsv(h, s, v)); };
  c.addEventListener('pointerdown', e => { const r = c.getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) / r.width * N; pak = d > R - B - 4 ? 'ring' : 'vlak'; try { c.setPointerCapture(e.pointerId); } catch { /* a test */ } e.preventDefault(); e.stopPropagation(); naar(e); });
  c.addEventListener('pointermove', e => { if (pak) naar(e); }); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { pak = null; });
  return { el: c, teken, zet(k) { const [a, b, d] = naarHsv(k); if (b > 0.02 && d > 0.02) h = a; s = b; v = d; teken(); } };
}
