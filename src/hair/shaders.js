// All GLSL. evalStrand() has an exact twin in strands.js: change both or neither.
import { SHELL } from './shell.js';
export const HEAD = /* glsl */`precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
`;
export const EVAL = /* glsl */`
#define MM 24
#define IPW 0.7407407407
uniform sampler2D tP, tN, tA, tS0, tS1, tS2, tS3, tW0, tW1, tW2;
uniform float uL, uFlat, uCoh, uClump, uLockR, uFrizz, uPow, uRamp, uRib, uSway, uTie, uLie;
uniform int uPts, uSpr, uCount;
ivec2 sc(int s) { return ivec2(s & 255, s >> 8); }
vec3 gp(int g, int i) { return texelFetch(tP, ivec2(i, g), 0).xyz; }
// The line between guide points: for a quarter a curve through them, for three quarters one that rounds them off, so hair bends and never has a corner.
#define ROUND .75
vec4 lineW(float t) { float t2 = t * t, t3 = t2 * t, u = 1. - t; return mix(vec4(-.5 * t + t2 - .5 * t3, 1. - 2.5 * t2 + 1.5 * t3, .5 * t + 2. * t2 - 1.5 * t3, .5 * (t3 - t2)), vec4(u * u * u, 3. * t3 - 6. * t2 + 4., 1. + 3. * (t + t2 - t3), t3) / 6., ROUND); }
vec4 lineD(float t) { float t2 = t * t, u = 1. - t; return .5 * mix(vec4(-1. + 4. * t - 3. * t2, -10. * t + 9. * t2, 1. + 8. * t - 9. * t2, 3. * t2 - 2. * t), vec4(-u * u, 3. * t2 - 4. * t, 1. + 2. * t - 3. * t2, t2), ROUND); }
void guideAt(int g, int i, float t, vec4 w, vec4 e, out vec3 pos, out vec3 dir, out float ph) {
  vec4 b4 = texelFetch(tP, ivec2(i, g), 0), c4 = texelFetch(tP, ivec2(i + 1, g), 0); ph = mix(b4.w, c4.w, t);
  vec3 b = b4.xyz, c = c4.xyz, a = i > 0 ? gp(g, i - 1) : 2. * b - c, d = i < MM - 2 ? gp(g, i + 2) : 2. * c - b;
  pos = a * w.x + b * w.y + c * w.z + d * w.w; dir = a * e.x + b * e.y + c * e.z + d * e.w;
}
vec4 auxAt(int g, int i, out float foam, out float oil) {
  vec4 v = texelFetch(tA, ivec2(i, g), 0); foam = floor(v.y) / 255.; oil = fract(v.y); v.z = fract(v.z); return v;
}
float lieAt(int g, int i) { return uLie * floor(texelFetch(tA, ivec2(i, g), 0).z) / 63.; }   // how far it rests on cloth
// Hair that rests on cloth falls apart into fine strands: each small clump gathers more and goes its own way a little.
vec2 lieWay(ivec3 id, float a, float r) { float q = float((id.x * 7 + id.y * 13 + id.z * 29) % 97) / 97.; return vec2(.0024 * sin(a * 33. + q * 44.) + .0004 * sin(a * 61. + r), .0043 * sin(a * 28. + q * 80. + 1.) + .0004 * sin(a * 53. + r * 3.)); }
// Blending guides and smooth curves change the length a little: K says where on the line a hair of true length a ends.
float lenK(vec4 K, float a) { float f = a / uL; return f < .163 ? K.x : f < .4155 ? mix(K.x, K.y, (f - .163) / .2525) : f < .665 ? mix(K.y, K.z, (f - .4155) / .2495) : mix(K.z, K.w, min(1., (f - .665) / .335)); }
void evalStrand(int s, float a, out vec3 pos, out vec4 mat) {
  ivec2 c = sc(s); vec4 s0 = texelFetch(tS0, c, 0), s3 = texelFetch(tS3, c, 0), w0 = texelFetch(tW0, c, 0), w1 = texelFetch(tW1, c, 0);
  ivec3 id = ivec3(s0.xyz);
  float x = float(MM - 1) * pow(clamp(a * lenK(texelFetch(tW2, c, 0), a) / uL, 0., 1.), IPW); int i = int(min(floor(x), float(MM - 2))); float f = x - float(i);
  float f0, f1, o0, o1; vec4 x0 = auxAt(id.x, i, f0, o0), x1 = auxAt(id.x, i + 1, f1, o1), ax = mix(x0, x1, f);
  float wet = ax.x, foam = mix(f0, f1, f), oil = mix(o0, o1, f), tt = clamp(a / max(s0.w, 1e-4), 0., 1.);
  float lk = ax.w * smoothstep(.004, uTie, a), li = mix(lieAt(id.x, i), lieAt(id.x, i + 1), f), cl = mix(uClump * smoothstep(0., .16, a) * (.45 + .55 * s3.y), .93, li) * (1. - lk);
  vec3 w = vec3(w0.xy, 1. - w0.x - w0.y), cw = vec3(w0.zw, 1. - w0.z - w0.w);
  vec3 W = mix(mix(w, cw, cl), vec3(1, 0, 0), lk);
  vec3 p0, p1, p2, d0, d1, d2, ph3; vec4 lw = lineW(f), ld = lineD(f); guideAt(id.x, i, f, lw, ld, p0, d0, ph3.x); guideAt(id.y, i, f, lw, ld, p1, d1, ph3.y); guideAt(id.z, i, f, lw, ld, p2, d2, ph3.z);
  vec4 n0 = mix(texelFetch(tN, ivec2(i, id.x), 0), texelFetch(tN, ivec2(i + 1, id.x), 0), f), n1 = mix(texelFetch(tN, ivec2(i, id.y), 0), texelFetch(tN, ivec2(i + 1, id.y), 0), f), n2 = mix(texelFetch(tN, ivec2(i, id.z), 0), texelFetch(tN, ivec2(i + 1, id.z), 0), f);
  pos = p0 * W.x + p1 * W.y + p2 * W.z; vec4 N = n0 * W.x + n1 * W.y + n2 * W.z;
  vec3 T = normalize(d0 * W.x + d1 * W.y + d2 * W.z + vec3(0, -1e-9, 0)), A = normalize(N.xyz - T * dot(T, N.xyz) + vec3(1e-9, 0, 0)), B = cross(T, A);
  vec2 loc = w1.yz * (1. - lk);
  loc += uLockR * lk * sqrt(s3.z) * (1. - .55 * tt) * (1. - .6 * wet) * vec2(cos(s3.x), sin(s3.x));
  float co = mix(uCoh, 1., .8 * wet), dp = mix(dot(ph3, W), ph3.x, smoothstep(.4, .8, lk)), ph = dp + uRib * lk * (s3.y - .5) * (1. - .6 * wet) + (s3.x - 3.14159265) * (1. - co) - (1. - co) * a * 12. * s3.y;
  loc += N.w * (1. - .3 * (1. - co) * s3.y) * smoothstep(0., uRamp, a) * vec2(cos(ph), uFlat * sin(ph));
  loc += uSway * lk * smoothstep(.02, .14, a) * (1. - .5 * wet) * vec2(sin(dp * .27), cos(dp * .19 + 1.));   // no ringlet hangs like a ruler
  float amp = uFrizz * (.3 + 1.7 * s3.z * s3.z) * (1. - .9 * wet) * (1. - .75 * oil) * smoothstep(0., .05, a) * (.5 + .5 * tt) + ax.z * smoothstep(0., .04, a);
  loc += amp * vec2(sin(a * (22. + 26. * s3.y) + s3.x) + .35 * sin(a * 71. + s3.x * 5.), cos(a * (48. - 22. * s3.z) + s3.x * 3.) + .35 * sin(a * 83. + s3.x * 7.));
  loc += .016 * (1. - exp(-s3.w * a * 8.)) * (1. - .85 * wet) * (1. - .7 * oil) * vec2(cos(s3.x * 2.), sin(s3.x * 2.));
  if (li > 0.) loc += li * (1. - lk) * lieWay(id, a, s3.x);
  loc *= min(1., .03 / max(length(loc), 1e-6));                                           // never far from its guides, whatever happens
  pos += T * w1.x + A * loc.x + B * loc.y; mat = vec4(wet, foam, oil, lk);
}`;
export const QUAD_VS = HEAD + `in vec3 position; void main() { gl_Position = vec4(position.xy, 0., 1.); }`;

