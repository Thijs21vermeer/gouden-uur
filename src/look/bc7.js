import * as THREE from 'three';
import { astc } from './astc.js';

/*
 * Pictures a quarter as big on the graphics card. Every Mac can read BC7 straight from memory: 16 pixels in 16 bytes instead of 64, and close to what it was. Files like that would be far too big to send,
 * so the graphics card makes them itself, once, right after a picture has arrived: for every block of 4 x 4 the line through its colours that fits best (mode 6 of the format: two ends in 7.1 bits, 16 steps).
 * Colours that lie in a plane instead of on a line do worse, so maps of directions are left as they are; and after every picture the card says how far off it is, so that a bad one can stay as well.
 */
const SHADER = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D t; uniform int uLevel; uniform bool uSRGB; uniform ivec2 uSize; out highp uvec4 o;
const int W[16] = int[16]( 0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64 );
vec4 px( ivec2 p ){ vec4 c = texelFetch( t, min( p, uSize - 1 ), uLevel ); if( uSRGB ) c.rgb = mix( 1.055 * pow( max( c.rgb, vec3( 1e-9 ) ), vec3( 1.0 / 2.4 ) ) - 0.055, c.rgb * 12.92, vec3( lessThanEqual( c.rgb, vec3( 0.0031308 ) ) ) ); return floor( c * 255.0 + 0.5 ); }
// 7 bits and one shared last bit
ivec4 cut( vec4 e, int p ){ return clamp( ivec4( floor( ( e - float( p ) ) * 0.5 + 0.5 ) ), ivec4( 0 ), ivec4( 127 ) ); }
ivec4 whole( ivec4 q, int p ){ return q * 2 + p; }
float off( vec4 e, int p ){ vec4 d = vec4( whole( cut( e, p ), p ) ) - e; return dot( d, d ); }
void main(){
  ivec2 b = ivec2( gl_FragCoord.xy ) * 4; vec4 c[16], mid = vec4( 0.0 ), lo = vec4( 255.0 ), hi = vec4( 0.0 );
  for( int i = 0; i < 16; i++ ){ c[i] = px( b + ivec2( i & 3, i >> 2 ) ); mid += c[i]; lo = min( lo, c[i] ); hi = max( hi, c[i] ); } mid /= 16.0;
  mat4 M = mat4( 0.0 ); for( int i = 0; i < 16; i++ ){ vec4 d = c[i] - mid; M += outerProduct( d, d ); }
  vec4 ax = hi - lo; if( dot( ax, ax ) < 0.5 ) ax = vec4( 1.0, 1.0, 1.0, 0.0 ); { vec4 s = vec4( M[0][0], M[1][1], M[2][2], M[3][3] ); int k = s.x >= s.y && s.x >= s.z ? 0 : s.y >= s.z ? 1 : 2; if( s[k] > 0.0 ) ax = M[k]; }
  ax = normalize( ax ); for( int n = 0; n < 6; n++ ){ vec4 v = M * ax; float l = length( v ); if( l < 1e-4 ) break; ax = v / l; }
  float a0 = 1e9, a1 = -1e9; for( int i = 0; i < 16; i++ ){ float d = dot( c[i] - mid, ax ); a0 = min( a0, d ); a1 = max( a1, d ); }
  vec4 e0 = clamp( mid + ax * a0, 0.0, 255.0 ), e1 = clamp( mid + ax * a1, 0.0, 255.0 ); bool opaque = lo.a > 254.5;
  ivec4 Q0, Q1; int P0, P1, best[16]; float least = 1e18;
  for( int n = 0; n < 3; n++ ){
    int p0 = opaque ? 1 : int( off( e0, 1 ) < off( e0, 0 ) ), p1 = opaque ? 1 : int( off( e1, 1 ) < off( e1, 0 ) ); ivec4 q0 = cut( e0, p0 ), q1 = cut( e1, p1 ), w0 = whole( q0, p0 ), w1 = whole( q1, p1 );
    vec4 f0 = vec4( w0 ), D = vec4( w1 - w0 ); float dd = dot( D, D ), sum = 0.0; int id[16]; float aa = 0.0, ab = 0.0, bb = 0.0; vec4 ac = vec4( 0.0 ), bc = vec4( 0.0 );
    for( int i = 0; i < 16; i++ ){
      float u = dd > 0.0 ? clamp( dot( c[i] - f0, D ) / dd, 0.0, 1.0 ) * 64.0 : 0.0; int g = int( u * 15.0 / 64.0 + 0.5 ), at = g; float err = 1e18;
      for( int k = max( g - 1, 0 ); k <= min( g + 1, 15 ); k++ ){ vec4 r = vec4( ( w0 * ( 64 - W[k] ) + w1 * W[k] + 32 ) >> 6 ) - c[i]; float x = dot( r, r ); if( x < err ){ err = x; at = k; } }
      id[i] = at; sum += err; float w = float( W[at] ) / 64.0, v = 1.0 - w; aa += v * v; ab += v * w; bb += w * w; ac += v * c[i]; bc += w * c[i];
    }
    if( sum < least ){ least = sum; Q0 = q0; Q1 = q1; P0 = p0; P1 = p1; best = id; }
    float det = aa * bb - ab * ab; if( sum < 0.5 || abs( det ) < 1e-3 ) break; e0 = clamp( ( ac * bb - bc * ab ) / det, 0.0, 255.0 ); e1 = clamp( ( bc * aa - ac * ab ) / det, 0.0, 255.0 );   // the ends that fit these steps best, and once more
  }
  if( best[0] > 7 ){ ivec4 q = Q0; Q0 = Q1; Q1 = q; int p = P0; P0 = P1; P1 = p; for( int i = 0; i < 16; i++ ) best[i] = 15 - best[i]; }
  uvec4 A = uvec4( Q0 ), B = uvec4( Q1 ); o.x = 64u | A.r << 7 | B.r << 14 | A.g << 21 | B.g << 28; o.y = B.g >> 4 | A.b << 3 | B.b << 10 | A.a << 17 | B.a << 24 | uint( P0 ) << 31;
  o.z = uint( P1 ) | uint( best[0] ) << 1; for( int i = 1; i < 8; i++ ) o.z |= uint( best[i] ) << ( 4 * i ); o.w = 0u; for( int i = 0; i < 8; i++ ) o.w |= uint( best[i + 8] ) << ( 4 * i );
}`;

const GL = { [THREE.RepeatWrapping]: 10497, [THREE.ClampToEdgeWrapping]: 33071, [THREE.MirroredRepeatWrapping]: 33648, [THREE.NearestFilter]: 9728, [THREE.LinearFilter]: 9729, [THREE.NearestMipmapNearestFilter]: 9984, [THREE.LinearMipmapNearestFilter]: 9985, [THREE.NearestMipmapLinearFilter]: 9986, [THREE.LinearMipmapLinearFilter]: 9987 };
const kits = new WeakMap();
/** What this graphics card can read: BC7 on a Mac, ASTC on a phone (astc.js). globalThis.__astc: to try the other one. */
const KINDS = [['EXT_texture_compression_bptc', 0x8E8D, 0x8E8C, SHADER], ['WEBGL_compressed_texture_astc', 0x93D0, 0x93B0, astc(SHADER.slice(0, SHADER.indexOf('// 7 bits')).replace(/^\s*precision[^\n]*\n/, ''))]];
const kind = gl => (globalThis.__astc ? KINDS.slice(1) : KINDS).find(k => gl.getExtension(k[0]));
function kitOf(renderer, made) {
  let K = kits.get(renderer); if (K) return K; K = { rts: new Map(), cam: new THREE.Camera(), mat: new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'void main(){ gl_Position = vec4( position.xy, 0.0, 1.0 ); }', fragmentShader: made[3].replace(/^\s*precision[^\n]*\n/, ''), uniforms: { t: { value: null }, uLevel: { value: 0 }, uSRGB: { value: false }, uSize: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending }) }; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); K.mesh = new THREE.Mesh(g, K.mat); K.mesh.frustumCulled = false; K.scene = new THREE.Scene(); K.scene.add(K.mesh); K.scene.matrixWorldAutoUpdate = false; kits.set(renderer, K); return K;
}
const boardOf = (K, bw, bh) => { const key = bw + 'x' + bh; let rt = K.rts.get(key); if (!rt) K.rts.set(key, rt = new THREE.WebGLRenderTarget(bw, bh, { format: THREE.RGBAIntegerFormat, type: THREE.UnsignedIntType, internalFormat: 'RGBA32UI', minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false })); return rt; };
/** Its shader, asked for before all others: the first picture would otherwise wait until every shader of the salon has been made. */
export function first(renderer) { const made = kind(renderer.getContext()); if (!made) return; const K = kitOf(renderer, made), was = renderer.getRenderTarget(); renderer.setRenderTarget(boardOf(K, 1, 1)); renderer.compile(K.scene, K.cam); renderer.setRenderTarget(was); }
/** Makes the picture of this texture, which is on the card already, a quarter as big there. All textures that share it have to be given. False: it stays as it was. */
export function squeeze(renderer, set) {
  const gl = renderer.getContext(), [first] = set, P = renderer.properties, made = kind(gl); if (!made || !first?.image) return false;
  const { width: w, height: h } = first.image, was = P.get(first).__webglTexture; if (!was || w % 4 || h % 4 || w * h < 65536 || !first.generateMipmaps) return false; for (const t of set) if (P.get(t).__webglTexture !== was) return false;
  const K = kitOf(renderer, made);
  const S = renderer.state, srgb = first.colorSpace === THREE.SRGBColorSpace, format = made[srgb ? 1 : 2], levels = Math.floor(Math.log2(Math.max(w, h))) + 1, keep = renderer.getRenderTarget(), auto = renderer.autoClear, U = K.mat.uniforms, parts = [], B = K.buf ||= gl.createBuffer(); let at = 0; renderer.autoClear = false; U.t.value = first; U.uSRGB.value = srgb;
  // the card hands its blocks to itself: read back here, every level of every picture would have to wait until the card has caught up
  { let sum = 0; for (let l = 0; l < levels; l++) sum += Math.ceil(Math.max(1, w >> l) / 4) * Math.ceil(Math.max(1, h >> l) / 4) * 16; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, B); if (!(K.room >= sum)) { gl.bufferData(gl.PIXEL_PACK_BUFFER, sum, gl.STREAM_COPY); K.room = sum; } gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); }
  for (let l = 0; l < levels; l++) {
    const W = Math.max(1, w >> l), H = Math.max(1, h >> l), bw = Math.ceil(W / 4), bh = Math.ceil(H / 4), rt = boardOf(K, bw, bh);
    U.uLevel.value = l; U.uSize.value.set(W, H); renderer.setRenderTarget(rt); renderer.render(K.scene, K.cam); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, B); gl.readPixels(0, 0, bw, bh, gl.RGBA_INTEGER, gl.UNSIGNED_INT, at); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); parts.push([W, H, at, bw * bh * 16]); at += bw * bh * 16;
  }
  renderer.setRenderTarget(keep); renderer.autoClear = auto; const tex = gl.createTexture(), T = gl.TEXTURE_2D; const par = [[gl.TEXTURE_WRAP_S, GL[first.wrapS]], [gl.TEXTURE_WRAP_T, GL[first.wrapT]], [gl.TEXTURE_MAG_FILTER, GL[first.magFilter]], [gl.TEXTURE_MIN_FILTER, GL[first.minFilter]]], af = first.anisotropy > 1 && gl.getExtension('EXT_texture_filter_anisotropic'), an = af && Math.min(first.anisotropy, renderer.capabilities.getMaxAnisotropy()); S.activeTexture(gl.TEXTURE0);   // as three.js set them: asking the card for them means waiting for it
  const loose = made !== KINDS[0];   // an iPhone shows the smaller versions of a packed colour picture as nothing (black) when the room for them was asked for beforehand: there every version comes by itself
  S.bindTexture(T, tex); if (!loose) gl.texStorage2D(T, levels, format, w, h); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, B); parts.forEach(([W, H, from, size], l) => (loose ? gl.compressedTexImage2D(T, l, format, W, H, 0, size, from) : gl.compressedTexSubImage2D(T, l, 0, 0, W, H, format, size, from))); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); for (const [n, v] of par) gl.texParameteri(T, n, v); if (af) gl.texParameterf(T, af.TEXTURE_MAX_ANISOTROPY_EXT, an);
  for (const t of set) P.get(t).__webglTexture = tex; gl.deleteTexture(was); S.unbindTexture(); return true;
}
/** Everything has been squeezed for now: the drawing boards go. */
export function rest(renderer) { const K = kits.get(renderer); if (!K) return; for (const r of K.rts.values()) r.dispose(); K.rts.clear(); if (K.buf) { renderer.getContext().deleteBuffer(K.buf); K.buf = null; K.room = 0; } }
