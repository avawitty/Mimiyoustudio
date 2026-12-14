/**
 * MIMI.YOU — Suggestion Eligibility, Timing & Frequency Governance
 *
 * Enforces editorial restraint:
 * - Max 1 proactive observation per session
 * - Max 1 simultaneous Studio suggestion
 * - Max 4 Scry inquiry starters
 * - Max 3 Taste Graph emerging observations
 * - 7-day cooldown on dismissed observations
 * - Permanent suppression on explicit rejection
 * - Never interrupt active typing or editing
 * - Silence when evidence is insufficient or preferences disable suggestions
 */

import type {
  IntelligencePreferences,
  MimiSuggestion,
  SuggestionSurface,
  SuggestionSuppression,
} from '../types/aestheticIntelligence';
import { normalizeCanonicalKey } from './intelligencePrivacy';

export const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export const SURFACE_DISPLAY_LIMITS: Record<SuggestionSurface, number> = {
  home: 1,
  pocket: 1,
  studio: 1,
  scry: 4,
  taste_graph: 3,
  tailor: 2,
  archive: 1,
  loom: 1,
};

export const FREQUENCY_SCORE_THRESHOLDS: Record<
  IntelligencePreferences['suggestionFrequency'],
  number
> = {
  quiet: 0.58,
  balanced: 0.42,
  curious: 0.30,
};

export interface SurfaceEligibilityInput {
  surface: SuggestionSurface;
  preferences: IntelligencePreferences;
  suppressions: SuggestionSuppression[];
  isUserActivelyEditing?: boolean;
  proactiveSurfacedThisSession?: number;
  nowMs?: number;
}

export interface SuggestionGateResult {
  allowed: boolean;
  reason?: string;
}

/**
 * Checks whether a single suggestion is suppressed or on cooldown.
 */
export function isSuggestionSuppressedOrCoolingDown(
  suggestion: MimiSuggestion,
  suppressions: SuggestionSuppression[],
  nowMs: number = Date.now()
): { blocked: boolean; reason?: string } {
  if (suggestion.status === 'dismissed' || suggestion.status === 'suppressed' || suggestion.status === 'expired') {
    return { blocked: true, reason: `status_${suggestion.status}` };
  }

  if (suggestion.expiresAt) {
    const exp = Date.parse(suggestion.expiresAt);
    if (!Number.isNaN(exp) && exp <= nowMs) {
      return { blocked: true, reason: 'expired' };
    }
  }

  const titleKey = normalizeCanonicalKey(suggestion.title);
  const obsId = suggestion.observationId || '';

  for (const sup of suppressions) {
    if (sup.ownerId !== suggestion.ownerId) continue;
    if (sup.expiresAt) {
      const exp = Date.parse(sup.expiresAt);
      if (!Number.isNaN(exp) && exp <= nowMs) continue; // Cooldown elapsed
    }
    const supKey = normalizeCanonicalKey(sup.targetKey);
    if (
      sup.targetKey === suggestion.id ||
      (obsId && sup.targetKey === obsId) ||
      (supKey && titleKey && (titleKey === supKey || titleKey.includes(supKey)))
    ) {
      return {
        blocked: true,
        reason: sup.expiresAt ? 'dismissed_cooldown' : 'explicitly_suppressed',
      };
    }
  }

  return { blocked: false };
}

/**
 * Evaluates whether a chamber surface is currently allowed to render suggestions.
 */
