import {
  compileNarrativeVoiceDirective,
  normalizeNarrativeVoice,
} from './narrativeVoiceCalibrator';
import {
  compileAdaptiveTailorContract,
  compileExpandedBrandLikenessDirective,
  normalizeExpressiveOntology,
} from './tailorExpressiveOntology';
import { enrichSemioticTouchpointsWithGroundingLinks } from './semioticGrounding';
import { compileCompositionSubjectDirective } from './preGenPromptAutocomplete';
import {
  compileHouseStyleLanes,
  describeHexAsPlainColor,
  type HouseStyleLanes,
} from './tailorHouseStyle';
import {
  Anchor,
  AspectRatio,
  CelestialCalibrationPlate,
  CelestialInput,
  ClinicalAuditReport,
  CliqueRole,
  CollectionAnalysisReport,
  ImageSize,
  MirrorReading,
  PocketFolder,
  PocketItem,
  PublicationStatus,
  RefractionAnalyticalLens,
  RefractionScope,
  ResearchFinding,
  SemioticTouchpointObject,
  SemioticTouchpointsPlate,
  SpecimenRecord,
  StyleDNA,
  TailorAestheticAura,
  TailorAestheticDetailing,
  TailorCalibrationInput,
  TailorStudioGuideConfig,
  CommencerAnalysisResult,
  CommencerCompiledAuraSignals,
  CommencerGridSlot,
  CommencerSlotRole,
  TasteEdge,
  TasteNode,
  ToneTag,
  CreativeDirectionMode,
  TreatmentRecipe,
  UserProfile,
  VisualDirective,
  ZineArtifactBoxItem,
  ZineContent,
  ZineMetadata,
  ScreenwritePlate,
  ConclusionPlate,
  StudioOutputType,
  StudioSessionConfig,
  StudioSessionProvenance,
  ZineResearchIntelligence,
} from '../types';
import {
  buildCoverCompositeMonograph,
  buildCuratedPlateNarrative,
  generateCulturalAtlasData,
} from './plateIntelligence';
import {
  attachIntelligenceProvenanceToPages,
  buildHonestMirrorSpecimenPlate,
  deriveInquiryResearchAgenda,
  projectCulturalAtlasFromIntelligence,
  sanitizeZineProvenanceAndCitations,
  synthesizeDeterministicResearchIntelligence,
} from './zineResearchIntelligence';
import {
  createUnauthorizedCelestialPlate,
  defaultCelestialProvider,
} from './celestialProvider';
import { computeCryptographicLedger, formatStarTag } from './starTagLedger';
import {
  buildUniqueContinuumProvocation,
  normalizeCreativeDirectionMode,
} from './zineCompositionDirectives';

export const VALID_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;
export const MAX_ID_LENGTH = 128;
export const MAX_HANDLE_LENGTH = 60;
export const MAX_TITLE_LENGTH = 200;
export const MAX_ECHO_LENGTH = 500;
export const MAX_POCKET_CAPACITY = 24;

export const ASPECT_RATIOS: AspectRatio[] = [
  '1:1',
  '2:3',
  '3:2',
  '3:4',
  '4:3',
  '9:16',
  '16:9',
  '21:9',
];

export const IMAGE_SIZES: ImageSize[] = ['1K', '2K', '4K'];

export const TONE_TAGS: ToneTag[] = [
  'Chic',
  'Unhinged',
  'Romantic',
  'Cryptic',
  'Corporate',
  '2014-Tumblr',
  'Academic',
];

export function generateNeutralSubjectHandle(uid?: string | null): string {
  const clean = String(uid || '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase();
  const suffix = clean.length >= 4 ? clean.slice(-4) : '11e2';
  return `subject_${suffix}`;
}

export function isValidId(id: string): boolean {
  return (
    typeof id === 'string' &&
    id.length >= 1 &&
    id.length <= MAX_ID_LENGTH &&
    VALID_ID_REGEX.test(id)
  );
}

export function sanitizeId(raw: string): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .slice(0, MAX_ID_LENGTH);
  return cleaned.length > 0 ? cleaned : `id_${Date.now()}`;
}

export function truncateText(value: string, maxLength: number): string {
  const clean = String(value ?? '').trim();
  if (clean.length <= maxLength) return clean;
  const sliced = clean.slice(0, maxLength);
  const lastSpace = sliced.lastIndexOf(' ');
  if (lastSpace > Math.floor(maxLength * 0.6)) {
    return sliced.slice(0, lastSpace).replace(/[,;:\s]+$/, '');
  }
  return sliced.trim();
}

export function getAspectRatioForTone(tone: ToneTag): AspectRatio {
  switch (tone) {
    case 'Chic':
      return '3:4';
    case 'Unhinged':
      return '1:1';
    case 'Romantic':
      return '4:3';
    case 'Corporate':
      return '16:9';
    case 'Academic':
      return '3:2';
    case 'Cryptic':
      return '2:3';
    case '2014-Tumblr':
      return '1:1';
    default:
      return '3:4';
  }
}

export function computeDecayFactor(timestamp: number, now: number = Date.now()): number {
  const ageInHours = Math.max(0, (now - timestamp) / (1000 * 60 * 60));
  return Math.min(Number((ageInHours / 168).toFixed(4)), 0.9);
}

export function computeCliqueRole(handle: string, dayOfMonth: number): CliqueRole {
  const roles: CliqueRole[] = ['Editor', 'Witness', 'Ghost'];
  const clean = (handle || 'Ghost').trim();
  const idx = Math.abs(clean.length + dayOfMonth) % 3;
  return roles[idx];
}

export function calculatePocketCapacity(count: number): {
  usedPercent: number;
  isFull: boolean;
  remaining: number;
  totalIndexed: number;
} {
  const safeCount = Math.max(0, count);
  // Pocket capacity is uncapped as required by Note 02; pagination is used for smooth rendering
  return {
    usedPercent: Math.min(100, Math.round((safeCount / 50) * 100)),
    isFull: false,
    remaining: Infinity,
    totalIndexed: safeCount,
  };
}

export function validateEchoPayload(payload: {
  id: string;
  zineId: string;
  userId: string;
  userHandle: string;
  text: string;
}): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!isValidId(payload.id)) errors.push('Invalid echo id');
  if (!isValidId(payload.zineId)) errors.push('Invalid zineId');
  if (!isValidId(payload.userId)) errors.push('Invalid userId');
  if (
    typeof payload.userHandle !== 'string' ||
    payload.userHandle.trim().length < 1 ||
    payload.userHandle.length > MAX_HANDLE_LENGTH
  ) {
    errors.push('Invalid userHandle');
  }
  if (
    typeof payload.text !== 'string' ||
    payload.text.trim().length < 1 ||
    payload.text.length > MAX_ECHO_LENGTH
  ) {
    errors.push('Invalid echo text length');
  }
  return { valid: errors.length === 0, errors };
}

export function buildContinuumFollowUpPrompt(
  prevTitle: string,
  prevConclusion?: string,
  prevSeed?: string,
  prevProvocation?: string
): string {
  const titleClean = (prevTitle || 'Untitled Edition').trim();
  const provocationClean = (prevProvocation || '').trim();
  const conclusionClean = (prevConclusion || '').trim();
  const seedClean = (prevSeed || '').trim();
  if (provocationClean) {
    return `Continuum sequel to "${titleClean}" — ${provocationClean}${
      conclusionClean ? ` (Building from: ${conclusionClean})` : ''
    }`;
  }
  return `Continuum sequel to "${titleClean}": ${
    conclusionClean || `Expand the unresolved tension seeded by "${seedClean || titleClean}".`
  }`;
}

/**
 * Optimistic concurrency check for ZineProject / Continuum revision saves.
 */
export function validateRevisionConcurrency(
  currentRevisionId: string,
  expectedRevisionId: string
): { ok: boolean; conflictMessage?: string } {
  if (!currentRevisionId || !expectedRevisionId || currentRevisionId === expectedRevisionId) {
    return { ok: true };
  }
  return {
    ok: false,
    conflictMessage: `Revision conflict detected (working copy is based on ${expectedRevisionId}, but latest checkpoint is ${currentRevisionId}). Fork a branch or reload the latest revision before saving.`,
  };
}

export const DEFAULT_TAILOR_DETAILING: TailorAestheticDetailing = {
  opticalSignature: {
    lensCharacter: '50mm Standard Planar',
    lightingKey: 'Chiaroscuro Gallery',
    filmEmulsion: 'Silver Gelatin Tri-X',
    apertureDepth: 'f/4 Balanced Editorial',
  },
  printFinishing: {
    paperStock: '300gsm Uncoated Cotton Rag',
    grainIntensity: 38,
    borderRule: 'Hairline 0.5pt Rule',
    cornerStyle: 'Razor Sharp 0px',
  },
  proseMechanics: {
    sentenceCadence: 'Measured Literary',
    syntaxDensity: 58,
    marginaliaStyle: 'Footnotes & Catalog Codes',
    citationRegister: 'Curatorial Tombstone',
  },
};

export const DEFAULT_TAILOR_FREQUENCY = {
  melancholy: 72,
  irony: 44,
  glamour: 78,
  grit: 48,
  esotericism: 66,
};

/**
 * Compiles the Tailor calibration fields + Aesthetic Detailing + 5-Axis Frequency + optional Celestial Profile into a structured StyleDNA.
 * Rejected colors and creative boundaries are strictly separated as negative constraints.
 */
export function compileStyleDna(calibration: TailorCalibrationInput): StyleDNA {
  const vocab =
    calibration.visualVocabulary && calibration.visualVocabulary.length > 0
      ? calibration.visualVocabulary.join(', ')
      : 'Honed travertine, 35mm silver halide, minimalist architectural monographs';
  const materials =
    calibration.materiality && calibration.materiality.length > 0
      ? calibration.materiality
      : ['Uncoated cotton rag', 'Frosted glass', 'Silver gelatin grain'];
  const registers =
    calibration.narrativeRegister && calibration.narrativeRegister.length > 0
      ? calibration.narrativeRegister.join(' / ')
      : 'Chic / Cryptic';
  const lineage =
    calibration.culturalLineage && calibration.culturalLineage.length > 0
      ? calibration.culturalLineage.join(', ')
      : 'Late-modern editorial design, New Wave cinema, institutional catalogs';

  const favColors =
    calibration.chromatics?.favoriteColors && calibration.chromatics.favoriteColors.length > 0
      ? calibration.chromatics.favoriteColors
      : ['#FBF9F5', '#141413', '#EBE6DF', '#109E6C'];

  const rejectedColors = calibration.chromatics?.rejectedColors || [];
  const boundaries = calibration.creativeBoundaries || [];
  const negativeConstraints = [
    ...boundaries,
    ...rejectedColors.map((c: string) => `Avoid color ${c}`),
  ].filter(Boolean);

  let celestialNote: string | undefined;
  const celestial = calibration.celestialProfile;
  if (
    celestial &&
    celestial.enabled &&
    celestial.isUserAuthorized !== false &&
    celestial.influenceStrength !== 'Off' &&
    celestial.sunSign
  ) {
    const moonStr = celestial.moonSign
      ? `${celestial.moonSign} Moon`
      : 'Moon Unspecified (cusp date without birth time)';
    const risingStr = celestial.risingSign
      ? `${celestial.risingSign} Rising`
      : 'Rising Unspecified (birth time, UTC offset, or coordinates omitted)';
    const motifs = celestial.symbolicTranslation?.recurringMotifs?.join(', ') || 'Planar geometry';
    celestialNote = `[${celestial.influenceStrength} Celestial Inflection] ${celestial.sunSign} Sun · ${moonStr} · ${risingStr}. Symbolic motifs: ${motifs}.`;
  }

  const spacing = calibration.composition?.spacing || 'Generous';
  const typography = calibration.composition?.typography || 'Editorial Serif';
  const symmetry = calibration.composition?.symmetry ?? 68;
  const imageToTextRatio = calibration.composition?.imageToTextRatio ?? 64;
  const contrast = calibration.chromatics?.contrast ?? 84;
  const warmth = calibration.chromatics?.warmth ?? 62;
  const saturation = calibration.chromatics?.saturation ?? 32;

  const detailing = calibration.detailing || DEFAULT_TAILOR_DETAILING;
  const optical = detailing.opticalSignature || DEFAULT_TAILOR_DETAILING.opticalSignature;
  const printFin = detailing.printFinishing || DEFAULT_TAILOR_DETAILING.printFinishing;
  const proseMech = detailing.proseMechanics || DEFAULT_TAILOR_DETAILING.proseMechanics;
  const freq = calibration.editorialFrequency || DEFAULT_TAILOR_FREQUENCY;
  const narrativeVoice = normalizeNarrativeVoice(calibration.narrativeVoice);
  const narrativeVoiceDirective = compileNarrativeVoiceDirective(
    narrativeVoice,
    calibration.narrativeRegister || []
  );

  const ontology = normalizeExpressiveOntology(calibration.expressiveOntology);
  const adaptiveContract = compileAdaptiveTailorContract({
    calibration,
    targetMedium: 'all',
  });
  const includeTechMechanics = ontology.applyTechnicalMechanics !== false;

  const opticalDirective = `${optical.lensCharacter} lens · ${optical.lightingKey} lighting · ${optical.filmEmulsion} emulsion · ${optical.apertureDepth}`;
  const printFinishingDirective = `${printFin.paperStock} · ${printFin.grainIntensity}% tactile grain · ${printFin.borderRule} · ${printFin.cornerStyle}`;
  const proseVoiceDirective = `${proseMech.sentenceCadence} cadence (${proseMech.syntaxDensity}% syntax density) · ${proseMech.marginaliaStyle} · ${proseMech.citationRegister} register`;
  const frequencyDirective = `Melancholy ${freq.melancholy}% · Irony ${freq.irony}% · Glamour ${freq.glamour}% · Grit ${freq.grit}% · Esotericism ${freq.esotericism}%`;

  const summaryStatement = ontology.aestheticAura?.ambientIdentity
    ? `${ontology.aestheticAura.ambientIdentity} — a ${registers.toLowerCase()} editorial language anchored in ${vocab.slice(0, 90)}, rendered on ${materials.slice(0, 3).join(', ').toLowerCase()}.`
    : `A ${registers.toLowerCase()} editorial language anchored in ${vocab.slice(0, 90)}, rendered on ${materials.slice(0, 3).join(', ').toLowerCase()} (${printFin.paperStock.toLowerCase()}) with ${String(spacing).toLowerCase()} margins and ${optical.lensCharacter.toLowerCase()} optics.`;

  const visualDirection = `Contrast ${contrast}%, Warmth ${warmth}%, Saturation ${saturation}%. Symmetry ${symmetry}% with ${typography} typography (${imageToTextRatio}% visual plate ratio).${
    includeTechMechanics
      ? ` Optical: ${opticalDirective}. Print: ${printFinishingDirective}.`
      : ' Technical optical/print mechanics treated as optional contextual refinements.'
  } Lineage: ${lineage}.`;

  const compositionSubjectDirective = compileCompositionSubjectDirective(
    calibration.composition?.subject
  );

  const compiledPromptBlock = [
    `STYLE DNA DIRECTIVE: ${summaryStatement}`,
    adaptiveContract.auraDirective || '',
    adaptiveContract.influenceDirective || '',
    adaptiveContract.chromaticThemeDirective || '',
    `VISUAL & PERCEPTUAL GRAMMAR: ${vocab}.${
      ontology.perceptualGrammarWriteIn ? ` ${ontology.perceptualGrammarWriteIn}` : ''
    }`,
    `MATERIAL & SENSORY LANGUAGE: ${materials.join(', ')}.${
      ontology.sensoryLanguageWriteIn ? ` ${ontology.sensoryLanguageWriteIn}` : ''
    }`,
    `COMPOSITION & TYPOGRAPHY: ${spacing} spacing, ${typography}, ${symmetry}% symmetry.`,
    compositionSubjectDirective
      ? `COMPOSITION SUBJECT & IMAGE THEMATICS: ${compositionSubjectDirective}.`
      : '',
    includeTechMechanics ? `OPTICAL & LIGHTING SIGNATURE: ${opticalDirective}.` : '',
    includeTechMechanics ? `PRINT FINISHING & BORDER RULES: ${printFinishingDirective}.` : '',
    includeTechMechanics ? `PROSE CADENCE & MARGINALIA: ${proseVoiceDirective}.` : '',
    ontology.narrativeIntelligenceWriteIn
      ? `LANGUAGE & NARRATIVE INTELLIGENCE: ${ontology.narrativeIntelligenceWriteIn}.`
      : '',
    narrativeVoiceDirective,
    adaptiveContract.creativeLawsDirective || '',
    adaptiveContract.negativeNuanceDirective || '',
    adaptiveContract.expressiveDomainsDirective || '',
    `5-AXIS EDITORIAL FREQUENCY: ${frequencyDirective}.`,
    `EDITORIAL INTENT: ${calibration.editorialIntent || 'Communicate quiet structural authority to an aesthetically literate reader.'}`,
    celestialNote ? `CELESTIAL INFLECTION: ${celestialNote}` : '',
    negativeConstraints.length > 0
      ? `STRICT EXCLUSIONS (DO NOT INCLUDE): ${negativeConstraints.join('; ')}.`
      : '',
  ]
    .filter(Boolean)
    .join(' ');

  return {
    summaryStatement,
    visualDirection,
    paletteHexes: favColors,
    materialDirectives: materials,
    typographicCadence: typeof calibration.composition === 'object' && calibration.composition
      ? `${calibration.composition.typography || 'Serif'} · ${calibration.composition.spacing || 'Monastic'} Spacing · ${proseMech.sentenceCadence}`
      : typeof calibration.composition === 'string'
      ? calibration.composition
      : 'Classic Serif · Monastic Spacing',
    opticalDirective,
    printFinishingDirective,
    proseVoiceDirective,
    frequencyDirective,
    negativeConstraints,
    compiledPromptBlock,
    celestialNote,
    narrativeRegister: calibration.narrativeRegister,
    narrativeVoice,
    narrativeVoiceDirective,
    auraDirective: adaptiveContract.auraDirective || undefined,
    chromaticThemeDirective: adaptiveContract.chromaticThemeDirective || undefined,
    influencePostureSummary: adaptiveContract.influenceDirective || undefined,
  };
}

/**
 * Extracts mentioned artists, designers, filmmakers, houses, and cultural lineages
 * from a Tailor profile and compiles a contemporary semiotic guidance directive
 * so touchpoints draw culturally current (2020s–2026) references adjacent to the user's canon.
 */
export function compileCulturallyCurrentSemioticDirective(params: {
  guide?: TailorStudioGuideConfig | null;
  culturalCurrency?: 'contemporary' | 'balanced' | 'archival';
  guidanceCue?: string;
  currentYear?: number;
}): {
  referencedFigures: string[];
  directive: string;
  searchQueryHint: string;
} {
  const { guide, currentYear = new Date().getFullYear() } = params;
  const currency =
    params.culturalCurrency || guide?.semioticCulturalCurrency || 'contemporary';
  const guidanceCue = String(
    params.guidanceCue ?? guide?.semioticGuidanceCue ?? ''
  ).trim();
  const cal = guide?.calibration;

  const rawPools = [
    ...(cal?.culturalLineage || []),
    ...(cal?.visualVocabulary || []),
    ...(cal?.brandIdentity?.likenessConditioning?.semioticRepertoire?.culturalLineages || []),
    cal?.editorialIntent || '',
    cal?.expressiveOntology?.narrativeIntelligenceWriteIn || '',
    cal?.expressiveOntology?.sensoryLanguageWriteIn || '',
    cal?.expressiveOntology?.perceptualGrammarWriteIn || '',
    guidanceCue,
  ]
    .map((s) => String(s || '').trim())
    .filter(Boolean);

  const referencedFigures = Array.from(
    new Set(
      rawPools
        .flatMap((entry) => entry.split(/[,;/|·]+/))
        .map((token) => token.trim())
        .filter((token) => token.length >= 3 && token.length <= 64)
    )
  ).slice(0, 8);

  const figurePhrase =
    referencedFigures.length > 0
      ? `anchored in and evolving forward from the user's cited artists, designers, and lineages (${referencedFigures.join(', ')})`
      : 'anchored in the current visual, material, and design landscape';

  const cuePhrase = guidanceCue
    ? ` Explicit Curatorial Steer: "${guidanceCue}".`
    : '';

  const yearWindow = `${Math.max(2020, currentYear - 4)}–${currentYear}`;

  let directive = '';
  if (currency === 'contemporary') {
    directive = `[SEMIOTIC CULTURAL CURRENCY — CONTEMPORARY (${yearWindow})]: Prioritize culturally current, living, and emerging references (${yearWindow})—active independent designers, recent gallery exhibitions, contemporary object studios, current publications, living theorists, and newly coined or resurgent critical vocabulary—${figurePhrase}. Avoid defaulting to tired 20th-century textbook staples unless explicitly pairing them with a specific ${yearWindow} descendant, collaborator, or living practitioner.${cuePhrase}`;
  } else if (currency === 'balanced') {
    directive = `[SEMIOTIC CULTURAL CURRENCY — BALANCED DIALOGUE]: Pair canonical craft or theory with a living ${yearWindow} practitioner, current object maker, or recent exhibition ${figurePhrase}.${cuePhrase}`;
  } else {
    directive = `[SEMIOTIC CULTURAL CURRENCY — ARCHIVAL]: Favor deep historical, archival, and out-of-print lineage references ${figurePhrase}.${cuePhrase}`;
  }

  const searchQueryHint = [
    currency === 'contemporary' ? `${yearWindow} contemporary design art exhibition object` : '',
    referencedFigures.slice(0, 3).join(' '),
    guidanceCue,
  ]
    .filter(Boolean)
    .join(' ')
    .trim();

  return {
    referencedFigures,
    directive,
    searchQueryHint,
  };
}

/**
 * Compiles granular Studio prompt directives gated by the TailorStudioGuideConfig master toggle,
 * lens-style weight (0.1–1.0, default 0.5), and 3 sub-toggles.
 */
