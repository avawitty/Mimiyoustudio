import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  composeLyriaPromptWithNotes,
  resolveEditionSonicColophon,
  resolveStylePromptForZine,
  saveEditionSonicPreference,
} from '../src/services/sonicSignatureService';
import {
  compileStudioSession,
  resolveAestheticCalibrationMode,
} from '../src/utils/studioSessionCompiler';
import {
  classifyAndNormalizeApertureFile,
  STUDIO_APERTURE_ACCEPT_TYPES,
} from '../src/utils/attachmentLogic';
import { buildEditorialCheckpoint } from '../src/utils/editorialCheckpoint';

function installMemoryLocalStorage() {
  const store = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    get length() {
      return store.size;
    },
    key: (index: number) => Array.from(store.keys())[index] ?? null,
  };
  return store;
}

function makeBaseCompileInput(overrides: Partial<Parameters<typeof compileStudioSession>[0]> = {}) {
  return {
    promptText: 'Study of travertine light across velvet drapes',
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
    tailorDnaEnabled: false,
    tailorScope: { prose: true, spark: true, plates: true },
    brandLikenessEnabled: false,
    brandHouseName: 'Atelier Lumière',
    linguisticSignatureEnabled: true,
    tasteGraphEnabled: true,
    aestheticDossierEnabled: true,
    paletteMaterialityEnabled: true,
    visualGrammarEnabled: true,
    activeLenses: [{ id: 'editorial' as const, weight: 0.75 }],
    activeTreatment: null,
    outputType: 'zine' as const,
    protocolPresetId: null,
    protocolPresetName: null,
    templateId: null,
    tone: 'Editorial' as const,
    driftLevel: 72,
    privacy: 'private' as const,
    memoryWriteback: 'approval_required' as const,
    rawMode: false,
    publishApprovalRequired: true,
    explicitTopicTags: [],
    inferredSemanticTags: [],
    explicitAddressTags: [],
    sonicDirectionSummary: 'Unique to Query · notes: muted cello harmonics',
    editorialLayoutSummary: 'Editorial Folio · Spread / Lightbox',
    ...overrides,
  };
}

test('01. Instrument I — Lyria / Sonic Direction defaults to unique-to-query curation and incorporates pre-composition notes', () => {
  installMemoryLocalStorage();

  // Default (no per-zine override) resolves to 'query_curated' — unconstrained by fixed house presets
  const initialSpec = resolveEditionSonicColophon({
    userId: 'u_sonic_01',
    zineId: 'studio_draft_01',
  });
  assert.ok(initialSpec);
  assert.equal(initialSpec!.sourceMode, 'query_curated');
  assert.match(initialSpec!.title, /Unique to Issue/i);
  assert.match(initialSpec!.stylePrompt, /unique-to-issue/i);

  // Persisting pre-composition notes beforehand binds them into the edition preference & prompt
  const saved = saveEditionSonicPreference({
    userId: 'u_sonic_01',
    zineId: 'studio_draft_01',
    mode: 'query_curated',
    preCompositionNotes: 'Slow analog tape hiss, solo muted cello, avoid heavy percussion',
  });
  assert.ok(saved);
  assert.equal(saved!.sourceMode, 'query_curated');
  assert.equal(
    saved!.preCompositionNotes,
    'Slow analog tape hiss, solo muted cello, avoid heavy percussion'
  );
  assert.match(saved!.stylePrompt, /solo muted cello/i);

  // Re-reading persisted config preserves both query_curated mode and pre-composition notes
  const reloaded = resolveEditionSonicColophon({
    userId: 'u_sonic_01',
    zineId: 'studio_draft_01',
  });
  assert.ok(reloaded);
  assert.equal(reloaded!.sourceMode, 'query_curated');
  assert.equal(
    reloaded!.preCompositionNotes,
    'Slow analog tape hiss, solo muted cello, avoid heavy percussion'
  );

  const resolvedPrompt = resolveStylePromptForZine('u_sonic_01', 'studio_draft_01');
  assert.match(resolvedPrompt, /unique-to-issue/i);
  assert.match(resolvedPrompt, /avoid heavy percussion/i);

  // Query premise + pre-composition notes compose cleanly together
  const composed = composeLyriaPromptWithNotes({
    mode: 'query_curated',
    queryPremise: 'Rain over Kyoto cedar eaves at twilight',
    preCompositionNotes: 'Sparse shakuhachi breaths and warm tape flutter',
  });
  assert.match(composed, /Kyoto cedar eaves/);
  assert.match(composed, /shakuhachi breaths/);

  // Explicit omit still returns null
  const omitted = saveEditionSonicPreference({
    userId: 'u_sonic_01',
    zineId: 'studio_draft_02',
    mode: 'omitted',
  });
  assert.equal(omitted, null);
});

