import * as THREE from 'three';
import { Spring, clamp } from './util.js';
import { tryGLB } from './room.js';

const ALIAS = {
  scissors: ['schaar'], thinning: ['thinning_scissors', 'effileer'], comb: ['cutting_comb', 'kam'], tailcomb: ['tail_comb', 'puntkam'], brush: ['paddle_brush', 'hairbrush', 'borstel'], roundbrush: ['round_brush'], clip: ['hair_clip', 'sectionclip', 'section_clip', 'klem'],
  clippers: ['clipper', 'tondeuse', 'trimmer'], dryer: ['hair_dryer', 'hairdryer', 'blowdryer', 'fohn'], curler: ['curling_iron', 'curlingiron', 'krultang'], straightener: ['flat_iron', 'flatiron', 'stijltang'], spraybottle: ['spray_bottle', 'waterspray', 'plantenspuit'], hairspray: ['hair_spray', 'spray_can', 'haarlak'],
  shower: ['hand_shower', 'shower_head', 'showerhead', 'douche'], shampoo: ['shampoo_bottle'], conditioner: ['conditioner_bottle'], towel: ['handdoek'], bowl: ['colour_bowl', 'color_bowl', 'kom'], colourbrush: ['colour_brush', 'color_brush', 'colorbrush', 'tint_brush', 'kwast'], foil: ['folie'], oil: ['oil_bottle', 'olie'], neckbrush: ['neck_brush', 'nekkwast'], handmirror: ['hand_mirror', 'spiegel'], broom: ['bezem'], timer: ['wekker'], hands: ['hand'], cape: ['kapmantel']
};
// a neighbour that does the job when a tool has no model of its own, and things that are done by hand
const NEXT = { thinning: 'scissors', tailcomb: 'comb', brush: 'widecomb', conditioner: 'shampoo', widecomb: 'comb' };
const BARE = new Set(['hands', 'hand', 'cape', 'timer']);
const norm = s => s.toLowerCase().replace(/^tool_/, '').replace(/[^a-z0-9]/g, '');

