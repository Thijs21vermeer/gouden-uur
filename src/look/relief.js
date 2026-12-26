/*
 * The smallest things on her skin: the fine lines, the pores, small spots and vessels.
 *
 * What the eye expects at 5 cm: lines that cross each other and make long small diamonds of 0.3 to 0.6 mm, stretched along the
 * way the skin folds, very shallow; pores as the strongest thing on nose, inner cheeks and chin, hardly any at the temple, none
 * on the lids, where the lines are finer. Flesh blurs so small a relief in the colour; it shows in the gloss, that breaks up in points.
 *
 * Three small tiles are drawn once. On the face each patch of about 6 mm takes its own piece of them, turned to the way the skin
 * folds there, so nothing repeats and no two places are alike.
 */
import * as THREE from 'three';
import { Pass } from './util.js';
import { AANRAAK } from '../tel/telefoon.js';

const TILE = 0.012, SIZE = 1024;
// A phone: the patches run into each other over a narrower edge, so nearly every point reads one or two of them instead of three, and one side instead of two. The lines and pores themselves stay as they are.
const ZUINIG = AANRAAK;
const NOISE = /* glsl */`
in vec2 vUv; out vec4 o; const float N = ${SIZE}.0, MM = ${(TILE * 1000).toFixed(1)};
vec2 h2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
vec3 cell(vec2 uv, float n){ vec2 p=uv*n,i=floor(p),f=p-i; vec3 r=vec3(9.,9.,0.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),k=mod(i+g,n),c=h2(k)*0.86+0.07; float d=length(g+c-f);
    if(d<r.x){r.y=r.x;r.x=d;r.z=h2(k+17.).x;} else r.y=min(r.y,d); } return r; }
float vn(vec2 uv,float n){ vec2 p=uv*n,i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  #define H(a) h2(mod(i+a,n)).x
  return mix(mix(H(vec2(0)),H(vec2(1,0)),f.x),mix(H(vec2(0,1)),H(vec2(1)),f.x),f.y); }
// one family of furrows: wandering lines that come up and die out
float lines(vec2 uv, vec2 n, vec3 q, float wide){
  float s=dot(uv,n)+1.5*(vn(uv+q.x,9.)-.5)+.85*(vn(uv+q.y,21.)-.5)+.30*(vn(uv+q.z,53.)-.5), d=abs(fract(s)-.5), w=wide*(.7+.6*vn(uv+q.y+.5,17.));
  float x=(.5-d)/w; return exp(-x*x)*smoothstep(.16,.72,vn(uv+q.z+.3,11.)*.6+vn(uv+q.x+.7,26.)*.4); }
`;
const LINES = NOISE + /* glsl */`
float height(vec2 uv){   // in micrometres
  float a=lines(uv,vec2(12.,23.),vec3(.0,.21,.43),.20), b=lines(uv,vec2(-13.,22.),vec3(.61,.37,.11),.20), c=lines(uv,vec2(27.,4.),vec3(.83,.52,.29),.17), e=lines(uv,vec2(1.,15.),vec3(.17,.71,.93),.15);
  float net=1.-(1.-a)*(1.-.95*b)*(1.-.55*c)*(1.-.5*e);
  vec2 w=uv+.010*vec2(vn(uv,19.)-.5,vn(uv+.37,19.)-.5); vec3 v=cell(w,46.); float small=1.-smoothstep(.0,.20,v.y-v.x);
  return -30.*net-11.*small*(1.-.6*net)+12.*(vn(uv,37.)-.5)+22.*(vn(uv,7.)-.5)+14.*(vn(uv+.4,15.)-.5)+6.*(vn(uv,95.)-.5)+3.4*(vn(uv,170.)-.5)+1.7*(vn(uv,330.)-.5); }
void main(){ float e=1./N, k=1./(2.*MM*1000./N), h=height(vUv);
  vec2 g=vec2(height(vUv+vec2(e,0.))-height(vUv-vec2(e,0.)),height(vUv+vec2(0.,e))-height(vUv-vec2(0.,e)))*k; o=vec4(g,h/30.,dot(g,g)); }`;
