import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILTIN_PROTOCOL_PRESETS,
  STUDIO_INSTRUMENT_CATEGORIES,
  STUDIO_INSTRUMENT_REGISTRY,
  STUDIO_LENS_CATALOG,
} from './studioInstrumentRegistry';
import {
  compileStudioSession,
  createDefaultStudioConfig,
  detectTrailingAtQuery,
  detectTrailingHashQuery,
  extractAtAddresses,
  extractHashTags,
  mapCompositionToEffortMode,
  mapEffortToCompositionMode,
} from './studioSessionCompiler';
import { Anchor, SpecimenRecord, ZineMetadata } from '../types';

const mockAnchor: Anchor = {
  id: 'anc_1',
  ownerId: 'u1',
  createdAt: 1000,
  updatedAt: 1000,
  schemaVersion: 1,
  source: 'user_stated',
  approvalState: 'approved',
  visibility: 'private',
  anchorType: 'material',
  label: 'Honed Travertine',
  description: 'Matte porous limestone surface',
  linkedZineIds: [],
  linkedAssetIds: [],
  usageCount: 1,
};

const mockSpecimen: SpecimenRecord = {
  id: 'spec_1',
  ownerId: 'u1',
  createdAt: 1000,
  updatedAt: 1000,
  schemaVersion: 1,
  source: 'user_stated',
  approvalState: 'approved',
  visibility: 'private',
  title: 'Boiled Wool Coat',
  category: 'Garment',
  description: 'Heavy architectural felted wool',
  starTag: '*boiled-wool',
  tags: ['wool', 'tailoring'],
  structuredSpec: {},
};

const mockZine: ZineMetadata = {
  id: 'z_1',
  userId: 'u1',
  userHandle: 'ava',
  title: 'The Velvet Gag',
  tone: 'Cryptic',
  timestamp: 1000,
  likes: 0,
  content: {
    title: 'The Velvet Gag',
    tombstone: {
      title: 'The Velvet Gag',
      temporal_range: '2026',
      materials: 'Heavy silk, ink',
      source: 'Studio',
      accession_note: 'Z-01',
    },
    oracular_mirror: 'Composure as stagecraft.',
    expanded_reflection: 'Reflection.',
    pages: [],
    voiceoverScript: '',
    ambientDirection: '',
  },
};

test('Instrument registry preserves exact 7 categories and 53 instruments', () => {
  assert.equal(STUDIO_INSTRUMENT_CATEGORIES.length, 7);
  assert.equal(STUDIO_INSTRUMENT_REGISTRY.length, 53);

  const counts = STUDIO_INSTRUMENT_CATEGORIES.map((cat) => ({
    id: cat.id,
    count: STUDIO_INSTRUMENT_REGISTRY.filter((i) => i.category === cat.id).length,
  }));

  assert.deepEqual(
    counts.map((c) => c.count),
    [6, 7, 8, 9, 7, 9, 7]
  );

  // Biosemiotic lens must live inside Interpretive Lenses (category 03), not quickAccess top-level
  const bioInstrument = STUDIO_INSTRUMENT_REGISTRY.find((i) => i.id === 'lens_biosemiotic');
  assert.ok(bioInstrument);
  assert.equal(bioInstrument.category, '03_interpretive_lenses');
  assert.notEqual(bioInstrument.quickAccess, true);
  assert.ok(STUDIO_LENS_CATALOG.some((l) => l.id === 'biosemiotic' && l.hasSubModes));
});

