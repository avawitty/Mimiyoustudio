import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assessOriginalThought,
  buildStudioSeedFromInquiry,
  createInquiryDraft,
  hydrateValidatedInquiryFromCloud,
  INQUIRY_BLUEPRINT_LIMITS,
  linkZineToInquiryRecord,
  matchSupportingContext,
  mergeValidatedInquiries,
  reviseInquiryDraft,
  sanitizeValidatedInquiryForCloud,
  validateInquiryRecord,
} from './inquiryLifecycle';
import type { TasteNode, WardrobeItem, ZineMetadata } from '../types';

const SAMPLE_CORPUS = {
  zines: [
    {
      id: 'zine_travertine_01',
      userId: 'user_1',
      userHandle: '@ava',
      title: 'Travertine Quietude & Dry-Hand Wool',
      tone: 'Editorial',
      timestamp: Date.now() - 86_400_000,
      likes: 0,
      abstract: 'Study of honed mineral stone joints paired with unlined charcoal tailoring.',
      tags: ['travertine', 'wool', 'architecture'],
      content: {
        title: 'Travertine Quietude & Dry-Hand Wool',
        oracular_mirror: 'Stone holds shadow longer than gloss.',
      } as any,
    } as ZineMetadata,
  ],
  pocketItems: [],
  wardrobeItems: [
    {
      id: 'ward_coat_01',
      title: 'Unlined Dry-Hand Wool Overcoat',
      category: 'Outerwear',
      brandOrMaker: 'Studio Atelier',
      status: 'owned',
      imageUrl: '',
      materials: 'Dry-hand virgin wool',
      silhouette: 'Structured tailored overcoat',
      color: 'Charcoal Limestone',
      wearCount: 12,
      stylingNotes: 'Pairs with raw travertine tones and matte tailoring.',
      createdAt: new Date(Date.now() - 86_400_000).toISOString(),
      updatedAt: new Date(Date.now() - 86_400_000).toISOString(),
    } as WardrobeItem,
  ],
  anchors: [],
  tasteGraphNodes: [
    {
      id: 'node_approved_mineral',
      label: 'Honed Travertine Surfaces',
      nodeType: 'material',
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      semanticRing: 'core',
      description: 'Matte architectural stone with dry mineral grain.',
    } as TasteNode,
    {
      id: 'node_excluded_gloss',
      label: 'High-Gloss Travertine Plastic',
      nodeType: 'material',
      source: 'user_stated',
      approvalState: 'rejected',
      visibility: 'private',
      semanticRing: 'boundary',
      description: 'Explicitly rejected synthetic sheen.',
    } as TasteNode,
  ],
  tailorPaletteName: 'Mineral Archive',
  tailorKeywords: ['travertine', 'charcoal', 'matte'],
};

test('assessOriginalThought detects intent and extracts aesthetic dimensions', () => {
  const material = assessOriginalThought(
    'How does raw travertine architecture converse with tailored wool silhouettes?'
  );
  assert.equal(material.intent, 'material_study');
  assert.ok(material.title.startsWith('How does raw travertine'));
  assert.ok(!material.title.startsWith('Es '));
  assert.ok(material.structuredAssessment.aestheticDimensions.includes('Mineral & Brutalist Materiality'));
  assert.ok(material.structuredAssessment.aestheticDimensions.includes('Tailored Sartorial Craft'));
  assert.ok(material.structuredAssessment.guidingQuestions.length >= 3);

  const retrieval = assessOriginalThought('Find the materials in my wardrobe that work with this palette');
  assert.equal(retrieval.intent, 'retrieval');

  const interpretation = assessOriginalThought('Why do these 35mm monochrome shadow photos feel related?');
  assert.equal(interpretation.intent, 'interpretation');
});

test('matchSupportingContext surfaces relevant archive items and strictly excludes rejected Taste Graph boundaries', () => {
  const thought = 'Travertine stone joints paired with dry-hand wool tailoring';
  const assessed = assessOriginalThought(thought);
  const matched = matchSupportingContext(thought, assessed.structuredAssessment, SAMPLE_CORPUS);

  assert.ok(matched.some((m) => m.sourceChamber === 'zine' && m.sourceId === 'zine_travertine_01'));
  assert.ok(matched.some((m) => m.sourceChamber === 'wardrobe' && m.sourceId === 'ward_coat_01'));
  assert.ok(matched.some((m) => m.sourceChamber === 'taste_graph' && m.sourceId === 'node_approved_mineral'));
  assert.equal(
    matched.some((m) => m.sourceId === 'node_excluded_gloss'),
    false,
    'Excluded / rejected boundary Taste Graph nodes must never be attached as supporting context'
  );
});

