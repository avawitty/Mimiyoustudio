import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractPureBase64AndMime,
  formatActiveLensesSummary,
  mergeStudioAccessions,
  resolveStudioAnchorsAndTopicTags,
  resolveStudioSpecimensAndTokens,
  resolveVisualTreatmentPresentation,
  sanitizeMultimodalInlineMedia,
  stripHeavyMediaFromRequestOptions,
} from '../src/utils/studioSubmissionCompiler';
import { compileStudioSession } from '../src/utils/studioSessionCompiler';
import {
  CANONICAL_TREATMENT_SETS,
  compileEditorialContextBundle,
  enforceAccessionAndFacadeIntegrity,
} from '../src/utils/editorialIntelligence';
import {
  buildStarTagCatalog,
  computeCryptographicLedger,
} from '../src/utils/starTagLedger';
import {
  enforceReferenceAuthorizationInvariant,
  validateBlankAccountIssueInitiation,
} from '../src/utils/livingConstitutionAndPalimpsest';
import {
  deriveInquiryResearchAgenda,
  synthesizeDeterministicResearchIntelligence,
} from '../src/utils/zineResearchIntelligence';
import { createEditorialSvgDataUri } from '../src/utils/zineLogic';
import {
  Anchor,
  SpecimenRecord,
  StudioLensSelection,
  StudioMediaItem,
  TreatmentRecipe,
  ZineContent,
} from '../src/types';

// Valid 1x1 PNG base64 fixture
const SAMPLE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const SAMPLE_AUDIO_BASE64 = 'GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQRChYECGFOAZwH/////////';

test('1. Multimodal inlineData sanitization strips data: prefixes, normalizes audio codecs, and converts SVGs/URLs into text descriptors', () => {
  const svgUri = createEditorialSvgDataUri(
    'Basalt Acoustic Core',
    'SPECIMEN // 04',
    '#FAF8F5',
    '#141413',
    '#0D7A53'
  );

  const sanitized = sanitizeMultimodalInlineMedia([
    {
      type: 'image',
      name: 'universal_upload.png',
      data: `data:image/png;base64,${SAMPLE_PNG_BASE64}`,
      mimeType: 'application/octet-stream',
      url: `data:image/png;base64,${SAMPLE_PNG_BASE64}`,
    },
    {
      type: 'audio',
      name: 'field_hydrophone_memo.webm',
      data: SAMPLE_AUDIO_BASE64,
      mimeType: 'audio/webm;codecs=opus',
    },
    {
      type: 'image',
      name: 'basalt_specimen_card.svg',
      data: svgUri,
      mimeType: 'image/svg+xml',
      url: svgUri,
      analysis: 'Cabinet Specimen: Basalt Acoustic Core',
    },
    {
      type: 'image',
      name: 'Archival Reference Essay',
      data: 'https://example.org/acoustics/harbor-study',
      mimeType: 'text/html',
      url: 'https://example.org/acoustics/harbor-study',
    },
  ]);

  // Only valid Gemini binary media (PNG + WebM audio) enter inlineParts
  assert.equal(sanitized.inlineParts.length, 2);
  assert.equal(sanitized.inlineParts[0].inlineData.mimeType, 'image/png');
  assert.equal(sanitized.inlineParts[0].inlineData.data, SAMPLE_PNG_BASE64);
  assert.ok(!sanitized.inlineParts[0].inlineData.data.startsWith('data:'));

  assert.equal(sanitized.inlineParts[1].inlineData.mimeType, 'audio/webm');
  assert.equal(sanitized.inlineParts[1].inlineData.data, SAMPLE_AUDIO_BASE64);

  // SVG and external link never enter inlineParts (would trigger Gemini 400 INVALID_ARGUMENT),
  // and instead become rich textual descriptors
  assert.equal(
    sanitized.inlineParts.some((p) => p.inlineData.mimeType === 'image/svg+xml'),
    false
  );
  assert.equal(sanitized.textualDescriptors.length, 2);
  assert.ok(
    sanitized.textualDescriptors.some(
      (d) => d.includes('Basalt Acoustic Core') && d.includes('image/svg+xml')
    )
  );
  assert.ok(
    sanitized.textualDescriptors.some((d) =>
      d.includes('https://example.org/acoustics/harbor-study')
    )
  );
  assert.equal(sanitized.mediaSummaries.length, 4);
});

