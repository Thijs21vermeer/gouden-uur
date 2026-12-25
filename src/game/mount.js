// The hair game round one client, in two parts that can live apart, so that the salon can go to her skin or nails and back without loading anything again.
//   const set = await loadHair({ look, who, quality, onProgress });   her hair on her head: once per client, it stays whatever treatment she gets
//   const H = mountHair({ look, set, audio, prefs, who, visit, root, canvas, salon: true, onDone, onLeave });   the game round that hair
// Whoever mounts it keeps the one loop, the look, the sound and the start screen. Every picture:
//   H.frame(real);  look.client.update(dt);  H.after(dt);  look.render(dt);       real: seconds since the last picture, dt: the same but at most .05
// salon: true leaves out what the salon does itself: the mirror, the photo and the goodbye; and the talk at the start when a wish is given.
import { load, loadScalp, used } from './modules.js';
import { makeHair } from './hair-bridge.js';
import { fitTools } from './tools.js';
import { Game } from './game.js';
import { Input } from './input.js';
import { Body } from './body.js';
import { UI } from '../ui/ui.js';
import { setGuest, t } from '../ui/text.js';
import { keep } from './save.js';

export const LEVEL = { laag: 'low', middel: 'medium', hoog: 'high' };
const warn = (k, e) => console.warn('[spel]', k, e), breathe = () => new Promise(r => setTimeout(r, 16));

/** Her hair, or null when `strict` and her own scalp did not arrive: then she must not come in with somebody else's. onProgress(part, 0..1), part: 'scalp' | 'hair' */
export async function loadHair({ look, who, quality = 'high', strict = false, onProgress = () => {} }) {
  const { scalp, colliders } = await loadScalp(who.urls), real = used.scalp === 'real'; if (strict && !real) return null; onProgress('scalp', 1); await breathe();
  const { flat, ...style } = who.hair; void flat;
  const raw = await load('hair', m => m.createHair({ renderer: look.renderer, scene: look.scene, scalp, colliders, style, quality, onProgress: v => onProgress('hair', v), look, camera: look.camera, fields: who.urls.fields })); onProgress('hair', 1);
  look.onDetail = f => { try { raw?.setDetail?.(f); } catch (e) { warn('detail', e); } };   // the look module asks for fewer hairs when the machine cannot keep up
  return { raw, hair: makeHair(raw, scalp, warn), scalp, colliders, quality, real, dispose() { look.onDetail = null; raw?.dispose?.(); } };
}

