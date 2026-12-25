import * as THREE from 'three';

/*
 * The old polish comes off. A cotton pad with remover lies on the nail: the colour lets go under it (hold), and then it is pulled
 * off in one long stroke. What came off is in the pad: a print of every nail, side by side.
 */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k;
const OLD = ['#8e1f33', '#c2566a', '#5b2140', '#b5432f', '#2f3b5c', '#a33b63'], R = 10.5, THICK = 2.6, RINGS = 26, SEG = 96, PX = 512;

/** A round cotton pad (metres), bottom downwards; its shape follows the nail it lies on. */
class Pad {
  constructor(rand) {
    const pos = [], uv = [], ix = [], layer = RINGS * SEG + 1; this.info = []; for (const top of [0, 1]) { pos.push(0, 0, 0); uv.push(0.5, 0.5); this.info.push([0, 0, top, 0]); for (let r = 1; r <= RINGS; r++) for (let s = 0; s < SEG; s++) { const a = s / SEG * Math.PI * 2, k = Math.pow(r / RINGS, 0.85), w = 1 + 0.008 * Math.sin(a * 3 + 1) + 0.0025 * Math.sin(a * 13 + 3), x = Math.cos(a) * R * k * w, y = Math.sin(a) * R * k * w; pos.push(0, 0, 0); uv.push(0.5 + x / R * 0.47, 0.5 + y / R * 0.47); this.info.push([x, y, top, k]); } const b = top * layer, f = (p, q, t) => (top ? ix.push(p, q, t) : ix.push(p, t, q)); for (let s = 0; s < SEG; s++) { const n = (s + 1) % SEG; f(b, b + 1 + s, b + 1 + n); for (let r = 0; r < RINGS - 1; r++) { const p = b + 1 + r * SEG; f(p + s, p + SEG + s, p + SEG + n); f(p + s, p + SEG + n, p + n); } } }
    const last = 1 + (RINGS - 1) * SEG; for (let s = 0; s < SEG; s++) { const n = (s + 1) % SEG, a = last + s, b = last + n; ix.push(a, b, layer + b, a, layer + b, layer + a); }
    const g = this.geometry = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(V(), 0.03);
    const mk = () => { const c = document.createElement('canvas'); c.width = c.height = PX; return c; }, wool = mk(), h = wool.getContext('2d'); h.fillStyle = '#808080'; h.fillRect(0, 0, PX, PX); h.lineCap = 'round'; for (let i = 0; i < 5200; i++) { const x = rand() * PX, y = rand() * PX, a = rand() * 6.28, l = 8 + rand() * 38, c = rand() * 2 - 1, v = 90 + rand() * 140 | 0; h.strokeStyle = `rgba(${v},${v},${v},.35)`; h.lineWidth = 0.6 + rand() * 1.1; h.beginPath(); h.moveTo(x, y); h.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + c * 9, y + Math.sin(a) * l * 0.5 - c * 9, x + Math.cos(a) * l, y + Math.sin(a) * l); h.stroke(); }
    this.stain = mk(); this.s = this.stain.getContext('2d'); this.back = mk(); this.b = this.back.getContext('2d'); this.clean(); this.map = new THREE.CanvasTexture(this.stain); this.map.colorSpace = THREE.SRGBColorSpace; this.through = new THREE.CanvasTexture(this.back); this.through.colorSpace = THREE.SRGBColorSpace; this.map.anisotropy = 8; this.bump = new THREE.CanvasTexture(wool); this.bump.anisotropy = 8;
    const M = o => { const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.96, sheen: 0.6, sheenRoughness: 0.7, sheenColor: new THREE.Color('#ffffff'), bumpMap: this.bump, bumpScale: 1.6, side: THREE.DoubleSide, ...o }); return m; };
    const nTri = ix.length; const half = (nTri - SEG * 6) / 2; g.addGroup(0, half, 0); g.addGroup(half, half, 1); g.addGroup(half * 2, SEG * 6, 1); this.mesh = new THREE.Mesh(g, [M({ map: this.map }), M({ map: this.through })]); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.name = 'cotton_pad'; this.mesh.frustumCulled = false; this.mesh.visible = false; this.form(null, 0); this.used = 0;
  }
  clean() { for (const c of [this.s, this.b]) { c.fillStyle = '#f4f0ea'; c.fillRect(0, 0, PX, PX); } this.used = 0; if (this.map) this.map.needsUpdate = this.through.needsUpdate = true; }
  /** Lies over nail N with its middle at (cx, cy) mm on the nail, pressed 0..1; N null: flat. */
  form(N, press, cx = 0, cy = 0) {
    const P = this.geometry.attributes.position.array, top = THICK * (1 - 0.35 * press); for (let i = 0; i < this.info.length; i++) { const [x, y, up, k] = this.info[i], fluff = 0.12 * Math.sin(x * 3.1 + y * 1.7) + 0.10 * Math.sin(y * 4.3 - x * 2.2); let z = 0; if (N) { const a = Math.abs(cx + x), w = N.W * 0.96, fall = a < w ? N.R - Math.sqrt(Math.max(0, N.R * N.R - Math.min(a, N.R * 0.98) ** 2)) : N.R - Math.sqrt(Math.max(0, N.R * N.R - w * w)) + (a - w) * 0.72; z = -mix(fall * 0.55, fall, 0.35 + 0.65 * press) - N.sag(cy + y) * 0.9 + 0.12; } const e = Math.sqrt(Math.max(0, 1 - Math.pow(k, 5))), pit = N ? press * 0.9 * Math.exp(-(x * x + y * y) / 22) : 0; z += up ? 0.4 + (top - 0.4) * (0.25 + 0.75 * e) + fluff - pit : 0.05 * fluff + (1 - e) * 0.5; P[i * 3] = x * 0.001; P[i * 3 + 1] = y * 0.001; P[i * 3 + 2] = z * 0.001; }
    this.geometry.attributes.position.needsUpdate = true; this.geometry.computeVertexNormals();
  }
  /** Colour goes into the wool: at (x, y) mm on the pad, r mm, strength 0..1. */
  soak(x, y, r, colour, a, c = this.s) { if (c === this.s) this.soak(x, y, r * 1.5, colour, a * 0.16, this.b); const u = (0.5 + x / R * 0.47) * PX, v = (0.5 - y / R * 0.47) * PX, q = r / R * 0.47 * PX, g = c.createRadialGradient(u, v, 0, u, v, q), C = new THREE.Color(colour), s = k => `rgba(${C.r ** 0.4545 * 255 | 0},${C.g ** 0.4545 * 255 | 0},${C.b ** 0.4545 * 255 | 0},${k})`; g.addColorStop(0, s(a)); g.addColorStop(0.55, s(a * 0.75)); g.addColorStop(1, s(0)); c.fillStyle = g; c.fillRect(u - q, v - q, q * 2, q * 2); this.map.needsUpdate = this.through.needsUpdate = true; }
  dispose() { this.geometry.dispose(); this.map.dispose(); this.through.dispose(); this.bump.dispose(); this.mesh.material.forEach(m => m.dispose()); this.mesh.removeFromParent(); }
}

