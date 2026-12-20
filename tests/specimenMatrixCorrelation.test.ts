import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  DollRecord,
  EditReport,
  PocketItem,
  SavedSemioticSlip,
  SpecimenRecord,
  WardrobeItem,
} from '../src/types';
import {
  collectStandaloneReferenceCatalog,
  compileStandaloneImageRequest,
} from '../src/utils/standaloneImageCompiler';
import {
  buildCorrelationCuratorialBrief,
  buildSpecimenMatrixGrid,
  compareDollsMultidimensionally,
  correlateCatalogWithDoll,
  correlateItemWithDoll,
  createDefaultSpecimenMatrixFilter,
  extractDollAttributeProfile,
  filterAndSortSpecimenMatrix,
  matrixCellKey,
} from '../src/utils/specimenMatrixCorrelation';

const SAMPLE_PNG_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';

const ISO_NOW = '2026-12-09T00:00:00.000Z';

const DOLL_PORCELAIN: DollRecord = {
  id: 'doll_porcelain_01',
  name: 'Mimi Porcelain',
  starTag: '*mimi-porcelain',
  appearanceTraits: ['column silhouette', 'matte porcelain skin', 'sleek bob', 'ivory drape'],
  narrativeDossier:
    'An alabaster archival muse moving through quiet travertine corridors during Biopraxis Origin.',
  personalityAndVoiceNotes: 'Measured, laconic, architectural calm.',
  canonicalPortraitUrl: SAMPLE_PNG_DATA_URI,
  characterMeta: {
    id: 'char_porcelain_01',
    userId: 'u_test',
    displayName: 'Mimi Porcelain',
    handle: 'mimi-porcelain',
    baseImageUrl: SAMPLE_PNG_DATA_URI,
    codeImageUrl: SAMPLE_PNG_DATA_URI,
    profileImageUrl: SAMPLE_PNG_DATA_URI,
    style: {
      finish: 'porcelain',
      clothingTone: 'ivory',
      simulationIntensity: 'subtle',
    },
    likenessDescription: 'Slender elongated portrait profile',
    likenessUsage: {
      allowProfileAvatar: true,
      allowSelfGeneration: true,
      allowPublication: true,
      friendAccessMode: 'private_only',
    },
    tier: 'swan',
    characterVersion: 1,
    promptVersion: 'v1',
    createdAt: ISO_NOW,
  },
  manifestations: [
    {
      id: 'manif_01',
      label: 'Ivory Shell Portrait',
      role: 'origin_sculpt',
      recipeName: 'Biopraxis / Origin',
      recipeUrn: 'urn:mimi:recipe:tn-ol-01',
      sourceAssetRef: SAMPLE_PNG_DATA_URI,
      derivativeAssetUrl: SAMPLE_PNG_DATA_URI,
      passReceipts: [],
      approvalState: 'approved',
      createdAt: ISO_NOW,
    },
  ],
  stamps: [
    {
      id: 'stamp_01',
      label: 'Omni Loop 001',
      manifestationId: 'manif_01',
      editionSlug: 'the-biofragment-merge',
      collectionId: 'omni-loop',
      recipeUrn: 'urn:mimi:recipe:tn-ol-01',
      provenanceNote: 'Issued by Omni Loop House Press',
      stampedAt: ISO_NOW,
    },
  ],
  passport: {
    rightsStatus: 'owned',
  },
  createdAt: 1000,
};

const DOLL_RESIN: DollRecord = {
  id: 'doll_resin_02',
  name: 'Vesper Obsidian',
  starTag: '*vesper-obsidian',
  appearanceTraits: ['boxy tailored shoulders', 'glossy resin shell', 'midnight lacquer'],
  narrativeDossier: 'High-contrast couture silhouette staged in nocturnal obsidian salons.',
  characterMeta: {
    id: 'char_resin_02',
    userId: 'u_test',
    displayName: 'Vesper Obsidian',
    handle: 'vesper-obsidian',
    baseImageUrl: SAMPLE_PNG_DATA_URI,
    codeImageUrl: SAMPLE_PNG_DATA_URI,
    profileImageUrl: SAMPLE_PNG_DATA_URI,
    style: {
      finish: 'resin',
      clothingTone: 'taupe',
      simulationIntensity: 'intense',
    },
    likenessUsage: {
      allowProfileAvatar: true,
      allowSelfGeneration: true,
      allowPublication: true,
      friendAccessMode: 'private_only',
    },
    tier: 'swan',
    characterVersion: 1,
    promptVersion: 'v1',
    createdAt: ISO_NOW,
  },
  passport: {
    rightsStatus: 'owned',
  },
  createdAt: 1100,
};

