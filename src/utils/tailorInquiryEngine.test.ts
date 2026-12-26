import test from 'node:test';
import assert from 'node:assert/strict';
import type { TailorCalibrationInput } from '../types';
import {
  applyInquiryAnswerToCalibration,
  approveDossierSection,
  compileTailorThreeRepresentations,
  detectTailorContradictions,
  generateRefineTasteInquiries,
  generateTailorInquiryQuestions,
  stripEmbeddedBrandApparatusFromIntent,
} from './tailorInquiryEngine';
import { compileAdaptiveTailorContract } from './tailorExpressiveOntology';

function createStudioNousFixture(): TailorCalibrationInput {
  return {
    visualVocabulary: ['Carlo Scarpa', '35mm silver halide', 'Chris Marker photo-roman'],
    materiality: ['Honed travertine', 'Frosted glass', 'Uncoated cotton rag'],
    culturalLineage: ['Italian Rationalism', 'Swiss Grid Typography'],
    narrativeRegister: ['Academic', 'Editorial', 'Corporate', 'Acid House', 'Playful'],
    creativeBoundaries: ['No glossy cyberpunk neon', 'No unmotivated decorative clutter'],
    editorialIntent:
      'Compose museum-grade visual zines that communicate quiet architectural authority to an aesthetically literate reader.\n\nAPPARATUS DOSSIER (STUDIO NOUS):\n--- [MIMI APPARATUS // BRAND MANIFEST] ---\nHOUSE: STUDIO NOUS\nRULES:\n• Say less.',
    chromatics: {
      favoriteColors: ['#181716', '#F9F7F2', '#1C1917'],
      rejectedColors: ['#FF00FF', '#00FFFF'],
      contrast: 84,
      warmth: 62,
      saturation: 32,
      paletteAssociation: 'Cream Paper #F9F7F2 & Noir Ink #1C1917',
    },
    composition: {
      symmetry: 42,
      density: 36,
      spacing: 'Compressed',
      typography: 'Indexical Mono',
      imageToTextRatio: 40,
      imageCadence: 'essay-led',
      layoutPreset: 'dossier-broadsheet',
      readingMode: 'scroll',
    },
    commencerSlots: [
      {
        slotIndex: 0,
        id: 'contact_slot_0',
        imageUrl: 'data:image/svg+xml;charset=utf-8,<svg></svg>',
        roleTag: 'Sculptural Torso Chiaroscuro',
        dominantHex: '#181716',
        visionNote: 'Classical sculpted marble limbs in raking obsidian light.',
      },
      {
        slotIndex: 1,
        id: 'contact_slot_1',
        imageUrl: 'data:image/svg+xml;charset=utf-8,<svg></svg>',
        roleTag: 'Material Specimen Sleeve',
        dominantHex: '#EAE6DD',
        visionNote: 'Archival vellum envelope with textile inserts.',
      },
    ],
    brandIdentity: {
      brandName: 'STUDIO NOUS',
      brandThesis: 'Architectural quietude and warm travertine.',
      typographySystem: 'Syne',
      primarySwatch: '#1C1917',
      accentSwatch: '#109E6C',
      applyBrandKitAssets: true,
    },
    celestialProfile: {
      enabled: true,
      isUserAuthorized: true,
      sunSign: 'Scorpio',
      moonSign: 'Libra',
      risingSign: 'Pisces',
      symbolicTranslation: {
        paletteBias: ['#5A1F2B', '#1E222B'],
        materialityAndTexture: ['Smoked Glass'],
        recurringMotifs: ['Chiaroscuro depth'],
      },
    } as any,
    expressiveOntology: {
      schemaVersion: 2,
      statements: [],
      aestheticAura: {
        ambientIdentity: '',
        emotionalAtmosphere: '',
        conceptualAssociations: [],
        perceptualIntention: '',
        aestheticTensions: [],
        whatBreaksAura: [],
      },
      sensoryLanguageWriteIn: '',
      perceptualGrammarWriteIn: '',
      narrativeIntelligenceWriteIn: '',
      nearMisses: [],
      costumeTriggers: [],
      antiLogic: [],
      creativeLaws: [],
      influenceCalibration: {
        preset: 'adaptive',
        conceptualIdentityWeight: 80,
        expressiveConventionsWeight: 55,
        executionFidelityWeight: 45,
        expansionTolerance: 62,
        dissonanceDial: 30,
        strictAreas: [],
        flexibleRoom: [],
        transformReferences: true,
      },
    },
  };
}

test('detectTailorContradictions catches register mix, embedded brand apparatus, and lighting tension', () => {
  const cal = createStudioNousFixture();
  const contradictions = detectTailorContradictions(cal);
  const ids = new Set(contradictions.map((c) => c.id));
  assert.ok(ids.has('contra_register_tension'));
  assert.ok(ids.has('contra_brand_personal_blend'));
  assert.ok(ids.has('contra_light_temperature'));
  assert.ok(ids.has('contra_celestial_isolation'));
});

