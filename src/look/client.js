import { veil, FADED } from './veil.js';
import * as THREE from 'three';
import { tryGLB, HEAD, KEY_BOX } from './room.js';
import { open, wake, texturesOf, keepFine } from './pictures.js';
import { AANRAAK } from '../tel/telefoon.js';
import { SkinSystem } from './skin.js';
import { EyeSystem, lidShader } from './eyes.js';
import { Living, EYES } from './living.js';
import { Deformer, Hold } from './deform.js';
import { SkinLayers } from './layers.js';
import { MakeUp } from './makeup.js';
import { Baard } from './baard.js';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const HIP = new THREE.Vector3(0, 0.60, -0.06);   // the point she sways about, in the seat

/** Mannequin with the right nodes, for as long as assets/client.glb is missing. */
function standInClient() {
  const root = new THREE.Group(), bone = (n, y, p) => { const b = new THREE.Bone(); b.name = n; b.position.set(0, y, 0); p.add(b); return b; };
  const chest = bone('chest', 1.02, root), neck = bone('neck', 0.08, chest), head = bone('head', 0.07, neck);
  const g = new THREE.SphereGeometry(1, 96, 72), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const jaw = Math.max(0, -y);
    x *= 0.074 * (1 - 0.26 * jaw); z = z * (z > 0 ? 0.092 : 0.1) * (1 - 0.12 * jaw) + (z > 0 ? 0.012 * jaw : 0); y *= 0.118;
    const nose = Math.exp(-((x / 0.011) ** 2 + ((y + 0.012) / 0.022) ** 2)); if (z > 0) z += 0.02 * nose;
    for (const s of [-1, 1]) if (z > 0) z -= 0.010 * Math.exp(-(((x - s * 0.03) / 0.016) ** 2 + ((y - 0.012) / 0.011) ** 2));
    p.setXYZ(i, x, y + 1.25, z);
  }
  g.computeVertexNormals(); const skin = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#d9a98c', roughness: 0.5 })); skin.name = 'skin'; const hold = new THREE.Group(); hold.position.y = -1.17; head.add(hold); hold.add(skin);
  const n = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.062, 0.16, 48), new THREE.MeshStandardMaterial({ color: '#d9a98c', roughness: 0.5 })); n.position.set(0, 1.11 - 1.02, -0.02); chest.add(n);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.2, 12, 48), new THREE.MeshStandardMaterial({ color: '#6b7d70', roughness: 0.9 })); body.scale.set(1.5, 1, 0.85); body.position.set(0, -0.14, -0.02); body.name = 'clothing'; chest.add(body);
  for (const s of [1, -1]) { const e = new THREE.Object3D(); e.name = s > 0 ? 'eye_L' : 'eye_R'; e.position.set(s * 0.03, 1.262 - 1.17, 0.068); e.userData.radius = 0.0121; head.add(e); }
  root.userData.plain = true; return root;
}

