import * as THREE from 'three';
import { Pass, makeRT } from '../look/util.js';

/*
 * The surface of the hand, drawn once at load on the graphics card into the hand's own texture space: height in millimetres
 * (skin net, knuckle folds, finger prints, veins, tendons, the skin round the nail), from that the slopes, and a second map
 * with redness, pigment, veins and dryness. Everything is worked out from the place on the hand in space, so there are no
 * seams, no photo and no repeating pattern, and age is one number.
 */
export const NOISE = /* glsl */`
uvec3 pcg(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
vec3 h33(ivec3 p){ return vec3(pcg(uvec3(p+4096)))*(1./4294967295.); }
float h11(float n){ return h33(ivec3(int(floor(n)),7,3)).x; }
float vn(vec3 p){ ivec3 i=ivec3(floor(p)); vec3 f=p-vec3(i); f=f*f*f*(f*(f*6.-15.)+10.);
  #define C(a,b,c) h33(i+ivec3(a,b,c)).x
  return mix(mix(mix(C(0,0,0),C(1,0,0),f.x),mix(C(0,1,0),C(1,1,0),f.x),f.y),mix(mix(C(0,0,1),C(1,0,1),f.x),mix(C(0,1,1),C(1,1,1),f.x),f.y),f.z)*2.-1.; }
float fbm(vec3 p){ return vn(p)*.53+vn(p*2.03+11.)*.27+vn(p*4.1+5.)*.13+vn(p*8.3+2.)*.07; }
vec3 cells(vec3 p){ ivec3 i=ivec3(floor(p)); vec3 f=p-vec3(i); vec3 r=vec3(9.,9.,0.);
  for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ ivec3 g=ivec3(x,y,z); vec3 h=h33(i+g); float d=distance(vec3(g)+h,f); if(d<r.x){ r.y=r.x; r.x=d; r.z=h.z; } else r.y=min(r.y,d); } return r; }`;

export const VERT = /* glsl */`out vec3 vP, vN; void main(){ vP = position*1000.; vN = normal; gl_Position = vec4(uv*2.-1., 0., 1.); }`;

