// Walking through the salon: the floor with everything that stands on it (Ruimte), and the player (Loper). Metres, y up, on the floor [x, z].
//   Ruimte   vrij(x, z): how far to the nearest thing, below 0 inside it; duw(p, r): p moves out of whatever it is in; pad(a, b, r): a way round the furniture; raak(ray): what a look or a click meets
//   Loper    keys, a click on the floor, dragging with the mouse or a finger, two fingers over the trackpad. Sends no events itself: it calls the functions it was given.
//            On a phone: the little stick (stick.js sets `stok`), one finger over the picture to look round, two during a chore, a tap to go or do.
import * as THREE from 'three';
import { Swipe } from '../feel/swipe.js';
import { Muis } from './muis.js';
import { kijkt } from '../tel/vingers.js';
import { AANRAAK } from '../tel/telefoon.js';

export const OOG = 1.62, BREED = 0.21;                   // height of the eyes; half the width of a person who is careful with the furniture
const TEMPO = 1.65, VLUG = 1.7, D = Math.PI / 180, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), damp = (a, b, tau, dt) => b + (a - b) * Math.exp(-dt / tau), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

const inPoly = (P, x, z) => { let o = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, az] = P[i], [bx, bz] = P[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) o = !o; } return o; };
const toSeg = (x, z, s) => { const dx = s[2] - s[0], dz = s[3] - s[1], t = clamp(((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1)); return Math.hypot(x - s[0] - dx * t, z - s[1] - dz * t); };

export class Ruimte {
  /** vloer: polygons one may walk on, they may overlap. dingen: { id, x, z, r, h } round, or { id, x, z, b, d, draai, h } a box of b by d (degrees), from: the height it begins at. rand: how much the polygons were already drawn in from the walls (plekken.js: STRAAL). */
  constructor(vloer, dingen = [], rand = 0) { this.vloer = vloer; this.dingen = dingen; this.rand = rand; this.lijn = []; this.edges(); }
  /** Only the edges of the whole floor count, not where two pieces of it run into each other. */
  edges() {
    const L = this.lijn = [], P = this.vloer; for (let n = 0; n < P.length; n++) for (let i = 0; i < P[n].length; i++) {
      const [ax, az] = P[n][i], [bx, bz] = P[n][(i + 1) % P[n].length], l = Math.hypot(bx - ax, bz - az), k = Math.max(1, Math.ceil(l / 0.05)); let from = null; const at = t => [ax + (bx - ax) * t, az + (bz - az) * t];
      for (let j = 0; j <= k; j++) { const [x, z] = j < k ? at((j + 0.5) / k) : [0, 0], free = j < k && !P.some((Q, m) => m !== n && inPoly(Q, x, z)); if (free && from === null) from = j; if (!free && from !== null) { L.push([...at(from / k), ...at(j / k)]); from = null; } }
    }
    const xs = P.flat().map(p => p[0]), zs = P.flat().map(p => p[1]); this.kader = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
  }
  binnen(x, z) { return this.vloer.some(P => inPoly(P, x, z)); }
  tot(o, x, z) { // the distance to one thing, negative inside
    const dx = x - o.x, dz = z - o.z; if (o.r) return Math.hypot(dx, dz) - o.r; const a = (o.draai || 0) * D, c = Math.cos(a), s = Math.sin(a), u = Math.abs(dx * c - dz * s) - o.b / 2, v = Math.abs(dx * s + dz * c) - o.d / 2; return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0);
  }
  vrij(x, z, not = null) {
    let d = 1e9; for (const s of this.lijn) d = Math.min(d, toSeg(x, z, s)); d = (this.binnen(x, z) ? d : -d) + this.rand;
    for (const o of this.dingen) if (o !== not && (!not || o.id !== not) && !o.uit && !(o.from > 1.75)) d = Math.min(d, this.tot(o, x, z)); return d;
  }
  /** Slides p = {x, z} out of whatever is nearer than r. True when it stands free afterwards. */
  duw(p, r = BREED, not = null) {
    const e = 0.006; for (let n = 0; n < 8; n++) { const c = this.vrij(p.x, p.z, not); if (c >= r - 1e-4) return true; let gx = this.vrij(p.x + e, p.z, not) - this.vrij(p.x - e, p.z, not), gz = this.vrij(p.x, p.z + e, not) - this.vrij(p.x, p.z - e, not); const l = Math.hypot(gx, gz); if (l < 1e-6) { gx = 1; gz = 0.3; } else { gx /= l; gz /= l; } p.x += gx * (r - c + 5e-4); p.z += gz * (r - c + 5e-4); }
    return this.vrij(p.x, p.z, not) >= r - 0.012;
  }
  zicht(ax, az, bx, bz, r) { const l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / 0.04); for (let i = 0; i <= n; i++) if (this.vrij(ax + (bx - ax) * i / n, az + (bz - az) * i / n) < r) return false; return true; }
  /** From a to b, or to the place nearest to b that can be reached. Points [x, z], without a. */
  pad(a, b, r = BREED) {
    const C = 0.09, [x0, z0, x1, z1] = this.kader, W = Math.ceil((x1 - x0) / C) + 1, H = Math.ceil((z1 - z0) / C) + 1, free = new Float32Array(W * H).fill(NaN), cost = new Float64Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1), X = i => x0 + (i % W) * C, Z = i => z0 + Math.floor(i / W) * C;
    const open = i => { if (free[i] !== free[i]) free[i] = this.vrij(X(i), Z(i)); return free[i]; }, heap = [], push = (i, c) => { let k = heap.length; heap.push([c, i]); while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let k = 0; for (;;) { let s = 2 * k + 1; if (s >= heap.length) break; if (s + 1 < heap.length && heap[s + 1][0] < heap[s][0]) s++; if (heap[k][0] <= heap[s][0]) break; [heap[k], heap[s]] = [heap[s], heap[k]]; k = s; } } return t; };
    const ci = Math.round((a.x - x0) / C), cj = Math.round((a.z - z0) / C); for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const u = ci + i, v = cj + j; if (u < 0 || v < 0 || u >= W || v >= H) continue; const n = v * W + u, l = Math.hypot(X(n) - a.x, Z(n) - a.z); if (open(n) >= r && this.zicht(a.x, a.z, X(n), Z(n), r - 0.03)) { cost[n] = l; push(n, l); } }
    let best = -1, near = 1e9; while (heap.length) {
      const [c, i] = pop(); if (c > cost[i]) continue; const l = Math.hypot(X(i) - b.x, Z(i) - b.z); if (l < near - 1e-6) { near = l; best = i; } if (l < C * 0.72) break;
      const x = i % W, y = Math.floor(i / W); for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { if (!u && !v) continue; const p = x + u, q = y + v; if (p < 0 || q < 0 || p >= W || q >= H) continue; const n = q * W + p; if (open(n) < r) continue; const w = c + Math.hypot(u, v) * C * (1 + 1.4 * Math.max(0, 1 - free[n] / 0.42)); if (w < cost[n]) { cost[n] = w; from[n] = i; push(n, w); } }
    }
    if (best < 0) return []; const L = []; for (let i = best; i >= 0; i = from[i]) L.push([X(i), Z(i)]); L.reverse(); if (this.vrij(b.x, b.z) >= r && near < C * 1.5) L.push([b.x, b.z]);
    // straight where there is nothing in between
    const out = []; let p = [a.x, a.z], i = 0; while (i < L.length) { let k = i; for (let j = L.length - 1; j > i; j--) if (this.zicht(p[0], p[1], L[j][0], L[j][1], r - 0.004)) { k = j; break; } out.push(p = L[k]); i = k + 1; } return out;
  }
  /** The first thing a ray meets: { id, ding, t, punt }, with id 'vloer' for the floor, or null (a wall, the ceiling). */
  raak(ray, ver = 12) {
    const o = ray.origin, d = ray.direction; let best = null; const see = (t, ding) => { if (t > 0 && t < ver && (!best || t < best.t)) best = { t, ding, id: ding?.id || 'vloer' }; };
    if (d.y < -1e-4) { const t = -o.y / d.y; const x = o.x + d.x * t, z = o.z + d.z * t; if (this.binnen(x, z) || this.rand && this.rand + this.vrij(x, z) > 0 && this.lijn.some(s => toSeg(x, z, s) < this.rand)) see(t, null); }
    for (const q of this.dingen) {
      if (q.uit) continue; const lo = q.from || 0, a = (q.draai || 0) * D, c = Math.cos(a), s = Math.sin(a), rx = o.x - q.x, rz = o.z - q.z, u = q.r ? rx : rx * c - rz * s, v = q.r ? rz : rx * s + rz * c, du = q.r ? d.x : d.x * c - d.z * s, dv = q.r ? d.z : d.x * s + d.z * c; let t0 = 0, t1 = ver; const slab = (p, e, a0, a1) => { if (Math.abs(e) < 1e-9) { if (p < a0 || p > a1) t1 = -1; return; } let m = (a0 - p) / e, n = (a1 - p) / e; if (m > n) [m, n] = [n, m]; t0 = Math.max(t0, m); t1 = Math.min(t1, n); };
      slab(o.y, d.y, lo, q.h || 0.8); if (q.r) { const A = du * du + dv * dv, B = u * du + v * dv, G = u * u + v * v - q.r * q.r, k = B * B - A * G; if (k < 0) continue; t0 = Math.max(t0, (-B - Math.sqrt(k)) / A); t1 = Math.min(t1, (-B + Math.sqrt(k)) / A); } else { slab(u, du, -q.b / 2, q.b / 2); slab(v, dv, -q.d / 2, q.d / 2); } if (t1 > t0) see(t0, q);
    }
    if (best) best.punt = ray.at(best.t, new THREE.Vector3()); return best;
  }
}

