/*
 * Shader text for layers.js: what is painted on her skin, the spots on it and the fingers that press into it.
 * skin.js has the places where it goes (//@HEAD, //@SHAPE, //@ALBEDO, ...). All positions are in the pose of the file.
 */

/** Shared by the shape (vertices) and the picture (pixels): how high the skin stands at a point. */
export const HEAD_GLSL = /* glsl */`
uniform highp sampler2DArray tLayAB, tLayCD; uniform highp sampler2D tBump; uniform vec4 uDentA[ 6 ], uDentB[ 6 ], uDentC[ 6 ]; uniform int uDents; uniform vec4 uKapA[ 6 ], uKapB[ 6 ]; uniform int uKaps; uniform mat3 uRestToMesh; uniform float uUnit, uLayTime; uniform vec2 uLayPix; uniform vec3 uMaskWet, uMaskDry, uDown; uniform vec4 uMaskKind; uniform float uLoupe;
float lh( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float ln3( vec3 x ) { vec3 i = floor( x ), f = x - i; f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( mix( lh( i ), lh( i + vec3( 1, 0, 0 ) ), f.x ), mix( lh( i + vec3( 0, 1, 0 ) ), lh( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( lh( i + vec3( 0, 0, 1 ) ), lh( i + vec3( 1, 0, 1 ) ), f.x ), mix( lh( i + vec3( 0, 1, 1 ) ), lh( i + 1.0 ), f.x ), f.y ), f.z ); }
// what lies thick on her: foam, and the mask. uPeel: where the mask is already pulled off (axis x, axis z, bow, height of the front line).
uniform float uLays; uniform vec4 uPeel;
// Height + 10 means: pulled off from above, so what lies above the line is already free.
float peelSide( vec3 p ) { float a = atan( p.x - uPeel.x, p.z - uPeel.y ), h = p.y - uPeel.z * a * a; return uPeel.w > 5.0 ? uPeel.w - 10.0 - h : h - uPeel.w; }
float layH( vec4 b, vec3 p ) {
	float h = 0.0; if ( b.r > 0.008 ) { float f = smoothstep( 0.02, 0.95, b.r ), n = ln3( p * 175.0 ) * 0.62 + ln3( p * 430.0 + 3.7 ) * 0.38; h += 0.0034 * f * ( 0.30 + 1.15 * n ) + 0.00020 * smoothstep( 0.05, 0.4, b.r ) * ( ln3( p * 2300.0 ) + 0.5 * ln3( p * 5200.0 ) ); }
	if ( b.g > 0.008 ) h += uMaskKind.x * b.g * ( 0.88 + 0.24 * ln3( p * 360.0 ) ); return h;
}
#define BUMP( k, i ) texelFetch( tBump, ivec2( k, i ), 0 )
// a round fingertip in soft flesh (Hertz): flat against the finger where they touch, then a slope that runs out
float ridge( vec3 q, vec3 m, float R ) { float l = length( m ); if ( l < 1.0e-5 ) return 0.0; m /= l; float s = dot( q, m ), e = ( s - R * 0.98 ) / ( R * 0.36 ); return l * 0.85 * exp( - e * e - ( dot( q, q ) - s * s ) / ( R * R * 0.95 ) ); }
float dentAt( int i, vec3 p, out float touch ) {
	vec3 q = p - uDentA[ i ].xyz; float rg = ridge( q, uDentC[ i ].xyz, uDentA[ i ].w ); q -= clamp( dot( q, uDentB[ i ].xyz ), - uDentB[ i ].w, uDentB[ i ].w ) * uDentB[ i ].xyz; float r = length( q ), R = uDentA[ i ].w, d = uDentC[ i ].w; touch = 0.0;
	if ( d <= 0.0 ) return rg - d * exp( - r * r / ( R * R ) );
	float a = sqrt( d * R ), x = r / a; touch = smoothstep( 1.25, 0.55, x ) * min( 1.0, d / 0.0012 ); if ( x > 5.0 ) return rg;
	float h = x < 1.0 ? d - r * r / ( 2.0 * R ) : d * 0.3183 * ( ( 2.0 - x * x ) * asin( 1.0 / x ) + sqrt( x * x - 1.0 ) );
	return rg - h * ( 1.0 - smoothstep( 1.8, 4.8, x ) ) + d * 0.08 * smoothstep( 1.2, 2.2, x ) * ( 1.0 - smoothstep( 2.2, 4.6, x ) );
}
// the outline of a cap is never a circle, and thin skin lies over it: it rises softly
float capRadius( float rc, float w, vec3 q, float seed ) { return rc * ( 1.0 + 0.22 * w + 0.55 * ( ln3( q / rc * 0.95 + seed * 13.0 + 2.0 ) - 0.5 ) ); }
// blood that wells up from a spot: a bead on its mouth and, when there is much, a thread that runs down along her skin. x: how high it stands, y: 1 where it is.
vec2 bloodAt( int i, vec3 q, vec3 n, float seed ) {
	vec4 g = BUMP( 7, i ); if ( g.y <= 0.0 ) return vec2( 0.0 ); vec4 u = BUMP( 8, i ); float R = g.y, al = dot( q, u.xyz ), w = ( ln3( q / R * 0.8 + seed * 29.0 ) - 0.5 ) + 0.5 * ( ln3( q / R * 2.1 + seed * 11.0 ) - 0.5 ), k = length( q - u.xyz * ( R * 0.14 + 0.16 * max( 0.0, al ) ) ) * ( 1.0 + 0.50 * w ) / R, dik = R * 0.40;
	if ( u.w > 0.0 ) { // it leaves the bead as wide as the bead, draws together to a thin wet thread, and hangs a little at its end
		float t = clamp( al / u.w, 0.0, 1.0 ), x = dot( q, cross( n, u.xyz ) ) - R * 1.1 * ( ln3( vec3( al / R * 0.38, seed * 17.0, 3.0 ) ) - 0.5 ) * smoothstep( R * 0.4, R * 2.4, al ), e = ( al - u.w ) / ( R * 0.95 ), kop = exp( - e * e ), wd = R * ( 0.25 + 0.55 * exp( - al * al / ( R * R * 1.7 ) ) + 0.13 * kop ) * ( 0.72 + 0.56 * ln3( vec3( al / R * 0.9, seed * 7.0, 9.0 ) ) );
		float d2 = length( vec2( x, max( 0.0, max( - al, al - u.w ) ) ) ) / wd, m = clamp( 0.5 + 0.5 * ( d2 - k ) / 0.30, 0.0, 1.0 ); k = mix( d2, k, m ) - 0.30 * m * ( 1.0 - m ); dik = mix( wd * ( 0.20 + 0.26 * kop ), dik, smoothstep( 1.9, 0.5, al / R ) );
	}
	return vec2( dik * pow( max( 0.0, 1.0 - k * k ), 0.62 ), 1.0 - smoothstep( 0.90, 1.0, k ) );
}
float bumpHeight( int i, vec3 p ) {
	vec4 a = BUMP( 0, i ), b = BUMP( 1, i ), c = BUMP( 2, i ), d = BUMP( 3, i ), s = BUMP( 5, i ), f = BUMP( 6, i );
	vec3 q = p - a.xyz; q -= dot( q, b.xyz ) * b.xyz; float r = length( q ), w = ln3( q / a.w * 1.6 + d.z * 31.0 + 7.0 ) - 0.5, x = r / ( a.w * ( 1.0 + 0.42 * w ) );
	float m = max( 0.0, 1.0 - x * x ), h = b.w * m * m * ( 1.0 + 0.30 * ( ln3( q / a.w * 3.6 + d.z * 17.0 + 3.0 ) - 0.5 ) * smoothstep( 0.0, 0.35, x ) );
	// the cap: a blister of thin skin with a small groove round it
	if ( c.y > 0.0 ) { float rc = capRadius( c.x, w, q, d.z ), k = clamp( 1.0 - r * r / ( rc * rc * 1.12 ), 0.0, 1.0 ), g = ( r - rc * 1.12 ) / ( rc * 0.30 ); k = k * k * ( 2.2 - 1.2 * k ); h += c.y * rc * ( 0.54 * k * ( 1.0 + 0.22 * ( ln3( q / rc * 1.7 + d.z * 23.0 ) - 0.5 ) ) - 0.05 * exp( - g * g ) ); }
	// the mouth: a lip and a hole, filled up as far as there is something in it
	vec2 bl = bloodAt( i, q, b.xyz, d.z ); h += bl.x;
	if ( c.w > 0.0 && bl.y < 1.0 ) { float hr = f.x * ( 1.0 + 0.5 * w ), g = ( r - hr * 1.45 ) / ( hr * 0.5 ); h += c.w * hr * ( 0.32 * exp( - g * g ) - 2.1 * ( 1.0 - 0.92 * BUMP( 4, i ).w ) * smoothstep( hr * 1.2, hr * 0.25, r ) ) * ( 1.0 - bl.y ); }
	if ( d.x > 0.0 ) { float g = ( r - d.y ) / 0.00055; h += - d.x * exp( - g * g ) + d.x * 0.55 * smoothstep( d.y, d.y * 0.2, r ); }
	// between two fingers it comes up in a fold, with small creases across
	if ( s.w > 0.0 ) {
		float al = dot( q, s.xyz ), ac = length( q - al * s.xyz ), wd = max( a.w * 0.9, 0.0022 ); h += s.w * wd * 0.56 * exp( - al * al / ( wd * wd * 1.5 ) - ac * ac / ( wd * wd * 2.6 ) );
		float cr = ln3( vec3( al * 2300.0 + 1.2 * ln3( q * 700.0 ), ac * 260.0, d.z * 9.0 ) ); h -= s.w * exp( - r * r / ( wd * wd * 2.6 ) ) * smoothstep( wd * 0.15, wd * 0.7, r ) * 0.00005 * smoothstep( 0.52, 0.86, cr );
	}
	return h;
}
float skinHeight( vec3 p ) {
	float h = 0.0, t; for ( int i = 0; i < 6; i ++ ) { if ( i >= uDents ) break; h += dentAt( i, p, t ); }
	#ifdef LOOK_FINE
		for ( int k = 0; k < 4; k ++ ) { int i = int( vSet[ k ] + 0.5 ); if ( i > 200 ) break; h += bumpHeight( i, p ); }
	#endif
	return h;
}
vec3 skinDrag( vec3 p ) { vec3 m = vec3( 0.0 ); for ( int i = 0; i < 6; i ++ ) { if ( i >= uDents ) break; vec3 q = p - uDentA[ i ].xyz; q -= clamp( dot( q, uDentB[ i ].xyz ), - uDentB[ i ].w, uDentB[ i ].w ) * uDentB[ i ].xyz; m += uDentC[ i ].xyz * exp( - dot( q, q ) / ( uDentA[ i ].w * uDentA[ i ].w * 1.56 ) ); } return m; }
`;