const PORES = NOISE + /* glsl */`
vec4 pore(vec2 uv){ vec2 w=uv+.012*vec2(vn(uv,13.)-.5,vn(uv+.37,13.)-.5), p=w*15.,i=floor(p),f=p-i; vec4 r=vec4(0.,0.,0.,0.); float best=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),k=mod(i+g,15.),h=h2(k),c=h*.9+.05,z=h2(k+7.7); float an=z.x*3.14; vec2 q=g+c-f; q=vec2(cos(an)*q.x+sin(an)*q.y,(cos(an)*q.y-sin(an)*q.x)*(1.+1.1*z.x*z.y));
    float R=mix(.045,.17,z.y*z.y*z.y), d=length(q)/R; d*=.72+.56*vn(uv+z*.13,61.); float t=exp(-d*d*1.9)*(.45+.55*z.y), rim=exp(-(d-1.9)*(d-1.9)*4.); if(t+rim*.2>best){best=t+rim*.2; r=vec4(t,rim,h2(k+3.1).x,R);} } return r; }
float height(vec2 uv){ vec4 p=pore(uv); return -78.*p.x*(.4+p.w*5.)+4.*p.y; }
void main(){ float e=1./N, k=1./(2.*MM*1000./N); vec4 p=pore(vUv);
  o=vec4(vec2(height(vUv+vec2(e,0.))-height(vUv-vec2(e,0.)),height(vUv+vec2(0.,e))-height(vUv-vec2(0.,e)))*k,p.x,p.z); }`;
// x: creases of the lips, y: small vessels, z: uneven colour, w: small spots
const COLOUR = NOISE + /* glsl */`
float lip(vec2 uv){ vec2 w=uv+.006*vec2(vn(uv,24.)-.5,vn(uv+.37,24.)-.5); vec3 a=cell(w,74.),b=cell(w+.31,41.),p=cell(w+.11,30.); float size=mix(.10,.27,p.z*p.z);
  return smoothstep(.0,.22,a.y-a.x)*.32+smoothstep(.0,.3,b.y-b.x)*.30-(1.-smoothstep(size*.35,size*1.25,p.x))*mix(.35,1.,p.z)*.95+(vn(uv,150.)-.5)*.16+(vn(uv,12.)-.5)*.5; }
void main(){ float e=1./N; float l=(lip(vUv+vec2(e,0.))-lip(vUv-vec2(e,0.)))*LIPK+.5;
  float r=vn(vUv,8.)*.6+vn(vUv+.3,19.)*.3+vn(vUv+.6,41.)*.1, on=smoothstep(.56,.72,vn(vUv+.2,4.)), th=.018+.020*vn(vUv+.1,9.), v=(1.-smoothstep(th*.4,th*1.6,abs(r-.5)))*on;
  vec3 s=cell(vUv+.02*vec2(vn(vUv,11.)-.5,vn(vUv+.7,11.)-.5),11.); float sr=mix(.10,.30,fract(s.z*7.3)), spot=(1.-smoothstep(sr*.3,sr*1.2,s.x))*step(.62,s.z);
  o=vec4(l,v,vn(vUv,5.)*.42+vn(vUv+.4,12.)*.30+vn(vUv+.8,27.)*.18+vn(vUv+.15,61.)*.10,spot); }`;

const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
export class Relief {
  constructor(renderer, lipScale) {
    this.rt = new THREE.WebGLArrayRenderTarget(SIZE, SIZE, 3, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, colorSpace: THREE.NoColorSpace, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, anisotropy: ZUINIG ? 2 : 8, depthBuffer: false });
    const was = renderer.getRenderTarget(); [LINES, PORES, COLOUR.replace('LIPK', lipScale.toFixed(4))].forEach((f, i) => { const p = new Pass(f); renderer.setRenderTarget(this.rt, i); renderer.render(p.scene, flat); p.dispose(); }); renderer.setRenderTarget(was);
  }
  get texture() { return this.rt.texture; }
}