export const FIELD = /* glsl */`
in vec3 vP, vN; uniform vec3 uJ[20], uD[5], uNo[5], uNx[5], uNy[5], uNz[5]; uniform vec4 uNs[5]; uniform vec4 uAge; uniform vec3 uLook2;
${NOISE}
// ---- where on the hand: finger, millimetres along it from the knuckle, millimetres round it, distance from the bone
struct Place { int f; float s, c, r, on; vec3 l, q; };     // l: length of the three bones; on: 1 on a finger, 0 on the hand
Place place(vec3 P){ Place o; float best=1e9, next=1e9; o.f=0; vec3 X=vec3(1.,0.,0.),D=vec3(0.,1.,0.),v=vec3(0.);
  for(int f=0;f<5;f++){ float s0=0., mine=1e9, was=best; for(int i=0;i<3;i++){ vec3 a=uJ[f*4+i], b=uJ[f*4+i+1], d=b-a; float L=length(d); d/=L; float t=dot(P-a,d), tc=clamp(t,i==0?-25.:0.,i==2?L+6.:L); vec3 q=P-a-tc*d; float m=length(q); mine=min(mine,m); if(m<best){ best=m; o.f=f; o.s=s0+tc; o.r=m; v=q; D=normalize(uD[f]-d*dot(uD[f],d)); X=cross(D,d); } s0+=L; } next=min(next,max(mine,was)); }
  vec3 a=uJ[o.f*4], b=uJ[o.f*4+1], c=uJ[o.f*4+2], d=uJ[o.f*4+3]; o.l=vec3(distance(a,b),distance(b,c),distance(c,d));
  o.c=atan(dot(v,X),dot(v,D))*o.r; o.q=vec3(dot(v,X),dot(v,D),o.s); o.on=smoothstep(-2.,16.,o.s+(o.f==0?8.:0.))*(1.-smoothstep(13.,17.,o.r))*smoothstep(0.,4.,next-best); return o; }   // where two fingers are equally near it belongs to neither, so that nothing jumps there
float nailD(int f, vec3 P, out vec2 at, out float h){ vec3 q=P-uNo[f]; float R=uNs[f].z, x=dot(q,uNx[f]), y=dot(q,uNy[f]), z=dot(q,uNz[f])+y*y/(2.*uNs[f].w)+R; at=vec2(atan(x,z)*R,y); h=length(vec2(x,z))-R;
  float W=R*asin(min(.98,uNs[f].x*.5/R)), r=W*.9; vec2 e=vec2(abs(at.x)-(W-r),(-uNs[f].y*.5+r)-y); return length(max(e,0.))+min(max(e.x,e.y),0.)-r; }
// ---- folds across a finger: every line has its own place, depth, length and a slightly wandering course
float folds(float f, float c, float gap, float reach, float seed, float wander, float width){
  float h=0., i0=floor(f/gap); for(int k=-1;k<=1;k++){ float i=i0+float(k); vec3 r=h33(ivec3(int(i),int(seed),17)), q=h33(ivec3(int(i),int(seed),91));
    float at=(i+.5+(r.x-.5)*.62)*gap, w=(vn(vec3(c*.16+r.y*40.,i*3.7,seed))*.75+vn(vec3(c*.55,i*5.1+9.,seed))*.25)*wander, mid=(r.y-.5)*reach*.7, len=reach*(.45+.75*q.x), a=mix(.35,1.,r.z)*(1.-smoothstep(len*.55,len,abs(c-mid)));
    float d=abs(f-at-w); float wd=width*(.75+.6*q.y); h-=a*(exp(-d*d/(wd*wd))*.75+.25*exp(-d*d/(wd*wd*7.))); } return h; }
vec2 bez(vec2 p, vec2 a, vec2 b){ vec2 d=b-a; float t=clamp(dot(p-a,d)/dot(d,d),0.,1.); return vec2(distance(p,a+t*d),t); }
// ---- veins on the back of the hand: a few winding branches; x: height 0..1, y: colour 0..1
vec2 veins(vec3 P){ vec2 p=P.xz+vec2(fbm(P*.055+3.),fbm(P*.06+21.))*vec2(5.5,3.5); float h=0.,c=0.;
  #define V(ax,ay,bx,by,w,s) { vec2 e=bez(p,vec2(ax,ay),vec2(bx,by)); float g=exp(-pow(e.x/(w),2.)); h=max(h,g*(s)); c=max(c,exp(-pow(e.x/((w)*1.7),2.))*(s)); }
  V(17.,84.,14.,62.,1.5,.7) V(14.,62.,20.,44.,1.7,.8) V(-2.,84.,3.,63.,1.4,.75) V(3.,63.,14.,58.,1.3,.6) V(3.,63.,-1.,40.,1.7,.95) V(-17.,82.,-12.,60.,1.5,.75) V(-12.,60.,-1.,40.,1.6,.85) V(-1.,40.,4.,14.,1.9,1.) V(20.,44.,19.,16.,1.6,.7) V(4.,14.,9.,-30.,1.9,.8) V(19.,16.,17.,-28.,1.5,.55) V(-30.,48.,-17.,18.,1.7,.75) V(-17.,18.,-13.,-36.,1.8,.75) V(9.,-30.,6.,-95.,1.9,.75) V(-13.,-36.,-9.,-95.,1.8,.65) V(20.,44.,3.,30.,1.1,.4)
  return vec2(h,c); }
float tendons(vec3 P){ float h=0.; for(int f=1;f<5;f++){ vec2 e=bez(P.xz,vec2(uJ[f*4].x*.10+2.,10.),uJ[f*4].xz); float k=exp(-pow(e.x/2.1,2.))*smoothstep(.05,.55,e.y)*(1.-smoothstep(.93,1.,e.y)*.7); h=max(h,k*(f==4?.75:1.)); } return h; }

// ---- finger prints: ridges run parallel to a height line of a phase; whorls and loops by finger
float prints(Place o, float palm, vec3 P){ vec3 a=uJ[o.f*4+2], b=uJ[o.f*4+3], Y=normalize(b-a), D=normalize(uD[o.f]-Y*dot(uD[o.f],Y)), X=cross(D,Y); float up=o.l.x+o.l.y+o.l.z*.60;
  vec3 k=P-(a+Y*o.l.z*.60-D*6.); vec3 p=vec3(dot(k,X),dot(k,Y),dot(k,D)); p+=vec3(vn(p*.17+float(o.f)*7.),vn(p*.17+float(o.f)*7.+3.),0.)*1.1;
  float loop=(o.f==2||o.f==4)?1.:-1., r; if(o.f==0||o.f==3) r=length(p*vec3(1.12,.82,1.)); else { vec3 d=normalize(vec3(loop*.62,-1.,0.)); r=length((p-d*clamp(dot(p,d),0.,30.))*vec3(1.1,.9,1.)); }
  float low=(up-o.s)*.95+abs(p.x)*.06, tipk=smoothstep(-9.5,-4.,p.y); float ph=mix(low+4.,r,tipk)/.47;
  for(int i=0;i<5;i++){ vec3 h=h33(ivec3(i,o.f,55)); vec2 m=(h.xy-.5)*vec2(11.,12.); ph+=(h.z>.5?1.:-1.)*atan(p.y-m.y,p.x-m.x)/6.2831853; }
  return sin(ph*6.2831853); }`;

