import * as THREE from 'three';

const cam = new THREE.Camera();

/**
 * Everything below the neck hangs on one bone, so a sway of her chest would push her lap, the cape and its hem through
 * the chair. This keeps whatever sits in the chair where it is: from the chest down to the arm rests the movement fades out.
 *
 *   const h = Hold.create(root, chestBone, group); h.wear(mesh, material); h.update() after the bones have moved
 */
export class Hold {
  static create(root, bone, group) { let mesh = null; root.traverse(o => { if (!mesh && o.isSkinnedMesh && o.skeleton.bones.includes(bone)) mesh = o; }); return mesh ? new Hold(mesh, bone, group) : null; }
  constructor(mesh, bone, group) {
    this.group = group; this.rest = new THREE.Matrix4().multiplyMatrices(bone.matrixWorld, mesh.skeleton.boneInverses[mesh.skeleton.bones.indexOf(bone)]).premultiply(group.matrixWorld.clone().invert());
    this.uniforms = { uStill: { value: new THREE.Matrix4() } }; this.worn = new WeakSet(); this.update();
  }
  update() { this.uniforms.uStill.value.multiplyMatrices(this.group.matrixWorld, this.rest); }
  /**
   * How far a point (rest pose) follows the chest: 0 = sits still, 1 = moves along. The chair goes round her like a shell
   * and is 0.87 m high, so at her sides and behind her back things keep still up to there, and in her lap up to the belt.
   */
  weight(x, y, z) { const S = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, shell = Math.max(S(0.15, 0.22, Math.abs(x)), S(0.08, 0.15, -z)); return S(0.66, 0.80, y) * (1 - shell) + S(0.875, 0.99, y) * shell; }
  static GLSL = `uniform mat4 uStill;
float lookHold( vec3 p ) { float shell = max( smoothstep( 0.15, 0.22, abs( p.x ) ), smoothstep( 0.08, 0.15, - p.z ) ); return mix( smoothstep( 0.66, 0.80, p.y ), smoothstep( 0.875, 0.99, p.y ), shell ); }
`;
  patch(shader) {
    Object.assign(shader.uniforms, this.uniforms); const v = shader.vertexShader; if (!v.includes('#include <skinning_vertex>')) return console.warn('look: no place to hold the lap still');
    shader.vertexShader = v.replace('void main() {', Hold.GLSL + 'void main() {').replace('#include <skinning_vertex>', `#include <skinning_vertex>
	#ifdef USE_SKINNING
		transformed = mix( ( bindMatrixInverse * uStill * skinVertex ).xyz, transformed, lookHold( skinVertex.xyz ) );
	#endif`);
  }
  /** On top of whatever the material changes already; its shadow keeps still as well. */
  wear(mesh, m) {
    if (!mesh.isSkinnedMesh) return;
    if (!this.worn.has(m)) { this.worn.add(m); const before = m.onBeforeCompile, key = m.customProgramCacheKey; m.onBeforeCompile = (s, r) => { before.call(m, s, r); this.patch(s); }; m.customProgramCacheKey = () => key.call(m) + 'hold'; }
    const d = mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.onBeforeCompile = s => this.patch(s); d.customProgramCacheKey = () => 'look-hold-depth';
  }
}

/**
 * Works out the moving shape of a mesh once per frame. A face has some fifty shapes, and three adds them up for every
 * vertex in every draw: the picture, the mirror, two shadow maps and the light inside the skin. Here one small pass writes
 * the finished positions and normals into two textures, and all those draws only read them. The picture is the same.
 *
 *   const d = Deformer.create(renderer, mesh, { skin: true, before }); d.patch(shader) in onBeforeCompile; d.update() each frame
 *
 * `skin`: bones are included as well. `before(shader)`: the same shader change the material makes to the shape (lids).
 * The mesh keeps its attributes; only the shapes move over to the pass, so that they are stored once.
 */
