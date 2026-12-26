// On a phone only what can be seen is drawn. Between the salon and the hall stands a wall with one door in it: behind a shut door nothing is there, behind an open one only what lies within its opening. People were always
// drawn, wherever they were, with everything that is worked out for them first (the light on the skin, the strands of the hair): two of them cost more than both rooms together.
//   voor(cam)   just before a camera draws (main picture or mirror): puts out what it does not see        na()   everything back
//   mens(M)     is she in the main picture or the mirror, now or a moment ago?        spiegel()   can the looking glass be seen from here at all?
// Put out is another layer (UIT), which the lamps still see: who stands behind you does cast a shadow into the picture.
import * as THREE from 'three';

export const UIT = 1 << 9;
const MUUR = -2.42, OPEN = { z0: -0.93, z1: 0.09, y1: 2.34 }, EVERY = 45, V = () => new THREE.Vector3(), doos = (...a) => new THREE.Box3(new THREE.Vector3(...a.slice(0, 3)), new THREE.Vector3(...a.slice(3)));
// the street is only seen through its door and the window beside it, and through the three windows of the salon
const RUITEN = [[doos(-7.4, 0, -3.6, -2.9, 3.3, -2.95), 2], [doos(0.2, 0, -3.6, 2.6, 3.3, -2.95), 1], [doos(2, 0, -2.7, 2.6, 3.3, 0.9), 1]], STRAAT = /^(view_|buiten)/, KIER = doos(-2.75, 0, -0.95, -2.1, 0.3, 0.1);   // under the shut door there is a finger of light: what lies right behind it stays

