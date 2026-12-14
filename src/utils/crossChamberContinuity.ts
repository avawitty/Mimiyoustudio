import type {
  PocketItem,
  PublicationEditionManifest,
  PublicationVisibility,
  TailorCalibrationInput,
  ZineMetadata,
} from '../types';
import type { MimiIntelligenceObject } from '../types/mimiIntelligence';
import type { AestheticObservation } from '../types/aestheticIntelligence';
import type { EditorialBatonPacket } from './editorialBaton';
import type { EditorialPresentation } from './editorialPresentation';
import { derivePresentationFromTailorCalibration } from './editorialPresentation';
import type { PublicApertureReport } from './publicAperture';

/**
 * Mimi::you Cross-Chamber Intelligence & Continuity Contracts (MIMI-04)
 * Unifies provenance, governance, and continuity across existing chambers
 * (Scribe, Taste Graph, Tailor, Pocket, Darkroom, Continuum, Aesthetic Dossier)
 * without introducing duplicate stores or unnecessary navigation destinations.
 */

export type ProvenanceLayer =
  | 'observed_input'
  | 'inferred_interpretation'
  | 'authored_output';

export type ContinuityDecisionAction =
  | 'approve'
  | 'correct'
  | 'reject'
  | 'revoke';

export type ContinuityChamberOrigin =
  | 'scribe'
  | 'taste_graph'
  | 'tailor'
  | 'pocket'
  | 'darkroom'
  | 'continuum'
  | 'dossier'
  | 'studio';

export interface EvidenceLedgerEntry {
  id: string;
  ownerId: string;
  originChamber: ContinuityChamberOrigin;
  provenanceLayer: ProvenanceLayer;
  title: string;
  content: string;
  sourceUri?: string;
  decisionStatus: 'pending' | 'approved' | 'corrected' | 'rejected' | 'revoked';
  confidence?: number;
  updatedAt: string;
  decisionNote?: string;
  isDemoSample?: boolean;
}

export interface EditionRegisterEntry {
  editionId: string;
  zineId: string;
  slug: string;
  title: string;
  revisionNumber: number;
  visibility: PublicationVisibility;
  isPersisted: boolean;
  canonicalUrl: string | null;
  presentationPreset: EditorialPresentation['preset'];
  readingMode: EditorialPresentation['readingMode'];
  updatedAt: string;
}

export interface ExposureLedgerEntry {
  id: string;
  editionId: string;
  slug: string;
  surface: 'proscenium_public' | 'embed_frame' | 'semantic_jsonld' | 'print_export';
  visibility: PublicationVisibility;
  disclosedSourceCount: number;
  withheldPrivateCount: number;
  redactedCategories: string[];
  exposedAt: string;
  revokedAt?: string;
  revocationReason?: string;
}

export interface CompiledContinuityBuildBrief {
  schemaVersion: 1;
  ownerId: string;
  compiledAt: string;
  presentationDefault: EditorialPresentation;
  approvedObservations: EvidenceLedgerEntry[];
  approvedInterpretations: EvidenceLedgerEntry[];
  authoredDirectives: EvidenceLedgerEntry[];
  excludedEntryIds: string[];
  activePocketBatonSourceIds: string[];
  tasteAnchors: string[];
  negativeBoundaries: string[];
  summary: string;
}

const EDITION_REGISTER_PREFIX = 'mimi_edition_register_v1:';
const EXPOSURE_LEDGER_PREFIX = 'mimi_exposure_ledger_v1:';

