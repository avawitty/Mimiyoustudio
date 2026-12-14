import test from 'node:test';
import assert from 'node:assert/strict';
import { mimiIntelligenceService } from '../src/services/mimiIntelligenceService';
import {
  compileAestheticIntelligence,
  generateSurfaceSuggestions,
} from '../src/services/aestheticIntelligenceService';
import { retrieveHybridSemanticEvidence } from '../src/services/semanticRetrievalService';
import { recordSuggestionFeedback } from '../src/services/suggestionFeedbackService';
import {
  loadIntelligencePreferences,
  loadPendingScryInquiryContext,
  saveIntelligencePreferences,
  savePendingScryInquiryContext,
} from '../src/utils/intelligencePrivacy';

test('Owner A MIOs, observations, suppressions, preferences, and Scry handoffs never leak to Owner B', async () => {
  const ts = Date.now();
  const ownerA = `owner_iso_a_${ts}`;
  const ownerB = `owner_iso_b_${ts}`;

  mimiIntelligenceService.setActiveOwner(ownerA);

  // Seed Owner A with 3 independent private records
  const srcA1 = await mimiIntelligenceService.ingest({
    ownerId: ownerA,
    text: 'Translucent organza curtains inside a clinical travertine laboratory',
    chamberOrigin: 'Pocket',
  });
  await mimiIntelligenceService.ingest({
    ownerId: ownerA,
    text: 'Reflective mirror stainless steel framing translucent silk textiles',
    chamberOrigin: 'Studio',
  });
  await mimiIntelligenceService.ingest({
    ownerId: ownerA,
    text: 'Sheer translucent chiffon drapery with chrome reflection',
    chamberOrigin: 'Scry',
  });

  // Owner A updates preferences & saves a Scry handoff
  saveIntelligencePreferences(ownerA, {
    personalizedDiscoveriesEnabled: false,
    suggestionFrequency: 'quiet',
  });
  savePendingScryInquiryContext(ownerA, {
    id: 'ctx_private_a',
    ownerId: ownerA,
    origin: 'taste_graph',
    label: 'Secret Private Motif A',
    querySeed: 'Secret Private Motif A',
    sourceNodeIds: ['n_a1'],
    sourceNodeLabels: ['Secret Private Motif A'],
    relatedNodeLabels: [],
    contrastingNodeLabels: [],
    excludedBoundaryLabels: [],
    evidenceIds: [srcA1.mio.id],
    sourceMioIds: [srcA1.mio.id],
    preferredMode: 'resonate',
    createdAt: new Date().toISOString(),
  });

  // 1. Preferences isolation
  const prefsA = loadIntelligencePreferences(ownerA);
  const prefsB = loadIntelligencePreferences(ownerB);
  assert.equal(prefsA.personalizedDiscoveriesEnabled, false);
  assert.equal(prefsB.personalizedDiscoveriesEnabled, true);
  assert.equal(prefsB.suggestionFrequency, 'balanced');

  // 2. Pending Scry context isolation
  assert.equal(loadPendingScryInquiryContext(ownerA)?.label, 'Secret Private Motif A');
  assert.equal(loadPendingScryInquiryContext(ownerB), null);

  // 3. Hybrid semantic retrieval strictly rejects Owner A's MIOs when querying as Owner B
  const mixedMios = [
    ...mimiIntelligenceService.getAllMios(ownerA),
    ...mimiIntelligenceService.getAllMios(ownerB),
  ];
  const retrievalB = retrieveHybridSemanticEvidence({
    ownerId: ownerB,
    query: 'translucent organza clinical mirror steel',
    mios: mixedMios,
    limit: 10,
  });
  assert.equal(retrievalB.length, 0, 'Owner B must receive zero MIOs belonging to Owner A');

  // 4. Compiled intelligence & suggestions for Owner B contain zero Owner A data
  const bundleB = compileAestheticIntelligence({
    ownerId: ownerB,
    mios: mixedMios,
  });
  assert.equal(bundleB.observations.length, 0);

  const suggestionsB = generateSurfaceSuggestions({
    snapshot: { ownerId: ownerB, mios: mixedMios },
    surface: 'home',
  });
  assert.equal(suggestionsB.length, 0);

  // 5. Re-enable personalization for Owner A, confirm observation, ensure it stays isolated to Owner A
  saveIntelligencePreferences(ownerA, { personalizedDiscoveriesEnabled: true });
  const bundleA = compileAestheticIntelligence({
    ownerId: ownerA,
    mios: mimiIntelligenceService.getAllMios(ownerA),
  });
  assert.ok(bundleA.observations.length > 0);
  recordSuggestionFeedback({
    ownerId: ownerA,
    suggestionId: 'sug_iso_confirm_1',
    action: 'confirm',
    observation: bundleA.observations[0],
  });

  const bundleBAgain = compileAestheticIntelligence({
    ownerId: ownerB,
    mios: mixedMios,
  });
  assert.equal(bundleBAgain.confirmedSignatures.length, 0);
  assert.equal(bundleBAgain.observations.length, 0);
});
