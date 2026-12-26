/*
 * What somebody who walks about looks like: the same face as in the chair. mens.glb holds the shape of the body and its bones; everything else comes from her own client.glb, so that there is one of each:
 * the pictures of skin and clothes, brows, lashes, teeth and the colour of her eyes. The skin is look/skin.js (light that spreads under the surface, pores, shine), the eyes look/eyes.js.
 *
 *   const g = await haalGezicht(url)                       her own parts and pictures, still off the graphics card
 *   const u = new Uiterlijk({ renderer, g, mesh, B, P, info, object }); await u.klaar()
 *   u.update(haren) every frame after the bones have moved; u.vooraf(scene, camera) before a camera draws her; u.dispose()
 *
 * Two spaces: her parts keep the metres of the chair (group `gez` on the head bone), the skin those of the standing body. Between them lies info.stoel.
 */
import * as THREE from 'three';
import { SkinSystem, UV_LAYER } from '../look/skin.js';
import { EyeSystem, lidShader, LID } from '../look/eyes.js';
import { veil, VEIL, FADED } from '../look/veil.js';
import { squeeze, rest } from '../look/bc7.js';
import { sceneRT } from '../look/util.js';
import { vraag, NAMEN } from './lezer.js';
import { kleding } from './kleding.js';
import { Puistjes } from './puistjes.js';
import { Lak } from './lak.js';
import { Verf } from './verf.js';
import { fijnLint, kanFijn } from './fijn.js';
import { AANRAAK } from '../tel/telefoon.js';
import { Baard } from '../look/baard.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), HOOFD = V(0, 1.25, .01);
/** On a phone her face is never more than a few hundred dots high: half the pictures, and one at a time, for unpacked they take 16 MB each. */
export const haalGezicht = url => (AANRAAK ? vraag('gezicht', url, { groot: 1024, deel: 2, omstebeurt: true }) : vraag('gezicht', url));


/** The next picture first: so the load is spread over many of them. A window nobody sees draws none, then a clock will do. */
export const adem = () => new Promise(ok => { let k = 0; const f = () => { if (!k++) setTimeout(ok, 0); }; requestAnimationFrame(f); setTimeout(f, 120); });

// ---------- kept for the next one ----------
// Shaders are thrown away with the last material that uses them, and making one takes a tenth of a second. So the materials of the first person stay, empty, for as long as the renderer does.
const HUIS = new WeakMap(), LEEG = new THREE.MeshBasicMaterial();
export function huis(renderer) { let h = HUIS.get(renderer); if (!h) HUIS.set(renderer, h = { stil: [], soort: new Set() }); return h; }
/** Lets go of materials, except of the first of each kind. */
export function stof(renderer, soort, mats) { const h = huis(renderer), eerst = !h.soort.has(soort); h.soort.add(soort); for (const m of mats) if (!m) continue; else if (eerst) { for (const k in m) if (m[k]?.isTexture) m[k] = null; for (const k in m.uniforms) if (m.uniforms[k].value?.isTexture) m.uniforms[k].value = null; h.stil.push(m); } else m.dispose(); }
/** The drawing passes inside look/ make their shaders for one time and throw them away: the first time that is not done. */
function hou(renderer, soort, f) { const h = huis(renderer); if (h.soort.has(soort)) return f(); h.soort.add(soort); const P = THREE.Material.prototype, was = P.dispose; P.dispose = function () { h.stil.push(this); }; try { return f(); } finally { P.dispose = was; } }

/** A little room of its own for the light on the skin: the lamps of the salon without the salon, so that nobody has to walk through a thousand things for it. */
function kamertje(renderer, scene) {
  const h = huis(renderer); if (h.van !== scene) { h.van = scene; h.uv = new THREE.Scene(); h.uv.matrixWorldAutoUpdate = false; h.lampen = []; scene.traverse(o => { if (!o.isLight) return; const c = new o.constructor(); c.castShadow = o.castShadow; if (o.shadow) c.shadow = o.shadow; c.layers.enable(UV_LAYER); if (c.target) { c.target.layers.enable(UV_LAYER); h.uv.add(c.target); } h.uv.add(c); h.lampen.push([o, c]); }); }
  for (const [o, c] of h.lampen) { c.color.copy(o.color); c.intensity = o.intensity; c.visible = o.visible; c.matrixWorld.copy(o.matrixWorld); if (o.target) c.target.matrixWorld.copy(o.target.matrixWorld); } h.uv.environment = scene.environment; h.uv.environmentIntensity = scene.environmentIntensity; h.uv.environmentRotation.copy(scene.environmentRotation); return h.uv;
}