test('Effort mode (Lite/Normal/Deep) remains strictly independent of Search Grounding', () => {
  const deepNoSearch = compileStudioSession({
    promptText: 'Architectural memory in raw plaster.',
    effortMode: 'deep',
    groundingEnabled: false,
    groundingSources: ['web'],
    researchDepth: 'comprehensive',
    requireCitations: false,
    useMaps: false,
    anchors: [mockAnchor],
    activeAnchorIds: [],
    continuumZines: [mockZine],
    selectedContinuumIds: [],
    specimens: [mockSpecimen],
    selectedSpecimenIds: [],
    activeReferenceBindings: [],
    mediaItems: [],
    linkUrls: [],
    tailorDnaEnabled: true,
    tailorScope: { prose: true, spark: true, plates: true },
    linguisticSignatureEnabled: true,
    tasteGraphEnabled: false,
    aestheticDossierEnabled: false,
    paletteMaterialityEnabled: true,
    visualGrammarEnabled: true,
    activeLenses: [{ id: 'editorial', weight: 0.8 }],
    activeTreatment: null,
    outputType: 'zine',
    protocolPresetId: null,
    templateId: null,
    tone: 'Cryptic',
    driftLevel: 75,
    privacy: 'private',
    memoryWriteback: 'approval_required',
    rawMode: false,
    publishApprovalRequired: true,
  });

  assert.equal(deepNoSearch.config.studio.mode, 'deep');
  assert.equal(deepNoSearch.compositionMode, 'deep');
  assert.equal(deepNoSearch.config.studio.grounding.enabled, false);
  assert.ok(!deepNoSearch.activeChips.some((c) => c.id === 'chip_grounding'));

  const liteWithSearch = compileStudioSession({
    promptText: 'Quick reference on Brutalist stairs.',
    effortMode: 'lite',
    groundingEnabled: true,
    groundingSources: ['combined'],
    researchDepth: 'quick',
    requireCitations: true,
    useMaps: false,
    anchors: [],
    activeAnchorIds: [],
    continuumZines: [],
    selectedContinuumIds: [],
    specimens: [],
    selectedSpecimenIds: [],
    activeReferenceBindings: [],
    mediaItems: [],
    linkUrls: [],
    tailorDnaEnabled: false,
    tailorScope: { prose: false, spark: false, plates: false },
    linguisticSignatureEnabled: false,
    tasteGraphEnabled: false,
    aestheticDossierEnabled: false,
    paletteMaterialityEnabled: false,
    visualGrammarEnabled: false,
    activeLenses: [],
    activeTreatment: null,
    outputType: 'analysis',
    protocolPresetId: null,
    templateId: null,
    tone: 'Academic',
    driftLevel: 40,
    privacy: 'private',
    memoryWriteback: 'manual_only',
    rawMode: false,
    publishApprovalRequired: true,
  });

  assert.equal(liteWithSearch.config.studio.mode, 'lite');
  assert.equal(liteWithSearch.compositionMode, 'lite');
  assert.equal(liteWithSearch.config.studio.grounding.enabled, true);
  assert.deepEqual(liteWithSearch.config.studio.grounding.sources, ['combined']);
  assert.equal(liteWithSearch.config.studio.generation.outputType, 'analysis');
  assert.equal(mapEffortToCompositionMode('normal'), 'standard');
  assert.equal(mapCompositionToEffortMode('standard'), 'normal');
});

test('@ addressing and # tag extraction and trailing autocomplete work deterministically', () => {
  const prompt = 'Examine @boiled-wool and @honed-travertine through #brutalism #material-memory';
  assert.deepEqual(extractAtAddresses(prompt), ['@boiled-wool', '@honed-travertine']);
  assert.deepEqual(extractHashTags(prompt), ['#brutalism', '#material-memory']);
  assert.equal(detectTrailingAtQuery('Study @boil'), 'boil');
  assert.equal(detectTrailingHashQuery('Study #mat'), 'mat');
  assert.equal(detectTrailingAtQuery('Study @boiled '), null);

  const compiled = compileStudioSession({
    promptText: prompt,
    effortMode: 'normal',
    groundingEnabled: false,
    groundingSources: ['library'],
    researchDepth: 'focused',
    requireCitations: false,
    useMaps: false,
    anchors: [mockAnchor],
    activeAnchorIds: [mockAnchor.id],
    continuumZines: [mockZine],
    selectedContinuumIds: [mockZine.id],
    specimens: [mockSpecimen],
    selectedSpecimenIds: [mockSpecimen.id],
    activeReferenceBindings: [],
    mediaItems: [],
    linkUrls: [],
    tailorDnaEnabled: true,
    tailorScope: { prose: true, spark: true, plates: true },
    linguisticSignatureEnabled: true,
    tasteGraphEnabled: true,
    aestheticDossierEnabled: true,
    paletteMaterialityEnabled: true,
    visualGrammarEnabled: true,
    activeLenses: [
      { id: 'biosemiotic', weight: 0.9, mode: 'morphological' },
      { id: 'semiotic', weight: 0.7 },
    ],
    activeTreatment: null,
    outputType: 'zine',
    protocolPresetId: BUILTIN_PROTOCOL_PRESETS[2].id,
    protocolPresetName: BUILTIN_PROTOCOL_PRESETS[2].name,
    templateId: null,
    tone: 'Cryptic',
    driftLevel: 80,
    privacy: 'public',
    memoryWriteback: 'approval_required',
    rawMode: false,
    publishApprovalRequired: true,
  });

  assert.equal(compiled.preflight.resolvedAddressTags.length, 2);
  assert.deepEqual(compiled.config.studio.references.topicTags, [
    '#brutalism',
    '#material-memory',
  ]);
  // Public session with private anchors/specimens raises an explicit warning
  assert.ok(compiled.preflight.warnings.some((w) => w.includes('Private assets') || w.includes('private anchors')));
  assert.ok(compiled.activeChips.some((c) => c.id === 'chip_lens_biosemiotic'));
  assert.ok(compiled.activeChips.some((c) => c.id === 'chip_specimens'));
});