export function compileTailorGuidePromptBlocks(guide?: TailorStudioGuideConfig | null): {
  isActive: boolean;
  weight: number;
  weightBand: 'subtle' | 'balanced' | 'strong';
  textDirective: string;
  suggestionsDirective: string;
  imagesDirective: string;
  brandLikenessDirective: string;
  auraDirective?: string;
  chromaticThemeDirective?: string;
  semioticCurrencyDirective?: string;
  /** Selective lane-isolated Editorial House Style prompts (no cross-lane leakage). */
  houseStyleLanes?: HouseStyleLanes;
  combinedBlock: string;
} {
  const rawWeight =
    typeof guide?.weight === 'number' && Number.isFinite(guide.weight)
      ? guide.weight
      : 0.5;
  const clampedWeight = Math.max(0.1, Math.min(1, Number(rawWeight.toFixed(2))));
  const weightPct = Math.round(clampedWeight * 100);
  const weightBand: 'subtle' | 'balanced' | 'strong' =
    clampedWeight <= 0.35 ? 'subtle' : clampedWeight < 0.7 ? 'balanced' : 'strong';

  const hasSessionOverride = Boolean(
    guide?.sessionOverrides?.sessionAura?.trim() ||
      guide?.sessionOverrides?.resolvedSessionTheme
  );
  const hasExplicitSemioticGuidance = Boolean(
    guide?.semioticGuidanceCue?.trim() ||
      (guide?.semioticCulturalCurrency && guide.semioticCulturalCurrency !== 'balanced')
  );

  if (!guide || (!guide.enabled && !guide.applyBrandLikeness && !hasSessionOverride && !hasExplicitSemioticGuidance)) {
    return {
      isActive: false,
      weight: clampedWeight,
      weightBand,
      textDirective: '',
      suggestionsDirective: '',
      imagesDirective: '',
      brandLikenessDirective: '',
      combinedBlock: '',
    };
  }

  const cal = guide.calibration;
  const dna = guide.styleDna || (cal ? compileStyleDna(cal) : null);
  const semioticCurrency = compileCulturallyCurrentSemioticDirective({
    guide,
    culturalCurrency: guide.semioticCulturalCurrency || 'contemporary',
    guidanceCue: guide.semioticGuidanceCue,
  });

  if (!dna && !cal && !hasSessionOverride) {
    return {
      isActive: Boolean(semioticCurrency.directive),
      weight: clampedWeight,
      weightBand,
      textDirective: '',
      suggestionsDirective: semioticCurrency.directive,
      imagesDirective: '',
      brandLikenessDirective: '',
      semioticCurrencyDirective: semioticCurrency.directive,
      combinedBlock: semioticCurrency.directive,
    };
  }

  const resolvedDna = dna || (cal ? compileStyleDna(cal) : null);
  const detailing = cal?.detailing || DEFAULT_TAILOR_DETAILING;
  const registers = cal?.narrativeRegister?.join(' / ') || 'Chic / Cryptic';
  const lineage = cal?.culturalLineage?.join(', ') || 'Contemporary editorial design';
  const vocab = cal?.visualVocabulary?.join(', ') || resolvedDna?.summaryStatement || '';
  const materials = (cal?.materiality || resolvedDna?.materialDirectives || []).join(', ');
  const houseStyleLanes = cal ? compileHouseStyleLanes(cal) : undefined;
  const softAvoidColors = (cal?.chromatics?.usuallyAvoidColors || [])
    .map(describeHexAsPlainColor)
    .filter(Boolean);
  const softEditorialAvoid = (cal?.editorialStyle?.usuallyAvoid || [])
    .map((s) => s.trim())
    .filter(Boolean);
  const mergedExclusions = Array.from(
    new Set([
      ...(resolvedDna?.negativeConstraints || []),
      ...softEditorialAvoid,
      ...softAvoidColors.map((c) => `Usually avoid ${c}`),
    ])
  );
  const exclusions =
    mergedExclusions.length > 0
      ? weightBand === 'subtle'
        ? `Usually avoid (issue brief may override): ${mergedExclusions.join('; ')}.`
        : weightBand === 'balanced'
        ? `Usually avoid (issue brief may override): ${mergedExclusions.join('; ')}.`
        : `Usually avoid (unless the issue brief explicitly calls for it): ${mergedExclusions.join('; ')}.`
      : '';

  const lensWeightFraming =
    weightBand === 'subtle'
      ? `[TAILOR LENS WEIGHT: ${weightPct}% — SUBTLE WHISPER]: Let the user's immediate prompt, subject, and fresh invention lead ~80% of the output. Treat Tailor preferences purely as a faint atmospheric undertone—never constrict vocabulary, subject matter, or visual worlds.`
      : weightBand === 'balanced'
      ? `[TAILOR LENS WEIGHT: ${weightPct}% — BALANCED LENS]: Let the user's immediate prompt drive the subject and freshness, while filtering cadence, taste, and visual curation smoothly through Tailor sensibilities without becoming repetitive or rigid.`
      : `[TAILOR LENS WEIGHT: ${weightPct}% — STRONG SIGNATURE]: Apply Tailor sensibility with high stylistic fidelity across cadence, curation, and art direction while honoring the user's literal inquiry.`;

  const ontology = normalizeExpressiveOntology(cal?.expressiveOntology);
  // At subtle lens weight, omit rigid technical mechanics so outputs feel open and fresh
  const includeTechMechanics =
    weightBand !== 'subtle' && ontology.applyTechnicalMechanics !== false;
  const adaptiveContract = compileAdaptiveTailorContract({
    calibration: cal,
    guide,
    resolvedPersonalTheme: guide.resolvedPersonalChromaticTheme || null,
    sessionOverrides: guide.sessionOverrides || null,
    targetMedium: guide.targetMedium || 'zine',
  });

  const personalActive = Boolean(guide.enabled && resolvedDna);

  const voiceDirective =
    resolvedDna?.narrativeVoiceDirective ||
    (cal?.narrativeVoice
      ? compileNarrativeVoiceDirective(cal.narrativeVoice, cal.narrativeRegister || [])
      : '');

  const auraDirective =
    personalActive || hasSessionOverride
      ? [
          personalActive ? lensWeightFraming : '',
          adaptiveContract.auraDirective,
          adaptiveContract.sessionOverrideDirective,
        ]
          .filter(Boolean)
          .join('\n')
      : '';
  const chromaticThemeDirective =
    personalActive || hasSessionOverride ? adaptiveContract.chromaticThemeDirective : '';

  const proseSampleText = cal?.editorialStyle?.proseSample?.trim() || '';
  const proseSampleDirective = proseSampleText
    ? ` Prose cadence sample (guide rhythm and diction only, not topic): “${proseSampleText.replace(/[“”"]/g, "'")}”.`
    : '';

  const textDirective =
    personalActive && guide.applyToText && resolvedDna
      ? weightBand === 'subtle'
        ? [
            `[TAILOR PROFILE LENS (${weightPct}%) — LIGHT PROSE UNDERTONE]: Lightly tint the prose with a ${registers} sensibility (${cal?.editorialIntent || resolvedDna.summaryStatement}) while letting the user's prompt determine pacing and tone freely.${proseSampleDirective} ${exclusions}`,
          ]
            .filter(Boolean)
            .join(' ')
        : [
            `[TAILOR PROFILE GUIDE — TEXT & PROSE ACTIVE | LENS ${weightPct}%]: Write in a ${registers} narrative register${
              includeTechMechanics
                ? ` with ${detailing.proseMechanics.sentenceCadence} sentence cadence`
                : ''
            }. ${voiceDirective}${proseSampleDirective}${
              ontology.narrativeIntelligenceWriteIn
                ? ` Language & Narrative Intelligence: ${ontology.narrativeIntelligenceWriteIn}.`
                : ''
            }${
              includeTechMechanics && weightBand === 'strong'
                ? ` Marginalia & framing style: ${detailing.proseMechanics.marginaliaStyle} in a ${detailing.proseMechanics.citationRegister} register.`
                : ''
            } Editorial Intent: "${
              cal?.editorialIntent || resolvedDna.summaryStatement
            }". ${exclusions}`,
            adaptiveContract.influenceDirective,
            weightBand === 'strong' ? adaptiveContract.creativeLawsDirective : '',
            adaptiveContract.negativeNuanceDirective,
          ]
            .filter(Boolean)
            .join(' ')
      : '';

  const suggestionsDirective =
    personalActive && guide.applyToSuggestions
      ? [
          `[TAILOR PROFILE LENS (${weightPct}%) — SUGGESTIONS & TOUCHPOINTS]: Draw inspiration from Cultural Lineage (${lineage}) and Visual & Perceptual Grammar (${vocab}) at ${weightPct}% lens influence. Favor ${registers} curatorial framing. ${exclusions}`,
          adaptiveContract.expressiveDomainsDirective,
          semioticCurrency.directive,
        ]
          .filter(Boolean)
          .join('\n')
      : '';

  const compositionSubjectDirective = compileCompositionSubjectDirective(
    cal?.composition?.subject
  );

  const imagesDirective =
    personalActive && guide.applyToImages && resolvedDna
      ? [
          includeTechMechanics && weightBand === 'strong'
            ? `[TAILOR PROFILE GUIDE — IMAGES & PLATES ACTIVE | LENS ${weightPct}%]: Direct all visual plates and imagePrompts with Optical Signature (${
                resolvedDna.opticalDirective ||
                `${detailing.opticalSignature.lensCharacter}, ${detailing.opticalSignature.lightingKey}, ${detailing.opticalSignature.filmEmulsion}`
              }), Print Finishing (${
                resolvedDna.printFinishingDirective || detailing.printFinishing.paperStock
              }), Material & Sensory Language (${materials}), and Approved Palette (${resolvedDna.paletteHexes.join(
                ', '
              )}). ${exclusions}`
            : `[TAILOR PROFILE GUIDE — IMAGES & PLATES ACTIVE | OPEN LENS ${weightPct}%]: Gently inflect visual plates with Material & Sensory Language (${materials}) and Visual & Perceptual Grammar (${vocab}) without constraining the subject, palette, or medium of the user's prompt. ${exclusions}`,
          compositionSubjectDirective
            ? weightBand === 'subtle'
              ? `Baseline Image Thematics (subtle cue): ${compositionSubjectDirective}.`
              : `Baseline Image Thematics (Subject / Type): ${compositionSubjectDirective}.`
            : '',
          ontology.sensoryLanguageWriteIn
            ? `Material & Sensory Note: ${ontology.sensoryLanguageWriteIn}.`
            : '',
          ontology.perceptualGrammarWriteIn
            ? `Visual & Perceptual Grammar Note: ${ontology.perceptualGrammarWriteIn}.`
            : '',
        ]
          .filter(Boolean)
          .join(' ')
      : '';

  const brand = cal?.brandIdentity;
  const brandLikenessDirective = guide.applyBrandLikeness
    ? compileExpandedBrandLikenessDirective({
        enabled: true,
        brandName: String(brand?.brandName || '').trim() || 'HOUSE IDENTITY',
        brandThesis: brand?.brandThesis,
        typographySystem: brand?.typographySystem,
        primarySwatch: brand?.primarySwatch,
        accentSwatch: brand?.accentSwatch,
        houseRules: brand?.houseRules,
        applyBrandKitAssets:
          typeof guide.applyBrandKitAssets === 'boolean'
            ? guide.applyBrandKitAssets
            : typeof brand?.applyBrandKitAssets === 'boolean'
            ? brand.applyBrandKitAssets
            : true,
        chromaticThemeRef: brand?.chromaticThemeRef,
        resolvedChromaticTheme: guide.resolvedBrandChromaticTheme || null,
        likenessConditioning: brand?.likenessConditioning,
      })
    : '';

  const combinedBlock = [
    auraDirective,
    chromaticThemeDirective,
    textDirective,
    suggestionsDirective,
    imagesDirective,
    brandLikenessDirective,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    isActive: Boolean(
      auraDirective ||
        chromaticThemeDirective ||
        textDirective ||
        suggestionsDirective ||
        imagesDirective ||
        brandLikenessDirective
    ),
    weight: clampedWeight,
    weightBand,
    textDirective,
    suggestionsDirective,
    imagesDirective,
    brandLikenessDirective,
    auraDirective: auraDirective || undefined,
    chromaticThemeDirective: chromaticThemeDirective || undefined,
    semioticCurrencyDirective: semioticCurrency.directive || undefined,
    houseStyleLanes,
    combinedBlock,
  };
}