/** Before main(). fq: place on her face in eye distances from the middle between the eyes, x without its sign. */
export const RELIEF_HEAD = /* glsl */`
uniform sampler2DArray tRelief; uniform vec4 uSkinLook;
vec2 rgN = vec2( 0.0 ), rgP = vec2( 0.0 ); float rVar = 0.0, rFur = 0.0, rPore = 0.0;
vec2 rh( vec2 p ) { vec3 a = fract( p.xyx * vec3( 0.1031, 0.1030, 0.0973 ) ); a += dot( a, a.yzx + 33.33 ); return fract( ( a.xx + a.yz ) * a.zy ); }
void foldAdd( inout vec2 a, vec2 d, float w ) { d = normalize( d + 1e-5 ); a += w * vec2( d.x * d.x - d.y * d.y, 2.0 * d.x * d.y ); }
float lidAt( vec2 p ) { vec2 q = ( p - vec2( 0.50, 0.05 ) ) / vec2( 0.40, 0.25 ); return exp( - dot( q, q ) ); }
// the way the skin folds, seen from the front (p: x outward, y up)
vec2 foldFront( vec2 p ) {
	vec2 a = vec2( 0.2, 0.0 ), e = p - vec2( 0.5, 0.0 ); float r = length( e ) + 1e-3, side = smoothstep( 0.72, 0.98, p.x ) * exp( - p.y * p.y / 0.2 );
	a.x += 2.0 * smoothstep( 0.35, 0.70, p.y ); foldAdd( a, vec2( - e.y, e.x ), 3.0 * exp( - r * r / 0.17 ) * ( 1.0 - side ) ); foldAdd( a, e, 3.0 * side );
	foldAdd( a, vec2( 0.38, - 0.92 ), 2.2 * smoothstep( - 0.25, - 0.5, p.y ) * smoothstep( - 1.7, - 1.3, p.y ) * smoothstep( 0.24, 0.42, p.x ) ); a.x += 2.2 * smoothstep( 0.32, 0.2, p.x ) * smoothstep( - 0.95, - 0.8, p.y );
	foldAdd( a, vec2( 0.25 * p.x, - 1.0 ), 3.0 * smoothstep( 0.55, 0.4, p.x ) * smoothstep( - 0.82, - 0.92, p.y ) * smoothstep( - 1.36, - 1.2, p.y ) ); foldAdd( a, vec2( 1.0, 0.5 * p.x ), 2.0 * smoothstep( - 1.34, - 1.5, p.y ) );
	float t = 0.5 * atan( a.y, a.x ); return vec2( cos( t ), sin( t ) );
}
vec2 foldSide( vec2 p ) { vec2 a = vec2( 0.1, 0.0 ); a.x += 1.5 * smoothstep( - 0.35, 0.0, p.y ); foldAdd( a, vec2( 0.30, 0.95 ), 1.5 * smoothstep( - 0.2, - 0.5, p.y ) * smoothstep( - 2.2, - 1.9, p.y ) ); a.x += 2.0 * smoothstep( - 2.0, - 2.3, p.y ); float t = 0.5 * atan( a.y, a.x ); return vec2( cos( t ), sin( t ) ); }
/** One plane of the three. P: place in metres in that plane, w: its share, dens: which share of the pores is there. */
void reliefPlane( int plane, vec2 P, vec2 mid, float w, float dens ) {
	const float HEX = 0.0062; vec2 st = P / HEX, Px = dFdx( P ), Py = dFdy( P ), sk = vec2( st.x - 0.57735027 * st.y, 1.15470054 * st.y ), b = floor( sk ); vec3 t = vec3( sk - b, 0.0 ); t.z = 1.0 - t.x - t.y; float s = step( 0.0, - t.z ), s2 = 2.0 * s - 1.0;
	vec3 W = vec3( - t.z * s2, s - t.y * s2, s - t.x * s2 ); W = pow( max( W, 0.0 ), vec3( 6.0 ) ); W /= W.x + W.y + W.z; W = max( W - ${ZUINIG ? '0.22' : '0.05'}, 0.0 ); W *= w / ( W.x + W.y + W.z );
	for ( int i = 0; i < 3; i ++ ) {
		float k = W[ i ]; if ( k <= 0.0 ) continue; vec2 v = b + ( i == 0 ? vec2( s ) : i == 1 ? vec2( s, 1.0 - s ) : vec2( 1.0 - s, s ) ), c = vec2( v.x + 0.5 * v.y, v.y * 0.8660254 ) * HEX, r = rh( v + float( plane ) * 37.0 ), f = ( c - mid ) / uEyeGap, d; float fine = 1.0, along = 1.35;
		if ( plane == 2 ) { float g = f.x < 0.0 ? - 1.0 : 1.0; f.x = abs( f.x ); d = foldFront( f ); d.x *= g; float l = lidAt( f ); fine = 1.0 + 0.7 * l; along = mix( 1.35 + 0.35 * smoothstep( 0.4, 0.8, f.y ), 1.1, l ); } else d = plane == 0 ? foldSide( f ) : vec2( 1.0, 0.0 );
		float j = ( r.x - 0.5 ) * 0.7, cj = cos( j ), sj = sin( j ); d = vec2( d.x * cj - d.y * sj, d.x * sj + d.y * cj ); if ( r.y > 0.5 ) d = - d; vec2 n = vec2( - d.y, d.x );
		vec2 m = vec2( fine / along, fine ) / ${TILE.toFixed(4)}, off = r * 13.7, q = P - c;
		vec4 a = textureGrad( tRelief, vec3( vec2( dot( q, d ), dot( q, n ) ) * m + off, 0.0 ), vec2( dot( Px, d ), dot( Px, n ) ) * m, vec2( dot( Py, d ), dot( Py, n ) ) * m );
		rgN += k * ( d * a.x / along + n * a.y ); rVar += k * max( 0.0, a.w - dot( a.xy, a.xy ) ); rFur += k * a.z;
		if ( dens > 0.02 ) { const float M = 1.0 / ${TILE.toFixed(4)}; vec4 e = textureGrad( tRelief, vec3( vec2( dot( q, d ), dot( q, n ) ) * M + off.yx, 1.0 ), vec2( dot( Px, d ), dot( Px, n ) ) * M, vec2( dot( Py, d ), dot( Py, n ) ) * M ); float in1 = k * smoothstep( 1.0 - dens, 1.12 - dens, e.w ); rgP += in1 * ( d * e.x + n * e.y ); rPore += in1 * e.z; }
	}
}
`;