export async function loadClient({ renderer, scene, parent, urls, lights, onProgress, uvSize, later, beard = null }) {
  let glb = null; for (const u of urls) { glb = await tryGLB(u, onProgress, { packed: true }); if (glb) break; } const pictures = glb && texturesOf(glb.scene); if (glb && AANRAAK) { const own = new Map(pictures); glb.scene.traverse(o => { if (/^(clothing|cape)/i.test(o.name)) for (const s of texturesOf(o).keys()) own.delete(s); }); keepFine(own); const maps = texturesOf(glb.scene, ['map']); for (const s of maps.keys()) if (!own.has(s)) maps.delete(s); await open(maps); } else if (glb) await open(texturesOf(glb.scene, ['map']));   // taken before her materials are replaced; the skin asks how big its colour picture is
  const root = glb ? glb.scene : standInClient(); const group = new THREE.Group(); group.name = 'client'; group.add(root); parent.add(group); group.updateMatrixWorld(true);
  const get = n => { let f = null; root.traverse(o => { if (!f && o.name.toLowerCase() === n.toLowerCase()) f = o; }); if (!f) root.traverse(o => { if (!f && o.name.toLowerCase().replace(/[^a-z]/g, '').startsWith(n.toLowerCase().replace(/[^a-z]/g, ''))) f = o; }); return f; };
  const bones = { chest: get('chest'), neck: get('neck'), head: get('head') }; if (bones.head && !bones.head.isBone) { root.traverse(o => { if (o.isBone && o.name.toLowerCase() === 'head') bones.head = o; }); }
  if (!bones.head) { bones.head = root; } const missing = [];
  const parts = {}; for (const n of ['skin', 'eye_L', 'eye_R', 'cornea_L', 'cornea_R', 'lashes', 'brows', 'teeth_upper', 'teeth_lower', 'tongue', 'clothing', 'cape']) { parts[n] = get(n); if (!parts[n]) missing.push(n); }
  // a node with several materials arrives as a group of meshes
  const meshes = o => { const a = []; o?.traverse(c => c.isMesh && a.push(c)); return a; };
  const rest = {}; for (const b in bones) if (bones[b]) { const o = bones[b]; rest[b] = { q: o.quaternion.clone(), p: o.position.clone(), pq: o.parent.getWorldQuaternion(Q()), ps: o.parent.getWorldScale(V()) }; }
  const headRest = bones.head.matrixWorld.clone(), headRestInv = headRest.clone().invert();

  // ---- eyes: own geometry in the place of the delivered eyeballs
  const nodes = {}; let radius = 0.012; const restQ = bones.head.getWorldQuaternion(Q()).invert();
  for (const k of ['L', 'R']) {
    const o = parts['eye_' + k]; if (!o) continue; const c = o.getWorldPosition(V());
    const m = meshes(o)[0]; if (m) { const b = new THREE.Box3().setFromObject(m), s = b.getSize(V()); radius = s.x / 2; if (c.distanceTo(b.getCenter(V())) > 0.004) b.getCenter(c); } else if (o.userData.radius) radius = o.userData.radius;
    for (const x of meshes(o)) x.visible = false; if (o.isMesh) o.visible = false; for (const x of meshes(parts['cornea_' + k])) x.visible = false;
    const n = new THREE.Object3D(); n.name = 'gaze_' + k; bones.head.add(n); n.position.copy(bones.head.worldToLocal(c.clone())); n.quaternion.copy(restQ); n.scale.setScalar(1 / bones.head.getWorldScale(V()).x); n.userData.rest = restQ.clone(); n.userData.centre = c; nodes[k] = n;
  }
  root.updateMatrixWorld(true);
  const mid = nodes.L && nodes.R ? nodes.L.userData.centre.clone().add(nodes.R.userData.centre).multiplyScalar(0.5) : new THREE.Vector3(0, 1.262, 0.07), gap = nodes.L && nodes.R ? nodes.L.userData.centre.distanceTo(nodes.R.userData.centre) : 0.06; EYES.copy(mid);

  // ---- skin
  const skinMesh = meshes(parts.skin)[0]; let skin = null;
  if (skinMesh) {
    if (!skinMesh.geometry.attributes.normal) skinMesh.geometry.computeVertexNormals();
    if (skinMesh.geometry.morphAttributes.position && !skinMesh.geometry.morphAttributes.normal) morphNormals(skinMesh.geometry);
    skin = new SkinSystem({ renderer, scene, mesh: skinMesh, headCentre: HEAD, eyes: { mid, gap }, shadowDepth: KEY_BOX.depth, size: uvSize });
  }
  // a client's own eye colour travels in her file, as extras on eye_L: iris { a, b, c, d } in linear RGB (see eyes.js); without it the grey-green stays
  // (nodes.L is the gaze helper made above and knows nothing of the file: the extras are on the delivered node)
  const own = parts.eye_L?.userData.iris || parts.eye_R?.userData.iris || {}, iris = {};
  for (const k of ['a', 'b', 'c', 'd']) if (Array.isArray(own[k]) && own[k].length === 3 && own[k].every(Number.isFinite)) iris[k] = own[k].map(v => Math.min(1, Math.max(0, v)));
  const eyes = nodes.L || nodes.R ? new EyeSystem({ renderer, nodes, radius: radius * 1.0, iris, skin }) : null;
  if (eyes && skinMesh) { eyes.findLids(skinMesh); eyes.setLight(lights.keyDir, lights.panel); }

  // ---- she sits: below the arm rests nothing follows the sway of the trunk
  const hold = Hold.create(root, bones.chest, group);

  // ---- moving shapes: worked out once per frame, read by every draw
  const deform = [], shape = (mesh, o) => { const d = Deformer.create(renderer, mesh, o); if (d) deform.push(d); return d; };
  if (skin) { const d = shape(skinMesh, { skin: true, before: lidShader, hold }); if (d) { skin.deform = d; skin.twin.geometry = skinMesh.geometry; skinMesh.customDepthMaterial = d.depthMaterial(); } }
  const shaped = (mesh, lids) => { const d = shape(mesh, { before: lids }); return d ? s => d.patch(s) : lids; };

  // ---- the rest
  const std = (o, f) => meshes(o).forEach(m => { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; for (const x of [].concat(m.material)) f?.(x, m); });
  // see-through things on her face, always in this order: tears, brows, lashes
  std(parts.lashes, (m, x) => fineHair(x, m, shaped, { weight: 1.9, order: 5, lids: lidShader }));
  std(get('tearline'), (m, x) => { x.castShadow = false; x.renderOrder = 3; m.forceSinglePass = true; m.onBeforeCompile = shaped(x, lidShader); m.customProgramCacheKey = () => 'look-tear'; });
  std(parts.brows, (m, x) => fineHair(x, m, shaped, { weight: 1.65, order: 4 }));
  // how deep something lies behind the front teeth decides how much light reaches it
  const still = m => new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position);   // geometry.boundingBox also counts every face shape
  let front = mid.z + 0.012; { const m = meshes(parts.teeth_upper)[0]; if (m) front = still(m).max.z; }
  for (const n of ['teeth_upper', 'teeth_lower', 'tongue']) std(parts[n], (m, x) => {
    x.castShadow = false; m.roughness = n === 'tongue' ? 0.35 : 0.22; m.envMapIntensity = n === 'tongue' ? 0.5 : 0.8;
    // the mouth is a cave: light falls off quickly behind the lips
    m.onBeforeCompile = s => { s.uniforms.uLipZ = { value: front }; s.vertexShader = s.vertexShader.replace('void main() {', 'varying float vZ; void main() {').replace('#include <fog_vertex>', 'vZ = position.z;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vZ; uniform float uLipZ; void main() {').replace('#include <opaque_fragment>', 'outgoingLight *= vec3( 1.0, 0.94, 0.90 ) * mix( 0.05, 1.0, smoothstep( uLipZ - 0.045, uLipZ - 0.006, vZ ) );\n#include <opaque_fragment>'); };
  });
  // clothes and cape keep the shape of the file
  std(parts.clothing, (m, x) => { for (const t of [m.map, m.normalMap]) if (t) t.anisotropy = 8; hold?.wear(x, m); });
  std(parts.cape, (m, x) => { m.side = THREE.DoubleSide; cloth(m, { thread: 0.0008, bump: 0.16 }); hold?.wear(x, m); }); if (parts.cape) parts.cape.visible = false;
  if (skin) { std(parts.skin); skinMesh.material = skin.material; }

  // ---- morphs by name over every mesh that has them
  const table = new Map(); root.traverse(o => { if (!o.isMesh || !o.morphTargetDictionary || o.name === 'skin_texture_space') return; for (const n in o.morphTargetDictionary) { const N = n.replace(/_L$/, 'Left').replace(/_R$/, 'Right'); if (!table.has(N)) table.set(N, []); table.get(N).push([o.morphTargetInfluences, o.morphTargetDictionary[n]]); } });
  const chestRestInv = (bones.chest || bones.head).matrixWorld.clone().invert(), chestMatrix = new THREE.Matrix4(), headMatrix = new THREE.Matrix4(), headInv = new THREE.Matrix4(), bodyInv = new THREE.Matrix4(), pos = V(), rot = Q(), e = new THREE.Euler(0, 0, 0, 'YXZ'), a = Q(), b = Q(), turn = Q(), arm = V(), chestAt = V().setFromMatrixPosition((bones.chest || bones.head).matrixWorld);
  const ctx = { tool: () => null, busy: () => false, mirror: (v, o) => o.set(v.x, v.y, 2.5 - v.z) };
  const setBone = (n, [p, y, r]) => { const B = bones[n], R = rest[n]; if (!B || !R) return; e.set(-p, y, r); a.setFromEuler(e); b.copy(R.pq).invert(); B.quaternion.copy(b).multiply(a).multiply(R.pq).multiply(R.q); };
  const living = new Living({
    names: new Set(table.keys()), morph: (n, v) => { if (v < 0.0015) v = 0; for (const [arr, i] of table.get(n)) arr[i] = v; },
    pose(o) {
      setBone('chest', o.chest); setBone('neck', o.neck); setBone('head', o.head);
      if (bones.chest && rest.chest) { // the bone sits in the ribs, but she turns about her hips: move it along on that circle
        const R = rest.chest, [p, y, r] = o.chest; turn.setFromEuler(e.set(-p, y, r)); arm.copy(chestAt).sub(HIP); pos.copy(arm).applyQuaternion(turn).sub(arm); pos.x += o.shift; pos.y += o.lift; pos.z += o.ahead || 0;
        bones.chest.position.copy(R.p).add(pos.applyQuaternion(b.copy(R.pq).invert()).divide(R.ps));
      }
      group.updateMatrixWorld(true); hold?.update(); headMatrix.multiplyMatrices(bones.head.matrixWorld, headRestInv); headInv.copy(headMatrix).invert(); chestMatrix.multiplyMatrices((bones.chest || bones.head).matrixWorld, chestRestInv); bodyInv.copy(group.matrixWorld).invert();
    },
    gaze(k, y, p) { const n = nodes[k]; if (!n) return; e.set(-p, y, 0); a.setFromEuler(e); n.quaternion.copy(n.userData.rest).multiply(a); n.userData.gaze = (n.userData.gaze || Q()).copy(a); },
    headPose: () => ({ pos: pos.copy(HEAD).applyMatrix4(headMatrix), inv: headInv, body: bodyInv }),
    pupil: v => { if (eyes) eyes.pupil = v; }, get camera() { return ctx.camera; }, tool: () => ctx.tool(), busy: () => ctx.busy(), mirror: (v, o) => ctx.mirror(v, o)
  });
  const m3 = new THREE.Matrix4();
  const api = {
    object: group, headMatrix, chestMatrix, cape(on) { if (parts.cape) parts.cape.visible = !!on; api.caped = !!on; }, caped: false,
    lookAt: v => living.lookAt(v), front: on => { living.front = !!on; }, aard: a => { living.aard = a || {}; }, hands: on => living.hold(on), setMood: (n, s = 1) => living.setMood(n, s), react: (n, s = 1, soft = null) => living.react(n, s, soft), wince: (k, side, soft) => living.wince(k, side, soft), talk: s => living.talk(s),
    update(dt) {
      living.update(dt); if (eyes && skinMesh) eyes.updateLids(skinMesh.morphTargetInfluences || []);
      if (skin) { skin.U.uHeadRot.value.setFromMatrix4(m3.extractRotation(headMatrix)); }
      api.updated = true;
    }
  };
  const inner = { deform, hold, api, ctx, living, skin, eyes, parts, bones, meshes, root, real: !!glb && urls.indexOf(urls[0]) === 0, missing: glb ? missing : ['client.glb'], names: [...table.keys()], headRest, skinMesh };
  if (beard && skin?.deform) try { inner.beard = new Baard({ renderer, skin, deform: skin.deform, mesh: skinMesh, headMatrix, beard }); } catch (e) { console.warn('look: no beard', e); }   // before anybody asks for the shader of the skin
  // paint, spots and dents on her skin (layers.js): made the first time somebody asks for it
  const face = skin?.deform; Object.defineProperty(api, 'skin', { enumerable: true, get: () => face ? inner.layers ??= new SkinLayers({ renderer, skin, deform: face, mesh: skinMesh, eyes: { mid, gap }, headMatrix }) : null });
  // make-up (makeup.js): the same, only when somebody asks
  api.makeup = async () => { if (face && !inner.makeup) { inner.makeup = new MakeUp({ renderer, skin, deform: face, mesh: skinMesh, eyes: { mid, gap }, headMatrix, brows: meshes(parts.brows)[0], lashes: meshes(parts.lashes)[0] }); inner.makeup.onGone = () => { inner.makeup = null; }; } return inner.makeup || null; };
  if (pictures) { const w = wake(renderer, pictures); if (later) later.push(w); else await w; } api.update(1e-4); return inner;
}