test('2. @ Specimen Cabinet references + *star-tags + uploaded media merge non-destructively without dropping specimens', () => {
  const specimenSvg = createEditorialSvgDataUri(
    'Oyster Reef Matrix',
    'BIO-MINERAL SPECIMEN',
    '#F6F2EA',
    '#1C1A17',
    '#109E6C'
  );

  const cabinetSpecimen: SpecimenRecord = {
    id: 'spec_oyster_01',
    ownerId: 'ghost_user',
    title: 'Oyster Reef Matrix',
    category: 'Material Ecology',
    starTag: '*oyster-reef-matrix',
    description: 'Calcified intertidal reef sample documenting acoustic attenuation along seawalls.',
    previewSvgUrl: specimenSvg,
    imageUrl: specimenSvg,
    approvalState: 'approved',
    visibility: 'private',
    createdAt: 1740000000000,
    updatedAt: 1740000000000,
    schemaVersion: 1,
    source: 'user_created',
    structuredSpec: {},
    ledger: computeCryptographicLedger({
      id: 'spec_oyster_01',
      starTag: '*oyster-reef-matrix',
      title: 'Oyster Reef Matrix',
      category: 'Material Ecology',
      description: 'Calcified intertidal reef sample.',
      assetPayload: specimenSvg,
    }),
  };

  const wardrobeSpecimen: SpecimenRecord = {
    id: 'spec_sonar_02',
    ownerId: 'ghost_user',
    title: 'Hydrophone Trace',
    category: 'Acoustic Telemetry',
    starTag: '*hydrophone-trace',
    description: 'Subsurface harbor frequency spectrogram.',
    assetDataUrl: `data:image/png;base64,${SAMPLE_PNG_BASE64}`,
    mimeType: 'image/png',
    approvalState: 'approved',
    visibility: 'private',
    createdAt: 1740000000000,
    updatedAt: 1740000000000,
    schemaVersion: 1,
    source: 'user_created',
    structuredSpec: {},
  };

  const catalog = buildStarTagCatalog({
    specimens: [cabinetSpecimen, wardrobeSpecimen],
    anchors: [],
    recipes: [],
    dolls: [],
    wardrobeItems: [],
  });

  // User types @oyster-reef-matrix AND *hydrophone-trace while also uploading a raster image
  const promptText =
    'Examine wave attenuation and harbor ecology referencing @oyster-reef-matrix and *hydrophone-trace #intertidal-acoustics';

  const resolvedRefs = resolveStudioSpecimensAndTokens({
    promptText,
    selectedSpecimenIds: ['spec_oyster_01'],
    allSpecimens: [cabinetSpecimen, wardrobeSpecimen],
    starTagCatalog: catalog,
    explicitBindings: [],
  });

  assert.equal(resolvedRefs.matchedSpecimens.length, 2);
  assert.equal(resolvedRefs.specimenAccessions.length, 2);
  assert.equal(resolvedRefs.resolvedReferenceBindings.length, 2);

  // Reference authorization invariant authorizes both bound specimens
  const authResult = enforceReferenceAuthorizationInvariant({
    availableLibraryItems: catalog.map((item) => ({
      id: item.id,
      title: item.title,
      type: item.kind,
    })),
    explicitlyBoundReferences: resolvedRefs.resolvedReferenceBindings,
    rawModeActive: false,
  });
  assert.equal(authResult.authorizedCount, 2);

  // Merge uploaded raster image + specimen accessions — neither is dropped!
  const uploadedItems: StudioMediaItem[] = [
    {
      id: 'upload_harbor_photo',
      name: 'breakwater_scan.png',
      type: 'image',
      role: 'plate',
      data: `data:image/png;base64,${SAMPLE_PNG_BASE64}`,
      mimeType: 'image/png',
      url: `data:image/png;base64,${SAMPLE_PNG_BASE64}`,
      timestamp: 1740000005000,
    },
  ];

  const mergedAccessions = mergeStudioAccessions(
    uploadedItems,
    resolvedRefs.specimenAccessions
  );

  assert.equal(mergedAccessions.length, 3);
  assert.deepEqual(
    mergedAccessions.map((a) => a.accessionCode),
    ['ACC.001', 'ACC.002', 'ACC.003']
  );
  // Uploaded image data had its data:image/png;base64, prefix cleanly stripped in mediaData
  assert.equal(mergedAccessions[0].mediaData, SAMPLE_PNG_BASE64);
  assert.equal(mergedAccessions[1].title, 'Oyster Reef Matrix');
  assert.equal(mergedAccessions[2].title, 'Hydrophone Trace');
});

test('3. # Anchors and custom #hashtags resolve into activeAnchors and pass blank-account initiation', () => {
  const approvedAnchors: Anchor[] = [
    {
      id: 'anc_chiaroscuro',
      anchorType: 'mood',
      label: 'Chiaroscuro',
      approvalState: 'approved',
    },
    {
      id: 'anc_archival',
      anchorType: 'theme',
      label: 'Archival',
      approvalState: 'approved',
    },
  ];

  const resolvedAnchors = resolveStudioAnchorsAndTopicTags({
    promptText: 'Acoustic ecology of concrete seawalls #chiaroscuro #salt-crystallization',
    activeAnchorIds: ['anc_archival'],
    approvedAnchors,
    customTopicTags: ['#intertidal-memory'],
    uid: 'ghost_user',
  });

  // Includes drawer-selected 'Archival', matched approved '#chiaroscuro', inline '#salt-crystallization', and menu '#intertidal-memory'
  assert.equal(resolvedAnchors.length, 4);
  const labels = resolvedAnchors.map((a) => a.label);
  assert.ok(labels.includes('Archival'));
  assert.ok(labels.includes('Chiaroscuro'));
  assert.ok(labels.includes('Salt Crystallization'));
  assert.ok(labels.includes('Intertidal Memory'));

  // Blank prompt + #anchor passes initiation check
  const initCheck = validateBlankAccountIssueInitiation({
    promptText: '',
    userProfile: null,
    attachedSpecimensCount: 0,
    activeAnchorsCount: resolvedAnchors.length,
    rawModeActive: false,
  });
  assert.equal(initCheck.canInitiate, true);
});

