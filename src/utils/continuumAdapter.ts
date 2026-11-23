import type { StudioSessionConfig, StudioSessionProvenance } from '../types';
import { CANONICAL_SITE_IDS } from './semanticGraph';

/**
 * Mimi::you Continuum Adapter & Session Prelude Contract
 *
 * Maps real Studio session persistence, StudioSessionConfig, StudioSessionProvenance,
 * and persisted Continuum archive inventories into the UI-only `MimiSessionPrelude`
 * structure.
 *
 * Architectural invariants:
 * - Application UI state only — never alters public JSON-LD (`public/mimi-you.jsonld`).
 * - Uses verified canonical application ID (`https://www.mimi.you/#application`).
 * - Pure & read-only — never mutates StudioSessionConfig, provenance, or creative artifacts.
 * - Honest state representation — never fabricates loaded categories or hides missing
 *   bound records (Lacuna Register tracks unresolved references explicitly).
 * - Never leaks raw technical error strings, storage keys, or function names into UI copy.
 */

export type ContinuumCategoryId =
  | 'issues'
  | 'treatments'
  | 'anchors'
  | 'specimens'
  | 'lenses';

export type ContinuumCategoryLabel =
  | 'Issues'
  | 'Treatments'
  | 'Anchors'
  | 'Specimens'
  | 'Lenses';

export type ContinuumCategoryStatus =
  | 'pending'
  | 'available'
  | 'active'
  | 'empty'
  | 'unavailable';

export type RestorationChannelStatus =
  | 'idle'
  | 'restoring'
  | 'ready'
  | 'empty'
  | 'unavailable'
  | 'error';

export type PreludeLifecyclePhase =
  | 'idle'
  | 'restoring'
  | 'resolving'
  | 'ready'
  | 'partial'
  | 'empty'
  | 'error';

export interface ContinuumLacunaEntry {
  category: ContinuumCategoryId;
  missingId: string;
  reason: 'missing_from_archive' | 'category_unavailable';
}

export interface ContinuumCategoryState {
  id: ContinuumCategoryId;
  label: ContinuumCategoryLabel;
  /** True only when persisted records exist OR the user has active session context here */
  available: boolean;
  /** True when explicitly bound/selected in the active Studio session */
  active: boolean;
  status: ContinuumCategoryStatus;
  /** Total persisted records retrieved from archive for this category */
  availableCount: number;
  /** Count actively bound to the current Studio session */
  activeCount: number;
  /** Labels of actively bound items derived from StudioSessionProvenance */
  boundLabels: string[];
  /** Distinguishes retrieved persisted history from explicit session selection */
  sourceOrigin: 'persisted_archive' | 'session_selection' | 'none';
  /** Indicates whether only explicitly approved context is active (never unapproved drafts) */
  approvedOnly: boolean;
  /** Missing IDs referenced by the session config that were not found in persisted inventory */
  missingIds: string[];
}

export interface SessionRestorationChannels {
  workspace: RestorationChannelStatus;
  references: RestorationChannelStatus;
  editorialSettings: RestorationChannelStatus;
  draft: RestorationChannelStatus;
}

export interface PreludeEditorialCopy {
  primary: string;
  secondary: string;
  eyebrow: string;
  milestones: Array<{
    id: 'workspace' | 'anchors' | 'treatments' | 'atelier';
    label: string;
    complete: boolean;
    unavailable?: boolean;
  }>;
}

export interface MimiSessionPrelude {
  type: 'MimiSessionPrelude';
  application: typeof CANONICAL_SITE_IDS.application;
  chamber: 'Studio';
  phase: PreludeLifecyclePhase;
  copy: PreludeEditorialCopy;
  continuum: {
    sources: ContinuumCategoryLabel[];
    categories: Record<ContinuumCategoryId, ContinuumCategoryState>;
    orderedCategories: ContinuumCategoryState[];
    availableCategories: ContinuumCategoryId[];
    activeCategories: ContinuumCategoryId[];
    relationship: 'contextual';
    preserveProvenance: true;
    lacunae: ContinuumLacunaEntry[];
  };
  restoration: SessionRestorationChannels;
  presentation: {
    variant: 'orbital-continuum';
    motion: 'subtle' | 'reduced';
    dismissOnReady: boolean;
  };
  provenanceSnapshot: {
    compiledAt: number | null;
    effortMode: StudioSessionProvenance['effortMode'] | null;
    outputType: StudioSessionProvenance['outputType'] | null;
    privacy: StudioSessionProvenance['privacy'] | null;
    tailorDnaApplied: boolean;
    protocolPresetName: string | null;
    rawMode: boolean;
  };
}

