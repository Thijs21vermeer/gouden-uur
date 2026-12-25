import * as THREE from 'three';
import { curveOf } from '../../strands/loose.js';
import { AANRAAK } from '../../tel/telefoon.js';

/*
 * The tweezers: they take the hair nearest to the points, her skin comes up with it in a tiny tent, and it slides out with its
 * root. Keep the button down and go to the next one. What was pulled stays between the points until the next is taken.
 */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export function tweezers({ ctx, S, skin, loose, face, outside, spot, keep = () => false, many = () => false, onPluck }) {
  const B = S.brows, { feel, audio, touch } = ctx, o = { b: [0, 0, 0], p: [0, 0, 0], n: [0, 0, 1] }; let grip = null, held = null, busy = 0;
  /** Under a finger the nearest hair is meant from a little further off: never less than so many points of the screen. */
  const slack = AANRAAK ? (h, reach, px) => Math.min(0.0045, Math.max(reach, px / ctx.toScreen(h.point).scale)) : (h, reach) => reach;
  const lift = r => touch.onto(r.clone()).applyMatrix4(touch.inv).sub(r);
  /** The hair she means at rest point p: near its root or anywhere along it; hairs that are out of place come first. */
  function nearest(p, reach) { let best = reach, at = -1; for (let i = 0; i < B.n; i++) { if (!B.alive[i] || B.seen[i] < 0.3 || B.kind[i] > 1 || keep(i)) continue; const x = B.root[i * 3], y = B.root[i * 3 + 1]; if (Math.abs(x - p.x) > 0.006 || Math.abs(y - p.y) > 0.006) continue; const e = (i * B.K + 5) * 4, f = i * 9, F = B.frame, dx = B.now[e] * F[f] + B.now[e + 1] * F[f + 3], dy = B.now[e] * F[f + 1] + B.now[e + 1] * F[f + 4], t = clamp(((p.x - x) * dx + (p.y - y) * dy) / Math.max(1e-10, dx * dx + dy * dy)), d = (Math.hypot(p.x - x - dx * t, p.y - y - dy * t) + t * 0.0003) * (outside(x, y) > -0.0002 ? 0.6 : 2.2); if (d < best) { best = d; at = i; } } return at; }
  /** Hair i between the points: a loose hair in its place. */
  function hair(i) {
    const pts = curveOf(B, i, 0, B.left[i]), rest = V().fromArray(B.root, i * 3), off = lift(rest); for (const p of pts) for (let c = 0; c < 3; c++) p[c] += off.getComponent(c); const h = loose.take(pts.map(p => [...p]), { half: B.half[i], col: [...B.col.subarray(i * 3, i * 3 + 3)], rnd: B.rnd[i], seen: B.seen[i] }), x = { i, pts, rest, root: rest.clone().add(off), h, was: B.seen[i], off: V((B.rnd[i] - 0.5) * 0.0002, (B.rnd[(i + 7) % B.n] - 0.5) * 0.0002, 0) }; B.seen[i] = 0; S.put(i); return x;
  }
  /** What stands close to it and has to go as well comes along: at most two more, as with real tweezers. Whoever has done fifteen on this side has the knack of it: then up to six at a time. */
  function beside(i) { const x = B.root[i * 3], y = B.root[i * 3 + 1], L = [], fast = many(x >= 0 ? 0 : 1), r = fast ? 0.0032 : 0.0014; for (let j = 0; j < B.n; j++) { if (j === i || !B.alive[j] || B.seen[j] < 0.3 || B.kind[j] > 1 || keep(j)) continue; const d = Math.hypot(B.root[j * 3] - x, B.root[j * 3 + 1] - y); if (d < r) L.push([d, j]); } return L.sort((a, b) => a[0] - b[0]).slice(0, fast ? 5 : 2).map(q => q[1]); }
  const letFall = q => { for (const x of q.all) loose.drop(x.h, q.dir.clone().multiplyScalar(0.02)); };
  function take(i, on = false) {
    if (held) { letFall(held); held = null; }
    const n = V(B.frame[i * 9 + 6], B.frame[i * 9 + 7], B.frame[i * 9 + 8]), len = B.len[i] * B.left[i], rho = Math.min(0.0024, len * 0.55), all = [i, ...beside(i)].map(hair), me = all[0], run = V(...me.pts[4]).sub(V(...me.pts[0])).normalize(), dir = (all.slice(1).forEach(x => x.off.addScaledVector(x.root.clone().sub(me.root), 0.42)), run).multiplyScalar(0.8).addScaledVector(n, 0.75).normalize();
    grip = { i, all, root: me.root, rest: me.rest, n, dir, rho, k: 0, at: me.root.clone().addScaledVector(dir, rho) }; audio.play('lash_tweezers', { intensity: 0.35, position: touch.world(grip.rest) });
    const g = grip; feel.hold({ at: () => touch.world(g.rest), need: on ? 0.14 + 0.10 * B.rnd[i] : 0.26 + 0.20 * B.rnd[i], resist: 0.55, flow: 0, size: 0.12, r: 20, clean: '', sounds: { press: 'brow_tweezer_pull', give: 'brow_pluck' }, onPress: k => { if (grip === g) shape(g, k); }, onGive: () => out(g), onSlip: () => { if (grip === g) back(g); } });
  }
  /** The hair between root and points goes tight; the skin follows. */
  function shape(g, k) {
    g.k = k; const up = 0.0009 * k, G0 = g.root.clone().addScaledVector(g.dir, up + g.rho * (0.90 + 0.10 * k)), m = 4, a = V(), b = V(), tail = V(), G = V(), r = V(), ax = V().crossVectors(g.dir, g.n).normalize(); g.at = G0; skin.dents[4].set({ point: { rest: g.rest }, radius: 0.0021, depth: -up * 1.05, move: g.dir.clone().multiplyScalar(0.0003 * k) });
    for (const x of g.all) { r.copy(x.root).addScaledVector(g.dir, up); G.copy(G0); if (x !== g.all[0]) G.add(x.off); tail.set(...x.pts[m]); x.h.pts = x.pts.map((p, q) => { a.set(...p); if (q <= m) { b.copy(r).lerp(G, q / m); a.lerp(b, clamp(k * 1.6)); a.addScaledVector(g.n, 0.00005); } else { b.set(...p).sub(tail).applyAxisAngle(ax, -0.5 * k).add(G); a.lerp(b, clamp(k * 1.6)); } return a.toArray(); }); loose.shape(x.h); }
  }
  function out(g) {
    for (const x of g.all) { B.seen[x.i] = x.was; S.pluck(x.i, { pore: 0.8, bump: 0.7 }); skin.paint('red', { rest: x.rest }, 0.0026, 0.20 / Math.sqrt(g.all.length), { hardness: 0.05 }); x.pts = x.h.pts.map(p => [...p]); } grip = null; skin.dents[4].set({ point: { rest: g.rest }, radius: 0.0021, depth: 0 }); skin.dents[4].off(); held = { all: g.all, dir: g.dir, n: g.n, at: g.at.clone(), from: g.at.clone(), t: 0 }; busy = 0.12; skin.fade('red', 40); face.both('eyeSquint', 0.22, 0.03); face.both('browDown', 0.26, 0.04); face.both('mouthPress', 0.24, 0.05); setTimeout(() => { face.both('eyeSquint', 0, 0.35); face.both('browDown', 0, 0.4); face.both('mouthPress', 0, 0.5); }, 90); for (const x of g.all) onPluck(x.i);
  }
  function back(g) { for (const x of g.all) { loose.remove(x.h); B.seen[x.i] = x.was; S.put(x.i); } grip = null; skin.dents[4].off(); }
  return {
    down(c) { const h = spot(c); if (!h || busy > 0) return !!h; const i = nearest(h.rest, slack(h, 0.0024, 17)); if (i < 0) return outside(h.rest.x, h.rest.y) < 0.014; take(i); return true; },
    move(c) { if (grip || busy > 0) return; const h = spot(c); if (!h) return; const i = nearest(h.rest, slack(h, many(h.rest.x >= 0 ? 0 : 1) ? 0.0024 : 0.0015, 11)); if (i >= 0) take(i, true); },
    up() { },
    leave() { if (grip) back(grip); if (held) { letFall(held); held = null; } },
    hover(c) { const h = spot(c); return h ? nearest(h.rest, 0.0022) : -1; },
    step(dt) {
      busy = Math.max(0, busy - dt); if (!held) return; const g = held; g.t += dt; const e = 1 - Math.exp(-g.t / 0.045), d = g.dir.clone().multiplyScalar(0.0062 * e).addScaledVector(g.n, 0.004 * e); if (ctx.touch.tip) d.copy(ctx.touch.tip).sub(g.from); g.at.copy(g.from).add(d); const s = V().crossVectors(g.dir, g.n).normalize(), G = feel.gravity.clone().normalize();
      g.all.forEach((x, k) => { const w = 0.0011 * Math.exp(-g.t * 7) * Math.sin(g.t * 55 + k * 1.3); x.h.pts = x.pts.map((p, q) => { const u = (4 - q) / 4, lag = q < 4 ? u * u : 0; return [0, 1, 2].map(c => p[c] + d.getComponent(c) + (s.getComponent(c) * w - g.dir.getComponent(c) * 0.0008 * (1 - Math.exp(-g.t * 9))) * lag + G.getComponent(c) * 0.0006 * lag * (1 - Math.exp(-g.t * 5))); }); loose.shape(x.h); }); if (g.t > 2.2) { letFall(g); held = null; }
    },
    get grip() { return grip; }, get held() { return held; },
    /** Where the points are, in head space, when they hold something. */
    get tip() { return grip ? grip.at : held && held.t < 0.30 ? held.at : null; }
  };
}
