import {
  CoverCovenantConfig,
  CoverCovenantMode,
  CoverCovenantPlateAllocation,
  CoverCovenantReceipt,
  GarmentObservation,
  TriplicateSlipPathway,
  TriplicateSlipState,
  WardrobeItem,
  WornCitationSlip,
  WornCitationState,
} from '../types';
import { formatStarTag } from './starTagLedger';
import { canReportLongTermWear, normalizeOwnershipStatus } from './wardrobeIntelligence';

// ============================================================================
// 01. THE COVER COVENANT (Façade × Accession Inspector × Composition Map)
// ============================================================================

export const COVER_COVENANT_MODE_META: Record<
  CoverCovenantMode,
  { label: string; shortCode: string; description: string }
> = {
  visual_anchor: {
    label: 'Visual Anchor',
    shortCode: 'ANCHOR',
    description:
      'Establishes palette, silhouette tension, and framing for approved internal plates.',
  },
  narrative_premise: {
    label: 'Narrative Premise',
    shortCode: 'PREMISE',
    description:
      'Supplies the conceptual thesis and emotional atmosphere echoed by target plates.',
  },
  literal_source: {
    label: 'Literal Source',
    shortCode: 'LITERAL',
    description:
      'Appears directly in the cover and authorized internal plates while preserving subject identity.',
  },
  presentation_only: {
    label: 'Presentation-Only Jacket',
    shortCode: 'JACKET',
    description:
      'Serves strictly as the external issue cover without altering internal plate generation.',
  },
};

/**
 * Compiles a pre-render Composition Map and verified CoverCovenantReceipt
 * from a Façade asset and its approved target plate indices (0-indexed: 0 = Plate 01, 2 = Plate 03).
 */
export function compileCoverCovenantCompositionMap(params: {
  config: CoverCovenantConfig;
  totalPlates?: number;
}): CoverCovenantReceipt {
  const { config, totalPlates = 5 } = params;
  const normalizedTargets =
    config.mode === 'presentation_only'
      ? []
      : Array.from(new Set(config.targetPlateIndices))
          .filter((idx) => idx >= 0 && idx < totalPlates)
          .sort((a, b) => a - b);

  const shortAssetSuffix =
    config.facadeAssetId.replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase() || '0001';
  const registrationCode = `╬ COV-REG // ${COVER_COVENANT_MODE_META[config.mode].shortCode}-${shortAssetSuffix}`;

  const plateAllocations: CoverCovenantPlateAllocation[] = Array.from(
    { length: totalPlates },
    (_, idx) => {
      const plateCode = `PLATE_0${idx + 1}`;
      const inheritsCoverDirection = normalizedTargets.includes(idx);

      if (!inheritsCoverDirection) {
        return {
          plateIndex: idx,
          plateCode,
          inheritsCoverDirection: false,
        };
      }

      const modeMeta = COVER_COVENANT_MODE_META[config.mode];
      const directiveParts = [
        `[AUTHORIZED COVER COVENANT · ${registrationCode}]`,
        `Façade "${config.facadeTitle}" (${config.facadeAssetId}) governs ${plateCode} as ${modeMeta.label.toUpperCase()}.`,
      ];
      if (config.authorDirective?.trim()) {
        directiveParts.push(`Author Instruction: "${config.authorDirective.trim()}"`);
      }
      if (config.allowDarkroomTransform && config.darkroomTreatmentId) {
        directiveParts.push(
          `Darkroom Mutation: Apply ${config.darkroomTreatmentId} while retaining original asset identity.`
        );
      }

      return {
        plateIndex: idx,
        plateCode,
        inheritsCoverDirection: true,
        appliedMode: config.mode,
        authorizedReferenceDirective: directiveParts.join(' '),
      };
    }
  );

  const outcome: CoverCovenantReceipt['outcome'] =
    config.mode === 'presentation_only' || normalizedTargets.length === 0
      ? 'presentation_only'
      : config.mode === 'literal_source'
      ? 'appeared_directly'
      : 'influenced_composition';

  const targetPlateLabels =
    normalizedTargets.length > 0
      ? normalizedTargets.map((i) => `Plate 0${i + 1}`).join(', ')
      : 'None (Cover Jacket only)';

  return {
    registrationCode,
    mode: config.mode,
    facadeAssetId: config.facadeAssetId,
    facadeTitle: config.facadeTitle,
    facadeImageUrl: config.facadeImageUrl,
    targetPlateIndices: normalizedTargets,
    outcome,
    plateAllocations,
    lifecycle: {
      plant: `Uploaded "${config.facadeTitle}" to Façade and assigned ${COVER_COVENANT_MODE_META[config.mode].label} role.`,
      echo: `Composition Map authorized influence for: ${targetPlateLabels}.`,
      mutate:
        config.allowDarkroomTransform && config.darkroomTreatmentId
          ? `Darkroom treatment (${config.darkroomTreatmentId}) applied non-destructively.`
          : 'Original Façade visual identity preserved without Darkroom mutation.',
      reveal:
        outcome === 'presentation_only'
          ? 'Issue rendered with Façade as presentation-only cover jacket.'
          : outcome === 'appeared_directly'
          ? `Issue rendered with Façade appearing directly as literal source in ${targetPlateLabels}.`
          : `Issue rendered with Façade anchoring composition across ${targetPlateLabels}.`,
      callback: `Registered under ${registrationCode} for Continuum sequel lineage.`,
    },
    verifiedAt: new Date().toISOString(),
  };
}