/** A woven surface at thread scale on top of the delivered material. */
function cloth(m, { thread, bump }) {
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vCloth;\nvoid main() {').replace('#include <begin_vertex>', `#include <begin_vertex>\n\tvCloth = position;`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vCloth;
// over and under: two sets of threads, fading out before they can shimmer
float weave( vec2 p ) { vec2 c = floor( p ), f = fract( p ) - 0.5; float o = mod( c.x + c.y, 2.0 ); float a = 1.0 - 4.0 * f.x * f.x, b = 1.0 - 4.0 * f.y * f.y; return o < 0.5 ? a * ( 0.55 + 0.45 * b ) : b * ( 0.55 + 0.45 * a ); }
void main() {`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
	{
		vec3 q = vCloth / ${thread.toFixed(5)}; vec3 n0 = normalize( cross( dFdx( vCloth ), dFdy( vCloth ) ) ), w = pow( abs( n0 ), vec3( 4.0 ) ); w /= w.x + w.y + w.z + 1e-5;
		float far = length( fwidth( q ) ), keep = 1.0 - smoothstep( 0.18, 0.62, far );
		if ( keep > 0.01 ) {
			float h = weave( q.zy ) * w.x + weave( q.xz ) * w.y + weave( q.xy ) * w.z;
			vec3 dx = dFdx( - vViewPosition ), dy = dFdy( - vViewPosition ), r1 = cross( dy, normal ), r2 = cross( normal, dx ); float det = dot( dx, r1 );
			vec3 grad = sign( det ) * ( dFdx( h ) * r1 + dFdy( h ) * r2 ) * ${(thread * 0.5 * bump).toFixed(6)};
			normal = normalize( abs( det ) * normal - grad * keep );
			diffuseColor.rgb *= mix( 1.0, 0.90 + 0.14 * h, keep );
		}
	}`);
  }; m.customProgramCacheKey = () => 'look-cloth' + thread;
}

