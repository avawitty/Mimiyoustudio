import test from 'node:test';
import assert from 'node:assert/strict';

import { DEFAULT_CALIBRATION } from '../src/utils/tailorDefaults';
import {
  compileCommencerAuraSignals,
  compileStyleDna,
  compileTailorGuidePromptBlocks,
  synthesizeCommencerBaselineDeterministically,
} from '../src/utils/zineLogic';
import {
  buildBrandLikenessDirective,
  resolveBrandLikenessOverlay,
} from '../src/utils/brandLikeness';
import {
  compileAdaptiveTailorContract,
  createEmptyAura,
  createEmptyExpressiveOntology,
  exportTailorV2CanonicalProfile,
  filterApplicableCreativeLaws,
  importLegacyTailorLogic,
  isMeaningfulCreatorValue,
  mergeExpressiveOntologyFromCommencer,
} from '../src/utils/tailorExpressiveOntology';
import {
  compileChromaticThemeDirective,
  createChromaticThemeRef,
  generateChromaticThemeDraftFromTailor,
  getCustomChromaticTheme,
  listCustomChromaticThemes,
  resolveChromaticThemeRef,
  saveCustomChromaticTheme,
} from '../src/services/chromaticThemeLibrary';
import {
  buildDefaultAudienceMatrix,
  buildDefaultMimiBrandDoctrine,
  compileLoomStageDirection,
  createNewLoomCampaignDraft,
  exportIntegratedCampaignBriefMarkdown,
} from '../src/utils/loomIntelligenceEngine';
import type { TailorCalibrationInput, TailorCreativeLaw } from '../src/types';

// Minimal in-memory localStorage mock for Node test runner
const memoryStorage = new Map<string, string>();
if (typeof (globalThis as any).localStorage === 'undefined') {
  (globalThis as any).localStorage = {
    getItem: (k: string) => (memoryStorage.has(k) ? memoryStorage.get(k)! : null),
    setItem: (k: string, v: string) => {
      memoryStorage.set(k, String(v));
    },
    removeItem: (k: string) => {
      memoryStorage.delete(k);
    },
    clear: () => {
      memoryStorage.clear();
    },
  };
}

test('1 & 2. Legacy tailor_logic import preserves meaningful fields and ignores blank/placeholder defaults', () => {
  assert.equal(isMeaningfulCreatorValue(''), false);
  assert.equal(isMeaningfulCreatorValue('TBD'), false);
  assert.equal(isMeaningfulCreatorValue('N/A'), false);
  assert.equal(isMeaningfulCreatorValue('Quiet structural poise'), true);

  const legacyExport = {
    aestheticIdentity: 'Quiet architectural poise with silver-gelatin tenderness',
    emotionalAtmosphere: 'Monastic calm tempered by warm graphite shadow',
    conceptualAssociations: ['Travertine courtyards', '1970s exhibition monographs'],
    perceptualIntention: 'Pause the viewer before explaining anything',
    aestheticTensions: ['Precision vs weathered grain'],
    whatBreaksAura: ['Glossy luxury clichés'],
    nearMisses: ['Corporate minimalism', 'TBD', ''],
    costumeTriggers: ['Fake film dust overlays', 'N/A'],
    antiLogic: ['Never use exclamation-heavy sales copy'],
    creativeEvolution: {
      deepen: ['Spatial silence'],
      reduce: ['Over-annotated footnotes'],
      experiment: ['Nocturnal oxblood accents'],
      refuse: ['Generic stock smiles'],
    },
    culturalSynthesis: 'Placeholder',
    emptyField: '',
    olfactorySpace: 'Cedar smoke, cold rain on stone, dry linen',
  };

  const { calibration: importedPartial, expressiveOntology, importedFieldCount, skippedEmptyFields } =
    importLegacyTailorLogic(legacyExport);

  assert.equal(
    expressiveOntology.aestheticAura?.ambientIdentity,
    'Quiet architectural poise with silver-gelatin tenderness'
  );
  assert.deepEqual(expressiveOntology.nearMisses, ['Corporate minimalism']);
  assert.deepEqual(expressiveOntology.costumeTriggers, ['Fake film dust overlays']);
  assert.equal(expressiveOntology.legacyPassthrough?.olfactorySpace, 'Cedar smoke, cold rain on stone, dry linen');
  assert.ok(importedFieldCount >= 10);
  assert.ok(skippedEmptyFields.includes('culturalSynthesis'));
  assert.ok(skippedEmptyFields.includes('emptyField'));

  // Round-trip V2 canonical 8-layer export preserves all 8 layers and passthrough fields
  const mergedCal: TailorCalibrationInput = {
    ...DEFAULT_CALIBRATION,
    ...importedPartial,
    expressiveOntology,
  };
  const exportedV2 = exportTailorV2CanonicalProfile(mergedCal) as any;
  assert.equal(exportedV2.schemaVersion, 2);
  assert.equal(exportedV2.format, 'mimi.tailor.canonical.v2');
  assert.equal(Object.keys(exportedV2.canonicalLayers).length, 8);
  assert.equal(
    exportedV2.canonicalLayers.layer1_sourceMaterial.aestheticAura.ambientIdentity,
    'Quiet architectural poise with silver-gelatin tenderness'
  );
  assert.equal(exportedV2.olfactorySpace, 'Cedar smoke, cold rain on stone, dry linen');
});

