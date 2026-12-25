// Two-strand twists: the hair under the pointer gathers and winds from the root down into a rope, on the outside of the hair around it.
import * as THREE from 'three';
import { clamp, lerp, smooth, hash1 } from './math.js';

const AZ = 16, EL = 9, K = 48, TIME = 0.42, HOLD = 0.8, 
  // groove, cap, nape: how far a rope comes out through the hair around it (share of its depth, and at most so many m; nape: low at the back, where hair from above hangs over it).
  // thick: rope radius against the width of its patch of scalp. deep, w0, w1, aside: how far the loose hair makes room, in rope radii. pull, from: beside her face (share per step, m above the brow).
  KN = Object.freeze({ groove: 0.72, cap: 0.036, thick: 0.3, deep: 3.6, w0: 3, w1: 5.5, nape: 0.062, aside: 1.9, pull: 0.2, from: 0.05 }), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function makeTwists({ sim, S, centre, autoSection, touch, count, toWorld, toHead }) {
  const { G, M } = sim, H = sim.head, EACH = 0.062 / G,   /* scalp per guide (m2) */ hull = new Float32Array(AZ * EL), own = new Float32Array(AZ * EL), axis = Array.from({ length: K + 1 }, () => V()), tan = Array.from({ length: K + 1 }, () => V());
  let stale = false, last = 0, loose = 1; const paths = new Map(), N = { x: 0, y: 1, z: 0 };
  // Distance to her skin with the direction away from it (in N). The head field ends a few centimetres from the skin and an afro reaches past it: from there on it is counted inwards.
  function away(x, y, z) {
    let d = H.sample(x, y, z), t = 0; if (d > 0.9) { const X = x - centre[0], Y = y - centre[1], Z = z - centre[2], r = Math.hypot(X, Y, Z) || 1; for (t = 0.006; t < r; t += 0.006) { const f = 1 - t / r; d = H.sample(centre[0] + X * f, centre[1] + Y * f, centre[2] + Z * f); if (d < 0.9) break; } if (d > 0.9) { N.x = X / r; N.y = Y / r; N.z = Z / r; return r; } }
    const l = Math.hypot(H.gx, H.gy, H.gz) || 1; N.x = H.gx / l; N.y = H.gy / l; N.z = H.gz / l; return d + t;
  }

  // How far the loose hair reaches from the scalp in every direction (m). A twist comes out through that hair and lies on top of it; with hardly anything loose around it, it hangs on her head.
  const binOf = (x, y, z) => (Math.floor((Math.atan2(x, z) / 6.28319 + 0.5) * AZ) % AZ) + AZ * Math.min(EL - 1, Math.floor(Math.acos(clamp(y / (Math.hypot(x, y, z) || 1), -1, 1)) / 3.1416 * EL));
  function measure() {
    { let n = 0; for (let g = 0; g < G; g++) if (!sim.mode[g]) n++; loose = n / G; }
    const P = sim.p, R = sim.root, lists = Array.from({ length: AZ * EL }, () => []), all = new Float32Array(AZ * EL), free = new Float32Array(AZ * EL); for (let g = 0; g < G; g++) {
      const home = binOf(R[g * 3] - centre[0], R[g * 3 + 1] - centre[1], R[g * 3 + 2] - centre[2]); all[home]++; if (sim.mode[g]) continue; free[home]++; own.fill(0);
      for (let i = 2, e = sim.live[g] - 2; i < e; i += 2) { const k = (g * M + i) * 3, b = binOf(P[k] - centre[0], P[k + 1] - centre[1], P[k + 2] - centre[2]); own[b] = Math.max(own[b], away(P[k], P[k + 1], P[k + 2])); }
      for (let b = 0; b < own.length; b++) if (own[b] > 0) lists[b].push(own[b]);
    }
    for (let e = 0; e < EL; e++) for (let a = 0; a < AZ; a++) { let n = 0, f = 0; for (let v = Math.max(0, e - 1); v <= Math.min(EL - 1, e + 1); v++) for (let u = -1; u <= 1; u++) { const b = ((a + u + AZ) % AZ) + AZ * v; n += all[b]; f += free[b]; } let l = lists[a + AZ * e]; if (!e || e === EL - 1 || l.length < 8) { l = [...l]; for (let v = Math.max(0, e - 1); v <= Math.min(EL - 1, e + 1); v++) for (let u = 0; u < AZ; u++) { const off = Math.abs((u - a + AZ * 1.5) % AZ - AZ / 2); if ((v || e) && off > (e < 2 ? 3 : 1)) continue; if (v !== e || u !== a) l.push(...lists[u + AZ * v]); } } l.sort((x, y) => x - y);   /* round the crown the cells are small: they look at each other */ hull[a + AZ * e] = l.length > 2 ? l[Math.floor(l.length * 0.95)] * (n ? smooth(0.12, 0.45, f / n) : 0) : 0; }
  }
  function cover(x, y, z) {
    x -= centre[0]; y -= centre[1]; z -= centre[2]; const r = Math.hypot(x, y, z) || 1, a = (Math.atan2(x, z) / 6.28319 + 0.5) * AZ - 0.5 + AZ, e = clamp(Math.acos(clamp(y / r, -1, 1)) / 3.1416 * EL - 0.5, 0, EL - 1.001), a0 = Math.floor(a), e0 = Math.floor(e), u = a - a0, v = e - e0, at = (i, j) => hull[(i % AZ) + AZ * j];
    return lerp(lerp(at(a0, e0), at(a0 + 1, e0), u), lerp(at(a0, e0 + 1), at(a0 + 1, e0 + 1), u), v);
  }

  // Lays the hair of one twist; f is how far it is wound (0 to 1).
  const c = V(), n = V(), e1 = V(), x = V(), d = V(), a = V(), b = V(), pt = V(), rt = V(), out = V();
  function lay(sec, f) {
    const gs = sec.guides, w = clamp(Math.sqrt(gs.length * EACH), sec.twist * 0.85, sec.twist * 1.45); c.set(0, 0, 0); n.set(0, 0, 0); for (const g of gs) { c.x += sim.root[g * 3]; c.y += sim.root[g * 3 + 1]; c.z += sim.root[g * 3 + 2]; n.x += sim.nor[g * 3]; n.y += sim.nor[g * 3 + 1]; n.z += sim.nor[g * 3 + 2]; } c.multiplyScalar(1 / gs.length); n.normalize();
    const R = clamp(w * KN.thick, 0.0026, 0.0112), pitch = R * 6.6, slope = Math.hypot(1, 6.2832 * R / pitch); let L = 0; for (const g of gs) { let s = 0; for (let i = 1; i < M; i++) s += sim.seg[g * M + i]; L += s; } L /= gs.length; const long = L / slope, ds = long / K, own = hash1(sec.id * 7 + 1);
    out.set(n.x, 0, n.z); if (out.lengthSq() < 0.09) out.add(e1.set(Math.sin(own * 6.283), 0, -0.4 - 0.6 * own).multiplyScalar(0.35)); out.normalize(); const fb = sim.faceBox, side = Math.abs(c.x) > 0.004 ? Math.sign(c.x) : own > 0.5 ? 1 : -1;
    const deep = cover(c.x + n.x * 0.02, c.y + n.y * 0.02, c.z + n.z * 0.02), turn = lerp(0.015, 0.032, smooth(0, 0.05, deep)); const open = 1 - smooth(0, 0.05, deep), cap = lerp(KN.nape, KN.cap, smooth(-0.05, 0.02, c.y - centre[1])); axis[0].copy(c); tan[0].copy(n); d.copy(n).multiplyScalar(lerp(1, 0.4, open)).addScaledVector(out, 0.9 * open).normalize(); const brow = smooth(0.01, 0.05, c.z - centre[2]) * smooth(0.015, 0.04, c.y - centre[1]) * (1 - smooth(0.12, 0.4, loose)); if (brow > 0) { out.lerp(a.set(side * 0.55, 0, -0.85), brow).normalize(); d.multiplyScalar(1 - 0.45 * brow); d.z -= 0.8 * brow; d.x += 0.3 * side * brow; d.y += 0.25 * brow; d.normalize(); }   // above her forehead they are laid back and to the side
     for (let k = 0; k < K; k++) {
      const s = (k + 1) * ds; { const back = brow * smooth(fb.z - 0.005, fb.z + 0.03, axis[k].z) * (1 - smooth(0.02, 0.05, s)); d.y -= ds / turn * smooth(0.004, 0.022, s) * (1 - back); d.z -= ds / 0.03 * back; } d.addScaledVector(out, ds / 0.09); d.normalize(); x.copy(axis[k]).addScaledVector(d, ds);
      for (let q = 0; q < 3; q++) { const now = away(x.x, x.y, x.z), want = Math.min(s * 0.97, Math.max(0.006, Math.min(cap, KN.groove * cover(x.x, x.y, x.z))) + R * lerp(1.1 + 1.3 * own, 1.6 + 0.8 * own, smooth(0, 0.03, deep))); if (now >= want) break; x.x += N.x * (want - now); x.y += N.y * (want - now); x.z += N.z * (want - now); d.subVectors(x, axis[k]).normalize(); x.copy(axis[k]).addScaledVector(d, ds); }
      if (x.z > fb.z && x.y < fb.y + 0.012 && !(brow > 0.5 && s < 0.03)) { const u = Math.min(1, (x.z - fb.z) / 0.03) * Math.min(1, (fb.y + 0.012 - x.y) / 0.02), w0 = (fb.w + 0.008) * u - side * x.x; if (w0 > 0) { x.x += side * w0 * 0.7; d.subVectors(x, axis[k]).normalize(); x.copy(axis[k]).addScaledVector(d, ds); } }   // beside her face, never over her eyes
      { const far = x.z - centre[2] - 0.05; if (far > 0 && x.y < fb.y + KN.from) { x.z -= far * KN.pull * (1 - 0.9 * smooth(fb.w - 0.004, fb.w + 0.016, side * x.x)) * Math.min(1, (fb.y + KN.from - x.y) / (KN.from + 0.005)); x.x += side * 0.0011 * (1 - smooth(fb.w, fb.w + 0.02, side * x.x)); d.subVectors(x, axis[k]).normalize(); x.copy(axis[k]).addScaledVector(d, ds); } }
      axis[k + 1].copy(x); d.subVectors(x, axis[k]).normalize(); tan[k + 1].copy(d);
    }
    for (let q = 0; q < 2; q++) for (let k = 1; k < K; k++) axis[k].lerp(rt.addVectors(axis[k - 1], axis[k + 1]).multiplyScalar(0.5), 0.6);   // no corners
    e1.set(0, 1, 0).cross(n); if (e1.lengthSq() < 1e-3) e1.set(1, 0, 0); e1.normalize(); const place = g => (sim.root[g * 3] - c.x) * e1.x + (sim.root[g * 3 + 1] - c.y) * e1.y + (sim.root[g * 3 + 2] - c.z) * e1.z, order = [...gs].sort((p, q) => place(p) - place(q)), half = order.length / 2, front = f * long * 1.12;
    order.forEach((g, q) => {
      const two = q < half ? 0 : 1, of = Math.ceil(half), m = two ? q - of : q, jr = 0.68 * R * Math.sqrt((m + 0.4) / of), ja = m * 2.4, o = g * M; rt.fromArray(sim.root, g * 3); let l = 0; for (let i = 0; i < M; i++) {
        if (i) l += sim.seg[o + i]; const s = l / slope, u = clamp(s / ds, 0, K - 1e-3), k = Math.floor(u), loose = smooth(front - 0.012, front + 0.012, s), th = Math.min(s, front) / pitch * 6.2832 + two * 3.1416, end = lerp(1, 0.55, smooth(0.72, 1, s / long)) * lerp(1, 1.7, loose);
        d.copy(tan[Math.min(K, k + 1)]); a.copy(e1).addScaledVector(d, -e1.dot(d)); if (a.lengthSq() < 1e-3) a.copy(n).addScaledVector(d, -n.dot(d)); a.normalize(); b.crossVectors(d, a); const ca = Math.cos(th), sa = Math.sin(th);
        pt.lerpVectors(axis[k], axis[k + 1], u - k).addScaledVector(a, (ca * R + Math.cos(ja + th) * jr) * end).addScaledVector(b, (sa * R + Math.sin(ja + th) * jr) * end);
        d.copy(rt).addScaledVector(n, l * 0.8).lerp(pt, smooth(0, 0.014, l)).toArray(sim.h, (o + i) * 3);
      }
    });
    { let q = paths.get(sec.id); if (!q || q.length !== (K + 1) * 4) paths.set(sec.id, q = new Float32Array((K + 1) * 4)); for (let k = 0; k <= K; k++) { q[k * 4] = axis[k].x; q[k * 4 + 1] = axis[k].y; q[k * 4 + 2] = axis[k].z; q[k * 4 + 3] = R * (k > K * 0.86 ? 0.7 : 1); } }
    let v = 1; while (v < K - 1 && away(axis[v].x, axis[v].y, axis[v].z) < Math.min(cap, KN.groove * cover(axis[v].x, axis[v].y, axis[v].z))) v++; sec.stem = v * ds * slope;   /* hair length up to where it comes out */ return axis[Math.min(K - 1, v + Math.round((K - v) * 0.4))].clone();   // the middle of what you can see of it
  }

  function take(g, id) { sim.mode[g] = 1; sim.sect[g] = id; S.tenT[g] = HOLD; sim.tension[g] = HOLD; sim.shape(g); for (let i = 0; i < M; i++) { const j = g * M + i; sim.lockc[j] = 1; sim.tangle[j] *= 0.2; sim.oil[j] = Math.max(sim.oil[j], 0.8); } }
  // What stays loose between two twists goes along with the nearest: a tuft that is left behind on its own is no hair of a head in twists.
  function leftovers() {
    const R = sim.root, tied = []; for (let g = 0; g < G; g++) if (sim.mode[g] === 1 && S.sections.get(sim.sect[g])?.twist) tied.push(g); if (tied.length < 12) return 0; const add = [], most = tied.length > 0.6 * G, side = most ? 0.4 : 1.12; for (let g = 0; g < G; g++) {
      if (sim.mode[g]) continue; const x = R[g * 3], y = R[g * 3 + 1], z = R[g * 3 + 2]; let near = -1, m = most ? 7e-4 : 4e-4, t = 0; for (const q of tied) { const e = (R[q * 3] - x) ** 2 + (R[q * 3 + 1] - y) ** 2 + (R[q * 3 + 2] - z) ** 2; if (e < 2.0e-4) t++; if (e < m) { m = e; near = q; } } if (near < 0) continue; let f = 0; for (let q = 0; q < G; q++) if (!sim.mode[q] && (R[q * 3] - x) ** 2 + (R[q * 3 + 1] - y) ** 2 + (R[q * 3 + 2] - z) ** 2 < 2.0e-4) f++; if (t > side * f) add.push(g, sim.sect[near]); }
    for (let i = 0; i < add.length; i += 2) { const sec = S.sections.get(add[i + 1]); take(add[i], add[i + 1]); sec.guides.push(add[i]); sim.wake(add[i], 0.5); } return add.length;
  }

  // Loose hair makes way: a groove opens over the rope. What would lie over it goes under it, what stands beside it goes aside (sim.push is added to where that hair wants to be).
  const DEG = 0.12, cell = (x, y, z) => { const r = Math.hypot(x, y, z) || 1; return (Math.floor(x / r / DEG) + 16) * 1024 + (Math.floor(y / r / DEG) + 16) * 32 + Math.floor(z / r / DEG) + 16; };
  function press() {
    for (const id of paths.keys()) if (!S.sections.get(id)?.twist) paths.delete(id); const was = sim.push, D = paths.size ? new Float32Array(G * M * 3) : null; if (!was && !D) return; sim.push = D; const grid = new Map(), r = sim.r;
    if (D) for (const q of paths.values()) for (let k = 3; k <= K; k++) {
      const x = q[k * 4], y = q[k * 4 + 1], z = q[k * 4 + 2], R = q[k * 4 + 3], now = away(x, y, z); const e = [x, y, z, R, now - R * KN.deep, N.x, N.y, N.z], X = x - centre[0], Y = y - centre[1], Z = z - centre[2], far = Math.hypot(X, Y, Z), seen = new Set();
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const id = cell(X / far + a * DEG, Y / far + b * DEG, Z / far + c * DEG); if (seen.has(id)) continue; seen.add(id); let list = grid.get(id); if (!list) grid.set(id, list = []); list.push(e); }
    }
    for (let g = 0; g < G; g++) {
      if (sim.mode[g]) continue; let any = 0; const o = g * M * 3; if (D) for (let i = 2; i < sim.live[g]; i++) {
        const k = o + i * 3, x = r[k], y = r[k + 1], z = r[k + 2], list = grid.get(cell(x - centre[0], y - centre[1], z - centre[2])); if (!list) continue; let best = null, m = 1e9, ux = 0, uy = 0, uz = 0; for (const e of list) { const X = x - e[0], Y = y - e[1], Z = z - e[2], h = X * e[5] + Y * e[6] + Z * e[7]; if (h < -2.5 * e[3]) continue; const bx = X - h * e[5], by = Y - h * e[6], bz = Z - h * e[7], b = Math.hypot(bx, by, bz) / e[3]; if (b < m) { m = b; best = e; ux = bx; uy = by; uz = bz; } }
        if (!best || m > KN.w1) continue; const R = best[3], under = 1 - smooth(KN.w0, KN.w1, m), aside = Math.max(0, KN.aside - KN.aside / KN.w1 * m) * R * smooth(0.4, 1.4, m), l = Math.hypot(ux, uy, uz) || 1, down = Math.max(0, away(x, y, z) - Math.max(0.003, best[4])) * under; D[k] = ux / l * aside - best[5] * down; D[k + 1] = uy / l * aside - best[6] * down; D[k + 2] = uz / l * aside - best[7] * down; any = 1;
      }
      if (any) for (let q = 0; q < 2; q++) for (let i = 2; i < M - 1; i++) for (let c = 0; c < 3; c++) { const k = o + i * 3 + c; D[k] = 0.5 * D[k] + 0.25 * (D[k - 3] + D[k + 3]); } if (any || was) { let m = 0; for (let k = o; k < o + M * 3; k++) m = Math.max(m, Math.abs((D ? D[k] : 0) - (was ? was[k] : 0))); if (m > 0.0008) sim.wake(g, 0.3); }
    }
  }

  // At the edge of her hair, or between other twists, there can be too little: then the fullest group of roots within 1.5 cm.
  function fuller(q) {
    const R = sim.root, near = []; for (let g = 0; g < G; g++) if (!sim.mode[g]) { const d = Math.hypot(R[g * 3] - q.x, R[g * 3 + 1] - q.y, R[g * 3 + 2] - q.z); if (d < 0.034) near.push([g, d]); } let best = -1, b = -1e9; for (const [g, d] of near) { if (d > 0.015) continue; let n = 0; for (const [e] of near) if (Math.hypot(R[g * 3] - R[e * 3], R[g * 3 + 1] - R[e * 3 + 1], R[g * 3 + 2] - R[e * 3 + 2]) < 0.0145) n++; const v = Math.min(n, 16) - d * 250; if (v > b) { b = v; best = g; } } if (best >= 0) q.fromArray(R, best * 3); return q;
  }
  // The scalp beneath the pointer: the hair that is twisted has its roots there, a little higher, so that the rope comes out and falls just where you point.
  function under(point) {
    const q = toHead(point), far = away(q.x, q.y, q.z); for (let i = 0; i < 6; i++) { const m = away(q.x, q.y, q.z); if (m < 0.001) break; q.x -= N.x * m; q.y -= N.y * m; q.z -= N.z * m; }
    const up = clamp(far * 0.45, 0, 0.026); q.x -= N.y * N.x * up; q.y += (1 - N.y * N.y) * up; q.z -= N.y * N.z * up; return fuller(q);
  }

  return {
    // point: on the hair (world); width: the size of the patch of hair that goes into it (m)
    twist({ point, width = 0.025 }) {
      const foot = under(point); let id = autoSection({ point, foot, width, height: width }), sec = S.sections.get(id); if (sec && sec.guides.length < 4) { S.sections.delete(id); id = autoSection({ point, foot, width: width * 1.5, height: width * 1.5 }); sec = S.sections.get(id); } if (!sec) return null; if (sec.guides.length < 2) { S.sections.delete(id); return null; }
      for (const g of sec.guides) take(g, id);
      sec.state = 'lifted'; sec.twist = width; sec.wound = sim.time; measure(); const p = lay(sec, 0); touch(sec.guides, 0.5); stale = true; return { strands: count(sec.guides), id, section: id, p: toWorld(p) };
    },
    step() {
      const t = sim.time; let busy = false; for (const s of S.sections.values()) if (s.twist && t - s.wound < TIME + 0.05) { busy = true; lay(s, clamp((t - s.wound) / TIME, 0, 1)); touch(s.guides, 0.5); if (!s.open) { s.open = 1; press(); } }
      if (stale && Math.abs(t - last) > 0.15) { stale = busy; last = t; if (!busy) for (let q = 0; q < 6 && leftovers(); q++); measure(); for (const s of S.sections.values()) if (s.twist && t - s.wound >= TIME + 0.05) { lay(s, 1); touch(s.guides, 0.3); } press(); }   // the hair round the others has changed: they lie on it, or hang down once it is gone
    },
    changed() { stale = true; }, forget() { paths.clear(); sim.push = null; stale = true; }, loose: leftovers,
  };
}
