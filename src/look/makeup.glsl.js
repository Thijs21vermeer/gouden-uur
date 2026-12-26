/*
 * Shader text for makeup.js: the brush that puts paint into her texture space, and what the skin does with it (skin.js has the marked places).
 * Paint A: rgb = square root of the colour times cover, a = cover. Paint B: r = shine (0 powdered, 0.5 her own skin, 1 a wet mirror), g = metal, b = glitter, a = still wet, dries by itself.
 * Colours are kept as square roots: eight bits are then enough in the dark, and what the card blends between two points looks even.
 */
export const SEG = 12;

const NOISE = /* glsl */`
uvec3 pcg( uvec3 v ) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
vec3 h3( ivec3 p ) { return vec3( pcg( uvec3( p + 40000 ) ) >> 8u ) / 16777216.0; }
float mn( vec3 x ) { vec3 q = floor( x ), f = x - q; ivec3 i = ivec3( q ); f = f * f * ( 3.0 - 2.0 * f ); vec4 a, b; a.x = h3( i ).x; a.y = h3( i + ivec3( 1, 0, 0 ) ).x; a.z = h3( i + ivec3( 0, 1, 0 ) ).x; a.w = h3( i + ivec3( 1, 1, 0 ) ).x; b.x = h3( i + ivec3( 0, 0, 1 ) ).x; b.y = h3( i + ivec3( 1, 0, 1 ) ).x; b.z = h3( i + ivec3( 0, 1, 1 ) ).x; b.w = h3( i + 1 ).x; vec4 c = mix( a, b, f.z ); return mix( mix( c.x, c.y, f.x ), mix( c.z, c.w, f.x ), f.y ); }
`;

// ---- the brush: her mesh laid out flat, the points where the skin is now (lids open or shut)
export const BRUSH_V = /* glsl */`#version 300 es
precision highp float; layout( location = 0 ) in vec3 aOpen; layout( location = 1 ) in vec3 aShut; layout( location = 2 ) in vec3 aNor; layout( location = 3 ) in vec2 aUv; layout( location = 4 ) in vec3 aNorS;
uniform vec4 uTo; uniform vec2 uLid; uniform float uMidX; out vec3 vP; out vec3 vN; out vec2 vU;
void main() { float k = aOpen.x > uMidX ? uLid.x : uLid.y; vP = mix( aOpen, aShut, k ); vN = mix( aNor, aNorS, k ); vU = aUv; gl_Position = vec4( ( aUv * uTo.xy + uTo.zw ) * 2.0 - 1.0, 0.0, 1.0 ); }`;