export function mapMioToEvidenceEntry(mio: MimiIntelligenceObject): EvidenceLedgerEntry {
  const provenanceLayer: ProvenanceLayer =
    mio.epistemicStatus === 'observation'
      ? 'observed_input'
      : mio.epistemicStatus === 'interpretation'
      ? 'inferred_interpretation'
      : 'authored_output';

  const originChamber: ContinuityChamberOrigin =
    mio.type === 'source'
      ? 'pocket'
      : mio.type === 'motif' || mio.type === 'insight'
      ? 'taste_graph'
      : mio.type === 'memory'
      ? 'tailor'
      : mio.type === 'artifact'
      ? 'continuum'
      : mio.type === 'research'
      ? 'dossier'
      : 'studio';

  const decisionStatus: EvidenceLedgerEntry['decisionStatus'] =
    mio.lifecycle === 'approved'
      ? 'approved'
      : mio.lifecycle === 'rejected'
      ? 'rejected'
      : mio.lifecycle === 'archived' || mio.consent?.allowReuse === false
      ? 'revoked'
      : 'pending';

  return {
    id: mio.id,
    ownerId: mio.ownerId,
    originChamber,
    provenanceLayer,
    title: mio.content.citations?.[0]?.title || `${mio.type.replace('_', ' ')} · v${mio.version}`,
    content: mio.content.text || '',
    sourceUri: mio.content.citations?.[0]?.uri,
    decisionStatus,
    confidence: mio.confidence,
    updatedAt: mio.updatedAt || mio.provenance.createdAt,
    isDemoSample: mio.isDemoSample,
  };
}

export function mapPocketItemToEvidenceEntry(item: PocketItem): EvidenceLedgerEntry {
  const isRevoked = Boolean(item.archived);
  const title =
    item.content.zineTitle ||
    item.content.plateHeadline ||
    item.content.scriptHeadline ||
    'Pocket Specimen';
  const content =
    item.content.prompt ||
    item.content.omenText ||
    item.content.scriptBody ||
    title;
  return {
    id: item.id,
    ownerId: item.userId || 'ghost_user',
    originChamber: 'pocket',
    provenanceLayer: 'observed_input',
    title,
    content,
    sourceUri: item.content.imageUrl || item.content.coverImageUrl,
    decisionStatus: isRevoked ? 'revoked' : 'approved',
    updatedAt: new Date(item.savedAt || Date.now()).toISOString(),
  };
}

/**
 * Applies an explicit creator governance decision (approve, correct, reject, revoke)
 * to an EvidenceLedgerEntry. Rejected and revoked entries are immediately disqualified
 * from Build Brief compilation.
 */
export function applyEvidenceDecision(
  entry: EvidenceLedgerEntry,
  action: ContinuityDecisionAction,
  options?: { correctedContent?: string; note?: string }
): EvidenceLedgerEntry {
  const now = new Date().toISOString();
  if (action === 'approve') {
    return {
      ...entry,
      decisionStatus: 'approved',
      decisionNote: options?.note || entry.decisionNote,
      updatedAt: now,
    };
  }
  if (action === 'correct') {
    return {
      ...entry,
      provenanceLayer: 'authored_output',
      content:
        typeof options?.correctedContent === 'string' && options.correctedContent.trim()
          ? options.correctedContent.trim()
          : entry.content,
      decisionStatus: 'corrected',
      decisionNote: options?.note || 'Corrected by creator',
      updatedAt: now,
    };
  }
  if (action === 'reject') {
    return {
      ...entry,
      decisionStatus: 'rejected',
      decisionNote: options?.note || 'Rejected by creator',
      updatedAt: now,
    };
  }
  return {
    ...entry,
    decisionStatus: 'revoked',
    decisionNote: options?.note || 'Consent revoked by creator',
    updatedAt: now,
  };
}

/**
 * Build Brief Compiler: unifies Tailor defaults, approved Taste Graph / MIO evidence,
 * active Editorial Baton grants, and negative boundaries into one inspectable contract.
 * Strictly excludes demo samples, pending unapproved interpretations, rejected entries,
 * and revoked items.
 */
