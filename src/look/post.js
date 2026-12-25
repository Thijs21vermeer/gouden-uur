import * as THREE from 'three';
import { Pass, makeRT, sceneRT, HDR_OUT } from './util.js';
import { AANRAAK } from '../tel/telefoon.js';

const HALF = /* glsl */`
${HDR_OUT}
// half size: colour, and in alpha how far out of focus (background only; the client stays crisp)
in vec2 vUv; out vec4 o; uniform sampler2D tC; uniform highp sampler2D tD; uniform vec2 uT; uniform vec4 uCam; uniform vec3 uDof;
float lin(float d){ return uCam.x*uCam.y/(uCam.y-d*(uCam.y-uCam.x)); }
void main(){ vec4 c=vec4(0.); float z=1e9, keep=0.;
  for(int i=0;i<4;i++){ vec2 q=vUv+(vec2(i&1,i>>1)-.5)*uT; vec4 s=texture(tC,q); s.rgb=hdrOut(s.rgb); c+=vec4(s.rgb,1.)/(1.+max(s.r,max(s.g,s.b))*.25); z=min(z,lin(texture(tD,q).r)); keep=max(keep,1.-s.a); }
  o=vec4(c.rgb/c.a, clamp((z-uDof.x)/(uDof.y-uDof.x),0.,1.)*(keep>.5?0.:1.)); }`;
const BOKEH = /* glsl */`
in vec2 vUv; out vec4 o; uniform sampler2D tC; uniform vec2 uT; uniform float uR;
void main(){ vec4 c=texture(tC,vUv); vec3 s=c.rgb*(.02+c.a); float w=.02+c.a; float a=6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  if(c.a<.004){ float m=0.; for(int i=0;i<4;i++) m+=texture(tC,vUv+(vec2(i&1,i>>1)*2.-1.)*uT*uR*.6).a; if(m<.01){ o=c; return; } }
  for(int i=0;i<20;i++){ float r=sqrt((float(i)+.5)/20.)*uR, t=float(i)*2.3999632+a; vec4 q=texture(tC,vUv+r*vec2(cos(t),sin(t))*uT); float k=q.a*smoothstep(r-1.5,r+.5,q.a*uR+1.); s+=q.rgb*k; w+=k; }
  o=vec4(s/w,c.a); }`;
const SOFTEN = /* glsl */`in vec2 vUv; out vec4 o; uniform sampler2D tC; uniform vec2 uT;
void main(){ vec4 c=texture(tC,vUv); vec4 s=vec4(c.rgb,1.)*(.05+c.a); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec4 q=texture(tC,vUv+vec2(x,y)*uT*1.4); s+=vec4(q.rgb,1.)*q.a; } o=vec4(s.rgb/s.a,c.a); }`;
// The reveal looks over her shoulder: her real hair hangs half a metre from the lens and her reflection is three metres away.
// Whatever is nearer than uZ goes out of focus, over the picture behind it. Three steps at half size: what is near, that
// spread out, and the picture behind it carried on underneath the edge.
const NEAR = /* glsl */`
in vec2 vUv; out vec4 o; uniform sampler2D tC; uniform highp sampler2D tD; uniform vec2 uT; uniform vec4 uCam; uniform float uZ;
float lin(float d){ return uCam.x*uCam.y/(uCam.y-d*(uCam.y-uCam.x)); }
void main(){ vec3 a=vec3(0.), b=a; float n=0.; for(int i=0;i<4;i++){ vec2 q=vUv+(vec2(i&1,i>>1)-.5)*uT; vec3 c=texture(tC,q).rgb; if(lin(texture(tD,q).r)<uZ){ a+=c; n+=1.; } else b+=c; }
  o=n>1.5?vec4(a/n,1.):vec4(b/(4.-n),0.); }`;
const SPREAD = /* glsl */`in vec2 vUv; out vec4 o; uniform sampler2D tC; uniform vec2 uT; uniform float uR,uBack;
void main(){ vec4 s=vec4(0.); float a=6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  for(int i=0;i<28;i++){ float r=sqrt((float(i)+.5)/28.)*uR, t=float(i)*2.3999632+a; vec4 q=texture(tC,vUv+r*vec2(cos(t),sin(t))*uT); float k=uBack>.5?1.-q.a+.0005:q.a; s+=vec4(q.rgb*k,k); }
  o=uBack>.5?vec4(s.rgb/s.a,1.):s/28.; }`;