/** The surface moves: up and down along its normal, and sideways with a finger. */
export const SHAPE = /* glsl */`{
		#ifdef USE_SKINNING
			vec3 restP = ( bindMatrix * vec4( position, 1.0 ) ).xyz;
		#else
			vec3 restP = position;
		#endif
		vec3 up1 = normalize( objectNormal ); transformed += ( up1 * skinHeight( restP ) + uRestToMesh * skinDrag( restP ) ) * uUnit;
		#ifdef LOOK_THICK
			if ( uLays > 0.5 ) { vec4 lb = textureLod( tLayAB, vec3( uv * uReg.xy + uReg.zw, 1.0 ), 1.0 ); lb.g *= step( 0.0, peelSide( restP ) ); transformed += up1 * layH( lb, restP ) * uUnit; }
		#endif
	}`;

export const ALBEDO = /* glsl */`
	vec4 layA = texture( tLayAB, vec3( vSkinUv, 0.0 ) ) * skinIn, layB = texture( tLayAB, vec3( vSkinUv, 1.0 ) ) * skinIn, layC = texture( tLayCD, vec3( vSkinUv, 0.0 ) ) * skinIn, layD = texture( tLayCD, vec3( vSkinUv, 1.0 ) ) * skinIn;
	float foamK = 0.0, maskK = 0.0, maskDry = 0.0, bTaut = 0.0, bAo = 1.0, bWet = 0.0, bInside = 0.0, blanch = 0.0, beadK = 0.0, layNear = 0.0, bloedK = 0.0;
	{
		// dust and grease in the pores, colour of make-up
		float grain = ln3( vRest * 1500.0 ) * 0.6 + ln3( vRest * 4200.0 ) * 0.4;
		skinAlb *= mix( vec3( 1.0 ), vec3( 0.70, 0.62, 0.50 ), layC.r * smoothstep( 0.25, 0.75, grain ) );
		skinAlb = mix( skinAlb, layD.rgb / max( layD.a, 1e-3 ), layD.a * 0.92 );
		float t1, inflamed = 0.0, bCap = 0.0, duw = 0.0, bloedD = 0.0, veegK = 0.0;
		#ifdef LOOK_FINE
		for ( int n = 0; n < 4; n ++ ) {
			int i = int( vSet[ n ] + 0.5 ); if ( i > 200 ) break;
			vec4 a = BUMP( 0, i ), b = BUMP( 1, i ), c = BUMP( 2, i ), d = BUMP( 3, i ), e = BUMP( 4, i ), f = BUMP( 6, i ), g = BUMP( 7, i );
			vec3 q = vRest - a.xyz; q -= dot( q, b.xyz ) * b.xyz; float r = length( q ), w = ln3( q / a.w * 1.6 + d.z * 31.0 + 7.0 ) - 0.5, x = r / ( a.w * ( 1.0 + 0.42 * w ) );
			float blot = 0.78 + 0.44 * ln3( q / a.w * 2.3 + d.z * 11.0 ), infl = c.z * blot * ( exp( - x * x * 1.5 ) + 0.38 * exp( - x * x * 0.42 ) );
			inflamed = max( inflamed, infl ); bTaut = max( bTaut, d.w * max( 0.0, 1.0 - x * x ) );
			// deep under the skin: bluish red without a sharp edge; and the small mark that stays for a while
			skinAlb *= mix( vec3( 1.0 ), vec3( 0.86, 0.70, 0.78 ), f.z * exp( - x * x * 1.8 ) );
			skinAlb *= mix( vec3( 1.0 ), vec3( 0.86, 0.66, 0.60 ), g.x * exp( - r * r / ( 4.0 * f.x * f.x + 1e-9 ) ) );
			if ( c.y > 0.0 ) {
				float rc = capRadius( c.x, w, q, d.z ), on = min( 1.0, c.y * 1.4 ), k = smoothstep( rc * 1.06, rc * 0.30, r + rc * 0.22 * ( ln3( q / rc * 2.6 + d.z * 5.0 ) - 0.5 ) ) * on * e.w, mott = 0.88 + 0.20 * ln3( q * 5200.0 + d.z * 40.0 ), z = ( r - rc * 1.10 ) / ( rc * 0.20 );
				skinAlb *= mix( vec3( 1.0 ), vec3( 0.95, 0.66, 0.60 ), exp( - z * z ) * on * 0.55 );
				inflamed *= 1.0 - k; skinAlb = mix( skinAlb, e.rgb * mix( vec3( 0.98, 0.70, 0.58 ), vec3( 1.0 ), smoothstep( 0.25, 0.98, k ) ) * mott, k * 0.94 ); bTaut = max( bTaut, k ); bCap = max( bCap, k );
			}
			if ( f.y > 0.0 ) { // a hair rolled up under thin skin
				vec3 u = normalize( cross( b.xyz, vec3( 0.31, 0.90, 0.30 ) ) ); vec2 z = vec2( dot( q, u ), dot( q, cross( b.xyz, u ) ) ); float an = atan( z.y, z.x ) / 6.2831853, rr = length( z * vec2( 1.0, 1.5 ) + a.w * vec2( 0.10, 0.0 ) ) / a.w * ( 1.0 + 0.35 * ( ln3( q / a.w * 1.3 + d.z * 19.0 ) - 0.5 ) );
				// one flat loop, dark, a little blurred by the skin over it; it runs out at one end
				float line = abs( rr - ( 0.42 + 0.10 * an ) ), soft = 0.70 + 0.50 * ln3( q / a.w * 2.6 + d.z * 7.0 ), eind = smoothstep( -0.50, -0.34, an ); skinAlb *= mix( vec3( 1.0 ), vec3( 0.40, 0.34, 0.36 ), f.y * eind * min( 1.0, soft ) * ( 0.75 * exp( - line * line / 0.0030 ) + 0.25 * exp( - line * line / 0.020 ) ) );
			}
			if ( c.w > 0.0 ) {
				float hr = f.x * ( 1.0 + 0.5 * w ), hm = smoothstep( hr * 1.12, hr * 0.72, r ) * c.w, z = ( r - hr * 1.35 ) / ( hr * 0.45 ), speck = ln3( q * 9000.0 + d.z * 9.0 );
				skinAlb *= mix( vec3( 1.0 ), vec3( 0.93, 0.66, 0.60 ), exp( - z * z ) * c.w * 0.5 ); skinAlb = mix( skinAlb, mix( vec3( 0.30, 0.070, 0.050 ), e.rgb * ( 0.80 + 0.45 * speck ), e.w ), hm );
				bInside = max( bInside, hm ); bAo *= 1.0 - 0.72 * hm * ( 1.0 - e.w ); inflamed *= 1.0 - hm; bWet = max( bWet, hm * ( 1.0 - 0.6 * e.w ) );
			}
			bWet = max( bWet, f.w * exp( - r * r / ( a.w * a.w * 0.8 ) ) );
			// blood on her skin, and the thin smear that a pad leaves behind
			if ( g.y > 0.0 ) { vec2 bl = bloodAt( i, q, b.xyz, d.z ); if ( bl.y > bloedK ) { bloedK = bl.y; bloedD = bl.x; } }
			if ( g.z > 0.0 ) veegK = max( veegK, g.z * exp( - r * r / ( a.w * a.w * 0.62 ) ) * smoothstep( 0.30, 0.66, ln3( q * vec3( 900.0, 2100.0, 1500.0 ) + d.z * 13.0 ) * 0.6 + ln3( q * 4600.0 ) * 0.4 ) );
		}
		#endif
		for ( int i = 0; i < 6; i ++ ) { if ( i >= uDents ) break; dentAt( i, vRest, t1 ); vec3 qd = vRest - uDentA[ i ].xyz; blanch = max( blanch, max( t1, smoothstep( 0.0004, 0.0018, uDentC[ i ].w ) * smoothstep( uDentA[ i ].w * 1.62, uDentA[ i ].w * 1.02, length( qd ) ) ) ); float rs = ( length( qd ) - uDentA[ i ].w * 1.85 ) / ( uDentA[ i ].w * 0.42 ); duw = max( duw, smoothstep( 0.0006, 0.0024, uDentC[ i ].w ) * exp( - rs * rs ) ); }
		// where a finger touches: a narrow soft shadow, warm like all shadow on skin
		{ float kd = 1.0; for ( int i = 0; i < 6; i ++ ) { if ( i >= uKaps ) break; vec3 ka = uKapA[ i ].xyz, kb = uKapB[ i ].xyz - ka, kq = vRest - ka; kd = min( kd, length( kq - kb * clamp( dot( kq, kb ) / dot( kb, kb ), 0.0, 1.0 ) ) - uKapA[ i ].w ); } float kn = smoothstep( 0.0016, -0.0024, kd ), kw = exp( - max( kd + 0.0012, 0.0 ) / 0.0030 ); bAo *= 1.0 - 0.24 * kn - 0.06 * kw; layNear = uKaps > 0 ? exp( - max( kd, 0.0 ) / 0.0075 ) : 0.0; skinAlb *= mix( vec3( 1.0 ), vec3( 0.70, 0.46, 0.42 ), 0.30 * kn ); }
		// blood comes to the skin, or is pressed out of it. On dark skin the same blood shows less, and warmer.
		float flush = clamp( layA.b * ( 0.86 + 0.28 * ln3( vRest * 620.0 ) ) + inflamed + 0.16 * duw, 0.0, 1.35 ); vec3 blood = mix( vec3( 1.02, 0.50, 0.45 ), vec3( 0.98, 0.74, 0.70 ), smoothstep( 0.30, 0.08, dot( skinAlb, vec3( 0.333 ) ) ) );
		skinAlb *= pow( blood, vec3( flush * ( 1.0 - 0.85 * bInside ) ) );
		float pale = clamp( layA.a + blanch, 0.0, 1.0 ) * ( 1.0 - bInside ) * ( 1.0 - bCap ); skinAlb = mix( skinAlb, skinAlb * vec3( 1.05, 1.27, 1.24 ) + vec3( 0.008, 0.010, 0.004 ), pale * 0.92 );
		skinAlb *= mix( vec3( 1.0 ), vec3( 0.955, 0.915, 0.90 ), smoothstep( 0.0, 0.8, layA.r ) );                                                       // wet skin is a little deeper of colour
		if ( veegK > 0.0 ) skinAlb *= mix( vec3( 1.0 ), vec3( 0.80, 0.33, 0.29 ), veegK );
		if ( bloedK > 0.0 ) { // thin at the rim, where her skin shines through; deep and dark where it stands
			skinAlb = mix( skinAlb, mix( min( skinAlb, vec3( 0.55 ) ) * vec3( 0.58, 0.040, 0.034 ) + vec3( 0.060, 0.0012, 0.0012 ), vec3( 0.185, 0.0042, 0.0050 ), smoothstep( 0.00003, 0.00062, bloedD ) ), bloedK ); bAo = mix( bAo, 1.0, bloedK );
		}
		if ( uLays > 0.5 && layB.g > 0.004 ) { // the line where the mask lets go: fresh skin behind it
			float ps = peelSide( vRest ), pw = max( fwidth( ps ), 1.0e-5 ), on = smoothstep( - pw, pw, ps ), off = ( 1.0 - on ) * smoothstep( 0.06, 0.4, layB.g ); layC.a = max( layC.a, off * 0.85 ); skinAlb = mix( skinAlb, skinAlb * vec3( 1.03, 0.90, 0.87 ), off * 0.55 * exp( min( ps, 0.0 ) / 0.030 ) + off * 0.12 ); layB.g *= on; bWet = max( bWet, off * 0.10 );
		}
		skinAlb *= mix( vec3( 1.0 ), vec3( 1.035, 1.03, 1.02 ), layC.a );                     // rested, at the end
		if ( layC.g > 0.004 ) { float kr = smoothstep( 0.05, 0.42, layC.g + 0.30 * ( ln3( vRest * 520.0 ) - 0.5 ) * smoothstep( 0.0, 0.08, layC.g ) ); skinAlb = mix( skinAlb, vec3( 0.930, 0.905, 0.870 ) * ( 0.95 + 0.07 * ln3( vRest * 1700.0 ) ), kr * 0.82 ); }   // cream that is not rubbed in yet: white, uneven
		if ( uLays > 0.5 ) {
			float b1 = ln3( vRest * 1700.0 ), b2 = ln3( vRest * 4600.0 );
			foamK = smoothstep( 0.10, 0.40, layB.r + 0.34 * ( b1 - 0.5 ) * smoothstep( 0.0, 0.1, layB.r ) + 0.20 * ( b2 - 0.5 ) * smoothstep( 0.0, 0.1, layB.r ) ); skinAlb = mix( skinAlb, vec3( 0.905, 0.900, 0.885 ) * ( 0.90 + 0.14 * b2 + 0.05 * b1 ), foamK );
			if ( layB.g > 0.004 ) {
				float dw = textureLod( tLayAB, vec3( vSkinUv, 1.0 ), 5.5 ).g, dn = ln3( vRest * 95.0 ) * 0.7 + ln3( vRest * 330.0 ) * 0.3; maskDry = smoothstep( 0.0, 0.24, uMaskKind.y * 1.42 - 0.98 * smoothstep( 0.18, 0.62, dw ) - 0.18 * dn ); maskK = smoothstep( 0.05, 0.30, layB.g );
				vec3 mc = mix( uMaskWet, uMaskDry, maskDry ) * ( 0.94 + 0.12 * ln3( vRest * 2100.0 ) ); skinAlb = mix( skinAlb, mix( mc * mix( vec3( 1.0 ), skinAlb * 1.6, 0.35 * ( 1.0 - uMaskKind.z ) ), mc, smoothstep( 0.20, 0.55, layB.g ) ), maskK );
			}
			bInside *= 1.0 - max( foamK, maskK );
		}
	}`;

