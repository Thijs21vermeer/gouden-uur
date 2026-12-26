// What every tool does while the player presses, drags and lets go. Each entry is { down(c) -> false: nothing here, move(c), up(c) }, as in the host (salon/host.js).
import * as THREE from 'three';
import { FINISH, BRUSH, rgb } from './producten.js';
import { laatst } from './kleur.js';
import { overHuid, kas } from './gids.js';
import { WERK, SPREKEND } from './werk.js';
import { AANRAAK } from '../../tel/telefoon.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, over = p => V(-p.x, p.y, p.z);

/** E: what the treatment shares: { ctx, m, S, H, K, face, st, vel, gids, eigen, kleur(tool, id), after(sec, f), zeg(text), meedoen(tool): does this stroke belong to the guide, vast(kind) } */
export function handen(E) {
  const { ctx, m, S, H, K, face, st, vel, gids, eigen, kleur, after, zeg, meedoen } = E, { look, ui, audio, feel } = ctx, skin = look.client.skin, touch = look.touch, A = { lijf: null, druk: 0, sinds: 0 }, bij = (p, r = 0.03) => skin.surface.nearest(p, r);
  /** what lies behind the lashes: make-up goes on the skin, not on a hair in front of it */
  const huidOp = ray => { const o = ray.origin.clone().applyMatrix4(touch.inv), d = ray.direction.clone().transformDirection(touch.inv), h = touch.tree.ray(o.x, o.y, o.z, d.x, d.y, d.z, 3); if (!h) return null; const r = touch.make(h, o.x + d.x * h.t, o.y + d.y * h.t, o.z + d.z * h.t); r.distance = h.t; return r; };
  // through an open eye the ray ends in the socket behind it (its own patch in the texture, low down): that is no place for paint
  const vrij = h => (h && h.uv && kas(h, skin.surface) ? null : h), hier = c => { const h = c.hit; if (h && h.uv && !/^lash/.test(h.part)) return vrij(h); if (A.voor === c) return A.wat; A.voor = c; return (A.wat = c.ray ? vrij(huidOp(c.ray)) : null); };
  /** how far off a stroke may be and still count for the guide: a finger cannot aim finer than this, in metres on her skin */
  const ruim = h => (AANRAAK ? 7 : 3.5) * 2 * look.camera.position.distanceTo(h.point) / (innerHeight * look.camera.projectionMatrix.elements[5]);
  const straal = (tool, set) => (tool === 'remover' && set.met === 'staaf' ? 2.2 : tool === 'sproeten' && set.soort === 'vlek' ? Math.min(2.2, set.maat * 1.6) : set.maat ?? (BRUSH[tool].r[0] + BRUSH[tool].r[1]) * 500) / 1000, beide = set => set.spiegel === 'aan';
  // tape is a ruler: what lies under it stays clean
  const banden = [], lint = () => { const b = banden.at(-1); return b ? { a: b.a, b: b.b, side: b.side } : null; };
  const kwast = (tool, set) => { const B = BRUSH[tool], W = WERK[tool], k = kleur(tool, set.kleur); return { product: B.product, colour: k.colour, cover: clamp(B.cover * (set.sterkte ?? 0.9) / 0.75, 0.03, 1), finish: { ...(FINISH[set.af] || FINISH[k.finish] || FINISH[B.finish] || FINISH.natuur) }, kind: W.met?.[set.met]?.[2] || B.kind, radius: straal(tool, set), hard: B.hard, mirror: beide(set), clip: W.lijn && set.lijn === 'aan' ? 'lips' : B.clip || lint(), stencil: B.kind !== 'wis' && !SPREKEND.has(tool) ? vel.stencil() : null, dry: tool !== 'eyeliner' && tool !== 'gloss' }; };

  // ---- a brush on the skin
  /** how it feels: a soft brush is pleasant, a tool close to an open eye makes the lids narrow a little; the skin gives way a hair's breadth */
  const raakt = (c, h) => { skin.dents?.[0]?.set({ point: h, radius: clamp(A.lijf.radius, 0.004, 0.014), depth: WERK[c.tool].ver ? 0 : 0.0005 * Math.min(1, c.pressure + 0.3) }); if (E.t < (A.weer || 0)) return; A.weer = E.t + 2.6 + Math.random() * 3; if (WERK[c.tool].stof && !/lid|eye/.test(h.zone || '')) { face.both('mouthSmile', 0.24, 0.5); after(1.4, () => face.both('mouthSmile', 0, 0.8)); } else if (/lid|eye/.test(h.zone || '') && st.dicht === 'open') { face.both('eyeSquint', 0.22, 0.10); after(0.35, () => face.both('eyeSquint', 0, 0.3)); } }, rust = () => skin.dents?.[0]?.off();
  /** clear gloss has no colour of its own: it takes what lies on the lips there, and only makes it shine */
  const glas = (b, h) => { const a = m.at(h); b.colour = a?.cover > 0.12 && a.colour || E.kleurHuid(h) || b.colour; b.cover *= 0.8; return b; }; E.glas = glas;
  const verf = {
    down(c) { const h = hier(c); if (!h) return false; const b = A.lijf = kwast(c.tool, c.set); if (c.tool === 'gloss' && c.set.kleur === 'helder') glas(b, h); this.last = null; m.begin(b); if (WERK[c.tool].kleur) laatst.add(b.colour, c.set.af || null); this.stof = 0; verf.move(c); return true; },
    move(c) {
      const h = hier(c), W = WERK[c.tool], b = A.lijf; if (!b) return; if (!h) { if (W.klank) audio.loop(W.klank, false); this.gat = true; return; } if (this.gat && this.last && this.last.distanceTo(h.rest) > 0.003) { m.end(); m.begin(b); } this.gat = false; this.last = h.rest.clone(); A.druk = Math.max(c.pressure, b.kind === 'punt' ? 0.18 : 0.45); m.move(h, A.druk, c.dt || 0.016); if (gids.P.length && meedoen(c.tool)) { gids.gedaan(h.rest, b.radius, ruim(h)); if (b.mirror) gids.gedaan(over(h.rest), b.radius, ruim(h)); }
      const v = c.moved / Math.max(c.dt, 0.004); if (W.klank) audio.loop(W.klank, W.ver || v > 0.006, { intensity: W.ver ? clamp(0.35 + 0.5 * A.druk) : clamp(v * 5, 0.12), position: h.point });
      if (W.stof && c.moved > 0 && (this.stof += c.moved) > 0.03) { this.stof = 0; E.stof?.(h, b.colour); } raakt(c, h); if (b.kind === 'wis') H.wis(c, b.radius);
    },
    up(c) { const b = A.lijf; if (!b) return; m.end(); A.lijf = null; const W = WERK[c.tool]; if (W?.klank) audio.loop(W.klank, false); if (b.stencil) st.soorten.add('sj:' + vel.soort); if (b.product) st.soorten.add(b.product); rust(); }
  };
  /** the pipette: a touch takes the colour that lies there, or else that of the skin itself */
  const pipet = c => { const h = hier(c); if (!h) return; const a = m.at(h), k = a?.cover > 0.12 && a.colour || E.kleurHuid(h); if (k) { ctx.set(c.tool, 'kleur', k); audio.play('huid_drop', { intensity: 0.4 }); ui.nudge('Kleur gepakt.'); } };
  /** freckles and beauty spots: each touch puts a few down, a drag sprinkles on */
  const stippen = () => ({
    down(c) { this.last = null; return this.zet(c); }, move(c) { const h = hier(c); if (c.set.soort !== 'vlek' && h && this.last && h.rest.distanceTo(this.last) > 0.0048) this.zet(c); }, up() {},
    zet(c) { const h = hier(c); if (!h) return !!this.last; this.last = h.rest.clone(); const los = c.set.soort !== 'vlek', tool = 'sproeten', n = los ? 2 + Math.round(ctx.rand() * 1.4) : 1; for (let i = 0; i < n; i++) { const a = ctx.rand() * 6.283, d = los ? 0.0050 * Math.sqrt(ctx.rand()) : 0, q = d ? bij(h.rest.clone().add(V(Math.cos(a) * d, Math.sin(a) * d, 0)), 0.01) : h; if (!q) continue; const b = kwast(tool, c.set); if (!los) { b.cover = 0.92; b.hard = 0.5; } if (los) { b.radius *= 0.55 + 0.75 * ctx.rand(); b.cover *= 0.45 + 0.6 * ctx.rand(); } m.begin(b); m.move(q, 0.8, 0.016); m.end(); } laatst.add(kleur(tool, c.set.kleur).colour, null); audio.play('huid_tik', { intensity: 0.35, position: h.point }); feel.tick('tick'); st.soorten.add(BRUSH[tool].product); return true; }
  });
  /** three stripes on the jaw: the shade that disappears is the right one */
  const proef = { down: c => verf.down(c), move: c => verf.move(c), up(c) { verf.up(c); const a = rgb(kleur('test', c.set.kleur).colour), b = rgb(eigen.colour), d = a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0); ui.nudge(d < 0.09 ? 'Deze verdwijnt in de huid: dat is hem.' : a[0] + a[1] + a[2] < b[0] + b[1] + b[2] ? 'Deze is te donker.' : 'Deze is te licht.'); if (d < 0.09) ctx.set('foundation', 'kleur', c.set.kleur); } };

  // ---- what is glued on: a touch puts one down, a drag moves it, a second quick touch takes it off
  const plakt = tool => ({
    down(c) {
      const h = hier(c); if (!h) return false; const id = m.grab(h); this.id = null; if (id) { if (this.was === id && E.t - this.t < 0.45) { m.take(id); st.steentje = Math.max(0, st.steentje - 1); audio.play('huid_peel_tick', { intensity: 0.6, position: h.point }); this.was = null; return true; } this.was = this.id = id; this.t = E.t; return true; }
      const k = kleur(tool, c.set.kleur), parel = c.set.kleur === 'parel', leg = (q, s = 1) => { st.steentje++; return m.place({ product: tool === 'folie' ? 'folie' : parel ? 'pareltje' : 'steentje', shape: tool === 'folie' ? 'snipper' : c.set.vorm, colour: k.colour, hit: q, turn: tool === 'folie' ? ctx.rand() * 6.28 : s * (c.set.draai || 0) * Math.PI / 180, size: c.set.maat / 1000 }); };
      this.id = leg(h); if (beide(c.set)) { const q = bij(over(h.rest), 0.02); if (q) leg(q, -1); } this.was = this.id; this.t = E.t; audio.play('lash_set', { intensity: 0.6, position: h.point }); feel.tick('click'); st.soorten.add(tool); if (gids.P.length && meedoen(tool)) { gids.gedaan(h.rest, 0.005, ruim(h)); if (beide(c.set)) gids.gedaan(over(h.rest), 0.005, ruim(h)); } return true;
    }, move(c) { const h = hier(c); if (h && this.id && c.moved > 0) m.shift(this.id, h); }, up() { this.id = null; }
  });
  // ---- tape: from where the finger comes down to where it goes up
  const lintje = new THREE.MeshPhysicalMaterial({ color: '#efe6d4', roughness: 0.5, transparent: true, opacity: 0.82, side: THREE.DoubleSide });
  const tape = (a, b, side) => { const g = new THREE.PlaneGeometry(1, 1, 24, 6), P = g.attributes.position, d = b.clone().sub(a), n = bij(a.clone().lerp(b, 0.5))?.restNormal || V(0, 0, 1), w = V().crossVectors(n, d.clone().normalize()).multiplyScalar(0.012 * side), p = V(); for (let i = 0; i < P.count; i++) { p.copy(a).addScaledVector(d, P.getX(i) * 1.06 + 0.5).addScaledVector(w, P.getY(i) + 0.5); const q = bij(p); if (q) p.copy(q.rest).addScaledVector(q.restNormal, 0.0004); P.setXYZ(i, p.x, p.y, p.z); } g.computeVertexNormals(); const o = new THREE.Mesh(g, lintje); o.name = 'plakband'; o.renderOrder = 6; ctx.onHead.add(o); const T = { a, b, side, o }; banden.push(T); return T; };
  const los = b => { b.o.removeFromParent(); b.o.geometry.dispose(); banden.splice(banden.indexOf(b), 1); };
  const plakband = {
    down(c) { const h = hier(c); if (!h) return false; this.nu = this.a = null; const q = banden.find(b => { const d = b.b.clone().sub(b.a), u = clamp(h.rest.clone().sub(b.a).dot(d) / d.lengthSq()); return b.a.clone().addScaledVector(d, u).distanceTo(h.rest) < 0.013; }); if (q) { for (const b of banden.filter(b => b === q || b.paar === q || q.paar === b)) los(b); audio.play('huid_strip_off', { intensity: 0.5, position: h.point }); face.both('eyeSquint', 0.4, 0.06); after(0.3, () => face.both('eyeSquint', 0, 0.3)); return true; } this.a = h.rest.clone(); return true; },
    move(c) { const h = hier(c); if (!h || !this.a || h.rest.distanceTo(this.a) < 0.006 || (this.nu && h.rest.distanceTo(this.nu.b) < 0.0008)) return; if (this.nu) los(this.nu); this.nu = tape(this.a, h.rest.clone(), (this.a.y < h.rest.y) === (h.rest.x > 0) ? 1 : -1); },
    up(c) { if (this.nu) { if (beide(c.set)) { tape(over(this.nu.a), over(this.nu.b), -this.nu.side).paar = this.nu; banden.push(banden.splice(banden.indexOf(this.nu), 1)[0]); } audio.play('brow_strip_press', { intensity: 0.5 }); feel.tick('click'); } this.nu = this.a = null; }
  };
  // ---- the stencil: down with a touch, dragged in the middle, turned and sized at its edge. With another tool in the hand the colour only goes through the holes
  const sjabloon = {
    down(c) {
      const h = hier(c); if (!h) return false; const p = vel.on ? vel.plek(h.rest) : [9, 9], ver = Math.max(Math.abs(p[0]), Math.abs(p[1])); this.rand = null; this.off = V();
      if (ver > 1.25) { vel.kleur(c.set.soort); vel.size = c.set.maat / 1000; vel.turn = c.set.draai * Math.PI / 180; vel.leg(h); audio.play('brow_strip_press', { intensity: 0.45, position: h.point }); feel.tick('soft'); E.lade(); ui.nudge('Pak een kwast of spons en dep eroverheen.'); }
      else if (ver > 0.72) { const d = h.rest.clone().sub(vel.at); this.rand = { a: Math.atan2(d.y, d.x), l: d.length(), size: vel.size, turn: vel.turn }; } else this.off.copy(vel.at).sub(h.rest); return true;
    },
    move(c) {
      const h = hier(c); if (!h || !(c.moved > 0)) return; if (!this.rand) { const q = bij(h.rest.clone().add(this.off)); if (q) vel.leg(q); return; }
      const d = h.rest.clone().sub(vel.at), R = this.rand; vel.size = clamp(R.size * d.length() / Math.max(0.004, R.l), 0.018, 0.095); vel.turn = R.turn - (Math.atan2(d.y, d.x) - R.a); vel.vorm(); E.stil = true; ctx.set('sjabloon', 'maat', Math.round(vel.size * 1000)); ctx.set('sjabloon', 'draai', Math.round((((vel.turn * 180 / Math.PI) % 360) + 540) % 360 - 180)); E.stil = false;
    }, up() {}
  };

  // ---- lashes and brows
  const dicht = k => E.tools.los('wimperkruller')?.traverse(o => { const i = o.morphTargetDictionary?.dicht; if (i != null) o.morphTargetInfluences[i] = k; });
  const krul = { down(c) { const q = H.plek(c); if (!q || q.d > 0.016) { ui.nudge('Zet de tang op de bovenste wimpers.'); return false; } if (st.dicht === 'dicht') { ui.nudge('Doe eerst de ogen open.'); return false; } this.s = q.s; this.k = 0; this.ok = false; return true; }, move(c) { this.k = Math.min(1, this.k + c.dt / 0.7); dicht(Math.min(1, this.k * 1.6)); H.klem(this.s, smooth(0.15, 1, this.k), c.set.kracht); if (this.k >= 1 && !this.ok) { this.ok = true; audio.play('lash_dip', { intensity: 0.5, position: c.hit?.point }); feel.tick('click'); st.soorten.add('krul'); } }, up() { dicht(0); } };
  const mascara = { down(c) { const n = H.mascara({ ...c, dt: 0.016, dx: 0, dy: 0 }, c.set.inkt); if (!n && !hier(c)) return false; st.soorten.add('mascara'); return true; }, move(c) { H.mascara(c, c.set.inkt); }, up() { H.stil(); } };
  const lijntje = s => { m.begin({ product: 'eyeliner', colour: '#0d0b0c', cover: 0.85, finish: { ...FINISH.mat }, kind: 'punt', radius: 0.0005, hard: 0.8, mirror: false, dry: true }); for (const h of overHuid(look, K.reeks(14, u => K.oog(s ? 'R' : 'L', 0.03 + 0.97 * u, 0.04)))) m.move(h, 0.7, 0.016); m.end(); };
  const wimper = {
    down(c) { const q = H.plek(c); if (!q || q.d > 0.020) { ui.nudge('Leg ze op de bovenste wimperrand.'); return false; } const w = H.vals[q.s]; if (!w || w.stijl !== c.set.stijl || w.ink !== c.set.inkt) { H.nieuw(q.s, c.set.stijl, c.set.inkt); audio.play('lash_pad_lay', { intensity: 0.5, position: H.point(H.row[q.s][q.k]) }); lijntje(q.s); } this.s = q.s; this.druk(q); return true; },
    druk(q) { const n = H.row[q.s].length, R = Math.round(n * 0.13), w = H.vals[q.s], was = w.on.size; let nieuw = 0; for (let k = q.k - R; k <= q.k + R; k++) if (k >= 0 && k < n && H.plak(q.s, k)) nieuw++; if (nieuw) { audio.play('lash_set', { intensity: 0.4, position: H.point(H.row[q.s][q.k]) }); feel.tick('tick'); } if (w.on.size >= n && was < n) { st.soorten.add('nepwimper'); audio.play('ui_done', { intensity: 0.4 }); zeg('Wauw, wat een blik.'); } },
    move(c) { const q = H.plek(c); if (q && q.s === this.s && q.d < 0.014) this.druk(q); }, up() {}
  };
  const borstel = {
    down(c) { const h = hier(c); if (!h) return false; this.was = h.rest.clone(); return true; }, up() { H.stil(); if (E.gel) { E.gel = false; st.soorten.add('browgel'); } },
    move(c) { const h = hier(c), gel = c.tool === 'browgel'; if (!h) return; H.borstel({ ...c, hit: h }, this.was, gel ? 0.9 : 0.75); this.was = h.rest.clone(); if (!gel || !(c.moved > 0)) return; E.gel = true; H.gel(h.rest, c.moved * 26, c.set.inkt); }
  };

  // ---- lips and the last bits
  const wisLippen = k => { m.begin({ kind: 'wis', cover: k, radius: 0.012, hard: 0.1, mirror: false, clip: 'lips' }); for (const h of overHuid(look, K.reeks(8, u => K.lip(false, u, 0.4)))) m.move(h, 0.5, 0.016); m.end(); };
  const tissue = { down(c) { const h = hier(c); if (!h || h.rest.distanceTo(K.lip(false, 0.5, 0.5)) > 0.034) { ui.nudge('Druk de tissue op de lippen.'); return false; } E.opElkaar(); return true; }, move() {}, up(c) { wisLippen(0.2); audio.play('huid_wipe', { intensity: 0.35, position: c.hit?.point }); ui.nudge('Het teveel is eraf, zo blijft het langer zitten.'); } };
  const fixeer = { down(c) { this.t = 0; A.sinds = 0; return !!hier(c); }, up() {}, move(c) { this.t += c.dt; A.sinds -= c.dt; if (A.sinds <= 0) { audio.play('spray', { intensity: 0.5, position: c.hit?.point }); A.sinds = 0.34; E.nevel?.(hier(c)); face.both('eyeSquint', 0.5, 0.05); face.both('eyeBlink', 0.8, 0.05); after(0.5, () => { face.both('eyeSquint', 0, 0.3); face.both('eyeBlink', 0, 0.12); }); } if (this.t > 0.5 && !this.klaar) { this.klaar = true; after(1, () => { this.klaar = false; }); E.vast(c.set.soort); ui.nudge(c.set.soort === 'mat' ? 'Alles zit vast, mooi mat.' : 'Alles zit vast, met een zachte glans.'); } } };

  return { A, hier, huidOp, kwast, straal, pipet, rust, banden, weg() { for (const b of [...banden]) los(b); }, stop() { lintje.dispose(); }, HAND: Object.assign(Object.fromEntries(Object.keys(WERK).map(k => [k, verf])), { test: proef, sproeten: stippen(), steentje: plakt('steentje'), folie: plakt('folie'), plakband, sjabloon, krul, mascara, wimper, borstel, browgel: borstel, tissue, fixeer }) };
}