const HEIGHT = /* glsl */`layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
${FIELD}
void main(){ vec3 P=vP, N=normalize(vN); float age=uAge.x, dry=uAge.y, thinS=uAge.z, man=uAge.w; Place o=place(P);
  int f=o.f; float half_=3.14159*o.r, pc=abs(o.c)/max(half_,1e-3);                                    // 0 middle of the back, 1 middle of the pad
  float onTip=smoothstep(o.l.x+o.l.y,o.l.x+o.l.y+5.,o.s);
  float palmF=smoothstep(mix(.64,.55,onTip),mix(.82,.72,onTip),pc+vn(P*.12)*.05)*smoothstep(.34,-.12,dot(N,normalize(uD[f]))), palmH=smoothstep(.05,-.45,N.y)*smoothstep(-16.,2.,P.z), palm=mix(palmH,palmF,o.on); if(f>0) palm*=mix(smoothstep(.45,-.08,N.y),smoothstep(-.55,-.95,N.y),smoothstep(o.l.x*1.05,o.l.x*.70,o.s));   // the web between the fingers is skin of the back, until it really looks down: with the fingers stretched on the cushion one looks right at its edge
 
  float s1=o.l.x, s2=o.l.x+o.l.y; float d1=o.s-s1, d2=o.s-s2, d0=o.s;
  vec2 na; float nh; float nd=nailD(f,P,na,nh); bool nearN=nh>-6.&&nh<5.&&abs(na.y)<24.; if(!nearN) nd=99.; float fold=nearN?(1.-smoothstep(2.5,5.5,nd)):0.; float beyond=smoothstep(uNs[f].y*.5-1.5,uNs[f].y*.5+1.,na.y); fold*=1.-beyond;
  // the net of fine lines: cells stretched across the finger, a coarse and a fine set
  vec3 qf=vec3(o.q.x*.82,o.q.y*.82,o.q.z*1.75), qh=vec3(P.x,P.y,P.z*1.12); vec3 wob=vec3(vn(P*.5),vn(P*.5+9.),vn(P*.5+17.))*.45;
  float net=0., netFine=0.; { vec3 a,b,c; if(o.on>.01){ a=cells(qf*.92+wob); b=cells(qf*1.95+wob*2.+31.); net+=o.on*(smoothstep(.0,.34,a.y-a.x)*.62+smoothstep(.0,.36,b.y-b.x)*.38+(a.z-.5)*.22); } if(o.on<.99){ a=cells(qh*.74+wob+50.); b=cells(qh*1.62+wob*2.+77.); net+=(1.-o.on)*(smoothstep(.0,.30,a.y-a.x)*.60+smoothstep(.0,.34,b.y-b.x)*.40+(a.z-.5)*.22); } c=cells(P*3.7); netFine=smoothstep(.0,.4,c.y-c.x); }
  float h=0.; float back=1.-palm; float lineK=mix(.75,1.9,age)*mix(1.,1.25,dry);
  h+=back*(net-.7)*mix(.074,.056,o.on)*lineK*(1.-.45*fold)*(1.-.65*onTip*smoothstep(.30,.55,pc)); h+=back*(netFine-.7)*.020*(1.+dry);
  h+=back*vn(P*vec3(.45,.45,.45))*.018+back*fbm(P*1.4+3.)*.012;
  // folds over the joints; they bow away from the middle of the knuckle
  float side=1.-smoothstep(.34,.62,pc), J1=0., J2=0.; { float cc=o.c*o.c, bow=max(1.-.0075*cc,.34); float th=f==0?1.:0.;
    float e1=d1/bow, m1=exp(-pow(abs(e1)/(8.2-th*6.),3.)); if(th<.5&&m1>.002){ float a=folds(e1+80.,o.c,1.62,11.5,float(f)*13.+1.,.70,.20), b=folds(e1+80.,o.c,.80,7.,float(f)*13.+2.,.45,.11); J1=m1*(a*.27+b*.12); h+=side*J1*lineK*.80*o.on; }
    float e2=d2/max(1.-.0085*cc,.36), m2=exp(-pow(abs(e2+.8)/(th>.5?5.6:4.2),4.)); if(m2>.002){ float a=folds(e2+80.,o.c,th>.5?1.55:1.30,8.,float(f)*13.+3.,.42,.155), b=folds(e2+80.,o.c,.72,5.,float(f)*13.+4.,.30,.09); J2=m2*(a*(th>.5?.24:.165)+b*.075); h+=side*J2*lineK*.86*o.on; }
    // short, shallow lines between the joints
    float mid=(1.-m1)*(1.-m2); h+=side*o.on*mid*folds(o.s+90.,o.c,1.05,3.8,float(f)*13.+5.,.35,.10)*.030*lineK;
  }
  { // the knuckles of the hand itself: slack skin in shallow folds, best seen on older hands
    for(int k=1;k<5;k++){ vec3 a=P-uJ[k*4]; float g=exp(-(a.x*a.x*.010+pow(a.z+1.5,2.)*.009))*smoothstep(.1,.6,N.y); if(g>.01) h+=g*folds((a.z+80.)/max(1.-.0035*a.x*a.x,.4),a.x,1.9,8.,float(k)*7.+90.,.7,.22)*.075*lineK*(1.-o.on*.6); } }
  // palm side: ridges, and the three creases of every finger
  if(palm>.01){ float rid; if(o.on>.35||o.s>0.) rid=prints(o,palm,P); else { vec2 p=P.xz+vec2(vn(P*.05),vn(P*.05+7.))*7.; rid=sin((p.y*.8+p.x*.55+3.*sin(p.x*.07))/.52*6.28318); }
    h+=palm*rid*mix(.008,.021,o.on*onTip)*mix(mix(.25,1.,smoothstep(.72,.92,pc)),1.,max(1.-o.on,smoothstep(o.l.x+o.l.y+o.l.z*.35,o.l.x+o.l.y+o.l.z*.8,o.s)))*(.75+.5*vn(P*.7)); h+=palm*vn(P*.8)*.02;
    float cr=0., cp=o.c>0.?o.c-half_:o.c+half_; float wv=vn(vec3(cp*.22,float(f),3.))*.7; for(int k=0;k<3;k++){ float at=k==0?(f==0?-3.:s1*.44):k==1?s1:s2; float dd=o.s-at-wv-float(k==0?1:0)*.02*cp*cp; cr+=exp(-pow(dd/.42,2.))*.75+(k<2?exp(-pow((dd-1.9-.4*wv)/.28,2.))*.38:0.); } h-=palm*o.on*cr*.26*(f>0?smoothstep(-.1,-.6,N.y)*smoothstep(.56,.76,pc):1.);
    if(o.on<.8){ vec2 p=P.xz+vec2(vn(P*.07),vn(P*.07+5.))*2.; float l=0.; vec2 e=bez(p,vec2(27.,66.),vec2(2.,76.)); l+=exp(-pow(e.x/.5,2.)); e=bez(p,vec2(2.,76.),vec2(-9.,86.)); l+=exp(-pow(e.x/.5,2.)); e=bez(p,vec2(-30.,66.),vec2(4.,56.)); l+=exp(-pow(e.x/.5,2.)); e=bez(p,vec2(4.,56.),vec2(26.,42.)); l+=exp(-pow(e.x/.45,2.))*.8; e=bez(p,vec2(-30.,64.),vec2(-8.,44.)); l+=exp(-pow(e.x/.55,2.)); e=bez(p,vec2(-8.,44.),vec2(-3.,10.)); l+=exp(-pow(e.x/.55,2.)); h-=palmH*(1.-o.on)*min(l,1.)*.34; } }
  // wrist lines on the palm side
  { float w=smoothstep(.1,-.5,N.y)*exp(-pow((P.z+2.)/9.,4.)); if(w>.01) h+=w*folds(P.z+100.,P.x,5.2,26.,201.,1.3,.30)*.20; }
  // what lies under the skin
  float topH=smoothstep(.15,.65,N.y)*(1.-smoothstep(-6.,10.,o.s)*o.on), arm=smoothstep(.0,.5,N.y); vec2 ve=veins(P)*mix(topH*(1.-smoothstep(58.,74.,P.z)),arm,smoothstep(12.,-12.,P.z)); float tn=tendons(P)*smoothstep(.2,.7,N.y);
  h+=ve.x*mix(.34,1.20,max(thinS*thinS,man*.6)); h+=tn*mix(.66,1.60,thinS*thinS);
  { float g=0.; for(int k=1;k<5;k++){ vec3 a=P-uJ[k*4]; g=max(g,exp(-dot(a.xz,a.xz)*.018)); } h+=g*smoothstep(.2,.7,N.y)*mix(.25,.8,thinS); }
  // round the nail: the fold is smoother, finely wrinkled along its length, dry at the very edge
  if(nearN&&nd>-1.&&nd<6.){ float along=atan(na.x,-na.y-uNs[f].y*.5+9.)*8.; h+=fold*(1.-palm)*(folds(nd*1.0+40.,along,.62,4.5,float(f)*3.+300.,.22,.10)*.026+vn(vec3(along*1.6,nd*.9,float(f)))*.012); h+=(1.-smoothstep(.0,.8,nd))*(1.-beyond)*vn(vec3(along*3.3,nd*2.5,4.))*.03; }
  // pores and hair roots: small and sparse
  { vec3 c=cells(P*.62+91.); float pit=(1.-smoothstep(.04,.17,c.x))*step(.35,c.z); h-=pit*back*(1.-fold)*.030*(1.+man); }
  float t=.5*(length(dFdx(P))+length(dFdy(P)));

  // ---- colour: x red, y pigment, z vein, w shine (all .5 = as the tone says)
  float red=fbm(P*.11+40.)*.34+fbm(P*.45+3.)*.22+vn(P*1.7)*.05, pig=fbm(P*.10+80.)*.26+fbm(P*.38+9.)*.22+vn(P*1.3+4.)*.06;
  float k1=exp(-pow(d1/6.4,2.))*(f==0?0.:1.), k2=exp(-pow((d2+.5)/5.2,2.)), k0=0.; for(int k=1;k<5;k++){ vec3 a=P-uJ[k*4]; k0=max(k0,exp(-dot(a.xz,a.xz)*.0085)); }
  red+=back*(1.-fold)*(fbm(P*.050+11.)*.62+fbm(P*.17+22.)*.34); pig+=back*(1.-fold)*(fbm(P*.055+33.)*.42+fbm(P*.2+44.)*.20);   // blotches that are still seen at arm's length
  red+=side*o.on*(k1*.50+k2*.36)+k0*.62*(1.-palm); red+=onTip*(.26+.10*palm)*o.on; red+=palm*(.18+.40*fbm(P*.18+60.)); red+=fold*.34+exp(-pow((nd-.5)/.8,2.))*(nearN?1.:0.)*(1.-beyond)*.22;
  float dip=clamp(-h*6.,0.,1.); red+=dip*.30*back; pig+=dip*.20;
  pig+=side*o.on*(k1*.62+k2*.50)+k0*.34*(1.-palm); pig-=palm*1.35; pig+=fold*.12; pig-=smoothstep(.45,.75,net)*.05*back;
  { vec3 c=cells(P*.30+13.), d=cells(P*.11+70.), e=cells(P*.62+29.); float fr=(1.-smoothstep(.10,.26,c.x+vn(P*2.)*.05))*step(.45,c.z)*uLook2.x+(1.-smoothstep(.08,.24,e.x+vn(P*3.)*.05))*step(.55,e.z)*.6*uLook2.x; float ag=(1.-smoothstep(.10,.21+.12*d.z,d.x+vn(P*.9)*.05+vn(P*2.3)*.03))*step(.38,d.z)*smoothstep(.35,.9,age); pig+=back*(fr*.9+ag*2.0); }
  float shine=back*(net-.7)*.35+vn(P*.3+5.)*.25+palm*.1-fold*.05+dry*.2;
  o0=vec4(h,t,palm,1.); o1=vec4(red*.35+.5,pig*.35+.5,clamp(ve.y*mix(.8,1.,thinS),0.,1.),shine*.5+.5); }`;

