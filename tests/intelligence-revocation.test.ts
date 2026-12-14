import test from 'node:test';
import assert from 'node:assert/strict';
import { mimiIntelligenceService } from '../src/services/mimiIntelligenceService';
import {
  compileAestheticIntelligence,
  generateSurfaceSuggestions,
} from '../src/services/aestheticIntelligenceService';
import { recordSuggestionFeedback } from '../src/services/suggestionFeedbackService';
import { resolveAndRevalidateEvidence } from '../src/utils/tasteEvidenceResolver';

test('revoking an MIO immediately removes it from retrieval, observations, suggestions, and evidence drawers', async () => {
  const ownerId = `owner_revoke_${Date.now()}`;
  mimiIntelligenceService.setActiveOwner(ownerId);

  const src1 = await mimiIntelligenceService.ingest({
    ownerId,
    text: 'Translucent silk organza draped over clinical stainless steel examination table',
    chamberOrigin: 'Pocket',
  });
  const src2 = await mimiIntelligenceService.ingest({
    ownerId,
    text: 'Frosted glass partition revealing translucent textiles in a clinical interior',
    chamberOrigin: 'Studio',
  });
  const src3 = await mimiIntelligenceService.ingest({
    ownerId,
    text: 'Sheer organza voile curtain filtering daylight in clinical corridor',
    chamberOrigin: 'Scry',
  });

  // Confirm retrieval finds src1 before revocation
  const beforeRetrieve = await mimiIntelligenceService.retrieve('translucent clinical glass', undefined, ownerId);
  assert.ok(beforeRetrieve.some((r) => r.mio.id === src1.mio.id));

  // Compile bundle before revocation (primes cache)
  const bundleBefore = compileAestheticIntelligence({
    ownerId,
    mios: mimiIntelligenceService.getAllMios(ownerId),
  });
  assert.ok(bundleBefore.observations.length > 0);
  const obsDependingOnMio1 = bundleBefore.observations.find(
    (o) => o.evidenceIds.includes(src1.mio.id) || o.sourceMioIds.includes(src1.mio.id)
  );
  assert.ok(obsDependingOnMio1, 'Expected an observation backed by src1');

  // Revoke src1
  await mimiIntelligenceService.revokeMio(src1.mio.id);

  // 1. Immediately excluded from retrieve()
  const afterRetrieve = await mimiIntelligenceService.retrieve('translucent clinical glass', undefined, ownerId);
  assert.equal(
    afterRetrieve.some((r) => r.mio.id === src1.mio.id),
    false,
    'Revoked MIO must never appear in retrieve()'
  );

  // 2. Immediately stripped from Evidence Drawer revalidation
  const revalidated = resolveAndRevalidateEvidence(obsDependingOnMio1!, {
    ownerId,
    mios: mimiIntelligenceService.getAllMios(ownerId),
  });
  assert.equal(
    revalidated.validEntries.some((e) => e.id === src1.mio.id),
    false,
    'Revoked MIO must not appear in revalidated evidence'
  );
  assert.ok(revalidated.revokedCount >= 1);

  // 3. Cache is invalidated so recompiled intelligence excludes src1
  const bundleAfter = compileAestheticIntelligence({
    ownerId,
    mios: mimiIntelligenceService.getAllMios(ownerId),
  });
  for (const obs of bundleAfter.observations) {
    assert.equal(obs.evidenceIds.includes(src1.mio.id), false);
    assert.equal(obs.sourceMioIds.includes(src1.mio.id), false);
  }

  // 4. Suggestions never reference revoked MIO
  const suggestions = generateSurfaceSuggestions({
    snapshot: { ownerId, mios: mimiIntelligenceService.getAllMios(ownerId) },
    surface: 'pocket',
  });
  for (const sug of suggestions) {
    assert.equal(sug.evidenceIds.includes(src1.mio.id), false);
    assert.equal(sug.sourceMioIds.includes(src1.mio.id), false);
  }
  assert.ok(src2.mio.id && src3.mio.id);
});

test('revoking an observation via creator feedback immediately removes it from compiled observations', async () => {
  const ownerId = `owner_obs_revoke_${Date.now()}`;
  mimiIntelligenceService.setActiveOwner(ownerId);

  await mimiIntelligenceService.ingest({
    ownerId,
    text: 'Brutalist raw concrete wall with crisp morning shadow line',
    chamberOrigin: 'Pocket',
  });
  await mimiIntelligenceService.ingest({
    ownerId,
    text: 'Monolithic cast concrete corridor with raking architectural light',
    chamberOrigin: 'Studio',
  });
  await mimiIntelligenceService.ingest({
    ownerId,
    text: 'Board-formed concrete pavilion with quiet shadow joints',
    chamberOrigin: 'Scry',
  });

  const before = compileAestheticIntelligence({
    ownerId,
    mios: mimiIntelligenceService.getAllMios(ownerId),
  });
  assert.ok(before.observations.length > 0);
  const target = before.observations[0];

  recordSuggestionFeedback({
    ownerId,
    suggestionId: 'sug_revoke_1',
    action: 'revoke',
    observation: target,
    note: 'No longer reflects my taste',
  });

  const after = compileAestheticIntelligence({
    ownerId,
    mios: mimiIntelligenceService.getAllMios(ownerId),
  });
  assert.equal(
    after.observations.some((o) => o.id === target.id),
    false,
    'Revoked observation must be excluded immediately'
  );
});
