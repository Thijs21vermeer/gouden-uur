import * as THREE from 'three';

const N = 720, JETS = 26, V = (x, y, z) => new THREE.Vector3(x, y, z);
const JET = 0, DROP = 1, RUN = 2, MIST = 3, STEAM = 4;
/** How far the hair is from the working point, in metres: the game holds these tools that far away. */
const AWAY = { shower: 0.10, spraybottle: 0.20, hairspray: 0.20 };

const vertex = /* glsl */`
attribute vec4 aP, aV, aK;                   // place and birth; speed and life; kind, size, chance, strength
uniform float uTime, uH; uniform vec3 uHead, uSize;
varying vec2 vQ; varying vec4 vK; varying float vAge, vThin, vLen;
#include <common>
/* water that runs down the outside of the hair: over the round of the head first, straight down after that */
vec3 path( float s, float turn, float k ) {
	float r = 0.5 * ( uSize.x + uSize.y ) * k, a = min( s / r, 1.5708 ); turn += 0.022 * sin( s * 24.0 + aK.z * 40.0 );
	return uHead + vec3( uSize.x * k * sin( a ) * sin( turn ), uSize.y * k * cos( a ) - max( 0.0, s - 1.5708 * r ), uSize.z * k * sin( a ) * cos( turn ) );
}
void main() {
	float t = uTime - aP.w, age = t / max( aV.w, 1e-4 ), kind = aK.x, size = aK.y; vQ = vec2( position.x, position.y ); vK = aK; vAge = age; vThin = 1.0; vLen = 0.0;
	if ( age < 0.0 || age > 1.0 || aK.w <= 0.0 ) { gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 ); return; }
	vec3 p, along = vec3( 0.0 ); float wide = size, ahead = 0.0;
	if ( kind < 0.5 ) { float l = position.y; p = aP.xyz + aV.xyz * l; p.y -= 0.35 * l * l * dot( aV.xyz, aV.xyz ); along = aV.xyz; vLen = length( aV.xyz ) * l; ahead = 0.002; }
	else if ( kind < 1.5 ) { p = aP.xyz + aV.xyz * t; p.y -= 4.9 * t * t; vec3 v = aV.xyz - vec3( 0.0, 9.8 * t, 0.0 ); p += v * 0.006 * ( position.y - 0.5 ); along = v; ahead = 0.004; }
	else if ( kind < 2.5 ) { float s = aV.x + aV.y * t + 0.55 * t * t, L = 0.03 + 0.05 * aK.z; float q = max( 0.0, s + L * ( position.y - 0.5 ) ); p = path( q, aV.z, aP.x ); along = path( q + 0.004, aV.z, aP.x ) - path( max( 0.0, q - 0.004 ), aV.z, aP.x ); ahead = 0.016; }
	else if ( kind < 3.5 ) { float d = ( 1.0 - exp( - t * 5.0 ) ) / 5.0; p = aP.xyz + aV.xyz * d; p.y -= 0.10 * t * t; wide = size * ( 1.0 + 5.5 * sqrt( age ) ); ahead = 0.02; }
	else { float d = ( 1.0 - exp( - t * 1.1 ) ) / 1.1; p = aP.xyz + aV.xyz * d + vec3( 0.018 * sin( t * 1.7 + aK.z * 30.0 ), 0.0, 0.018 * cos( t * 1.3 + aK.z * 50.0 ) ) * age; wide = size * ( 0.7 + 1.9 * age ); ahead = 0.03; }
	vec4 mv = viewMatrix * vec4( p, 1.0 ); float px = - mv.z * 2.0 / ( projectionMatrix[ 1 ][ 1 ] * uH );
	if ( kind < 2.5 ) {      // never thinner than a pixel and a half: thinner turns into fainter
		vec2 dir = ( viewMatrix * vec4( along, 0.0 ) ).xy; dir = dot( dir, dir ) > 1e-12 ? normalize( dir ) : vec2( 0.0, 1.0 ); float w = max( wide, 0.75 * px ); vThin = min( 1.0, wide / w ); mv.xy += vec2( - dir.y, dir.x ) * position.x * w;
	} else mv.xy += vec2( position.x, position.y * 2.0 - 1.0 ) * wide;
	if ( mv.z > - 0.12 ) { gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 ); return; }
	gl_Position = projectionMatrix * mv; vec4 near = projectionMatrix * vec4( mv.xy, mv.z + ahead, 1.0 ); gl_Position.z = near.z / near.w * gl_Position.w;   // a little nearer for the depth test only
}`;