export function compileContinuityBuildBrief(params: {
  ownerId: string;
  tailorCalibration?: TailorCalibrationInput | null;
  evidenceEntries?: EvidenceLedgerEntry[];
  mios?: MimiIntelligenceObject[];
  aestheticObservations?: AestheticObservation[];
  pocketBaton?: EditorialBatonPacket | null;
  revokedIds?: string[];
}): CompiledContinuityBuildBrief {
  const ownerId = params.ownerId || 'ghost_user';
  const revokedSet = new Set(params.revokedIds || []);
  const presentationDefault = derivePresentationFromTailorCalibration(params.tailorCalibration);

  const combinedEntries: EvidenceLedgerEntry[] = [
    ...(params.evidenceEntries || []),
    ...(params.mios || []).map(mapMioToEvidenceEntry),
  ];

  const deduped = new Map<string, EvidenceLedgerEntry>();
  for (const entry of combinedEntries) {
    if (!entry || !entry.id) continue;
    deduped.set(entry.id, entry);
  }

  const approvedObservations: EvidenceLedgerEntry[] = [];
  const approvedInterpretations: EvidenceLedgerEntry[] = [];
  const authoredDirectives: EvidenceLedgerEntry[] = [];
  const excludedEntryIds: string[] = [];

  for (const entry of deduped.values()) {
    const isOwnerMatch = !entry.ownerId || entry.ownerId === ownerId;
    const isEligibleStatus =
      entry.decisionStatus === 'approved' || entry.decisionStatus === 'corrected';
    if (
      entry.isDemoSample ||
      !isOwnerMatch ||
      revokedSet.has(entry.id) ||
      !isEligibleStatus
    ) {
      excludedEntryIds.push(entry.id);
      continue;
    }

    if (entry.provenanceLayer === 'observed_input') {
      approvedObservations.push(entry);
    } else if (entry.provenanceLayer === 'inferred_interpretation') {
      approvedInterpretations.push(entry);
    } else {
      authoredDirectives.push(entry);
    }
  }

  const activePocketBatonSourceIds = (params.pocketBaton?.grants || [])
    .filter(
      (g) =>
        g.approvedBy === ownerId &&
        !revokedSet.has(g.sourceId) &&
        !(params.pocketBaton?.excludedSourceIds || []).includes(g.sourceId)
    )
    .map((g) => g.sourceId);

  const confirmedPersonalObservationLabels: string[] = [];
  for (const obs of params.aestheticObservations || []) {
    if (!obs || !obs.id) continue;
    const isOwnerMatch = obs.ownerId === ownerId;
    const isConfirmedPersonal =
      (obs.status === 'confirmed' || obs.status === 'corrected') &&
      obs.scope === 'personal' &&
      !revokedSet.has(obs.id) &&
      !obs.sourceMioIds.some((id) => revokedSet.has(id));

    if (!isOwnerMatch || !isConfirmedPersonal) {
      excludedEntryIds.push(obs.id);
      continue;
    }

    const label = obs.correctedLabel || obs.label;
    confirmedPersonalObservationLabels.push(label);
    authoredDirectives.push({
      id: obs.id,
      ownerId: obs.ownerId,
      originChamber: 'taste_graph',
      provenanceLayer: 'authored_output',
      title: label,
      content: obs.correctedSummary || obs.summary,
      decisionStatus: obs.status === 'corrected' ? 'corrected' : 'approved',
      updatedAt: obs.updatedAt,
    });
  }

  const tasteAnchors = Array.from(
    new Set([
      ...(params.tailorCalibration?.visualVocabulary || []),
      ...(params.tailorCalibration?.culturalLineage || []),
      ...confirmedPersonalObservationLabels,
    ])
  ).slice(0, 12);

  const negativeBoundaries = Array.from(
    new Set(params.tailorCalibration?.creativeBoundaries || [])
  ).slice(0, 10);

  const summary = `${presentationDefault.preset} (${presentationDefault.typography}) · ${approvedObservations.length} observed · ${approvedInterpretations.length} approved interpretations · ${authoredDirectives.length} authored directives · ${activePocketBatonSourceIds.length} baton grants`;

  return {
    schemaVersion: 1,
    ownerId,
    compiledAt: new Date().toISOString(),
    presentationDefault,
    approvedObservations,
    approvedInterpretations,
    authoredDirectives,
    excludedEntryIds,
    activePocketBatonSourceIds,
    tasteAnchors,
    negativeBoundaries,
    summary,
  };
}

