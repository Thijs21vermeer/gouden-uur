// Chance without a memory: the same seed and the same keys always give the same number, so loading a save changes nothing.
export function toeval(seed, ...keys) {
  let h = 2166136261 ^ (seed >>> 0);
  for (const c of keys.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export const kies = (l, r) => l[Math.min(l.length - 1, Math.floor(r * l.length))];