export const BRUSH_F = /* glsl */`#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
in vec3 vP; in vec3 vN; in vec2 vU; layout( location = 0 ) out vec4 oA; layout( location = 1 ) out vec4 oB;
uniform sampler2DArray tOld; uniform sampler2D tHole, tClip; uniform ivec2 uOff; uniform float uOldPix;
uniform vec4 uP[ ${SEG + 1} ]; uniform vec4 uQ[ ${SEG + 1} ]; uniform vec3 uM[ ${SEG + 1} ]; uniform int uN, uKind;      // uP: place and radius, uQ: how much, metres done, pressure, still; uM: which way the skin looks there
uniform vec3 uColour; uniform float uCover, uK, uSeed, uPass, uStreak, uGrain, uSmear, uDry, uSoft, uUpTo, uReach; uniform vec4 uFin, uFinOn;
uniform vec4 uClip; uniform vec3 uTapeA, uTapeB, uTapeN; uniform float uTape;
uniform vec3 uHoleAt, uHoleX, uHoleY; uniform float uHole;
${NOISE}
float run( float c, float u ) { float w = u * u; return u * ( c * c - w * ( 0.6666667 * c - 0.2 * w ) ); }
// pigments mix as pigments do: half as light, half as filters behind each other (blue and yellow go green, not grey)
vec3 pigment( vec3 a, vec3 b, float t ) { vec3 q = exp( mix( log( max( a, 0.05 ) ), log( max( b, 0.05 ) ), t ) ); vec3 m = mix( mix( a, b, t ), q, 0.45 ); float l = dot( m, vec3( 0.3, 0.59, 0.11 ) ), ca = max( a.r, max( a.g, a.b ) ) - min( a.r, min( a.g, a.b ) ), cb = max( b.r, max( b.g, b.b ) ) - min( b.r, min( b.g, b.b ) ), cm = max( m.r, max( m.g, m.b ) ) - min( m.r, min( m.g, m.b ) ); return max( l + ( m - l ) * clamp( 0.7 * mix( ca, cb, t ) / max( cm, 0.02 ), 1.0, 2.4 ), 0.0 ); }   // two bright colours stay bright: blue over yellow turns green, not grey
void main() {
	float D = 0.0, best = 1e9, x = 0.0, y = 0.0, press = 1.0; vec3 mv = vec3( 0.0 ), nn = uM[ 0 ];
	for ( int i = 0; i <= ${SEG}; i ++ ) {
		if ( i >= uN ) break; int j = min( i + 1, uN - 1 ); vec3 a = uP[ i ].xyz, ab = uP[ j ].xyz - a, w = vP - a; float L = length( ab );
		/* where the tool stands still */ if ( uQ[ i ].w > 0.0 ) { float R = uP[ i ].w, r = length( w ) / R, c = max( 0.0, 1.0 - r * r ); D += c * c * uQ[ i ].w; if ( r < best ) { best = r; x = dot( w, vec3( 0.8, 0.5, 0.33 ) ) / R; y = uQ[ i ].y; press = uQ[ i ].z; nn = uM[ i ]; } }
		if ( L < 1.0e-6 ) continue;
		vec3 t = ab / L; float s = dot( w, t ), k = clamp( s / L, 0.0, 1.0 ), R = mix( uP[ i ].w, uP[ j ].w, k ), h = max( 0.0, dot( w, w ) - s * s ), c = 1.0 - h / ( R * R ); if ( c <= 0.0 ) continue;
		float rc = sqrt( c ), d = run( c, clamp( ( L - s ) / R, - rc, rc ) ) - run( c, clamp( - s / R, - rc, rc ) ); d *= mix( uQ[ i ].x, uQ[ j ].x, k ); D += d;
		float e = length( w - t * clamp( s, 0.0, L ) ) / R; if ( e < best ) { best = e; vec3 m = mix( uM[ i ], uM[ j ], k ); nn = m; x = dot( w, normalize( cross( m, t ) ) ) / R; y = uQ[ i ].y + clamp( s, 0.0, L ); press = mix( uQ[ i ].z, uQ[ j ].z, k ); } mv += t * d * R;
	}
	float rim = ( abs( vU.x - 0.5 ) - 0.1515 ) / 0.045; rim = min( 0.1915, 0.1838 + 0.0077 * rim * rim ); if ( D <= 0.0 || ( uUpTo > 1.5 ? vU.y > rim + 0.0012 : uUpTo > 0.5 && vU.y < rim - 0.0004 ) ) discard; float move = D, full = uCover; D *= uK * ( uClip.x > 0.0 ? 1.0 : smoothstep( - 0.12, 0.30, dot( normalize( vN ), normalize( nn ) ) ) );   // the inside of the lips looks the other way, but gets its colour too
	// what the tool leaves by itself: lines of its hairs, the holes of a sponge, powder that catches on the skin, drops of a spray
	float fine = uKind == 6 ? 0.0 : mn( vP * 5200.0 + uSeed ) * 0.6 + mn( vP * 2300.0 + uSeed * 1.7 ) * 0.4;
	if ( uStreak > 0.0 ) { float s = mn( vec3( x * 5.0 + uSeed, y * 45.0, uSeed ) ) * 0.45 + mn( vec3( x * 13.0 + uSeed * 3.0, y * 28.0, 3.0 ) ) * 0.35 + mn( vec3( x * 31.0 + uSeed * 5.0, y * 60.0, 7.0 ) ) * 0.20; float hs = smoothstep( 0.28 + 0.34 * uDry, 0.66 + 0.20 * uDry, s ); D *= mix( 1.0, mix( 0.10, 2.0, hs ), uStreak ); full *= 1.0 - uStreak * ( 0.16 + 0.34 * uDry ) * ( 1.0 - hs ); }
	if ( uKind == 4 ) { float g = mn( vP * 1500.0 + uSeed ) * 0.62 + mn( vP * 3600.0 + uSeed * 2.3 ) * 0.38; g = smoothstep( 0.30, 0.68, g ); D *= mix( 1.0, 0.12 + 1.9 * g, uGrain ); full *= 1.0 - 0.22 * uGrain * ( 1.0 - g ); }
	else if ( uKind == 6 ) { // drops: every moment others
		float was = D; D *= 1.0 - uGrain; vec3 cell = vP / mix( 0.00030, 0.00085, uFinOn.w ); ivec3 id = ivec3( floor( cell ) ); vec3 h = h3( id + ivec3( int( uPass ) * 7, int( uSeed * 91.0 ), 0 ) ), q = fract( cell ) - 0.5 - 0.34 * ( h3( id + 311 ) - 0.5 ); float rr = 0.16 + 0.30 * h.y * h.y; D += uGrain * 3.2 * smoothstep( rr, rr * 0.55, length( q ) ) * step( h.x, 1.0 - exp( - was * 2.2 ) );
	} else if ( uGrain > 0.0 ) D *= mix( 1.0, 0.35 + 1.3 * smoothstep( 0.25, 0.75, fine ), uGrain * exp( - D * 0.7 ) );
	// where it may come
	if ( uKind == 2 ) full *= 1.0 - uSoft * 0.85 * smoothstep( 0.15, 1.0, best * best );   // a fluffy brush never leaves an edge, however often it goes over the same place
	float ok = 1.0, uEdge = 0.004 + 0.012 * uSoft; vec4 C = texture( tClip, vU * vec2( 1.0, 1.0 / 0.72 ) );
	if ( uClip.x > 0.0 ) ok *= smoothstep( 0.5 - uEdge, 0.5 + uEdge, C.r ); if ( uClip.y > 0.0 ) ok *= smoothstep( 0.5 - uEdge, 0.5 + uEdge, C.g ) * step( 0.5, vU.x ); if ( uClip.z > 0.0 ) ok *= smoothstep( 0.5 - uEdge, 0.5 + uEdge, C.g ) * step( vU.x, 0.5 ); if ( uClip.w > 0.0 ) ok *= 1.0 - smoothstep( 0.49 - uEdge, 0.49 + uEdge, max( C.r, C.b ) );
	if ( uTape > 0.0 ) { vec3 ab = uTapeB - uTapeA, w = vP - uTapeA; float l = length( ab ), s = dot( w, ab / l ), d = dot( w, uTapeN ); ok *= 1.0 - smoothstep( 0.00006, - 0.00006, d ) * step( - 0.013, d ) * step( - 0.002, s ) * step( s, l + 0.002 ); }
	if ( uHole > 0.0 ) { vec3 w = vP - uHoleAt; vec2 q = vec2( dot( w, uHoleX ), dot( w, uHoleY ) ) + 0.5; vec2 in2 = step( vec2( 0.0 ), q ) * step( q, vec2( 1.0 ) ); float hole = texture( tHole, q ).r; ok *= in2.x * in2.y * smoothstep( 0.44, 0.56, hole + 0.05 * ( fine - 0.5 ) ); }
	float a = ( 1.0 - exp( - D ) ) * ok; if ( a < 0.0008 ) discard;
	ivec2 at = ivec2( gl_FragCoord.xy ) - uOff; vec4 A = texelFetch( tOld, ivec3( at, 0 ), 0 ), B = texelFetch( tOld, ivec3( at, 1 ), 0 );
	if ( uSmear > 0.0 ) { // takes along what lies there, and lets it run into what lies next to it
		vec3 px = dFdx( vP ), py = dFdy( vP ), go = mv * uSmear; float E = dot( px, px ), F = dot( px, py ), G = dot( py, py ), det = max( E * G - F * F, 1e-24 ), p = dot( go, px ), q = dot( go, py ); vec2 back = clamp( vec2( G * p - F * q, E * q - F * p ) / det, - uReach, uReach ), c = gl_FragCoord.xy - vec2( uOff );
		vec4 a0 = texture( tOld, vec3( ( c - back ) * uOldPix, 0.0 ) ), b0 = texture( tOld, vec3( ( c - back ) * uOldPix, 1.0 ) ), am = a0, bm = b0; float rx = min( uP[ 0 ].w * 0.30 / sqrt( E ), 20.0 ), ry = min( uP[ 0 ].w * 0.30 / sqrt( G ), 20.0 ), tw = h3( ivec3( at, int( uPass ) ) ).x * 6.2832; vec3 cc = A.a > 0.01 ? A.rgb / A.a : vec3( 1.0 ), geo = vec3( 0.0 ); float gw = 0.0;
		for ( int i = 0; i < 8; i ++ ) { float an = float( i ) * 0.7854 + tw, rr = i % 2 == 0 ? 1.0 : 0.5; vec2 o = vec2( cos( an ) * rx, sin( an ) * ry ) * rr; vec4 s = texture( tOld, vec3( ( c - back + o ) * uOldPix, 0.0 ) ); am += s; bm += texture( tOld, vec3( ( c - back + o ) * uOldPix, 1.0 ) ); if ( s.a > 0.004 ) { geo += s.a * log( max( s.rgb / s.a, 0.04 ) ); gw += s.a; } }
		am /= 9.0; bm /= 9.0; if ( gw > 0.0 && am.a > 0.004 ) am.rgb = mix( am.rgb, exp( geo / gw ) * am.a, 0.4 );
		vec4 a1 = mix( a0, am, 0.55 ), b1 = mix( b0, bm, 0.55 ); float k = uKind == 7 ? a * uCover : min( a * 0.6, 0.5 ) * step( 0.004, max( A.a, a1.a ) ); A = mix( A, a1, k ); B = mix( B, b1, k );
	}
	if ( uKind == 8 ) { float k = a * uCover; A *= 1.0 - k; B = mix( B, vec4( 0.5, 0.0, 0.0, 0.0 ), k ); B.a = max( B.a, uFin.w * k ); }
	else if ( uKind != 7 ) {
		if ( uCover > 0.0 ) { // the same product fills up to its own cover and no further; another one comes over it
			vec3 col = A.a > 0.004 ? A.rgb / A.a : uColour, dc = col - uColour; float same = exp( - dot( dc, dc ) * 70.0 ), At = max( A.a, full ), w = a * full, r = w / At; vec3 over = A.a > 0.004 ? pigment( col, uColour, w / max( A.a + w * ( 1.0 - A.a ), 1e-3 ) ) : uColour; float oa = A.a + w * ( 1.0 - A.a );
			A = mix( vec4( over * oa, oa ), A + r * ( vec4( uColour, 1.0 ) * At - A ), same );
		}
		vec4 to = uFin; to.gb *= full / max( uCover, 1e-3 ) * step( 0.001, uCover ) + step( uCover, 0.001 ); vec4 on = uFinOn * a; on.gb *= mix( vec2( 1.0 ), step( B.gb, to.gb ), step( B.gb, uFin.gb + 0.02 ) );   // at the rim of the brush less shine, and going over it again does not take shine away
		B = mix( B, to, on );
	}
	// eight bits: round up or down by chance, so that a soft brush keeps building
	vec3 dz = h3( ivec3( gl_FragCoord.xy, int( uPass ) * 3 + 1 ) ) - 0.5; oA = A + vec4( vec3( dz.x ), dz.y ) / 255.0 * step( 0.002, max( A.a, a ) ); oB = B + vec4( dz.z, dz.x, dz.y, 0.0 ) / 255.0 * vec4( 1.0, step( 0.004, B.g ), step( 0.004, B.b ), 0.0 );
	if ( A.a < 0.003 ) oA = vec4( 0.0 );
}`;

