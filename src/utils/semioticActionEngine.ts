import type {
  EditReport,
  SemioticActionDestination,
  SemioticActionExecutionResult,
  SemioticActionProposal,
  SemioticTouchpointsPlate,
  TreatmentRecipe,
  WardrobeItem,
} from '../types';
import {
  getLocalSavedEdits,
  getLocalTreatmentRecipes,
  getLocalWardrobeItems,
  saveWardrobeItemsLocally,
} from '../services/localArchive';
import { proposeLexiconTerm } from './unratifiedLexicon';
import {
  createConcordanceMotif,
  getLocalConcordanceMotifs,
  saveLocalConcordanceMotifs,
} from './continuumMotifLineage';

export const SEMIOTIC_DESTINATION_META: Record<
  SemioticActionDestination,
  { label: string; chamber: string; description: string }
> = {
  TO_ACQUIRE: {
    label: 'TO_ACQUIRE',
    chamber: 'Thimble / Wardrobe',
    description: 'Check owned Wardrobe for reuse first; otherwise save desired item to Thimble wishlist.',
  },
  TO_LEXICON: {
    label: 'TO_LEXICON',
    chamber: 'Unratified Lexicon / Signature',
    description: 'Propose reusable creative vocabulary without auto-canonizing into personal taste.',
  },
  TO_RESEARCH: {
    label: 'TO_RESEARCH',
    chamber: 'Scry',
    description: 'Open or queue a cultural and material lineage investigation.',
  },
  TO_TREATMENT: {
    label: 'TO_TREATMENT',
    chamber: 'Darkroom',
    description: 'Extract an explicit, versioned visual directive into Darkroom (never auto-applied globally).',
  },
  TO_CURATE: {
    label: 'TO_CURATE',
    chamber: 'The Edit',
    description: 'Propose a curatorial relationship inside The Edit (requires approval before steering Studio).',
  },
  TO_MOTIF: {
    label: 'TO_MOTIF',
    chamber: 'Continuum',
    description: 'Register a recurring motif with traceable origin back to this publication.',
  },
};

/**
 * Converts a SemioticTouchpointsPlate into typed, approval-gated proposals across
 * all 6 Mimi chambers without automatically modifying persistent intelligence.
 */