const fragment = /* glsl */`
uniform float uTime; uniform vec3 uLight, uAir; varying vec2 vQ; varying vec4 vK; varying float vAge, vThin, vLen;
float h1( float n ) { return fract( sin( n * 127.1 ) * 43758.5453 ); }
float n1( float x ) { float i = floor( x ), f = fract( x ); return mix( h1( i ), h1( i + 1.0 ), f * f * ( 3.0 - 2.0 * f ) ); }
float h2( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
float n2( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h2( i ), h2( i + vec2( 1.0, 0.0 ) ), f.x ), mix( h2( i + vec2( 0.0, 1.0 ) ), h2( i + 1.0 ), f.x ), f.y ); }
void main() {
	float a, side = vQ.x, s = side * side; vec3 c;
	if ( vK.x < 2.5 ) {       // water: clear in the middle, bright where it bends the window's light, dark at the other edge
		float body = 1.0 - s; float glint = exp( - 14.0 * ( side - 0.35 ) * ( side - 0.35 ) ), edge = smoothstep( 0.35, 1.0, - side );
		float ends = vK.x < 0.5 ? smoothstep( 0.0, 0.03, vQ.y ) : smoothstep( 0.0, 0.35, vQ.y ) * smoothstep( 1.0, 0.8, vQ.y );
		float broken = vK.x < 0.5 ? mix( 1.0, smoothstep( 0.25, 0.62, n1( vLen * 210.0 - uTime * 620.0 + vK.z * 91.0 ) ), smoothstep( 0.02, 0.09, vLen ) ) : 1.0;
		if ( vK.x > 1.5 ) broken = 0.55 + 0.45 * n1( vQ.y * 5.0 + vK.z * 60.0 );
		a = body * ( 0.30 + 0.62 * glint + 0.22 * edge ) * ends * broken * vThin * vK.w; if ( vK.x > 0.5 ) a *= smoothstep( 1.0, 0.6, vAge ) * smoothstep( 0.0, 0.08, vAge );
		c = mix( uAir * 0.75, uLight * 0.85, saturate( glint * 1.1 ) ) * mix( 1.0, 0.35, edge );
	} else {
		vec2 q = vec2( vQ.x, vQ.y * 2.0 - 1.0 ); float r2 = dot( q, q ); if ( r2 > 1.0 ) discard; float soft = ( 1.0 - r2 ) * ( 1.0 - r2 );
		if ( vK.x < 3.5 ) { float grain = n2( q * 9.0 + vK.z * 50.0 ); a = soft * ( 0.6 + 0.8 * grain ) * vK.w * pow( 1.0 - vAge, 1.6 ) * smoothstep( 0.0, 0.05, vAge ); c = mix( uAir, uLight, 0.65 ); }
		else { vec2 w = q * 1.7 + vec2( vK.z * 40.0, - uTime * 0.22 + vK.z * 17.0 ); float curl = n2( w + 0.8 * n2( w * 2.1 ) ) * 0.65 + n2( w * 2.7 ) * 0.35; a = soft * smoothstep( 0.32, 0.78, curl ) * vK.w * smoothstep( 0.0, 0.25, vAge ) * smoothstep( 1.0, 0.45, vAge ); c = mix( uAir, uLight, 0.22 ); }
	}
	if ( a < 0.002 ) discard;
	gl_FragColor = vec4( c, min( a, 0.92 ) );
	#include <colorspace_fragment>
}`.replace('void main', '#ifndef saturate\n#define saturate( a ) clamp( a, 0.0, 1.0 )\n#endif\nvoid main');

/**
 * Water, mist and steam: one draw call, worked out on the graphics chip, and not drawn at all when nothing is in the air.
 * By itself it follows the tool in the hand: the shower runs, bottle and can spray and hot irons steam while their action is
 * above zero. Every function can also be called by hand; null gives it back to the tool.
 */