/** On taut or covered skin the pores disappear. */
export const PORE = /* glsl */`
		amount *= ( 1.0 - 0.92 * smoothstep( 0.1, 0.7, bTaut ) ) * ( 1.0 - 0.75 * smoothstep( 0.1, 0.8, layA.r ) ) * ( 1.0 - 0.5 * layC.g ) * ( 1.0 - max( foamK, maskK ) ) * ( 1.0 - bloedK );`;

export const NORMAL = /* glsl */`
	vec3 layCoatN = normalize( vNormal );
	{
		vec3 rn2 = normalize( vRestN ), T2 = normalize( cross( rn2, abs( rn2.y ) < 0.9 ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 ) ) ), B2 = cross( rn2, T2 );
		#ifdef LOOK_UVPASS
			const float E = 2.0e-4;
		#else
			const float E = 3.0e-5;
		#endif
		bool any1 = uDents > 0;
		#ifdef LOOK_FINE
			any1 = any1 || vSet.x < 200.0;
		#endif
		if ( any1 ) {
			float h0 = skinHeight( vRest ); vec3 gv = mat3( viewMatrix ) * uHeadRot * ( T2 * ( ( skinHeight( vRest + T2 * E ) - h0 ) / E ) + B2 * ( ( skinHeight( vRest + B2 * E ) - h0 ) / E ) );
			normal = normalize( normal - gv ); skinSoft = normalize( skinSoft - gv ); layCoatN = normalize( layCoatN - gv );
		}
		#ifndef LOOK_UVPASS
		{
			vec2 lux = dFdx( vSkinUv ), luy = dFdy( vSkinUv ); vec3 lpx = dFdx( vRest ), lpy = dFdy( vRest ), lsx = dFdx( - vViewPosition ), lsy = dFdy( - vViewPosition ); float lc = smoothstep( 0.02, 0.22, max( layB.r, layB.g ) );
			if ( uLays > 0.5 && lc > 0.0 ) {
				vec3 g0 = normalize( vNormal ), r1 = cross( lsy, g0 ), r2 = cross( g0, lsx ); float dt = dot( lsx, r1 ), h0 = layH( layB, vRest ); vec4 bx = textureGrad( tLayAB, vec3( vSkinUv + lux, 1.0 ), lux, luy ), by = textureGrad( tLayAB, vec3( vSkinUv + luy, 1.0 ), lux, luy );
				bx.g *= smoothstep( - 1.0e-5, 1.0e-5, peelSide( vRest + lpx ) ); by.g *= smoothstep( - 1.0e-5, 1.0e-5, peelSide( vRest + lpy ) );
				vec3 gr = sign( dt ) * ( clamp( layH( bx, vRest + lpx ) - h0, -4.0e-4, 4.0e-4 ) * r1 + clamp( layH( by, vRest + lpy ) - h0, -4.0e-4, 4.0e-4 ) * r2 ), ln1 = normalize( abs( dt ) * g0 - gr ); normal = normalize( mix( normal, ln1, lc ) ); skinSoft = normalize( mix( skinSoft, ln1, 0.7 * lc ) ); layCoatN = normalize( mix( layCoatN, ln1, lc ) );
			}
		}
		#endif
		// a film of water is never even: it stands in small swells, so the lamp breaks in it
		float wf = smoothstep( 0.03, 0.50, layA.r ) * ( 1.0 - max( foamK, maskK ) ); if ( wf > 0.01 ) { vec3 wp = vRest * 980.0, wn = vec3( ln3( wp ), ln3( wp + 31.7 ), ln3( wp + 67.3 ) ) - 0.5; wn += 0.45 * ( vec3( ln3( wp * 2.7 ), ln3( wp * 2.7 + 11.7 ), ln3( wp * 2.7 + 47.3 ) ) - 0.5 ); layCoatN = normalize( layCoatN + mat3( viewMatrix ) * uHeadRot * wn * 0.10 * wf );
			// here and there it draws together to a bead, hardly bigger than a pore
			vec3 bp = vRest * 760.0, bi = floor( bp ); float bh = lh( bi + 7.0 ), br = 0.10 + 0.13 * lh( bi + 19.0 ); vec3 bd = fract( bp ) - 0.5 - 0.42 * ( vec3( lh( bi + 3.0 ), lh( bi + 11.0 ), lh( bi + 29.0 ) ) - 0.5 ); float bl = length( bd ) / br; beadK = step( 0.80, bh ) * smoothstep( 1.0, 0.72, bl ) * smoothstep( 0.30, 0.75, layA.r ) * wf * clamp( 1.4 - 2.2 * fwidth( bl ), 0.0, 1.0 );
			if ( beadK > 0.0 ) layCoatN = normalize( layCoatN + mat3( viewMatrix ) * uHeadRot * bd / br * 1.1 * beadK ); }
	}`;