export class Zien {
  constructor(z) { this.z = z; this.n = 0; this.vast = []; this.uit = []; this.F = new THREE.Frustum(); this.M = new THREE.Matrix4(); this.oog = V(); this.poort = Array.from({ length: 3 }, () => new THREE.Plane()); this.a = V(); this.b = V(); this.c = V(); this.b0 = new THREE.Box3(); }
  /** What stands still, with the box round it and the room it belongs to: 1 salon, 2 hall, 3 both (the wall itself), 4 the street. */
  lees() {
    const { z } = this, L = this.vast = [], hal = z.hal, los = new Set([hal?.deuren?.groen?.leaf, hal?.deuren?.straat?.leaf, z.deur?.blad, z.mirror?.mesh]), kamer = (b, n = '') => (STRAAT.test(n) ? 4 : b.intersectsBox(KIER) ? 3 : b.min.x > -2.47 ? 1 : b.max.x < -2.33 ? 2 : 3);
    const loop = o => { if (!o || los.has(o) || !o.visible) return; if (o.isInstancedMesh && !o.frustumCulled && STRAAT.test(o.name)) L.push({ o, box: RUITEN[0][0], kamer: 4, los: true }); else if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && o.geometry?.attributes.position && o.name !== 'hal_vloer') { const g = o.geometry; g.boundingBox || g.computeBoundingBox(); const box = new THREE.Box3().copy(g.boundingBox).applyMatrix4(o.matrixWorld); const k = kamer(box, o.name); if (o.frustumCulled || k === 4) L.push({ o, box, kamer: k, los: !o.frustumCulled }); } for (const c of o.children) loop(c); };
    for (const g of [hal?.group, z.room?.group, z.bedGroup?.parent]) loop(g);
    for (const a of z.klusjes?.alle || []) if (a !== z.klusjes.bezig && a.groep && a.box) a.groep.traverse(o => { if (o.isMesh) L.push({ o, box: a.box, kamer: kamer(a.box) }); });   // cut hair on the floor: its shape is only known on the card
  }
  /** Prepares the test for one camera: its own picture, and the opening of the door as seen from its place. */
  stel(cam, spiegel) {
    this.F.setFromProjectionMatrix(this.M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const e = this.oog.setFromMatrixPosition(cam.matrixWorld), k = this.z.deurK || 0, d = e.x - MUUR; this.hier = d > 0 ? 1 : 2; this.dicht = !!this.z.hal && k < 0.003 && Math.abs(d) > 0.3; this.vrij = Math.abs(d) < 0.4 || spiegel && this.hier === 2; if (!this.z.hal) this.vrij = true;
    // three planes through the eye: along the two posts and under the lintel. In front of them is what the opening shows
    const { a, b, c } = this, mid = c.set(MUUR, 1.2, (OPEN.z0 + OPEN.z1) / 2), plane = (p, x0, y0, z0, x1, y1, z1) => { p.setFromCoplanarPoints(e, a.set(x0, y0, z0), b.set(x1, y1, z1)); if (p.distanceToPoint(mid) < 0) p.negate(); };
    if (!this.vrij) { plane(this.poort[0], MUUR, 0, OPEN.z0, MUUR, 2, OPEN.z0); plane(this.poort[1], MUUR, 0, OPEN.z1, MUUR, 2, OPEN.z1); plane(this.poort[2], MUUR, OPEN.y1, OPEN.z0, MUUR, OPEN.y1, OPEN.z1); }
  }
  ziet(box, kamer, los) {
    if (kamer === 4) return this.straat && (los || this.F.intersectsBox(box));   // the boat and the bicycle ride in the card: their box says nothing
    if (kamer !== 3 && kamer !== this.hier) { if (this.dicht) return false; if (!this.vrij) for (const p of this.poort) { const n = p.normal; if (n.x * (n.x > 0 ? box.max.x : box.min.x) + n.y * (n.y > 0 ? box.max.y : box.min.y) + n.z * (n.z > 0 ? box.max.z : box.min.z) + p.constant < 0) return false; } }
    return this.F.intersectsBox(box);
  }
  /** The looking glass hangs in the salon. */
  spiegel(cam) { const m = this.z.mirror; if (!m) return false; this.stel(cam, false); return this.ziet(m.box, 1); }
  voor(cam, spiegel) {
    if (this.n++ % EVERY === 0) this.lees(); this.na(); const { z, uit } = this; this.stel(cam, spiegel); this.straat = RUITEN.some(([b, k]) => this.ziet(b, k)); const weg = o => { uit.push(o, o.layers.mask); o.layers.mask = UIT; };
    for (const v of this.vast) if (v.o.visible && !this.ziet(v.box, v.kamer, v.los)) weg(v.o);
    for (const M of z.mensen.values()) {
      if (!M.m._ || !M.m.object.visible) continue; const b = this.b0.copy(M.m.box).expandByScalar(0.2), hier = this.ziet(b, b.min.z < -3.3 ? 3 : b.min.x > MUUR ? 1 : b.max.x < MUUR ? 2 : 3); if (hier) M.gezien = z.frame; else M.gezien ??= z.frame - 9;
      const D = M.delen ??= this.delen(M); if (!hier) { for (const o of D.alle) weg(o); if (M.m._.haar) weg(M.m._.haar.mesh); if (M.blob) weg(M.blob); continue; }
      // of her face only what this camera can make out: nothing of it from behind, and her teeth and the wet line of her eyes only from nearby
      const e = D.gez.matrixWorld.elements, h = M.m.hoofdpunt, dx = this.oog.x - h.x, dy = this.oog.y - h.y, dz = this.oog.z - h.z, l = Math.hypot(dx, dy, dz) || 1, voor = (e[8] * dx + e[9] * dy + e[10] * dz) / l, open = D.mond.some(([a, i]) => a[i] > 0.03);
      if (!spiegel || M.gezicht !== z.frame) M.m._.uit.gelaat = voor > -0.35; M.gezicht = z.frame;
      if (voor < -0.42) for (const o of D.gelaat) weg(o); else { if (l > 2.4 && !open || l > 5) for (const o of D.mondje) weg(o); if (l > 1.6) for (const o of D.traan) weg(o); if (l > 4) for (const o of D.wimper) weg(o); }
    }
  }
  delen(M) {
    const { mesh, uit } = M.m._, gez = uit.gez, gelaat = [], alle = []; gez.traverse(o => { if (o.isMesh) gelaat.push(o); }); M.m.object.traverse(o => { if (o.isMesh && o.name !== 'haar' && !o.userData.gloed || o === uit.eerst) alle.push(o); }); const s = mesh.skin, d = s.morphTargetDictionary || {}, pak = r => gelaat.filter(o => r.test(o.name));
    return { gez, alle, gelaat, mondje: pak(/^(teeth_|tongue)/), traan: pak(/^tearline/), wimper: pak(/^lashes/), mond: ['jaw', 'funnel'].filter(n => d[n] != null).map(n => [s.morphTargetInfluences, d[n]]) };
  }
  na() { const { uit } = this; for (let i = 0; i < uit.length; i += 2) uit[i].layers.mask = uit[i + 1]; uit.length = 0; }
  /** Seen by one of the two cameras in the last few pictures. */
  mens(M) { return this.z.frame - (M.gezien ?? this.z.frame) < 4; }
}
