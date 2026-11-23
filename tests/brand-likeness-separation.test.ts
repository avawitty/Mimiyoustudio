import test from 'node:test';
import assert from 'node:assert/strict';
import { compileTailorGuidePromptBlocks, compileStyleDna } from '../src/utils/zineLogic';
import { DEFAULT_CALIBRATION } from '../src/utils/tailorDefaults';
import {
  buildBrandLikenessDirective,
  buildRegenerateInvocationRecord,
  createStudioInvocationRecord,
  resolveBrandLikenessOverlay,
} from '../src/utils/brandLikeness';
import { compileStudioSession, createDefaultStudioConfig } from '../src/utils/studioSessionCompiler';
import { TailorCalibrationInput, TailorStudioGuideConfig, ZineMetadata } from '../src/types';

const SAMPLE_CALIBRATION: TailorCalibrationInput = {
  ...DEFAULT_CALIBRATION,
  brandIdentity: {
    brandName: 'STUDIO NOUS',
    brandThesis: 'Architectural quietude and unhurried editorial authority.',
    typographySystem: 'Cormorant Garamond & IBM Plex Mono',
    primarySwatch: '#1C1917',
    accentSwatch: '#109E6C',
    houseRules: 'Never use glossy neon gradients; maintain generous archival margins.',
  },
};

function makeSessionInput(overrides: Record<string, any> = {}) {
  return {
    promptText: 'Architectural memory in raw plaster.',
    effortMode: 'normal' as const,
    groundingEnabled: false,
    groundingSources: ['library' as const],
    researchDepth: 'quick' as const,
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
    brandLikenessEnabled: false,
    brandHouseName: 'STUDIO NOUS',
    linguisticSignatureEnabled: true,
    tasteGraphEnabled: false,
    aestheticDossierEnabled: false,
    paletteMaterialityEnabled: true,
    visualGrammarEnabled: true,
    activeLenses: [{ id: 'editorial' as const, weight: 0.75 }],
    activeTreatment: null,
    outputType: 'zine' as const,
    protocolPresetId: null,
    templateId: null,
    tone: 'Cryptic' as const,
    driftLevel: 72,
    privacy: 'private' as const,
    memoryWriteback: 'approval_required' as const,
    rawMode: false,
    publishApprovalRequired: true,
    ...overrides,
  };
}

test('compileTailorGuidePromptBlocks keeps Brand Likeness OFF by default (pure personal taste)', () => {
  const guide: TailorStudioGuideConfig = {
    enabled: true,
    applyToText: true,
    applyToSuggestions: true,
    applyToImages: true,
    applyBrandLikeness: false,
    calibration: SAMPLE_CALIBRATION,
    styleDna: compileStyleDna(SAMPLE_CALIBRATION),
  };

  const res = compileTailorGuidePromptBlocks(guide);
  assert.equal(res.isActive, true);
  assert.equal(res.brandLikenessDirective, '');
  assert.doesNotMatch(res.combinedBlock, /STUDIO NOUS/);
  assert.doesNotMatch(res.combinedBlock, /BRAND LIKENESS OVERLAY ACTIVE/);
  assert.match(res.combinedBlock, /TAILOR PROFILE GUIDE/);
});

