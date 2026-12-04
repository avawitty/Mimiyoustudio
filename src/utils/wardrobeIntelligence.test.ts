import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeOwnershipStatus,
  canReportLongTermWear,
  computeEconomicCostPerWear,
  buildDefaultWardrobeItems,
  transitionSourcingToAcquired,
  appendGarmentObservation,
  logGarmentWearEvent,
  synthesizeAuditableClaimStatement,
  formatObservationForMimi,
} from './wardrobeIntelligence';
import { SPILLED_DENIM_SEED_IDS } from './wardrobeCuratorialSeed';
import { buildStarTagCatalog } from './starTagLedger';

test('normalizeOwnershipStatus converts legacy wishlist to considering', () => {
  assert.equal(normalizeOwnershipStatus('wishlist'), 'considering');
  assert.equal(normalizeOwnershipStatus('owned'), 'owned');
  assert.equal(normalizeOwnershipStatus('gifted'), 'gifted');
});

test('canReportLongTermWear blocks considering items from reporting wear history', () => {
  assert.equal(canReportLongTermWear('considering'), false);
  assert.equal(canReportLongTermWear('wishlist'), false);
  assert.equal(canReportLongTermWear('owned'), true);
  assert.equal(canReportLongTermWear('gifted'), true);
  assert.equal(canReportLongTermWear('archived'), true);
});

test('computeEconomicCostPerWear returns null for all seeded Thimble items and calculates accurately for acquired garments', () => {
  const items = buildDefaultWardrobeItems();
  assert.equal(items.length, 7);
  const spilledIds = new Set<string>(SPILLED_DENIM_SEED_IDS);

  for (const item of items) {
    assert.equal(item.status, 'considering');
    assert.equal(item.wearCount, 0);
    if (spilledIds.has(item.id)) {
      assert.equal(item.purchasePrice, 385);
    } else {
      assert.equal(item.purchasePrice, undefined);
    }
    assert.equal(
      computeEconomicCostPerWear(item.purchasePrice, item.wearCount, item.status),
      null
    );
  }

  // Explicit acquired garment verifies economic cost-per-wear math ($688 / 16 wears = $43/wear)
  const acquiredJacket = {
    ...transitionSourcingToAcquired(items[0], 688, 'RÓHE Flagship', {
      verifiedReceipt: true,
      initialWearCount: 16,
    }),
  };
  assert.equal(
    computeEconomicCostPerWear(
      acquiredJacket.purchasePrice,
      acquiredJacket.wearCount,
      acquiredJacket.status
    ),
    43
  );
});

test('transitionSourcingToAcquired preserves wear count and does not falsely assume verified receipts', () => {
  const items = buildDefaultWardrobeItems();
  const blouse = items.find((i) => i.id === 'mimi_seed_maxmara')!;
  assert.ok(blouse);
  assert.equal(blouse.status, 'considering');
  assert.equal(blouse.wearCount, 0);
  const prevObsCount = (blouse.observations || []).length;

  // Wear logging is blocked while still in Thimble (considering)
  const blockedWear = logGarmentWearEvent(blouse, { occasion: 'Gallery Visit' });
  assert.equal(blockedWear.wearCount, 0);

  // Transition without receipt verified: keeps wearCount at 0 and receiptVerified false
  const acquired = transitionSourcingToAcquired(blouse, 640, 'Max Mara Milan');
  assert.equal(acquired.id, blouse.id);
  assert.equal(acquired.status, 'owned');
  assert.equal(acquired.wearCount, 0, 'wearCount must remain 0 upon acquisition unless explicitly logged');
  assert.equal(acquired.sourcingHistory?.receiptVerified, false, 'receipt must not be falsely auto-verified');
  assert.equal((acquired.observations || []).length, prevObsCount + 1);
  assert.ok(acquired.sourcingHistory?.acquiredAt);

  // Transition with explicit receipt verification and initial wear
  const verifiedAcquired = transitionSourcingToAcquired(
    blouse,
    640,
    'Max Mara Milan',
    { verifiedReceipt: true, initialWearCount: 1 }
  );
  assert.equal(verifiedAcquired.sourcingHistory?.receiptVerified, true);
  assert.equal(verifiedAcquired.wearCount, 1);
});

