// The creative part of the table: stencils (drawn here, laid over the skin by the player) and the shapes of what is glued on.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), N = 512;
const dobbel = s => { let a = s >>> 0; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

// ---- the holes, white on black, in a square of 512. What stays black between them is as wide as a real sheet needs to hold together
const hart = (g, x, y, r, a = 0) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(r, r); g.beginPath(); g.moveTo(0, 0.92); g.bezierCurveTo(-0.55, 0.42, -1.05, 0.10, -1.0, -0.38); g.bezierCurveTo(-0.95, -0.92, -0.24, -1.02, 0, -0.42); g.bezierCurveTo(0.24, -1.02, 0.95, -0.92, 1.0, -0.38); g.bezierCurveTo(1.05, 0.10, 0.55, 0.42, 0, 0.92); g.fill(); g.restore(); };
const ster = (g, x, y, r, a = 0, n = 5, in_ = 0.42) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const q = a - Math.PI / 2 + i * Math.PI / n, d = i % 2 ? r * in_ : r; g.lineTo(x + Math.cos(q) * d, y + Math.sin(q) * d); } g.closePath(); g.fill(); };
const rond = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
/** Places that keep their distance, biggest first. */
const strooi = (rnd, n, r0, r1, gap, m = 34) => { const l = []; for (let i = 0; i < 4000 && l.length < n; i++) { const r = r0 + (r1 - r0) * (1 - l.length / n) * (0.75 + 0.25 * rnd()), x = m + r + rnd() * (N - 2 * (m + r)), y = m + r + rnd() * (N - 2 * (m + r)); if (l.every(p => Math.hypot(p[0] - x, p[1] - y) > p[2] + r + gap)) l.push([x, y, r]); } return l; };
const TEKEN = {
  hart(g, r) { for (const [x, y, s] of strooi(r, 34, 9, 58, 9)) hart(g, x, y, s * 0.92, (r() - 0.5) * 0.7); },
  ster(g, r) { for (const [x, y, s] of strooi(r, 38, 7, 60, 7)) ster(g, x, y, s, r() * 1.2); },
  stip(g) { const d = 34; for (let j = 0; j < 14; j++) for (let i = 0; i < 15; i++) { const x = 30 + i * d + (j % 2 ? d / 2 : 0), y = 34 + j * d, f = 1 - y / N; if (x < N - 22) rond(g, x, y, 3 + 11.5 * f); } },
  /** a rosette: two to four thick, uneven commas round an open middle, small spots in between. hart: only the middles, for the brown inside */
  panter(g, r, hart) {
    const vlek = (x, y, s, a, w, d) => { const P = [], Q = []; for (let u = 0; u <= 12; u++) { const t = u / 12, q = a + w * t, b = Math.pow(Math.sin(Math.PI * clamp(0.06 + t * 0.88)), 0.7), o = s * (0.90 + 0.12 * Math.sin(q * 3 + x) + 0.05 * Math.sin(q * 7 + y)); P.push([x + Math.cos(q) * o, y + Math.sin(q) * o * 0.84]); Q.unshift([x + Math.cos(q) * (o - s * d * b), y + Math.sin(q) * (o - s * d * b) * 0.84]); } g.beginPath(); for (const p of [...P, ...Q]) g.lineTo(...p); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 6; g.fill(); g.stroke(); };
    for (const [x, y, s] of strooi(r, 40, 13, 58, 9, 16)) { const a0 = r() * 7, k = s > 40 ? 3 : 2, f = 0.70 + 0.12 * r(); if (hart) { if (s >= 24) { g.beginPath(); g.ellipse(x, y, s * 0.66, s * 0.55, a0, 0, 7); g.fill(); } continue; } if (s < 24) { g.beginPath(); g.ellipse(x, y, s * 0.8, s * 0.55, a0, 0, 7); g.fill(); continue; } for (let i = 0, a = a0; i < k; i++) { const w = 6.283 / k * (0.8 + 0.4 * r()); vlek(x, y, s, a, w * f, 0.40 + 0.14 * r()); a += 6.283 / k; } }
  },
  kant(g) {   // lace: flowers in a net, with a border of fans
    const c = N / 2, bloem = Array.from({ length: 7 }, (_, k) => [c + (k < 6 ? Math.cos(k * 1.0472) * 128 : 0), c + (k < 6 ? Math.sin(k * 1.0472) * 128 : 0), k * 1.0472]); for (let j = 0; j < 22; j++) for (let i = 0; i < 22; i++) { const x = 28 + i * 21.5 + (j % 2 ? 10.7 : 0), y = 26 + j * 21.5; if (Math.hypot(x - c, y - c) < 200 && bloem.every(b => Math.hypot(x - b[0], y - b[1]) > 62)) { g.save(); g.translate(x, y); g.rotate(0.785); g.fillRect(-5.6, -5.6, 11.2, 11.2); g.restore(); } }
    for (const [x, y, a] of bloem) { for (let p = 0; p < 8; p++) { g.save(); g.translate(x, y); g.rotate(p * 0.785 + a); g.beginPath(); g.moveTo(0, -13); g.bezierCurveTo(17, -26, 13, -50, 0, -56); g.bezierCurveTo(-13, -50, -17, -26, 0, -13); g.fill(); g.restore(); } rond(g, x, y, 7.5); }
    for (let k = 0; k < 24; k++) { const a = k * 6.283 / 24; g.save(); g.translate(c + Math.cos(a) * 222, c + Math.sin(a) * 222); g.rotate(a + 1.57); g.beginPath(); g.arc(0, 6, 19, Math.PI, 0); g.closePath(); g.fill(); g.restore(); rond(g, c + Math.cos(a + 0.131) * 243, c + Math.sin(a + 0.131) * 243, 4.5); }
  },
  vlinder(g) {   // both wings, with the veins left standing
    for (const s of [-1, 1]) { g.save(); g.translate(256, 262); g.scale(s, 1); const W = new Path2D('M9 -20C40 -120 130 -210 226 -196C250 -150 226 -70 168 -34C120 -8 50 -4 9 -8Z'), L = new Path2D('M9 4C60 2 130 12 158 44C190 92 160 158 118 186C96 172 84 150 74 128C62 100 26 60 9 28Z'); g.fill(W); g.fill(L); g.globalCompositeOperation = 'destination-out'; g.lineCap = 'round'; g.lineWidth = 7; for (const d of ['M6 -14C70 -70 150 -140 232 -184', 'M6 -12C80 -50 160 -90 236 -110', 'M60 -58C74 -110 110 -160 150 -200', 'M6 10C60 30 120 60 176 100', 'M20 26C56 66 90 120 116 196', 'M120 -56C150 -50 176 -40 200 -34']) g.stroke(new Path2D(d)); g.globalCompositeOperation = 'source-over'; g.restore(); }
    g.beginPath(); g.ellipse(256, 262, 4.6, 58, 0, 0, 7); g.fill(); g.lineWidth = 4.5; g.lineCap = 'round'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(256 + 4 * s, 196); g.bezierCurveTo(256 + 14 * s, 150, 256 + 34 * s, 118, 256 + 58 * s, 108); g.stroke(); rond(g, 256 + 60 * s, 107, 5.5); }
  },
  schub(g) { const w = 58, h = 40; for (let j = 0; j < 12; j++) for (let i = -1; i < 9; i++) { const x = 28 + i * w + (j % 2 ? w / 2 : 0) + w / 2, y = 20 + j * h; if (x < 40 || x > N - 40) continue; g.beginPath(); g.moveTo(x, y + 2); g.bezierCurveTo(x + 10, y + 13, x + 25, y + 17, x + 25, y + 27); g.bezierCurveTo(x + 23, y + 34, x + 8, y + 26, x, y + 34); g.bezierCurveTo(x - 8, y + 26, x - 23, y + 34, x - 25, y + 27); g.bezierCurveTo(x - 25, y + 17, x - 10, y + 13, x, y + 2); g.fill(); } },
  bliksem(g) { g.beginPath(); for (const p of [[318, 24], [128, 262], [236, 262], [176, 488], [398, 208], [280, 208], [372, 24]]) g.lineTo(...p); g.closePath(); g.fill(); },
  vlok(g, r) { for (const [x, y, s] of strooi(r, 15, 14, 96, 10, 26)) { g.save(); g.translate(x, y); g.rotate(r()); g.lineCap = 'round'; for (let k = 0; k < 6; k++) { g.rotate(1.0472); g.lineWidth = Math.max(3, s * 0.085); g.beginPath(); g.moveTo(0, -s * 0.16); g.lineTo(0, -s * 0.94); for (const [a, b] of [[0.42, 0.26], [0.64, 0.2]]) { g.moveTo(0, -s * a); g.lineTo(-s * b * 0.8, -s * (a + b * 0.8)); g.moveTo(0, -s * a); g.lineTo(s * b * 0.8, -s * (a + b * 0.8)); } g.stroke(); } ster(g, 0, 0, s * 0.13, 0, 6, 0.6); g.restore(); } }
};
export const SJABLOON = { hart: 'Hartjes', ster: 'Sterren', stip: 'Stippen', panter: 'Panter', kant: 'Kant', vlinder: 'Vlinder', schub: 'Schubben', bliksem: 'Bliksem', vlok: 'Sneeuw' };
const doek = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; }, maskers = new Map();
/** The holes of a stencil as a picture; the same canvas every time, so that the paint has to load it only once. */
TEKEN.panterhart = g => TEKEN.panter(g, dobbel('p'.charCodeAt(0) * 91 + 6), true);
export function masker(id) { if (!TEKEN[id]) return null; let c = maskers.get(id); if (!c) { c = doek(); const g = c.getContext('2d'), h = doek(), q = h.getContext('2d'); q.fillStyle = q.strokeStyle = '#fff'; TEKEN[id](q, dobbel(id.charCodeAt(0) * 91 + id.length)); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.drawImage(h, 0, 0); maskers.set(id, c); } return c; }
let plaatjes = null;
/** The stencils as choices, each with a small picture of itself. */
export const sjablonen = () => (plaatjes ??= Object.entries(SJABLOON).map(([id, name]) => { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#5a2b3a'; g.fillRect(0, 0, 96, 96); g.globalCompositeOperation = 'lighten'; g.drawImage(masker(id), 0, 0, 96, 96); return { id, name, image: c.toDataURL('image/png') }; }));

/**
 * A thin plastic sheet that bends over the skin. Lies in head rest space; the player puts it down, drags it, and turns and sizes it at its edge.
 *   s.leg(hit)   s.vorm()   s.weg()      s.stencil(): what look/makeup.js needs
 */
export class Sjabloon {
  constructor(touch) {
    this.touch = touch; this.on = false; this.q = 34; const q = this.q, g = new THREE.PlaneGeometry(1, 1, q, q); g.attributes.position.setUsage(THREE.DynamicDrawUsage);
    this.mat = new THREE.MeshPhysicalMaterial({ color: '#dfeaf0', roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.18, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false }); this.mesh = new THREE.Mesh(g, this.mat); this.mesh.name = 'sjabloon_vel'; this.mesh.visible = false; this.mesh.renderOrder = 8; this.mesh.frustumCulled = false; this.tex = new Map(); this.at = V(); this.n = V(0, 0, 1); this.size = 0.055; this.turn = 0; this.soort = 'hart'; this.kleur('hart');
  }
  /** The sheet itself: everything that is no hole, with rounded corners and a slightly thicker rim. */
  kleur(id) {
    this.soort = id; let t = this.tex.get(id); if (!t) { const c = doek(), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.fillStyle = '#d2d2d2'; g.beginPath(); g.roundRect(5, 5, N - 10, N - 10, 34); g.fill(); g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke(); const h = doek(), q = h.getContext('2d'); q.fillStyle = '#fff'; q.fillRect(0, 0, N, N); q.globalCompositeOperation = 'difference'; q.drawImage(masker(id), 0, 0); g.globalCompositeOperation = 'multiply'; g.drawImage(h, 0, 0); t = new THREE.CanvasTexture(c); t.anisotropy = 4; this.tex.set(id, t); }
    if (this.mat.alphaMap !== t) { const nieuw = !this.mat.alphaMap; this.mat.alphaMap = t; if (nieuw) this.mat.needsUpdate = true; }
  }
  assen() { const n = this.n, o = V(0, 1, 0).addScaledVector(n, -n.y).normalize(), r = V().crossVectors(o, n), c = Math.cos(this.turn), s = Math.sin(this.turn); return { op: o.clone().multiplyScalar(c).addScaledVector(r, s), rechts: r.clone().multiplyScalar(c).addScaledVector(o, -s) }; }
  leg(hit) { this.at.copy(hit.rest); this.n.copy(hit.restNormal); this.on = this.mesh.visible = true; this.vorm(); }
  /** Bends over what is there: it lies on the skin, and spans what is hollow. */
  vorm() {
    if (!this.on) return; const q = this.q, m = q + 1, T = this.touch.tree, { op, rechts } = this.assen(), n = this.n, H = new Float32Array(m * m).fill(NaN), o = V(), P = this.mesh.geometry.attributes.position, F = 0.05;
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { o.copy(this.at).addScaledVector(rechts, (i / q - 0.5) * this.size).addScaledVector(op, (0.5 - j / q) * this.size).addScaledVector(n, F); const h = T.ray(o.x, o.y, o.z, -n.x, -n.y, -n.z); if (h && h.t < 0.11) H[j * m + i] = F - h.t; }
    const ruw = H.slice(); for (let r = 0; r < 60 && H.some(Number.isNaN); r++) { const c = H.slice(); for (let k = 0; k < m * m; k++) if (Number.isNaN(c[k])) { let s = 0, w = 0; const i = k % m, j = k / m | 0; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const v = i + a < 0 || i + a >= m || j + b < 0 || j + b >= m ? NaN : c[(j + b) * m + i + a]; if (!Number.isNaN(v)) { s += v; w++; } } if (w) H[k] = s / w - 0.0004; } if (r === 59) for (let k = 0; k < m * m; k++) if (Number.isNaN(H[k])) H[k] = 0; }
    for (let r = 0; r < 14; r++) { const c = H.slice(); for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const k = j * m + i, a = c[k], v = (4 * a + (i ? c[k - 1] : a) + (i < q ? c[k + 1] : a) + (j ? c[k - m] : a) + (j < q ? c[k + m] : a)) / 8; H[k] = Number.isNaN(ruw[k]) ? v : Math.max(v, ruw[k]); } }
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const k = j * m + i; o.copy(this.at).addScaledVector(rechts, (i / q - 0.5) * this.size).addScaledVector(op, (0.5 - j / q) * this.size).addScaledVector(n, H[k] + 0.00045); P.setXYZ(k, o.x, o.y, o.z); } P.needsUpdate = true; this.mesh.geometry.computeVertexNormals();
  }
  /** Where a spot on the skin lies on the sheet: x, y from -1 to 1 */
  plek(rest) { const { op, rechts } = this.assen(), d = rest.clone().sub(this.at); return [d.dot(rechts) * 2 / this.size, d.dot(op) * 2 / this.size]; }
  weg() { this.on = this.mesh.visible = false; }
  stencil() { return this.on ? { id: this.soort, mask: masker(this.soort), at: this.at.clone(), normal: this.n.clone(), up: this.assen().op, size: this.size } : null; }
  save() { return this.on ? { s: this.soort, at: this.at.toArray(), n: this.n.toArray(), size: this.size, turn: this.turn } : null; }
  load(d) { if (!d) return this.weg(); this.kleur(d.s); this.at.fromArray(d.at); this.n.fromArray(d.n); this.size = d.size; this.turn = d.turn; this.on = this.mesh.visible = true; this.vorm(); }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mat.dispose(); for (const t of this.tex.values()) t.dispose(); }
}
export const STENEN = [{ id: 'rond', name: 'Rond' }, { id: 'druppel', name: 'Druppel' }, { id: 'ster', name: 'Ster' }, { id: 'hart', name: 'Hart' }];
