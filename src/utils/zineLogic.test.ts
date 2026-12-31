import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzePocketCollectionDeterministically,
  buildContinuumFollowUpPrompt,
  buildDefaultTasteGraph,
  calculatePocketCapacity,
  compileStyleDna,
  computeCliqueRole,
  computeDecayFactor,
  filterPositiveTasteNodes,
  generateNeutralSubjectHandle,
  getAspectRatioForTone,
  isValidId,
  sanitizeId,
  SEED_POCKET,
  SEED_ZINES,
  truncateText,
  validateEchoPayload,
  validateRevisionConcurrency,
} from './zineLogic';
import { calculateCelestialProfile } from './celestialLogic';
import {
  computeCompositeTasteVector,
  computeDeterministicSemanticVector,
  computeDialecticalQueryVector,
  cosineSimilarity,
  extractScryKeywordTelemetry,
  scoreAndRankScryFindings,
  suggestShadowCounterpoint,
  synthesizeEmergentThemeClusters,
} from './scryTelemetryAndVectors';

describe('Mimi the Zine v1.0 Domain Logic & Ephemeris Tests', () => {
  it('generates neutral multi-user handles without personal Ava defaults', () => {
    assert.equal(generateNeutralSubjectHandle('uid_9911e2'), 'subject_11e2');
    assert.equal(generateNeutralSubjectHandle(''), 'subject_11e2');
    for (const zine of SEED_ZINES) {
      assert.notEqual(zine.userHandle.toLowerCase(), 'ava');
    }
  });

  it('validates and sanitizes IDs and truncates text safely', () => {
    assert.equal(isValidId('zine_123-abc'), true);
    assert.equal(isValidId('invalid id with spaces!'), false);
    assert.equal(sanitizeId('hello world!@#'), 'hello_world___');
    assert.equal(truncateText('abcdef', 4), 'abcd');
  });

  it('maps tone tags to expected aspect ratios and computes decay & roles', () => {
    assert.equal(getAspectRatioForTone('Chic'), '3:4');
    assert.equal(getAspectRatioForTone('Corporate'), '16:9');
    const now = Date.now();
    assert.equal(computeDecayFactor(now, now), 0);
    assert.ok(['Editor', 'Witness', 'Ghost'].includes(computeCliqueRole('subject_11e2', 12)));
  });

  it('calculates Pocket capacity and validates Echo payloads', () => {
    const cap = calculatePocketCapacity(6);
    assert.equal(cap.isFull, false);
    assert.ok(cap.remaining > 0);

    const valid = validateEchoPayload({
      id: 'echo_1',
      zineId: 'zine_1',
      userId: 'user_1',
      userHandle: 'subject_11e2',
      text: 'Quiet architectural resonance.',
    });
    assert.equal(valid.valid, true);
  });

  it('compiles StyleDNA from TailorCalibrationInput and isolates negative boundaries', () => {
    const celestial = calculateCelestialProfile({
      birthDate: '1999-11-05',
      birthTime: null,
      birthLocation: 'New York, NY',
      influenceStrength: 'Subtle',
    });
    assert.ok(celestial);
    assert.equal(celestial.sunSign, 'Scorpio');
    // Crucial spec rule: unknown birth time must keep risingSign null
    assert.equal(celestial.risingSign, null);

    const dna = compileStyleDna({
      visualVocabulary: ['Carlo Scarpa', '35mm silver halide'],
      chromatics: {
        favoriteColors: ['#FBF9F5', '#141413', '#109E6C'],
        rejectedColors: ['#FF00FF'],
        contrast: 82,
        warmth: 64,
        saturation: 35,
        paletteAssociation: 'Warm Ivory & Obsidian',
      },
      materiality: ['Honed travertine', 'Frosted glass'],
      composition: {
        symmetry: 70,
        density: 35,
        spacing: 'Generous',
        typography: 'Editorial Serif',
        imageToTextRatio: 65,
      },
      narrativeRegister: ['Chic', 'Cryptic'],
      culturalLineage: ['Left Bank Cinema', 'Italian Rationalism'],
      creativeBoundaries: ['No glossy cyberpunk neon'],
      editorialIntent: 'Quiet curatorial authority',
      celestialProfile: celestial,
    });

    assert.ok(dna.summaryStatement.includes('chic / cryptic'));
    assert.ok(dna.negativeConstraints.includes('No glossy cyberpunk neon'));
    assert.ok(dna.negativeConstraints.includes('Avoid color #FF00FF'));
    assert.ok(dna.celestialNote?.includes('Scorpio Sun'));
    assert.ok(dna.celestialNote?.includes('Rising Unspecified'));
  });

  it('calculates Rising sign when birthTime, UTC offset, and coordinates are provided', () => {
    const celestialWithTime = calculateCelestialProfile({
      birthDate: '1999-11-05',
      birthTime: '14:30',
      utcOffsetMinutes: 60,
      birthLocation: 'Paris, France',
      latitude: 48.8566,
      longitude: 2.3522,
      influenceStrength: 'Expressive',
    });
    assert.ok(celestialWithTime);
    assert.equal(celestialWithTime.sunSign, 'Scorpio');
    assert.ok(celestialWithTime.risingSign !== null);
  });

  it('filters out rejected and unapproved nodes from positive generation influence', () => {
    const { nodes } = buildDefaultTasteGraph('user_test');
    const positive = filterPositiveTasteNodes(nodes);
    assert.ok(positive.length > 0);
    assert.equal(
      positive.some((n) => n.nodeType === 'rejected_characteristic'),
      false
    );
    assert.equal(
      positive.some((n) => n.approvalState === 'proposed'),
      false
    );
  });

  it('enforces optimistic concurrency on Continuum Zine revisions', () => {
    assert.equal(validateRevisionConcurrency('rev_02', 'rev_02').ok, true);
    const conflict = validateRevisionConcurrency('rev_03', 'rev_02');
    assert.equal(conflict.ok, false);
    assert.ok(conflict.conflictMessage?.includes('Revision conflict'));
  });

  it('flags insufficient evidence in Pocket Collection Analysis when < 2 items', () => {
    const singleReport = analyzePocketCollectionDeterministically('folder_plates', [
      SEED_POCKET[0],
    ]);
    assert.equal(singleReport.insufficientEvidence, true);

    const multiReport = analyzePocketCollectionDeterministically(
      'folder_plates',
      SEED_POCKET.slice(0, 3)
    );
    assert.equal(multiReport.insufficientEvidence, false);
    assert.equal(multiReport.sourceAssetIds?.length, 3);
  });

  it('builds Continuum follow-up prompt cleanly', () => {
    const prompt = buildContinuumFollowUpPrompt('The Velvet Gag', 'Silence is revision', 'seed');
    assert.ok(prompt.includes('THE VELVET GAG'));
  });

  it('deduplicates Semiotic Touchpoints inquiry across issues with distinct noveltyKey and searchGroundingBenefit', async () => {
    const { buildDefaultSemioticTouchpoints } = await import('./zineLogic');
    const tpA = buildDefaultSemioticTouchpoints('The Velvet Gag', 'Chic', 'Silk tension');
    const tpB = buildDefaultSemioticTouchpoints('Brutalist Threshold', 'Cryptic', 'Concrete acoustic');
    assert.notEqual(tpA.inquiry.guidingQuestion, tpB.inquiry.guidingQuestion);
    assert.notEqual(tpA.inquiry.noveltyKey, tpB.inquiry.noveltyKey);
    assert.ok(tpA.inquiry.searchGroundingBenefit && tpA.inquiry.searchGroundingBenefit.length > 10);
  });

  it('resolves explicit @Specimen mentions and #Scry tags in Tier 1 without injecting unreferenced Cabinet items', async () => {
    const {
      buildUnifiedSpecimenIndex,
      compilePlateGenerationContext,
    } = await import('./referenceCompiler');
    const specimens = buildUnifiedSpecimenIndex();
    assert.ok(specimens.some((s) => s.handle === 'Mimi_001'));
    assert.ok(specimens.some((s) => s.handle === 'LimestoneMonolith'));

    const ctx = compilePlateGenerationContext({
      prompt: 'Frame @Mimi_001 beside @LimestoneMonolith under #BrutalistThreshold.',
      references: [],
      scryTags: ['BrutalistThreshold'],
      scope: 'plate',
      novelty: 'medium',
      preserveApprovedQuotes: true,
      zineTitle: 'Monolith Study',
      zineSeedPrompt: 'Architectural silence',
    });

    assert.equal(ctx.resolvedReferences.length, 2);
    assert.equal(ctx.resolvedReferences[0].handle, 'Mimi_001');
    assert.equal(ctx.resolvedReferences[1].handle, 'LimestoneMonolith');
    assert.deepEqual(ctx.activeScryTags, ['BrutalistThreshold']);
    // Ensure unreferenced wardrobe items like SquareToeGlove are NOT injected
    assert.equal(ctx.textPromptBlock.includes('SquareToeGlove'), false);
    assert.equal(ctx.textPromptBlock.includes('@Mimi_001'), true);
  });

  it('synthesizes 3-layer Celestial Calibration with 4-swatch Chromatic Calibration palette when authorized', async () => {
    const { defaultCelestialProvider } = await import('./celestialProvider');
    const plate = defaultCelestialProvider.synthesizeCelestialPlate({
      isUserAuthorized: true,
      birthDate: '1999-11-05',
      birthTime: '21:15',
      utcOffsetMinutes: 60,
      birthLocation: 'Paris, France',
      latitude: 48.8566,
      longitude: 2.3522,
      activeScryTags: ['BrutalistThreshold', 'SilentCinema'],
      zineTitle: 'The Velvet Gag',
    });
    assert.ok(plate.calculatedDataSummary);
    assert.ok(plate.canonicalSymbolism);
    assert.ok(plate.scryThemeCrossover?.includes('The Velvet Gag'));
    assert.equal(plate.chromaticCalibration?.length, 4);
    assert.equal(plate.includedInPublication, false);
  });

  it('compiles all 7+ plates with non-null imageUrls in buildEditionManifestFromZine', async () => {
    const { buildEditionManifestFromZine } = await import('../services/localArchive');
    const manifest = buildEditionManifestFromZine(SEED_ZINES[0], 'unlisted');
    assert.ok(manifest.plates.length >= 7);
    for (const plate of manifest.plates) {
      assert.ok(plate.imageUrl && plate.imageUrl.length > 0, `Missing imageUrl on ${plate.plateCode}`);
    }
  });

  it('provides official Mimi::you outlined wordmark SVG and registers SPEC.00 Brand Mark specimen', async () => {
    const { MIMI_WORDMARK_RATIO, getMimiWordmarkSvgString } = await import(
      '../components/MimiWordmark'
    );
    const { buildDefaultSpecimens } = await import('./zineLogic');

    assert.ok(Math.abs(MIMI_WORDMARK_RATIO - 114.0 / 71.38) < 0.0001);
    const svgHtml = getMimiWordmarkSvgString(36, '#0E0D0D');
    assert.ok(svgHtml.includes('viewBox="0 0 114.00 71.38"'));
    assert.ok(svgHtml.includes('Mimi::you'));

    const specimens = buildDefaultSpecimens('test_user');
    assert.ok(specimens.some((s) => s.code === 'SPEC.00 // BRAND MARK'));
  });

  it('generates distinct titles, act headlines, prose, and plates per zine generation and respects bounded vs unbounded anchors', async () => {
    const { buildFallbackZine, createEditorialSvgDataUri } = await import('./zineLogic');

    const issueA = buildFallbackZine(
      'Obsidian glass reflecting sodium streetlights after midnight',
      'Cryptic',
      'subject_01',
      {
        activeAnchors: [{ label: 'Chrome Brutalism' }],
        entropySeed: 1001,
      }
    );

    const issueB = buildFallbackZine(
      'Raw linen drapery drying in coastal wind beside cedar beams',
      'Romantic',
      'subject_01',
      {
        activeAnchors: [], // Unbounded!
        entropySeed: 2002,
      }
    );

    assert.notEqual(issueA.title, issueB.title);
    assert.notEqual(issueA.pages[0].headline, issueB.pages[0].headline);
    assert.notEqual(issueA.pages[0].bodyCopy, issueB.pages[0].bodyCopy);
    assert.notEqual(issueA.pages[0].originalMediaUrl, issueB.pages[0].originalMediaUrl);
    assert.notEqual(issueA.pages[1].originalMediaUrl, issueB.pages[1].originalMediaUrl);

    // Issue A is bound to Chrome Brutalism
    assert.ok(issueA.tombstone?.materials?.includes('Chrome Brutalism'));
    assert.ok(issueA.pages[0]?.bodyCopy?.includes('CHROME BRUTALISM'));

    // Issue B is unbounded
    assert.ok(issueB.tombstone?.source?.includes('Unbounded'));
    assert.ok(issueB.pages[0]?.bodyCopy?.includes('UNBOUNDED STUDIO MODE'));

    // Verify procedural SVG plates differ across acts
    const svg1 = createEditorialSvgDataUri('ACT I', 'SUBTITLE A', '#18181B', '#FAF8F5', '#109E6C');
    const svg2 = createEditorialSvgDataUri('ACT II', 'SUBTITLE B', '#27272A', '#F4F0EA', '#109E6C');
    assert.notEqual(svg1, svg2);
  });

  it('reconciles live multi-chamber account data into Taste Graph rings, weight breakdowns, and Dossier audit without Firebase screenshot placeholders', async () => {
    const {
      reconcileAccountTasteGraph,
      reconcileAccountAestheticDossier,
    } = await import('../services/localArchive');

    const graph = reconcileAccountTasteGraph('user_test_reconcile', null);
    assert.ok(graph.nodes.length >= 12);
    assert.ok(graph.edges.length >= 10);

    // Every node has a semanticRing and a computed weightBreakdown
    for (const node of graph.nodes) {
      assert.ok(
        node.semanticRing &&
          ['core', 'artifacts', 'references', 'boundary'].includes(node.semanticRing),
        `Missing semanticRing on node ${node.id}`
      );
      assert.ok(node.weightBreakdown, `Missing weightBreakdown on node ${node.id}`);
      if (node.semanticRing === 'boundary') {
        assert.equal(node.weightBreakdown.total, 0);
      } else {
        assert.ok(node.weightBreakdown.total > 0);
      }
    }

    // Verify proposed nodes exist for the AI review queue and are excluded from positive generation
    const proposedNodes = graph.nodes.filter((n) => n.approvalState === 'proposed');
    assert.ok(proposedNodes.length >= 1);

    const dossier = reconcileAccountAestheticDossier('user_test_reconcile', null);
    assert.notEqual(dossier.portraitUrl, '/assets/aistudio/IMG_5018_0471846d.png');
    assert.ok(!String(dossier.portraitUrl || '').includes('IMG_1857_42cc1508'));
    assert.ok(dossier.availablePortraits && dossier.availablePortraits.length >= 2);
    assert.ok(dossier.accountAudit);
    assert.ok(dossier.accountAudit.totalArtifactsAnalyzed > 5);
    assert.ok(dossier.accountAudit.coverageScore > 0);
    assert.ok(dossier.accountAudit.driftAlerts.length >= 1);
  });

  it('compiles Tailor Aesthetic Detailing, 5-Axis Frequency, 3x3 Commencer baseline, and honors Studio Tailor Profile Guide sub-toggles', async () => {
    const {
      compileStyleDna,
      compileTailorGuidePromptBlocks,
      synthesizeCommencerBaselineDeterministically,
      buildFallbackZine,
    } = await import('./zineLogic');

    const commSlots = [
      {
        slotIndex: 0,
        id: 'slot_0',
        imageUrl: 'data:image/svg+xml;utf8,<svg/>',
        roleTag: 'self_silhouette' as const,
        dominantHex: '#171413',
        fileName: 'boiled_wool_coat.jpg',
        visionNote: 'Unlined boiled wool silhouette',
      },
      {
        slotIndex: 1,
        id: 'slot_1',
        imageUrl: 'data:image/svg+xml;utf8,<svg/>',
        roleTag: 'space_architecture' as const,
        dominantHex: '#EAE3D5',
        fileName: 'castelvecchio_reveal.jpg',
      },
      {
        slotIndex: 2,
        id: 'slot_2',
        imageUrl: 'data:image/svg+xml;utf8,<svg/>',
        roleTag: 'cinema_reference' as const,
        dominantHex: '#4A181D',
        fileName: 'la_notte_frame.jpg',
      },
    ];

    const commAnalysis = synthesizeCommencerBaselineDeterministically(commSlots);
    assert.equal(commAnalysis.slotCount, 3);
    assert.equal(commAnalysis.slotReadings.length, 3);
    assert.ok(commAnalysis.collectiveSummary.includes('3 contact-sheet specimens'));
    assert.equal(
      commAnalysis.proposedCalibration.detailing?.opticalSignature.lensCharacter,
      'Anamorphic Wide'
    );
    assert.equal(
      commAnalysis.proposedCalibration.detailing?.printFinishing.borderRule,
      '12mm Museum Shadow Gap'
    );

    const calibration = {
      visualVocabulary: ['Carlo Scarpa plinths', '35mm silver halide'],
      materiality: ['Honed Roman Travertine', 'Boiled Virgin Wool'],
      narrativeRegister: ['Chic' as const, 'Cryptic' as const],
      culturalLineage: ['Italian Rationalism'],
      chromatics: {
        favoriteColors: ['#FBF9F5', '#171413', '#6E1E24', '#109E6C'],
        rejectedColors: ['#00FF00'],
        contrast: 88,
        warmth: 60,
        saturation: 28,
      },
      creativeBoundaries: ['No glossy neon'],
      composition: {
        typography: 'Editorial Serif',
        spacing: 'Monastic',
        symmetry: 74,
        imageToTextRatio: 66,
      },
      editorialIntent: 'Communicate architectural composure.',
      detailing: commAnalysis.proposedCalibration.detailing,
      editorialFrequency: commAnalysis.proposedFrequency,
    };

    const styleDna = compileStyleDna(calibration);
    assert.ok(styleDna.opticalDirective?.includes('Anamorphic Wide'));
    assert.ok(styleDna.printFinishingDirective?.includes('12mm Museum Shadow Gap'));
    assert.ok(styleDna.proseVoiceDirective?.includes('Measured Literary'));
    assert.ok(styleDna.frequencyDirective?.includes('Melancholy'));
    assert.ok(styleDna.compiledPromptBlock.includes('OPTICAL & LIGHTING SIGNATURE'));
    assert.ok(styleDna.compiledPromptBlock.includes('STRICT EXCLUSIONS (DO NOT INCLUDE): No glossy neon; Avoid color #00FF00'));

    // Verify Tailor Profile Guide Master OFF produces empty directives
    const disabledBlocks = compileTailorGuidePromptBlocks({
      enabled: false,
      applyToText: true,
      applyToSuggestions: true,
      applyToImages: true,
      styleDna,
      calibration,
    });
    assert.equal(disabledBlocks.isActive, false);
    assert.equal(disabledBlocks.combinedBlock, '');

    // Verify granular sub-toggles (only Text & Images active, Suggestions muted)
    const partialGuide = {
      enabled: true,
      applyToText: true,
      applyToSuggestions: false,
      applyToImages: true,
      styleDna,
      calibration,
    };
    const partialBlocks = compileTailorGuidePromptBlocks(partialGuide);
    assert.equal(partialBlocks.isActive, true);
    assert.ok(partialBlocks.textDirective.includes('TAILOR PROFILE GUIDE — TEXT & PROSE ACTIVE'));
    assert.equal(partialBlocks.suggestionsDirective, '');
    assert.ok(partialBlocks.imagesDirective.includes('TAILOR PROFILE GUIDE — IMAGES & PLATES ACTIVE'));

    // Verify buildFallbackZine applies Tailor Guide overrides when enabled
    const guidedZine = buildFallbackZine(
      'Shadows across limestone corridors at dusk',
      'Cryptic',
      'subject_01',
      {
        entropySeed: 4040,
        tailorGuide: partialGuide,
      }
    );
    assert.ok(guidedZine.expanded_reflection.includes('Tailor Prose Mechanics'));
    assert.ok((guidedZine.coverImagePrompt || '').includes('Anamorphic Wide'));
    assert.deepEqual((guidedZine.analysis?.visualPalette || []).slice(0, 4), [
      '#FBF9F5',
      '#171413',
      '#6E1E24',
      '#109E6C',
    ]);
  });

  it('computes Scry Taste Vectors, :: vector arithmetic, Zine keyword frequency, and Emergent Theme clusters', () => {
    const vecStone = computeDeterministicSemanticVector('Travertine limestone architectural colonnade');
    const vecMarble = computeDeterministicSemanticVector('Alabaster marble quarry shadow joint');
    const vecNeon = computeDeterministicSemanticVector('Cybernetic synthwave laser arcade');

    assert.equal(vecStone.length, 64);
    const simRelated = cosineSimilarity(vecStone, vecMarble);
    const simUnrelated = cosineSimilarity(vecStone, vecNeon);
    assert.ok(simRelated > simUnrelated, 'Related architectural stone concepts should have higher cosine similarity');

    const bridge = computeDialecticalQueryVector(
      ['Travertine shadow joints', '35mm silver-halide grain'],
      'Historical Lineage'
    );
    assert.equal(bridge.vector.length, 64);
    assert.ok(bridge.formula.includes('⊕'));

    const contrast = computeDialecticalQueryVector(
      ['Travertine shadow joints', 'Brutalist concrete'],
      'Contrast Discovery'
    );
    assert.ok(contrast.formula.includes('− 0.55'));

    const composite = computeCompositeTasteVector({
      zines: SEED_ZINES,
      pocket: SEED_POCKET,
      anchors: [],
      scryFindings: [
        {
          id: 'scry_pos_1',
          createdAt: Date.now(),
          mode: 'Historical Lineage',
          query: 'Travertine',
          title: 'Brion Cemetery',
          creatorOrEra: 'Carlo Scarpa, 1978',
          category: 'Architecture',
          retrievedEvidence: 'Stepped concrete and travertine water channels.',
          modelInterpretation: 'Sacred geometric restraint.',
          whyItConnects: 'Matches stone joint lineage.',
          sourceTitle: 'Archival Monograph',
          approvalState: 'approved',
        },
        {
          id: 'scry_neg_1',
          createdAt: Date.now(),
          mode: 'Direct Search',
          query: 'Pop Art',
          title: 'Plastic Balloon Dog',
          creatorOrEra: '1990s Commercial',
          category: 'Sculpture',
          retrievedEvidence: 'High-gloss magenta stainless steel.',
          modelInterpretation: 'Maximalist kitsch.',
          whyItConnects: 'Contrasts restraint.',
          sourceTitle: 'Catalog',
          approvalState: 'rejected',
        },
      ],
      queryInputs: ['Travertine shadow joints', '35mm monochrome'],
      mode: 'Historical Lineage',
    });

    assert.ok(composite.positiveCount >= 2);
    assert.equal(composite.negativeCount, 1);
    assert.equal(composite.centroidPreview.length, 16);

    const keywords = extractScryKeywordTelemetry({
      zines: SEED_ZINES,
      pocket: SEED_POCKET,
      anchors: [],
      scryFindings: [],
      compositeVector: composite.centroidVector,
    });
    assert.ok(keywords.length > 0);
    assert.ok(keywords[0].count >= 1);
    assert.ok(['rising', 'core', 'dormant_shadow'].includes(keywords[0].cadence));

    const clusters = synthesizeEmergentThemeClusters({
      keywords,
      zines: SEED_ZINES,
      pocket: SEED_POCKET,
      compositeVector: composite.centroidVector,
    });
    assert.equal(clusters.length, 3);
    assert.ok(clusters[0].suggestedSeedPrompt.length > 20);

    const cp = suggestShadowCounterpoint(
      ['Travertine shadow joints'],
      keywords,
      composite.centroidVector
    );
    assert.ok(cp.counterpoint.length > 0);
    assert.ok(cp.rationale.length > 10);

    const ranked = scoreAndRankScryFindings(
      [
        {
          id: 'f1',
          createdAt: Date.now(),
          mode: 'Historical Lineage',
          query: 'Travertine',
          title: 'Castelvecchio Museum',
          creatorOrEra: 'Carlo Scarpa, 1964',
          category: 'Architecture',
          retrievedEvidence: 'Revealed stone shadow joints and raw plaster.',
          modelInterpretation: 'Dialectical dialogue between strata.',
          whyItConnects: 'Direct lineage.',
          sourceTitle: 'Verona Archive',
        },
      ],
      composite.centroidVector,
      composite.queryVector,
      keywords,
      'Historical Lineage'
    );
    assert.equal(ranked.length, 1);
    assert.ok((ranked[0].tasteResonanceScore || 0) >= 18);
    assert.ok((ranked[0].queryAlignmentScore || 0) >= 18);
  });
});

