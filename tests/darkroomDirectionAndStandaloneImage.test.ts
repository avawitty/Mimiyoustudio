import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTreatmentRecipeFromExtraction,
  compileTreatmentSpecFromCalibration,
  computeCalibrationCssPreview,
  createNewTreatmentRevision,
  kelvinToTemperatureScore,
  normalizeChromaticCalibration,
  parseArtDirectionBriefLocally,
} from '../src/utils/treatmentCompiler';
import {
  collectStandaloneReferenceCatalog,
  compileStandaloneImageRequest,
} from '../src/utils/standaloneImageCompiler';
import type {
  Anchor,
  DollRecord,
  EditReport,
  PocketItem,
  SavedSemioticSlip,
  SpecimenRecord,
  WardrobeCapsule,
  WardrobeItem,
} from '../src/types';

test('Editable Chromatic Calibration compiles hex swatches, casts, and Kelvin into prompt and live CSS preview', () => {
  const chromatic = normalizeChromaticCalibration({
    swatches: [
      { id: 'sw_1', hex: '#181a1f', label: 'Obsidian Ground', role: 'shadow', percentage: 35 },
      { id: 'sw_2', hex: 'bfa480', label: 'Warm Travertine', role: 'surface', percentage: 40 },
      { id: 'sw_3', hex: '#f5efe6', label: 'Porcelain Highlight', role: 'highlight', percentage: 25 },
    ],
    shadowCastHex: '#151822',
    highlightCastHex: '#f8f2e7',
    kelvinEstimate: 3600,
    harmonyLabel: 'Warm Limestone & Cold Ink',
    isCustomEdited: true,
  });

  assert.equal(chromatic.swatches[0].hex, '#181A1F');
  assert.equal(chromatic.swatches[1].hex, '#BFA480');
  assert.equal(chromatic.shadowCastHex, '#151822');
  assert.equal(chromatic.highlightCastHex, '#F8F2E7');

  const artDir = parseArtDirectionBriefLocally(
    'Asymmetric vertical framing with wide architectural margins. Raw linen and matte porcelain surfaces. Soft north-window sidelight with gentle shadow falloff.'
  );

  const spec = compileTreatmentSpecFromCalibration({
    title: 'Porcelain Meridian',
    editorialCommentary: 'Monastic gallery treatment.',
    calibration: { temperature: kelvinToTemperatureScore(chromatic.kelvinEstimate) },
    artDirectionSpec: artDir,
    chromaticCalibration: chromatic,
  });

  assert.match(spec.compiledPrompt, /Art Direction, Composition, Materials & Lighting Directive:/);
  assert.match(spec.compiledPrompt, /Composition & Framing:/);
  assert.match(spec.compiledPrompt, /Materials & Surface Tactility:/);
  assert.match(spec.compiledPrompt, /Lighting Direction & Quality:/);
  assert.match(spec.compiledPrompt, /Chromatic Calibration \(Warm Limestone & Cold Ink, 3600K\):/);
  assert.match(spec.compiledPrompt, /#181A1F/);
  assert.match(spec.compiledPrompt, /#BFA480/);
  assert.match(spec.compiledPrompt, /Shadow Cast Anchor: #151822/);

  const cssPreview = computeCalibrationCssPreview({ temperature: 50 }, chromatic);
  assert.equal(cssPreview.shadowTintHex, '#151822');
  assert.equal(cssPreview.highlightTintHex, '#F8F2E7');
  assert.match(cssPreview.filter, /sepia\(/);
});

test('Art Direction and Editable Chromatic Calibration persist across immutable TreatmentRecipe revisions', () => {
  const v1 = buildTreatmentRecipeFromExtraction({
    ownerId: 'uid_test',
    title: 'Biopraxis Origin',
    editorialCommentary: 'Porcelain bloom.',
    artDirectionSpec: {
      artDirectionSummary: 'Porcelain monograph study.',
      compositionDirection: 'Centered bust framing with quiet ivory margin.',
      materialsAndTexture: 'Bisque porcelain, uncoated cotton rag.',
      lightingDirection: 'Diffused overcast skylight.',
      analysisOrigin: 'manual',
    },
    chromaticCalibration: {
      swatches: [
        { id: 'a', hex: '#1C1B1A', label: 'Ink', role: 'shadow', percentage: 30 },
        { id: 'b', hex: '#EDE7DE', label: 'Porcelain', role: 'highlight', percentage: 70 },
      ],
      shadowCastHex: '#1C1B1A',
      highlightCastHex: '#EDE7DE',
      kelvinEstimate: 5400,
      harmonyLabel: 'Monochrome Ivory',
    },
  });

  assert.equal(v1.version, 1);
  assert.equal(v1.artDirectionSpec?.materialsAndTexture, 'Bisque porcelain, uncoated cotton rag.');
  assert.deepEqual(v1.palette, ['#1C1B1A', '#EDE7DE']);

  const v2 = createNewTreatmentRevision(v1, {
    artDirectionSpec: {
      ...v1.artDirectionSpec!,
      lightingDirection: 'Raking late-afternoon tungsten key from camera left.',
    },
    chromaticCalibration: {
      ...v1.chromaticCalibration!,
      swatches: [
        ...v1.chromaticCalibration!.swatches,
        { id: 'c', hex: '#B46F43', label: 'Amber Rim', role: 'accent', percentage: 20 },
      ],
      kelvinEstimate: 3800,
      isCustomEdited: true,
    },
  });

  assert.equal(v2.version, 2);
  assert.equal(v2.revisions?.length, 2);
  assert.equal(v2.artDirectionSpec?.lightingDirection, 'Raking late-afternoon tungsten key from camera left.');
  assert.deepEqual(v2.palette, ['#1C1B1A', '#EDE7DE', '#B46F43']);
  assert.match(v2.modelTransformPrompt || '', /#B46F43/);
  assert.equal(v2.revisions?.[1].version, 1);
  assert.equal(v2.revisions?.[1].artDirectionSpec?.lightingDirection, 'Diffused overcast skylight.');
});

test('Standalone Image Compiler collects and compiles Dolls, Specimens, Semantics, Wardrobe, Edits, Pocket, and Darkroom Treatment', () => {
  const doll: DollRecord = {
    id: 'doll_01',
    name: 'Mimi-01',
    starTag: '*mimi-01',
    createdAt: 1000,
    canonicalPortraitUrl: '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg',
    appearanceTraits: ['porcelain shell', 'gender-ambiguous brow', 'silver bob'],
    passport: { rightsStatus: 'owner', usagePermissions: { allowImageGeneration: true } },
    manifestations: [
      {
        id: 'manif_haute',
        label: 'Haute Salon',
        role: 'haute_editorial',
        derivativeAssetUrl: '/assets/aistudio/239A82D9-7A63-4F79-AEDD-1A5E3818C7DA_763a7fa0.jpeg',
        sourceAssetRef: 'doll_01',
        recipeName: 'Haute Simulation',
        passReceipts: [],
        approvalState: 'approved',
        createdAt: '2026-01-01T00:00:00Z',
      },
    ],
  };

  const specimen: SpecimenRecord = {
    id: 'spec_01',
    title: 'Travertine Plinth',
    category: 'object',
    imageUrl: '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg',
    description: 'Pitted Roman travertine pedestal.',
    createdAt: 1000,
    structuredSpec: {},
  };

  const slip: SavedSemioticSlip = {
    id: 'slip_01',
    userId: 'uid_test',
    slipColor: 'white',
    status: 'saved',
    title: 'Uncanny Poise',
    body: 'Stillness that hovers between sculpture and living witness.',
    savedAt: 1000,
    updatedAt: 1000,
  };

  const anchor: Anchor = {
    id: 'anchor_01',
    anchorType: 'material',
    label: 'Unlacquered Pewter',
    description: 'Soft matte metallic patina.',
  };

  const wardrobeItem: WardrobeItem = {
    id: 'ward_01',
    title: 'Architectural Charcoal Blazer',
    category: 'Tailoring',
    brandOrMaker: 'House Atelier',
    status: 'owned',
    imageUrl: '/assets/aistudio/239A82D9-7A63-4F79-AEDD-1A5E3818C7DA_763a7fa0.jpeg',
    materials: 'Heavyweight virgin wool',
    silhouette: 'Extended shoulder box cut',
    color: 'Charcoal',
    wearCount: 4,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
  };

  const capsule: WardrobeCapsule = {
    id: 'cap_01',
    title: 'Midnight Couture Capsule',
    theme: 'Sculptural monochrome tailoring',
    itemIds: ['ward_01'],
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
  };

  const edit: EditReport = {
    id: 'edit_01',
    ownerId: 'uid_test',
    sourceSnapshotIds: [],
    title: 'The Quiet Architecture of Dress',
    inquiryQuestion: 'How does silhouette produce silence?',
    editorialThesis: 'Severe tailoring creates emotional spaciousness.',
    motifs: [
      {
        id: 'm1',
        label: 'Monolithic Shoulders',
        confidenceBand: 'established',
        evidenceArtifactIds: ['ward_01'],
        editorialCommentary: 'Crisp sculptural tailoring lines.',
      },
    ],
    tensions: ['Softness vs armor'],
    recommendations: [],
    productMentions: [],
    status: 'published',
    visibility: 'private',
    version: 1,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
  };

  const pocket: PocketItem = {
    id: 'pk_01',
    userId: 'uid_test',
    type: 'saved_plate',
    savedAt: 1000,
    content: {
      plateHeadline: 'Nocturne Corridor Plate',
      imageUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      prompt: 'Quiet stone corridor with cool ambient wash.',
    },
  };

  const catalog = collectStandaloneReferenceCatalog({
    dolls: [doll],
    specimens: [specimen],
    semioticSlips: [slip],
    anchors: [anchor],
    wardrobeItems: [wardrobeItem],
    wardrobeCapsules: [capsule],
    edits: [edit],
    pocketItems: [pocket],
  });

  // 1 canonical doll + 1 approved manifestation + 1 specimen + 1 slip + 1 anchor + 1 garment + 1 capsule + 1 edit + 1 pocket = 9
  assert.equal(catalog.length, 9);
  const categories = new Set(catalog.map((c) => c.category));
  assert.deepEqual(
    Array.from(categories).sort(),
    ['doll', 'edit', 'pocket', 'semantic', 'specimen', 'wardrobe']
  );

  // Bind one item from every single category!
  const bound = [
    catalog.find((c) => c.id === 'doll:doll_01')!,
    catalog.find((c) => c.id === 'specimen:spec_01')!,
    catalog.find((c) => c.id === 'semantic:slip:slip_01')!,
    catalog.find((c) => c.id === 'wardrobe:item:ward_01')!,
    catalog.find((c) => c.id === 'edit:edit_01')!,
    catalog.find((c) => c.id === 'pocket:pk_01')!,
  ].map((item) => ({ ...item, role: item.defaultRole }));

  const treatment = buildTreatmentRecipeFromExtraction({
    ownerId: 'uid_test',
    title: 'Haute Simulation',
    editorialCommentary: 'High-contrast couture obsidian.',
    artDirectionSpec: {
      artDirectionSummary: 'Obsidian couture stillness.',
      compositionDirection: 'Full-length centered figure.',
      materialsAndTexture: 'Matte virgin wool & alabaster.',
      lightingDirection: 'Single overhead softbox.',
    },
  });

  const compiled = compileStandaloneImageRequest({
    prompt: 'Portrait of @mimi-01 wearing @architectural-charcoal-blazer beside @travertine-plinth',
    attachments: bound,
    aspectRatio: '3:4',
    treatment,
  });

  assert.equal(compiled.translationMode, 'translation');
  assert.equal(compiled.allowFallbackToInterpretation, true);
  // Up to 4 native visual refs (doll, specimen, wardrobe, pocket — all 4 have valid local/data raster inputs)
  assert.equal(compiled.visualRefCount, 4);
  assert.equal(compiled.textOnlyRefCount, 2); // semantic slip + edit (no image on slip/edit or over cap)
  assert.match(compiled.prompt, /ATTACHED ARCHIVE REFERENCES & BINDINGS \(6\):/);
  assert.match(compiled.prompt, /Uncanny Poise/);
  assert.match(compiled.prompt, /The Quiet Architecture of Dress/);
  assert.match(compiled.prompt, /ACTIVE DARKROOM TREATMENT & DIRECTION/);
  assert.match(compiled.prompt, /Obsidian couture stillness/);
});
