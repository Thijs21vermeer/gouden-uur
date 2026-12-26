// The thread through a page that is closed under the player's hands. An iPhone that runs short of memory does that without a word: it opens the page again, and then he stands at the front door in the middle of
// a treatment. So on a phone it is written down what he is at; a page that opens and finds that the last one never said goodbye goes on where that was.
//   draad.zet({ eigen, id, kind, loose, fase })      what is going on now      draad.los()      at the front door: nothing
//   draad.gevallen                                    what the last page was at when it fell, with `keer`: how often in a row at this same thing; or null
import { AANRAAK } from '../tel/telefoon.js';

const NU = 'goudenuur.bezig', BOEK = 'goudenuur.vallen', KORT = 12 * 60e3; let nu = null;
const lees = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, schrijf = (k, v) => { try { v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k); } catch { /* no storage: then not */ } };
const was = AANRAAK ? lees(NU) : null, viel = was && !was.dicht && Date.now() - was.t < KORT ? { ...was, keer: was.over ? 0 : (was.keer || 0) + 1 } : null;
if (viel && !viel.over) { const { t, id, kind, eigen, fase, keer } = viel; schrijf(BOEK, [{ t, id, kind, eigen, fase, keer }, ...(lees(BOEK) || [])].slice(0, 12)); }
export const draad = {
  gevallen: viel,
  /** The last falls of this phone, newest first. */
  get boek() { return lees(BOEK) || []; },
  /** Has this phone fallen before on the way from the own salon to a treatment? Then that goes with a fresh page from now on. */
  get krap() { return AANRAAK && this.boek.some(b => b.eigen && Date.now() - b.t < 30 * 864e5); },
  zet(o) { if (!AANRAAK) return; const zelfde = viel && !viel.over && viel.id === o.id && !!viel.eigen === !!o.eigen; nu = { ...o, keer: o.fase === 'laden' && zelfde ? viel.keer : 0, t: Date.now() }; schrijf(NU, nu); },
  los() { if (!AANRAAK) return; nu = null; schrijf(NU, null); },
  /** On purpose: a fresh page, that goes on with what was put down last. */
  opnieuw() { const o = nu; nu = null; schrijf(NU, { ...o, dicht: false, over: true, t: Date.now() }); location.reload(); }
};
if (AANRAAK) {
  // leaving the page or the game in the ordinary way is not falling
  const dicht = d => { if (nu) schrijf(NU, { ...nu, dicht: d, t: Date.now() }); }; addEventListener('pagehide', () => dicht(true)); document.addEventListener('visibilitychange', () => dicht(document.hidden)); setInterval(() => { if (nu && !document.hidden) dicht(false); }, 10000);
}
