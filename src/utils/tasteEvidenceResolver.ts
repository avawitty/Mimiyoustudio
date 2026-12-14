/**
 * MIMI.YOU — Fail-Closed Taste Evidence Resolver
 *
 * Revalidates every supporting reference against CURRENT permissions,
 * ownership, consent, exclusions, and revocations before displaying
 * inside an Evidence Drawer ("Why this?") or passing into Scry.
 */

import type { MimiIntelligenceObject } from '../types/mimiIntelligence';
import type {
  AestheticObservation,
  AestheticObservationEvidenceRef,
  MimiSuggestion,
} from '../types/aestheticIntelligence';
import {
  evaluateMioEligibility,
  isDemoOrFixtureRecord,
  loadActiveSuppressions,
  loadRevokedEvidenceIds,
  normalizeCanonicalKey,
} from './intelligencePrivacy';

export interface ResolvedEvidenceEntry {
  id: string;
  kind: AestheticObservationEvidenceRef['kind'];
  label: string;
  chamber: string;
  projectId?: string;
  createdAt?: string;
  approvalStatus: 'confirmed' | 'approved' | 'proposed' | 'project_only';
  excerpt?: string;
}

export interface ResolvedEvidenceBundle {
  validEntries: ResolvedEvidenceEntry[];
  excludedCount: number;
  revokedCount: number;
  isStillSupported: boolean;
  projectsRepresented: string[];
  chambersRepresented: string[];
  memoryScopeLabel: string;
  rationale: string;
}

export interface EvidenceLookupSources {
  ownerId: string;
  mios?: MimiIntelligenceObject[];
  pocketItems?: Array<{
    id: string;
    userId?: string;
    savedAt?: number;
    content?: { zineTitle?: string; prompt?: string; scriptHeadline?: string; omenText?: string };
    isDemoSample?: boolean;
  }>;
  zines?: Array<{
    id: string;
    userId?: string;
    title: string;
    timestamp?: number;
    isDemoSample?: boolean;
  }>;
  tasteNodes?: Array<{
    id: string;
    ownerId?: string;
    label: string;
    sourceChamber?: string;
    approvalState?: string;
    createdAt?: number;
    isDemoSample?: boolean;
  }>;
  excludedKeys?: Set<string>;
}

/**
 * Resolves and revalidates all evidence references backing an observation or suggestion.
 * Any revoked, deleted, rejected, demo, unconsented, or cross-owner item is stripped.
 */
