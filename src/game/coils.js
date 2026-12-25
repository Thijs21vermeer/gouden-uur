// What curls and coils need on top of the plain calls in hair-bridge.js: picking out, pressing flat, rubbing, scrunching, one curl, two-strand twists, and the round outline.
// It works on the guide hairs of src/hair (private names, listed in CONTRACT.md). Each function has a harmless answer when they cannot be reached.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function coils(hair, B, call, head) {               // head: { in(v) world to head, out(v) head to world }
  const S = () => hair._.sim; let rest = null;
  const tryIt = (f, other) => (...a) => { if (!hair?._?.sim?.p) return other; try { return f(...a); } catch (e) { B.oops?.('coils', e); return other; } };
  const each = (p, r, f) => { const s = S(), P = s.p; let n = 0; for (let g = 0; g < s.G; g++) { if (s.mode[g]) continue; let best = 0; for (let i = 1; i < s.live[g]; i++) { const k = (g * s.M + i) * 3, d = Math.hypot(P[k] - p.x, P[k + 1] - p.y, P[k + 2] - p.z); if (d < r) best = Math.max(best, 1 - (d / r) ** 2); } if (best > .02) { f(g, best, s); n++; } } return n * 12; };
  const mark = (s, g, act) => { s.wake(g, act); if (s.dirty) s.dirty[g] = 1; s.anyDirty = true; };
  const point = (g, i, s = S()) => { const k = (g * s.M + i) * 3; return V(s.p[k], s.p[k + 1], s.p[k + 2]); };
  const lastOf = (g, s) => { let i = 1; while (i < s.M - 1 && i < s.live[g] && s.a[i] < s.mean[g]) i++; return i; };

  return {
    // ---- lying flat and standing out ----
    // remembers how the hair stands when it is fully picked out; call after createHair or setStyle
    keepRest: tryIt(() => { rest = S().r.slice(); }),
    // presses the resting shape down along the head: f 0 = picked out, 1 = flat. f may be a function of the direction round her head.
    settle: tryIt(f => {
      const s = S(), M = s.M; if (!rest || rest.length !== s.r.length) return; const amount = typeof f === 'function' ? f : () => f;
      for (let g = 0; g < s.G; g++) {
        const b = g * M * 3, n = [s.nor[g * 3], s.nor[g * 3 + 1], s.nor[g * 3 + 2]], k = clamp(amount(Math.atan2(n[0], n[2]), g), 0, .95); let d = [n[1] * n[0], n[1] * n[1] - 1, n[1] * n[2]], l = Math.hypot(...d); if (l < .25) { const a = Math.hypot(n[0], n[2]) || 1; d = [n[0] / a * .9, -.3, n[2] / a * .9]; l = Math.hypot(...d); } d = d.map(v => v / l);
        let x = rest[b], y = rest[b + 1], z = rest[b + 2]; for (let i = 1; i < M; i++) { const j = b + i * 3, e = Math.hypot(rest[j] - rest[j - 3], rest[j + 1] - rest[j - 2], rest[j + 2] - rest[j - 1]) || 1e-5, w = k * Math.min(1, i / (M * .35)); let dx = (rest[j] - rest[j - 3]) / e, dy = (rest[j + 1] - rest[j - 2]) / e, dz = (rest[j + 2] - rest[j - 1]) / e; dx += (d[0] - dx) * w; dy += (d[1] - dy) * w; dz += (d[2] - dz) * w; const q = Math.hypot(dx, dy, dz) || 1; s.r[j] = x += dx / q * e; s.r[j + 1] = y += dy / q * e; s.r[j + 2] = z += dz / q * e; }
        if (!s.mode[g]) mark(s, g, 1);
      }
    }),
    // the afro comb: hair near the point goes back to standing out
    pickOut: tryIt((world, r, k) => { const s = S(), M = s.M, p = head.in(world.clone()); const n = each(p, r, (g, w) => { if (rest && rest.length === s.r.length && s.T.stand > .9) { const b = g * M * 3, f = clamp(k * w, 0, 1); let x = s.r[b], y = s.r[b + 1], z = s.r[b + 2]; for (let i = 1; i < M; i++) { const j = b + i * 3, a = [0, 1, 2].map(c => s.r[j + c] + (rest[j + c] - s.r[j + c]) * f), e = Math.hypot(rest[j] - rest[j - 3], rest[j + 1] - rest[j - 2], rest[j + 2] - rest[j - 1]), l = Math.hypot(a[0] - x, a[1] - y, a[2] - z) || 1; x += (a[0] - x) / l * e; y += (a[1] - y) / l * e; z += (a[2] - z) / l * e; s.r[j] = x; s.r[j + 1] = y; s.r[j + 2] = z; } } mark(s, g, .8); }); return n; }, 0),
    // how far the hair is from standing out, in metres at the ends (average), and on which side it lies flattest
    flatness: tryIt(() => { const s = S(); if (!rest || rest.length !== s.r.length) return { mean: 0, az: null }; const side = new Float64Array(8), c = new Float64Array(8); let t = 0, n = 0; for (let g = 0; g < s.G; g++) { if (s.mode[g]) continue; const j = (g * s.M + lastOf(g, s)) * 3, d = Math.hypot(s.r[j] - rest[j], s.r[j + 1] - rest[j + 1], s.r[j + 2] - rest[j + 2]); t += d; n++; const q = (Math.round(Math.atan2(s.root[g * 3], s.root[g * 3 + 2] + .012) / (Math.PI / 4)) + 8) % 8; side[q] += d; c[q]++; } let m = 0; for (let q = 1; q < 8; q++) if (side[q] / (c[q] || 1) > side[m] / (c[m] || 1)) m = q; return { mean: n ? t / n : 0, az: m * Math.PI / 4, worst: side[m] / (c[m] || 1), sides: [...side].map((v, q) => v / (c[q] || 1)) }; }, { mean: 0, az: null }),

    // ---- hands ----
    // fingers in the hair: it gives way under them and springs back, nothing stays behind in its shape
    // the hair module has its own rubbing since the third round: it keeps her hair together
    rub: tryIt((world, move, r, k) => { if (typeof hair?.rub === 'function') return hair.rub(world, move, r, k)?.strands ?? 0; const p = head.in(world.clone()), d = move.clone(), l = d.length(); if (l > .02) d.multiplyScalar(.02 / l); return each(p, r, (g, w, s) => { const o = g * s.M; for (let i = 1; i < s.live[g]; i++) { const j = (o + i) * 3, e = Math.hypot(s.p[j] - p.x, s.p[j + 1] - p.y, s.p[j + 2] - p.z); if (e > r) continue; const f = (1 - (e / r) ** 2) * k * Math.min(1, s.a[i] / .03); s.p[j] += d.x * f + s.nor[g * 3] * .0011 * f; s.p[j + 1] += d.y * f + s.nor[g * 3 + 1] * .0011 * f; s.p[j + 2] += d.z * f + s.nor[g * 3 + 2] * .0011 * f; } mark(s, g, .7); }); }, 0),
    // squeezing upwards: ringlets gather again and get their full curl back
    scrunch: tryIt((world, r, k) => { const p = head.in(world.clone()), n = each(p, r, (g, w, s) => { const o = g * s.M; for (let i = 2; i < s.live[g]; i++) { const j = o + i, q = j * 3, e = Math.hypot(s.p[q] - p.x, s.p[q + 1] - p.y, s.p[q + 2] - p.z); if (e > r) continue; const f = (1 - (e / r) ** 2) * k; s.lockc[j] += (Math.max(s.lockc[j], .97) - s.lockc[j]) * f; if (s.curl0) s.curl[j] += (Math.max(s.curl[j], s.curl0[j] ?? s.curl[j]) - s.curl[j]) * f; } mark(s, g, .8); }); return n; }, 0),
    // wind without a diffuser, or a brush on dry hair: ringlets fall apart
    fuzz: tryIt((world, r, k) => { const p = head.in(world.clone()); return each(p, r, (g, w, s) => { const o = g * s.M; for (let i = 3; i < s.live[g]; i++) { const j = o + i; if (s.wet[j] < .5) s.lockc[j] = Math.max(.35, s.lockc[j] * (1 - k * w)); } mark(s, g, 0); }); }, 0),
    rootOf: tryIt(h => (h?.guide == null ? null : head.out(point(h.guide, 1))), null), lift1: (p, out, r) => { const d = out.clone(); d.y += .7; const n = call('brushOut', p, d.normalize(), r, { still: true, keep: true }); return n?.strands || 0; },
    // how well the ringlets hold together, 0..1; 1 = as they grow, or better
    defined: tryIt(() => { const s = S(), full = s.T.lock || 1; let t = 0, n = 0; for (let g = 0; g < s.G; g += 2) for (let i = 3; i < s.live[g]; i += 3) { t += Math.min(1.1, s.lockc[g * s.M + i] / full); n++; } return n ? t / n : 1; }, 1),

    // ---- one curl ----
    // the end of the curl under the pointer: `off` metres from its end as it hangs now
    curlAt: tryIt((h, off) => { const s = S(); if (h?.guide == null) return null; const g = h.guide, e = lastOf(g, s), pts = []; for (let i = 0; i <= e; i++) pts.push(point(g, i, s)); const f = clamp((s.mean[g] - s.a[e - 1]) / (s.a[e] - s.a[e - 1] || 1), 0, 1); pts[e] = pts[e - 1].clone().lerp(pts[e], f); let len = 0; for (let i = 1; i <= e; i++) len += pts[i].distanceTo(pts[i - 1]); let left = Math.min(off, len - .02), i = e; if (left <= 0) return { short: true, len }; while (i > 1 && pts[i].distanceTo(pts[i - 1]) < left) { left -= pts[i].distanceTo(pts[i - 1]); i--; } const d = pts[i].clone().sub(pts[i - 1]).normalize(), at = pts[i].clone().addScaledVector(d, -left); return { p: head.out(at), end: head.out(pts[e].clone()), dir: head.turn(d), len, guide: g, short: false }; }, null),
    // One curl: the hair that grows within 1.8 cm of the lock under the pointer. The hair module only knows sections that were lifted, so the lock is marked here for the length of one cut.
    cutCurl(h, off, right, done = new Set()) {   // done: hair that already lost its end in this stroke
      const c = this.curlAt(h, off), s = S(); if (!c?.p || !s?.sect) return { n: 0, removed: 0 }; const R = s.root, o = c.guide * 3, id = -7, mine = [];
      for (let g = 0; g < s.sect.length; g++) if (!s.mode[g] && !done.has(g) && Math.hypot(R[g * 3] - R[o], R[g * 3 + 1] - R[o + 1], R[g * 3 + 2] - R[o + 2]) < .018) { mine.push(g, s.sect[g]); s.sect[g] = id; }
      const side = right.clone().addScaledVector(c.dir, -right.dot(c.dir)).normalize(), r = B.cut({ a: c.p.clone().addScaledVector(side, -.045), b: c.p.clone().addScaledVector(side, .045), normal: c.dir.clone().negate(), reach: .045 }, id); for (let k = 0; k < mine.length; k += 2) { s.sect[mine[k]] = mine[k + 1]; done.add(mine[k]); } return { ...r, ...c };
    },
    // where the fringe ends, as a height in the world (the middle of all fringe locks)
    fringeEnds: tryIt(() => { const y = B.tips()?.filter(q => q[2] === 0 && Math.abs(q[1]) < .7).map(q => q[0]).sort((a, b) => a - b); return y?.length > 5 ? y[y.length >> 1] : null; }, null),

    // ---- two-strand twists ----
    twist: tryIt((world, width) => {
      if (typeof hair.twist === 'function') { const r = hair.twist({ point: world, width }); return r?.id == null ? null : { id: r.id, p: r.p, n: r.strands }; }   // the hair module makes them itself
      const id = B.section({ point: world, width, height: width }); if (id == null) return null; const r = B.lift(id, 60); if (!r?.strands) { B.release(id); return null; }
      const s = S(), M = s.M, gs = []; for (let g = 0; g < s.G; g++) if (s.sect[g] === id) gs.push(g); const root = g => V(s.root[g * 3], s.root[g * 3 + 1], s.root[g * 3 + 2]), c = V(), n = V(); gs.forEach(g => { c.add(root(g)); n.add(V(s.nor[g * 3], s.nor[g * 3 + 1], s.nor[g * 3 + 2])); }); c.multiplyScalar(1 / gs.length); n.normalize(); if (gs.length < 2) { B.release(id); return null; }
      const L = s.L, K = 60, axis = [c.clone()], tan = []; for (let k = 0; k <= K; k++) { const f = k / K, d = n.clone().multiplyScalar(Math.max(0, 1 - f * 2.4)); d.y -= .25 + f * 1.6; d.normalize(); tan.push(d); if (k < K) axis.push(axis[k].clone().addScaledVector(d, L / K)); }
      const e1 = V(0, 1, 0).cross(n); if (e1.lengthSq() < 1e-3) e1.set(1, 0, 0); e1.normalize(); const R = clamp(width * .13, .0024, .005), pitch = R * 5.5, slope = Math.hypot(1, 2 * Math.PI * R / pitch); gs.sort((a, b) => root(a).sub(c).dot(e1) - root(b).sub(c).dot(e1));
      gs.forEach((g, q) => { const half = q < gs.length / 2 ? 0 : Math.PI, o = g * M, jr = .0011 * Math.sqrt((q * 7.3) % 1), ja = q * 2.4, from = root(g); let l = 0; for (let i = 0; i < M; i++) { if (i) l += s.seg[o + i]; const u = clamp(l / slope / L * K, 0, K - 1e-3), k = Math.floor(u), pt = axis[k].clone().lerp(axis[k + 1], u - k), d = tan[k], a = e1.clone().addScaledVector(d, -e1.dot(d)).normalize(), b = d.clone().cross(a), th = l / slope / pitch * 6.283 + half; pt.addScaledVector(a, Math.cos(th) * R + Math.cos(ja) * jr).addScaledVector(b, Math.sin(th) * R + Math.sin(ja) * jr); const f = from.clone().addScaledVector(n, l * .6).lerp(pt, smooth(0, .014, l)); f.toArray(s.h, (o + i) * 3); } mark(s, g, .5); });
      return { id, p: head.out(axis[14].clone()), n: r.strands };
    }, null),
    // is the twist really there? 0..1, from how far its hairs still are from the place where they will hang
    formed: tryIt(id => { const s = S(), M = s.M; let t = 0, n = 0; for (let g = 0; g < s.G; g++) if (s.sect[g] === id) for (const f of [.3, .6, .9]) { const k = (g * M + Math.round((M - 1) * f)) * 3; t += Math.hypot(s.p[k] - s.h[k], s.p[k + 1] - s.h[k + 1], s.p[k + 2] - s.h[k + 2]); n++; } return n ? clamp(1 - (t / n - .005) / .035, 0, 1) : 1; }, 1),
    // twisting out: the hair keeps the wave of the twist, in bigger and clearer curls
    untwist: tryIt(id => { if (typeof hair.untwist === 'function') return hair.untwist(id)?.strands ?? 0; const s = S(), M = s.M, gs = []; for (let g = 0; g < s.G; g++) if (s.sect[g] === id) gs.push(g); B.release(id); for (const g of gs) { for (let i = 0; i < M; i++) { const j = g * M + i; s.omega[j] *= .66; s.lockc[j] = .95; } mark(s, g, 1); } return gs.length; }, 0),
    // a place on her head where the hair is still loose: the free lock whose root is farthest from every twist. With `az` it is one that you see from that side, for as long as there are any.
    looseSpot: tryIt((min = .012, az = null) => { const s = S(), tied = []; for (let g = 0; g < s.G; g++) if (s.mode[g]) tied.push([s.root[g * 3], s.root[g * 3 + 1], s.root[g * 3 + 2]]); let best = null, bd = -9; for (let g = 0; g < s.G; g += 2) { if (s.mode[g]) continue; const x = s.root[g * 3], y = s.root[g * 3 + 1], z = s.root[g * 3 + 2]; let d = 9; for (const t of tied) { const e = Math.hypot(t[0] - x, t[1] - y, t[2] - z); if (e < d) d = e; } if (d <= min) continue; if (az != null) { const a = Math.atan2(x, z) - az, e = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (e > .9) d = -e; } if (d > bd) { bd = d; best = g; } } return best == null ? null : head.out(point(best, 1, s)); }, null),
    looseShare: tryIt(() => { const s = S(); let n = 0; for (let g = 0; g < s.G; g++) if (!s.mode[g]) n++; return n / s.G; }, 1),

    // ---- a short haircut: by length, along the head (src/hair: crop) ----
    crop: tryIt((world, r, top, plan, edge) => { const q = hair.crop(world, r, top, plan, edge); return { n: q.strands, removed: q.cm / 100 }; }, { n: 0, removed: 0 }),
    cropLeft: tryIt((top, plan) => hair.cropLeft(top, plan), null), cropTop: tryIt(() => hair.cropTop(), 0),
    // how far a place is from the skin, and how high the hair will lie there when it is `top` long on the crown: together that is the line you see. Behind it stands off more than on top.
    overSkin: tryIt((world, top, plan) => { const p = head.in(world.clone()), s = S(), c = s.centre, back = smooth(-.01, -.07, p.z - c[2]) * smooth(.075, .03, p.y - c[1]); return Math.min(.05, s.head.dist(p.x, p.y, p.z)) - .003 - hair.cropShare(p.y, top, plan) * ((plan.rise ?? .22) * top + (plan.back ?? .28) * back * Math.min(top, .026)); }, 0),
    // does hair grow within r of this place?
    grows: tryIt((world, r) => { const p = head.in(world.clone()), s = S(), R = s.root; for (let g = 0, k = 0; g < s.G; g++, k += 3) if ((R[k] - p.x) ** 2 + (R[k + 1] - p.y) ** 2 + (R[k + 2] - p.z) ** 2 < r * r) return true; return false; }, true),
    // ---- the round outline ----
    // how far every guide hair reaches, in units of an egg shape E = {c, r} round her head, with the direction of its farthest point. Hair below `low` (the nape) does not count.
    reachOut: tryIt((E, low = 1.165) => { const s = S(), out = []; for (let g = 0; g < s.G; g++) { if (s.mode[g] === 2) continue; let m = 0, x = 0, y = 0, z = 0; const e = lastOf(g, s); for (let i = 1; i <= e; i++) { const k = (g * s.M + i) * 3; if (s.p[k + 1] < low) continue; const a = (s.p[k] - E.c[0]) / E.r[0], b = (s.p[k + 1] - E.c[1]) / E.r[1], c = (s.p[k + 2] - E.c[2]) / E.r[2], q = Math.hypot(a, b, c); if (q > m) { m = q; x = a / q; y = b / q; z = c / q; } } if (m) out.push([m, x, y, z]); } return out; }, null),
  };
}
