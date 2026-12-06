import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPOSITIONAL_INTENT_UI_COPY,
  compileCompositionalGatewayPacket,
  createDefaultCompositionalIntent,
  deriveLegacyCreativeModeFromIntent,
  formatGatewayPacketPromptBlock,
  hasConceptualOrFictionalStaging,
  isCompositionalIntentAdaptiveEmpty,
  migrateLegacyCreativeModeToIntent,
  SUGGESTED_INTENT_DESCRIPTORS,
} from '../src/utils/compositionalIntentCompiler';
import { compileStudioSession } from '../src/utils/studioSessionCompiler';
import { buildEditorialCheckpoint } from '../src/utils/editorialCheckpoint';
import { buildZineCompositionDirective } from '../src/utils/zineCompositionDirectives';

test('1. Empty Intent & Form permits adaptive composition while keeping original inquiry authoritative', () => {
  const emptyIntent = createDefaultCompositionalIntent();
  assert.equal(isCompositionalIntentAdaptiveEmpty(emptyIntent), true);

  const inquiry =
    'A study of Brutalist concrete civic libraries in post-war Montreal and their acoustic quietude.';
  const packet = compileCompositionalGatewayPacket({
    inquiryText: inquiry,
    intent: emptyIntent,
    tone: 'Brutalist',
    effortMode: 'normal',
    groundingEnabled: true,
    requireCitations: false,
  });

  assert.equal(packet.schemaVersion, '1.0');
  assert.equal(packet.providerIndependent, true);
  assert.equal(packet.isAdaptive, true);
  assert.equal(packet.authoritativeInquiry, inquiry);
  assert.equal(packet.verbatimDirective, '');
  assert.equal(packet.explicitDescriptors.length, 0);
  assert.ok(packet.inferredDescriptors.length > 0);
  assert.equal(packet.purpose.source, 'inferred_adaptive');
  assert.equal(packet.narrativeApproach.source, 'inferred_adaptive');
  assert.equal(packet.epistemicPosture.source, 'inferred_adaptive');
  assert.equal(packet.structure.source, 'inferred_adaptive');
  assert.equal(packet.conflicts.length, 0);
});

