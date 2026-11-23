import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCanonicalEditObjects,
  buildDefaultCompilation,
  auditEditCompilation,
  extractTasteGraphObservations,
  EditObject,
  EditCompilation,
} from './editIntelligenceDesk';

test('buildCanonicalEditObjects returns seed dossiers with user example specifications', () => {
  const objects = buildCanonicalEditObjects();
  assert.ok(objects.length >= 4, 'Should contain at least 4 canonical dossiers');

  const burgundyBag = objects.find((o) => o.id === 'dossier_burgundy_bag');
  assert.ok(burgundyBag, 'Burgundy Leather Bag dossier must exist');
  assert.equal(burgundyBag.title, 'Burgundy Leather Bag');
  assert.equal(burgundyBag.kind, 'reference');
  assert.equal(burgundyBag.verificationStatus, 'unverified');
  assert.equal(burgundyBag.ownershipStatus, 'reference');
  assert.equal(burgundyBag.category, 'Accessories');
  assert.ok(burgundyBag.semioticTags.includes('*burgundy-leather'));
  assert.equal(burgundyBag.provenance.sourceEcosystemKind, 'pocket');
});

test('auditEditCompilation detects missing outbound merchant links for products', () => {
  const objects = buildCanonicalEditObjects();
  const compilation = buildDefaultCompilation(objects);

  // Add an unverified product with no merchant offers
  const mockUnlinkedProduct: EditObject = {
    id: 'test_product_no_link',
    kind: 'product',
    title: 'Unlinked Structured Trench',
    sourceIds: ['s1'],
    collectionIds: ['c1'],
    mediaIds: ['m1'],
    category: 'Outerwear',
    brandOrMaker: 'Test Brand',
    attributes: {},
    semioticTags: ['*trench'],
    ownershipStatus: 'desired',
    evidenceIds: [],
    evidenceRecords: [],
    commerceOfferIds: [],
    commerceOffers: [],
    verificationStatus: 'unverified',
    provenance: {
      uploader: 'Curator',
      collection: 'Test',
      captureDate: '2026-03-20',
      sourcePermissions: 'Open',
      sourceEcosystemKind: 'external',
    },
  };

  const testCompilation: EditCompilation = {
    ...compilation,
    objectIds: ['test_product_no_link'],
  };

  const flags = auditEditCompilation(testCompilation, [mockUnlinkedProduct]);
  const missingLinkFlag = flags.find((f) => f.type === 'missing_commerce_link');
  assert.ok(missingLinkFlag, 'Should flag missing outbound merchant offer');
  assert.equal(missingLinkFlag.severity, 'warning');
});

test('auditEditCompilation flags duplicate objects with same title', () => {
  const objects = buildCanonicalEditObjects();
  const first = objects[0];
  const duplicate: EditObject = {
    ...first,
    id: 'dup_first_id',
    title: first.title,
  };

  const compilation: EditCompilation = {
    ...buildDefaultCompilation(objects),
    objectIds: [first.id, duplicate.id],
  };

  const flags = auditEditCompilation(compilation, [first, duplicate]);
  const dupFlag = flags.find((f) => f.type === 'duplicate_object');
  assert.ok(dupFlag, 'Should identify duplicate object titles');
});

test('extractTasteGraphObservations extracts tags with user approval flag', () => {
  const objects = buildCanonicalEditObjects();
  const compilation = buildDefaultCompilation(objects);
  const observations = extractTasteGraphObservations(compilation, objects);

  assert.ok(observations.length > 0, 'Should extract observations from semiotic tags');
  assert.ok(observations.every((o) => o.requiresUserApproval === true), 'All observations must require explicit user approval');
});
