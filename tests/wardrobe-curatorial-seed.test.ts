import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { WardrobeItem } from '../src/types';
import {
  MIMI_CURATORIAL_SEED_IDS,
  WARDROBE_SEED_MIGRATION_VERSION,
  buildCanonicalCuratorialWardrobeBaseItems,
  parseWardrobeSeedCsv,
  isUnmodifiedLegacyDemoRecord,
  planWardrobeSeedMigration,
} from '../src/utils/wardrobeCuratorialSeed';
import {
  buildDefaultWardrobeItems,
  computeEconomicCostPerWear,
  logGarmentWearEvent,
  transitionSourcingToAcquired,
  synthesizeAuditableClaimStatement,
} from '../src/utils/wardrobeIntelligence';
import { OMNI_WARDROBE_DEFAULTS } from '../src/utils/wardrobeDefaults';
import { buildUnifiedSpecimenIndex } from '../src/utils/referenceCompiler';
import {
  buildWardrobeAlias,
  createWardrobeMaterialReference,
  resolveMaterialReferences,
} from '../src/utils/materialReferenceResolver';

const makeLegacyDefaultRecord = (overrides: Partial<WardrobeItem> = {}): WardrobeItem => ({
  id: 'wardrobe_01',
  specimenCode: 'WARDROBE / SPECIMEN 001',
  starTag: '*boiled-wool-duster',
  title: 'Boiled Wool Duster',
  category: 'Outerwear',
  brandOrMaker: 'Atelier Scarpa',
  status: 'owned',
  condition: 'Good',
  isDemoRecord: true,
  placeholderStatus: 'omni_default',
  imageUrl: OMNI_WARDROBE_DEFAULTS.garment_placeholder.svgDataUri,
  materials: '100% boiled Italian virgin wool',
  fiber: '100% boiled Italian virgin wool',
  silhouette: 'Oversized, columnar, unpadded shoulder, raw selvage hem',
  color: 'Charcoal Basalt',
  purchasePrice: 688,
  wearCount: 16,
  observations: [
    {
      id: 'obs_1',
      garmentId: 'wardrobe_01',
      category: 'Material',
      note: 'Original demo note 1',
      provenance: 'personal_observation',
      createdAt: '2026-10-12T09:30:00.000Z',
    },
    {
      id: 'obs_2',
      garmentId: 'wardrobe_01',
      category: 'Fit',
      note: 'Original demo note 2',
      provenance: 'personal_observation',
      createdAt: '2026-09-28T18:15:00.000Z',
    },
    {
      id: 'obs_3',
      garmentId: 'wardrobe_01',
      category: 'Critique',
      note: 'Original demo note 3',
      provenance: 'documented',
      createdAt: '2026-08-19T12:00:00.000Z',
    },
  ],
  wearEvents: [
    { id: 'wear_1', garmentId: 'wardrobe_01', date: '2026-10-20', occasion: 'Gallery' },
    { id: 'wear_2', garmentId: 'wardrobe_01', date: '2026-10-04', occasion: 'Studio' },
  ],
  createdAt: '2025-10-01T12:00:00.000Z',
  updatedAt: '2026-10-20T12:00:00.000Z',
  ...overrides,
});

// ---------------------------------------------------------------------------
// A. Migration & Preservation Acceptance Tests
// ---------------------------------------------------------------------------

test('A1: Fresh account initializes with exact 5 canonical specimens in curated order with zero duplicates', () => {
  const items = buildDefaultWardrobeItems();
  assert.equal(items.length, 5);
  assert.deepEqual(
    items.map((i) => i.id),
    [...MIMI_CURATORIAL_SEED_IDS]
  );

  // Unique IDs, unique *name-tags, unique @aliases
  assert.equal(new Set(items.map((i) => i.id)).size, 5);
  assert.equal(new Set(items.map((i) => i.starTag)).size, 5);
  assert.equal(new Set(items.map((i) => buildWardrobeAlias(i))).size, 5);
});

