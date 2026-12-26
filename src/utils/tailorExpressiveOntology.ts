import type {
  BrandLikenessOverlayConfig,
  ChromaticAdherenceMode,
  CreativeLawEnforcement,
  CustomChromaticTheme,
  ExpressiveDomain,
  ExpressiveStatement,
  TailorAestheticAura,
  TailorBrandLikenessConditioning,
  TailorCalibrationInput,
  TailorCreativeLaw,
  TailorExpressiveOntologyV2,
  TailorInfluenceCalibration,
  TailorInfluencePreset,
  TailorSessionOverrides,
  TailorStudioGuideConfig,
} from '../types';
import { compileChromaticThemeDirective } from '../services/chromaticThemeLibrary';

export const EXPRESSIVE_DOMAIN_LABELS: Record<ExpressiveDomain, string> = {
  houseThesis: 'House Thesis',
  aestheticAura: 'Aesthetic Aura',
  sensoryLanguage: 'Material & Sensory Language',
  perceptualGrammar: 'Visual & Perceptual Grammar',
  narrativeIntelligence: 'Language & Narrative Intelligence',
  semioticRepertoire: 'Semiotic Repertoire',
  brandSignatures: 'Brand Kit & Signatures',
  perceptionIntent: 'Perception Intent',
  creativeBoundaries: 'Creative Boundaries',
  creativeEvolution: 'Creative Evolution',
  custom: 'Custom Domain',
};

export const CREATIVE_LAW_ENFORCEMENT_META: Record<
  CreativeLawEnforcement,
  { label: string; description: string }
> = {
  invariant: {
    label: 'Invariant',
    description: 'Must be preserved whenever the target medium or context applies.',
  },
  preference: {
    label: 'Preference',
    description: 'Should actively shape direction while allowing contextual adaptation.',
  },
  conditional: {
    label: 'Conditional',
    description: 'Applies strictly to specified mediums or creative contexts.',
  },
  exploratory: {
    label: 'Exploratory',
    description: 'Available for deliberate experimentation and tension.',
  },
  refusal: {
    label: 'Refusal',
    description: 'Avoid under defined circumstances or across all outputs.',
  },
};

export const INFLUENCE_PRESET_CONFIGS: Record<
  TailorInfluencePreset,
  {
    label: string;
    description: string;
    conceptualIdentityWeight: number;
    expressiveConventionsWeight: number;
    executionFidelityWeight: number;
    expansionTolerance: number;
    dissonanceDial: number;
  }
> = {
  ambient: {
    label: 'Ambient',
    description:
      'Preserve the underlying Aesthetic Aura while allowing substantial freedom in visual and narrative execution.',
    conceptualIdentityWeight: 85,
    expressiveConventionsWeight: 25,
    executionFidelityWeight: 20,
    expansionTolerance: 82,
    dissonanceDial: 38,
  },
  adaptive: {
    label: 'Adaptive',
    description:
      'Carry recognizable sensibility across mediums while flexing composition, palette, and voice to fit each work.',
    conceptualIdentityWeight: 80,
    expressiveConventionsWeight: 55,
    executionFidelityWeight: 45,
    expansionTolerance: 62,
    dissonanceDial: 30,
  },
  faithful: {
    label: 'Faithful',
    description:
      'Closely honor confirmed Creative Laws, material grammar, and structural conventions.',
    conceptualIdentityWeight: 90,
    expressiveConventionsWeight: 85,
    executionFidelityWeight: 82,
    expansionTolerance: 28,
    dissonanceDial: 14,
  },
  experimental: {
    label: 'Experimental',
    description:
      'Use personal sensibility as a springboard for productive dissonance, counter-references, and deliberate transformation.',
    conceptualIdentityWeight: 75,
    expressiveConventionsWeight: 35,
    executionFidelityWeight: 25,
    expansionTolerance: 90,
    dissonanceDial: 72,
  },
};

export const DEFAULT_INFLUENCE_CALIBRATION: TailorInfluenceCalibration = {
  preset: 'adaptive',
  ...(() => {
    const p = INFLUENCE_PRESET_CONFIGS.adaptive;
    return {
      conceptualIdentityWeight: p.conceptualIdentityWeight,
      expressiveConventionsWeight: p.expressiveConventionsWeight,
      executionFidelityWeight: p.executionFidelityWeight,
      expansionTolerance: p.expansionTolerance,
      dissonanceDial: p.dissonanceDial,
    };
  })(),
  strictAreas: [],
  flexibleRoom: [],
  transformReferences: true,
};

const PLACEHOLDER_TOKENS = new Set([
  '',
  'n/a',
  'na',
  'none',
  'null',
  'undefined',
  '-',
  '--',
  '...',
  'tbd',
  'placeholder',
  'default',
  'example',
]);

/**
 * Guards against empty strings or legacy placeholder defaults ever being treated as confirmed creative preferences.
 */
export function isMeaningfulCreatorValue(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  const lowered = trimmed.toLowerCase();
  if (PLACEHOLDER_TOKENS.has(lowered)) return false;
  if (/^(enter |add |e\.g\.|example:|write your )/i.test(trimmed)) return false;
  return true;
}

export function cleanMeaningfulList(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return Array.from(
      new Set(
        raw
          .map((item) => (typeof item === 'string' ? item.trim() : ''))
          .filter((item) => isMeaningfulCreatorValue(item))
      )
    );
  }
  if (typeof raw === 'string' && isMeaningfulCreatorValue(raw)) {
    return Array.from(
      new Set(
        raw
          .split(/[,;\n]+/)
          .map((s) => s.trim())
          .filter((s) => isMeaningfulCreatorValue(s))
      )
    );
  }
  return [];
}

export function createEmptyAura(): TailorAestheticAura {
  return {
    ambientIdentity: '',
    emotionalAtmosphere: '',
    conceptualAssociations: [],
    perceptualIntention: '',
    aestheticTensions: [],
    whatBreaksAura: [],
  };
}

export function createEmptyExpressiveOntology(): TailorExpressiveOntologyV2 {
  return {
    schemaVersion: 2,
    statements: [],
    aestheticAura: createEmptyAura(),
    sensoryLanguageWriteIn: '',
    perceptualGrammarWriteIn: '',
    narrativeIntelligenceWriteIn: '',
    applyTechnicalMechanics: true,
    culturalPositioning: {
      culturalSynthesis: '',
      ideologicalPositioning: '',
      eraBias: '',
      symbolicMotifs: [],
      recurringThemes: [],
    },
    nearMisses: [],
    costumeTriggers: [],
    antiLogic: [],
    creativeEvolution: {
      deepen: [],
      reduce: [],
      experiment: [],
      refuse: [],
    },
    influenceCalibration: { ...DEFAULT_INFLUENCE_CALIBRATION },
    creativeLaws: [],
  };
}