export class Effects {
  constructor(scene, tools, { head = V(0, 1.25, 0), basin = null, sizes = [0.080, 0.118, 0.100] } = {}) {
    this.tools = tools; this.basin = basin; this.auto = true; this.warmth = 0.7; this.own = { water: null, mist: null, steam: null }; this.t = 0; this.next = JETS; this.until = 0; this.left = {}; this.live = false;
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 1, 1, 5).translate(0, 0.5, 0); g.index = q.index; g.setAttribute('position', q.attributes.position);
    this.P = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.S = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.K = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4);
    for (const [n, a] of [['aP', this.P], ['aV', this.S], ['aK', this.K]]) { a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); } g.instanceCount = N;
    this.U = { uTime: { value: 0 }, uH: { value: 900 }, uHead: { value: head.clone() }, uSize: { value: V(...sizes) }, uLight: { value: new THREE.Color(1.55, 1.42, 1.24) }, uAir: { value: new THREE.Color(0.62, 0.55, 0.47) } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false, side: THREE.DoubleSide })); this.mesh.name = 'effects';
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.castShadow = this.mesh.receiveShadow = false; this.mesh.raycast = () => {}; this.mesh.visible = false; scene.add(this.mesh);
    this.at = V(0, 0, 0); this.dir = V(0, 0, 1); this.hit = V(0, 0, 0); this.a = V(0, 0, 0); this.b = V(0, 0, 0); this.x = V(1, 0, 0); this.y = V(0, 1, 0); this.dirty = [0, N];
  }
  /** Water from the shower in the hand, 0..1; null follows the tool. `warmth` 0..1 sets how much it steams. */
  water(amount = null, warmth) { this.own.water = amount; if (warmth !== undefined) this.warmth = Math.min(1, Math.max(0, warmth)); }
  /** Fine mist from the tool in the hand, 0..1; null follows the tool. */
  mist(amount = null) { this.own.mist = amount; }
  /** Light steam, 0..1, at a point in the room, at 'basin' or at the tool in the hand; null follows the tool. */
  steam(amount = null, where = null) { this.own.steam = amount === null ? null : { amount, where: where === 'basin' ? this.basin : where?.isVector3 ? where.clone() : null }; }
  /** Everything out of the air at once. */
  clear() { this.K.array.fill(0); this.touch(0, N); this.until = 0; this.mesh.visible = false; }

  touch(i, n = 1) { this.dirty[0] = Math.min(this.dirty[0], i); this.dirty[1] = Math.max(this.dirty[1], i + n); }
  put(i, kind, p, v, life, size, strength) { const j = i * 4; this.P.array.set([p.x, p.y, p.z, this.t], j); this.S.array.set([v.x, v.y, v.z, life], j); this.K.array.set([kind, size, Math.random(), strength], j); this.touch(i); }
  add(kind, p, v, life, size, strength) { this.put(this.next, kind, p, v, life, size, strength); this.next = this.next + 1 < N ? this.next + 1 : JETS; this.until = Math.max(this.until, this.t + life); }
  /** How many of something this frame, for a rate per second. */
  count(key, rate, dt) { const n = (this.left[key] || 0) + rate * dt; this.left[key] = n - Math.floor(n); return Math.min(40, Math.floor(n)); }

  update(dt, height) {
    this.t += dt; if (this.t > 600 && this.t > this.until) { this.t = 0; this.until = 0; this.K.array.fill(0); this.touch(0, N); }
    const T = this.tools, on = T.holder.visible, name = on ? T.name || '' : '', act = this.auto && on ? T.goal || 0 : 0, r = () => Math.random() * 2 - 1, { a, b, at, dir, hit, x, y } = this;
    const water = this.own.water ?? (/shower/.test(name) ? act : 0), can = /hairspray/.test(name), mist = this.own.mist ?? (can || /spraybottle/.test(name) ? act : 0), S = this.own.steam, hot = S ? S.amount : /curler|straightener/.test(name) ? act * 0.7 : 0;
    if (on) { at.copy(T.holder.position); dir.set(0, 0, 1).applyQuaternion(T.holder.quaternion); x.set(1, 0, 0).applyQuaternion(T.holder.quaternion); y.set(0, 1, 0).applyQuaternion(T.holder.quaternion); hit.copy(at).addScaledVector(dir, AWAY[name] || 0.1); }
    if (water > 0.03 && on) {
      const E = this.U.uHead.value, R = this.U.uSize.value;
      for (let i = 0; i < JETS; i++) { const ring = i < 5 ? 0.008 : i < 14 ? 0.0165 : 0.024, q = i * 2.39996; a.copy(at).addScaledVector(x, ring * Math.cos(q)).addScaledVector(y, ring * Math.sin(q)); b.copy(dir).addScaledVector(x, 0.16 * ring / 0.024 * Math.cos(q)).addScaledVector(y, 0.16 * ring / 0.024 * Math.sin(q)).multiplyScalar((AWAY.shower + 0.025) * (0.9 + 0.1 * water)); const j = i * 4; this.P.array.set([a.x, a.y, a.z, this.t - 0.5], j); this.S.array.set([b.x, b.y, b.z, 1], j); this.K.array.set([JET, 0.00055, i / JETS, Math.min(1, water * 1.2)], j); } this.touch(0, JETS); this.jets = true;
      const spot = s => a.copy(hit).addScaledVector(x, s * r()).addScaledVector(y, s * r());
      for (let n = this.count('drop', 150 * water, dt); n--;) { spot(0.024); b.copy(a).sub(E).setY(0).normalize().multiplyScalar(0.35 + 0.5 * Math.random()).addScaledVector(x, 0.45 * r()).addScaledVector(y, 0.45 * r()); b.y += 0.25 * r() + 0.2; this.add(DROP, a, b, 0.16 + 0.2 * Math.random(), 0.0005 + 0.0006 * Math.random(), 0.8); }
      for (let n = this.count('run', 190 * water, dt); n--;) {   // where it lands on the round of the head tells how thick the hair is there
        spot(0.042); b.copy(a).sub(E); const k = Math.min(1.75, Math.max(1.02, a.y > E.y ? Math.hypot(b.x / R.x, b.y / R.y, b.z / R.z) : Math.hypot(b.x / R.x, b.z / R.z))), rr = 0.5 * (R.x + R.y) * k, s = b.y > 0 ? rr * Math.acos(Math.min(1, b.y / (R.y * k))) : 1.5708 * rr - b.y, turn = Math.atan2(b.x / R.x, b.z / R.z);
        this.add(RUN, a.set(k, 0, 0), b.set(s, 0.22 + 0.2 * Math.random(), turn), 0.45 + 0.35 * Math.random(), 0.0008 + 0.0016 * Math.random() ** 2, 0.30 + 0.25 * Math.random());
      }
      for (let n = this.count('spray', 16 * water, dt); n--;) { spot(0.02); b.copy(dir).multiplyScalar(-0.18).addScaledVector(x, 0.2 * r()).addScaledVector(y, 0.2 * r()); this.add(MIST, a, b, 0.35 + 0.3 * Math.random(), 0.008, 0.10); }
      for (let n = this.count('warm', 7 * water * this.warmth, dt); n--;) { spot(0.03); a.addScaledVector(dir, -0.02); this.add(STEAM, a, b.set(0.03 * r(), 0.09 + 0.05 * Math.random(), 0.03 * r()), 1.5 + Math.random(), 0.035, 0.24); }
    } else if (this.jets) { this.jets = false; for (let i = 0; i < JETS; i++) this.K.array[i * 4 + 3] = 0; this.touch(0, JETS); }
    if (mist > 0.03 && on) {     // the bottle goes in puffs, the can keeps on
      this.puff = ((this.puff || 0) + dt) % 0.5; const now = can ? 1 : this.puff < 0.14 ? 3 : 0, open = can ? 0.2 : 0.3;
      for (let n = this.count('mist', (can ? 170 : 130) * now * mist, dt); n--;) { b.copy(dir).addScaledVector(x, open * r() * Math.random()).addScaledVector(y, open * r() * Math.random()).normalize().multiplyScalar(0.95 + 0.5 * Math.random()); a.copy(at).addScaledVector(dir, 0.012 * Math.random()); this.add(MIST, a, b, 0.32 + 0.38 * Math.random(), can ? 0.0040 : 0.0050, can ? 0.30 : 0.42); }
      if (!can) for (let n = this.count('bead', 120 * now * mist, dt); n--;) { b.copy(dir).addScaledVector(x, 0.26 * r()).addScaledVector(y, 0.26 * r()).multiplyScalar(1.3 + 0.7 * Math.random()); this.add(DROP, at, b, 0.10 + 0.05 * Math.random(), 0.0004, 0.8); }
    }
    if (hot > 0.03) { const p = S?.where || (on ? at : null); if (p) { const wide = S?.where ? 0.075 : 0.018; for (let n = this.count('steam', (S?.where ? 11 : 12) * hot, dt); n--;) { a.copy(p); a.x += wide * r(); a.z += wide * r(); this.add(STEAM, a, b.set(0.02 * r(), 0.09 + 0.06 * Math.random(), 0.02 * r()), 1.3 + Math.random(), S?.where ? 0.031 : 0.024, S?.where ? 0.38 : 0.42); } } }
    const show = this.jets || this.t < this.until; this.mesh.visible = show; if (!show) return; this.U.uTime.value = this.t; this.U.uH.value = height;
    if (this.dirty[1] > this.dirty[0]) for (const q of [this.P, this.S, this.K]) { if (q.updateRanges.length > 6) { q.clearUpdateRanges(); q.addUpdateRange(0, N * 4); } else q.addUpdateRange(this.dirty[0] * 4, (this.dirty[1] - this.dirty[0]) * 4); q.needsUpdate = true; }   // three empties the list once it has sent them
    this.dirty[0] = N; this.dirty[1] = 0;
  }
}
