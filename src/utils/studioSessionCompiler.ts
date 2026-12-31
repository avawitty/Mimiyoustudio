import {
  Anchor,
  CompositionalGatewayPacket,
  CompositionalIntentInput,
  CompositionMode,
  CreativeDirectionMode,
  ReferenceBinding,
  SpecimenRecord,
  StudioContextPanelKey,
  StudioEffortMode,
  StudioGroundingSource,
  StudioLensSelection,
  StudioMediaItem,
  StudioOutputType,
  StudioPreflightCheck,
  StudioPreflightReport,
  StudioPrivacyLevel,
  StudioResearchDepth,
  StudioSessionConfig,
  StudioSessionProvenance,
  StudioWritebackPolicy,
  ToneTag,
  TreatmentRecipe,
  ZineMetadata,
} from '../types';
import { STUDIO_LENS_CATALOG, STUDIO_OUTPUT_TYPE_CATALOG } from './studioInstrumentRegistry';
import {
  compileCompositionalGatewayPacket,
  createDefaultCompositionalIntent,
  deriveLegacyCreativeModeFromIntent,
  formatCompositionalIntentShortSummary,
  formatGatewayPacketPromptBlock,
  isCompositionalIntentAdaptiveEmpty,
  migrateLegacyCreativeModeToIntent,
  normalizeCompositionalIntent,
} from './compositionalIntentCompiler';

export interface StudioActiveChip {
  id: string;
  label: string;
  valueLabel: string;
  panelKey: StudioContextPanelKey;
  kind: 'context' | 'behavior' | 'output' | 'governance';
  removable: boolean;
}

export interface StudioAddressCandidate {
  id: string;
  handle: string;
  title: string;
  kind: 'specimen' | 'project' | 'instrument' | 'anchor';
  subtitle: string;
}

export function createDefaultStudioConfig(): StudioSessionConfig {
  return {
    studio: {
      mode: 'normal',
      grounding: {
        enabled: false,
        sources: ['library'],
        researchDepth: 'quick',
        requireCitations: false,
        useMaps: false,
      },
      references: {
        anchors: [],
        continuum: [],
        specimens: [],
        pocketItems: [],
        media: [],
        links: [],
        addressTags: [],
        topicTags: [],
      },
      intelligence: {
        tailorDna: true,
        tailorScope: { prose: true, spark: true, plates: true },
        brandLikeness: false,
        linguisticSignature: true,
        tasteGraph: false,
        aestheticDossier: false,
        lenses: [{ id: 'editorial', weight: 0.75 }],
        treatments: [],
        paletteMateriality: true,
        visualGrammar: true,
      },
      generation: {
        outputType: 'zine',
        protocolPreset: null,
        template: null,
        tone: 'Cryptic',
        driftLevel: 72,
        compositionalIntent: createDefaultCompositionalIntent(),
      },
      governance: {
        privacy: 'private',
        memoryWriteback: 'approval_required',
        rawMode: false,
        publishApprovalRequired: true,
      },
    },
  };
}

export function mapEffortToCompositionMode(mode: StudioEffortMode): CompositionMode {
  if (mode === 'lite') return 'lite';
  if (mode === 'deep') return 'deep';
  return 'standard';
}

export function mapCompositionToEffortMode(mode: CompositionMode): StudioEffortMode {
  if (mode === 'lite') return 'lite';
  if (mode === 'deep') return 'deep';
  return 'normal';
}