export interface ContinuumCategoryInventory {
  /** Number of persisted items retrieved in this category; undefined if not yet queried */
  availableCount?: number;
  /** Known persisted IDs so bound references can be verified against real storage */
  knownIds?: readonly string[];
  /** Explicitly true when retrieval for this category failed or is unavailable */
  unavailable?: boolean;
  /** Whether retrieval for this category is still in flight */
  loading?: boolean;
}

export interface ContinuumAdapterInput {
  config?: StudioSessionConfig | null;
  provenance?: StudioSessionProvenance | null;
  sessionPersistence: {
    ready: boolean;
    error?: string | null;
    restoredFound?: boolean;
    hasDraftInput?: boolean;
    hasReferences?: boolean;
    hasEditorialSettings?: boolean;
    started?: boolean;
  };
  inventory?: Partial<Record<ContinuumCategoryId, ContinuumCategoryInventory>>;
  reducedMotion?: boolean;
  dismissOnReady?: boolean;
}

export const CONTINUUM_CATEGORY_ORDER: readonly ContinuumCategoryId[] = [
  'issues',
  'treatments',
  'anchors',
  'specimens',
  'lenses',
] as const;

export const CONTINUUM_CATEGORY_LABELS: Record<ContinuumCategoryId, ContinuumCategoryLabel> = {
  issues: 'Issues',
  treatments: 'Treatments',
  anchors: 'Anchors',
  specimens: 'Specimens',
  lenses: 'Lenses',
};

/**
 * Exact approved user-facing copy table per CODEX HANDOFF specification.
 * Never exposes technical function names, storage keys, or raw error stacks.
 */
export const PRELUDE_PRIMARY_COPY: Record<PreludeLifecyclePhase, string> = {
  idle: 'Opening your workspace',
  restoring: 'Gathering your threads',
  resolving: 'Resuming your Continuum',
  ready: 'Your Continuum is ready',
  empty: 'Your Continuum is ready',
  partial: 'Some context is still unavailable',
  error: 'We couldn’t restore your session',
};

function dedupeStrings(items: readonly string[] | undefined): string[] {
  if (!items || items.length === 0) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const trimmed = String(item || '').trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      out.push(trimmed);
    }
  }
  return out;
}

function findMissingBoundIds(
  boundIds: readonly string[],
  knownIds?: readonly string[]
): string[] {
  if (!knownIds || boundIds.length === 0) return [];
  const knownSet = new Set(knownIds);
  return boundIds.filter((id) => !knownSet.has(id));
}

/**
 * Derives honest per-category Continuum availability and active bindings strictly
 * from StudioSessionConfig, StudioSessionProvenance, and real persisted inventory.
 */