test('compileTailorGuidePromptBlocks injects Brand Likeness overlay only when elected ON in Studio', () => {
  const guide: TailorStudioGuideConfig = {
    enabled: true,
    applyToText: true,
    applyToSuggestions: false,
    applyToImages: true,
    applyBrandLikeness: true,
    calibration: SAMPLE_CALIBRATION,
    styleDna: compileStyleDna(SAMPLE_CALIBRATION),
  };

  const res = compileTailorGuidePromptBlocks(guide);
  assert.equal(res.isActive, true);
  assert.match(res.brandLikenessDirective, /BRAND LIKENESS OVERLAY ACTIVE — STUDIO NOUS/);
  assert.match(res.brandLikenessDirective, /Architectural quietude/);
  assert.match(res.brandLikenessDirective, /Cormorant Garamond/);
  assert.match(res.brandLikenessDirective, /#1C1917, #109E6C/);
  assert.match(res.combinedBlock, /BRAND LIKENESS OVERLAY ACTIVE — STUDIO NOUS/);
});

test('compileTailorGuidePromptBlocks can apply Brand Likeness independently even if personal Tailor DNA is paused', () => {
  const guide: TailorStudioGuideConfig = {
    enabled: false,
    applyToText: false,
    applyToSuggestions: false,
    applyToImages: false,
    applyBrandLikeness: true,
    calibration: SAMPLE_CALIBRATION,
  };

  const res = compileTailorGuidePromptBlocks(guide);
  assert.equal(res.isActive, true);
  assert.equal(res.textDirective, '');
  assert.equal(res.imagesDirective, '');
  assert.match(res.brandLikenessDirective, /STUDIO NOUS/);
  assert.match(res.combinedBlock, /STUDIO NOUS/);
});

test('resolveBrandLikenessOverlay and buildBrandLikenessDirective enforce toggle state and Raw Mode override', () => {
  const offState = resolveBrandLikenessOverlay({
    brandLikeness: false,
    fallbackIdentity: SAMPLE_CALIBRATION.brandIdentity,
  });
  assert.equal(offState.enabled, false);
  assert.equal(offState.overlay, null);
  assert.equal(buildBrandLikenessDirective(offState.overlay), '');

  const onState = resolveBrandLikenessOverlay({
    brandLikeness: true,
    fallbackIdentity: SAMPLE_CALIBRATION.brandIdentity,
  });
  assert.equal(onState.enabled, true);
  assert.equal(onState.overlay?.brandName, 'STUDIO NOUS');
  assert.equal(onState.overlay?.primarySwatch, '#1C1917');
  assert.equal(onState.overlay?.accentSwatch, '#109E6C');

  const directive = buildBrandLikenessDirective(onState.overlay);
  assert.match(directive, /BRAND LIKENESS OVERLAY ACTIVE — STUDIO NOUS/);
  assert.match(directive, /Enforce house style adherence/);
  assert.match(directive, /#1C1917, #109E6C/);

  const rawOverride = resolveBrandLikenessOverlay({
    rawModeActive: true,
    brandLikeness: true,
    fallbackIdentity: SAMPLE_CALIBRATION.brandIdentity,
  });
  assert.equal(rawOverride.enabled, false);
  assert.equal(rawOverride.overlay, null);
});

test('compileStudioSession propagates Brand Likeness into config, provenance, chips, and promptAppendix', () => {
  const defaults = createDefaultStudioConfig();
  assert.equal(defaults.studio.intelligence.brandLikeness, false);

  const offCompiled = compileStudioSession(makeSessionInput({ brandLikenessEnabled: false }));
  assert.equal(offCompiled.config.studio.intelligence.brandLikeness, false);
  assert.equal(offCompiled.provenance.brandLikenessApplied, false);
  assert.equal(offCompiled.provenance.brandHouseName, null);
  assert.ok(!offCompiled.activeChips.some((c) => c.id === 'chip_brand_likeness'));
  assert.match(offCompiled.promptAppendix, /Brand Likeness Overlay: OFF/);

  const onCompiled = compileStudioSession(makeSessionInput({ brandLikenessEnabled: true }));
  assert.equal(onCompiled.config.studio.intelligence.brandLikeness, true);
  assert.equal(onCompiled.config.studio.intelligence.brandHouseName, 'STUDIO NOUS');
  assert.equal(onCompiled.provenance.brandLikenessApplied, true);
  assert.equal(onCompiled.provenance.brandHouseName, 'STUDIO NOUS');
  const brandChip = onCompiled.activeChips.find((c) => c.id === 'chip_brand_likeness');
  assert.ok(brandChip);
  assert.equal(brandChip.valueLabel, 'STUDIO NOUS');
  assert.equal(brandChip.removable, true);
  assert.match(onCompiled.promptAppendix, /Brand Likeness Overlay: ACTIVE \(STUDIO NOUS\)/);

  const rawCompiled = compileStudioSession(
    makeSessionInput({ brandLikenessEnabled: true, rawMode: true })
  );
  assert.equal(rawCompiled.config.studio.intelligence.brandLikeness, false);
  assert.equal(rawCompiled.provenance.brandLikenessApplied, false);
  assert.ok(!rawCompiled.activeChips.some((c) => c.id === 'chip_brand_likeness'));
});

test('createStudioInvocationRecord and buildRegenerateInvocationRecord keep lastStudioInvocation consistent', () => {
  const compiledOn = compileStudioSession(makeSessionInput({ brandLikenessEnabled: true }));
  const brandOverlay = resolveBrandLikenessOverlay({
    brandLikeness: true,
    fallbackIdentity: SAMPLE_CALIBRATION.brandIdentity,
  }).overlay;

  const invocation = createStudioInvocationRecord({
    text: 'Travertine corridors at dusk.',
    mediaFiles: [],
    tone: 'Cryptic',
    options: {
      brandLikeness: true,
      brandLikenessOverlay: brandOverlay,
      tailorGuide: {
        enabled: true,
        applyToText: true,
        applyToSuggestions: true,
        applyToImages: true,
        applyBrandLikeness: false, // Intentionally out-of-sync to verify normalization
        calibration: SAMPLE_CALIBRATION,
      },
      studioConfig: compiledOn.config,
      sessionProvenance: compiledOn.provenance,
    },
    fallbackUseSearch: false,
  });

  assert.equal(invocation.brandLikeness, true);
  assert.equal(invocation.brandLikenessOverlay?.brandName, 'STUDIO NOUS');
  assert.equal(invocation.options.brandLikeness, true);
  assert.equal(invocation.options.tailorGuide.applyBrandLikeness, true);
  assert.equal(invocation.options.studioConfig.studio.intelligence.brandLikeness, true);
  assert.equal(invocation.options.sessionProvenance.brandLikenessApplied, true);

  const mockZine: ZineMetadata = {
    id: 'z_regen',
    userId: 'u1',
    userHandle: 'ava',
    title: 'Travertine Corridors',
    tone: 'Cryptic',
    timestamp: 1000,
    likes: 0,
    content: {
      title: 'Travertine Corridors',
      seedPrompt: 'Travertine corridors at dusk.',
      studioConfig: compiledOn.config,
      sessionProvenance: compiledOn.provenance,
      tombstone: {
        title: 'Travertine Corridors',
        temporal_range: '2026',
        materials: 'Limestone',
        source: 'Studio',
        accession_note: 'Z-02',
      },
      oracular_mirror: 'Quiet geometry.',
      expanded_reflection: 'Reflection.',
      pages: [],
      voiceoverScript: '',
      ambientDirection: '',
    },
  };

  const regen = buildRegenerateInvocationRecord({
    baseInvocation: invocation,
    currentZine: mockZine,
    entropySeed: 99999,
  });

  assert.equal(regen.brandLikeness, true);
  assert.equal(regen.brandLikenessOverlay?.brandName, 'STUDIO NOUS');
  assert.equal(regen.options.brandLikeness, true);
  assert.equal(regen.options.tailorGuide.applyBrandLikeness, true);
  assert.equal(regen.options.entropySeed, 99999);

  // Turning Raw Mode ON forces brandLikeness false across the invocation record
  const rawInvocation = createStudioInvocationRecord({
    text: 'Unconstrained note.',
    mediaFiles: [],
    tone: 'Chic',
    options: {
      rawModeActive: true,
      brandLikeness: true,
      brandLikenessOverlay: brandOverlay,
      studioConfig: compiledOn.config,
    },
  });
  assert.equal(rawInvocation.brandLikeness, false);
  assert.equal(rawInvocation.brandLikenessOverlay, null);
  assert.equal(rawInvocation.options.brandLikeness, false);
  assert.equal(rawInvocation.options.studioConfig.studio.intelligence.brandLikeness, false);
});
