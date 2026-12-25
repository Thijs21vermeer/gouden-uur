import * as THREE from 'three';
import { toolCopy } from '../wenkbrauwen/stand.js';

/*
 * The tile with rows of single lashes, lying on her forehead as in a real lash salon, and the glue stone on the pillow beside her.
 * A lash that is taken is gone from its row: the gap stays.
 */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ROWS = [8, 9, 10, 11, 12];

export class Tile {
  constructor(look, S, onHead, stage) {
    this.look = look; this.S = S; this.g = new THREE.Group(); this.g.name = 'lash_tile_here'; this.g.visible = false; onHead.add(this.g); this.stone = new THREE.Group(); this.stone.name = 'glue_stone_here'; this.stone.visible = false; stage.add(this.stone); this.rows = ROWS.map(() => []); this.placed = false; this.ok = false;
    const has = look._.tools.map, src = has.get('lashtile'); if (!src) return; const o = src.clone(true); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.visible = true; this.g.add(o); o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.raycast = () => {}; } });
    const st = has.get('gluestone'); if (st) { const q = st.clone(true); q.position.set(0, 0, 0); q.rotation.set(0, 0, 0); q.visible = true; q.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.raycast = () => {}; } }); this.stone.add(q); }
    // every lash is a loose piece of the shape: find the pieces, then sort them in their rows
    const m = o.getObjectByName('lash_tile_lashes'); let h = m; if (m && !m.isMesh) m.traverse(x => { if (x.isMesh && !h.isMesh) h = x; }); if (!h?.isMesh) return; h.geometry = h.geometry.clone(); this.mesh = h; const P = h.geometry.attributes.position, I = h.geometry.index, par = Int32Array.from({ length: P.count }, (_, i) => i), find = a => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
    this.first = I.array.slice(); for (let t = 0; t < I.count; t += 3) { const a = find(I.getX(t)); par[find(I.getX(t + 1))] = a; par[find(I.getX(t + 2))] = a; } const B = new Map(); for (let i = 0; i < P.count; i++) { const r = find(i), z = P.getZ(i), x = P.getX(i); let b = B.get(r); if (!b) B.set(r, b = { x, z, y: P.getY(i), lo: 1e9, hi: -1e9, tri: [], gone: false }); if (z < b.z) { b.z = z; b.x = x; b.y = P.getY(i); } b.lo = Math.min(b.lo, z); b.hi = Math.max(b.hi, z); } for (let t = 0; t < I.count; t += 3) B.get(find(I.getX(t))).tri.push(t);
    const L = [...B.values()], zs = [...new Set(L.map(b => Math.round(b.z * 500)))].sort((a, b) => a - b), base = []; for (const z of zs) if (!base.length || z - base.at(-1) > 2) base.push(z); for (const b of L) { let r = 0; base.forEach((z, k) => { if (Math.abs(b.z * 500 - z) < Math.abs(b.z * 500 - base[r])) r = k; }); b.r = r; this.rows[Math.min(4, r)]?.push(b); } for (const R of this.rows) R.sort((a, b) => a.x - b.x); this.list = L; this.ok = this.rows.every(R => R.length > 20);
    // how thick the tile is, in its own space
    const box = new THREE.Box3(), body = o.getObjectByName('lash_tile_body'); body?.traverse(x => { if (x.isMesh) { x.geometry.computeBoundingBox(); box.union(x.geometry.boundingBox); } }); this.top = box.isEmpty() ? 0 : box.max.y; this.low = box.isEmpty() ? -0.003 : box.min.y;
  }
  /** Lays the tile over her forehead against the towel, and the stone on the pillow. */
  place() {
    if (this.placed || !this.ok) return; this.placed = true; const P = this.S.patch, o = { b: [0, 0, 0], p: [0, 0, 0], n: [0, 0, 1] }, top = Math.max(...this.S.shape.flatMap(s => s.hi)), head = this.look.client.headMatrix, inv = head.clone().invert(), ray = new THREE.Raycaster(), wrap = this.look.scene.getObjectByName('head_wrap'), dir = V(0, 0, -1).transformDirection(head); wrap?.updateWorldMatrix(true, false);
    // everything under it, in head space: the skin of the forehead and every fold and knot of the towel (it is made of several meshes)
    const y0 = top + 0.0125, xc = 0.004, half = 0.0338, wide = 0.051, U = [], v = V(); for (const x of [-0.04, -0.02, 0, 0.02, 0.04]) for (const y of [0, 0.01, 0.02, 0.03]) if (P.land(xc + x, y0 + y, o)) U.push([y, o.p[2]]);
    if (wrap && wrap.visible && wrap.parent?.visible !== false) wrap.traverse(m => { if (!m.isMesh || !m.visible) return; m.updateWorldMatrix(true, false); const to = inv.clone().multiply(m.matrixWorld), n = m.geometry.attributes.position.count; for (let i = 0; i < n; i++) { m.getVertexPosition(i, v).applyMatrix4(to); if (Math.abs(v.x - xc) < wide && v.y > y0 - 0.003 && v.y < y0 + half * 2 + 0.003 && v.z > 0) U.push([v.y - y0, v.z + 0.0008]); } });
    // it rests on top of that: of all tilts the one that lies lowest
    let slope = 0, front = 0, best = 1e9; for (let s = -0.45; s <= 0.45; s += 0.03) { let z = -1; for (const q of U) z = Math.max(z, q[1] - s * q[0]); if (z + s * half < best) { best = z + s * half; slope = s; front = z; } } if (!U.length) front = P.mid.z + 0.02;
    const Z = V(0, -1, -slope).normalize(), X = V(1, 0, 0), Y = V().crossVectors(Z, X).normalize(); this.Y = Y; this.g.position.set(xc, y0, front + 0.0006).addScaledVector(Z, -half).addScaledVector(Y, -this.low); this.g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); this.g.updateMatrixWorld(true);
    // the stone: where the pillow is, beside her temple
    const soft = []; this.look.scene.traverse(m => { if (m.isMesh && m.visible && /pillow|bed_cushion|bed_frame/i.test(m.name + (m.parent?.name || ''))) soft.push(m); }); for (const m of soft) m.updateWorldMatrix(true, false); let hit = null; for (const [x, y] of [[0.128, 0.020], [0.140, 0.010], [0.120, 0.045]]) { ray.set(V(x, P.mid.y + y, 0.35).applyMatrix4(head), dir); hit = ray.intersectObjects(soft, false)[0]; if (hit) break; }
    if (hit) { const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld), up = V(0, 0, 1).transformDirection(head); if (n.dot(up) < 0) n.negate(); n.lerp(up, 0.35).normalize(); let low = 0; this.stone.traverse(x => { if (x.isMesh) { x.geometry.computeBoundingBox(); low = Math.min(low, x.geometry.boundingBox.min.y); } }); this.stone.quaternion.setFromUnitVectors(V(0, 1, 0), n); this.stone.position.copy(hit.point).addScaledVector(n, -low - 0.0016); this.stone.updateMatrixWorld(true); this.hasStone = true; }
    this.view = { at: V(0.012, P.eyes.L.y + 0.042, P.eyes.L.z), az: 4, el: 2, dist: 0.33, fov: 26 };
  }
  show(on) { if (on) this.place(); this.g.visible = on && this.ok; this.stone.visible = this.g.visible && !!this.hasStone; }
  /** Glue drop, in head space. */
  drop() { if (!this.hasStone) return null; const d = this.stone.children[0].getObjectByName('glue_stone_drop') || this.stone.children[0]; d.updateWorldMatrix(true, false); return V().setFromMatrixPosition(d.matrixWorld).add(V(0, 0.0004, 0).transformDirection(d.matrixWorld)).applyMatrix4(this.look.client.headMatrix.clone().invert()); }
  /** The lash of the tile under a ray in the room: { r, b, mm, at (head space) } or null. */
  near(ray) { if (!this.g.visible) return null; this.g.updateWorldMatrix(true, false); const inv = this.g.matrixWorld.clone().invert(), a = ray.clone().applyMatrix4(inv), t = (0.004 - a.origin.y) / a.direction.y; if (!(t > 0)) return null; const p = a.origin.clone().addScaledVector(a.direction, t); let best = 0.0075, w = null; for (const b of this.list) { if (b.gone) continue; const dz = p.z < b.lo ? b.lo - p.z : p.z > b.hi ? p.z - b.hi : 0, d = Math.hypot(p.x - b.x, dz * 1.4); if (d < best) { best = d; w = b; } } return w && { r: w.r, b: w, mm: ROWS[w.r], at: this.where(w) }; }
  where(b) { return V(b.x, b.y, b.z).applyMatrix4(this.g.matrix.compose(this.g.position, this.g.quaternion, this.g.scale)); }
  hide(b, gone) { const I = this.mesh.geometry.index; b.gone = gone; for (const t of b.tri) for (let e = 0; e < 3; e++) I.array[t + e] = gone ? this.first[b.tri[0]] : this.first[t + e]; I.addUpdateRange(b.tri[0], b.tri.at(-1) - b.tri[0] + 3); I.needsUpdate = true; }
  /** Takes n lashes next to each other out of row r, from the place x on. Gives them. */
  take(r, n, x = null) { if (!this.ok) return []; r = clamp(r, 0, 4); let R = this.rows[r]; if (R.filter(b => !b.gone).length < n) { for (const b of R) this.hide(b, false); } const F = R.filter(b => !b.gone).sort((a, b) => (x === null ? b.x - a.x : Math.abs(a.x - x) - Math.abs(b.x - x))).slice(0, n); for (const b of F) this.hide(b, true); return F; }
  back(L) { for (const b of L || []) this.hide(b, false); }
  save() { return this.ok ? Float32Array.from(this.list.flatMap((b, i) => (b.gone ? [i] : []))) : new Float32Array(0); }
  load(d) { if (!this.ok) return; const s = new Set(d ? [...d] : []); this.list.forEach((b, i) => { if (b.gone !== s.has(i)) this.hide(b, s.has(i)); }); }
  dispose() { this.g.removeFromParent(); this.stone.removeFromParent(); this.mesh?.geometry.dispose(); }
}
export { ROWS };
