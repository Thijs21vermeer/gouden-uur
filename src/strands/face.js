/*
 * Her face during a treatment: lids that stay shut and small expressions on top of what she does by herself.
 *   const f = faceOf(look);  f.lids = 1;  f.both('browDown', 0.3);  f.rest()      Every value moves softly to its goal.
 */
const all = new WeakMap();
// with her eyes shut the lower lid stays where it is: a smile or a wince shows in brows and mouth, and does not push skin over her lashes
export const SHUT = [['eyeSquint', 0.95], ['cheekSquint', 0.9], ['noseSneer', 0.7], ['mouthSmile', 0.62], ['eyeLookUp', 1], ['eyeLookDown', 1]];
const still = new Map(SHUT);
export function faceOf(look) {
  const client = look.client; let f = all.get(client); if (f) return f; const C = look._.C, io = C.living.io, D = C.skinMesh.morphTargetDictionary, F = C.skinMesh.morphTargetInfluences, inner = client.update, val = n => F[D[n]] || 0;
  f = { lids: 0, lid: 0, lidTime: 0.32, t: 0, want: new Map(), now: new Map(), show(n, v, time = 0.12) { this.want.set(n, [v, time]); }, both(n, v, time) { this.show(n + 'Left', v, time); this.show(n + 'Right', v, time); }, rest(time = 0.5) { for (const k of this.want.keys()) this.want.set(k, [0, time]); } }; all.set(client, f);
  client.update = dt => {
    inner.call(client, dt); let dirty = false; f.t += dt; f.lid += (f.lids - f.lid) * (1 - Math.exp(-dt / f.lidTime * 2.4)); if (Math.abs(f.lids - f.lid) < 0.002) f.lid = f.lids;
    if (f.lid > 0.001) { for (const s of ['Left', 'Right']) { io.morph('eyeBlink' + s, Math.max(f.lid > 0.6 ? 0 : val('eyeBlink' + s), f.lid * (1 - 0.0015 * (1 + Math.sin(f.t * 3))))); if (D['eyeWide' + s] !== undefined) io.morph('eyeWide' + s, val('eyeWide' + s) * (1 - f.lid)); for (const [n, k] of SHUT) if (D[n + s] !== undefined) io.morph(n + s, val(n + s) * (1 - k * f.lid)); } dirty = true; }
    for (const [n, [v, time]] of f.want) { if (D[n] === undefined) continue; let x = f.now.get(n) || 0; x += (v - x) * (1 - Math.exp(-dt / time)); f.now.set(n, x); if (x < 0.002) { if (!v) { f.want.delete(n); f.now.delete(n); } continue; } x *= 1 - (still.get(n.replace(/Left$|Right$/, '')) || 0) * f.lid; io.morph(n, val(n) + x * (1 - val(n))); dirty = true; }
    if (dirty) C.eyes?.updateLids(F);
  }; return f;
}