// Per strand: which guides it really follows. Guides that part ways are never blended.
export const WEIGHTS_FS = HEAD + EVAL + /* glsl */`
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1; layout(location = 2) out vec4 o2;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); vec4 s0 = texelFetch(tS0, c, 0), s1 = texelFetch(tS1, c, 0), s2 = texelFetch(tS2, c, 0); ivec3 id = ivec3(s0.xyz);
  vec3 r0 = gp(id.x, 0), r1 = gp(id.y, 0), r2 = gp(id.z, 0), a0 = gp(id.x, 4) - r0, b0 = gp(id.x, 10) - r0;
  vec3 a1 = gp(id.y, 4) - r1 - a0, a2 = gp(id.z, 4) - r2 - a0, b1 = gp(id.y, 10) - r1 - b0, b2 = gp(id.z, 10) - r2 - b0, c0 = gp(id.x, 16) - r0, c1 = gp(id.y, 16) - r1 - c0, c2 = gp(id.z, 16) - r2 - c0;   // roots, middles and lower halves: one to the chest and one to the back are not blended
  vec3 pen = vec3(1., exp(-dot(a1, a1) / 2.6e-4 - dot(b1, b1) / 2.0e-3 - dot(c1, c1) / 3.6e-3), exp(-dot(a2, a2) / 2.6e-4 - dot(b2, b2) / 2.0e-3 - dot(c2, c2) / 3.6e-3));
  vec3 w = vec3(s1.xy, max(0., 1. - s1.x - s1.y)) * pen + vec3(1e-6, 0., 0.), cw = vec3(s1.zw, max(0., 1. - s1.z - s1.w)) * pen + vec3(1e-6, 0., 0.); w /= w.x + w.y + w.z; cw /= cw.x + cw.y + cw.z;
  vec3 d = s2.xyz - (r0 * w.x + r1 * w.y + r2 * w.z);
  vec3 T = normalize((gp(id.x, 1) - r0) * w.x + (gp(id.y, 1) - r1) * w.y + (gp(id.z, 1) - r2) * w.z);
  vec3 N = texelFetch(tN, ivec2(0, id.x), 0).xyz * w.x + texelFetch(tN, ivec2(0, id.y), 0).xyz * w.y + texelFetch(tN, ivec2(0, id.z), 0).xyz * w.z;
  vec3 A = normalize(N - T * dot(T, N)), B = cross(T, A);
  o0 = vec4(w.xy, cw.xy); o1 = vec4(dot(d, T), dot(d, A), dot(d, B), 0.);
  vec3 P[MM]; float want = 0., have = 0., sy = texelFetch(tS3, c, 0).y, w8[MM]; vec3 q0 = r0, q1 = r1, q2 = r2; P[0] = r0 * w.x + r1 * w.y + r2 * w.z; w8[0] = 0.;
  for (int i = 1; i < MM; i++) {
    float a = uL * pow(float(i) / float(MM - 1), 1.35), lk = texelFetch(tA, ivec2(i, id.x), 0).w * smoothstep(.004, uTie, a), cl = mix(uClump * smoothstep(0., .16, a) * (.45 + .55 * sy), .93, lieAt(id.x, i)) * (1. - lk); vec3 W = mix(mix(w, cw, cl), vec3(1, 0, 0), lk), g0 = gp(id.x, i), g1 = gp(id.y, i), g2 = gp(id.z, i);
    P[i] = g0 * W.x + g1 * W.y + g2 * W.z; w8[i] = dot(W, vec3(distance(g0, q0), distance(g1, q1), distance(g2, q2))); q0 = g0; q1 = g1; q2 = g2;
  }
  for (int i = 0; i < MM - 1; i++) {
    vec3 b = P[i], e = P[i + 1], a = i > 0 ? P[i - 1] : 2. * b - e, f = i < MM - 2 ? P[i + 2] : 2. * e - b, m = mix(.5625 * (b + e) - .0625 * (a + f), (a + 23. * (b + e) + f) / 48., ROUND), n = b + ROUND / 6. * (a - 2. * b + e), l = e + ROUND / 6. * (b - 2. * e + f); want += w8[i + 1]; have += distance(m, n) + distance(l, m); float k = clamp(want / (have + 1e-9), .8, 1.1);
    if (i == 5) o2.x = k; if (i == 11) o2.y = k; if (i == 16) o2.z = k; if (i == 22) o2.w = k;
  }
}`;
export const POINTS_FS = HEAD + EVAL + SHELL + /* glsl */`
out vec4 o;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); int s = c.y * uSpr + c.x / uPts, j = c.x % uPts; if (s >= uCount) { o = vec4(0); return; }
  float a = texelFetch(tS0, sc(s), 0).w * pow(float(j) / float(uPts - 1), uPow); vec3 p; vec4 m; evalStrand(s, a, p, m); push(p, a, texelFetch(tS3, sc(s), 0).z); o = vec4(p, a);
}`;