const GROW = /* glsl */`in vec2 vUv; layout(location=0) out vec4 a; layout(location=1) out vec4 b; uniform sampler2D tA,tB;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy); a=texelFetch(tA,p,0); b=texelFetch(tB,p,0); if(a.a>.5) return; vec4 s=vec4(0.),u=vec4(0.); float w=0.; for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ ivec2 q=p+ivec2(x,y); if(any(lessThan(q,ivec2(0)))||any(greaterThanEqual(q,textureSize(tA,0)))) continue; vec4 e=texelFetch(tA,q,0); if(e.a>.25){ float k=1./(float(x*x+y*y)+.3); s+=e*k; u+=texelFetch(tB,q,0)*k; w+=k; } } if(w>0.){ a=vec4(s.xyz/w,.45); b=u/w; } }`;
const SLOPE = /* glsl */`in vec2 vUv; out vec4 o; uniform sampler2D tA; uniform float uGain; uniform vec2 uOff;
vec4 T(ivec2 p){ return texelFetch(tA,clamp(p,ivec2(0),textureSize(tA,0)-1),0); }
float D(ivec2 p,ivec2 d,float c){ vec4 a=T(p+d), b=T(p-d); bool A=a.a>.5, B=b.a>.5; return A&&B?(a.x-b.x)*.5:A?a.x-c:B?c-b.x:0.; }  // only over what was really drawn, so that no line shows where the map is cut open
vec3 G(ivec2 p){ vec4 c=T(p); float t=max(c.y,.02), m=0., w=0.; vec2 g=vec2(D(p,ivec2(1,0),c.x),D(p,ivec2(0,1),c.x))/t*uGain;
  for(int y=-3;y<=3;y++)for(int x=-3;x<=3;x++){ float k=exp(-float(x*x+y*y)*.12); vec4 e=T(p+ivec2(x,y)*2); m+=(e.a>.2?e.x:c.x)*k; w+=k; } return vec3(clamp(g/sqrt(1.+dot(g,g))*.5+.5,0.,1.),clamp((c.x-m/w)*9.+.7,0.,1.)); }
void main(){ ivec2 p=ivec2(gl_FragCoord.xy)-ivec2(uOff); vec4 c=T(p); if(c.a>.5){ o=vec4(G(p),c.z); return; }
  vec4 s=vec4(0.); float w=0.; if(c.a>.2) for(int y=-4;y<=4;y++)for(int x=-4;x<=4;x++){ ivec2 q=p+ivec2(x,y); vec4 e=T(q); if(e.a>.5){ float k=1./pow(float(x*x+y*y),2.); s+=vec4(G(q),e.z)*k; w+=k; } } o=w>0.?s/w:vec4(.5,.5,.7,.5); }`;

