/**
 * MIMI.YOU — Intelligence Privacy, Fail-Closed Eligibility & Revocation Propagation
 *
 * Enforces:
 * - Strict owner isolation
 * - Consent & reuse checks before any personalization
 * - Demo sample quarantine
 * - Exclusion & revocation enforcement
 * - Immediate downstream cache invalidation upon revocation or exclusion
 * - Owner-scoped sanitized ScryInquiryContext handoff (never leaks raw private text via URL)
 */

import type { MimiIntelligenceObject } from '../types/mimiIntelligence';
import type {
  EligibilityContext,
  IntelligencePreferences,
  ScryInquiryContext,
  SuggestionSuppression,
} from '../types/aestheticIntelligence';

const PREFS_KEY_PREFIX = 'mimi_intelligence_prefs_v1:';
const SUPPRESSIONS_KEY_PREFIX = 'mimi_intelligence_suppressions_v1:';
const OBSERVATIONS_KEY_PREFIX = 'mimi_aesthetic_observations_v1:';
const FEEDBACK_KEY_PREFIX = 'mimi_suggestion_feedback_v1:';
const SEMANTIC_META_KEY_PREFIX = 'mimi_semantic_index_meta_v1:';
const REVOKED_IDS_KEY_PREFIX = 'mimi_intelligence_revoked_ids_v1:';
const SCRY_HANDOFF_KEY_PREFIX = 'mimi_scry_inquiry_context_v1:';

const memoryFallbackStore = new Map<string, string>();
const revocationListeners = new Set<(event: RevocationEvent) => void>();

export interface RevocationEvent {
  ownerId: string;
  revokedIds: string[];
  reason?: string;
  timestamp: string;
}

export function readOwnerScopedJson<T>(key: string, fallback: T): T {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(key);
      if (raw) return JSON.parse(raw) as T;
    }
  } catch {
    // Fall back to in-memory store
  }
  const mem = memoryFallbackStore.get(key);
  if (mem) {
    try {
      return JSON.parse(mem) as T;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

export function writeOwnerScopedJson<T>(key: string, value: T): void {
  const serialized = JSON.stringify(value);
  memoryFallbackStore.set(key, serialized);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, serialized);
    }
  } catch {
    // Keep in-memory copy when storage quota is unavailable
  }
}

export function removeOwnerScopedKey(key: string): void {
  memoryFallbackStore.delete(key);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage removal errors
  }
}

export function normalizeCanonicalKey(value: string): string {
  return (value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, '_');
}

export function getIntelligenceStorageKeys(ownerId: string) {
  const safeOwner = (ownerId || 'ghost_user').trim() || 'ghost_user';
  return {
    preferences: `${PREFS_KEY_PREFIX}${safeOwner}`,
    suppressions: `${SUPPRESSIONS_KEY_PREFIX}${safeOwner}`,
    observations: `${OBSERVATIONS_KEY_PREFIX}${safeOwner}`,
    feedback: `${FEEDBACK_KEY_PREFIX}${safeOwner}`,
    semanticMeta: `${SEMANTIC_META_KEY_PREFIX}${safeOwner}`,
    revokedIds: `${REVOKED_IDS_KEY_PREFIX}${safeOwner}`,
    scryHandoff: `${SCRY_HANDOFF_KEY_PREFIX}${safeOwner}`,
  };
}

export function getDefaultIntelligencePreferences(ownerId: string): IntelligencePreferences {
  return {
    ownerId,
    personalizedDiscoveriesEnabled: true,
    proactiveObservationsEnabled: true,
    creativeCounterpointsEnabled: true,
    crossProjectSuggestionsEnabled: true,
    suggestionFrequency: 'balanced',
    updatedAt: new Date().toISOString(),
  };
}

export function loadIntelligencePreferences(ownerId: string): IntelligencePreferences {
  const keys = getIntelligenceStorageKeys(ownerId);
  const stored = readOwnerScopedJson<Partial<IntelligencePreferences> | null>(
    keys.preferences,
    null
  );
  const defaults = getDefaultIntelligencePreferences(ownerId);
  if (!stored || (stored.ownerId && stored.ownerId !== ownerId)) {
    return defaults;
  }
  return {
    ...defaults,
    ...stored,
    ownerId,
  };
}

