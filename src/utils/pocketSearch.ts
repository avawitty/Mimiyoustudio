import type { PocketItem } from '../types';

/** Search only intentionally displayed descriptive fields, never serialized private payloads. */
export function matchesPocketSearch(item: PocketItem, query: string): boolean {
  const terms = query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  const fields = [item.id, item.type, item.content.zineTitle, item.content.prompt,
    item.content.plateHeadline, item.content.scriptHeadline, item.content.scriptBody, item.content.omenText];
  const text = fields.filter(value => typeof value === 'string').join(' ').toLocaleLowerCase();
  return terms.every(term => text.includes(term));
}

export function isPocketScopeSelected(visibleIds: string[], selectedIds: ReadonlySet<string>): boolean {
  return visibleIds.length > 0 && visibleIds.every(id => selectedIds.has(id));
}
