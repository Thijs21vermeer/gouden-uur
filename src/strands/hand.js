import * as THREE from 'three';
/* How a slim tool is held at her face: the point on the skin, the handle towards the hand of the player (right and low in the picture). */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** o: { steep 0..1 (1 = straight on the skin), right, low: which way the handle goes in the picture, roll, away: metres free of her while it does nothing }
 *  now(c) => { at: head-space point it holds on to or null, press: does it work, action: 0..1 }. Gives a pose for ctx.tools. */
export function slim(look, { steep = 0.6, right = 0.72, low = 0.62, roll = 0, away = 0.004 } = {}, now = () => ({})) {
  return c => {
    const { at = null, press = false, action = null } = now(c) || {}, M = look.camera.matrixWorld, X = V().setFromMatrixColumn(M, 0), Y = V().setFromMatrixColumn(M, 1), Z = V().setFromMatrixColumn(M, 2), n = c.hit ? c.hit.normal.clone() : Z.clone(); if (at) n.lerp(Z, 0.5).normalize();
    const p = at ? at.clone().applyMatrix4(look.client.headMatrix) : c.hit ? c.hit.point.clone() : c.ray.at(0.15, V()), flat = X.multiplyScalar(right).addScaledVector(Y, -low); flat.addScaledVector(n, -flat.dot(n)).normalize(); const back = flat.multiplyScalar(Math.sqrt(1 - steep * steep)).addScaledVector(n, steep).normalize(), side = V().crossVectors(back, n).normalize(), up = n.clone().addScaledVector(side, roll).normalize(), busy = press || !!at;
    return { point: p.addScaledVector(n, at ? 0 : busy ? 0.0002 : away), dir: back.negate(), up, action: action ?? (busy ? 1 : 0) };
  };
}
/** Makes the programs of everything that hangs in the scene, seen or not. */
export async function compile(look) { const r = look.renderer, was = r.getRenderTarget(); r.setRenderTarget(look._.pipe.main); try { await r.compileAsync(look.scene, look.camera); } catch { /* then at first use */ } r.setRenderTarget(was); }
