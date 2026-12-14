import test from 'node:test';
import assert from 'node:assert/strict';
import type { MimiIntelligenceObject } from '../src/types/mimiIntelligence';
import {
  extractAestheticAttributes,
  retrieveHybridSemanticEvidence,
} from '../src/services/semanticRetrievalService';
import { mimiIntelligenceService } from '../src/services/mimiIntelligenceService';

function makeMio(overrides: Partial<MimiIntelligenceObject> = {}): MimiIntelligenceObject {
  const now = new Date().toISOString();
  return {
    id: `mio_${Math.random().toString(36).slice(2, 8)}`,
    ownerId: 'owner_sem_1',
    type: 'source',
    version: 1,
    content: {
      text: 'Reflective chrome surfaces inside a clinical white corridor with translucent organza drapery.',
      structured: { title: 'Clinical Corridor Study', chamberOrigin: 'Pocket' },
    },
    provenance: {
      parentIds: [],
      sourceIds: [],
      createdAt: now,
    },
    epistemicStatus: 'observation',
    consent: {
      allowAnalysis: true,
      allowMemory: true,
      allowReuse: true,
      allowSharing: false,
    },
    lifecycle: 'approved',
    memoryScope: 'taste',
    relationships: [],
    isDemoSample: false,
    updatedAt: now,
    ...overrides,
  };
}

test('extractAestheticAttributes detects structured attributes across multiple aesthetic dimensions', () => {
  const attrs = extractAestheticAttributes(
    'Translucent organza silk over polished chrome in a clinical interior with raking shadow joints and serif colophon typography'
  );
  const dims = new Set(attrs.map((a) => a.dimension));
  assert.ok(dims.has('material'));
  assert.ok(dims.has('lighting'));
  assert.ok(dims.has('typography'));
  assert.ok(dims.has('spatial_quality'));
});

test('retrieveHybridSemanticEvidence assigns zero positive floor to unrelated queries and ranks semantic/explicit matches higher', () => {
  const ownerId = 'owner_sem_1';
  const relevantExplicit = makeMio({
    id: 'mio_rel_explicit',
    ownerId,
    epistemicStatus: 'user_statement',
    memoryScope: 'taste',
    content: {
      text: 'Translucent textiles and reflective chrome surfaces in clinical interiors.',
      structured: { title: 'Reflective Translucent Study' },
    },
  });
  const semanticNeighbor = makeMio({
    id: 'mio_rel_neighbor',
    ownerId,
    content: {
      text: 'Sheer voile fabric hanging beside brushed aluminum glass partitions.',
      structured: { title: 'Glass & Voile Partition' },
    },
  });
  const unrelated = makeMio({
    id: 'mio_unrelated',
    ownerId,
    content: {
      text: 'Baroque ornate gilded banquet table with playful flamboyant carnival colors.',
      structured: { title: 'Banquet Study' },
    },
  });

  const results = retrieveHybridSemanticEvidence({
    ownerId,
    query: 'translucent textiles reflective clinical interiors',
    mios: [unrelated, semanticNeighbor, relevantExplicit],
  });

  assert.ok(results.length >= 1, 'Relevant evidence should be retrieved');
  assert.equal(results[0].mio.id, 'mio_rel_explicit', 'Explicit matching preference should rank first');
  assert.ok(
    !results.some((r) => r.mio.id === 'mio_unrelated'),
    'Completely unrelated evidence must never receive a positive retrieval floor'
  );

  // Completely unrelated query returns empty array (silence)
  const emptyResults = retrieveHybridSemanticEvidence({
    ownerId,
    query: 'quantum astrophysics nebula telescope calibration',
    mios: [relevantExplicit, semanticNeighbor],
  });
  assert.equal(emptyResults.length, 0, 'Unrelated query must return empty results');
});

test('retrieveHybridSemanticEvidence enforces fail-closed privacy, demo quarantine, and deduplicates derivative copies', () => {
  const ownerId = 'owner_sem_priv';
  const valid = makeMio({
    id: 'mio_valid',
    ownerId,
    content: {
      text: 'Raw linen and travertine stone plinth in north light.',
      structured: { title: 'Linen & Travertine', url: 'https://cdn.example.com/linen-01.jpg' },
    },
  });
  const duplicateCrop = makeMio({
    id: 'mio_valid_crop',
    ownerId,
    content: {
      text: 'Raw linen and travertine stone plinth in north light crop.',
      structured: { title: 'Linen & Travertine crop', url: 'https://cdn.example.com/linen-01_crop.jpg' },
    },
  });
  const demoSample = makeMio({
    id: 'demo_linen',
    ownerId,
    isDemoSample: true,
    content: { text: 'Raw linen and travertine stone demo.' },
  });
  const noReuseConsent = makeMio({
    id: 'mio_no_reuse',
    ownerId,
    consent: { allowAnalysis: true, allowMemory: true, allowReuse: false, allowSharing: false },
    content: { text: 'Raw linen and travertine stone private.' },
  });
  const otherOwner = makeMio({
    id: 'mio_other_owner',
    ownerId: 'someone_else',
    content: { text: 'Raw linen and travertine stone.' },
  });

  const results = retrieveHybridSemanticEvidence({
    ownerId,
    query: 'raw linen travertine stone',
    mios: [valid, duplicateCrop, demoSample, noReuseConsent, otherOwner],
  });

  assert.equal(results.length, 1, 'Duplicate crops must collapse to 1 and ineligible records must be excluded');
  assert.equal(results[0].mio.id, 'mio_valid');
});

test('mimiIntelligenceService.analyze extracts real structured motifs with evidence-grounded confidence (not fixed 80)', async () => {
  const ownerId = `owner_analyze_${Date.now()}`;
  mimiIntelligenceService.setActiveOwner(ownerId);
  const src = await mimiIntelligenceService.ingest({
    ownerId,
    text: 'Translucent silk organza suspended in a clinical white interior with raking hard shadow.',
    chamberOrigin: 'Pocket',
  });

  const proposals = await mimiIntelligenceService.analyze(src.mio.id);
  assert.ok(proposals.length >= 1);
  assert.equal(proposals[0].mio.provenance.modelVersion, 'mimi_semantic_extractor_v2');
  assert.notEqual(proposals[0].mio.confidence, 80, 'Confidence must be evidence-grounded, not hardcoded 80');
  const structured = proposals[0].mio.content.structured as Record<string, unknown>;
  assert.ok(typeof structured.dimension === 'string', 'Structured dimension must be extracted');
});
