import * as THREE from 'three';
import { clamp } from './util.js';

/*
 * The picture of the reveal: over her shoulder, her face with the new hair large in the mirror, the edge of her real hair
 * close by on the right. Every haircut asks for another place to stand: behind long or full hair the camera has to go
 * further to the side, a bob can fill the picture more. So the place is worked out from the hair as it hangs now.
 */
const FACE = 1.25, EYE = 1.33;                    // height of the middle of her head and of the camera, metres
const AT = [0.46, 0.42], STRIP = [0.21, 0.25];    // where her reflection stands from the left, and how much of the width her real hair takes on the right: in a 4:3 window (her words are top left) and from 16:10 up

/** The places where hair is, seen in the frame of the chair (she looks along +Z), from the density volume of the hair module. */
export function hairShape(hair, chair = 0) {
  const u = hair?.visible && hair.material?.uniforms, img = u?.tVol?.value?.image, out = []; let top = FACE + 0.13, low = FACE - 0.12;
  if (img?.data && u.uVInv) {
    const { data, width: nx, height: ny, depth: nz } = img, a = u.uVMin.value, k = u.uVInv.value, m = hair.matrixWorld, p = new THREE.Vector3(), c = Math.cos(chair), s = Math.sin(chair), rows = new Float64Array(ny); let all = 0;
    const put = (x, y, z) => { p.set(a.x + (x + 0.5) / nx / k.x, a.y + (y + 0.5) / ny / k.y, a.z + (z + 0.5) / nz / k.z).applyMatrix4(m); out.push([p.x * c - p.z * s, p.y, p.x * s + p.z * c]); };
    for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) {
      let first = -1, last = -1, n = 0; const row = nx * (y + ny * z);
      for (let x = 0; x < nx; x++) if (data[(x + row) * 2] >= 4) { if (first < 0) first = x; last = x; n++; }   // of 255: a few loose strands do not count, but airy curls (30 at most) do
      if (first < 0) continue; rows[y] += n; all += n; put(first, y, z); if (last > first) put(last, y, z);      // the ends of a row are enough to know its outline
    }
    if (all > 20) {
      const at = share => { let n = 0; for (let y = 0; y < ny; y++) { n += rows[y]; if (n > share * all) return p.set(0, a.y + (y + 0.5) / ny / k.y, 0).applyMatrix4(m).y; } return FACE; };
      top = Math.max(FACE + 0.10, at(0.995) + 0.012); low = at(0.02);
    }
  }
  // her head itself, also when there is hardly any hair on it
  for (let i = 0; i < 16; i++) for (const y of [-0.08, -0.03, 0.02, 0.07]) out.push([0.080 * Math.cos(i / 16 * 6.2832), FACE + y, 0.098 * Math.sin(i / 16 * 6.2832)]);
  return { cells: out, top, low };
}

/**
 * Where to stand. `back`: metres behind the middle of her head; `room`: 1 is the final picture, more shows more around it.
 * `widen` is what the rig does to the lens in a narrow window. Returns { pos, dir (where to look), fov in degrees }.
 */
export function overShoulder(shape, mirrorZ, aspect, widen = 1, { back = 0.5, room = 1 } = {}) {
  const top = shape.top, foot = clamp(shape.low, FACE - 0.36, FACE - 0.22), H = Math.max(0.46, (top - foot) / 0.86) * room, far = 2 * mirrorZ + back;
  const w = clamp((aspect - 4 / 3) / 0.267, 0, 1), at = AT[0] + (AT[1] - AT[0]) * w, strip = STRIP[0] + (STRIP[1] - STRIP[0]) * w;
  const V = H / far, U = V * aspect, middle = top + 0.105 * H - H / 2, side = cx => {
    const yaw = Math.atan(cx / far) + Math.atan((0.5 - at) * U); let edge = 9;      // screen to the right = towards -X
    for (const [x, y, z] of shape.cells) { const dz = z + back; if (dz < 0.10) continue; const rise = (y - EYE) / dz, lens = (middle - EYE) / far; if (Math.abs(rise - lens) > V * 0.55) continue; edge = Math.min(edge, (cx - x - 0.005) / dz); }
    return { yaw, at: Math.tan(Math.atan(edge) - yaw) };
  };
  let a = 0.10, b = 0.62; const want = (0.5 - strip) * U; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (side(m).at < want) a = m; else b = m; }
  const cx = (a + b) / 2, yaw = side(cx).yaw, dir = new THREE.Vector3(-Math.tan(yaw), (middle - EYE) / far, 1).normalize();
  return { pos: new THREE.Vector3(cx, EYE, -back), dir, fov: 2 * Math.atan(V / 2 / widen) * 180 / Math.PI };
}