test('4. Full combined Studio -> Stage 1 -> Accession & Visual Treatment pipeline compiles and preserves all 5 input families', () => {
  const treatment = CANONICAL_TREATMENT_SETS[1]; // 02 / Obscura
  const customRecipe: TreatmentRecipe = {
    id: 'recipe_custom_cobalt',
    ownerId: 'ghost_user',
    name: 'Cyanotype Blueprint Bath',
    description: 'Prussian blue iron-salt tonal bath with crisp white fiber highlights.',
    parameters: {
      grain: 32,
      halftone: 16,
      contrast: 118,
      saturation: 40,
      duotoneTint: '#1B3B6F',
      blendMode: 'multiply',
    },
    createdAt: 1740000000000,
    updatedAt: 1740000000000,
    schemaVersion: 1,
    source: 'user_created',
    approvalState: 'approved',
    visibility: 'private',
  };

  const canonicalPres = resolveVisualTreatmentPresentation(treatment, 88);
  assert.ok(canonicalPres);
  assert.equal(canonicalPres.badgeLabel, '02 / Obscura · 88%');
  assert.ok(canonicalPres.imageFilterClass.includes('grayscale'));

  const customPres = resolveVisualTreatmentPresentation('recipe_custom_cobalt', 70, [customRecipe]);
  assert.ok(customPres);
  assert.equal(customPres.fullName, 'Cyanotype Blueprint Bath');
  assert.equal(customPres.intensity, 70);

  const activeLenses: StudioLensSelection[] = [
    { id: 'editorial', weight: 0.75 },
    { id: 'semiotic', weight: 0.85 },
    { id: 'aesthetic', weight: 0.65 },
    { id: 'biosemiotic', weight: 0.8, mode: 'morphological' },
  ];

  const lensBadges = formatActiveLensesSummary(activeLenses);
  assert.equal(lensBadges.length, 4);
  assert.ok(lensBadges.some((b) => b.includes('Biosemiotic (morphological, 80%)')));

  const specimenSvg = createEditorialSvgDataUri('Tidal Lichen Slab', 'CABINET', '#FAF8F5', '#141413', '#109E6C');
  const specimen: SpecimenRecord = {
    id: 'sp_lichen',
    ownerId: 'ghost_user',
    title: 'Tidal Lichen Slab',
    category: 'Bio-Material',
    starTag: '*tidal-lichen-slab',
    description: 'Crustose marine lichen colonizing weathered granite seawalls.',
    imageUrl: specimenSvg,
    previewSvgUrl: specimenSvg,
    approvalState: 'approved',
    visibility: 'private',
    createdAt: 1740000000000,
    updatedAt: 1740000000000,
    schemaVersion: 1,
    source: 'user_created',
    structuredSpec: {},
  };

  const catalog = buildStarTagCatalog({
    specimens: [specimen],
    anchors: [],
    recipes: [treatment],
    dolls: [],
    wardrobeItems: [],
  });

  const userInquiry =
    'Investigate marine bio-colonization of coastal granite breakwaters with @tidal-lichen-slab and *tidal-lichen-slab #coastal-ecology #mineral-weathering';

  const refs = resolveStudioSpecimensAndTokens({
    promptText: userInquiry,
    selectedSpecimenIds: ['sp_lichen'],
    allSpecimens: [specimen],
    starTagCatalog: catalog,
  });

  const anchors = resolveStudioAnchorsAndTopicTags({
    promptText: userInquiry,
    activeAnchorIds: [],
    approvedAnchors: [],
    customTopicTags: ['#coastal-ecology', '#mineral-weathering'],
  });

  const mediaItems: StudioMediaItem[] = [
    {
      id: 'media_cover_01',
      name: 'granite_facade.png',
      type: 'image',
      role: 'facade',
      data: SAMPLE_PNG_BASE64,
      mimeType: 'image/png',
      url: `data:image/png;base64,${SAMPLE_PNG_BASE64}`,
      timestamp: 1740000001000,
    },
    {
      id: 'media_plate_02',
      name: 'seawall_macro.png',
      type: 'image',
      role: 'plate',
      data: SAMPLE_PNG_BASE64,
      mimeType: 'image/png',
      url: `data:image/png;base64,${SAMPLE_PNG_BASE64}`,
      permissions: { analyze: true, publish: true, transform: true },
      timestamp: 1740000002000,
    },
  ];

  const session = compileStudioSession({
    promptText: userInquiry,
    effortMode: 'normal',
    groundingEnabled: false,
    groundingSources: ['library'],
    researchDepth: 'focused',
    requireCitations: true,
    useMaps: false,
    anchors,
    activeAnchorIds: anchors.map((a) => a.id),
    continuumZines: [],
    selectedContinuumIds: [],
    specimens: [specimen],
    selectedSpecimenIds: refs.matchedSpecimens.map((s) => s.id),
    activeReferenceBindings: refs.resolvedReferenceBindings,
    mediaItems,
    linkUrls: [],
    tailorDnaEnabled: true,
    tailorScope: { prose: true, spark: true, plates: true },
    linguisticSignatureEnabled: true,
    tasteGraphEnabled: false,
    aestheticDossierEnabled: false,
    paletteMaterialityEnabled: true,
    visualGrammarEnabled: true,
    activeLenses,
    activeTreatment: treatment,
    outputType: 'zine',
    protocolPresetId: null,
    templateId: null,
    tone: 'Essayistic' as any,
    driftLevel: 65,
    privacy: 'private',
    memoryWriteback: 'approval_required',
    rawMode: false,
    publishApprovalRequired: true,
    explicitTopicTags: ['#coastal-ecology', '#mineral-weathering'],
  });

  assert.equal(session.preflight.ready, true);
  assert.ok(session.activeChips.some((c) => c.id === 'chip_specimens'));
  assert.ok(session.activeChips.some((c) => c.id === 'chip_anchors'));
  assert.ok(session.activeChips.some((c) => c.id === 'chip_treatment'));
  assert.ok(session.activeChips.some((c) => c.id === 'chip_lens_biosemiotic'));

  const accessions = mergeStudioAccessions(mediaItems, refs.specimenAccessions);
  assert.equal(accessions.length, 3); // facade + plate + @specimen

  const fullPrompt = `${compileEditorialContextBundle({
    rawPrompt: refs.starResolved.enrichedPrompt,
    worktableTitle: '',
    worktableSubtitle: '',
    position: {
      subject: 'Coastal Granite Breakwaters',
      thesis: userInquiry,
      perspective: 'critical',
      intent: 'critique',
      editorialDepth: 'commentary',
    },
    accessions,
    touchpoints: [],
    commentary: [],
    activeTreatment: treatment,
    treatmentIntensity: 88,
  })}\n\n${session.promptAppendix}`;

  // Stage 1 strips internal *TAG ledger & context bundles cleanly!
  const agenda = deriveInquiryResearchAgenda({
    rawText: fullPrompt,
    tone: 'Essayistic',
    outputType: 'zine',
    compositionMode: 'standard',
    activeAnchors: anchors,
    activeReferenceBindings: refs.resolvedReferenceBindings,
    activeLenses,
    mediaSummaries: ['image (image/png: seawall_macro.png)', 'image (image/svg+xml: Tidal Lichen Slab)'],
    entropySeed: 1740000123456,
  });

  assert.ok(!agenda.cleanInquiry.includes('CRYPTOGRAPHIC LEDGER VERIFIED'));
  assert.ok(!agenda.cleanInquiry.includes('MIMI EDITORIAL INTELLIGENCE'));
  assert.ok(agenda.sources.some((s) => s.title === 'Tidal Lichen Slab' && s.verificationStatus === 'user_supplied'));
  assert.ok(agenda.sources.some((s) => s.title.includes('Coastal Ecology')));

  const intelligence = synthesizeDeterministicResearchIntelligence({
    rawText: fullPrompt,
    tone: 'Essayistic',
    outputType: 'zine',
    compositionMode: 'standard',
    activeAnchors: anchors,
    activeReferenceBindings: refs.resolvedReferenceBindings,
    activeLenses,
    entropySeed: 1740000123456,
  });

  // Enforce accession + facade + treatment integrity on resulting ZineContent
  const baseZine: ZineContent = {
    title: 'Lithic Colonization of Breakwaters',
    tombstone: {
      title: 'Lithic Colonization of Breakwaters',
      materials: 'Granite, marine crustose lichen, salt spray',
      temporal_range: 'Contemporary Marine Ecology',
      source: 'Mimi Editorial Atelier',
      accession_note: 'ISSUE_ID // 00123456',
    },
    oracular_mirror: 'Where wave impact fractures quarried stone, biological crusts author a slower architecture.',
    expanded_reflection:
      'Coastal breakwaters engineered as inert barriers rapidly become porous substrates for crustose lichens and calcifying organisms.',
    pages: Array.from({ length: intelligence.blueprint.actCount }, (_, idx) => ({
      pageNumber: idx + 1,
      layoutType: 'editorial-spread',
      headline: `Act ${idx + 1}: Intertidal Substrate`,
      subhead: 'Granite & Bio-Mineral Accretion',
      bodyCopy: 'Detailed ecological and structural observation of marine lichen attachment along breakwater joints.',
      imagePrompt: 'Close-up macro photograph of crustose marine lichen on wet coastal granite',
    })),
    voiceoverScript: 'Along the breakwater, quarried stone yields to biological time.',
    ambientDirection: 'Low harbor swell and wind across wet granite.',
    structuralConclusion: 'Engineered coastal stone endures longest where living crusts stabilize its surface.',
    researchIntelligence: intelligence,
    editorialBlueprint: intelligence.blueprint,
    studioConfig: session.config,
    sessionProvenance: session.provenance,
  };

  const enforced = enforceAccessionAndFacadeIntegrity({
    zine: baseZine,
    facadeUrl: mediaItems[0].url,
    accessions,
    touchpoints: [],
    commentary: [],
    position: {
      subject: 'Coastal Granite Breakwaters',
      thesis: userInquiry,
      perspective: 'critical',
      intent: 'critique',
      editorialDepth: 'commentary',
    },
    activeTreatmentId: treatment.id,
    treatmentIntensity: 88,
    worktableTitle: baseZine.title,
    worktableSubtitle: baseZine.oracular_mirror,
    authorId: 'subject_01',
  });

  assert.equal(enforced.coverMediaUrl, mediaItems[0].url);
  assert.equal(enforced.editorialDocument?.treatmentSetId, 'treatment_02_obscura');
  assert.equal(enforced.editorialDocument?.treatmentIntensity, 88);
  assert.equal(enforced.editorialDocument?.accessions.length, 3);
  assert.ok(
    enforced.editorialDocument?.accessionUsage.some(
      (u) => u.derivativeAssetIds && u.derivativeAssetIds.length > 0
    )
  );

  // Strip heavy media from options for wire payload while keeping accession metadata intact
  const wireOptions = stripHeavyMediaFromRequestOptions({
    accessions,
    facadeUrl: mediaItems[0].url,
  });
  assert.equal(wireOptions.accessions[0].mediaData, undefined);
  assert.equal(wireOptions.accessions[0].accessionCode, 'ACC.001');
  assert.equal(extractPureBase64AndMime(`data:image/png;base64,${SAMPLE_PNG_BASE64}`).pureBase64, SAMPLE_PNG_BASE64);
});

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createMimiServer } from '../server';
import type { TokenVerificationResult } from '../src/services/firestoreV2AuthPoC';