export class Loper {
  /**
   * klik(x, y): a short press; true when something was done with it, otherwise it was the floor. greep: { neer(e) -> true when it takes the drag, langs(e), op(e) } while a chore is in hand.
   * bezet(): no input now. toets(e): keys that are not for walking. stap(speed): once per footstep.
   */
  constructor({ canvas, camera, ruimte, prefs = {}, signal, klik, toets, bezet = () => false, lijven = () => [] }) {
    Object.assign(this, { canvas, camera, ruimte, prefs, klik, toets, bezet, lijven }); this.p = { x: 0, z: 0 }; this.vx = this.vz = 0; this.yaw = this.gy = 0; this.pitch = this.gp = -0.06; this.keys = new Set(); this.route = null; this.greep = null; this.stok = null; this.glij = null; this.fov = 58; this.weg = 0; this.bob = 0; this.oog = OOG;
    this.ptr = { x: 0, y: 0, over: false, mode: null, at: -1e9 }; this.vlucht = null; this.vingers = new Map(); this.muis = new Muis(canvas, { signal, kijk: (dx, dy) => this.blik(dx, dy), los: () => { if (!this.bezet()) this.toets?.({ code: 'Escape' }); } }); this.listen(signal);
  }
  listen(signal) {
    const { canvas, ptr } = this, on = (n, f, o) => canvas.addEventListener(n, f, { signal, ...o }); canvas.style.touchAction = 'none';
    this.swipe = new Swipe((dx, dy) => { if (!ptr.mode && !this.bezet()) this.muis.vast ? this.blik(dx, dy) : this.kijk(dx, dy); }, () => true);
    kijkt({ wil: () => !this.bezet(), draai: (dx, dy) => this.blik(dx, dy) }, signal);   // two fingers look round, also with a chore in hand
    on('pointerdown', e => {
      this.swipe.stop(); this.glij = null; if (this.bezet() || ptr.mode) return; Object.assign(ptr, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now(), far: 0, over: true, at: performance.now(), id: e.pointerId, vinger: e.pointerType === 'touch', begon: false, vx: 0, vy: 0 }); try { canvas.setPointerCapture(e.pointerId); } catch { /* a test sends its own events */ }
      ptr.mode = !(e.button > 0 || e.shiftKey) && this.greep?.neer(e) ? 'werk' : 'kijk'; canvas.style.cursor = ptr.mode === 'kijk' && !this.muis.vast ? 'grabbing' : 'none';
    });
    on('pointermove', e => {
      if (ptr.mode && e.pointerId !== ptr.id || this.muis.vast) return; const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y; ptr.x = e.clientX; ptr.y = e.clientY; ptr.over = true; const was = ptr.at; ptr.at = performance.now(); if (this.bezet()) return; if (ptr.vinger && ptr.mode === 'kijk') return this.veeg(dx, dy, ptr.at - was);
      if (ptr.mode === 'werk') this.greep?.langs(e); else if (ptr.mode === 'kijk') { ptr.far = Math.max(ptr.far, Math.hypot(ptr.x - ptr.x0, ptr.y - ptr.y0)); if (ptr.far > 5) { if (!ptr.los) { ptr.los = true; this.kijk(ptr.x - ptr.x0, ptr.y - ptr.y0); } else this.kijk(dx, dy); } } else this.greep?.langs(e);
    });
    const up = e => { const m = ptr.mode; if (!m || (e?.pointerId !== undefined && e.pointerId !== ptr.id)) return; ptr.mode = null; ptr.los = false; canvas.style.cursor = ''; if (m === 'werk') return this.greep?.op(e); if (ptr.vinger && ptr.begon && !this.prefs.calm && performance.now() - ptr.at < 70 && Math.hypot(ptr.vx, ptr.vy) > 0.12) this.glij = { x: ptr.vx, y: ptr.vy }; if (e?.type === 'pointerup' && (ptr.far <= 5 || ptr.vinger && !ptr.begon || AANRAAK && ptr.far <= 9 && performance.now() - ptr.t0 < 250) && performance.now() - ptr.t0 < 600 && e.button <= 0 && !this.bezet()) this.tik(ptr.x, ptr.y); };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) on(n, up); on('pointerleave', () => { if (!ptr.mode) ptr.over = false; }); on('contextmenu', e => e.preventDefault());
    on('wheel', e => { e.preventDefault(); if (!this.bezet()) this.swipe.take(e); }, { passive: false }); for (const n of ['gesturestart', 'gesturechange', 'webkitmouseforcewillbegin']) on(n, e => e.preventDefault());
    addEventListener('keydown', e => {
      if (e.target.closest?.('input,select,textarea') || e.metaKey || e.ctrlKey || e.altKey || this.bezet()) return; const k = e.code; this.vlug = e.shiftKey; if (/^(Key[WASD]|Arrow\w+)$/.test(k)) { e.preventDefault(); this.keys.add(k); return; } if (/^Shift/.test(k)) return; if (!e.repeat && this.toets?.(e)) e.preventDefault();
    }, { signal });
    addEventListener('keyup', e => { this.vlug = e.shiftKey; this.keys.delete(e.code); }, { signal }); addEventListener('blur', () => { this.keys.clear(); this.vlug = false; up(); }, { signal });
  }
  /** The picture goes along with the hand: dragging to the right shows what is on the left, as in the treatments. */
  kijk(dx, dy) { this.vlucht = null; this.gy += dx * 0.0034; this.gp = clamp(this.gp + dy * 0.0028, -72 * D, 58 * D); this.zelf = 0; }
  /** The eyes follow the finger: to the right is to the right, as in other games. */
  blik(dx, dy) {
    if (this.bezet()) return; const g = 0.0014 * 5 ** clamp(this.prefs.kijk ?? 0.5), q = this.ptr; if (q.mode === 'kijk') q.far += Math.hypot(dx, dy) * 0.5; this.vlucht = null; this.gy -= dx * g; this.gp = clamp(this.gp - dy * g * 0.9, -72 * D, 58 * D); this.zelf = 0;
  }
  /** A finger over the picture. The first few pixels do not count, so a tap never moves the view and a slow look starts gently. */
  veeg(dx, dy, ms) {
    const q = this.ptr; q.far = Math.max(q.far, Math.hypot(q.x - q.x0, q.y - q.y0)); if (!q.begon) { if (q.far <= (AANRAAK ? 4 : performance.now() - q.t0 < 220 ? 9 : 5)) return;   /* on a phone tel/vingers.js has already held back the first of it */ q.begon = true; return; }
    const k = Math.min(1, ms / 45), t = Math.max(ms, 4); q.vx += (dx / t - q.vx) * k; q.vy += (dy / t - q.vy) * k; const s = 1.12 + 0.8 * clamp((Math.hypot(q.vx, q.vy) - 0.3) / 1.2); this.blik(dx * s, dy * s);   // slow is precise, a quick sweep turns you round in one or two goes
  }
  tik(x, y) { if (this.muis.vast) { const r = this.canvas.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; } if (this.klik?.(x, y)) return; const ray = this.straal(x, y), h = this.ruimte.raak(ray); if (h?.id === 'vloer') this.naar({ x: h.punt.x, z: h.punt.z }); else if (h) this.naar({ x: h.punt.x, z: h.punt.z }, { bij: 0.25 }); }
  straal(x = this.ptr.x, y = this.ptr.y) { const r = this.canvas.getBoundingClientRect(), c = this.rc ??= new THREE.Raycaster(); c.setFromCamera(new THREE.Vector2((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1), this.camera); return c.ray; }
  /** Walks to a spot of the floor, round the furniture. kijkNaar: what to look at on arrival. Gives a promise: true when it got there. */
  naar(to, { kijkNaar = null, bij = 0 } = {}) {
    this.route?.klaar(false); this.route = null; const L = this.ruimte.pad(this.p, to, BREED + 0.015); if (!L.length) return Promise.resolve(false); const e = L.at(-1); let l = 0, q = [this.p.x, this.p.z]; for (const p of L) { l += Math.hypot(p[0] - q[0], p[1] - q[1]); q = p; }
    if (l < 0.03) { if (kijkNaar) this.draai(kijkNaar); return Promise.resolve(true); } this.ring?.(e[0], e[1], l); return new Promise(ok => { this.route = { L, i: 0, end: e, l, kijkNaar, tijd: 0, klaar: ok }; });
  }
  /** Nobody walks through somebody: p slides round every body, seen from o where the player was. Away from it is always allowed. */
  opzij(p, o) {
    let hit = false; for (const b of this.lijven() || []) { let dx = p.x - b.x, dz = p.z - b.z; const l = Math.hypot(dx, dz) || 1e-4, m = b.r + BREED, was = Math.hypot(o.x - b.x, o.z - b.z); if (l >= m || l > was) continue; const to = Math.min(m, was); p.x = b.x + dx / l * to; p.z = b.z + dz / l * to; hit = true; } return !hit || this.ruimte.vrij(p.x, p.z) >= BREED - 0.012;
  }
  /** The eyes turn to a point in the room. */
  draai(v, seconds = 0.9) { const y = this.oog, dx = v.x - this.p.x, dz = v.z - this.p.z, yaw = Math.atan2(-dx, -dz), pitch = clamp(Math.atan2(v.y - y, Math.hypot(dx, dz)), -72 * D, 58 * D); this.vlucht = { y0: this.gy, y1: this.gy + wrap(yaw - this.gy), p0: this.gp, p1: pitch, t: 0, T: this.prefs.calm ? 0.45 : seconds }; }
  zet(x, z, graden = null, pitch = -4) { this.p.x = x; this.p.z = z; this.ruimte.duw(this.p); this.vx = this.vz = 0; this.route?.klaar(false); this.route = null; this.vlucht = null; if (graden != null) { this.yaw = this.gy = Math.PI + graden * D; } this.pitch = this.gp = pitch * D; }   // degrees as in plekken.js: 0 looks at +z, 90 at +x
  stil() { this.keys.clear(); this.vlug = false; this.stok = this.glij = null; this.route?.klaar(false); this.route = null; this.vx = this.vz = 0; }
  get snelheid() { return Math.hypot(this.vx, this.vz); }

  update(dt) {
    dt = Math.min(dt, 0.1); const K = this.keys, p = this.p; let wx = 0, wz = 0, tau = 0.13;
    const f = (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0) - (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0), s = (K.has('KeyD') ? 1 : 0) - (K.has('KeyA') ? 1 : 0), t = (K.has('ArrowLeft') ? 1 : 0) - (K.has('ArrowRight') ? 1 : 0);
    this.tv = damp(this.tv || 0, t * 1.7, 0.09, dt); if (Math.abs(this.tv) > 1e-3) { this.gy += this.tv * dt; this.vlucht = null; }
    if (f || s) {
      if (this.route) { this.route.klaar(false); this.route = null; } const l = Math.hypot(f, s), k = TEMPO * (f < 0 ? 0.75 : this.vlug ? VLUG : 1) / l, sn = Math.sin(this.yaw), cs = Math.cos(this.yaw); wx = (-sn * f + cs * s) * k; wz = (-cs * f - sn * s) * k;
    } else if (this.stok) {   // the little stick: any direction, as fast as it is pushed
      if (this.route) { this.route.klaar(false); this.route = null; } const S = this.stok, k = TEMPO * S.v * (S.y < 0 ? 1 + 0.25 * S.y : 1), sn = Math.sin(this.yaw), cs = Math.cos(this.yaw); wx = (-sn * S.y + cs * S.x) * k; wz = (-cs * S.y - sn * S.x) * k;
    } else if (this.route) {
      const R = this.route; R.tijd += dt; while (R.i < R.L.length - 1 && Math.hypot(R.L[R.i][0] - p.x, R.L[R.i][1] - p.z) < 0.16) R.i++; const [tx, tz] = R.L[R.i], dx = tx - p.x, dz = tz - p.z, l = Math.hypot(dx, dz), left = Math.hypot(R.end[0] - p.x, R.end[1] - p.z), v = Math.min(TEMPO, Math.max(0.09, Math.sqrt(2 * 1.7 * Math.max(0, left - 0.01)))); tau = 0.10;
      if (R.i === R.L.length - 1 && left < 0.025 || R.tijd > R.l / TEMPO * 2.5 + 3) { this.route = null; if (R.kijkNaar) this.draai(R.kijkNaar, 0.7); R.klaar(left < 0.15); } else { wx = dx / l * v; wz = dz / l * v; }
      // somebody who walks looks where he goes, but only as far as needed, and never against the hand of the player
      this.zelf = (this.zelf ?? 9) + dt; if (this.route && !this.ptr.mode && this.zelf > 1.2 && R.l > 1) { const a = wrap(Math.atan2(-dx, -dz) - this.gy), much = Math.abs(a) - 0.5; if (much > 0 && left > 0.6) this.gy += Math.sign(a) * Math.min(much, 1.5 * dt); }
    }
    if (!wx && !wz && this.mee) { wx = this.mee.x; wz = this.mee.z; tau = 0.16; } this.mee = null;   // the work in hand asks for a step nearer
    this.vx = damp(this.vx, wx, wx || wz ? tau : 0.10, dt); this.vz = damp(this.vz, wz, wx || wz ? tau : 0.10, dt); if (!wx && !wz && this.snelheid < 0.012) this.vx = this.vz = 0;
    if (this.vx || this.vz) { const go = this.snelheid * dt, n = Math.max(1, Math.ceil(go / 0.05)), was = { x: p.x, z: p.z }; for (let i = 0; i < n; i++) { const o = { x: p.x, z: p.z }; p.x += this.vx * dt / n; p.z += this.vz * dt / n; if (!this.ruimte.duw(p) || !this.opzij(p, o)) { p.x = o.x; p.z = o.z; break; } } const m = Math.hypot(p.x - was.x, p.z - was.z), k = go > 1e-6 ? Math.min(1, m / go) : 1; this.weg += m; if (AANRAAK && k < 0.98) this.langsheen(p, was, dt, k); else if (k < 0.98) { this.vx *= 0.4 + 0.6 * k; this.vz *= 0.4 + 0.6 * k; } }
    const V = this.vlucht; if (V) { V.t += dt; const k = clamp(V.t / V.T), e = k * k * k * (10 + k * (6 * k - 15)); this.gy = V.y0 + (V.y1 - V.y0) * e; this.gp = V.p0 + (V.p1 - V.p0) * e; if (k >= 1) this.vlucht = null; }
    const G = this.glij; if (G) { this.blik(G.x * dt * 1000, G.y * dt * 1000); const k = Math.exp(-dt / 0.11); G.x *= k; G.y *= k; if (Math.hypot(G.x, G.y) < 0.01) this.glij = null; }   // the view glides on for a moment after the finger
    const mee = V ? 0.03 : this.muis.vast ? 0.024 : this.ptr.vinger ? 0.032 : 0.07; this.yaw = damp(this.yaw, this.gy, mee, dt); this.pitch = damp(this.pitch, this.gp, mee, dt);
    this.bob = damp(this.bob, this.prefs.calm ? 0 : Math.min(1.35, this.snelheid / TEMPO), 0.2, dt); this.plaats();
  }
  /**
   * Under a thumb: along a wall or a table you slide on at the speed that is left, without sticking to it. Walking square into something that ends a little further on, you go round it.
   * was: where this step began; k: how much of it was left.
   */
  langsheen(p, was, dt, k) {
    const v = this.snelheid, mx = (p.x - was.x) / dt, mz = (p.z - was.z) / dt, m = Math.hypot(mx, mz), f = m > v && m > 0 ? v / m : 1, wil = Math.atan2(this.vx, this.vz); this.klem = k < 0.4 ? (this.klem || 0) + dt : 0; this.vx = mx * f; this.vz = mz * f;
    if (!this.stok || this.klem < 0.1) return; for (const a of [0.5, -0.5, 0.95, -0.95, 1.3, -1.3]) { const x = Math.sin(wil + a), z = Math.cos(wil + a); if (this.ruimte.vrij(p.x + x * 0.10, p.z + z * 0.10) < BREED || this.ruimte.vrij(p.x + x * 0.34, p.z + z * 0.34) < BREED) continue; const g = TEMPO * 0.6 * Math.min(1, this.stok.v); this.vx = x * g; this.vz = z * g; return; }
  }
  /** Puts the camera where the eyes are. kijk: another place for the eyes, during a chore ({ p, yaw, pitch, k }). */
  plaats() {
    const c = this.camera, w = this.weg / 0.72 * Math.PI, b = this.bob, V = this.stand; let x = this.p.x, y = this.oog - 0.007 * b * (0.5 + 0.5 * Math.cos(2 * w)), z = this.p.z; const side = 0.004 * b * Math.sin(w); x += Math.cos(this.yaw) * side; z -= Math.sin(this.yaw) * side;
    c.position.set(x, y, z); if (V) c.position.lerp(V.p, V.k); c.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); c.updateMatrixWorld();
  }
}