export function evaluateSurfaceEligibility(
  input: SurfaceEligibilityInput
): SuggestionGateResult {
  const {
    surface,
    preferences,
    isUserActivelyEditing = false,
    proactiveSurfacedThisSession = 0,
  } = input;

  if (!preferences.personalizedDiscoveriesEnabled) {
    return { allowed: false, reason: 'personalized_discoveries_disabled' };
  }

  // Never interrupt active typing or direct editing
  if (isUserActivelyEditing && (surface === 'studio' || surface === 'home' || surface === 'pocket')) {
    return { allowed: false, reason: 'active_editing_guard' };
  }

  const isProactiveSurface = surface === 'home' || surface === 'pocket' || surface === 'studio';
  if (isProactiveSurface && !preferences.proactiveObservationsEnabled) {
    return { allowed: false, reason: 'proactive_observations_disabled' };
  }

  // Max 1 proactive observation per session on proactive surfaces
  if (
    (surface === 'home' || surface === 'pocket') &&
    proactiveSurfacedThisSession >= 1
  ) {
    return { allowed: false, reason: 'session_proactive_cap_reached' };
  }

  // Quiet mode suppresses proactive cards on Home & Pocket unless user opens Scry / Taste Graph
  if (
    preferences.suggestionFrequency === 'quiet' &&
    (surface === 'home' || surface === 'pocket') &&
    proactiveSurfacedThisSession >= 1
  ) {
    return { allowed: false, reason: 'quiet_mode_cap' };
  }

  return { allowed: true };
}

/**
 * Filters and caps candidate suggestions for a target chamber according to
 * preferences, cooldowns, suppressions, evidence sufficiency, and surface caps.
 */
export function filterEligibleSuggestions(
  candidates: MimiSuggestion[],
  input: SurfaceEligibilityInput
): MimiSuggestion[] {
  const gate = evaluateSurfaceEligibility(input);
  if (!gate.allowed) return [];

  const nowMs = input.nowMs ?? Date.now();
  const minThreshold = FREQUENCY_SCORE_THRESHOLDS[input.preferences.suggestionFrequency] ?? 0.42;
  const maxForSurface = SURFACE_DISPLAY_LIMITS[input.surface] ?? 1;

  const eligible: MimiSuggestion[] = [];
  const seenObservationIds = new Set<string>();
  const seenTitleKeys = new Set<string>();

  for (const cand of candidates) {
    if (cand.ownerId !== input.preferences.ownerId) continue;

    // Respect counterpoint opt-out
    if (
      cand.category === 'counterpoint' &&
      !input.preferences.creativeCounterpointsEnabled
    ) {
      continue;
    }

    // Respect cross-project opt-out
    if (
      !input.preferences.crossProjectSuggestionsEnabled &&
      cand.scope === 'personal' &&
      cand.category === 'connection'
    ) {
      continue;
    }

    // Require supporting evidence (silence when evidence is insufficient)
    if (
      (!cand.evidenceIds || cand.evidenceIds.length === 0) &&
      (!cand.sourceMioIds || cand.sourceMioIds.length === 0)
    ) {
      continue;
    }

    // Relevance threshold gate
    if (cand.relevanceScore < minThreshold) {
      continue;
    }

    // Cooldown & suppression check
    const supCheck = isSuggestionSuppressedOrCoolingDown(cand, input.suppressions, nowMs);
    if (supCheck.blocked) continue;

    // Deduplicate same observation or near-identical title on the same surface
    if (cand.observationId && seenObservationIds.has(cand.observationId)) continue;
    const tKey = normalizeCanonicalKey(cand.title);
    if (tKey && seenTitleKeys.has(tKey)) continue;

    if (cand.observationId) seenObservationIds.add(cand.observationId);
    if (tKey) seenTitleKeys.add(tKey);

    eligible.push(cand);
    if (eligible.length >= maxForSurface) break;
  }

  return eligible;
}

/**
 * Session-scoped counter tracking proactive observations already shown.
 */
const sessionProactiveCounts = new Map<string, Set<string>>();

export function markProactiveObservationSurfaced(
  ownerId: string,
  suggestionId: string
): number {
  const set = sessionProactiveCounts.get(ownerId) || new Set<string>();
  set.add(suggestionId);
  sessionProactiveCounts.set(ownerId, set);
  return set.size;
}

export function getProactiveObservationSessionCount(ownerId: string): number {
  return sessionProactiveCounts.get(ownerId)?.size || 0;
}

export function resetProactiveSessionCounter(ownerId?: string): void {
  if (ownerId) {
    sessionProactiveCounts.delete(ownerId);
  } else {
    sessionProactiveCounts.clear();
  }
}