test('5. End-to-End HTTP POST /api/gemini/zine, /api/gemini/analyze-media, and /api/gemini/enrich-specialized-plates succeed with combined media (PNG + SVG + WebM + URL) + multiple lenses + treatment + @ specimen + # anchors', async () => {
  const recordedCalls: Array<{ model: string; contents: any; config: any }> = [];

  const mockAiClient = {
    models: {
      async generateContent(params: { model: string; contents: any; config?: any }) {
        recordedCalls.push({
          model: params.model,
          contents: params.contents,
          config: params.config,
        });

        const sys = String(params.config?.systemInstruction || '');
        const textBlob = JSON.stringify(params.contents || '');

        // 1. /api/gemini/analyze-media call
        if (!params.config?.responseMimeType) {
          return {
            text: 'Granite breakwater surface exhibiting crustose marine lichen colonization along intertidal joints.',
          };
        }

        // 2. Stage 1 Research Intelligence call
        if (sys.includes('Stage 1 Research & Cluster Intelligence')) {
          return {
            text: JSON.stringify({
              primarySubject: 'Marine Crustose Lichen on Coastal Granite Breakwaters',
              knowledgeDomains: ['Marine Ecology', 'Coastal Geomorphology', 'Biosemiotics'],
              researchObjective:
                'Examine how intertidal crustose lichens colonize engineered granite breakwaters and alter mineral weathering.',
              retrievalQueries: [
                'crustose marine lichen colonization granite seawalls',
                'biogeomorphology intertidal breakwater weathering',
              ],
              axes: {
                yAxisHigh: 'Engineered Monolith',
                yAxisLow: 'Biogenic Substrate',
                xAxisHigh: 'Mineral Permanence',
                xAxisLow: 'Tidal Succession',
              },
              clusters: [
                {
                  clusterId: 'c1',
                  name: 'Lithic Bio-Colonization',
                  subtitle: 'Crustose attachment across quarried stone',
                  definition:
                    'Marine lichens anchor hyphae into micro-fissures of coastal granite breakwaters.',
                  signals: ['hyphal penetration', 'intertidal zonation'],
                  formalSignals: 'Granular mineral crust and salt-spray zonation bands',
                  domainAnchors: ['Coastal Ecology', 'Mineral Weathering'],
                  structuralDrivers: 'Wave-splash hydration and granite porosity',
                  trajectory: 'Stabilizes surface microclimate while accelerating chelation',
                  sourceIds: ['src_binding_1', 'src_anchor_1'],
                },
                {
                  clusterId: 'c2',
                  name: 'Tidal Acoustic & Mineral Drift',
                  subtitle: 'Breakwater joints as living habitat',
                  definition:
                    'Engineered seawalls transition from inert wave barriers into stratified intertidal ecosystems.',
                  signals: ['joint calcification', 'wave attenuation'],
                  formalSignals: 'Oxblood-stained ferruginous granite seams',
                  domainAnchors: ['Coastal Ecology', 'Biosemiotics'],
                  structuralDrivers: 'Cyclical immersion and mineral oxidation',
                  trajectory: 'Long-horizon ecological succession',
                  sourceIds: ['src_binding_1', 'src_anchor_2'],
                },
              ],
              informationStacks: [
                {
                  stackId: 'st1',
                  title: 'Granite Micro-Fissure Colonization',
                  clusterId: 'c1',
                  claims: [
                    {
                      statement:
                        'Tidal Lichen Slab documents crustose marine lichen colonizing coastal granite surfaces.',
                      epistemicLevel: 'documented_fact',
                      citationIds: ['src_binding_1'],
                    },
                    {
                      statement:
                        'Biogenic crusts mediate thermal stress and salt crystallization across seawall faces.',
                      epistemicLevel: 'analytical_inference',
                      citationIds: ['src_anchor_1', 'src_anchor_2'],
                    },
                  ],
                  confidence: 'high',
                  evidenceLimitations: 'Localized to supplied intertidal specimen and coastal anchors.',
                  relatedClusterIds: ['c2'],
                  instrumentApplications: {
                    culturalAtlas: 'Map mineral permanence against tidal succession.',
                    semiotics: 'Unpack lichen zonation bands as indexical tidal markers.',
                    editorialActs: 'Trace engineered granite from quarry block to colonized reef.',
                    screenwriter: 'Stage field dialogue at low tide along the breakwater.',
                    conclusion: 'Synthesize durability through living crust co-evolution.',
                  },
                },
              ],
              relationships: [
                {
                  fromClusterId: 'c1',
                  toClusterId: 'c2',
                  relationType: 'reinforces',
                  tensionSummary: 'Biological attachment alters physical wave-barrier weathering.',
                  interpretiveOpportunity: 'Examine infrastructure as unintended habitat.',
                },
              ],
              contradictionsAndOpenQuestions: [
                'Under what salinity regimes does crustose lichen bioprotection outweigh chemical weathering?',
              ],
              temporalDynamics: {
                modelName: 'Quarried Engineering vs. Intertidal Succession',
                horizonSubtitle: 'Decadal seawall engineering and multi-decade lichen growth',
                legacyLabel: 'Inert Coastal Barrier',
                legacyBadge: 'CIVIL SPEC',
                contemporaryLabel: 'Biogenic Breakwater Matrix',
                contemporaryBadge: 'ECOLOGICAL HABITAT',
                legacyClock: {
                  cadence: 'Episodic storm repair',
                  duration: '30-50 year civil lifecycle',
                  gatekeepers: 'Harbor engineering authorities',
                  conversion: 'Wave energy dissipation',
                },
                contemporaryClock: {
                  cadence: 'Semidiurnal tidal wetting',
                  duration: 'Radial thallus growth in millimeters per year',
                  gatekeepers: 'Salinity, spray height, and granite grain',
                  conversion: 'Inert stone into zoned intertidal habitat',
                },
                keyShifts: ['From sterile masonry maintenance to living seawall ecology'],
              },
              editorialSynthesis:
                'Coastal granite breakwaters become legible ecological instruments through crustose lichen zonation.',
              blueprint: {
                editorialRegister: 'Empirical marine-ecological monograph',
                actCount: 3,
                culturalAtlasFocus: 'Lithic colonization vs. tidal weathering',
                semioticsFocus: 'Indexical salt-line zonation',
                actsArc: [
                  'Act I: Quarried Granite & Wave Impact',
                  'Act II: Hyphal Attachment in Intertidal Seams',
                  'Act III: Bioprotection & Mineral Weathering',
                ],
                screenwriterTension: 'Civil engineer and marine lichenologist inspecting a seawall joint',
                conclusionMandate: 'Reconcile coastal armor durability with intertidal colonization',
              },
            }),
          };
        }

        // 3. /api/gemini/enrich-specialized-plates call
        if (textBlob.includes('Generate enriched specialized plates')) {
          return {
            text: JSON.stringify({
              expanded_reflection:
                'Engineered breakwaters register tidal rhythm through distinct bands of marine crustose lichen.',
              oracular_mirror:
                'Stone set against the tide survives by hosting the slow geometry of living crusts.',
              screenwritePlate: {
                title: 'LOW WATER AT MOLE FOUR',
                slugline: 'EXT. GRANITE BREAKWATER - DAWN',
                sceneSetup: 'Salt mist hangs above wet iron-stained granite blocks.',
                dialogue: [
                  {
                    character: 'ECOLOGIST',
                    line: 'Every black band along the seam marks the exact reach of winter spray.',
                  },
                ],
                closingDirection: 'Tide pools reflect oxblood iron seams.',
              },
              conclusionPlate: {
                thesis: 'Breakwater longevity is co-authored by mineral grain and intertidal biology.',
                structuralTakeaway: 'Living crusts index tidal elevation with millimeter precision.',
                closingNote: 'Filed under Coastal Ecology & Mineral Weathering.',
              },
              semioticTouchpoints: [
                {
                  term: 'Verrucaria Zone',
                  signifier: 'Dark crustose band above mean high water',
                  signified: 'Upper splash-zone biological boundary',
                  culturalResonance: 'Natural tide gauge inscribed into civil stone',
                },
              ],
            }),
          };
        }

        // 4. Stage 2 Zine Composition call
        return {
          text: JSON.stringify({
            title: 'Intertidal Lithics: Lichen Colonization on Coastal Breakwaters',
            archetype_identity: 'The Biogenic Breakwater',
            culturalContext: 'Marine biogeomorphology and coastal infrastructure ecology.',
            structuralConclusion:
              'Quarried coastal armor never remains mineral-only for long. Crustose lichens convert engineered granite joints into durable, self-indexing intertidal habitats.',
            tombstone: {
              title: 'Intertidal Lithics',
              temporal_range: 'Contemporary Intertidal Field Study',
              materials: 'Coastal granite, marine crustose lichen, iron-oxide salt spray',
              source: 'Mimi Studio Edition',
              accession_note: 'ISSUE_ID // 88442211',
            },
            oracular_mirror:
              'Where quarried granite meets salt spray, slow thalli inscribe the true tide line.',
            expanded_reflection:
              'Engineered breakwaters are cast as static mineral barriers, yet semidiurnal immersion and salt crystallization rapidly open micro-fissures to marine crustose lichens. Across iron-veined granite blocks, biological attachment simultaneously buffers thermal shock and chelates surface minerals.',
            analysis: {
              visualPalette: ['#0C090A', '#260B0F', '#7F1D1D', '#D97757', '#F5EBE6'],
              thematicAnchors: ['Coastal Ecology', 'Mineral Weathering', 'Tidal Lichen Slab'],
            },
            pages: [
              {
                pageNumber: 1,
                layoutType: 'editorial-spread',
                headline: 'Quarried Granite & Wave Impact',
                subhead: 'Civil Stone Under Semidiurnal Stress',
                bodyCopy:
                  'Placed along exposed harbor mouths, rough-split granite blocks absorb hydraulic shock while trapping saline moisture inside feldspar and quartz grain boundaries.',
                imagePrompt: 'Wet coastal granite breakwater in deep oxblood dawn light',
              },
              {
                pageNumber: 2,
                layoutType: 'full-bleed',
                headline: 'Hyphal Attachment in Intertidal Seams',
                subhead: 'Tidal Lichen Slab Evidence',
                bodyCopy:
                  'Referenced directly from the Tidal Lichen Slab specimen, crustose thalli anchor tightly across mineral seams, forming stratified splash-zone bands.',
                imagePrompt: 'Macro study of crustose lichen thalli on iron-rich coastal granite',
              },
              {
                pageNumber: 3,
                layoutType: 'triptych',
                headline: 'Bioprotection & Mineral Weathering',
                subhead: 'Long-Horizon Seawall Co-Evolution',
                bodyCopy:
                  'Rather than functioning as passive fouling, calcified and crustose communities regulate surface evaporation and document tidal shifts.',
                imagePrompt: 'Stratified intertidal zonation along weathered harbor seawall',
              },
            ],
            semioticTouchpoints: [
              {
                term: 'Splash-Zone Crust',
                signifier: 'Continuous dark thallus band along granite masonry',
                signified: 'Biological record of wave-spray height',
                culturalResonance: 'Living instrumentation embedded in harbor architecture',
              },
            ],
            biosemioticsPlate: {
              mode: 'morphological',
              concept: 'Thallus Boundary Signaling on Quarried Stone',
              biologicalDefinition:
                'Crustose marine lichens transduce hydration and salinity gradients into radial thallus zonation across granite micro-relief.',
              creativeApplication:
                'Models how surface patina and biological succession reorganize rigid architectural grids.',
              relationshipType: 'Morphological Vector',
              morphologicalPrinciple: 'Micro-fissure hyphal anchoring and laminar moisture retention',
              signClassification: 'Indexical Tidal Boundary Trace',
            },
            voiceoverScript: 'At low water, the breakwater reveals a living stratigraphy of salt and lichen.',
            ambientDirection: 'Harbor swell against wet granite with hydrophone sub-bass.',
          }),
        };
      },
    },
  };

  const studioTmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mimi-studio-multimodal-'));
  const studioTokenVerifier = async (authHeader?: string | null): Promise<TokenVerificationResult> => {
    if (authHeader !== 'Bearer valid_studio_test_token') {
      return { ok: false, error: { reason: 'missing_token', message: 'Missing or invalid token.' } };
    }
    return {
      ok: true,
      caller: {
        uid: 'studio_multimodal_uid_01',
        email: 'studio-test@example.org',
        emailVerified: true,
        authMode: 'server_id_token_verified',
        issuer: 'https://securetoken.google.com/mimiyou',
        audience: 'mimiyou',
        issuedAtSec: 1700000000,
        expiresAtSec: 1900000000,
        authTimeSec: 1700000000,
        rawToken: 'valid_studio_test_token',
        customClaims: { admin: false, role: null },
      },
    };
  };

  const httpServer = await createMimiServer({
    serveFrontend: false,
    aiClientOverride: mockAiClient,
    commerceTokenVerifier: studioTokenVerifier,
    commerceStorePath: path.join(studioTmpDir, 'commerce.json'),
    aiUsageStorePath: path.join(studioTmpDir, 'ai-usage.json'),
  });
  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', () => resolve()));
  const addr = httpServer.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;

  try {
    const svgSpecimenUri = createEditorialSvgDataUri(
      'Tidal Lichen Slab',
      'SPECIMEN // CABINET',
      '#FAF8F5',
      '#141413',
      '#109E6C'
    );
    const treatment = CANONICAL_TREATMENT_SETS[2]; // 03 / Oxblood
    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: 'Bearer valid_studio_test_token',
    };

    // Unauthenticated call must be rejected with 401
    const unauthAnalyzeRes = await fetch(`http://127.0.0.1:${port}/api/gemini/analyze-media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        data: svgSpecimenUri,
        mimeType: 'image/svg+xml',
        mediaType: 'image',
        name: 'tidal_lichen_specimen.svg',
      }),
    });
    assert.equal(unauthAnalyzeRes.status, 401);

    // A) Verify /api/gemini/analyze-media handles SVG without 400/500 and PNG with data: prefix cleanly
    const svgAnalyzeRes = await fetch(`http://127.0.0.1:${port}/api/gemini/analyze-media`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        data: svgSpecimenUri,
        mimeType: 'image/svg+xml',
        mediaType: 'image',
        name: 'tidal_lichen_specimen.svg',
      }),
    });
    assert.equal(svgAnalyzeRes.status, 200);
    const svgAnalyzeJson = (await svgAnalyzeRes.json()) as { analysis: string };
    assert.ok(svgAnalyzeJson.analysis.includes('image/svg+xml'));

    const pngAnalyzeRes = await fetch(`http://127.0.0.1:${port}/api/gemini/analyze-media`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        data: `data:image/png;base64,${SAMPLE_PNG_BASE64}`,
        mimeType: 'application/octet-stream',
        mediaType: 'image',
        name: 'breakwater_upload.png',
      }),
    });
    assert.equal(pngAnalyzeRes.status, 200);

    // B) Verify /api/gemini/zine full two-stage execution with all 5 Studio input families
    const res = await fetch(`http://127.0.0.1:${port}/api/gemini/zine`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        text: 'Investigate intertidal marine crustose lichen colonization on coastal granite breakwaters @tidal-lichen-slab #coastal-ecology #mineral-weathering',
        mediaFiles: [
          {
            type: 'image',
            name: 'breakwater_upload.png',
            data: `data:image/png;base64,${SAMPLE_PNG_BASE64}`,
            mimeType: 'application/octet-stream',
          },
          {
            type: 'image',
            name: 'tidal_lichen_specimen.svg',
            data: svgSpecimenUri,
            mimeType: 'image/svg+xml',
            url: svgSpecimenUri,
            analysis: 'Tidal Lichen Slab (Bio-Material): Crustose marine lichen specimen.',
          },
          {
            type: 'audio',
            name: 'seawall_hydrophone.webm',
            data: SAMPLE_AUDIO_BASE64,
            mimeType: 'audio/webm;codecs=opus',
          },
          {
            type: 'image',
            name: 'Marine Ecology Field Note',
            data: 'https://example.org/marine-lichen-breakwaters',
            mimeType: 'text/uri-list',
            url: 'https://example.org/marine-lichen-breakwaters',
          },
        ],
        tone: 'Essayistic',
        activeAnchors: [
          { id: 'tag_coastal_ecology', label: 'Coastal Ecology', anchorType: 'concept' },
          { id: 'tag_mineral_weathering', label: 'Mineral Weathering', anchorType: 'concept' },
        ],
        activeReferenceBindings: [
          {
            id: 'sp_lichen',
            sourceObjectId: 'sp_lichen',
            sourceType: 'specimen',
            objectName: 'Tidal Lichen Slab',
            roles: ['narrative', 'citation'],
            scope: 'zine',
            influenceStrength: 0.85,
            userInstruction: 'Bio-Material: Crustose marine lichen colonizing coastal granite.',
          },
        ],
        options: {
          compositionMode: 'standard',
          useSearch: false,
          useMaps: false,
          activeTreatmentId: treatment.id,
          activeTreatment: treatment,
          treatmentIntensity: 82,
          biosemiotics: {
            enabled: true,
            mode: 'morphological',
          },
          studioConfig: {
            studio: {
              mode: 'normal',
              intelligence: {
                lenses: [
                  { id: 'editorial', weight: 0.75 },
                  { id: 'semiotic', weight: 0.85 },
                  { id: 'materialist', weight: 0.7 },
                  { id: 'biosemiotic', weight: 0.8, mode: 'morphological' },
                ],
                tailorDna: true,
                linguisticSignature: true,
                tasteGraph: false,
                aestheticDossier: false,
                paletteMateriality: true,
                visualGrammar: true,
              },
              generation: {
                outputType: 'zine',
                tone: 'Essayistic',
                driftLevel: 65,
              },
              governance: {
                privacy: 'private',
                rawMode: false,
              },
            },
          },
        },
      }),
    });

    assert.equal(res.status, 200);
    const zine = (await res.json()) as Record<string, any>;

    // Verify response integrity across all 5 input families
    assert.equal(zine.generationMode, 'ai');
    assert.equal(zine.generationMetrics?.modelUsed, 'gemini-4-hydrogen');
    assert.equal(zine.pages.length, 3);
    assert.ok(zine.biosemioticsPlate, 'Expected biosemioticsPlate when Biosemiotic lens is enabled');
    assert.equal(zine.activeTreatment?.id, 'treatment_03_oxblood');
    assert.equal(zine.treatmentIntensity, 82);
    assert.ok(
      zine.researchIntelligence.sources.some((s: any) => s.title === 'Tidal Lichen Slab'),
      'Expected @ Specimen Cabinet binding in Stage 1 provenance sources'
    );
    assert.ok(
      zine.researchIntelligence.sources.some((s: any) => s.title.includes('Coastal Ecology')),
      'Expected # Anchor in Stage 1 provenance sources'
    );

    // Verify Stage 2 Gemini request payload sanitized inlineData & injected all directives
    const stage2Call = recordedCalls[recordedCalls.length - 1];
    assert.equal(stage2Call.model, 'gemini-4-hydrogen');
    assert.equal(stage2Call.config?.temperature, undefined, 'gemini-4-hydrogen must not receive deprecated temperature');
    const stage2Parts = stage2Call.contents[0].parts;
    assert.equal(stage2Parts.length, 3); // 1 prompt text + 1 PNG + 1 audio/webm (SVG & URL converted to text)
    assert.equal(stage2Parts[1].inlineData.mimeType, 'image/png');
    assert.equal(stage2Parts[1].inlineData.data, SAMPLE_PNG_BASE64);
    assert.equal(stage2Parts[2].inlineData.mimeType, 'audio/webm');

    const stage2PromptText: string = stage2Parts[0].text;
    assert.ok(stage2PromptText.includes('Bound Studio Anchors: Coastal Ecology, Mineral Weathering'));
    assert.ok(stage2PromptText.includes('Bound Cabinet & Pocket Specimens: Tidal Lichen Slab'));
    assert.ok(stage2PromptText.includes('ACTIVE INTERPRETIVE LENSES (Weighted Dialectics): EDITORIAL (75%), SEMIOTIC (85%), MATERIALIST (70%), BIOSEMIOTIC (80%, mode=morphological)'));
    assert.ok(stage2PromptText.includes('VISUAL TREATMENT SET DIRECTIVE: Apply "03 / Oxblood — Deep Cordovan & Lacquer" (Intensity: 82%)'));
    assert.ok(stage2PromptText.includes('SUPPLIED VISUAL & REFERENCE ASSETS:'));
    assert.ok(stage2PromptText.includes('https://example.org/marine-lichen-breakwaters'));

    // C) Verify /api/gemini/enrich-specialized-plates also sanitizes media & uses gemini-4-hydrogen
    const enrichRes = await fetch(`http://127.0.0.1:${port}/api/gemini/enrich-specialized-plates`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        text: 'Coastal granite breakwaters',
        zineTitle: zine.title,
        tone: 'Essayistic',
        activeAnchors: [{ id: 'tag_coastal_ecology', label: 'Coastal Ecology' }],
        mediaFiles: [
          {
            type: 'image',
            name: 'tidal_lichen_specimen.svg',
            data: svgSpecimenUri,
            mimeType: 'image/svg+xml',
          },
        ],
      }),
    });
    assert.equal(enrichRes.status, 200);
    const enrichJson = (await enrichRes.json()) as Record<string, any>;
    assert.ok(enrichJson.expanded_reflection.includes('crustose lichen'));
  } finally {
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    fs.rmSync(studioTmpDir, { recursive: true, force: true });
  }
});

