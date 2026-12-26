import * as THREE from 'three';
import { AANRAAK } from '../tel/telefoon.js';
import { makeRT, clamp } from './util.js';
import { Surface } from './surface.js';
import { SHAPE, HEAD_GLSL, ALBEDO, PORE, NORMAL, ROUGH, COAT, COAT_NORMAL, SPREAD, FINISH } from './layers.glsl.js';

/*
 * What lies on her skin and what stands up from it. Made the first time `look.client.skin` is asked for; until then the
 * skin costs exactly what it did.
 *
 *   const s = look.client.skin
 *   s.pick(raycaster.ray)                       -> hit { point, normal, uv, rest, zone, part, ... } or null
 *   s.paint('wet', hit, 0.012, 0.5, { hardness: 0.5, mode: 'add', from: lastHit })     radius in metres
 *   s.read('wet', hit)  s.cover('mask', 'cheek_L')  s.fade('red', 6)  s.clear('foam')  s.snapshot()  s.restore(data)
 *   const b = s.bumps.add({ point: hit, radius: 0.003, height: 0.0011, head: 0.0009, ... });  b.height = 0; s.bumps.remove(b)
 *   s.dents[0].set({ point: hit, radius: 0.008, depth: 0.002 }); s.dents[0].off()
 */
export const LAYERS = { wet: [0, 0], oil: [0, 1], red: [0, 2], press: [0, 3], foam: [1, 0], mask: [1, 1], dry: [1, 2], powder: [1, 3], dirt: [2, 0], cream: [2, 1], steam: [2, 2], glow: [2, 3], tint: [3, 3] };
const TEX = 4, SIZE = 2048, BUMPS = 48, ROWS = 9, DENTS = 6, NAMES = ['tLayAB', 'tLayCD'];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), far = () => new THREE.Sphere(V(), 1e3);

const BRUSH_V = `in vec3 position; in vec3 aRest; in vec2 uv; out vec3 vR; uniform vec4 uReg; void main(){ vR = aRest; gl_Position = vec4( ( uv * uReg.xy + uReg.zw ) * 2.0 - 1.0, 0.0, 1.0 ); }`;
const BRUSH_F = `precision highp float; in vec3 vR; out vec4 o; uniform vec3 uA, uB, uAcross; uniform float uR, uHard, uAmount, uKind, uSeed; uniform vec4 uChan; uniform vec3 uColour; uniform float uTinted, uLay, uDry, uLangs; uniform vec4 uVrij[ 9 ]; uniform vec3 uVrijR[ 9 ]; uniform int uVrijN;
float h1( vec2 p ){ return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float vn( vec2 p ){ vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h1( i ), h1( i + vec2( 1, 0 ) ), f.x ), mix( h1( i + vec2( 0, 1 ) ), h1( i + 1.0 ), f.x ), f.y ); }
// where nothing may come: eyes, brows, lips; and outside the face
float vrij( vec3 p ){ float a = 1.0; for ( int i = 0; i < 9; i ++ ) { if ( i >= uVrijN ) break; float l = length( ( p - uVrij[ i ].xyz ) / uVrijR[ i ] ) + ( uVrij[ i ].w > 0.0 ? 0.07 * ( vn( p.xy * 260.0 + float( i ) * 7.0 ) - 0.5 ) : 0.022 * ( vn( p.xy * 85.0 ) - 0.5 ) ); a *= uVrij[ i ].w > 0.0 ? smoothstep( 1.0, 1.06, l ) : 1.0 - smoothstep( 0.97, 1.02, l ); } return a; }
void main(){
	vec3 ab = uB - uA; float l2 = dot( ab, ab ), t = l2 > 1e-10 ? clamp( dot( vR - uA, ab ) / l2, 0.0, 1.0 ) : 0.0; vec3 q = vR - uA - ab * t; float d = length( q ) / uR; if ( d >= 1.0 ) discard;
	float a = 1.0 - smoothstep( uHard * 0.98, 1.0, d );
	if ( uKind > 0.5 ) { // brush hairs: streaks along the stroke; cloth and sponge: a grain
		float x = dot( vR - uA, uAcross ) / uR, s = vn( vec2( x * 9.0 + uSeed, uSeed ) ) * 0.6 + vn( vec2( x * 26.0 + uSeed * 3.0, uSeed ) ) * 0.4, g = vn( vR.xy * 900.0 + uSeed ) * 0.6 + vn( vR.xz * 2300.0 + uSeed ) * 0.4;
		a *= uKind < 1.5 ? mix( 0.25, 1.25, smoothstep( 0.2, 0.8, s ) ) : mix( 0.35, 1.15, smoothstep( 0.25, 0.75, g ) );
	}
	if ( uLay > 0.5 ) { // thick paint: every stroke lies on the one before it, with streaks along it and a thicker rim
		vec3 al = l2 > 1e-10 ? ab / sqrt( l2 ) : vec3( 0.0 ); float x = dot( vR - uA, uAcross ) / uR, y = uLangs + dot( vR - uA, al ), s = vn( vec2( x * 3.6 + uSeed, y * 16.0 + uSeed ) ) * 0.52 + vn( vec2( x * 9.0 + uSeed * 3.0, y * 26.0 ) ) * 0.32 + vn( vec2( x * 21.0 + uSeed * 5.0, y * 45.0 ) ) * 0.16, e = ( abs( x ) - 0.86 ) / 0.13, w = clamp( uAmount * ( 0.72 + 0.40 * s ) + uAmount * 0.13 * exp( - e * e ), 0.0, 1.0 );
		float c = ( 1.0 - smoothstep( 0.86, 1.0, d + 0.20 * ( 0.5 - s ) ) ) * smoothstep( uDry - 0.12, uDry + 0.12, s ) * vrij( vR ) * ( uLay > 1.5 ? smoothstep( - 0.0022, 0.0018, dot( vR - uA, al ) ) : 1.0 ); o = vec4( uChan.rgb * w * c, c ); return;
	}
	if ( uVrijN > 0 ) a *= vrij( vR );
	a = clamp( a * uAmount, 0.0, 1.0 ); o = uTinted > 0.5 ? vec4( uColour * a, a ) : vec4( uChan.rgb * a, a );
}`;
const FLAT_V = 'in vec3 position; out vec2 v; void main(){ v = position.xy * 0.5 + 0.5; gl_Position = vec4( position, 1.0 ); }';
const flat = (fragmentShader, uniforms, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FLAT_V, fragmentShader: 'precision highp float; in vec2 v; out vec4 o; ' + fragmentShader, uniforms, depthTest: false, depthWrite: false, ...o });

