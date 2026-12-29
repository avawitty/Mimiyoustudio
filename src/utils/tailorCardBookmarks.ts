export interface TailorCardQuickMeta {
  bookmarked: boolean;
  archived: boolean;
  tags: string[];
  note: string;
  updatedAt: number;
}

export type TailorCardQuickMetaMap = Record<string, TailorCardQuickMeta>;

export const TAILOR_CARD_META_STORAGE_KEY = 'mimi_tailor_card_quick_meta_v1';
export const TAILOR_CARD_META_UPDATED_EVENT = 'mimi:tailor-card-meta-updated';
export const TAILOR_CARD_NOTE_MAX_LENGTH = 480;

const EMPTY_META: TailorCardQuickMeta = {
  bookmarked: false,
  archived: false,
  tags: [],
  note: '',
  updatedAt: 0,
};

/**
 * Normalizes a custom or preset tag label into a concise, display-ready string.
 */
export function normalizeQuickTag(raw: string): string {
  const collapsed = raw.trim().replace(/\s+/g, ' ').slice(0, 24);
  if (!collapsed) return '';
  if (collapsed === collapsed.toLowerCase()) {
    return collapsed.charAt(0).toUpperCase() + collapsed.slice(1);
  }
  return collapsed;
}

/**
 * Normalizes a quick card annotation note: unifies line breaks, trims outer whitespace,
 * and enforces the archival length cap.
 */
export function normalizeQuickNote(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .slice(0, TAILOR_CARD_NOTE_MAX_LENGTH)
    .trim();
}

/**
 * Returns the quick metadata record for a card, or a clean empty fallback.
 */
export function getCardQuickMeta(
  map: TailorCardQuickMetaMap,
  cardKey: string
): TailorCardQuickMeta {
  const found = map[cardKey];
  if (!found) return EMPTY_META;
  return {
    bookmarked: Boolean(found.bookmarked),
    archived: Boolean(found.archived),
    tags: Array.isArray(found.tags) ? found.tags : [],
    note: typeof found.note === 'string' ? found.note : '',
    updatedAt: Number.isFinite(found.updatedAt) ? found.updatedAt : 0,
  };
}

function commitMetaEntry(
  map: TailorCardQuickMetaMap,
  cardKey: string,
  next: TailorCardQuickMeta
): TailorCardQuickMetaMap {
  const out: TailorCardQuickMetaMap = { ...map };
  if (!next.bookmarked && !next.archived && next.tags.length === 0 && !next.note) {
    delete out[cardKey];
  } else {
    out[cardKey] = next;
  }
  return out;
}

/**
 * Pure toggle for a card's bookmarked state.
 */
export function toggleQuickMetaBookmark(
  map: TailorCardQuickMetaMap,
  cardKey: string,
  now: number = Date.now()
): TailorCardQuickMetaMap {
  if (!cardKey) return map;
  const current = getCardQuickMeta(map, cardKey);
  return commitMetaEntry(map, cardKey, {
    ...current,
    bookmarked: !current.bookmarked,
    updatedAt: now,
  });
}

/**
 * Pure toggle for a card's archived state.
 */
export function toggleQuickMetaArchived(
  map: TailorCardQuickMetaMap,
  cardKey: string,
  now: number = Date.now()
): TailorCardQuickMetaMap {
  if (!cardKey) return map;
  const current = getCardQuickMeta(map, cardKey);
  return commitMetaEntry(map, cardKey, {
    ...current,
    archived: !current.archived,
    updatedAt: now,
  });
}

/**
 * Pure bulk setter for archiving or restoring multiple profile cards at once.
 */
export function setQuickMetaArchivedBatch(
  map: TailorCardQuickMetaMap,
  cardKeys: string[],
  archived: boolean,
  now: number = Date.now()
): TailorCardQuickMetaMap {
  if (!cardKeys.length) return map;
  let next = map;
  for (const rawKey of cardKeys) {
    const key = rawKey.trim();
    if (!key) continue;
    const current = getCardQuickMeta(next, key);
    if (current.archived === archived) continue;
    next = commitMetaEntry(next, key, {
      ...current,
      archived,
      updatedAt: now,
    });
  }
  return next;
}