export function deriveContinuumCategoryStates(
  input: ContinuumAdapterInput
): {
  categories: Record<ContinuumCategoryId, ContinuumCategoryState>;
  lacunae: ContinuumLacunaEntry[];
} {
  const studio = input.config?.studio;
  const prov = input.provenance;
  const inv = input.inventory || {};
  const sessionReady = Boolean(input.sessionPersistence.ready);
  const lacunae: ContinuumLacunaEntry[] = [];

  const buildCategory = (
    id: ContinuumCategoryId,
    boundIds: readonly string[],
    boundLabels: readonly string[],
    approvedOnly: boolean
  ): ContinuumCategoryState => {
    const catInv = inv[id];
    const cleanBoundIds = dedupeStrings(boundIds);
    const cleanBoundLabels = dedupeStrings(boundLabels);

    const isUnavailable = Boolean(catInv?.unavailable);
    const hasPersistedInventory =
      catInv?.availableCount !== undefined || Array.isArray(catInv?.knownIds);
    const isLoading =
      Boolean(catInv?.loading) || (!sessionReady && !hasPersistedInventory);

    const missingIds = isUnavailable
      ? cleanBoundIds
      : findMissingBoundIds(cleanBoundIds, catInv?.knownIds);

    for (const missingId of missingIds) {
      lacunae.push({
        category: id,
        missingId,
        reason: isUnavailable ? 'category_unavailable' : 'missing_from_archive',
      });
    }

    const resolvedActiveCount = Math.max(0, cleanBoundIds.length - missingIds.length);
    const persistedCount =
      typeof catInv?.availableCount === 'number'
        ? Math.max(0, catInv.availableCount)
        : Array.isArray(catInv?.knownIds)
        ? catInv.knownIds.length
        : 0;

    // Do not fabricate persisted availability when no inventory was retrieved
    const availableCount = Math.max(persistedCount, resolvedActiveCount);

    let status: ContinuumCategoryStatus;
    if (isUnavailable) {
      status = 'unavailable';
    } else if (isLoading) {
      status = 'pending';
    } else if (resolvedActiveCount > 0) {
      status = 'active';
    } else if (availableCount > 0) {
      status = 'available';
    } else {
      status = 'empty';
    }

    const sourceOrigin: ContinuumCategoryState['sourceOrigin'] =
      resolvedActiveCount > 0
        ? 'session_selection'
        : persistedCount > 0
        ? 'persisted_archive'
        : 'none';

    return {
      id,
      label: CONTINUUM_CATEGORY_LABELS[id],
      available: status === 'available' || status === 'active',
      active: status === 'active',
      status,
      availableCount,
      activeCount: resolvedActiveCount,
      boundLabels: cleanBoundLabels,
      sourceOrigin,
      approvedOnly,
      missingIds,
    };
  };

  // 1. Issues (Continuum zines)
  const issueBoundIds = studio?.references.continuum || [];
  const issueLabels = prov?.linkedContinuumTitles || [];

  // 2. Treatments
  const treatmentBoundIds = studio?.intelligence.treatments || [];
  const treatmentLabels = prov?.activeTreatmentName ? [prov.activeTreatmentName] : [];

  // 3. Anchors (strictly approved-only in Studio)
  const anchorBoundIds = studio?.references.anchors || [];
  const anchorLabels = prov?.boundAnchorLabels || [];

  // 4. Specimens
  const specimenBoundIds = studio?.references.specimens || [];
  const specimenLabels = prov?.boundSpecimenLabels || [];

  // 5. Lenses (interpretive lenses + optional approved Tailor DNA lens)
  const lensSelections = studio?.intelligence.lenses || prov?.activeLenses || [];
  const lensBoundIds = lensSelections.map((l) => l.id);
  const lensLabels = [
    ...lensSelections.map((l) =>
      l.mode ? `${l.id} (${l.mode})` : l.id
    ),
    ...(prov?.tailorDnaApplied ? ['Approved Tailor DNA'] : []),
  ];

  const categories: Record<ContinuumCategoryId, ContinuumCategoryState> = {
    issues: buildCategory('issues', issueBoundIds, issueLabels, false),
    treatments: buildCategory('treatments', treatmentBoundIds, treatmentLabels, false),
    anchors: buildCategory('anchors', anchorBoundIds, anchorLabels, true),
    specimens: buildCategory('specimens', specimenBoundIds, specimenLabels, false),
    lenses: buildCategory('lenses', lensBoundIds, lensLabels, Boolean(prov?.tailorDnaApplied)),
  };

  return { categories, lacunae };
}