export function saveIntelligencePreferences(
  ownerId: string,
  patch: Partial<Omit<IntelligencePreferences, 'ownerId'>>
): IntelligencePreferences {
  const current = loadIntelligencePreferences(ownerId);
  const next: IntelligencePreferences = {
    ...current,
    ...patch,
    ownerId,
    updatedAt: new Date().toISOString(),
  };
  writeOwnerScopedJson(getIntelligenceStorageKeys(ownerId).preferences, next);
  emitIntelligenceInvalidated(ownerId, 'preferences_updated');
  return next;
}

export function loadRevokedEvidenceIds(ownerId: string): Set<string> {
  const keys = getIntelligenceStorageKeys(ownerId);
  const ids = readOwnerScopedJson<string[]>(keys.revokedIds, []);
  return new Set(Array.isArray(ids) ? ids.filter(Boolean) : []);
}

export function recordRevokedEvidenceIds(
  ownerId: string,
  ids: string[],
  reason?: string
): Set<string> {
  const cleanIds = ids.map((id) => (id || '').trim()).filter(Boolean);
  const current = loadRevokedEvidenceIds(ownerId);
  for (const id of cleanIds) current.add(id);
  writeOwnerScopedJson(getIntelligenceStorageKeys(ownerId).revokedIds, Array.from(current));

  const event: RevocationEvent = {
    ownerId,
    revokedIds: cleanIds,
    reason,
    timestamp: new Date().toISOString(),
  };
  for (const listener of revocationListeners) {
    try {
      listener(event);
    } catch {
      // Never allow one listener failure to block revocation propagation
    }
  }
  emitIntelligenceInvalidated(ownerId, 'revocation', cleanIds);
  return current;
}

export function subscribeToRevocations(
  listener: (event: RevocationEvent) => void
): () => void {
  revocationListeners.add(listener);
  return () => {
    revocationListeners.delete(listener);
  };
}

export function emitIntelligenceInvalidated(
  ownerId: string,
  reason: string,
  affectedIds: string[] = []
): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(
        new CustomEvent('mimi:intelligence-invalidated', {
          detail: { ownerId, reason, affectedIds, timestamp: Date.now() },
        })
      );
    } catch {
      // Ignore dispatch failures in restricted environments
    }
  }
}

export function loadActiveSuppressions(
  ownerId: string,
  nowMs: number = Date.now()
): SuggestionSuppression[] {
  const keys = getIntelligenceStorageKeys(ownerId);
  const all = readOwnerScopedJson<SuggestionSuppression[]>(keys.suppressions, []);
  return all.filter((entry) => {
    if (!entry || entry.ownerId !== ownerId) return false;
    if (!entry.expiresAt) return true;
    const expMs = Date.parse(entry.expiresAt);
    return Number.isNaN(expMs) || expMs > nowMs;
  });
}

export function isDemoOrFixtureRecord(candidate: {
  id?: string;
  isDemoSample?: boolean;
  source?: string;
  ownerId?: string;
  tags?: string[];
  label?: string;
}): boolean {
  if (!candidate) return true;
  if (candidate.isDemoSample === true) return true;
  if (candidate.source === 'demo_sample') return true;
  const idLower = (candidate.id || '').toLowerCase();
  if (
    idLower.startsWith('demo_') ||
    idLower.startsWith('sample_') ||
    idLower.startsWith('fixture_')
  ) {
    return true;
  }
  if (
    Array.isArray(candidate.tags) &&
    candidate.tags.some((t) => t.toLowerCase() === 'demo_sample' || t.toLowerCase() === 'demo')
  ) {
    return true;
  }
  return false;
}

/**
 * Fail-closed eligibility evaluation for any MimiIntelligenceObject.
 * An MIO must pass EVERY applicable privacy, ownership, consent, lifecycle,
 * scope, revocation, exclusion, and demo-quarantine check to be eligible.
 */