test('A2: Untouched legacy demo defaults are replaced while user-authored garments and modified demo records are preserved', () => {
  const canonicalSeeds = buildDefaultWardrobeItems();
  const untouchedLegacy = makeLegacyDefaultRecord({ id: 'wardrobe_01' });
  const modifiedLegacy = makeLegacyDefaultRecord({
    id: 'wardrobe_02',
    title: 'My Resoled Chalk Mules',
    brandOrMaker: 'The Row Archive',
    status: 'owned',
    wearCount: 27,
    purchasePrice: 790,
    materials: 'Unlined buttery calfskin leather, 15mm stacked wood heel',
    silhouette: 'Minimalist glove fit, architectural square toe box',
    color: 'Chalk Alabaster',
    observations: [],
    wearEvents: [],
  });
  const userAuthoredGarment: WardrobeItem = {
    id: 'user_vintage_trench_99',
    title: '1994 Gabardine Trench',
    category: 'Outerwear',
    brandOrMaker: 'Vintage Archive',
    status: 'owned',
    isDemoRecord: false,
    imageUrl: 'data:image/jpeg;base64,/9j/4AAQ',
    materials: '100% cotton gabardine',
    silhouette: 'Raglan sleeve belted coat',
    color: 'Stone Khaki',
    wearCount: 14,
    createdAt: '2026-08-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
  };

  assert.equal(isUnmodifiedLegacyDemoRecord(untouchedLegacy), true);
  assert.equal(isUnmodifiedLegacyDemoRecord(modifiedLegacy), false);
  assert.equal(isUnmodifiedLegacyDemoRecord(userAuthoredGarment), false);

  const plan = planWardrobeSeedMigration(
    [untouchedLegacy, modifiedLegacy, userAuthoredGarment],
    canonicalSeeds,
    false
  );

  assert.equal(plan.version, WARDROBE_SEED_MIGRATION_VERSION);
  assert.equal(plan.migrated, true);
  assert.deepEqual(plan.replacedLegacyIds, ['wardrobe_01']);
  assert.deepEqual(plan.protectedLegacyIds, ['wardrobe_02']);
  assert.deepEqual(plan.preservedUserIds, ['user_vintage_trench_99']);
  assert.deepEqual(plan.insertedSeedIds, [...MIMI_CURATORIAL_SEED_IDS]);

  // Resulting items contain all 5 canonical seeds + modifiedLegacy + userAuthoredGarment, without untouchedLegacy
  const resultIds = plan.nextItems.map((i) => i.id);
  assert.equal(resultIds.includes('wardrobe_01'), false);
  assert.equal(resultIds.includes('wardrobe_02'), true);
  assert.equal(resultIds.includes('user_vintage_trench_99'), true);
  for (const seedId of MIMI_CURATORIAL_SEED_IDS) {
    assert.equal(resultIds.includes(seedId), true);
  }

  // Re-running migration after completion is strictly idempotent
  const secondRun = planWardrobeSeedMigration(plan.nextItems, canonicalSeeds, true);
  assert.equal(secondRun.migrated, false);
  assert.deepEqual(secondRun.nextItems, plan.nextItems);
});

// ---------------------------------------------------------------------------
// B. Garment Data Integrity & Anti-Fabrication Acceptance Tests
// ---------------------------------------------------------------------------

test('B: All 5 canonical pieces belong to Thimble with zero fabricated ownership, pricing, wears, or ICHI fiber', () => {
  const items = buildDefaultWardrobeItems();

  for (const item of items) {
    assert.equal(item.status, 'considering', `${item.id} must start in Thimble (considering)`);
    assert.equal(item.wearCount, 0);
    assert.deepEqual(item.wearEvents, []);
    assert.deepEqual(item.observations, []);
    assert.equal(item.purchasePrice, undefined);
    assert.equal(item.sourcingHistory?.receiptVerified, false);
    assert.equal(item.sourcingHistory?.acquiredAt, undefined);
    assert.equal(item.isDemoRecord, true);
    assert.equal(computeEconomicCostPerWear(item.purchasePrice, item.wearCount, item.status), null);
    assert.equal(logGarmentWearEvent(item, { occasion: 'Test' }).wearCount, 0);
  }

  // JULIA ALLERT maps Knitwear -> Tops while retaining *knitwear semantic tag
  const julia = items.find((i) => i.id === 'mimi_seed_julia')!;
  assert.equal(julia.category, 'Tops');
  assert.equal(julia.starTag, '*knitwear');
  assert.ok(julia.aestheticTags?.includes('*knitwear'));

  // ICHI fiber & weight remain unknown / empty (never fabricated)
  const ichi = items.find((i) => i.id === 'mimi_seed_ichi')!;
  assert.equal(ichi.materials, '');
  assert.equal(ichi.fiber, undefined);
  assert.equal(ichi.weight, undefined);
  assert.match(synthesizeAuditableClaimStatement(ichi), /undocumented \[Unverified\]/);

  // Unverified listing claims are separated from documented evidence
  const rohe = items.find((i) => i.id === 'mimi_seed_rohe')!;
  const roheMatClaim = rohe.claims?.find((c) => c.id.includes('materials'));
  assert.equal(roheMatClaim?.provenance, 'unverified');

  // Acquisition requires explicit transition and does not auto-verify receipt
  const acquired = transitionSourcingToAcquired(rohe, 1290, 'RÓHE Store');
  assert.equal(acquired.status, 'owned');
  assert.equal(acquired.sourcingHistory?.receiptVerified, false);
});

