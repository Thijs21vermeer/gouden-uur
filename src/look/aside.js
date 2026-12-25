import * as THREE from 'three';
import { clamp, damp } from './util.js';

/*
 * Small things on the station (the vase with eucalyptus, bottles, towels) stand where the camera passes when it goes round
 * her far away. What the camera comes close to steps aside: it fades from the picture before it comes into view, and is
 * back once the camera has gone. In the mirror it simply stays, there the camera is far away from it.
 * The boxes are measured once. A thing that is not near the camera costs one distance per frame.
 */
const NEAR = 0.60, FREE = 0.68, WITHIN = 1.9, SMALL = 0.8;      // metres: from where it goes, from where it returns, how far from her it matters, how big it may be
const NEVER = /chair|stoel|trolley|mirror|spiegel|lamp|light|chandel|glass|floor|wall|^station|drawers|socket|skirting|mould|anchor/i;

export class Aside {
  constructor(room, head) {
    this.list = []; const size = new THREE.Vector3(); room.updateMatrixWorld(true);
    room.traverse(o => {
      if (!o.isMesh || Array.isArray(o.material) || !o.material || o.material.transparent) return; for (let p = o; p && p !== room; p = p.parent) if (NEVER.test(p.name)) return;
      const box = new THREE.Box3().setFromObject(o); box.getSize(size); if (Math.max(size.x, size.y, size.z) > SMALL || box.distanceToPoint(head) > WITHIN) return;
      // its own see-through copy of the material, made ready beforehand, so that nothing has to be compiled in the middle of a turn
      const solid = o.material, soft = solid.clone(); soft.onBeforeCompile = solid.onBeforeCompile; soft.customProgramCacheKey = solid.customProgramCacheKey; soft.transparent = true; soft.depthWrite = true;
      this.list.push({ mesh: o, box, solid, soft, k: 1, goal: 1 });
    });
  }
  /** Shows the see-through materials to `compile` once. */
  prepare(compile) { for (const a of this.list) a.mesh.material = a.soft; try { return compile(); } finally { for (const a of this.list) a.mesh.material = a.solid; } }   // not a moment longer: something else may be drawn while the shaders are being made
  update(eye, dt) {
    this.any = false; for (const a of this.list) { const d = a.box.distanceToPoint(eye); a.goal = d < NEAR ? 0 : d > FREE ? 1 : a.goal; if (a.k !== a.goal) { a.k = damp(a.k, a.goal, a.goal ? 0.12 : 0.06, dt); if (Math.abs(a.k - a.goal) < 0.01) a.k = a.goal; } if (a.k < 1) this.any = true; }
  }
  /** For the photo, which has a camera of its own: what is near that camera is left out, the rest is simply there. */
  photo(eye, draw) { const was = this.list.map(a => a.k), any = this.any; this.any = true; for (const a of this.list) a.k = a.box.distanceToPoint(eye) < NEAR ? 0 : 1; try { this.around(draw); } finally { this.list.forEach((a, i) => { a.k = was[i]; }); this.any = any; } }
  /** Only for the picture of the player's own camera: put them aside, draw, put them back. */
  around(draw) {
    if (!this.any) return draw(); for (const a of this.list) if (a.k < 1) { a.soft.opacity = clamp(a.k); a.mesh.material = a.soft; a.was = a.mesh.visible; a.mesh.visible = a.was && a.k > 0; }
    draw(); for (const a of this.list) if (a.k < 1) { a.mesh.material = a.solid; a.mesh.visible = a.was; }
  }
}