/** Fills or shifts a whole layer: washing, drying, and the finish that goes over everything. */
export const FLAT_V = `#version 300 es
void main() { vec2 p = vec2( gl_VertexID == 1 ? 3.0 : - 1.0, gl_VertexID == 2 ? 3.0 : - 1.0 ); gl_Position = vec4( p, 0.0, 1.0 ); }`;
export const FLAT_F = `#version 300 es
precision highp float; layout( location = 0 ) out vec4 oA; layout( location = 1 ) out vec4 oB; uniform vec4 uA, uB; void main() { oA = uA; oB = uB; }`;

/** All parts laid into one picture: colours as a screen shows them, straight alpha; a flake now and then as a light dot. */
export const FLAT_READ = /* glsl */`#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray; uniform sampler2DArray tMak; uniform vec4 uPart[ 5 ], uAt[ 5 ], uRect; uniform float uLod; out vec4 o;
${NOISE}
void main() {
	vec2 uv = uRect.xy + gl_FragCoord.xy * uRect.zw; vec4 A = vec4( 0.0 ), B = vec4( 0.0 ); float left = 1.0;
	for ( int k = 0; k < 4; k ++ ) { int i = k == 0 ? ( uv.x > 0.5 ? 2 : 1 ) : k == 1 ? 3 : k == 2 ? 0 : 4; vec2 q = ( uv - uPart[ i ].xy ) / ( uPart[ i ].zw - uPart[ i ].xy ), e = min( q, 1.0 - q ); float w = left * smoothstep( 0.0, 0.05, min( e.x, e.y ) ); if ( w <= 0.0 ) continue; vec2 p = vec2( q.x, q.y * uAt[ i ].y + uAt[ i ].x ); float l = max( 0.0, uLod + ( i == 0 ? 0.0 : i == 4 ? - 1.0 : i == 3 ? 1.3 : 1.7 ) ); A += w * textureLod( tMak, vec3( p, uAt[ i ].z ), l ); B += w * textureLod( tMak, vec3( p, uAt[ i ].z + 1.0 ), l ); left -= w; }
	vec3 c = A.rgb / max( A.a, 0.004 ); c *= c; float a = A.a; vec3 h = h3( ivec3( gl_FragCoord.xy, 5 ) ); float dot1 = step( 1.0 - 0.22 * B.b, h.x ) * smoothstep( 0.03, 0.2, B.b ); c = mix( c, mix( c, vec3( 1.0 ), 0.75 ), dot1 ); a = max( a, 0.8 * dot1 );
	o = a < 0.004 ? vec4( 0.0 ) : vec4( mix( c * 12.92, 1.055 * pow( max( c, 1e-5 ), vec3( 0.41667 ) ) - 0.055, step( 0.0031308, c ) ), a );
}`;