function parseCommencerHexRgb(hex?: string): { r: number; g: number; b: number } | null {
  if (!hex || !/^#?[0-9A-Fa-f]{6}$/.test(hex.trim())) return null;
  const clean = hex.trim().replace(/^#/, '');
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

/**
 * Compiles structured, analyzable aesthetic signals directly from uploaded Commencer contact-sheet frames:
 * RGB chromatic temperature, luminance contrast spread, role intents, filenames, curatorial justifications,
 * and evidence provenance refs so both deterministic and multimodal synthesis can derive Aesthetic Aura.
 */
export function compileCommencerAuraSignals(
  slots: CommencerGridSlot[]
): CommencerCompiledAuraSignals {
  const populated = slots.filter((s) => Boolean(s.imageUrl || s.data || s.justification || s.roleTag));
  const rgbSamples = populated
    .map((s) => parseCommencerHexRgb(s.dominantHex))
    .filter((rgb): rgb is { r: number; g: number; b: number } => Boolean(rgb));

  let chromaticTemperature = 'Balanced neutral-mineral register';
  let luminanceContrast = 'Measured editorial contrast';

  if (rgbSamples.length > 0) {
    const warmthScores = rgbSamples.map(({ r, b }) => (r - b) / 255);
    const avgWarmth = warmthScores.reduce((acc, v) => acc + v, 0) / warmthScores.length;
    const saturations = rgbSamples.map(({ r, g, b }) => {
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      return max === 0 ? 0 : (max - min) / max;
    });
    const avgSat = saturations.reduce((acc, v) => acc + v, 0) / saturations.length;

    const luminances = rgbSamples.map(({ r, g, b }) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255);
    const minLum = Math.min(...luminances);
    const maxLum = Math.max(...luminances);
    const avgLum = luminances.reduce((acc, v) => acc + v, 0) / luminances.length;
    const spread = maxLum - minLum;

    if (avgSat < 0.14) {
      chromaticTemperature =
        avgWarmth > 0.04
          ? 'Warm archival monochrome & parchment neutrals'
          : avgWarmth < -0.04
          ? 'Cool silver-gelatin & slate monochrome'
          : 'Restrained achromatic mineral neutral';
    } else if (avgWarmth > 0.12) {
      chromaticTemperature =
        avgSat > 0.42
          ? 'Warm terracotta, ochre & saturated editorial pigment'
          : 'Sun-warmed travertine, umber & muted ochre';
    } else if (avgWarmth < -0.08) {
      chromaticTemperature =
        avgSat > 0.42
          ? 'Cool cobalt, mineral twilight & atmospheric depth'
          : 'Overcast limestone, pewter & cool north-light';
    } else {
      chromaticTemperature = 'Balanced warm-stone highlights against cool shadow neutrals';
    }

    if (spread > 0.52) {
      luminanceContrast = 'High-contrast chiaroscuro tension between deep shadows and pale surfaces';
    } else if (avgLum < 0.35) {
      luminanceContrast = 'Low-key nocturnal depth with quiet, compressed highlights';
    } else if (avgLum > 0.68) {
      luminanceContrast = 'Luminous high-key daylight with soft, airy tonal separation';
    } else {
      luminanceContrast = 'Measured mid-tone tonal discipline with subtle shadow reveals';
    }
  }

  const customTags = Array.from(
    new Set(
      populated
        .map((s) => (s.roleTag || '').trim())
        .filter(Boolean)
        .map((tag) => tag.replace(/_/g, ' '))
    )
  );

  const curatorialNotes = populated
    .map((s) => (s.justification || s.visionNote || '').trim())
    .filter(Boolean);

  const tactileCues = Array.from(
    new Set(
      [
        ...customTags.map((t) => toEditorialTitleCase(t)),
        ...populated
          .map((s) =>
            (s.fileName || '')
              .replace(/\.[a-z0-9]+$/i, '')
              .replace(/[-_]+/g, ' ')
              .trim()
          )
          .filter((name) => name.length > 2 && name.length < 36 && !/^frame\s*\d+$/i.test(name))
          .map((n) => toEditorialTitleCase(n)),
      ].filter(Boolean)
    )
  ).slice(0, 6);

  const hasArch = populated.some(
    (s) => s.roleTag === 'space_architecture' || /arch|space|shadow|stone|plinth/i.test(`${s.roleTag} ${s.justification || ''}`)
  );
  const hasCinema = populated.some(
    (s) => s.roleTag === 'cinema_reference' || /film|cinema|grain|polaroid|frame/i.test(`${s.roleTag} ${s.justification || ''}`)
  );
  const hasSilhouette = populated.some(
    (s) => s.roleTag === 'self_silhouette' || /silhouette|tailor|garment|sculpt|torso/i.test(`${s.roleTag} ${s.justification || ''}`)
  );
  const hasTexture = populated.some(
    (s) => s.roleTag === 'object_texture' || /texture|patina|paper|weave|metal|material/i.test(`${s.roleTag} ${s.justification || ''}`)
  );

  const compositionalCadence = hasArch && hasCinema
    ? 'Architectural stillness punctuated by cinematic off-center observation'
    : hasArch
    ? 'Measured geometric structure with generous negative space and deliberate alignment'
    : hasCinema
    ? 'Intimate documentary framing with unhurried narrative tension'
    : hasSilhouette
    ? 'Sculptural figure-ground restraint with disciplined vertical poise'
    : 'Curated specimen rhythm balancing tactile close-ups with quiet breathing room';

  const emotionalTensions: string[] = [];
  if (hasArch && hasTexture) {
    emotionalTensions.push('Architectural precision vs. lived tactile imperfection');
  }
  if (hasCinema || luminanceContrast.includes('chiaroscuro')) {
    emotionalTensions.push('Deep nocturnal gravity vs. luminous editorial clarity');
  }
  if (hasSilhouette) {
    emotionalTensions.push('Composed formality vs. intimate human presence');
  }
  if (emotionalTensions.length < 2) {
    emotionalTensions.push('Intellectual rigor vs. quiet atmospheric warmth');
  }

  const sourceEvidenceRefs = populated.map((s) => {
    const cleanName = (s.fileName || `frame_${s.slotIndex + 1}`)
      .replace(/\.[a-z0-9]+$/i, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .slice(0, 28);
    return `commencer_slot_${s.slotIndex + 1}:${cleanName}`;
  });

  return {
    chromaticTemperature,
    luminanceContrast,
    tactileCues,
    compositionalCadence,
    emotionalTensions: Array.from(new Set(emotionalTensions)).slice(0, 4),
    curatorialNotes: curatorialNotes.slice(0, 6),
    sourceEvidenceRefs,
  };
}

/**
 * Deterministic vision synthesis fallback for the 3x3 Commencer contact-sheet grid.
 * Produces per-slot readings, extracted motifs, swatches, Aesthetic Aura, and a complete Tailor baseline.
 */
export function synthesizeCommencerBaselineDeterministically(
  slots: CommencerGridSlot[],
  currentCalibration?: TailorCalibrationInput
): CommencerAnalysisResult {
  const populated = slots.filter((s) => Boolean(s.imageUrl));
  const compiledAuraSignals = compileCommencerAuraSignals(populated);
  const ROLE_OBSERVATIONS: Record<
    CommencerSlotRole,
    { note: string; motifs: string[]; material: string; lineage: string }
  > = {
    self_silhouette: {
      note: 'Composed sartorial silhouette with deliberate tailoring volume and restrained studio posture.',
      motifs: ['Unlined tailored volume', 'Sartorial silhouette restraint'],
      material: 'Boiled Virgin Wool',
      lineage: 'Antwerp Six Deconstruction',
    },
    space_architecture: {
      note: 'Monolithic architectural geometry with 12mm shadow reveals and quiet limestone thresholds.',
      motifs: ['Honed travertine plinths', '12mm shadow reveal joints'],
      material: 'Honed Roman Travertine',
      lineage: 'Carlo Scarpa / Castelvecchio',
    },
    object_texture: {
      note: 'Tactile specimen study emphasizing lived patina, unvarnished grain, and hardware weight.',
      motifs: ['Patina hardware close-up', 'Tactile specimen indexing'],
      material: 'Brushed Pewter & Calfskin',
      lineage: 'Wabi-Sabi Materiality',
    },
    cinema_reference: {
      note: 'Medium-format film still framing with chiaroscuro key lighting and silver halide grain.',
      motifs: ['35mm silver halide grain', 'Anamorphic nocturnal framing'],
      material: 'Silver Gelatin Fibre Print',
      lineage: '1960s French & Italian New Wave',
    },
    color_mood: {
      note: 'Atmospheric tonal field balancing warm parchment highlights against deep carbon shadows.',
      motifs: ['Chiaroscuro tonal field', 'Muted mineral palette'],
      material: 'Uncoated Cotton Rag 300gsm',
      lineage: '90s Minimalist Fashion Monographs',
    },
  };

  const FALLBACK_HEXES = ['#FBF9F5', '#171413', '#6E1E24', '#D6CFC2', '#2B302C', '#8C7A6B'];

  const slotReadings = populated.map((slot, idx) => {
    const roleMeta = ROLE_OBSERVATIONS[slot.roleTag] || ROLE_OBSERVATIONS.object_texture;
    const cleanName = (slot.fileName || `Specimen 0${slot.slotIndex + 1}`)
      .replace(/\.[a-z0-9]+$/i, '')
      .replace(/[-_]+/g, ' ')
      .trim();
    const hex =
      slot.dominantHex && /^#[0-9A-Fa-f]{6}$/.test(slot.dominantHex)
        ? slot.dominantHex.toUpperCase()
        : FALLBACK_HEXES[idx % FALLBACK_HEXES.length];
    const observation =
      slot.justification?.trim() ||
      slot.visionNote?.trim() ||
      `Slot 0${slot.slotIndex + 1} (${cleanName}): ${roleMeta.note}`;
    const suggestedRoleTag =
      slot.roleTag && !ROLE_OBSERVATIONS[slot.roleTag] && slot.roleTag.toLowerCase() !== 'specimen' && slot.roleTag.toLowerCase() !== 'web reference'
        ? toEditorialTitleCase(slot.roleTag)
        : roleMeta.motifs[0];
    const suggestedJustification =
      `Anchors this contact sheet through ${suggestedRoleTag.toLowerCase()} and ${roleMeta.material.toLowerCase()}, grounding the palette around ${hex}. ${roleMeta.note}`;
    return {
      slotIndex: slot.slotIndex,
      roleTag: slot.roleTag || 'object_texture',
      suggestedRoleTag,
      observation,
      suggestedJustification,
      extractedMotifs: [
        slot.roleTag && !ROLE_OBSERVATIONS[slot.roleTag]
          ? toEditorialTitleCase(slot.roleTag)
          : roleMeta.motifs[0],
        cleanName.length > 3 && cleanName.length < 34
          ? `${toEditorialTitleCase(cleanName)} study`
          : roleMeta.motifs[1],
      ],
      dominantHex: hex,
    };
  });

  const hasCinema = populated.some((s) => s.roleTag === 'cinema_reference');
  const hasArch = populated.some((s) => s.roleTag === 'space_architecture');
  const hasSelf = populated.some((s) => s.roleTag === 'self_silhouette');

  const extractedVocab = Array.from(
    new Set(
      slotReadings
        .flatMap((r) => r.extractedMotifs)
        .concat(['Honed travertine plinths', '35mm silver halide grain', 'Deliberate negative space'])
    )
  ).slice(0, 6);

  const extractedMaterials = Array.from(
    new Set(
      populated
        .map((s) => ROLE_OBSERVATIONS[s.roleTag]?.material)
        .filter(Boolean)
        .concat(['Uncoated Cotton Rag 300gsm', 'Silver Gelatin Fibre Print'])
    )
  ).slice(0, 5);

  const extractedLineage = Array.from(
    new Set(
      populated
        .map((s) => ROLE_OBSERVATIONS[s.roleTag]?.lineage)
        .filter(Boolean)
        .concat(['90s Minimalist Fashion Monographs', 'Swiss Typographic Grid'])
    )
  ).slice(0, 4);

  const extractedColors = Array.from(
    new Set(
      slotReadings
        .map((r) => r.dominantHex)
        .concat(currentCalibration?.chromatics?.favoriteColors || FALLBACK_HEXES.slice(0, 4))
    )
  ).slice(0, 6);

  const proposedDetailing: TailorAestheticDetailing = {
    opticalSignature: {
      lensCharacter: hasCinema
        ? 'Anamorphic Wide'
        : hasSelf
        ? '85mm Portrait Compression'
        : '50mm Standard Planar',
      lightingKey: hasArch ? 'Overcast North-Light' : 'Chiaroscuro Gallery',
      filmEmulsion: 'Silver Gelatin Tri-X',
      apertureDepth: hasArch ? 'f/11 Deep Architectural' : 'f/4 Balanced Editorial',
    },
    printFinishing: {
      paperStock: '300gsm Uncoated Cotton Rag',
      grainIntensity: hasCinema ? 48 : 36,
      borderRule: hasArch ? '12mm Museum Shadow Gap' : 'Hairline 0.5pt Rule',
      cornerStyle: 'Razor Sharp 0px',
    },
    proseMechanics: {
      sentenceCadence: 'Measured Literary',
      syntaxDensity: 64,
      marginaliaStyle: 'Footnotes & Catalog Codes',
      citationRegister: 'Curatorial Tombstone',
    },
  };

  const proposedFrequency = {
    melancholy: hasCinema ? 78 : 68,
    irony: 42,
    glamour: hasSelf ? 84 : 74,
    grit: hasCinema ? 56 : 44,
    esotericism: hasArch ? 76 : 64,
  };

  const primaryJustificationLead = compiledAuraSignals.curatorialNotes[0]
    ? ` Grounded in creator intent: "${compiledAuraSignals.curatorialNotes[0].slice(0, 140)}".`
    : '';

  const proposedAestheticAura: TailorAestheticAura = {
    ambientIdentity: `${compiledAuraSignals.chromaticTemperature} paired with ${extractedMaterials
      .slice(0, 2)
      .join(' and ')
      .toLowerCase()}—an unhurried, museum-grade sensibility shaped across ${populated.length} uploaded reference specimen${
      populated.length === 1 ? '' : 's'
    }.${primaryJustificationLead}`,
    emotionalAtmosphere: `${compiledAuraSignals.luminanceContrast}. Quietly composed, observant, and emotionally resonant without excess sentimentality.`,
    conceptualAssociations: Array.from(
      new Set([
        ...compiledAuraSignals.tactileCues,
        ...extractedLineage,
        ...extractedVocab.slice(0, 3),
      ])
    ).slice(0, 6),
    perceptualIntention: `Felt immediately as deliberate, tactile, and inhabited—${compiledAuraSignals.compositionalCadence.toLowerCase()}.`,
    aestheticTensions: compiledAuraSignals.emotionalTensions,
    whatBreaksAura: Array.from(
      new Set([
        ...(currentCalibration?.creativeBoundaries || []).slice(0, 2),
        'Glossy stock artificiality',
        'Over-saturated promotional noise',
      ])
    ).slice(0, 4),
  };

  const proposedExpressiveWriteIns = {
    sensoryLanguageWriteIn: `Surfaces anchored in ${extractedMaterials
      .slice(0, 3)
      .join(', ')
      .toLowerCase()} with ${compiledAuraSignals.chromaticTemperature.toLowerCase()} and lived, unvarnished tactile depth.`,
    perceptualGrammarWriteIn: `${compiledAuraSignals.compositionalCadence}; ${compiledAuraSignals.luminanceContrast.toLowerCase()} with disciplined framing and breathing room.`,
    narrativeIntelligenceWriteIn: `Measured, intellectually observant register aligned with ${extractedLineage
      .slice(0, 2)
      .join(' and ')}—allowing imagery and omission to carry weight alongside crisp editorial voice.`,
  };

  const collectiveSummary = `Synthesized across ${populated.length} contact-sheet specimen${
    populated.length === 1 ? '' : 's'
  }: a cohesive dialogue between ${extractedMaterials.slice(0, 2).join(' and ').toLowerCase()}, anchored in ${extractedLineage
    .slice(0, 2)
    .join(' and ')} with ${compiledAuraSignals.chromaticTemperature.toLowerCase()} and ${
    proposedDetailing.printFinishing.paperStock
  } tactile finishing.`;

  const existingOntology = normalizeExpressiveOntology(currentCalibration?.expressiveOntology);

  return {
    analyzedAt: Date.now(),
    slotCount: populated.length,
    collectiveSummary,
    slotReadings,
    proposedAestheticAura,
    proposedExpressiveWriteIns,
    compiledAuraSignals,
    proposedCalibration: {
      visualVocabulary: extractedVocab,
      materiality: extractedMaterials,
      narrativeRegister: ['Chic', 'Cryptic', 'Editorial'],
      culturalLineage: extractedLineage,
      chromatics: {
        favoriteColors: extractedColors,
        rejectedColors: currentCalibration?.chromatics?.rejectedColors || ['#00FF00', '#FF00FF'],
        contrast: 86,
        warmth: 58,
        saturation: 30,
        paletteAssociation: 'Commencer 3x3 Contact Sheet Synthesis',
      },
      composition: {
        spacing: 'Monastic',
        typography: 'Editorial Serif',
        symmetry: 74,
        density: 46,
        imageToTextRatio: 66,
      },
      creativeBoundaries: currentCalibration?.creativeBoundaries || [
        'Neon cyberpunk tropes',
        'Over-saturated HDR bloom',
        'Generic stock photography',
      ],
      editorialIntent:
        'Translate intimate visual evidence into an architectural, museum-grade monograph with unhurried composure.',
      detailing: proposedDetailing,
      editorialFrequency: proposedFrequency,
      commencerSlots: slots,
      expressiveOntology: {
        ...existingOntology,
        aestheticAura: proposedAestheticAura,
        sensoryLanguageWriteIn: proposedExpressiveWriteIns.sensoryLanguageWriteIn,
        perceptualGrammarWriteIn: proposedExpressiveWriteIns.perceptualGrammarWriteIn,
        narrativeIntelligenceWriteIn: proposedExpressiveWriteIns.narrativeIntelligenceWriteIn,
      },
    },
    proposedFrequency,
  };
}

/**
 * Filters TasteGraph nodes so rejected characteristics or rejected nodes are NEVER used as positive generation influences.
 */
export function filterPositiveTasteNodes(nodes: TasteNode[]): TasteNode[] {
  return nodes.filter(
    (n) =>
      n.nodeType !== 'rejected_characteristic' &&
      n.approvalState !== 'rejected' &&
      n.approvalState !== 'proposed'
  );
}

/**
 * Deterministic Pocket Collection Analysis that cites exact source asset IDs and flags insufficient evidence when < 2 items.
 */
export function analyzePocketCollectionDeterministically(
  folderId: string,
  items: PocketItem[]
): CollectionAnalysisReport {
  const sourceAssetIds = items.map((i) => i.id);
  if (items.length < 2) {
    return {
      folderId,
      analyzedAt: Date.now(),
      sourceAssetIds,
      insufficientEvidence: true,
      insufficientReason:
        'At least 2 saved artifacts are required in this folder to synthesize cross-artifact patterns without fabrication.',
      recurringVisualMotifs: [],
      paletteSynthesis: {
        colors: ['#FBF9F5', '#141413'],
        rationale: 'Awaiting additional artifacts for comparative chromatic extraction.',
      },
      referenceLineage: 'Insufficient corpus size (< 2 items).',
      sharedThemes: [],
      reusableStylePrompt: '',
    };
  }

  const titles = items
    .map(
      (i) =>
        i.content.zineTitle ||
        i.content.scriptHeadline ||
        i.content.omenText ||
        i.content.prompt ||
        i.id
    )
    .slice(0, 6);

  const collectedColors = Array.from(
    new Set(items.flatMap((i) => i.content.colors || ['#FBF9F5', '#141413', '#EBE6DF', '#109E6C']))
  ).slice(0, 5);

  return {
    folderId,
    analyzedAt: Date.now(),
    sourceAssetIds,
    insufficientEvidence: false,
    recurringVisualMotifs: [
      'Architectural negative space and framed square plates',
      'High-contrast silver halide grain against warm porcelain stock',
      'Subtle optical refraction and threshold apertures',
    ],
    paletteSynthesis: {
      colors: collectedColors,
      rationale: `Synthesized across ${items.length} artifacts (${sourceAssetIds.slice(0, 3).join(', ')}): warm ivory ground balanced by deep charcoal ink and selective Imperial Green confirmation accents.`,
    },
    referenceLineage: `Derived from saved artifacts [${titles.join(' · ')}], bridging late-modern exhibition catalogues with intimate epistolary fragments.`,
    sharedThemes: ['Structural Restraint', 'Archival Permanence', 'The Observed Proscenium'],
    reusableStylePrompt: `Museum-grade editorial composition informed by collection [${sourceAssetIds.slice(0, 4).join(', ')}]: warm alabaster paper (#FBF9F5), high-contrast Cormorant serif typography, 35mm medium-format grain, and composed negative space.`,
  };
}

export function generateDynamicRefractionAudit(
  items: PocketItem[],
  scope?: RefractionScope,
  options?: {
    analyticalLens?: RefractionAnalyticalLens;
    curatorFocusPrompt?: string;
    curatorAnnotation?: string;
  }
): ClinicalAuditReport {
  const sourceItemIds = items.map((i) => i.id);
  const now = Date.now();
  const lens: RefractionAnalyticalLens = options?.analyticalLens || 'comprehensive';
  const focusPrompt = (options?.curatorFocusPrompt || '').trim();

  if (items.length === 0) {
    return {
      id: `audit_${now}`,
      analyzedAt: now,
      scope: scope || { type: 'all', itemIds: [] },
      sourceItemIds: [],
      analyticalLens: lens,
      curatorFocusPrompt: focusPrompt || undefined,
      curatorAnnotation: options?.curatorAnnotation || undefined,
      diagnosisTitle: 'Awaiting Collection Debris.',
      summaryQuote:
        'The Pocket is empty. Deposit image plates, zine issues, or omens to refract their aesthetic frequency.',
      resonanceScore: 70,
      stabilityPercent: 80,
      chromaticMandate: 'Maintain neutral ivory (#FBF9F5) paper ground until artifacts are catalogued.',
      materialProvenance: 'Uncatalogued archive.',
      semioticDensity: 'Low; waiting for symbolic signs.',
      aestheticTrajectory: 'Dormant; awaiting curator input.',
      structuralRisk: 'Absence of reference material.',
      observedCharacteristics: {
        materialsAndTextures: ['Uncatalogued'],
        paletteAndLight: ['#FBF9F5', '#141413'],
        compositionalForms: ['Standard 12-column grid'],
        concreteArtifactsCited: [],
      },
      interpretiveHypotheses: {
        curatorialIntent: 'Awaiting curator initiation.',
        culturalArchetype: 'The Quiet Archivist',
        subconsciousDrive: 'Preservation of clean slate.',
        criticalTension: 'Potential vs. Manifestation',
      },
    };
  }

  // 1. Synthesize text strings from all items
  const titlesAndHeadlines: string[] = [];
  const allPrompts: string[] = [];
  const collectedColors: string[] = [];
  const typeCounts: Record<string, number> = {};

  items.forEach((item) => {
    typeCounts[item.type] = (typeCounts[item.type] || 0) + 1;
    const title =
      item.content.savedReport?.diagnosisTitle ||
      item.content.mirrorReading?.todaysMotif?.title ||
      item.content.plateHeadline ||
      item.content.zineTitle ||
      item.content.scriptHeadline ||
      item.content.omenText ||
      (item.content.prompt ? item.content.prompt.slice(0, 36) : null) ||
      item.id;
    titlesAndHeadlines.push(`${item.id}: “${title}”`);
    if (item.content.prompt) allPrompts.push(item.content.prompt);
    if (item.content.scriptBody) allPrompts.push(item.content.scriptBody);
    if (item.content.omenText) allPrompts.push(item.content.omenText);
    if (item.content.mirrorReading?.reflectiveInterpretation) {
      allPrompts.push(item.content.mirrorReading.reflectiveInterpretation);
    }
    if (item.content.colors) collectedColors.push(...item.content.colors);
  });

  const fullCorpus = (
    allPrompts.join(' ') +
    ' ' +
    titlesAndHeadlines.join(' ') +
    ' ' +
    focusPrompt
  ).toLowerCase();

  // 2. Multimodal keyword & material recognition
  const detectedMaterials: string[] = [];
  if (/silver halide|35mm|film grain|halide|monochrome|analog/i.test(fullCorpus)) {
    detectedMaterials.push('35mm silver halide emulsion');
  }
  if (/travertine|limestone|stone|honed|marble|masonry/i.test(fullCorpus)) {
    detectedMaterials.push('Honed travertine limestone');
  }
  if (/velvet|silk|drapery|crimson/i.test(fullCorpus)) {
    detectedMaterials.push('Crimson silk velvet drapery');
  }
  if (/frosted|fluted glass|glass|aperture|mirror/i.test(fullCorpus)) {
    detectedMaterials.push('Frosted fluted glass');
  }
  if (/tape|magnetic|cassette|audio|recording/i.test(fullCorpus)) {
    detectedMaterials.push('Recovered magnetic audio tape');
  }
  if (/porcelain|cotton rag|paper|alabaster/i.test(fullCorpus) || detectedMaterials.length === 0) {
    detectedMaterials.push('Uncoated warm cotton rag stock');
  }

  // 3. Thematic clusters
  const isSurveillance = /surveillance|camera|lens|observed|witness|proscenium|bit|gag/i.test(fullCorpus);
  const isHalideStatic = /static|television|monochrome|halide|35mm|grain|dust/i.test(fullCorpus);
  const isArchitectural = /architecture|rotunda|travertine|corbel|joint|reveal|scarpa/i.test(fullCorpus);
  const isRomanticEpistolary = /secret|confession|whisper|love|melancholy|bloom|nocturne/i.test(fullCorpus);

  // 4. Dynamic Diagnosis Title Generation from actual items & selected Analytical Lens
  let diagnosisTitle = 'Chromoluminarist Melancholia.';
  if (lens === 'material_chromatic') {
    diagnosisTitle = isArchitectural
      ? 'Travertine & Silver-Halide Material Assay.'
      : 'Tactile Emulsion & Chromatic Provenance.';
  } else if (lens === 'semiotic_tension') {
    diagnosisTitle = isSurveillance
      ? 'Dialectics of the Fourth-Wall Proscenium.'
      : 'Semiotic Counterpoint & Narrative Thresholds.';
  } else if (lens === 'drift_gap') {
    diagnosisTitle = 'Corpus Drift & Unexplored Archive Horizon.';
  } else if (isSurveillance && isHalideStatic) {
    diagnosisTitle = 'Surveillance Proscenium & Halide Static.';
  } else if (isArchitectural && isHalideStatic) {
    diagnosisTitle = 'Tectonic Halide & Mineral Melancholia.';
  } else if (isRomanticEpistolary && isSurveillance) {
    diagnosisTitle = 'Epistolary Confession Behind Glass.';
  } else if (isRomanticEpistolary) {
    diagnosisTitle = 'Somnambulist Bloom & Epistolary Nocturne.';
  } else if (isArchitectural) {
    diagnosisTitle = 'Travertine Rationalism & Negative Space.';
  } else if (items.length >= 2) {
    const rawWord = items[0].content.zineTitle || items[0].content.prompt?.split(' ')[0] || 'Porcelain';
    const cleanWord = rawWord.replace(/[^\w\s]/g, '').trim();
    diagnosisTitle = `${cleanWord} Refraction Protocol.`;
  }

  // 5. Dynamic Summary Quote based on actual items & lens
  const topMaterial = detectedMaterials[0] || 'silver halide';
  const focusClause = focusPrompt ? ` Guided by curator focus (“${focusPrompt}”), ` : ' ';
  let summaryQuote = isSurveillance
    ? `The collection is anchored in ${topMaterial},${focusClause}staging an observed spectacle where private confession oscillates against the omnipresence of the proscenium.`
    : `The collection operates as a curated loop of architectural restraint,${focusClause}pairing ${topMaterial} with generous margins to preserve ephemeral observations.`;

  if (lens === 'material_chromatic') {
    summaryQuote = `Material audit across ${items.length} specimens reveals a strict devotion to ${detectedMaterials.slice(0, 2).join(' and ')},${focusClause}where physical grain absorbs digital glare.`;
  } else if (lens === 'semiotic_tension') {
    summaryQuote = `Semiotic reading exposes a recurring oscillation between staged theatricality and monastic silence${focusClause}across ${items.length} catalogued artifacts.`;
  } else if (lens === 'drift_gap') {
    summaryQuote = `Longitudinal drift analysis detects strong structural consolidation around ${topMaterial},${focusClause}while flagging under-explored chromatic and sonic counterpoints.`;
  }

  // 6. Resonance & Stability calculation
  const lensOffset =
    lens === 'material_chromatic' ? 3 : lens === 'semiotic_tension' ? 5 : lens === 'drift_gap' ? -4 : 0;
  const resonanceScore = Math.min(98, Math.max(68, 80 + ((items.length * 5 + lensOffset) % 18)));
  const stabilityPercent = Math.max(52, Math.min(94, 85 - ((items.length * 7 - lensOffset) % 28)));

  // 7. Palette extraction
  const uniqueColors = Array.from(
    new Set(collectedColors.length > 0 ? collectedColors : ['#FBF9F5', '#141413', '#109E6C', '#78716C'])
  ).slice(0, 5);

  const chromaticMandate = `Preserve warm ivory ground (${uniqueColors[0] || '#FBF9F5'}) with deep carbon ink (${uniqueColors[1] || '#141413'}); restrict Imperial Green confirmation accents strictly to verified states.`;

  const materialProvenance = `Synthesized directly across ${items.length} artifacts: ${detectedMaterials.join(', ')}. References late-modern cataloguing and intimate epistolary fragments.`;

  const semioticDensity =
    lens === 'semiotic_tension'
      ? `Heightened dialectical density; signifiers (${detectedMaterials.slice(0, 2).join(', ')}) stage an explicit confrontation between observer and observed.`
      : `High; recurring signifiers (${detectedMaterials.slice(0, 2).join(', ')}, frame thresholds, and silence) prioritize material resonance over explanatory text.`;

  const aestheticTrajectory =
    lens === 'drift_gap'
      ? `Consolidating around ${topMaterial}; next issue should introduce a deliberate structural counterweight (e.g., raw acoustic field transcripts or asymmetric Brutalist typography).`
      : `Progressing toward modular, evidence-cited zine spreads where every plate cites verified physical provenance.`;

  const structuralRisk = isSurveillance
    ? `Theatrical paranoia may overshadow intimate emotional vulnerability if the fourth-wall gag is over-iterated.`
    : `Excessive monastic stillness risks static inertia without periodic contrast injections.`;

  const imageAndPlateCount = (typeCounts['image'] || 0) + (typeCounts['saved_plate'] || 0);
  const readingAndOmenCount =
    (typeCounts['omen'] || 0) + (typeCounts['mirror_reading'] || 0) + (typeCounts['script'] || 0);

  // 8. Distinguish Observed Characteristics from Interpretive Hypotheses (Note 02 Requirement)
  const observedCharacteristics = {
    materialsAndTextures: detectedMaterials,
    paletteAndLight: uniqueColors,
    compositionalForms: [
      `${imageAndPlateCount} visual plates & saved spreads (1:1 / 3:4 aspect ratio)`,
      `${typeCounts['zine_card'] || 0} bound zine issues`,
      `${readingAndOmenCount} mirror readings, omens & audio scripts`,
    ],
    concreteArtifactsCited: titlesAndHeadlines.slice(0, 8),
  };

  const interpretiveHypotheses = {
    curatorialIntent: focusPrompt
      ? `Curator Focus (“${focusPrompt}”): The subject deliberately aligns tactile, pre-digital artifacts to test this thesis against hyper-smooth feed interfaces.`
      : 'Mimi Editorial Hypothesis: The curator deliberately gathers tactile, pre-digital artifacts as resistance against hyper-smooth contemporary feed interfaces.',
    culturalArchetype: isSurveillance
      ? 'The Fourth Wall Director'
      : isRomanticEpistolary
      ? 'The Somnambulist'
      : 'The Quiet Archivist',
    subconsciousDrive:
      lens === 'drift_gap'
        ? 'Seeking the uncatalogued blind spot between controlled architectural grid and raw emotional admission.'
        : 'An unyielding pursuit of archival permanence through physical withholding and negative space.',
    criticalTension: isSurveillance
      ? 'Public Spectacle vs. Monastic Concealment'
      : 'Material Permanence vs. Ephemeral Observation',
  };

  return {
    id: `audit_${now}`,
    analyzedAt: now,
    scope: scope || { type: 'all', itemIds: sourceItemIds },
    sourceItemIds,
    analyticalLens: lens,
    curatorFocusPrompt: focusPrompt || undefined,
    curatorAnnotation: options?.curatorAnnotation || undefined,
    diagnosisTitle,
    summaryQuote,
    resonanceScore,
    stabilityPercent,
    chromaticMandate,
    materialProvenance,
    semioticDensity,
    aestheticTrajectory,
    structuralRisk,
    observedCharacteristics,
    interpretiveHypotheses,
  };
}

export function formatRefractionReportMarkdown(report: ClinicalAuditReport): string {
  const dateStr = new Date(report.analyzedAt).toISOString();
  const lensLabel = (report.analyticalLens || 'comprehensive').replace(/_/g, ' ').toUpperCase();
  const lines: string[] = [
    `# ${report.diagnosisTitle}`,
    ``,
    `- **Report ID**: \`${report.id}\``,
    `- **Analyzed At**: ${dateStr}`,
    `- **Analytical Lens**: ${lensLabel}`,
    `- **Resonance Score**: ${report.resonanceScore} / 100`,
    `- **Stability Index**: ${report.stabilityPercent}%`,
  ];
  if (report.curatorFocusPrompt) {
    lines.push(`- **Curator Focus Prompt**: "${report.curatorFocusPrompt}"`);
  }
  if (report.curatorAnnotation) {
    lines.push(``, `## Curator Annotation`, `> ${report.curatorAnnotation}`);
  }
  lines.push(
    ``,
    `## Executive Summary`,
    `> “${report.summaryQuote}”`,
    ``,
    `## 01 // Observed Characteristics`,
    `- **Materials & Media**: ${(report.observedCharacteristics?.materialsAndTextures || []).join(' · ')}`,
    `- **Palette & Light**: ${(report.observedCharacteristics?.paletteAndLight || []).join(', ')}`,
    `- **Compositional Forms**: ${(report.observedCharacteristics?.compositionalForms || []).join('; ')}`,
    `- **Cited Source Artifacts (${report.sourceItemIds?.length || 0})**:`,
    ...(report.observedCharacteristics?.concreteArtifactsCited || []).map((c) => `  - ${c}`),
    ``,
    `## 02 // Interpretive Hypotheses`,
    `- **Curatorial Archetype**: ${report.interpretiveHypotheses?.culturalArchetype || ''}`,
    `- **Curatorial Intent**: ${report.interpretiveHypotheses?.curatorialIntent || ''}`,
    `- **Subconscious Drive**: ${report.interpretiveHypotheses?.subconsciousDrive || ''}`,
    `- **Critical Tension**: ${report.interpretiveHypotheses?.criticalTension || ''}`,
    ``,
    `## 03 // Structural Vectors`,
    `- **Chromatic Mandate**: ${report.chromaticMandate}`,
    `- **Material Provenance**: ${report.materialProvenance}`,
    `- **Semiotic Density**: ${report.semioticDensity}`,
    `- **Aesthetic Trajectory**: ${report.aestheticTrajectory}`,
    `- **Structural Risk**: ${report.structuralRisk}`,
    ``
  );
  return lines.join('\n');
}

export function buildFallbackClinicalAudit(itemsCount: number = 4): ClinicalAuditReport {
  return generateDynamicRefractionAudit(SEED_POCKET.slice(0, itemsCount));
}

function hashTitleForTouchpoint(input: string): number {
  let h = 5381;
  for (let i = 0; i < input.length; i++) {
    h = (h * 33) ^ input.charCodeAt(i);
  }
  return Math.abs(h);
}

function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = String(hex || '').trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return null;
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function wcagContrastRatio(lumA: number, lumB: number): number {
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

function wrapEditorialSvgTitle(raw: string, maxCharsPerLine = 28, maxLines = 2): string[] {
  const cleaned = String(raw || 'EDITORIAL PLATE')
    .replace(/[<>&"']/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return ['EDITORIAL PLATE'];
  const words = cleaned.split(' ');
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else if (!current) {
      lines.push(
        lines.length === maxLines - 1 && i < words.length - 1
          ? `${word.slice(0, maxCharsPerLine - 1)}…`
          : word.slice(0, maxCharsPerLine)
      );
      if (lines.length >= maxLines) return lines;
    } else {
      if (lines.length === maxLines - 1) {
        const remaining = [current, word, ...words.slice(i + 1)].join(' ');
        lines.push(
          remaining.length > maxCharsPerLine
            ? `${remaining.slice(0, maxCharsPerLine - 1).replace(/\s+\S*$/, '') || remaining.slice(0, maxCharsPerLine - 1)}…`
            : remaining
        );
        return lines;
      }
      lines.push(current);
      current = word;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.length > 0 ? lines : ['EDITORIAL PLATE'];
}

export function createEditorialSvgDataUri(
  title: string,
  subtitle: string,
  bgHex: string = '#EBE6DF',
  inkHex: string = '#1C1917',
  accentHex: string = '#109E6C'
): string {
  const titleLines = wrapEditorialSvgTitle(title, 28, 2);
  const safeTitle = titleLines.join(' ');
  const rawSub = String(subtitle || 'ARCHIVE SPECIMEN')
    .replace(/[<>&"']/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const safeSub =
    rawSub.length > 52
      ? `${rawSub.slice(0, 50).replace(/\s+\S*$/, '') || rawSub.slice(0, 50)}…`
      : rawSub;

  const bgRgb = parseHexRgb(bgHex) || [235, 230, 223];
  const resolvedBg = parseHexRgb(bgHex) ? bgHex : '#EBE6DF';
  const bgLum = relativeLuminance(bgRgb);

  const inkRgb = parseHexRgb(inkHex);
  const resolvedInk =
    inkRgb && wcagContrastRatio(bgLum, relativeLuminance(inkRgb)) >= 6.0
      ? inkHex
      : bgLum < 0.35
      ? '#FAF8F5'
      : '#171413';

  const accentRgb = parseHexRgb(accentHex);
  const resolvedAccent =
    accentRgb && wcagContrastRatio(bgLum, relativeLuminance(accentRgb)) >= 2.6
      ? accentHex
      : bgLum < 0.35
      ? '#34D399'
      : '#0D7A53';

  const hash = hashTitleForTouchpoint(`${safeTitle}::${safeSub}::${resolvedBg}::${resolvedInk}`);
  const variant = hash % 6;
  const serial = ((hash % 900000) + 100000).toString();

  let motifMarkup = '';
  if (variant === 0) {
    // Variant 0: Stepped Monolith & Arch
    motifMarkup = `
      <rect x="210" y="230" width="380" height="500" fill="${resolvedInk}" fill-opacity="0.06" stroke="${resolvedInk}" stroke-width="1" stroke-opacity="0.28"/>
      <path d="M 270 730 L 270 410 A 130 130 0 0 1 530 410 L 530 730 Z" fill="none" stroke="${resolvedAccent}" stroke-width="1.75" stroke-opacity="0.72"/>
      <rect x="330" y="340" width="140" height="260" fill="${resolvedAccent}" fill-opacity="0.09" stroke="${resolvedInk}" stroke-width="0.9" stroke-opacity="0.35"/>
      <line x1="160" y1="480" x2="640" y2="480" stroke="${resolvedInk}" stroke-width="0.75" stroke-dasharray="6 6" stroke-opacity="0.3"/>
    `;
  } else if (variant === 1) {
    // Variant 1: Optic Aperture & Contact Grid
    motifMarkup = `
      <rect x="170" y="230" width="460" height="500" fill="none" stroke="${resolvedInk}" stroke-width="0.8" stroke-opacity="0.24"/>
      <line x1="323" y1="230" x2="323" y2="730" stroke="${resolvedInk}" stroke-width="0.6" stroke-opacity="0.2"/>
      <line x1="476" y1="230" x2="476" y2="730" stroke="${resolvedInk}" stroke-width="0.6" stroke-opacity="0.2"/>
      <line x1="170" y1="396" x2="630" y2="396" stroke="${resolvedInk}" stroke-width="0.6" stroke-opacity="0.2"/>
      <line x1="170" y1="563" x2="630" y2="563" stroke="${resolvedInk}" stroke-width="0.6" stroke-opacity="0.2"/>
      <circle cx="400" cy="480" r="165" fill="none" stroke="${resolvedAccent}" stroke-width="1.6" stroke-opacity="0.68"/>
      <circle cx="400" cy="480" r="78" fill="${resolvedInk}" fill-opacity="0.09" stroke="${resolvedInk}" stroke-width="1" stroke-opacity="0.32"/>
    `;
  } else if (variant === 2) {
    // Variant 2: Solstice Horizon & Rotunda
    motifMarkup = `
      <path d="M 140 560 A 260 260 0 0 1 660 560 Z" fill="${resolvedInk}" fill-opacity="0.06" stroke="${resolvedInk}" stroke-width="1.2" stroke-opacity="0.32"/>
      <line x1="110" y1="560" x2="690" y2="560" stroke="${resolvedAccent}" stroke-width="2" stroke-opacity="0.75"/>
      <circle cx="400" cy="390" r="64" fill="${resolvedAccent}" fill-opacity="0.14" stroke="${resolvedAccent}" stroke-width="1.4" stroke-opacity="0.7"/>
      <line x1="400" y1="200" x2="220" y2="740" stroke="${resolvedInk}" stroke-width="0.75" stroke-opacity="0.24"/>
      <line x1="400" y1="200" x2="580" y2="740" stroke="${resolvedInk}" stroke-width="0.75" stroke-opacity="0.24"/>
    `;
  } else if (variant === 3) {
    // Variant 3: Constructivist Diagonal & Diamond Prism
    motifMarkup = `
      <polygon points="400,220 620,480 400,740 180,480" fill="${resolvedInk}" fill-opacity="0.06" stroke="${resolvedAccent}" stroke-width="1.6" stroke-opacity="0.68"/>
      <polygon points="400,295 545,480 400,665 255,480" fill="none" stroke="${resolvedInk}" stroke-width="1" stroke-opacity="0.32"/>
      <line x1="140" y1="250" x2="660" y2="710" stroke="${resolvedInk}" stroke-width="0.9" stroke-opacity="0.26"/>
      <rect x="355" y="435" width="90" height="90" fill="${resolvedAccent}" fill-opacity="0.12"/>
    `;
  } else if (variant === 4) {
    // Variant 4: Dual Analog Tape Reels & Harmonics
    motifMarkup = `
      <circle cx="285" cy="440" r="105" fill="${resolvedInk}" fill-opacity="0.06" stroke="${resolvedInk}" stroke-width="1.2" stroke-opacity="0.34"/>
      <circle cx="285" cy="440" r="32" fill="none" stroke="${resolvedAccent}" stroke-width="1.5" stroke-opacity="0.7"/>
      <circle cx="515" cy="440" r="105" fill="${resolvedInk}" fill-opacity="0.06" stroke="${resolvedInk}" stroke-width="1.2" stroke-opacity="0.34"/>
      <circle cx="515" cy="440" r="32" fill="none" stroke="${resolvedAccent}" stroke-width="1.5" stroke-opacity="0.7"/>
      <line x1="285" y1="335" x2="515" y2="335" stroke="${resolvedAccent}" stroke-width="1.4" stroke-opacity="0.68"/>
      <line x1="200" y1="640" x2="600" y2="640" stroke="${resolvedInk}" stroke-width="1" stroke-opacity="0.36"/>
      <line x1="285" y1="545" x2="400" y2="640" stroke="${resolvedInk}" stroke-width="0.9" stroke-opacity="0.32"/>
      <line x1="515" y1="545" x2="400" y2="640" stroke="${resolvedInk}" stroke-width="0.9" stroke-opacity="0.32"/>
    `;
  } else {
    // Variant 5: Triptych Columns & Suspended Sphere
    motifMarkup = `
      <rect x="165" y="235" width="135" height="490" fill="${resolvedInk}" fill-opacity="0.06" stroke="${resolvedInk}" stroke-width="0.9" stroke-opacity="0.26"/>
      <rect x="332" y="235" width="135" height="490" fill="${resolvedAccent}" fill-opacity="0.1" stroke="${resolvedAccent}" stroke-width="1.3" stroke-opacity="0.62"/>
      <rect x="500" y="235" width="135" height="490" fill="${resolvedInk}" fill-opacity="0.06" stroke="${resolvedInk}" stroke-width="0.9" stroke-opacity="0.26"/>
      <circle cx="400" cy="480" r="110" fill="none" stroke="${resolvedInk}" stroke-width="1.2" stroke-opacity="0.36"/>
    `;
  }

  const titleMarkup =
    titleLines.length === 1
      ? `<text x="400" y="492" text-anchor="middle" fill="${resolvedInk}" font-family="Georgia, serif" font-style="italic" font-size="33">${titleLines[0]}</text>`
      : `<text x="400" y="472" text-anchor="middle" fill="${resolvedInk}" font-family="Georgia, serif" font-style="italic" font-size="31"><tspan x="400" dy="0">${titleLines[0]}</tspan><tspan x="400" dy="42">${titleLines[1]}</tspan></text>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" width="800" height="1000">
    <rect width="800" height="1000" fill="${resolvedBg}"/>
    <rect x="48" y="48" width="704" height="904" fill="none" stroke="${resolvedInk}" stroke-width="1" stroke-opacity="0.24"/>
    <line x1="48" y1="160" x2="752" y2="160" stroke="${resolvedInk}" stroke-width="1" stroke-opacity="0.2"/>
    <line x1="48" y1="820" x2="752" y2="820" stroke="${resolvedInk}" stroke-width="1" stroke-opacity="0.2"/>
    ${motifMarkup}
    <text x="80" y="115" fill="${resolvedInk}" font-family="monospace" font-size="13" letter-spacing="3.5" opacity="0.78">PLATE // ${serial} · STUDIO EDITION</text>
    ${titleMarkup}
    <text x="400" y="885" text-anchor="middle" fill="${resolvedInk}" font-family="sans-serif" font-size="12" letter-spacing="4" opacity="0.78">${safeSub.toUpperCase()}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function buildDefaultSemioticTouchpoints(
  title: string,
  tone: ToneTag = 'Chic',
  seedPrompt: string = '',
  zineId: string = 'zine_default'
): SemioticTouchpointsPlate {
  const cleanPrompt = stripEditorialContextBundle(seedPrompt);
  const inquirySource = cleanPrompt || stripEditorialContextBundle(title) || 'Interdisciplinary Cultural Inquiry';
  const agenda = deriveInquiryResearchAgenda({
    rawText: inquirySource,
    tone,
  });

  const hash = hashTitleForTouchpoint(`${title}|${tone}|${cleanPrompt}|${zineId}`);
  const c0 = agenda.keyConcepts[0] || agenda.primarySubject || 'Primary Phenomenon';
  const c1 = agenda.keyConcepts[1] || agenda.knowledgeDomains[0] || 'Historical Context';
  const domainLead = agenda.knowledgeDomains[0] || 'Interdisciplinary Studies';

  const object: SemioticTouchpointObject = {
    title: `${c0} — Primary Documentary Specimen`,
    category: `${domainLead.split(',')[0]} Artifact`,
    provenanceOrPrice: `Field & Archival Study · ${domainLead.split('&')[0].trim()}`,
    description: `Material and documentary sign-vehicle anchoring "${toEditorialTitleCase(title)}": makes the physical tolerances, institutional rules, and historical traces around ${c0.toLowerCase()} directly legible.`,
    imageUrl: createEditorialSvgDataUri(
      c0.slice(0, 22).toUpperCase(),
      `${domainLead.slice(0, 28)}`,
      '#F7F4EE',
      '#1C1917',
      '#109E6C'
    ),
    isSavedToPocket: false,
  };

  const ANALYTICAL_LEXICON_CONCEPTS = [
    {
      term: 'Palimpsest',
      partOfSpeech: 'noun [Classical Greek /ˈpæl.ɪmp.sɛst/]',
      etymologyOrCadence: 'from palin ("again") + psēstos ("scraped or effaced")',
      definition:
        'A material substrate, institutional ledger, or historical system bearing visible strata of earlier states beneath subsequent revisions.',
      contextualUsage: `“Examining ${c0.toLowerCase()} within "${toEditorialTitleCase(title)}" reveals a palimpsest where older technical and social constraints remain active beneath contemporary reforms.”`,
    },
    {
      term: 'Aporia',
      partOfSpeech: 'noun [Classical Greek /əˈpɔːr.i.ə/]',
      etymologyOrCadence: 'from aporos ("impassable, structural impasse")',
      definition:
        'An irreducible analytical tension in which two competing empirical or institutional claims resist premature synthesis.',
      contextualUsage: `“Rather than smoothing over the friction between ${c0.toLowerCase()} and ${c1.toLowerCase()}, the study holds their aporia in clear view.”`,
    },
    {
      term: 'Indexical Trace',
      partOfSpeech: 'noun phrase [Peircean Semiotics]',
      etymologyOrCadence: 'from Latin index ("indicator, material witness")',
      definition:
        'A sign whose meaning derives from direct physical, causal, or historical contact with the phenomenon it records rather than arbitrary convention.',
      contextualUsage: `“Across ${domainLead.toLowerCase()}, physical wear and operational records around ${c0.toLowerCase()} function as indexical traces rather than mere illustration.”`,
    },
    {
      term: 'Hysteresis',
      partOfSpeech: 'noun [Scientific & Historical Systems /ˌhɪs.təˈriː.sɪs/]',
      etymologyOrCadence: 'from Greek hysterein ("to lag behind, carry memory of prior stress")',
      definition:
        'The dependence of a physical, ecological, or institutional system’s current state on the history of forces previously applied to it.',
      contextualUsage: `“The trajectory of ${c0.toLowerCase()} exhibits clear hysteresis: past structural decisions continue to govern present possibilities.”`,
    },
  ];

  const chosenLex = ANALYTICAL_LEXICON_CONCEPTS[hash % ANALYTICAL_LEXICON_CONCEPTS.length];
  const lexicon = {
    ...chosenLex,
    isSavedToLexicon: false,
  };

  const verifiedGroundingSources = agenda.sources
    .filter((s) => Boolean(s.uri))
    .map((s) => ({ title: s.title, uri: s.uri! }));

  const noveltyKey = `semiotic:${zineId}:${c0.toLowerCase().replace(/\s+/g, '_')}:${hash % 97}`;
  const inquiry = {
    fieldOrTopic: `${domainLead}: ${c0}`,
    guidingQuestion: `Where do formal institutional or theoretical models of ${c0.toLowerCase()} diverge from primary archival, material, or empirical evidence around ${c1.toLowerCase()}?`,
    ...(verifiedGroundingSources.length > 0
      ? { searchGroundingSources: verifiedGroundingSources }
      : {}),
    suggestedScryQuery: agenda.retrievalQueries[0] || `${c0} ${c1} primary sources empirical analysis`,
    noveltyKey,
    sourceIds: agenda.sources.map((s) => s.sourceId),
    searchGroundingBenefit: `Identifies primary archival records, peer-reviewed studies, and institutional documentation across ${domainLead}.`,
  };

  return enrichSemioticTouchpointsWithGroundingLinks(
    {
      id: `semiotic_${zineId}`,
      zineId,
      generationRunId: `run_${hash}`,
      noveltyKey,
      numberCode: 'PLATE 06 // SEMIOTIC TOUCHPOINTS',
      subtitle: 'Three things to carry forward.',
      object,
      lexicon,
      inquiry,
    },
    verifiedGroundingSources
  );
}

export function buildDefaultCelestialPlate(
  _profile?: UserProfile | null,
  zineTitle?: string,
  activeScryTags?: string[],
  explicitAuthorization?: CelestialInput | null
): CelestialCalibrationPlate {
  if (
    explicitAuthorization &&
    explicitAuthorization.isUserAuthorized === true &&
    Boolean(explicitAuthorization.birthDate?.trim())
  ) {
    return defaultCelestialProvider.synthesizeCelestialPlate({
      ...explicitAuthorization,
      zineTitle: explicitAuthorization.zineTitle || zineTitle,
      activeScryTags: explicitAuthorization.activeScryTags || activeScryTags,
    });
  }
  return createUnauthorizedCelestialPlate(zineTitle, activeScryTags);
}

const MINOR_TITLE_WORDS = new Set([
  'a',
  'an',
  'the',
  'and',
  'but',
  'or',
  'nor',
  'for',
  'so',
  'yet',
  'of',
  'in',
  'on',
  'at',
  'to',
  'by',
  'from',
  'with',
  'into',
  'onto',
  'upon',
  'over',
  'under',
  'between',
  'among',
  'through',
  'as',
]);

const PRESERVED_UPPERCASE_TOKENS = new Set([
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'ID',
  'UK',
  'US',
  'EU',
  'TV',
  'FM',
  'AM',
  'ISO',
  'INT.',
  'EXT.',
  'O.S.',
]);

/**
 * Strips any leaked or appended `--- [MIMI EDITORIAL INTELLIGENCE // BOUNDED CONTEXT BUNDLE] ---`
 * metadata blocks, star-tag binding blocks, or internal system directives from user thoughts or prose.
 */
export function stripEditorialContextBundle(rawInput: string = ''): string {
  if (!rawInput) return '';
  let text = String(rawInput);

  // If the text is an already-corrupted fallback paragraph where the bundle leaked inside a quote:
  // e.g. WE BEGIN WITH THE RAW ADMISSION: "... --- [MIMI EDITORIAL INTELLIGENCE // BOUNDED CONTEXT BUNDLE] --- ...". IN THIS ...
  text = text.replace(
    /\s*---\s*\[MIMI EDITORIAL INTELLIGENCE\s*\/\/\s*BOUNDED CONTEXT BUNDLE\][\s\S]*?(?:---\s*\[END EDITORIAL CONTEXT BUNDLE\]\s*---|(?="\.\s+IN THIS\b)|$)/gi,
    ''
  );

  // Strip any remaining bounded context bundle markers or tail metadata sections
  text = text.replace(
    /\s*(?:WORKTABLE DRAFT:|EDITORIAL POSITION:|ANALYZABLE ACCESSIONS\s*\(|SEMIOTIC TOUCHPOINTS\s*\(|APPROVED COMMENTARY BLOCKS:|VISUAL TREATMENT SET:|5-PLATE CAROUSEL\s*&\s*ZINE SEQUENCE:)[\s\S]*$/i,
    ''
  );

  // Strip [EDITORIAL THESIS // ...], [BOUND *NAME-TAG ...] blocks, Studio compiler appendices, PROTOCOL intake prefixes, and [Curatorial Artifact Note: ...]
  text = text
    .replace(/\[EDITORIAL THESIS\s*\/\/[^\]]*\]/gi, '')
    .replace(/\[(?:CELESTIAL CALIBRATION|SEMIOTIC DIRECTIVE|SYSTEM DIRECTIVE|GROUNDING CONTEXT)\s*\/\/[^\]]*\]/gi, '')
    .replace(/\s*\[(?:BIOSEMIOTIC LENS\s*\/\/|STUDIO SESSION CONFIGURATION|PALIMPSEST DIRECTIVE\s*\/\/)[\s\S]*$/i, '')
    .replace(/\[BOUND \*NAME-TAG[\s\S]*$/i, '')
    .replace(/\[Curatorial Artifact Note:[\s\S]*?\]/gi, '')
    .replace(/^PROTOCOL\s+\d+\s*\/\/\s*[^:]+:\s*/i, '')
    .replace(/^Volume \d+ Follow-up to:[^.]+\.\s*(?:Basic Logic:\s*|Base Logic:\s*)?/i, '')
    .replace(/^\s*(?:Subject|Editorial Thesis|User Prompt|Seed Impulse)\s*:\s*/i, '')
    .replace(/(^|\s)\*[A-Za-z][A-Za-z0-9_-]{1,28}\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return text;
}

/**
 * Strips ONLY engine-injected context bundles and compiler appendices while preserving
 * 100% of the creator's verbatim source prompt, including paragraphs, line breaks, and full length.
 */
export function preserveFullUserPrompt(rawInput: string = ''): string {
  if (!rawInput || typeof rawInput !== 'string') return '';
  let text = rawInput.replace(/\r\n/g, '\n');

  // Remove engine-injected bounded context bundles and compiler tail sections
  text = text.replace(
    /\s*---\s*\[MIMI EDITORIAL INTELLIGENCE\s*\/\/\s*BOUNDED CONTEXT BUNDLE\][\s\S]*?(?:---\s*\[END EDITORIAL CONTEXT BUNDLE\]\s*---|$)/gi,
    ''
  );
  text = text.replace(
    /\s*(?:WORKTABLE DRAFT:|EDITORIAL POSITION:|ANALYZABLE ACCESSIONS\s*\(|SEMIOTIC TOUCHPOINTS\s*\(|APPROVED COMMENTARY BLOCKS:|VISUAL TREATMENT SET:|5-PLATE CAROUSEL\s*&\s*ZINE SEQUENCE:)[\s\S]*$/i,
    ''
  );
  text = text
    .replace(/\[EDITORIAL THESIS\s*\/\/[^\]]*\]\s*/gi, '')
    .replace(/\[(?:CELESTIAL CALIBRATION|SEMIOTIC DIRECTIVE|SYSTEM DIRECTIVE|GROUNDING CONTEXT)\s*\/\/[^\]]*\]\s*/gi, '')
    .replace(/\s*\[(?:BIOSEMIOTIC LENS\s*\/\/|STUDIO SESSION CONFIGURATION|PALIMPSEST DIRECTIVE\s*\/\/)[\s\S]*$/i, '')
    .replace(/\s*\[BOUND \*NAME-TAG[\s\S]*$/i, '')
    .replace(/\[Curatorial Artifact Note:[\s\S]*?\]/gi, '')
    .replace(/^PROTOCOL\s+\d+\s*\/\/\s*[^:]+:\s*/i, '')
    .replace(/^\s*(?:Subject|Editorial Thesis|User Prompt|Seed Impulse)\s*:\s*/i, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return text;
}

/**
 * Extracts structured metadata from the bounded context bundle before stripping it,
 * so title formulation and prose synthesis can honor the user's subject & thesis
 * without ever echoing the raw bundle text.
 */
export function extractContextBundleMetadata(rawInput: string = ''): {
  cleanThought: string;
  subject?: string;
  thesis?: string;
  worktableTitle?: string;
} {
  const source = String(rawInput || '');
  const cleanThought = stripEditorialContextBundle(source);

  const subjectMatch = source.match(/\bSubject:\s*([^\n•]+)/i);
  const thesisMatch = source.match(/\bCentral Thesis:\s*([^\n•]+)/i);
  const draftMatch = source.match(/WORKTABLE DRAFT:\s*"([^"]+)"/i);

  const subject = subjectMatch?.[1]?.trim();
  const thesis = thesisMatch?.[1]?.trim();
  const worktableTitle =
    draftMatch?.[1]?.trim() &&
    draftMatch[1].trim().toLowerCase() !== 'objects of affection'
      ? draftMatch[1].trim()
      : undefined;

  return {
    cleanThought: cleanThought || thesis || subject || '',
    subject,
    thesis,
    worktableTitle,
  };
}

/**
 * Converts screaming ALL-CAPS or inconsistent titles into refined editorial Title Case.
 */
export function toEditorialTitleCase(rawTitle: string = ''): string {
  const cleaned = stripEditorialContextBundle(rawTitle)
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'Untitled Monograph';

  // Preserve intentional brand-stylized casings for foundational titles
  if (/^(Mimi::you|Psyche (and|&) (the|The) Feed|Solitairia|Solitaria)\b/.test(cleaned)) {
    return cleaned
      .replace(/\bMIMI::YOU\b/g, 'Mimi::you')
      .replace(/\bSOLITAIRIA\b/g, 'Solitairia')
      .replace(/\bSOLITARIA\b/g, 'Solitaria');
  }

  const words = cleaned.split(' ');
  return words
    .map((word, index) => {
      if (!word) return word;
      if (word === '//' || word === '—' || word === '·' || word === '&') {
        return word;
      }

      // Extract leading/trailing punctuation
      const match = word.match(/^([^A-Za-z0-9]*)([A-Za-z0-9'-]+)([^A-Za-z0-9]*)$/);
      if (!match) return word;
      const [, leading, core, trailing] = match;

      const upperCore = core.toUpperCase();
      if (PRESERVED_UPPERCASE_TOKENS.has(upperCore) || /^ACC\.\d+$/i.test(core)) {
        return `${leading}${upperCore}${trailing}`;
      }

      const lowerCore = core.toLowerCase();
      const prevWord = index > 0 ? words[index - 1] : '';
      const isAfterBreak =
        index === 0 ||
        index === words.length - 1 ||
        /[:—/]$/.test(prevWord) ||
        prevWord === '//';

      if (!isAfterBreak && MINOR_TITLE_WORDS.has(lowerCore)) {
        return `${leading}${lowerCore}${trailing}`;
      }

      // Handle hyphenated words like "Fourth-Wall" or "Post-Digital"
      const casedCore = lowerCore
        .split('-')
        .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1) : part))
        .join('-');

      return `${leading}${casedCore}${trailing}`;
    })
    .join(' ');
}

/**
 * Converts screaming ALL-CAPS paragraphs into calm, literary sentence case
 * while stripping any leaked context bundle blocks.
 */
export function normalizeEditorialSentenceCase(rawText: string = ''): string {
  if (!rawText) return '';
  const cleaned = stripEditorialContextBundle(rawText);
  if (!cleaned) return '';

  const letters = cleaned.replace(/[^A-Za-z]/g, '');
  if (!letters) return cleaned;

  const upperCount = letters.replace(/[^A-Z]/g, '').length;
  const upperRatio = upperCount / letters.length;

  // If the text is already natural mixed case (under 55% uppercase), return cleaned text
  if (upperRatio < 0.55) {
    return cleaned;
  }

  // Otherwise, convert from screaming ALL-CAPS to natural literary sentence case
  const lowered = cleaned.toLowerCase();

  // Capitalize first letter of sentences (start of text, or after . ! ? — : ")
  let result = lowered.replace(
    /(^\s*["'“‘(]*|[.!?—]\s+["'“‘(]*|:\s+["'“‘(]+)([a-z])/g,
    (_, prefix: string, char: string) => `${prefix}${char.toUpperCase()}`
  );

  // Restore standalone pronoun "I" and Roman numerals / archival codes
  result = result
    .replace(/\bi\b/g, 'I')
    .replace(/\bacc\.(\d+)\b/gi, (_, num) => `ACC.${num}`)
    .replace(/\bmimi\b/gi, 'Mimi')
    .replace(/\bact\s+(i|ii|iii|iv|v)\b/gi, (_, roman) => `Act ${roman.toUpperCase()}`);

  return result;
}

/**
 * Formulates a unique, evocative editorial Title-Case title rather than a naive
 * parsed slice of the user's raw query words.
 */
export function formulateUniqueZineTitle(
  rawInput: string = '',
  tone: ToneTag = 'Chic',
  entropySeed: number = 0
): string {
  const { cleanThought, subject, thesis, worktableTitle } =
    extractContextBundleMetadata(rawInput);

  if (worktableTitle && worktableTitle.length >= 4 && worktableTitle.length <= 56) {
    return toEditorialTitleCase(worktableTitle);
  }

  const combined = `${subject || ''} ${thesis || ''} ${cleanThought}`.toLowerCase();
  const hash = hashTitleForTouchpoint(`${combined}|${tone}|${entropySeed}`);

  if (rawInput.trim().length > 0) {
    const agenda = deriveInquiryResearchAgenda({ rawText: rawInput, tone });
    const c0 = agenda.keyConcepts[0];
    const c1 = agenda.keyConcepts[1];
    if (c0 && c1 && c0.toLowerCase() !== c1.toLowerCase()) {
      const DOMAIN_TITLE_PATTERNS = [
        `${c0} & the ${c1}`,
        `Studies in ${c0}`,
        `Between ${c0} and ${c1}`,
        `On ${c0}: A Critical Folio`,
        `The ${c0} Ledger`,
        `Contours of ${c0}`,
      ];
      return toEditorialTitleCase(DOMAIN_TITLE_PATTERNS[hash % DOMAIN_TITLE_PATTERNS.length]);
    }
    if (c0) {
      const SINGLE_PATTERNS = [
        `Studies in ${c0}`,
        `The ${c0} Ledger`,
        `Notes Toward ${c0}`,
        `Anatomy of ${c0}`,
      ];
      return toEditorialTitleCase(SINGLE_PATTERNS[hash % SINGLE_PATTERNS.length]);
    }
  }

  const TONE_TITLES: Record<string, string[]> = {
    Chic: [
      'A Study in Deliberate Restraint',
      'The Discipline of Surface',
      'Notes on Quiet Authority',
      'Measured Proportions',
    ],
    Romantic: [
      'Fever in the Intermission',
      'Where the Light Lingers',
      'A Treatise on Tenderness',
      'Letters Kept in Margin',
    ],
    Cryptic: [
      'Coordinates of the Vanishing Point',
      'The Cipher in the Margin',
      'An Index of Omissions',
      'Signals Across the Interval',
    ],
    Brutalist: [
      'Load-Bearing Structure',
      'Mass & Negative Space',
      'Unadorned Proportions',
      'The Structural Covenant',
    ],
    Academic: [
      'Classification of the Contested',
      'Index of Structural Faults',
      'A Comparative Monograph',
      'Notes on Primary Evidence',
    ],
  };

  const fallbackPool = TONE_TITLES[tone] || TONE_TITLES.Chic;
  return fallbackPool[hash % fallbackPool.length];
}

export function buildDefaultScreenwritePlate(
  title: string,
  seedPrompt: string = '',
  tone: ToneTag = 'Chic'
): ScreenwritePlate {
  const cleanTitle = toEditorialTitleCase(title);
  const cleanPrompt = stripEditorialContextBundle(seedPrompt);
  const agenda = deriveInquiryResearchAgenda({
    rawText: cleanPrompt || cleanTitle,
    tone,
  });
  const hash = hashTitleForTouchpoint(`${cleanTitle}|${cleanPrompt}|${tone}`);
  const c0 = agenda.keyConcepts[0] || agenda.primarySubject;
  const c1 = agenda.keyConcepts[1] || agenda.knowledgeDomains[0];
  const domainLead = agenda.knowledgeDomains[0] || 'Archival Study Room';

  const heading = `Int. ${domainLead.split(',')[0]} Reading Table — Late Afternoon`;
  const setting = `Primary documentation, working diagrams, and annotated records concerning ${c0.toLowerCase()} are arranged across a long inspection table.`;
  const action = `An investigator compares official specifications for ${c1.toLowerCase()} against physical and historical evidence from "${cleanTitle}", marking each point where institutional record and material reality diverge.`;
  const atmosphere = `Quiet room acoustics, measured daylight across archival folios, pencil graphite on rag index cards.`;

  return {
    id: `screenwrite_${hash}`,
    sceneHeading: heading,
    setting,
    action,
    sensoryAtmosphere: atmosphere,
    dialogue: [
      {
        character: 'INVESTIGATOR',
        parenthetical: 'comparing two contradictory records',
        line: `The official taxonomy treats ${c0.toLowerCase()} as settled, yet the material evidence points toward an unresolved fault line.`,
      },
      {
        character: 'ARCHIVIST',
        parenthetical: 'setting down the primary dossier',
        line: cleanPrompt
          ? `Every summary of ${truncateText(cleanPrompt, 80).toLowerCase()} omits the friction that made the system contested in the first place.`
          : `Every institutional summary omits the friction that made "${cleanTitle}" contested in the first place.`,
      },
      {
        character: 'INVESTIGATOR',
        parenthetical: 'annotating the margin',
        line: `Then we publish both the documented record and its limits—without pretending the contradiction has been resolved.`,
      },
    ],
    visualPrompt: `Documentary medium-format still, ${heading}, study of ${c0.toLowerCase()} and ${c1.toLowerCase()}, natural directional light`,
    imageUrl: createEditorialSvgDataUri(
      'PLATE 02 // SCREENWRITE',
      `${c0.slice(0, 26).toUpperCase()}`,
      '#18181B',
      '#FAF8F5',
      '#109E6C'
    ),
  };
}

export function buildDefaultConclusionPlate(
  title: string,
  structuralConclusion?: string,
  provocation?: string,
  seedPrompt: string = ''
): ConclusionPlate {
  const cleanTitle = toEditorialTitleCase(title);
  const cleanPrompt = stripEditorialContextBundle(seedPrompt);
  const intel = synthesizeDeterministicResearchIntelligence({
    rawText: cleanPrompt || cleanTitle,
  });
  const c0 = intel.inquiryInterpretation.primarySubject;
  const cleanConclusion = structuralConclusion
    ? normalizeEditorialSentenceCase(structuralConclusion)
    : intel.editorialSynthesis;

  return {
    id: `conclusion_${hashTitleForTouchpoint(cleanTitle)}`,
    title: `Closing Synthesis — ${cleanTitle}`,
    centralQuestionRevisited:
      provocation ||
      `What survives critical scrutiny in "${intel.inquiryInterpretation.cleanInquiry}" once documented evidence is separated from inherited convention?`,
    keyDiscoveries: [
      `Across ${intel.knowledgeDomains.slice(0, 2).join(' and ')}, ${c0.toLowerCase()} is shaped by recurring friction between formal codification and situated material practice.`,
      `Thematic clustering around ${intel.clusters.slice(0, 2).map((c) => c.name).join(' and ')} clarifies how technical constraints and institutional incentives interact.`,
      `Explicit provenance boundaries distinguish verified primary records from analytical inference across "${cleanTitle}".`,
    ],
    unresolvedTensions: intel.contradictionsAndOpenQuestions.slice(0, 2),
    finalEditorialObservation: cleanConclusion,
    imagePrompt: `Documentary colophon plate for "${cleanTitle}" grounded in ${intel.knowledgeDomains[0].toLowerCase()}, natural directional lighting`,
    imageUrl: createEditorialSvgDataUri(
      'PLATE 08 // CONCLUSION',
      `Closing Synthesis · ${cleanTitle.slice(0, 22)}`,
      '#F7F4EE',
      '#1C1917',
      '#109E6C'
    ),
  };
}

export function buildArtifactBox(
  zine: ZineContent,
  zineId: string = 'zine_active'
): ZineArtifactBoxItem[] {
  const items: ZineArtifactBoxItem[] = [];

  // 1. Source Specimen: Cover / Hero Asset
  if (zine.pages[0]?.originalMediaUrl || zine.coverMediaUrl) {
    items.push({
      id: `art_cover_${zineId}`,
      type: 'image',
      sourceCategory: 'source_specimen',
      specimenHandle: '@HeroPlate',
      authorHandle: 'studio_edition',
      title: `${toEditorialTitleCase(zine.title)} (Hero Monograph Plate)`,
      description: zine.coverImagePrompt || zine.pages[0]?.imagePrompt || 'Primary cover visual study.',
      imageUrl: zine.coverMediaUrl || zine.pages[0]?.originalMediaUrl,
      metaLabel: 'SOURCE SPECIMEN · HERO COVER PLATE',
      savedAt: Date.now(),
      isDepositedToPocket: false,
    });
  }

  // 2. Real Uploaded Studio Materials (if present)
  if (Array.isArray(zine.sourceArtifacts) && zine.sourceArtifacts.length > 0) {
    zine.sourceArtifacts.slice(0, 2).forEach((artifact, idx) => {
      items.push({
        id: `art_upload_${zineId}_${idx}`,
        type: 'image',
        sourceCategory: 'uploaded_material',
        authorHandle: 'studio_author',
        title: `Supplied Studio Asset 0${idx + 1}`,
        description: artifact.analysis || `User-supplied ${artifact.type} asset bound to issue.`,
        imageUrl: artifact.url,
        metaLabel: `UPLOADED MATERIAL · ${artifact.type.toUpperCase()}`,
        savedAt: Date.now() - (idx + 1) * 60000,
        isDepositedToPocket: false,
      });
    });
  }

  // 3. Semiotic Touchpoints Object
  if (zine.semioticTouchpoints?.object) {
    const obj = zine.semioticTouchpoints.object;
    items.push({
      id: `art_obj_${zineId}`,
      type: 'object',
      sourceCategory: 'source_specimen',
      specimenHandle: '@PrimaryArtifact',
      authorHandle: 'mimi_archive',
      title: obj.title || obj.primaryObject || 'Documentary Specimen',
      description: obj.description || obj.provocationNote || '',
      metaLabel: `SOURCE SPECIMEN · ${(obj.category || 'OBJECT').toUpperCase()}`,
      sourceUri: obj.sourceUri,
      imageUrl: obj.imageUrl,
      savedAt: Date.now(),
      isDepositedToPocket: false,
    });
  }

  // 4. Mimi Interpretation: Lexicon & Research Inquiry
  if (zine.semioticTouchpoints?.lexicon) {
    const lex = zine.semioticTouchpoints.lexicon;
    items.push({
      id: `art_lex_${zineId}`,
      type: 'lexicon',
      sourceCategory: 'mimi_interpretation',
      authorHandle: 'mimi_curator',
      title: lex.term || lex.termA || 'Analytical Term',
      description: `${lex.definition || ''} ${lex.contextualUsage || ''}`.trim(),
      metaLabel: `MIMI INTERPRETATION · LEXICON (${lex.partOfSpeech || 'NOUN'})`,
      imageUrl: createEditorialSvgDataUri(
        (lex.term || 'LEXICON').toUpperCase(),
        'SEMIOTIC LEXICON ENTRY',
        '#FBF9F5',
        '#141413',
        '#109E6C'
      ),
      savedAt: Date.now() - 240000,
      isDepositedToPocket: false,
    });
  }

  if (zine.semioticTouchpoints?.inquiry) {
    const inq = zine.semioticTouchpoints.inquiry;
    items.push({
      id: `art_inq_${zineId}`,
      type: 'inquiry',
      sourceCategory: 'mimi_interpretation',
      authorHandle: 'mimi_curator',
      title: inq.fieldOrTopic || inq.interrogationQuestion || 'Research Inquiry',
      description: inq.guidingQuestion || inq.curatorialThesis || '',
      metaLabel: `MIMI INTERPRETATION · RESEARCH INQUIRY`,
      imageUrl: createEditorialSvgDataUri(
        'RESEARCH HORIZON',
        (inq.fieldOrTopic || 'INQUIRY').slice(0, 28).toUpperCase(),
        '#18181B',
        '#F4F4F5',
        '#109E6C'
      ),
      savedAt: Date.now() - 300000,
      isDepositedToPocket: false,
    });
  }

  return items;
}

export function buildFallbackZine(
  rawThought: string,
  tone: ToneTag,
  handle: string = 'subject_11e2',
  options?: {
    activeAnchors?: any[];
    linkedContinuumTitles?: string[];
    driftLevel?: number;
    entropySeed?: number;
    tailorGuide?: TailorStudioGuideConfig | null;
    biosemiotics?: { enabled?: boolean; mode?: string; analysis?: any };
    obsidianMirror?: { enabled?: boolean };
    studioConfig?: StudioSessionConfig;
    sessionProvenance?: StudioSessionProvenance;
    outputType?: StudioOutputType;
    compositionMode?: string;
    creativeMode?: CreativeDirectionMode;
    compositionalIntent?: import('../types').CompositionalIntentInput;
    gatewayPacket?: import('../types').CompositionalGatewayPacket;
    useSearch?: boolean;
    precomputedIntelligence?: ZineResearchIntelligence;
  }
): ZineContent {
  const { cleanThought, subject, thesis } = extractContextBundleMetadata(rawThought);
  const clean =
    cleanThought ||
    thesis ||
    subject ||
    'Untethered observation in late afternoon light.';

  const meaningfulWords = `${subject || ''} ${clean}`
    .replace(/[^a-zA-Z0-9\s'-]/g, ' ')
    .split(/\s+/)
    .filter(
      (w) =>
        w.length > 2 &&
        !/^(the|and|for|with|from|that|this|into|when|what|where|your|you|are|was|were|have|has|can|tell|merely|where|exceeds|its)$/i.test(
          w
        )
    );

  const focalWords = meaningfulWords.slice(0, 4);
  const primarySubject = toEditorialTitleCase(focalWords[0] || 'Threshold');
  const secondarySubject = toEditorialTitleCase(
    focalWords[1] || focalWords[0] || 'Aperture'
  );
  const tertiarySubject = toEditorialTitleCase(
    focalWords[2] || focalWords[1] || 'Residue'
  );

  const anchorLabels = Array.isArray(options?.activeAnchors)
    ? options!.activeAnchors
        .map((a: any) => (typeof a === 'string' ? a : a?.label))
        .filter(Boolean)
    : [];
  const isUnbounded = anchorLabels.length === 0;
  const anchorSummary = isUnbounded
    ? `Unbounded Studio Synthesis (${primarySubject.toLowerCase()} / ${secondarySubject.toLowerCase()})`
    : anchorLabels.slice(0, 3).join(' · ');

  const entropy = options?.entropySeed ?? 0;
  const hash = hashTitleForTouchpoint(
    `${clean}|${tone}|${anchorLabels.join(',')}|${entropy}`
  );

  const title = formulateUniqueZineTitle(rawThought, tone, entropy);

  const PALETTE_SWATCHES = [
    {
      coverBg: '#FFFFFF',
      coverInk: '#171413',
      act1Bg: '#000000',
      act1Ink: '#F5F5F7',
      act2Bg: '#0D0C0D',
      act2Ink: '#E6E4E2',
      act3Bg: '#F7F7F8',
      act3Ink: '#171413',
      accent: '#171413',
    },
    {
      coverBg: '#F4EFE6',
      coverInk: '#241E1B',
      act1Bg: '#151210',
      act1Ink: '#F4EFE6',
      act2Bg: '#EAE2D6',
      act2Ink: '#241E1B',
      act3Bg: '#201B18',
      act3Ink: '#DDD2C4',
      accent: '#6E5245',
    },
    {
      coverBg: '#101012',
      coverInk: '#EEECEA',
      act1Bg: '#F5F4F2',
      act1Ink: '#141416',
      act2Bg: '#18181A',
      act2Ink: '#EEECEA',
      act3Bg: '#222124',
      act3Ink: '#EEECEA',
      accent: '#A8A39E',
    },
    {
      coverBg: '#F6F1EA',
      coverInk: '#1C1414',
      act1Bg: '#130D0E',
      act1Ink: '#F4ECE8',
      act2Bg: '#281A1D',
      act2Ink: '#F4ECE8',
      act3Bg: '#EDE5DA',
      act3Ink: '#1C1414',
      accent: '#8B1E22',
    },
  ];
  const swatch = PALETTE_SWATCHES[hash % PALETTE_SWATCHES.length];

  const ARCHETYPES = [
    'The Sovereign Observer',
    'The Nocturnal Cartographer',
    'The Tactile Structuralist',
    'The Epistolary Witness',
    'The Counter-Archivist',
    'The Flâneur of Static',
  ];
  const archetype_identity = ARCHETYPES[hash % ARCHETYPES.length];

  const MIRROR_EPIGRAPHS = [
    `What remains in "${truncateText(clean, 72)}" is not the spectacle itself, but the architecture built to contain it.`,
    `Between ${primarySubject.toLowerCase()} and ${secondarySubject.toLowerCase()}, the margin speaks with greater permanence than the declaration.`,
    `In a ${tone.toLowerCase()} register, every omission around ${primarySubject.toLowerCase()} becomes a deliberate coordinate.`,
    `We do not archive "${truncateText(clean, 64)}" to embalm the past; we bind it to test the weight of the present.`,
  ];
  const oracular_mirror = MIRROR_EPIGRAPHS[hash % MIRROR_EPIGRAPHS.length];

  const CONCLUSION_THESES = [
    `When ${primarySubject.toLowerCase()} meets ${secondarySubject.toLowerCase()}, institutional convention yields to observable material constraint.`,
    `A rigorous account of ${primarySubject.toLowerCase()} requires explicit evidentiary boundaries rather than inherited consensus.`,
    `Across ${primarySubject.toLowerCase()} and ${tertiarySubject.toLowerCase()}, form records the historical forces that shaped its production.`,
    `Separating documented trace from speculative analogy clarifies what remains genuinely contested in ${primarySubject.toLowerCase()}.`,
  ];
  const structuralConclusion =
    CONCLUSION_THESES[hash % CONCLUSION_THESES.length];

  const resolvedCreativeMode = normalizeCreativeDirectionMode(options?.creativeMode);
  const provocation = buildUniqueContinuumProvocation({
    title,
    seedPrompt: clean,
    structuralConclusion,
    firstActHeadline: `${primarySubject} at the Threshold`,
    lastActHeadline: `Permanence of ${tertiarySubject}`,
    creativeMode: resolvedCreativeMode,
  });

  const coverSvg = createEditorialSvgDataUri(
    title,
    `${tone.toUpperCase()} EDITION · ${isUnbounded ? 'UNBOUNDED' : anchorLabels[0]?.toUpperCase() || 'BOUND'}`,
    swatch.coverBg,
    swatch.coverInk,
    swatch.accent
  );

  const researchIntelligence =
    options?.precomputedIntelligence ||
    synthesizeDeterministicResearchIntelligence({
      rawText: rawThought,
      tone,
      outputType: options?.outputType || 'zine',
      compositionMode: options?.compositionMode || 'standard',
      activeAnchors: options?.activeAnchors,
      linkedContinuumTitles: options?.linkedContinuumTitles,
      entropySeed: entropy,
    });

  const semiotic = buildDefaultSemioticTouchpoints(
    title,
    tone,
    clean,
    `zine_${hash}`
  );
  const celestial = buildDefaultCelestialPlate(
    null,
    title,
    isUnbounded
      ? [primarySubject, secondarySubject]
      : anchorLabels.slice(0, 2),
    (options as any)?.celestialAuthorization || null
  );
  const screenwritePlate = buildDefaultScreenwritePlate(title, clean, tone);
  const conclusionPlate = buildDefaultConclusionPlate(
    title,
    structuralConclusion,
    provocation,
    clean
  );

  const bioLensFromConfig = options?.studioConfig?.studio?.intelligence?.lenses?.find(
    (l) => l.id === 'biosemiotic'
  );
  const biosemioticsEnabled = Boolean(
    options?.biosemiotics?.enabled || bioLensFromConfig
  );
  const obsidianMirrorLensFromConfig = options?.studioConfig?.studio?.intelligence?.lenses?.find(
    (l) => l.id === 'obsidian_mirror'
  );
  const obsidianMirrorEnabled = Boolean(
    options?.obsidianMirror?.enabled || obsidianMirrorLensFromConfig
  );
  const biosemioticsPlate = biosemioticsEnabled ? {
    mode: (options?.biosemiotics?.mode as any) || bioLensFromConfig?.mode || 'morphological',
    concept: `Biosemiotics of ${title}`,
    biologicalDefinition: `Biological sign processes translate environmental gradients and structural tension in "${truncateText(clean, 60)}" into adaptive form.`,
    creativeApplication: `Mapping biological signaling dynamics onto editorial hierarchy and spatial structure.`,
    relationshipType: 'Symbiotic Metaphor',
    morphologicalPrinciple: 'Boundary Permeability & Adaptive Signal Routing',
    signClassification: 'Indexical Semiosis / Structural Form',
    guardrailsNotice: 'Maintains rigorous biological grounding without unverified anthropomorphic projection.',
  } : undefined;

  const materialsText = isUnbounded
    ? `Documentary study sheets, ${primarySubject.toLowerCase()} field notes, ${researchIntelligence.knowledgeDomains[0].toLowerCase()} index`
    : `${anchorLabels.slice(0, 3).join(', ')}, archival study documentation`;

  const subjectPhrase = subject
    ? subject.toLowerCase()
    : primarySubject.toLowerCase();

  const act1Subhead = `Act I // Premise of ${primarySubject}`;
  const act1Headline = `${primarySubject} at the Threshold`;
  const act1Body = `We begin with a quiet admission: "${truncateText(clean, 140)}." In this ${tone.toLowerCase()} calibration, ${subjectPhrase} is approached not as an isolated ornament, but as a spatial and tactile proposition. ${
    isUnbounded
      ? `Working directly from the unvarnished studio draft in UNBOUNDED STUDIO MODE, the spread sets aside inherited templates to study the tension between ${primarySubject.toLowerCase()} and ${secondarySubject.toLowerCase()}.`
      : `Anchored by ${anchorSummary.toUpperCase()}, the composition frames ${primarySubject.toLowerCase()} against deliberate negative space so every surface crease remains legible.`
  }`;

  const act2Subhead = `Act II // Refraction of ${secondarySubject}`;
  const act2Headline = `The ${secondarySubject} Interval`;
  const act2Body = `As the light shifts across the second plate, the underlying cadence of the material comes into focus. Where ${primarySubject.toLowerCase()} established the outer contour, ${secondarySubject.toLowerCase()} introduces friction, patina, and lived wear. The reader is invited to measure the exact distance between what was intended and what the scene itself remembers.`;

  const act3Subhead = `Act III // Cultural Touchpoint of ${tertiarySubject}`;
  const act3Headline = `Index of ${tertiarySubject}`;
  const act3Body = `Every observation carries a lineage. Here, ${tertiarySubject.toLowerCase()} intersects with "${semiotic.lexicon.term}"—${(semiotic.lexicon.definition || '').toLowerCase()} Rather than treating ${primarySubject.toLowerCase()} as a fleeting mood, the third spread anchors it as verifiable cultural evidence alongside ${semiotic.object.title}.`;

  const act4Subhead = `Act IV // Critical Interpretation`;
  const act4Headline = `Between ${primarySubject} and Silence`;
  const act4Body = `When we look closer at ${primarySubject.toLowerCase()} and ${secondarySubject.toLowerCase()}, the conventional boundary between observer and stage dissolves. What initially appeared as spontaneous atmosphere reveals a rigorous internal geometry—an unspoken contract between the lens, the room tone, and the witness who refuses to look away.`;

  const act5Subhead = `Act V // Coda for ${tertiarySubject}`;
  const act5Headline = `Permanence of ${tertiarySubject}`;
  const act5Body = `In the closing movement, ${tertiarySubject.toLowerCase()} consolidates the issue’s editorial position. No longer a passing impression, the observation settles into archival permanence. ${structuralConclusion}`;

  const baseZine: ZineContent = {
    title,
    archetype_identity,
    culturalContext: isUnbounded
      ? `Unbounded ${tone} studio inquiry into ${primarySubject.toLowerCase()} and ${secondarySubject.toLowerCase()}.`
      : `${tone} curatorial synthesis anchored in ${anchorSummary}.`,
    seedPrompt: clean,
    provocation,
    creativeDirectionMode: resolvedCreativeMode,
    ...(options?.compositionalIntent ? { compositionalIntent: options.compositionalIntent } : {}),
    ...(options?.gatewayPacket ? { gatewayPacket: options.gatewayPacket } : {}),
    structuralConclusion,
    screenwritePlate,
    conclusionPlate,
    biosemioticsPlate,
    tombstone: {
      title,
      temporal_range: `ca. ${new Date().getFullYear()} · Studio Edition`,
      materials: materialsText,
      source: `Mimi Studio · @${handle}${isUnbounded ? ' (Unbounded)' : ''}`,
      accession_note: `ISSUE_ID // ${(hash % 89999999 + 10000000).toString()}`,
    },
    oracular_mirror,
    expanded_reflection: `In examining "${truncateText(clean, 120)}", this ${tone.toLowerCase()} issue investigates how ${primarySubject.toLowerCase()} and ${secondarySubject.toLowerCase()} construct their own interior weather. ${
      isUnbounded
        ? `Because the curator elected to work directly from raw studio observations, every plate in "${title}" emerges from the tactile vocabulary of the source material itself.`
        : `Guided by the active studio anchors (${anchorSummary}), the argument unfolds across five distinct movements—moving from immediate threshold observation to structural permanence.`
    } Rather than smoothing away the friction of ${tertiarySubject.toLowerCase()}, the layout preserves the shadow gap where interpretation resides.`,
    coverMediaUrl: coverSvg,
    coverImagePrompt: `Museum-grade editorial monograph cover for "${title}" exploring ${truncateText(clean, 90)}, ${tone} tone, medium format photography`,
    analysis: {
      visualPalette: [
        swatch.coverBg,
        swatch.act1Bg,
        swatch.act2Bg,
        swatch.accent,
        swatch.coverInk,
      ],
      colorTheory: `Calibrated for "${title}" in a ${tone} register: pairing ${swatch.coverBg} porcelain stock against ${swatch.act1Bg} lead-grain plates and ${swatch.accent} ink accents.`,
      emotionalPalette: [tone, primarySubject, secondarySubject],
      recurringThemes: [
        primarySubject,
        secondarySubject,
        isUnbounded ? 'Unbounded Form' : anchorLabels[0] || tertiarySubject,
      ],
      centralMetaphor: `The interval between ${primarySubject.toLowerCase()} and ${secondarySubject.toLowerCase()} held within "${truncateText(clean, 50)}".`,
      vibeIndex: [
        tone.toLowerCase(),
        primarySubject.toLowerCase(),
        secondarySubject.toLowerCase(),
        isUnbounded ? 'unbounded' : 'anchored',
      ],
    },
    pages: [
      {
        id: `plate_${hash}_01`,
        pageNumber: 1,
        layoutType: 'split-image-text' as const,
        headline: act1Headline,
        subhead: act1Subhead,
        bodyCopy: act1Body,
        imagePrompt: `Editorial photography for ${act1Headline}: "${truncateText(clean, 90)}", focusing on ${primarySubject.toLowerCase()} and ${anchorSummary}, ${tone} lighting, medium format film`,
        originalMediaUrl: createEditorialSvgDataUri(
          act1Headline,
          `${act1Subhead} · ${title.slice(0, 20)}`,
          swatch.act1Bg,
          swatch.act1Ink,
          swatch.accent
        ),
      },
      {
        id: `plate_${hash}_02`,
        pageNumber: 2,
        layoutType: 'split-image-text' as const,
        headline: act2Headline,
        subhead: act2Subhead,
        bodyCopy: act2Body,
        imagePrompt: `Architectural and tactile study for ${act2Headline}: ${secondarySubject.toLowerCase()} refracted through "${truncateText(clean, 90)}", ${tone} atmosphere`,
        originalMediaUrl: createEditorialSvgDataUri(
          act2Headline,
          `${act2Subhead} · ${secondarySubject}`,
          swatch.act2Bg,
          swatch.act2Ink,
          swatch.accent
        ),
      },
      {
        id: `plate_${hash}_03`,
        pageNumber: 3,
        layoutType: 'museum-label' as const,
        headline: act3Headline,
        subhead: act3Subhead,
        bodyCopy: act3Body,
        imagePrompt: `Archival specimen study for ${act3Headline}: ${tertiarySubject.toLowerCase()} and ${semiotic.object.title}, medium format contact sheet`,
        originalMediaUrl: createEditorialSvgDataUri(
          act3Headline,
          `${act3Subhead} · ${tertiarySubject}`,
          swatch.act3Bg,
          swatch.act3Ink,
          swatch.accent
        ),
      },
      {
        id: `plate_${hash}_04`,
        pageNumber: 4,
        layoutType: 'split-image-text' as const,
        headline: act4Headline,
        subhead: act4Subhead,
        bodyCopy: act4Body,
        imagePrompt: `High-contrast documentary study for ${act4Headline}: ${primarySubject.toLowerCase()} and ${secondarySubject.toLowerCase()} in ${tone} atmosphere, medium-format composition`,
        originalMediaUrl: createEditorialSvgDataUri(
          act4Headline,
          `${act4Subhead} · ${primarySubject}`,
          swatch.coverInk,
          swatch.coverBg,
          swatch.accent
        ),
      },
    ].slice(0, Math.max(2, Math.min(4, researchIntelligence.blueprint.actCount))),
    semioticTouchpoints: semiotic,
    celestialCalibration: celestial,
    researchIntelligence,
    editorialBlueprint: researchIntelligence.blueprint,
    voiceoverScript: `Listen closely to the margin of "${title}". When ${primarySubject.toLowerCase()} meets ${secondarySubject.toLowerCase()}, nothing is accidental. ${oracular_mirror}`,
    ambientDirection: `${tone} room tone with subtle resonant harmonics inspired by ${primarySubject.toLowerCase()} and ${secondarySubject.toLowerCase()}.`,
  };

  // Apply granular Studio Tailor Profile Guide overrides when active
  const guide = options?.tailorGuide;
  if (guide && guide.enabled) {
    const cal = guide.calibration;
    const dna = guide.styleDna || (cal ? compileStyleDna(cal) : undefined);
    const detailing = cal?.detailing || DEFAULT_TAILOR_DETAILING;

    if (guide.applyToImages && dna) {
      const currentPalette = baseZine.analysis?.visualPalette || [];
      const hexes = dna.paletteHexes && dna.paletteHexes.length >= 3 ? dna.paletteHexes : currentPalette;
      if (baseZine.analysis) {
        baseZine.analysis.visualPalette = hexes.slice(0, 5);
      }
      const opticalTag =
        dna.opticalDirective ||
        `${detailing.opticalSignature.lensCharacter} · ${detailing.opticalSignature.lightingKey} · ${detailing.opticalSignature.filmEmulsion}`;
      const printTag =
        dna.printFinishingDirective ||
        `${detailing.printFinishing.paperStock} (${detailing.printFinishing.borderRule})`;
      baseZine.coverImagePrompt = `${baseZine.coverImagePrompt} | Tailor Optical & Print Signature: ${opticalTag}; ${printTag}`;
      baseZine.pages = baseZine.pages.map((page, idx) => ({
        ...page,
        imagePrompt: `${page.imagePrompt} | Tailor Optical Directive: ${opticalTag}; Materiality: ${(dna.materialDirectives || []).slice(0, 3).join(', ')}`,
        originalMediaUrl: createEditorialSvgDataUri(
          page.headline || `ACT 0${idx + 1}`,
          `${page.subhead || title} · ${detailing.opticalSignature.lensCharacter}`,
          hexes[idx % hexes.length] || swatch.act1Bg,
          hexes[(idx + 1) % hexes.length] || swatch.act1Ink,
          hexes[(idx + 2) % hexes.length] || swatch.accent
        ),
      }));
    }

    if (guide.applyToText) {
      const proseTag = `${detailing.proseMechanics.sentenceCadence} cadence · ${detailing.proseMechanics.marginaliaStyle}`;
      const vocabPhrase =
        cal?.visualVocabulary && cal.visualVocabulary.length > 0
          ? cal.visualVocabulary.slice(0, 2).join(' and ').toLowerCase()
          : 'measured materiality';
      baseZine.expanded_reflection = `${baseZine.expanded_reflection} Calibrated via Tailor Prose Mechanics (${proseTag}), the text holds ${vocabPhrase} in deliberate tension.`;
      if (baseZine.pages[0]) {
        baseZine.pages[0].bodyCopy = `${baseZine.pages[0].bodyCopy} [${detailing.proseMechanics.citationRegister}: ${vocabPhrase}].`;
      }
    }

    if (guide.applyToSuggestions && baseZine.semioticTouchpoints) {
      const lineageHint =
        cal?.culturalLineage && cal.culturalLineage.length > 0
          ? cal.culturalLineage[0]
          : 'Contemporary Monograph Lineage';
      const vocabHint =
        cal?.visualVocabulary && cal.visualVocabulary.length > 0
          ? cal.visualVocabulary[0]
          : primarySubject;
      baseZine.semioticTouchpoints = {
        ...baseZine.semioticTouchpoints,
        inquiry: {
          ...baseZine.semioticTouchpoints.inquiry,
          curatorialThesis: `${baseZine.semioticTouchpoints.inquiry.curatorialThesis || ''} Anchored in Tailor lineage (${lineageHint}) and ${vocabHint.toLowerCase()}.`.trim(),
        },
      };
    }
  }

  // Attach query-dependent Cover Composite Monograph, Cultural Atlas, Mirror Specimen & Provenance
  const curated = buildCuratedPlateNarrative({
    rawThought,
    tone,
    handle,
    actCount: baseZine.pages.length,
    intelligence: researchIntelligence,
  });

  baseZine.coverComposite = buildCoverCompositeMonograph({
    title,
    subtitle: `ca. ${new Date().getFullYear()} · ${researchIntelligence.knowledgeDomains[0]} · @${handle}`,
    issueNumeral: '01',
    handle,
    coverMediaUrl: baseZine.coverMediaUrl,
    intelligence: researchIntelligence,
    tone,
  });

  baseZine.culturalAtlas = projectCulturalAtlasFromIntelligence(
    researchIntelligence,
    title
  );

  if (obsidianMirrorEnabled) {
    baseZine.mirrorSpecimenPlate = buildHonestMirrorSpecimenPlate({
      intelligence: researchIntelligence,
      zineTitle: title,
      oracularMirror: oracular_mirror,
    });
  }

  if (Array.isArray(baseZine.pages)) {
    baseZine.pages = attachIntelligenceProvenanceToPages(
      baseZine.pages.map((page, pIdx) => {
        const curPage = curated.pages[pIdx];
        if (!curPage) return page;
        return {
          ...page,
          tactileLedger: curPage.tactileLedger,
          visualDirection: curPage.visualDirection,
          groundingCitations: page.groundingCitations || curPage.groundingCitations,
        };
      }),
      researchIntelligence
    );
  }

  baseZine.artifactBox = buildArtifactBox(baseZine, `zine_${hash}`);
  if (options?.studioConfig) {
    baseZine.studioConfig = options.studioConfig;
  }
  if (options?.sessionProvenance) {
    baseZine.sessionProvenance = options.sessionProvenance;
  }
  if (options?.outputType && options.outputType !== 'zine') {
    baseZine.tombstone.source = `${baseZine.tombstone.source} · ${options.outputType.toUpperCase()}`;
  }
  return sanitizeZineProvenanceAndCitations(baseZine);
}

export const SEED_ZINES: ZineMetadata[] = [
  {
    id: 'zine_seed_velvet_gag_01',
    slug: 'the-velvet-gag',
    slugAliases: ['velvet-gag'],
    userId: 'curator_04a1',
    userHandle: 'subject_04a1',
    authorCredit: 'Mimi Archive · Staple Issue 01',
    title: 'The Velvet Gag',
    subtitle: 'ISSUE_7906 · Dream Refraction',
    tone: 'Cryptic',
    edition: 'staple',
    collections: ['field-guide'],
    featured: true,
    isPublic: true,
    publicationStatus: PublicationStatus.PROSCENIUM,
    audiencePermission: 'proscenium',
    visibility: 'public',
    publicationDate: '2026-09-18',
    disciplines: ['Fourth-Wall Satire', 'Surveillance Theatre', 'Editorial Staple'],
    abstract:
      'The established staple reference zine for Proscenium: an inquiry into surveillance theatre, social rehearsal, and archival composure.',
    conceptualThesis:
      'When the rehearsal never ends, composure becomes the final script revision.',
    relatedPublicationIds: [
      'edition_mimi_you_01',
      'edition_psyche_feed_01',
      'edition_solitairia_01',
    ],
    lifecycleState: 'finalized',
    revisionId: 'rev_velvet_03',
    revisionNumber: 3,
    coverImageUrl: createEditorialSvgDataUri(
      'The Velvet Gag',
      'ISSUE_7906 · DREAM REFRACTION',
      '#FFFFFF',
      '#171413',
      '#171413'
    ),
    timestamp: Date.now() - 1000 * 60 * 60 * 2,
    likes: 12,
    isDeepThinking: true,
    content: {
      title: 'The Velvet Gag',
      referenceLedger: [
        {
          id: 'ref_velvet_media_arch',
          title: 'Department of Media Archaeology — Sector 7 Tape Monograph',
          uri: 'https://www.mimi.you/z/the-velvet-gag',
          domain: 'mimi.you',
          attribution: 'Media Archaeology Archive',
          approvedForPublic: true,
          visibility: 'public',
          isPrivate: false,
        },
        {
          id: 'ref_velvet_surveillance',
          title: 'Notes on Composure & Fourth-Wall Rehearsal',
          uri: 'https://www.mimi.you/field-guide',
          domain: 'mimi.you',
          attribution: 'Mimi Editorial Field Guide',
          approvedForPublic: true,
          visibility: 'public',
          isPrivate: false,
        },
        {
          id: 'ref_velvet_private_salon',
          title: 'Unedited Salon Rehearsal Transcript (Workspace Draft)',
          uri: '',
          attribution: 'Private Pocket Dossier',
          approvedForPublic: false,
          visibility: 'private',
          isPrivate: true,
        },
      ],
      archetype_identity: 'The Fourth Wall Director',
      culturalContext: 'Metagroupthink paranoia comedy and surveillance theatre.',
      provocation:
        'If the camera never stops rolling in the private salon, is restraint a virtue or merely another costume?',
      seedPrompt:
        'You are the lead, the director, and the only audience member who is never quite sure if the cameras have actually stopped rolling.',
      structuralConclusion:
        'We are caught inside the metagroupthink, where the individual dissolves into the trope. When the rehearsal never ends, composure becomes the final script revision.',
      tombstone: {
        title: 'The Velvet Gag',
        temporal_range: 'ca. 2004–2026 (estimated)',
        materials: 'Corrupted magnetic tape, recovered .tmp files, spectral noise',
        source: 'Department of Media Archaeology, Sector 7 · @subject_04a1',
        accession_note: 'ISSUE_7906 // DREAM REFRACTION',
      },
      oracular_mirror:
        'The audience is always in the room, even when the room appears empty.',
      expanded_reflection:
        'We approach the glitch not as a failure of transmission, but as an aesthetic revolt. In the degradation of the digital image, we find the only authentic texture remaining in a smoothed-over world. Static is the landscape of the twenty-first century.',
      analysis: {
        visualPalette: ['#FFFFFF', '#E6E4E2', '#8D7775', '#CFE1E2', '#171413'],
        colorTheory:
          'Warm porcelain paper paired with high-contrast silver halide monochrome and powder-blue margin notes.',
        emotionalPalette: ['Paranoia', 'Composure', 'Satire'],
        recurringThemes: ['Surveillance', 'The Bit', 'Proscenium'],
        centralMetaphor: 'A black rose with a camera shutter at its core.',
        vibeIndex: ['cryptic', 'cinema', 'fourth-wall', 'velvet'],
      },
      pages: [
        {
          pageNumber: 1,
          layoutType: 'editorial-spread',
          headline: 'The Social Arms Race',
          subhead: 'Act I // The Rivalry',
          bodyCopy:
            'In the proscenium of the salon, the only currency is attention. Across the room, a quiet choreography of social dominance unfolds. Every guest becomes a coordinate in the unspoken survey of who commands the evening—not a celebration, but a composed duel of canapés and calibrated laughter.',
          imagePrompt:
            'Surrealist monochrome ballroom beneath a glass dome where a giant all-seeing eye disco orb hovers above masked guests',
          originalMediaUrl: createEditorialSvgDataUri(
            'Act I: The Rivalry',
            'THE NEURAL EYE BALL',
            '#18181B',
            '#FAF8F5',
            '#CFE1E2'
          ),
        },
        {
          pageNumber: 2,
          layoutType: 'editorial-spread',
          headline: 'The Punchline at the Spine',
          subhead: 'Act II // The Bit',
          bodyCopy:
            'A sudden flash of staged betrayal interrupts the murmur of the gallery. The gesture is too bright, too deliberately rehearsed. Is it a tragedy if the room responds with a pre-recorded applause track? The paranoia is the joke, and the joke is that the lens never blinked.',
          imagePrompt:
            'A figure in a dark suit standing in a retro-futuristic dome studio while bright blossoms erupt from the shoulder like confetti',
          originalMediaUrl: createEditorialSvgDataUri(
            'Act II: The Bit',
            'TECHNICOLOR BETRAYAL',
            '#1E293B',
            '#FAF8F5',
            '#CFE1E2'
          ),
        },
        {
          pageNumber: 3,
          layoutType: 'editorial-spread',
          headline: 'The Unending Roll',
          subhead: 'Act III // The Wrap',
          bodyCopy:
            'The director has left the booth, and the audience has merged with the cast. You search for the splice mark, yet the microphones are woven into the velvet drapery. The performance has become the archive.',
          imagePrompt:
            'A black rose with a camera lens inside its petals standing on a checkerboard floor inside a glowing wireframe dome',
          originalMediaUrl: createEditorialSvgDataUri(
            'Act III: The Wrap',
            'THE OBSERVER BECOMES THE OBSERVED',
            '#0F172A',
            '#F8FAFC',
            '#CFE1E2'
          ),
        },
      ],
      voiceoverScript:
        "Do you hear that? The applause? It isn't for you. It's for the character you're accidentally playing. Don't look at the lens, unless the lens is all you have left.",
      ambientDirection: 'Cool jazz upright bass loop with vintage sitcom tape flutter and room reverb.',
    },
  },
  {
    id: 'zine_seed_limestone_01',
    userId: 'curator_mimi',
    userHandle: 'margaux_v',
    title: 'The Taxonomy of Static',
    tone: 'Chic',
    lifecycleState: 'review',
    revisionId: 'rev_static_02',
    revisionNumber: 2,
    coverImageUrl: createEditorialSvgDataUri(
      'The Taxonomy of Static',
      'ISSUE_ID // 49232593',
      '#F4EFE6',
      '#241E1B',
      '#6E5245'
    ),
    timestamp: Date.now() - 1000 * 60 * 60 * 6,
    likes: 8,
    isDeepThinking: true,
    content: {
      title: 'The Taxonomy of Static',
      archetype_identity: 'The Epistolary Minimalist',
      culturalContext: 'Post-digital correspondence and brutalist quietude.',
      provocation:
        'Which silence in your archive is an act of curation, and which is an act of evasion?',
      seedPrompt: 'The error is not a mistake; it is the truth breaking through the interface.',
      structuralConclusion:
        'When the signal degrades completely, only the architecture of the receiver remains.',
      tombstone: {
        title: 'The Taxonomy of Static',
        temporal_range: 'ca. 2004–2024 (estimated)',
        materials: 'Corrupted magnetic tape, recovered .tmp files, spectral noise',
        source: 'Department of Media Archaeology, Sector 7',
        accession_note: 'ISSUE_ID // 49232593',
      },
      oracular_mirror:
        'The error is not a mistake; it is the truth breaking through the interface.',
      expanded_reflection:
        'We approach the glitch not as a failure of transmission, but as an aesthetic revolt. In the degradation of the digital image, we find the only authentic texture remaining in a smoothed-over world. Static is the landscape of the twenty-first century.',
      analysis: {
        visualPalette: ['#F4EFE6', '#EAE2D6', '#C5B4A2', '#6E5245', '#241E1B'],
        colorTheory: 'Warm atelier linen ground with deep umber typography and travertine plaster accents.',
        emotionalPalette: ['Composure', 'Longing', 'Precision'],
        recurringThemes: ['Withheld Speech', 'Brutalist Interiors', 'Paper Grain'],
        centralMetaphor: 'An envelope sealed with wax and placed inside a concrete wall.',
        vibeIndex: ['epistolary', 'chic', 'travertine', 'restraint'],
      },
      pages: [
        {
          pageNumber: 1,
          layoutType: 'editorial-spread',
          headline: 'Fig. 1: Absence',
          subhead: 'Log Fragment 00',
          bodyCopy:
            'A datamoshed portrait of a human silhouette, its contours softened into vertical striations of honed limestone grain and quiet mineral shadow.',
          imagePrompt:
            'A grainy, overexposed photograph of a hand touching a glowing mirror surface. High-fashion aesthetic, soft bloom, warm ivory tones.',
          originalMediaUrl: createEditorialSvgDataUri(
            'Mimi · The Reading',
            'OVEREXPOSED MIRROR BLOOM',
            '#EFECE6',
            '#1C1917',
            '#6E5245'
          ),
        },
      ],
      voiceoverScript:
        'The error is not a mistake; it is the truth breaking through the interface.',
      ambientDirection: 'Low analog tape hiss with intermittent piano sustain pedal resonance.',
    },
  },
  {
    id: 'zine_seed_nocturne_02',
    userId: 'curator_soren',
    userHandle: 'soren_k',
    title: 'Archive 01: The Confessional',
    tone: 'Romantic',
    lifecycleState: 'composing',
    revisionId: 'rev_confess_01',
    revisionNumber: 1,
    coverImageUrl: createEditorialSvgDataUri(
      'Archive 01: The Confessional',
      'EDITION // ROMANTIC',
      '#F7EFF2',
      '#27141B',
      '#7A1F34'
    ),
    timestamp: Date.now() - 1000 * 60 * 60 * 14,
    likes: 9,
    isDeepThinking: true,
    content: {
      title: 'Archive 01: The Confessional',
      archetype_identity: 'The Somnambulist',
      culturalContext: 'Velvet confessionals and whispered architectural secrets.',
      provocation:
        'Who is the invisible witness for whom you keep polishing your drafts?',
      seedPrompt: 'Can I tell you a secret?',
      structuralConclusion:
        'A secret shared with an archive ceases to be a confession and becomes a monument.',
      tombstone: {
        title: 'Archive 01: The Confessional',
        temporal_range: 'Autumn 2026',
        materials: 'Crimson silk velvet, handheld tape recorder, late-night static',
        source: 'Salon Log // @soren_k',
        accession_note: 'ISSUE // EDITION_01',
      },
      oracular_mirror:
        'Every whispered secret is merely an audition for permanence.',
      expanded_reflection:
        'Intermission is always more theatrical than the performance itself. On the staircase, half-finished sentences hang in the warmth of wool coats and cedarwood perfume. We remember the touch of a sleeve on the brass balustrade long after the third act has dissolved.',
      analysis: {
        visualPalette: ['#F7EFF2', '#E8C3CE', '#7A1F34', '#4A091C', '#27141B'],
        colorTheory: 'Wild berry silk blush contrasted with black cherry lacquer and deep garnet ink.',
        emotionalPalette: ['Anticipation', 'Nostalgia', 'Fever'],
        recurringThemes: ['Intermission', 'Secrets', 'Candlelight'],
        centralMetaphor: 'A spark of static between two wool coats in winter.',
        vibeIndex: ['romantic', 'velvet', 'confessional', 'cryptic'],
      },
      pages: [
        {
          pageNumber: 1,
          layoutType: 'editorial-spread',
          headline: 'Act I: The Whisper',
          subhead: 'Accession Vol. 1',
          bodyCopy: 'The chandelier trembles slightly from the admission below, holding its breath between the velvet curtain and the stone floor.',
          imagePrompt:
            'Close-up editorial photograph of deep velvet drapery and a vintage silver microphone in soft bloom',
          originalMediaUrl: createEditorialSvgDataUri(
            'Act I // The Whisper',
            'Silk Velvet & Silver',
            '#F7EFF2',
            '#27141B',
            '#7A1F34'
          ),
        },
      ],
      voiceoverScript:
        'Can I tell you a secret? Every whispered admission is merely an audition for permanence.',
      ambientDirection: 'Muted string orchestra tuning behind heavy velvet doors.',
    },
  },
];

export const SEED_POCKET: PocketItem[] = [
  {
    id: 'pkt_seed_01',
    userId: 'ghost_seed',
    folderId: 'folder_exhibitions',
    anchorIds: ['anc_surveillance', 'anc_velvet'],
    source: 'user_stated',
    approvalState: 'approved',
    type: 'zine_card',
    savedAt: Date.now() - 1000 * 60 * 60,
    content: {
      zineId: 'zine_seed_velvet_gag_01',
      zineTitle: 'The Velvet Gag',
      zineArchetype: 'The Fourth Wall Director',
      zineTone: 'Cryptic',
      coverImageUrl: createEditorialSvgDataUri(
        'The Velvet Gag',
        'ISSUE_7906 · DREAM REFRACTION',
        '#FFFFFF',
        '#171413',
        '#171413'
      ),
      colors: ['#FFFFFF', '#E6E4E2', '#8D7775', '#CFE1E2', '#171413'],
      platePreviews: [
        {
          pageNumber: 1,
          headline: 'The Social Arms Race',
          subhead: 'Act I // The Rivalry',
          layoutType: 'editorial-spread',
          imageUrl: createEditorialSvgDataUri(
            'Act I: The Rivalry',
            'THE NEURAL EYE BALL',
            '#18181B',
            '#FAF8F5',
            '#CFE1E2'
          ),
          imagePrompt:
            'Surrealist monochrome ballroom beneath a glass dome where a giant all-seeing eye disco orb hovers above masked guests',
        },
        {
          pageNumber: 2,
          headline: 'The Punchline at the Spine',
          subhead: 'Act II // The Bit',
          layoutType: 'editorial-spread',
          imageUrl: createEditorialSvgDataUri(
            'Act II: The Bit',
            'TECHNICOLOR BETRAYAL',
            '#1E293B',
            '#FAF8F5',
            '#CFE1E2'
          ),
          imagePrompt:
            'A figure in a dark suit standing in a retro-futuristic dome studio while bright blossoms erupt from the shoulder like confetti',
        },
        {
          pageNumber: 3,
          headline: 'The Unending Roll',
          subhead: 'Act III // The Wrap',
          layoutType: 'editorial-spread',
          imageUrl: createEditorialSvgDataUri(
            'Act III: The Wrap',
            'THE OBSERVER BECOMES THE OBSERVED',
            '#0F172A',
            '#F8FAFC',
            '#CFE1E2'
          ),
          imagePrompt:
            'A black rose with a camera lens inside its petals standing on a checkerboard floor inside a glowing wireframe dome',
        },
      ],
    },
  },
  {
    id: 'pkt_seed_02',
    userId: 'ghost_seed',
    folderId: 'folder_plates',
    anchorIds: ['anc_travertine', 'anc_halide'],
    source: 'user_stated',
    approvalState: 'approved',
    type: 'image',
    savedAt: Date.now() - 1000 * 60 * 120,
    content: {
      imageUrl: createEditorialSvgDataUri(
        'Static Television Sunset',
        '35mm Monochrome Plate',
        '#18181B',
        '#F4F4F5',
        '#109E6C'
      ),
      prompt:
        'Medium format 35mm architectural study, a television monitor showing static in a travertine room filled with late dusk light',
      aspectRatio: '1:1',
      zineId: 'zine_seed_limestone_01',
      zineTitle: 'The Taxonomy of Static',
      colors: ['#18181B', '#F4F4F5', '#109E6C'],
    },
  },
  {
    id: 'pkt_seed_07',
    userId: 'ghost_seed',
    folderId: 'folder_plates',
    anchorIds: ['anc_surveillance', 'anc_halide'],
    source: 'user_stated',
    approvalState: 'approved',
    type: 'saved_plate',
    savedAt: Date.now() - 1000 * 60 * 150,
    content: {
      zineId: 'zine_seed_velvet_gag_01',
      zineTitle: 'The Velvet Gag',
      zineTone: 'Cryptic',
      plateNumber: 2,
      plateHeadline: 'The Punchline at the Spine',
      plateLayout: 'editorial-spread',
      aspectRatio: '3:4',
      imageUrl: createEditorialSvgDataUri(
        'Act II: The Bit',
        'PLATE 02 · THE VELVET GAG',
        '#1E293B',
        '#FAF8F5',
        '#CFE1E2'
      ),
      prompt:
        'A figure in a dark suit standing in a retro-futuristic dome studio while bright blossoms erupt from the shoulder like confetti',
      colors: ['#1E293B', '#FAF8F5', '#CFE1E2'],
    },
  },
  {
    id: 'pkt_seed_03',
    userId: 'ghost_seed',
    folderId: 'folder_plates',
    anchorIds: ['anc_halide'],
    source: 'user_stated',
    approvalState: 'approved',
    type: 'image',
    savedAt: Date.now() - 1000 * 60 * 180,
    content: {
      imageUrl: createEditorialSvgDataUri(
        'Porcelain Refraction',
        'Macro Material Study',
        '#FBF9F5',
        '#141413',
        '#109E6C'
      ),
      prompt:
        'Macro study of frosted fluted glass and honed limestone under soft directional gallery light',
      aspectRatio: '1:1',
      colors: ['#FBF9F5', '#141413', '#109E6C'],
    },
  },
  {
    id: 'pkt_seed_04',
    userId: 'ghost_seed',
    folderId: 'folder_exhibitions',
    anchorIds: ['anc_velvet'],
    source: 'user_stated',
    approvalState: 'approved',
    type: 'zine_card',
    savedAt: Date.now() - 1000 * 60 * 240,
    content: {
      zineId: 'zine_seed_nocturne_02',
      zineTitle: 'Archive 01: The Confessional',
      zineArchetype: 'The Somnambulist',
      zineTone: 'Romantic',
      coverImageUrl: createEditorialSvgDataUri(
        'The Confessional',
        'ISSUE // EDITION_01',
        '#F7EFF2',
        '#27141B',
        '#7A1F34'
      ),
      colors: ['#F7EFF2', '#E8C3CE', '#7A1F34', '#4A091C', '#27141B'],
      platePreviews: [
        {
          pageNumber: 1,
          headline: 'Act I: The Whisper',
          subhead: 'Accession Vol. 1',
          layoutType: 'editorial-spread',
          imageUrl: createEditorialSvgDataUri(
            'Act I // The Whisper',
            'Silk Velvet & Silver',
            '#F7EFF2',
            '#27141B',
            '#7A1F34'
          ),
          imagePrompt:
            'Close-up editorial photograph of deep velvet drapery and a vintage silver microphone in soft bloom',
        },
      ],
    },
  },
  {
    id: 'pkt_seed_05',
    userId: 'ghost_seed',
    folderId: 'folder_omens',
    anchorIds: ['anc_restraint'],
    source: 'ai_inferred',
    approvalState: 'approved',
    type: 'mirror_reading',
    savedAt: Date.now() - 1000 * 60 * 300,
    content: {
      omenText: 'Silence is the only architecture that never requires renovation; what you withhold from the caption defines the weight of the plate.',
      userHandle: 'Mimi Oracle',
      colors: ['#FBF9F5', '#141413', '#109E6C'],
      mirrorReading: {
        id: 'mirror_seed_01',
        ownerId: 'ghost_seed',
        createdAt: Date.now() - 1000 * 60 * 300,
        updatedAt: Date.now() - 1000 * 60 * 300,
        schemaVersion: 1,
        source: 'ai_inferred',
        approvalState: 'approved',
        visibility: 'private',
        dateKey: new Date().toISOString().slice(0, 10),
        personalizationEnabled: true,
        todaysMotif: {
          title: 'The Unsent Marginalia',
          summary:
            'Silence is the only architecture that never requires renovation; what you withhold from the caption defines the weight of the plate.',
          attributedTo: 'Derived from approved “Honed Travertine” anchor & “Porcelain & Ivory” Style DNA.',
        },
        recurringCreativeTension: {
          poles: ['Theatrical Proscenium', 'Monastic Restraint'],
          description:
            'Your work oscillates between staging an observed spectacle (“The Velvet Gag”) and retreating into quiet material permanence (“The Taxonomy of Static”).',
          attributedTo: 'Observed across 2 active Continuum issues and 4 Pocket artifacts.',
        },
        associatedReference: {
          title: 'Carlo Scarpa — Brion Vega Oculi (1968)',
          context:
            'Two interlocking circles cast in board-formed concrete framing the garden beyond—allowing the viewer to look without possessing.',
          sourceType: 'Approved Scry Lineage Reference',
        },
        reflectiveInterpretation:
          'Today’s reading suggests resisting the urge to over-explain your next spread. Let a single medium-format image carry the page while reducing the body copy to a single indexical sentence.',
        optionalCreativeExercise:
          'Compose a 1-spread study in Continuum using only two elements: a high-contrast monochrome plate treated with Ilford Silver Halide 400 and a 9-word epigraph.',
        qualitativeAlignment: 'Convergent',
      },
    },
  },
  {
    id: 'pkt_seed_06',
    userId: 'ghost_seed',
    folderId: 'folder_exhibitions',
    anchorIds: ['anc_surveillance'],
    source: 'user_stated',
    approvalState: 'approved',
    type: 'script',
    savedAt: Date.now() - 1000 * 60 * 360,
    content: {
      scriptHeadline: 'SONIC DECOUPLING // ACT III',
      scriptBody:
        "Do you hear that? The applause? It isn't for you. It's for the character you're accidentally playing.",
    },
  },
];

export function buildDefaultPocketFolders(ownerId: string): PocketFolder[] {
  const now = Date.now();
  return [
    {
      id: 'folder_exhibitions',
      ownerId,
      createdAt: now - 86400000 * 5,
      updatedAt: now - 3600000,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      name: '01 / Exhibition Studies',
      description: 'Curated zine issues, spoken-word scripts, and structural spreads.',
      parentFolderId: null,
      colorAccent: '#109E6C',
    },
    {
      id: 'folder_plates',
      ownerId,
      createdAt: now - 86400000 * 4,
      updatedAt: now - 7200000,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      name: '02 / Material Plates',
      description: '35mm silver halide stills, travertine studies, and frosted glass refractions.',
      parentFolderId: null,
      colorAccent: '#141413',
    },
    {
      id: 'folder_omens',
      ownerId,
      createdAt: now - 86400000 * 3,
      updatedAt: now - 14400000,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      name: '03 / Mirror Readings',
      description: 'Dated Obsidian Mirror reflections and approved cultural references.',
      parentFolderId: 'folder_exhibitions',
      colorAccent: '#78716C',
    },
  ];
}

export function buildDefaultAnchors(ownerId: string): Anchor[] {
  const now = Date.now();
  const raw: Anchor[] = [
    {
      id: 'anc_travertine',
      ownerId,
      createdAt: now - 86400000 * 4,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      anchorType: 'material',
      label: 'Honed Travertine',
      starTag: '*honed-travertine',
      description: 'Porous architectural limestone carrying warm ivory shadows.',
      imageUrl: createEditorialSvgDataUri(
        'Honed Travertine',
        '*HONED-TRAVERTINE // MATERIAL',
        '#F7F4EE',
        '#1C1917',
        '#109E6C'
      ),
      linkedZineIds: ['zine_seed_limestone_01'],
      linkedAssetIds: ['pkt_seed_02'],
      usageCount: 4,
    },
    {
      id: 'anc_surveillance',
      ownerId,
      createdAt: now - 86400000 * 3,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      anchorType: 'theme',
      label: 'The Fourth Wall Proscenium',
      starTag: '*fourth-wall-proscenium',
      description: 'Tension between private confession and the omnipresent lens.',
      imageUrl: createEditorialSvgDataUri(
        'Fourth Wall',
        '*FOURTH-WALL-PROSCENIUM // THEME',
        '#18181B',
        '#FAF8F5',
        '#109E6C'
      ),
      linkedZineIds: ['zine_seed_velvet_gag_01'],
      linkedAssetIds: ['pkt_seed_01', 'pkt_seed_06'],
      usageCount: 5,
    },
    {
      id: 'anc_halide',
      ownerId,
      createdAt: now - 86400000 * 2,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      anchorType: 'visual_motif',
      label: '35mm Silver Halide Grain',
      starTag: '*silver-halide-grain',
      description: 'Tactile analog emulsion noise resisting digital smoothing.',
      imageUrl: createEditorialSvgDataUri(
        'Silver Halide',
        '*SILVER-HALIDE-GRAIN // MOTIF',
        '#27272A',
        '#FBF9F5',
        '#109E6C'
      ),
      linkedZineIds: ['zine_seed_velvet_gag_01', 'zine_seed_limestone_01'],
      linkedAssetIds: ['pkt_seed_02', 'pkt_seed_03'],
      usageCount: 6,
    },
    {
      id: 'anc_restraint',
      ownerId,
      createdAt: now - 86400000,
      updatedAt: now,
      schemaVersion: 1,
      source: 'ai_inferred',
      approvalState: 'proposed',
      visibility: 'private',
      anchorType: 'mood',
      label: 'Monastic Composure',
      starTag: '*monastic-composure',
      description: 'Suggested by Mimi from your preference for generous margins and silence.',
      imageUrl: createEditorialSvgDataUri(
        'Monastic Composure',
        '*MONASTIC-COMPOSURE // MOOD',
        '#FBF9F5',
        '#141413',
        '#109E6C'
      ),
      linkedZineIds: ['zine_seed_limestone_01'],
      linkedAssetIds: ['pkt_seed_05'],
      usageCount: 2,
    },
  ];

  return raw.map((a) => ({
    ...a,
    starTag: a.starTag || formatStarTag(a.label, a.id),
    ledger: computeCryptographicLedger({
      id: a.id,
      starTag: a.starTag || formatStarTag(a.label, a.id),
      title: a.label,
      category: a.anchorType,
      description: a.description,
      assetPayload: a.assetDataUrl || a.imageUrl,
      timestampMs: a.updatedAt || a.createdAt,
      isApproved: a.approvalState === 'approved' || a.approvalState === 'applied',
    }),
  }));
}

export function buildDefaultVisualDirectives(): VisualDirective[] {
  return [
    {
      numberCode: '01',
      title: 'Frosted Translucency',
      category: 'Materiality',
      directiveQuote:
        '“Replace opaque brutalist blocks with layered frosted glass (backdrop-blur-2xl) over warm alabaster surfaces to create depth without heaviness.”',
      sourceLabel: 'SOURCE',
      sourceUri: 'https://en.wikipedia.org/wiki/Glass_architecture',
      scrySignal: 'SCRY SIGNAL',
      isHighlighted: false,
    },
    {
      numberCode: '02',
      title: 'Serif Subversion',
      category: 'Typography',
      directiveQuote:
        '“Pair razor-sharp high-contrast italic serifs with clinical indexical monospace metadata to establish institutional authority.”',
      sourceLabel: 'SOURCE',
      sourceUri: 'https://en.wikipedia.org/wiki/Didone_(typography)',
      scrySignal: 'SCRY SIGNAL',
      isHighlighted: true,
    },
    {
      numberCode: '03',
      title: 'The Liquid Bounce',
      category: 'Motion',
      directiveQuote:
        '“Choreograph transitions with high-damping spring physics so cards settle like heavy archival rag paper on a table.”',
      sourceLabel: 'SOURCE',
      sourceUri: 'https://en.wikipedia.org/wiki/Principles_of_animation',
      scrySignal: 'SCRY SIGNAL',
      isHighlighted: false,
    },
  ];
}

export function buildDefaultResearchFindings(ownerId: string): ResearchFinding[] {
  const now = Date.now();
  return [
    {
      id: 'scry_Carlo_Scarpa_01',
      ownerId,
      createdAt: now - 7200000,
      updatedAt: now - 7200000,
      schemaVersion: 1,
      source: 'ai_inferred',
      approvalState: 'approved',
      visibility: 'private',
      mode: 'Historical Lineage',
      query: 'Travertine shadow joints and museum threshold geometry',
      title: 'Carlo Scarpa — Castelvecchio & Brion Sanctuary',
      creatorOrEra: 'Veneto, Italy · 1958–1978',
      category: 'Architectural Monograph',
      retrievedEvidence:
        'Scarpa’s stepped corbels, brass inlays, and water channels treat concrete and travertine as precision-machined jewelry boxes for historical artifacts.',
      modelInterpretation:
        'Mimi Hypothesis: Your recurring use of hairline borders and recessed ivory cards mirrors Scarpa’s reveal joints—using physical separation to honor the specimen.',
      whyItConnects:
        'Directly reinforces your approved “Honed Travertine” anchor and “Generous” composition spacing in Tailor.',
      sourceTitle: 'Fondazione Querini Stampalia / Castelvecchio Archive',
      sourceUri: 'https://en.wikipedia.org/wiki/Carlo_Scarpa',
      visualPreviewUrl: createEditorialSvgDataUri(
        'CARLO SCARPA',
        'STEPPED TRAVERTINE JOINT · 1964',
        '#FBF9F5',
        '#141413',
        '#109E6C'
      ),
      proposedNodes: [
        { label: 'Carlo Scarpa', nodeType: 'artist' },
        { label: 'Stepped Reveal Joint', nodeType: 'motif' },
      ],
      proposedRelation: 'influenced',
    },
    {
      id: 'scry_Chris_Marker_02',
      ownerId,
      createdAt: now - 3600000,
      updatedAt: now - 3600000,
      schemaVersion: 1,
      source: 'ai_inferred',
      approvalState: 'proposed',
      visibility: 'private',
      mode: 'Visual Similarity',
      query: '35mm black and white photo-roman and spoken voiceover memory',
      title: 'Chris Marker — La Jetée (1962)',
      creatorOrEra: 'French Left Bank Cinema · 1962',
      category: 'Cinematic Photo-Roman',
      retrievedEvidence:
        'Constructed almost entirely from optically printed 35mm still photographs accompanied by sparse voiceover and room tone.',
      modelInterpretation:
        'Mimi Hypothesis: Aligns with your “Movie” processing bias and Kore voiceover scripts across sequential Act spreads.',
      whyItConnects:
        'Connects your “35mm Silver Halide Grain” motif to sequential zine storytelling.',
      sourceTitle: 'Cinémathèque Française · Left Bank Archive',
      sourceUri: 'https://en.wikipedia.org/wiki/La_Jet%C3%A9e',
      visualPreviewUrl: createEditorialSvgDataUri(
        'LA JETÉE · 1962',
        '35MM PHOTO-ROMAN SEQUENCE',
        '#18181B',
        '#FBF9F5',
        '#109E6C'
      ),
      proposedNodes: [
        { label: 'Chris Marker', nodeType: 'artist' },
        { label: 'Photo-Roman Stills', nodeType: 'cultural_reference' },
      ],
      proposedRelation: 'resembles',
    },
    {
      id: 'scry_Agnes_Martin_03',
      ownerId,
      createdAt: now - 1800000,
      updatedAt: now - 1800000,
      schemaVersion: 1,
      source: 'ai_inferred',
      approvalState: 'proposed',
      visibility: 'private',
      mode: 'Contrast Discovery',
      title: 'Agnes Martin — Graphite Grids on Gessoed Linen',
      query: 'Quiet grid discipline as counterpoint to theatrical surveillance',
      creatorOrEra: 'Taos, New Mexico · 1960s–1990s',
      category: 'Minimalist Painting',
      retrievedEvidence:
        'Hand-drawn graphite lines over pale washes of gesso and acrylic, producing a tremulous, meditative equilibrium.',
      modelInterpretation:
        'Mimi Hypothesis: Offers a contemplative structural counterweight to the high-drama surveillance themes in “The Velvet Gag”.',
      whyItConnects:
        'Contrasts theatrical paranoia with monastic grid stillness.',
      sourceTitle: 'Harwood Museum / Tate Modern Archive',
      sourceUri: 'https://en.wikipedia.org/wiki/Agnes_Martin',
      visualPreviewUrl: createEditorialSvgDataUri(
        'AGNES MARTIN',
        'GRAPHITE & GESSO GRID',
        '#F7F4EE',
        '#292524',
        '#109E6C'
      ),
      proposedNodes: [
        { label: 'Agnes Martin', nodeType: 'artist' },
        { label: 'Tremulous Graphite Grid', nodeType: 'motif' },
      ],
      proposedRelation: 'contrasts',
    },
  ];
}

export function buildDefaultTasteGraph(ownerId: string): {
  nodes: TasteNode[];
  edges: TasteEdge[];
} {
  const now = Date.now();
  const nodes: TasteNode[] = [
    {
      id: 'node_style_porcelain',
      ownerId,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      nodeType: 'approved_style',
      label: 'Porcelain & Ivory Editorial',
      subtitle: 'Approved Style DNA v1',
      description: 'Warm ivory ground (#FBF9F5), porcelain cards, and Imperial Green active states.',
      colorHex: '#109E6C',
      provenanceNote: 'Explicitly calibrated and approved in Tailor.',
      weight: 10,
    },
    {
      id: 'node_artist_scarpa',
      ownerId,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      nodeType: 'artist',
      label: 'Carlo Scarpa',
      subtitle: 'Architect & Exhibition Designer',
      description: 'Master of stepped travertine joints, brass reveals, and museum display craft.',
      colorHex: '#109E6C',
      provenanceNote: 'Approved from Scry Historical Lineage finding.',
      weight: 8,
    },
    {
      id: 'node_mat_travertine',
      ownerId,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      nodeType: 'color_material',
      label: 'Honed Travertine & Cotton Rag',
      subtitle: 'Materiality',
      description: 'Tactile mineral and paper surfaces that absorb harsh glare.',
      colorHex: '#D6CEBE',
      provenanceNote: 'User-stated in Tailor Materiality calibration.',
      weight: 8,
    },
    {
      id: 'node_motif_halide',
      ownerId,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      nodeType: 'motif',
      label: '35mm Silver Halide Grain',
      subtitle: 'Visual Motif',
      description: 'Fine medium-format emulsion texture across monochromatic plates.',
      colorHex: '#52525B',
      provenanceNote: 'Anchored across 2 zine issues and 2 Pocket plates.',
      weight: 9,
    },
    {
      id: 'node_zine_velvet',
      ownerId,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'applied',
      visibility: 'private',
      nodeType: 'zine',
      label: 'THE VELVET GAG',
      subtitle: 'Issue #7906 · Finalized',
      description: '3-act surveillance proscenium zine issue.',
      colorHex: '#141413',
      provenanceNote: 'Authored in Continuum & catalogued in Stands.',
      linkedEntityId: 'zine_seed_velvet_gag_01',
      weight: 9,
    },
    {
      id: 'node_zine_static',
      ownerId,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'applied',
      visibility: 'private',
      nodeType: 'zine',
      label: 'THE TAXONOMY OF STATIC',
      subtitle: 'Issue #4923 · In Review',
      description: 'Epistolary minimalism and post-digital static monograph.',
      colorHex: '#141413',
      provenanceNote: 'Authored in Continuum & catalogued in Stands.',
      linkedEntityId: 'zine_seed_limestone_01',
      weight: 8,
    },
    {
      id: 'node_arch_director',
      ownerId,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      nodeType: 'archetype',
      label: 'The Quiet Archivist',
      subtitle: 'Editorial Archetype',
      description: 'Curates with restraint; lets implication and negative space carry the thesis.',
      colorHex: '#109E6C',
      provenanceNote: 'Approved in Identity Vault.',
      weight: 8,
    },
    {
      id: 'node_ref_marker',
      ownerId,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'ai_inferred',
      approvalState: 'proposed',
      visibility: 'private',
      nodeType: 'cultural_reference',
      label: 'Chris Marker — La Jetée',
      subtitle: 'Proposed Reference (Awaiting Approval)',
      description: '35mm still photo-roman with sparse spoken narration.',
      colorHex: '#D97706',
      provenanceNote: 'Inferred by Scry; requires explicit user approval before influencing generation.',
      weight: 6,
    },
    {
      id: 'node_rejected_neon_slop',
      ownerId,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'rejected',
      visibility: 'private',
      nodeType: 'rejected_characteristic',
      label: 'Oversaturated Cyberpunk Neon & Glossy 3D Renders',
      subtitle: 'Excluded Characteristic (Boundary)',
      description: 'Explicitly rejected in Creative Boundaries; excluded from all positive generation prompts.',
      colorHex: '#DC2626',
      provenanceNote: 'User-stated boundary in Tailor.',
      weight: 5,
    },
  ];

  const edges: TasteEdge[] = [
    {
      id: 'edge_1',
      ownerId,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      sourceNodeId: 'node_artist_scarpa',
      targetNodeId: 'node_mat_travertine',
      relation: 'influenced',
      rationale: 'Scarpa’s stepped stone reveal joints inform the travertine material palette.',
    },
    {
      id: 'edge_2',
      ownerId,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      sourceNodeId: 'node_mat_travertine',
      targetNodeId: 'node_style_porcelain',
      relation: 'derived_from',
      rationale: 'Warm limestone and cotton rag ground the Porcelain & Ivory Style DNA.',
    },
    {
      id: 'edge_3',
      ownerId,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      sourceNodeId: 'node_motif_halide',
      targetNodeId: 'node_zine_velvet',
      relation: 'appears_in',
      rationale: '35mm silver halide grain is applied across Act I–III plates.',
    },
    {
      id: 'edge_4',
      ownerId,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      sourceNodeId: 'node_style_porcelain',
      targetNodeId: 'node_zine_static',
      relation: 'approved_by',
      rationale: 'Style DNA v1 applied to The Taxonomy of Static.',
    },
    {
      id: 'edge_5',
      ownerId,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      sourceNodeId: 'node_arch_director',
      targetNodeId: 'node_style_porcelain',
      relation: 'references',
      rationale: 'The Quiet Archivist archetype governs typographic restraint.',
    },
    {
      id: 'edge_6',
      ownerId,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'ai_inferred',
      approvalState: 'proposed',
      visibility: 'private',
      sourceNodeId: 'node_ref_marker',
      targetNodeId: 'node_motif_halide',
      relation: 'resembles',
      rationale: 'Proposed by Mimi: La Jetée’s optically printed 35mm stills mirror your halide grain motif.',
    },
    {
      id: 'edge_7',
      ownerId,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'rejected',
      visibility: 'private',
      sourceNodeId: 'node_rejected_neon_slop',
      targetNodeId: 'node_style_porcelain',
      relation: 'contrasts',
      rationale: 'Explicit creative boundary: never allow glossy neon tropes into Porcelain & Ivory spreads.',
    },
  ];

  return { nodes, edges };
}

export function buildDefaultTreatmentRecipes(ownerId: string): TreatmentRecipe[] {
  const now = Date.now();
  const raw: TreatmentRecipe[] = [
    {
      id: 'recipe_monolith_haze',
      negativeId: 'neg_tn_001_monolith_haze',
      catalogueCode: 'TN-001',
      sourceImageId: 'specimen_travertine_oculi_01',
      sourceImageLabel: 'Travertine Oculi Specimen',
      sourceAnalysis: 'High-key volumetric fog wraps architectural forms in cool spectral cyan shadow while preserving sharp structural contours.',
      editInstructions: 'Enshroud the target subject in high-key volumetric fog while maintaining a sharp silhouette, cool cyan shadow tint, and 48% silver-halide grain without copying literal architecture.',
      treatmentVersion: 1,
      ownerId,
      createdAt: now - 86400000 * 4,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      name: 'Monolith Haze',
      starTag: '*monolith-haze',
      mode: 'hybrid',
      version: 1,
      applicationScope: 'this_zine',
      referenceThumbnailUrl: '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg',
      palette: ['#0F172A', '#38BDF8', '#94A3B8', '#F8FAFC'],
      editorialCommentary: 'High-key volumetric fog wraps architectural subjects in a cool spectral cyan aura while keeping key contours sharp.',
      description: 'High-key volumetric fog, spectral cyan glow, sharp silhouette backlight, and 48% halide grain.',
      calibration: {
        grain: 48,
        contrast: 65,
        brightness: 52,
        saturation: 45,
        temperature: 33,
        highlightSoftness: 68,
      },
      parameters: {
        contrast: 135,
        saturation: 45,
        warmth: -34,
        grain: 48,
        halftone: 0,
        chromaticAberration: 12,
        duotoneTint: '#38BDF8',
        passepartoutMm: 16,
        blendMode: 'screen',
        atmosphericGlow: 68,
        cyanToning: 74,
        preserveSubject: true,
        preserveComposition: true,
      },
      modelTransformPrompt:
        'Enshroud the central subject in high-key volumetric fog while maintaining a sharp silhouette through diffused backlighting with cold cyan aura.',
    },
    {
      id: 'recipe_vapor_monolith',
      negativeId: 'neg_tn_002_vapor_monolith',
      catalogueCode: 'TN-002',
      sourceImageId: 'specimen_silver_mineral_ring_02',
      sourceImageLabel: 'Silver Mineral Ring Specimen',
      sourceAnalysis: 'Diffused overhead sidelight across cold mineral slate with restrained specular reflections and 32% fine grain.',
      editInstructions: 'Apply diffused overhead cold-mineral sidelighting, velvety highlight roll-off, and muted blue-charcoal shadows while preserving target subject geometry.',
      treatmentVersion: 1,
      ownerId,
      createdAt: now - 86400000 * 3.5,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      name: 'Vapor Monolith',
      starTag: '*vapor-monolith',
      mode: 'generative',
      version: 1,
      applicationScope: 'this_image',
      referenceThumbnailUrl: '/assets/aistudio/239A82D9-7A63-4F79-AEDD-1A5E3818C7DA_763a7fa0.jpeg',
      palette: ['#0E1A24', '#38464F', '#8EA1A8', '#FAF8F5'],
      editorialCommentary: 'Brutalist fog immersion with diffused overhead sidelighting, restrained highlights, and fine silver-halide grain.',
      description: 'Brutalist fog immersion with diffused backlighting and minimal specular reflections.',
      calibration: {
        grain: 32,
        contrast: 50,
        brightness: 52,
        saturation: 30,
        temperature: 41,
        highlightSoftness: 74,
      },
      parameters: {
        contrast: 110,
        saturation: 30,
        warmth: -18,
        grain: 32,
        halftone: 0,
        chromaticAberration: 8,
        duotoneTint: '#0EA5E9',
        passepartoutMm: 20,
        blendMode: 'overlay',
        atmosphericGlow: 80,
        cyanToning: 52,
        preserveSubject: true,
        preserveComposition: true,
      },
      modelTransformPrompt:
        'Brutalist architectural monolith submerged in dense cool gray fog with directional overhead illumination.',
    },
    {
      id: 'recipe_silver_gelatin',
      negativeId: 'neg_tn_003_silver_gelatin',
      catalogueCode: 'TN-003',
      sourceImageId: 'specimen_ilford_contact_sheet_03',
      sourceImageLabel: 'Ilford Contact Sheet Specimen',
      sourceAnalysis: 'Medium-format silver gelatin monochrome curve with deep neutral carbon blacks and crisp 28% halide grain.',
      editInstructions: 'Refract target image into medium-format Ilford HP5 400 silver gelatin monochrome with deep neutral blacks and luminous highlight roll-off.',
      treatmentVersion: 2,
      ownerId,
      createdAt: now - 86400000 * 3,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      name: 'Ilford Silver Halide 400',
      starTag: '*ilford-halide-400',
      mode: 'photographic',
      version: 2,
      applicationScope: 'visual_signature',
      referenceThumbnailUrl: '/assets/aistudio/2A6574F9-9171-49F4-BC01-41C278CE406A_c2e1a422.jpeg',
      palette: ['#141413', '#44403C', '#A8A29E', '#F5F5F4'],
      editorialCommentary: 'Classic medium-format silver gelatin contact sheet with deep neutral blacks, fine 28% grain, and luminous highlight roll-off.',
      description: 'High-contrast monochrome emulsion with 28% fine grain and 16mm museum passepartout.',
      calibration: {
        grain: 28,
        contrast: 55,
        brightness: 52,
        saturation: 12,
        temperature: 46,
        highlightSoftness: 68,
      },
      parameters: {
        contrast: 122,
        saturation: 12,
        warmth: -8,
        grain: 28,
        halftone: 0,
        chromaticAberration: 0,
        duotoneTint: '#1C1917',
        passepartoutMm: 16,
        blendMode: 'normal',
      },
      modelTransformPrompt:
        'Refract into a classic medium-format Ilford HP5 400 silver gelatin contact print with deep blacks and crisp architectural highlights.',
    },
    {
      id: 'recipe_travertine_warm',
      negativeId: 'neg_tn_004_travertine_warm',
      catalogueCode: 'TN-004',
      sourceImageId: 'specimen_alabaster_rag_04',
      sourceImageLabel: 'Alabaster Rag Paper Specimen',
      sourceAnalysis: 'Sunlit travertine warmth over uncoated 300gsm cotton rag stock with gentle midtone lift and low 14% fiber texture.',
      editInstructions: 'Apply warm uncoated cotton rag paper tonal curve, sunlit travertine shadow warmth (+18), and restrained natural saturation.',
      treatmentVersion: 1,
      ownerId,
      createdAt: now - 86400000 * 2,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      name: 'Warm Alabaster Monograph',
      starTag: '*warm-alabaster',
      mode: 'photographic',
      version: 1,
      applicationScope: 'this_zine',
      referenceThumbnailUrl: '/assets/aistudio/Edits_carousel_slide2_6A4B5624_20261102_205101_19eb2d56.jpeg',
      palette: ['#78350F', '#C7B8A1', '#EFE9DF', '#FAF8F5'],
      editorialCommentary: 'Sunlit travertine shadows and warm uncoated cotton rag paper stock with subtle fiber grain and gentle midtone warmth.',
      description: 'Soft ivory warmth (+18), restrained saturation (78%), subtle paper fiber grain, and generous 24mm margin.',
      calibration: {
        grain: 14,
        contrast: 43,
        brightness: 54,
        saturation: 78,
        temperature: 59,
        highlightSoftness: 68,
      },
      parameters: {
        contrast: 106,
        saturation: 78,
        warmth: 18,
        grain: 14,
        halftone: 8,
        chromaticAberration: 0,
        duotoneTint: '#78350F',
        passepartoutMm: 24,
        blendMode: 'multiply',
      },
      modelTransformPrompt:
        'Render on warm uncoated cotton rag paper with subtle sunlit travertine shadows and quiet negative space.',
    },
    {
      id: 'recipe_litho_halftone',
      negativeId: 'neg_tn_005_litho_halftone',
      catalogueCode: 'TN-005',
      sourceImageId: 'specimen_offset_plate_72',
      sourceImageLabel: '1972 Offset Litho Specimen',
      sourceAnalysis: '1970s offset lithography ink density with subtle optical halftone screen and crisp monochrome-emerald contrast.',
      editInstructions: 'Apply tactile 1972 offset lithography ink density and fine halftone screen while preserving target subject contours.',
      treatmentVersion: 1,
      ownerId,
      createdAt: now - 86400000,
      updatedAt: now,
      schemaVersion: 1,
      source: 'ai_inferred',
      approvalState: 'proposed',
      visibility: 'private',
      name: '1972 Offset Zine Plate',
      starTag: '*offset-halftone-72',
      mode: 'hybrid',
      version: 1,
      applicationScope: 'this_zine',
      referenceThumbnailUrl: '/assets/aistudio/Edits_carousel_slide4_63502A2F_20261102_205101_8ca12f20.jpeg',
      palette: ['#109E6C', '#141413', '#D6D3CD', '#FAF8F5'],
      editorialCommentary: '1970s avant-garde offset lithography with crisp ink density, subtle halftone screen grain, and understated optical registration.',
      description: 'Tactile halftone screen (42%), slight registration shift, and crisp ink density.',
      calibration: {
        grain: 35,
        contrast: 62,
        brightness: 52,
        saturation: 65,
        temperature: 55,
        highlightSoftness: 62,
      },
      parameters: {
        contrast: 130,
        saturation: 65,
        warmth: 10,
        grain: 35,
        halftone: 42,
        chromaticAberration: 18,
        duotoneTint: '#109E6C',
        passepartoutMm: 12,
        blendMode: 'overlay',
      },
      modelTransformPrompt:
        'Transform into a 1970s avant-garde offset-printed art zine plate with subtle halftone screen dots and registration marks.',
    },
  ];

  return raw.map((r) => ({
    ...r,
    starTag: r.starTag || formatStarTag(r.name, r.id),
    ledger: computeCryptographicLedger({
      id: r.id,
      starTag: r.starTag || formatStarTag(r.name, r.id),
      title: r.name,
      category: 'Asset Theme',
      description: r.description,
      assetPayload: r.assetDataUrl || r.imageUrl,
      timestampMs: r.updatedAt || r.createdAt,
      isApproved: r.approvalState === 'approved',
    }),
  }));
}

export function buildDefaultSpecimens(ownerId: string): SpecimenRecord[] {
  const now = Date.now();
  const raw: SpecimenRecord[] = [
    {
      id: 'spec_00_mimi_wordmark',
      ownerId,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      code: 'SPEC.00 // BRAND MARK',
      starTag: '*mimi-brand-mark',
      title: 'Mimi::you Outlined Editorial Wordmark (Cormorant Garamond Italic)',
      category: 'Brand Mark',
      description:
        'Official two-line stacked vector wordmark (Mimi:: / ::you, viewBox 0 0 114.00 71.38) in Ink (#0E0D0D), Alabaster White (#FFFFFF), and currentColor.',
      previewSvgUrl: '/mimi-wordmark-ink.svg',
      structuredSpec: {
        gridColumns: '114.00 : 71.38 Aspect Ratio (1.597:1 Stacked Mark)',
        typeScale: 'Cormorant Garamond Italic Outlined Vector Paths (Zero Font Dependency)',
        paperStock: 'Porcelain & Archival Rag (#FAF8F5) / Obsidian Gallery (#0E0D0D)',
        accentToken: 'Ink (#0E0D0D) · Pure White (#FFFFFF) · currentColor',
        executionBoundary: 'Official Brand Signature & Monograph Colophon Stamp',
      },
    },
    {
      id: 'spec_01_didone',
      ownerId,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      code: 'SPEC.01 // TYPOGRAPHY',
      starTag: '*cormorant-typography',
      title: 'Cormorant Italic Display & JetBrains Index Cadence',
      category: 'Typography',
      description:
        'High-contrast editorial italic display headlines paired with 0.24em tracked uppercase micro-labels.',
      previewSvgUrl: createEditorialSvgDataUri(
        'Serif Subversion',
        'SPEC.01 · CORMORANT GARAMOND',
        '#FBF9F5',
        '#141413',
        '#109E6C'
      ),
      structuredSpec: {
        gridColumns: '12-Column Asymmetric (7/5 Split)',
        typeScale: 'Display 72px / Prose 20px / Micro-Label 10px (0.24em tracking)',
        paperStock: 'Porcelain White (#FFFFFF) on Warm Ivory (#FBF9F5)',
        accentToken: 'Imperial Green (#109E6C) — Approved State Only',
        executionBoundary: 'Structured Preview Only (Sandboxed)',
      },
    },
    {
      id: 'spec_02_passepartout',
      ownerId,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      code: 'SPEC.02 // GRID SYSTEM',
      starTag: '*passepartout-grid',
      title: 'Museum Accession Passepartout & Tombstone Plaque',
      category: 'Grid System',
      description:
        'Structured definition list (dl) for Components, Temporal Range, and Origin alongside 1:1 and 3:4 plates.',
      previewSvgUrl: createEditorialSvgDataUri(
        'Passepartout Grid',
        'SPEC.02 · ACCESSION PLAQUE',
        '#F7F4EE',
        '#1C1917',
        '#109E6C'
      ),
      structuredSpec: {
        gridColumns: '5-Column Tombstone / 7-Column Refraction Essay',
        typeScale: 'Tombstone 18px Italic / Accession Code 10px Mono',
        paperStock: 'Archival Warm Paper (#F7F4EE)',
        accentToken: 'Hairline Stone Divider (#E8E3DA)',
        executionBoundary: 'Structured Preview Only (Sandboxed)',
      },
    },
    {
      id: 'spec_03_imperial_signal',
      ownerId,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      code: 'SPEC.03 // CHROMATICS',
      starTag: '*imperial-green',
      title: 'Imperial Green Selective Confirmation Protocol',
      category: 'Chromatics',
      description:
        'Restricts Imperial Green (#109E6C / #0D7A53) strictly to verified, approved, active, or anchored states.',
      previewSvgUrl: createEditorialSvgDataUri(
        'Imperial Signal',
        'SPEC.03 · #109E6C PROTOCOL',
        '#FFFFFF',
        '#141413',
        '#109E6C'
      ),
      structuredSpec: {
        gridColumns: 'Modular Porcelain Pill & Status Badge System',
        typeScale: '10px Semibold Sans Uppercase (0.22em tracking)',
        paperStock: 'Porcelain Card (#FFFFFF) with Soft Mint Badge (#E6F7F0)',
        accentToken: '#109E6C / #0D7A53',
        executionBoundary: 'Structured Preview Only (Sandboxed)',
      },
    },
  ];

  return raw.map((sp) => ({
    ...sp,
    starTag: sp.starTag || formatStarTag(sp.title, sp.id),
    ledger: computeCryptographicLedger({
      id: sp.id,
      starTag: sp.starTag || formatStarTag(sp.title, sp.id),
      title: sp.title,
      category: sp.category,
      description: sp.description,
      assetPayload: sp.assetDataUrl || sp.imageUrl || sp.previewSvgUrl,
      timestampMs: sp.updatedAt || sp.createdAt,
      isApproved: true,
    }),
  }));
}

export function buildDefaultMirrorReading(
  ownerId: string,
  personalizationEnabled: boolean = true
): MirrorReading {
  const now = Date.now();
  const dateKey = new Date(now).toISOString().slice(0, 10);
  const ornamentSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">
    <defs>
      <radialGradient id="obsGrad" cx="50%" cy="42%" r="55%">
        <stop offset="0%" stop-color="#27272A"/>
        <stop offset="65%" stop-color="#141413"/>
        <stop offset="100%" stop-color="#09090B"/>
      </radialGradient>
    </defs>
    <rect width="600" height="600" fill="url(#obsGrad)"/>
    <circle cx="300" cy="300" r="260" fill="none" stroke="#52525B" stroke-width="1" stroke-opacity="0.45"/>
    <circle cx="300" cy="300" r="210" fill="none" stroke="#109E6C" stroke-width="1" stroke-opacity="0.35"/>
    <path d="M300 90 C340 190, 410 260, 510 300 C410 340, 340 410, 300 510 C260 410, 190 340, 90 300 C190 260, 260 190, 300 90 Z" fill="none" stroke="#A1A1AA" stroke-width="1.2" stroke-opacity="0.5"/>
    <circle cx="300" cy="300" r="56" fill="#18181B" stroke="#E4E4E7" stroke-width="1" stroke-opacity="0.6"/>
    <circle cx="300" cy="300" r="14" fill="#109E6C" fill-opacity="0.8"/>
  </svg>`;

  return {
    id: `mirror_${dateKey}_${ownerId.slice(-4)}`,
    ownerId,
    createdAt: now,
    updatedAt: now,
    schemaVersion: 1,
    source: 'ai_inferred',
    approvalState: 'approved',
    visibility: 'private',
    dateKey,
    personalizationEnabled,
    todaysMotif: {
      title: 'The Unsent Marginalia',
      summary:
        'Silence is the only architecture that never requires renovation; what you withhold from the caption defines the weight of the plate.',
      attributedTo: personalizationEnabled
        ? 'Derived from your approved “Honed Travertine” anchor and “Porcelain & Ivory” Style DNA.'
        : 'Collective Studio Meridian (Personalization Disabled)',
    },
    recurringCreativeTension: {
      poles: ['Theatrical Proscenium', 'Monastic Restraint'],
      description:
        'Your work oscillates between staging an observed spectacle (“The Velvet Gag”) and retreating into quiet material permanence (“The Taxonomy of Static”).',
      attributedTo: personalizationEnabled
        ? 'Observed across 2 active Continuum issues and 4 Pocket artifacts.'
        : 'General Editorial Archetype Dialectic',
    },
    associatedReference: {
      title: 'Carlo Scarpa — Brion Vega Oculi (1968)',
      context:
        'Two interlocking circles cast in board-formed concrete framing the garden beyond—allowing the viewer to look without possessing.',
      sourceType: 'Approved Scry Lineage Reference',
    },
    reflectiveInterpretation:
      'Today’s reading suggests resisting the urge to over-explain your next spread. Let a single medium-format image carry the page while reducing the body copy to a single indexical sentence.',
    optionalCreativeExercise:
      'Compose a 1-spread study in Continuum using only two elements: a high-contrast monochrome plate treated with Ilford Silver Halide 400 and a 9-word epigraph.',
    qualitativeAlignment: personalizationEnabled ? 'Convergent' : 'Liminal',
    emblemImageUrl: `data:image/svg+xml;utf8,${encodeURIComponent(ornamentSvg)}`,
  };
}

export type ElevatorOpticalPhase = 'enter_start' | 'entering' | 'sharp' | 'fade_to_blur';

export interface ElevatorOpticalStyle {
  phase: ElevatorOpticalPhase;
  opacity: number;
  filter: string;
  transform: string;
  transition: string;
}

/**
 * Pure optical envelope calculator for the ElevatorLoader quote display.
 * Ensures the quote spends >73% of its cycle at 100% crisp vector clarity (`filter: 'none'`, `opacity: 1`)
 * and executes a smooth optical fade-to-blur (`blur(0px)` -> `blur(7.5px)`, `opacity: 1 -> 0`) on exit.
 */
export function computeElevatorOpticalState(
  elapsedMs: number,
  cycleMs: number = 3200
): ElevatorOpticalStyle {
  const clamped = Math.max(0, elapsedMs % cycleMs);

  if (clamped < 35) {
    return {
      phase: 'enter_start',
      opacity: 0,
      filter: 'blur(3.5px)',
      transform: 'translate3d(0, 5px, 0) scale(0.995)',
      transition: 'none',
    };
  }

  if (clamped < 340) {
    return {
      phase: 'entering',
      opacity: 1,
      filter: 'blur(0px)',
      transform: 'translate3d(0, 0px, 0) scale(1)',
      transition:
        'opacity 290ms cubic-bezier(0.16, 1, 0.3, 1), filter 290ms cubic-bezier(0.16, 1, 0.3, 1), transform 290ms cubic-bezier(0.16, 1, 0.3, 1)',
    };
  }

  if (clamped < cycleMs - 550) {
    return {
      phase: 'sharp',
      opacity: 1,
      filter: 'none',
      transform: 'none',
      transition: 'opacity 150ms ease-out',
    };
  }

  return {
    phase: 'fade_to_blur',
    opacity: 0,
    filter: 'blur(7.5px)',
    transform: 'translate3d(0, -5px, 0) scale(0.985)',
    transition:
      'opacity 520ms cubic-bezier(0.4, 0, 0.2, 1), filter 520ms cubic-bezier(0.4, 0, 0.2, 1), transform 520ms cubic-bezier(0.4, 0, 0.2, 1)',
  };
}

