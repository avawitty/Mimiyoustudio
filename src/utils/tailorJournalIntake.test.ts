import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_CALIBRATION } from './tailorDefaults';
import {
  extractJournalTouchpointsFromZines,
  populateCalibrationFromJournalTouchpoints,
} from './tailorJournalIntake';
import {
  applyInquiryAnswerToCalibration,
  compileTailorThreeRepresentations,
  generateRefineTasteInquiries,
  generateTailorInquiryQuestions,
} from './tailorInquiryEngine';
import type { TailorCalibrationInput, WorktableDraft, ZineMetadata } from '../types';

function createFixtureZines(): ZineMetadata[] {
  return [
    {
      id: 'zine-stone-silence',
      userId: 'user-test',
      userHandle: '@studio_test',
      likes: 0,
      title: 'Nocturne in Travertine',
      timestamp: 1766000000000,
      tone: 'Editorial',
      coverImageUrl: 'https://example.com/covers/travertine.jpg',
      tags: ['#brutalism', '#monograph'],
      content: {
        title: 'Nocturne in Travertine',
        subtitle: 'A quiet architectural dossier',
        coverImagePrompt: '35mm photograph of brushed brass patina hardware against raw linen and lime plaster',
        activeTreatment: {
          id: 'tr_silver_wash',
          name: 'Silver Halide Wash',
          description: 'Soft silver-gelatin contrast roll-off',
          promptModifier: 'silver gelatin wash',
        } as any,
        tombstone: {
          materials: 'Smoked alabaster, Uncoated cotton rag',
        } as any,
        semioticTouchpoints: {
          object: {
            title: 'Fluted Alabaster Plinth',
            category: 'Architectural Relic',
            signified: 'Stillness held in mineral weight',
            materialSubstrate: 'Carved alabaster, Oxidized bronze',
            imageUrl: 'https://example.com/objects/plinth.jpg',
          } as any,
          touchpoints: [
            {
              title: 'Archival Linen Slipcase',
              category: 'Binding',
              signified: 'Protected memory',
              materialSubstrate: 'Unbleached bookcloth',
            } as any,
          ],
          lexicon: {
            term: 'Spolia',
            definition: 'Architectural fragments repurposed into a new structure',
            etymologyOrCadence: 'Measured Latinate restraint',
          } as any,
          inquiry: {
            fieldOrTopic: 'Spatial Omission',
            curatorialThesis: 'Silence frames the specimen more sharply than ornament.',
          } as any,
        },
        analysis: {
          visualPalette: ['#2C2A27', '#D9CFC1', '#6E5A4F'],
          emotionalPalette: ['Contemplative hush', 'Mineral permanence'],
          recurringThemes: ['Architectural memory', 'Tactile permanence'],
          vibeIndex: ['Carlo Scarpa', 'Venetian stairwell light'],
          centralMetaphor: 'A library built inside a quarry',
        } as any,
        pages: [],
      } as any,
    },
    {
      id: 'zine-velvet-archive',
      userId: 'user-test',
      userHandle: '@studio_test',
      likes: 0,
      title: 'Velvet Telegraph',
      timestamp: 1765000000000,
      tone: 'Melancholic',
      coverImageUrl: 'https://example.com/covers/velvet.jpg',
      tags: ['night-transit'],
      content: {
        title: 'Velvet Telegraph',
        subtitle: 'After-hours correspondence',
        pages: [],
        analysis: {
          visualPalette: ['#1E2229'],
          emotionalPalette: ['Dusk yearning'],
          recurringThemes: ['Nocturnal correspondence'],
        } as any,
      } as any,
    },
  ];
}

function createFixtureDrafts(): WorktableDraft[] {
  return [
    {
      id: 'draft-studio-note',
      title: 'Porcelain Study Notes',
      input: 'Exploring raw limestone shelves with matte ceramic stoneware vessels.',
      selectedTone: 'Academic',
      customTopicTags: ['Ceramics'],
      createdAt: 1766100000000,
      updatedAt: 1766100000000,
    } as any,
  ];
}

