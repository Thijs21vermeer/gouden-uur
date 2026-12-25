import * as THREE from 'three';
import { SHAPES, COLS } from '../../hands/nails.js';

/*
 * Length and shape. Gel runs out from the brush and makes the nail longer; then the file takes the edge down to the outline that
 * was chosen, stroke by stroke. The dust falls, stays where it lies, and is swept away with a soft brush.
 */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k;
export const FORMS = [{ id: 'natuurlijk', name: 'Natuurlijk', long: 1.5 }, { id: 'vierkant', name: 'Vierkant', long: 2.8 }, { id: 'amandel', name: 'Amandel', long: 5 }, { id: 'coffin', name: 'Coffin', long: 6 }, { id: 'stiletto', name: 'Stiletto', long: 7.6 }];
const LONG = [{ id: 'kort', name: 'Kort', k: 0.55 }, { id: 'gewoon', name: 'Gewoon', k: 1 }, { id: 'lang', name: 'Lang', k: 1.45 }], REL = [0, 1.0, 1.0, 1.06, 1.0, 0.82], GRAINS = 1400;

/** A little picture of the outline, for the palette. */
function picture(kind) { const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'), l = FORMS.find(f => f.id === kind).long, s = 4.6, w = 4.7, y0 = 82; x.fillStyle = '#ecd9d0'; x.fillRect(0, 0, 96, 96); x.beginPath(); for (let i = 0; i <= 60; i++) { const u = i / 30 - 1, y = y0 - (6.2 + SHAPES[kind](u, l)) * s; i ? x.lineTo(48 + u * w * s, y) : x.moveTo(48 + u * w * s, y); } x.lineTo(48 + w * s, y0 - 6); x.quadraticCurveTo(48, y0 + 14, 48 - w * s, y0 - 6); x.closePath(); const g = x.createLinearGradient(30, 0, 70, 0); g.addColorStop(0, '#c9808a'); g.addColorStop(0.4, '#f3c3c4'); g.addColorStop(1, '#b96f7b'); x.fillStyle = g; x.fill(); return c.toDataURL('image/png'); }

/** Fine dust that flies off, falls, and lies on finger and cushion until it is swept away. */
class Dust {
  constructor(stage, ground) { const g = new THREE.IcosahedronGeometry(1, 0); this.mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#efe6dc', roughness: 1 }), GRAINS); this.mesh.frustumCulled = false; this.mesh.name = 'nail_dust'; this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.count = 0; stage.add(this.mesh); this.P = new Float32Array(GRAINS * 3); this.D = new Float32Array(GRAINS * 3); this.R = new Float32Array(GRAINS); this.on = new Uint8Array(GRAINS); this.n = 0; this.next = 0; this.ground = ground; this.M = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.busy = false; }
  put(p, v, r) { const i = this.next; this.next = (this.next + 1) % GRAINS; this.n = Math.max(this.n, i + 1); p.toArray(this.P, i * 3); v.toArray(this.D, i * 3); this.R[i] = r; this.on[i] = 1; this.busy = true; }
  /** The brush goes by at p (radius r, metres) in direction d. */
  sweep(p, r, d) { for (let i = 0; i < this.n; i++) { if (!this.on[i]) continue; const k = i * 3, x = this.P[k] - p.x, z = this.P[k + 2] - p.z, y = this.P[k + 1] - p.y; if (x * x + z * z < r * r && Math.abs(y) < 0.03) { this.on[i] = 3; this.D[k] = d.x * (0.8 + Math.random() * 0.6) + x * 5; this.D[k + 1] = 0.03 + Math.random() * 0.06; this.D[k + 2] = d.z * (0.8 + Math.random() * 0.6) + z * 5; this.busy = true; } } }
  update(dt) { if (!this.busy) return; let go = false; const { P, D, R, on, M, q } = this; for (let i = 0; i < this.n; i++) { const k = i * 3; if (on[i] === 1 || on[i] === 3) { go = true; const drag = Math.exp(-dt * 7); D[k] *= drag; D[k + 2] *= drag; D[k + 1] = D[k + 1] * drag - 1.6 * dt; P[k] += D[k] * dt; P[k + 1] += D[k + 1] * dt; P[k + 2] += D[k + 2] * dt; const y = this.ground(P[k], P[k + 2]) + R[i] * 0.4; if (P[k + 1] < y) { P[k + 1] = y; on[i] = on[i] === 3 && Math.random() < 0.7 ? 0 : 2; D[k] = D[k + 1] = D[k + 2] = 0; } } const r = on[i] ? R[i] : 0; q.set(Math.sin(i * 1.7), Math.sin(i * 2.9), Math.sin(i * 4.1), 1).normalize(); this.mesh.setMatrixAt(i, M.compose(V(P[k], P[k + 1], P[k + 2]), q, V(r, r * 0.62, r * 1.2))); } this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; this.busy = go; }
  get lying() { let n = 0; for (let i = 0; i < this.n; i++) if (on2(this.on[i])) n++; return n; }
  /** Everything a little smaller: it blows away. */
  thin(k) { for (let i = 0; i < this.n; i++) this.R[i] *= k; this.busy = true; }
  clear() { this.on.fill(0); this.n = this.next = 0; this.mesh.count = 0; this.busy = false; }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}
const on2 = v => v === 1 || v === 2;

export function shapeStep(env) {
  const { ctx, T, S, of, films, nails, gloves, next, glint, feel, ui, kitOf, work } = env; let form = FORMS[0], long = LONG[1], job = null, tool = null, wave = 0, swipe = null, shown = false; const dust = new Dust(ctx.stage, (x, z) => T.top(x, z));
  const at = V(), aim = f => form.long * long.k * REL[f] * (f === 1 ? 1.05 : 1);
  /** the length that can be filed out of what there is now */
  const fits = f => { const N = nails[f - 1]; let l = aim(f); for (let t = 0; t < 40; t++) { let bad = 0; for (let j = 0; j < COLS; j++) bad = Math.max(bad, Math.max(-1.7, SHAPES[form.id](N.us[j], l)) - N.edge[j]); if (bad < 0.04) break; l -= Math.max(0.04, bad * 0.6); } return l; };
  const target = s => { const N = nails[s.f - 1]; if (s.goal?.form !== form.id || s.goal?.long !== long.id) { const l = Math.max(0.35, fits(s.f)); s.goal = { form: form.id, long: long.id, l, from: 0, e: Array.from(N.us, u => Math.max(-1.7, SHAPES[form.id](u, l))) }; s.goal.from = Math.max(0.15, rough(s)); } return s.goal; };
  const rough = s => { const N = nails[s.f - 1], e = s.goal.e; let a = 0; for (let j = 0; j < COLS; j++) a += Math.max(0, N.edge[j] - e[j]); return a / COLS; };
  const short = f => !(long.id === 'kort' && aim(f) < 2) && aim(f) - fits(f) > 0.9,   // short is filed out of what is there: no tip first
    needsGel = s => !s.gel && short(s.f), refit = f => { films[f - 1].fit(); };
  const choose = () => { for (const s of S) { s.goal = null; if (s.shape && s.shape !== form.id + long.id) s.filed = 0; } ui.refresh?.(); };
  const TOOLS = { tip: s => !needsGel(s), vijl: s => s.filed >= 1, stofkwast: s => s.swept >= 1 || !(s.filed >= 1) };
  const me = {
    dust, step: { id: 'vorm', name: 'Lengte en vorm', tools: ['tip', 'lamp', 'vijl', 'stofkwast'], tasks: [
      { id: 'tip', text: 'Kies een vorm. Houd de tip ingedrukt tot alle lucht eruit is.', hand: 'Kies een vorm en ga langs alle nagels. Op elke nagel komt een tip.', rest: w => `Nog een tip op ${w}.`, ok: s => !needsGel(s), tool: 'tip', goal: () => S.filter(s => !needsGel(s)).length / 5 }, { id: 'gelhard', text: 'Laat de tips vastzetten onder de lamp.', ok: s => !s.gel || s.gelHard >= 1, can: s => s.gel && !s.gelHard, tool: 'lamp', goal: () => { const g = S.filter(s => s.gel); return g.length ? g.filter(s => s.gelHard).length / g.length : needsAny() ? 0 : 1; } },
      { id: 'vijl', text: 'Zet de vijl op de rand en vijl de vorm eruit.', hand: 'Ga langs alle nagels en vijl ze in vorm.', rest: w => `Vijl nog ${w} in vorm.`, ok: s => s.filed >= 1, tool: 'vijl', goal: () => S.filter(s => s.filed >= 1).length / 5 }, { id: 'stof', text: 'Veeg het stof weg.', hand: 'Veeg het stof van alle nagels.', rest: w => `Veeg nog het stof van ${w}.`, ok: s => s.swept >= 1, can: s => s.filed >= 1 && !s.swept, tool: 'stofkwast', goal: () => S.filter(s => s.swept >= 1).length / 5 }] },
    tools: { tip: { settings: { werk: env.WERK }, wheel: false, name: 'Nageltip', icon: '<path d="M10 26V13.500c0-5 2.500-9 6-9s6 4 6 9V26c-1.700-2-3.700-3-6-3s-4.300 1-6 3z"/><path d="M13 13.500c.1-2.300.9-4.200 2.200-5.200"/>', pose: 'none' }, vijl: { name: 'Vijl', icon: '<path d="M6.4 22.2 21.6 7a3 3 0 0 1 4.3 4.2L10.6 26.4a3 3 0 0 1-4.2-4.2z"/><path d="m11 21.5 1.6 1.6M14 18.5l1.6 1.6M17 15.5l1.6 1.6M20 12.5l1.6 1.6"/>', pose: 'none', settings: { werk: env.WERK, lengte: { name: 'Lengte', options: LONG.map(({ id, name }) => ({ id, name })), def: 'gewoon' } } }, stofkwast: { settings: { werk: env.WERK }, wheel: false, name: 'Stofkwast', icon: 'nekkwast', pose: 'none' } },
    done: (s, id) => (TOOLS[id] ? TOOLS[id](s) : s.swept >= 1), view: (f, id) => T.look(f, id === 'stofkwast' ? 11 : 8.4 + Math.max(nails[f - 1].length, id === 'tip' ? aim(f) : 0) * 0.35, id === 'tip' ? 58 : 66, 0, 2.4 + Math.max(nails[f - 1].length, id === 'tip' ? aim(f) : 0) * 0.4),
    /** the choice of shape and length, for keeping and undoing */
    choice: () => ({ form: form.id, long: long.id }), choose(d) { if (!d) return; form = FORMS.find(f => f.id === d.form) || form; long = LONG.find(l => l.id === d.long) || long; if (shown) me.enter(); },
    enter() { shown = true; ui.palette({ title: 'Vorm', items: FORMS.map(({ id, name }) => ({ id, name, image: picture(id) })), value: form.id, pick: id => { form = FORMS.find(f => f.id === id); choose(); } }); },
    setting(id, k, v) { if (id === 'vijl' && k === 'lengte') { long = LONG.find(l => l.id === v) || long; choose(); } },
    pick(id) { tool = id; if (id === 'tip') gloves.hold(null, undefined, true); else { const [m, r] = kitOf(id === 'vijl' ? 'nail_file' : 'dust_brush'); gloves.hold(m, r, true); gloves.show(id === 'vijl' ? 'pincet' : 'kwast', 0.2); } },
    down(c, s, id) { const n = c.hit.nail; if (id === 'tip') { if (!needsGel(s)) { next(0); return true; } env.strip(s); return glue(s); } if (id === 'vijl') { if (needsGel(s)) { ui.nudge('Druk er eerst een tip op, of kies een kortere vorm.'); return false; } if (s.gel && !s.gelHard) { ui.nudge('De tip moet eerst onder de lamp.'); return false; } if (s.filed >= 1) { next(0); return true; } env.strip(s); return file(s, n); } return brush(s); },
    move(c) { const J = job, n = c.hit?.nail; if (J?.kind === 'vijl' && n && n.f === J.f && env.far()) J.hand = clamp(n.x / nails[J.f - 1].W, -1, 1); },
    up() { job = null; }, leave() { job = null; shown = false; tip.show(0); },
    pose(dt, cursor) {
      const J = job; if (tool === 'tip') return null;   // the tip has no tool: it is moved by itself, see below
      if (J?.kind === 'vijl') return filing(J, dt);
      if (J?.kind === 'stof') { const p = J.at; return { P: p, N: V(0, 1, 0), sq: 0.8, lean: 0.75, turn: J.turn, glide: 0.03 }; }
      if (cursor?.hit && tool === 'vijl') { // the end of the file at the pointer, the rest towards the hand of the player: the nails stay in sight
        const n = V(0, 1, 0), rx = ctxRight(); rx.addScaledVector(n, -rx.dot(n)).normalize(); const way = 2.15, D = rx.clone().multiplyScalar(Math.cos(way)).addScaledVector(V().crossVectors(n, rx), Math.sin(way)); slide(kitOf('nail_file')[0], 0.028);
        return { P: cursor.hit.point.clone().addScaledVector(D, -0.028), N: n, sq: 0, up: 0.013, lean: 1.50, turn: way - Math.atan2(0.69, -0.72), face: V(0, 1, 0.3) };
      }
      if (cursor?.hit) { return { P: cursor.hit.point.clone(), N: cursor.hit.normal.clone(), sq: 0, up: 0.009, lean: 1.12, turn: -0.42 }; } return null;
    },
    /** a breath of dust on the skin beside the free edge, never at the base of the nail */
    powder: f => powder(f),
    /** What is left of the dust goes: with the first polish, for a photo (now) or in half a second when the player leaves the step. */
    tidy(now) { for (const s of S) if (s.filed >= 1) s.swept = 1; if (!now) { blow = 0.5; return; } blow = 0; dust.clear(); for (const N of nails) N.U.uState.value.y = 0; work.dab(V(), 1e6, [0, 0, -1, 0]); },
    /** the tip is drawn once before the player sees the step, so that nothing stutters later */
    warm(on) { tip.show(on ? 2 : 0); },
    update(dt) { tip.update(dt); dust.update(dt); wave += dt; if (blow > 0) { const k = Math.exp(-dt * 7); dust.thin(k); for (const N of nails) N.U.uState.value.y *= k; if ((blow -= dt) <= 0) me.tidy(true); } },
    fresh() { for (const s of S) refit(s.f); }, clear() { dust.clear(); }, gelWet: () => S.filter(s => s.gel && !s.gelHard), dispose() { dust.dispose(); tip.dispose(); }
  };
  let blow = 0; const powder = f => { const N = nails[f - 1], o = V(); for (const [x, y] of [[-1.05, -0.4], [1.05, -0.4], [-0.7, 1.1], [0.7, 1.1]]) work.dab(work.restOf(f, N.at(x * N.W, N.yf + y, -0.6, o)), 1.7, [0, 0, 0.10, 0]); };
  const needsAny = () => S.some(needsGel), slide = (m, by) => { const o = m.children[0]; o.position.z = by; o.position.x = (m.half ? m.half - 0.0004 : 0.0072) * (gloves.R.faced || 1); o.position.y = -0.0010; }, ctxRight = () => V().setFromMatrixColumn(ctx.look.camera.matrixWorld, 0);   // the edge of the nail rests on the border of the file; the file itself slopes up and away from the finger, so the work stays in sight

  /**
   * The file lies with its border along the edge where it works, just above the cloth: the cushion is so close under the nail that a file held in the plane of the nail dives into it.
   * It comes from the right or from the player, in front of the next finger; along the right side of a nail it comes from the player only.
   */
  const REACH = 0.0145, UPW = V(0, 1, 0);
  function filing(J, dt) {
    const N = nails[J.f - 1], u = J.u, du = 0.06, m = N.node.matrixWorld, X = V().setFromMatrixColumn(m, 0).normalize(), Y = V().setFromMatrixColumn(m, 1).normalize(), a = clamp(Math.atan((N.reach(Math.min(1, u + du)) - N.reach(Math.max(-1, u - du))) / (2 * du * N.W)), -1.3, 1.3), P = T.world(J.f, u * N.W, N.yf + N.reach(u) + 0.05, -0.42);
    P.y = Math.max(P.y, T.ground(P.x, P.z) + 0.0010); if (!J.free) P.y += 0.00005 * Math.sin(performance.now() * 0.06) * J.press;
    // the way from the edge to the hand of the player, seen from above: 0 is right, a quarter turn is towards the player
    const e = X.multiplyScalar(-Math.cos(a)).addScaledVector(Y, -Math.sin(a)); let turnTo = Math.atan2(e.z, e.x), least = -0.25; for (let f = J.f + 1; f <= 5; f++) { const M = nails[f - 1], q = T.world(f, 0, M.yf + M.length, 0); least = Math.max(least, Math.atan2(q.z + 0.004 - P.z, Math.max(0.004, q.x - 0.007 - P.x))); }
    if (turnTo < -0.6) turnTo += Math.PI; turnTo = clamp(turnTo, Math.min(least, 1.2), 2.2); J.way = J.way == null ? turnTo : J.way + (turnTo - J.way) * (1 - Math.exp(-dt / 0.09));
    // down towards the tip only as far as the cloth allows, and down towards the hand not at all
    const c = Math.cos(J.way), s = Math.sin(J.way), high = (r, up) => (P.y - T.ground(P.x + c * r, P.z + s * r) - up) / Math.abs(r), slope = clamp(Math.max(-high(-REACH, 0.0008), Math.min(-0.07, high(0.06, 0.004))), -0.16, 0.05), D = V(-c, slope, -s).normalize(), n = V(0, 1, 0).addScaledVector(D, -D.y).normalize(), rx = ctxRight(); rx.addScaledVector(n, -rx.dot(n)).normalize(); const up = V().crossVectors(n, rx), turn = Math.atan2(D.dot(up), D.dot(rx)) - Math.atan2(0.69, -0.72);
    // its flat side goes away from the nail, and a little up
    const out = V().crossVectors(D, UPW).normalize(); if (out.dot(P.clone().sub(T.world(J.f, 0, N.yf - 3, 0))) < 0) out.negate(); slide(kitOf('nail_file')[0], 0.026 + 0.0075 + J.s * 0.0070);
    return { P: P.addScaledVector(D, -0.026), N: n, sq: 1, lean: Math.PI / 2, turn: Math.atan2(Math.sin(turn), Math.cos(turn)), glide: 0.018, face: out.multiplyScalar(0.92).addScaledVector(UPW, 0.40) };
  }

  // ---- a tip: it floats ready over the nail, comes down against the skin at the base, and the gel in it pushes the air out, from the base to the edge
  /** The nail with the tip on it, still a little too long and too square, so that there is something to file. */
  const wear = N => { const l = aim(N.f) + 1.1; N.length = l; N.gel = 0.6; N.kind = 'vierkant'; for (let j = 0; j < COLS; j++) N.edge[j] = Math.max(N.edge[j], mix(SHAPES.vierkant(N.us[j], l), SHAPES[form.id](N.us[j], l), 0.5)); N.grow(); };
  const tip = {
    meshes: [], f: 0, away: 1, press: 0, v: 0, t: 0,
    /** the tip for this nail in the chosen shape: the nail itself is grown for a moment and copied */
    of(f) {
      const N = nails[f - 1], key = form.id + long.id; let m = this.meshes[f];
      if (!m) { const stick = { value: new THREE.Vector2(-99, 0) }; m = this.meshes[f] = new THREE.Mesh(new THREE.BufferGeometry(), N.tipMaterial(stick)); m.stick = stick.value; m.name = 'tip_' + f; m.castShadow = m.receiveShadow = true; m.visible = false; m.geometry.setIndex(N.geometry.index); m.geometry.boundingSphere = N.geometry.boundingSphere; N.node.add(m); }
      if (m.key !== key) { m.key = key; const o = { length: N.length, gel: N.gel, kind: N.kind, edge: N.edge.slice() }, g = m.geometry; wear(N); m.end = N.yf + N.length; m.edge = N.edge.slice(); for (const n of ['position', 'normal', 'aNail']) { const from = N.geometry.attributes[n], to = g.attributes[n]; if (to) { to.array.set(from.array); to.needsUpdate = true; } else g.setAttribute(n, new THREE.BufferAttribute(from.array.slice(), 3)); } N.length = o.length; N.gel = o.gel; N.kind = o.kind; N.edge.set(o.edge); N.grow(); }
      return m;
    },
    show(on) { this.warming = on === 2; for (const m of this.meshes) if (m) m.visible = false; if (on) { const m = this.of(env.active()); m.visible = true; } else this.f = 0; },
    update(dt) {
      if (this.warming) return; const f = job?.kind === 'tip' ? job.f : env.active(), s = of(f), on = shown && env.tool() === 'tip' && s && needsGel(s); if (f !== this.f || !on) { if (this.f && this.meshes[this.f]) this.meshes[this.f].visible = false; this.f = on ? f : 0; this.away = 1; this.press = 0; if (!on) return; this.t = 0; }
      const m = this.of(f), N = nails[f - 1], v = s.tip?.key === m.key ? s.tip.v : 0, J = job?.kind === 'tip' ? job : null; this.t += dt; this.press += ((v ? 1 : J ? J.press : 0) - this.press) * (1 - Math.exp(-dt / 0.05)); this.away *= Math.exp(-dt / 0.16);
      const up = 1 - this.press, down = sm(0, 0.38, v), a = mix(0.44, 0.27, this.press) * (1 - down) - 0.012 * Math.sin(this.t * 1.7) * up, y0 = N.y0 + 0.3, z0 = -N.sag(y0), c = Math.cos(a), q = Math.sin(a), give = J && v ? 0.02 * Math.sin(this.t * 9) * (1 - v) : 0;
      m.rotation.x = a; m.position.set(0, y0 - (y0 * c - z0 * q) + 3.2 * up + 26 * this.away * this.away, z0 - (y0 * q + z0 * c) + 3.6 * up + 0.35 * up * Math.sin(this.t * 1.7) + 0.05 + 0.16 * (1 - down) + give + 14 * this.away); m.stick.set(v ? mix(N.y0 - 1.6, m.end + 2.4, sm(0.05, 1, v)) : -99, Math.max(0, this.press - 0.6) * 2.5 * (0.35 + 0.65 * down)); m.visible = true;
    },
    dispose() { for (const m of this.meshes) if (m) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } }
  };
  function glue(s) {
    const f = s.f, N = nails[f - 1], m = tip.of(f), key = m.key; job = { kind: 'tip', f, press: 0 }; if (s.tip?.key !== key) s.tip = null; let bead = 0;
    feel.hold({ id: 'tip' + f + key, at: () => T.world(f, 0, N.yf - 2, 0.8), need: 0.55, resist: 0.3, flow: 2.0, size: 0.35, r: 40, sounds: { press: null, give: 'nail_tap', flow: 'nail_polish', clean: 'nail_tap' }, clean: 'Zit vast', onPress: k => { if (job?.kind === 'tip') job.press = k; }, onGive: () => { const e = N.edge.slice(); N.edge.set(m.edge); T.lie(1.1); N.edge.set(e); },
      onFlow: v => { s.tip = { key, v }; if (v > bead) { bead = v + 0.14; feel.tick('soft'); } },
      onClean: () => { wear(N); s.gel = 1; s.gelHard = 0; s.goal = null; s.tip = null; T.lie(0.4); N.U.uState.value.w = 0.6; tip.show(0); refit(f); glint(f); next(0.8); } }); return true;
  }

  // ---- the file
  function file(s, n) {
    const f = s.f, N = nails[f - 1], g = target(s), u0 = clamp(n.x / N.W, -0.92, 0.92); job = { kind: 'vijl', q: env.quick(), f, u: u0, dir: u0 > 0 ? -1 : 1, press: 0, free: false, s: 0, t: 0, x0: n.x }; const start = g.from;
    feel.hold({ id: 'vijl' + f + form.id + long.id, at: () => T.world(f, (job?.f === f ? job.u : u0) * N.W, N.yf + N.reach(job?.f === f ? job.u : u0), 0.4), need: 0.4, resist: 0.4, flow: 2.6, size: 0.25, r: 36, sounds: { press: null, give: 'nail_file', flow: 'nail_file', clean: null }, clean: 'Mooie vorm',
      onPress: k => { if (job) job.press = k; }, onGive: () => { if (job) job.free = true; },
      onFlow: (v, dv, dt, h) => {
        const J = job; if (!J) return; J.t += dt; const w = J.t * 2 * Math.PI * 2.7, was = J.s; J.s = Math.sin(w); const speed = Math.abs(J.s - was) / Math.max(dt, 1e-3) / 17; if (J.hand != null) J.u += clamp(J.hand - J.u, -1.6 * dt, 1.6 * dt); else { const over = u => { let m = 0; for (let j = 0; j < COLS; j++) if (Math.abs(N.us[j] - u) < 0.16) m = Math.max(m, N.edge[j] - g.e[j]); return m; }; if (J.to == null || over(J.to) < 0.03) { let best = 0.02, to = null; for (let j = 0; j < COLS; j++) { const o = N.edge[j] - g.e[j], q = o - 0.12 * Math.abs(N.us[j] - J.u); if (o > 0.02 && (to == null || q > best)) { best = q; to = N.us[j]; } } J.to = to; } if (J.to != null) J.u = clamp(J.u + clamp(J.to - J.u, -1.5 * dt, 1.5 * dt), -0.99, 0.99); }
        let took = 0; for (let j = 0; j < COLS; j++) { const d = Math.abs(N.us[j] - J.u) / 0.30; if (d >= 1) continue; const over = N.edge[j] - g.e[j]; if (over <= 0) continue; const t = Math.min(over, (0.42 + over * 3.2) * (1 - d * d) * speed * dt * (J.q ? 4.2 : 1.7)); N.edge[j] -= t; took += t; }
        // a file is flat: it cannot bite a dent into the edge, what sticks out beside it goes first
        if (took) for (const d of [-1, 1]) { const c = COLS >> 1; let low = N.edge[c]; for (let j = c + d; j >= 0 && j < COLS; j += d) { const top = Math.max(g.e[j], low + 0.05); if (N.edge[j] > top) { const t = Math.min(N.edge[j] - top, 12 * dt); N.edge[j] -= t; took += t * 0.5; } low = Math.min(low, N.edge[j]); } }
        if (took) { N.kind = form.id; N.length = Math.min(N.length, N.edge.reduce((a, b) => Math.max(a, b), -2)); N.grow(); N.U.uState.value.y = Math.min(0.42, N.U.uState.value.y + took * 0.02); }
        J.owe = (J.owe || 0) + took * 9 + speed * dt * 14; const side = V().setFromMatrixColumn(N.node.matrixWorld, 0).normalize(), out = V().setFromMatrixColumn(N.node.matrixWorld, 1).normalize(); for (; J.owe > 1; J.owe--) { const k = Math.random() * 2 - 1; T.world(f, (J.u + k * 0.25) * N.W, N.yf + N.reach(clamp(J.u + k * 0.25, -1, 1)), -0.15, at); dust.put(at, side.clone().multiplyScalar(Math.cos(w) * 0.10 * (0.5 + Math.random()) + k * 0.02).addScaledVector(out, 0.02 + Math.random() * 0.07).add(V(0, 0.01 + Math.random() * 0.03, 0)), 0.00004 + Math.random() ** 3 * 0.00013); }
        const left = rough(s), done = 1 - left / start; if (left < 0.02 || (J.t > 5 && left < 0.06)) h.v = 1; else h.v = clamp(done, 0.02, 0.985);
      },
      onClean: () => { for (let j = 0; j < COLS; j++) N.edge[j] = g.e[j]; N.length = g.l; N.kind = form.id; N.grow(); T.lie(0.6); s.filed = 1; s.swept = 0; s.shape = form.id + long.id; refit(f); powder(f); glint(f); next(0.8); } }); return true;
  }

  // ---- sweeping
  function brush(s) {
    const f = s.f, N = nails[f - 1], y1 = N.yf + N.length + 2; job = { kind: 'stof', f, at: T.world(f, -4, N.y0 - 3, 2.5), turn: 0 };
    feel.hold({ id: 'stof' + f + form.id + long.id, at: () => T.world(f, 0, 0, 1), need: 0.12, resist: 0, flow: 1.0, size: 0.1, r: 34, sounds: { flow: 'nail_glitter' }, clean: 'Schoon',
      onFlow: (v, dv, dt) => { if (!job) return; const pass = v * 3, i = Math.min(2, Math.floor(pass)), k = pass - i, x = [-3.4, 3.4, 0][i], y = mix(N.y0 - 5, y1 + 7, sm(0, 1, k)); T.world(f, x, Math.min(y, y1), 1.6, job.at); if (y > y1) job.at.addScaledVector(V().setFromMatrixColumn(N.node.matrixWorld, 1).normalize(), (y - y1) * 0.001); job.turn = [-0.2, 0.2, 0][i]; const d = V().setFromMatrixColumn(N.node.matrixWorld, 1).normalize().multiplyScalar(0.55); d.x += [-0.25, 0.25, 0][i]; dust.sweep(job.at, 0.011, d); N.U.uState.value.y *= Math.exp(-dt * 5); if (Math.random() < dt * 20) { const o = V(); work.dab(work.restOf(f, N.at(x * 1.4, y, 0.5, o)), 4.5, [0, 0, -0.35, 0]); } },
      onClean: () => { N.U.uState.value.y = 0; s.swept = 1; const o = V(); for (const x of [-5, 0, 5]) for (const y of [-7, -2, 3]) work.dab(work.restOf(f, N.at(x, y, 0.4, o)), 5, [0, 0, -1, 0]); dust.sweep(T.world(f, 0, N.yf, 0), 0.022, V(0, 0, 0.6)); glint(f); next(0.5); } }); return true;
  }
  return me;
}
