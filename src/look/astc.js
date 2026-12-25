/*
 * The same as bc7.js, for a phone: an iPhone or iPad cannot read BC7, but all of them read ASTC, also 16 pixels in 16 bytes. One line through the colours of every block of 4 x 4: twelve steps along it and
 * ends of a full 8 bits where the picture is closed, six steps where it lets something through. The steps are counted in threes, five of them packed together in 8 bits: TRITS has that code for every five.
 */
const TRITS = (() => {   // the code of five trits: turned round from the way the format reads them
  const o = new Array(243).fill(-1); for (let T = 0; T < 256; T++) {
    const b = (h, l) => (T >> l) & ((1 << (h - l + 1)) - 1); let C, t0, t1, t2, t3, t4; if (b(4, 2) === 7) { C = b(7, 5) << 2 | b(1, 0); t4 = t3 = 2; } else { C = b(4, 0); if (b(6, 5) === 3) { t4 = 2; t3 = b(7, 7); } else { t4 = b(7, 7); t3 = b(6, 5); } }
    const c = i => (C >> i) & 1; if ((C & 3) === 3) { t2 = 2; t1 = c(4); t0 = c(3) << 1 | (c(2) & ~c(3) & 1); } else if ((C >> 2 & 3) === 3) { t2 = 2; t1 = 2; t0 = C & 3; } else { t2 = c(4); t1 = C >> 2 & 3; t0 = c(1) << 1 | (c(0) & ~c(1) & 1); }
    const k = t0 + 3 * t1 + 9 * t2 + 27 * t3 + 81 * t4; if (o[k] < 0) o[k] = T;
  } return o;
})();
/** fetch: the lines with px() of bc7.js, so that both read a picture the same way. */
export const astc = fetch => /* glsl */`
${fetch}
const int W12[12] = int[12]( 0, 5, 11, 17, 23, 28, 36, 41, 47, 53, 59, 64 ), T12[12] = int[12]( 0, 1, 2, 0, 1, 2, 2, 1, 0, 2, 1, 0 ), B12[12] = int[12]( 0, 0, 0, 2, 2, 2, 3, 3, 3, 1, 1, 1 );
const int W6[12] = int[12]( 0, 12, 25, 39, 52, 64, 0, 0, 0, 0, 0, 0 ), T6[12] = int[12]( 0, 1, 2, 2, 1, 0, 0, 0, 0, 0, 0, 0 ), B6[12] = int[12]( 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0 );
const int TR[243] = int[243]( ${TRITS.join(', ')} );
uvec2 st; int at;
void put( int v, int n ){ uint u = uint( v ); if( at < 32 ){ st.x |= u << at; if( at + n > 32 ) st.y |= u >> ( 32 - at ); } else st.y |= u << ( at - 32 ); at += n; }
uint turn( uint x ){ x = ( x >> 1 & 0x55555555u ) | ( x & 0x55555555u ) << 1; x = ( x >> 2 & 0x33333333u ) | ( x & 0x33333333u ) << 2; x = ( x >> 4 & 0x0F0F0F0Fu ) | ( x & 0x0F0F0F0Fu ) << 4; x = ( x >> 8 & 0x00FF00FFu ) | ( x & 0x00FF00FFu ) << 8; return x >> 16 | x << 16; }
void main(){
  ivec2 b = ivec2( gl_FragCoord.xy ) * 4; vec4 c[16], mid = vec4( 0.0 ), lo = vec4( 255.0 ), hi = vec4( 0.0 );
  for( int i = 0; i < 16; i++ ){ c[i] = px( b + ivec2( i & 3, i >> 2 ) ); mid += c[i]; lo = min( lo, c[i] ); hi = max( hi, c[i] ); } mid /= 16.0; bool full = lo.a > 254.5; int N = full ? 12 : 6; int V[12] = W6; if( full ) V = W12;
  mat4 M = mat4( 0.0 ); for( int i = 0; i < 16; i++ ){ vec4 d = c[i] - mid; M += outerProduct( d, d ); }
  vec4 ax = hi - lo; if( dot( ax, ax ) < 0.5 ) ax = vec4( 1.0, 1.0, 1.0, 0.0 ); { vec4 s = vec4( M[0][0], M[1][1], M[2][2], M[3][3] ); int k = s.x >= s.y && s.x >= s.z && s.x >= s.w ? 0 : s.y >= s.z && s.y >= s.w ? 1 : s.z >= s.w ? 2 : 3; if( s[k] > 0.0 ) ax = M[k]; }
  ax = normalize( ax ); for( int n = 0; n < 6; n++ ){ vec4 v = M * ax; float l = length( v ); if( l < 1e-4 ) break; ax = v / l; }
  float a0 = 1e9, a1 = -1e9; for( int i = 0; i < 16; i++ ){ float d = dot( c[i] - mid, ax ); a0 = min( a0, d ); a1 = max( a1, d ); }
  vec4 e0 = clamp( mid + ax * a0, 0.0, 255.0 ), e1 = clamp( mid + ax * a1, 0.0, 255.0 ), E0, E1; int best[16]; float least = 1e18;
  for( int n = 0; n < 3; n++ ){
    vec4 f0 = floor( e0 + 0.5 ), f1 = floor( e1 + 0.5 ); if( full ) f0.a = f1.a = 255.0; vec4 D = f1 - f0; float dd = dot( D, D ), sum = 0.0, aa = 0.0, ab = 0.0, bb = 0.0; int id[16]; vec4 ac = vec4( 0.0 ), bc = vec4( 0.0 );
    for( int i = 0; i < 16; i++ ){
      float u = dd > 0.0 ? clamp( dot( c[i] - f0, D ) / dd, 0.0, 1.0 ) : 0.0; int g = int( u * float( N - 1 ) + 0.5 ), at = g; float err = 1e18;
      for( int k = max( g - 1, 0 ); k <= min( g + 1, N - 1 ); k++ ){ vec4 r = floor( mix( f0, f1, float( V[k] ) / 64.0 ) + 0.5 ) - c[i]; float x = dot( r, r ); if( x < err ){ err = x; at = k; } }
      id[i] = at; sum += err; float w = float( V[at] ) / 64.0, v = 1.0 - w; aa += v * v; ab += v * w; bb += w * w; ac += v * c[i]; bc += w * c[i];
    }
    if( sum < least ){ least = sum; E0 = f0; E1 = f1; best = id; }
    float det = aa * bb - ab * ab; if( sum < 0.5 || abs( det ) < 1e-3 ) break; e0 = clamp( ( ac * bb - bc * ab ) / det, 0.0, 255.0 ); e1 = clamp( ( bc * aa - ac * ab ) / det, 0.0, 255.0 );
  }
  // the darkest end has to come first: the other way round means something else in this format
  if( E0.r + E0.g + E0.b > E1.r + E1.g + E1.b ){ vec4 q = E0; E0 = E1; E1 = q; for( int i = 0; i < 16; i++ ) best[i] = N - 1 - best[i]; }
  uvec4 A = uvec4( E0 ), B = uvec4( E1 );
  o.x = ( full ? 0x251u | 8u << 13 : 0x43u | 12u << 13 ) | A.r << 17 | B.r << 25; o.y = B.r >> 7 | A.g << 1 | B.g << 9 | A.b << 17 | B.b << 25; o.z = B.b >> 7; if( ! full ) o.z |= A.a << 1 | B.a << 9;
  int n = full ? 2 : 1; st = uvec2( 0u ); at = 0;
  for( int g = 0; g < 16; g += 5 ){
    int t[5] = int[5]( 0, 0, 0, 0, 0 ), m[5] = int[5]( 0, 0, 0, 0, 0 ); for( int k = 0; k < 5 && g + k < 16; k++ ){ int q = best[g + k]; t[k] = full ? T12[q] : T6[q]; m[k] = full ? B12[q] : B6[q]; }
    int T = TR[t[0] + 3 * t[1] + 9 * t[2] + 27 * t[3] + 81 * t[4]]; put( m[0], n ); put( T & 3, 2 ); if( g == 15 ) break; put( m[1], n ); put( T >> 2 & 3, 2 ); put( m[2], n ); put( T >> 4 & 1, 1 ); put( m[3], n ); put( T >> 5 & 3, 2 ); put( m[4], n ); put( T >> 7 & 1, 1 );
  }
  o.w = turn( st.x ); o.z |= turn( st.y );
}`;
