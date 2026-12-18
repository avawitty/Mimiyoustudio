const EPHEMERAL_CACHE_EXACT_KEYS = new Set<string>([
  'mimi_neural_embeddings_v1',
  'mimi_neural_cache_v1',
  'mimi_embedding_cache',
]);

const EPHEMERAL_CACHE_PREFIXES = [
  'mimi_scry_cache_',
  'mimi_proscenium_cache_',
  'mimi_og_preview_cache_',
  'mimi_temp_preview_',
];

export function isEphemeralCacheKey(key: string): boolean {
  if (!key) return false;
  if (EPHEMERAL_CACHE_EXACT_KEYS.has(key)) return true;
  if (key.includes(':history:')) return true;
  return EPHEMERAL_CACHE_PREFIXES.some((prefix) => key.startsWith(prefix));
}

function measureUtf8Bytes(str: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str).byteLength;
  }
  return str.length * 2;
}

/**
 * Safely evicts ONLY strictly regenerable ephemeral caches (neural embeddings,
 * legacy `:history:` snapshots left in `localStorage`, temp preview caches).
 * NEVER touches user Zines, Pocket items, Wardrobe, Tailor, Idiolect, or Credentials.
 */
export function evictEphemeralLocalStorageCaches(
  storage?: Storage | null
): { evictedKeys: string[]; freedBytes: number } {
  const store =
    storage !== undefined
      ? storage
      : typeof localStorage !== 'undefined'
      ? localStorage
      : null;
  if (!store) return { evictedKeys: [], freedBytes: 0 };

  const keysToRemove: Array<{ key: string; bytes: number }> = [];
  try {
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i);
      if (!key || !isEphemeralCacheKey(key)) continue;
      const val = store.getItem(key) || '';
      keysToRemove.push({
        key,
        bytes: measureUtf8Bytes(key) + measureUtf8Bytes(val),
      });
    }
  } catch {
    return { evictedKeys: [], freedBytes: 0 };
  }

  let freedBytes = 0;
  const evictedKeys: string[] = [];
  for (const item of keysToRemove) {
    try {
      store.removeItem(item.key);
      evictedKeys.push(item.key);
      freedBytes += item.bytes;
    } catch {
      // ignore individual removal errors
    }
  }

  return { evictedKeys, freedBytes };
}