export function normalizeExpressiveOntology(
  raw?: TailorExpressiveOntologyV2 | null
): TailorExpressiveOntologyV2 {
  const base = createEmptyExpressiveOntology();
  if (!raw) return base;
  return {
    ...base,
    ...raw,
    schemaVersion: 2,
    statements: Array.isArray(raw.statements) ? raw.statements : [],
    aestheticAura: {
      ...createEmptyAura(),
      ...(raw.aestheticAura || {}),
      conceptualAssociations: Array.isArray(raw.aestheticAura?.conceptualAssociations)
        ? raw.aestheticAura.conceptualAssociations
        : [],
      aestheticTensions: Array.isArray(raw.aestheticAura?.aestheticTensions)
        ? raw.aestheticAura.aestheticTensions
        : [],
      whatBreaksAura: Array.isArray(raw.aestheticAura?.whatBreaksAura)
        ? raw.aestheticAura.whatBreaksAura
        : [],
    },
    culturalPositioning: {
      ...base.culturalPositioning,
      ...(raw.culturalPositioning || {}),
      symbolicMotifs: Array.isArray(raw.culturalPositioning?.symbolicMotifs)
        ? raw.culturalPositioning.symbolicMotifs
        : [],
      recurringThemes: Array.isArray(raw.culturalPositioning?.recurringThemes)
        ? raw.culturalPositioning.recurringThemes
        : [],
    },
    nearMisses: Array.isArray(raw.nearMisses) ? raw.nearMisses : [],
    costumeTriggers: Array.isArray(raw.costumeTriggers) ? raw.costumeTriggers : [],
    antiLogic: Array.isArray(raw.antiLogic) ? raw.antiLogic : [],
    creativeEvolution: {
      deepen: Array.isArray(raw.creativeEvolution?.deepen) ? raw.creativeEvolution.deepen : [],
      reduce: Array.isArray(raw.creativeEvolution?.reduce) ? raw.creativeEvolution.reduce : [],
      experiment: Array.isArray(raw.creativeEvolution?.experiment)
        ? raw.creativeEvolution.experiment
        : [],
      refuse: Array.isArray(raw.creativeEvolution?.refuse) ? raw.creativeEvolution.refuse : [],
    },
    influenceCalibration: {
      ...DEFAULT_INFLUENCE_CALIBRATION,
      ...(raw.influenceCalibration || {}),
      strictAreas: Array.isArray(raw.influenceCalibration?.strictAreas)
        ? raw.influenceCalibration.strictAreas
        : [],
      flexibleRoom: Array.isArray(raw.influenceCalibration?.flexibleRoom)
        ? raw.influenceCalibration.flexibleRoom
        : [],
    },
    creativeLaws: Array.isArray(raw.creativeLaws) ? raw.creativeLaws : [],
    ...(raw.legacyPassthrough ? { legacyPassthrough: raw.legacyPassthrough } : {}),
  };
}

export function hasPopulatedAura(aura?: TailorAestheticAura | null): boolean {
  if (!aura) return false;
  return Boolean(
    isMeaningfulCreatorValue(aura.ambientIdentity) ||
      isMeaningfulCreatorValue(aura.emotionalAtmosphere) ||
      isMeaningfulCreatorValue(aura.perceptualIntention) ||
      cleanMeaningfulList(aura.conceptualAssociations).length > 0 ||
      cleanMeaningfulList(aura.aestheticTensions).length > 0 ||
      cleanMeaningfulList(aura.whatBreaksAura).length > 0
  );
}

export function compileAestheticAuraDirective(
  aura?: TailorAestheticAura | null,
  heading: string = 'AESTHETIC AURA'
): string {
  if (!aura || !hasPopulatedAura(aura)) return '';
  const parts: string[] = [];
  if (isMeaningfulCreatorValue(aura.ambientIdentity)) {
    parts.push(`Ambient Identity: ${aura.ambientIdentity.trim()}`);
  }
  if (isMeaningfulCreatorValue(aura.emotionalAtmosphere)) {
    parts.push(`Emotional Atmosphere: ${aura.emotionalAtmosphere.trim()}`);
  }
  const tensions = cleanMeaningfulList(aura.aestheticTensions);
  if (tensions.length > 0) {
    parts.push(`Aesthetic Tensions: ${tensions.join(' · ')}`);
  }
  const associations = cleanMeaningfulList(aura.conceptualAssociations);
  if (associations.length > 0) {
    parts.push(`Conceptual Associations: ${associations.join(', ')}`);
  }
  if (isMeaningfulCreatorValue(aura.perceptualIntention)) {
    parts.push(`Perceptual Intention: ${aura.perceptualIntention.trim()}`);
  }
  const breaks = cleanMeaningfulList(aura.whatBreaksAura);
  if (breaks.length > 0) {
    parts.push(`What Breaks the Aura (Avoid): ${breaks.join('; ')}`);
  }
  return `[${heading} — MEDIUM-INDEPENDENT SENSIBILITY]: ${parts.join('. ')}.`;
}

/**
 * Filters Creative Laws by target medium, context, and scope so laws only govern where applicable.
 */
export function filterApplicableCreativeLaws(
  laws: TailorCreativeLaw[] | undefined,
  options: {
    medium?: string;
    context?: string;
    scope?: 'personal' | 'house';
    includeUnconfirmed?: boolean;
  } = {}
): TailorCreativeLaw[] {
  if (!Array.isArray(laws) || laws.length === 0) return [];
  const targetMedium = options.medium?.trim().toLowerCase();
  const targetContext = options.context?.trim().toLowerCase();

  return laws.filter((law) => {
    if (!isMeaningfulCreatorValue(law.interpretation)) return false;
    if (!options.includeUnconfirmed && !law.creatorConfirmed) return false;
    if (options.scope && law.scope && law.scope !== options.scope) return false;

    const exclusions = (law.applicability?.exclusions || []).map((e) => e.trim().toLowerCase());
    if (targetMedium && exclusions.includes(targetMedium)) return false;
    if (targetContext && exclusions.includes(targetContext)) return false;

    const mediums = (law.applicability?.mediums || []).map((m) => m.trim().toLowerCase()).filter(Boolean);
    if (mediums.length > 0 && targetMedium && !mediums.includes('all') && !mediums.includes(targetMedium)) {
      return false;
    }

    const contexts = (law.applicability?.contexts || []).map((c) => c.trim().toLowerCase()).filter(Boolean);
    if (
      law.enforcement === 'conditional' &&
      contexts.length > 0 &&
      targetContext &&
      !contexts.includes(targetContext)
    ) {
      return false;
    }
    return true;
  });
}

export function compileCreativeLawsDirective(
  laws: TailorCreativeLaw[] | undefined,
  options: {
    medium?: string;
    context?: string;
    scope?: 'personal' | 'house';
    influence?: TailorInfluenceCalibration;
  } = {}
): string {
  const applicable = filterApplicableCreativeLaws(laws, {
    medium: options.medium,
    context: options.context,
    scope: options.scope,
  });
  if (applicable.length === 0) return '';

  const preset = options.influence?.preset || 'adaptive';
  const grouped: Record<CreativeLawEnforcement, string[]> = {
    invariant: [],
    preference: [],
    conditional: [],
    exploratory: [],
    refusal: [],
  };

  for (const law of applicable) {
    // In Ambient mode, keep invariants/refusals/exploratory active while softening rigid preferences
    if (preset === 'ambient' && law.enforcement === 'preference' && (options.influence?.executionFidelityWeight ?? 20) <= 25) {
      grouped.exploratory.push(law.interpretation.trim());
    } else {
      grouped[law.enforcement].push(law.interpretation.trim());
    }
  }

  const lines: string[] = [];
  if (grouped.invariant.length > 0) {
    lines.push(`INVARIANTS (preserve): ${grouped.invariant.join('; ')}`);
  }
  if (grouped.preference.length > 0) {
    lines.push(`PREFERENCES (guide): ${grouped.preference.join('; ')}`);
  }
  if (grouped.conditional.length > 0) {
    lines.push(`CONTEXTUAL RULES: ${grouped.conditional.join('; ')}`);
  }
  if (grouped.exploratory.length > 0) {
    lines.push(`EXPLORATORY DIRECTIONS: ${grouped.exploratory.join('; ')}`);
  }
  if (grouped.refusal.length > 0) {
    lines.push(`REFUSALS (avoid): ${grouped.refusal.join('; ')}`);
  }

  return lines.length > 0 ? `[CREATIVE LAWS]: ${lines.join(' | ')}.` : '';
}