// ============================================================================
// 03. THE TRIPLICATE SLIP (Pocket × Semiotic Touchpoints × Scry / Thimble / Studio)
// ============================================================================

export function createInitialTriplicateSlipState(params: {
  sourceId: string;
  title: string;
  starTag?: string;
}): TriplicateSlipState {
  return {
    sourceId: params.sourceId,
    starTag: params.starTag ? formatStarTag(params.starTag) : formatStarTag(params.title),
    title: params.title,
    activatedPathways: {
      to_lexicon: false,
      to_acquire: false,
      to_make: false,
    },
    tailorMutated: false,
    signatureMutated: false,
    history: [],
  };
}

/**
 * Formats the Three-Part Registration Mark Easter Egg (`[ ▣ | □ | □ ]`).
 * Segments correspond strictly to: 1 = TO LEXICON (Scry), 2 = TO ACQUIRE (Thimble), 3 = TO MAKE (Studio).
 */
export function formatTriplicateRegistrationMark(state: TriplicateSlipState): string {
  const seg1 = state.activatedPathways.to_lexicon ? '▣' : '□';
  const seg2 = state.activatedPathways.to_acquire ? '▣' : '□';
  const seg3 = state.activatedPathways.to_make ? '▣' : '□';
  return `[ ${seg1} | ${seg2} | ${seg3} ]`;
}

/**
 * Executes a single pathway on a Triplicate Slip without triggering the other two
 * and without mutating permanent Tailor or Signature taste identity.
 */
export function executeTriplicateSlipPathway(
  currentState: TriplicateSlipState,
  pathway: TriplicateSlipPathway,
  payload?: {
    queryOrNote?: string;
    timestampIso?: string;
  }
): TriplicateSlipState {
  const nowIso = payload?.timestampIso || new Date().toISOString();
  const nextActivated = {
    ...currentState.activatedPathways,
    [pathway]: true,
  };

  const nextState: TriplicateSlipState = {
    ...currentState,
    activatedPathways: nextActivated,
    // Invariant: Selecting a Touchpoint pathway NEVER mutates permanent Tailor or Signature
    tailorMutated: false,
    signatureMutated: false,
    history: [...currentState.history],
  };

  if (pathway === 'to_lexicon') {
    const query =
      payload?.queryOrNote?.trim() ||
      `Lineage and cultural provenance of ${currentState.title} (${currentState.starTag})`;
    nextState.scryInquiryId = `scry_slip_${currentState.sourceId}`;
    nextState.scryQuery = query;
    nextState.history.push({
      pathway: 'to_lexicon',
      department: 'Scry',
      timestamp: nowIso,
      summary: `Dispatched Pink Slip to Scry & Lexicon: "${query}"`,
    });
  } else if (pathway === 'to_acquire') {
    nextState.thimbleCandidateId = `thimble_slip_${currentState.sourceId}`;
    nextState.thimbleStatus = 'considering';
    nextState.history.push({
      pathway: 'to_acquire',
      department: 'Thimble',
      timestamp: nowIso,
      summary: `Dispatched Yellow Slip to Thimble as 'considering' candidate (0 wears · not owned).`,
    });
  } else if (pathway === 'to_make') {
    const directive =
      payload?.queryOrNote?.trim() ||
      `Stage ${currentState.title} (${currentState.starTag}) as issue-scoped Studio visual seed.`;
    nextState.studioSeedId = `studio_slip_${currentState.sourceId}`;
    nextState.studioDirective = directive;
    nextState.history.push({
      pathway: 'to_make',
      department: 'Studio',
      timestamp: nowIso,
      summary: `Dispatched White Slip to Studio & Darkroom: "${directive}"`,
    });
  }

  return nextState;
}

// ============================================================================
// 02. THE WORN CITATION (Wardrobe × Thimble × The Edit)
// ============================================================================

/**
 * Derives the strict evidentiary state of a garment (`saved` | `acquired` | `worn`).
 * - `saved`: status is 'considering' or 'wishlist' (in Thimble/sourcing, not possessed)
 * - `acquired`: owned/borrowed/loaned/gifted/archived, but 0 wears or 0 firsthand observations
 * - `worn`: possessed + wearCount > 0 + at least 1 creator-authored observation
 */