// ---- her skin
export const MAK_HEAD = /* glsl */`
uniform highp sampler2DArray tMak; uniform vec4 uMakTo[ 5 ]; uniform vec4 uMakAt[ 5 ]; uniform float uMakTime; uniform vec2 uMakFix;   // where each part of her face lies: uv to part, and part to sheet (shift y, height, sheet)
vec4 mkA = vec4( 0.0 ), mkB = vec4( 0.5, 0.0, 0.0, 0.0 ); vec3 mkCol = vec3( 0.0 ); float mkCov = 0.0, mkMatt = 0.0, mkGloss = 0.0, mkMetal = 0.0, mkGlit = 0.0, mkWet = 0.0, mkFlake = 0.0, mkOn = 0.0, mkPearl = 0.0;
${NOISE}
float mkPart( int i, vec2 uv, vec2 dx, vec2 dy, float left ) {
	vec2 q = uv * uMakTo[ i ].xy + uMakTo[ i ].zw, e = min( q, 1.0 - q ); float w = left * smoothstep( 0.0, 0.05, min( e.x, e.y ) ); if ( w <= 0.0 ) return left;
	vec2 k = uMakTo[ i ].xy * vec2( 1.0, uMakAt[ i ].y ), p = vec2( q.x, q.y * uMakAt[ i ].y + uMakAt[ i ].x ); mkA += w * textureGrad( tMak, vec3( p, uMakAt[ i ].z ), dx * k, dy * k ); mkB += w * textureGrad( tMak, vec3( p, uMakAt[ i ].z + 1.0 ), dx * k, dy * k ); return left - w;
}
void mkRead( vec2 uv ) {
	vec2 dx = dFdx( uv ), dy = dFdy( uv ); float left = 1.0; mkB = vec4( 0.0 );
	left = mkPart( uv.x > 0.5 ? 2 : 1, uv, dx, dy, left ); if ( left > 0.001 ) left = mkPart( 3, uv, dx, dy, left ); if ( left > 0.001 ) left = mkPart( 0, uv, dx, dy, left ); if ( left > 0.001 ) left = mkPart( 4, uv, dx, dy, left ); mkB.r += 0.5 * left; mkOn = 1.0 - left;
}
// loose flakes: little mirrors that lie on her skin, each at its own slant. Small ones that would be less than a point of the picture give way to fewer, larger ones, so nothing crawls.
vec4 mkFlakes( vec3 p, vec3 n, vec3 v, float size, float much, out vec3 fn ) {
	vec3 c = p / size; ivec3 id = ivec3( floor( c ) ); vec3 h = h3( id ), g = h3( id + 977 ), q = c - vec3( id ) - 0.5 - 0.36 * ( g - 0.5 ); fn = normalize( n + 1.05 * ( h3( id + 5113 ) - 0.5 ) );
	q -= n * dot( q, n ); float r = 0.24 + 0.20 * h.y, on = step( h.x, much ) * smoothstep( r, r * 0.82, length( q ) ); return vec4( g, on );
}
`;

