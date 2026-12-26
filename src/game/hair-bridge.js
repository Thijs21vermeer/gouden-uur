// The only file that talks to src/hair/hair.js. Every call is wrapped: a failing hair action never stops the game.
// The rest of the game uses world metres, sRGB colours 0..1 and { n: strands changed }.
import * as THREE from 'three';
import { coils } from './coils.js';
import { isShort } from '../hair/stand.js';
import { dist } from './colour.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lin = v => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), srgb = v => (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055);
const count = r => (typeof r === 'number' ? r : r?.strands ?? 0), idOf = r => (r && typeof r === 'object' ? r.section ?? r.id ?? null : r ?? null);
const ZN = ['fringe', 'top', 'crown', 'left', 'right', 'back', 'nape'];

export function makeHair(hair, scalp, warn = () => {}) {
  const seen = new Set(), oops = (k, e) => { if (!seen.has(k)) { seen.add(k); warn('hair.' + k, e); } };
  const call = (k, ...a) => { if (!hair || typeof hair[k] !== 'function') { oops(k, 'missing'); return null; } try { return hair[k](...a); } catch (e) { oops(k, e); return null; } }, act = (k, ...a) => count(call(k, ...a));
  const M4 = new THREE.Matrix4(), toHead = new THREE.Matrix4(); let has = false;                      // head movement since the rest pose
  const w = v => (has ? v.applyMatrix4(M4) : v);

  // from the scalp mesh: middle and outward direction of every zone, and points on the front hairline and the crown
  const zones = {}, pts = []; {
    const g = scalp.geometry, at = (...n) => n.map(k => g.attributes[k]).find(Boolean), p = at('position'), n = at('normal'), z = at('_zone', '_ZONE'), d = at('color', 'COLOR_0', 'color_0'), v = V(); scalp.updateWorldMatrix?.(true, false);
    for (let i = 0; i < p.count; i++) { if (d && d.getX(i) < .45) continue; v.fromBufferAttribute(p, i).applyMatrix4(scalp.matrixWorld); pts.push(v.clone()); const k = zones[z ? Math.round(z.getX(i)) : 1] ||= { centre: V(), normal: V(), n: 0 }; k.centre.add(v); if (n) k.normal.add(v.fromBufferAttribute(n, i)); k.n++; } Object.values(zones).forEach(k => { k.centre.divideScalar(k.n); k.normal.normalize(); });
  }
  const any = Object.values(zones)[0] || { centre: V(0, 1.3, -.08), normal: V(0, .3, -1).normalize() }; for (let i = 0; i < 7; i++) zones[i] ||= any;
  const front = x => pts.reduce((b, p) => (p.y > 1.25 && Math.abs(p.x - x) < .01 && (!b || p.z > b.z) ? p : b), null)?.clone() || V(x, 1.33, .075), crown = x => pts.reduce((b, p) => (Math.abs(p.x - x) < .012 && Math.abs(p.z + .035) < .012 && (!b || p.y > b.y) ? p : b), null)?.clone() || V(x, 1.36, -.035);

  let last = null; const rc = new THREE.Raycaster(), headAt = V(0, 1.25, -.01);
  // How much would fall? hair.previewCut only counts strands, so the length is read from the guide lines when they are reachable.
  function falls(blade) {
    const I = hair?._; if (!I?.sim?.p || !I.bladeOf) return null; try { const S = I.sim, R = I.bladeOf(blade), P = S.p, M = S.M; let s = 0, c = 0, mx = 0; const all = []; for (let g = 0; g < S.G; g++) { if (S.mode[g] === 2) continue; let d0 = 0; for (let i = 0; i < S.live[g] && i < M; i++) { const k = (g * M + i) * 3, x = P[k] - R.c.x, y = P[k + 1] - R.c.y, z = P[k + 2] - R.c.z, d = x * R.n.x + y * R.n.y + z * R.n.z; if (i && d * d0 < 0 && Math.abs(x * R.u.x + y * R.u.y + z * R.u.z) < R.hu + .012 && Math.abs(x * R.v.x + y * R.v.y + z * R.v.z) < R.hv + .012) { const off = S.mean[g] - S.a[i]; if (off < .001) break; s += off; c++; all.push(off); mx = Math.max(mx, off); break; } d0 = d; } } if (!c) return { removed: 0, max: 0, mid: 0, high: 0, n: 0 }; all.sort((x, y) => x - y); return { removed: s / c, max: mx, mid: all[c >> 1], high: all[Math.floor(c * .8)], n: c }; } catch { return null; }
  }
  // Points along the lock that was picked, from root to end: lets one touch paint the ends of that lock.
  function lock(h) {
    try { if (typeof hair.strandPoints === 'function') return hair.strandPoints(h); const S = hair._.sim, g = h.guide, o = g * S.M, L = S.mean[g] || S.L, out = []; for (let i = 0; i < S.live[g] && i < S.M; i++) out.push({ p: w(V(S.p[(o + i) * 3], S.p[(o + i) * 3 + 1], S.p[(o + i) * 3 + 2])), t: Math.min(1, S.a[i] / L) }); return out; } catch { return null; }
  }
  // Which places get paint: brushing over a lock with "ends" chosen paints that whole end, not only the spot under the pointer.
  // o.spot: only where the brush is.
  function spots(h, point, o) {
    // the wide brush works a whole section: it also reaches the layer below, and the first touch fills in the roots above it, up to the crown
    if (o.deep) { const out = [point], a = V(headAt.x - point.x, 0, headAt.z - point.z), d = a.length(); if (d > .045) out.push(point.clone().addScaledVector(a.divideScalar(d), Math.min(d - .03, o.radius * .75))); if (o.root && h) { const l = lock(h) || []; let near = 0, m = 9, prev = point; l.forEach((q, i) => { const e = q.p.distanceTo(point); if (e < m) { m = e; near = i; } }); for (let i = near - 1; i >= 0; i--) if (l[i].p.distanceTo(prev) > o.radius * .7 || (i === 0 && l[i].p.distanceTo(prev) > .015)) { out.push(l[i].p); prev = l[i].p; } } return out; }
    if (!h || o.spot || (o.from <= 0 && o.to >= 1 && !o.foil)) return [point]; const l = lock(h); if (!l || l.length < 2) return [point]; if (o.to < 1) return [l[0].p.clone().lerp(l[1].p, .4)];
    const out = []; let prev = null; for (const q of l) { if (q.t < o.from - .02) continue; if (prev && q.p.distanceTo(prev) < Math.max(.012, o.radius * .9)) continue; out.push(q.p); prev = q.p; } return out.length ? out : [l[l.length - 1].p];
  }

  // the hair module's own answer, when it has that function
  const toLocal = p => (has ? p.clone().applyMatrix4(toHead) : p.clone());
  const own1 = f => (typeof hair?.[f] === 'function' ? call(f) : null);
  const B = {
    oops, raw: hair, zones, front, crown, ownClips: !!hair && !hair.mock,
    // Which style can be seen in her hair now, whatever was done to it? Shares of the lengths that were curled or straightened compared with her own hair, and how much fuller it is than flat (1 = as it falls).
    styled() {
      try { const { sim: S, S: st } = hair._, own = st.curl0; let n = 0, up = 0, down = 0, full = 0, k = 0; for (let g = 0; g < S.G; g++) { if (S.mode[g] === 2) continue; full += S.vol[g]; k++; for (let i = 3; i < S.live[g] - 1; i++) { const j = g * S.M + i, d = S.curl[j] - (own?.[j] ?? 0); if (S.a[i] < .07) continue; n++; if (d > .35) up++; else if (d < -.15) down++; } } return { curl: up / (n || 1), straight: down / (n || 1), full: full / (k || 1) }; } catch { return null; }
    },
    strands() { return call('stats')?.strandsTotal || 0; },   // how many hairs she has: another version of the hair can have another number
    clock: 0,   // seconds that the hair itself has lived: on a slow computer it moves on at most 0.05 s per picture
    // Is a lifted lock really up? dir: the way it has to point, in the room. The middle and the ends of nearly all of its hair must point that way.
    isUp(sec, dir) {
      try { const S = hair._.sim, o = [...hair._.S.sections.values()].find(s => s.id === sec); if (!o) return true; const d = V().copy(dir).transformDirection(toHead); let up = 0, all = 0; for (const g of o.guides) { const n = S.live[g] - 1; if (n < 3) continue; const a = (g * S.M) * 3; for (const i of [n >> 1, n - 1]) { const k = a + i * 3, x = S.p[k] - S.p[a], y = S.p[k + 1] - S.p[a + 1], z = S.p[k + 2] - S.p[a + 2]; all++; if ((x * d.x + y * d.y + z * d.z) / Math.hypot(x, y, z) > .9) up++; } } return all === 0 || up / all > .85; } catch { return true; }
    },
    update(dt, m, chest) { B.clock += Math.min(.1, dt || 0); if (m) { M4.copy(m); toHead.copy(m).invert(); has = true; call('setHeadMotion', m, chest); } call('update', dt); },
    pick(ray, wide) { const h = call('pick', ray, wide); if (!h || !h.point) return null; h.zone = h.zoneIndex ?? (typeof h.zone === 'string' ? ZN.indexOf(h.zone) : h.zone); return h; },
    comb(point, direction, radius, strength, from, o) { const a = from ? from.clone() : point.clone().addScaledVector(direction, -.012); const r = call('comb', a, point, radius, clamp(strength, 0, 1), o); B.resistance = r?.resistance ?? 0; return count(r); },
    wet: (p, r, k) => act('wet', p, r, k), lather: (p, r, k) => act('lather', p, r, k), rinse: (p, r, k) => act('rinse', p, r, k), towel: (p, r) => act('towel', p, r),
    dry: (p, dir, r, heat, power, dt) => act('dry', p.clone().addScaledVector(dir, -.13), dir, r * 1.1, clamp(power, .1, 1), dt * heat * 2),
    brushOut(p, dir, r, vol, dt) { act('dry', p.clone().addScaledVector(dir, -.03), dir, r, .12, dt * 14); if (B.short(p)) return B.comb(p, dir, r, .8, null, { byHand: true, lift: vol }); if (vol < .3) return B.comb(p, dir, r, .8); return act('brushOut', p, vol > .5 ? V(dir.x * .3, 1, dir.z * .3).normalize() : dir, r * (.7 + vol * .5)); },
    // short hair that can be put in a model (hair/stand.js): at a place, or on most of the top of her head
    short(p) { try { const S = hair._.sim, c = S.centre, q = p ? (has ? p.clone().applyMatrix4(toHead) : p) : null; let n = 0, k = 0; for (let g = 0; g < S.G; g += 3) { const x = S.root[g * 3], y = S.root[g * 3 + 1], z = S.root[g * 3 + 2]; if (q ? Math.hypot(x - q.x, y - q.y, z - q.z) > .06 : y < c[1] + .05) continue; k++; if (isShort(S, g)) n++; } return k > 0 && n > k * .5; } catch { return false; } },
    wax: (p, r, amount, shine) => act('wax', p, r, amount, shine),
    volume: (p, r, vol) => { let n = 0; for (let i = 0; i < 1 + Math.round(vol * 2); i++) n = act('brushOut', p, V(0, 1, 0), r); return n; },
    curl: (p, dir, r, barrel, dt) => act('curl', p, r, barrel, dt), straighten: (p, dir, r, k, dt) => act('straighten', p, r, dt * (.6 + k)), spray: (p, r) => act('spray', p, r), oil: (p, r) => act('oil', p, r),
    // One slice for a foil: most strands of the picked lock, no wider than asked, the way it is woven out with a tail comb.
    // Gives those strands and the path they follow together, in head space, so that the foil fits round exactly the hair that is painted.
    slice(h, width) {
      const S = hair?._?.sim, T = hair?._?.strands, P = hair?._?.pigment; if (!h || h.guide == null || !S?.p || !T?.prep || !T.at || !P?.paint || S.mode[h.guide]) return null;
      try {
        const o = h.guide * S.M, q = toLocal(h.point), c = toLocal(headAt), pt = i => V(S.p[(o + i) * 3], S.p[(o + i) * 3 + 1], S.p[(o + i) * 3 + 2]), n = Math.min(S.live[h.guide], S.M), way = [], arc = [0]; for (let i = 0; i < n; i++) { way.push(pt(i)); if (i) arc.push(arc[i - 1] + way[i].distanceTo(way[i - 1])); } if (n < 4) return null;
        const at = a => { let i = 1; while (i < n - 1 && arc[i] < a) i++; const f = Math.min(1, (a - arc[i - 1]) / (arc[i] - arc[i - 1] || 1)), p = way[i - 1].clone().lerp(way[i], f), t = way[Math.min(n - 1, i + 1)].clone().sub(way[Math.max(0, i - 2)]).normalize(), out = p.clone().sub(c); if (p.y < c.y) out.y *= .25; out.addScaledVector(t, -out.dot(t)).normalize(); return { p, t, out, side: V().crossVectors(t, out).normalize() }; };
        let near = 0, m = 9; way.forEach((p, i) => { const d = p.distanceTo(q); if (d < m) { m = d; near = i; } }); const aH = Math.max(.03, arc[near]), F = at(aH), d = V(), R = T.root, r2 = (width + .08) ** 2, all = [], rel = f => { const k = T.o; d.set(k[0], k[1], k[2]).sub(f.p); return [d.dot(f.side), d.dot(f.t), d.dot(f.out)]; };
        let ids = []; for (let s = 0; s < T.count; s++) { const x = R[s * 3] - way[0].x, y = R[s * 3 + 1] - way[0].y, z = R[s * 3 + 2] - way[0].z; if (x * x + y * y + z * z > r2 || T.fine?.[s] || S.mode[T.s0[s * 4]] || T.cut(s) < aH || (s * 2654435761 >>> 0) / 4294967296 > .86) continue; T.prep(s); T.at(aH); const [a, b, e] = rel(F); if (Math.abs(a) < width / 2 && Math.abs(b) < .07 && e > -.035) all.push([s, Math.max(Math.abs(b) / .034, -e / .02)]); }
        for (const lim of [1, 1.4, 2.1]) { ids = all.filter(q => q[1] < lim).map(q => q[0]); if (ids.length > 9000 * width) break; }   // thin hair there: take a little more of it
        T.e.s = -1; if (ids.length < 12) return null;
        const some = ids.filter((_, i) => i % Math.ceil(ids.length / 90) === 0), cuts = some.map(s => T.cut(s)).sort((a, b) => a - b), end = Math.min(arc[n - 1], cuts[Math.floor(cuts.length * .6)]), N = 18, rows = Array.from({ length: N + 1 }, (_, j) => ({ ...at(.016 + (end - .016) * j / N), a: .016 + (end - .016) * j / N, x: [], z: [] }));
        for (const s of some) { T.prep(s); for (const r of rows) { if (T.cut(s) < r.a) break; T.at(r.a); const [a, , e] = rel(r); r.x.push(a); r.z.push(e); } } T.e.s = -1;
        const part = (l, f) => l[Math.min(l.length - 1, Math.floor(l.length * f))], pts = [], wide = [];
        // how high the hair lies there, that of other locks included: the foil goes on top of it all
        const top = rows.map(r => { const l = []; for (let g = 0; g < S.G; g++) { if (S.mode[g]) continue; for (let i = 2; i < S.live[g] && i < S.M; i++) { const k = (g * S.M + i) * 3, x = S.p[k] - r.p.x, y = S.p[k + 1] - r.p.y, z = S.p[k + 2] - r.p.z; if (x * x + y * y + z * z > .0036) continue; const e = x * r.out.x + y * r.out.y + z * r.out.z; if (e > -.01 && e < .032 && Math.abs(x * r.side.x + y * r.side.y + z * r.side.z) < width * .6 + .004) l.push(e); } } l.sort((a, b) => a - b); return l.length ? part(l, .93) + .003 : 0; }), high = top.map((_, i) => Math.max(top[Math.max(0, i - 1)], top[i], top[Math.min(N, i + 1)])), lie = high.map((h, i) => (high[Math.max(0, i - 1)] + 2 * h + high[Math.min(N, i + 1)]) / 4); for (const [i, r] of rows.entries()) { if (r.x.length < 6) break; r.x.sort((a, b) => a - b); r.z.sort((a, b) => a - b); const lo = part(r.x, .05), hi = part(r.x, .95); pts.push(r.p.clone().addScaledVector(r.side, (lo + hi) / 2).addScaledVector(r.out, Math.max(lie[i], part(r.z, .85)))); wide.push(hi - lo); } if (pts.length < 5) return null;
        // the hair lies apart a little towards the ends: the foil gets wider with it in one straight line
        const K = wide.length, mu = (K - 1) / 2, mw = wide.reduce((a, b) => a + b, 0) / K, sl = wide.reduce((a, b, i) => a + (i - mu) * (b - mw), 0) / wide.reduce((a, _, i) => a + (i - mu) ** 2, 0), w0 = Math.max(width * .8, mw - sl * mu), w1 = Math.min(w0 * 1.9 + .01, Math.max(w0, mw + sl * mu));
        const arcs = rows.slice(0, pts.length).map(r => +r.a.toFixed(4)); return { ids, pts, width: [w0, w1], g: h.guide, arcs, rest: B.way(h.guide, arcs) };
      } catch (e) { oops('slice', e); return null; }
    },
    // where the guide hair of a lock runs now, at these distances from its root (head space): what lies on the lock goes along with it
    way(g, arcs) {
      const S = hair?._?.sim; if (!S?.p || g == null || !(S.live[g] > 1)) return null; const o = g * S.M * 3, n = Math.min(S.live[g], S.M), P = S.p, out = new Array(arcs.length * 3); let i = 1, from = 0, l = Math.hypot(P[o + 3] - P[o], P[o + 4] - P[o + 1], P[o + 5] - P[o + 2]);
      for (let j = 0; j < arcs.length; j++) { while (i < n - 1 && from + l < arcs[j]) { from += l; i++; const k = o + i * 3; l = Math.hypot(P[k] - P[k - 3], P[k + 1] - P[k - 2], P[k + 2] - P[k - 1]); } const k = o + i * 3, f = Math.min(1, (arcs[j] - from) / (l || 1)); for (let e = 0; e < 3; e++) out[j * 3 + e] = P[k - 3 + e] + (P[k + e] - P[k - 3 + e]) * f; } return out;
    },
    // paints whole strands, from root to end; rgb = null bleaches
    paintSlice(sl, rgb, k) { const P = hair._.pigment, T = hair._.strands, S = hair._.sim, K = P.K || 8, p = V(sl.pts[2].x, sl.pts[2].y, sl.pts[2].z); w(p); act(rgb ? 'colour' : 'bleach', p, .003, ...(rgb ? [rgb, .03] : [.03]), 0); for (const s of sl.ids) for (let e = 0; e < K; e++) { if (e / K * S.L > T.cut(s)) break; const a = k * (e ? 1 : .8); if (rgb) P.paint(s, e, rgb, a); else P.paintBleach(s, e, a); } return sl.ids.length; },
    colour(p, o, rgb, k, h) { const c = rgb.map(lin); let n = 0; if (o.slice) return B.paintSlice(o.slice, c, clamp(o.strength * k, 0, 1)); for (const q of spots(h, p, o)) n += act('colour', q, o.radius, c, clamp(o.strength * k, 0, 1), o.from > 0 ? 1 - o.from : 0); return n; },
    bleach(p, o, level, h) { let n = 0; if (o.slice) return B.paintSlice(o.slice, null, clamp(o.strength * level, 0, 1)); for (const q of spots(h, p, o)) n += act('bleach', q, o.radius, clamp(o.strength * level, 0, 1), o.from > 0 ? 1 - o.from : 0); return n; },
    develop: (share, sec) => act('develop', share, sec),
    // paint only where there is none yet: what is already on keeps its own colour
    fillBare(rgb, bl, k) { try { const P = hair._.pigment, T = hair._.strands, L = hair._.sim.L, K = 8, c = rgb && rgb.map(lin); let n = 0; for (let s = 0; s < T.count; s++) for (let j = 0; j < K; j++) { if (j / K * L > T.cut(s)) break; if (P.paste[P.seg(s, j) * 4 + 3] >= 40) continue; if (bl > .05) P.paintBleach(s, j, bl * .7); if (c) P.paint(s, j, c, k); n++; } return n; } catch (e) { B.oops?.('fillBare', e); return 0; } },
    thin(p, right, amount) { const a = p.clone().addScaledVector(right, -.026), b = p.clone().addScaledVector(right, .026), f = p.clone().sub(V(0, p.y, 0)); return act('thin', { a, b, normal: V(0, 1, 0), reach: .035 }, amount, f); },
    // the share of the hair under the thinning scissors that was thinned before; about .4 of a lock is the most
    thinned(p, r = .035) { try { const { sim: S, strands: T } = hair._, q = toLocal(p); let n = 0, t = 0; for (let g = 0; g < S.G; g++) { if (S.mode[g] === 2) continue; let near = false; for (let i = 1; i < S.live[g] && !near; i++) { const k = (g * S.M + i) * 3; near = (S.p[k] - q.x) ** 2 + (S.p[k + 1] - q.y) ** 2 + (S.p[k + 2] - q.z) ** 2 < r * r; } if (near) for (let e = T.start[g]; e < T.start[g + 1]; e++) { n++; t += T.thin[T.list[e]]; } } return n ? t / n : 0; } catch { return 0; } },
    clipper: (p, dir, guard, way) => act('clipper', p, dir, guard, way), sweep(p, r) { const q = call('sweep', p, r); return { strands: q?.strands || 0, left: q?.left ?? 0 }; },
    preview(blade) { if (!blade) { if (B.previewing) call('previewCut', null); B.previewing = false; return { n: 0, removed: 0 }; } B.previewing = true; const r = call('previewCut', blade); if (r?.typicalCm != null) return { n: count(r), removed: r.cm / 100, max: r.maxCm / 100, high: r.highCm / 100, mid: r.typicalCm / 100 }; const f = falls(blade); return { n: count(r), removed: r?.cm != null ? r.cm / 100 : f?.removed ?? 0, max: f?.max ?? 0, high: f?.high, mid: f?.mid ?? (r?.cm != null ? r.cm / 100 : null) }; },
    // the place on the picked lock that lies `len` metres from its root; short = the lock ends before that
    along(h, len) { const l = lock(h); if (!l || l.length < 2) return null; let d = 0; for (let i = 1; i < l.length; i++) { const e = l[i].p.distanceTo(l[i - 1].p); if (d + e >= len) return { p: l[i - 1].p.clone().lerp(l[i].p, (len - d) / (e || 1)), short: false }; d += e; } return { p: null, short: true, len: d }; },
    probe(blade) { const f = falls(blade); if (f) return f; const r = B.preview(blade); B.preview(null); return r; },
    cut(blade, section, ragged, more) { B.previewing = false; const o = { ...more }; if (section != null) o.section = section; if (ragged) o.ragged = ragged; const r = call('cut', blade, o); return { n: count(r), removed: (r?.cm ?? 0) / 100, max: (r?.maxCm ?? r?.cm ?? 0) / 100 }; },
    // a lock around the picked hair, or a whole zone; angle in degrees, 0 = as it falls, 90 = straight out
    section: x => idOf(call('autoSection', x)), lift(section, angle) { const r = call('lift', section, angle); return r && idOf(r) != null ? r : null; }, release: s => act('release', s), clipIt: s => call('clip', s), unclip: s => act('unclip', s),
    part(...l) { return act('part', l.map(p => w(p.clone()))); }, partLine: l => act('part', l.map(p => p.clone())), hairline: front, crown,   // part: places on the head itself; partLine: a line drawn in the room
    partAt(x0, x1 = x0) { return B.part(front(x0), crown(x1)); },
    fringeForward() { for (let k = 0; k < 2; k++) for (const x of [-.045, -.03, -.015, 0, .015, .03, .045]) { const p = front(x), a = p.clone().add(V(0, .012, .004)), m = p.clone().add(V(x * .1, -.02, .02)), b = p.clone().add(V(x * .12, -.075, .026)); call('comb', w(a), w(m.clone()), .02, .9); call('comb', w(m), w(b), .02, .9); } },
    uncomb(c) { for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2, d = V(Math.sin(a), 0, Math.cos(a)); if (d.z > .55) continue; let p = c.clone().addScaledVector(d, .1).add(V(0, .06, 0)); for (let j = 0; j < 9; j++) { const q = p.clone().add(V(0, -.05, 0)); call('comb', p, q, .05, .6); p = q; } } },
    // other hair on the same head: for a next visit
    restyle(style) { const r = call('setStyle', style); B.previewing = false; return r != null; },
    // the lock that was picked, from root to end, for a sheet of foil
    lockLine: h => lock(h),
    // places that move along with her head: keep them in head space
    toHead: v => (has ? v.applyMatrix4(toHead) : v), toWorld: w,
    snapshot: () => call('snapshot'), restore: s => { if (s) call('restore', s); B.previewing = false; },
    all(k) { const c = V(0, 1.1, 0), n = { wet: 3, rinse: 6, towel: 4 }[k] || 1; for (let i = 0; i < n; i++) { if (k === 'wet') B.wet(c, 1.6, .6); if (k === 'rinse') B.rinse(c, 1.6, .8); if (k === 'towel') B.towel(c, 1.6); } if (k === 'dry') for (const y of [1.44, 1.2, 1.44, 1.2]) act('dry', V(0, y, 0), V(0, -1, 0), .4, .02, 60); },
    // Cut hair on the floor. Each lock is taken where you see it (the middle of its hairs), not where it was cut off.
    lying() { try { const F = hair._.fallen, out = []; if (!F?.lk || !F.st || !F.range) return null; const P = Math.floor(F.pos.length / 4 / F.max); for (let i = 0; i < F.locks; i++) { if (F.st[i * 14 + 6] !== 2) continue; const k = i * 16, [a, e] = F.range(i), d = Math.max(1, Math.floor((e - a) / 5)); const v = V(), t = new THREE.Quaternion(F.lk[k + 4], F.lk[k + 5], F.lk[k + 6], F.lk[k + 7]); let n = 0; for (let q = a; q < e; q += d) { const m = (q * P + (P >> 1)) * 4; v.x += F.pos[m]; v.y += F.pos[m + 1]; v.z += F.pos[m + 2]; n++; } if (n) { v.divideScalar(n).applyQuaternion(t); out.push({ x: F.lk[k] + v.x, z: F.lk[k + 2] + v.z }); } } return out; } catch { return null; } },
    // how many locks lie there and where most of them are; null when that cannot be read
    floorHair() { const at = B.lying(); if (!at) return null; if (!at.length) return { n: 0 }; const b = new Float64Array(12), dir = p => (Math.round(Math.atan2(p.x, p.z) / (Math.PI / 6)) + 12) % 12, sum = q => b[q] + b[(q + 1) % 12] + b[(q + 11) % 12]; for (const p of at) b[dir(p)]++; let m = 0; for (let q = 1; q < 12; q++) if (sum(q) > sum(m)) m = q; let x = 0, z = 0, c = 0; for (const p of at) if (Math.min((dir(p) - m + 12) % 12, (m - dir(p) + 12) % 12) < 2) { x += p.x; z += p.z; c++; } return { n: at.length, x: x / c, z: z / c }; },
    // The cape comes off: what lay on it, or stopped halfway down it, falls on. A function of the hair module goes first when there is one.
    shakeOff() { if (typeof hair?.shakeOff === 'function') call('shakeOff'); },
    clippersReady() { if (typeof hair?.clippersReady === 'function') call('clippersReady'); },
    // average colour of only the hair that was dyed or bleached, or null when that cannot be read
    tone(base) {
      try {
        const P = hair._.pigment, S = hair._.strands, L = hair._.sim.L, K = 8, l = []; if (!P.treated) return null;
        for (let s = 0; s < S.count; s += 13) for (let k = 0; k < K; k++) { if (k / K * L > S.cut(s)) break; const i = P.seg(s, k); if (!P.treated[i]) continue; const c = [0, 1, 2].map(e => (P.col[i * 4 + e] / 255) ** 2); l.push([base ? dist(c.map(srgb), base) : 0, c]); } if (l.length < 40) return null;
        // the half that changed most is what you see: a hair that only caught a little paint must not water the colour down
        if (base) l.sort((a, b) => b[0] - a[0]); const m = base ? l.slice(0, Math.ceil(l.length / 2)) : l; return [0, 1, 2].map(e => srgb(m.reduce((a, q) => a + q[1][e], 0) / m.length));
      } catch { return null; }
    },
    colourOf() { const own = own1('meanColour'); if (Array.isArray(own)) return own; const m = call('measure'); if (Array.isArray(m?.colour)) return m.colour; try { const P = hair._.pigment, S = hair._.strands, L = hair._.sim.L, K = P.col.length / 4 / P.n * (P.n / (256 * P.rows)), c = [0, 0, 0]; let n = 0; for (let s = 0; s < S.count; s += 23) for (let k = 0; k < K; k += 1) { if (k / K * L > S.cut(s)) break; const i = P.seg(s, k) * 4; for (let e = 0; e < 3; e++) c[e] += (P.col[i + e] / 255) ** 2; n++; } return c.map(v => srgb(v / n)); } catch { return [.8, .66, .44]; } },
    measure() {
      const m = call('measure') || {}, z = m.zones || {}, zl = k => (z[k]?.mean != null ? z[k].mean / 100 : last?.backLength ?? .44);
      return last = { backLength: zl('back'), left: (m.leftCm ?? 44) / 100, right: (m.rightCm ?? 44) / 100, evenness: m.evenness ?? .8, wetness: m.wetness ?? 0, volume: (m.volumeCm ?? 0) / 10, tangles: m.tangles ?? 0, colour: B.colourOf(), zones: z };
    },
    // The outline of her haircut: the length of the longest hairs (one in ten is longer) at the left, the right and the back. Layers and a fringe do not change it.
    outline() {
      try { const T = hair._.strands, z = T.zone, l = { 3: [], 4: [], 5: [], 6: [] }; for (let s = 0; s < T.count; s += 7) { if (T.fine?.[s]) continue; l[z[s]]?.push(T.cut(s)); } l[5].push(...l[6]); return [3, 4, 5].map(k => { const a = l[k].sort((x, y) => x - y); return a.length > 20 ? a[Math.floor(a.length * .9)] : null; }); }
      catch { const z = (call('measure') || {}).zones || {}; return ['left', 'right', 'back'].map(k => (z[k]?.max != null ? z[k].max / 100 : null)); }
    },
    // How far the hair sticks out towards the viewer at a height: `to` is a level direction from her head to the camera. null when nothing hangs there.
    reach(y, to, c) {
      if (typeof hair?.reach === 'function') return call('reach', y, to) ?? null;
      try { const S = hair._.sim, P = S.p, d = []; for (let g = 0; g < S.G; g++) { if (S.mode[g] === 2) continue; for (let i = 2; i < S.live[g]; i++) { const k = (g * S.M + i) * 3; if (Math.abs(P[k + 1] - y) > .016) continue; const x = P[k] - c.x, z = P[k + 2] - c.z; if (Math.abs(x * to.z - z * to.x) > .09) continue; const r = x * to.x + z * to.z; if (r > 0) d.push(r); } } if (d.length < 6) return null; d.sort((a, b) => a - b); return d[Math.floor(d.length * .85)]; } catch { return null; }
    },
    // Water and foam in the hair right now, 0..1 (cheap enough to ask several times a second).
    now() { const own = own1('now'); if (own) return own; try { const S = hair._.sim; let w = 0, f = 0, n = 0; for (let g = 0; g < S.G; g += 3) for (let i = 2; i < S.live[g] - 2; i += 2) { const j = g * S.M + i; w += S.wet[j]; f += S.foam[j]; n++; } return { wet: n ? w / n : 0, foam: n ? f / n : 0 }; } catch { const m = call('measure'); return { wet: m?.wetness ?? 0, foam: null }; } },
    // Can the hair module fill the tables for the graphics card by itself? Then a save leaves them out, and `repack` makes them again from what was kept.
    get canRepack() { const S = hair?._?.sim; return !!(S && typeof S.pack === 'function' && S.dirty?.fill && S.texP && S.texN && S.texA && S.n1); },
    repack(o) { const S = hair._.sim; S.dirty.fill(1); S.anyDirty = true; S.pack(); for (const k of ['n1', 'texP', 'texN', 'texA']) o.sim[k] = S[k].slice(); B.restore(o); },
    // Share of the hair with foam in it on each of the eight sides, from the crown to 20 cm below the middle of her head; null where hardly any hair hangs.
    foamSides(c, lim = .1) {
      try { const S = hair._.sim, P = S.p, has = Array(8).fill(0), all = Array(8).fill(0); for (let g = 0; g < S.G; g++) { if (S.mode[g] === 2) continue; for (let i = 2; i < S.live[g] - 1; i++) { const j = g * S.M + i, k = j * 3, x = P[k] - c.x, y = P[k + 1] - c.y, z = P[k + 2] - c.z; if (y < -.2 || Math.hypot(x, z) < .045) continue; const q = (Math.round(Math.atan2(x, z) / (Math.PI / 4)) + 8) % 8; all[q]++; if (S.foam[j] > lim) has[q]++; } } return has.map((h, q) => (all[q] < 40 ? null : h / all[q])); } catch { return null; }
    },
    // Is there still foam anywhere in her hair that you can see?
    foamy(lim = .1) { try { const S = hair._.sim; let n = 0; for (let g = 0; g < S.G; g++) { if (S.mode[g] === 2) continue; for (let i = 2; i < S.live[g] - 1; i++) if (S.foam[g * S.M + i] > lim && ++n > 12) return true; } } catch { /* then the counter decides */ } return false; },
    // The game takes off a few ends by itself, long after the cutting: that leaves no new clippings on her or on the floor.
    cutClean(...a) { const F = hair?._?.fallen, was = F?.save && F.load ? F.save() : null, r = B.cut(...a); if (was) try { F.load(was); } catch { /* then they simply lie there */ } return r; },
    // How much of the hair carries paint (0..1), and in which direction round her head the bare hair hangs.
    // Counted where the hair is, not where it grows: eight sides plus the crown, so a blond lock beside her face is never overlooked. Layers deep inside are hard to reach: 75 % counts as covered.
    painted() {
      const m = call('measure'), out = { share: m?.pasteCoverage ?? null, az: null, even: null }, N = 8;
      try {
        const P = hair._.pigment, T = hair._.strands, S = hair._.sim, K = 8, has = new Float64Array(N + 1), all = new Float64Array(N + 1), bx = new Float64Array(N + 1), bz = new Float64Array(N + 1); let cx = 0, cz = 0, c = 0; for (let s = 0; s < T.count; s += 37) { cx += T.root[s * 3]; cz += T.root[s * 3 + 2]; c++; } cx /= c; cz /= c;
        for (let s = 0; s < T.count; s += 11) { const g = T.s0[s * 4]; if (S.mode[g] === 2) { out.clipped = true; continue; } for (let k = 0; k < K; k++) { const a = (k + .5) / K * S.L; if (a > T.cut(s)) break; const i = Math.min(S.M - 1, Math.round(S.uOf(a))), j = (g * S.M + i) * 3, x = S.p[j] - cx, z = S.p[j + 2] - cz, q = Math.hypot(x, z) < .045 ? N : (Math.round(Math.atan2(x, z) / (Math.PI * 2) * N) + N) % N; all[q]++; if (P.paste[P.seg(s, k) * 4 + 3] > 40) has[q]++; else { bx[q] += x; bz[q] += z; } } }
        let sum = 0, w = 0, low = 2; for (let q = 0; q <= N; q++) { if (all[q] < 60) continue; const r = has[q] / all[q], v = Math.sqrt(all[q]); sum += Math.min(1, r / .75) * v; w += v; if (r < low) { low = r; out.az = Math.atan2(bx[q], bz[q]); } if (r < .6 && q < N) (out.bare ||= []).push(q / N * Math.PI * 2); } if (w) { out.even = sum / w; out.low = low; } out.sectors = [...has].map((h, q) => +(h / (all[q] || 1)).toFixed(2));
      } catch { const c = own1('coverage'), l = c ? [...c.sides, c.top].map((r, q) => [r, q]).filter(x => x[0] != null) : []; if (l.length) { out.clipped = c.clipped; out.even = l.reduce((a, x) => a + Math.min(1, x[0] / .75), 0) / l.length; const m = l.reduce((a, x) => (x[0] < a[0] ? x : a)); out.low = m[0]; out.az = m[1] < N ? m[1] / N * Math.PI * 2 : null; out.bare = l.filter(x => x[0] < .6 && x[1] < N).map(x => x[1] / N * Math.PI * 2); } }
      return out;
    },
    // height of every hanging end in the world: [y, direction round her head]
    tips(c = headAt) { const own = own1('tips'); if (Array.isArray(own)) return own.map(q => [q.y, q.azimuth, q.zone]); const S = hair?._?.sim; if (!S?.p || !S.mean || !S.a) return null; const v = V(), out = []; for (let g = 0; g < S.G; g++) { if (S.mode[g]) continue; let i = 1; while (i < S.M - 1 && S.a[i] < S.mean[g]) i++; const k = (g * S.M + i) * 3, f = Math.min(1, Math.max(0, (S.mean[g] - S.a[i - 1]) / (S.a[i] - S.a[i - 1] || 1))); v.set(S.p[k - 3] + (S.p[k] - S.p[k - 3]) * f, S.p[k - 2] + (S.p[k + 1] - S.p[k - 2]) * f, S.p[k - 1] + (S.p[k + 2] - S.p[k - 1]) * f); w(v); out.push([v.y, Math.atan2(v.x - c.x, v.z - c.z), S.zone?.[g]]); } return out; },
    // What still hangs below a height? Counts the guide locks whose end is lower, and in which direction round her head most of them are.
    below(y, c = V(0, 1.25, 0)) {
      const all = B.tips(c); if (!all) return null; const sides = Array(8).fill(0), ys = [], bin = new Float64Array(12), at = a => (Math.round(a / (Math.PI / 6)) + 12) % 12, hang = []; for (const [h, a] of all) { if (h > y - .018) continue; ys.push(h); hang.push(a); bin[at(a)]++; sides[(Math.round(a / (Math.PI / 4)) + 8) % 8]++; } ys.sort((a, b) => a - b);
      // the fullest side, not the average of all sides: that would point between two locks
      const sum = q => bin[q] + .7 * (bin[(q + 1) % 12] + bin[(q + 11) % 12]); let m = 0, sx = 0, sz = 0; for (let q = 1; q < 12; q++) if (sum(q) > sum(m)) m = q; for (const a of hang) if (Math.cos(a - m * Math.PI / 6) > .8) { sx += Math.sin(a); sz += Math.cos(a); }
      return { left: ys.length, sides, n: all.length, az: Math.atan2(sx, sz), end: ys.length ? ys[Math.floor(ys.length * .3)] : y };   // end: where most of that hair ends
    },
    // Where her hair ends: a fifth of the locks hang lower than this. Without access to the locks: feel upwards with rays from behind until there is hair.
    endsY(c = V(0, 1.25, 0)) { const all = B.tips(c)?.filter(q => q[2] !== 0).map(q => q[0]).sort((a, b) => a - b); if (all?.length > 40) return all[Math.floor(all.length * .2)]; return B.feelEnds(c); },
    feelEnds(c) { const o = V(), d = V(0, 0, 1), hair = y => { let k = 0; for (const x of [-.05, 0, .05]) { o.set(c.x + x, y, c.z - .8); rc.set(o, d); const h = B.pick(rc); if (h && h.point.z < c.z + .02) k++; } return k > 1; }; for (let y = .55; y < 1.3; y += .01) if (hair(y)) { for (let e = .008; e > .001; e -= .002) if (hair(y - e)) return y - e; return y; } return 1.1; },
  };
  const turn = new THREE.Matrix3(); Object.assign(B, coils(hair, B, call, { in: v => (has ? v.applyMatrix4(toHead) : v), out: w, turn: v => (has ? v.applyMatrix3(turn.setFromMatrix4(M4)).normalize() : v) }));
  return B;
}
