// The gloved hand that holds the microblade pen. It is the same glove as in the skin treatment (src/hands/gloves.js), but it does not follow
// the pointer by itself: it hangs on the pen, so that the two never come apart, also not for one picture.
import * as THREE from 'three';
import { createGloves } from '../../hands/gloves.js';
import { GRIPS } from '../../hands/grips.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// reach: from the needles to the fingertips, on the knurled part of the pen
GRIPS.pen = { tool: { reach: 0.034, lean: 0.64 } };
const THICK = 0.0026, SIZE = 1.04;
/** How she holds it, as seen in the picture. back: where the handle points [right, up, to the viewer]; arm: where the arm runs off (radians, 0 is to the right); least: how steep the pen stands on the skin at least (sine). */
const HOLD = { back: [0.40, -0.80, 0.62], arm: -1.5, least: 0.45 };
/** The way the handle points. It belongs to the picture, not to the skin: so the hand stays below the brow that is worked on and does not wobble over every bump. Only where the skin turns away the pen comes along. */
export function handle(camera, n, least = HOLD.least) {
  const M = camera.matrixWorld, b = V().setFromMatrixColumn(M, 0).multiplyScalar(HOLD.back[0]).addScaledVector(V().setFromMatrixColumn(M, 1), HOLD.back[1]).addScaledVector(V().setFromMatrixColumn(M, 2), HOLD.back[2]).normalize();
  const d = b.dot(n), k = least - d, more = k > 0.12 ? k : k > -0.12 ? (k + 0.12) ** 2 / 0.48 : 0; if (!more) return b; const flat = b.addScaledVector(n, -d), want = Math.min(0.97, d + more); return flat.normalize().multiplyScalar(Math.sqrt(1 - want * want)).addScaledVector(n, want).normalize();
}

export class PenHand {
  /** Ready to be seen: its pictures are drawn and its programs made, so the first look at it does not make the game wait. */
  static async make(ctx) { const h = new PenHand(ctx, await createGloves({ renderer: ctx.look.renderer, scene: ctx.stage })); await ctx.look.compile?.(); h.on = true; return h; }
  constructor(ctx, gloves) {
    this.look = ctx.look; this.g = gloves; this.on = false; gloves.hold(null, THICK); gloves.show('pen', 0); const R = gloves.R; R.object.visible = false; this.p = V(); this.D = V(); this.s = V(); this.q = new THREE.Quaternion();
    // an empty thing in the holder of the tools: as soon as the pen has its place in this picture, the hand gets hers
    const hang = this.hang = new THREE.Object3D(), was = hang.updateMatrixWorld; hang.name = 'pen_hand'; hang.updateMatrixWorld = force => { was.call(hang, force); this.follow(); }; this.look._.tools.holder.add(hang);
  }
  follow() {
    const T = this.look._.tools, R = this.g.R, o = R.object, C = this.look.camera; if (!(this.on && T.holder.visible && T.name === 'microblade_pen' && T.cur?.visible)) { o.visible = false; return; }
    this.hang.matrixWorld.decompose(this.p, this.q, this.s); const D = this.D.set(0, 0, 1).applyQuaternion(this.q), M = C.matrixWorld, a = HOLD.arm, w = V().setFromMatrixColumn(M, 0).multiplyScalar(Math.cos(a)).addScaledVector(V().setFromMatrixColumn(M, 1), Math.sin(a));
    // the pen turns between the fingers with the stroke; the arm stays where the player sits
    R.align(R.toolTip, R.toolAxis, V(0, 0, -1), this.p, D, w, 0); o.position.copy(this.p).addScaledVector(V().subVectors(R.goal.p, this.p), this.s.x); o.quaternion.copy(R.goal.q); o.scale.set(-SIZE, SIZE, SIZE).multiplyScalar(this.s.x); o.updateMatrixWorld(true); R.shade(C);
  }
  dispose() { this.hang.removeFromParent(); this.g.dispose(); }
}
