/**
 * MIMI.YOU — Suggestion Feedback, Suppression & Memory Correction Service
 *
 * Implements creator feedback actions with full sovereignty:
 * - confirm:      "This feels like me" -> confirms personal taste observation
 * - project_only: "Just for this project" -> scopes observation to current project
 * - explore:      "Explore further" -> opens Scry with structured inquiry context
 * - dismiss:      "Not right now" -> 7-day cooldown on that observation/motif
 * - correct:      "Not quite" -> creator-authored correction supersedes interpretation
 * - suppress:     "Don't suggest this again" -> permanent exclusion / suppression
 * - revoke:       "Forget this" -> revokes backing MIOs & invalidates all derived caches
 */

import type {
  AestheticObservation,
  FeedbackAction,
  ObservationScope,
  SuggestionFeedback,
  SuggestionSuppression,
} from '../types/aestheticIntelligence';
import {
  emitIntelligenceInvalidated,
  getIntelligenceStorageKeys,
  loadActiveSuppressions,
  normalizeCanonicalKey,
  readOwnerScopedJson,
  recordRevokedEvidenceIds,
  writeOwnerScopedJson,
} from '../utils/intelligencePrivacy';
import { SEVEN_DAYS_MS } from '../utils/suggestionEligibility';
import { mimiIntelligenceService } from './mimiIntelligenceService';

export interface RecordFeedbackParams {
  ownerId: string;
  suggestionId: string;
  observation?: AestheticObservation;
  observationId?: string;
  label?: string;
  sourceMioIds?: string[];
  action: FeedbackAction;
  correctedText?: string;
  correctedScope?: ObservationScope;
  note?: string;
  projectId?: string;
  nowMs?: number;
}

export interface RecordFeedbackResult {
  feedback: SuggestionFeedback;
  updatedObservation?: AestheticObservation;
  suppression?: SuggestionSuppression;
  revokedMioIds: string[];
}

export function loadPersistedObservations(ownerId: string): AestheticObservation[] {
  const keys = getIntelligenceStorageKeys(ownerId);
  const raw = readOwnerScopedJson<AestheticObservation[]>(keys.observations, []);
  return Array.isArray(raw) ? raw.filter((o) => o && o.ownerId === ownerId) : [];
}

export function savePersistedObservations(
  ownerId: string,
  observations: AestheticObservation[]
): void {
  const clean = observations.filter((o) => o && o.ownerId === ownerId);
  writeOwnerScopedJson(getIntelligenceStorageKeys(ownerId).observations, clean);
}

export function loadSuggestionFeedbackHistory(ownerId: string): SuggestionFeedback[] {
  const keys = getIntelligenceStorageKeys(ownerId);
  const raw = readOwnerScopedJson<SuggestionFeedback[]>(keys.feedback, []);
  return Array.isArray(raw) ? raw.filter((f) => f && f.ownerId === ownerId) : [];
}

export function loadAllSuppressions(ownerId: string): SuggestionSuppression[] {
  const keys = getIntelligenceStorageKeys(ownerId);
  const raw = readOwnerScopedJson<SuggestionSuppression[]>(keys.suppressions, []);
  return Array.isArray(raw) ? raw.filter((s) => s && s.ownerId === ownerId) : [];
}

export function removeSuppression(ownerId: string, suppressionId: string): SuggestionSuppression[] {
  const all = loadAllSuppressions(ownerId).filter((s) => s.id !== suppressionId);
  writeOwnerScopedJson(getIntelligenceStorageKeys(ownerId).suppressions, all);
  emitIntelligenceInvalidated(ownerId, 'suppression_removed', [suppressionId]);
  return all;
}

export function getActiveSuppressionsForOwner(
  ownerId: string,
  nowMs: number = Date.now()
): SuggestionSuppression[] {
  return loadActiveSuppressions(ownerId, nowMs);
}

/**
 * Records a creator feedback gesture and applies all state mutations atomically
 * within the owner's isolated storage scope.
 */
