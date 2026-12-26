import * as THREE from 'three';

/*
 * On a phone only what can be seen is drawn. three.js leaves things out by a ball round them, and not at all what bends (her face, her brows, the towel round her head): so while her nails are done,
 * her whole head was drawn beside the picture, and a tree and two bicycles behind the wall. Here the box of a thing is held against the picture, and her head is one ball.
 *   see(cam)       true when her head is not in the picture        without(draw)      draws without what is not there
 */
const HEAVY = 1500, EVERY = 40;   // triangles; pictures between two looks at what there is
export class Weg {
  constructor({ scene, client, room, head }) { Object.assign(this, { scene, client, room, head, n: 0, still: [], hers: [], F: new THREE.Frustum(), M: new THREE.Matrix4(), ball: new THREE.Sphere(new THREE.Vector3(), 0.24) }); }
  look() {
    this.still = []; this.hers = []; const tri = g => (g.index ? g.index.count : g.attributes.position?.count || 0) / 3;
    this.room.traverse(o => { if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || !o.frustumCulled || !o.geometry?.attributes.position || tri(o.geometry) < HEAVY) return; o.geometry.boundingBox || o.geometry.computeBoundingBox(); this.still.push([o, new THREE.Box3()]); });
    const bone = this.client.object.getObjectByName('head'); this.client.object.traverse(o => { if (o.isMesh && !o.frustumCulled && !/skin$|cloth|cape|_texture_space$/.test(o.name)) this.hers.push(o); }); this.bone = bone;
  }
  see(cam) {
    if (this.n++ % EVERY === 0) this.look(); this.F.setFromProjectionMatrix(this.M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const c = this.ball.center.copy(this.head); if (this.client.headMatrix) c.applyMatrix4(this.client.headMatrix); this.away = !this.F.intersectsSphere(this.ball); return this.away;
  }
  without(draw) {
    const off = []; if (this.away) for (const o of this.hers) off.push(o); for (const [o, b] of this.still) if (o.visible && !this.F.intersectsBox(b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld))) off.push(o);
    this.off = off; this.was = off.map(o => o.layers.mask); this.hide(); try { draw(); } finally { this.show(); this.off = null; }
  }
  hide() { for (const o of this.off) o.layers.mask = 0; }
  show() { this.off.forEach((o, i) => (o.layers.mask = this.was[i])); }
  /** The shadows are drawn in the middle of it, and there everything counts. */
  whole(f) { if (!this.off) return f(); this.show(); try { f(); } finally { this.hide(); } }
}