const V3 = a => new THREE.Vector3(...a);
export function fieldUniforms(info) {
  const J = info.joints.base, N = info.nails.base, u = { uJ: { value: [] }, uD: { value: [] }, uNo: { value: [] }, uNx: { value: [] }, uNy: { value: [] }, uNz: { value: [] }, uNs: { value: [] } };
  for (let f = 1; f <= 5; f++) { for (let i = 1; i <= 4; i++) u.uJ.value.push(V3(J[`${f}${i}`]).multiplyScalar(1000)); u.uD.value.push(V3(info.dorsal[f])); const n = N[f]; u.uNo.value.push(V3(n.o).multiplyScalar(1000)); u.uNx.value.push(V3(n.x)); u.uNy.value.push(V3(n.y)); u.uNz.value.push(V3(n.z)); u.uNs.value.push(new THREE.Vector4(n.w * 1000, n.L * 1000, n.R * 1000, n.RL * 1000)); }
  return u;
}

/*
 * The maps are drawn in tiles, one a frame. All at once was one command of 4096 x 4096 heavy pixels with 400 MB of scratch memory,
 * and WebKit then throws the whole graphics context away. A tile needs EDGE more pixels on every side: closing the edges looks 3 x 2 away, the slopes 10.
 */
const EDGE = 20, frame = () => new Promise(r => { let done = false; const f = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 60); });
/** settings: age 0..1, dry 0..1, thin 0..1 (how much veins and tendons show), man 0..1, freckles 0..1. Returns { detail, tint } textures, empty until bake() has run. */
export function bakeSkin(renderer, geometry, info, { age = 0.15, dry = 0.2, thin = 0.3, man = 0, freckles = 0, gain = 1, size = 4096 } = {}) {
  const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: HEIGHT, uniforms: { ...fieldUniforms(info), uAge: { value: new THREE.Vector4(age, dry, thin, man) }, uLook2: { value: new THREE.Vector3(freckles, 0, 0) } }, side: THREE.DoubleSide, depthTest: false, depthWrite: false });
  return drawMaps(renderer, geometry, mat, size, gain);
}
/** Draws height and colour with `mat` in the texture space of the hand, closes the edges and works out the slopes. `await maps.bake(progress)` does the work. */
export function drawMaps(renderer, geometry, mat, size, gain = 1, tile = 512) {
  const fine = { type: THREE.UnsignedByteType, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 }, detail = makeRT(size, size, fine), tint = makeRT(size >> 1, size >> 1, fine); let dead = false;
  /** Everything that touches the renderer happens between two frames of the game and leaves it as it was. */
  const clean = work => { const old = renderer.getRenderTarget(), col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha(), auto = renderer.autoClear, sm = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.autoClear = false; renderer.setClearColor(0, 0); try { work(); } finally { renderer.setRenderTarget(old); renderer.setClearColor(col, al); renderer.autoClear = auto; renderer.shadowMap.autoUpdate = sm; } };
  async function bake(progress, look) {
    const T = tile + 2 * EDGE, opt = { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, count: 2 }, A = makeRT(T, T, opt), B = makeRT(T, T, opt); A.textures[1].type = B.textures[1].type = THREE.UnsignedByteType;
    const scene = new THREE.Scene(), mesh = new THREE.Mesh(geometry, mat), cam = new THREE.Camera(); mesh.frustumCulled = false; scene.add(mesh);
    const grow = new Pass(GROW, { tA: null, tB: null }), slope = new Pass(SLOPE, { tA: null, uGain: gain, uOff: new THREE.Vector2() });
    const half = new Pass(`in vec2 vUv; out vec4 o; uniform sampler2D tB; uniform vec2 uOff; void main(){ ivec2 p=ivec2(gl_FragCoord.xy)*2-ivec2(uOff); o=(texelFetch(tB,p,0)+texelFetch(tB,p+ivec2(1,0),0)+texelFetch(tB,p+ivec2(0,1),0)+texelFetch(tB,p+ivec2(1,1),0))*.25; }`, { tB: null, uOff: new THREE.Vector2() });
    const n = Math.ceil(size / tile), used = tiles(geometry, n, EDGE / size), todo = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (used[y * n + x]) todo.push([x * tile, y * tile]);
    try {
      // the programs are built beside the game, not during the first tile
      const built = []; clean(() => { for (const [s, c, t] of [[scene, cam, A], [grow.scene, grow.cam, B], [slope.scene, slope.cam, detail], [half.scene, half.cam, tint]]) { renderer.setRenderTarget(t); built.push(renderer.compileAsync(s, c)); } }); await Promise.race([Promise.all(built), new Promise(r => setTimeout(r, 6000))]); if (dead) return;
      clean(() => { for (const t of [B, tint]) { renderer.setRenderTarget(t); renderer.clear(true, false, false); } slope.render(renderer, detail, { tA: B.textures[0] }); });   // where nothing is drawn: flat
      for (let i = 0; i < todo.length; i++) {
        await frame(); if (dead) return; const [x, y] = todo[i], off = [x - EDGE, y - EDGE], last = i === todo.length - 1;
        clean(() => {
          A.viewport.set(-off[0], -off[1], size, size); renderer.setRenderTarget(A); renderer.clear(true, false, false); renderer.render(scene, cam); A.viewport.set(0, 0, T, T);
          grow.render(renderer, B, { tA: A.textures[0], tB: A.textures[1] }); grow.render(renderer, A, { tA: B.textures[0], tB: B.textures[1] }); grow.render(renderer, B, { tA: A.textures[0], tB: A.textures[1] });
          detail.texture.generateMipmaps = tint.texture.generateMipmaps = last;
          detail.viewport.set(x, y, tile, tile); slope.uniforms.uOff.value.set(...off); slope.render(renderer, detail, { tA: B.textures[0] });
          tint.viewport.set(x >> 1, y >> 1, tile >> 1, tile >> 1); half.uniforms.uOff.value.set(...off); half.render(renderer, tint, { tB: B.textures[1] });
        });
        renderer.getContext().flush(); look?.(i, todo.length); progress?.((i + 1) / todo.length);
      }
      detail.viewport.set(0, 0, size, size); tint.viewport.set(0, 0, size >> 1, size >> 1);
    } finally { A.dispose(); B.dispose(); mat.dispose(); grow.dispose(); slope.dispose(); half.dispose(); }
  }
  return { detail, tint, bake, dispose() { dead = true; detail.dispose(); tint.dispose(); } };
}
/** Which tiles hold a piece of the hand: the rest stays empty. */
function tiles(g, n, edge) {
  const uv = g.attributes.uv, ix = g.index, out = new Uint8Array(n * n), m = ix ? ix.count : uv.count; for (let t = 0; t < m; t += 3) { let a = 9, b = 9, c = -9, d = -9; for (let k = 0; k < 3; k++) { const i = ix ? ix.getX(t + k) : t + k, u = uv.getX(i), v = uv.getY(i); a = Math.min(a, u); b = Math.min(b, v); c = Math.max(c, u); d = Math.max(d, v); } const lim = q => Math.min(n - 1, Math.max(0, Math.floor(q * n))); for (let y = lim(b - edge); y <= lim(d + edge); y++) for (let x = lim(a - edge); x <= lim(c + edge); x++) out[y * n + x] = 1; } return out;
}