export function compileInfluenceCalibrationDirective(
  influence?: TailorInfluenceCalibration | null
): string {
  if (!influence) return '';
  const presetMeta = INFLUENCE_PRESET_CONFIGS[influence.preset] || INFLUENCE_PRESET_CONFIGS.adaptive;
  const parts = [
    `Posture: ${presetMeta.label} (Conceptual Identity ${influence.conceptualIdentityWeight}%, Expressive Conventions ${influence.expressiveConventionsWeight}%, Execution Fidelity ${influence.executionFidelityWeight}%)`,
    `Elasticity: Expansion Tolerance ${influence.expansionTolerance}%, Productive Dissonance ${influence.dissonanceDial}%`,
  ];
  const strict = cleanMeaningfulList(influence.strictAreas);
  if (strict.length > 0) parts.push(`Strict Areas: ${strict.join(', ')}`);
  const flex = cleanMeaningfulList(influence.flexibleRoom);
  if (flex.length > 0) parts.push(`Flexible Room: ${flex.join(', ')}`);
  if (influence.transformReferences) {
    parts.push('Transform references into original synthesis rather than literal imitation');
  }
  return `[TAILOR INFLUENCE CALIBRATION]: ${parts.join(' · ')}.`;
}

export function compileExpandedBrandLikenessDirective(
  overlay?: BrandLikenessOverlayConfig | null
): string {
  if (!overlay || !overlay.enabled) return '';

  const brandName = String(overlay.brandName || '').trim() || 'HOUSE IDENTITY';
  const cond: TailorBrandLikenessConditioning | undefined = overlay.likenessConditioning;
  const includeKit = overlay.applyBrandKitAssets !== false;

  const likenessParts: string[] = [];
  if (isMeaningfulCreatorValue(overlay.brandThesis)) {
    likenessParts.push(`House Thesis: "${overlay.brandThesis.trim()}"`);
  }
  if (isMeaningfulCreatorValue(cond?.culturalPositioning)) {
    likenessParts.push(`Cultural Positioning: ${cond.culturalPositioning.trim()}`);
  }
  if (isMeaningfulCreatorValue(cond?.authorityPosture)) {
    likenessParts.push(`Authority: ${cond.authorityPosture.trim()}`);
  }
  if (cond?.brandAura && hasPopulatedAura(cond.brandAura)) {
    likenessParts.push(compileAestheticAuraDirective(cond.brandAura, `${brandName} AURA`));
  }
  if (isMeaningfulCreatorValue(cond?.sensoryLanguage)) {
    likenessParts.push(`Material & Sensory Language: ${cond.sensoryLanguage.trim()}`);
  }
  if (isMeaningfulCreatorValue(cond?.perceptualGrammar)) {
    likenessParts.push(`Visual & Perceptual Grammar: ${cond.perceptualGrammar.trim()}`);
  }
  if (isMeaningfulCreatorValue(cond?.narrativeIntelligence)) {
    likenessParts.push(`Language & Narrative Intelligence: ${cond.narrativeIntelligence.trim()}`);
  }
  const motifs = cleanMeaningfulList(cond?.semioticRepertoire?.motifs);
  const symbols = cleanMeaningfulList(cond?.semioticRepertoire?.symbols);
  const lineages = cleanMeaningfulList(cond?.semioticRepertoire?.culturalLineages);
  if (motifs.length > 0 || symbols.length > 0 || lineages.length > 0) {
    likenessParts.push(
      `Semiotic Repertoire: ${[
        motifs.length ? `Motifs (${motifs.join(', ')})` : '',
        symbols.length ? `Symbols (${symbols.join(', ')})` : '',
        lineages.length ? `Lineages (${lineages.join(', ')})` : '',
      ]
        .filter(Boolean)
        .join('; ')}`
    );
  }
  if (isMeaningfulCreatorValue(cond?.audiencePerceptionIntent)) {
    likenessParts.push(`Audience & Perception: ${cond.audiencePerceptionIntent.trim()}`);
  }
  if (isMeaningfulCreatorValue(overlay.houseRules)) {
    likenessParts.push(`Creative Boundaries: ${overlay.houseRules.trim()}`);
  }
  const nearMisses = cleanMeaningfulList(cond?.nearMisses);
  if (nearMisses.length > 0) {
    likenessParts.push(`Brand Near Misses (Avoid): ${nearMisses.join('; ')}`);
  }
  const antiRefs = cleanMeaningfulList(cond?.antiReferences);
  if (antiRefs.length > 0) {
    likenessParts.push(`Anti-References: ${antiRefs.join('; ')}`);
  }
  if (cond?.elasticity?.preset || isMeaningfulCreatorValue(cond?.elasticity?.variationRoom)) {
    likenessParts.push(
      `Expressive Elasticity: ${[
        cond.elasticity.preset ? `${cond.elasticity.preset} posture` : '',
        isMeaningfulCreatorValue(cond.elasticity.variationRoom)
          ? cond.elasticity.variationRoom.trim()
          : '',
      ]
        .filter(Boolean)
        .join(' · ')}`
    );
  }
  const customBrandStatements = (cond?.customStatements || []).filter((s) =>
    isMeaningfulCreatorValue(s.statement)
  );
  if (customBrandStatements.length > 0) {
    likenessParts.push(
      customBrandStatements
        .map(
          (s) =>
            `${s.customDomainLabel || EXPRESSIVE_DOMAIN_LABELS[s.domain]}: ${s.statement.trim()}`
        )
        .join(' · ')
    );
  }

  // Brand Kit assets are cleanly separated and independently toggleable from Brand Likeness conditioning
  const kitParts: string[] = [];
  if (includeKit) {
    if (isMeaningfulCreatorValue(overlay.typographySystem)) {
      kitParts.push(`Typography: ${overlay.typographySystem.trim()}`);
    }
    const swatches = [overlay.primarySwatch, overlay.accentSwatch]
      .filter((s): s is string => isMeaningfulCreatorValue(s))
      .map((s) => s.trim());
    if (swatches.length > 0) {
      kitParts.push(`House Swatches: ${swatches.join(', ')}`);
    }
  }

  const themeDirective = overlay.resolvedChromaticTheme
    ? compileChromaticThemeDirective(overlay.resolvedChromaticTheme, {
        scopeLabel: `${brandName} CHROMATIC THEME`,
        adherenceOverride: overlay.chromaticThemeRef?.adherenceMode,
      })
    : '';

  const blocks: string[] = [];
  blocks.push(
    `[BRAND LIKENESS OVERLAY ACTIVE — ${brandName}]: Enforce house style adherence across prose cadence, visual palette tokens, and editorial framing. ${
      likenessParts.length > 0
        ? likenessParts.join(' · ')
        : 'Apply configured house expressive sensibility.'
    }${
      includeKit && kitParts.length > 0
        ? ` | [BRAND KIT ASSETS ACTIVE]: ${kitParts.join(' · ')}`
        : !includeKit
          ? ' | [BRAND KIT ASSETS OMITTED]: Expressive brand likeness only — do not force logos or literal corporate palette.'
          : ''
    }`
  );
  if (themeDirective) blocks.push(themeDirective);

  return blocks.join('\n');
}

export interface AdaptiveContractOutput {
  auraDirective: string;
  chromaticThemeDirective: string;
  expressiveDomainsDirective: string;
  creativeLawsDirective: string;
  influenceDirective: string;
  sessionOverrideDirective: string;
  negativeNuanceDirective: string;
  combinedExpressiveBlock: string;
  // Additional rich compiled signals for Tailor V2 Dossier & model-agnostic prompt block
  chromaticsDirective?: string;
  sensoryLanguageDirective?: string;
  perceptualGrammarDirective?: string;
  narrativeIntelligenceDirective?: string;
  compiledFieldSummary?: {
    hasAura: boolean;
    hasSensory: boolean;
    hasPerceptual: boolean;
    hasNarrative: boolean;
    hasChromatics: boolean;
    confirmedLawCount: number;
    pendingLawCount: number;
    hasNegativeTaste: boolean;
    hasInfluence: boolean;
    brandLayerSeparated: boolean;
    celestialLayerSeparated: boolean;
  };
}

/**
 * Compiles the Expressive Ontology V2, Custom Chromatic Themes, Creative Laws, Influence Calibration,
 * and Session-Only Overrides into a selective, medium-aware generation contract.
 */