export function buildSemioticActionProposals(params: {
  plate: SemioticTouchpointsPlate;
  zineId: string;
  zineTitle: string;
}): SemioticActionProposal[] {
  const { plate, zineId, zineTitle } = params;
  const now = new Date().toISOString();
  const baseId = `sap_${zineId.slice(-6)}_${plate.id || 'tp'}`;

  const proposals: SemioticActionProposal[] = [
    {
      id: `${baseId}_acquire`,
      destination: 'TO_ACQUIRE',
      title: plate.object.title || 'Untitled Material Object',
      rationale: plate.object.description || plate.object.title || 'Material study object.',
      sourceContext: `${zineTitle} · Specimen 01 (${plate.object.provenanceOrPrice || 'Material Study'})`,
      originatingZineId: zineId,
      originatingZineTitle: zineTitle,
      originatingInstrument: 'semiotic_touchpoints',
      approvalState: 'proposed',
      payload: {
        title: plate.object.title,
        description: plate.object.description,
        provenance: plate.object.provenanceOrPrice,
        url: plate.object.sourceUri,
      },
      createdAt: now,
    },
    {
      id: `${baseId}_lexicon`,
      destination: 'TO_LEXICON',
      title: plate.lexicon.term || 'Untitled Term',
      rationale: plate.lexicon.definition || plate.lexicon.contextualUsage || 'Semiotic lexicon entry.',
      sourceContext: `${zineTitle} · Specimen 02 (${plate.lexicon.partOfSpeech || 'term'})`,
      originatingZineId: zineId,
      originatingZineTitle: zineTitle,
      originatingInstrument: 'semiotic_touchpoints',
      approvalState: 'proposed',
      payload: {
        term: plate.lexicon.term,
        partOfSpeech: plate.lexicon.partOfSpeech,
        definition: plate.lexicon.definition,
        usage: plate.lexicon.contextualUsage,
      },
      createdAt: now,
    },
    {
      id: `${baseId}_research`,
      destination: 'TO_RESEARCH',
      title: plate.inquiry.fieldOrTopic || 'Research Inquiry',
      rationale: plate.inquiry.guidingQuestion || plate.inquiry.suggestedScryQuery || 'Archival research inquiry.',
      sourceContext: `${zineTitle} · Specimen 03`,
      originatingZineId: zineId,
      originatingZineTitle: zineTitle,
      originatingInstrument: 'semiotic_touchpoints',
      approvalState: 'proposed',
      payload: {
        topic: plate.inquiry.fieldOrTopic,
        question: plate.inquiry.guidingQuestion,
        scryQuery: plate.inquiry.suggestedScryQuery,
      },
      createdAt: now,
    },
    {
      id: `${baseId}_treatment`,
      destination: 'TO_TREATMENT',
      title: `${plate.object.title} Surface Study`,
      rationale: `Extract surface, lighting, and material atmosphere inspired by "${plate.object.title}" without forcing literal depiction.`,
      sourceContext: `${zineTitle} · Semiotic Surface Directive`,
      originatingZineId: zineId,
      originatingZineTitle: zineTitle,
      originatingInstrument: 'semiotic_touchpoints',
      approvalState: 'proposed',
      payload: {
        treatmentName: `${plate.object.title} Treatment`,
        directive: `Render tonal depth, tactile finish, and measured lighting informed by ${plate.object.title}: ${plate.object.description}`,
      },
      createdAt: now,
    },
    {
      id: `${baseId}_curate`,
      destination: 'TO_CURATE',
      title: `Curatorial Dialogue: ${plate.object.title} × ${plate.lexicon.term}`,
      rationale: `Connect "${plate.object.title}" with the conceptual frame "${plate.lexicon.term}" inside The Edit.`,
      sourceContext: `${zineTitle} · Semiotic Synthesis`,
      originatingZineId: zineId,
      originatingZineTitle: zineTitle,
      originatingInstrument: 'semiotic_touchpoints',
      approvalState: 'proposed',
      payload: {
        objectTitle: plate.object.title,
        conceptTerm: plate.lexicon.term,
      },
      createdAt: now,
    },
    {
      id: `${baseId}_motif`,
      destination: 'TO_MOTIF',
      title: plate.object.title,
      rationale: `Establish "${plate.object.title}" as a traceable recurring motif introduced in "${zineTitle}".`,
      sourceContext: `${zineTitle} · Continuum Motif`,
      originatingZineId: zineId,
      originatingZineTitle: zineTitle,
      originatingInstrument: 'semiotic_touchpoints',
      approvalState: 'proposed',
      payload: {
        motifTitle: plate.object.title,
        meaning: plate.object.description,
      },
      createdAt: now,
    },
  ];

  return proposals;
}

/**
 * Checks owned Wardrobe items first before proposing a new acquisition (Reuse-First
 * Marketplace Intelligence & duplicate detection invariant).
 */
export function findOwnedWardrobeCorrespondence(
  queryTitle: string,
  queryDescription: string,
  wardrobeItems: WardrobeItem[]
): WardrobeItem | null {
  const tokens = `${queryTitle} ${queryDescription}`
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4);
  if (tokens.length === 0) return null;

  let best: { item: WardrobeItem; overlap: number } | null = null;
  for (const item of wardrobeItems) {
    if (item.status !== 'owned' && item.status !== 'archived') continue;
    const hay = `${item.title} ${item.materials} ${item.color} ${item.category} ${item.brandOrMaker}`.toLowerCase();
    const overlap = tokens.filter((t) => hay.includes(t)).length;
    if (overlap >= 2 && (!best || overlap > best.overlap)) {
      best = { item, overlap };
    }
  }
  return best?.item || null;
}

/**
 * Executes an explicitly creator-approved Semiotic Action Proposal into its target
 * chamber with duplicate detection, owned-item reuse checks, and provenance back-links.
 */
