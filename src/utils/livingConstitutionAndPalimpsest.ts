import {
  PalimpsestDirectiveProvenance,
  ReferenceBinding,
  UserProfile,
  ZinePage,
} from '../types';

export interface EdictDirectiveVersion {
  id: string;
  version: string;
  revisionNumber: number;
  editionRoman: string;
  index: number;
  decree: string;
  directive: string;
  note: string;
  timestamp: number;
  source: 'original' | 'cycled' | 'edited';
}

export interface ConstitutionalInvariantSpec {
  section: '§1.1' | '§1.2' | '§2.1';
  title: string;
  motif: 'Living Constitution' | 'The Palimpsest' | 'The Control Surface';
  rule: string;
  specRef: string;
}

export const CONSTITUTIONAL_INVARIANTS: Record<
  '§1.1' | '§1.2' | '§2.1',
  ConstitutionalInvariantSpec
> = {
  '§1.1': {
    section: '§1.1',
    title: 'Blank Personal Account Initiation',
    motif: 'Living Constitution',
    rule: 'A blank personal account must remain able to create an issue without seeded personal specimens or inferred taste.',
    specRef: 'docs/specs/00-living-system-architecture.md#canonical-product-loop',
  },
  '§1.2': {
    section: '§1.2',
    title: 'Scoped Reference Authorization (Available ≠ Authorized)',
    motif: 'Living Constitution',
    rule: 'A library or Pocket item being available does not mean it is selected, authorized, or used. Explicit exclusion wins over inherited defaults.',
    specRef: 'docs/specs/00-living-system-architecture.md#shared-interaction-and-reference-contracts',
  },
  '§2.1': {
    section: '§2.1',
    title: 'Palimpsest Directive Lineage (Revision Without Erasure)',
    motif: 'The Palimpsest',
    rule: 'A revised directive creates a traceable edition (I / II / III) and binds immutably to generated plates without overwriting the original brief or historical artifacts.',
    specRef: 'docs/specs/01-studio.md#palimpsest-directive-provenance',
  },
};

export const EDICTS_CATALOG = [
  {
    decree: 'A day for structural honesty. Do not ornament what is already complete.',
    directive: 'Architectural Restraint · Negative Space Priority',
    note: 'Strip away decorative layers in today’s plates; let raw material grain and typographic proportion carry the thesis.',
  },
  {
    decree: 'Today, we prioritize negative space. Let implication carry the room.',
    directive: 'Spatial Cadence · Unhurried Composition',
    note: 'Allow wide margins around primary specimens so a single image or question commands the entire frame.',
  },
  {
    decree: 'The archive is quiet. Refract your observations through cold travertine and morning light.',
    directive: 'Optical Clarity · Material Provenance',
    note: 'Ground abstract reflections in tactile physical surfaces—stone, linen, silver gelatin, and natural shadow.',
  },
  {
    decree: 'Maintain your composure like a curated monograph. Edit out the noise.',
    directive: 'Editorial Discipline · Monograph Standard',
    note: 'Select only verified references that sharpen your central inquiry; quarantine impulse clutter.',
  },
  {
    decree: 'Brutalism is a form of clarity. Seek sharp edges and unhurried light.',
    directive: 'Monolithic Contrast · High-Tension Form',
    note: 'Favor high-contrast tonal boundaries and direct, unapologetic statements over softened transitions.',
  },
  {
    decree: 'Every unsent note is a first edition waiting for its accession number.',
    directive: 'Intimate Ephemera · Archival Custody',
    note: 'Treat fleeting voice memos and private questions as primary source documents worthy of preservation.',
  },
];

const ROMAN_TABLE: Array<[number, string]> = [
  [50, 'L'],
  [40, 'XL'],
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];

/**
 * Converts a 1-indexed edition number into marginal Roman notation (I, II, III, IV...).
 */
export function toRomanEdition(editionNumber: number): string {
  const clamped = Math.max(1, Math.floor(editionNumber));
  let remaining = clamped;
  let result = '';
  for (const [value, numeral] of ROMAN_TABLE) {
    while (remaining >= value) {
      result += numeral;
      remaining -= value;
    }
  }
  return result || 'I';
}

export function computeDailySeed(date: Date = new Date()): number {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}