test('appendGarmentObservation and formatObservationForMimi create dated structured ledger records', () => {
  const items = buildDefaultWardrobeItems();
  const rohe = items[0];
  const updated = appendGarmentObservation(rohe, {
    category: 'Critique',
    note: 'Cinched waist and oversized sleeves create strong architectural proportion.',
    provenance: 'personal_observation',
    context: 'Showroom reference study',
  });
  assert.equal(updated.observations![0].category, 'Critique');
  assert.equal(updated.observations![0].context, 'Showroom reference study');

  const formatted = formatObservationForMimi(updated, updated.observations![0]);
  assert.match(formatted, /\*outerwear/);
  assert.match(formatted, /Observation \[Critique · Personal observation\]/);
});

test('synthesizeAuditableClaimStatement separates unverified listing details, documented metrics, and unknown fiber', () => {
  const items = buildDefaultWardrobeItems();
  const ichi = items.find((i) => i.id === 'mimi_seed_ichi')!;
  const ichiStatement = synthesizeAuditableClaimStatement(ichi);
  assert.match(ichiStatement, /Considering in Thimble/);
  assert.match(ichiStatement, /undocumented \[Unverified\]/);

  const maxMara = items.find((i) => i.id === 'mimi_seed_maxmara')!;
  const ownedMaxMara = {
    ...transitionSourcingToAcquired(maxMara, 640, 'Max Mara Boutique', {
      verifiedReceipt: true,
      initialWearCount: 16,
    }),
  };
  const ownedStatement = synthesizeAuditableClaimStatement(ownedMaxMara);
  assert.match(ownedStatement, /16 logged wears/);
  assert.match(ownedStatement, /Silk satin \[Brand-reported\]/);
  assert.match(ownedStatement, /Current cost-per-wear is \$40/);
});

test('buildStarTagCatalog indexes all seven canonical Wardrobe specimens with unique *name-tags and Cryptographic Ledger', () => {
  const items = buildDefaultWardrobeItems();
  const catalog = buildStarTagCatalog({
    specimens: [],
    anchors: [],
    wardrobeItems: items,
  });
  assert.equal(catalog.length, 7);
  const tags = new Set(catalog.map((c) => c.starTag));
  assert.equal(tags.size, 7, 'All seven seeded garments must expose unique *name-tags');
  const knitEntry = catalog.find((c) => c.starTag === '*knitwear');
  assert.ok(knitEntry);
  assert.equal(knitEntry.kind, 'wardrobe_garment');
  assert.ok(knitEntry.ledger.sha256.length > 10);
  assert.ok(catalog.some((c) => c.starTag === '*aire-top'));
  assert.ok(catalog.some((c) => c.starTag === '*muse-top'));
});

test('buildDefaultWardrobeItems returns the seven canonical curatorial seed specimens with honest Thimble defaults', () => {
  const items = buildDefaultWardrobeItems();
  assert.equal(items.length, 7);
  assert.deepEqual(
    items.map((i) => i.id),
    [
      'mimi_seed_rohe',
      'mimi_seed_julia',
      'mimi_seed_maxmara',
      'mimi_seed_stagni',
      'mimi_seed_ichi',
      'mimi_seed_spilled_aire',
      'mimi_seed_spilled_muse',
    ]
  );
  for (const item of items) {
    assert.equal(item.isDemoRecord, true, `Item ${item.id} must be marked as demo record`);
    assert.equal(item.status, 'considering');
    assert.equal(item.wearCount, 0);
    assert.equal(item.sourcingHistory?.receiptVerified, false);
    assert.ok(!item.imageUrl.includes('unsplash.com'), 'Must never use Unsplash placeholder imagery');
  }
});
