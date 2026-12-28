/**
 * Collects unique, trimmed, non-empty journal touchpoints for a tailor profile card,
 * preserving first-seen order while deduplicating case-insensitively.
 */
export function collectCardTouchpoints(
  sources: Array<string | undefined | null | Array<string | undefined | null>>
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const entry of sources) {
    const list = Array.isArray(entry) ? entry : [entry];
    for (const raw of list) {
      if (typeof raw !== 'string') continue;
      const trimmed = raw.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(trimmed);
    }
  }

  return result;
}

export interface MinimalJournalTouchpointRef {
  label: string;
  sourceZineTitle?: string;
}

/**
 * Finds real extracted journal touchpoints whose label appears in (or matches)
 * a tailor card's attributes, formatted as concise reference strings.
 */
export function matchLinkedJournalTouchpoints(
  cardTerms: Array<string | undefined | null | Array<string | undefined | null>>,
  journalTouchpoints: MinimalJournalTouchpointRef[] | undefined | null
): string[] {
  if (!Array.isArray(journalTouchpoints) || journalTouchpoints.length === 0) return [];
  const normalizedTerms = collectCardTouchpoints(cardTerms).map((t) => t.toLowerCase());
  if (normalizedTerms.length === 0) return [];

  const seen = new Set<string>();
  const matched: string[] = [];

  for (const tp of journalTouchpoints) {
    const rawLabel = typeof tp?.label === 'string' ? tp.label.trim() : '';
    if (rawLabel.length < 3) continue;
    const needle = rawLabel.toLowerCase();
    const isLinked = normalizedTerms.some(
      (term) => term.includes(needle) || (term.length >= 4 && needle.includes(term))
    );
    if (!isLinked) continue;

    const source = typeof tp.sourceZineTitle === 'string' ? tp.sourceZineTitle.trim() : '';
    const formatted = source ? `${rawLabel} · ${source}` : rawLabel;
    const key = formatted.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    matched.push(formatted);
  }

  return matched;
}