// ---------- brows and lashes: every hair a ribbon that faces the viewer, at least a pixel wide (as fineHair in look/client.js) ----------
function linten(d) {
  const g = new THREE.BufferGeometry(), at = a => new THREE.BufferAttribute(a, 3); g.setAttribute('position', at(d.pos)); g.setAttribute('normal', at(d.langs)); g.setAttribute('aHaar', new THREE.BufferAttribute(d.haar, 2)); if (d.kleur) g.setAttribute('color', new THREE.BufferAttribute(d.kleur, 4)); g.setIndex(new THREE.BufferAttribute(d.ix, 1)); g.morphTargetsRelative = true; g.morphAttributes.position = d.morf.map(at); g.morphAttributes.normal = d.morfL.map(at); return g;   // the direction of the hair travels where normals usually do, so that it turns with the face as well
}
function haartjes(d, { dik, order, lid, U }) {
  const [r, g, b] = d.stof.baseColorFactor || [.1, .06, .04], m = new THREE.MeshStandardMaterial({ roughness: .85, envMapIntensity: .3, transparent: true, depthWrite: false, side: THREE.DoubleSide }), view = { value: new THREE.Vector2(1, 1) }, v4 = new THREE.Vector4(); m.color.setRGB(r, g, b).multiplyScalar(.42); m.forceSinglePass = true; m.vertexColors = !!d.kleur;
  const mesh = new THREE.Mesh(linten(d), m); mesh.renderOrder = order; mesh.onBeforeRender = r => { r.getCurrentViewport(v4); view.value.set(v4.z, v4.w); m.uniformsNeedUpdate = true; };
  m.onBeforeCompile = s => {
    if (lid) lidShader(s); s.uniforms.uView = view;
    s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec2 aHaar; uniform vec2 uView; varying vec2 vFine;\nvoid main() {').replace('#include <defaultnormal_vertex>', 'vec3 along = objectNormal; objectNormal = normalize( vec3( position.x * 3.0, ( position.y - 1.24 ) * 2.0, 0.12 ) );\n#include <defaultnormal_vertex>').replace('#include <project_vertex>', `#include <project_vertex>
	{
		vec4 ahead = projectionMatrix * ( mvPosition + vec4( normalize( mat3( modelViewMatrix ) * along + vec3( 1e-9 ) ) * 0.0005, 0.0 ) );
		vec2 run = ( ahead.xy / ahead.w - gl_Position.xy / gl_Position.w ) * uView; run /= max( length( run ), 1e-5 );
		float real = aHaar.y * projectionMatrix[ 1 ][ 1 ] * uView.y * 0.5 / - mvPosition.z, half1 = max( real, 0.5 );
		vec4 near = projectionMatrix * ( mvPosition + vec4( 0.0, 0.0, 0.00035, 0.0 ) ); gl_Position.z = near.z / near.w * gl_Position.w;
		gl_Position.xy += vec2( - run.y, run.x ) * aHaar.x * ( half1 + 0.5 ) * 2.0 / uView * gl_Position.w; vFine = vec2( aHaar.x * ( half1 + 0.5 ), real );
	}`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec2 vFine;\nvoid main() {').replace('#include <map_fragment>', `diffuseColor.a *= clamp( max( vFine.y, 0.5 ) + 0.5 - abs( vFine.x ), 0.0, 1.0 ) * min( 1.0, vFine.y * 2.0 * ${dik.toFixed(2)} ); if ( diffuseColor.a < 0.002 ) discard;`).replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ), nonPerturbedNormal = normal;'); veil(s, FADED); Object.assign(s.uniforms, U);
  }; m.customProgramCacheKey = () => 'mens-haartje' + dik + !!lid; return mesh;
}
/** Teeth, tongue and the wet line along the lids. */
function vast(d, m, patch, naam) {
  const g = new THREE.BufferGeometry(), at = (a, w = 3) => new THREE.BufferAttribute(a, w); g.setAttribute('position', at(d.pos)); if (d.nor) g.setAttribute('normal', at(d.nor)); if (d.kleur) { g.setAttribute('color', at(d.kleur, d.kw)); m.vertexColors = true; } g.setIndex(new THREE.BufferAttribute(d.ix, 1)); g.morphTargetsRelative = true; g.morphAttributes.position = d.morf.map(a => at(a)); if (!d.nor) g.computeVertexNormals(); m.onBeforeCompile = patch; m.customProgramCacheKey = () => 'mens-' + naam; return new THREE.Mesh(g, m);
}
const GROT = 'outgoingLight *= vec3( 1.0, 0.94, 0.90 ) * mix( 0.05, 1.0, smoothstep( uLipZ - 0.045, uLipZ - 0.006, vZ ) );\n#include <opaque_fragment>';   // the mouth is a cave

export class Uiterlijk {
  constructor({ renderer, g, mesh, P, B, info, object, aniso = 8, kleur, huid = null, fijn = null, lak = null, verf = null, baard = null }) {
    Object.assign(this, { renderer, mesh, object, g, B }); const af = this.af = V(...info.stoel), h = huis(renderer), gez = this.gez = new THREE.Group(); gez.name = 'gezicht'; gez.position.copy(af).add(P.head).negate(); B.head.add(gez); this.zon = { value: 1 }; this.n = 0; this.m4 = new THREE.Matrix4();
    for (const k of ['eye_L', 'eye_R', 'lashes', 'teeth_upper', 'teeth_lower']) if (mesh[k]) { const o = mesh[k]; o.removeFromParent(); o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); delete mesh[k]; }
    // ---- pictures
    const T = this.T = {}; for (const k in g.beeld) { const t = T[k] = new THREE.Texture(g.beeld[k]); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = aniso; if (k === 'albedo' || k === 'cloth') t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; }
    // ---- what is hers alone in the shared shader numbers: where her eyeballs are (twice, for both spaces) and the hair in front of her face
    const lid = () => ({ uEyeC: { value: [V(), V()] }, uEyeG: { value: [V(0, 0, 1), V(0, 0, 1)] }, uEyeR: { value: .0138 } }), L = this.L = lid(), Ls = this.Ls = lid(), S = this.S = { tVeil: { value: VEIL.tVeil.value }, uVeilMin: { value: V() }, uVeilInv: { value: V(1, 1, 1) }, uVeilM: { value: new THREE.Matrix4() }, uVeilK: { value: 0 }, uVeilDark: VEIL.uVeilDark, uVeilSkin: VEIL.uVeilSkin };
    // ---- eyes
    const nodes = {}, R = g.oog.L.x.radius || .0138, D = this.dict = mesh.skin.morphTargetDictionary; for (const [i, k] of ['L', 'R'].entries()) { const n = nodes[k] = new THREE.Object3D(), c = V(...g.oog[k].p); n.name = 'gaze_' + k; n.position.copy(c); n.userData.gaze = n.quaternion; gez.add(n); mesh['eye_' + k] = n; Ls.uEyeC.value[i].copy(c); L.uEyeC.value[i].copy(c).sub(af); } L.uEyeR.value = Ls.uEyeR.value = R; this.nodes = nodes;
    const eyes = this.eyes = hou(renderer, 'oog', () => new EyeSystem({ renderer, nodes, radius: R, iris: g.oog.L.x.iris || {} })), mid = L.uEyeC.value[0].clone().add(L.uEyeC.value[1]).multiplyScalar(.5), gap = L.uEyeC.value[0].distanceTo(L.uEyeC.value[1]);
    if (!h.wit) h.wit = eyes.eyes.map(e => e.U.tSclera.value); else eyes.eyes.forEach((e, i) => { e.U.tSclera.value.renderTarget?.dispose(); e.U.tSclera.value = h.wit[i]; }); if (!h.oogbol) h.oogbol = eyes.eyes[0].mesh.geometry; else { eyes.eyes[0].mesh.geometry.dispose(); }
    for (const e of eyes.eyes) { e.mesh.geometry = h.oogbol; const m = e.mesh.material, f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); Object.assign(s.uniforms, S); }; }
    // ---- skin
    const sk = mesh.skin, src = new THREE.MeshStandardMaterial({ map: T.albedo, normalMap: T.normal, roughnessMap: T.orm }); src.thicknessMap = T.thick; sk.material.dispose(); sk.material = src; for (const k of ['eyeBlinkLeft', 'eyeBlinkRight']) D[k] = D.blink;
    const sys = this.sys = hou(renderer, 'huid', () => new SkinSystem({ renderer, scene: new THREE.Scene(), mesh: sk, headCentre: HOOFD.clone().sub(af), eyes: { mid, gap }, shadowDepth: 7, size: AANRAAK ? 384 : 512, relief: h.relief })); h.relief ??= sys.relief; src.dispose(); sys.U.uBroad.value = Math.log2((g.beeld.albedo?.width || 2048) / 24);
    const pu = this.puistjes = new Puistjes(); try { pu.zet({ id: info.id, geometry: sk.geometry, bind: sk.bindMatrix, mid, gap, na: huid }); } catch (e) { console.warn('mens: no spots', e); } const la = this.lak = new Lak(); la.zet(lak); const ve = this.verf = new Verf(); this.verft = ve.zet(verf).catch(e => console.warn('mens: no make-up', e));
    if (baard) try { const A = sk.geometry.morphAttributes.position || [], b = this.baard = Baard.loop({ sys, geometry: sk.geometry, matrix: new THREE.Matrix4().makeTranslation(af).multiply(sk.bindMatrix), beard: baard, lach: A[D.smile], kaak: A[D.jaw] }); gez.add(b.object); } catch (e) { console.warn('mens: no beard', e); }
    const eigen = (m, uv) => { const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); Object.assign(s.uniforms, L, S, kleur); if (uv) s.uniforms.uSunFor = this.zon; else this.schijn = s;
      s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float _haar; varying float vDicht;\nvoid main() {\n\tvDicht = _haar;'); s.fragmentShader = (uv ? 'uniform float uSunFor;\n' : '') + s.fragmentShader.replace('void main() {', 'varying float vDicht; uniform vec3 uHaar; uniform float uDek;\nvoid main() {').replace('//@ALBEDO', 'skinAlb = mix( skinAlb, uHaar * .55 + skinAlb * .05, uDek * smoothstep( .08, .55, vDicht ) * .94 );\n\t//@ALBEDO'); if (!uv) { pu.patch(s); la.patch(s); ve.patch(s); }
      if (uv || m.userData.sunFor) s.fragmentShader = s.fragmentShader.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= uSunFor;'); }; m.customProgramCacheKey = () => 'mens-huid' + uv + (baard && !uv ? 'brd' : ''); }; eigen(sys.material, false); eigen(sys.uvMaterial, true);
    for (const m of [sys.material, sys.uvMaterial]) m.normalScale.set(1, 1); if (!eyes.lids0) { const naam = {}; for (const k of ['blink', 'lookDown', 'lookUp', 'squint', 'browUp', 'browDown']) naam['eye' + k] = D[k]; object.updateMatrixWorld(true); const was = object.position.clone(); eyes.findLids({ geometry: sk.geometry, isSkinnedMesh: true, bindMatrix: sk.bindMatrix, morphTargetDictionary: naam }); object.position.copy(was); }
    // ---- the small things on her face
    if (g.brows && kanFijn(fijn)) try { // brows and lashes hair by hair, as they are today
      const Q = sk.geometry, N = Q.attributes.position, pt = [], q = V(); for (let i = 0; i < N.count; i++) { q.fromBufferAttribute(N, i).applyMatrix4(sk.bindMatrix).add(af); if (Math.abs(q.x) < .085 && q.y > mid.y + af.y - .03 && q.y < mid.y + af.y + .055 && q.z > mid.z + af.z - .045) pt.push([q.x, q.y, q.z, i * 3]); }
      Object.assign(g, fijnLint(fijn, g, { punten: pt, morf: NAMEN.map(n => { const A = Q.morphAttributes.position?.[D[n]], o = new Float32Array(N.count * 3); if (A) for (const [,, , i] of pt) { q.fromBufferAttribute(A, i / 3).transformDirection(sk.bindMatrix).multiplyScalar(Math.hypot(A.getX(i / 3), A.getY(i / 3), A.getZ(i / 3)) * sk.bindMatrix.getMaxScaleOnAxis()); o[i] = q.x; o[i + 1] = q.y; o[i + 2] = q.z; } return o; }) }));
    } catch (e) { console.warn('mens: her own brows stay', e); }
    const zet = (k, o) => { if (!o) return; o.name = k; o.castShadow = false; o.receiveShadow = true; o.frustumCulled = false; o.morphTargetDictionary = Object.fromEntries(NAMEN.map((n, i) => [n, i])); gez.add(o); mesh[k] = o; }, oogU = { ...Ls, ...S };
    if (g.brows) zet('brows', haartjes(g.brows, { dik: 1.65, order: 4, U: oogU })); if (g.lashes) zet('lashes', haartjes(g.lashes, { dik: 1.9, order: 5, lid: true, U: oogU }));
    if (g.tearline) { const m = new THREE.MeshStandardMaterial({ roughness: .04, transparent: true, opacity: .1, depthWrite: false, side: THREE.DoubleSide }); m.forceSinglePass = true; zet('tearline', vast(g.tearline, m, s => { lidShader(s); Object.assign(s.uniforms, Ls); }, 'traan')); mesh.tearline.renderOrder = 3; }
    let voor = mid.z + af.z + .012; if (g.teeth_upper) { voor = -9; for (let i = 2; i < g.teeth_upper.pos.length; i += 3) voor = Math.max(voor, g.teeth_upper.pos[i]); }
    for (const k of ['teeth_upper', 'teeth_lower', 'tongue']) if (g[k]) { const t = k === 'tongue', m = new THREE.MeshPhysicalMaterial({ roughness: t ? .35 : .22, envMapIntensity: t ? .5 : .8, side: THREE.DoubleSide, specularIntensity: t ? .45 : .6, clearcoat: t ? 0 : .5, clearcoatRoughness: .1 }); zet(k, vast(g[k], m, s => { s.uniforms.uLipZ = { value: voor }; s.vertexShader = s.vertexShader.replace('void main() {', 'varying float vZ; void main() {').replace('#include <fog_vertex>', 'vZ = position.z;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vZ; uniform float uLipZ; void main() {').replace('#include <opaque_fragment>', GROT); }, t ? 'tong' : 'tand')); }
    // ---- clothes, as in the chair
    { const c = mesh.clothing, x = g.stof?.extensions?.KHR_materials_sheen, m = new THREE.MeshPhysicalMaterial({ map: T.cloth, normalMap: T.clothn, roughness: g.stof?.pbrMetallicRoughness?.roughnessFactor ?? .86, metalness: T.cloth_metal ? 1 : 0, vertexColors: !!c.geometry.attributes.color, side: c.material.side }); if (T.cloth_metal) m.metalnessMap = m.roughnessMap = T.cloth_metal; if (x) { m.sheen = 1; m.sheenColor.setRGB(...(x.sheenColorFactor || [0, 0, 0])); m.sheenRoughness = x.sheenRoughnessFactor ?? .6; } this.doek = kleding({ mesh: c, P, id: info.id, m }); const o = c.material; c.material = m; o.map?.dispose(); o.normalMap?.dispose(); o.dispose(); }
    for (const k of ['skin', 'clothing']) { mesh[k].castShadow = mesh[k].receiveShadow = true; mesh[k].frustumCulled = false; }
    // ---- drawn before everything else of a picture: then the light on her skin and the colours of her hair can be made without breaking off that picture
    const vg = new THREE.BufferGeometry(); vg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); vg.boundingSphere = new THREE.Sphere(V(0, .9, 0), 1.15); const v = this.eerst = new THREE.Mesh(vg, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false })); v.name = 'eerst'; v.renderOrder = -1000; v.userData.gloed = true; v.raycast = () => {}; v.onBeforeRender = (r, s, cam) => this.vooraf(s, cam); object.add(v);
    this.panel = { centre: V(), u: V(), v: V(), strength: 5.5 };
  }

  /** Everything over to the graphics card, a piece at a time, and the shade in the folds of her face measured. */
  async klaar() {
    const { renderer: r, T, g, sys, mesh, object, L } = this; await adem(); for (const k in T) { r.initTexture(T[k]); const b = T[k].image; T[k].image = { width: b.width, height: b.height }; b.close?.(); await adem(); try { squeeze(r, new Set([T[k]])); } catch (e) { console.warn('mens: a picture stays big', e); } await adem(); } rest(r);
    const was = object.position.clone(), oud = object.parent, bak = sys.scene; bak.add(object); object.position.copy(this.af); object.updateMatrixWorld(true); const lids = () => { for (const k in LID) if (k === 'uEyeR') LID[k].value = L[k].value; else LID[k].value.forEach((v, i) => v.copy(L[k].value[i])); }; lids();   // as SkinSystem.bake does it, but over two pictures
    const auto = r.shadowMap.enabled; r.shadowMap.enabled = false; const om = [mesh.skin, mesh.clothing, ...this.eyes.eyes.map(e => e.mesh)], F = mesh.skin.morphTargetInfluences, b = this.dict.blink, oog = F[b];
    F[b] = 1; hou(r, 'bak', () => sys.measure(om, 18, true)); F[b] = oog; r.shadowMap.enabled = auto; await adem(); lids(); r.shadowMap.enabled = false; sys.measure(om, 24); r.shadowMap.enabled = auto;
    bak.remove(object); object.position.copy(was); oud?.add(object); sys.twin.removeFromParent(); this.g = g.brows = g.lashes = null; await adem();
  }

  /** The first pictures she is there: everything she is made of is made ready in the background, a little at a time, and only then is she drawn. All in one picture, the first of the day holds up the salon for more than half a second. */
  warm(haren) {
    const { renderer: r, object, mesh, gez, sys } = this, h = huis(r); let top = object; while (top.parent) top = top.parent; if (!top.isScene) return; const doos = [mesh.skin.parent, haren?.mesh].filter(Boolean); for (const o of doos) o.visible = false;
    if (!h.cam) { h.beeld = sceneRT(1, 1, { samples: 0 }); h.stil2 = new THREE.WebGLRenderTarget(1, 1); h.cam = new THREE.PerspectiveCamera(40, 1.6, .1, 40); h.cam.position.set(0, 1.6, 6); h.cam.updateMatrixWorld(); }
    if (!this.rij) { // what has to be done; a step that gives false is not ready yet. One program at a time: together they hold up the graphics card
      const bezig = [], maak = (doel, o, sc) => { const oud = r.getRenderTarget(); r.setRenderTarget(doel); r.compile(o, h.cam, sc); r.setRenderTarget(oud); bezig.push(o.material); }, af = () => bezig.every(m => { const p = r.properties.get(m).currentProgram; return !p || p.isReady(); }), wat = [mesh.skin, mesh.clothing, haren?.mesh].filter(Boolean); gez.traverse(o => { if (o.isMesh) wat.push(o); });
      this.rij = wat.map(o => () => maak(h.beeld, o, top)); this.rij.push(() => { const uv = kamertje(r, top); uv.add(sys.twin); maak(h.stil2, sys.twin, uv); uv.remove(sys.twin); });
      if (haren) for (const m of haren.passen) this.rij.push(() => { const { quad, qs } = haren.C; quad.material = m; maak(h.stil2, quad, qs); }); this.rij = this.rij.flatMap(f => [f, af]); if (haren) this.rij.push(() => { const oud = r.getRenderTarget(); haren.vooraf(top, h.cam); r.setRenderTarget(oud); });
    }
    const t = performance.now(); while (this.rij.length && performance.now() - t < 5) { if (this.rij[0]() === false && (this.duur = (this.duur || 0) + 1) < 90) return; this.rij.shift(); } if (this.rij.length) return; this.gaar = true; for (const o of doos) o.visible = true;
  }
  /** After the bones: haren is what hangs on her head (Haren), or null. */
  update(haren) {
    const { sys, eyes, nodes, L, Ls, S, mesh, object } = this; this.zon.value = this.schijn?.uniforms.uSunFor?.value ?? 1; if (haren) haren.zon = () => this.zon.value; this.haren = haren;
    if (this.baard) { const F = mesh.skin.morphTargetInfluences, q = this.baard.U; q.uMorf.value.set(F[this.dict.smile] || 0, F[this.dict.jaw] || 0); q.uZon.value = this.zon.value; }
    eyes.updateLids(mesh.skin.morphTargetInfluences); for (const [i, k] of ['L', 'R'].entries()) { L.uEyeG.value[i].set(0, 0, 1).applyQuaternion(nodes[k].quaternion); Ls.uEyeG.value[i].copy(L.uEyeG.value[i]); }
    { const b = this.doek.U.uBuig.value, h = k => Math.min(1, 2 * Math.acos(Math.min(1, Math.abs(this.B[k].quaternion.w))) / 1.7); b.set(h('foreL'), h('foreR'), h('shinL'), h('shinR')); }
    if (haren) { S.tVeil.value = haren.vol; S.uVeilMin.value.copy(haren.u.uVMin.value); S.uVeilInv.value.copy(haren.u.uVInv.value); S.uVeilK.value = haren.kop.getal.uSigma; } else S.uVeilK.value = 0; this.nieuw = true; this.n++; if (!this.gaar) this.warm(haren);
  }
  vooraf(scene, cam) {
    const { sys, mesh, haren, eyes, S, gez, renderer: r } = this;
    if (!this.gaar) return;
    if (this.nieuw) {
      this.nieuw = false; const w = gez.matrixWorld; sys.U.uHeadRot.value.setFromMatrix4(this.m4.extractRotation(w)); if (haren) S.uVeilM.value.copy(haren.mesh.matrixWorld).invert();
      const uv = kamertje(r, scene), key = huis(r).lampen.find(([o]) => o.castShadow)?.[0]; if (key) { const d = (this.dir ??= V()).setFromMatrixPosition(key.matrixWorld).sub(this.t ??= V()); d.sub(V().setFromMatrixPosition(key.target.matrixWorld)).normalize(); const p = this.panel; p.centre.set(0, 1.25, .01).applyMatrix4(w).addScaledVector(d, 1.9); p.u.set(0, 1, 0).cross(d).normalize(); p.v.copy(d).cross(p.u).normalize().multiplyScalar(.55); p.u.multiplyScalar(.36); p.strength = 5.5 * (.25 + .75 * this.zon.value); eyes.setLight(d, p); sys.U.uShadowDepth.value = key.shadow.camera.far; }
      const e = cam.matrixWorld.elements, m = w.elements, far = Math.hypot(m[12] - e[12], m[13] + 1.2 - e[13], m[14] - e[14]), om = AANRAAK ? (this.gelaat === false ? 20 : far < 1.3 ? 3 : far < 3 ? 5 : 9) : far < 1.3 ? 1 : far < 3 ? 2 : 4; if (!this.licht || this.n - this.licht >= om) {
        this.licht = this.n; const tw = sys.twin, keep = r.getRenderTarget(), en = r.shadowMap.enabled; uv.add(tw); tw.matrixWorld.copy(mesh.skin.matrixWorld); tw.bindMatrixInverse.copy(tw.matrixWorld).invert(); r.shadowMap.enabled = en; sys.scene = uv; sys.update(cam, null, true); uv.remove(tw); r.setRenderTarget(keep);
      }
    }
    haren?.vooraf(scene, cam);
  }
  dispose() { this.lak?.dispose(); if (this.verf) { this.verf.weg = true; this.verf.dispose(); }
    this.weg = true; const { renderer: r, sys, eyes, T, mesh } = this; for (const k of ['rtE', 'rtTmp', 'rtN', 'rtW0', 'rtW', 'rtInfo', 'rtMaps', 'rtBent']) sys[k]?.dispose(); for (const e of eyes.eyes) e.U.tIris.value.renderTarget?.dispose(); for (const k in T) { if (AANRAAK) T[k].image?.close?.(); T[k].dispose(); }
    const mats = [sys.material, sys.uvMaterial, sys.blur.material, ...eyes.eyes.map(e => e.mesh.material), mesh.clothing.material, this.eerst.material]; this.gez.traverse(o => { if (o.isMesh && !o.name.startsWith('look_eye')) { o.geometry.dispose(); mats.push(o.material); } }); this.gez.removeFromParent(); this.eerst.geometry.dispose(); this.eerst.removeFromParent(); stof(r, 'mens', mats); mesh.skin.material = mesh.clothing.material = LEEG;   // loadMens throws away what still hangs on her
  }
}