test('generateTailorInquiryQuestions covers six chapters grounded in Commencer evidence', () => {
  const cal = createStudioNousFixture();
  const questions = generateTailorInquiryQuestions({ calibration: cal });
  const chapters = new Set(questions.map((q) => q.chapter));
  assert.equal(chapters.size, 6);
  assert.ok(questions[0].observation.includes('Sculptural Torso Chiaroscuro'));
  assert.ok(questions[0].evidenceRefs.length > 0);
});

test('applyInquiryAnswerToCalibration maps across multiple fields and keeps changes provisional until approved', () => {
  const cal = createStudioNousFixture();
  const questions = generateTailorInquiryQuestions({ calibration: cal });
  const authorshipQ = questions.find((q) => q.chapter === 'authorship')!;
  const updated = applyInquiryAnswerToCalibration({
    calibration: cal,
    question: authorshipQ,
    option: authorshipQ.options[0],
  });

  const laws = updated.expressiveOntology?.creativeLaws || [];
  assert.equal(laws.length, 1);
  assert.equal(laws[0].creatorConfirmed, false);

  // Unapproved laws must NOT enter active generation contract
  const preContract = compileAdaptiveTailorContract({ calibration: updated });
  assert.equal(preContract.creativeLawsDirective, '');
  assert.equal(preContract.compiledFieldSummary?.pendingLawCount, 1);
  assert.equal(preContract.compiledFieldSummary?.confirmedLawCount, 0);

  // After explicit dossier approval, the law enters the active contract
  const approved = approveDossierSection(updated, 'creativeLaws');
  const postContract = compileAdaptiveTailorContract({ calibration: approved });
  assert.ok(postContract.creativeLawsDirective.includes('spatial restraint'));
  assert.equal(postContract.compiledFieldSummary?.confirmedLawCount, 1);
});

test('compileAdaptiveTailorContract compiles full personal sensibility without leaking brand apparatus or celestial notes', () => {
  const cal = createStudioNousFixture();
  const contract = compileAdaptiveTailorContract({ calibration: cal });
  assert.ok(contract.chromaticsDirective?.includes('#F9F7F2'));
  assert.ok(contract.sensoryLanguageDirective?.includes('Honed travertine'));
  assert.ok(contract.perceptualGrammarDirective?.includes('dossier-broadsheet'));
  assert.ok(contract.narrativeIntelligenceDirective?.includes('Academic'));
  assert.ok(contract.negativeNuanceDirective?.includes('glossy cyberpunk neon'));
  assert.ok(contract.influenceDirective.includes('Adaptive'));
  assert.equal(contract.combinedExpressiveBlock.includes('APPARATUS DOSSIER'), false);
  assert.equal(contract.combinedExpressiveBlock.includes('Scorpio'), false);

  // Three synchronized representations respect opt-in identity layers
  const personalOnly = compileTailorThreeRepresentations({ calibration: cal });
  assert.equal(personalOnly.promptBlock.includes('OPT-IN HOUSE LAYER'), false);
  assert.equal(personalOnly.promptBlock.includes('OPT-IN SYMBOLIC LAYER'), false);

  const withOptIns = compileTailorThreeRepresentations({
    calibration: cal,
    includeBrandOverlay: true,
    includeCelestialSymbolic: true,
  });
  assert.ok(withOptIns.promptBlock.includes('OPT-IN HOUSE LAYER — STUDIO NOUS'));
  assert.ok(withOptIns.promptBlock.includes('OPT-IN SYMBOLIC LAYER'));
});

test('stripEmbeddedBrandApparatusFromIntent cleans personal intent while preserving brandIdentity', () => {
  const cal = createStudioNousFixture();
  const cleaned = stripEmbeddedBrandApparatusFromIntent(cal);
  assert.equal(cleaned.editorialIntent?.includes('APPARATUS DOSSIER'), false);
  assert.equal(cleaned.brandIdentity?.brandName, 'STUDIO NOUS');
});

test('generateRefineTasteInquiries creates provisional follow-ups from feedback and rejections', () => {
  const cal = createStudioNousFixture();
  const refined = generateRefineTasteInquiries({
    calibration: cal,
    rejectedQuestionIds: ['inq_attraction_core'],
    recentFeedback: 'Too sterile and glossy in daylight frames',
  });
  assert.ok(refined.length >= 2);
  assert.ok(refined[0].observation.includes('Too sterile and glossy'));
  assert.ok(refined.some((q) => q.id === 'refine_rejected_reframe'));
});