const POS = /* glsl */`
uniform sampler2D tPos; 
vec4 sp(int s, int j) { return texelFetch(tPos, ivec2((s % uSpr) * uPts + j, s / uSpr), 0); }`;

// Per strand point: light that gets through, ambient occlusion and the colour of the hair right there.
export const LIGHT_FS = HEAD + EVAL + POS + /* glsl */`
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
uniform sampler3D tVol; uniform vec3 uVMin, uVInv; uniform vec3 uLdir[3], uLcol[3]; uniform sampler2D tShadow, tCol, tDye; uniform mat4 uSM; uniform float uSoft, uGloss, uSigma, uRange, uLockAO; uniform vec3 uAxis; uniform float uNape; uniform vec2 uDeep;   // uDeep: how fast it gets dark below the surface of the hair
float dens(vec3 p) { vec3 q = (p - uVMin) * uVInv; vec2 v = texture(tVol, q).rg; return v.r + v.g * 3.; }
float march(vec3 p, vec3 L, float j) {
  float s = 0.; float t = .004 + .004 * j, d = .008; for (int i = 0; i < 6; i++) { s += dens(p + L * t) * d; t += d * 1.35; d *= 1.55; } return exp(-s * uSigma);
}
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); int s = c.y * uSpr + c.x / uPts; if (s >= uCount) { o0 = o1 = vec4(0); return; }
  vec4 P = texelFetch(tPos, c, 0); float a = P.w; vec3 p = P.xyz; ivec2 k = sc(s); vec4 s0 = texelFetch(tS0, k, 0), s3 = texelFetch(tS3, k, 0);
  vec3 out_ = p - uAxis; out_.y = max(0., out_.y) ; out_ = normalize(out_ + vec3(0, 1e-4, 0));
  float ao = exp(-uSigma * .9 * (dens(p + out_ * .008) * .012 + dens(p + out_ * .024) * .018 + dens(p + (out_ + vec3(0, .8, 0)) * .035) * .02));
  float v0 = march(p, uLdir[0], s3.y), v1 = dot(uLcol[1], vec3(1)) > 0. ? march(p, uLdir[1], s3.y) : 1., v2 = dot(uLcol[2], vec3(1)) > 0. ? march(p, uLdir[2], s3.y) : 1.;
  vec4 q = uSM * vec4(p, 1.); float sh = 0.; vec2 ts = vec2(uSoft);
  for (int i = 0; i < 5; i++) { float an = float(i) * 2.4 + s3.x, r = sqrt((float(i) + .5) / 5.); float z = texture(tShadow, q.xy + ts * r * vec2(cos(an), sin(an))).r; sh += exp(-max(0., (q.z - z) * uRange - .0022) * 115.); }
  // Between two locks lies a valley: hairs at the edge of their lock get less light than those in its middle.
  vec4 w0 = texelFetch(tW0, k, 0); vec2 dw = w0.zw - w0.xy; float edge = smoothstep(.12, .75, length(vec3(dw, dw.x + dw.y))) * smoothstep(.01, .06, a); ao *= 1. - uLockAO * edge; float ve = 1. - .7 * uLockAO * edge;
  // A ringlet is round: its hairs on the outside catch the light, those behind lie in the shade of their own curl.
  if (uRib > 0.) {
    ivec3 gd = ivec3(s0.xyz); float gx = float(MM - 1) * pow(clamp(a / uL, 0., 1.), IPW); int g0 = int(min(floor(gx), float(MM - 2))); float gf = gx - float(g0), lk = mix(texelFetch(tA, ivec2(g0, gd.x), 0).w, texelFetch(tA, ivec2(g0 + 1, gd.x), 0).w, gf), rd = mix(texelFetch(tN, ivec2(g0, gd.x), 0).w, texelFetch(tN, ivec2(g0 + 1, gd.x), 0).w, gf);
    float o_ = dot(p - mix(gp(gd.x, g0), gp(gd.x, g0 + 1), gf), out_) / max(rd, .001), rg = mix(1., mix(.12, 1.18, smoothstep(-.8, .95, o_)), smoothstep(.4, .8, lk) * smoothstep(.001, .003, rd) * smoothstep(.01, .04, a)); ao *= rg; ve *= mix(1., rg, .8);
  }
  ao = pow(ao, uDeep.x); ve *= pow(max(ao, 1e-3), uDeep.y);
  o0 = vec4(mix(1., sh / 5., .8) * sqrt(v0) * ve, v1 * ve, v2 * ve, ao);
  int i = int(8. * clamp(a / uL, 0., .9999)); float seg = 8. * clamp(a / uL, 0., .9999) - .5; int i0 = clamp(int(floor(seg)), 0, 7), i1 = min(i0 + 1, 7); float f = clamp(seg - float(i0), 0., 1.);
  vec3 c0 = texelFetch(tCol, ivec2(k.x, k.y * 8 + i0), 0).rgb, c1 = texelFetch(tCol, ivec2(k.x, k.y * 8 + i1), 0).rgb, col = mix(c0 * c0, c1 * c1, f);
  vec4 d0 = texelFetch(tDye, ivec2(k.x, k.y * 8 + i0), 0), d1 = texelFetch(tDye, ivec2(k.x, k.y * 8 + i1), 0), dy = mix(d0, d1, f);
  ivec3 id = ivec3(s0.xyz); float x = float(MM - 1) * pow(clamp(a / uL, 0., 1.), IPW); int gi = int(min(floor(x), float(MM - 2))); float f0, f1, q0, q1; vec4 x0 = auxAt(id.x, gi, f0, q0), x1 = auxAt(id.x, gi + 1, f1, q1);
  float wet = mix(x0.x, x1.x, fract(x)), foam = mix(f0, f1, fract(x)), oil = mix(q0, q1, fract(x));
  col = pow(col, vec3(1. + .45 * wet)) * (1. - .22 * wet); float gl = mix(uGloss + .28 * oil, 1., smoothstep(.1, .8, wet));
  float cover = smoothstep(.08, .55, dy.a) ; col = mix(col, dy.rgb * dy.rgb * (.85 + .3 * s3.z), cover * .9); gl = mix(gl, .75, cover);
  foam *= 1. - .72 * smoothstep(0., .085, uNape + .03 * s3.x - .01 - p.y); float fm = smoothstep(.12, .9, foam + .35 * (s3.y - .5) * smoothstep(0., .2, foam));   // no foam, no trace of white: a few percent already turns dark hair grey
  col = mix(col, vec3(.78, .78, .76), fm * (.1 + .5 * s3.z)); gl = mix(gl, .25, fm);
  o1 = vec4(sqrt(col), gl);
}`;

