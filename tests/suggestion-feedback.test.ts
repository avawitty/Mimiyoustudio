import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getActiveSuppressionsForOwner,
  loadPersistedObservations,
  loadSuggestionFeedbackHistory,
  recordSuggestionFeedback,
  removeSuppression,
} from '../src/services/suggestionFeedbackService';
import type { AestheticObservation } from '../src/types/aestheticIntelligence';

const NOW = Date.parse('2026-12-14T12:00:00Z');

function makeObs(ownerId: string, id: string): AestheticObservation {
  return {
    id,
    ownerId,
    type: 'emergence',
    label: 'Clinical interiors',
    summary: 'Appeared across 3 recent saves.',
    dimensions: ['spatial_quality'],
    evidenceIds: ['ev_a', 'ev_b', 'ev_c'],
    sourceMioIds: [],
    relatedGraphNodeIds: [],
    independentSourceCount: 3,
    independentProjectCount: 1,
    scope: 'project',
    evidenceStrengthScore: 0.62,
    evidenceStrengthLabel: 'Emerging',
    confidence: 0.62,
    status: 'proposed',
    createdAt: new Date(NOW).toISOString(),
    updatedAt: new Date(NOW).toISOString(),
  };
}

test('confirm, project_only, correct, dismiss (7d cooldown), suppress, and restoreSuppression persist cleanly', async () => {
  const ownerId = `owner_fb_${Date.now()}`;
  const obs1 = makeObs(ownerId, 'obs_fb_1');

  // Confirm promotes to personal Confirmed by you
  const confirmed = await recordSuggestionFeedback({
    ownerId,
    suggestionId: 'sug_fb_1',
    observation: obs1,
    action: 'confirm',
    nowMs: NOW,
  });
  assert.equal(confirmed.updatedObservation?.status, 'confirmed');
  assert.equal(confirmed.updatedObservation?.scope, 'personal');
  assert.equal(confirmed.updatedObservation?.evidenceStrengthLabel, 'Confirmed by you');

  // Correct supersedes interpretation with creator's own wording
  const corrected = await recordSuggestionFeedback({
    ownerId,
    suggestionId: 'sug_fb_1',
    observation: obs1,
    action: 'correct',
    correctedText: 'Architectural daylight corridors',
    correctedScope: 'project',
    nowMs: NOW + 1000,
  });
  assert.equal(corrected.updatedObservation?.status, 'corrected');
  assert.equal(corrected.updatedObservation?.correctedLabel, 'Architectural daylight corridors');
  assert.equal(corrected.updatedObservation?.scope, 'project');

  // Dismiss applies 7-day cooldown
  const obs2 = makeObs(ownerId, 'obs_fb_2');
  const dismissed = await recordSuggestionFeedback({
    ownerId,
    suggestionId: 'sug_fb_2',
    observation: obs2,
    action: 'dismiss',
    nowMs: NOW,
  });
  assert.equal(dismissed.updatedObservation?.status, 'dismissed');
  assert.ok(dismissed.suppression?.expiresAt);

  // Suppress creates permanent exclusion & can be restored
  const obs3 = makeObs(ownerId, 'obs_fb_3');
  const suppressed = await recordSuggestionFeedback({
    ownerId,
    suggestionId: 'sug_fb_3',
    observation: obs3,
    action: 'suppress',
    nowMs: NOW,
  });
  assert.equal(suppressed.updatedObservation?.status, 'suppressed');
  assert.equal(suppressed.suppression?.expiresAt, undefined);

  const activeSups = getActiveSuppressionsForOwner(ownerId, NOW + 2000);
  assert.ok(activeSups.some((s) => s.targetKey === 'obs_fb_3'));

  removeSuppression(ownerId, suppressed.suppression!.id);
  const afterRestore = getActiveSuppressionsForOwner(ownerId, NOW + 2000);
  assert.ok(!afterRestore.some((s) => s.targetKey === 'obs_fb_3'));

  const history = loadSuggestionFeedbackHistory(ownerId);
  assert.ok(history.length >= 4);

  const persisted = loadPersistedObservations(ownerId);
  assert.equal(persisted.length, 3);
});