test('02. Instrument III — Aesthetic Calibration supports all 4 independent states and strictly isolates Personal Tailor sub-layers', () => {
  // State A: Neither active (Neutral)
  const neitherMode = resolveAestheticCalibrationMode({
    personalTailorEnabled: false,
    brandLikenessEnabled: false,
    brandHouseName: 'Atelier Lumière',
  });
  assert.equal(neitherMode.mode, 'neither');
  const compiledNeither = compileStudioSession(
    makeBaseCompileInput({
      tailorDnaEnabled: false,
      brandLikenessEnabled: false,
      linguisticSignatureEnabled: true,
      tasteGraphEnabled: true,
      aestheticDossierEnabled: true,
      paletteMaterialityEnabled: true,
      visualGrammarEnabled: true,
    })
  );
  assert.equal(compiledNeither.provenance.calibrationMode, 'neither');
  assert.equal(compiledNeither.config.studio.intelligence.tailorDna, false);
  assert.equal(compiledNeither.config.studio.intelligence.brandLikeness, false);
  // Critical isolation check: sub-layers MUST be false when Personal Tailor is OFF
  assert.equal(compiledNeither.config.studio.intelligence.linguisticSignature, false);
  assert.equal(compiledNeither.config.studio.intelligence.tasteGraph, false);
  assert.equal(compiledNeither.config.studio.intelligence.aestheticDossier, false);
  assert.equal(compiledNeither.config.studio.intelligence.paletteMateriality, false);
  assert.equal(compiledNeither.config.studio.intelligence.visualGrammar, false);
  assert.match(compiledNeither.promptAppendix, /NEITHER ACTIVE/i);

  // State B: Personal Tailor only
  const compiledPersonal = compileStudioSession(
    makeBaseCompileInput({
      tailorDnaEnabled: true,
      brandLikenessEnabled: false,
    })
  );
  assert.equal(compiledPersonal.provenance.calibrationMode, 'personal_only');
  assert.equal(compiledPersonal.config.studio.intelligence.tailorDna, true);
  assert.equal(compiledPersonal.config.studio.intelligence.brandLikeness, false);
  assert.equal(compiledPersonal.config.studio.intelligence.linguisticSignature, true);
  assert.match(compiledPersonal.promptAppendix, /PERSONAL TAILOR ONLY/i);

  // State C: Brand Likeness only (Personal Tailor strictly excluded)
  const compiledBrand = compileStudioSession(
    makeBaseCompileInput({
      tailorDnaEnabled: false,
      brandLikenessEnabled: true,
      brandHouseName: 'Maison Verre',
    })
  );
  assert.equal(compiledBrand.provenance.calibrationMode, 'brand_only');
  assert.equal(compiledBrand.config.studio.intelligence.tailorDna, false);
  assert.equal(compiledBrand.config.studio.intelligence.brandLikeness, true);
  assert.equal(compiledBrand.config.studio.intelligence.linguisticSignature, false);
  assert.equal(compiledBrand.config.studio.intelligence.visualGrammar, false);
  assert.match(compiledBrand.promptAppendix, /BRAND LIKENESS ONLY \(Maison Verre\)/i);

  // State D: Dual (Personal Tailor + Brand Likeness with explicit precedence)
  const compiledDual = compileStudioSession(
    makeBaseCompileInput({
      tailorDnaEnabled: true,
      brandLikenessEnabled: true,
      brandHouseName: 'Maison Verre',
    })
  );
  assert.equal(compiledDual.provenance.calibrationMode, 'dual');
  assert.equal(compiledDual.config.studio.intelligence.tailorDna, true);
  assert.equal(compiledDual.config.studio.intelligence.brandLikeness, true);
  assert.match(
    compiledDual.promptAppendix,
    /DUAL \(Personal Tailor \+ Brand Likeness: Maison Verre\)/i
  );
  assert.match(
    compiledDual.promptAppendix,
    /honoring mandatory brand constraints/i
  );

  // Raw Mode bypasses both
  const compiledRaw = compileStudioSession(
    makeBaseCompileInput({
      tailorDnaEnabled: true,
      brandLikenessEnabled: true,
      rawMode: true,
    })
  );
  assert.equal(compiledRaw.provenance.calibrationMode, 'raw');
  assert.equal(compiledRaw.config.studio.intelligence.tailorDna, false);
  assert.equal(compiledRaw.config.studio.intelligence.brandLikeness, false);
});