export async function recordSuggestionFeedback(
  params: RecordFeedbackParams
): Promise<RecordFeedbackResult> {
  const {
    ownerId,
    suggestionId,
    observation,
    action,
    correctedText,
    correctedScope,
    note,
    projectId,
    nowMs = Date.now(),
  } = params;

  const nowIso = new Date(nowMs).toISOString();
  const obsId = params.observationId || observation?.id;
  const label = (params.label || observation?.correctedLabel || observation?.label || 'Observation').trim();

  // 1. Append feedback ledger entry
  const feedback: SuggestionFeedback = {
    id: `fb_${nowMs}_${Math.random().toString(36).slice(2, 7)}`,
    ownerId,
    suggestionId,
    observationId: obsId,
    action,
    correctedText: correctedText?.trim() || undefined,
    correctedScope,
    note: note?.trim() || undefined,
    createdAt: nowIso,
  };

  const feedbackHistory = loadSuggestionFeedbackHistory(ownerId);
  feedbackHistory.unshift(feedback);
  writeOwnerScopedJson(
    getIntelligenceStorageKeys(ownerId).feedback,
    feedbackHistory.slice(0, 200)
  );

  // 2. Upsert observation state override
  const persistedObs = loadPersistedObservations(ownerId);
  const existingIdx = obsId ? persistedObs.findIndex((o) => o.id === obsId) : -1;
  let updatedObservation: AestheticObservation | undefined =
    existingIdx >= 0 ? { ...persistedObs[existingIdx] } : observation ? { ...observation } : undefined;

  let suppression: SuggestionSuppression | undefined;
  const revokedMioIds: string[] = [];

  if (action === 'confirm') {
    if (updatedObservation) {
      updatedObservation = {
        ...updatedObservation,
        status: 'confirmed',
        scope: 'personal',
        evidenceStrengthLabel: 'Confirmed by you',
        evidenceStrengthScore: 0.95,
        confidence: 0.95,
        dismissedUntil: undefined,
        updatedAt: nowIso,
      };
    }
  } else if (action === 'project_only') {
    if (updatedObservation) {
      updatedObservation = {
        ...updatedObservation,
        status: 'confirmed',
        scope: 'project',
        projectId: projectId || updatedObservation.projectId,
        dismissedUntil: undefined,
        updatedAt: nowIso,
      };
    }
  } else if (action === 'correct') {
    const cleanCorrection = (correctedText || '').trim();
    if (updatedObservation) {
      updatedObservation = {
        ...updatedObservation,
        status: 'corrected',
        correctedLabel: cleanCorrection || updatedObservation.label,
        correctedSummary: note?.trim() || updatedObservation.summary,
        scope: correctedScope || updatedObservation.scope,
        evidenceStrengthLabel: 'Confirmed by you',
        evidenceStrengthScore: 0.95,
        confidence: 0.95,
        dismissedUntil: undefined,
        updatedAt: nowIso,
      };
    }
  } else if (action === 'dismiss') {
    const cooldownIso = new Date(nowMs + SEVEN_DAYS_MS).toISOString();
    if (updatedObservation) {
      updatedObservation = {
        ...updatedObservation,
        status: 'dismissed',
        dismissedUntil: cooldownIso,
        updatedAt: nowIso,
      };
    }
    suppression = {
      id: `sup_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
      ownerId,
      targetType: obsId ? 'observation' : 'suggestion',
      targetKey: obsId || suggestionId,
      label,
      reason: note || 'Dismissed for 7 days',
      expiresAt: cooldownIso,
      createdAt: nowIso,
    };
  } else if (action === 'suppress') {
    if (updatedObservation) {
      updatedObservation = {
        ...updatedObservation,
        status: 'suppressed',
        updatedAt: nowIso,
      };
    }
    suppression = {
      id: `sup_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
      ownerId,
      targetType: 'motif',
      targetKey: obsId || normalizeCanonicalKey(label) || suggestionId,
      label,
      reason: note || 'Creator requested not to suggest this again',
      createdAt: nowIso,
    };
  } else if (action === 'revoke') {
    if (updatedObservation) {
      updatedObservation = {
        ...updatedObservation,
        status: 'revoked',
        updatedAt: nowIso,
      };
    }
    const targetMioIds = Array.from(
      new Set([
        ...(params.sourceMioIds || []),
        ...(updatedObservation?.sourceMioIds || []),
      ])
    ).filter(Boolean);

    if (targetMioIds.length > 0) {
      mimiIntelligenceService.setActiveOwner(ownerId);
      for (const mioId of targetMioIds) {
        try {
          await mimiIntelligenceService.revokeMio(
            mioId,
            note || 'Creator chose "Forget this" on derived aesthetic observation.'
          );
          revokedMioIds.push(mioId);
        } catch {
          // Even if MIO is already deleted or external, record ID in revocation registry
          revokedMioIds.push(mioId);
        }
      }
    }

    const idsToRevoke = Array.from(
      new Set([
        ...revokedMioIds,
        ...(updatedObservation?.evidenceIds || []),
        ...(obsId ? [obsId] : []),
      ])
    );
    if (idsToRevoke.length > 0) {
      recordRevokedEvidenceIds(ownerId, idsToRevoke, note || 'Creator revoked observation');
    }

    suppression = {
      id: `sup_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
      ownerId,
      targetType: 'observation',
      targetKey: obsId || normalizeCanonicalKey(label) || suggestionId,
      label,
      reason: note || 'Revoked and forgotten by creator',
      createdAt: nowIso,
    };
  }

  if (updatedObservation) {
    if (existingIdx >= 0) {
      persistedObs[existingIdx] = updatedObservation;
    } else {
      persistedObs.unshift(updatedObservation);
    }
    savePersistedObservations(ownerId, persistedObs);
  }

  if (suppression) {
    const allSup = loadAllSuppressions(ownerId).filter(
      (s) => s.targetKey !== suppression!.targetKey
    );
    allSup.unshift(suppression);
    writeOwnerScopedJson(getIntelligenceStorageKeys(ownerId).suppressions, allSup);
  }

  emitIntelligenceInvalidated(ownerId, `feedback_${action}`, [
    ...(obsId ? [obsId] : []),
    ...revokedMioIds,
  ]);

  return {
    feedback,
    updatedObservation,
    suppression,
    revokedMioIds,
  };
}

/**
 * Purges revoked evidence IDs from all persisted observations for an owner.
 * If an observation has zero remaining eligible evidence, it transitions to `revoked`.
 */
export function purgeRevokedEvidenceFromObservations(
  ownerId: string,
  revokedIds: string[]
): AestheticObservation[] {
  if (!revokedIds || revokedIds.length === 0) return loadPersistedObservations(ownerId);
  const revokedSet = new Set(revokedIds);
  const current = loadPersistedObservations(ownerId);
  const nowIso = new Date().toISOString();

  const next = current.map((obs) => {
    const hadRevoked =
      revokedSet.has(obs.id) ||
      obs.evidenceIds.some((id) => revokedSet.has(id)) ||
      obs.sourceMioIds.some((id) => revokedSet.has(id));
    if (!hadRevoked) return obs;

    const remainingEvidenceIds = obs.evidenceIds.filter((id) => !revokedSet.has(id));
    const remainingMioIds = obs.sourceMioIds.filter((id) => !revokedSet.has(id));
    const remainingRefs = (obs.evidenceRefs || []).filter((r) => !revokedSet.has(r.id));

    if (revokedSet.has(obs.id) || (remainingEvidenceIds.length === 0 && remainingMioIds.length === 0)) {
      return {
        ...obs,
        evidenceIds: [],
        sourceMioIds: [],
        evidenceRefs: [],
        independentSourceCount: 0,
        status: 'revoked' as const,
        updatedAt: nowIso,
      };
    }

    return {
      ...obs,
      evidenceIds: remainingEvidenceIds,
      sourceMioIds: remainingMioIds,
      evidenceRefs: remainingRefs,
      independentSourceCount: remainingEvidenceIds.length,
      updatedAt: nowIso,
    };
  });

  savePersistedObservations(ownerId, next);
  return next;
}