test('reviseInquiryDraft and validateInquiryRecord run the full User Review -> Validated Inquiry -> TasteEvent lifecycle', () => {
  const draft = createInquiryDraft({
    ownerId: 'user_123',
    originalThought: 'How does raw travertine architecture converse with tailored wool silhouettes?',
    corpus: SAMPLE_CORPUS,
  });

  assert.equal(draft.status, 'in_review');
  assert.equal(draft.revisionCount, 0);

  const revised = reviseInquiryDraft(draft, {
    newReviewNote: 'Focus specifically on dry-hand wool and matte shadow joints.',
    intent: 'editorial_synthesis',
  });
  assert.equal(revised.status, 'revised');
  assert.equal(revised.revisionCount, 1);
  assert.equal(revised.intent, 'editorial_synthesis');
  assert.ok(revised.proposal.summary.includes('dry-hand wool'));

  const { record, tasteEvent } = validateInquiryRecord(revised, 'user_123');
  assert.equal(record.status, 'validated');
  assert.equal(record.stage, 'validated_inquiry');
  assert.ok(record.validatedAt && record.validatedAt > 0);
  assert.equal(record.tasteEventId, tasteEvent.id);

  assert.equal(tasteEvent.gesture, 'calibrate');
  assert.equal(tasteEvent.origin, 'user_confirmed');
  assert.equal(tasteEvent.targetType, 'validated_inquiry');
  assert.equal(tasteEvent.targetId, record.id);
  assert.ok(tasteEvent.fragmentIds.length > 0);

  const linked = linkZineToInquiryRecord(record, 'zine_new_99');
  assert.equal(linked.stage, 'knowledge_record');
  assert.ok(linked.linkedZineIds.includes('zine_new_99'));

  const seed = buildStudioSeedFromInquiry(linked);
  assert.ok(seed.promptText.includes('Validated direction: Focus specifically on dry-hand wool'));
  assert.ok(seed.scrySeedQuery.includes('::'));
});

test('validateInquiryRecord rejects blank original thought', () => {
  const blankDraft = createInquiryDraft({
    ownerId: 'user_123',
    originalThought: '   ',
    corpus: SAMPLE_CORPUS,
  });
  assert.throws(
    () => validateInquiryRecord(blankDraft, 'user_123'),
    /Original thought is required/
  );
});

test('sanitizeValidatedInquiryForCloud enforces blueprint bounds and round-trips through hydrate & merge', () => {
  const draft = createInquiryDraft({
    ownerId: 'user_abc',
    originalThought: 'Travertine monograph '.repeat(120),
    corpus: SAMPLE_CORPUS,
  });
  const { record } = validateInquiryRecord(draft, 'user_abc');
  const cloudPayload = sanitizeValidatedInquiryForCloud(record, 'user_abc');

  assert.ok(cloudPayload.originalThought.length <= INQUIRY_BLUEPRINT_LIMITS.originalThoughtMaxLength);
  assert.ok(cloudPayload.title.length <= INQUIRY_BLUEPRINT_LIMITS.titleMaxLength);
  assert.equal(cloudPayload.ownerId, 'user_abc');
  assert.equal(cloudPayload.schemaVersion, 1);

  const hydrated = hydrateValidatedInquiryFromCloud(
    {
      ...cloudPayload,
      createdAt: { toMillis: () => 1700000000000 },
      updatedAt: { toMillis: () => 1700000500000 },
    },
    cloudPayload.id
  );
  assert.ok(hydrated);
  assert.equal(hydrated!.id, record.id);
  assert.equal(hydrated!.status, 'validated');

  const localWithZine = linkZineToInquiryRecord(
    { ...record, updatedAt: 1700000100000 },
    'zine_local_1'
  );
  const merged = mergeValidatedInquiries([localWithZine], [hydrated!]);
  assert.equal(merged.length, 1);
  assert.ok(merged[0].linkedZineIds.includes('zine_local_1'));
  assert.equal(merged[0].stage, 'knowledge_record');
});