export function deriveRestorationChannels(
  input: ContinuumAdapterInput,
  categories: Record<ContinuumCategoryId, ContinuumCategoryState>
): SessionRestorationChannels {
  const { ready, error, restoredFound, hasDraftInput, hasReferences, hasEditorialSettings, started } =
    input.sessionPersistence;
  const studio = input.config?.studio;

  if (error) {
    return {
      workspace: 'error',
      references: categories.anchors.available || categories.specimens.available ? 'ready' : 'unavailable',
      editorialSettings: studio ? 'ready' : 'unavailable',
      draft: 'error',
    };
  }

  if (!ready) {
    const channelState: RestorationChannelStatus = started === false ? 'idle' : 'restoring';
    return {
      workspace: channelState,
      references: channelState,
      editorialSettings: channelState,
      draft: channelState,
    };
  }

  const refCount =
    (studio?.references.anchors.length || 0) +
    (studio?.references.continuum.length || 0) +
    (studio?.references.specimens.length || 0) +
    (studio?.references.pocketItems.length || 0) +
    (studio?.references.media.length || 0) +
    (studio?.references.links.length || 0);

  const referencesReady = Boolean(hasReferences) || refCount > 0;
  const editorialReady =
    Boolean(hasEditorialSettings) ||
    Boolean(studio?.generation.tone) ||
    Boolean(studio?.intelligence.lenses.length);
  const draftPresent = Boolean(hasDraftInput) || Boolean(restoredFound);

  return {
    workspace: 'ready',
    references: referencesReady ? 'ready' : 'empty',
    editorialSettings: editorialReady ? 'ready' : 'empty',
    draft: draftPresent ? 'ready' : 'empty',
  };
}

export function resolvePreludePhase(
  input: ContinuumAdapterInput,
  categories: Record<ContinuumCategoryId, ContinuumCategoryState>,
  lacunae: readonly ContinuumLacunaEntry[]
): PreludeLifecyclePhase {
  const { ready, error, restoredFound, hasDraftInput, started } = input.sessionPersistence;

  if (error) return 'error';
  if (!ready) {
    if (started === false) return 'idle';
    // Distinguish initial workspace retrieval from Continuum category resolution
    const anyCategoryAlreadyAvailable = CONTINUUM_CATEGORY_ORDER.some(
      (id) => categories[id].available
    );
    return anyCategoryAlreadyAvailable ? 'resolving' : 'restoring';
  }

  const anyPending = CONTINUUM_CATEGORY_ORDER.some(
    (id) => categories[id].status === 'pending'
  );
  if (anyPending) return 'resolving';

  const anyUnavailable = CONTINUUM_CATEGORY_ORDER.some(
    (id) => categories[id].status === 'unavailable'
  );
  if (anyUnavailable || lacunae.length > 0) return 'partial';

  const anyContextAvailable = CONTINUUM_CATEGORY_ORDER.some(
    (id) => categories[id].available
  );
  if (!anyContextAvailable && !restoredFound && !hasDraftInput) {
    return 'empty';
  }

  return 'ready';
}

export function resolvePreludeCopy(
  phase: PreludeLifecyclePhase,
  categories: Record<ContinuumCategoryId, ContinuumCategoryState>,
  restoration: SessionRestorationChannels,
  lacunae: readonly ContinuumLacunaEntry[]
): PreludeEditorialCopy {
  const primary = PRELUDE_PRIMARY_COPY[phase];

  const availableCount = CONTINUUM_CATEGORY_ORDER.filter(
    (id) => categories[id].available
  ).length;
  const activeCount = CONTINUUM_CATEGORY_ORDER.filter(
    (id) => categories[id].active
  ).length;

  let secondary: string;
  switch (phase) {
    case 'idle':
      secondary = 'Preparing your Studio desk and archival records.';
      break;
    case 'restoring':
      secondary = 'Reconnecting your saved Studio session and editorial settings.';
      break;
    case 'resolving':
      secondary =
        availableCount > 0
          ? `Reconciling ${availableCount} of 5 Continuum threads against your persisted archive.`
          : 'Checking persisted Continuum context without altering your work.';
      break;
    case 'partial':
      secondary =
        lacunae.length > 0
          ? `Your workspace opened cleanly, though ${lacunae.length} previously referenced ${lacunae.length === 1 ? 'record is' : 'records are'} absent from the archive and will not be substituted.`
          : 'Your workspace is ready while unavailable Continuum categories remain paused.';
      break;
    case 'empty':
      secondary = 'A clean Studio desk is open; new issues, anchors, and treatments will enter your Continuum as you author.';
      break;
    case 'error':
      secondary =
        'Your saved draft could not be retrieved right now. You may retry restoration or continue with a clean Studio desk.';
      break;
    case 'ready':
    default:
      secondary =
        activeCount > 0
          ? `${activeCount} active ${activeCount === 1 ? 'thread' : 'threads'} bound across ${availableCount} available Continuum ${availableCount === 1 ? 'category' : 'categories'}.`
          : `${availableCount} persisted Continuum ${availableCount === 1 ? 'category' : 'categories'} standing by for this session.`;
      break;
  }

  const milestones: PreludeEditorialCopy['milestones'] = [
    {
      id: 'workspace',
      label: 'Session restored',
      complete: restoration.workspace === 'ready',
      unavailable: restoration.workspace === 'error',
    },
    {
      id: 'anchors',
      label: 'Anchors retrieved',
      complete: categories.anchors.available || categories.anchors.status === 'empty',
      unavailable: categories.anchors.status === 'unavailable',
    },
    {
      id: 'treatments',
      label: 'Treatments reconciled',
      complete: categories.treatments.available || categories.treatments.status === 'empty',
      unavailable: categories.treatments.status === 'unavailable',
    },
    {
      id: 'atelier',
      label: 'Preparing the atelier',
      complete: phase === 'ready' || phase === 'empty' || phase === 'partial',
      unavailable: phase === 'error',
    },
  ];

  return {
    eyebrow: 'PRELUDE / 01',
    primary,
    secondary,
    milestones,
  };
}

