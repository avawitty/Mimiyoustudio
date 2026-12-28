export type TailorFacetGroup = 'domain' | 'lineage' | 'trait';

export type TailorFacetMatchMode = 'any' | 'all';

export interface TailorFacetOption {
  id: string;
  label: string;
  group: TailorFacetGroup;
  count: number;
}

export interface TailorCardFacetInput {
  domains?: Array<string | null | undefined>;
  lineages?: Array<string | null | undefined>;
  traits?: Array<string | null | undefined>;
}

/**
 * Normalizes a domain, aesthetic lineage, or trait label into a stable facet ID.
 */
export function normalizeFacetId(group: TailorFacetGroup, rawLabel: string): string {
  const slug = rawLabel
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug ? `${group}:${slug}` : '';
}

function collectGroupEntries(
  values: Array<string | null | undefined> | undefined,
  group: TailorFacetGroup
): Array<{ id: string; label: string }> {
  if (!Array.isArray(values)) return [];
  const seen = new Set<string>();
  const out: Array<{ id: string; label: string }> = [];

  for (const raw of values) {
    if (typeof raw !== 'string') continue;
    const label = raw.trim();
    if (!label) continue;
    const id = normalizeFacetId(group, label);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, label });
  }
  return out;
}

/**
 * Builds ranked multi-select filter options from a grid's items.
 * Domains appear first, then lineages, then aesthetic traits; each group sorts by frequency then alphabetically.
 */
export function extractFacetOptions<T>(
  items: T[],
  getFacets: (item: T) => TailorCardFacetInput,
  maxPerGroup = 6
): TailorFacetOption[] {
  const counts = new Map<string, TailorFacetOption>();

  const tally = (
    values: Array<string | null | undefined> | undefined,
    group: TailorFacetGroup
  ) => {
    for (const entry of collectGroupEntries(values, group)) {
      const existing = counts.get(entry.id);
      if (existing) existing.count += 1;
      else counts.set(entry.id, { id: entry.id, label: entry.label, group, count: 1 });
    }
  };

  for (const item of items) {
    const facets = getFacets(item);
    tally(facets.domains, 'domain');
    tally(facets.lineages, 'lineage');
    tally(facets.traits, 'trait');
  }

  const byGroup = (group: TailorFacetGroup) =>
    Array.from(counts.values())
      .filter((opt) => opt.group === group)
      .sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        return a.label.localeCompare(b.label, undefined, { sensitivity: 'base' });
      })
      .slice(0, maxPerGroup);

  return [...byGroup('domain'), ...byGroup('lineage'), ...byGroup('trait')];
}

/**
 * Multi-select facet matching:
 * - No selected IDs -> matches all cards.
 * - `matchMode === 'all'` -> card must include every selected tag across all groups.
 * - `matchMode === 'any'` (default) -> OR within the same group, AND across active groups.
 */
export function matchesSelectedFacets(
  facets: TailorCardFacetInput,
  selectedIds: string[],
  matchMode: TailorFacetMatchMode = 'any'
): boolean {
  if (!selectedIds || selectedIds.length === 0) return true;

  const groups: Array<{ group: TailorFacetGroup; ids: string[]; values: TailorCardFacetInput['domains'] }> = [
    {
      group: 'domain',
      ids: selectedIds.filter((id) => id.startsWith('domain:')),
      values: facets.domains,
    },
    {
      group: 'lineage',
      ids: selectedIds.filter((id) => id.startsWith('lineage:')),
      values: facets.lineages,
    },
    {
      group: 'trait',
      ids: selectedIds.filter((id) => id.startsWith('trait:')),
      values: facets.traits,
    },
  ];

  for (const { group, ids, values } of groups) {
    if (ids.length === 0) continue;
    const itemIds = new Set(collectGroupEntries(values, group).map((e) => e.id));
    if (matchMode === 'all') {
      if (!ids.every((id) => itemIds.has(id))) return false;
    } else if (!ids.some((id) => itemIds.has(id))) {
      return false;
    }
  }

  return true;
}

/**
 * Pure toggle helper for multi-select facet pill IDs.
 */
export function toggleFacetSelection(selectedIds: string[], id: string): string[] {
  if (!id) return selectedIds;
  return selectedIds.includes(id)
    ? selectedIds.filter((item) => item !== id)
    : [...selectedIds, id];
}