export function mountHair({ look, set, audio = null, prefs, who, visit = 0, root, canvas, salon = false, book = null, onBegin, onFinish, onDone, onLeave, onWrap, onFris }) {
  setGuest(who); fitTools(who); root.classList.add('uiroot'); root.hidden = true;
  if (who.cape) try { if (look.client?.capeColour) look.client.capeColour(who.cape); else { const m = look.scene.getObjectByName('cape')?.material; if (m?.color) { m.color.set(who.cape); m.needsUpdate = true; } } } catch (e) { warn('cape colour', e); }   // dark hair gets a light cape
  const { hair, raw } = set, ui = new UI(root, prefs), game = new Game({ look, hair, audio, ui, prefs, who, visit, salon }); game.hairQuality = set.quality; game.body = new Body(set.colliders); ui.attach(game, canvas); ui.book = book; ui.onLeave = onLeave || null; ui.onWrap = onWrap || null; ui.onFris = onFris || null; ui.wrapB.hidden = !onWrap; const input = ui.input = new Input(game, canvas, ui);
  const volume = () => { try { ['tools', 'client', 'room', 'ui'].forEach(g => audio?.setVolume?.(g, prefs.sound)); audio?.setVolume?.('music', prefs.music); audio?.music?.(prefs.music > 0); } catch (e) { game.warn('volume', e); } }; ui.onVolume = volume;
  ui.onQuality = () => { try { look.setQuality?.(LEVEL[prefs.quality]); } catch (e) { game.warn('quality', e); } };
  game.onBegin = () => onBegin?.(); game.onFinish = () => onFinish?.(); game.onDone = () => onDone?.(H.summary());
  let opened = false, open = false, still = null;
  const H = {
    game, ui, input, hair, raw, volume,
    /** Has she had something done to her hair, or is she having it done? That is what the book and the save want to know. */
    get running() { return game.running; }, get opened() { return opened; }, /** she is through all her steps; the player may still go on */ get ready() { return !!game.s.ready; }, get active() { return open; }, get step() { return { id: game.at, n: game.stepI, free: game.free }; },
    /**
     * Before the first picture of her: her hair as she walks in, or with `saved` (from keep.get) as it was when the player left her, for when another treatment is open first.
     * Returns false when the save does not fit this version: then her hair is as she walked in.
     */
    async prepare(saved = null) {
      game.prepare(); if (!saved) return true; game.asleep = true; let ok = false; try { ok = await game.resume(saved); } catch (e) { game.warn('resume', e); } if (ok) { opened = true; game.sleep(saved.hands); } else { game.asleep = false; game.paused = true; } return ok;
    },
    /**
     * Begin, or go on: with the hair that prepare(saved) put on her head, or with `saved` itself. wish: what the intake already agreed, one of her wishes; then the talk at the start is left out.
     * Returns false when the save does not fit: then she starts anew.
     */
    async open(saved = null, { wish } = {}) {
      if (opened) { await H.back(); await look.settled?.(); return true; } game.asleep = false; root.hidden = false; let ok = false; if (saved) try { ok = await game.resume(saved); } catch (e) { game.warn('resume', e); }
      if (!ok) game.begin(wish); open = opened = true; await look.settled?.(); return !saved || ok;
    },
    /** To another treatment. A lock that is being cut is finished first. Nothing is unloaded. */
    away() { if (!open) return; input.up(); game.sleep(); open = false; root.hidden = true; if (canvas) canvas.style.cursor = ''; },
    /** And on again, with the same step, tool and view. Call it when she sits in the chair again (after look.station('kapstoel')). */
    async back(o) { if (open) return true; if (!opened) return H.open(null, o); setGuest(who); fitTools(who); root.hidden = false; open = true; game.wake(); return true; },
    /** Before the client moves: input, game and interface. Does nothing while another treatment is open. */
    frame(real) { if (!open) return; const gt = Math.min(.25, real); input.frame(gt); if (!game.paused) game.update(gt); ui.tick(gt, input); },
    /** After look.client.update, always: her hair, the clips and foils in it and her outline go along with her head. Under a towel all of it is hidden and stands still. */
    after(dt) {
      const m = look.client?.headMatrix, rest = !!look.hairStill; if (rest !== still) { still = rest; game.props.shown(!rest); } if (rest) return; hair.update(dt, m, look.client?.chestMatrix); game.props.follow(m); game.body.follow(m);
    },
    /** Write now what is not written yet; now = true when the page goes away. */
    save(now) { if (opened && (game.dirty || game.stroke || keep.owes || game.handsMoved)) game.store(now); },
    /** The next client comes in, this one stays in the chair: also keep her in memory, for where the browser gives us no storage. */
    async leave() { if (!opened || !game.running) return; game.store(true, true); await keep.through(); },
    /** [{ key: 'cut' | 'colour' | 'style', good: 0..1, text }], or [] when nothing was done to her hair. */
    summary() { return opened && game.running ? game.report().rows : []; },
    /** The names of the steps with work that was not done. */
    get left() { return game.steps.filter(s => !['welkom', 'cape', 'afronden'].includes(s.id) && !game.refused(s) && game.tasksIn(s).some(k => !k.opt && k.goal(game.s) < .999)).map(s => t('steps.' + s.id)); },
    /** The player stops here: see wrap in game.js. */
    wrap() { game.wrap(); },
    /** For the mirror moment: { mood, lines, rows, before, photo() }. */
    mirror() { return opened && game.running ? game.report() : null; },
    close() {
      open = false; input.close(); game.quiet(); game.loop('room', false); if (ui.over) ui.closeOver(); root.replaceChildren(); root.className = ''; for (const f of [() => game.glass?.dispose?.(), () => game.props.dispose()]) try { f(); } catch (e) { warn('close', e); }
    }
  };
  return H;
}
