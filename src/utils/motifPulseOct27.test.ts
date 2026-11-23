import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compileCoverCovenantCompositionMap,
  createInitialTriplicateSlipState,
  executeTriplicateSlipPathway,
  formatTriplicateRegistrationMark,
  deriveWornCitationState,
  generateWornCitationEditPreview,
} from './motifPulseOct27';
import { WardrobeItem } from '../types';

test('01. The Cover Covenant — Regression fixture with Façade image and two approved influence targets (Plate 01, Plate 03)', () => {
  const receipt = compileCoverCovenantCompositionMap({
    config: {
      mode: 'visual_anchor',
      facadeAssetId: 'acc_facade_001',
      facadeTitle: 'Spade Monolith Cover Study',
      facadeImageUrl: 'https://example.com/spade-cover.png',
      targetPlateIndices: [0, 2], // Plate 01 and Plate 03
      allowDarkroomTransform: true,
      darkroomTreatmentId: '02 / Obscura',
      authorDirective: 'Carry high-contrast charcoal ink grain into the opening and central plates.',
    },
    totalPlates: 5,
  });

  assert.equal(receipt.outcome, 'influenced_composition');
  assert.deepEqual(receipt.targetPlateIndices, [0, 2]);
  assert.match(receipt.registrationCode, /^╬ COV-REG \/\/ ANCHOR-/);

  // Plate 01 (index 0) and Plate 03 (index 2) MUST include authorized reference directives
  assert.equal(receipt.plateAllocations[0].inheritsCoverDirection, true);
  assert.match(
    receipt.plateAllocations[0].authorizedReferenceDirective || '',
    /Spade Monolith Cover Study/
  );
  assert.equal(receipt.plateAllocations[2].inheritsCoverDirection, true);
  assert.match(
    receipt.plateAllocations[2].authorizedReferenceDirective || '',
    /PLATE_03/
  );

  // Plate 02 (index 1), Plate 04 (index 3), Plate 05 (index 4) MUST NOT inherit cover direction
  assert.equal(receipt.plateAllocations[1].inheritsCoverDirection, false);
  assert.equal(receipt.plateAllocations[1].authorizedReferenceDirective, undefined);
  assert.equal(receipt.plateAllocations[3].inheritsCoverDirection, false);
  assert.equal(receipt.plateAllocations[4].inheritsCoverDirection, false);

  // Verify presentation_only mode never leaks into internal plates even if indices were passed
  const jacketOnlyReceipt = compileCoverCovenantCompositionMap({
    config: {
      mode: 'presentation_only',
      facadeAssetId: 'acc_facade_002',
      facadeTitle: 'Presentation Jacket',
      targetPlateIndices: [0, 2],
    },
    totalPlates: 5,
  });
  assert.equal(jacketOnlyReceipt.outcome, 'presentation_only');
  assert.deepEqual(jacketOnlyReceipt.targetPlateIndices, []);
  assert.equal(
    jacketOnlyReceipt.plateAllocations.every((p) => !p.inheritsCoverDirection),
    true
  );
});

test('03. The Triplicate Slip — Choosing TO LEXICON creates a Scry research request without creating a Thimble item, initiating Studio image generation, or mutating Tailor', () => {
  const initial = createInitialTriplicateSlipState({
    sourceId: 'tp_burgundy_bag_01',
    title: 'The Burgundy Box-Calf Bag',
    starTag: '*the-burgundy-bag',
  });

  assert.equal(formatTriplicateRegistrationMark(initial), '[ □ | □ | □ ]');

  // Action 1: Choose TO LEXICON (Investigate in Scry)
  const afterLexicon = executeTriplicateSlipPathway(initial, 'to_lexicon', {
    queryOrNote: 'Carlo Scarpa brass hardware and Milanese box-calf lineage',
  });

  // 1. Scry research request is created and segment 1 lights up
  assert.equal(afterLexicon.activatedPathways.to_lexicon, true);
  assert.ok(afterLexicon.scryInquiryId);
  assert.match(afterLexicon.scryQuery || '', /Carlo Scarpa/);
  assert.equal(formatTriplicateRegistrationMark(afterLexicon), '[ ▣ | □ | □ ]');

  // 2. Thimble item is NOT created, Studio seed is NOT created, Tailor/Signature are NOT mutated
  assert.equal(afterLexicon.activatedPathways.to_acquire, false);
  assert.equal(afterLexicon.thimbleCandidateId, undefined);
  assert.equal(afterLexicon.activatedPathways.to_make, false);
  assert.equal(afterLexicon.studioSeedId, undefined);
  assert.equal(afterLexicon.tailorMutated, false);
  assert.equal(afterLexicon.signatureMutated, false);

  // Action 2: Choose TO ACQUIRE (Save to Thimble as considering)
  const afterAcquire = executeTriplicateSlipPathway(afterLexicon, 'to_acquire');
  assert.equal(formatTriplicateRegistrationMark(afterAcquire), '[ ▣ | ▣ | □ ]');
  assert.equal(afterAcquire.thimbleStatus, 'considering');
  assert.equal(afterAcquire.activatedPathways.to_make, false);
  assert.equal(afterAcquire.tailorMutated, false);
});

