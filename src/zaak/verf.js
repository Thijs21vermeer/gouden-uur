/*
 * The make-up somebody walks out with: the paint of the treatment (look/makeup.js, flat()) as one small picture over the front of her face, laid on the picture of her skin.
 *   const v = new Verf(); v.zet({ rect: [u0, v0, u1, v1], src })      null: bare        v.patch(shader)
 */
import * as THREE from 'three';

const doek = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
/** What stands on her face now, small enough to keep, or null. V: the visit, as it closes. One jpeg: the colours above, how much there is of it below (a png of all those grains would be a megabyte). */
export async function verfUitSpel(V) {
  const m = V.rec.done.makeup || V.now === 'makeup' ? await V.look.client.makeup?.() : null, f = m?.flat?.(512); if (!f?.canvas) return null;
  const { width: w, height: h } = f.canvas, d = f.canvas.getContext('2d').getImageData(0, 0, w, h).data, [c, x] = doek(w, h * 2), o = x.createImageData(w, h * 2); let r = 0, g = 0, b = 0, n = 1e-6; for (let i = 0; i < d.length; i += 4) { const a = d[i + 3]; r += d[i] * a; g += d[i + 1] * a; b += d[i + 2] * a; n += a; }
  for (let i = 0, j = d.length; i < d.length; i += 4, j += 4) { const a = d[i + 3], k = Math.min(1, a / 24); o.data[i] = r / n + (d[i] - r / n) * k; o.data[i + 1] = g / n + (d[i + 1] - g / n) * k; o.data[i + 2] = b / n + (d[i + 2] - b / n) * k; o.data[j] = o.data[j + 1] = o.data[j + 2] = a; o.data[i + 3] = o.data[j + 3] = 255; }
  x.putImageData(o, 0, 0); return { rect: f.rect, src: c.toDataURL('image/jpeg', 0.84) };
}

export class Verf {
  constructor() { this.U = { tVerf: { value: null }, uVerf: { value: new THREE.Vector4(0, 0, 1, 1) }, uVerfK: { value: 0 } }; }
  async zet(d) {
    this.dispose(); if (!d?.src) return; const i = new Image(); i.src = d.src; await i.decode(); if (this.weg) return; const [a, b, c, e] = d.rect; this.U.uVerf.value.set(a, b, c - a, e - b);
    // premultiplied and read as plain numbers: so a soft edge keeps its colour when the picture is made smaller
    const w = i.naturalWidth, h = i.naturalHeight >> 1, [, x] = doek(w, h * 2); x.drawImage(i, 0, 0); const q = x.getImageData(0, 0, w, h * 2).data, o = new Uint8Array(w * h * 4); for (let k = 0, j = o.length; k < o.length; k += 4, j += 4) { const a = q[j] < 5 ? 0 : q[j]; for (let e = 0; e < 3; e++) o[k + e] = q[k + e] * a / 255; o[k + 3] = a; }
    const t = this.U.tVerf.value = new THREE.DataTexture(o, w, h); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; this.U.uVerfK.value = 1;
  }
  patch(s) {
    Object.assign(s.uniforms, this.U); const at = '//@ALBEDO'; if (!s.fragmentShader.includes(at)) return console.warn('verf: no place');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform sampler2D tVerf; uniform vec4 uVerf; uniform float uVerfK;\nvoid main() {')
      .replace(at, () => 'if ( uVerfK > 0.5 ) { vec2 vq = ( vMapUv - uVerf.xy ) / uVerf.zw; if ( vq.x > 0.0 && vq.x < 1.0 && vq.y > 0.0 && vq.y < 1.0 ) { vec4 vk = textureGrad( tVerf, vq, dFdx( vMapUv ) / uVerf.zw, dFdy( vMapUv ) / uVerf.zw ); if ( vk.a > 0.003 ) skinAlb = mix( skinAlb, pow( vk.rgb / vk.a, vec3( 2.2 ) ), vk.a ); } }\n\t' + at);
  }
  dispose() { this.U.tVerf.value?.dispose(); this.U.tVerf.value = null; this.U.uVerfK.value = 0; }
}