const DOWN = /* glsl */`in vec2 vUv; out vec4 o; uniform sampler2D tC; uniform vec2 uT; uniform float uCut;
void main(){ vec3 s=vec3(0.); float w=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 c=texture(tC,vUv+vec2(x,y)*uT).rgb; float k=(2.-abs(float(x)))*(2.-abs(float(y))); if(uCut>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(uCut,uCut*2.5,l); k/=1.+l*.2; } s+=c*k; w+=k; } o=vec4(s/w,1.); }`;
// without background blur: the bright spots straight from the full picture, the same places the half size one would give
const BRIGHT = /* glsl */`
${HDR_OUT}
in vec2 vUv; out vec4 o; uniform sampler2D tC; uniform vec2 uT; uniform float uCut;
void main(){ vec3 s=vec3(0.); float w=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 c=hdrOut(texture(tC,vUv+vec2(x,y)*uT*2.).rgb); float k=(2.-abs(float(x)))*(2.-abs(float(y))), l=max(c.r,max(c.g,c.b)); c*=smoothstep(uCut,uCut*2.5,l); k/=1.+l*.2; s+=c*k; w+=k; } o=vec4(s/w,1.); }`;
const UP = /* glsl */`in vec2 vUv; out vec4 o; uniform sampler2D tC,tB; uniform vec2 uT;
void main(){ vec3 s=texture(tC,vUv).rgb*4.; for(int i=0;i<4;i++){ vec2 d=vec2(i&1,i>>1)*2.-1.; s+=texture(tC,vUv+d*uT*.75).rgb*2.; s+=texture(tC,vUv+vec2(i<2?d.x*0.+(i==0?1.:-1.):0.,i>=2?(i==2?1.:-1.):0.)*uT*1.5).rgb; } o=vec4(s/16.*.62+texture(tB,vUv).rgb,1.); }`;
const FINAL = /* glsl */`
${HDR_OUT}
in vec2 vUv; out vec4 o; uniform sampler2D tC,tF,tB; uniform highp sampler2D tD; uniform vec2 uT; uniform vec4 uCam; uniform vec3 uDof; uniform float uExp,uBloom,uTime,uMode,uVig,uGrain,uBlur,uNear,uZ; uniform sampler2D tN; uniform vec3 uGain; uniform float uSat,uCon,uPureK,uStrand;
// Hairs are about as wide as a pixel, and four samples cannot tell how much of a pixel they cover: against a bright window
// they fall apart into loose white dots. Three small repairs, only where the picture has such hard contrasts:
// a pixel unlike all eight neighbours joins them; along a strand (the direction in which the picture changes least) the
// pixels are averaged, so it flows and keeps its edge; and a pixel that is half hair, half window gets the tone halfway
// on the screen, where averaging the light itself would make it nearly white. Even surfaces such as skin stay as they are.
vec3 along(vec3 c){
  const vec3 W=vec3(.3,.59,.11); float l=dot(c,W), best=9., most=0., lo=9., hi=-1.; vec2 dir=vec2(0.); vec3 mean=c, cl=c, ch=c;
  const vec2 D[4]=vec2[4](vec2(0.,1.),vec2(1.,0.),vec2(1.,1.),vec2(-1.,1.));
  for(int i=0;i<4;i++){ vec3 a=texture(tC,vUv+D[i]*uT).rgb, b=texture(tC,vUv-D[i]*uT).rgb; float la=dot(a,W), lb=dot(b,W), d=abs(la-lb)+abs(la+lb-2.*l)*.5; if(d<best){ best=d; dir=D[i]; mean=(a+b)*.5; } most=max(most,d);
    if(la<lo){ lo=la; cl=a; } if(la>hi){ hi=la; ch=a; } if(lb<lo){ lo=lb; cl=b; } if(lb>hi){ hi=lb; ch=b; } }
  if(max(hi,l)-min(lo,l)<.05) return c;
  vec3 r=c; r=mix(r,ch,smoothstep(.02,.07,l-hi)); r=mix(r,cl,smoothstep(.02,.07,lo-l));
  float k=smoothstep(.035,.14,most-best);
  if(k>.01){ vec3 far=(texture(tC,vUv+dir*uT*2.4).rgb+texture(tC,vUv-dir*uT*2.4).rgb)*.5; float same=1.-smoothstep(.03,.16,abs(dot(far-mean,W))); r=mix(r,mix((r+mean*2.)/3.,(r+mean*2.+far*1.4)/4.4,same),k); }
  float lr=dot(r,W), span=hi-lo, f=clamp((lr-lo)/max(span,1e-3),0.,1.); r+=(pow(f,1.8)-f)*(ch-cl)*smoothstep(.12,.35,span)*smoothstep(.50,.70,hi);
  return mix(c,max(r,0.),uStrand); }
float lin(float d){ return uCam.x*uCam.y/(uCam.y-d*(uCam.y-uCam.x)); }
vec3 agxCurve(vec3 x){ vec3 a=x*x,b=a*a; return 15.5*b*a-40.14*b*x+31.96*b-6.868*a*x+.4298*a+.1191*x-.00232; }
vec3 agx(vec3 c){
  const mat3 toR=mat3(.6274,.0691,.0164,.3293,.9195,.0880,.0433,.0113,.8956), fromR=mat3(1.6605,-.1246,-.0182,-.5876,1.1329,-.1006,-.0728,-.0083,1.1187);
  const mat3 I=mat3(.856627153315983,.137318972929847,.11189821299995,.0951212405381588,.761241990602591,.0767994186031903,.0482516061458583,.101439036467562,.811302368396859);
  const mat3 O=mat3(1.1271005818144368,-.1413297634984383,-.14132976349843826,-.11060664309660323,1.157823702216272,-.11060664309660294,-.016493938717834573,-.016493938717834257,1.2519364065950405);
  c=I*(toR*c); c=clamp((log2(max(c,1e-10))+12.47393)/(4.026069+12.47393),0.,1.); c=agxCurve(c);
  float l=dot(c,vec3(.2126,.7152,.0722)); c=pow(max(c,0.),vec3(uCon)); l=dot(c,vec3(.2126,.7152,.0722)); c=l+uSat*(c-l);
  c=O*c; c=pow(max(c,0.),vec3(2.2)); return clamp(fromR*c,0.,1.); }
vec3 aces(vec3 c){ const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777), B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
  c=A*(c/.6); vec3 a=c*(c+.0245786)-.000090537, b=c*(.983729*c+.4329510)+.238081; return clamp(B*(a/b),0.,1.); }
// keeps hue and saturation where AgX lets strong colours (red hair, velvet) fade to pink
vec3 pure(vec3 c){ c*=uPureK; float x=min(c.r,min(c.g,c.b)), k=x<.08?x-6.25*x*x:.04; c-=k; float p=max(c.r,max(c.g,c.b)); if(p<.72) return max(c,0.); float d=1.-.72, q=1.-d*d/(p+d-.72); c*=q/p; return mix(c,vec3(q),1.-1./(.15*(p-q)+1.)); }
float out01(float z){ return smoothstep(.06,.42,clamp((z-uDof.x)/(uDof.y-uDof.x),0.,1.)); }
void main(){ vec4 s=texture(tC,vUv); s.rgb=along(s.rgb); vec3 c=hdrOut(s.rgb);
  if(uBlur>.5){ vec3 F=texture(tF,vUv).rgb; float zn=1e9, zf=-1.; vec2 pn=vUv, pf=vUv;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 q=vUv+vec2(x,y)*uT*2.; float z=lin(texture(tD,q).r); if(z<zn){ zn=z; pn=q; } if(z>zf){ zf=z; pf=q; } }
    float kn=out01(zn), kf=out01(zf);
    if(kf-kn<.15) c=mix(c,F,out01(lin(texture(tD,vUv).r))*step(.5,s.a));
    else { // an outline: work out which part of this pixel is background, and blur only that part
      vec3 A=texture(tC,pn).rgb, B=texture(tC,pf).rgb, d=B-A; float dd=dot(d,d), own=step(.5*(zn+zf),lin(texture(tD,vUv).r));
      float part=mix(own,clamp(dot(s.rgb-A,d)/max(dd,1e-6),0.,1.),smoothstep(.0004,.004,dd));
      c=hdrOut(max(s.rgb+part*kf*(F/(1.+max(F.r,max(F.g,F.b)))-B),0.)); } }
  if(uNear>0.){ vec4 N=vec4(0.); for(int i=0;i<4;i++) N+=texture(tN,vUv+(vec2(i&1,i>>1)*2.-1.)*uT*1.6)*.25;
    float own=0.; for(int i=0;i<5;i++) own=max(own,step(lin(texture(tD,vUv+(i<4?(vec2(i&1,i>>1)*2.-1.)*1.5:vec2(0.))*uT).r),uZ));
    if(N.a>.002||own>.5){ vec3 b=c/(1.+max(c.r,max(c.g,c.b))); 
      // what is behind a loose hair is what you see right beside it. Hairs thinner than a pixel also leave their colour where
      // the depth knows nothing of them: what stands out from the spread out picture there, towards the colour of her hair, is such a remnant and gives way to it
      vec3 back=texture(tF,vUv).rgb;
      float sure=0.; if(own>.5){ vec3 f=vec3(0.), one=f; float w=0.; for(int s=-1;s<=1;s+=2) for(int i=1;i<5;i++){ vec2 q=vUv+vec2(float(s)*(float(i)*3.+1.)*uT.x,0.); if(lin(texture(tD,q).r)>uZ&&lin(texture(tD,q+vec2(float(s)*2.*uT.x,0.)).r)>uZ){ vec3 e=texture(tC,q).rgb; if(w>.5) sure=1.-smoothstep(.02,.07,length(e-one)); one=e; f+=e; w+=1.; break; } } b=w>0.?f/w:back; }
      vec3 off=b-back, hue=N.rgb/max(N.a,.001)-back; float like=smoothstep(.70,.92,dot(off,hue)/max(length(off)*length(hue),1e-4));   // only what leans to the colour of her hair
      b=mix(b,back,smoothstep(.035,.10,length(off))*like*(1.-sure)*max(own,smoothstep(.004,.07,N.a)));
      b=b*(1.-N.a)+N.rgb; b/=max(1.-max(b.r,max(b.g,b.b)),.02); c=mix(c,b,uNear); } }
  c+=texture(tB,vUv).rgb*uBloom;
  vec2 v=vUv-.5; c*=1.-uVig*smoothstep(.12,.62,dot(v,v)*1.6);
  c=max(c,0.)*uExp*uGain; c=uMode>1.5?aces(c):mix(agx(c),pure(c),uMode);
  vec3 e=mix(12.92*c,1.055*pow(max(c,1e-6),vec3(1./2.4))-.055,step(.0031308,c));
  float n=fract(52.9829189*fract(dot(gl_FragCoord.xy+uTime*vec2(47.,17.),vec2(.06711056,.00583715))))-.5; float L=dot(e,vec3(.3,.59,.11));
  e+=n*(uGrain*(1.-L)*.6+1./255.); o=vec4(e,1.); }`;

