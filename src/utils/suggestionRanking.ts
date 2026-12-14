/**
 * MIMI.YOU — Transparent Suggestion Ranking Engine
 *
 * Implements the exact normalized 0..1 scoring formula from Section 7.2:
 *   contextRelevance   * 0.30 +
 *   semanticSimilarity * 0.25 +
 *   evidenceStrength   * 0.15 +
 *   explicitPreference * 0.15 +
 *   temporalRelevance  * 0.10 +
 *   discoveryValue     * 0.05
 *
 * Plus:
 * - Near-duplicate suppression
 * - Recent dismissal penalty
 * - Diversity preservation across categories
 * - Silence (empty array) when no candidate clears minimum threshold
 */

import type {
  MimiSuggestion,
  RankingSignals,
  SuggestionCategory,
} from '../types/aestheticIntelligence';
import { normalizeCanonicalKey } from './intelligencePrivacy';

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function calculateSuggestionScore(signals: RankingSignals): number {
  const raw =
    clamp01(signals.contextRelevance) * 0.30 +
    clamp01(signals.semanticSimilarity) * 0.25 +
    clamp01(signals.evidenceStrength) * 0.15 +
    clamp01(signals.explicitPreference) * 0.15 +
    clamp01(signals.temporalRelevance) * 0.10 +
    clamp01(signals.discoveryValue) * 0.05;

  return Number(clamp01(raw).toFixed(4));
}

function tokenOverlapRatio(a: string, b: string): number {
  const setA = new Set(normalizeCanonicalKey(a).split('_').filter((t) => t.length >= 3));
  const setB = new Set(normalizeCanonicalKey(b).split('_').filter((t) => t.length >= 3));
  if (setA.size === 0 || setB.size === 0) return 0;
  let shared = 0;
  for (const t of setA) {
    if (setB.has(t)) shared += 1;
  }
  return shared / Math.min(setA.size, setB.size);
}

export interface RankSuggestionsOptions {
  minThreshold?: number;
  recentlyDismissedKeys?: Set<string>;
  maxResults?: number;
  preserveCategoryDiversity?: boolean;
}

/**
 * Ranks candidate suggestions, penalizes recently dismissed motifs,
 * removes near-duplicates, preserves category diversity, and returns
 * empty when nothing passes the threshold.
 */
export function rankSuggestions(
  candidates: MimiSuggestion[],
  options: RankSuggestionsOptions = {}
): MimiSuggestion[] {
  const {
    minThreshold = 0.35,
    recentlyDismissedKeys,
    maxResults = 6,
    preserveCategoryDiversity = true,
  } = options;

  if (!Array.isArray(candidates) || candidates.length === 0) return [];

  // 1. Score and apply recent-dismissal penalty
  const scored = candidates
    .map((cand) => {
      const baseScore = cand.rankingSignals
        ? calculateSuggestionScore(cand.rankingSignals)
        : clamp01(cand.relevanceScore);

      const titleKey = normalizeCanonicalKey(cand.title);
      const isRecentlyDismissed =
        recentlyDismissedKeys &&
        (recentlyDismissedKeys.has(cand.id) ||
          (cand.observationId && recentlyDismissedKeys.has(cand.observationId)) ||
          recentlyDismissedKeys.has(titleKey));

      const adjustedScore = isRecentlyDismissed
        ? Number(Math.max(0, baseScore * 0.45).toFixed(4))
        : baseScore;

      return {
        ...cand,
        relevanceScore: adjustedScore,
      };
    })
    .filter((cand) => cand.relevanceScore >= minThreshold)
    .sort((a, b) => b.relevanceScore - a.relevanceScore);

  if (scored.length === 0) return [];

  // 2. Suppress near-duplicates
  const deduplicated: MimiSuggestion[] = [];
  for (const cand of scored) {
    const isNearDuplicate = deduplicated.some((kept) => {
      if (cand.observationId && kept.observationId === cand.observationId) return true;
      return tokenOverlapRatio(cand.title, kept.title) >= 0.75;
    });
    if (!isNearDuplicate) {
      deduplicated.push(cand);
    }
  }

  if (!preserveCategoryDiversity || deduplicated.length <= 2) {
    return deduplicated.slice(0, maxResults);
  }

  // 3. Preserve diversity across suggestion categories while keeping top candidate first
  const selected: MimiSuggestion[] = [];
  const usedIds = new Set<string>();
  const categoryCounts = new Map<SuggestionCategory, number>();

  // Pass 1: take highest-scoring candidate from each distinct category first
  for (const cand of deduplicated) {
    if (selected.length >= maxResults) break;
    if ((categoryCounts.get(cand.category) || 0) === 0) {
      selected.push(cand);
      usedIds.add(cand.id);
      categoryCounts.set(cand.category, 1);
    }
  }

  // Pass 2: fill remaining slots by descending score
  for (const cand of deduplicated) {
    if (selected.length >= maxResults) break;
    if (usedIds.has(cand.id)) continue;
    selected.push(cand);
    usedIds.add(cand.id);
  }

  return selected.sort((a, b) => b.relevanceScore - a.relevanceScore);
}