test('extractJournalTouchpointsFromZines extracts multi-domain touchpoints and deduplicates against existing calibration', () => {
  const calibration: TailorCalibrationInput = {
    ...DEFAULT_CALIBRATION,
    visualVocabulary: ['Carlo Scarpa'], // already in profile -> should be flagged alreadyInProfile
    materiality: ['Uncoated cotton rag'], // already in profile
    chromatics: {
      ...DEFAULT_CALIBRATION.chromatics,
      favoriteColors: ['#2C2A27'], // already in profile
    },
  };

  const result = extractJournalTouchpointsFromZines({
    zines: createFixtureZines(),
    drafts: createFixtureDrafts(),
    calibration,
  });

  assert.equal(result.sources.length, 3);
  assert.ok(result.byKind.visual_object.some((t) => t.label === 'Fluted Alabaster Plinth' && !t.alreadyInProfile));
  assert.ok(result.byKind.visual_object.some((t) => t.label === 'Carlo Scarpa' && t.alreadyInProfile));
  assert.ok(result.byKind.material.some((t) => t.label === 'Smoked alabaster' && !t.alreadyInProfile));
  assert.ok(result.byKind.material.some((t) => t.label === 'Uncoated cotton rag' && t.alreadyInProfile));
  assert.ok(result.byKind.material.some((t) => t.label === 'Matte ceramic stoneware' && !t.alreadyInProfile));
  assert.ok(result.byKind.palette.some((t) => t.label === '#D9CFC1' && !t.alreadyInProfile));
  assert.ok(result.byKind.palette.some((t) => t.label === '#2C2A27' && t.alreadyInProfile));
  assert.ok(result.byKind.lexicon.some((t) => t.label === 'Spolia'));
  assert.ok(result.byKind.treatment.some((t) => t.label === 'Silver Halide Wash'));
});

test('extractJournalTouchpointsFromZines respects selectedSourceIds filtering', () => {
  const result = extractJournalTouchpointsFromZines({
    zines: createFixtureZines(),
    drafts: createFixtureDrafts(),
    calibration: DEFAULT_CALIBRATION,
    selectedSourceIds: ['zine-velvet-archive'],
  });

  assert.ok(result.touchpoints.length > 0);
  assert.ok(result.touchpoints.every((tp) => tp.sourceZineId === 'zine-velvet-archive'));
  assert.ok(result.byKind.atmosphere.some((tp) => tp.label === 'Dusk yearning'));
  assert.ok(!result.byKind.visual_object.some((tp) => tp.label === 'Fluted Alabaster Plinth'));
});

test('generateTailorInquiryQuestions & Refine Taste surface journal-origin questions and apply answers cleanly', () => {
  const calibration: TailorCalibrationInput = {
    ...DEFAULT_CALIBRATION,
    visualVocabulary: [],
    materiality: [],
    narrativeRegister: [],
    chromatics: {
      ...DEFAULT_CALIBRATION.chromatics,
      favoriteColors: [],
    },
  };

  const journalExtraction = extractJournalTouchpointsFromZines({
    zines: createFixtureZines(),
    drafts: createFixtureDrafts(),
    calibration,
  });

  const questions = generateTailorInquiryQuestions({
    calibration,
    commencerSlots: [],
    journalExtraction,
  });

  const journalQuestions = questions.filter((q) => q.origin === 'journal');
  assert.ok(journalQuestions.length >= 3, 'Expected multiple journal-grounded inquiry questions');

  const visualQ = journalQuestions.find((q) => q.id === 'inq_journal_visual_touchpoints');
  assert.ok(visualQ, 'Expected visual touchpoints journal question');
  assert.ok(visualQ.sourceZines && visualQ.sourceZines.length > 0);
  assert.equal(visualQ.sourceZines[0].title, 'Nocturne in Travertine');

  const afterVisualAnswer = applyInquiryAnswerToCalibration({
    calibration,
    question: visualQ,
    option: visualQ.options[0],
  });
  assert.ok(afterVisualAnswer.visualVocabulary.includes('Fluted Alabaster Plinth'));
  const latestStmt = afterVisualAnswer.expressiveOntology?.statements?.slice(-1)[0];
  assert.equal(latestStmt?.creatorConfirmed, false, 'Inquiry answers must remain provisional');

  const paletteQ = journalQuestions.find((q) => q.id === 'inq_journal_atmosphere_palette');
  assert.ok(paletteQ, 'Expected atmosphere & palette journal question');
  const afterPaletteAnswer = applyInquiryAnswerToCalibration({
    calibration: afterVisualAnswer,
    question: paletteQ,
    option: paletteQ.options[0],
  });
  assert.ok(
    (afterPaletteAnswer.chromatics?.favoriteColors || []).includes('#2C2A27') ||
      (afterPaletteAnswer.chromatics?.favoriteColors || []).includes('#D9CFC1')
  );

  const refineQs = generateRefineTasteInquiries({
    calibration,
    commencerSlots: [],
    journalExtraction,
  });
  assert.ok(refineQs.some((q) => q.origin === 'journal'));
});