// Only where there are fingers: a round loupe in the last pass. Within the circle that pass simply reads the picture from another place, so it costs next to nothing and shows what is under the finger at this moment.
//   uLoep: middle (pixels, from below), radius, 0..1 there      uBij: the place it looks at, one through how much nearer, half the width of the ring
const TOUCH = () => FINAL.replaceAll('vUv', 'wUv').replace('in vec2 wUv;', 'in vec2 vUv; vec2 wUv; uniform vec4 uLoep,uBij;')
  .replace('void main(){', 'void main(){ vec2 lq=gl_FragCoord.xy-uLoep.xy; float lr=uLoep.w>0.?length(lq):1e9; wUv=lr<uLoep.z?(uBij.xy+lq*uBij.z)*uT:vUv;')
  .replace(' o=vec4(e,1.); }', ` if(lr<uLoep.z*1.4){ float d=lr-uLoep.z, w=uBij.w; e*=1.-uLoep.w*(d<0.?.22*smoothstep(-uLoep.z*.30,0.,d):.40*(1.-smoothstep(0.,uLoep.z*.34,d)));
    e=mix(e,vec3(.957,.804,.518),uLoep.w*(1.-smoothstep(w-.7,w+.7,abs(d+w)))); } o=vec4(e,1.); }`);