// Where the blade would cut each strand (for the soft preview): first crossing of the blade rectangle.
export const PREVIEW_FS = HEAD + EVAL + POS + /* glsl */`
out vec4 o; uniform vec3 uBc, uBu, uBn, uBv; uniform vec2 uBh; uniform sampler2D tFlag;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); int s = c.x + c.y * 256; o = vec4(1e3, 0, 0, 0); if (s >= uCount || texelFetch(tFlag, c, 0).r > .5) return;
  vec4 p = sp(s, 0); float d = dot(p.xyz - uBc, uBn);
  for (int j = 1; j < uPts; j++) {
    vec4 q = sp(s, j); float e = dot(q.xyz - uBc, uBn);
    if ((d < 0.) != (e < 0.)) { float t = d / (d - e); vec3 h = mix(p.xyz, q.xyz, t) - uBc; if (abs(dot(h, uBu)) < uBh.x && abs(dot(h, uBv)) < uBh.y) { o.x = mix(p.w, q.w, t); return; } }
    p = q; d = e;
  }
}`;

const RIBBON = /* glsl */`
uniform vec2 uRes; uniform float uMinPx, uWidth;
float slim = 1.;   // 0 where a hair is hidden behind others: it tapers away to nothing and costs no pixels
vec4 ribbon(vec3 c, vec3 t, float side, float w, mat4 mv, mat4 pr, out float alpha) {
  vec4 v = mv * vec4(c, 1.); vec4 k = pr * v, k2 = pr * (v + vec4(mat3(mv) * t * .002, 0.));
  vec2 d = (k2.xy / k2.w - k.xy / k.w) * uRes; float l = length(d); d = l > 1e-5 ? d / l : vec2(0, 1);
  float px = w * pr[1][1] * .5 * uRes.y / k.w, wp = max(px, uMinPx); alpha = px / wp;
  k.xy += vec2(-d.y, d.x) * side * wp * slim / uRes * k.w; return k;
}`;
// Per strand point and per camera: how much of the view of it is left behind the hair and the head in front of it.
export const SEEN_FS = HEAD + EVAL + POS + /* glsl */`
out vec4 o; uniform sampler3D tVol, tSkin; uniform vec3 uVMin, uVInv, uEye, uSkO, uSkN; uniform float uSigma, uSkH;
// The head counts from 12 mm under the skin: hair just beside the edge of the cheek must not go missing.
float dens(vec3 p) { float v = texture(tVol, (p - uVMin) * uVInv).r; vec3 g = (p - uSkO) / uSkH; if (all(greaterThan(g, vec3(0))) && all(lessThan(g, uSkN - 1.))) v += 3. * smoothstep(-.010, -.016, texture(tSkin, (g + .5) / uSkN).r); return v; }
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); int s = c.y * uSpr + c.x / uPts; if (s >= uCount) { o = vec4(0); return; }
  vec3 p = texelFetch(tPos, c, 0).xyz, L = normalize(uEye - p); float t = .006 + .004 * texelFetch(tS3, sc(s), 0).y, d = .009; vec2 a = vec2(0.);
  vec3 side = normalize(cross(L, vec3(0, 1, 0)) + vec3(1e-5, 0, 0)) * .009;   // two lines of sight, left and right of the hair: next to an opening it stays
  for (int i = 0; i < 6; i++) { vec3 q = p + L * t; a += vec2(dens(q + side), dens(q - side)) * d; t += d * 1.3; d *= 1.5; } o = vec4(clamp(min(a.x, a.y) * uSigma * .125, 0., 1.));
}`;
export const SHADOW_VS = HEAD + EVAL + POS + RIBBON + /* glsl */`
in vec3 position; uniform mat4 modelViewMatrix, projectionMatrix; uniform float uScale;
void main() {
  int s = gl_InstanceID, j = int(position.y); vec4 c = sp(s, j), a = sp(s, max(j - 1, 0)), b = sp(s, min(j + 1, uPts - 1)); float al;
  gl_Position = ribbon(c.xyz, b.xyz - a.xyz + vec3(1e-7), position.x, uWidth * uScale * mod(texelFetch(tS2, sc(s), 0).w, 10.), modelViewMatrix, projectionMatrix, al);
}`;
export const SHADOW_FS = HEAD + `out vec4 o; void main() { o = vec4(1); }`;
// three.js shadow maps (hair casting on face and shoulders) want packed depth.
export const CAST_FS = HEAD + /* glsl */`out vec4 o;
#include <packing>
void main() { o = packDepthToRGBA(gl_FragCoord.z); }`;