const WARDROBE_IVORY_COAT: WardrobeItem = {
  id: 'wardrobe_01',
  title: 'Alabaster Column Linen Coat',
  category: 'Outerwear',
  status: 'owned',
  imageUrl: SAMPLE_PNG_DATA_URI,
  wearCount: 2,
  brandOrMaker: 'Omni Loop Atelier',
  color: 'Ivory Chalk',
  materials: 'Raw matte linen and porcelain buttons',
  silhouette: 'Elongated column drape',
  stylingNotes: 'Pairs with alabaster architectural travertine spaces.',
  aestheticTags: ['minimalist', 'porcelain', 'ivory'],
  assetDataUrl: SAMPLE_PNG_DATA_URI,
  generationAuthorized: true,
  createdAt: ISO_NOW,
  updatedAt: ISO_NOW,
};

const WARDROBE_OBSIDIAN_JACKET: WardrobeItem = {
  id: 'wardrobe_02',
  title: 'Noir Patent Lacquer Blazer',
  category: 'Outerwear',
  status: 'owned',
  imageUrl: '',
  wearCount: 1,
  brandOrMaker: 'Midnight Salon',
  color: 'Obsidian Black',
  materials: 'Glossy patent leather and chrome hardware',
  silhouette: 'Boxy structured shoulders',
  aestheticTags: ['couture', 'obsidian'],
  generationAuthorized: true,
  createdAt: ISO_NOW,
  updatedAt: ISO_NOW,
};

const SPECIMEN_TRAVERTINE: SpecimenRecord = {
  id: 'spec_01',
  title: 'Honed Travertine Plinth',
  category: 'Material & Texture',
  description: 'Matte porous limestone slab in warm ivory and chalk tones for Biopraxis Origin.',
  assetDataUrl: SAMPLE_PNG_DATA_URI,
  structuredSpec: {
    type: 'material',
    finish: 'matte',
  },
  tags: ['travertine', 'matte', 'ivory', 'biopraxis'],
  createdAt: 1300,
};

const SLIP_BIOPRAXIS: SavedSemioticSlip = {
  id: 'slip_01',
  userId: 'u_test',
  status: 'saved',
  title: 'Immaculate Alabaster Threshold',
  subtitle: 'Biopraxis / Origin',
  body: 'Quiet architectural serenity where porcelain materiality meets ivory linen.',
  slipColor: 'white',
  zineTitle: 'The Biofragment Merge',
  provenanceOrContext: 'Omni Loop 001 · the-biofragment-merge',
  tags: ['biopraxis', 'porcelain', 'architectural'],
  savedAt: 1400,
  updatedAt: 1400,
};

const EDIT_DOSSIER = {
  id: 'edit_01',
  ownerId: 'u_test',
  title: 'Nocturnal Lacquer Study',
  editorialThesis: 'Exploring glossy obsidian couture in shadow-drenched midnight rooms.',
  aestheticTags: ['obsidian', 'lacquer'],
  createdAt: ISO_NOW,
  updatedAt: ISO_NOW,
} as EditReport;

const POCKET_PALETTE: PocketItem = {
  id: 'pk_01',
  userId: 'u_test',
  type: 'palette',
  source: 'darkroom',
  savedAt: 1600,
  content: {
    plateHeadline: 'Chalk & Bone Study',
    colorTheory: 'Warm ivory alabaster harmony with muted parchment undertones.',
    colors: ['ivory', 'alabaster', 'parchment'],
  },
};