export function evaluateMioEligibility(
  mio: MimiIntelligenceObject | null | undefined,
  ctx: EligibilityContext
): { eligible: boolean; reason?: string } {
  if (!mio) return { eligible: false, reason: 'missing_object' };

  // 1. Owner match (strict account isolation)
  if (!ctx.ownerId || mio.ownerId !== ctx.ownerId) {
    return { eligible: false, reason: 'owner_mismatch' };
  }

  const structured = (mio.content?.structured || {}) as Record<string, unknown>;
  const tags = Array.isArray(structured.tags)
    ? (structured.tags as string[])
    : [];

  // 2. Demo content quarantine
  if (isDemoOrFixtureRecord({
    id: mio.id,
    isDemoSample: mio.isDemoSample,
    ownerId: mio.ownerId,
    tags,
  })) {
    return { eligible: false, reason: 'demo_sample_excluded' };
  }

  // 3. Explicit revocation check
  if (
    mio.lifecycle === 'deleted' ||
    mio.lifecycle === 'archived' ||
    Boolean(structured.revokedAt)
  ) {
    return { eligible: false, reason: `lifecycle_${mio.lifecycle}` };
  }
  if (ctx.revokedIds && ctx.revokedIds.has(mio.id)) {
    return { eligible: false, reason: 'revoked_registry' };
  }
  const persistedRevoked = loadRevokedEvidenceIds(ctx.ownerId);
  if (persistedRevoked.has(mio.id)) {
    return { eligible: false, reason: 'revoked_persisted' };
  }

  // 4. Explicit rejection / draft exclusion
  if (mio.lifecycle === 'rejected' || mio.lifecycle === 'draft') {
    return { eligible: false, reason: `lifecycle_${mio.lifecycle}` };
  }

  // 5. Consent verification (fail closed when consent missing or denied)
  if (!mio.consent || mio.consent.allowMemory !== true) {
    return { eligible: false, reason: 'memory_consent_denied' };
  }
  const requireReuse = ctx.requireReuseConsent !== false;
  if (requireReuse && mio.consent.allowReuse !== true) {
    return { eligible: false, reason: 'reuse_consent_denied' };
  }

  // 6. Pending / unapproved interpretation gate
  const allowPending = Boolean(ctx.includePending || ctx.includeProposed);
  if (mio.lifecycle === 'pending' && !allowPending) {
    return { eligible: false, reason: 'unapproved_proposal' };
  }

  // 7. Project & session scope boundaries
  const mioProjectId =
    typeof structured.projectId === 'string' ? structured.projectId : undefined;
  const mioScope =
    typeof structured.scope === 'string' ? structured.scope : mio.memoryScope;
  if ((mioScope === 'project' || mioScope === 'working') && mioProjectId && ctx.activeProjectId) {
    if (mioProjectId !== ctx.activeProjectId) {
      return { eligible: false, reason: 'project_scope_mismatch' };
    }
  }
  if (mio.memoryScope === 'session' && ctx.activeProjectId && mioProjectId && mioProjectId !== ctx.activeProjectId) {
    return { eligible: false, reason: 'session_scope_mismatch' };
  }

  // 8. Creator exclusion match
  if (ctx.excludedKeys && ctx.excludedKeys.size > 0) {
    const idKey = normalizeCanonicalKey(mio.id);
    const titleStr = typeof structured.title === 'string' ? structured.title : '';
    const titleKey = normalizeCanonicalKey(titleStr);
    const textKey = normalizeCanonicalKey(mio.content?.text || '');
    if (
      ctx.excludedKeys.has(mio.id) ||
      ctx.excludedKeys.has(idKey) ||
      (titleKey && ctx.excludedKeys.has(titleKey))
    ) {
      return { eligible: false, reason: 'creator_excluded' };
    }
    for (const ex of ctx.excludedKeys) {
      if (ex.length >= 4 && (titleKey.includes(ex) || textKey.includes(ex))) {
        return { eligible: false, reason: 'creator_excluded_term' };
      }
    }
  }

  return { eligible: true };
}

/**
 * Computes a stable deduplication fingerprint for an evidence source so
 * duplicate uploads, repeated saves, or derivative crops count once.
 */