export class Deformer {
  static create(renderer, mesh, options) { return renderer.getContext().getExtension('EXT_color_buffer_float') && mesh?.geometry?.morphAttributes.position ? new Deformer(renderer, mesh, options) : null; }

  constructor(renderer, mesh, { skin = false, before = null, hold = null } = {}) {
    const g = mesh.geometry, n = g.attributes.position.count, W = 256, H = Math.ceil(n / W); this.renderer = renderer; this.mesh = mesh; this.skin = skin && mesh.isSkinnedMesh;
    this.rt = new THREE.WebGLRenderTarget(W, H, { count: 2, type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false });
    const full = new THREE.BufferGeometry(), slim = new THREE.BufferGeometry();
    for (const k in g.attributes) { slim.setAttribute(k, g.attributes[k]); if (/^(position|normal|skinIndex|skinWeight)$/.test(k)) full.setAttribute(k, g.attributes[k]); }
    slim.setIndex(g.index); for (const x of g.groups) slim.addGroup(x.start, x.count, x.materialIndex); slim.name = g.name; slim.userData = g.userData; slim.boundingBox = g.boundingBox; slim.boundingSphere = g.boundingSphere;
    full.morphAttributes = g.morphAttributes; full.morphTargetsRelative = g.morphTargetsRelative; full.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e3);
    const bones = this.skin ? mesh.skeleton.bones.length : 1; this.bones = Array.from({ length: bones }, () => new THREE.Matrix4()); this.tmp = new THREE.Matrix4();
    const m = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { uBones: { value: this.bones }, ...(this.skin && hold ? hold.uniforms : {}), uToMesh: { value: mesh.bindMatrixInverse }, uToRest: { value: mesh.bindMatrix } },
      vertexShader: `#include <common>
#include <morphtarget_pars_vertex>
uniform mat4 uBones[ ${bones} ]; ${this.skin && hold ? Hold.GLSL + 'uniform mat4 uToMesh, uToRest;' : ''} ${this.skin ? 'in vec4 skinIndex; in vec4 skinWeight;' : ''}
out vec3 vP; out vec3 vN;
void main() {
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	${this.skin ? `mat4 b = uBones[ int( skinIndex.x ) ] * skinWeight.x + uBones[ int( skinIndex.y ) ] * skinWeight.y + uBones[ int( skinIndex.z ) ] * skinWeight.z + uBones[ int( skinIndex.w ) ] * skinWeight.w;
	${hold ? 'vec4 seat = uToRest * vec4( transformed, 1.0 ); transformed = mix( ( uToMesh * uStill * seat ).xyz, ( b * vec4( transformed, 1.0 ) ).xyz, lookHold( seat.xyz ) );' : 'transformed = ( b * vec4( transformed, 1.0 ) ).xyz;'} objectNormal = mat3( b ) * objectNormal;` : ''}
	vP = transformed; vN = objectNormal; gl_PointSize = 1.0;
	gl_Position = vec4( ( vec2( gl_VertexID % ${W}, gl_VertexID / ${W} ) + 0.5 ) / vec2( ${W}.0, ${H}.0 ) * 2.0 - 1.0, 0.0, 1.0 );
}`,
      fragmentShader: 'layout( location = 0 ) out vec4 a; layout( location = 1 ) out vec4 b; in vec3 vP; in vec3 vN; void main() { a = vec4( vP, 1.0 ); b = vec4( vN, 0.0 ); }'
    });
    before?.(m);
    this.points = new THREE.Points(full, m); this.points.frustumCulled = false; this.points.morphTargetInfluences = mesh.morphTargetInfluences; this.points.morphTargetDictionary = mesh.morphTargetDictionary;
    this.scene = new THREE.Scene(); this.scene.add(this.points); this.scene.matrixWorldAutoUpdate = false;
    this.uniforms = { tShapeP: { value: this.rt.textures[0] }, tShapeN: { value: this.rt.textures[1] } }; mesh.geometry = slim;
  }

  /** Call after the bones have moved and before anything is drawn. */
  update() {
    const r = this.renderer, s = this.mesh; if (this.skin) for (let i = 0; i < this.bones.length; i++) this.bones[i].multiplyMatrices(s.skeleton.bones[i].matrixWorld, s.skeleton.boneInverses[i]).multiply(s.bindMatrix).premultiply(s.bindMatrixInverse);
    const keep = r.getRenderTarget(), auto = r.autoClear; r.autoClear = false; r.setRenderTarget(this.rt); r.render(this.scene, cam); r.setRenderTarget(keep); r.autoClear = auto;
  }

  /** Makes a built-in material read the finished shape. */
  patch(shader) {
    Object.assign(shader.uniforms, this.uniforms); let v = shader.vertexShader; const put = (a, b) => { if (!v.includes(a)) console.warn('look: shape not patched, missing ' + a); v = v.replace(a, () => b); };
    put('void main() {', 'uniform highp sampler2D tShapeP, tShapeN;\nvoid main() {\n\tivec2 shapeAt = ivec2( gl_VertexID % 256, gl_VertexID / 256 );');
    if (v.includes('#include <beginnormal_vertex>')) put('#include <beginnormal_vertex>', 'vec3 objectNormal = texelFetch( tShapeN, shapeAt, 0 ).xyz;');
    put('#include <begin_vertex>', 'vec3 transformed = texelFetch( tShapeP, shapeAt, 0 ).xyz;');
    if (this.skin) for (const k of ['skinbase_vertex', 'skinnormal_vertex', 'skinning_vertex']) v = v.replace(`#include <${k}>`, '');
    shader.vertexShader = v;
  }

  /** The same for a finer mesh: every point hangs on three points of the file (aTri) with the shares aBar, and follows the roundness of their normals. */
  patchFine(shader) {
    Object.assign(shader.uniforms, this.uniforms); let v = shader.vertexShader; const put = (a, b) => { if (!v.includes(a)) console.warn('look: fine shape not patched, missing ' + a); v = v.replace(a, () => b); };
    put('void main() {', `uniform highp sampler2D tShapeP, tShapeN; attribute vec3 aTri, aBar; vec3 shapeP, shapeN;
void fineShape() {
	ivec3 k = ivec3( aTri + 0.5 ); ivec2 a = ivec2( k.x % 256, k.x / 256 ), b = ivec2( k.y % 256, k.y / 256 ), c = ivec2( k.z % 256, k.z / 256 );
	vec3 p0 = texelFetch( tShapeP, a, 0 ).xyz, p1 = texelFetch( tShapeP, b, 0 ).xyz, p2 = texelFetch( tShapeP, c, 0 ).xyz, n0 = normalize( texelFetch( tShapeN, a, 0 ).xyz ), n1 = normalize( texelFetch( tShapeN, b, 0 ).xyz ), n2 = normalize( texelFetch( tShapeN, c, 0 ).xyz );
	shapeP = p0 * aBar.x + p1 * aBar.y + p2 * aBar.z; shapeN = n0 * aBar.x + n1 * aBar.y + n2 * aBar.z;
	shapeP -= 0.7 * ( aBar.x * dot( shapeP - p0, n0 ) * n0 + aBar.y * dot( shapeP - p1, n1 ) * n1 + aBar.z * dot( shapeP - p2, n2 ) * n2 );
}
void main() {
	fineShape();`);
    if (v.includes('#include <beginnormal_vertex>')) put('#include <beginnormal_vertex>', 'vec3 objectNormal = shapeN;'); put('#include <begin_vertex>', 'vec3 transformed = shapeP;'); shader.vertexShader = v;
  }

  /** Shadow of the finished shape. */
  depthMaterial() { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = s => this.patch(s); m.customProgramCacheKey = () => 'look-shape-depth' + this.skin; return m; }
  dispose() { this.rt.dispose(); this.points.geometry.dispose(); this.points.material.dispose(); }
}
