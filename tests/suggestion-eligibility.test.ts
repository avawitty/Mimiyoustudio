import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterEligibleSuggestions,
  SEVEN_DAYS_MS,
} from '../src/utils/suggestionEligibility';
import type {
  IntelligencePreferences,
  MimiSuggestion,
  SuggestionSuppression,
} from '../src/types/aestheticIntelligence';

const NOW = Date.parse('2026-12-14T12:00:00Z');

function makePrefs(overrides: Partial<IntelligencePreferences> = {}): IntelligencePreferences {
  return {
    ownerId: 'owner_elig',
    personalizedDiscoveriesEnabled: true,
    proactiveObservationsEnabled: true,
    creativeCounterpointsEnabled: true,
    crossProjectSuggestionsEnabled: true,
    suggestionFrequency: 'balanced',
    updatedAt: new Date(NOW).toISOString(),
    ...overrides,
  };
}

function makeSug(idx: number, overrides: Partial<MimiSuggestion> = {}): MimiSuggestion {
  return {
    id: `sug_${idx}`,
    ownerId: 'owner_elig',
    surface: 'studio',
    category: 'recognition',
    voiceRole: 'editor',
    observationId: `obs_${idx}`,
    title: `Motif ${idx}`,
    body: 'Observed pattern.',
    rationale: 'Recurring.',
    evidenceIds: [`ev_${idx}`],
    sourceMioIds: [],
    evidenceStrengthLabel: 'Emerging',
    relevanceScore: 0.75,
    actions: [],
    status: 'active',
    scope: 'project',
    createdAt: new Date(NOW).toISOString(),
    ...overrides,
  };
}

test('enforces surface caps (1 for Studio/Home, 4 for Scry, 3 for Taste Graph) and active-editing guard', () => {
  const candidates = [1, 2, 3, 4, 5].map((i) => makeSug(i));

  const studio = filterEligibleSuggestions(candidates, {
    surface: 'studio',
    preferences: makePrefs(),
    suppressions: [],
    isUserActivelyEditing: false,
    nowMs: NOW,
  });
  assert.equal(studio.length, 1);

  const studioWhileTyping = filterEligibleSuggestions(candidates, {
    surface: 'studio',
    preferences: makePrefs(),
    suppressions: [],
    isUserActivelyEditing: true,
    nowMs: NOW,
  });
  assert.equal(studioWhileTyping.length, 0, 'Must never interrupt active typing/editing');

  const homeSecondInSession = filterEligibleSuggestions(candidates, {
    surface: 'home',
    preferences: makePrefs(),
    suppressions: [],
    proactiveSurfacedThisSession: 1,
    nowMs: NOW,
  });
  assert.equal(homeSecondInSession.length, 0, 'Max 1 proactive observation per session');

  const scry = filterEligibleSuggestions(candidates, {
    surface: 'scry',
    preferences: makePrefs(),
    suppressions: [],
    nowMs: NOW,
  });
  assert.equal(scry.length, 4);

  const graph = filterEligibleSuggestions(candidates, {
    surface: 'taste_graph',
    preferences: makePrefs(),
    suppressions: [],
    nowMs: NOW,
  });
  assert.equal(graph.length, 3);
});

test('respects 7-day dismissal cooldown, permanent suppression, counterpoint toggle, and personalized toggle', () => {
  const candidates = [
    makeSug(1, { category: 'recognition' }),
    makeSug(2, { category: 'counterpoint' }),
    makeSug(3, { category: 'connection' }),
  ];

  const suppressions: SuggestionSuppression[] = [
    {
      id: 'sup_cool',
      ownerId: 'owner_elig',
      targetType: 'observation',
      targetKey: 'obs_1',
      label: 'Motif 1',
      expiresAt: new Date(NOW + SEVEN_DAYS_MS).toISOString(),
      createdAt: new Date(NOW).toISOString(),
    },
    {
      id: 'sup_perm',
      ownerId: 'owner_elig',
      targetType: 'motif',
      targetKey: 'obs_3',
      label: 'Motif 3',
      createdAt: new Date(NOW).toISOString(),
    },
  ];

  // During 7-day cooldown, obs_1 and obs_3 are blocked; obs_2 allowed
  const duringCooldown = filterEligibleSuggestions(candidates, {
    surface: 'scry',
    preferences: makePrefs(),
    suppressions,
    nowMs: NOW + 1000,
  });
  assert.deepEqual(duringCooldown.map((s) => s.id), ['sug_2']);

  // After 7-day cooldown expires, obs_1 returns while permanently suppressed obs_3 stays blocked
  const afterCooldown = filterEligibleSuggestions(candidates, {
    surface: 'scry',
    preferences: makePrefs(),
    suppressions,
    nowMs: NOW + SEVEN_DAYS_MS + 1000,
  });
  assert.deepEqual(afterCooldown.map((s) => s.id), ['sug_1', 'sug_2']);

  // Disabling counterpoints blocks sug_2
  const noCounterpoints = filterEligibleSuggestions(candidates, {
    surface: 'scry',
    preferences: makePrefs({ creativeCounterpointsEnabled: false }),
    suppressions: [],
    nowMs: NOW,
  });
  assert.ok(!noCounterpoints.some((s) => s.category === 'counterpoint'));

  // Disabling personalized discoveries silences all suggestions
  const disabled = filterEligibleSuggestions(candidates, {
    surface: 'scry',
    preferences: makePrefs({ personalizedDiscoveriesEnabled: false }),
    suppressions: [],
    nowMs: NOW,
  });
  assert.equal(disabled.length, 0);
});