/** After the photo's own relief: adds ours to `normal` (the gloss sees all of it, the colour less). */
export const RELIEF_NORMAL = /* glsl */`
	float cavity = 1.0, poreRough = 0.0;
	#ifndef LOOK_UVPASS
	{
		vec3 rn = normalize( vRestN ), bw = pow( abs( rn ), vec3( 6.0 ) ); bw /= bw.x + bw.y + bw.z; bw = max( bw - ${ZUINIG ? '0.2' : '0.04'}, 0.0 ); bw /= bw.x + bw.y + bw.z;
		float mm = length( fwidth( vRest ) ) * 1000.0, amount = uPore * ( 1.0 - lidShut ), lid = lidAt( fq.xy ) * smoothstep( - 0.45, - 0.05, fq.z );
		float nose = gsum( fq, vec3( 0.0, - 0.62, 0.62 ), 0.40 ), cheekIn = gsum( fq, vec3( 0.46, - 0.66, 0.30 ), 0.36 ), chin = gsum( fq, vec3( 0.0, - 1.68, 0.40 ), 0.42 ), brow = smoothstep( 0.40, 0.75, fq.y ), temple = smoothstep( 0.82, 1.0, fq.x ) * smoothstep( - 0.6, - 0.25, fq.y ) * smoothstep( 0.95, 0.6, fq.y ), neck = smoothstep( - 2.05, - 2.35, fq.y );
		float dens = clamp( 0.24 + 0.85 * nose + 0.62 * cheekIn + 0.45 * chin + 0.30 * gsum( fq, vec3( 0.0, 0.35, 0.45 ), 0.34 ) + 0.10 * brow, 0.0, 1.0 ) * ( 1.0 - lid ) * ( 1.0 - 0.85 * temple ) * ( 1.0 - 0.8 * neck ) * ( 1.0 - lips );
		float net = uSkinLook.x * ( 0.80 + 0.25 * brow + 0.55 * neck - 0.30 * nose ) * ( 1.0 - 0.35 * lid ) * ( 1.0 - 0.9 * lips ), pit = uSkinLook.y * ( 0.50 + 0.75 * nose + 0.45 * cheekIn + 0.30 * chin );
		//@PORE
		vec3 g = vec3( 0.0 ), gp = vec3( 0.0 );
		if ( mm < 0.6 ) {
			if ( bw.x > 0.0 ) { rgN = rgP = vec2( 0.0 ); reliefPlane( 0, vRest.zy, uEyeMid.zy, bw.x, dens ); g.zy += rgN; gp.zy += rgP; }
			if ( bw.y > 0.0 ) { rgN = rgP = vec2( 0.0 ); reliefPlane( 1, vRest.xz, uEyeMid.xz, bw.y, dens ); g.xz += rgN; gp.xz += rgP; }
			if ( bw.z > 0.0 ) { rgN = rgP = vec2( 0.0 ); reliefPlane( 2, vRest.xy, uEyeMid.xy, bw.z, dens ); g.xy += rgN; gp.xy += rgP; }
		}
		g = ( g * net + gp * pit ) * amount;
		vec2 cuv = ( bw.z > 0.4 ? vRest.xy : bw.x > 0.4 ? vRest.zy : vRest.xz ) * 41.0; vec4 tone = texture( tRelief, vec3( cuv, 2.0 ) );
		// lips: long vertical creases instead of pores
		g.x += lips * ( texture( tRelief, vec3( vRest.x * 46.0, vRest.y * 7.0, 2.0 ) ).r - 0.5 ) * 1.5;
		g -= rn * dot( g, rn ); skinMicro = mat3( viewMatrix ) * uHeadRot * g;
		// a pore is a little darker and redder, the colour is never even, here and there a vessel or a small spot
		float dark = smoothstep( 0.30, 0.08, dot( skinAlb, vec3( 0.333 ) ) ), hole = clamp( rPore * ( 0.6 + 0.8 * nose + 0.3 * cheekIn ) * amount, 0.0, 1.0 ), un = ( tone.z - 0.5 ) * uSkinLook.z * ( 1.0 - lips );
		skinAlb *= 1.0 - hole * mix( vec3( 0.16, 0.34, 0.38 ), vec3( 0.36, 0.36, 0.34 ), dark );
		skinAlb *= vec3( 1.0 + 0.10 * un, 1.0 - 0.24 * un, 1.0 - 0.20 * un );
		skinAlb *= mix( vec3( 1.0 ), vec3( 0.97, 0.72, 0.72 ), tone.y * uSkinLook.w * ( 1.0 - 0.7 * dark ) * saturate( 1.4 * gsum( fq, vec3( 0.24, - 0.72, 0.45 ), 0.24 ) + 0.7 * gsum( fq, vec3( 0.72, - 0.60, 0.05 ), 0.30 ) + 0.25 * lid ) );
		skinAlb *= mix( vec3( 1.0 ), vec3( 0.88, 0.76, 0.68 ), tone.w * uSkinLook.w * 0.5 * ( 1.0 - lips ) * ( 1.0 - lid ) );
		cavity = clamp( 0.80 + 0.10 * rFur * net - 0.75 * hole, 0.2, 1.0 );
		// oil lies uneven, and slopes smaller than a pixel act as roughness
		poreRough = - 1.1 * un - 0.5 * hole; rVar *= net * net * amount * amount;
	}
	#endif
	skinSoft = normalize( mix( vRestView, normal, 0.94 ) ); normal = normalize( normal - skinMicro );`;