/**
 * Brow and lash hairs: 0.06 mm thick, an eighth of a pixel from where the player stands. Drawn as they are they break up
 * into dots, so each hair becomes a flat ribbon that always faces the viewer and is at least one pixel wide, with a soft
 * edge worked out exactly and as much more see-through as it is wider than the real hair. Blended after everything solid,
 * all in one dark colour, so the order among themselves does not matter. Runs before the Deformer takes the geometry over.
 */
function ribbons(mesh) {
  const g = mesh.geometry, P = g.attributes.position, uv = g.attributes.uv, n = P.count, rings = []; if (!uv) return false;
  for (let i = 0; i < n;) { let j = i + 1; while (j < n && j - i < 6 && Math.abs(uv.getY(j) - uv.getY(i)) < 1e-3 && Math.abs(uv.getX(j) - uv.getX(i)) < 1e-3) j++; rings.push([i, j]); i = j; }
  const mean = (A, [i, j], c) => { let v = 0; for (let k = i; k < j; k++) v += A.getComponent(k, c); return v / (j - i); }, m = rings.length, C = rings.map(r => [0, 1, 2].map(c => mean(P, r, c)));
  const wide = rings.map(([i, j], k) => { let w = 0; for (let q = i; q < j; q++) w = Math.max(w, Math.hypot(P.getX(q) - C[k][0], P.getY(q) - C[k][1], P.getZ(q) - C[k][2])); return w; });
  // the next ring belongs to the same hair as long as it runs on towards the tip and lies close by
  const joined = k => k + 1 < m && uv.getY(rings[k + 1][0]) < uv.getY(rings[k][0]) - 1e-3 && Math.abs(uv.getX(rings[k + 1][0]) - uv.getX(rings[k][0])) < 1e-3 && Math.hypot(...C[k].map((v, c) => v - C[k + 1][c])) < 0.006;
  const out = new THREE.BufferGeometry(), idx = [], hair = new Float32Array(m * 8), dir = new Float32Array(m * 6); let links = 0;
  for (let k = 0; k < m; k++) {
    const next = joined(k), prev = k > 0 && joined(k - 1), a = prev ? k - 1 : k, b = next ? k + 1 : k, d = C[b].map((v, c) => v - C[a][c]), l = Math.hypot(...d) || 1;
    for (let s = 0; s < 2; s++) { hair.set([s ? 1 : -1, wide[k], a - k, b - k], (k * 2 + s) * 4); dir.set(d.map(v => v / l), (k * 2 + s) * 3); }
    if (next) { idx.push(k * 2, k * 2 + 1, k * 2 + 3, k * 2, k * 2 + 3, k * 2 + 2); links++; }
  }
  if (links < m * 0.4) return false;                                             // not built the way expected: leave it alone
  const put = A => { const f = A.itemSize, o = new Float32Array(m * 2 * f); for (let k = 0; k < m; k++) for (let c = 0; c < f; c++) o[k * 2 * f + c] = o[(k * 2 + 1) * f + c] = mean(A, rings[k], c); return new THREE.BufferAttribute(o, f); };
  for (const k of ['position', 'uv', 'color']) if (g.attributes[k]) out.setAttribute(k, put(g.attributes[k]));
  for (const k of ['skinIndex', 'skinWeight']) if (g.attributes[k]) { const A = g.attributes[k], o = new (k === 'skinIndex' ? Uint16Array : Float32Array)(m * 8); for (let q = 0; q < m; q++) for (let c = 0; c < 4; c++) o[q * 8 + c] = o[q * 8 + 4 + c] = A.getComponent(rings[q][0], c); out.setAttribute(k, new THREE.BufferAttribute(o, 4)); }
  // lit like the skin they stand on
  const N = new Float32Array(m * 6); for (let k = 0; k < m; k++) { const v = new THREE.Vector3(C[k][0] * 3, (C[k][1] - 1.24) * 2, 0.12).normalize(); N.set([v.x, v.y, v.z, v.x, v.y, v.z], k * 6); } out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  out.setAttribute('aHair', new THREE.BufferAttribute(hair, 4)); out.setAttribute('aDir', new THREE.BufferAttribute(dir, 3)); out.setIndex(idx); out.name = g.name;
  for (const k in g.morphAttributes) if (k === 'position') out.morphAttributes[k] = g.morphAttributes[k].map(put); out.morphTargetsRelative = g.morphTargetsRelative;
  if (out.morphAttributes.position) out.morphAttributes.normal = out.morphAttributes.position.map(() => new THREE.BufferAttribute(new Float32Array(m * 6), 3));
  mesh.geometry = out; return true;
}