export function resolveAndRevalidateEvidence(
  target: Pick<
    AestheticObservation,
    'ownerId' | 'evidenceIds' | 'sourceMioIds' | 'evidenceRefs' | 'scope' | 'status' | 'summary'
  > | Pick<
    MimiSuggestion,
    'ownerId' | 'evidenceIds' | 'sourceMioIds' | 'scope' | 'rationale'
  >,
  sources: EvidenceLookupSources
): ResolvedEvidenceBundle {
  const { ownerId, mios = [], pocketItems = [], zines = [], tasteNodes = [], excludedKeys } = sources;

  if (!ownerId || target.ownerId !== ownerId) {
    return {
      validEntries: [],
      excludedCount: target.evidenceIds.length,
      revokedCount: 0,
      isStillSupported: false,
      projectsRepresented: [],
      chambersRepresented: [],
      memoryScopeLabel: 'Unavailable',
      rationale: 'Evidence belongs to a different account scope.',
    };
  }

  const revokedIds = loadRevokedEvidenceIds(ownerId);
  const suppressions = loadActiveSuppressions(ownerId);
  const mergedExclusions = new Set<string>(excludedKeys ? Array.from(excludedKeys) : []);
  for (const sup of suppressions) {
    if (!sup.expiresAt) {
      mergedExclusions.add(sup.targetKey);
      mergedExclusions.add(normalizeCanonicalKey(sup.label));
    }
  }

  const mioById = new Map(mios.map((m) => [m.id, m]));
  const pocketById = new Map(pocketItems.map((p) => [p.id, p]));
  const zineById = new Map(zines.map((z) => [z.id, z]));
  const nodeById = new Map(tasteNodes.map((n) => [n.id, n]));
  const refById = new Map(
    (('evidenceRefs' in target && target.evidenceRefs) ? target.evidenceRefs : []).map((r) => [r.id, r])
  );

  const allRequestedIds = Array.from(
    new Set([...(target.evidenceIds || []), ...(target.sourceMioIds || [])])
  );

  const validEntries: ResolvedEvidenceEntry[] = [];
  let excludedCount = 0;
  let revokedCount = 0;

  for (const id of allRequestedIds) {
    if (!id) continue;
    if (revokedIds.has(id)) {
      revokedCount += 1;
      continue;
    }
    if (mergedExclusions.has(id) || mergedExclusions.has(normalizeCanonicalKey(id))) {
      excludedCount += 1;
      continue;
    }

    // 1. Check MIO store first with full fail-closed eligibility
    const mio = mioById.get(id);
    if (mio) {
      const elig = evaluateMioEligibility(mio, {
        ownerId,
        requireReuseConsent: true,
        includePending: true,
        excludedKeys: mergedExclusions,
        revokedIds,
      });
      if (!elig.eligible) {
        if (elig.reason?.includes('revoked') || elig.reason === 'lifecycle_archived' || elig.reason === 'lifecycle_deleted') {
          revokedCount += 1;
        } else {
          excludedCount += 1;
        }
        continue;
      }
      const structured = (mio.content?.structured || {}) as Record<string, unknown>;
      validEntries.push({
        id: mio.id,
        kind: 'mio',
        label:
          (typeof structured.title === 'string' && structured.title) ||
          (mio.content?.text || '').slice(0, 72) ||
          'Creator note',
        chamber:
          (typeof structured.chamberOrigin === 'string' && structured.chamberOrigin) ||
          'MIO Memory',
        projectId:
          typeof structured.projectId === 'string' ? structured.projectId : undefined,
        createdAt: mio.updatedAt || mio.provenance?.createdAt,
        approvalStatus:
          mio.lifecycle === 'approved'
            ? mio.memoryScope === 'taste'
              ? 'confirmed'
              : 'approved'
            : 'proposed',
        excerpt: mio.content?.text?.slice(0, 140),
      });
      continue;
    }

    // 2. Pocket item
    const pocket = pocketById.get(id);
    if (pocket) {
      if (
        (pocket.userId && pocket.userId !== ownerId) ||
        isDemoOrFixtureRecord({ id: pocket.id, isDemoSample: pocket.isDemoSample, ownerId: pocket.userId })
      ) {
        excludedCount += 1;
        continue;
      }
      const label =
        pocket.content?.zineTitle ||
        pocket.content?.scriptHeadline ||
        pocket.content?.prompt?.slice(0, 64) ||
        'Pocket reference';
      if (mergedExclusions.has(normalizeCanonicalKey(label))) {
        excludedCount += 1;
        continue;
      }
      validEntries.push({
        id: pocket.id,
        kind: 'pocket',
        label,
        chamber: 'Pocket',
        createdAt: pocket.savedAt ? new Date(pocket.savedAt).toISOString() : undefined,
        approvalStatus: 'approved',
        excerpt: pocket.content?.prompt?.slice(0, 140),
      });
      continue;
    }

    // 3. Zine / Studio issue
    const zine = zineById.get(id);
    if (zine) {
      if (
        (zine.userId && zine.userId !== ownerId) ||
        isDemoOrFixtureRecord({ id: zine.id, isDemoSample: zine.isDemoSample, ownerId: zine.userId })
      ) {
        excludedCount += 1;
        continue;
      }
      if (mergedExclusions.has(normalizeCanonicalKey(zine.title))) {
        excludedCount += 1;
        continue;
      }
      validEntries.push({
        id: zine.id,
        kind: 'zine',
        label: zine.title,
        chamber: 'Studio',
        projectId: zine.id,
        createdAt: zine.timestamp ? new Date(zine.timestamp).toISOString() : undefined,
        approvalStatus: 'approved',
      });
      continue;
    }

    // 4. Taste Graph node
    const node = nodeById.get(id);
    if (node) {
      if (
        (node.ownerId && node.ownerId !== ownerId) ||
        node.approvalState === 'rejected' ||
        isDemoOrFixtureRecord({ id: node.id, isDemoSample: node.isDemoSample, ownerId: node.ownerId })
      ) {
        excludedCount += 1;
        continue;
      }
      if (mergedExclusions.has(normalizeCanonicalKey(node.label))) {
        excludedCount += 1;
        continue;
      }
      validEntries.push({
        id: node.id,
        kind: 'taste_node',
        label: node.label,
        chamber: node.sourceChamber || 'Taste Graph',
        createdAt: node.createdAt ? new Date(node.createdAt).toISOString() : undefined,
        approvalStatus:
          node.approvalState === 'approved' || node.approvalState === 'applied'
            ? 'confirmed'
            : 'proposed',
      });
      continue;
    }

    // 5. Fallback to embedded EvidenceRef ONLY if it is not a revoked MIO ID and not excluded
    const ref = refById.get(id);
    if (ref) {
      const isMissingMio = ref.kind === 'mio' && mios.length > 0;
      if (
        isMissingMio ||
        ref.approvalState === 'rejected' ||
        ref.approvalState === 'revoked' ||
        mergedExclusions.has(normalizeCanonicalKey(ref.label))
      ) {
        excludedCount += 1;
        continue;
      }
      validEntries.push({
        id: ref.id,
        kind: ref.kind,
        label: ref.label,
        chamber: ref.chamber || 'Archive',
        projectId: ref.projectId,
        createdAt: ref.createdAt,
        approvalStatus:
          ref.approvalState === 'confirmed'
            ? 'confirmed'
            : ref.approvalState === 'approved' || ref.approvalState === 'applied'
            ? 'approved'
            : 'proposed',
      });
    } else {
      // Evidence ID no longer exists in any live store — fail closed
      excludedCount += 1;
    }
  }

  const projectsRepresented = Array.from(
    new Set(validEntries.map((e) => e.projectId).filter((p): p is string => Boolean(p)))
  );
  const chambersRepresented = Array.from(
    new Set(validEntries.map((e) => e.chamber).filter(Boolean))
  );

  const memoryScopeLabel =
    target.scope === 'personal'
      ? 'Personal taste (confirmed across projects)'
      : target.scope === 'session'
      ? 'Current session only'
      : 'Project context (kept separate from personal taste)';

  const rationale =
    'rationale' in target
      ? target.rationale
      : target.summary;

  return {
    validEntries,
    excludedCount,
    revokedCount,
    isStillSupported: validEntries.length > 0,
    projectsRepresented,
    chambersRepresented,
    memoryScopeLabel,
    rationale,
  };
}
