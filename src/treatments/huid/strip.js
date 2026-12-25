// The nose strip: laid over her nose, rubbed down until it lies flat, dried, and pulled off in one go with everything it took along.
import * as THREE from 'three';
import { force } from '../../feel/tick.js';
import { Deel, V, clamp, to, sm } from './deel.js';
import { Vel } from './vel.js';
const NX = 23, NY = 73, LANG = 0.060, VAKKEN = 9, PITTEN = 120, DROOG = 4.5;
const half = u => { const a = Math.abs(u) / (LANG / 2), vleugel = 0.0084 + 0.0036 * sm(0.18, 0.62, a), rond = Math.sqrt(Math.max(0, 1 - clamp((a - 0.80) / 0.20) ** 2)); return vleugel * (0.30 + 0.70 * rond); };   // narrow on the bridge, wide on the wings, round at the ends

/** White fleece: damp it lets her skin through, dry it is dull. Inside it carries the print of her pores. */
function vlies(U) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.82, side: THREE.DoubleSide, transparent: true, depthWrite: true, sheen: 0.4, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xffffff) }); m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aUv; varying vec3 vVl;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvVl = aUv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vVl; uniform float uDroog;
float sh( vec2 p ) { p = fract( p * vec2( 0.1031, 0.1030 ) ); p += dot( p, p.yx + 33.33 ); return fract( ( p.x + p.y ) * p.x ); }
float sn( vec2 x ) { vec2 i = floor( x ), f = x - i; f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( sh( i ), sh( i + vec2( 1, 0 ) ), f.x ), mix( sh( i + vec2( 0, 1 ) ), sh( i + 1.0 ), f.x ), f.y ); }
// threads that lie across each other, and the small dimples they were pressed with
float weef( vec2 p ) { float a = 1.0 - abs( 2.0 * sn( vec2( p.x * 900.0 + p.y * 500.0, ( p.y - p.x * 0.4 ) * 6200.0 ) ) - 1.0 ), b = 1.0 - abs( 2.0 * sn( vec2( ( p.y * 1.0 - p.x * 0.5 ) * 900.0, ( p.x + p.y * 0.5 ) * 6200.0 ) + 9.0 ) - 1.0 ); vec2 q = fract( p * 720.0 + vec2( 0.0, 0.5 * step( 1.0, mod( p.x * 720.0, 2.0 ) ) ) ) - 0.5; return 0.55 * max( a * a, b * b ) - 0.8 * exp( - dot( q, q ) * 22.0 ); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
	float wf = weef( vVl.xy ), binnen = gl_FrontFacing ? 0.0 : 1.0; diffuseColor.rgb = mix( vec3( 0.80, 0.77, 0.74 ), vec3( 0.88, 0.87, 0.85 ), uDroog ) * ( 0.93 + 0.10 * wf ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.83, 0.80, 0.74 ) * ( 0.90 + 0.14 * sn( vVl.xy * 2600.0 ) ), binnen );
	diffuseColor.a = mix( 0.80 + 0.10 * wf, 0.97, max( uDroog, binnen ) );`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( mix( 0.46, 0.86, uDroog ), 0.40, binnen );')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
	{ vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ), r1 = cross( sy, normal ), r2 = cross( normal, sx ); float dt = dot( sx, r1 ), h = mix( wf * 2.6e-5, 3.0e-5 * sn( vVl.xy * 1900.0 ) + 1.2e-5 * sn( vVl.xy * 5200.0 ), binnen ), fijn = clamp( 1.6 - 1500.0 * length( fwidth( vVl.xy ) ), 0.0, 1.0 ); vec3 gr = sign( dt ) * ( dFdx( h ) * r1 + dFdy( h ) * r2 ) * fijn, nn = abs( dt ) * normal - gr; if ( dot( nn, nn ) > 0.0 ) normal = normalize( nn ); }`);
  }; m.customProgramCacheKey = () => 'huid-strip-1'; return m;
}