export function oldPolish(env) {
  const { ctx, T, S, of, films, nails, gloves, next, glint, feel, seamW } = env, rand = ctx.rand || Math.random, pad = new Pad(rand); ctx.stage.add(pad.mesh);
  const colour = OLD[Math.floor(rand() * OLD.length)], c3 = new THREE.Color(colour); let job = null, show = null, count = 0; const M = new THREE.Matrix4(), q = new THREE.Quaternion(), goalQ = new THREE.Quaternion();
  for (const F of films) { chip(F, rand); F.U.uPig.value.copy(c3); F.U.uGloss.value.set(0.13, 0.05, 0.022, 0); } for (const s of S) s.old = 1;
  /** where pad and nail are during the work: the middle of the pad on the nail */
  const frame = (f, x, y, h, out) => { const N = T.normal(f, 0, Math.min(y, nails[f - 1].yf)), m = nails[f - 1].node.matrixWorld, up = V().setFromMatrixColumn(m, 1).normalize(); up.addScaledVector(N, -up.dot(N)).normalize(); const X = V().crossVectors(up, N); M.makeBasis(X, up, N); goalQ.setFromRotationMatrix(M); return T.world(f, x, y, h, out); };
  const lay = (dt, now) => { const J = job, N = nails[J.f - 1], p = frame(J.f, 0, J.y, 0, V()); pad.form(N, J.press, 0, J.y); const k = now ? 1 : 1 - Math.exp(-dt / 0.03); q.setFromAxisAngle(V(0, 0, 1), J.turn); pad.mesh.position.lerp(p.addScaledVector(T.normal(J.f, 0, 0), J.lift), k); pad.mesh.quaternion.slerp(goalQ.clone(), k); };
  const me = {
    step: { id: 'weg', name: 'Oude lak', tools: ['watje'], tasks: [{ id: 'weg', text: 'Leg het watje op de nagel, wacht tot de lak loslaat en trek hem eraf.', hand: 'Ga met het watje over alle nagels. De oude lak komt mee.', rest: w => `Nog de oude lak van ${w}.`, ok: s => !s.old, tool: 'watje', goal: () => S.filter(s => !s.old).length / 5 }] },
    tools: { watje: { settings: { werk: env.WERK }, wheel: false, name: 'Watje met remover', icon: '<circle cx="16" cy="16" r="10.5"/><circle cx="16" cy="16" r="7.6" stroke-dasharray="2.2 2.4"/><path d="M13 16c1.4-1.6 4.6-1.6 6 0"/>', pose: 'none' } }, done: s => !s.old, pad,
    view: f => T.look(f, 8.6, 62, 0, 1.6),
    pick() { gloves.hold(null); gloves.show('vinger', 0.2); },
    down(c, s) {
      const f = s.f, N = nails[f - 1], F = films[f - 1], y0 = N.y0 + N.L * 0.42, y1 = N.yf + N.length + R + 1.5; if (show) { show = null; } job = { f, y: y0, press: 0, lift: 0.0002, turn: 0, free: false, pass: 0, v0: s.v0 ||= F.hardVolume, print: V(Math.cos(count * 1.257) * 4.6, Math.sin(count * 1.257) * 4.6, 0) }; pad.mesh.visible = true; if (count === 0 && !pad.used) pad.clean(); lay(0, true);
      feel.hold({ id: 'weg' + f, at: () => T.world(f, 0, job?.f === f ? Math.min(job.y, N.yf) : y0, 3), need: 0.75, resist: 0.35, flow: 2.0, size: 0.3, r: 38, sounds: { press: null, give: 'nail_buff', flow: 'nail_buff', clean: null }, clean: 'Schone nagel',
        onPress: k => { if (!job) return; job.press = k; F.loosen(k); if (k > (job.wick || 0) + 0.12) { job.wick = k; stain(0.10 * k, 0.6 + 0.5 * k); } }, onGive: () => { if (job) job.free = true; feel.tick('soft'); },
        onFlow: (v, dv, dt, h) => { const J = job; if (!J) return; const span = y1 - y0, sp = span / (J.pass ? 0.75 : 1.25); if (J.back) { J.y -= span / 0.38 * dt; J.lift = 0.0045; if (J.y <= y0) { J.y = y0; J.back = false; J.pass++; J.lift = 0.0002; } } else { const was = J.y; J.y += sp * dt * (0.35 + 0.65 * sm(0, 0.15, (J.y - y0) / span)); F.pull(was - R * 0.55, J.y - R * 0.55, J.pass ? 1 : 0.88, J.pass); if ((J.stain = (J.stain || 0) + dt) > 0.08) { J.stain = 0; stain(J.pass ? 0.05 : 0.16, 1); } if (J.y >= y1) { if (J.pass >= 1) J.over = true; else J.back = true; } } const left = J.over ? 0 : Math.max(0.02, F.hardVolume / J.v0); h.v = left <= 0 ? 1 : Math.min(0.985, Math.max(h.v - dv, 1 - left) * 0.985); },
        onClean: () => { F.wipe(); s.old = 0; count++; me.did = true; pad.used++; glint(f); show = env.more() ? null : { t: 0, f, from: pad.mesh.position.clone(), q0: pad.mesh.quaternion.clone() }; job = null; next(1.9); } });
      function stain(a, wide) { const p = job.print; for (let i = 0; i < 13; i++) { const u = rand() * 2 - 1, w = rand() * 2 - 1; if (Math.abs(u) ** 3 + Math.abs(w) ** 3 > 1) continue; pad.soak(p.x + u * N.W * 0.80, p.y + w * N.L * 0.40 - (rand() ** 3) * 1.6, (0.55 + rand() * 0.9) * (0.5 + 0.7 * wide), colour, a * 0.85); } }   // the print has the shape of the nail
    },
    up() { if (job) { if (!show) { show = { t: 1.2, f: job.f, from: pad.mesh.position.clone(), q0: pad.mesh.quaternion.clone(), away: true }; } job = null; } },
    pose(dt, cursor) { const J = job; if (J) { lay(dt); const N = T.normal(J.f, 0, 0), P = pad.mesh.position.clone().addScaledVector(V().setFromMatrixColumn(nails[J.f - 1].node.matrixWorld, 1).normalize(), 0.0085).addScaledVector(N, -0.0012 + (THICK * (1 - 0.35 * J.press) - 0.7 * J.press) * 0.001); return { P, N, sq: 0.35 + 0.65 * J.press }; } if (cursor?.hit && !show) { const n = cursor.hit.nail; return { P: cursor.hit.point.clone(), N: cursor.hit.normal.clone(), sq: 0, up: n ? 0.006 : 0.01 }; } return null; },
    update(dt) { if (!show) return; const s = show, cam = ctx.look.camera; s.t += dt; const m = pad.mesh; if (s.away) { m.visible = s.t < 1.25; if (s.t > 1.3) show = null; return; }
      // turned over in front of the eye: this came off
      const a = sm(0, 0.40, s.t), b = sm(1.30, 1.65, s.t), dir = V().setFromMatrixColumn(cam.matrixWorld, 2), rx = V().setFromMatrixColumn(cam.matrixWorld, 0), uy = V().setFromMatrixColumn(cam.matrixWorld, 1), d = cam.position.distanceTo(s.from), to = cam.position.clone().addScaledVector(dir, -d * 0.80).addScaledVector(rx, d * 0.115).addScaledVector(uy, -d * 0.02), rest = V(T.centre.x + 0.118, T.ground(T.centre.x + 0.118, T.centre.z + 0.05) + 0.0012, T.centre.z + 0.05);
      if (a > 0.3 && !s.flat) { s.flat = true; pad.form(null, 0); } M.makeBasis(rx.clone().negate(), uy, dir.clone().negate()); q.setFromRotationMatrix(M); m.position.copy(s.from).lerp(to, a); m.quaternion.copy(s.q0).slerp(q, a); if (b > 0) { m.position.lerp(rest, b); M.makeBasis(V(-1, 0, 0), V(0, 0, -1), V(0, -1, 0)); m.quaternion.slerp(goalQ.setFromRotationMatrix(M), b); if (b >= 1) show = null; } },
    /** Old polish that was left on goes when that nail is worked on after all. */
    strip(s) { if (!s.old) return; s.old = 0; const F = films[s.f - 1]; F.fit(); F.wipe(); F.U.uGloss.value.set(0.035, 0.03, F.U.uGloss.value.z, 0); }, leave() { job = show = null; pad.mesh.visible = false; },
    restore() { for (const s of S) if (s.old) { const F = films[s.f - 1]; if (!F.hard.some(v => v)) chip(F, rand); F.U.uPig.value.copy(c3); F.U.uGloss.value.set(0.13, 0.05, 0.022, 0); } }, dispose() { pad.dispose(); }
  };
  return me;
}