test('2. Editorial, Fiction, and Concept combine as non-exclusive composable descriptors', () => {
  const descriptorIds = SUGGESTED_INTENT_DESCRIPTORS.map((d) => d.id);
  assert.ok(descriptorIds.includes('editorial'));
  assert.ok(descriptorIds.includes('fiction'));
  assert.ok(descriptorIds.includes('concept'));

  const verbatim =
    'Frame documented maritime radio history alongside an invented 2048 lighthouse keeper diary, keeping archival facts distinct from fictional diary entries.';
  const packet = compileCompositionalGatewayPacket({
    inquiryText: 'Shortwave coastal weather stations of the North Atlantic.',
    intent: {
      verbatimDirective: verbatim,
      descriptors: ['editorial', 'fiction', 'concept', 'archival'],
      epistemicPosture: 'adaptive',
      structuralLogic: 'dialectical_counterpoint',
      explicitConstraints: 'Never invent call-signs for historical stations; mark diary passages clearly.',
    },
    tone: 'Melancholic',
    effortMode: 'deep',
  });

  assert.equal(packet.isAdaptive, false);
  // Verbatim directive preserved character-for-character
  assert.equal(packet.verbatimDirective, verbatim);
  assert.deepEqual(packet.explicitDescriptors, ['editorial', 'fiction', 'concept', 'archival']);
  assert.equal(packet.inferredDescriptors.length, 0);

  // Explicit vs. inferred separation
  assert.equal(packet.purpose.source, 'explicit_user');
  assert.equal(packet.narrativeApproach.source, 'explicit_user');
  assert.equal(packet.structure.source, 'explicit_user');
  assert.equal(packet.structure.value.mode, 'dialectical_counterpoint');

  // Combining documentary ('editorial', 'archival') + imaginative ('fiction', 'concept') infers 'hybrid_explicit'
  assert.equal(packet.epistemicPosture.source, 'inferred_adaptive');
  assert.equal(packet.epistemicPosture.value.mode, 'hybrid_explicit');

  // Explicit constraints take precedence over inferred preferences
  assert.equal(packet.constraints.precedenceRule, 'explicit_overrides_inferred');
  assert.ok(
    packet.constraints.explicit.some((c) =>
      c.includes('Never invent call-signs for historical stations')
    )
  );

  const promptBlock = formatGatewayPacketPromptBlock(packet);
  assert.match(promptBlock, /EXPLICIT AUTHOR INSTRUCTIONS \(HIGHEST PRECEDENCE/);
  assert.match(promptBlock, /ADAPTIVE \/ INFERRED SPECIFICATIONS/);
  assert.match(promptBlock, /1\. Factual Evidence:/);
  assert.match(promptBlock, /2\. Analytical Interpretation:/);
  assert.match(promptBlock, /3\. Fictional Invention:/);
  assert.ok(promptBlock.includes(verbatim));
});

test('3. Conflicting directives are surfaced during Lift rather than silently resolved', () => {
  const session = compileStudioSession({
    promptText: 'An oral history of forgotten subterranean rivers.',
    effortMode: 'lite',
    groundingEnabled: true,
    groundingSources: ['web', 'library'],
    researchDepth: 'comprehensive',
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
    tailorDnaEnabled: true,
    tailorScope: { prose: true, spark: true, plates: true },
    brandLikenessEnabled: true,
    brandHouseName: 'Mimi Atelier',
    linguisticSignatureEnabled: true,
    tasteGraphEnabled: false,
    aestheticDossierEnabled: false,
    paletteMaterialityEnabled: true,
    visualGrammarEnabled: true,
    activeLenses: [{ id: 'editorial', weight: 0.75 }],
    activeTreatment: null,
    outputType: 'zine',
    protocolPresetId: null,
    templateId: null,
    tone: 'Cryptic',
    driftLevel: 72,
    privacy: 'private',
    memoryWriteback: 'approval_required',
    rawMode: true,
    publishApprovalRequired: true,
    sonicDirectionSummary: 'Lyria Auto · Chamber Strings',
    editorialLayoutSummary: 'Asymmetric Monograph · Spread',
    compositionalIntent: {
      verbatimDirective:
        'Write an exhaustive 5-act monograph inventing a purely fictional underground civilization while applying Personal Tailor and Brand Likeness.',
      descriptors: ['fiction', 'speculative'],
      epistemicPosture: 'evidentiary',
      structuralLogic: 'adaptive',
      explicitConstraints: '',
    },
  });

  // Conflicts detected without silently erasing user selections
  assert.deepEqual(session.config.studio.generation.compositionalIntent?.descriptors, [
    'fiction',
    'speculative',
  ]);
  assert.equal(
    session.config.studio.generation.compositionalIntent?.epistemicPosture,
    'evidentiary'
  );
  const conflictIds = session.gatewayPacket.conflicts.map((c) => c.id);
  assert.ok(conflictIds.includes('conflict_citations_vs_fiction'));
  assert.ok(conflictIds.includes('conflict_evidentiary_vs_fiction'));
  assert.ok(conflictIds.includes('conflict_lite_effort_vs_exhaustive_directive'));
  assert.ok(conflictIds.includes('conflict_raw_mode_vs_calibration_intent'));

  // Reuses existing Lyria, Editorial Layout, Tailor, Brand Likeness, and Tone by reference
  assert.equal(session.gatewayPacket.tone.selectedTone, 'Cryptic');
  assert.equal(
    session.gatewayPacket.treatment.sonicDirectionSummary,
    'Lyria Auto · Chamber Strings'
  );
  assert.equal(
    session.gatewayPacket.treatment.editorialLayoutSummary,
    'Asymmetric Monograph · Spread'
  );
  assert.equal(session.gatewayPacket.treatment.aestheticCalibrationMode, 'raw');

  // Lift checkpoint surfaces the conflicts prominently in both warnings and facts
  const liftSpec = buildEditorialCheckpoint({
    actionType: 'generate',
    premise: 'An oral history of forgotten subterranean rivers.',
    effortMode: 'LITE',
    outputType: 'ZINE',
    compositionalIntentSummary: 'Fiction · Speculative · Evidentiary',
    gatewayPostureSummary: 'Evidentiary & Verifiable (Explicit) · Episodic / Narrative Arc (Inferred)',
    directiveConflicts: session.gatewayPacket.conflicts.map((c) => ({
      title: c.title,
      summary: c.summary,
    })),
    useSearchGrounding: true,
    boundReferencesCount: 0,
    fundingModeLabel: 'Account Managed',
    estimatedAllowanceLabel: 'Standard tier',
    warnings: session.preflight.warnings,
  });

  assert.equal(liftSpec.canProceed, true);
  assert.ok(liftSpec.facts.some((f) => f.label === 'Intent & Form'));
  assert.ok(liftSpec.facts.some((f) => f.label === 'Directive Tension' && f.emphasis === 'caution'));
  assert.ok(
    liftSpec.warnings.some((w) => w.includes('Citations Required vs. Fictional / Speculative Intent'))
  );
});

test('4. Legacy Editorial and Fiction & Concept values migrate losslessly without a second pipeline', () => {
  const migratedEditorial = migrateLegacyCreativeModeToIntent('editorial');
  assert.deepEqual(migratedEditorial.descriptors, ['editorial']);
  assert.equal(migratedEditorial.migratedFromLegacyMode, 'editorial');
  assert.equal(deriveLegacyCreativeModeFromIntent(migratedEditorial), 'editorial');

  const migratedFictional = migrateLegacyCreativeModeToIntent('fictional_conceptual');
  assert.deepEqual(migratedFictional.descriptors, ['fiction', 'concept']);
  assert.equal(migratedFictional.migratedFromLegacyMode, 'fictional_conceptual');
  assert.equal(deriveLegacyCreativeModeFromIntent(migratedFictional), 'fictional_conceptual');
  assert.equal(
    hasConceptualOrFictionalStaging({ compositionalIntent: migratedFictional }),
    true
  );

  // Existing explicit CompositionalIntentInput is never overwritten by legacy mode fallback
  const customIntent = {
    verbatimDirective: 'A poetic field study of alpine lichen.',
    descriptors: ['field_study', 'poetic'],
  };
  const preserved = migrateLegacyCreativeModeToIntent('editorial', customIntent);
  assert.deepEqual(preserved.descriptors, ['field_study', 'poetic']);
  assert.equal(preserved.verbatimDirective, 'A poetic field study of alpine lichen.');

  // Enriches the single buildZineCompositionDirective pipeline when intent/packet is provided
  const enrichedDirective = buildZineCompositionDirective({
    userQuery: 'Alpine lichen on granite moraines.',
    tone: 'Obsessive',
    compositionalIntent: preserved,
  });
  assert.match(enrichedDirective, /COMPOSITIONAL INTENT & GATEWAY SPECIFICATION/);
  assert.match(enrichedDirective, /Field Study \+ Poetic/);
  assert.match(enrichedDirective, /A poetic field study of alpine lichen\./);

  // Verify UI copy constants match specification
  assert.equal(COMPOSITIONAL_INTENT_UI_COPY.heading, 'Intent & Form');
  assert.match(
    COMPOSITIONAL_INTENT_UI_COPY.description,
    /Combine editorial, fictional, conceptual and other creative approaches, or define your own\./
  );
});