test('3 & 5. Personal Tailor and Brand Likeness remain independently scoped, and Brand Kit Assets separate cleanly from Brand Likeness conditioning', () => {
  const uid = 'test_user_brand_sep';
  const { theme: houseTheme } = saveCustomChromaticTheme(uid, {
    name: 'Mimi Limestone & Plum',
    sourceKind: 'manual',
    adherenceMode: 'interpretive',
    roles: {
      primary: '#1C1917',
      secondary: '#6B6257',
      neutral: '#E8E3DC',
      accent: '#5E2B57',
      background: '#FBF9F5',
      foreground: '#141413',
    },
    tonalAtmosphere: 'Quiet overcast gallery limestone with restrained plum punctuation',
    creatorReviewed: true,
  });

  const ontology = createEmptyExpressiveOntology();
  ontology.aestheticAura = {
    ambientIdentity: 'Personal nocturnal essayist',
    emotionalAtmosphere: 'Intimate dusk melancholy',
    conceptualAssociations: ['Rain on wet basalt'],
    perceptualIntention: 'Quiet interiority',
    aestheticTensions: ['Raw grain vs lucid typography'],
    whatBreaksAura: ['Commercial polish'],
  };

  const calibration: TailorCalibrationInput = {
    ...DEFAULT_CALIBRATION,
    expressiveOntology: ontology,
    brandIdentity: {
      brandName: 'Maison Mimi',
      brandThesis: 'Taste is infrastructure.',
      typographySystem: 'Editorial Serif & Indexical Mono',
      primarySwatch: '#1C1917',
      accentSwatch: '#5E2B57',
      houseRules: 'Demonstrate rather than announce.',
      applyBrandKitAssets: false,
      chromaticThemeRef: createChromaticThemeRef(houseTheme, 'interpretive'),
      likenessConditioning: {
        culturalPositioning: 'Curatorial aesthetic intelligence platform',
        brandAura: {
          ...createEmptyAura(),
          ambientIdentity: 'Poised institutional clarity without coldness',
        },
        semioticRepertoire: {
          motifs: ['Hairline brass rules', 'Contact sheet frames'],
        },
        elasticity: {
          preset: 'adaptive',
          variationRoom: 'Wide across mediums; invariant on intellectual honesty',
        },
      },
    },
  };

  // Personal Tailor ON, Brand Likeness OFF -> zero Brand leakage
  const personalOnly = compileTailorGuidePromptBlocks({
    enabled: true,
    applyToText: true,
    applyToSuggestions: true,
    applyToImages: true,
    applyBrandLikeness: false,
    calibration,
  });
  assert.equal(personalOnly.brandLikenessDirective, '');
  assert.ok(personalOnly.combinedBlock.includes('Personal nocturnal essayist'));
  assert.ok(!personalOnly.combinedBlock.includes('Maison Mimi'));

  // Brand Likeness ON, Brand Kit Assets OFF -> expressive conditioning active, exact kit swatches omitted
  const likenessOnlyOverlay = resolveBrandLikenessOverlay({
    brandLikeness: true,
    tailorGuide: {
      enabled: false,
      applyToText: false,
      applyToSuggestions: false,
      applyToImages: false,
      applyBrandLikeness: true,
      applyBrandKitAssets: false,
      calibration,
      resolvedBrandChromaticTheme: houseTheme,
    },
  });
  const likenessOnlyDirective = buildBrandLikenessDirective(likenessOnlyOverlay.overlay);
  assert.ok(likenessOnlyDirective.includes('Poised institutional clarity without coldness'));
  assert.ok(likenessOnlyDirective.includes('BRAND KIT ASSETS OMITTED'));
  assert.ok(!likenessOnlyDirective.includes('BRAND KIT ASSETS ACTIVE'));

  // Brand Likeness ON + Brand Kit Assets ON -> exact kit swatches & typography included
  const kitIncludedOverlay = resolveBrandLikenessOverlay({
    brandLikeness: true,
    tailorGuide: {
      enabled: false,
      applyToText: false,
      applyToSuggestions: false,
      applyToImages: false,
      applyBrandLikeness: true,
      applyBrandKitAssets: true,
      calibration,
      resolvedBrandChromaticTheme: houseTheme,
    },
  });
  const kitIncludedDirective = buildBrandLikenessDirective(kitIncludedOverlay.overlay);
  assert.ok(kitIncludedDirective.includes('BRAND KIT ASSETS ACTIVE'));
  assert.ok(kitIncludedDirective.includes('#5E2B57'));
  assert.ok(kitIncludedDirective.includes('Mimi Limestone & Plum'));
});

