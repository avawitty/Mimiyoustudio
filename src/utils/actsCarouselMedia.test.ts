import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFivePlateCarousel,
  computeAccessionUsageLedger,
  createAccessionRecord,
  enforceAccessionAndFacadeIntegrity,
} from './editorialIntelligence';
import { buildFallbackZine } from './zineLogic';
import { createExplicitFallbackDraft } from '../services/geminiService';
import { buildEditionManifestFromZine } from '../services/localArchive';
import { EditorialPosition, ZineContent, ZineMetadata } from '../types';

const TEST_POSITION: EditorialPosition = {
  subject: 'Brass Observatory Notes',
  thesis: 'Material honesty resists digital flattenings.',
  perspective: 'critical',
  intent: 'critique',
  editorialDepth: 'commentary',
};

function makeNActZine(actCount: number): ZineContent {
  const base = buildFallbackZine('Brass observatory notes at dusk', 'Cryptic', 'avawitty');
  return {
    ...base,
    pages: base.pages.slice(0, actCount).map((p, idx) => ({
      ...p,
      pageNumber: idx + 1,
      headline: `Act ${idx + 1} Study`,
      subhead: `Movement 0${idx + 1}`,
    })),
  };
}

test('Commit 3: enforceAccessionAndFacadeIntegrity preserves 3-Act and 4-Act issues without padding Acts to 5', () => {
  const threeAct = makeNActZine(3);
  const resolvedThree = enforceAccessionAndFacadeIntegrity({
    zine: threeAct,
    accessions: [],
    touchpoints: [],
    commentary: [],
    position: TEST_POSITION,
  });
  assert.equal(resolvedThree.pages.length, 3, '3-Act zine must remain 3 Acts');

  const fourAct = makeNActZine(4);
  const resolvedFour = enforceAccessionAndFacadeIntegrity({
    zine: fourAct,
    accessions: [],
    touchpoints: [],
    commentary: [],
    position: TEST_POSITION,
  });
  assert.equal(resolvedFour.pages.length, 4, '4-Act zine must remain 4 Acts');
});

test('Commit 3: independent 5-Plate Carousel synthesizes all 5 canonical roles for 3-Act, 4-Act, and legacy zines', () => {
  const threeAct = makeNActZine(3);
  const resolvedThree = enforceAccessionAndFacadeIntegrity({
    zine: threeAct,
    accessions: [],
    touchpoints: [],
    commentary: [],
    position: TEST_POSITION,
  });

  assert.equal(resolvedThree.pages.length, 3);
  assert.equal(resolvedThree.editorialDocument?.plates.length, 5);
  assert.deepEqual(
    resolvedThree.editorialDocument?.plates.map((p) => p.carouselRole),
    ['01_threshold', '02_observation', '03_touchpoint', '04_interpretation', '05_conclusion']
  );

  // Legacy zine with no editorialDocument still renders a complete 5-plate carousel via buildFivePlateCarousel
  const legacyZine = makeNActZine(2);
  delete legacyZine.editorialDocument;
  const legacyCarousel = buildFivePlateCarousel(legacyZine);
  assert.equal(legacyCarousel.length, 5);
  assert.equal(legacyCarousel[2].carouselRole, '03_touchpoint');
  assert.equal(legacyCarousel[4].carouselRole, '05_conclusion');
  assert.ok(legacyCarousel[4].bodyCopy.length > 0);
});