export class SkinLayers {
  constructor({ renderer, skin, deform, mesh, eyes, headMatrix }) {
    this.renderer = renderer; this.skin = skin; this.mesh = mesh; this.deform = deform; this.headMatrix = headMatrix; this.surface = new Surface({ mesh, deform, eyes, headMatrix });
    this.zones = 'forehead nose cheek_L cheek_R chin under_eye_L under_eye_R lip brow_L brow_R lid_L lid_R'.split(' ');
    const none = this.none = new THREE.DataArrayTexture(new Uint8Array(8), 1, 1, 2); none.needsUpdate = true; this.pairs = []; this.tex = Array(TEX).fill(null); this.queue = []; this.fades = new Map(); this.time = 0;
    this.bumpData = new Float32Array(BUMPS * ROWS * 4); this.bumpTex = new THREE.DataTexture(this.bumpData, ROWS, BUMPS, THREE.RGBAFormat, THREE.FloatType); this.bumpTex.needsUpdate = true;
    const v4 = () => Array.from({ length: DENTS }, () => new THREE.Vector4());
    this.U = {
      tLayAB: { value: none }, tLayCD: { value: none }, uLayPix: { value: new THREE.Vector2(1 / SIZE, 1 / SIZE) }, uLayTime: { value: 0 }, uDown: { value: V(0, -1, 0) },
      tBump: { value: this.bumpTex }, uDentA: { value: v4() }, uDentB: { value: v4() }, uDentC: { value: v4() }, uDents: { value: 0 }, uKapA: { value: v4() }, uKapB: { value: v4() }, uKaps: { value: 0 }, uRestToMesh: { value: new THREE.Matrix3() }, uUnit: { value: 1 },
      // the mask: colour while wet and when dry, thickness in metres, how much it glitters
      uMaskWet: { value: new THREE.Color(0.012, 0.012, 0.014) }, uMaskDry: { value: new THREE.Color(0.030, 0.029, 0.031) }, uMaskKind: { value: new THREE.Vector4(0.0008, 0, 0, 0) }, uLoupe: { value: 1 }, uLays: { value: 0 }, uPeel: { value: new THREE.Vector4(0, 0, 0, -1e3) }
    };
    this.fingers = []; this.dents = Array.from({ length: DENTS }, () => new Dent(this)); this.bumps = new Bumps(this, BUMPS);
    this.sample(5200); this.brushSetup(); skin.useLayers(this); this.owed = true; queueMicrotask(() => { if (this.owed) this.fine(); });   // whoever asks for her skin mostly puts her spots on it at once, and that makes the fine mesh too
  }

  // ---- shader pieces, put in by skin.js at the marked places
  patch(shader, { uvPass, fine }) {
    Object.assign(shader.uniforms, this.U); const rep = (k, at, by) => { if (!shader[k].includes(at)) console.warn('layers: no place for ' + at); shader[k] = shader[k].replace(at, () => by); }, tag = fine ? '#define LOOK_FINE\n' : '';
    rep('vertexShader', '//@SHAPE', SHAPE); rep('vertexShader', 'void main() {', `${tag}${uvPass ? '' : '#define LOOK_THICK\n'}${fine ? 'attribute vec4 aSet; varying vec4 vSet;\n' : ''}${HEAD_GLSL}\nvoid main() {${fine ? ' vSet = aSet;' : ''}`);
    rep('fragmentShader', '//@HEAD', `${tag}${fine ? 'varying vec4 vSet;\n' : ''}${HEAD_GLSL}`); rep('fragmentShader', '//@ALBEDO', ALBEDO); rep('fragmentShader', '//@NORMAL', NORMAL);
    if (!uvPass) for (const [k, v] of [['//@PORE', PORE], ['//@ROUGH', ROUGH], ['//@COAT', COAT], ['//@SPREAD', SPREAD], ['//@FINISH', FINISH], ['#include <clearcoat_normal_fragment_maps>', COAT_NORMAL]]) rep('fragmentShader', k, v);
  }
  /** For her shadow: the same shape, without colours. */
  patchDepth(shader) {
    this.deform.patchFine(shader); Object.assign(shader.uniforms, this.U);
    shader.vertexShader = shader.vertexShader.replace('void main() {', () => `#define LOOK_FINE\nattribute vec4 aSet; varying vec4 vSet;\n${HEAD_GLSL}\nvoid main() { vSet = aSet;`).replace('#include <project_vertex>', () => SHAPE.replaceAll('objectNormal', 'shapeN') + '\n#include <project_vertex>');
  }