export function compileAdaptiveTailorContract(params: {
  calibration?: TailorCalibrationInput | null;
  guide?: TailorStudioGuideConfig | null;
  resolvedPersonalTheme?: CustomChromaticTheme | null;
  sessionOverrides?: TailorSessionOverrides | null;
  targetMedium?: string;
}): AdaptiveContractOutput {
  const cal = params.calibration || params.guide?.calibration || null;
  const ontology = cal?.expressiveOntology;
  const personalEnabled = params.guide ? Boolean(params.guide.enabled) : Boolean(cal);
  const medium = params.targetMedium || params.guide?.targetMedium || 'zine';
  const sessionOverrides = params.sessionOverrides ?? params.guide?.sessionOverrides ?? null;

  const auraDirective =
    personalEnabled && ontology?.aestheticAura
      ? compileAestheticAuraDirective(ontology.aestheticAura, 'PERSISTENT AESTHETIC AURA')
      : '';

  const personalTheme =
    params.resolvedPersonalTheme ?? params.guide?.resolvedPersonalChromaticTheme ?? null;
  const sessionTheme = sessionOverrides?.resolvedSessionTheme || null;

  // Session Chromatic Theme overrides persistent personal chromatic theme for this run without mutating it
  const activeTheme = sessionTheme || (personalEnabled ? personalTheme : null);
  const activeAdherence: ChromaticAdherenceMode | undefined = sessionTheme
    ? sessionOverrides?.sessionChromaticThemeRef?.adherenceMode || sessionTheme.adherenceMode
    : cal?.chromatics?.activeThemeRef?.adherenceMode || personalTheme?.adherenceMode;

  const chromaticThemeDirective = activeTheme
    ? compileChromaticThemeDirective(activeTheme, {
        scopeLabel: sessionTheme ? 'SESSION CHROMATIC THEME OVERRIDE' : 'TAILOR CHROMATIC THEME',
        adherenceOverride: activeAdherence,
      })
    : '';

  const domainParts: string[] = [];
  const sensoryParts: string[] = [];
  const perceptualParts: string[] = [];
  const narrativeParts: string[] = [];
  const chromaticParts: string[] = [];

  if (personalEnabled) {
    // 1. Chromatics (active theme already captured above; supplement with personal palette calibration)
    const ch = cal?.chromatics;
    if (ch) {
      if (isMeaningfulCreatorValue(ch.paletteAssociation)) {
        chromaticParts.push(`Palette: ${ch.paletteAssociation.trim()}`);
      }
      const favs = cleanMeaningfulList(ch.favoriteColors).slice(0, 8);
      if (favs.length > 0 && !activeTheme) {
        chromaticParts.push(`Anchor Swatches: ${favs.join(', ')}`);
      }
      const rej = cleanMeaningfulList(ch.rejectedColors).slice(0, 6);
      if (rej.length > 0) {
        chromaticParts.push(`Rejected Colors: ${rej.join(', ')}`);
      }
      const tonal: string[] = [];
      if (typeof ch.contrast === 'number') tonal.push(`Contrast ${ch.contrast}/100`);
      if (typeof ch.warmth === 'number') tonal.push(`Warmth ${ch.warmth}/100`);
      if (typeof ch.saturation === 'number') tonal.push(`Saturation ${ch.saturation}/100`);
      if (tonal.length > 0) {
        chromaticParts.push(`Tonal Balance: ${tonal.join(', ')}`);
      }
    }

    // 2. Material & Sensory Language (ontology write-in + materiality + visual vocabulary)
    if (ontology && isMeaningfulCreatorValue(ontology.sensoryLanguageWriteIn)) {
      sensoryParts.push(ontology.sensoryLanguageWriteIn.trim());
    }
    const mats = cleanMeaningfulList(cal?.materiality).slice(0, 10);
    if (mats.length > 0) {
      sensoryParts.push(`Materials: ${mats.join(', ')}`);
    }
    const vocab = cleanMeaningfulList(cal?.visualVocabulary).slice(0, 10);
    if (vocab.length > 0) {
      sensoryParts.push(`Visual References: ${vocab.join(', ')}`);
    }

    // 3. Visual & Perceptual Grammar (ontology write-in + composition structure)
    if (ontology && isMeaningfulCreatorValue(ontology.perceptualGrammarWriteIn)) {
      perceptualParts.push(ontology.perceptualGrammarWriteIn.trim());
    }
    const comp = cal?.composition;
    if (comp) {
      const compBits: string[] = [];
      if (isMeaningfulCreatorValue(comp.layoutPreset)) compBits.push(`Layout ${comp.layoutPreset}`);
      if (isMeaningfulCreatorValue(comp.spacing)) compBits.push(`${comp.spacing} spacing`);
      if (isMeaningfulCreatorValue(comp.imageCadence)) compBits.push(`${comp.imageCadence} cadence`);
      if (typeof comp.symmetry === 'number') compBits.push(`Symmetry ${comp.symmetry}/100`);
      if (typeof comp.density === 'number') compBits.push(`Density ${comp.density}/100`);
      if (typeof comp.imageToTextRatio === 'number') compBits.push(`Image/Text ${comp.imageToTextRatio}%`);
      if (compBits.length > 0) {
        perceptualParts.push(`Spatial Structure: ${compBits.join(' · ')}`);
      }
    }

    // 4. Language & Narrative Intelligence (ontology write-in + register + voice + cultural lineage)
    if (ontology && isMeaningfulCreatorValue(ontology.narrativeIntelligenceWriteIn)) {
      narrativeParts.push(ontology.narrativeIntelligenceWriteIn.trim());
    }
    const regs = cleanMeaningfulList(cal?.narrativeRegister).slice(0, 8);
    if (regs.length > 0) {
      narrativeParts.push(`Registers: ${regs.join(', ')}`);
    }
    const voice = cal?.narrativeVoice;
    if (voice) {
      const voiceBits: string[] = [];
      if (isMeaningfulCreatorValue(voice.archetypePreset)) voiceBits.push(`Archetype: ${voice.archetypePreset}`);
      if (isMeaningfulCreatorValue(voice.perspective)) voiceBits.push(`Perspective: ${voice.perspective.replace(/_/g, ' ')}`);
      if (typeof voice.cadence === 'number') voiceBits.push(`Cadence ${voice.cadence}/100`);
      if (typeof voice.stance === 'number') voiceBits.push(`Stance ${voice.stance}/100`);
      if (typeof voice.lexicalDensity === 'number') voiceBits.push(`Lexical Density ${voice.lexicalDensity}/100`);
      if (typeof voice.rhetoricalHeat === 'number') voiceBits.push(`Rhetorical Heat ${voice.rhetoricalHeat}/100`);
      if (voiceBits.length > 0) {
        narrativeParts.push(`Voice Mechanics: ${voiceBits.join(' · ')}`);
      }
    }
    const lineage = cleanMeaningfulList(cal?.culturalLineage).slice(0, 8);
    if (lineage.length > 0) {
      narrativeParts.push(`Cultural Lineage: ${lineage.join(', ')}`);
    }
    // Only include personal editorialIntent lines that are NOT embedded Brand Apparatus manifests
    if (isMeaningfulCreatorValue(cal?.editorialIntent)) {
      const rawIntent = cal!.editorialIntent!.trim();
      const apparatusSplit = rawIntent.split(/APPARATUS DOSSIER|--- \[MIMI APPARATUS/i)[0]?.trim();
      if (isMeaningfulCreatorValue(apparatusSplit)) {
        narrativeParts.push(`Editorial Intent: ${apparatusSplit}`);
      }
    }

    if (sensoryParts.length > 0) {
      domainParts.push(`Material & Sensory Language: ${sensoryParts.join(' · ')}`);
    }
    if (perceptualParts.length > 0) {
      domainParts.push(`Visual & Perceptual Grammar: ${perceptualParts.join(' · ')}`);
    }
    if (narrativeParts.length > 0) {
      domainParts.push(`Language & Narrative Intelligence: ${narrativeParts.join(' · ')}`);
    }

    if (ontology) {
      if (isMeaningfulCreatorValue(ontology.culturalPositioning?.culturalSynthesis)) {
        domainParts.push(
          `Cultural Synthesis: ${ontology.culturalPositioning.culturalSynthesis.trim()}`
        );
      }
      if (isMeaningfulCreatorValue(ontology.culturalPositioning?.ideologicalPositioning)) {
        domainParts.push(
          `Ideological Positioning: ${ontology.culturalPositioning.ideologicalPositioning.trim()}`
        );
      }
      if (isMeaningfulCreatorValue(ontology.culturalPositioning?.eraBias)) {
        domainParts.push(`Era Bias: ${ontology.culturalPositioning.eraBias.trim()}`);
      }
      const motifs = cleanMeaningfulList(ontology.culturalPositioning?.symbolicMotifs);
      if (motifs.length > 0) domainParts.push(`Symbolic Motifs: ${motifs.join(', ')}`);

      const evo = ontology.creativeEvolution;
      if (evo) {
        const evoBits = [
          cleanMeaningfulList(evo.deepen).length
            ? `Deepen (${cleanMeaningfulList(evo.deepen).join(', ')})`
            : '',
          cleanMeaningfulList(evo.reduce).length
            ? `Reduce (${cleanMeaningfulList(evo.reduce).join(', ')})`
            : '',
          cleanMeaningfulList(evo.experiment).length
            ? `Experiment (${cleanMeaningfulList(evo.experiment).join(', ')})`
            : '',
          cleanMeaningfulList(evo.refuse).length
            ? `Refuse (${cleanMeaningfulList(evo.refuse).join(', ')})`
            : '',
        ].filter(Boolean);
        if (evoBits.length > 0) domainParts.push(`Creative Evolution: ${evoBits.join('; ')}`);
      }

      // Only compile explicitly confirmed personal statements into the active contract
      const customStatements = (ontology.statements || []).filter(
        (s) => s.scope === 'personal' && s.creatorConfirmed !== false && isMeaningfulCreatorValue(s.statement)
      );
      for (const stmt of customStatements) {
        const lbl =
          stmt.domain === 'custom' && isMeaningfulCreatorValue(stmt.customDomainLabel)
            ? stmt.customDomainLabel.trim()
            : EXPRESSIVE_DOMAIN_LABELS[stmt.domain];
        domainParts.push(`${lbl}: ${stmt.statement.trim()}`);
      }
    }
  }

  const chromaticsDirective =
    chromaticParts.length > 0 ? `[CHROMATIC PROFILE]: ${chromaticParts.join(' · ')}.` : '';
  const sensoryLanguageDirective =
    sensoryParts.length > 0 ? `[MATERIAL & SENSORY]: ${sensoryParts.join(' · ')}.` : '';
  const perceptualGrammarDirective =
    perceptualParts.length > 0 ? `[PERCEPTUAL GRAMMAR]: ${perceptualParts.join(' · ')}.` : '';
  const narrativeIntelligenceDirective =
    narrativeParts.length > 0 ? `[NARRATIVE INTELLIGENCE]: ${narrativeParts.join(' · ')}.` : '';

  const expressiveDomainsDirective =
    domainParts.length > 0 ? `[EXPRESSIVE ONTOLOGY]: ${domainParts.join(' · ')}.` : '';

  const allPersonalLaws = (ontology?.creativeLaws || []).filter(
    (l) => (!l.scope || l.scope === 'personal') && isMeaningfulCreatorValue(l.interpretation)
  );
  const confirmedLawCount = allPersonalLaws.filter((l) => l.creatorConfirmed).length;
  const pendingLawCount = allPersonalLaws.filter((l) => !l.creatorConfirmed).length;

  const creativeLawsDirective = personalEnabled
    ? compileCreativeLawsDirective(ontology?.creativeLaws, {
        medium,
        scope: 'personal',
        influence: ontology?.influenceCalibration,
      })
    : '';

  const influenceDirective =
    personalEnabled && ontology?.influenceCalibration
      ? compileInfluenceCalibrationDirective(ontology.influenceCalibration)
      : '';

  const negParts: string[] = [];
  if (personalEnabled) {
    const boundaries = cleanMeaningfulList(cal?.creativeBoundaries);
    if (boundaries.length > 0) {
      negParts.push(`Creative Boundaries: ${boundaries.join('; ')}`);
    }
    if (ontology) {
      const nearMisses = cleanMeaningfulList(ontology.nearMisses);
      if (nearMisses.length > 0) negParts.push(`Near Misses (almost right, but avoid): ${nearMisses.join('; ')}`);
      const costumes = cleanMeaningfulList(ontology.costumeTriggers);
      if (costumes.length > 0) negParts.push(`Costume Triggers (avoid pastiche): ${costumes.join('; ')}`);
      const antiLogic = cleanMeaningfulList(ontology.antiLogic);
      if (antiLogic.length > 0) negParts.push(`Anti-Logic: ${antiLogic.join('; ')}`);
    }
  }
  const negativeNuanceDirective =
    negParts.length > 0 ? `[NEGATIVE TASTE]: ${negParts.join(' · ')}.` : '';

  const sessionAuraText = isMeaningfulCreatorValue(sessionOverrides?.sessionAura)
    ? sessionOverrides.sessionAura.trim()
    : '';
  const sessionOverrideDirective = sessionAuraText
    ? `[SESSION AURA OVERRIDE — TEMPORARY FOR THIS WORK ONLY]: ${sessionAuraText}. Honor this session direction even where it intentionally departs from the persistent Tailor baseline.`
    : '';

  // Note: Brand Likeness, Brand Kit assets, and Celestial Calibration are STRICTLY kept out of the Personal Tailor contract
  const combinedExpressiveBlock = [
    auraDirective,
    sessionOverrideDirective,
    chromaticThemeDirective || chromaticsDirective,
    expressiveDomainsDirective,
    creativeLawsDirective,
    negativeNuanceDirective,
    influenceDirective,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    auraDirective,
    chromaticThemeDirective,
    expressiveDomainsDirective,
    creativeLawsDirective,
    influenceDirective,
    sessionOverrideDirective,
    negativeNuanceDirective,
    combinedExpressiveBlock,
    chromaticsDirective,
    sensoryLanguageDirective,
    perceptualGrammarDirective,
    narrativeIntelligenceDirective,
    compiledFieldSummary: {
      hasAura: Boolean(auraDirective),
      hasSensory: sensoryParts.length > 0,
      hasPerceptual: perceptualParts.length > 0,
      hasNarrative: narrativeParts.length > 0,
      hasChromatics: Boolean(chromaticThemeDirective || chromaticsDirective),
      confirmedLawCount,
      pendingLawCount,
      hasNegativeTaste: negParts.length > 0,
      hasInfluence: Boolean(influenceDirective),
      brandLayerSeparated: true,
      celestialLayerSeparated: true,
    },
  };
}

// =============================================================================
// BACKWARD-COMPATIBLE LEGACY MIGRATION & CANONICAL V2 ROUND-TRIP PROJECTION
// =============================================================================

export interface LegacyTailorImportResult {
  calibration: Partial<TailorCalibrationInput>;
  expressiveOntology: TailorExpressiveOntologyV2;
  importedFieldCount: number;
  skippedEmptyFields: string[];
  importedThemes: CustomChromaticTheme[];
}

/**
 * Migrates a legacy `tailor_logic_Personal` JSON export (or canonical V2 JSON export) into TailorCalibrationInput + ExpressiveOntologyV2.
 * Strict epistemic rule: Blank legacy fields or placeholder defaults NEVER become inferred or confirmed preferences.
 */
export function importLegacyTailorLogic(
  rawInput: Record<string, unknown>,
  now: number = Date.now()
): LegacyTailorImportResult {
  const skippedEmptyFields: string[] = [];
  let importedFieldCount = 0;

  // Support both canonical V2 export wrapper and flat legacy JSON
  const root: Record<string, unknown> =
    rawInput && typeof rawInput === 'object'
      ? (rawInput.calibration as Record<string, unknown>) ||
        (rawInput.sourceMaterial as Record<string, unknown>) ||
        rawInput
      : {};

  // If this is already a canonical V2 export with expressiveOntology, hydrate cleanly
  const existingV2 =
    (rawInput.expressiveOntology as TailorExpressiveOntologyV2 | undefined) ||
    (root.expressiveOntology as TailorExpressiveOntologyV2 | undefined);
  const ontology = normalizeExpressiveOntology(existingV2);
  const calibration: Partial<TailorCalibrationInput> = {};

  const recordString = (
    key: string,
    value: unknown,
    apply: (clean: string) => void
  ) => {
    if (value === undefined) return;
    if (isMeaningfulCreatorValue(value)) {
      apply(value.trim());
      importedFieldCount++;
    } else {
      skippedEmptyFields.push(key);
    }
  };

  const recordList = (
    key: string,
    value: unknown,
    apply: (clean: string[]) => void
  ) => {
    if (value === undefined) return;
    const cleaned = cleanMeaningfulList(value);
    if (cleaned.length > 0) {
      apply(cleaned);
      importedFieldCount++;
    } else {
      skippedEmptyFields.push(key);
    }
  };

  // Core personal axes
  recordList('visualVocabulary', root.visualVocabulary ?? root.aestheticVocabulary, (v) => {
    calibration.visualVocabulary = v;
  });
  recordList('materiality', root.materiality ?? root.physicalMateriality, (v) => {
    calibration.materiality = v;
  });
  recordList('culturalLineage', root.culturalLineage ?? root.culturalReferences, (v) => {
    calibration.culturalLineage = v;
  });
  recordList('narrativeRegister', root.narrativeRegister ?? root.voiceTone, (v) => {
    calibration.narrativeRegister = v;
  });
  recordList('creativeBoundaries', root.creativeBoundaries ?? root.exclusions ?? root.forbiddenVocabulary, (v) => {
    calibration.creativeBoundaries = v;
  });
  recordString('editorialIntent', root.editorialIntent ?? root.perceptionGoals, (v) => {
    calibration.editorialIntent = v;
  });

  // Cultural positioning & symbolism
  const cp = ontology.culturalPositioning!;
  recordString('culturalSynthesis', root.culturalSynthesis, (v) => {
    cp.culturalSynthesis = v;
  });
  recordString('ideologicalPositioning', root.ideologicalPositioning, (v) => {
    cp.ideologicalPositioning = v;
  });
  recordString('eraBias', root.eraBias, (v) => {
    cp.eraBias = v;
  });
  recordList('symbolicMotifs', root.symbolicMotifs, (v) => {
    cp.symbolicMotifs = v;
  });
  recordList('recurringThemes', root.recurringThemes, (v) => {
    cp.recurringThemes = v;
  });

  // Aesthetic Aura mapping from legacy atmosphere / perception fields
  const aura = ontology.aestheticAura!;
  recordString('ambientIdentity', root.ambientIdentity ?? root.aestheticIdentity, (v) => {
    aura.ambientIdentity = v;
  });
  recordString('emotionalAtmosphere', root.emotionalAtmosphere ?? root.emotionalTemperature, (v) => {
    aura.emotionalAtmosphere = v;
  });
  recordString('perceptualIntention', root.perceptualIntention ?? root.desiredImpressions, (v) => {
    aura.perceptualIntention = v;
  });
  recordList('aestheticTensions', root.aestheticTensions, (v) => {
    aura.aestheticTensions = v;
  });
  recordList('conceptualAssociations', root.conceptualAssociations, (v) => {
    aura.conceptualAssociations = v;
  });
  recordList('whatBreaksAura', root.whatBreaksAura, (v) => {
    aura.whatBreaksAura = v;
  });

  // Expanded domain write-ins
  recordString('sensoryLanguageWriteIn', root.sensoryLanguageWriteIn ?? root.sensoryLanguage, (v) => {
    ontology.sensoryLanguageWriteIn = v;
  });
  recordString('perceptualGrammarWriteIn', root.perceptualGrammarWriteIn ?? root.perceptualGrammar, (v) => {
    ontology.perceptualGrammarWriteIn = v;
  });
  recordString('narrativeIntelligenceWriteIn', root.narrativeIntelligenceWriteIn ?? root.narrativeIntelligence, (v) => {
    ontology.narrativeIntelligenceWriteIn = v;
  });

  // Negative taste nuance
  recordList('nearMisses', root.nearMisses, (v) => {
    ontology.nearMisses = v;
  });
  recordList('costumeTriggers', root.costumeTriggers, (v) => {
    ontology.costumeTriggers = v;
  });
  recordList('antiLogic', root.antiLogic ?? root.aestheticRefusals, (v) => {
    ontology.antiLogic = v;
  });

  // Creative Evolution
  const evoRaw = (root.creativeEvolution as Record<string, unknown>) || root;
  const evo = ontology.creativeEvolution!;
  recordList('deepen', evoRaw.deepen, (v) => {
    evo.deepen = v;
  });
  recordList('reduce', evoRaw.reduce, (v) => {
    evo.reduce = v;
  });
  recordList('experiment', evoRaw.experiment, (v) => {
    evo.experiment = v;
  });
  recordList('refuse', evoRaw.refuse, (v) => {
    evo.refuse = v;
  });

  // Elasticity & Influence Calibration
  const infl = ontology.influenceCalibration!;
  recordList('strictAreas', root.strictAreas, (v) => {
    infl.strictAreas = v;
  });
  recordList('flexibleRoom', root.flexibleRoom, (v) => {
    infl.flexibleRoom = v;
  });
  if (typeof root.transformReferences === 'boolean') {
    infl.transformReferences = root.transformReferences;
    importedFieldCount++;
  }
  if (typeof root.expansionTolerance === 'number' && Number.isFinite(root.expansionTolerance)) {
    infl.expansionTolerance = Math.max(0, Math.min(100, root.expansionTolerance));
    importedFieldCount++;
  }
  const dissonanceRaw = root.dissonance ?? root.dissonanceDial;
  if (typeof dissonanceRaw === 'number' && Number.isFinite(dissonanceRaw)) {
    infl.dissonanceDial = Math.max(0, Math.min(100, dissonanceRaw));
    importedFieldCount++;
  }

  // Brand Identity preservation (independent of Personal Tailor)
  if (root.brandIdentity && typeof root.brandIdentity === 'object') {
    const rawBrand = root.brandIdentity as Record<string, unknown>;
    const brandIdentity: NonNullable<TailorCalibrationInput['brandIdentity']> = {};
    recordString('brandIdentity.brandName', rawBrand.brandName, (v) => {
      brandIdentity.brandName = v;
    });
    recordString('brandIdentity.brandThesis', rawBrand.brandThesis, (v) => {
      brandIdentity.brandThesis = v;
    });
    recordString('brandIdentity.houseRules', rawBrand.houseRules, (v) => {
      brandIdentity.houseRules = v;
    });
    recordString('brandIdentity.typographySystem', rawBrand.typographySystem, (v) => {
      brandIdentity.typographySystem = v;
    });
    recordString('brandIdentity.primarySwatch', rawBrand.primarySwatch, (v) => {
      brandIdentity.primarySwatch = v;
    });
    recordString('brandIdentity.accentSwatch', rawBrand.accentSwatch, (v) => {
      brandIdentity.accentSwatch = v;
    });
    if (typeof rawBrand.applyBrandKitAssets === 'boolean') {
      brandIdentity.applyBrandKitAssets = rawBrand.applyBrandKitAssets;
    }
    if (rawBrand.likenessConditioning && typeof rawBrand.likenessConditioning === 'object') {
      brandIdentity.likenessConditioning =
        rawBrand.likenessConditioning as TailorBrandLikenessConditioning;
      importedFieldCount++;
    }
    if (Object.keys(brandIdentity).length > 0) {
      calibration.brandIdentity = brandIdentity;
    }
  }

  // Preserve custom statements & unmapped meaningful legacy fields for lossless round-trip
  const handledKeys = new Set([
    'calibration',
    'sourceMaterial',
    'expressiveOntology',
    'chromaticThemes',
    'canonicalLayers',
    'schemaVersion',
    'exportedAt',
    'visualVocabulary',
    'aestheticVocabulary',
    'materiality',
    'physicalMateriality',
    'culturalLineage',
    'culturalReferences',
    'narrativeRegister',
    'voiceTone',
    'creativeBoundaries',
    'exclusions',
    'forbiddenVocabulary',
    'editorialIntent',
    'perceptionGoals',
    'culturalSynthesis',
    'ideologicalPositioning',
    'eraBias',
    'symbolicMotifs',
    'recurringThemes',
    'ambientIdentity',
    'aestheticIdentity',
    'emotionalAtmosphere',
    'emotionalTemperature',
    'perceptualIntention',
    'desiredImpressions',
    'aestheticTensions',
    'conceptualAssociations',
    'whatBreaksAura',
    'sensoryLanguageWriteIn',
    'sensoryLanguage',
    'perceptualGrammarWriteIn',
    'perceptualGrammar',
    'narrativeIntelligenceWriteIn',
    'narrativeIntelligence',
    'nearMisses',
    'costumeTriggers',
    'antiLogic',
    'aestheticRefusals',
    'creativeEvolution',
    'deepen',
    'reduce',
    'experiment',
    'refuse',
    'strictAreas',
    'flexibleRoom',
    'transformReferences',
    'expansionTolerance',
    'dissonance',
    'dissonanceDial',
    'brandIdentity',
    'chromatics',
    'composition',
    'detailing',
    'editorialFrequency',
    'editorialPresentation',
    'narrativeVoice',
    'celestialProfile',
    'commencerSlots',
  ]);

  const passthrough: Record<string, unknown> = { ...(ontology.legacyPassthrough || {}) };
  for (const [key, val] of Object.entries(root)) {
    if (handledKeys.has(key)) continue;
    if (typeof val === 'string') {
      if (isMeaningfulCreatorValue(val)) {
        passthrough[key] = val.trim();
        importedFieldCount++;
      } else {
        skippedEmptyFields.push(key);
      }
    } else if (Array.isArray(val)) {
      const cleaned = cleanMeaningfulList(val);
      if (cleaned.length > 0) {
        passthrough[key] = cleaned;
        importedFieldCount++;
      } else {
        skippedEmptyFields.push(key);
      }
    } else if (val !== null && val !== undefined && typeof val !== 'object') {
      passthrough[key] = val;
      importedFieldCount++;
    }
  }
  if (Object.keys(passthrough).length > 0) {
    ontology.legacyPassthrough = passthrough;
  }

  // Carry chromatics / composition if present in full calibration export
  if (root.chromatics && typeof root.chromatics === 'object') {
    calibration.chromatics = root.chromatics as TailorCalibrationInput['chromatics'];
  }
  if (root.composition && typeof root.composition === 'object') {
    calibration.composition = root.composition as TailorCalibrationInput['composition'];
  }

  calibration.expressiveOntology = ontology;

  const importedThemes: CustomChromaticTheme[] = Array.isArray(rawInput.chromaticThemes)
    ? (rawInput.chromaticThemes as CustomChromaticTheme[]).filter(
        (t) => Boolean(t && typeof t.id === 'string' && isMeaningfulCreatorValue(t.name))
      )
    : [];

  // Record explicit provenance statement for non-empty imported custom entries without fabricating unstated laws
  if (importedFieldCount > 0 && ontology.statements.length === 0 && isMeaningfulCreatorValue(aura.ambientIdentity)) {
    ontology.statements.push({
      id: `stmt_import_${now.toString(36)}`,
      domain: 'aestheticAura',
      statement: aura.ambientIdentity,
      scope: 'personal',
      evidenceRefs: ['legacy_tailor_import'],
      creatorConfirmed: true,
      updatedAt: now,
    });
  }

  return {
    calibration,
    expressiveOntology: ontology,
    importedFieldCount,
    skippedEmptyFields,
    importedThemes,
  };
}

/**
 * Exports the canonical V2 Tailor profile preserving all 8 canonical profile layers,
 * custom expressive domains, referenced chromatic themes, and legacy round-trip compatibility.
 */
export function exportTailorV2CanonicalProfile(
  calibration: TailorCalibrationInput,
  themes: CustomChromaticTheme[] = []
): Record<string, unknown> {
  const ontology = normalizeExpressiveOntology(calibration.expressiveOntology);
  const referencedThemeIds = new Set(
    [
      calibration.chromatics?.activeThemeRef?.themeId,
      calibration.brandIdentity?.chromaticThemeRef?.themeId,
    ].filter(Boolean) as string[]
  );
  const referencedThemes = themes.filter((t) => referencedThemeIds.has(t.id));

  return {
    schemaVersion: 2,
    format: 'mimi.tailor.canonical.v2',
    exportedAt: new Date().toISOString(),
    // Eight canonical profile layers preserved cleanly
    canonicalLayers: {
      layer1_sourceMaterial: {
        statements: ontology.statements,
        aestheticAura: ontology.aestheticAura,
        sensoryLanguageWriteIn: ontology.sensoryLanguageWriteIn,
        perceptualGrammarWriteIn: ontology.perceptualGrammarWriteIn,
        narrativeIntelligenceWriteIn: ontology.narrativeIntelligenceWriteIn,
        editorialIntent: calibration.editorialIntent,
      },
      layer2_evidenceProvenance: {
        commencerSlotCount: calibration.commencerSlots?.length || 0,
        referencedChromaticThemes: referencedThemes.map((t) => ({
          id: t.id,
          canonicalRef: t.canonicalRef,
          version: t.version,
          sourceKind: t.sourceKind,
        })),
      },
      layer3_compiledProfile: {
        visualVocabulary: calibration.visualVocabulary,
        materiality: calibration.materiality,
        culturalLineage: calibration.culturalLineage,
        narrativeRegister: calibration.narrativeRegister,
        culturalPositioning: ontology.culturalPositioning,
      },
      layer4_creativeLaws: ontology.creativeLaws || [],
      layer5_influenceCalibration: ontology.influenceCalibration,
      layer6_negativeTasteAndEvolution: {
        creativeBoundaries: calibration.creativeBoundaries,
        nearMisses: ontology.nearMisses,
        costumeTriggers: ontology.costumeTriggers,
        antiLogic: ontology.antiLogic,
        creativeEvolution: ontology.creativeEvolution,
      },
      layer7_brandSeparation: {
        brandLikeness: calibration.brandIdentity?.likenessConditioning || null,
        brandKit: {
          brandName: calibration.brandIdentity?.brandName,
          typographySystem: calibration.brandIdentity?.typographySystem,
          primarySwatch: calibration.brandIdentity?.primarySwatch,
          accentSwatch: calibration.brandIdentity?.accentSwatch,
          chromaticThemeRef: calibration.brandIdentity?.chromaticThemeRef || null,
          applyBrandKitAssets: calibration.brandIdentity?.applyBrandKitAssets ?? true,
        },
      },
      layer8_generationContract: compileAdaptiveTailorContract({
        calibration,
        resolvedPersonalTheme: referencedThemes.find(
          (t) => t.id === calibration.chromatics?.activeThemeRef?.themeId
        ),
      }),
    },
    calibration,
    expressiveOntology: ontology,
    chromaticThemes: referencedThemes,
    ...(ontology.legacyPassthrough || {}),
  };
}

function mergeDistinctProse(existing: string | undefined, incoming: string | undefined): string {
  const prev = (existing || '').trim();
  const next = (incoming || '').trim();
  if (!isMeaningfulCreatorValue(next)) return prev;
  if (!isMeaningfulCreatorValue(prev)) return next;
  if (prev.toLowerCase().includes(next.toLowerCase())) return prev;
  if (next.toLowerCase().includes(prev.toLowerCase())) return next;
  const sep = /[.!?]$/.test(prev) ? ' ' : '. ';
  return `${prev}${sep}${next}`;
}

function mergeDistinctList(existing: string[] | undefined, incoming: string[] | undefined, limit: number): string[] {
  const prev = cleanMeaningfulList(existing || []);
  const next = cleanMeaningfulList(incoming || []);
  const seen = new Set(prev.map((s) => s.toLowerCase()));
  const combined = [...prev];
  for (const item of next) {
    const key = item.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      combined.push(item);
    }
  }
  return combined.slice(0, limit);
}