export function getOriginalDirectiveVersion(date: Date = new Date()): EdictDirectiveVersion {
  const seed = computeDailySeed(date);
  const seededIndex = seed % EDICTS_CATALOG.length;
  const item = EDICTS_CATALOG[seededIndex];
  return {
    id: `edict_orig_${seed}_v1.0`,
    version: '1.0',
    revisionNumber: 0,
    editionRoman: 'I',
    index: seededIndex,
    decree: item.decree,
    directive: item.directive,
    note: item.note,
    timestamp: date.getTime(),
    source: 'original',
  };
}

export interface PersistedEdictPalimpsestState {
  seed: number;
  originalDirective: EdictDirectiveVersion;
  editHistory: EdictDirectiveVersion[];
  currentDirective: EdictDirectiveVersion;
}

const EDICT_PALIMPSEST_STORAGE_KEY = 'mimi_edict_palimpsest_v1';

export function loadPersistedEdictPalimpsest(
  date: Date = new Date(),
  storage?: Pick<Storage, 'getItem'>
): PersistedEdictPalimpsestState {
  const seed = computeDailySeed(date);
  const originalDirective = getOriginalDirectiveVersion(date);
  const resolvedStorage =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);

  if (resolvedStorage) {
    try {
      const raw = resolvedStorage.getItem(EDICT_PALIMPSEST_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PersistedEdictPalimpsestState;
        if (
          parsed &&
          parsed.seed === seed &&
          Array.isArray(parsed.editHistory) &&
          parsed.editHistory.length > 0 &&
          parsed.currentDirective?.id
        ) {
          return {
            seed,
            originalDirective: parsed.originalDirective || originalDirective,
            editHistory: parsed.editHistory,
            currentDirective: parsed.currentDirective,
          };
        }
      }
    } catch {
      // Fallback to fresh daily seed
    }
  }

  return {
    seed,
    originalDirective,
    editHistory: [originalDirective],
    currentDirective: originalDirective,
  };
}