test('Commit 3: dedicated cover_candidate does not shift Act I media and explicit targetSection / targetPlateNumber are honored', () => {
  const baseFourAct = makeNActZine(4);
  const coverAcc = createAccessionRecord({
    order: 1,
    title: 'Cover Facade',
    sourceKind: 'upload',
    role: 'cover_candidate',
    mediaUrl: 'https://example.com/cover.jpg',
  });
  coverAcc.targetSection = 'cover';

  const act3Acc = createAccessionRecord({
    order: 2,
    title: 'Act III Plate Asset',
    sourceKind: 'upload',
    role: 'evidence',
    mediaUrl: 'https://example.com/act3.jpg',
  });
  act3Acc.targetSection = 'act';
  act3Acc.targetPlateNumber = 3;

  const semioticAcc = createAccessionRecord({
    order: 3,
    title: 'Semiotic Object Specimen',
    sourceKind: 'upload',
    role: 'evidence',
    mediaUrl: 'https://example.com/semiotic.jpg',
  });
  semioticAcc.targetSection = 'semiotic';

  const conclusionAcc = createAccessionRecord({
    order: 4,
    title: 'Closing Conclusion Visual',
    sourceKind: 'upload',
    role: 'evidence',
    mediaUrl: 'https://example.com/conclusion.jpg',
  });
  conclusionAcc.targetSection = 'conclusion';

  const carousel4Acc = createAccessionRecord({
    order: 5,
    title: 'Carousel Interpretation Visual',
    sourceKind: 'upload',
    role: 'evidence',
    mediaUrl: 'https://example.com/carousel4.jpg',
  });
  carousel4Acc.targetSection = 'carousel';
  carousel4Acc.targetPlateNumber = 4;

  const resolved = enforceAccessionAndFacadeIntegrity({
    zine: baseFourAct,
    accessions: [coverAcc, act3Acc, semioticAcc, conclusionAcc, carousel4Acc],
    touchpoints: [],
    commentary: [],
    position: TEST_POSITION,
  });

  assert.equal(resolved.coverMediaUrl, 'https://example.com/cover.jpg');
  assert.notEqual(
    resolved.pages[0].originalMediaUrl,
    'https://example.com/cover.jpg',
    'Cover candidate must not leak into Act I'
  );
  assert.equal(resolved.pages[2].originalMediaUrl, 'https://example.com/act3.jpg');
  assert.equal(resolved.semioticTouchpoints?.object.imageUrl, 'https://example.com/semiotic.jpg');
  assert.equal(resolved.conclusionPlate?.imageUrl, 'https://example.com/conclusion.jpg');
  assert.equal(resolved.editorialDocument?.plates[3].imageUrl, 'https://example.com/carousel4.jpg');

  const ledger = computeAccessionUsageLedger({
    accessions: [coverAcc, act3Acc, semioticAcc, conclusionAcc, carousel4Acc],
    plateCount: 4,
  });
  assert.deepEqual(ledger[0].placedInPlateIds, ['COVER_FACADE']);
  assert.deepEqual(ledger[1].placedInPlateIds, ['PLATE_03']);
  assert.deepEqual(ledger[2].placedInPlateIds, ['SEMIOTIC_OBJECT']);
  assert.deepEqual(ledger[3].placedInPlateIds, ['CONCLUSION_PLATE']);
});

test('Commit 3: standalone mediaFiles targetSection / targetPlateNumber routing works in createExplicitFallbackDraft', () => {
  const draft = createExplicitFallbackDraft(
    'Archival concrete study',
    [
      {
        type: 'image',
        url: 'https://example.com/facade.png',
        targetSection: 'cover',
      },
      {
        type: 'image',
        url: 'https://example.com/act2-only.png',
        targetSection: 'act',
        targetPlateNumber: 2,
      },
      {
        type: 'image',
        url: 'https://example.com/semiotic-only.png',
        targetSection: 'semiotic',
      },
      {
        type: 'image',
        url: 'https://example.com/carousel-5.png',
        targetSection: 'carousel',
        targetPlateNumber: 5,
      },
    ],
    'Minimalist',
    null
  );

  assert.equal(draft.coverMediaUrl, 'https://example.com/facade.png');
  assert.notEqual(draft.pages[0].originalMediaUrl, 'https://example.com/facade.png');
  assert.equal(draft.pages[1].originalMediaUrl, 'https://example.com/act2-only.png');
  assert.equal(draft.semioticTouchpoints?.object.imageUrl, 'https://example.com/semiotic-only.png');
  assert.equal(draft.editorialDocument?.plates[4].imageUrl, 'https://example.com/carousel-5.png');
});

test('Commit 3: buildEditionManifestFromZine remains compatible with 3-Act issues', () => {
  const threeActContent = makeNActZine(3);
  const meta: ZineMetadata = {
    id: 'zine_three_act_compat',
    userId: 'user_01',
    userHandle: 'avawitty',
    timestamp: Date.now(),
    title: threeActContent.title,
    tone: 'Cryptic',
    likes: 0,
    isPublic: true,
    content: threeActContent,
  };
  const manifest = buildEditionManifestFromZine(meta, 'public');
  // Cover (1) + Screenwrite (1) + 3 Acts (3) + Semiotics (1) + Conclusion (1) = 7 plates (Celestial omitted when unauthorized)
  assert.equal(manifest.plates.length, 7);
  assert.ok(manifest.plates.some((p) => p.plateCode.includes('ACT 03')));
  assert.ok(!manifest.plates.some((p) => p.plateCode.includes('ACT 04')));
  assert.ok(!manifest.plates.some((p) => p.plateCode.includes('CELESTIAL')));
});
