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

test('computeEconomicCostPerWear calculates economic CPW accurately for Boiled Wool Duster ($43/wear)', () => {
  const items = buildDefaultWardrobeItems();
  const duster = items.find((i) => i.id === 'wardrobe_01')!;
  assert.ok(duster);
  assert.equal(duster.wearCount, 16);
  assert.equal(duster.purchasePrice, 688);
  assert.equal(
    computeEconomicCostPerWear(duster.purchasePrice, duster.wearCount, duster.status),
    43
  );

  const consideringBlouse = items.find((i) => i.id === 'wardrobe_05')!;
  assert.equal(
    computeEconomicCostPerWear(
      consideringBlouse.purchasePrice,
      consideringBlouse.wearCount,
      consideringBlouse.status
    ),
    null
  );
});

test('transitionSourcingToAcquired preserves wear count and does not falsely assume verified receipts', () => {
  const items = buildDefaultWardrobeItems();
  const blouse = items.find((i) => i.id === 'wardrobe_05')!;
  assert.equal(blouse.status, 'considering');
  assert.equal(blouse.wearCount, 0);
  const prevObsCount = (blouse.observations || []).length;

  // Transition without receipt verified: keeps wearCount at 0 and receiptVerified false
  const acquired = transitionSourcingToAcquired(blouse, 380, 'Acquired from Lemaire Paris flagship');
  assert.equal(acquired.id, blouse.id);
  assert.equal(acquired.status, 'owned');
  assert.equal(acquired.wearCount, 0, 'wearCount must remain 0 upon acquisition unless explicitly logged');
  assert.equal(acquired.sourcingHistory?.receiptVerified, false, 'receipt must not be falsely auto-verified');
  assert.equal((acquired.observations || []).length, prevObsCount + 1);
  assert.ok(acquired.sourcingHistory?.acquiredAt);

  // Transition with explicit receipt verification and initial wear
  const verifiedAcquired = transitionSourcingToAcquired(
    blouse,
    380,
    'Lemaire Flagship',
    { verifiedReceipt: true, initialWearCount: 1 }
  );
  assert.equal(verifiedAcquired.sourcingHistory?.receiptVerified, true);
  assert.equal(verifiedAcquired.wearCount, 1);
});

test('appendGarmentObservation and formatObservationForMimi create dated structured ledger records', () => {
  const items = buildDefaultWardrobeItems();
  const duster = items[0];
  const updated = appendGarmentObservation(duster, {
    category: 'Critique',
    note: 'Holds architectural column in wind without shoulder pads.',
    provenance: 'personal_observation',
    context: 'Gallery opening',
  });
  assert.equal(updated.observations![0].category, 'Critique');
  assert.equal(updated.observations![0].context, 'Gallery opening');

  const formatted = formatObservationForMimi(updated, updated.observations![0]);
  assert.match(formatted, /\*boiled-wool-duster/);
  assert.match(formatted, /Observation \[Critique · Personal observation\]/);
});

test('synthesizeAuditableClaimStatement separates documented metrics from brand claims', () => {
  const items = buildDefaultWardrobeItems();
  const duster = items[0];
  const statement = synthesizeAuditableClaimStatement(duster);
  assert.match(statement, /16 logged wears/);
  assert.match(statement, /100% boiled Italian virgin wool \[Brand-reported\]/);
  assert.match(statement, /Current cost-per-wear is \$43/);
});

test('buildStarTagCatalog indexes Wardrobe garments with *name-tag and Cryptographic Ledger', () => {
  const items = buildDefaultWardrobeItems();
  const catalog = buildStarTagCatalog({
    specimens: [],
    anchors: [],
    wardrobeItems: items,
  });
  assert.equal(catalog.length, items.length);
  const dusterEntry = catalog.find((c) => c.starTag === '*boiled-wool-duster');
  assert.ok(dusterEntry);
  assert.equal(dusterEntry.kind, 'wardrobe_garment');
  assert.ok(dusterEntry.ledger.sha256.length > 10);
});

test('buildDefaultWardrobeItems flags sample items as isDemoRecord: true and uses Omni default SVGs', () => {
  const items = buildDefaultWardrobeItems();
  assert.ok(items.length >= 6);
  for (const item of items) {
    assert.equal(item.isDemoRecord, true, `Item ${item.id} must be marked as demo record`);
    assert.equal(item.placeholderStatus, 'omni_default');
    assert.ok(item.imageUrl.startsWith('data:image/svg+xml'), 'Must not use remote Unsplash placeholder portraits');
  }
});