/** Read before the pores are worked out: a covering layer fills them. */
export const MAK_ALBEDO = /* glsl */`
	if ( skinIn > 0.5 ) {
		mkRead( vSkinUv ); float sh = mkB.r * 2.0 - 1.0; sh += uMakFix.x * ( 1.0 - abs( sh ) ) * mkOn; mkB.a = max( mkB.a, uMakFix.y * mkOn ); mkMatt = smoothstep( 0.03, 1.0, - sh ); mkGloss = smoothstep( 0.03, 1.0, sh ); mkMetal = mkB.g; mkGlit = mkB.b; mkWet = mkB.a; mkCov = mkA.a; mkCol = mkA.rgb / max( mkA.a, 0.004 ); mkCol *= mkCol;
	}`;
export const MAK_PORE = /* glsl */`
		amount *= 1.0 - 0.50 * mkCov * mkCov * ( 1.0 - lips );`;

export const MAK_NORMAL = /* glsl */`
	if ( mkCov > 0.002 || mkGlit > 0.004 ) {
		// thin paint gathers in pores and fine lines and wears off what stands out; a full layer closes
		float low = 1.0 - cavity, thin = 4.0 * mkCov * ( 1.0 - mkCov ), c = clamp( mkCov + thin * ( 0.55 * low - 0.10 + 0.10 * ( mn( vRest * 3100.0 ) - 0.5 ) ), 0.0, 1.0 ); c = mix( mkCov, c, smoothstep( 0.0006, 0.0002, length( fwidth( vRest ) ) ) );
		if ( mkGlit > 0.004 ) { // between the flakes she shows through
			float fw = length( fwidth( vRest ) ), lod = max( 0.0, log2( fw * 2.0 / 0.00042 ) ); vec3 fn; vec4 f = mkFlakes( vRest, normalize( vRestN ), vec3( 0.0 ), 0.00042, mkGlit, fn ); mkFlake = mix( f.w, mkGlit * 0.5, smoothstep( 0.0, 1.0, lod ) ); c = mix( c, mkFlake, mkGlit * 0.75 );
		}
		// a thin layer of pearl is see-through: it only shines. A light one on darker skin even more so, or it would lie there like chalk
		mkPearl = mkMetal * smoothstep( 0.0, 1.0, mkCov ); c *= 1.0 - mkMetal * mix( 0.72 * ( 1.0 - mkCov ), 0.95 * ( 1.0 - mkCov * mkCov ), smoothstep( 0.03, 0.30, dot( mkCol - skinAlb, vec3( 0.3, 0.59, 0.11 ) ) ) );
		vec3 pig = mkCol * ( 1.0 - 0.16 * low * ( 1.0 - lips ) ); pig *= 1.0 - 0.34 * lips * smoothstep( 0.95, 0.55, cavity ) - 0.10 * lips * ( 1.0 - saturate( dot( normal, vRestView ) ) ) * 4.0;
		skinAlb = mix( skinAlb, pig, c ); mkCov = c;
	}`;

