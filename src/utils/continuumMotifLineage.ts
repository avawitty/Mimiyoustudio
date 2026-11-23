import type {
  ConcordanceMotif,
  ConcordanceSourceType,
  MaterialReferenceInstrument,
  MotifAppearanceRecord,
  MotifKind,
  MotifTransformationType,
  UniversalReference,
} from '../types';
import { buildEntityAlias, createUniversalReference } from './universalReferenceCompiler';

const MOTIF_STORAGE_PREFIX = 'mimi_continuum_motifs_v1_';

export function getLocalConcordanceMotifs(uid = 'ghost_user'): ConcordanceMotif[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(`${MOTIF_STORAGE_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalConcordanceMotifs(
  uid: string,
  motifs: ConcordanceMotif[]
): ConcordanceMotif[] {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(`${MOTIF_STORAGE_PREFIX}${uid}`, JSON.stringify(motifs));
    }
  } catch {}
  return motifs;
}

export function createConcordanceMotif(params: {
  existingMotifs: ConcordanceMotif[];
  title: string;
  kind: MotifKind;
  approvedMeaning: string;
  approvalState?: 'proposed' | 'approved';
  originalSource?: {
    sourceType: ConcordanceSourceType;
    sourceId: string;
    sourceTitle: string;
  };
  firstAppearance?: Omit<MotifAppearanceRecord, 'id'>;
}): { motif: ConcordanceMotif; allMotifs: ConcordanceMotif[]; duplicateLinked: boolean } {
  const {
    existingMotifs,
    title,
    kind,
    approvedMeaning,
    approvalState = 'approved',
    originalSource,
    firstAppearance,
  } = params;

  const cleanTitle = title.trim();
  const normalized = cleanTitle.toLowerCase();
  const existing = existingMotifs.find((m) => m.title.toLowerCase() === normalized);
  const now = new Date().toISOString();

  if (existing) {
    const nextAppearances = [...existing.appearances];
    if (
      firstAppearance &&
      !nextAppearances.some(
        (a) =>
          a.zineId === firstAppearance.zineId &&
          a.transformationType === firstAppearance.transformationType
      )
    ) {
      nextAppearances.push({
        ...firstAppearance,
        id: `mapp_${Date.now().toString(36)}_${nextAppearances.length + 1}`,
      });
    }
    const updated: ConcordanceMotif = {
      ...existing,
      appearances: nextAppearances,
      updatedAt: now,
    };
    const allMotifs = existingMotifs.map((m) => (m.id === existing.id ? updated : m));
    return { motif: updated, allMotifs, duplicateLinked: true };
  }

  const nextNum = existingMotifs.length + 1;
  const motifCode = `MOTIF ${String(nextNum).padStart(3, '0')}`;
  const motif: ConcordanceMotif = {
    id: `motif_${Date.now().toString(36)}_${nextNum}`,
    motifCode,
    title: cleanTitle,
    aliasToken: buildEntityAlias('motif', cleanTitle),
    kind,
    approvalState,
    originalSource,
    approvedMeaning: approvedMeaning.trim() || `Recurring ${kind} across editions.`,
    appearances: firstAppearance
      ? [{ ...firstAppearance, id: `mapp_${Date.now().toString(36)}_1` }]
      : [],
    createdAt: now,
    updatedAt: now,
  };

  return { motif, allMotifs: [motif, ...existingMotifs], duplicateLinked: false };
}

export function recordMotifAppearance(params: {
  existingMotifs: ConcordanceMotif[];
  motifId: string;
  zineId: string;
  zineTitle: string;
  zineSlug?: string;
  instrument: MaterialReferenceInstrument;
  editorialRole: string;
  transformationType: MotifTransformationType;
  referenceVersion?: number;
  origin: 'intentional_callback' | 'ai_detected_similarity';
  notes?: string;
  timestamp?: number;
}): ConcordanceMotif[] {
  const {
    existingMotifs,
    motifId,
    zineId,
    zineTitle,
    zineSlug,
    instrument,
    editorialRole,
    transformationType,
    referenceVersion = 1,
    origin,
    notes,
    timestamp = Date.now(),
  } = params;

  return existingMotifs.map((motif) => {
    if (motif.id !== motifId) return motif;
    const appearance: MotifAppearanceRecord = {
      id: `mapp_${Date.now().toString(36)}_${motif.appearances.length + 1}`,
      zineId,
      zineTitle,
      zineSlug,
      timestamp,
      instrument,
      editorialRole,
      transformationType,
      referenceVersion,
      origin,
      notes,
    };
    return {
      ...motif,
      appearances: [...motif.appearances, appearance],
      updatedAt: new Date().toISOString(),
    };
  });
}

export function approveOrProposeMotif(
  existingMotifs: ConcordanceMotif[],
  motifId: string,
  approvalState: 'proposed' | 'approved'
): ConcordanceMotif[] {
  return existingMotifs.map((m) =>
    m.id === motifId
      ? { ...m, approvalState, updatedAt: new Date().toISOString() }
      : m
  );
}

/**
 * Builds a Studio UniversalReference to deliberately reference, echo, reinterpret,
 * or conclude an established Continuum Motif in a new Zine edition.
 */
export function createMotifStudioCallbackReference(
  motif: ConcordanceMotif,
  action: 'reference' | 'echo' | 'reinterpret' | 'conclude'
): { reference: UniversalReference; promptSeed: string } {
  const reference = createUniversalReference({
    sourceType: 'motif',
    sourceId: motif.id,
    sourceVersion: Math.max(1, motif.appearances.length),
    displayLabel: `${motif.motifCode} · ${motif.title}`,
    aliasToken: motif.aliasToken,
    intent: action === 'reinterpret' ? 'semiotic' : 'narrative',
    fidelity: action === 'reference' ? 'literal' : 'interpretive',
    authorizedFields: ['metadata', 'directives'],
    targetInstruments: ['threshold', 'acts', 'conclusion', 'continuum'],
    publicationPermission: true,
    motifAction: action,
  });

  const actionVerbs: Record<typeof action, string> = {
    reference: `Reintroduce ${motif.aliasToken} (${motif.title}) in a new editorial context while preserving its origin lineage.`,
    echo: `Echo ${motif.aliasToken} (${motif.title}) as a structural rhyme across this edition.`,
    reinterpret: `Reinterpret ${motif.aliasToken} (${motif.title}) by mutating its previous meaning ("${motif.approvedMeaning}").`,
    conclude: `Bring ${motif.aliasToken} (${motif.title}) to an intentional thematic conclusion across Continuum.`,
  };

  return { reference, promptSeed: actionVerbs[action] };
}