function standIn(name) {
  const g = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: '#d5d7da', metalness: 1, roughness: 0.2 }), dark = new THREE.MeshStandardMaterial({ color: '#221c1a', roughness: 0.4 }), brass = new THREE.MeshStandardMaterial({ color: '#b98d4a', metalness: 1, roughness: 0.25 });
  const add = (geo, m, x, y, z, p = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); p.add(o); return o; };
  if (name === 'scissors' || name === 'thinning') for (const s of [1, -1]) { const b = new THREE.Group(); b.name = 'blade_' + (s > 0 ? 'a' : 'b'); g.add(b); const sh = new THREE.Shape(); sh.moveTo(0, 0.004 * s); sh.lineTo(0.065, 0); sh.lineTo(0, -0.002 * s); sh.lineTo(-0.012, -0.004 * s); sh.lineTo(-0.012, 0.003 * s); const e = new THREE.ExtrudeGeometry(sh, { depth: 0.0012, bevelSize: 0.0003, bevelThickness: 0.0003 }); e.rotateX(Math.PI / 2); e.rotateY(-Math.PI / 2); add(e, steel, 0, s * 0.0008, 0, b); add(new THREE.CylinderGeometry(0.0022, 0.0028, 0.055, 16).rotateX(Math.PI / 2), steel, s * 0.007, 0, -0.038, b).rotation.y = -s * 0.16; add(new THREE.TorusGeometry(0.011, 0.0024, 14, 36).rotateX(Math.PI / 2), brass, s * 0.015, 0, -0.074, b); b.userData.axis = 'y'; b.userData.open = -s * 0.28; }
  else if (/comb/.test(name)) { add(new THREE.BoxGeometry(0.17, 0.0028, 0.010), dark, 0, 0, -0.012); for (let i = 0; i < 48; i++) add(new THREE.ConeGeometry(0.0009, 0.02, 6).rotateX(Math.PI / 2), dark, -0.082 + i * 0.0035, 0, 0.002); }
  else if (BARE.has(name)) { /* nothing to hold */ }
  else if (name === 'broom') {
    const wood = new THREE.MeshStandardMaterial({ color: '#7a4c2d', roughness: 0.5 }), hair = new THREE.MeshStandardMaterial({ color: '#2b211c', roughness: 0.85 });
    add(new THREE.CylinderGeometry(0.0115, 0.0125, 1.25, 24).rotateX(Math.PI / 2), wood, 0, 0, -0.735); add(new THREE.CylinderGeometry(0.018, 0.021, 0.05, 24).rotateX(Math.PI / 2), brass, 0, 0, -0.115); const head = new THREE.CapsuleGeometry(0.021, 0.26, 8, 24).rotateZ(Math.PI / 2); head.scale(1, 1, 1.1); add(head, wood, 0, 0, -0.078);
    const n = 900, tuft = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0007, 0.0011, 0.068, 4).rotateX(Math.PI / 2), hair, n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(); for (let i = 0; i < n; i++) { const x = (i % 60 - 29.5) * 0.0047, y = (Math.floor(i / 60) - 7) * 0.0021, w = Math.sin(i * 91.7) * 0.05; m.compose(v.set(x * 1.03, y * 1.2, -0.032 + 0.003 * Math.sin(i * 7.3)), q.setFromEuler(e.set(-y * 9 + w, x * 0.5 + w, 0)), one); tuft.setMatrixAt(i, m); } g.add(tuft);
  } else if (name === 'neckbrush') {
    const wood = new THREE.MeshStandardMaterial({ color: '#3a2219', roughness: 0.35 }), hair = new THREE.MeshStandardMaterial({ color: '#e9dfd0', roughness: 0.9 });
    add(new THREE.LatheGeometry([[0, -0.165], [0.009, -0.163], [0.0135, -0.15], [0.011, -0.125], [0.0095, -0.10], [0.014, -0.085], [0.021, -0.078], [0.021, -0.066], [0, -0.066]].map(([x, y]) => new THREE.Vector2(x, y)), 40).rotateX(Math.PI / 2), wood, 0, 0, 0); add(new THREE.CylinderGeometry(0.0215, 0.0215, 0.006, 40).rotateX(Math.PI / 2), brass, 0, 0, -0.068);
    const n = 3200, tuft = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.00018, 0.00036, 0.066, 3).rotateX(Math.PI / 2), hair, n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(); for (let i = 0; i < n; i++) { const rr = Math.sqrt((i + 0.5) / n) * 0.0195, t = i * 2.39996, x = rr * Math.cos(t), y = rr * Math.sin(t); m.compose(v.set(x * 1.18, y * 1.18, -0.033 - rr * 0.25), q.setFromEuler(e.set(-y * 11, x * 11, 0)), one); tuft.setMatrixAt(i, m); } g.add(tuft);
  } else if (name === 'hairspray' || name === 'oil') {
    const can = name === 'hairspray', body = new THREE.MeshPhysicalMaterial(can ? { color: '#4b2338', roughness: 0.28, metalness: 0.4, clearcoat: 0.6 } : { color: '#7a3f12', roughness: 0.06, transparent: true, opacity: 0.88, clearcoat: 1 }), hh = can ? 0.165 : 0.075, rr = can ? 0.0225 : 0.017, up = can ? 0.012 : 0.004;
    const prof = can ? [[0, -hh], [rr - 0.002, -hh], [rr, -hh + 0.003], [rr, -0.022], [rr - 0.003, -0.012], [0.012, -0.004], [0, -0.004]] : [[0, -hh], [rr - 0.002, -hh], [rr, -hh + 0.003], [rr, -0.03], [rr - 0.004, -0.022], [0.008, -0.018], [0, -0.018]]; add(new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 48), body, 0, up - 0.004, can ? -0.006 : 0); add(new THREE.CylinderGeometry(rr + 0.0002, rr + 0.0002, can ? 0.05 : 0.026, 48, 1, true), new THREE.MeshStandardMaterial({ color: '#efe6d8', roughness: 0.6 }), 0, up - hh * 0.55, can ? -0.006 : 0);
    const cap = add(new THREE.CylinderGeometry(0.0085, 0.0095, can ? 0.016 : 0.028, 32), can ? dark : brass, 0, up + 0.002, can ? -0.006 : 0); cap.name = 'cap_press'; if (can) add(new THREE.CylinderGeometry(0.0012, 0.0012, 0.002, 16).rotateX(Math.PI / 2), dark, 0, up + 0.004, 0.003);
  } else if (name === 'foil') { const f = new THREE.PlaneGeometry(0.11, 0.2, 22, 40), q = f.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, 0.0011 * Math.sin(q.getX(i) * 190 + 2 * Math.sin(q.getY(i) * 60)) * Math.sin(q.getY(i) * 140 + q.getX(i) * 40)); f.computeVertexNormals(); add(f, new THREE.MeshStandardMaterial({ color: '#dfe2e6', metalness: 1, roughness: 0.24, side: THREE.DoubleSide }), 0, -0.1, 0); }
  else { add(new THREE.CapsuleGeometry(0.010, 0.10, 8, 24).rotateX(Math.PI / 2), dark, 0, 0, -0.06); add(new THREE.CylinderGeometry(0.014, 0.012, 0.03, 32).rotateX(Math.PI / 2), brass, 0, 0, 0.0); }
  g.userData.standin = true; return g;
}