test('extractDollAttributeProfile extracts 5-axis tokens from DollRecord metadata', () => {
  const profile = extractDollAttributeProfile(DOLL_PORCELAIN);
  assert.equal(profile.dollId, DOLL_PORCELAIN.id);
  assert.equal(profile.finish, 'porcelain');
  assert.equal(profile.clothingTone, 'ivory');
  assert.ok(profile.dimensionTokens.material.has('porcelain'));
  assert.ok(profile.dimensionTokens.material.has('travertine')); // curated affinity
  assert.ok(profile.dimensionTokens.chromatic.has('ivory'));
  assert.ok(profile.dimensionTokens.chromatic.has('alabaster')); // curated affinity
  assert.ok(profile.dimensionTokens.silhouette.has('column'));
  assert.ok(profile.dimensionTokens.semantic.has('architectural'));
  assert.ok(profile.dimensionTokens.provenance.has('biopraxis'));
});

test('multidimensional correlation ranks matching porcelain/ivory items above contrasting obsidian items and responds to axis weights', () => {
  const catalog = collectStandaloneReferenceCatalog({
    dolls: [DOLL_PORCELAIN, DOLL_RESIN],
    wardrobeItems: [WARDROBE_IVORY_COAT, WARDROBE_OBSIDIAN_JACKET],
    specimens: [SPECIMEN_TRAVERTINE],
    semioticSlips: [SLIP_BIOPRAXIS],
    edits: [EDIT_DOSSIER],
    pocketItems: [POCKET_PALETTE],
  });

  const corrMap = correlateCatalogWithDoll(catalog, DOLL_PORCELAIN);
  const ivoryCoatCorr = corrMap.get('wardrobe:item:wardrobe_01');
  const obsidianJacketCorr = corrMap.get('wardrobe:item:wardrobe_02');
  const travertineCorr = corrMap.get('specimen:spec_01');
  const slipCorr = corrMap.get('semantic:slip:slip_01');

  assert.ok(ivoryCoatCorr && obsidianJacketCorr && travertineCorr && slipCorr);
  assert.ok(
    ivoryCoatCorr.compositeScore > obsidianJacketCorr.compositeScore,
    `Expected ivory coat (${ivoryCoatCorr.compositeScore}) > obsidian jacket (${obsidianJacketCorr.compositeScore})`
  );
  assert.ok(ivoryCoatCorr.sharedTokens.length > 0);
  assert.ok(travertineCorr.dimensions.material.score > 40);
  assert.ok(slipCorr.dimensions.provenance.score > 30);

  // Axis weight sensitivity: emphasizing provenance only should boost Biopraxis slip vs pocket palette
  const profile = extractDollAttributeProfile(DOLL_PORCELAIN);
  const slipItem = catalog.find((c) => c.id === 'semantic:slip:slip_01')!;
  const pocketItem = catalog.find((c) => c.id === 'pocket:pk_01')!;
  const provenanceOnlyWeights = {
    material: 0,
    chromatic: 0,
    silhouette: 0,
    semantic: 0,
    provenance: 100,
  };
  const slipProvScore = correlateItemWithDoll(slipItem, profile, provenanceOnlyWeights).compositeScore;
  const pocketProvScore = correlateItemWithDoll(pocketItem, profile, provenanceOnlyWeights).compositeScore;
  assert.ok(slipProvScore > pocketProvScore);
});

test('compareDollsMultidimensionally produces deterministic 5-axis comparison', () => {
  const diff = compareDollsMultidimensionally(DOLL_PORCELAIN, DOLL_RESIN);
  assert.equal(diff.dollAId, DOLL_PORCELAIN.id);
  assert.equal(diff.dollBId, DOLL_RESIN.id);
  assert.ok(diff.compositeAffinity >= 0 && diff.compositeAffinity <= 100);
  assert.ok(diff.dimensions.material.uniqueToA.length > 0);
  assert.ok(diff.dimensions.material.uniqueToB.length > 0);

  const selfDiff = compareDollsMultidimensionally(DOLL_PORCELAIN, DOLL_PORCELAIN);
  assert.equal(selfDiff.compositeAffinity, 100);
});

