export type TailorGridSortMode =
  | 'default'
  | 'resonance_desc'
  | 'resonance_asc'
  | 'alpha_asc'
  | 'alpha_desc'
  | 'touchpoints_desc'
  | 'touchpoints_asc'
  | 'date_desc'
  | 'date_asc'
  | 'custom';

/**
 * Returns the canonical human-readable label for a grid sort mode,
 * shared across export summaries (CSV, PDF, Markdown, JSON) and UI labels.
 */
export function getTailorSortModeLabel(mode: TailorGridSortMode | undefined): string {
  switch (mode) {
    case 'resonance_desc':
      return 'Resonance Match (High → Low)';
    case 'resonance_asc':
      return 'Resonance Match (Low → High)';
    case 'date_desc':
      return 'Recent Updates (Newest)';
    case 'date_asc':
      return 'Recent Updates (Oldest)';
    case 'touchpoints_desc':
      return 'Most Touchpoints';
    case 'touchpoints_asc':
      return 'Fewest Touchpoints';
    case 'alpha_asc':
      return 'Name (A → Z)';
    case 'alpha_desc':
      return 'Name (Z → A)';
    case 'custom':
      return 'Custom Order';
    case 'default':
    default:
      return 'Default Order';
  }
}

/**
 * Returns a compact label for inline menu badges.
 */
export function getTailorSortModeShortLabel(mode: TailorGridSortMode | undefined): string {
  switch (mode) {
    case 'resonance_desc':
      return 'Resonance ↓';
    case 'resonance_asc':
      return 'Resonance ↑';
    case 'date_desc':
      return 'Newest';
    case 'date_asc':
      return 'Oldest';
    case 'touchpoints_desc':
      return 'Touchpoints ↓';
    case 'touchpoints_asc':
      return 'Touchpoints ↑';
    case 'alpha_asc':
      return 'A–Z';
    case 'alpha_desc':
      return 'Z–A';
    case 'custom':
      return 'Custom';
    case 'default':
    default:
      return 'Default';
  }
}

/**
 * Applies a persisted ID order to an array of cards while preserving any new items
 * not yet recorded in `orderedIds` in their original relative order.
 */
export function applyCardOrder<T>(
  items: T[],
  getId: (item: T) => string,
  orderedIds: string[]
): T[] {
  if (!orderedIds.length || items.length <= 1) return items;
  const byId = new Map(items.map((item) => [getId(item), item]));
  const result: T[] = [];
  const seen = new Set<string>();

  for (const id of orderedIds) {
    const found = byId.get(id);
    if (found && !seen.has(id)) {
      result.push(found);
      seen.add(id);
    }
  }

  for (const item of items) {
    const id = getId(item);
    if (!seen.has(id)) {
      result.push(item);
      seen.add(id);
    }
  }

  return result;
}

/**
 * Moves `activeId` to the position currently occupied by `targetId`.
 * Returns the original array reference when no move occurs.
 */
export function moveCardById(
  orderedIds: string[],
  activeId: string,
  targetId: string
): string[] {
  if (!activeId || !targetId || activeId === targetId) return orderedIds;
  const fromIndex = orderedIds.indexOf(activeId);
  const toIndex = orderedIds.indexOf(targetId);
  if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) return orderedIds;

  const next = [...orderedIds];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

/**
 * Shifts `activeId` by one step earlier (-1) or later (+1) in the grid.
 * Returns the original array reference when already at the boundary.
 */