test('4. Aesthetic Aura guides outputs without mandatory optical/paper prescriptions when technical mechanics are off', () => {
  const ontology = createEmptyExpressiveOntology();
  ontology.aestheticAura = {
    ambientIdentity: 'Monastic acoustic stillness',
    emotionalAtmosphere: 'Luminous calm',
    conceptualAssociations: ['Chalk plaster and cedar rooms'],
    perceptualIntention: 'Unrushed contemplation',
    aestheticTensions: ['Warm timber vs crisp stone'],
    whatBreaksAura: ['Cluttered UI badges'],
  };
  ontology.sensoryLanguageWriteIn = 'Matte tactile weight across digital and spatial work';
  ontology.perceptualGrammarWriteIn = 'Asymmetric breathing room around a single focal object';
  ontology.narrativeIntelligenceWriteIn = 'Lucid aphoristic cadence';
  ontology.applyTechnicalMechanics = false;

  const cal: TailorCalibrationInput = {
    ...DEFAULT_CALIBRATION,
    expressiveOntology: ontology,
  };

  const dna = compileStyleDna(cal);
  assert.ok(dna.auraDirective?.includes('Monastic acoustic stillness'));
  assert.ok(!dna.compiledPromptBlock.includes('OPTICAL & LIGHTING SIGNATURE:'));
  assert.ok(!dna.compiledPromptBlock.includes('PRINT FINISHING & BORDER RULES:'));

  const blocks = compileTailorGuidePromptBlocks({
    enabled: true,
    applyToText: true,
    applyToSuggestions: true,
    applyToImages: true,
    applyBrandLikeness: false,
    calibration: cal,
  });
  assert.ok(blocks.imagesDirective.includes('AMBIENT/NON-PRESCRIPTIVE'));
  assert.ok(blocks.imagesDirective.includes('Matte tactile weight'));
  assert.ok(!blocks.imagesDirective.includes('Optical Signature'));
});

test('6. Creative Laws enforce contextual applicability by medium/exclusions and enforcement classification', () => {
  const laws: TailorCreativeLaw[] = [
    {
      id: 'l1',
      interpretation: 'Never compress architectural silence with stacked CTAs.',
      evidenceRefs: ['creator'],
      enforcement: 'invariant',
      domain: 'perceptualGrammar',
      scope: 'personal',
      applicability: { mediums: ['all'], contexts: [], exclusions: ['audio'] },
      creatorConfirmed: true,
    },
    {
      id: 'l2',
      interpretation: 'Prefer analog film grain in print zines.',
      evidenceRefs: ['creator'],
      enforcement: 'conditional',
      domain: 'sensoryLanguage',
      scope: 'personal',
      applicability: { mediums: ['zine', 'image'], contexts: ['print'], exclusions: [] },
      creatorConfirmed: true,
    },
    {
      id: 'l3',
      interpretation: 'Refuse neon synthwave lighting.',
      evidenceRefs: ['creator'],
      enforcement: 'refusal',
      domain: 'aestheticAura',
      scope: 'personal',
      applicability: { mediums: ['all'], contexts: [], exclusions: [] },
      creatorConfirmed: true,
    },
  ];

  const visualLaws = filterApplicableCreativeLaws(laws, { medium: 'image', scope: 'personal' });
  assert.deepEqual(
    visualLaws.map((l) => l.id),
    ['l1', 'l2', 'l3']
  );

  const audioLaws = filterApplicableCreativeLaws(laws, { medium: 'audio', scope: 'personal' });
  assert.deepEqual(
    audioLaws.map((l) => l.id),
    ['l3']
  );
});