export const MAK_ROUGH = /* glsl */`
		roughnessFactor = mix( roughnessFactor, 0.47, 0.55 * smoothstep( 0.0, 0.7, mkCov ) * ( 1.0 - 0.4 * lips ) ); roughnessFactor = mix( roughnessFactor, 0.80, mkMatt ); roughnessFactor = mix( roughnessFactor, 0.31, 0.92 * mkMetal ); roughnessFactor = mix( roughnessFactor, 0.30, 0.5 * max( mkGloss, mkWet ) );`;

export const MAK_COAT = /* glsl */`
	material.specularColor *= 1.0 - 0.62 * mkMatt; material.specularColor = mix( material.specularColor, mkCol * 1.15 + 0.03, mkPearl ); skinAlb *= 1.0 - 0.68 * min( mkPearl, smoothstep( 0.0, 0.95, mkCov ) );
	float mkFilm = max( mkGloss, 0.85 * smoothstep( 0.05, 0.6, mkWet ) ); material.specularColor *= 1.0 - 0.8 * smoothstep( 0.1, 0.7, mkFilm );
	#ifdef USE_CLEARCOAT
		#ifndef LOOK_LAYERS
			material.clearcoat = 0.0;
		#endif
		material.clearcoat = max( material.clearcoat * ( 1.0 - 0.85 * mkMatt ), mkFilm ); material.clearcoatRoughness = mix( material.clearcoatRoughness, mix( 0.30, 0.055, smoothstep( 0.1, 0.8, mkGloss ) ), smoothstep( 0.0, 0.3, mkFilm ) ); material.clearcoatF0 = mix( material.clearcoatF0, vec3( 0.045 ), mkFilm );
	#endif`;
