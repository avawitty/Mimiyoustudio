import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveCapabilityRoute,
  CapabilityValidationError,
  createTaggedEmbeddingVector,
  computeSafeCosineSimilarity,
  IncompatibleEmbeddingSpaceError,
  NEURAL_EMBEDDING_SPACE_ID,
  DETERMINISTIC_FALLBACK_EMBEDDING_SPACE_ID,
} from '../src/services/aiCapabilityRegistry';
import { buildPublicPublicationJsonLd } from '../src/utils/semanticGraph';
import {
  evaluateEditReportEmbedAuthorization,
  EMBED_REVOCABILITY_NOTICE,
} from '../src/utils/embedDistribution';

test('P2 AI Capability Registry — strictly separates speech_synthesis from music_composition and isolates embedding spaces', () => {
  const ttsRoute = resolveCapabilityRoute('speech_synthesis');
  const musicRoute = resolveCapabilityRoute('music_composition');
  const embedRoute = resolveCapabilityRoute('semantic_embeddings');

  assert.equal(ttsRoute.model, 'gemini-2.5-flash-preview-tts');
  assert.equal(ttsRoute.modality, 'speech_audio');
  assert.equal(musicRoute.model, 'lyria-realtime-exp');
  assert.equal(musicRoute.modality, 'music_audio');
  assert.equal(embedRoute.model, 'gemini-embedding-2');
  assert.equal(embedRoute.modality, 'embedding');

  // Negative: cannot route Lyria music model as speech_synthesis or generative model as embeddings
  assert.throws(
    () => resolveCapabilityRoute('speech_synthesis', 'lyria-realtime-exp'),
    (err: any) => err instanceof CapabilityValidationError && err.code === 'INCOMPATIBLE_MODEL_FOR_CAPABILITY'
  );
  assert.throws(
    () => resolveCapabilityRoute('semantic_embeddings', 'gemini-4-hydrogen'),
    (err: any) => err instanceof CapabilityValidationError && err.code === 'INCOMPATIBLE_MODEL_FOR_CAPABILITY'
  );

  // Embedding space isolation: same space succeeds; neural vs deterministic fallback MUST throw!
  const neuralA = createTaggedEmbeddingVector({
    source: 'gemini_neural',
    model: 'gemini-embedding-2',
    values: Array(64).fill(0.125),
  });
  const neuralB = createTaggedEmbeddingVector({
    source: 'gemini_neural',
    model: 'gemini-embedding-2',
    values: Array(64).fill(0.125),
  });
  const fallbackVec = createTaggedEmbeddingVector({
    source: 'deterministic_local',
    values: Array(64).fill(0.125),
  });

  assert.equal(neuralA.embeddingSpaceId, NEURAL_EMBEDDING_SPACE_ID);
  assert.equal(fallbackVec.embeddingSpaceId, DETERMINISTIC_FALLBACK_EMBEDDING_SPACE_ID);
  assert.ok(Math.abs(computeSafeCosineSimilarity(neuralA, neuralB) - 1) < 1e-6);

  assert.throws(
    () => computeSafeCosineSimilarity(neuralA, fallbackVec),
    (err: any) => err instanceof IncompatibleEmbeddingSpaceError && err.code === 'INCOMPATIBLE_EMBEDDING_SPACE'
  );
});

test('P2 Semantic Edition JSON-LD — emits canonical URN, public isBasedOn lineage, and public-only citations while excluding private Knowledge Ledger entities', () => {
  const jsonLd = buildPublicPublicationJsonLd({
    slug: 'limestone-silence',
    visibility: 'public',
    isPersisted: true,
    zine: {
      id: 'z_pub_1',
      userId: 'alice_uid',
      userHandle: 'alice_atelier',
      likes: 0,
      title: 'Limestone & Silence',
      slug: 'limestone-silence',
      tone: 'Chic',
      isPublic: true,
      visibility: 'public',
      revisionNumber: 2,
      timestamp: Date.now(),
      content: {
        title: 'Limestone & Silence',
        oracular_mirror: 'Cut stone endures.',
        expanded_reflection: 'Architectural study in mineral restraint.',
        pages: [],
      } as any,
    },
    approvedPredecessors: [
      { slug: 'quarry-prelude', title: 'Quarry Prelude', visibility: 'public' },
      { slug: 'secret-private-draft', title: 'Private Draft Should Never Leak', visibility: 'private' },
    ],
    approvedCitations: [
      {
        title: 'Public Architectural Archive',
        url: 'https://example.org/archival-limestone',
        canonicalRef: 'urn:mimi:knowledge:dossier:private_dos_99', // Private Knowledge Ledger URN must NOT leak!
        publicationPermission: true,
      },
      {
        title: 'Private Personal Note',
        url: 'https://example.org/private-note',
        publicationPermission: false,
      },
    ],
  });

  const pubNode = jsonLd['@graph'][0] as any;
  assert.equal(pubNode.identifier, 'urn:mimi:edition:publication:limestone-silence@v2');
  assert.equal(Array.isArray(pubNode.isBasedOn), true);
  assert.equal(pubNode.isBasedOn.length, 1);
  assert.equal(pubNode.isBasedOn[0].identifier, 'urn:mimi:edition:publication:quarry-prelude');

  const serialized = JSON.stringify(jsonLd);
  assert.ok(!serialized.includes('secret-private-draft'), 'Private predecessor must never leak into JSON-LD');
  assert.ok(!serialized.includes('Private Personal Note'), 'Unpermitted citation must never leak into JSON-LD');
  assert.ok(!serialized.includes('urn:mimi:knowledge:'), 'Private Knowledge Ledger URNs must never leak into JSON-LD');
});

test('P2 Edit Embed Consolidation — blocks private/draft Edits, escapes HTML attributes, and distinguishes revocable vs static distribution', () => {
  // Negative: private Edit report blocked
  const privateResult = evaluateEditReportEmbedAuthorization({
    report: {
      id: 'ed_priv',
      title: 'Private Closet Study',
      status: 'published',
      visibility: 'private',
      embedToken: 'tok_1234567890',
    },
    template: 'field_review',
    origin: 'https://www.mimi.you',
  });
  assert.equal(privateResult.allowed, false);
  assert.equal(privateResult.reason, 'private_draft');
  assert.equal(privateResult.iframeHtml, '');

  // Positive: published public Edit report generates escaped cookie-less iframe + revocability notice
  const publicResult = evaluateEditReportEmbedAuthorization({
    report: {
      id: 'ed_pub',
      title: 'Limestone "Coat" <Archive>',
      status: 'published',
      visibility: 'public',
      embedToken: 'tok_public_edit_12345',
      editorialMode: 'independent_critique',
    },
    template: 'capsule_lookbook',
    origin: 'https://www.mimi.you',
  });
  assert.equal(publicResult.allowed, true);
  assert.equal(publicResult.requiresAuthCookies, false);
  assert.ok(publicResult.iframeHtml.includes('&quot;Coat&quot; &lt;Archive&gt;'));
  assert.equal(EMBED_REVOCABILITY_NOTICE.hostedIframe.revocable, true);
  assert.equal(EMBED_REVOCABILITY_NOTICE.staticDistribution.revocable, false);
});