test('buildSpecimenMatrixGrid & filterAndSortSpecimenMatrix accurately cross-tabulate and isolate intersections', () => {
  const catalog = collectStandaloneReferenceCatalog({
    dolls: [DOLL_PORCELAIN],
    wardrobeItems: [WARDROBE_IVORY_COAT, WARDROBE_OBSIDIAN_JACKET],
    specimens: [SPECIMEN_TRAVERTINE],
    semioticSlips: [SLIP_BIOPRAXIS],
    edits: [EDIT_DOSSIER],
    pocketItems: [POCKET_PALETTE],
  });

  const corrMap = correlateCatalogWithDoll(catalog, DOLL_PORCELAIN);
  const grid = buildSpecimenMatrixGrid(catalog, corrMap);

  const wardrobeGarmentCell = grid.cells[matrixCellKey('wardrobe', 'garment')];
  assert.ok(wardrobeGarmentCell);
  assert.equal(wardrobeGarmentCell.count, 2);
  assert.equal(wardrobeGarmentCell.nativeVisualCount, 1);
  assert.ok(typeof wardrobeGarmentCell.avgCorrelation === 'number');

  // Filter by matrixCell intersection (wardrobe × garment) + native_visual modality
  const filter = createDefaultSpecimenMatrixFilter(DOLL_PORCELAIN.id);
  filter.matrixCell = { category: 'wardrobe', role: 'garment' };
  filter.mediaModality = 'native_visual';
  const filtered = filterAndSortSpecimenMatrix(catalog, filter, corrMap);
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'wardrobe:item:wardrobe_01');

  // Multi-select categories (specimen + semantic) sorted by correlation
  const multiFilter = createDefaultSpecimenMatrixFilter(DOLL_PORCELAIN.id);
  multiFilter.categories = ['specimen', 'semantic'];
  multiFilter.minCorrelation = 20;
  const multiResult = filterAndSortSpecimenMatrix(catalog, multiFilter, corrMap);
  assert.equal(multiResult.length, 2);
  assert.ok(multiResult.every((i) => i.category === 'specimen' || i.category === 'semantic'));
});

test('buildCorrelationCuratorialBrief and compileStandaloneImageRequest integrate correlation context', () => {
  const catalog = collectStandaloneReferenceCatalog({
    dolls: [DOLL_PORCELAIN],
    wardrobeItems: [WARDROBE_IVORY_COAT],
    specimens: [SPECIMEN_TRAVERTINE],
  });
  const corrMap = correlateCatalogWithDoll(catalog, DOLL_PORCELAIN);
  const coat = catalog.find((c) => c.id === 'wardrobe:item:wardrobe_01')!;
  const filter = createDefaultSpecimenMatrixFilter(DOLL_PORCELAIN.id);

  const critiqueBrief = buildCorrelationCuratorialBrief({
    doll: DOLL_PORCELAIN,
    correlatedItems: [{ item: coat, correlation: corrMap.get(coat.id)! }],
    filter,
    mode: 'salon_critique',
  });
  assert.match(critiqueBrief, /Curatorial Correlation Review for Doll "Mimi Porcelain"/);
  assert.match(critiqueBrief, /Alabaster Column Linen Coat/);

  const plateBrief = buildCorrelationCuratorialBrief({
    doll: DOLL_PORCELAIN,
    correlatedItems: [{ item: coat, correlation: corrMap.get(coat.id)! }],
    filter,
    mode: 'plate_synthesis',
  });

  const compiled = compileStandaloneImageRequest({
    prompt: 'Quiet gallery study',
    attachments: [{ ...coat, role: 'garment' }],
    correlationSummary: plateBrief,
  });
  assert.match(compiled.prompt, /MULTIDIMENSIONAL DOLL ATTRIBUTE CORRELATION CONTEXT:/);
  assert.match(compiled.prompt, /Mimi Porcelain/);
  assert.equal(compiled.visualRefCount, 1);
});