test('Raw mode cleanly overrides personal intelligence layers while preserving default privacy', () => {
  const defaults = createDefaultStudioConfig();
  assert.equal(defaults.studio.governance.privacy, 'private');
  assert.equal(defaults.studio.grounding.enabled, false);

  const compiledRaw = compileStudioSession({
    promptText: 'Minimal silhouette study.',
    effortMode: 'normal',
    groundingEnabled: false,
    groundingSources: ['web'],
    researchDepth: 'quick',
    requireCitations: false,
    useMaps: false,
    anchors: [],
    activeAnchorIds: [],
    continuumZines: [],
    selectedContinuumIds: [],
    specimens: [],
    selectedSpecimenIds: [],
    activeReferenceBindings: [],
    mediaItems: [],
    linkUrls: [],
    tailorDnaEnabled: true,
    tailorScope: { prose: true, spark: true, plates: true },
    linguisticSignatureEnabled: true,
    tasteGraphEnabled: true,
    aestheticDossierEnabled: true,
    paletteMaterialityEnabled: true,
    visualGrammarEnabled: true,
    activeLenses: [],
    activeTreatment: null,
    outputType: 'zine',
    protocolPresetId: null,
    templateId: null,
    tone: 'Chic',
    driftLevel: 50,
    privacy: 'private',
    memoryWriteback: 'approval_required',
    rawMode: true,
    publishApprovalRequired: true,
  });

  assert.equal(compiledRaw.config.studio.intelligence.tailorDna, false);
  assert.equal(compiledRaw.config.studio.intelligence.linguisticSignature, false);
  assert.equal(compiledRaw.config.studio.intelligence.tasteGraph, false);
  assert.equal(compiledRaw.config.studio.intelligence.aestheticDossier, false);
  assert.equal(compiledRaw.config.studio.governance.rawMode, true);
  assert.ok(compiledRaw.activeChips.some((c) => c.id === 'chip_raw_mode'));
});

test('buildFallbackZine propagates StudioSessionConfig, provenance, outputType, and biosemiotic lens', async () => {
  const { buildFallbackZine } = await import('./zineLogic');
  const compiled = compileStudioSession({
    promptText: 'Mycelial seam architecture across limestone vaults.',
    effortMode: 'deep',
    groundingEnabled: false,
    groundingSources: ['library'],
    researchDepth: 'comprehensive',
    requireCitations: true,
    useMaps: false,
    anchors: [mockAnchor],
    activeAnchorIds: [mockAnchor.id],
    continuumZines: [],
    selectedContinuumIds: [],
    specimens: [mockSpecimen],
    selectedSpecimenIds: [mockSpecimen.id],
    activeReferenceBindings: [],
    mediaItems: [],
    linkUrls: [],
    tailorDnaEnabled: true,
    tailorScope: { prose: true, spark: true, plates: true },
    linguisticSignatureEnabled: true,
    tasteGraphEnabled: false,
    aestheticDossierEnabled: false,
    paletteMaterialityEnabled: true,
    visualGrammarEnabled: true,
    activeLenses: [{ id: 'biosemiotic', weight: 0.85, mode: 'morphological' }],
    activeTreatment: null,
    outputType: 'dossier',
    protocolPresetId: null,
    templateId: null,
    tone: 'Cryptic',
    driftLevel: 72,
    privacy: 'private',
    memoryWriteback: 'approval_required',
    rawMode: false,
    publishApprovalRequired: true,
  });

  const zine = buildFallbackZine('Mycelial seam architecture across limestone vaults.', 'Cryptic', 'ava', {
    activeAnchors: [mockAnchor],
    studioConfig: compiled.config,
    sessionProvenance: compiled.provenance,
    outputType: 'dossier',
    useSearch: false,
  });

  assert.equal(zine.studioConfig?.studio.mode, 'deep');
  assert.equal(zine.studioConfig?.studio.grounding.enabled, false);
  assert.equal(zine.sessionProvenance?.outputType, 'dossier');
  assert.equal(zine.biosemioticsPlate?.mode, 'morphological');
  assert.ok(zine.tombstone.source?.includes('DOSSIER'));

  const { stripEditorialContextBundle } = await import('./zineLogic');
  const polluted = `Limestone thresholds #brutalism\n\n[BIOSEMIOTIC LENS // MODE: MORPHOLOGICAL]\nConcept: Foo\n\n[STUDIO SESSION CONFIGURATION]\nEffort Tier: DEEP`;
  assert.equal(stripEditorialContextBundle(polluted), 'Limestone thresholds #brutalism');
});

