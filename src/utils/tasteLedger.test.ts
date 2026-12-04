import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildZineGenerateTasteEvent,
  computeEmbeddingDocId,
  computeTextHashHex,
  EMBEDDING_DIMENSIONS,
  HEX_HASH_REGEX,
  mergeTasteEvents,
  mergeTasteGraphs,
  normalizeTasteEvent,
  SAFE_BLUEPRINT_ID_REGEX,
  sanitizeSemanticEmbeddingForCloud,
  sanitizeTasteEventForCloud,
  sanitizeTasteGraphEdgeForCloud,
  sanitizeTasteGraphNodeForCloud,
  tasteDecisionToTasteEvent,
  tasteEventToTasteDecision,
} from './tasteLedger';
import type { TasteNode, ZineMetadata } from '../types';

test('computeEmbeddingDocId and computeTextHashHex produce deterministic blueprint-valid identifiers', () => {
  const hashA = computeTextHashHex('Travertine Limestone Sculpture');
  const hashB = computeTextHashHex('  travertine limestone sculpture  ');
  assert.equal(hashA, hashB);
  assert.match(hashA, HEX_HASH_REGEX);

  const docId = computeEmbeddingDocId('Travertine Limestone Sculpture');
  assert.match(docId, SAFE_BLUEPRINT_ID_REGEX);
  assert.equal(docId, `emb_${hashA}`);
});

test('sanitizeSemanticEmbeddingForCloud rejects deterministic_local fallback vectors and accepts valid 64d neural vectors', () => {
  const valid64 = Array.from({ length: EMBEDDING_DIMENSIONS }, (_, i) =>
    Number((Math.sin(i + 1) * 0.1).toFixed(5))
  );

  const rejectedFallback = sanitizeSemanticEmbeddingForCloud(
    {
      text: 'brutalist limestone gallery',
      values: valid64,
      source: 'deterministic_local',
      model: 'deterministic-local-64d',
    },
    'user_abc'
  );
  assert.equal(rejectedFallback, null);

  const rejectedWrongDim = sanitizeSemanticEmbeddingForCloud(
    {
      text: 'brutalist limestone gallery',
      values: [0.1, 0.2, 0.3],
      source: 'gemini_neural',
      model: 'gemini-embedding-2',
    },
    'user_abc'
  );
  assert.equal(rejectedWrongDim, null);

  const accepted = sanitizeSemanticEmbeddingForCloud(
    {
      text: 'Brutalist Limestone Gallery',
      values: valid64,
      source: 'gemini_neural',
      model: 'gemini-embedding-2',
      artifactType: 'zine',
      artifactId: 'zine_01',
    },
    'user_abc'
  );
  assert.ok(accepted);
  assert.equal(accepted.source, 'gemini_neural');
  assert.equal(accepted.dimensions, 64);
  assert.equal(accepted.values.length, 64);
  assert.equal(accepted.normalizedText, 'brutalist limestone gallery');
  assert.match(accepted.id, SAFE_BLUEPRINT_ID_REGEX);
  assert.match(accepted.textHash, HEX_HASH_REGEX);
});

test('tasteDecisionToTasteEvent maps gestures and enforces blueprint bounds', () => {
  const event = tasteDecisionToTasteEvent(
    {
      id: 'dec/bad chars! 123',
      decision: 'rejected',
      targetType: 'taste_node',
      targetId: 'node_glossy_pop',
      note: 'Too glossy and neon for my archive '.repeat(30),
      createdAt: 1760000000000,
    },
    'user_owner_1'
  );

  assert.equal(event.gesture, 'evolve');
  assert.equal(event.polarity, 'negative');
  assert.equal(event.origin, 'user_rejected');
  assert.equal(event.approvalState, 'rejected');
  assert.match(event.id, SAFE_BLUEPRINT_ID_REGEX);
  assert.ok(event.label.length <= 160);
  assert.ok(event.note.length <= 500);

  const cloudPayload = sanitizeTasteEventForCloud(event, 'user_owner_1');
  assert.equal(cloudPayload.ownerId, 'user_owner_1');
  assert.equal(cloudPayload.schemaVersion, 1);
  assert.ok(cloudPayload.fragmentIds.length <= 16);
  assert.ok(cloudPayload.dimensionTags.length <= 12);

  const roundTripDecision = tasteEventToTasteDecision(event);
  assert.equal(roundTripDecision.decision, 'rejected');
  assert.equal(roundTripDecision.approvalState, 'rejected');
});

