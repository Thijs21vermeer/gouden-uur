// Loads the parts made by the others. If one is missing or fails, its mock from test/game takes over; if that fails too, a silent stub.
// Force mocks for testing with ?mock=hair,look,audio or ?mock=1.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { standInScalp, standInColliders } from './standin.js';

const q = new URLSearchParams(location.search), want = (q.get('mock') || '').split(',');
export const used = {};
const isMock = n => want.includes('1') || want.includes(n);
const PATH = { hair: '../hair/hair.js', look: '../look/look.js', audio: '../audio/audio.js' };

export async function load(name, make) {
  if (!isMock(name)) try { const url = new URL(PATH[name], import.meta.url); const r = await make(await import(url.href)); used[name] = 'real'; return r; } catch (e) { console.warn(`${name}: the real module failed, using the mock`, e); }
  try { const r = await make(await import(new URL(`../../test/game/mock-${name}.js`, import.meta.url).href)); used[name] = 'mock'; return r; } catch (e) { console.warn(`${name}: no module available`, e); used[name] = 'none'; return null; }
}
export async function loadScalp(urls = {}) {
  let scalp = null, colliders = null; const base = new URL('../../assets/', import.meta.url);
  if (!isMock('scalp') && !want.includes('1')) {
    try { const g = await new GLTFLoader().loadAsync(urls.scalp || base + 'scalp.glb'); g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (o.isMesh && (!scalp || o.name === 'scalp')) scalp = o; }); } catch (e) { console.warn('scalp.glb', e); }
    if (scalp) try { const r = await fetch(urls.colliders || base + 'colliders.json'); if (r.ok) colliders = await r.json(); } catch (e) { console.warn('colliders.json', e); }
  }
  used.scalp = scalp ? 'real' : 'stand-in'; if (!scalp) try { const b = (await import(new URL('../../test/hair/bust.js', import.meta.url).href)).makeBust(); return { scalp: b.scalp, colliders: b.colliders }; } catch { /* own stand-in below */ } return { scalp: scalp || standInScalp(), colliders: colliders || standInColliders() };
}
export const vec = (x, y, z) => new THREE.Vector3(x, y, z);
