import * as THREE from 'three';
import { GLTFLoader, unzip } from './uitpak.js';
import { squeeze, rest, first } from './bc7.js';
import { AANRAAK } from '../tel/telefoon.js';

/*
 * The pictures inside the glb files. Unpacked, one of 2048 x 2048 takes 16 MB, and the loader of three.js unpacks all of them at once and keeps them for as long as the scene lives, although the graphics
 * card has its own copy: together nearly 900 MB, and in WebKit that counts as graphics memory. So here a file comes in with its pictures still packed, as small as they are in the file, and then
 *   open    unpacks them, for whoever wants to read one or lets the first drawing bring them to the graphics card. After that the unpacked copy is given back.
 *   wake    does everything here: unpack, bring over, give back, a few at a time, and make it a quarter as big on the card (bc7.js). This is the one for big files.
 *   sleep   takes them off the graphics card again. Only what was loaded with `keep` still has its packed pictures and can be woken later: the tools of one treatment.
 * After that a picture cannot be read any more, only its size, and `needsUpdate` on such a texture does nothing good.
 */
const book = new WeakMap();                    // the source of a texture, shared by its copies -> { blob, state: 'packed' | 'open' | 'card', keep }
const SMALL = !new URLSearchParams(globalThis.location?.search || '').has('ruw');   // ?ruw: as they are, to compare
const AT_ONCE = AANRAAK ? 3 : 8, ROOM = 48e6;  // pictures being unpacked at the same time (one of 2048 takes 16 MB, and a phone has little room); bytes on their way to the card before we wait for it


/**
 * Files that are asked for before their turn, so that they are here when somebody needs them: still as they are in the file, and for one time. With a long line (the page on the internet) that saves most of
 * the waiting. Whoever asks and then does not need them says `forget`.
 */
const early = new Map(), fetchIt = (url, on) => { const F = new THREE.FileLoader(); F.setResponseType('arraybuffer'); return F.loadAsync(url, on); };
export function ahead(...urls) { for (const u of urls) if (u) { const url = new URL(u, document.baseURI).href; if (early.has(url)) continue; const e = { on: null }; e.file = fetchIt(url, x => e.on?.(x)); e.file.catch(() => early.delete(url)); early.set(url, e); } }
export function forget() { early.clear(); }

/** Call this right after making the renderer. */
// The shapes of her face (every smile, every blink) lie on the card as tables of 32-bit numbers. Movements of a few millimetres need no more than 16, which is half the room and half the reading for every corner of her.
if (AANRAAK) { const P = WebGL2RenderingContext.prototype, put = P.texStorage3D; P.texStorage3D = function (t, n, f, ...m) { return put.call(this, t, n, t === this.TEXTURE_2D_ARRAY && f === this.RGBA32F ? this.RGBA16F : f, ...m); }; }
export const ready = renderer => { if (SMALL) try { first(renderer); } catch { /* made on first use */ } };

/** A glb with its pictures still packed. */
export async function loadPacked(url, onProgress, { keep = false } = {}) {
  const L = new GLTFLoader(); L.register(parser => {
    parser.loadImageSource = function (i, loader) {
      if (this.sourceCache[i]) return this.sourceCache[i].then(t => { const c = t.clone(); if (!t.source.data) c.version = 0; return c; });   /* a copy asks to be brought over at once, and there is nothing yet: one warning per picture until it wakes */ const d = this.json.images[i]; if (d.bufferView === undefined) return Object.getPrototypeOf(this).loadImageSource.call(this, i, loader);
      return (this.sourceCache[i] = this.getDependency('bufferView', d.bufferView).then(b => { const t = new THREE.Texture(); t.userData.mimeType = d.mimeType; book.set(t.source, { blob: new Blob([b], { type: d.mimeType }), state: 'packed', keep }); return t; }));
    }; return { name: 'look_packed' };
  });
  const on = e => e.total && onProgress?.(e.loaded / e.total), full = new URL(url, document.baseURI).href, was = early.get(full); early.delete(full); if (was) was.on = on; const b = await unzip(await (was ? was.file : fetchIt(url, on)));
  const g = await L.parseAsync(b, THREE.LoaderUtils.extractUrlBase(url)); g.parser = null; quiet(texturesOf(g.scene)); return g;   // the parser holds the whole file
}

/** Every texture of ours in these things: source -> the textures that show it. only: in these places of a material, like ['map']. */
export function texturesOf(root, only) {
  const M = new Map(), see = (t, k) => { if (!t?.isTexture || !book.has(t.source)) return; if (/normal|bump/i.test(k)) book.get(t.source).ways = true; (M.get(t.source) || M.set(t.source, new Set()).get(t.source)).add(t); };
  root?.traverse(o => { for (const m of [].concat(o.material || [])) { for (const k in m) if (!only || only.includes(k)) see(m[k], k); if (!only) for (const k in m.uniforms || {}) see(m.uniforms[k]?.value, k); } }); return M;
}
const plainly = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, unpack = B => createImageBitmap(B.blob, plainly);
/**
 * On a phone the picture is six inches wide: a chair, a curtain or a towel of 2048 dots is shown with 300 of them. So what is that big comes to the card half as big, and takes a quarter of the memory; that is what
 * an iPhone was short of (it then closes the page and the player is back at the start). Not what is looked at through the loupe: the skin and the eyes of the client, see `keepFine`.
 */