/**
 * Pure case-insensitive add for a card tag.
 */
export function addQuickMetaTag(
  map: TailorCardQuickMetaMap,
  cardKey: string,
  rawTag: string,
  now: number = Date.now()
): TailorCardQuickMetaMap {
  if (!cardKey) return map;
  const tag = normalizeQuickTag(rawTag);
  if (!tag) return map;
  const current = getCardQuickMeta(map, cardKey);
  const exists = current.tags.some((t) => t.toLowerCase() === tag.toLowerCase());
  if (exists) return map;
  return commitMetaEntry(map, cardKey, {
    ...current,
    tags: [...current.tags, tag],
    updatedAt: now,
  });
}

/**
 * Pure case-insensitive removal for a card tag.
 */
export function removeQuickMetaTag(
  map: TailorCardQuickMetaMap,
  cardKey: string,
  rawTag: string,
  now: number = Date.now()
): TailorCardQuickMetaMap {
  if (!cardKey) return map;
  const target = rawTag.trim().toLowerCase();
  if (!target) return map;
  const current = getCardQuickMeta(map, cardKey);
  const nextTags = current.tags.filter((t) => t.toLowerCase() !== target);
  if (nextTags.length === current.tags.length) return map;
  return commitMetaEntry(map, cardKey, {
    ...current,
    tags: nextTags,
    updatedAt: now,
  });
}

/**
 * Pure toggle for adding/removing a tag on a card.
 */
export function toggleQuickMetaTag(
  map: TailorCardQuickMetaMap,
  cardKey: string,
  rawTag: string,
  now: number = Date.now()
): TailorCardQuickMetaMap {
  const tag = normalizeQuickTag(rawTag);
  if (!cardKey || !tag) return map;
  const current = getCardQuickMeta(map, cardKey);
  const exists = current.tags.some((t) => t.toLowerCase() === tag.toLowerCase());
  return exists
    ? removeQuickMetaTag(map, cardKey, tag, now)
    : addQuickMetaTag(map, cardKey, tag, now);
}

/**
 * Pure update for a card's quick annotation note (prunes empty entries cleanly).
 */
export function setQuickMetaNote(
  map: TailorCardQuickMetaMap,
  cardKey: string,
  rawNote: string,
  now: number = Date.now()
): TailorCardQuickMetaMap {
  if (!cardKey) return map;
  const note = normalizeQuickNote(rawNote);
  const current = getCardQuickMeta(map, cardKey);
  if (current.note === note) return map;
  return commitMetaEntry(map, cardKey, {
    ...current,
    note,
    updatedAt: now,
  });
}

/**
 * Loads persisted bookmark and quick-tag metadata from localStorage safely.
 */
export function loadTailorCardQuickMetaMap(): TailorCardQuickMetaMap {
  if (typeof window === 'undefined' || !window.localStorage) return {};
  try {
    const raw = window.localStorage.getItem(TAILOR_CARD_META_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: TailorCardQuickMetaMap = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (!val || typeof val !== 'object' || Array.isArray(val)) continue;
      const entry = val as Partial<TailorCardQuickMeta>;
      const tags = Array.isArray(entry.tags)
        ? entry.tags
            .filter((t): t is string => typeof t === 'string')
            .map(normalizeQuickTag)
            .filter(Boolean)
        : [];
      const bookmarked = Boolean(entry.bookmarked);
      const archived = Boolean(entry.archived);
      const note = typeof entry.note === 'string' ? normalizeQuickNote(entry.note) : '';
      if (bookmarked || archived || tags.length > 0 || note) {
        out[key] = {
          bookmarked,
          archived,
          tags,
          note,
          updatedAt: typeof entry.updatedAt === 'number' ? entry.updatedAt : 0,
        };
      }
    }
    return out;
  } catch {
    return {};
  }
}

/**
 * Persists bookmark and quick-tag metadata and notifies sibling card instances.
 */
export function saveTailorCardQuickMetaMap(next: TailorCardQuickMetaMap): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(TAILOR_CARD_META_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(TAILOR_CARD_META_UPDATED_EVENT));
  } catch {
    // Ignore storage quota or private-mode failures cleanly.
  }
}