test('7 & 10. Custom Chromatic Themes enforce creator review, bump versions on edit, reuse by reference, and compile distinctly for strict vs interpretive adherence', () => {
  const uid = 'test_user_themes';

  // Must reject saving unreviewed theme
  assert.throws(() => {
    saveCustomChromaticTheme(uid, {
      name: 'Unreviewed Draft',
      sourceKind: 'tailor_intelligence',
      adherenceMode: 'interpretive',
      roles: {
        primary: '#111111',
        secondary: '#333333',
        neutral: '#CCCCCC',
        accent: '#5E2B57',
        background: '#FBF9F5',
        foreground: '#141413',
      },
      creatorReviewed: false,
    });
  }, /creator review/i);

  // Generate draft from Tailor -> review -> save v1 -> edit -> save v2
  const draft = generateChromaticThemeDraftFromTailor(DEFAULT_CALIBRATION);
  const { theme: v1 } = saveCustomChromaticTheme(uid, {
    ...draft,
    name: 'Travertine & Juniper',
    creatorReviewed: true,
  });
  assert.equal(v1.version, 1);
  assert.match(v1.canonicalRef, /^urn:mimi:knowledge:chromatic_theme:.+@v1$/);

  const { theme: v2 } = saveCustomChromaticTheme(uid, {
    id: v1.id,
    name: 'Travertine & Juniper',
    sourceKind: v1.sourceKind,
    adherenceMode: 'strict',
    roles: { ...v1.roles, accent: '#7A2E4D' },
    tonalAtmosphere: 'Warm mineral quietude',
    creatorReviewed: true,
  });
  assert.equal(v2.id, v1.id);
  assert.equal(v2.version, 2);
  assert.match(v2.canonicalRef, /@v2$/);

  // Referenced without duplicating definitions
  const ref = createChromaticThemeRef(v2, 'interpretive');
  const resolved = resolveChromaticThemeRef(uid, ref);
  assert.equal(resolved?.id, v2.id);
  assert.equal(resolved?.roles.accent, '#7A2E4D');
  assert.equal(getCustomChromaticTheme(uid, v2.id)?.version, 2);
  assert.ok(listCustomChromaticThemes(uid).some((t) => t.id === v2.id));

  const strictDirective = compileChromaticThemeDirective(v2, {
    scopeLabel: 'PERSONAL CHROMATIC THEME',
    adherenceOverride: 'strict',
  });
  const interpretiveDirective = compileChromaticThemeDirective(v2, {
    scopeLabel: 'PERSONAL CHROMATIC THEME',
    adherenceOverride: 'interpretive',
  });
  assert.ok(strictDirective.includes('STRICT PALETTE ADHERENCE'));
  assert.ok(strictDirective.includes('#7A2E4D'));
  assert.ok(interpretiveDirective.includes('INTERPRETIVE CHROMATIC GUIDANCE'));
  assert.ok(interpretiveDirective.includes('without requiring literal flat hex reproduction'));
});

