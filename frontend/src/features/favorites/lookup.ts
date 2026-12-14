import { favoriteIds } from "@/lib/catalog";

// One instance per server render. Share overlapping IDs without waiting for a slow shelf.
export function createFavoriteLookup() {
  const results = new Map<number, Promise<boolean>>();
  let pending = new Map<number, (result: Promise<boolean>) => void>();

  function flush() {
    const batch = pending;
    pending = new Map();
    const saved = favoriteIds([...batch.keys()]);
    for (const [id, resolve] of batch) resolve(saved.then(ids => ids.has(id)));
  }

  return async (ids: number[]) => {
    const matches = await Promise.all(ids.map(id => {
      const existing = results.get(id);
      if (existing) return existing;
      if (!pending.size) setTimeout(flush, 16);
      const result = new Promise<boolean>(resolve => pending.set(id, resolve));
      results.set(id, result);
      return result;
    }));
    return new Set(ids.filter((_, index) => matches[index]));
  };
}