export function buildEditionRegisterEntry(
  zine: ZineMetadata,
  manifest?: PublicationEditionManifest | null,
  isPersisted = false
): EditionRegisterEntry {
  const visibility: PublicationVisibility =
    manifest?.visibility || zine.visibility || (zine.isPublic ? 'public' : 'private');
  const slug = manifest?.slug || zine.slug || zine.id;
  const presentation = derivePresentationFromTailorCalibration({
    editorialPresentation:
      manifest?.editorialPresentation ||
      zine.editorialPresentation ||
      zine.content?.editorialPresentation,
  });

  return {
    editionId: manifest?.editionId || zine.id,
    zineId: zine.id,
    slug,
    title: manifest?.title || zine.title,
    revisionNumber: manifest?.revisionNumber || zine.revisionNumber || 1,
    visibility,
    isPersisted,
    canonicalUrl:
      visibility === 'public' && isPersisted
        ? `https://www.mimi.you/z/${slug}`
        : null,
    presentationPreset: presentation.preset,
    readingMode: presentation.readingMode,
    updatedAt: new Date().toISOString(),
  };
}

export function recordEditionRegisterEntry(
  ownerId: string,
  entry: EditionRegisterEntry
): EditionRegisterEntry[] {
  const list = listEditionRegisterEntries(ownerId).filter(
    (item) => item.editionId !== entry.editionId
  );
  const next = [entry, ...list].slice(0, 100);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem(
        `${EDITION_REGISTER_PREFIX}${ownerId || 'ghost_user'}`,
        JSON.stringify(next)
      );
    }
  } catch {
    // ignore storage fallback
  }
  return next;
}

export function listEditionRegisterEntries(ownerId = 'ghost_user'): EditionRegisterEntry[] {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = localStorage.getItem(`${EDITION_REGISTER_PREFIX}${ownerId || 'ghost_user'}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      }
    }
  } catch {
    // ignore storage fallback
  }
  return [];
}

export function recordExposureEvent(
  ownerId: string,
  params: {
    editionId: string;
    slug: string;
    surface: ExposureLedgerEntry['surface'];
    visibility: PublicationVisibility;
    apertureReport?: PublicApertureReport | null;
  }
): ExposureLedgerEntry {
  const entry: ExposureLedgerEntry = {
    id: `exp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    editionId: params.editionId,
    slug: params.slug,
    surface: params.surface,
    visibility: params.visibility,
    disclosedSourceCount: params.apertureReport?.disclosedSourcesCount ?? 0,
    withheldPrivateCount: params.apertureReport?.withheldPrivateItemsCount ?? 0,
    redactedCategories: params.apertureReport?.redactedCategories ?? [],
    exposedAt: new Date().toISOString(),
  };
  const current = listExposureLedgerEntries(ownerId);
  const next = [entry, ...current].slice(0, 120);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem(
        `${EXPOSURE_LEDGER_PREFIX}${ownerId || 'ghost_user'}`,
        JSON.stringify(next)
      );
    }
  } catch {
    // ignore storage fallback
  }
  return entry;
}

export function revokeExposureForEdition(
  ownerId: string,
  editionId: string,
  reason = 'Creator withdrew edition from public exposure'
): ExposureLedgerEntry[] {
  const now = new Date().toISOString();
  const next = listExposureLedgerEntries(ownerId).map((entry) =>
    entry.editionId === editionId && !entry.revokedAt
      ? { ...entry, revokedAt: now, revocationReason: reason }
      : entry
  );
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem(
        `${EXPOSURE_LEDGER_PREFIX}${ownerId || 'ghost_user'}`,
        JSON.stringify(next)
      );
    }
  } catch {
    // ignore storage fallback
  }
  return next;
}

export function listExposureLedgerEntries(ownerId = 'ghost_user'): ExposureLedgerEntry[] {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = localStorage.getItem(`${EXPOSURE_LEDGER_PREFIX}${ownerId || 'ghost_user'}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      }
    }
  } catch {
    // ignore storage fallback
  }
  return [];
}
