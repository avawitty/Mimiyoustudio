import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAndRevalidateEvidence } from '../src/utils/tasteEvidenceResolver';
import { recordRevokedEvidenceIds } from '../src/utils/intelligencePrivacy';
import type { MimiIntelligenceObject } from '../src/types/mimiIntelligence';
import type { AestheticObservation } from '../src/types/aestheticIntelligence';

function makeMio(overrides: Partial<MimiIntelligenceObject> = {}): MimiIntelligenceObject {
  const id = overrides.id || `mio_${Math.random().toString(36).slice(2, 8)}`;
  return {
    id,
    ownerId: 'owner_ev_1',
    type: 'motif',
    memoryScope: 'taste',
    lifecycle: 'approved',
    epistemicStatus: 'observation',
    consent: { allowAnalysis: true, allowMemory: true, allowReuse: true, allowSharing: false },
    content: {
      text: 'Translucent silk organza over frosted clinical glass',
      structured: { title: 'Translucent organza study', chamberOrigin: 'Pocket', projectId: 'proj_a' },
    },
    provenance: { parentIds: [], sourceIds: [], createdAt: new Date().toISOString() },
    relationships: [],
    version: 1,
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function makeObservation(overrides: Partial<AestheticObservation> = {}): AestheticObservation {
  return {
    id: 'obs_ev_1',
    ownerId: 'owner_ev_1',
    type: 'recurrence',
    label: 'Translucent surfaces',
    summary: 'Recurring fascination with light-diffusing translucent textiles and glass.',
    dimensions: ['material', 'texture'],
    evidenceIds: [],
    sourceMioIds: [],
    relatedGraphNodeIds: [],
    evidenceRefs: [],
    independentSourceCount: 2,
    independentProjectCount: 2,
    confidence: 0.72,
    evidenceStrengthLabel: 'Recurring',
    evidenceStrengthScore: 0.72,
    scope: 'personal',
    status: 'proposed',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

test('resolveAndRevalidateEvidence strips revoked MIOs, rejected nodes, demo samples, unconsented MIOs, and cross-owner items', () => {
  const ownerId = `owner_ev_strip_${Date.now()}`;
  const validMio = makeMio({ id: 'mio_valid', ownerId });
  const revokedMio = makeMio({ id: 'mio_revoked', ownerId });
  const unconsentedMio = makeMio({
    id: 'mio_no_consent',
    ownerId,
    consent: { allowAnalysis: true, allowMemory: true, allowReuse: false, allowSharing: false },
  });
  const otherOwnerMio = makeMio({ id: 'mio_other_owner', ownerId: 'someone_else' });
  const demoMio = makeMio({ id: 'demo_sample_mio', ownerId, isDemoSample: true });

  recordRevokedEvidenceIds(ownerId, ['mio_revoked'], 'creator_revoked');

  const obs = makeObservation({
    ownerId,
    evidenceIds: [
      'mio_valid',
      'mio_revoked',
      'mio_no_consent',
      'mio_other_owner',
      'demo_sample_mio',
      'node_rejected',
      'node_valid',
      'pocket_demo',
    ],
    sourceMioIds: ['mio_valid', 'mio_revoked', 'mio_no_consent'],
  });

  const bundle = resolveAndRevalidateEvidence(obs, {
    ownerId,
    mios: [validMio, revokedMio, unconsentedMio, otherOwnerMio, demoMio],
    tasteNodes: [
      { id: 'node_rejected', ownerId, label: 'Neon chrome', approvalState: 'rejected' },
      { id: 'node_valid', ownerId, label: 'Frosted glass', approvalState: 'approved', sourceChamber: 'Taste Graph' },
    ],
    pocketItems: [
      { id: 'pocket_demo', userId: ownerId, isDemoSample: true, content: { zineTitle: 'Demo Zine' } },
    ],
  });

  const validIds = bundle.validEntries.map((e) => e.id).sort();
  assert.deepEqual(validIds, ['mio_valid', 'node_valid']);
  assert.equal(bundle.revokedCount, 1);
  assert.equal(bundle.excludedCount, 5);
  assert.equal(bundle.isStillSupported, true);
  assert.ok(bundle.chambersRepresented.includes('Pocket'));
  assert.ok(bundle.chambersRepresented.includes('Taste Graph'));
});

test('resolveAndRevalidateEvidence fails closed when all backing evidence is revoked or missing', () => {
  const ownerId = `owner_ev_empty_${Date.now()}`;
  const revokedMio = makeMio({ id: 'mio_gone', ownerId, lifecycle: 'archived' });

  const obs = makeObservation({
    ownerId,
    evidenceIds: ['mio_gone', 'nonexistent_ref_999'],
    sourceMioIds: ['mio_gone'],
  });

  const bundle = resolveAndRevalidateEvidence(obs, {
    ownerId,
    mios: [revokedMio],
  });

  assert.equal(bundle.validEntries.length, 0);
  assert.equal(bundle.isStillSupported, false);
  assert.equal(bundle.revokedCount, 1);
  assert.equal(bundle.excludedCount, 1);
});

test('resolveAndRevalidateEvidence blocks cross-owner observation inspection', () => {
  const obs = makeObservation({
    ownerId: 'owner_alpha',
    evidenceIds: ['mio_1'],
    sourceMioIds: ['mio_1'],
  });

  const bundle = resolveAndRevalidateEvidence(obs, {
    ownerId: 'owner_beta',
    mios: [makeMio({ id: 'mio_1', ownerId: 'owner_alpha' })],
  });

  assert.equal(bundle.validEntries.length, 0);
  assert.equal(bundle.isStillSupported, false);
  assert.equal(bundle.memoryScopeLabel, 'Unavailable');
});