async function smaller(B) { const b = await unpack(B); if (!AANRAAK || B.fine || Math.max(b.width, b.height) < 2048 || Math.min(b.width, b.height) < 1024 || b.width % 8 || b.height % 8) return b; try { const s = await createImageBitmap(b, { ...plainly, resizeWidth: b.width / 2, resizeHeight: b.height / 2, resizeQuality: 'high' }); if (s.width !== b.width / 2) { s.close?.(); return b; } b.close?.(); return s; } catch { return b; } }
export function keepFine(M) { for (const s of M.keys()) book.get(s).fine = true; }
const like = t => [t.wrapS, t.wrapT, t.magFilter, t.minFilter, t.anisotropy, t.colorSpace, t.flipY, t.generateMipmaps, t.internalFormat, t.format, t.type].join();   // three.js brings a picture over once for each of these
/** It is on the card: the unpacked copy goes. The size stays, three.js asks for that. */
function shut(source) { const B = book.get(source), i = source.data; if (B.state !== 'open') return; B.state = 'card'; source.data = { width: i.width, height: i.height }; i.close?.(); if (!B.keep) B.blob = null; }
function fill(source, set, bmp) { book.get(source).state = 'open'; source.data = bmp; for (const t of set) t.needsUpdate = true; }
// several files can be at it together: they share the same number of places
let busy = 0; const line = []; async function each(M, f, first) { await Promise.all([...M].map(async m => { if (busy < AT_ONCE) busy++; else await new Promise(ok => (first ? line.unshift(ok) : line.push(ok))); try { await f(...m); } finally { const next = line.shift(); if (next) next(); else busy--; } })); }

export async function open(M) {
  await each(M, async (source, set) => {
    const B = book.get(source); if (B.state !== 'packed') return; const bmp = await unpack(B); if (B.state !== 'packed') return bmp.close?.(); fill(source, set, bmp);
    const todo = new Set(set), over = t => { const k = like(t); for (const x of todo) if (x === t || like(x) === k) todo.delete(x); if (!todo.size) { for (const x of set) x.onUpdate = null; queueMicrotask(() => shut(source)); } }; for (const t of set) t.onUpdate = over;
  }, true);   // somebody is waiting for these: before the rest
}
const waking = new WeakMap(); let way = 0;
export async function wake(renderer, M) {
  const gl = renderer.getContext(); waking.set(renderer, (waking.get(renderer) || 0) + 1); const arrive = async () => { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (let n = 0; f && n < 400; n++) { const r = gl.clientWaitSync(f, 0, 0); if (r !== gl.TIMEOUT_EXPIRED) break; await new Promise(ok => setTimeout(ok, 4)); } gl.deleteSync(f); };
  await each(M, async (source, set) => {
    const B = book.get(source); if (B.state === 'card') return; if (B.state === 'packed') { const bmp = await smaller(B); if (B.state !== 'packed' || gl.isContextLost()) return bmp.close?.(); fill(source, set, bmp); }
    for (const t of set) { t.onUpdate = null; renderer.initTexture(t); } const { width, height } = source.data; shut(source); if (SMALL && !B.ways) try { squeeze(renderer, set); } catch (e) { console.warn('look: a picture stays big', e); } way += width * height * 4; if (way > ROOM) { way = 0; await arrive(); }
  }).finally(() => { const n = waking.get(renderer) - 1; waking.set(renderer, n); if (!n) rest(renderer); }); await arrive();
}
/** Is there anything here that has to be woken before it can be seen? */
export const sleeps = root => { for (const s of texturesOf(root).keys()) if (book.get(s).state === 'packed') return true; return false; };
/** Everything that can be seen now: source -> textures. */
export function seenIn(scene) { return texturesOf({ traverse: f => scene.traverseVisible(f) }); }
/** Nothing to bring over yet: three.js complains at every picture that asks for it while it is packed. fill() asks again. */
function quiet(M) { for (const [source, set] of M) if (!source.data) for (const t of set) t.version = 0; }
/** Off the card. What can be seen in `scene` at this moment stays. */
export function sleep(M, scene) {
  const seen = seenIn(scene); for (const [source, set] of M) { const B = book.get(source); if (B.state !== 'card' || !B.keep || seen.has(source)) continue; for (const t of set) t.dispose(); source.data = null; B.state = 'packed'; quiet([[source, set]]); }
}