export function computeSourceFingerprint(input: {
  id?: string;
  mediaUrl?: string;
  title?: string;
  text?: string;
  parentMioId?: string;
  projectId?: string;
  sourceAssetId?: string;
}): string {
  if (input.parentMioId) {
    return `lineage:${input.parentMioId}`;
  }
  if (input.sourceAssetId) {
    return `asset:${input.sourceAssetId}`;
  }
  const cleanUrl = (input.mediaUrl || '')
    .trim()
    .split('?')[0]
    .replace(/[_-](crop|thumb|small|medium|large|v\d+|copy|variant\d*)(\.[a-z0-9]+)?$/i, '$2')
    .toLowerCase();
  if (cleanUrl && cleanUrl.length > 8 && !cleanUrl.startsWith('data:')) {
    return `media:${cleanUrl}`;
  }
  if (cleanUrl.startsWith('data:')) {
    // Use stable prefix + length fingerprint for inline data URLs
    return `data:${cleanUrl.slice(0, 64)}:${cleanUrl.length}`;
  }
  const normTitle = normalizeCanonicalKey(
    (input.title || '')
      .replace(/\b(copy|crop|detail|variant|v\d+|plate\s*\d+|study\s*\d+)\b/gi, '')
      .trim()
  );
  const normText = normalizeCanonicalKey((input.text || '').slice(0, 96));
  if (normTitle.length >= 4) {
    return `title:${normTitle}`;
  }
  if (normText.length >= 8) {
    return `text:${normText}`;
  }
  return `id:${input.id || 'unknown'}`;
}

/**
 * Owner-scoped sanitized ScryInquiryContext handoff storage.
 * Ensures rich context passes from Taste Graph / Observation to Scry
 * without serializing raw private creator text into browser URLs.
 */
export function savePendingScryInquiryContext(
  ownerId: string,
  context: ScryInquiryContext
): ScryInquiryContext {
  const sanitized: ScryInquiryContext = {
    ...context,
    ownerId,
    label: (context.label || '').trim().slice(0, 140),
    querySeed: (context.querySeed || context.label || '').trim().slice(0, 240),
    summary: context.summary ? context.summary.trim().slice(0, 320) : undefined,
    sourceNodeIds: Array.from(new Set(context.sourceNodeIds || [])).slice(0, 12),
    sourceNodeLabels: Array.from(new Set(context.sourceNodeLabels || [])).slice(0, 8),
    relatedNodeLabels: Array.from(new Set(context.relatedNodeLabels || [])).slice(0, 8),
    contrastingNodeLabels: Array.from(new Set(context.contrastingNodeLabels || [])).slice(0, 6),
    excludedBoundaryLabels: Array.from(new Set(context.excludedBoundaryLabels || [])).slice(0, 12),
    evidenceIds: Array.from(new Set(context.evidenceIds || [])).slice(0, 16),
    sourceMioIds: Array.from(new Set(context.sourceMioIds || [])).slice(0, 16),
    createdAt: context.createdAt || new Date().toISOString(),
  };
  writeOwnerScopedJson(getIntelligenceStorageKeys(ownerId).scryHandoff, sanitized);
  return sanitized;
}

export function loadPendingScryInquiryContext(ownerId: string): ScryInquiryContext | null {
  const ctx = readOwnerScopedJson<ScryInquiryContext | null>(
    getIntelligenceStorageKeys(ownerId).scryHandoff,
    null
  );
  if (!ctx || ctx.ownerId !== ownerId) return null;
  const revoked = loadRevokedEvidenceIds(ownerId);
  const filteredMioIds = (ctx.sourceMioIds || []).filter((id) => !revoked.has(id));
  const filteredEvidenceIds = (ctx.evidenceIds || []).filter((id) => !revoked.has(id));
  return {
    ...ctx,
    sourceMioIds: filteredMioIds,
    evidenceIds: filteredEvidenceIds,
  };
}

export function clearPendingScryInquiryContext(ownerId: string): void {
  removeOwnerScopedKey(getIntelligenceStorageKeys(ownerId).scryHandoff);
}
