import { put, touch, type Item } from "./lru";

/** Device side of the cache; `store.ts` implements it with expo-file-system, tests use a fake. */
export type Store = {
  /** Index of cached loops whose files still exist. */
  read(): Promise<Item[]>;
  save(items: Item[]): Promise<void>;
  uri(id: string): string;
  /** Downloads the loop for `id` from the server; resolves to its size in bytes. */
  download(id: string): Promise<number>;
  remove(id: string): Promise<void>;
};

/**
 * The local file URI of an exercise's loop, or undefined (caller falls back to the image pair).
 * A cached loop works offline. Otherwise it downloads, on Wi-Fi only, then evicts least recently used loops over the limit.
 */
export async function loopFor(
  id: string,
  { store, wifi, limitMb, now = Date.now }: { store: Store; wifi: () => Promise<boolean>; limitMb: number; now?: () => number },
): Promise<string | undefined> {
  const items = await store.read();
  if (items.some((i) => i.id === id)) {
    await store.save(touch(items, id, now()));
    return store.uri(id);
  }
  if (!(await wifi())) return undefined;
  try {
    const bytes = await store.download(id);
    const { items: next, evict } = put(items, { id, bytes, at: now() }, limitMb * 1024 * 1024);
    for (const e of evict) await store.remove(e);
    await store.save(next);
    return evict.includes(id) ? undefined : store.uri(id);
  } catch {
    await store.remove(id).catch(() => {});
    return undefined;
  }
}