/** The strip as a net over her nose, from her right wing to her left one. Creases beside the nose are bridged a little, as paper does. */
class Strook extends Vel {
  constructor(skin, U) {
    const S = skin.surface, g = S.gap, neus = S.zone('nose').centre, x0 = S.mid.x, yc = S.mid.y - 0.44 * g, z0 = neus.z - 0.030, HOEK = 1.62, M = 121, B = new Float32Array(NX * NY * 3), N = new Float32Array(NX * NY * 3), uv = new Float32Array(NX * NY * 3), px = new Float64Array(M), pz = new Float64Array(M), L = new Float64Array(M), rij = [];
    for (let i = 0; i < NX; i++) {
      const v = (i / (NX - 1) * 2 - 1), rand = []; const y = yc - v * 0.0105; for (let k = 0; k < M; k++) { const a = (k / (M - 1) * 2 - 1) * HOEK, dx = Math.sin(a), dz = Math.cos(a), h = S.cast(x0 + dx * 0.12, y, z0 + dz * 0.12, -dx, 0, -dz, 0.16); rand.push(h ? 0.12 - h[0] : NaN); }
      for (let k = 0; k < M; k++) if (!(rand[k] > 0)) { let a = k, b = k; while (a >= 0 && !(rand[a] > 0)) a--; while (b < M && !(rand[b] > 0)) b++; rand[k] = a >= 0 ? (b < M ? rand[a] + (rand[b] - rand[a]) * (k - a) / (b - a) : rand[a]) : b < M ? rand[b] : 0.03; } rij.push({ y, rand });
    }
    for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
      // every place on the strip: its own height on the nose, and so much paper away from the middle
      const u = (j / (NY - 1) - 0.5) * LANG, v = i / (NX - 1) * 2 - 1, y = yc - v * half(u) - 0.0045 * (Math.abs(u) / (LANG / 2)) ** 2, f = clamp((yc - y) / 0.0105 * 0.5 + 0.5) * (NX - 1), a = Math.min(NX - 2, f | 0), e = clamp(f - a, 0, 1), Ra = rij[a].rand, Rb = rij[a + 1].rand, r = k => Ra[k] + (Rb[k] - Ra[k]) * e;
      for (let k = 0; k < M; k++) { const w = (k / (M - 1) * 2 - 1) * HOEK, q = (r(Math.max(0, k - 2)) + 2 * r(Math.max(0, k - 1)) + 3 * r(k) + 2 * r(Math.min(M - 1, k + 1)) + r(Math.min(M - 1, k + 2))) / 9, R = Math.max(r(k), q); px[k] = Math.sin(w) * R; pz[k] = Math.cos(w) * R; }
      const m = M >> 1; L[m] = 0; for (let k = m + 1; k < M; k++) L[k] = L[k - 1] + Math.hypot(px[k] - px[k - 1], pz[k] - pz[k - 1]); for (let k = m - 1; k >= 0; k--) L[k] = L[k + 1] - Math.hypot(px[k] - px[k + 1], pz[k] - pz[k + 1]); let k = 0; while (k < M - 2 && L[k + 1] < u) k++; const t = clamp((u - L[k]) / (L[k + 1] - L[k] || 1), 0, 1), q = (j * NX + i) * 3; B[q] = x0 + px[k] + (px[k + 1] - px[k]) * t; B[q + 1] = y; B[q + 2] = z0 + pz[k] + (pz[k + 1] - pz[k]) * t; uv[q] = u; uv[q + 1] = v * half(u); uv[q + 2] = 1;
    }
    const at = (i, j, o) => o.fromArray(B, (clamp(j, 0, NY - 1) * NX + clamp(i, 0, NX - 1)) * 3), a = V(), b = V(), c = V(), d = V(); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { at(i + 1, j, a).sub(at(i - 1, j, b)); at(i, j + 1, c).sub(at(i, j - 1, d)); a.cross(c).normalize().toArray(N, (j * NX + i) * 3); }
    super(skin, { NX, NY, wijd: 1, B, N, uv, material: vlies(U), diep: null, naam: 'huid_neusstrip' }); this.midden = V().fromArray(B, ((NY >> 1) * NX + (NX >> 1)) * 3); this.middenN = V().fromArray(N, ((NY >> 1) * NX + (NX >> 1)) * 3);
  }
  /** The whole strip: what is pulled off (o, as for the mask), and what still lies on her or floats over her. vast 0..1: how far it has come down; glad: per part, 0..1. */
  toon(o, vast, glad, zweef, seed) {
    this.mesh.visible = true; if (o.f > 0.002) { super.leg(o); this.skin.U.uPeel.value.w = -1e3; } else { this.F = 0; this.front.fromArray(this.B, (NX >> 1) * 3); }
    const { B, N, geo } = this, P = geo.attributes.position.array, G = geo.attributes.normal.array, J = o.f > 0.002 ? Math.min(NY - 2, clamp(o.f) * (NY - 1) | 0) + 2 : 0, C = this.midden, Z = this.middenN; for (let j = J; j < NY; j++) {
      const s = j / (NY - 1), u = (s - 0.5) * LANG, a = Math.abs(u) / (LANG / 2), k = sm(0, 1, clamp(vast * 1.7 - a * 0.7)), g = s * (VAKKEN - 1), g0 = Math.min(VAKKEN - 2, g | 0), gl = glad[g0] + (glad[g0 + 1] - glad[g0]) * (g - g0), los = 1 - gl;
      for (let i = 0; i < NX; i++) { const q = (j * NX + i) * 3, v = -this.uv0[q + 1], ril = los * (0.00055 * Math.max(0, Math.sin(u * 620 + v * 260 + seed + 1.8 * Math.sin(v * 330))) + 0.0005 * Math.max(0, Math.sin(v * 540 - u * 240 + seed * 2)) + 0.0006 * a * a) + 0.00022, x = B[q] + N[q] * ril, y = B[q + 1] + N[q + 1] * ril, z = B[q + 2] + N[q + 2] * ril;
        if (k > 0.999) { P[q] = x; P[q + 1] = y; P[q + 2] = z; continue; } const bol = -0.0045 * a * a, h = zweef + bol + 0.0008 * Math.sin(u * 160 + seed), X = C.x + u, Y = C.y + v * (Z.z || 1) + h * Z.y, W = C.z - v * Z.y + h * Z.z - 26 * u * u * 0.25; P[q] = X + (x - X) * k; P[q + 1] = Y + (y - Y) * k; P[q + 2] = W + (z - W) * k; }
    }
    for (let j = Math.max(0, J - 1); j < NY; j++) for (let i = 0; i < NX; i++) { const l = (j * NX + (i ? i - 1 : 0)) * 3, r = (j * NX + Math.min(NX - 1, i + 1)) * 3, d = ((j ? j - 1 : 0) * NX + i) * 3, u = (Math.min(NY - 1, j + 1) * NX + i) * 3, ax = P[r] - P[l], ay = P[r + 1] - P[l + 1], az = P[r + 2] - P[l + 2], bx = P[u] - P[d], by = P[u + 1] - P[d + 1], bz = P[u + 2] - P[d + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, q = 1 / (Math.sqrt(x * x + y * y + z * z) || 1), k = (j * NX + i) * 3; G[k] = x * q; G[k + 1] = y * q; G[k + 2] = z * q; }
    geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true; geo.setDrawRange(0, (NY - 1) * (NX - 1) * 6);
  }
}