// ---------------------------------------------------------------------------
// C. 18-Column CSV Ingestion Contract Test
// ---------------------------------------------------------------------------

test('C: CSV manifest parser maps all 18 columns of mimi_wardrobe_seed_items_d23921b7.csv accurately', () => {
  const csvPath = path.resolve(
    process.cwd(),
    'public/assets/aistudio/mimi_wardrobe_seed_items_d23921b7.csv'
  );
  const csvText = fs.readFileSync(csvPath, 'utf8');
  const parsed = parseWardrobeSeedCsv(csvText);

  assert.equal(parsed.length, 5);
  assert.deepEqual(
    parsed.map((i) => i.id),
    [...MIMI_CURATORIAL_SEED_IDS]
  );

  // Knitwear -> Tops + *knitwear preserved
  const julia = parsed.find((i) => i.id === 'mimi_seed_julia')!;
  assert.equal(julia.category, 'Tops');
  assert.equal(julia.starTag, '*knitwear');

  // Blank price -> undefined, Thimble -> considering, False/True booleans parsed
  for (const item of parsed) {
    assert.equal(item.status, 'considering');
    assert.equal(item.purchasePrice, undefined);
    assert.equal(item.wearCount, 0);
    assert.equal(item.sourcingHistory?.receiptVerified, false);
    assert.equal(item.isDemoRecord, true);
  }

  // No duplicate *name-tags even when CSV has *outerwear on two outerwear rows
  assert.equal(new Set(parsed.map((i) => i.starTag)).size, 5);
  const ichi = parsed.find((i) => i.id === 'mimi_seed_ichi')!;
  assert.equal(ichi.materials, '');
  assert.equal(ichi.weight, undefined);
});

// ---------------------------------------------------------------------------
// D. Image Assets & Missing-Image UI Resilience Acceptance Tests
// ---------------------------------------------------------------------------

test('D: Four photographed pieces map front primary + secondary slots to existing local files; RÓHE remains clean pending_photo', () => {
  const items = buildCanonicalCuratorialWardrobeBaseItems();

  const rohe = items.find((i) => i.id === 'mimi_seed_rohe')!;
  assert.equal(rohe.imageUrl, '');
  assert.deepEqual(rohe.images, []);
  assert.equal(rohe.placeholderStatus, 'pending_photo');

  const expectedSecondaryRoles: Record<string, string> = {
    mimi_seed_julia: 'on_body',
    mimi_seed_maxmara: 'back',
    mimi_seed_stagni: 'detail',
    mimi_seed_ichi: 'back',
  };

  for (const [id, secondaryRole] of Object.entries(expectedSecondaryRoles)) {
    const item = items.find((i) => i.id === id)!;
    assert.ok(item.imageUrl.startsWith('/assets/aistudio/'), `${id} must point to local uploaded asset`);
    assert.equal(item.images?.length, 2, `${id} must include front + secondary slot`);
    assert.equal(item.images![0].role, 'front');
    assert.equal(item.images![0].isPrimary, true);
    assert.equal(item.images![1].role, secondaryRole);

    for (const img of item.images!) {
      assert.ok(img.credit, `${id} image ${img.id} should include credit metadata`);
      assert.ok(img.rightsStatus, `${id} image ${img.id} should include rightsStatus metadata`);
      const diskPath = path.resolve(process.cwd(), 'public', img.url.replace(/^\/+/, ''));
      assert.ok(fs.existsSync(diskPath), `Asset file must exist on disk: ${diskPath}`);
    }
  }

  // Verify WardrobeChamber no longer filters out missing/broken images and uses vertical 3:4 framing
  const chamberSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/WardrobeChamber.tsx'),
    'utf8'
  );
  assert.ok(!chamberSrc.includes('if (!primarySrc) return false;'), 'WardrobeChamber must not hide garments missing photos');
  assert.ok(chamberSrc.includes('wardrobe-pending-photo-placeholder'), 'WardrobeChamber must render neutral pending-photo placeholder');
  assert.ok(chamberSrc.includes('aspect-[3/4]'), 'WardrobeChamber must use consistent vertical 3:4 garment framing');
});

// ---------------------------------------------------------------------------
// E. Cross-Chamber Synchronization & Studio @ Reference Tests
// ---------------------------------------------------------------------------