/** HDR scene buffer with multisampling, background blur, bloom, filmic tone curve. One instance per output size. */
export class Pipeline {
  constructor(renderer, { samples = 4, dof = true, bloom = true } = {}) {
    this.renderer = renderer; this.samples = samples; this.dof = dof; this.bloom = bloom;
    this.pHalf = new Pass(HALF, { tC: null, tD: null, uT: new THREE.Vector2(), uCam: new THREE.Vector4(), uDof: new THREE.Vector3() });
    this.pBok = new Pass(BOKEH, { tC: null, uT: new THREE.Vector2(), uR: 5 });
    this.pNear = new Pass(NEAR, { tC: null, tD: null, uT: new THREE.Vector2(), uCam: new THREE.Vector4(), uZ: 1.2 });
    this.pSpread = new Pass(SPREAD, { tC: null, uT: new THREE.Vector2(), uR: 5, uBack: 0 });
    this.near = 0;   // 0..1: how far what stands close by is out of focus; the depth it needs is only kept while this is above 0
    this.pSoft = new Pass(SOFTEN, { tC: null, uT: new THREE.Vector2() });
    this.pDown = new Pass(DOWN, { tC: null, uT: new THREE.Vector2(), uCut: 0 });
    this.pBright = new Pass(BRIGHT, { tC: null, uT: new THREE.Vector2(), uCut: 1.1 });
    this.pUp = new Pass(UP, { tC: null, tB: null, uT: new THREE.Vector2() });
    this.loupe = null;   // { x, y, r, k, sx, sy, zoom } in points of the window, from the host (touch only)
    this.pFin = new Pass(AANRAAK ? TOUCH() : FINAL, {
      ...(AANRAAK && { uLoep: new THREE.Vector4(), uBij: new THREE.Vector4() }),
      tC: null, tF: null, tB: null, tD: null, uT: new THREE.Vector2(), uCam: new THREE.Vector4(), uDof: new THREE.Vector3(2, 6, 0), uExp: 1, uBloom: 0.05, uTime: 0, uMode: 0, uVig: 0.22, uGrain: 0.012, uBlur: 1,
      uGain: new THREE.Vector3(0.97, 1, 1.09), uSat: 1.18, uCon: 1.12, uPureK: 1, uStrand: 1, uNear: 0, uZ: 1.2, tN: null
    });
    this.grade = { exposure: 1, bloom: 0.05, mode: 0.4, pure: 1.35, vignette: 0.22, grain: 0.012, saturation: 1.22, contrast: 1.24, strands: 1, gain: this.pFin.uniforms.uGain.value, blurFrom: 1.9, blurTo: 6.5, blurRadius: 7 };
  }
  setSize(w, h) {
    w = Math.max(2, w | 0); h = Math.max(2, h | 0); const deep = this.dof || this.near > 0; if (w === this.w && h === this.h && deep === this._deep) return; this._deep = deep; this.w = w; this.h = h; this.free(); this.glowing = false;
    // depth is only read for the background blur
    this.main = sceneRT(w, h, { samples: this.samples, resolveDepthBuffer: deep }); if (deep) this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    const hw = w >> 1, hh = h >> 1; this.half = makeRT(hw, hh); this.far = makeRT(hw, hh); this.far2 = makeRT(hw, hh);
    this.mips = []; let mw = hw, mh = hh; for (let i = 0; i < 5; i++) { mw = Math.max(2, mw >> 1); mh = Math.max(2, mh >> 1); this.mips.push([makeRT(mw, mh), makeRT(mw, mh)]); }
  }
  free() { if (!this.main) return; this.main.depthTexture?.dispose(); for (const t of [this.main, this.half, this.far, this.far2, ...this.mips.flat()]) t.dispose(); this.main = null; }
  dispose() { this.free(); for (const p of [this.pHalf, this.pNear, this.pSpread, this.pBok, this.pSoft, this.pDown, this.pBright, this.pUp, this.pFin]) p.dispose(); }

