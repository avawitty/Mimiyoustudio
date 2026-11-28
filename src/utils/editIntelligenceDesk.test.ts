import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildCanonicalEditObjects,
  buildDefaultCompilation,
  auditEditCompilation,
  extractTasteGraphObservations,
  EDIT_EMBED_ITEM_SPECTRUM,
  inferEditEmbedArchetype,
  migrateLegacyEditObjects,
  migrateLegacyEditCompilation,
  EditObject,
  EditCompilation,
} from './editIntelligenceDesk';

test('buildCanonicalEditObjects returns 6 fashion-forward dossiers spanning embeddable archetypes with local assets', () => {
  const objects = buildCanonicalEditObjects();
  assert.equal(objects.length, 6, 'Should contain 6 fashion-forward canonical Edit dossiers');

  const expectedIds = [
    'dossier_edit_stagni_bodice',
    'dossier_edit_ichi_blazer',
    'dossier_edit_oxblood_clutch',
    'dossier_edit_sterling_cuff',
    'dossier_edit_fragrance_vessel',
    'dossier_edit_material_swatch',
  ];
  assert.deepEqual(
    objects.map((o) => o.id),
    expectedIds,
    'Canonical dossiers should use stable fashion-forward IDs'
  );

  for (const obj of objects) {
    assert.ok(obj.mediaUrl, `${obj.id} must have a local mediaUrl`);
    assert.ok(
      !obj.mediaUrl.includes('unsplash.com'),
      `${obj.id} must not rely on external Unsplash URLs`
    );
    assert.ok(obj.mediaUrl.startsWith('/assets/'), `${obj.id} must point to a local /assets/ path`);
    const diskPath = path.join(process.cwd(), 'public', obj.mediaUrl);
    assert.ok(fs.existsSync(diskPath), `Asset for ${obj.id} must exist on disk at ${diskPath}`);
    assert.ok(obj.embedArchetype, `${obj.id} must declare an embedArchetype`);
    assert.ok(
      Array.isArray(obj.embedHighlights) && obj.embedHighlights.length >= 3,
      `${obj.id} must define structured embedHighlights for embed cards`
    );
  }

  // Verify honest epistemic boundaries on Thimble sourcing garments and non-commercial references
  const clutch = objects.find((o) => o.id === 'dossier_edit_oxblood_clutch')!;
  assert.equal(clutch.kind, 'reference');
  assert.equal(clutch.verificationStatus, 'unverified');
  assert.equal(clutch.ownershipStatus, 'reference');
  assert.equal(clutch.embedArchetype, 'leather_goods');

  const swatch = objects.find((o) => o.id === 'dossier_edit_material_swatch')!;
  assert.equal(swatch.kind, 'material');
  assert.equal(swatch.embedArchetype, 'material_swatch');
  assert.equal(swatch.commerceOffers.length, 0);

  const ichi = objects.find((o) => o.id === 'dossier_edit_ichi_blazer')!;
  assert.equal(ichi.ownershipStatus, 'desired');
  assert.equal(ichi.attributes.wearCount, undefined, 'Thimble garments must not invent wear counts');
  assert.equal(ichi.attributes.purchasePrice, undefined, 'Thimble garments must not invent prices');
});

test('EDIT_EMBED_ITEM_SPECTRUM documents all 6 presented item archetypes and inference works', () => {
  assert.equal(EDIT_EMBED_ITEM_SPECTRUM.length, 6);
  const archetypes = new Set(EDIT_EMBED_ITEM_SPECTRUM.map((a) => a.id));
  for (const key of [
    'garment',
    'leather_goods',
    'jewellery',
    'fragrance',
    'material_swatch',
    'editorial_reference',
  ] as const) {
    assert.ok(archetypes.has(key), `Spectrum must include ${key}`);
  }

  const objects = buildCanonicalEditObjects();
  const coveredArchetypes = new Set(objects.map((o) => inferEditEmbedArchetype(o)));
  assert.ok(coveredArchetypes.has('garment'));
  assert.ok(coveredArchetypes.has('leather_goods'));
  assert.ok(coveredArchetypes.has('jewellery'));
  assert.ok(coveredArchetypes.has('fragrance'));
  assert.ok(coveredArchetypes.has('material_swatch'));
});

test('migrateLegacyEditObjects upgrades deprecated Unsplash seeds while preserving user-authored dossiers', () => {
  const userCustom: EditObject = {
    id: 'dossier_user_custom_01',
    kind: 'product',
    title: 'Custom Archival Trench',
    sourceIds: ['u1'],
    collectionIds: ['col_custom'],
    mediaIds: [],
    category: 'Outerwear',
    brandOrMaker: 'Independent Atelier',
    attributes: {},
    semioticTags: ['*archival-trench'],
    ownershipStatus: 'owned',
    evidenceIds: [],
    evidenceRecords: [],
    commerceOfferIds: [],
    commerceOffers: [],
    verificationStatus: 'verified',
    provenance: {
      uploader: 'User',
      collection: 'Custom',
      captureDate: '2026-10-01',
      sourcePermissions: 'Author verified',
      sourceEcosystemKind: 'external',
    },
  };

  const legacyBag: EditObject = {
    ...userCustom,
    id: 'dossier_burgundy_bag',
    title: 'Burgundy Leather Bag',
  };

  const migrated = migrateLegacyEditObjects([legacyBag, userCustom]);
  assert.equal(migrated.changed, true);
  assert.equal(migrated.items.length, 7, 'Should include 6 new canonical items + 1 preserved user item');
  assert.ok(!migrated.items.some((o) => o.id === 'dossier_burgundy_bag'));
  assert.ok(migrated.items.some((o) => o.id === 'dossier_user_custom_01'));

  // Re-running on already migrated items is a no-op
  const secondPass = migrateLegacyEditObjects(migrated.items);
  assert.equal(secondPass.changed, false);
});

test('migrateLegacyEditCompilation upgrades untouched seed compilation while preserving custom user titles', () => {
  const canonical = buildCanonicalEditObjects();
  const legacyUntouched: EditCompilation = {
    ...buildDefaultCompilation(canonical),
    id: 'compilation_seed_001',
    title: 'The Austere Capsule & Architectural Monograph',
    objectIds: ['dossier_burgundy_bag', 'dossier_boiled_wool_duster'],
  };

  const upgraded = migrateLegacyEditCompilation(legacyUntouched, canonical);
  assert.equal(upgraded.title, 'Sculptural Restraint: Silhouette, Object & Surface');
  assert.equal(upgraded.objectIds.length, 6);

  const customTitled: EditCompilation = {
    ...legacyUntouched,
    title: 'My Custom Autumn Folio',
  };
  const preservedTitle = migrateLegacyEditCompilation(customTitled, canonical);
  assert.equal(preservedTitle.title, 'My Custom Autumn Folio');
  assert.equal(preservedTitle.objectIds.length, 6);
});

test('auditEditCompilation detects missing outbound merchant links for products', () => {
  const objects = buildCanonicalEditObjects();
  const compilation = buildDefaultCompilation(objects);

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
  assert.ok(
    observations.every((o) => o.requiresUserApproval === true),
    'All observations must require explicit user approval'
  );
});