test('populateCalibrationFromJournalTouchpoints stages provisional draft without mutating Brand or Celestial layers', () => {
  const baseCal: TailorCalibrationInput = {
    ...DEFAULT_CALIBRATION,
    visualVocabulary: [],
    materiality: [],
    chromatics: {
      ...DEFAULT_CALIBRATION.chromatics,
      favoriteColors: [],
    },
    brandIdentity: {
      brandName: 'Maison Test',
      applyBrandKitAssets: true,
    } as any,
    celestialProfile: {
      enabled: true,
      sunSign: 'Libra',
      risingSign: 'Capricorn',
    } as any,
  };

  const extraction = extractJournalTouchpointsFromZines({
    zines: createFixtureZines(),
    drafts: createFixtureDrafts(),
    calibration: baseCal,
  });

  // Single chip staging
  const singleTarget = extraction.newTouchpoints.find((t) => t.label === 'Fluted Alabaster Plinth');
  assert.ok(singleTarget);
  const singlePop = populateCalibrationFromJournalTouchpoints({
    calibration: baseCal,
    extraction,
    onlyTouchpointIds: [singleTarget.id],
    now: 1766200000000,
  });
  assert.equal(singlePop.addedCount, 1);
  assert.ok(singlePop.nextCalibration.visualVocabulary.includes('Fluted Alabaster Plinth'));
  assert.equal(singlePop.nextCalibration.materiality.length, 0);

  // Full provisional population
  const fullPop = populateCalibrationFromJournalTouchpoints({
    calibration: baseCal,
    extraction,
    now: 1766200001000,
  });
  assert.ok(fullPop.addedCount >= 5);
  assert.ok(fullPop.nextCalibration.visualVocabulary.includes('Fluted Alabaster Plinth'));
  assert.ok(fullPop.nextCalibration.materiality.length >= 4);
  assert.ok(fullPop.nextCalibration.materiality.includes('Carved alabaster'));
  assert.ok((fullPop.nextCalibration.chromatics?.favoriteColors || []).includes('#D9CFC1'));
  assert.equal(fullPop.nextCalibration.brandIdentity?.brandName, 'Maison Test');
  assert.equal(fullPop.nextCalibration.celestialProfile?.sunSign, 'Libra');

  const provisionalStmt = fullPop.nextCalibration.expressiveOntology?.statements?.slice(-1)[0];
  assert.equal(provisionalStmt?.creatorConfirmed, false);
  assert.equal(provisionalStmt?.scope, 'personal');

  // Compiled dossier observed evidence cites scanned journals
  const compiled = compileTailorThreeRepresentations({
    calibration: fullPop.nextCalibration,
    commencerSlots: [],
    journalExtraction: extraction,
  });
  const evidenceSec = compiled.dossier.sections.find((s) => s.id === 'dos_evidence');
  assert.ok(evidenceSec, 'Expected observed evidence section in compiled dossier');
  assert.ok(
    evidenceSec.summary.includes('recent journals scanned') &&
      evidenceSec.items.some((e) => e.includes('Nocturne in Travertine')),
    'Expected dossier observed evidence to cite scanned recent journals'
  );
});

test('extractJournalTouchpointsFromZines and inquiry/dossier engines handle malformed legacy Firestore records without crashing', () => {
  const malformedZines = [
    null,
    { id: 'broken-no-title' },
    {
      id: 'legacy-llm-zine',
      userId: 'u1',
      userHandle: '@u1',
      likes: 0,
      title: 'Legacy Field Notes',
      timestamp: 1766000000000,
      tone: { label: 'Editorial' },
      tags: ['#stone', null, { name: 'archive' }, 42],
      content: {
        title: 'Legacy Field Notes',
        tombstone: { materials: 'Travertine, Raw linen' },
        semioticTouchpoints: {
          object: { title: { label: 'Brass Hinge' }, materialSubstrate: ['Patina brass'] },
          touchpoints: [null, { name: 'Stone Bowl' }],
          lexicon: { term: 123, definition: null },
        },
        analysis: {
          visualPalette: '#1C1917, #FAF8F5',
          emotionalPalette: [{ label: 'Quietude' }, null],
          recurringThemes: 'Silence, Memory',
          vibeIndex: [{ name: 'Monograph' }, 99],
          centralMetaphor: { value: 'A sunlit courtyard' },
        },
        pages: [null, { imagePrompt: 'Honed travertine gallery', headline: 'Plate I' }],
      },
    },
  ] as unknown as ZineMetadata[];

  const legacyCalibration = {
    ...DEFAULT_CALIBRATION,
    editorialIntent: undefined as unknown as string,
    expressiveOntology: {
      schemaVersion: 2,
      influenceCalibration: { preset: 'legacy_custom_preset' as any },
    } as any,
  } as TailorCalibrationInput;

  const ex = extractJournalTouchpointsFromZines({
    zines: malformedZines,
    drafts: [null as any, { id: 'd1', title: 42 as any, customTopicTags: 'Ceramics' as any }],
    calibration: legacyCalibration,
  });

  assert.equal(ex.sources.length, 1);
  assert.ok(ex.byKind.palette.some((p) => p.label === '#1C1917'));
  assert.ok(ex.byKind.atmosphere.some((a) => a.label === 'Quietude'));

  const qs = generateTailorInquiryQuestions({
    calibration: legacyCalibration,
    commencerSlots: [],
    journalExtraction: ex,
  });
  assert.ok(qs.length > 0);

  const compiled = compileTailorThreeRepresentations({
    calibration: legacyCalibration,
    commencerSlots: [],
    journalExtraction: ex,
  });
  assert.ok(compiled.dossier.sections.length >= 6);
});