test('03. Composition Context Assembly keeps explicit # user tags distinct from machine-inferred associations and preserves sonic/layout metadata', () => {
  const compiled = compileStudioSession(
    makeBaseCompileInput({
      promptText: 'Architectural calm #travertine #quiet-luxury in winter light',
      explicitTopicTags: ['#editorial-study', 'travertine'],
      inferredSemanticTags: ['#travertine', '#brutalism', 'minimalist-grid'],
      sonicDirectionSummary: 'Unique to Query · notes: solo felt piano',
      editorialLayoutSummary: 'Editorial Folio · Spread / Lightbox',
    })
  );

  // User tags are normalized and deduplicated
  assert.deepEqual(compiled.provenance.explicitUserTags, [
    '#travertine',
    '#quiet-luxury',
    '#editorial-study',
  ]);
  // Inferred tags exclude anything already explicitly owned by the user
  assert.deepEqual(compiled.provenance.inferredSemanticTags, [
    '#brutalism',
    '#minimalist-grid',
  ]);

  assert.equal(
    compiled.provenance.sonicDirectionSummary,
    'Unique to Query · notes: solo felt piano'
  );
  assert.equal(
    compiled.provenance.editorialLayoutSummary,
    'Editorial Folio · Spread / Lightbox'
  );
  assert.match(compiled.promptAppendix, /Explicit User Semantic Tags \(#\): #travertine/);
  assert.match(
    compiled.promptAppendix,
    /Inferred Semantic Associations \(Secondary Context\): #brutalism #minimalist-grid/
  );
  assert.match(compiled.promptAppendix, /Lyria \/ Sonic Direction: Unique to Query/);
  assert.match(compiled.promptAppendix, /Editorial Layout: Editorial Folio/);
});

test('04. Common Aperture unified normalization classifies images, SVGs, PDFs, documents, audio, video and enforces size limit', () => {
  assert.match(STUDIO_APERTURE_ACCEPT_TYPES, /\.svg/);
  assert.match(STUDIO_APERTURE_ACCEPT_TYPES, /\.pdf/);
  assert.match(STUDIO_APERTURE_ACCEPT_TYPES, /audio\/\*/);
  assert.match(STUDIO_APERTURE_ACCEPT_TYPES, /video\/\*/);

  const img = classifyAndNormalizeApertureFile({ name: 'plate.webp', type: 'image/webp', size: 120_000 });
  assert.equal(img.isValid, true);
  assert.equal(img.apertureCategory, 'image');
  assert.equal(img.mediaType, 'image');

  const svg = classifyAndNormalizeApertureFile({ name: 'monogram.svg', type: '', size: 4_096 });
  assert.equal(svg.isValid, true);
  assert.equal(svg.apertureCategory, 'svg');
  assert.equal(svg.resolvedMimeType, 'image/svg+xml');

  const pdf = classifyAndNormalizeApertureFile({ name: 'lookbook.pdf', type: 'application/pdf', size: 2_000_000 });
  assert.equal(pdf.isValid, true);
  assert.equal(pdf.apertureCategory, 'pdf');
  assert.equal(pdf.resolvedMimeType, 'application/pdf');

  const doc = classifyAndNormalizeApertureFile({ name: 'manifesto.md', type: '', size: 8_192 });
  assert.equal(doc.isValid, true);
  assert.equal(doc.apertureCategory, 'document');
  assert.equal(doc.resolvedMimeType, 'text/markdown');

  const audio = classifyAndNormalizeApertureFile({ name: 'field-recording.wav', type: 'audio/wav', size: 500_000 });
  assert.equal(audio.isValid, true);
  assert.equal(audio.apertureCategory, 'audio');
  assert.equal(audio.mediaType, 'audio');

  const video = classifyAndNormalizeApertureFile({ name: 'motion-plate.mp4', type: 'video/mp4', size: 5_000_000 });
  assert.equal(video.isValid, true);
  assert.equal(video.apertureCategory, 'video');
  assert.equal(video.mediaType, 'video');

  const oversized = classifyAndNormalizeApertureFile({
    name: 'huge.mov',
    type: 'video/quicktime',
    size: 40 * 1024 * 1024,
  });
  assert.equal(oversized.isValid, false);
  assert.match(oversized.validationError || '', /35 MB/);
});

test('05. Compose — Editorial Review Checkpoint exposes all 9 context dimensions cleanly and enforces non-publication boundary', () => {
  const checkpoint = buildEditorialCheckpoint({
    actionType: 'generate',
    premise: 'Solstice architectural textile study',
    effortMode: 'NORMAL',
    outputType: 'Zine',
    activeProofCode: 'P/02',
    activeProofLabel: 'P/02 · PL-01 Visual Vocabulary',
    aestheticCalibrationSummary: 'Dual · Personal Tailor + Maison Verre',
    sonicDirectionSummary: 'Unique to Query · notes: solo cello & room tone',
    editorialLayoutSummary: 'Editorial Folio · Spread / Lightbox',
    attachedAssetsSummary: '2 attached (1 image, 1 pdf)',
    canonicalReferencesSummary: '3 canonical links (1 Pocket, 2 Ascension)',
    userTagsSummary: '#travertine, #linen',
    inferredAssociationsSummary: '#monolith',
    useSearchGrounding: false,
    boundReferencesCount: 3,
    fundingModeLabel: 'Account Managed Allowance',
    estimatedAllowanceLabel: 'Standard tier ($0.05 est.)',
  });

  assert.equal(checkpoint.title, 'Compose — Editorial Review Checkpoint');
  assert.equal(checkpoint.kicker, 'Stage 02 · Editorial Checkpoint · Compose');
  assert.equal(checkpoint.confirmLabel, 'Compose Edition');
  assert.match(checkpoint.consequenceNotice, /does not publish or circulate externally/i);

  const factLabels = checkpoint.facts.map((f) => f.label);
  assert.ok(factLabels.includes('Prompt & Premise'));
  assert.ok(factLabels.includes('Aesthetic Calibration'));
  assert.ok(factLabels.includes('Lyria / Sonic Direction'));
  assert.ok(factLabels.includes('Editorial Layout'));
  assert.ok(factLabels.includes('Attached Material Assets'));
  assert.ok(factLabels.includes('Bound References & Permissions'));
  assert.ok(factLabels.includes('User Semantic Tags (#)'));
  assert.ok(factLabels.includes('Inferred Associations'));
  assert.ok(factLabels.includes('Allowance & Funding'));
});

test('06. Studio Composer UI, Scribe Drafts Panel, Colophon Lexicon & Server Contracts', () => {
  const read = (relPath: string) =>
    fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');

  const inputStudio = read('src/components/InputStudio.tsx');
  const contextPanel = read('src/components/StudioContextPanel.tsx');
  const sonicControl = read('src/components/SonicSignatureTailorControl.tsx');
  const layoutControl = read('src/components/EditorialPresentationControl.tsx');
  const voiceModal = read('src/components/VoiceRecorderModal.tsx');
  const colophonChamber = read('src/components/ColophonChamber.tsx');
  const colophonData = read('src/data/colophonData.ts');
  const serverTs = read('server.ts');

  // Instrument I: Unique-to-query + pre-composition notes
  assert.match(sonicControl, /query_curated/);
  assert.match(sonicControl, /data-testid="sonic-precomposition-notes"/);

  // Instrument II: Spread / Lightbox clarity
  assert.match(layoutControl, /Spread \/ Lightbox/);

  // Instrument III + Tailor rename
  assert.match(inputStudio, /data-testid="studio-calibration-mode-readout"/);
  assert.match(contextPanel, /Tailor · Aesthetic Calibration/);
  assert.match(contextPanel, /data-testid="studio-panel-personal-tailor-toggle"/);
  assert.match(contextPanel, /data-testid="studio-panel-brand-likeness-toggle"/);
  assert.match(contextPanel, /Inspect Personal Tailor Profile Dimensions \(Advanced\)/);

  // 5-action toolbar: +, Camera, Mic, @, #
  assert.match(inputStudio, /data-testid="studio-attachment-popover"/);
  assert.match(inputStudio, /Advanced Aperture Intake/);
  assert.match(inputStudio, /data-testid="studio-toolbar-mic-btn"/);
  assert.match(inputStudio, /data-testid="studio-at-open-ascension-btn"/);
  assert.match(inputStudio, /data-testid="studio-inferred-semantic-tags"/);
  assert.doesNotMatch(inputStudio, /handleMicMouseDown|handleMicMouseUp/);

  // Scribe save-to-drafts action + Compose CTA + upgraded multimedia Scribe drafts panel
  assert.match(inputStudio, /data-testid="studio-scribe-btn"/);
  assert.match(inputStudio, /data-testid="studio-scribe-drawer-btn"/);
  assert.match(inputStudio, /data-testid="studio-scribe-panel"/);
  assert.match(inputStudio, /data-testid="scribed-draft-card"/);
  assert.match(inputStudio, /data-testid="studio-generate-submit-btn"[\s\S]{0,800}>[\s\S]{0,200}Compose/);
  assert.doesNotMatch(inputStudio, /Review checkpoint/);

  // Colophon Grammar & Vocabulary house lexicon
  assert.match(colophonChamber, /data-testid="colophon-vocabulary-section"/);
  assert.match(colophonData, /COLOPHON_GRAMMAR_AND_VOCABULARY/);
  assert.match(colophonData, /term: 'Scribe'/);
  assert.match(colophonData, /term: 'Compose'/);

  // Voice transcription optional translation support with server allowlist
  assert.match(voiceModal, /data-testid="voice-recorder-translate-select"/);
  assert.match(serverTs, /ALLOWED_TRANSLATION_LANGUAGES/);
  assert.match(serverTs, /translateTo/);
});