/** How far things open, in radians per half. */
const OPEN = { scissors: 0.24, arm: 0.085, clamp: 0.22, jaw: 0.36 };

/** Tools: working point at the origin, pointing along +Z, top side +Y. */
export class Tools {
  constructor(scene, parentLight) { this.scene = scene; this.holder = new THREE.Group(); this.holder.name = 'tool'; this.holder.visible = false; scene.add(this.holder); this.map = new Map(); this.cur = null; this.name = null; this.action = new Spring(0, 0.055, 0.9); this.goal = 0; this.idle = 9; this.goalP = new THREE.Vector3(); this.goalQ = new THREE.Quaternion(); this.fresh = true; this.hum = 0; this.t = 0; this.missing = []; this.appear = 1; }
  /** Their pictures stay packed (pictures.js): wake them before a tool is used. Gives the tools of this file. */
  async load(url, onProgress) {
    const glb = await tryGLB(url, onProgress, { packed: true, keep: true }); this.real = !!glb; if (!glb) return;
    glb.scene.updateMatrixWorld(true); const roots = glb.scene.children.length === 1 && glb.scene.children[0].children.length > 3 && !glb.scene.children[0].isMesh ? glb.scene.children[0].children : glb.scene.children;
    // the working point is the origin and the handles lie behind it: that tells which way the file looks
    let back = 0; const at = new THREE.Vector3(); for (const o of roots) { const b = new THREE.Box3().setFromObject(o); if (!b.isEmpty()) back += b.min.z + b.max.z - 2 * o.getWorldPosition(at).z; }
    for (const o of [...roots]) {
      o.userData.flip = back > 0; this.map.set(norm(o.name), o); o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); } this.clips = glb.animations || []; return [...roots];
  }
  find(name, deep = 0) {
    const n = norm(name); if (this.map.has(n)) return this.map.get(n); for (const a of ALIAS[n] || []) if (this.map.has(norm(a))) return this.map.get(norm(a));
    if (BARE.has(n)) return null;                                                      // or 'hands' would come up with the hand shower
    for (const [k, o] of this.map) if (k.startsWith(n)) return o; return NEXT[n] && deep < 3 ? this.find(NEXT[n], deep + 1) : null;
  }
  show(name) {
    if (!name) return this.hide(); if (this.name === name && this.holder.visible) return;
    let o = this.find(name); if (!o) { if (this.real && !BARE.has(name)) this.missing.push(name); o = standIn(name); this.map.set(norm(name), o); }
    if (this.cur) this.holder.remove(this.cur); this.cur = o; this.name = name; this.fresh = true; o.position.set(0, 0, 0); o.quaternion.identity(); if (o.userData.flip) o.rotation.y = Math.PI; o.visible = true; if (this.wake?.asleep(o)) { o.visible = false; this.wake.wake(o).then(() => { o.visible = true; }); } this.holder.add(o); this.holder.visible = true; this.goal = 0; this.action.set(0); this.appear = 0; this.rig(o);
  }
  /** Colour of the cream in the bowl: the mixed dye, as anything THREE.Color understands or as linear [r, g, b]. */
  setCream(colour) {
    const o = this.find('bowl'); let done = false; if (!o) return done;
    o.traverse(m => { if (!m.isMesh || !/cream|creme/i.test(m.name)) return; if (!m.userData.own) { m.material = m.material.clone(); m.userData.own = true; } m.material.map = null; if (Array.isArray(colour)) m.material.color.setRGB(...colour); else m.material.color.set(colour); m.material.needsUpdate = true; done = true; }); return done;
  }
  hide() { this.holder.visible = false; this.name = null; this.goal = 0; this.idle = 9; }
  /** Moving parts, read from the node names. */
  rig(o) {
    const P = o.userData.rig; this.parts = P || []; if (P) return; const list = [];
    const f = o.userData.flip ? -1 : 1, root = norm(o.name);                            // signs for tools that look along -Z
    o.traverse(c => {
      if (c === o) return; const n = c.name.toLowerCase().replace(/[^a-z0-9]+/g, '_'), own = n.replace(/^.*?_(?=(blade|jaw|arm|clamp|lever|trigger|switch|button|pump|nozzle|cap)(_|$))/, ''), second = /(^|_)(b|2|r|right|lower|bottom)$/.test(n); const r = { c, q: c.quaternion.clone(), p: c.position.clone(), n };
      if (c.userData.open !== undefined) { r.kind = 'turn'; r.axis = c.userData.axis || 'y'; r.angle = +c.userData.open; r.closing = 1; list.push(r); }
      else if (/scis|thin|schaar/.test(root) && /^(blade|shear|finger)/.test(own)) { r.kind = 'turn'; r.axis = 'y'; r.angle = OPEN.scissors * (second ? -1 : 1); r.closing = 1; list.push(r); }
      else if (/^arm/.test(own)) { r.kind = 'turn'; r.axis = 'x'; r.angle = OPEN.arm * (second ? 1 : -1) * f; r.closing = 1; list.push(r); }
      else if (/^(clamp|lever)/.test(own)) { r.kind = 'turn'; r.axis = 'x'; r.angle = -OPEN.clamp * f; r.closing = 1; list.push(r); }
      else if (/^jaw|^clip_(top|upper|a)|spring/.test(own)) { r.kind = 'turn'; r.axis = 'x'; r.angle = -OPEN.jaw * f; list.push(r); }
      else if (/^(trigger|button|switch)/.test(own)) { r.kind = 'press'; r.angle = 0.16 * f; r.axis = 'x'; list.push(r); }
      else if (/^(pump|nozzle_top|cap_press)/.test(own)) { r.kind = 'push'; r.dist = /cap/.test(own) ? 0.0025 : 0.009; list.push(r); }
      else if (root === 'clippers' && /^blade/.test(own)) { r.kind = 'saw'; list.push(r); }
    });
    o.userData.rig = this.parts = list;
  }
  setPose(p, d, up) {
    const z = this._z ??= new THREE.Vector3(), x = this._x ??= new THREE.Vector3(), y = this._y ??= new THREE.Vector3(), m = this._m ??= new THREE.Matrix4();
    this.goalP.copy(p); z.copy(d || this.dir0).normalize(); if (z.lengthSq() < 0.5) z.set(0, 0, 1); y.copy(up || y.set(0, 1, 0)); x.crossVectors(y, z); if (x.lengthSq() < 1e-5) x.set(1, 0, 0).cross(z).normalize().cross(z).negate(); x.normalize(); y.crossVectors(z, x); m.makeBasis(x, y, z); this.goalQ.setFromRotationMatrix(m);
    if (this.fresh) { this.holder.position.copy(this.goalP); this.holder.quaternion.copy(this.goalQ); this.fresh = false; } this.idle = 0;
  }
  get dir0() { return this._d0 ??= new THREE.Vector3(0, 0, 1); }
  setAction(v) { this.goal = clamp(v); if (v > 0.02) this.idle = 0; }
  /** True while a tool is really working on her: then the camera and her head keep still. */
  get busy() { return this.holder.visible && this.goal > 0.02; }
  get inHand() { return this.holder.visible && this.idle < 1.2; }
  get point() { return this.holder.visible ? this.holder.position : null; }
  update(dt) {
    this.t += dt; this.idle += dt; if (!this.holder.visible) return; const k = 1 - Math.exp(-dt / 0.018); this.holder.position.lerp(this.goalP, k); this.holder.quaternion.slerp(this.goalQ, 1 - Math.exp(-dt / 0.035));
    this.appear = Math.min(1, this.appear + dt / 0.14); const s = 1 - Math.pow(1 - this.appear, 3); this.holder.scale.setScalar(0.86 + 0.14 * s);
    const a = this.action.step(this.goal, dt), n = this.name || ''; const q = this._q ??= new THREE.Quaternion(), ax = this._ax ??= new THREE.Vector3();
    for (const r of this.parts || []) { if (r.kind === 'push') { r.c.position.copy(r.p); r.c.position.y -= r.dist * a; continue; } if (r.kind === 'saw') { r.c.position.copy(r.p); r.c.position.x += Math.sin(this.t * 330) * 0.0011 * a; continue; } ax.set(+(r.axis === 'x'), +(r.axis === 'y'), +(r.axis === 'z')); q.setFromAxisAngle(ax, r.angle * (r.closing ? 1 - a : a)); r.c.quaternion.copy(r.q).multiply(q); }
    // motors tremble in the hand
    if (this.cur && /clipper|dryer/.test(n)) { const h = a * (n === 'clippers' ? 0.00022 : 0.00012); this.cur.position.set(Math.sin(this.t * 311) * h, Math.sin(this.t * 373 + 1) * h, 0); }
  }
}