export function executeApprovedSemioticAction(params: {
  uid: string;
  proposal: SemioticActionProposal;
  allowAcquireDespiteOwnedMatch?: boolean;
}): SemioticActionExecutionResult {
  const { uid, proposal, allowAcquireDespiteOwnedMatch = false } = params;
  const now = new Date().toISOString();

  switch (proposal.destination) {
    case 'TO_ACQUIRE': {
      const items = getLocalWardrobeItems(uid);
      const ownedMatch = findOwnedWardrobeCorrespondence(
        proposal.title,
        proposal.rationale,
        items
      );

      // Reuse-first check: highlight existing owned item before adding to wishlist
      if (ownedMatch && !allowAcquireDespiteOwnedMatch) {
        return {
          ok: true,
          destination: 'TO_ACQUIRE',
          action: 'reused_owned',
          targetRecordId: ownedMatch.id,
          targetChamber: 'Wardrobe (Owned)',
          ownedMatchTitle: ownedMatch.title,
          summary: `Existing owned Wardrobe item "${ownedMatch.title}" already matches this material correspondence — consider reusing or restyling before acquiring new.`,
        };
      }

      // Duplicate wishlist check
      const existingWish = items.find(
        (i) => i.title.toLowerCase() === proposal.title.trim().toLowerCase()
      );
      if (existingWish) {
        return {
          ok: true,
          destination: 'TO_ACQUIRE',
          action: 'linked_existing',
          targetRecordId: existingWish.id,
          targetChamber: 'Thimble / Wardrobe',
          summary: `Linked to existing Wardrobe record "${existingWish.title}".`,
        };
      }

      const newWish: WardrobeItem = {
        id: `w_thimble_${Date.now().toString(36)}`,
        title: proposal.title,
        category: 'Objects & Accessories',
        brandOrMaker: String(proposal.payload.provenance || 'Unverified Maker'),
        status: 'wishlist',
        imageUrl: '',
        materials: proposal.rationale.slice(0, 120),
        silhouette: 'Unspecified',
        color: 'Unspecified',
        wearCount: 0,
        sourceUrl: typeof proposal.payload.url === 'string' ? proposal.payload.url : undefined,
        provenance: `Proposed from Zine "${proposal.originatingZineTitle}" (${proposal.originatingZineId})`,
        researchRefs: [`Originating edition: ${proposal.originatingZineTitle}`],
        visibility: 'private',
        publicationAuthorized: false,
        version: 1,
        createdAt: now,
        updatedAt: now,
      };
      saveWardrobeItemsLocally([newWish, ...items]);
      return {
        ok: true,
        destination: 'TO_ACQUIRE',
        action: 'created',
        targetRecordId: newWish.id,
        targetChamber: 'Thimble / Wardrobe Wishlist',
        summary: `Saved "${newWish.title}" to Thimble wishlist (kept separate from owned items).`,
      };
    }

    case 'TO_LEXICON': {
      const { record } = proposeLexiconTerm(uid, {
        term: String(proposal.payload.term || proposal.title),
        partOfSpeech:
          typeof proposal.payload.partOfSpeech === 'string'
            ? proposal.payload.partOfSpeech
            : undefined,
        externalDefinition: String(proposal.payload.definition || proposal.rationale),
        studioMeaning: String(proposal.payload.usage || proposal.rationale),
        sourceRef: {
          label: `${proposal.originatingZineTitle} (${proposal.originatingZineId})`,
          chamber: 'Semiotics',
        },
      });
      return {
        ok: true,
        destination: 'TO_LEXICON',
        action: 'created',
        targetRecordId: record.id,
        targetChamber: 'Unratified Lexicon',
        summary: `Proposed "${record.term}" to the Unratified Lexicon (awaiting creator adoption).`,
      };
    }

    case 'TO_RESEARCH': {
      const key = `mimi_scry_queue_v1_${uid}`;
      const query = String(proposal.payload.scryQuery || proposal.title);
      try {
        if (typeof localStorage !== 'undefined') {
          const existing: any[] = JSON.parse(localStorage.getItem(key) || '[]');
          const dup = existing.find((q) => String(q.query || '').toLowerCase() === query.toLowerCase());
          if (dup) {
            return {
              ok: true,
              destination: 'TO_RESEARCH',
              action: 'linked_existing',
              targetRecordId: dup.id,
              targetChamber: 'Scry',
              summary: `Linked to existing Scry research inquiry "${query}".`,
            };
          }
          const rec = {
            id: `scry_q_${Date.now().toString(36)}`,
            query,
            topic: proposal.title,
            originatingZineId: proposal.originatingZineId,
            originatingZineTitle: proposal.originatingZineTitle,
            createdAt: now,
          };
          localStorage.setItem(key, JSON.stringify([rec, ...existing]));
          return {
            ok: true,
            destination: 'TO_RESEARCH',
            action: 'queued',
            targetRecordId: rec.id,
            targetChamber: 'Scry',
            summary: `Queued "${query}" for Scry investigation.`,
          };
        }
      } catch {}
      return {
        ok: true,
        destination: 'TO_RESEARCH',
        action: 'queued',
        targetRecordId: proposal.id,
        targetChamber: 'Scry',
        summary: `Prepared Scry inquiry "${query}".`,
      };
    }

    case 'TO_TREATMENT': {
      const existing = getLocalTreatmentRecipes(uid);
      const name = String(proposal.payload.treatmentName || proposal.title);
      const dup = existing.find((t) => t.name.toLowerCase() === name.toLowerCase());
      if (dup) {
        return {
          ok: true,
          destination: 'TO_TREATMENT',
          action: 'linked_existing',
          targetRecordId: dup.id,
          targetChamber: 'Darkroom',
          summary: `Linked to existing Darkroom Treatment "${dup.name}" (${dup.catalogueCode || dup.id}).`,
        };
      }
      const nextCode = `TN-${String(existing.length + 1).padStart(3, '0')}`;
      const directive = String(proposal.payload.directive || proposal.rationale);
      const newTreatment: TreatmentRecipe = {
        id: `tr_semi_${Date.now().toString(36)}`,
        catalogueCode: nextCode,
        name,
        description: `Derived from "${proposal.originatingZineTitle}"`,
        parameters: {},
        version: 1,
        editInstructions: directive,
        editorialCommentary: `Extracted from Semiotic Touchpoints in "${proposal.originatingZineTitle}". Explicit opt-in only.`,
        machineEditSpec: {
          positiveInstructions: directive,
          preservationConstraints: ['Preserve subject composition and structural silhouette.'],
          negativeConstraints: ['Do not reproduce the original source composition literally.'],
          compiledPrompt: directive,
        },
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(
            `mimi_treatment_recipes_v1_${uid}`,
            JSON.stringify([newTreatment, ...existing])
          );
        }
      } catch {}
      return {
        ok: true,
        destination: 'TO_TREATMENT',
        action: 'created',
        targetRecordId: newTreatment.id,
        targetChamber: 'Darkroom',
        summary: `Saved reusable Darkroom Treatment "${name}" (${nextCode} v1). Not auto-applied to future issues.`,
      };
    }

    case 'TO_CURATE': {
      const edits: EditReport[] = getLocalSavedEdits(uid);
      const queueKey = `mimi_edit_proposals_v1_${uid}`;
      const propRec = {
        id: `eprop_${Date.now().toString(36)}`,
        title: proposal.title,
        rationale: proposal.rationale,
        approvalState: 'proposed' as const,
        originatingZineId: proposal.originatingZineId,
        originatingZineTitle: proposal.originatingZineTitle,
        targetEditId: edits[0]?.id,
        createdAt: now,
      };
      try {
        if (typeof localStorage !== 'undefined') {
          const prev = JSON.parse(localStorage.getItem(queueKey) || '[]');
          localStorage.setItem(queueKey, JSON.stringify([propRec, ...prev]));
        }
      } catch {}
      return {
        ok: true,
        destination: 'TO_CURATE',
        action: 'queued',
        targetRecordId: propRec.id,
        targetChamber: 'The Edit',
        summary: `Queued proposed curatorial relationship in The Edit (awaits explicit approval).`,
      };
    }

    case 'TO_MOTIF': {
      const existingMotifs = getLocalConcordanceMotifs(uid);
      const motifTitle = String(proposal.payload.motifTitle || proposal.title);
      const alreadyExists = existingMotifs.some(
        (m) => m.title.toLowerCase() === motifTitle.trim().toLowerCase()
      );
      const { motif, allMotifs, duplicateLinked } = createConcordanceMotif({
        existingMotifs,
        title: motifTitle,
        kind: 'object',
        approvedMeaning: String(proposal.payload.meaning || proposal.rationale),
        approvalState: 'approved',
        originalSource: {
          sourceType: 'previous_zine',
          sourceId: proposal.originatingZineId,
          sourceTitle: proposal.originatingZineTitle,
        },
        firstAppearance: {
          zineId: proposal.originatingZineId,
          zineTitle: proposal.originatingZineTitle,
          timestamp: Date.now(),
          instrument: 'semiotic_touchpoints',
          editorialRole: 'Semiotic specimen introduction',
          transformationType: alreadyExists ? 'callback' : 'introduction',
          referenceVersion: 1,
          origin: 'intentional_callback',
        },
      });
      saveLocalConcordanceMotifs(uid, allMotifs);
      return {
        ok: true,
        destination: 'TO_MOTIF',
        action: duplicateLinked ? 'linked_existing' : 'created',
        targetRecordId: motif.id,
        targetChamber: 'Continuum',
        summary: duplicateLinked
          ? `Recorded new appearance on existing ${motif.motifCode} ("${motif.title}").`
          : `Established ${motif.motifCode} ("${motif.title}") in Continuum Motif Lineage.`,
      };
    }
  }
}