/**
 * Applies Commencer personal taste formulation onto Tailor's Expressive Ontology V2
 * in either 'replace' (Apply as Baseline) or 'merge' (Additive Merge into Current Profile) mode.
 * Preserves existing creative laws, influence posture, evolution controls, and legacy passthrough.
 */
export function mergeExpressiveOntologyFromCommencer(params: {
  currentOntology?: TailorExpressiveOntologyV2;
  proposedAura?: Partial<TailorAestheticAura>;
  proposedWriteIns?: {
    sensoryLanguageWriteIn?: string;
    perceptualGrammarWriteIn?: string;
    narrativeIntelligenceWriteIn?: string;
  };
  evidenceRefs?: string[];
  mode: 'replace' | 'merge';
}): TailorExpressiveOntologyV2 {
  const { currentOntology, proposedAura, proposedWriteIns, evidenceRefs = [], mode } = params;
  const base = normalizeExpressiveOntology(currentOntology);
  const prevAura = base.aestheticAura || createEmptyAura();
  const nextAuraInput = proposedAura || {};

  const resolvedAura: TailorAestheticAura =
    mode === 'replace'
      ? {
          ambientIdentity: isMeaningfulCreatorValue(nextAuraInput.ambientIdentity)
            ? nextAuraInput.ambientIdentity.trim()
            : prevAura.ambientIdentity,
          emotionalAtmosphere: isMeaningfulCreatorValue(nextAuraInput.emotionalAtmosphere)
            ? nextAuraInput.emotionalAtmosphere.trim()
            : prevAura.emotionalAtmosphere,
          perceptualIntention: isMeaningfulCreatorValue(nextAuraInput.perceptualIntention)
            ? nextAuraInput.perceptualIntention.trim()
            : prevAura.perceptualIntention,
          conceptualAssociations:
            cleanMeaningfulList(nextAuraInput.conceptualAssociations).length > 0
              ? cleanMeaningfulList(nextAuraInput.conceptualAssociations).slice(0, 8)
              : prevAura.conceptualAssociations,
          aestheticTensions:
            cleanMeaningfulList(nextAuraInput.aestheticTensions).length > 0
              ? cleanMeaningfulList(nextAuraInput.aestheticTensions).slice(0, 6)
              : prevAura.aestheticTensions,
          whatBreaksAura:
            cleanMeaningfulList(nextAuraInput.whatBreaksAura).length > 0
              ? cleanMeaningfulList(nextAuraInput.whatBreaksAura).slice(0, 6)
              : prevAura.whatBreaksAura,
        }
      : {
          ambientIdentity: mergeDistinctProse(
            prevAura.ambientIdentity,
            nextAuraInput.ambientIdentity
          ),
          emotionalAtmosphere: mergeDistinctProse(
            prevAura.emotionalAtmosphere,
            nextAuraInput.emotionalAtmosphere
          ),
          perceptualIntention: mergeDistinctProse(
            prevAura.perceptualIntention,
            nextAuraInput.perceptualIntention
          ),
          conceptualAssociations: mergeDistinctList(
            prevAura.conceptualAssociations,
            nextAuraInput.conceptualAssociations,
            10
          ),
          aestheticTensions: mergeDistinctList(
            prevAura.aestheticTensions,
            nextAuraInput.aestheticTensions,
            8
          ),
          whatBreaksAura: mergeDistinctList(
            prevAura.whatBreaksAura,
            nextAuraInput.whatBreaksAura,
            8
          ),
        };

  const resolvedSensory =
    mode === 'replace'
      ? isMeaningfulCreatorValue(proposedWriteIns?.sensoryLanguageWriteIn)
        ? proposedWriteIns!.sensoryLanguageWriteIn!.trim()
        : base.sensoryLanguageWriteIn
      : mergeDistinctProse(base.sensoryLanguageWriteIn, proposedWriteIns?.sensoryLanguageWriteIn);

  const resolvedPerceptual =
    mode === 'replace'
      ? isMeaningfulCreatorValue(proposedWriteIns?.perceptualGrammarWriteIn)
        ? proposedWriteIns!.perceptualGrammarWriteIn!.trim()
        : base.perceptualGrammarWriteIn
      : mergeDistinctProse(
          base.perceptualGrammarWriteIn,
          proposedWriteIns?.perceptualGrammarWriteIn
        );

  const resolvedNarrative =
    mode === 'replace'
      ? isMeaningfulCreatorValue(proposedWriteIns?.narrativeIntelligenceWriteIn)
        ? proposedWriteIns!.narrativeIntelligenceWriteIn!.trim()
        : base.narrativeIntelligenceWriteIn
      : mergeDistinctProse(
          base.narrativeIntelligenceWriteIn,
          proposedWriteIns?.narrativeIntelligenceWriteIn
        );

  const now = Date.now();
  const refs = evidenceRefs.length > 0 ? evidenceRefs : ['commencer_contact_sheet'];
  const existingStatements = (base.statements || []).filter(
    (s) => !(mode === 'replace' && s.id.startsWith('stmt_commencer_'))
  );

  const newStatements: ExpressiveStatement[] = [];
  if (isMeaningfulCreatorValue(nextAuraInput.ambientIdentity)) {
    newStatements.push({
      id: `stmt_commencer_aura_${now.toString(36)}`,
      domain: 'aestheticAura',
      statement: nextAuraInput.ambientIdentity.trim(),
      scope: 'personal',
      evidenceRefs: refs,
      creatorConfirmed: true,
      updatedAt: now,
    });
  }
  if (isMeaningfulCreatorValue(proposedWriteIns?.sensoryLanguageWriteIn)) {
    newStatements.push({
      id: `stmt_commencer_sensory_${now.toString(36)}`,
      domain: 'sensoryLanguage',
      statement: proposedWriteIns!.sensoryLanguageWriteIn!.trim(),
      scope: 'personal',
      evidenceRefs: refs,
      creatorConfirmed: true,
      updatedAt: now,
    });
  }
  if (isMeaningfulCreatorValue(proposedWriteIns?.perceptualGrammarWriteIn)) {
    newStatements.push({
      id: `stmt_commencer_perceptual_${now.toString(36)}`,
      domain: 'perceptualGrammar',
      statement: proposedWriteIns!.perceptualGrammarWriteIn!.trim(),
      scope: 'personal',
      evidenceRefs: refs,
      creatorConfirmed: true,
      updatedAt: now,
    });
  }

  return {
    ...base,
    aestheticAura: resolvedAura,
    sensoryLanguageWriteIn: resolvedSensory || undefined,
    perceptualGrammarWriteIn: resolvedPerceptual || undefined,
    narrativeIntelligenceWriteIn: resolvedNarrative || undefined,
    statements: [...existingStatements, ...newStatements],
  };
}