  // ---- a finer mesh for her face, finest where something stands up. Its points hang on the triangles of the file.
  /** Edge of a triangle in metres: at rest, on a spot, and how fast it grows with the distance to one. On a phone the triangles of a Mac are smaller than a point of the picture, which costs four times the light and shows nothing. */
  fijn = AANRAAK ? [0.0028, 0.00024, 0.22] : [0.0019, 0.00016, 0.12];
  fine() {
    this.owed = false; const S = this.surface, { pos, nor, uv, index, gap, mid, count: n } = S, face = new Uint8Array(n), B = this.bumps.list.map(b => ({ x: b.at.x, y: b.at.y, z: b.at.z, r: b.reach, k: b.i, s: Math.max(b.head, b.radius * 0.35, 0.0006) }));
    const inside = v => { const x = (pos[v * 3] - mid.x) / gap, y = (pos[v * 3 + 1] - mid.y) / gap, z = (pos[v * 3 + 2] - mid.z) / gap; return Math.abs(x) < 1.55 && y > -2.35 && y < 2.0 && z > -0.85 - 0.5 * Math.max(0, y - 1); };
    for (let t = 0; t < n; t++) face[t] = inside(index[t * 3]) && inside(index[t * 3 + 1]) && inside(index[t * 3 + 2]) ? 1 : 0;
    const edges = new Map(), key = (a, b) => a < b ? a * 65536 + b : b * 65536 + a; for (let t = 0; t < n; t++) if (face[t]) for (let k = 0; k < 3; k++) { const e = key(index[t * 3 + k], index[t * 3 + (k + 1) % 3]); edges.set(e, (edges.get(e) || 0) + 1); }
    const [ruim, dicht, uit] = this.fijn, size = (x, y, z) => { let s = ruim; for (const b of B) { const p = x - b.x, q = y - b.y, r = z - b.z, d = Math.sqrt(p * p + q * q + r * r); s = Math.min(s, dicht + uit * Math.max(0, d - b.s * 1.3)); } return s; };
    const P = [], N = [], T = [], TRI = [], BAR = [], SET = [], I = [];
    for (let t = 0; t < n; t++) if (face[t]) {
      const v = [index[t * 3], index[t * 3 + 1], index[t * 3 + 2]], lock = [0, 1, 2].map(k => edges.get(key(v[k], v[(k + 1) % 3])) === 1);
      // which spots reach this triangle: the four that matter most
      const c = [0, 1, 2].map(k => (pos[v[0] * 3 + k] + pos[v[1] * 3 + k] + pos[v[2] * 3 + k]) / 3), rad = Math.max(...v.map(i => Math.hypot(pos[i * 3] - c[0], pos[i * 3 + 1] - c[1], pos[i * 3 + 2] - c[2])));
      const set = B.map(b => [Math.hypot(c[0] - b.x, c[1] - b.y, c[2] - b.z) - rad - b.r, b.k]).filter(q => q[0] < 0).sort((a, b) => a[0] - b[0]).slice(0, 4).map(q => q[1]); while (set.length < 4) set.push(255);
      // the three corners in one fixed order, so that neighbours work out the same point along the edge they share
      const ord = [0, 1, 2].sort((a, b) => v[a] - v[b]), s = ord.map(k => v[k]), made = new Map();
      const at = b => {
        const k = b[0] * 536870912 + b[1] * 512; let i = made.get(k);   /* nine times halved at most: both are whole numbers here */ if (i !== undefined) return i; i = P.length / 3; made.set(k, i); const w = ord.map(o => b[o]), m = (a, st, q) => a[s[0] * st + q] * w[0] + a[s[1] * st + q] * w[1] + a[s[2] * st + q] * w[2];
        P.push(m(pos, 3, 0), m(pos, 3, 1), m(pos, 3, 2)); N.push(m(nor, 3, 0), m(nor, 3, 1), m(nor, 3, 2)); T.push(m(uv, 2, 0), m(uv, 2, 1)); TRI.push(...s); BAR.push(...w); SET.push(...set); return i;
      };
      const mean = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], xyz = b => [0, 1, 2].map(k => pos[v[0] * 3 + k] * b[0] + pos[v[1] * 3 + k] * b[1] + pos[v[2] * 3 + k] * b[2]);
      const cut = (a, b, locked) => { if (locked) return false; const p = xyz(a), q = xyz(b), x = p[0] - q[0], y = p[1] - q[1], z = p[2] - q[2]; return Math.sqrt(x * x + y * y + z * z) > size((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2); };
      const go = (a, b, c, la, lb, lc, deep) => {
        const x = deep < 9 && cut(a, b, la), y = deep < 9 && cut(b, c, lb), z = deep < 9 && cut(c, a, lc), k = x + y + z; if (!k) { I.push(at(a), at(b), at(c)); return; }
        const ab = x && mean(a, b), bc = y && mean(b, c), ca = z && mean(c, a), d = deep + 1;
        if (k === 3) { go(a, ab, ca, 0, 0, 0, d); go(ab, b, bc, 0, 0, 0, d); go(ca, bc, c, 0, 0, 0, d); go(ab, bc, ca, 0, 0, 0, d); }
        else if (k === 1) { if (x) { go(a, ab, c, 0, 0, lc, d); go(ab, b, c, 0, lb, 0, d); } else if (y) { go(b, bc, a, 0, 0, la, d); go(bc, c, a, 0, lc, 0, d); } else { go(c, ca, b, 0, 0, lb, d); go(ca, a, b, 0, la, 0, d); } }
        else if (!x) { go(c, ca, bc, 0, 0, 0, d); go(a, b, bc, la, 0, 0, d); go(a, bc, ca, 0, 0, 0, d); } else if (!y) { go(a, ab, ca, 0, 0, 0, d); go(b, c, ca, lb, 0, 0, d); go(b, ca, ab, 0, 0, 0, d); } else { go(b, bc, ab, 0, 0, 0, d); go(c, a, ab, lc, 0, 0, d); go(c, ab, bc, 0, 0, 0, d); }
      };
      go([1, 0, 0], [0, 1, 0], [0, 0, 1], lock[0], lock[1], lock[2], 0);
    }
    const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['uv', T, 2], ['aTri', TRI, 3], ['aBar', BAR, 3], ['aSet', SET, 4]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), s));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1)); g.boundingSphere = far();
    // the mesh of the file keeps all its points and triangles: those that are now drawn finer go to the end of the list and are not drawn
    if (!this.sorted) { this.sorted = true; const own = this.mesh.geometry, A = own.index.array; let k = 0; for (const f of [0, 1]) for (let t = 0; t < n; t++) if (face[t] === f) { A[k++] = index[t * 3]; A[k++] = index[t * 3 + 1]; A[k++] = index[t * 3 + 2]; if (!f) this.plain = k; } own.index.needsUpdate = true; own.setDrawRange(0, this.plain); }
    this.skin.useFine(this, g); this.fineCount = I.length / 3;
  }

  // ---- paint
  brushSetup() {
    const S = this.surface, n = S.pos.length / 3, g = this.brushGeo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aRest', new THREE.BufferAttribute(S.pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(S.uv, 2));
    this.brushIdx = new THREE.BufferAttribute(new Uint32Array(120000), 1); this.brushIdx.setUsage(THREE.DynamicDrawUsage); g.setIndex(this.brushIdx); g.boundingSphere = far();
    this.brush = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: BRUSH_V, fragmentShader: BRUSH_F, depthTest: false, depthWrite: false, side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, uniforms: { uReg: { value: this.skin.reg }, uA: { value: V() }, uB: { value: V() }, uAcross: { value: V(1, 0, 0) }, uR: { value: 0.01 }, uHard: { value: 0.5 }, uAmount: { value: 1 }, uKind: { value: 0 }, uSeed: { value: 0 }, uChan: { value: new THREE.Vector4() }, uColour: { value: new THREE.Color() }, uTinted: { value: 0 }, uLay: { value: 0 }, uDry: { value: 0 }, uLangs: { value: 0 }, uVrij: { value: Array.from({ length: 9 }, () => new THREE.Vector4()) }, uVrijR: { value: Array.from({ length: 9 }, () => V(1, 1, 1)) }, uVrijN: { value: 0 } } });
    const scene = (geo, mat) => { const m = new THREE.Mesh(geo, mat), s = new THREE.Scene(); m.frustumCulled = false; s.add(m); s.matrixWorldAutoUpdate = false; s.mesh = m; return s; }; this.scene = scene;
    this.brushScene = scene(g, this.brush); this.cam = new THREE.Camera(); const tri = this.tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); tri.boundingSphere = far();
    this.flat = flat('uniform vec4 uC; void main(){ o = uC; }', { uC: { value: new THREE.Vector4() } }, { transparent: true, blending: THREE.CustomBlending }); this.flatScene = scene(tri, this.flat);
  }
  target(i) {
    // two by two in one array texture: the skin has few texture places left
    if (this.tex[i]) return this.tex[i]; const j = i >> 1; if (this.pairs[j]) return this.tex[i] = this.pairs[j]; const s = this.skin, w = s.w >= s.h ? SIZE : Math.round(SIZE * s.w / s.h), h = s.w >= s.h ? Math.round(SIZE * s.h / s.w) : SIZE, t = this.tex[i] = this.pairs[j] = new THREE.WebGLArrayRenderTarget(w, h, 2, { type: j ? THREE.UnsignedByteType : THREE.HalfFloatType, format: THREE.RGBAFormat, colorSpace: THREE.NoColorSpace, depthBuffer: false, generateMipmaps: true, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 });
    const r = this.renderer, keep = r.getRenderTarget(), c = r.getClearColor(new THREE.Color()), a = r.getClearAlpha(); r.setClearColor(0, 0); for (const k of [0, 1]) { r.setRenderTarget(t, k); r.clear(); } r.setClearColor(c, a); r.setRenderTarget(keep); this.U[NAMES[j]].value = t.texture; this.U.uLayPix.value.set(1 / w, 1 / h); return t;
  }
  /** Points spread evenly over face and neck: what the processor knows of the layers. */
  sample(n) {
    const S = this.surface, { pos, index, uv } = S, area = [], list = []; let sum = 0, seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, p = i => V(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), a = V(), b = V();
    for (const t of S.order) { const A = p(index[t * 3]), B = p(index[t * 3 + 1]), C = p(index[t * 3 + 2]); if (A.z < S.mid.z - 0.10 || A.y < S.mid.y - 0.16) continue; sum += a.subVectors(B, A).cross(b.subVectors(C, A)).length() / 2; area.push(sum); list.push(t); }
    const P = this.sp = new Float32Array(n * 3), U = this.su = new Float32Array(n * 2); this.sz = Array(n); this.data = {}; for (const k in LAYERS) this.data[k] = new Float32Array(n); this.samples = n;
    for (let i = 0, j = 0; i < n; i++) {
      const s = (i + rnd()) / n * sum; while (j < area.length - 1 && area[j] < s) j++; while (j > 0 && area[j - 1] > s) j--; const t = list[j]; let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = [1 - u - v, u, v];
      for (let k = 0; k < 3; k++) { const q = index[t * 3 + k]; for (let c = 0; c < 3; c++) P[i * 3 + c] += pos[q * 3 + c] * w[k]; for (let c = 0; c < 2; c++) U[i * 2 + c] += uv[q * 2 + c] * w[k]; } this.sz[i] = S.zoneOf(a.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]));
    }
  }
  rest(h) { return h?.rest || (h?.isVector3 ? h : h?.point ? this.surface.toRest(h.point) : null); }
  /**
   * One touch of the brush, or a stroke when `from` is given. mode: 'add' (fills up towards 1), 'max', 'sub' or 'wipe' (takes
   * away a part), 'lay' (thick paint, each stroke on top of the last; dry 0..1: the brush runs out; dir: along the stroke, along: metres done before it; more: the
   * stroke goes on). guard: a list of { c, r, out } it stays out of. hardness 0..1: how sharp the edge is. grain: 'hairs' leaves streaks along the stroke, 'cloth' a soft grain.
   */
  paint(layer, hit, radius, amount = 1, { hardness = 0.5, mode = 'add', from = null, grain = null, colour = null, seed = 0, dry = 0, dir = null, along = 0, more = false, guard = null } = {}) {
    const p = this.rest(hit), L = LAYERS[layer]; if (!p || !L) return; const q = this.rest(from) || p, wipe = mode === 'wipe' || mode === 'sub' || amount < 0, a = Math.abs(amount);
    this.queue.push({ L, a: q.clone(), b: p.clone(), radius, amount: a, hardness, mode: wipe ? 'wipe' : mode, grain, colour, seed, dry, dir: dir?.clone(), along, more, guard }); if (this.queue.length > 400) this.flush();
    const D = this.data[layer], P = this.sp, ax = p.x - q.x, ay = p.y - q.y, az = p.z - q.z, l2 = ax * ax + ay * ay + az * az, r2 = radius * radius, h = hardness * 0.98;
    for (let i = 0, k = 0; i < this.samples; i++, k += 3) {
      let x = P[k] - q.x, y = P[k + 1] - q.y, z = P[k + 2] - q.z; if (l2 > 1e-10) { const t = clamp((x * ax + y * ay + z * az) / l2); x -= ax * t; y -= ay * t; z -= az * t; } const d = x * x + y * y + z * z; if (d >= r2) continue;
      const u = clamp((Math.sqrt(d) / radius - h) / (1 - h)), w0 = clamp((1 - u * u * (3 - 2 * u)) * a), w = guard ? w0 * free(guard, P[k], P[k + 1], P[k + 2]) : w0; if (mode === 'lay') { const c = w / Math.max(a, 1e-3) * (1 - dry); D[i] += (a * 0.85 - D[i]) * c; continue; } D[i] = wipe ? D[i] * (1 - w) : mode === 'max' ? Math.max(D[i], w) : D[i] + w * (1 - D[i]);
    }
  }
  flush() {
    if (!this.queue.length) return; const r = this.renderer, keep = r.getRenderTarget(), auto = r.autoClear, U = this.brush.uniforms, S = this.surface, idx = this.brushIdx.array; r.autoClear = false;
    for (const [i, s] of this.queue.entries()) {
      const rt = this.target(s.L[0]), n = this.touching(s.a, s.b, s.radius, idx), c = s.L[1]; if (!n) continue; this.brushGeo.setDrawRange(0, n); this.brushIdx.clearUpdateRanges(); this.brushIdx.addUpdateRange(0, n); this.brushIdx.needsUpdate = true;
      U.uA.value.copy(s.a); U.uB.value.copy(s.b); U.uR.value = s.radius; U.uHard.value = s.hardness; U.uAmount.value = s.amount; U.uKind.value = s.grain === 'hairs' ? 1 : s.grain === 'cloth' ? 2 : 0; U.uSeed.value = s.seed; U.uChan.value.set(+(c === 0), +(c === 1), +(c === 2), +(c === 3)); U.uTinted.value = s.colour ? 1 : 0; if (s.colour) U.uColour.value.set(s.colour);
      U.uLay.value = s.mode === 'lay' ? s.more ? 2 : 1 : 0; U.uDry.value = s.dry || 0; U.uLangs.value = s.along || 0; const G = s.guard || []; U.uVrijN.value = Math.min(9, G.length); for (let k = 0; k < G.length && k < 9; k++) { U.uVrij.value[k].set(G[k].c.x, G[k].c.y, G[k].c.z, G[k].out ? -1 : 1); U.uVrijR.value[k].copy(G[k].r); }
      const d = U.uAcross.value; if (s.dir) d.copy(s.dir); else d.subVectors(s.b, s.a); if (d.lengthSq() > 1e-12) { const t = idx[0] * 3; d.normalize().cross(V(S.nor[t], S.nor[t + 1], S.nor[t + 2])).normalize(); } else d.set(1, 0, 0);
      this.blend(this.brush, this.brushScene.mesh, s.mode, s.colour ? null : c); rt.texture.generateMipmaps = !this.queue.some((q, k) => k > i && q.L[0] >> 1 === s.L[0] >> 1); r.setRenderTarget(rt, s.L[0] & 1); r.render(this.brushScene, this.cam); rt.texture.generateMipmaps = true;
    }
    this.queue.length = 0; r.setRenderTarget(keep); r.autoClear = auto;
  }
  /** One channel at a time: the others are masked off, so no second texture is needed. */
  blend(m, mesh, mode, c) {
    m.blendEquation = m.blendEquationAlpha = mode === 'max' ? THREE.MaxEquation : THREE.AddEquation; m.blendSrc = m.blendSrcAlpha = mode === 'wipe' ? THREE.ZeroFactor : THREE.OneFactor; m.blendDst = m.blendDstAlpha = mode === 'max' ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor;
    // three.js only knows "all channels or none" and remembers that; set to "all" first, so that it leaves the mask below alone
    const gl = this.renderer.getContext(), all = c === null; mesh.onBeforeRender = () => { this.renderer.state.buffers.color.setMask(true); gl.colorMask(all || c === 0, all || c === 1, all || c === 2, all || c === 3); }; mesh.onAfterRender = () => gl.colorMask(true, true, true, true);
  }
  touching(a, b, r, out) {
    const { box, link, order, index } = this.surface, st = [0]; let n = 0; const lo = [Math.min(a.x, b.x) - r, Math.min(a.y, b.y) - r, Math.min(a.z, b.z) - r], hi = [Math.max(a.x, b.x) + r, Math.max(a.y, b.y) + r, Math.max(a.z, b.z) + r];
    while (st.length) {
      const id = st.pop(), k = id * 6; if (box[k] > hi[0] || box[k + 3] < lo[0] || box[k + 1] > hi[1] || box[k + 4] < lo[1] || box[k + 2] > hi[2] || box[k + 5] < lo[2]) continue; const l = link[id * 2]; if (l >= 0) { st.push(l, link[id * 2 + 1]); continue; }
      for (let i = -l - 1, e = i + link[id * 2 + 1]; i < e && n < out.length - 3; i++) { const t = order[i] * 3; out[n++] = index[t]; out[n++] = index[t + 1]; out[n++] = index[t + 2]; }
    }
    return n;
  }
  /** Value of a layer near a point: takes a hit, a rest position or a uv. */
  read(layer, at) {
    const D = this.data[layer]; if (!D || !at) return 0; const uv = at.isVector2 ? at : null, p = uv ? null : this.rest(at), P = this.sp, U = this.su; let s = 0, w = 0;
    for (let i = 0; i < this.samples; i++) { const d = uv ? ((U[i * 2] - uv.x) ** 2 + (U[i * 2 + 1] - uv.y) ** 2) * 0.09 : (P[i * 3] - p.x) ** 2 + (P[i * 3 + 1] - p.y) ** 2 + (P[i * 3 + 2] - p.z) ** 2, k = 1 / (d + 1e-7); s += D[i] * k * k * k; w += k * k * k; } return s / w;
  }
  /** Mean over a zone (or a list of zones, or the whole face): 0..1. With `least`: share of the zone that has at least that much. */
  cover(layer, zone = null, least = 0) { const D = this.data[layer], Z = zone && [].concat(zone); let s = 0, n = 0; if (!D) return 0; for (let i = 0; i < this.samples; i++) { const z = this.sz[i]; if (Z ? !Z.includes(z) : !z) continue; n++; s += least ? +(D[i] >= least) : D[i]; } return n ? s / n : 0; }
  fill(layer, value = 1) { this.flush(); this.wash(LAYERS[layer], 'add', value); const D = this.data[layer]; for (let i = 0; i < D.length; i++) D[i] += value * (1 - D[i]); }
  wash([t, c], mode, a) { if (!this.tex[t] && mode === 'wipe') return; const r = this.renderer, keep = r.getRenderTarget(), auto = r.autoClear, rt = this.target(t); r.autoClear = false; this.flat.uniforms.uC.value.set(c === 0 ? a : 0, c === 1 ? a : 0, c === 2 ? a : 0, a); this.blend(this.flat, this.flatScene.mesh, mode, t === 3 ? null : c); r.setRenderTarget(rt, t & 1); r.render(this.flatScene, this.cam); r.setRenderTarget(keep); r.autoClear = auto; }
  clear(layer) { const L = LAYERS[layer]; if (!L) return; this.fades.delete(layer); this.queue = this.queue.filter(q => q.L !== L); this.wash(L, 'wipe', 1); this.data[layer].fill(0); }
  /** Lets a layer go by itself: about gone after `seconds`. 0 or false stops it. */
  fade(layer, seconds) { if (seconds > 0) { if (this.fades.has(layer)) this.fades.get(layer).s = seconds; else this.fades.set(layer, { s: seconds, t: 0 }); } else this.fades.delete(layer); }

  /** Once per frame, after her shape is known and before anything is drawn. */
  update(dt) {
    this.time += dt; const U = this.U; U.uLayTime.value = this.time % 1000;
    for (const [k, f] of [...this.fades]) { f.t += dt; if (f.t < 0.05) continue; const a = 1 - Math.exp(-f.t * 3.2 / f.s), D = this.data[k]; f.t = 0; this.flush(); this.wash(LAYERS[k], 'wipe', a); let m = 0; for (let i = 0; i < D.length; i++) { D[i] *= 1 - a; if (D[i] > m) m = D[i]; } if (m < 0.004) this.clear(k); }
    this.flush(); this.bumps.write(); U.uLays.value = +(!!this.tex[1] && (this.thick || this.any('foam') || this.any('mask'))); let n = 0;
    for (const d of this.dents) if (Math.abs(d.depth) > 1e-7 || d.move.lengthSq() > 1e-12) { U.uDentA.value[n].set(d.at.x, d.at.y, d.at.z, d.radius); U.uDentB.value[n].set(d.axis.x, d.axis.y, d.axis.z, d.length); U.uDentC.value[n].set(d.move.x, d.move.y, d.move.z, d.depth); n++; } U.uDents.value = n;
    // fingers that touch or nearly touch her: { a, b, r } in head rest space
    let m = 0; for (const s of this.fingers) { if (m > 5) break; U.uKapA.value[m].set(s.a.x, s.a.y, s.a.z, s.r); U.uKapB.value[m].set(s.b.x, s.b.y, s.b.z, 0); m++; } U.uKaps.value = m;
    // how a direction in the pose of the file lies in the space of the mesh now
    const R = this._r ??= new THREE.Matrix4(), Q = this._q ??= new THREE.Matrix4(), s = this.mesh.matrixWorld.getMaxScaleOnAxis(); U.uUnit.value = 1 / s; U.uRestToMesh.value.setFromMatrix4(Q.copy(this.mesh.matrixWorld).invert().multiply(R.extractRotation(this.headMatrix)));
    this.surface.dirToRest(this._d ??= V(0, -1, 0), U.uDown.value);
  }

  /** How far the fingers push the skin aside at a place, as in the shader. */
  drag(p, out = V()) { out.set(0, 0, 0); const q = this._dq ??= V(); for (const d of this.dents) { if (d.move.lengthSq() < 1e-12) continue; q.subVectors(p, d.at); q.addScaledVector(d.axis, -clamp(q.dot(d.axis), -d.length, d.length)); out.addScaledVector(d.move, Math.exp(-q.lengthSq() / (d.radius * d.radius * 1.56))); } return out; }

  /** How far the skin stands out at a place, by dents and spots together: the same sum as in the shader, without its small unevenness. */
  lift(p) {
    let h = 0; const q = this._l ??= V();
    for (const d of this.dents) { if (Math.abs(d.depth) < 1e-7) continue; q.subVectors(p, d.at); const l = d.move.length(); if (l > 1e-5) { const s = q.dot(d.move) / l, e = (s - d.radius * 0.98) / (d.radius * 0.36); h += l * 0.85 * Math.exp(-e * e - (q.lengthSq() - s * s) / (d.radius * d.radius * 0.95)); } const t = clamp(q.dot(d.axis), -d.length, d.length); q.addScaledVector(d.axis, -t); const r = q.length(), R = d.radius, D = d.depth; if (D < 0) { h -= D * Math.exp(-r * r / (R * R)); continue; } const x = r / Math.sqrt(D * R), S = (a, b) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); }; if (x > 5) continue; h += -(x < 1 ? D - r * r / (2 * R) : D * 0.3183 * ((2 - x * x) * Math.asin(1 / x) + Math.sqrt(x * x - 1))) * (1 - S(1.8, 4.8)) + D * 0.08 * S(1.2, 2.2) * (1 - S(2.2, 4.6)); }
    for (const b of this.bumps.list) { q.subVectors(p, b.at); q.addScaledVector(b.normal, -q.dot(b.normal)); const r2 = q.lengthSq(), R = b.radius; if (r2 > R * R * 9) continue; const m = Math.max(0, 1 - r2 / (R * R)); h += b.height * m * m; if (b.dome > 0 && b.head > 0) { const k = clamp(1 - r2 / (b.head * b.head * 1.12)); h += b.dome * b.head * 0.54 * k * k * (2.2 - 1.2 * k); } if (b.squeeze > 0) { const w = Math.max(R * 0.9, 0.0022), al = q.dot(b.axis); h += b.squeeze * w * 0.56 * Math.exp(-al * al / (w * w * 1.5) - (r2 - al * al) / (w * w * 2.6)); } }
    return h;
  }

  /** Is there anything of this layer on her? */
  any(layer) { const D = this.data[layer]; for (let i = 0; i < D.length; i += 3) if (D[i] > 0.01) return true; return false; }

  pick(ray, far) { return this.surface.pick(ray, far); }
  zone(name) { return this.surface.zone(name); }

  // ---- keeping
  /** Everything that is painted, small enough to save: the layers in use at 384 x 384, zeros packed. Spots are the treatment's own. */
  snapshot(size = 384) {
    this.flush(); const r = this.renderer, keep = r.getRenderTarget(), out = { size, layers: {} }; if (!this.tex.some(Boolean)) return out;
    const U = { t: { value: null }, k: { value: 0 } }, m = flat('uniform highp sampler2DArray t; uniform float k; void main(){ o = clamp( textureLod( t, vec3( v, k ), 2.0 ), 0.0, 1.0 ); }', U, { blending: THREE.NoBlending }), sc = this.scene(this.tri, m), rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false }), px = new Uint8Array(size * size * 4);
    this.tex.forEach((t, i) => { if (!t) return; U.t.value = t.texture; U.k.value = i & 1; r.setRenderTarget(rt); r.render(sc, this.cam); r.readRenderTargetPixels(rt, 0, 0, size, size, px); for (const k in LAYERS) if (LAYERS[k][0] === i) { const a = pack(px, i === 3 ? [0, 1, 2, 3] : [LAYERS[k][1]]); if (a) out.layers[k] = a; } });
    r.setRenderTarget(keep); rt.dispose(); m.dispose(); return out;
  }
  restore(d) {
    this.queue.length = 0; this.fades.clear(); const r = this.renderer, keep = r.getRenderTarget(), U = { t: { value: null } }, m = flat('uniform sampler2D t; void main(){ o = texture( t, v ); }', U, { blending: THREE.NoBlending }), sc = this.scene(this.tri, m), R = this.skin.reg;
    for (let i = 0; i < TEX; i++) {
      const own = Object.keys(LAYERS).filter(k => LAYERS[k][0] === i), used = own.filter(k => d?.layers?.[k]); if (!used.length) { if (this.tex[i]) own.forEach(k => this.clear(k)); continue; }
      const n = d.size, px = new Uint8Array(n * n * 4); for (const k of used) unpack(d.layers[k], px, i === 3 ? [0, 1, 2, 3] : [LAYERS[k][1]]); const t = new THREE.DataTexture(px, n, n); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; U.t.value = t; r.setRenderTarget(this.target(i), i & 1); r.render(sc, this.cam); t.dispose();
      for (const k of own) { const D = this.data[k]; for (let q = 0; q < this.samples; q++) { const x = clamp(Math.floor((this.su[q * 2] * R.x + R.z) * n), 0, n - 1), y = clamp(Math.floor((this.su[q * 2 + 1] * R.y + R.w) * n), 0, n - 1); D[q] = px[(y * n + x) * 4 + LAYERS[k][1]] / 255; } }
    } r.setRenderTarget(keep); m.dispose();
  }
}
/** The same as `vrij` in the brush: 1 where paint may come, 0 where not. */
function free(G, x, y, z) { let a = 1; for (const g of G) { const l = Math.hypot((x - g.c.x) / g.r.x, (y - g.c.y) / g.r.y, (z - g.c.z) / g.r.z); a *= g.out ? +(l < 1) : +(l > 1); } return a; }
// runs of zeros are stored as a count: [0, low, high]
function pack(px, ch) { const o = []; let run = 0, any = false; const out = () => { while (run > 0) { const n = Math.min(run, 65535); o.push(0, n & 255, n >> 8); run -= n; } }; for (let i = 0; i < px.length; i += 4) for (const c of ch) { const v = px[i + c]; if (v < 2) run++; else { any = true; out(); o.push(v); } } out(); return any ? Uint8Array.from(o) : null; }
function unpack(a, px, ch) { let p = 0; for (let k = 0; k < a.length;) { if (a[k]) { px[Math.floor(p / ch.length) * 4 + ch[p % ch.length]] = a[k++]; p++; } else { p += a[k + 1] + a[k + 2] * 256; k += 3; } } }