test('E: All five canonical pieces resolve via @ aliases in both referenceCompiler and materialReferenceResolver', () => {
  const expectedAliases: Record<string, string> = {
    mimi_seed_rohe: '@RoheDoubleFacedJacket',
    mimi_seed_julia: '@JuliaAllertKnit',
    mimi_seed_maxmara: '@MaxMaraSilkBlouse',
    mimi_seed_stagni: '@StAgniBodice',
    mimi_seed_ichi: '@IchiAsymmetricJacket',
  };

  // 1. referenceCompiler.ts no longer defines duplicate DEFAULT_WARDROBE_FOR_INDEX
  const compilerSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/utils/referenceCompiler.ts'),
    'utf8'
  );
  assert.equal(compilerSrc.includes('DEFAULT_WARDROBE_FOR_INDEX'), false);

  // 2. Unified Specimen Index resolves all 5 handles
  const index = buildUnifiedSpecimenIndex('fresh_test_user');
  const wardrobeSpecimens = index.filter((s) => s.sourceChamber === 'wardrobe');
  assert.equal(wardrobeSpecimens.length, 5);
  for (const [id, alias] of Object.entries(expectedAliases)) {
    const found = wardrobeSpecimens.find((s) => s.id === id);
    assert.ok(found, `Unified index missing ${id}`);
    assert.equal(`@${found!.handle}`, alias);
  }

  // 3. Material Reference Resolver resolves all 5 canonical items via inline @ aliases in Studio prompt text
  const canonicalItems = buildDefaultWardrobeItems();
  const promptWithAliases =
    'Compose an architectural study combining @RoheDoubleFacedJacket, @JuliaAllertKnit, @MaxMaraSilkBlouse, @StAgniBodice, and @IchiAsymmetricJacket.';
  const compiledFromPrompt = resolveMaterialReferences({
    references: [],
    promptText: promptWithAliases,
    wardrobeItems: canonicalItems,
    edits: [],
  });
  assert.equal(compiledFromPrompt.resolved.length, 5);
  assert.equal(compiledFromPrompt.missingReferences.length, 0);
  for (const r of compiledFromPrompt.resolved) {
    assert.equal(r.aliasToken, expectedAliases[r.reference.sourceId]);
    assert.equal(r.resolvedItems[0]?.id, r.reference.sourceId);
    assert.equal(r.resolvedItems[0]?.publicationPermission, false);
  }

  // Also verify direct createWardrobeMaterialReference path
  const directRefs = canonicalItems.map((item) => createWardrobeMaterialReference(item));
  const compiledDirect = resolveMaterialReferences({
    references: directRefs,
    wardrobeItems: canonicalItems,
    edits: [],
  });
  assert.equal(compiledDirect.resolved.length, 5);
});

// ---------------------------------------------------------------------------
// F. Deletable Omni Defaults, Full Display, Banner Removal & Proscenium Bridge
// ---------------------------------------------------------------------------

test('F: Wardrobe shows all items without truncation, removes Corporate Relics banner, allows deleting Omni Defaults, and stages truthfully to Proscenium', async () => {
  const { buildWardrobeProsceniumEdition } = await import('../src/utils/wardrobeProsceniumBridge');
  const canonicalItems = buildDefaultWardrobeItems();

  // 1. Proscenium bridge compiles all 5 Thimble specimens honestly without inventing fiber or wears
  const edition = buildWardrobeProsceniumEdition({
    items: canonicalItems,
    uid: 'test_uid',
    authorHandle: 'avawitty',
    exhibitionTitle: 'Curatorial Five-Piece Study',
  });

  assert.equal(edition.title, 'Curatorial Five-Piece Study');
  assert.equal(edition.isPublic, true);
  assert.equal(edition.content.pages.length, 5);
  assert.match(edition.content.tombstone.accession_note, /Thimble/);
  assert.match(edition.content.tombstone.accession_note, /0 personal wears/);

  const ichiPlate = edition.content.pages.find((p) => (p.headline || '').includes('ICHI'));
  assert.ok(ichiPlate, 'ICHI plate should exist in Proscenium edition');
  assert.match(ichiPlate!.bodyCopy || '', /Undocumented/);

  // 2. WardrobeChamber UI contract checks
  const chamberSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/WardrobeChamber.tsx'),
    'utf8'
  );
  assert.equal(chamberSrc.includes('filteredItems.slice(0, 8)'), false, 'Must not truncate Wardrobe grid to 8 items');
  assert.equal(
    chamberSrc.includes('Artifacts of Personal Significance'),
    false,
    'Corporate Relics / Artifacts of Personal Significance banner must be removed'
  );
  assert.equal(
    chamberSrc.includes('Corporate Relics'),
    false,
    'Corporate Relics prompt copy must be removed'
  );
  assert.ok(
    chamberSrc.includes('handleDeleteGarments'),
    'WardrobeChamber must support deleting garments including Omni Defaults'
  );
  assert.ok(
    chamberSrc.includes('handleRemoveAllOmniDefaults'),
    'Omni Defaults drawer must allow removing all defaults'
  );
  assert.ok(
    chamberSrc.includes('stageWardrobeItemsToProscenium'),
    'WardrobeChamber must wire Proscenium staging bridge'
  );
});