export const SHADE = /* glsl */`
uniform vec3 uLdirW[3], uLcol[3]; uniform vec3 uAmb[6]; uniform float uArea[3], uSheen;   // uSheen: curls break the white shine up
float gs(float b, float x) { return exp(-.5 * x * x / (b * b)) / (2.5066 * b); }
float fres(float c) { float x = 1. - c, x2 = x * x; return .0465 + .9535 * x2 * x2 * x; }
vec3 ambient(vec3 n) { vec3 q = n * n; return q.x * (n.x > 0. ? uAmb[0] : uAmb[1]) + q.y * (n.y > 0. ? uAmb[2] : uAmb[3]) + q.z * (n.z > 0. ? uAmb[4] : uAmb[5]); }
// Dark hair: its shine passes the warm outer layers, so it is tinted and weaker. Light hair (from dark blonde up) keeps a white shine.
float dry_(vec3 alb, float gl) { float w = smoothstep(.65, 1., gl); return pow(dot(alb, vec3(.3, .59, .11)) / (1. - .22 * w), 1. / (1. + .45 * w)); }   // how light the hair is when dry: water darkens it, but wet blonde keeps its white shine
vec3 tint(vec3 alb, float gl) { return mix(alb / max(alb.r, max(alb.g, alb.b)) * .7, vec3(1.), smoothstep(.06, .13, dry_(alb, gl))); }
// Marschner lobes: R sharp and uncoloured, TT light through the hair, TRT softer, coloured and shifted; plus soft scattering.
float gFlash = 1.;                                    // wet hair flashes strand by strand, never as one white sheet
vec3 hairLobes(vec3 T, vec3 V, vec3 L, vec3 N, vec3 alb, float gloss, float area, float vis) {
  float sl = clamp(dot(T, L), -1., 1.), sv = clamp(dot(T, V), -1., 1.), cd = cos(.5 * abs(asin(sv) - asin(sl)));
  vec3 Lp = L - sl * T, Vp = V - sv * T; float cp = dot(Lp, Vp) * inversesqrt(dot(Lp, Lp) * dot(Vp, Vp) + 1e-4), ch = sqrt(clamp(.5 + .5 * cp, 0., 1.));
  float r = mix(.36, .19, gloss), b = r * r + area; vec3 S = vec3(0);
  S += gFlash * tint(alb, gloss) * uSheen * gs(b * 1.414 * max(ch, .25), sl + sv + .07) * .25 * ch * fres(sqrt(clamp(.5 + .5 * dot(V, L), 0., 1.))) * mix(1.1, 2.6, gloss) * (1. - .45 * smoothstep(.08, .4, dot(alb, vec3(.3, .59, .11)))) * mix(1., .25, clamp(-dot(V, L), 0., 1.));
  float np = 1.19 / cd + .36 * cd, ia = 1. / np, h = ch * (1. + ia * (.6 - .8 * cp)), f = fres(cd * sqrt(clamp(1. - h * h, 0., 1.)));
  S += tint(alb, gloss) * gs(b * .6, sl + sv - .035) * (1. - f) * (1. - f) * pow(alb, vec3(.5 * sqrt(max(0., 1. - h * h * ia * ia)) / cd)) * exp(-3.65 * cp - 3.98) * vis;
  float f2 = fres(cd * .5); S += gs(b * 2., sl + sv - .14) * (1. - f2) * (1. - f2) * f2 * pow(alb, vec3(.8 / cd)) * exp(17. * cp - 16.78) * mix(1.6, 2.2, gloss);
  float kk = 1. - abs(sl), nl = clamp((dot(N, L) + .8) / 3.24, 0., 1.), lum = dot(alb, vec3(.3, .59, .11)) + 1e-3;
  float li = smoothstep(.06, .4, lum); S += pow(alb, vec3(mix(mix(.74, .5, smoothstep(.02, .10, lum)), .92, li))) * mix(1., 1.3, li) * mix(nl, kk * .55, .35) * .3183 * mix(.62, .95, li) * pow(alb / lum, vec3(1. - vis)) * mix(1., .6, gloss * gloss);
  return S;
}`;
// Per strand point and per camera: the colour that this camera sees there. Worked out once, however wide or fine the hair is drawn.
// a = what is left of the width (0..63) + 64 x foam (0..31) + 1, negative beyond the cutting line that is being shown.
export const LOOK_FS = HEAD + EVAL + POS + SHADE + /* glsl */`
out vec4 o; uniform sampler2D tVis, tAlb, tPrev, tSeen; uniform vec4 uCull; uniform mat4 uHM, uMVP; uniform float uPrev, uTime, uNape; uniform vec3 uAxis, uEyeW;
float thin(ivec2 p, vec4 s3) { float q = mix(uCull.w, 1., 1. - smoothstep(uCull.y, uCull.z, texelFetch(tSeen, p, 0).x)), h = fract(s3.z * 61.7 + s3.x * 3.1); return q > .995 ? 1. : clamp((q - h) * 5. + .5, 0., 1.); }
void main() {
  ivec2 pc = ivec2(gl_FragCoord.xy); int s = pc.y * uSpr + pc.x / uPts, j = pc.x % uPts; if (s >= uCount || pc.x >= uSpr * uPts) { o = vec4(0, 0, 0, 1); return; } ivec2 k = sc(s);
  vec4 c = texelFetch(tPos, pc, 0), s3 = texelFetch(tS3, k, 0); int l = min(j, 1), r = min(uPts - 1 - j, 1);
  float slim = 1.; bool idle = false; if (uCull.x > 0.) { slim = thin(pc, s3); idle = slim <= 0. && thin(pc + ivec2(r, 0), s3) <= 0. && thin(pc - ivec2(l, 0), s3) <= 0.; }
  float x_ = float(MM - 1) * pow(clamp(c.w / uL, 0., 1.), IPW), fm = floor(texelFetch(tA, ivec2(int(x_ + .5), int(texelFetch(tS0, k, 0).x)), 0).y) / 255., fat = smoothstep(.08, .6, fm + .3 * (s3.z - .5) * smoothstep(0., .2, fm)) * step(.35, s3.y) * (1. - smoothstep(0., .085, uNape + .03 * s3.x - .01 - c.y));   // lathered hair: strands swell into soft ropes of foam
  float pack = 1. + floor(slim * 63. + .5) + 64. * floor(fat * 31. + .5); vec4 q = uMVP * vec4(c.xyz, 1.);
  //TEL if (!idle && any(greaterThan(abs(q.xy), vec2(1.5 * q.w)))) { o = vec4(.001, 0, 0, pack); return; }   // phone: black stands for hidden there, and this one only lies outside the picture
  if (idle || any(greaterThan(abs(q.xy), vec2(1.5 * q.w)))) { o = vec4(0, 0, 0, pack); return; }   // hidden or far outside the picture: no light to work out
  vec3 t = texelFetch(tPos, pc + ivec2(r, 0), 0).xyz - texelFetch(tPos, pc - ivec2(l, 0), 0).xyz; float tl = length(t); t = tl > 1e-7 ? t / tl : vec3(0, -1, 0); vec4 vis = texelFetch(tVis, pc, 0), al = texelFetch(tAlb, pc, 0);
  vec3 W = (uHM * vec4(c.xyz, 1.)).xyz, V = normalize(uEyeW - W), T = mat3(uHM) * t, albedo = al.rgb * al.rgb;
  vec3 ou = c.xyz - uAxis; ou.y = max(ou.y, 0.) * 1. ; ou = normalize(mat3(uHM) * (ou + vec3(0, 1e-4, 0)));
  T = normalize(T + (s3.y - .5) * .11 * ou + (s3.z - .5) * .05 * V);            // cuticle tilt differs per hair, breaks up the sheen
  vec3 fn = normalize(V - T * dot(V, T)), N = normalize(mix(fn, ou, .6)); vec3 col = vec3(0); float vv[3]; vv[0] = vis.x; vv[1] = vis.y; vv[2] = vis.z;
  gFlash = mix(1., .30 + 1.7 * smoothstep(.74, .97, fract(s3.z * 7.31 + s3.x * 1.73) + .10 * sin(c.w * 60. + s3.y * 40.)), smoothstep(.86, 1., al.a));
  for (int i = 0; i < 3; i++) { if (uLcol[i].r + uLcol[i].g + uLcol[i].b <= 0.) continue; col += hairLobes(T, V, uLdirW[i], N, albedo, al.a, uArea[i], vv[i]) * uLcol[i] * vv[i]; }
  vec3 am = ambient(N), rf = ambient(normalize(reflect(-V, N))); float ao = vis.w;
  col += sqrt(albedo) * mix(albedo, sqrt(albedo), .25) * am * mix(ao, 1., .06) * 1.05 + rf * tint(albedo, al.a) * ao * ao * mix(.018, .06, al.a) * uSheen * uSheen;
  { float dk = 1. - smoothstep(.05, .11, dry_(albedo, al.a)); col *= mix(vec3(1.), pow(albedo / max(albedo.r, max(albedo.g, albedo.b)), vec3(.2)) * 1.02, dk); }   // dark hair stays warm in its shine, light hair is left as it is
  if (uPrev > 0.) { float pv = texelFetch(tPrev, k, 0).x, e = smoothstep(0., .004, c.w - pv) * uPrev; col = mix(col, col * .55 + vec3(.95, .62, .45) * (.30 + .06 * sin(uTime * 5. - c.w * 60.)), e * .75); if (e > .5) pack = -pack; }
  if (fat > 0.) { vec3 fl = ambient(ou) * mix(ao, 1., .35) * .95; for (int i = 0; i < 3; i++) fl += uLcol[i] * clamp(dot(ou, uLdirW[i]) * .6 + .4, 0., 1.) * .3 * mix(vv[i], 1., .3); col = mix(col, fl * .9, min(1., fat * 1.4)); }
  o = vec4(clamp(col, vec3(0.), vec3(6e4)), pack);
}`;
export const HAIR_VS = HEAD + EVAL + POS + RIBBON + /* glsl */`
uniform sampler2D tLook; uniform float uKeep, uWide;
out vec3 vCol; out vec2 vA, vF; flat out float vH;
vec3 open_(float a) { float v = abs(a) - 1.; return vec3(mod(v, 64.) / 63., floor(v / 64.) / 31., a < 0. ? .55 : 1.); }   // width left, foam, cover
void main() {
  int s = gl_InstanceID, j = int(position.y); ivec2 k = sc(s), pc = ivec2((s % uSpr) * uPts + j, s / uSpr); int l = min(j, 1), r = min(uPts - 1 - j, 1);
  //TEL { vec4 h = texelFetch(tLook, pc, 0); if (abs(h.a) < 1.5 && h.r + h.g + h.b == 0.) { gl_Position = vec4(2., 2., 2., 1.); return; } }   // phone: hidden, and so are its neighbours
  vec4 c = texelFetch(tPos, pc, 0), a = texelFetch(tPos, pc - ivec2(l, 0), 0), b = texelFetch(tPos, pc + ivec2(r, 0), 0), lk = texelFetch(tLook, pc, 0), s3 = texelFetch(tS3, k, 0); float wsc = texelFetch(tS2, k, 0).w, cut = texelFetch(tS0, k, 0).w;
  bool blunt = wsc >= 10.; wsc = mod(wsc, 10.); vec3 t = b.xyz - a.xyz, col = lk.rgb, e = open_(lk.a);
  if (fract(position.y) > .25) {                                                         // halfway to the next point, on the curve through four points
    vec3 a_ = j > 0 ? a.xyz : 2. * c.xyz - b.xyz, d_ = j + 2 < uPts ? texelFetch(tPos, pc + ivec2(2, 0), 0).xyz : 2. * b.xyz - c.xyz; t = 1.125 * (b.xyz - c.xyz) - .125 * (d_ - a_);
    c = vec4(.5625 * (c.xyz + b.xyz) - .0625 * (a_ + d_), .5 * (c.w + b.w)); vec4 ln = texelFetch(tLook, pc + ivec2(r, 0), 0); col = .5 * (col + ln.rgb); e = .5 * (e + open_(ln.a));
  } float tl = length(t); t = tl > 1e-7 ? t / tl : vec3(0, -1, 0);
  float tt = c.w / max(cut, 1e-4), tp = blunt ? 1. : 1. - .6 * smoothstep(.9, 1., tt), fat = e.y, alpha; slim = e.x;
  gl_Position = ribbon(c.xyz, t, position.x, uWidth * wsc * tp * uWide * clamp((uKeep - float(s)) / (.12 * uKeep), 0., 1.) + fat * (.0002 + .0011 * s3.z * s3.z) * (.55 + .45 * sin(c.w * (260. + 200. * s3.y) + s3.x * 9.)) , modelViewMatrix, projectionMatrix, alpha);
  vCol = col; vA = vec2(alpha * e.z, position.x); vF = vec2(fat, c.w * 900.); vH = s3.z;
}`;
export const HAIR_FS = HEAD + /* glsl */`
#define gl_FragColor oC
layout(location = 0) out highp vec4 oC;
in vec3 vCol; in vec2 vA, vF; flat in float vH; uniform float uDither, uExposureFix;
void main() {
  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy + vH * 71., vec2(.06711056, .00583715))));
  float al = vA.x; n = fract(vH * 61.7 + .05 * n); al = clamp((al - n) * uDither + .5, 0., 1.); if (al < .1) discard;   // spread coverage over pixels, otherwise layers never close
  float vy = clamp(vA.y, -1., 1.), sh = 1. - .16 * vy * vy; vec3 cc = max(vCol, vec3(0.)); if (!(cc.r + cc.g + cc.b < 1e4)) discard;
  if (vF.x > .02) { vec2 q = vec2(vy * 2.2 + vH * 40., vF.y * .9 + vH * 91.); vec2 b = fract(q) - .5; float h = fract(sin(dot(floor(q), vec2(12.9898, 78.233))) * 43758.5453); float r = length(b) / (.32 + .2 * h); sh *= mix(1., (1. - .34 * vy * vy) * (.9 + .16 * smoothstep(1., .55, r) - .12 * smoothstep(.25, 0., abs(r - .95)) + .1 * smoothstep(.35, 0., length(b + .12))), vF.x); }
  oC = vec4(cc * sh, al);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
