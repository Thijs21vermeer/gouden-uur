import * as THREE from 'three';

/*
 * The white pencil: three measuring lines on each side and the outline of the brow she is going to get. Drawn on the skin itself
 * (the layer of wax.js), as sharp as you come close. edge(side, x) gives the lower and upper line of the wanted brow.
 */
const N = 512;
export class Lines {
  constructor(S, wax) {
    this.S = S; this.wax = wax; this.data = new Float32Array(N * 4); this.tex = new THREE.DataTexture(this.data, N, 1, THREE.RGBAFormat, THREE.FloatType); const U = this.U = { ...S.ground.U, tWax: wax.U.tWax, tEdge: { value: this.tex }, uLines: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uOn: { value: new Float32Array(6) }, uOut: { value: 0 }, uWide: { value: wax.W * 0.00025 }, uLow: { value: wax.y0 } };
    const m = this.mat = new THREE.MeshStandardMaterial({ color: '#f3efe8', roughness: 0.8, transparent: true, depthWrite: false, envMapIntensity: 0.6 });
    m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('void main() {', () => wax.vert + 'void main() {\n\twaxPlace();').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = wN;').replace('#include <begin_vertex>', 'vec3 transformed = wP;').replace('#include <project_vertex>', '#include <project_vertex>\n\t{ vec4 q = projectionMatrix * ( mvPosition + vec4( 0.0, 0.0, 0.0004, 0.0 ) ); gl_Position.z = q.z / q.w * gl_Position.w; }');
      s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vWP; uniform sampler2D tEdge; uniform vec4 uLines[ 6 ]; uniform float uOn[ 6 ], uOut, uWide, uLow;
float pn( vec2 p ) { vec2 i = floor( p ), f = p - i; f = f * f * ( 3.0 - 2.0 * f ); vec4 h = fract( sin( vec4( dot( i, vec2( 127.1, 311.7 ) ), dot( i + vec2( 1, 0 ), vec2( 127.1, 311.7 ) ), dot( i + vec2( 0, 1 ), vec2( 127.1, 311.7 ) ), dot( i + 1.0, vec2( 127.1, 311.7 ) ) ) ) * 43758.5453 ); return mix( mix( h.x, h.y, f.x ), mix( h.z, h.w, f.x ), f.y ); }
vec3 edgeAt( float x ) { float f = ( x / uWide + 0.5 ) * ${N}.0 - 0.5; int i = int( floor( f ) ); return mix( texelFetch( tEdge, ivec2( clamp( i, 0, ${N - 1} ), 0 ), 0 ).xyz, texelFetch( tEdge, ivec2( clamp( i + 1, 0, ${N - 1} ), 0 ), 0 ).xyz, f - floor( f ) ); }
float stroke( float d, float w, float px ) { return smoothstep( w + px, w - px, d ) * min( 1.0, w * 2.0 / px ); }
void main() {`).replace('#include <map_fragment>', `
	vec2 p = vWP.xy - vec2( 0.0, uLow ); float px = max( length( fwidth( p ) ) * 0.6, 1e-6 ), a = 0.0;
	for ( int k = 0; k < 6; k ++ ) { if ( uOn[ k ] <= 0.0 ) continue; vec2 A = uLines[ k ].xy, D = uLines[ k ].zw - A; float t = clamp( dot( p - A, D ) / dot( D, D ), 0.0, 1.0 ); if ( t > uOn[ k ] ) continue; a = max( a, stroke( length( p - A - D * t ), 0.00016, px ) * smoothstep( 0.0, 0.04, t ) * smoothstep( 1.0, 0.96, t ) ); }
	if ( uOut > 0.0 ) { vec3 e = edgeAt( p.x ), g = ( edgeAt( p.x + 0.0004 ) - edgeAt( p.x - 0.0004 ) ) / 0.0008; float in1 = smoothstep( 0.02, 0.98, e.z ); if ( e.z > 0.5 ) a = max( a, uOut * max( stroke( abs( p.y - e.x ) / sqrt( 1.0 + g.x * g.x ), 0.00011, px ), stroke( abs( p.y - e.y ) / sqrt( 1.0 + g.y * g.y ), 0.00011, px ) ) ); else if ( e.z > 0.001 && p.y > e.x && p.y < e.y ) a = max( a, uOut * 0.9 ); }
	float grain = pn( vWP.xy * 9000.0 ) * 0.6 + pn( vWP.xy * 3700.0 ) * 0.4; diffuseColor.a = a * mix( 0.45, 1.0, smoothstep( 0.22, 0.60, grain ) ) * 0.86; if ( diffuseColor.a < 0.004 ) discard;`);
    }; m.customProgramCacheKey = () => 'brow-lines';
    this.mesh = new THREE.Mesh(wax.geo, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.raycast = () => {}; this.mesh.visible = false; S.mesh.add(this.mesh); this.show = 0; this.want = 0;
  }
  /** edge(x) = lower and upper line, ends(side) = where it begins and stops. This table is the line: what is drawn, and where the scissors cut. */
  outline(edge, ends) {
    const W = this.U.uWide.value, y0 = this.U.uLow.value, D = this.data, E = [ends(0), ends(1)], c = W / N;
    for (let i = 0; i < N; i++) { const x = ((i + 0.5) / N - 0.5) * W, [a, b] = E[x < 0 ? 1 : 0], ax = Math.abs(x), e = edge((x < 0 ? -1 : 1) * Math.min(b - 1e-6, Math.max(a + 1e-6, ax))) || [y0, y0], z = 0.5 + Math.min(ax - a, b - ax) / c; D[i * 4] = e[0] - y0; D[i * 4 + 1] = e[1] - y0; D[i * 4 + 2] = Math.min(1, Math.max(0, z)); D[i * 4 + 3] = 0; }
    this.ends = E; this.tex.needsUpdate = true;
  }
  /** Lower and upper line at x, from the table. */
  at(x, o = [0, 0]) { const f = (x / this.U.uWide.value + 0.5) * N - 0.5, i = Math.min(N - 2, Math.max(0, Math.floor(f))), u = f - i, q = i * 4, D = this.data, y0 = this.U.uLow.value; o[0] = y0 + D[q] + (D[q + 4] - D[q]) * u; o[1] = y0 + D[q + 1] + (D[q + 5] - D[q + 1]) * u; return o; }
  /** Metres outside the line at (x, y); below 0 = within it. */
  out(x, y) { const e = this.at(x, this._o ??= [0, 0]), [a, b] = this.ends[x < 0 ? 1 : 0], ax = Math.abs(x), side = Math.max(a - ax, ax - b), v = Math.max(e[0] - y, y - e[1]); return side > 0 ? Math.hypot(side, Math.max(0, v)) : Math.max(v, side); }
  line(k, a, b) { this.U.uLines.value[k].set(a[0], a[1] - this.U.uLow.value, b[0], b[1] - this.U.uLow.value); this.on ??= new Float32Array(6); this.on[k] = 1; }
  update(dt) { const O = this.U.uOn.value; for (let k = 0; k < 6; k++) { const w = this.on?.[k] || 0; O[k] = w > O[k] ? Math.min(w, O[k] + dt / 0.16) : Math.max(w, O[k] - dt / 0.4); } this.U.uOut.value += (this.want - this.U.uOut.value) * (1 - Math.exp(-dt / 0.18)); this.mesh.visible = this.U.uOut.value > 0.01 || O.some(v => v > 0); }
  dispose() { this.mesh.removeFromParent(); this.mat.dispose(); this.tex.dispose(); }
}