test('8 & 9. Studio and Loom session-specific Aura & Chromatic Theme overrides compile into outputs without mutating persistent Tailor or Doctrine', () => {
  const uid = 'test_user_session_override';
  const { theme: persistentTheme } = saveCustomChromaticTheme(uid, {
    name: 'Daylight Chalk',
    sourceKind: 'manual',
    adherenceMode: 'interpretive',
    roles: {
      primary: '#222222',
      secondary: '#777777',
      neutral: '#E4DFD7',
      accent: '#109E6C',
      background: '#FBF9F5',
      foreground: '#141413',
    },
    creatorReviewed: true,
  });

  const { theme: sessionTheme } = saveCustomChromaticTheme(uid, {
    name: 'Nocturne Cobalt',
    sourceKind: 'manual',
    adherenceMode: 'strict',
    roles: {
      primary: '#0E1726',
      secondary: '#334155',
      neutral: '#CBD5E1',
      accent: '#C084FC',
      background: '#090D16',
      foreground: '#F8FAFC',
    },
    creatorReviewed: true,
  });

  const ontology = createEmptyExpressiveOntology();
  ontology.aestheticAura = {
    ambientIdentity: 'Daylight gallery calm',
    emotionalAtmosphere: 'Warm stillness',
    conceptualAssociations: ['Plaster walls'],
    perceptualIntention: 'Clarity',
    aestheticTensions: ['Light vs stone'],
    whatBreaksAura: ['Dark clutter'],
  };
  ontology.statements = [
    {
      id: 'stmt_exh',
      domain: 'custom',
      customDomainLabel: 'Exhibition Pacing',
      statement: 'Slow room-to-room cadence',
      scope: 'personal',
      evidenceRefs: ['creator'],
      creatorConfirmed: true,
    },
  ];

  const persistentCalibration: TailorCalibrationInput = {
    ...DEFAULT_CALIBRATION,
    chromatics: {
      ...DEFAULT_CALIBRATION.chromatics,
      activeThemeRef: createChromaticThemeRef(persistentTheme, 'interpretive'),
    },
    expressiveOntology: ontology,
  };

  const snapshotBefore = JSON.stringify(persistentCalibration);

  // Studio session override
  const contract = compileAdaptiveTailorContract({
    calibration: persistentCalibration,
    resolvedPersonalTheme: persistentTheme,
    sessionOverrides: {
      sessionAura: 'Midnight obsidian drama for this edition only',
      sessionChromaticThemeRef: createChromaticThemeRef(sessionTheme, 'strict'),
      resolvedSessionTheme: sessionTheme,
    },
  });

  assert.ok(
    contract.sessionOverrideDirective.includes('Midnight obsidian drama for this edition only')
  );
  assert.ok(contract.chromaticThemeDirective.includes('Nocturne Cobalt'));
  assert.ok(contract.chromaticThemeDirective.includes('STRICT PALETTE ADHERENCE'));
  assert.ok(contract.expressiveDomainsDirective.includes('Exhibition Pacing'));
  assert.equal(JSON.stringify(persistentCalibration), snapshotBefore);

  // Loom campaign session override
  const doctrine = buildDefaultMimiBrandDoctrine(uid);
  const doctrineSnapshot = JSON.stringify(doctrine);
  const audiences = buildDefaultAudienceMatrix(uid);
  const campaign = createNewLoomCampaignDraft({
    uid,
    doctrine,
    audiences,
    calibrationMode: 'dual_calibration',
    contextualSeedingEnabled: false,
  });
  campaign.name = 'Nocturne Issue Launch';
  campaign.sourceCampaign.sessionAuraOverride = 'Nocturnal kinetic pulse for launch week';
  campaign.sourceCampaign.sessionChromaticThemeRef = createChromaticThemeRef(
    sessionTheme,
    'interpretive'
  );

  const compiledCampaign = compileLoomStageDirection({
    campaign,
    doctrine,
    allAudiences: audiences,
  });
  const briefMarkdown = exportIntegratedCampaignBriefMarkdown(
    compiledCampaign,
    doctrine,
    audiences
  );

  assert.ok(briefMarkdown.includes('Nocturnal kinetic pulse for launch week'));
  assert.ok(briefMarkdown.includes('Nocturne Cobalt'));
  assert.equal(JSON.stringify(doctrine), doctrineSnapshot);
});