test('02. The Worn Citation — Separate states for saved, acquired, and worn never convert purchase intention into firsthand experience', () => {
  const baseGarment: WardrobeItem = {
    id: 'wardrobe_duster_01',
    specimenCode: '001',
    starTag: '*boiled-wool-duster',
    title: 'Boiled Wool Duster Coat',
    category: 'Outerwear',
    brandOrMaker: 'Atelier Scarpa',
    status: 'considering',
    imageUrl: 'https://example.com/duster.jpg',
    materials: '100% virgin boiled wool, horn buttons',
    silhouette: 'Unlined architectural column',
    color: 'Charcoal / Espresso',
    purchasePrice: 688,
    wearCount: 0,
    observations: [],
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-27T10:00:00.000Z',
  };

  // State 1: Saved in Thimble ('considering', 0 wears)
  assert.equal(deriveWornCitationState(baseGarment), 'saved');
  const savedPreview = generateWornCitationEditPreview(baseGarment);
  assert.equal(savedPreview.state, 'saved');
  assert.equal(savedPreview.firsthandExperienceClaimed, false);
  assert.equal(savedPreview.citedObservations.length, 0);
  assert.match(savedPreview.editorialClaimStatement, /strictly as a prospective sourcing candidate/);
  assert.match(savedPreview.editorialClaimStatement, /No firsthand wear, fit, or durability claims/);

  // State 2: Acquired in Wardrobe ('owned', 0 wears, 0 observations)
  const acquiredGarment: WardrobeItem = {
    ...baseGarment,
    status: 'owned',
    wearCount: 0,
    observations: [],
  };
  assert.equal(deriveWornCitationState(acquiredGarment), 'acquired');
  const acquiredPreview = generateWornCitationEditPreview(acquiredGarment);
  assert.equal(acquiredPreview.state, 'acquired');
  assert.equal(acquiredPreview.firsthandExperienceClaimed, false);
  assert.match(acquiredPreview.archivalTagText, /ACQUIRED \(OWNED\) · 0 LOGGED WEARS/);

  // State 3: Worn in Wardrobe ('owned', 16 wears + creator-authored observations)
  const wornGarment: WardrobeItem = {
    ...acquiredGarment,
    wearCount: 16,
    yearsInUse: 2,
    observations: [
      {
        id: 'obs_01',
        garmentId: 'wardrobe_duster_01',
        category: 'Wear',
        note: 'Unlined boiled wool holds its architectural column in damp wind without bagging at the elbows.',
        provenance: 'personal_observation',
        createdAt: '2026-10-26T18:00:00.000Z',
        context: 'Autumn gallery walk, 16th wear',
      },
    ],
  };
  assert.equal(deriveWornCitationState(wornGarment), 'worn');
  const wornPreview = generateWornCitationEditPreview(wornGarment);
  assert.equal(wornPreview.state, 'worn');
  assert.equal(wornPreview.firsthandExperienceClaimed, true);
  assert.equal(wornPreview.citedObservations.length, 1);
  assert.match(wornPreview.archivalTagText, /COSTUME ARCHIVE TAG · 16 WEARS/);
  assert.match(wornPreview.editorialClaimStatement, /Documented across 16 wears/);
  assert.match(wornPreview.editorialClaimStatement, /Unlined boiled wool holds its architectural column/);
});