test('buildZineGenerateTasteEvent captures tombstone materials, archetype, and semiotic lexicon provenance', () => {
  const zine: ZineMetadata = {
    id: 'zine_travertine_01',
    userId: 'user_1',
    userHandle: 'curator',
    isPublic: false,
    likes: 0,
    title: 'Travertine Silence',
    tone: 'Architectural',
    timestamp: 1765000000000,
    content: {
      title: 'Travertine Silence',
      archetype_identity: 'Monastic Brutalist',
      oracular_mirror: 'Quiet mineral massing.',
      tombstone: {
        title: 'Travertine Silence',
        temporal_range: '2026',
        materials: 'Unpolished travertine, Raw linen, Patinated bronze',
        source: 'Studio Archive',
        accession_note: 'ACC-01',
      },
      semioticTouchpoints: {
        lexicon: {
          term: 'monolith',
          definition: 'Quiet stone massing with chiaroscuro depth.',
        },
      },
      pages: [],
    } as any,
  };

  const event = buildZineGenerateTasteEvent(zine, 'user_1');
  assert.equal(event.gesture, 'generate');
  assert.equal(event.sourceChamber, 'zine');
  assert.equal(event.polarity, 'positive');
  assert.deepEqual(event.fragmentIds, ['zine_travertine_01']);
  assert.ok(event.dimensionTags.includes('Monastic Brutalist'));
  assert.ok(event.dimensionTags.some((t) => /travertine/i.test(t)));
  assert.ok(event.dimensionTags.includes('monolith'));
});

test('mergeTasteEvents and mergeTasteGraphs resolve conflicts deterministically and block self-loop edges', () => {
  const e1 = normalizeTasteEvent(
    { id: 'evt_1', label: 'Older', createdAt: 2000, updatedAt: 1000, gesture: 'capture', polarity: 'positive' },
    'u1'
  );
  const e1Newer = normalizeTasteEvent(
    { id: 'evt_1', label: 'Newer', createdAt: 2000, updatedAt: 2000, gesture: 'capture', polarity: 'positive' },
    'u1'
  );
  const e2 = normalizeTasteEvent(
    { id: 'evt_2', label: 'Second', createdAt: 1500, updatedAt: 1500, gesture: 'discover', polarity: 'positive' },
    'u1'
  );
  const mergedEvents = mergeTasteEvents([e1], [e1Newer, e2]);
  assert.equal(mergedEvents.length, 2);
  assert.equal(mergedEvents[0].id, 'evt_1');
  assert.equal(mergedEvents[0].label, 'Newer');

  const localNode: TasteNode = {
    id: 'node_a',
    label: 'Travertine',
    nodeType: 'color_material',
    source: 'archive_derived',
    approvalState: 'proposed',
    updatedAt: 1000,
  };
  const cloudRejected: TasteNode = {
    id: 'node_a',
    label: 'Travertine',
    nodeType: 'rejected_characteristic',
    source: 'user_stated',
    approvalState: 'rejected',
    semanticRing: 'boundary',
    updatedAt: 2000,
  };
  const cloudNodeB: TasteNode = {
    id: 'node_b',
    label: 'Linen',
    nodeType: 'color_material',
    source: 'user_stated',
    approvalState: 'approved',
    updatedAt: 1500,
  };

  const mergedGraph = mergeTasteGraphs(
    { nodes: [localNode], edges: [] },
    {
      nodes: [cloudRejected, cloudNodeB],
      edges: [
        {
          id: 'edge_self',
          sourceNodeId: 'node_a',
          targetNodeId: 'node_a',
          relation: 'references',
        },
        {
          id: 'edge_valid',
          sourceNodeId: 'node_a',
          targetNodeId: 'node_b',
          relation: 'contrasts_with',
        },
      ],
    }
  );
  assert.equal(mergedGraph.nodes.length, 2);
  assert.equal(mergedGraph.nodes.find((n) => n.id === 'node_a')?.approvalState, 'rejected');
  assert.equal(mergedGraph.edges.length, 1);
  assert.equal(mergedGraph.edges[0].id, 'edge_valid');

  const selfLoopSanitized = sanitizeTasteGraphEdgeForCloud(
    { id: 'e_loop', sourceNodeId: 'node_a', targetNodeId: 'node_a', relation: 'references' },
    'u1'
  );
  assert.equal(selfLoopSanitized, null);

  const cloudNode = sanitizeTasteGraphNodeForCloud(cloudRejected, 'u1');
  assert.equal(cloudNode.semanticRing, 'boundary');
  assert.equal(cloudNode.schemaVersion, 1);
});
