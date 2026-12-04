import type { PocketItem } from '../types';
import { compileMimiQuery } from '../services/mimiQueryEngine';

/** Search only intentionally displayed descriptive fields, never serialized private payloads. */
export function matchesPocketSearch(item: PocketItem, query: string): boolean {
  const raw = query.trim();
  if (!raw) return true;

  const { compiled } = compileMimiQuery(raw, {
    permissions: {
      ownerId: item.userId || 'ghost_user',
      allowedSources: ['pocket'],
      includePrivate: true,
      allowMutation: false,
    },
  });

  const effectiveQuery = compiled.query || raw;
  const terms = effectiveQuery.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  const tags = Array.isArray(item.content?.tags) ? item.content.tags : [];
  const fields = [
    item.id,
    item.type,
    item.content.zineTitle,
    item.content.fileName,
    item.content.mimeType,
    item.content.textExcerpt,
    item.content.prompt,
    item.content.plateHeadline,
    item.content.scriptHeadline,
    item.content.scriptBody,
    item.content.omenText,
    ...tags,
  ];
  const text = fields.filter((value) => typeof value === 'string').join(' ').toLocaleLowerCase();

  if (compiled.reference_ids.length > 0 && compiled.reference_ids.includes(item.id.toLowerCase())) {
    return true;
  }
  if (compiled.filters.material && !text.includes(compiled.filters.material.toLowerCase())) {
    return false;
  }
  return terms.every((term) => text.includes(term));
}

export function isPocketScopeSelected(visibleIds: string[], selectedIds: ReadonlySet<string>): boolean {
  return visibleIds.length > 0 && visibleIds.every(id => selectedIds.has(id));
}