/** A finger or a tool that presses into the skin (depth > 0), or something that pulls it up (depth < 0). `move`: how far it takes the skin along, sideways. */
class Dent {
  constructor(L) { this.L = L; this.at = V(); this.axis = V(1, 0, 0); this.move = V(); this.radius = 0.008; this.length = 0; this.depth = 0; }
  set({ point, radius, depth, axis, length, move }) { const p = point && this.L.rest(point); if (p) this.at.copy(p); if (radius) this.radius = radius; if (depth !== undefined) this.depth = depth; if (axis) this.axis.copy(axis); if (length !== undefined) this.length = length; if (move) this.move.copy(move); return this; }
  off() { this.depth = 0; this.move.set(0, 0, 0); return this; }
}

/**
 * Spots. Lengths in metres, all other numbers 0..1. Change them at any time; the picture follows in the same frame.
 *   radius, height   the swelling               head, dome     size of the cap and how far it stands out (0 = none)
 *   core             colour of what is inside   red            how inflamed it is, also round it
 *   open, hole, fill the mouth: how far open, its radius, and how full it still is
 *   squeeze, axis    pinched between two fingers along `axis` (pose of the file)        dent, dentRadius   ring pressed in by a loop
 *   gloss            taut and shiny             hair           a hair curled up under the skin        deep   bluish, lies deep
 */
