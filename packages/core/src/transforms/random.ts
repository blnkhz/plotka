/** Small seeded PRNG (mulberry32): same seed, same numbers, so the preview matches the plot. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A random number in [0, 1) for one copy, from the seed and the copy's own coordinates (grid
 * cell, symmetry op…), with `salt` keeping separate uses apart. A copy keeps its number when
 * other settings change how many copies there are.
 */
export function copyRandom(seed: number, salt: number, ...at: number[]): number {
  let h = Math.imul((seed | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(salt + 1, 0xc2b2ae35);
  for (const n of at) h = Math.imul(h ^ (n | 0), 0x27d4eb2f) ^ (h >>> 15);
  return seededRandom(h)();
}