/** A thick film stands smooth over the lines of the lip. */
export const MAK_COAT_NORMAL = /* glsl */`
	if ( mkCov + mkB.a > 0.0 || mkB.r > 0.52 ) clearcoatNormal = normalize( mix( clearcoatNormal, normalize( mix( vRestView, normal, 0.05 ) + 0.06 * lips * ( vec3( mn( vRest * 900.0 ), mn( vRest * 900.0 + 31.0 ), 0.5 ) - 0.5 ) ), smoothstep( 0.0, 0.55, max( mkGloss, 0.6 * mkWet ) ) ) );`;
/** Paint stops the light that would wander through the flesh. */
export const MAK_SPREAD = /* glsl */`
	if ( mkCov > 0.01 && skinIn > 0.5 ) { spread = mix( spread, sharp, 0.42 * mkCov * mkCov ); skinThrough *= 1.0 - 0.5 * mkCov; }`;

export const MAK_FINISH = /* glsl */`
	if ( mkMatt > 0.02 ) { float ed = pow( 1.0 - saturate( dot( nonPerturbedNormal, geometryViewDir ) ), 3.0 ); totalDiffuse += skinAlb * spread * ed * 0.30 * mkMatt * ( 1.0 - lips ); }   // powder on the down of her cheeks
	if ( mkGlit > 0.004 ) {
		float fw = length( fwidth( vRest ) ), lod = max( 0.0, log2( fw * 2.0 / 0.00042 ) ), li = floor( lod ), lf = lod - li; vec3 rn3 = normalize( vRestN ), tintG = mkCol / max( max( mkCol.r, max( mkCol.g, mkCol.b ) ), 0.05 ), sum = vec3( 0.0 );
		for ( int k = 0; k < 2; k ++ ) {
			float w = k == 0 ? 1.0 - lf : lf, size = 0.00042 * exp2( li + float( k ) ), fade = 1.0 / ( 1.0 + 0.55 * ( li + float( k ) ) ); if ( w < 0.02 ) continue; vec3 fn; vec4 f = mkFlakes( vRest, rn3, vec3( 0.0 ), size, mkGlit * 0.9, fn ); if ( f.w < 0.01 ) continue;
			vec3 fv = normalize( mat3( viewMatrix ) * uHeadRot * fn ), R = reflect( - geometryViewDir, fv ), hue = mix( tintG, tintG * ( 0.55 + 0.9 * f.rgb ), 0.55 ), got = vec3( 0.0 );
			#if NUM_DIR_LIGHTS > 0
				for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) { float s = saturate( dot( R, directionalLights[ i ].direction ) ); got += directionalLights[ i ].color * ( pow( s, 420.0 ) * 9.0 + pow( s, 40.0 ) * 0.35 ) * ( i < 4 ? lookSh[ min( i, 3 ) ] : 1.0 ); }
			#endif
			#ifdef USE_ENVMAP
				got += getIBLRadiance( geometryViewDir, fv, 0.12 ) * 0.9;
			#endif
			sum += got * hue * f.w * w * fade;
		}
		reflectedLight.directSpecular += sum * smoothstep( 0.0, 0.25, mkGlit );
	}`;
