import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateSuggestionScore,
  rankSuggestions,
} from '../src/utils/suggestionRanking';
import type { MimiSuggestion } from '../src/types/aestheticIntelligence';

function makeSuggestion(overrides: Partial<MimiSuggestion>): MimiSuggestion {
  return {
    id: `sug_${Math.random().toString(36).slice(2, 7)}`,
    ownerId: 'owner_rank',
    surface: 'home',
    category: 'recognition',
    voiceRole: 'curator',
    title: 'Translucent textiles',
    body: 'Observed across 3 references.',
    rationale: 'Emerging motif',
    evidenceIds: ['ev_1', 'ev_2', 'ev_3'],
    sourceMioIds: [],
    evidenceStrengthLabel: 'Emerging',
    relevanceScore: 0.72,
    actions: [],
    status: 'active',
    scope: 'project',
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

test('calculateSuggestionScore implements exact weighted 0..1 formula', () => {
  const score = calculateSuggestionScore({
    contextRelevance: 1.0, // 0.30
    semanticSimilarity: 0.8, // 0.20
    evidenceStrength: 0.6, // 0.09
    explicitPreference: 0.5, // 0.075
    temporalRelevance: 1.0, // 0.10
    discoveryValue: 0.4, // 0.02
  });
  assert.equal(score, 0.785);

  const zero = calculateSuggestionScore({
    contextRelevance: -1,
    semanticSimilarity: 0,
    evidenceStrength: 0,
    explicitPreference: 0,
    temporalRelevance: 0,
    discoveryValue: 0,
  });
  assert.equal(zero, 0);
});

test('rankSuggestions removes near-duplicates, penalizes recently dismissed items, preserves diversity, and returns empty below threshold', () => {
  const s1 = makeSuggestion({
    id: 'sug_1',
    observationId: 'obs_1',
    category: 'recognition',
    title: 'Translucent textiles and veil',
    relevanceScore: 0.85,
  });
  const s1Dup = makeSuggestion({
    id: 'sug_1_dup',
    observationId: 'obs_1',
    category: 'recognition',
    title: 'Translucent textiles and veil study',
    relevanceScore: 0.84,
  });
  const sDismissed = makeSuggestion({
    id: 'sug_dismissed',
    observationId: 'obs_dis',
    category: 'connection',
    title: 'Exposure vs concealment',
    relevanceScore: 0.88,
  });
  const sCounterpoint = makeSuggestion({
    id: 'sug_cp',
    observationId: 'obs_cp',
    category: 'counterpoint',
    title: 'Hand-bound paper warmth',
    relevanceScore: 0.62,
  });

  const ranked = rankSuggestions([s1, s1Dup, sDismissed, sCounterpoint], {
    minThreshold: 0.45,
    recentlyDismissedKeys: new Set(['obs_dis']),
    maxResults: 4,
  });

  assert.equal(ranked.length, 2, 'Duplicate and penalized dismissed (< 0.45) should be excluded');
  assert.equal(ranked[0].id, 'sug_1');
  assert.equal(ranked[1].id, 'sug_cp');

  // Below threshold returns empty array
  const below = rankSuggestions(
    [makeSuggestion({ id: 'low_1', relevanceScore: 0.21 })],
    { minThreshold: 0.40 }
  );
  assert.equal(below.length, 0);
});