export function deriveWornCitationState(item: WardrobeItem): WornCitationState {
  const status = normalizeOwnershipStatus(item.status);
  if (status === 'considering') {
    return 'saved';
  }
  const hasWears = (item.wearCount || 0) > 0;
  const hasObservations = Array.isArray(item.observations) && item.observations.length > 0;
  if (canReportLongTermWear(status) && hasWears && hasObservations) {
    return 'worn';
  }
  return 'acquired';
}

/**
 * Generates an auditable WornCitationSlip and Edit preview for a garment.
 * Enforces the core boundary: purchase intention (`saved` / `considering`) or unworn possession (`acquired`)
 * is NEVER converted into firsthand lived wear experience (`firsthandExperienceClaimed === false`).
 */
export function generateWornCitationEditPreview(item: WardrobeItem): WornCitationSlip {
  const state = deriveWornCitationState(item);
  const citedObservations: GarmentObservation[] =
    state === 'worn' ? item.observations || [] : [];
  const shortId = item.specimenCode || item.id.slice(-4).toUpperCase();
  const citationCode = `WORN-CIT // ${shortId}`;

  if (state === 'saved') {
    return {
      citationCode,
      garmentId: item.id,
      garmentTitle: item.title,
      brandOrMaker: item.brandOrMaker,
      state: 'saved',
      wearCount: 0,
      firsthandExperienceClaimed: false,
      archivalTagText: `[THIMBLE SOURCING SLIP · CONSIDERING · 0 WEARS] Visual & material interest only (${item.materials}). Not yet acquired or worn.`,
      editorialClaimStatement: `${item.title} by ${item.brandOrMaker} is cited strictly as a prospective sourcing candidate under consideration in Thimble. No firsthand wear, fit, or durability claims are made.`,
      citedObservations: [],
      lifecycle: {
        plant: `Saved "${item.title}" in Thimble as 'considering'.`,
        echo: 'Held in sourcing consideration queue (0 wears).',
        mutate: 'Awaiting acquisition and physical wear logging.',
        reveal: 'Cited in The Edit strictly as prospective visual/material interest.',
        callback: 'Eligible to upgrade to Worn Citation once acquired and worn.',
      },
    };
  }

  if (state === 'acquired') {
    return {
      citationCode,
      garmentId: item.id,
      garmentTitle: item.title,
      brandOrMaker: item.brandOrMaker,
      state: 'acquired',
      wearCount: item.wearCount || 0,
      firsthandExperienceClaimed: false,
      archivalTagText: `[ARCHIVAL INTAKE TAG · ACQUIRED (${item.status.toUpperCase()}) · ${item.wearCount || 0} LOGGED WEARS] Verified possession; awaiting lived wear observations.`,
      editorialClaimStatement: `${item.title} by ${item.brandOrMaker} (${item.materials}) is verified in the creator's Wardrobe (${item.status}), with initial construction inspection recorded prior to long-term wear.`,
      citedObservations: [],
      lifecycle: {
        plant: `Cataloged "${item.title}" in Wardrobe (${item.status}).`,
        echo: `Initial possession verified (${item.wearCount || 0} wears).`,
        mutate: 'Awaiting dated field observations across occasions.',
        reveal: 'Cited in The Edit as verified possession without long-term wear claims.',
        callback: 'Ready to attach dated wear observations.',
      },
    };
  }

  // state === 'worn'
  const primaryObs = citedObservations[0];
  const obsDate = primaryObs?.createdAt
    ? primaryObs.createdAt.slice(0, 10)
    : item.updatedAt.slice(0, 10);

  return {
    citationCode,
    garmentId: item.id,
    garmentTitle: item.title,
    brandOrMaker: item.brandOrMaker,
    state: 'worn',
    wearCount: item.wearCount,
    firsthandExperienceClaimed: true,
    archivalTagText: `[COSTUME ARCHIVE TAG · ${item.wearCount} WEARS · ${obsDate}] “${primaryObs.note}” — Creator Field Note (${primaryObs.category})`,
    editorialClaimStatement: `Documented across ${item.wearCount} wears${item.yearsInUse ? ` over ${item.yearsInUse} yr(s)` : ''}: Creator observation (${obsDate}) notes that “${primaryObs.note}” (${item.materials}, ${item.silhouette}).`,
    citedObservations,
    lifecycle: {
      plant: `Acquired "${item.title}" (${item.brandOrMaker}) into Wardrobe.`,
      echo: `Accumulated ${item.wearCount} wears and ${citedObservations.length} dated observation(s).`,
      mutate: `Refracted lived observation [${primaryObs.category}] into editorial commentary.`,
      reveal: `Published in The Edit with verifiable Worn Citation tag (${citationCode}).`,
      callback: `Feeds long-term material intelligence for ${item.brandOrMaker}.`,
    },
  };
}