export const ROUGH = /* glsl */`
		roughnessFactor = mix( roughnessFactor, 0.33, bTaut * 0.55 ); roughnessFactor = mix( roughnessFactor, 0.37, 0.45 * smoothstep( 0.0, 0.8, layA.r ) ); roughnessFactor = mix( roughnessFactor, 0.36, layA.g * 0.6 ); roughnessFactor = mix( roughnessFactor, 0.78, foamK ); roughnessFactor = mix( roughnessFactor, mix( 0.34, 0.50, maskDry ), maskK ); roughnessFactor = mix( roughnessFactor, 0.30, bloedK );`;

/** The wet layer: its own mirror-like skin on top of the skin. */
export const COAT = /* glsl */`
	float cover1 = max( foamK, maskK ), dun = smoothstep( 0.0, 0.85, layA.r ) * ( 1.0 - cover1 ), film = max( smoothstep( 0.02, 0.55, bWet ) * ( 1.0 - cover1 ), beadK );   // dun: a wiped film, only a softer shine; film: what stands wet, a drop or the mouth of a spot
	film = max( film, bloedK * ( 1.0 - cover1 ) );
	material.clearcoat = clamp( max( film, 0.42 * dun ) + 0.55 * layA.g + 0.35 * layC.a + 0.62 * smoothstep( 0.35, 1.0, bTaut ), 0.0, 1.0 ); material.clearcoatRoughness = mix( mix( mix( 0.36, 0.24, layA.g ), 0.27, dun * ( 1.0 - layA.g ) ), 0.07, film ); material.clearcoatF0 = vec3( mix( 0.028, 0.02, film ) );
	material.clearcoat = mix( material.clearcoat, mix( 1.0, 0.30, maskDry ) * maskK, cover1 ); material.clearcoatRoughness = mix( material.clearcoatRoughness, mix( 0.10, 0.38, maskDry ), maskK ); material.specularColor = mix( material.specularColor, mix( vec3( 0.04 ), uMaskDry * 1.25, uMaskKind.z ), maskK );`;