export class Strip extends Deel {
  constructor(H) { super(H); this.U1 = { uDroog: { value: 0 } }; this.zaad = 3.7; this.begin(); }
  begin() { this.glad = new Float32Array(VAKKEN); this.op = 0; this.gelegd = false; this.droog = 0; this.F = 0; this.klaar = false; this.gaf = false; this.vrij = undefined; this.span = 0; this.doel = 0; this.bezig = false; }
  get vlak() { let s = 0; for (const g of this.glad) s += g; return s / VAKKEN; }
  step() {
    return { id: 'strip', name: 'Neusstrip', cam: 'neus', tools: ['strip'], tool: 'strip', tasks: [
      { id: 'plakken', text: () => this.gelegd ? 'Wrijf de strip glad, ook langs de zijkanten.' : 'Leg de strip op haar neus.', tool: 'strip', goal: () => this.klaar || this.droog > 0 ? 1 : clamp(this.vlak / 0.90) },
      { id: 'drogen', text: 'Nog even laten drogen.', goal: () => this.klaar ? 1 : this.droog }, { id: 'trekken', text: 'Pak de rand en houd vast.', tool: 'strip', goal: () => this.klaar ? 1 : this.F * 0.98 }] };
  }
  get tools() { return { strip: { name: 'Neusstrip', icon: '<path d="M4 13c4-2 7 1 12 1s8-3 12-1c1 3 1 6 0 9-4 2-7-3-12-3s-8 5-12 3c-1-3-1-6 0-9z" class="f"/>', pose: 'none', radius: 0.009 } }; }
  get stof() { if (!this._stof) { this._stof = new Strook(this.S, this.U1); this.ctx.onHead.add(this._stof.mesh); this.pitten(); } return this._stof; }

