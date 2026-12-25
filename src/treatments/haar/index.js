// Haar: the hair game (src/game) as one of the treatments of the salon. It brings its own interface and its own way of saving, so the shell mounts it (own: true) in place of opening it in the host.
import { loadHair, mountHair, LEVEL } from '../../game/mount.js';

export default {
  id: 'haar', name: 'Haar', station: 'kapstoel', own: true, load: loadHair, mount: mountHair, LEVEL,
  /** What she could have done, with her own words: [{ id, name, sub, says }]. The one she has in her mind today comes first. */
  wishes(who, visit = 0) { const T = who.text?.nl || {}, n = who.visits?.length || 0, lean = visit && n ? who.visits[(visit - 1) % n].lean : null; return Object.keys(who.wishes || {}).map(id => ({ id, name: T.wishes?.[id]?.name || id, sub: T.wishes?.[id]?.sub || '', says: T.talk?.wish?.[id] || '' })).sort((a, b) => (b.id === lean) - (a.id === lean)); },
  /** The question she comes with. */
  ask: who => who.text?.nl?.talk?.toWish || ''
};
