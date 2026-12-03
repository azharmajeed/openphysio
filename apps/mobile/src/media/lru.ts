export type Item = { id: string; bytes: number; at: number };

/** Mark an item as just used. */
export const touch = (items: Item[], id: string, at: number): Item[] => items.map((i) => (i.id === id ? { ...i, at } : i));

/**
 * Add (or replace) an item, then evict least recently used items until the total fits `limitBytes`.
 * An item bigger than the whole limit is evicted itself (it is never cached).
 */
export function put(items: Item[], item: Item, limitBytes: number): { items: Item[]; evict: string[] } {
  const kept = [...items.filter((i) => i.id !== item.id), item].sort((a, b) => a.at - b.at);
  const evict: string[] = [];
  let total = kept.reduce((n, i) => n + i.bytes, 0);
  while (total > limitBytes && kept.length) {
    const old = kept.shift()!;
    total -= old.bytes;
    evict.push(old.id);
  }
  return { items: kept, evict };
}
