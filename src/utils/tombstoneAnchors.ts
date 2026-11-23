export interface ArchetypeAnchorInput {
  archetypeIdentity?: string | null;
  boundAnchorLabels?: Array<string | null | undefined>;
  boundSpecimenLabels?: Array<string | null | undefined>;
  vibeIndex?: Array<string | null | undefined>;
  recurringThemes?: Array<string | null | undefined>;
  tone?: string | null;
}

export interface ArchetypeAnchorModel {
  archetypeTitle: string;
  anchors: string[];
}

function scoreCapitalization(label: string): number {
  const hasUpper = /[A-Z]/.test(label);
  const hasLower = /[a-z]/.test(label);
  const isAllCaps = hasUpper && !hasLower;
  if (hasUpper && hasLower) return 2; // Title / Mixed case preferred
  if (isAllCaps) return 1;
  return 0; // all lowercase
}

/**
 * Normalizes and deduplicates the Archetype & Anchor Index tags so
 * case-only duplicates (e.g., "cryptic" vs "Cryptic") and verbatim repeats
 * of the primary archetype heading do not clutter the Scry anchor index.
 */
export function buildArchetypeAnchorList(
  input: ArchetypeAnchorInput
): ArchetypeAnchorModel {
  const rawArchetype = (input.archetypeIdentity || '').trim();
  const archetypeTitle = rawArchetype || 'Editorial Monograph';
  const archetypeKey = archetypeTitle.toLowerCase();

  const rawCandidates = [
    ...(input.boundAnchorLabels || []),
    ...(input.boundSpecimenLabels || []),
    ...(input.vibeIndex || []),
    ...(input.recurringThemes || []),
    input.tone,
  ];

  const order: string[] = [];
  const chosenByKey = new Map<string, string>();

  for (const item of rawCandidates) {
    if (typeof item !== 'string') continue;
    const cleaned = item.replace(/\s+/g, ' ').trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    // Skip verbatim duplicate of the primary archetype heading displayed above the list
    if (key === archetypeKey) continue;

    const existing = chosenByKey.get(key);
    if (!existing) {
      order.push(key);
      chosenByKey.set(key, cleaned);
    } else if (scoreCapitalization(cleaned) > scoreCapitalization(existing)) {
      chosenByKey.set(key, cleaned);
    }
  }

  const anchors = order
    .map((key) => chosenByKey.get(key)!)
    .filter(Boolean);

  if (anchors.length === 0) {
    anchors.push('Minimalism');
  }

  return {
    archetypeTitle,
    anchors,
  };
}