export function savePersistedEdictPalimpsest(
  state: PersistedEdictPalimpsestState,
  storage?: Pick<Storage, 'setItem'>
): void {
  const resolvedStorage =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!resolvedStorage) return;
  try {
    resolvedStorage.setItem(EDICT_PALIMPSEST_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

/**
 * §2.1 The Palimpsest: Creates an immutable directive provenance snapshot for a plate or issue.
 */
export function createImmutableDirectiveProvenance(
  activeDirective: EdictDirectiveVersion,
  originalDirective: EdictDirectiveVersion = activeDirective,
  boundAt: number = Date.now()
): PalimpsestDirectiveProvenance {
  const isRevised =
    activeDirective.version !== originalDirective.version ||
    activeDirective.decree !== originalDirective.decree ||
    activeDirective.directive !== originalDirective.directive ||
    activeDirective.revisionNumber > 0;

  return Object.freeze({
    directiveVersionId: String(activeDirective.id),
    directiveVersion: String(activeDirective.version),
    editionRoman: String(
      activeDirective.editionRoman || toRomanEdition(activeDirective.revisionNumber + 1)
    ),
    revisionNumber: Number(activeDirective.revisionNumber),
    directive: String(activeDirective.directive),
    decree: String(activeDirective.decree),
    revisionStatus: isRevised ? ('Revised' as const) : ('Original' as const),
    originalDirectiveVersionId: String(originalDirective.id),
    originalDirective: String(originalDirective.directive),
    originalDecree: String(originalDirective.decree),
    boundAt,
    constitutionalRef: '§2.1' as const,
  });
}

/**
 * §2.1 Binds an immutable directive provenance record to each generated Studio plate.
 * Restoring or mutating the Edict later will never mutate the plate's recorded provenance.
 */
export function bindImmutableDirectiveToPlates(
  pages: ZinePage[],
  activeDirective: EdictDirectiveVersion,
  originalDirective: EdictDirectiveVersion = activeDirective,
  boundAt: number = Date.now()
): ZinePage[] {
  const provenance = createImmutableDirectiveProvenance(
    activeDirective,
    originalDirective,
    boundAt
  );

  return pages.map((page) => ({
    ...page,
    directiveVersionId: page.directiveVersionId || provenance.directiveVersionId,
    directiveProvenance: page.directiveProvenance
      ? { ...page.directiveProvenance }
      : { ...provenance },
  }));
}

/**
 * §1.1 Living Constitution Invariant:
 * Validates that a blank personal account (null profile, zero specimens, zero anchors, zero inferred taste)
 * can initiate an issue without requiring or injecting seeded personal specimens or inferred taste.
 */
export interface BlankAccountInitiationInput {
  promptText: string;
  userProfile: UserProfile | null;
  attachedSpecimensCount?: number;
  activeAnchorsCount?: number;
  rawModeActive?: boolean;
}

export interface BlankAccountInitiationResult {
  canInitiate: boolean;
  constitutionalRef: '§1.1';
  isBlankAccount: boolean;
  injectedPersonalSpecimensCount: number;
  inferredTasteApplied: boolean;
  resolvedHandle: string;
  normalizedPrompt: string;
  validationError?: string;
}

export function validateBlankAccountIssueInitiation(
  input: BlankAccountInitiationInput
): BlankAccountInitiationResult {
  const trimmed = (input.promptText || '').trim();
  const hasProfileTaste = Boolean(
    input.userProfile?.tasteProfile?.keywords ||
      input.userProfile?.tasteProfile?.inspirations ||
      input.userProfile?.activeStyleDna
  );
  const isBlankAccount =
    !input.userProfile ||
    (!hasProfileTaste &&
      (input.attachedSpecimensCount ?? 0) === 0 &&
      (input.activeAnchorsCount ?? 0) === 0);

  if (
    !trimmed &&
    (input.attachedSpecimensCount ?? 0) === 0 &&
    (input.activeAnchorsCount ?? 0) === 0
  ) {
    return {
      canInitiate: false,
      constitutionalRef: '§1.1',
      isBlankAccount,
      injectedPersonalSpecimensCount: 0,
      inferredTasteApplied: false,
      resolvedHandle: input.userProfile?.handle || 'subject_01',
      normalizedPrompt: '',
      validationError: 'Enter a raw thought, secret, or attach a specimen/anchor to seed the issue.',
    };
  }

  return {
    canInitiate: true,
    constitutionalRef: '§1.1',
    isBlankAccount,
    // §1.1 Guarantee: never inject synthetic personal specimens when none are attached
    injectedPersonalSpecimensCount: input.attachedSpecimensCount ?? 0,
    // §1.1 Guarantee: blank accounts or raw mode never apply inferred creator taste
    inferredTasteApplied: Boolean(hasProfileTaste && !input.rawModeActive && !isBlankAccount),
    resolvedHandle: input.userProfile?.handle || 'subject_01',
    normalizedPrompt: trimmed,
  };
}

/**
 * §1.2 Living Constitution Invariant:
 * Enforces `available ≠ attached ≠ authorized ≠ used`.
 * Unselected library/Pocket items must NEVER enter the generation request.
 * Explicit exclusion (`excludedIds` or `rawModeActive`) wins over inherited defaults.
 */
export interface ReferenceAuthorizationInput {
  availableLibraryItems: Array<{ id: string; title: string; type?: string }>;
  explicitlyBoundReferences: ReferenceBinding[];
  explicitlyExcludedIds?: string[];
  rawModeActive?: boolean;
}

export interface ReferenceAuthorizationResult {
  constitutionalRef: '§1.2';
  authorizedBindings: ReferenceBinding[];
  availableCount: number;
  authorizedCount: number;
  quarantinedUnselectedIds: string[];
  excludedIds: string[];
}

export function enforceReferenceAuthorizationInvariant(
  input: ReferenceAuthorizationInput
): ReferenceAuthorizationResult {
  const excludedSet = new Set(input.explicitlyExcludedIds || []);
  const availableIds = new Set(input.availableLibraryItems.map((item) => item.id));

  // Only explicitly bound references that have not been excluded and have influenceStrength > 0 are authorized
  const authorizedBindings = input.rawModeActive
    ? []
    : (input.explicitlyBoundReferences || []).filter(
        (binding) =>
          Boolean(binding.id) &&
          !excludedSet.has(binding.id) &&
          !excludedSet.has(binding.sourceObjectId) &&
          binding.influenceStrength > 0
      );

  const authorizedSourceIds = new Set(
    authorizedBindings.flatMap((b) => [b.id, b.sourceObjectId].filter(Boolean))
  );

  // Every available library item not in authorizedSourceIds is quarantined from entering the prompt
  const quarantinedUnselectedIds = Array.from(availableIds).filter(
    (id) => !authorizedSourceIds.has(id)
  );

  return {
    constitutionalRef: '§1.2',
    authorizedBindings,
    availableCount: input.availableLibraryItems.length,
    authorizedCount: authorizedBindings.length,
    quarantinedUnselectedIds,
    excludedIds: Array.from(excludedSet),
  };
}