export function extractAtAddresses(text: string): string[] {
  if (!text) return [];
  const matches = text.match(/(?:^|\s)@([a-zA-Z0-9][a-zA-Z0-9._-]{0,48})/g) || [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of matches) {
    const clean = '@' + raw.trim().replace(/^@/, '').toLowerCase();
    if (!seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

export function extractHashTags(text: string): string[] {
  if (!text) return [];
  const matches = text.match(/(?:^|\s)#([a-zA-Z0-9][a-zA-Z0-9_-]{0,48})/g) || [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of matches) {
    const clean = '#' + raw.trim().replace(/^#/, '').toLowerCase();
    if (!seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

export function detectTrailingAtQuery(text: string): string | null {
  const match = (text || '').match(/(?:^|\s)@([a-zA-Z0-9._-]*)$/);
  return match ? match[1].toLowerCase() : null;
}

export function detectTrailingHashQuery(text: string): string | null {
  const match = (text || '').match(/(?:^|\s)#([a-zA-Z0-9_-]*)$/);
  return match ? match[1].toLowerCase() : null;
}

export type AestheticCalibrationMode =
  | 'raw'
  | 'neither'
  | 'personal_only'
  | 'brand_only'
  | 'dual';

export interface AestheticCalibrationSummary {
  mode: AestheticCalibrationMode;
  label: string;
  shortLabel: string;
  description: string;
  promptDirective: string;
}

/**
 * Resolves the active 4-state Aesthetic Calibration conditioning mode
 * (Neither, Personal Tailor Only, Brand Likeness Only, or Dual) plus Raw Mode override.
 */
export function resolveAestheticCalibrationMode(params: {
  personalTailorEnabled: boolean;
  brandLikenessEnabled: boolean;
  rawMode?: boolean;
  brandHouseName?: string;
}): AestheticCalibrationSummary {
  const houseName = String(params.brandHouseName || '').trim() || 'House Identity';
  if (params.rawMode) {
    return {
      mode: 'raw',
      label: 'Raw Mode (All Calibration Bypassed)',
      shortLabel: 'Raw',
      description: 'Neither Personal Tailor nor Brand Likeness conditions this run.',
      promptDirective:
        'Aesthetic Calibration: RAW MODE — Personal Tailor and Brand Likeness are bypassed.',
    };
  }
  if (params.personalTailorEnabled && params.brandLikenessEnabled) {
    return {
      mode: 'dual',
      label: `Dual · Personal Tailor + ${houseName}`,
      shortLabel: 'Dual',
      description: `Brand Likeness (${houseName}) is interpreted through your Personal Tailor while honoring mandatory brand house constraints.`,
      promptDirective: `Aesthetic Calibration: DUAL (Personal Tailor + Brand Likeness: ${houseName}) — Interpret ${houseName} through Personal Tailor sensibility while honoring mandatory brand constraints.`,
    };
  }
  if (params.personalTailorEnabled) {
    return {
      mode: 'personal_only',
      label: 'Personal Tailor Only',
      shortLabel: 'Personal',
      description: 'Your Personal Tailor JSON profile conditions voice, materiality, and visual grammar. Brand constraints are excluded.',
      promptDirective:
        'Aesthetic Calibration: PERSONAL TAILOR ONLY — Apply personal aesthetic calibration; exclude organizational Brand Likeness rules.',
    };
  }
  if (params.brandLikenessEnabled) {
    return {
      mode: 'brand_only',
      label: `Brand Likeness Only · ${houseName}`,
      shortLabel: 'Brand',
      description: `${houseName} identity rules condition this composition. Personal Tailor is excluded.`,
      promptDirective: `Aesthetic Calibration: BRAND LIKENESS ONLY (${houseName}) — Apply house identity constraints; exclude Personal Tailor profile.`,
    };
  }
  return {
    mode: 'neither',
    label: 'Neither Active (Neutral)',
    shortLabel: 'Neutral',
    description: 'Neutral composition with neither Personal Tailor nor Brand Likeness conditioning.',
    promptDirective:
      'Aesthetic Calibration: NEITHER ACTIVE (NEUTRAL) — No personal taste or brand overlay conditioning applied.',
  };
}

export interface CompileStudioSessionInput {
  promptText: string;
  effortMode: StudioEffortMode;
  groundingEnabled: boolean;
  groundingSources: StudioGroundingSource[];
  researchDepth: StudioResearchDepth;
  requireCitations: boolean;
  useMaps: boolean;
  anchors: Anchor[];
  activeAnchorIds: string[];
  continuumZines: ZineMetadata[];
  selectedContinuumIds: string[];
  specimens: SpecimenRecord[];
  selectedSpecimenIds: string[];
  activeReferenceBindings: ReferenceBinding[];
  mediaItems: StudioMediaItem[];
  linkUrls: string[];
  tailorDnaEnabled: boolean;
  tailorScope: { prose: boolean; spark: boolean; plates: boolean };
  brandLikenessEnabled?: boolean;
  brandHouseName?: string;
  linguisticSignatureEnabled: boolean;
  tasteGraphEnabled: boolean;
  aestheticDossierEnabled: boolean;
  paletteMaterialityEnabled: boolean;
  visualGrammarEnabled: boolean;
  activeLenses: StudioLensSelection[];
  activeTreatment: TreatmentRecipe | null;
  outputType: StudioOutputType;
  protocolPresetId: string | null;
  protocolPresetName?: string | null;
  templateId: string | null;
  tone: ToneTag;
  driftLevel: number;
  privacy: StudioPrivacyLevel;
  memoryWriteback: StudioWritebackPolicy;
  rawMode: boolean;
  publishApprovalRequired: boolean;
  explicitTopicTags?: string[];
  inferredSemanticTags?: string[];
  explicitAddressTags?: string[];
  sonicDirectionSummary?: string;
  editorialLayoutSummary?: string;
  compositionalIntent?: CompositionalIntentInput;
  legacyCreativeMode?: CreativeDirectionMode;
}

export interface CompiledStudioSession {
  config: StudioSessionConfig;
  preflight: StudioPreflightReport;
  provenance: StudioSessionProvenance;
  activeChips: StudioActiveChip[];
  compositionMode: CompositionMode;
  gatewayPacket: CompositionalGatewayPacket;
  promptAppendix: string;
}

export function compileStudioSession(input: CompileStudioSessionInput): CompiledStudioSession {
  const parsedAtTags = extractAtAddresses(input.promptText);
  const parsedHashTags = extractHashTags(input.promptText);

  const addressTags = Array.from(
    new Set([...(input.explicitAddressTags || []), ...parsedAtTags])
  );
  const normalizeHashTag = (raw: string): string => {
    const clean = raw.trim().toLowerCase();
    if (!clean) return '';
    return clean.startsWith('#') ? clean : `#${clean}`;
  };
  const explicitUserTags = Array.from(
    new Set(
      [...parsedHashTags, ...(input.explicitTopicTags || [])]
        .map(normalizeHashTag)
        .filter((t) => t.length > 1)
    )
  );
  const inferredSemanticTags = Array.from(
    new Set(
      (input.inferredSemanticTags || [])
        .map(normalizeHashTag)
        .filter((t) => t.length > 1 && !explicitUserTags.includes(t))
    )
  );
  const topicTags = [...explicitUserTags];

  // Clean 4-state Aesthetic Calibration isolation:
  // Raw mode bypasses both Personal Tailor & Brand Likeness;
  // When Personal Tailor is OFF, personal Tailor sub-layers do not leak into conditioning.
  const effectiveTailorDna = input.rawMode ? false : input.tailorDnaEnabled;
  const effectiveBrandLikeness = input.rawMode ? false : Boolean(input.brandLikenessEnabled);
  const effectiveBrandHouseName = effectiveBrandLikeness
    ? String(input.brandHouseName || '').trim() || 'House Identity'
    : undefined;
  const calibrationSummary = resolveAestheticCalibrationMode({
    personalTailorEnabled: effectiveTailorDna,
    brandLikenessEnabled: effectiveBrandLikeness,
    rawMode: input.rawMode,
    brandHouseName: effectiveBrandHouseName,
  });
  const effectiveLinguisticSig = input.rawMode ? false : input.linguisticSignatureEnabled;
  const effectiveTasteGraph = effectiveTailorDna ? input.tasteGraphEnabled : false;
  const effectiveDossier = effectiveTailorDna ? input.aestheticDossierEnabled : false;
  const effectivePalette = effectiveTailorDna ? input.paletteMaterialityEnabled : false;
  const effectiveVisualGrammar = effectiveTailorDna ? input.visualGrammarEnabled : false;

  // Build resolved anchors, continuum, and specimens
  const boundAnchors = input.anchors.filter((a) => input.activeAnchorIds.includes(a.id));
  const boundContinuum = input.continuumZines.filter((z) =>
    input.selectedContinuumIds.includes(z.id)
  );
  const boundSpecimens = input.specimens.filter((s) =>
    input.selectedSpecimenIds.includes(s.id)
  );

  // Resolve @addressing targets against anchors, specimens, and continuum projects
  const resolvedAddressTags: StudioPreflightReport['resolvedAddressTags'] = [];
  for (const rawAt of addressTags) {
    const slug = rawAt.replace(/^@/, '').toLowerCase();
    const matchedSpecimen = input.specimens.find(
      (s) =>
        s.id.toLowerCase() === slug ||
        (s.starTag || '').replace(/^\*/, '').toLowerCase() === slug ||
        s.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') === slug ||
        s.title.toLowerCase().includes(slug)
    );
    if (matchedSpecimen) {
      resolvedAddressTags.push({
        raw: rawAt,
        kind: 'specimen',
        id: matchedSpecimen.id,
        label: matchedSpecimen.title,
      });
      continue;
    }
    const matchedAnchor = input.anchors.find(
      (a) =>
        a.id.toLowerCase() === slug ||
        a.label.toLowerCase().replace(/[^a-z0-9]+/g, '-') === slug ||
        a.label.toLowerCase().includes(slug)
    );
    if (matchedAnchor) {
      resolvedAddressTags.push({
        raw: rawAt,
        kind: 'anchor',
        id: matchedAnchor.id,
        label: matchedAnchor.label,
      });
      continue;
    }
    const matchedZine = input.continuumZines.find(
      (z) =>
        z.id.toLowerCase() === slug ||
        (z.slug || '').toLowerCase() === slug ||
        z.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') === slug ||
        z.title.toLowerCase().includes(slug)
    );
    if (matchedZine) {
      resolvedAddressTags.push({
        raw: rawAt,
        kind: 'continuum',
        id: matchedZine.id,
        label: matchedZine.title,
      });
    }
  }

  const normalizedSources: StudioGroundingSource[] =
    input.groundingSources.length > 0 ? input.groundingSources : ['library'];

  const resolvedCompositionalIntent =
    input.compositionalIntent && !isCompositionalIntentAdaptiveEmpty(input.compositionalIntent)
      ? normalizeCompositionalIntent(input.compositionalIntent)
      : input.legacyCreativeMode
      ? migrateLegacyCreativeModeToIntent(input.legacyCreativeMode, input.compositionalIntent)
      : normalizeCompositionalIntent(input.compositionalIntent);

  const gatewayPacket = compileCompositionalGatewayPacket({
    inquiryText: input.promptText,
    intent: resolvedCompositionalIntent,
    legacyCreativeMode: input.legacyCreativeMode,
    tone: input.tone,
    effortMode: input.effortMode,
    groundingEnabled: input.groundingEnabled,
    requireCitations: input.requireCitations,
    rawMode: input.rawMode,
    aestheticCalibrationMode: calibrationSummary.mode,
    personalTailorApplied: effectiveTailorDna,
    brandLikenessApplied: effectiveBrandLikeness,
    brandHouseName: effectiveBrandHouseName || null,
    darkroomTreatmentId: input.activeTreatment?.id || null,
    darkroomTreatmentName: input.activeTreatment?.name || null,
    editorialLayoutSummary: input.editorialLayoutSummary || null,
    sonicDirectionSummary: input.sonicDirectionSummary || null,
  });

  const derivedLegacyMode = deriveLegacyCreativeModeFromIntent(
    resolvedCompositionalIntent,
    input.legacyCreativeMode
  );

  const config: StudioSessionConfig = {
    studio: {
      mode: input.effortMode,
      grounding: {
        enabled: input.groundingEnabled,
        sources: normalizedSources,
        researchDepth: input.researchDepth,
        requireCitations: input.requireCitations,
        useMaps: input.useMaps,
      },
      references: {
        anchors: input.activeAnchorIds,
        continuum: input.selectedContinuumIds,
        specimens: input.selectedSpecimenIds,
        pocketItems: input.activeReferenceBindings.map((b) => b.sourceObjectId),
        media: input.mediaItems.map((m) => m.id),
        links: input.linkUrls,
        addressTags,
        topicTags,
      },
      intelligence: {
        tailorDna: effectiveTailorDna,
        tailorScope: effectiveTailorDna
          ? { ...input.tailorScope }
          : { prose: false, spark: false, plates: false },
        brandLikeness: effectiveBrandLikeness,
        ...(effectiveBrandHouseName ? { brandHouseName: effectiveBrandHouseName } : {}),
        linguisticSignature: effectiveLinguisticSig,
        tasteGraph: effectiveTasteGraph,
        aestheticDossier: effectiveDossier,
        lenses: input.activeLenses.map((l) => ({
          id: l.id,
          weight: Math.max(0, Math.min(1, Number(l.weight.toFixed(2)))),
          ...(l.mode ? { mode: l.mode } : {}),
        })),
        treatments: input.activeTreatment ? [input.activeTreatment.id] : [],
        paletteMateriality: effectivePalette,
        visualGrammar: effectiveVisualGrammar,
      },
      generation: {
        outputType: input.outputType,
        protocolPreset: input.protocolPresetId,
        template: input.templateId,
        tone: input.tone,
        driftLevel: input.driftLevel,
        creativeMode: derivedLegacyMode,
        compositionalIntent: resolvedCompositionalIntent,
        gatewayPacket,
      },
      governance: {
        privacy: input.privacy,
        memoryWriteback: input.memoryWriteback,
        rawMode: input.rawMode,
        publishApprovalRequired: input.publishApprovalRequired,
      },
    },
  };

  // Preflight validation
  const warnings: string[] = [];
  const blockers: string[] = [];
  const checks: StudioPreflightCheck[] = [];

  const hasPromptOrMedia =
    input.promptText.trim().length > 0 ||
    input.mediaItems.length > 0 ||
    boundAnchors.length > 0 ||
    boundSpecimens.length > 0;

  if (!hasPromptOrMedia) {
    blockers.push('Provide a composition prompt, media artifact, anchor, or specimen before generating.');
    checks.push({
      id: 'chk_input',
      label: 'Composition Input',
      status: 'blocked',
      detail: 'No prompt text, media, anchor, or specimen is staged.',
    });
  } else {
    checks.push({
      id: 'chk_input',
      label: 'Composition Input',
      status: 'ok',
      detail: `${input.promptText.trim().length} chars · ${input.mediaItems.length} media · ${boundSpecimens.length} specimens`,
    });
  }

  // Effort vs Grounding decoupling check
  checks.push({
    id: 'chk_effort_grounding',
    label: 'Effort & Grounding Independence',
    status: 'ok',
    detail: `Effort: ${
      input.effortMode === 'lite' ? 'OUTLINE (Writer Template)' : input.effortMode.toUpperCase()
    } · Grounding: ${
      input.groundingEnabled
        ? `ON (${normalizedSources.join('+')} / ${input.researchDepth})`
        : 'OFF'
    }`,
  });

  // Privacy guard: private anchors/specimens with public privacy setting
  const hasPrivateAssets =
    boundAnchors.some((a) => a.visibility === 'private') ||
    boundSpecimens.some((s) => s.visibility === 'private') ||
    input.mediaItems.some((m) => m.permissions?.publish === false);

  if (input.privacy === 'public' && hasPrivateAssets) {
    warnings.push(
      'Public privacy boundary selected while private anchors, specimens, or non-publishable media are bound. Explicit approval will gate any export/circulation.'
    );
    checks.push({
      id: 'chk_privacy',
      label: 'Privacy Boundary',
      status: 'warning',
      detail: 'Private assets bound to Public session — publish approval gate enforced.',
    });
  } else {
    checks.push({
      id: 'chk_privacy',
      label: 'Privacy Boundary',
      status: 'ok',
      detail:
        input.privacy === 'private'
          ? 'Private by default — never auto-published.'
          : `Audience scope: ${input.privacy.toUpperCase()} (approval gate ${
              input.publishApprovalRequired ? 'active' : 'open'
            }).`,
    });
  }

  if (input.groundingEnabled && input.useMaps && normalizedSources.includes('web')) {
    checks.push({
      id: 'chk_maps',
      label: 'Grounding Dispatch',
      status: 'ok',
      detail: 'Geographic & architectural coordinates will be retrieved prior to web synthesis.',
    });
  }

  if (input.rawMode) {
    checks.push({
      id: 'chk_raw_mode',
      label: 'Raw Mode Override',
      status: 'warning',
      detail: 'Account DNA, Linguistic Signature, and Taste Graph bypassed.',
    });
  }

  if (gatewayPacket.conflicts.length > 0) {
    for (const conflict of gatewayPacket.conflicts) {
      warnings.push(`${conflict.title}: ${conflict.summary}`);
    }
    checks.push({
      id: 'chk_compositional_intent',
      label: 'Compositional Intent & Epistemic Alignment',
      status: 'warning',
      detail: `${gatewayPacket.conflicts.length} directive conflict${
        gatewayPacket.conflicts.length === 1 ? '' : 's'
      } surfaced for review (${gatewayPacket.conflicts.map((c) => c.title).join('; ')})`,
    });
  } else {
    checks.push({
      id: 'chk_compositional_intent',
      label: 'Compositional Intent & Gateway Packet',
      status: 'ok',
      detail: gatewayPacket.isAdaptive
        ? `Adaptive (${gatewayPacket.epistemicPosture.value.label})`
        : `${formatCompositionalIntentShortSummary(resolvedCompositionalIntent)} · ${
            gatewayPacket.epistemicPosture.value.label
          }`,
    });
  }

  // Build Active Instrument Chips
  const activeChips: StudioActiveChip[] = [];

  if (!isCompositionalIntentAdaptiveEmpty(resolvedCompositionalIntent)) {
    activeChips.push({
      id: 'chip_intent',
      label: 'Intent & Form',
      valueLabel: formatCompositionalIntentShortSummary(resolvedCompositionalIntent),
      panelKey: 'intent',
      kind: 'behavior',
      removable: true,
    });
  }

  if (input.groundingEnabled) {
    activeChips.push({
      id: 'chip_grounding',
      label: 'Grounding',
      valueLabel: `${normalizedSources.join('+')} · ${input.researchDepth}`,
      panelKey: 'grounding',
      kind: 'context',
      removable: true,
    });
  }

  if (boundAnchors.length > 0) {
    activeChips.push({
      id: 'chip_anchors',
      label: 'Anchors',
      valueLabel: `${boundAnchors.length} bound`,
      panelKey: 'anchors',
      kind: 'context',
      removable: true,
    });
  }

  if (boundContinuum.length > 0) {
    activeChips.push({
      id: 'chip_continuum',
      label: 'Continuum',
      valueLabel: `${boundContinuum.length} linked`,
      panelKey: 'continuum',
      kind: 'context',
      removable: true,
    });
  }

  if (boundSpecimens.length > 0) {
    activeChips.push({
      id: 'chip_specimens',
      label: 'Specimens',
      valueLabel:
        boundSpecimens.length === 1
          ? boundSpecimens[0].title
          : `${boundSpecimens.length} bound`,
      panelKey: 'specimens',
      kind: 'context',
      removable: true,
    });
  }

  if (input.activeTreatment) {
    activeChips.push({
      id: 'chip_treatment',
      label: 'Treatment',
      valueLabel: input.activeTreatment.name,
      panelKey: 'treatments',
      kind: 'behavior',
      removable: true,
    });
  }

  if (effectiveTailorDna) {
    activeChips.push({
      id: 'chip_dna',
      label: 'Personal Tailor',
      valueLabel: effectiveBrandLikeness ? 'Active (Dual)' : 'Active',
      panelKey: 'dna',
      kind: 'behavior',
      removable: true,
    });
  }

  if (effectiveLinguisticSig) {
    activeChips.push({
      id: 'chip_idiolect',
      label: 'Idiolect',
      valueLabel: 'Voice & phrasing active',
      panelKey: 'dna',
      kind: 'behavior',
      removable: true,
    });
  }

  if (effectiveBrandLikeness) {
    activeChips.push({
      id: 'chip_brand_likeness',
      label: 'Brand Likeness',
      valueLabel: effectiveBrandHouseName || 'House Identity',
      panelKey: 'dna',
      kind: 'behavior',
      removable: true,
    });
  }

  for (const lens of input.activeLenses) {
    const meta = STUDIO_LENS_CATALOG.find((l) => l.id === lens.id);
    const lensTitle = meta ? meta.title.replace(/\s+Lens$/, '') : lens.id;
    const weightPct = Math.round(lens.weight * 100);
    activeChips.push({
      id: `chip_lens_${lens.id}`,
      label: 'Lens',
      valueLabel:
        lens.id === 'biosemiotic' && lens.mode
          ? `${lensTitle} (${lens.mode}) ${weightPct}%`
          : `${lensTitle} ${weightPct}%`,
      panelKey: 'lens',
      kind: 'behavior',
      removable: true,
    });
  }

  if (input.outputType !== 'zine') {
    const outMeta = STUDIO_OUTPUT_TYPE_CATALOG.find((o) => o.id === input.outputType);
    activeChips.push({
      id: 'chip_output_type',
      label: 'Output',
      valueLabel: outMeta?.label || input.outputType,
      panelKey: 'generation',
      kind: 'output',
      removable: true,
    });
  }

  if (input.rawMode) {
    activeChips.push({
      id: 'chip_raw_mode',
      label: 'Raw Mode',
      valueLabel: 'Profile bypassed',
      panelKey: 'governance',
      kind: 'governance',
      removable: true,
    });
  } else if (input.privacy !== 'private') {
    activeChips.push({
      id: 'chip_privacy',
      label: 'Privacy',
      valueLabel: input.privacy,
      panelKey: 'governance',
      kind: 'governance',
      removable: false,
    });
  }

  const outputMeta = STUDIO_OUTPUT_TYPE_CATALOG.find((o) => o.id === input.outputType);
  const lensSummary = input.activeLenses
    .map((l) => {
      const m = STUDIO_LENS_CATALOG.find((item) => item.id === l.id);
      return `${m?.title || l.id} (${Math.round(l.weight * 100)}%${
        l.mode ? `, mode=${l.mode}` : ''
      })`;
    })
    .join('; ');

  const promptAppendixLines: string[] = [
    `[STUDIO SESSION CONFIGURATION]`,
    `Effort Tier: ${
      input.effortMode === 'lite' ? 'OUTLINE MODE (WRITER TEMPLATE)' : input.effortMode.toUpperCase()
    } · Output Target: ${outputMeta?.label || input.outputType}`,
    `Privacy Boundary: ${input.privacy.toUpperCase()} · Writeback Policy: ${input.memoryWriteback}`,
    calibrationSummary.promptDirective,
    effectiveBrandLikeness
      ? `Brand Likeness Overlay: ACTIVE (${effectiveBrandHouseName || 'House Identity'})`
      : `Brand Likeness Overlay: OFF`,
  ];

  if (input.sonicDirectionSummary) {
    promptAppendixLines.push(`Lyria / Sonic Direction: ${input.sonicDirectionSummary}`);
  }
  if (input.editorialLayoutSummary) {
    promptAppendixLines.push(`Editorial Layout: ${input.editorialLayoutSummary}`);
  }
  if (lensSummary) {
    promptAppendixLines.push(`Active Interpretive Lenses: ${lensSummary}`);
  }
  if (boundSpecimens.length > 0) {
    promptAppendixLines.push(
      `Bound Cabinet Specimens: ${boundSpecimens.map((s) => `${s.title} (${s.category})`).join(', ')}`
    );
  }
  if (input.groundingEnabled) {
    promptAppendixLines.push(
      `Research Grounding: Enabled (Sources: ${normalizedSources.join(', ')}; Depth: ${input.researchDepth}; Citations Required: ${
        input.requireCitations ? 'YES' : 'NO'
      })`
    );
  }
  if (addressTags.length > 0) {
    promptAppendixLines.push(`Explicit Canonical References (@): ${addressTags.join(' ')}`);
  }
  if (explicitUserTags.length > 0) {
    promptAppendixLines.push(`Explicit User Semantic Tags (#): ${explicitUserTags.join(' ')}`);
  }
  if (inferredSemanticTags.length > 0) {
    promptAppendixLines.push(
      `Inferred Semantic Associations (Secondary Context): ${inferredSemanticTags.join(' ')}`
    );
  }

  promptAppendixLines.push('');
  promptAppendixLines.push(formatGatewayPacketPromptBlock(gatewayPacket));

  const provenance: StudioSessionProvenance = {
    compiledAt: Date.now(),
    effortMode: input.effortMode,
    outputType: input.outputType,
    privacy: input.privacy,
    groundingEnabled: input.groundingEnabled,
    groundingSources: normalizedSources,
    researchDepth: input.researchDepth,
    activeLenses: config.studio.intelligence.lenses,
    boundAnchorLabels: boundAnchors.map((a) => a.label),
    boundSpecimenLabels: boundSpecimens.map((s) => s.title),
    linkedContinuumTitles: boundContinuum.map((z) => z.title),
    activeTreatmentName: input.activeTreatment?.name || null,
    tailorDnaApplied: effectiveTailorDna,
    brandLikenessApplied: effectiveBrandLikeness,
    brandHouseName: effectiveBrandHouseName || null,
    calibrationMode: calibrationSummary.mode,
    linguisticSignatureApplied: effectiveLinguisticSig,
    addressTags,
    topicTags,
    explicitUserTags,
    inferredSemanticTags,
    ...(input.sonicDirectionSummary ? { sonicDirectionSummary: input.sonicDirectionSummary } : {}),
    ...(input.editorialLayoutSummary ? { editorialLayoutSummary: input.editorialLayoutSummary } : {}),
    compositionalIntent: resolvedCompositionalIntent,
    gatewayPacket,
    protocolPresetName: input.protocolPresetName || null,
    warnings,
  };

  const preflight: StudioPreflightReport = {
    ready: blockers.length === 0,
    warnings,
    blockers,
    checks,
    activeInstrumentCount: activeChips.length,
    resolvedAddressTags,
    resolvedTopicTags: topicTags,
  };

  return {
    config,
    preflight,
    provenance,
    activeChips,
    compositionMode: mapEffortToCompositionMode(input.effortMode),
    gatewayPacket,
    promptAppendix: promptAppendixLines.join('\n'),
  };
}