/** Polish of three weeks ago: grown out behind, worn along the edge, chipped at the corners. */
function chip(F, rand) {
  const N = F.nail, g = F.grid, seed = rand() * 50, bites = Array.from({ length: 7 }, () => { const u = rand() * 2 - 1, corner = Math.abs(u) > 0.55; return [u * N.W * 0.98, N.yf + N.reach(u) - rand() * (corner ? 1.2 : 0.5), 0.5 + rand() * (corner ? 1.9 : 1.1), rand() * 6.28]; }), n1 = (x, y) => Math.sin(x * 2.1 + seed) * Math.sin(y * 1.7 + seed * 2) + 0.6 * Math.sin(x * 4.7 - y * 3.1 + seed) + 0.4 * Math.sin(x * 9.1 + y * 7.7 + seed * 3), out = 1.1 + rand() * 0.9;
  for (let j = 0, k = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++, k++) { if (!F.lim[k]) continue; const x = g.x0 + (i + 0.5) * g.c, y = g.yb + (j + 0.5) * g.c, u = clamp(x / N.W, -1, 1); let d = y - (N.y0 + out + 1.1 * (1 - Math.sqrt(1 - u * u * 0.9)) - 0.6) - 0.10 * n1(x, y); d = Math.min(d, N.yf + N.reach(u) - 0.16 - y + 0.12 * n1(x * 1.3, y)); for (const [bx, by, r, a] of bites) { const e = Math.atan2(y - by, x - bx) + a; d = Math.min(d, Math.hypot(x - bx, y - by) - r * (1 + 0.22 * Math.sin(e * 3) + 0.14 * Math.sin(e * 7 + 1))); } F.hard[k] = Math.min(1, F.lim[k]) * 0.075 * sm(-0.06, 0.14, d) * (1 + 0.012 * n1(x * 0.4, y * 0.25)); }
  F.mesh.visible = true; F.upload();
}
