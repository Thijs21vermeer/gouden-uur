/*
 * The polish somebody walks out with: every nail in the colour it was given at the nail table (treatments/nagels), drawn on a small sheet that lies over the hands on the picture of her skin.
 *   const l = new Lak(); l.zet(['#a5122a', …])      from the thumb to the little finger, null: bare; both hands the same        l.patch(shader)
 */
import * as THREE from 'three';
import { NAGELS } from './nagelplek.js';

const VAK = [0.425, 0.846, 0.57, 0.15], B = 1140, H = 300;   // where both hands lie on the picture (u, v, width, height), and the sheet in pixels

/** What visit.js keeps of the nail table -> five colours, or null when nothing was painted. d: { S } as nagels/index.js saves it */
export function lakVan(d, kleuren) { const L = Array(5).fill(null); for (const s of d?.S || []) if (s.f >= 1 && s.f <= 5 && s.coat >= 0.5) L[s.f - 1] = kleuren.find(k => k.id === s.colour)?.colour || null; return L.some(Boolean) ? L : null; }

export class Lak {
  constructor() { this.U = { tLak: { value: null }, uLak: { value: new THREE.Vector4(...VAK) }, uLakK: { value: 0 } }; }
  zet(kleuren) {
    this.dispose(); if (!kleuren?.some(Boolean)) return; const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = B; c.height = H; x.lineJoin = 'round';
    for (const hand of NAGELS) hand.forEach((vlak, i) => {
      if (!kleuren[i]) return; x.fillStyle = x.strokeStyle = kleuren[i]; x.lineWidth = 0.8; const p = new Path2D();
      for (const q of vlak) { for (let k = 0; k < 8; k += 2) p[k ? 'lineTo' : 'moveTo']((q[k] - VAK[0]) / VAK[2] * B, (q[k + 1] - VAK[1]) / VAK[3] * H); p.closePath(); } x.fill(p); x.stroke(p);
    });
    const t = this.U.tLak.value = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this.U.uLakK.value = 1;
  }
  patch(s) {
    Object.assign(s.uniforms, this.U); const rep = (at, by) => { if (!s.fragmentShader.includes(at)) console.warn('lak: no place for ' + at); s.fragmentShader = s.fragmentShader.replace(at, () => by + '\n\t' + at); };
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform sampler2D tLak; uniform vec4 uLak; uniform float uLakK;\nvoid main() {');
    rep('//@ALBEDO', 'float lakA = 0.0; if ( uLakK > 0.5 ) { vec2 lq = ( vMapUv - uLak.xy ) / uLak.zw; if ( lq.x > 0.0 && lq.x < 1.0 && lq.y > 0.0 && lq.y < 1.0 ) { vec4 lk = textureGrad( tLak, lq, dFdx( vMapUv ) / uLak.zw, dFdy( vMapUv ) / uLak.zw ); lakA = lk.a; skinAlb = mix( skinAlb, lk.rgb / max( lk.a, 0.01 ), lk.a ); } }');
    rep('//@ROUGH', 'roughnessFactor = mix( roughnessFactor, 0.12, lakA );');
  }
  dispose() { this.U.tLak.value?.dispose(); this.U.tLak.value = null; this.U.uLakK.value = 0; }
}