export const COAT_NORMAL = /* glsl */`clearcoatNormal = normalize( mix( normal, layCoatN, 0.75 + 0.25 * max( foamK, maskK ) ) );`;
export const SPREAD = /* glsl */`
	// beside a finger light still comes in from all round and through the flesh: the shade stays soft and warm, never a smudge
	if ( layNear > 0.01 && skinIn > 0.5 ) { vec3 lr = max( texture2D( tWide, vSkinUv ).rgb, vec3( 1.0e-3 ) ); float ld = dot( spread, vec3( 0.333 ) ) / dot( lr, vec3( 0.333 ) ), lk = smoothstep( 0.02, 0.45, layNear ); if ( ld < 1.0 ) spread = mix( spread, spread * pow( max( ld, 0.12 ), - 0.80 ) * mix( vec3( 1.0 ), vec3( 1.02, 1.08, 1.50 ), 1.0 - ld ), lk ); }
	spread *= bAo; skinThrough *= ( 1.0 - max( foamK, maskK ) ) * ( 1.0 - 0.8 * bloedK );
	// in foam the light bounces from bubble to bubble: no hard shade; a mask is only itself
	if ( foamK > 0.0 && skinIn > 0.5 ) spread = mix( spread, sharp * 0.66 + vec3( dot( texture2D( tNarrow, vSkinUv ).rgb, vec3( 0.333 ) ) ) * 0.42, foamK ); spread = mix( spread, sharp, maskK );`;
/** A loupe lamp is a ring of light round the lens we look through: wet skin mirrors it, broken by every small swell. Oil and cream hardly do: there it would be a pale square. */
export const FINISH = /* glsl */`
	#ifdef USE_CLEARCOAT
	{
		float lr = acos( clamp( dot( reflect( - geometryViewDir, geometryClearcoatNormal ), geometryViewDir ), -1.0, 1.0 ) ), lw = 0.035 + 0.55 * material.clearcoatRoughness, lz = ( lr - 0.24 ) / lw;
		clearcoatSpecularDirect += vec3( 1.0, 0.97, 0.92 ) * uLoupe * exp( - lz * lz ) * ( ( 0.05 * film + 0.20 * beadK + 0.10 * bloedK + 0.03 * layA.g ) * ( 1.0 - cover1 ) + maskK * mix( 0.55, 0.10, maskDry ) );
	}
	#endif`;