const BUMP = { radius: 0.003, height: 0.0008, head: 0, dome: 0, core: 0xe9dcae, red: 0.4, open: 0, hole: 0.0003, fill: 1, squeeze: 0, dent: 0, dentRadius: 0.0025, gloss: 0.3, hair: 0, deep: 0, wet: 0, mark: 0, blood: 0, smear: 0, runLength: 0 };   // blood: radius of the bead in metres; run: which way it runs down her skin (rest space), runLength: how far; smear: 0..1
class Bumps {
  constructor(L, max) { this.L = L; this.list = []; this.free = Array.from({ length: max }, (_, i) => max - 1 - i); }
  add(o, build = true) {
    const p = o.point && this.L.rest(o.point), h = o.point?.tri ? o.point : p && this.L.surface.nearest(p), i = h ? this.free.pop() : undefined; if (i === undefined) return null; const b = { ...BUMP, seed: (i * 0.618) % 1, ...o };
    Object.assign(b, { i, id: o.id ?? 'spot' + i, hit: h, at: h.rest.clone(), normal: h.restNormal.clone(), axis: V(1, 0, 0), run: V(0, -1, 0), colour: new THREE.Color(b.core), reach: Math.max(b.radius * 2.5, b.radius + 0.006) }); this.list.push(b); if (build) this.L.fine(); return b;
  }
  /** Many at once: the fine mesh is made only once. */
  addAll(list) { const r = list.map(o => this.add(o, false)); this.L.fine(); return r; }
  remove(b, build = false) { const k = this.list.indexOf(b); if (k < 0) return; this.list.splice(k, 1); this.free.push(b.i); this.L.bumpData.fill(0, b.i * ROWS * 4, (b.i + 1) * ROWS * 4); this.L.bumpTex.needsUpdate = true; if (build) this.L.fine(); }
  clear() { for (const b of [...this.list]) this.remove(b); this.L.fine(); }
  get(id) { return this.list.find(b => b.id === id); }
  write() {
    if (!this.list.length) return; const D = this.L.bumpData; this.L.bumpTex.needsUpdate = true;
    for (const b of this.list) { const c = b.colour; D.set([b.at.x, b.at.y, b.at.z, b.radius, b.normal.x, b.normal.y, b.normal.z, b.height, b.head, b.dome, b.red, b.open, b.dent, b.dentRadius, b.seed, b.gloss, c.r, c.g, c.b, b.fill, b.axis.x, b.axis.y, b.axis.z, b.squeeze, b.hole, b.hair, b.deep, b.wet, b.mark, b.blood, b.smear, 1, b.run.x, b.run.y, b.run.z, b.runLength], b.i * ROWS * 4); }
  }
}