test('11. Commencer personal taste formulation compiles upload signals into Aesthetic Aura for both Merge and Apply as Baseline', () => {
  const uploadedSlots = [
    {
      slotIndex: 0,
      id: 'slot_0',
      imageUrl: 'data:image/jpeg;base64,abc',
      fileName: 'travertine-courtyard-shadow.jpg',
      roleTag: 'space_architecture',
      dominantHex: '#E8DFD1',
      justification: 'Quiet Roman limestone thresholds with afternoon shadow geometry.',
    },
    {
      slotIndex: 1,
      id: 'slot_1',
      imageUrl: 'data:image/jpeg;base64,def',
      fileName: 'silver-gelatin-nocturne.jpg',
      roleTag: 'cinema_reference',
      dominantHex: '#181615',
      justification: 'Unhurried 35mm nocturnal framing with restrained emotional gravity.',
    },
    {
      slotIndex: 2,
      id: 'slot_2',
      imageUrl: 'data:image/jpeg;base64,ghi',
      fileName: 'pewter-clasp-patina.jpg',
      roleTag: 'Sculptural Patina',
      dominantHex: '#6E5A4B',
      justification: 'Inhabited hardware weight rather than pristine showroom gloss.',
    },
  ];

  const signals = compileCommencerAuraSignals(uploadedSlots);
  assert.ok(signals.chromaticTemperature.length > 0);
  assert.ok(signals.luminanceContrast.toLowerCase().includes('chiaroscuro'));
  assert.ok(signals.tactileCues.some((c) => /Sculptural Patina/i.test(c)));
  assert.equal(signals.sourceEvidenceRefs.length, 3);

  const analysis = synthesizeCommencerBaselineDeterministically(uploadedSlots, DEFAULT_CALIBRATION);
  assert.ok(analysis.proposedAestheticAura?.ambientIdentity);
  assert.ok(analysis.proposedAestheticAura?.ambientIdentity.includes('Roman limestone thresholds'));
  assert.ok(analysis.proposedExpressiveWriteIns?.sensoryLanguageWriteIn);
  assert.ok(analysis.proposedExpressiveWriteIns?.perceptualGrammarWriteIn);
  assert.ok(analysis.proposedExpressiveWriteIns?.narrativeIntelligenceWriteIn);

  // Existing creator Aura + Creative Law must be preserved in Merge mode
  const existingOntology = createEmptyExpressiveOntology();
  existingOntology.aestheticAura = {
    ambientIdentity: 'Monastic parchment clarity',
    emotionalAtmosphere: 'Quiet warmth',
    conceptualAssociations: ['Japanese Washi'],
    perceptualIntention: 'Unrushed contemplation',
    aestheticTensions: ['Stillness vs. kinetic line'],
    whatBreaksAura: ['Neon gradients'],
  };
  existingOntology.creativeLaws = [
    {
      id: 'law_keep',
      interpretation: 'Preserve generous negative space.',
      evidenceRefs: ['creator'],
      enforcement: 'invariant',
      applicability: { mediums: ['all'] },
      creatorConfirmed: true,
    },
  ];

  const merged = mergeExpressiveOntologyFromCommencer({
    currentOntology: existingOntology,
    proposedAura: analysis.proposedAestheticAura,
    proposedWriteIns: analysis.proposedExpressiveWriteIns,
    evidenceRefs: signals.sourceEvidenceRefs,
    mode: 'merge',
  });

  assert.ok(merged.aestheticAura?.ambientIdentity.includes('Monastic parchment clarity'));
  assert.ok(merged.aestheticAura?.ambientIdentity.includes('Roman limestone thresholds'));
  assert.ok(merged.aestheticAura?.conceptualAssociations.includes('Japanese Washi'));
  assert.ok((merged.aestheticAura?.conceptualAssociations.length || 0) > 1);
  assert.equal(merged.creativeLaws?.length, 1);
  assert.ok(merged.statements.some((s) => s.evidenceRefs.includes(signals.sourceEvidenceRefs[0])));

  // Apply as Baseline ('replace') replaces Aura prose with newly extracted Commencer Aura while retaining Creative Laws
  const replaced = mergeExpressiveOntologyFromCommencer({
    currentOntology: existingOntology,
    proposedAura: analysis.proposedAestheticAura,
    proposedWriteIns: analysis.proposedExpressiveWriteIns,
    evidenceRefs: signals.sourceEvidenceRefs,
    mode: 'replace',
  });

  assert.equal(
    replaced.aestheticAura?.ambientIdentity,
    analysis.proposedAestheticAura?.ambientIdentity
  );
  assert.ok(!replaced.aestheticAura?.ambientIdentity.includes('Monastic parchment clarity'));
  assert.equal(replaced.creativeLaws?.length, 1);
  assert.equal(
    replaced.sensoryLanguageWriteIn,
    analysis.proposedExpressiveWriteIns?.sensoryLanguageWriteIn
  );
});

