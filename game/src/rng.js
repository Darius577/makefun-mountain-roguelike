// Seeded randomness for When the Mountain Calls.
// One small job: turn a seed string into a deterministic stream of numbers,
// so the same seed always builds the same mountain, quest and encounters.
// No Math.random anywhere in the game: every roll comes from here.

/** FNV-1a hash of a string, as an unsigned 32-bit integer. */
export function hashSeed(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: a tiny deterministic PRNG. Returns a function giving [0, 1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random stream bound to one seed string. */
export function makeRng(seedText) {
  return mulberry32(hashSeed(seedText));
}

/** A random integer in [min, max] (inclusive) from the stream. */
export function int(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** One random element of an array. */
export function pick(rng, array) {
  return array[Math.floor(rng() * array.length)];
}

/** True with probability p (0..1). */
export function chance(rng, p) {
  return rng() < p;
}