export function nudgeCardByOffset(
  orderedIds: string[],
  activeId: string,
  delta: -1 | 1
): string[] {
  const fromIndex = orderedIds.indexOf(activeId);
  if (fromIndex === -1) return orderedIds;
  const toIndex = fromIndex + delta;
  if (toIndex < 0 || toIndex >= orderedIds.length) return orderedIds;

  const next = [...orderedIds];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

/**
 * Returns card IDs sorted alphabetically by label in the requested direction.
 */
export function sortCardIdsByLabel<T>(
  items: T[],
  getId: (item: T) => string,
  getLabel: (item: T) => string,
  direction: 'asc' | 'desc'
): string[] {
  const factor = direction === 'asc' ? 1 : -1;
  return [...items]
    .sort((a, b) =>
      getLabel(a).localeCompare(getLabel(b), undefined, {
        sensitivity: 'base',
        numeric: true,
      }) * factor
    )
    .map(getId);
}

/**
 * Parses a numeric epoch timestamp or ISO date string into epoch milliseconds.
 * Returns 0 when missing or invalid so undated items sink gracefully on newest-first sorts.
 */
export function parseSortTimestamp(value: number | string | null | undefined): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

/**
 * Returns card IDs sorted by linked touchpoint count with deterministic label tie-breaking.
 */
export function sortCardIdsByTouchpoints<T>(
  items: T[],
  getId: (item: T) => string,
  getTouchpointCount: (item: T) => number,
  direction: 'asc' | 'desc',
  getLabel?: (item: T) => string
): string[] {
  const factor = direction === 'asc' ? 1 : -1;
  return [...items]
    .sort((a, b) => {
      const diff = (getTouchpointCount(a) - getTouchpointCount(b)) * factor;
      if (diff !== 0) return diff;
      if (getLabel) {
        return getLabel(a).localeCompare(getLabel(b), undefined, {
          sensitivity: 'base',
          numeric: true,
        });
      }
      return 0;
    })
    .map(getId);
}

/**
 * Returns card IDs sorted by calibration/update timestamp with deterministic label tie-breaking.
 */
export function sortCardIdsByDate<T>(
  items: T[],
  getId: (item: T) => string,
  getDate: (item: T) => number | string | null | undefined,
  direction: 'asc' | 'desc',
  getLabel?: (item: T) => string
): string[] {
  const factor = direction === 'asc' ? 1 : -1;
  return [...items]
    .sort((a, b) => {
      const diff = (parseSortTimestamp(getDate(a)) - parseSortTimestamp(getDate(b))) * factor;
      if (diff !== 0) return diff;
      if (getLabel) {
        return getLabel(a).localeCompare(getLabel(b), undefined, {
          sensitivity: 'base',
          numeric: true,
        });
      }
      return 0;
    })
    .map(getId);
}

/**
 * Returns card IDs sorted by resonance match score with deterministic label tie-breaking.
 * Non-finite scores safely normalize to 0 so unrated cards sink on highest-first sorts.
 */
export function sortCardIdsByScore<T>(
  items: T[],
  getId: (item: T) => string,
  getScore: (item: T) => number | null | undefined,
  direction: 'asc' | 'desc',
  getLabel?: (item: T) => string
): string[] {
  const factor = direction === 'asc' ? 1 : -1;
  const safeScore = (item: T) => {
    const val = getScore(item);
    return typeof val === 'number' && Number.isFinite(val) ? val : 0;
  };
  return [...items]
    .sort((a, b) => {
      const diff = (safeScore(a) - safeScore(b)) * factor;
      if (diff !== 0) return diff;
      if (getLabel) {
        return getLabel(a).localeCompare(getLabel(b), undefined, {
          sensitivity: 'base',
          numeric: true,
        });
      }
      return 0;
    })
    .map(getId);
}

/**
 * Checks whether the current ID order differs from the default order.
 */
export function hasCustomCardOrder(currentIds: string[], defaultIds: string[]): boolean {
  if (currentIds.length !== defaultIds.length) return true;
  for (let i = 0; i < currentIds.length; i++) {
    if (currentIds[i] !== defaultIds[i]) return true;
  }
  return false;
}

export function loadTailorGridOrder(storageKey: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string' && id.length > 0)
      : [];
  } catch {
    return [];
  }
}

export function saveTailorGridOrder(storageKey: string, ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    if (ids.length === 0) {
      window.localStorage.removeItem(storageKey);
    } else {
      window.localStorage.setItem(storageKey, JSON.stringify(ids));
    }
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}