/**
 * Pure adapter mapping existing StudioSessionConfig and StudioSessionProvenance
 * (plus real persistence and archive inventory state) into MimiSessionPrelude.
 */
export function adaptStudioSessionToPrelude(
  input: ContinuumAdapterInput
): MimiSessionPrelude {
  const { categories, lacunae } = deriveContinuumCategoryStates(input);
  const restoration = deriveRestorationChannels(input, categories);
  const phase = resolvePreludePhase(input, categories, lacunae);
  const copy = resolvePreludeCopy(phase, categories, restoration, lacunae);

  const orderedCategories = CONTINUUM_CATEGORY_ORDER.map((id) => categories[id]);
  const availableCategories = CONTINUUM_CATEGORY_ORDER.filter(
    (id) => categories[id].available
  );
  const activeCategories = CONTINUUM_CATEGORY_ORDER.filter(
    (id) => categories[id].active
  );

  return {
    type: 'MimiSessionPrelude',
    application: CANONICAL_SITE_IDS.application,
    chamber: 'Studio',
    phase,
    copy,
    continuum: {
      sources: orderedCategories.map((c) => c.label),
      categories,
      orderedCategories,
      availableCategories,
      activeCategories,
      relationship: 'contextual',
      preserveProvenance: true,
      lacunae,
    },
    restoration,
    presentation: {
      variant: 'orbital-continuum',
      motion: input.reducedMotion ? 'reduced' : 'subtle',
      dismissOnReady: input.dismissOnReady ?? true,
    },
    provenanceSnapshot: {
      compiledAt: input.provenance?.compiledAt ?? null,
      effortMode: input.provenance?.effortMode ?? input.config?.studio.mode ?? null,
      outputType: input.provenance?.outputType ?? input.config?.studio.generation.outputType ?? null,
      privacy: input.provenance?.privacy ?? input.config?.studio.governance.privacy ?? null,
      tailorDnaApplied: Boolean(input.provenance?.tailorDnaApplied),
      protocolPresetName: input.provenance?.protocolPresetName ?? null,
      rawMode: Boolean(input.config?.studio.governance.rawMode),
    },
  };
}

export const ContinuumAdapter = {
  adapt: adaptStudioSessionToPrelude,
  deriveCategories: deriveContinuumCategoryStates,
  deriveRestorationChannels,
  resolvePhase: resolvePreludePhase,
  resolveCopy: resolvePreludeCopy,
  CANONICAL_APPLICATION_ID: CANONICAL_SITE_IDS.application,
  CATEGORY_ORDER: CONTINUUM_CATEGORY_ORDER,
  CATEGORY_LABELS: CONTINUUM_CATEGORY_LABELS,
  PRIMARY_COPY: PRELUDE_PRIMARY_COPY,
} as const;