  /** What it takes along: tiny plugs, pale with a dark cap, as many as there were pores. */
  pitten() {
    const g = new THREE.CapsuleGeometry(1, 1.6, 5, 9); g.translate(0, 1.2, 0); { const P = g.attributes.position, c = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const y = P.getY(i), k = 1 - 0.45 * sm(0.4, 3.0, y) + 0.16 * Math.sin(y * 5); P.setX(i, P.getX(i) * k + 0.10 * y * y * 0.3); P.setZ(i, P.getZ(i) * k); const d = sm(0.7, -0.4, y); c.set([0.80 - 0.62 * d, 0.70 - 0.58 * d, 0.50 - 0.42 * d], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); }
    const m = this.pit = new THREE.InstancedMesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.3 }), PITTEN); m.name = 'huid_strip_pitjes'; m.frustumCulled = false; m.castShadow = true; m.count = 0; this.ctx.onHead.add(m); const r = this.ctx.rand; this.waar = [];
    while (this.waar.length < PITTEN) { const u = (r() + r() + r() - 1.5) / 1.5 * 0.42, v = (r() * 2 - 1) * 0.86, big = r() ** 3; this.waar.push({ j: (u + 0.5) * (NY - 1), i: (v * 0.5 + 0.5) * (NX - 1), r: 0.000065 + 0.00012 * big, l: 0.7 + 0.8 * r(), s: r() * 0.5 - 0.25, t: r() * 0.5 - 0.25 }); }
  }
  zetPitten(uit) {
    const m = this.pit; if (!(uit > 0)) { m.count = 0; return; } const { NX: W } = this._stof, P = this._stof.geo.attributes.position.array, G = this._stof.geo.attributes.normal.array, M = this._m ||= new THREE.Matrix4(), q = this._q ||= new THREE.Quaternion(), Y = V(0, 1, 0), p = V(), n = V(), s = V(), rijen = this.F * (NY - 1); let k = 0;
    for (const w of this.waar) { if (w.j > rijen - 1) continue; const j = Math.min(NY - 2, w.j | 0), i = Math.min(W - 2, w.i | 0), a = (j * W + i) * 3, b = a + 3, c = a + W * 3, e = w.i - i, f = w.j - j; for (const [o, A] of [[p, P], [n, G]]) o.set(A[a] + (A[b] - A[a]) * e + (A[c] - A[a]) * f, A[a + 1] + (A[b + 1] - A[a + 1]) * e + (A[c + 1] - A[a + 1]) * f, A[a + 2] + (A[b + 2] - A[a + 2]) * e + (A[c + 2] - A[a + 2]) * f); n.negate(); n.x += w.s; n.y += w.t; n.normalize(); q.setFromUnitVectors(Y, n); const h = sm(0, 3, rijen - 1 - w.j); s.set(w.r, w.r * 1.15 * w.l * h, w.r); m.setMatrixAt(k++, M.compose(p, q, s)); } m.count = k; m.instanceMatrix.needsUpdate = true;
  }

  enter() { this.stof; if (!this.klaar && !this.gelegd) this.op = 0; }
  leave() { super.leave(); this.ctx.client.wince?.(0); if (this.klaar || !this.gelegd) this.opruimen(); else if (!this.klaar) { this.begin(); this.opruimen(); } }
  hover(c) { super.hover(c); if (this.droog >= 1 && !this.klaar && !this.bezig) this.ctx.ui.label(this.F > 0.02 ? 'Verder trekken' : 'Houd vast', () => this.randpunt(), 0.3, 'strip'); }
  down(c) {
    if (!c.hit || this.klaar) return false; this.richt(c);
    if (this.droog >= 1) { this.bezig = true; this.ctx.feel.hold(this.greep()); return true; } if (this.droog > 0) { this.zeg('Nog even drogen', c); return false; }
    if (c.hit.rest.distanceTo(this.stof.midden) > 0.040) { this.zeg('Op haar neus', c); return false; } this.drukt = true; if (!this.gelegd) { this.gelegd = true; this.ctx.audio.play('huid_plaster', { intensity: 0.5 }); this.ctx.feel.tick('soft'); this.ctx.ui.refresh(); } this.vorig = c.hit.rest.clone(); return true;
  }
  move(c) {
    if (!this.drukt || !c.hit) return; this.richt(c); const p = c.hit.rest, l = Math.min(0.01, p.distanceTo(this.vorig)); this.vorig.copy(p); if (this.op < 0.8 || this.droog) return;
    // the part of the strip under the finger is pressed flat
    const B = this.stof.B, W = NX >> 1; let was = this.vlak; for (let k = 0; k < VAKKEN; k++) { const q = (Math.round(k / (VAKKEN - 1) * (NY - 1)) * NX + W) * 3, d = Math.hypot(p.x - B[q], p.z - B[q + 2], 0.5 * (p.y - B[q + 1])); if (d < 0.0085) { const v = this.glad[k]; this.glad[k] = Math.min(1, v + (1 - d / 0.0085) * (c.dt * 0.9 + l * 95)); if (v < 1 && this.glad[k] >= 1) this.ctx.feel.tick('soft'); } }
    if (was < 0.90 && this.vlak >= 0.90) { this.glad.fill(1); this.droog = 1e-4; this.drukt = false; this.ctx.feel.tick('click'); this.ctx.feel.shine(this.U.toWorld(this.stof.midden, V()), 0.02); this.ctx.audio.play('huid_plaster', { intensity: 0.4 }); this.ctx.ui.refresh(); }
  }
  up() { super.up(); this.bezig = false; }
  /** The edge where it begins. It stays there, so that the camera stays on her nose while the strip comes away. */
  randpunt() { const v = this.stof; return this.U.toWorld(V().fromArray(v.B, (3 * NX + (NX >> 1)) * 3), V()); }
  greep() {
    return { id: 'neusstrip', at: () => this.randpunt(), need: 0.95, resist: 0.8, flow: 1.7, size: 0.6, r: 0.009, sounds: { press: 'huid_press', give: 'huid_strip_off', flow: 'huid_peel' }, clean: 'Los!',
      onPress: (k, strain) => { this.span = strain; this.lip = k; }, onGive: () => { this.gaf = true; this.span = 0; this.schok = 1; }, onFlow: v => { this.doel = v; }, onClean: () => { this.doel = 1; }, onSlip: () => this.ctx.ui.label('Iets langer vasthouden', () => this.randpunt(), 1.4, 'strip'), onRelease: () => { this.bezig = false; } };
  }

  update(dt) {
    this.t += dt; const s = this._stof; if (!s) return; s.t = this.t; if (this.vrij !== undefined) return this.uitzwaai(dt); if (this.klaar) { s.mesh.visible = false; return; }
    if (this.droog > 0 && this.droog < 1) { this.droog = Math.min(1, this.droog + dt / DROOG); if (this.droog >= 1) { this.ctx.feel.tick('soft'); this.ctx.ui.refresh(); } } this.U1.uDroog.value = sm(0, 1, this.droog); this.op = to(this.op, this.gelegd ? 1 : 0, 0.12, dt);
    const D = this.S.dents;
    if (this.gaf || this.span > 0.001) {
      const wil = this.gaf ? 0.05 + 0.95 * this.doel : 0.045 * (this.lip || 0), hard = force() ?? 0.4; if (!this.gaf) this.F = wil; else { const trap = this.doel >= 1 ? 1 : 0.05 + 0.95 * Math.floor(this.doel * 4 + 0.35) / 4; if (trap > (this.trap || 0) + 0.01) { this.trap = trap; this.schok = 1; this.ctx.feel.tick('click'); } this.F = to(this.F, Math.max(this.trap || 0.05, this.F), 0.075 - 0.03 * hard, dt); }
      this.schok = to(this.schok || 0, 0, 0.12, dt); const rek = this.gaf ? clamp((wil - this.F) / 0.16) : this.span; this.rek = to(this.rek || 0, this.bezig ? rek : 0, 0.05, dt); this.vouw = to(this.vouw ?? 1.0, this.bezig ? 2.25 + 0.35 * this.schok - 0.30 * this.rek : 1.7, 0.08, dt);
      s.toon({ f: this.F, turn: this.vouw * sm(0, 0.10, this.F + 0.02), los: 0.0042 + 0.0030 * (1 - this.rek), rek: 0.02 * this.rek, knijp: 0.35 * sm(0.1, 0.4, this.F), wind: 0.3 * this.schok }, 1, this.glad, 0, this.zaad);
      const tr = this.bezig ? 0.0005 + 0.0017 * Math.max(this.rek, this.span) : 0, h = tr && this.F < 0.96 && this.U.nearest(s.front, 0.02); if (h) D[0].set({ point: h, radius: 0.0085, depth: -tr, axis: V(0, 1, 0), length: 0.007, move: V(-0.0008 * this.rek, 0, 0) }); else D[0].off();
      this.ctx.client.wince?.(this.bezig ? 0.15 + 0.45 * Math.max(this.span, this.rek) + 0.30 * this.schok : 0, 0); if (this.F > 0.985) this.eraf(); else if (this.F > 0.004 || this.bezig) this.hand();
    } else {
      const vinger = this.volg(dt), zweef = 0.012 + 0.0009 * Math.sin(this.t * 1.7); s.toon({ f: 0 }, this.op, this.glad, zweef, this.zaad);
      if (vinger && this.droog <= 0) { const M = this.U.headMatrix, p = this.gelegd ? V().copy(this.lig).addScaledVector(this.ligN, 0.0008 + 0.010 * this.hoog) : V().copy(s.midden).addScaledVector(s.middenN, 0.0135 + 0.0009 * Math.sin(this.t * 1.7)); this.H.vingers.dep(p.applyMatrix4(M), (this.gelegd ? V().copy(this.ligN) : V().copy(s.middenN)).transformDirection(M), this.rechts, this.drukt ? 0.75 * (1 - this.hoog) : 0); if (this.drukt) D[0].set({ point: this.U.nearest(this.mik.rest), radius: 0.0070, depth: 0.0009 * (1 - this.hoog), axis: V(1, 0, 0), length: 0, move: V() }); else D[0].off(); } else if (this.droog > 0) { this.H.vingers.weg(); D[0].off(); }
    }
    this.zetPitten(this.F);
  }
  hand() { const M = this.ctx.look.camera.matrixWorld; this.H.vingers.knijp(this.U.toWorld(this._stof.eind, V()), V().setFromMatrixColumn(M, 2), V().setFromMatrixColumn(M, 0)); }
  /** Off in one go: the pores are empty, and the hand holds the strip up to look at. */
  eraf() {
    this.klaar = true; this.F = 1; this.vrij = 0; this.bezig = false; this.ctx.client.wince?.(0); for (const d of this.S.dents) d.off(); this.ctx.audio.play('huid_peel_off', { intensity: 0.7 }); this.ctx.audio.play('client_sigh', { intensity: 0.4 }); const m = this._stof.midden; this.S.paint('red', m, 0.017, 0.30, { hardness: 0.05 }); this.S.paint('glow', m, 0.018, 0.30, { hardness: 0.05 }); this.S.paint('dirt', m, 0.022, 1, { mode: 'wipe' }); this.ctx.feel.shine(this.U.toWorld(m, V()), 0.03);
    for (const p of this.H.plekken) if (p.K.samen && !p.klaar && p.at.distanceTo(m) < 0.034) p.leegmaken(); this.ctx.ui.refresh();
  }
  uitzwaai(dt) {
    this.vrij += dt; const t = this.vrij, s = this._stof, U = this.U, M = this.ctx.look.camera.matrixWorld, as = i => U.dirToRest(V().setFromMatrixColumn(M, i), V()), op = sm(0, 0.7, t), weg = sm(2.6, 3.4, t), mee = V().addScaledVector(as(2), 0.020 * op + 0.03 * weg).addScaledVector(as(0), 0.004 * op + 0.16 * weg).addScaledVector(as(1), 0.006 * op + 0.03 * weg);
    s.toon({ f: 0.999, turn: this.vouw = to(this.vouw, 2.05, 0.3, dt), los: 0.012, rek: 0, knijp: 0.25, wind: 0.5 * Math.exp(-t * 2), mee }, 1, this.glad, 0, this.zaad); this.zetPitten(1); this.hand(); if (t > 3.4) { this.vrij = undefined; this.opruimen(); this.H.vingers.weg(); }
  }
  opruimen() { if (this._stof) { this._stof.weg(); this.pit.count = 0; } this.vrij = undefined; for (const d of this.S.dents) d.off(); }
  warm(aan) { const s = this.stof; if (aan) { s.toon({ f: 0.4, turn: 2, knijp: 0.3 }, 1, this.glad, 0, 0); this.F = 0.4; this.zetPitten(1); this.F = 0; } else { s.weg(); this.pit.count = 0; } }
  save() { return [[...this.glad], +this.gelegd, this.droog, this.F, +this.klaar, +this.gaf, this.doel]; }
  load([glad, gelegd, droog, F, klaar, gaf, doel]) { this.begin(); this.glad.set(glad); Object.assign(this, { gelegd: !!gelegd, op: gelegd ? 1 : 0, droog, F, klaar: !!klaar, gaf: !!gaf, doel, trap: F }); if (this._stof) { this._stof.weg(); this.pit.count = 0; } }
  dispose() { this._stof?.dispose(); if (this.pit) { this.pit.removeFromParent(); this.pit.geometry.dispose(); this.pit.material.dispose(); this.pit.dispose(); } }
}
