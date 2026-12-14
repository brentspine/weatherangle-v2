// Stabiler Zufall: gleicher Seed ergibt immer dieselbe Wahl. So springt der Text nicht bei jedem
// Neuberechnen (Minutentakt, Sprachwechsel) zwischen Varianten hin und her.

/** FNV-1a Hash, auf [0, 1) abgebildet */
export function seededRandom(seed: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) / 0x1_0000_0000;
}

export function seededPick<T>(items: readonly T[], seed: string): T | undefined {
  if (items.length === 0) {
    return undefined;
  }
  return items[Math.floor(seededRandom(seed) * items.length)];
}

/** Gewichtete Wahl, Gewicht <= 0 wird nie gewählt */
export function seededWeightedPick<T>(
  items: readonly T[],
  weightOf: (item: T) => number,
  seed: string,
): T | undefined {
  const total = items.reduce((sum, item) => sum + Math.max(0, weightOf(item)), 0);
  if (total <= 0) {
    return undefined;
  }
  let target = seededRandom(seed) * total;
  for (const item of items) {
    target -= Math.max(0, weightOf(item));
    if (target < 0) {
      return item;
    }
  }
  return items[items.length - 1];
}