  /** keepGlow: use the glow of the last frame once more; good enough every other frame, but only for a camera that stands still, or the lamps leave a ghost behind. */
  finish(camera, target, time, keepGlow = false) {
    const r = this.renderer, g = this.grade, t = (rt) => (this._t ??= new Map()).get(rt) || this._t.set(rt, new THREE.Vector2(1 / rt.width, 1 / rt.height)).get(rt);
    if (this._tw !== this.w || this._th !== this.h) { this._t = new Map(); this._tw = this.w; this._th = this.h; }
    const auto = r.autoClear; r.autoClear = false;
    const cam = this.pHalf.uniforms.uCam.value.set(camera.near, camera.far, 0, 0), dof = this.pHalf.uniforms.uDof.value.set(g.blurFrom, g.blurTo, 0);
    if (this.dof) this.pHalf.render(r, this.half, { tC: this.main.texture, tD: this.main.depthTexture, uT: t(this.main) });
    if (this.dof) {
      this.pBok.render(r, this.far2, { tC: this.half.texture, uT: t(this.half), uR: g.blurRadius * this.h / 1800 });
      this.pSoft.render(r, this.far, { tC: this.far2.texture, uT: t(this.half) });
    }
    const near = !this.dof && this.near > 0; if (near) {
      this.pNear.uniforms.uCam.value.copy(cam); this.pNear.render(r, this.half, { tC: this.main.texture, tD: this.main.depthTexture, uT: t(this.main) }); const uR = Math.max(0.8, this.near * this.h * 0.0075);
      this.pSpread.render(r, this.far2, { tC: this.half.texture, uT: t(this.half), uR, uBack: 0 }); this.pSpread.render(r, this.far, { tC: this.half.texture, uT: t(this.half), uR: uR * 1.5, uBack: 1 });
    }
    if (this.bloom && !(keepGlow && this.glowing)) { this.glowing = true;
      let src = this.half; this.mips.forEach(([a], i) => { if (!i && !this.dof) this.pBright.render(r, a, { tC: this.main.texture, uT: t(this.main) }); else this.pDown.render(r, a, { tC: src.texture, uT: t(src), uCut: i ? 0 : 1.1 }); src = a; });
      for (let i = this.mips.length - 2; i >= 0; i--) { const s = i === this.mips.length - 2 ? this.mips[i + 1][0] : this.mips[i + 1][1]; this.pUp.render(r, this.mips[i][1], { tC: s.texture, tB: this.mips[i][0].texture, uT: t(s) }); }
    }
    if (AANRAAK) { const l = target ? null : this.loupe, s = this.w / innerWidth, U = this.pFin.uniforms; U.uLoep.value.set(0, 0, 0, 0); if (l?.k > 0) { U.uLoep.value.set(l.x * s, this.h - l.y * s, l.r * s, l.k); U.uBij.value.set(l.sx * s, this.h - l.sy * s, 1 / l.zoom, 1.25 * s); } }
    this.pFin.uniforms.uCam.value.copy(cam); this.pFin.uniforms.uDof.value.copy(dof);
    this.pFin.render(r, target, { tC: this.main.texture, tD: this.main.depthTexture, tF: this.far.texture, tB: this.mips[0][1].texture, uT: t(this.main), uExp: g.exposure, uBloom: this.bloom ? g.bloom : 0, uTime: time % 61 | 0, uMode: g.mode, uVig: g.vignette, uGrain: g.grain, uBlur: this.dof ? 1 : 0, uSat: g.saturation, uCon: g.contrast, uPureK: g.pure, uStrand: g.strands, tN: this.far2.texture, uNear: near ? Math.min(1, this.near * 4) : 0 });
    r.autoClear = auto;
  }
}