function fineHair(mesh, m, shaped, { weight = 1, order = 4, lids = null } = {}) {
  m.alphaToCoverage = false; m.transparent = true; m.depthWrite = false; m.depthTest = true; m.alphaTest = 0; m.side = THREE.DoubleSide; m.forceSinglePass = true; m.roughness = 0.85; m.envMapIntensity = 0.3; mesh.castShadow = false; mesh.renderOrder = order;
  const live = ribbons(mesh), also = shaped(mesh, lids), deformed = also && also !== lids; if (!live) { m.onBeforeCompile = s => also?.(s); return; }
  const view = { value: new THREE.Vector2(1, 1) }, v4 = new THREE.Vector4();
  mesh.onBeforeRender = r => { r.getCurrentViewport(v4); view.value.set(v4.z, v4.w); m.uniformsNeedUpdate = true; };
  m.onBeforeCompile = s => {
    also?.(s); s.uniforms.uView = view;
    // the direction comes from the neighbours along the hair after the face has moved, so lashes turn with the lid
    s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec4 aHair; attribute vec3 aDir; uniform vec2 uView; varying vec2 vFine;\nvoid main() {').replace('#include <project_vertex>', `
	vec3 along = aDir;
	${deformed ? `{ int i0 = gl_VertexID + 2 * int( aHair.z ), i1 = gl_VertexID + 2 * int( aHair.w ); along = texelFetch( tShapeP, ivec2( i1 % 256, i1 / 256 ), 0 ).xyz - texelFetch( tShapeP, ivec2( i0 % 256, i0 / 256 ), 0 ).xyz; }` : ''}
	#ifdef USE_SKINNING
		{ vec4 d0 = bindMatrix * vec4( along, 0.0 ); along = ( bindMatrixInverse * ( boneMatX * d0 * skinWeight.x + boneMatY * d0 * skinWeight.y + boneMatZ * d0 * skinWeight.z + boneMatW * d0 * skinWeight.w ) ).xyz; }
	#endif
	#include <project_vertex>
	{
		vec4 ahead = projectionMatrix * ( mvPosition + vec4( normalize( mat3( modelViewMatrix ) * along + vec3( 1e-9 ) ) * 0.0005, 0.0 ) );
		vec2 run = ( ahead.xy / ahead.w - gl_Position.xy / gl_Position.w ) * uView; run /= max( length( run ), 1e-5 );
		float real = aHair.y * projectionMatrix[ 1 ][ 1 ] * uView.y * 0.5 / - mvPosition.z, half1 = max( real, 0.5 );      // half the width, in pixels
		// a hair lies on the skin; a hair's breadth towards the viewer keeps its soft edge out of it
		vec4 near = projectionMatrix * ( mvPosition + vec4( 0.0, 0.0, 0.00035, 0.0 ) ); gl_Position.z = near.z / near.w * gl_Position.w;
		gl_Position.xy += vec2( - run.y, run.x ) * aHair.x * ( half1 + 0.5 ) * 2.0 / uView * gl_Position.w; vFine = vec2( aHair.x * ( half1 + 0.5 ), real );
	}`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec2 vFine;\nvoid main() {').replace('#include <map_fragment>', `#include <map_fragment>
	diffuseColor.a *= clamp( max( vFine.y, 0.5 ) + 0.5 - abs( vFine.x ), 0.0, 1.0 ) * min( 1.0, vFine.y * 2.0 * ${weight.toFixed(2)} ); if ( diffuseColor.a < 0.002 ) discard;`); veil(s, FADED);
  }; m.customProgramCacheKey = () => 'look-fine' + weight + order + deformed;
}

/** Normal changes for each face shape, so a smile is also lit as a smile. Only when the file has none. */
export function morphNormals(g) {
  const P = g.attributes.position, N = g.attributes.normal, idx = g.index.array, n = P.count, key = new Map(), weld = new Uint32Array(n);
  for (let i = 0; i < n; i++) { const k = Math.round(P.getX(i) * 2e5) + '_' + Math.round(P.getY(i) * 2e5) + '_' + Math.round(P.getZ(i) * 2e5); if (!key.has(k)) key.set(k, i); weld[i] = key.get(k); }
  const run = pos => { const o = new Float32Array(n * 3); for (let f = 0; f < idx.length; f += 3) { const a = idx[f] * 3, b = idx[f + 1] * 3, c = idx[f + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const v of [idx[f], idx[f + 1], idx[f + 2]]) { const w = weld[v] * 3; o[w] += x; o[w + 1] += y; o[w + 2] += z; } } for (let i = 0; i < n; i++) { const w = weld[i] * 3; if (w === i * 3) { const l = Math.hypot(o[w], o[w + 1], o[w + 2]) || 1; o[w] /= l; o[w + 1] /= l; o[w + 2] /= l; } } return o; };
  const base = Float32Array.from({ length: n * 3 }, (_, i) => P.array[i]), n0 = run(base), out = [];
  for (const m of g.morphAttributes.position) { const p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = base[i] + m.array[i]; const n1 = run(p), d = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) d[i * 3 + k] = n1[weld[i] * 3 + k] - n0[weld[i] * 3 + k]; out.push(new THREE.BufferAttribute(d, 3)); }
  g.morphAttributes.normal = out;
}
