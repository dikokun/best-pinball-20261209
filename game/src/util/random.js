// A seeded random source. The screenshot scenes and the attract mode pass a seed so the same frame
// is produced every time; a real game seeds from the clock so two games differ.

/** A mulberry32 generator: `next()` returns a float in [0, 1), the same sequence for the same seed. */
export function createRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    /** A float in [min, max). */
    range: (min, max) => min + next() * (max - min),
    /** An integer in [0, count). */
    int: (count) => Math.floor(next() * count),
    /** -1 or 1. */
    sign: () => (next() < 0.5 ? -1 : 1),
    /** A fresh seed taken in `[min, max)`. */
    reseed: (min, max) => {
      state = (Math.floor(min + next() * (max - min)) >>> 0) || 0x9e3779b9;
    },
  };
}
