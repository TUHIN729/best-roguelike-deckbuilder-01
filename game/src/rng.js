// rng.js — deterministic seeded randomness (mulberry32).
// Every run carries its seed in the state object, so a run is fully
// reproducible: same seed + same choices = same map, draws and rewards.
// The headless simulator in tests/ relies on this to balance the game.

export function makeRng(seed) {
  return { s: (seed >>> 0) || 1 };
}

/** Next float in [0, 1). Advances the state stored on the rng object. */
export function rand(rng) {
  rng.s = (rng.s + 0x6d2b79f5) >>> 0;
  let t = rng.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Integer in [lo, hi], inclusive. */
export function randInt(rng, lo, hi) {
  return lo + Math.floor(rand(rng) * (hi - lo + 1));
}

export function pick(rng, arr) {
  return arr[Math.floor(rand(rng) * arr.length)];
}

/** Weighted pick: entries are [value, weight] pairs. */
export function weighted(rng, pairs) {
  let total = 0;
  for (const [, w] of pairs) total += w;
  let roll = rand(rng) * total;
  for (const [value, w] of pairs) {
    roll -= w;
    if (roll <= 0) return value;
  }
  return pairs[pairs.length - 1][0];
}

export function shuffle(rng, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand(rng) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** A short human-friendly seed code, e.g. "EMBER-4821", from a number. */
export function seedCode(seed) {
  const words = ['EMBER', 'TIDE', 'ASH', 'LANTERN', 'GULL', 'BRINE', 'CINDER', 'FOG'];
  return words[seed % words.length] + '-' + String(1000 + (seed % 9000));
}
