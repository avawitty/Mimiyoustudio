import type {
  CommencerGridSlot,
  CustomChromaticTheme,
  ExpressiveDomain,
  ExpressiveStatement,
  TailorCalibrationInput,
  TailorCreativeLaw,
  TailorExpressiveOntologyV2,
  TailorInfluencePreset,
  ToneTag,
} from '../types';
import {
  cleanMeaningfulList,
  compileAdaptiveTailorContract,
  exportTailorV2CanonicalProfile,
  INFLUENCE_PRESET_CONFIGS,
  isMeaningfulCreatorValue,
  normalizeExpressiveOntology,
} from './tailorExpressiveOntology';
import type { JournalExtractionResult } from './tailorJournalIntake';

export type TailorInquiryChapterId =
  | 'attraction'
  | 'atmosphere'
  | 'perception'
  | 'expression'
  | 'discernment'
  | 'authorship';

export type EpistemicStatus = 'observed' | 'inferred' | 'approved';

export interface TailorInquiryChapterMeta {
  id: TailorInquiryChapterId;
  index: number;
  label: string;
  subtitle: string;
  primaryDomains: ExpressiveDomain[];
}

export const TAILOR_INQUIRY_CHAPTERS: TailorInquiryChapterMeta[] = [
  {
    id: 'attraction',
    index: 1,
    label: 'Attraction',
    subtitle: 'What your references keep returning to',
    primaryDomains: ['aestheticAura', 'semioticRepertoire'],
  },
  {
    id: 'atmosphere',
    index: 2,
    label: 'Atmosphere',
    subtitle: 'Emotional temperature, light, and tension',
    primaryDomains: ['aestheticAura'],
  },
  {
    id: 'perception',
    index: 3,
    label: 'Perception',
    subtitle: 'How surfaces, framing, and space read',
    primaryDomains: ['sensoryLanguage', 'perceptualGrammar'],
  },
  {
    id: 'expression',
    index: 4,
    label: 'Expression',
    subtitle: 'Voice, cadence, and narrative intelligence',
    primaryDomains: ['narrativeIntelligence'],
  },
  {
    id: 'discernment',
    index: 5,
    label: 'Discernment',
    subtitle: 'Near misses, boundaries, and what breaks the spell',
    primaryDomains: ['creativeBoundaries'],
  },
  {
    id: 'authorship',
    index: 6,
    label: 'Authorship',
    subtitle: 'Governing creative laws, posture, and identity layers',
    primaryDomains: ['houseThesis', 'creativeEvolution'],
  },
];

export interface InquiryFieldMapping {
  ambientIdentity?: string;
  emotionalAtmosphere?: string;
  perceptualIntention?: string;
  aestheticTensions?: string[];
  conceptualAssociations?: string[];
  whatBreaksAura?: string[];
  sensoryLanguageWriteIn?: string;
  perceptualGrammarWriteIn?: string;
  narrativeIntelligenceWriteIn?: string;
  nearMisses?: string[];
  costumeTriggers?: string[];
  antiLogic?: string[];
  creativeBoundaries?: string[];
  culturalSynthesis?: string;
  eraBias?: string;
  symbolicMotifs?: string[];
  deepen?: string[];
  reduce?: string[];
  experiment?: string[];
  refuse?: string[];
  addVisualVocabulary?: string[];
  addMateriality?: string[];
  addFavoriteColors?: string[];
  addNarrativeRegisters?: string[];
  addRecurringThemes?: string[];
  influencePreset?: TailorInfluencePreset;
  pruneNarrativeRegisters?: string[];
  proposeCreativeLaw?: Omit<TailorCreativeLaw, 'id' | 'creatorConfirmed'>;
  statementDomain?: ExpressiveDomain;
  statementText?: string;
}

export interface TailorInquiryOption {
  id: string;
  label: string;
  summary: string;
  mapping: InquiryFieldMapping;
}

export interface TailorInquiryQuestion {
  id: string;
  chapter: TailorInquiryChapterId;
  title: string;
  observation: string;
  evidenceRefs: string[];
  question: string;
  whyItMatters: string;
  origin: 'observed' | 'contradiction' | 'gap' | 'evolution' | 'journal';
  sourceZines?: Array<{ id: string; title: string; coverImageUrl?: string | null }>;
  targetPaths: string[];
  options: TailorInquiryOption[];
  placeholder: string;
  proposedLawCandidate?: boolean;
}

export interface TailorInquiryResponseRecord {
  questionId: string;
  chapter: TailorInquiryChapterId;
  status: 'answered' | 'skipped' | 'rejected';
  selectedOptionId?: string;
  freeformText?: string;
  rejectionReason?: string;
  epistemicStatus: EpistemicStatus;
  updatedAt: number;
}

export interface TailorContradiction {
  id: string;
  chapter: TailorInquiryChapterId;
  title: string;
  detail: string;
  evidenceA: string;
  evidenceB: string;
}

export interface TailorEvidenceSummary {
  slotCount: number;
  activeSlots: CommencerGridSlot[];
  roles: string[];
  dominantHexes: string[];
  visionNotes: string[];
  hasBrandInEditorialIntent: boolean;
  personalIntentExcerpt: string;
}

export interface TailorDossierSection {
  id: string;
  chapter: TailorInquiryChapterId;
  title: string;
  epistemicStatus: EpistemicStatus;
  summary: string;
  items: string[];
  evidenceRefs: string[];
  fieldKey: string;
  canApprove: boolean;
}

export interface TailorIdentityLayerStatus {
  personalDefaultActive: boolean;
  brandLikenessEnabled: boolean;
  brandName: string | null;
  brandKitAssetsEnabled: boolean;
  brandEmbeddedInIntentDetected: boolean;
  celestialEnabled: boolean;
  celestialSummary: string | null;
}

export interface TailorThreeRepresentations {
  dossier: {
    title: string;
    subtitle: string;
    sections: TailorDossierSection[];
    observedCount: number;
    inferredCount: number;
    approvedCount: number;
    contradictions: TailorContradiction[];
    identityLayers: TailorIdentityLayerStatus;
  };
  promptBlock: string;
  canonicalProfile: Record<string, unknown>;
}

// =============================================================================
// EVIDENCE & CONTRADICTION DETECTION
// =============================================================================

function formatHexList(hexes: string[]): string {
  return hexes.slice(0, 4).join(', ');
}

function slotLabel(slot: CommencerGridSlot): string {
  const role = slot.roleTag || `Frame ${slot.slotIndex + 1}`;
  return slot.dominantHex ? `${role} (${slot.dominantHex})` : role;
}

export function extractTailorEvidenceSummary(
  calibration: TailorCalibrationInput,
  commencerSlots?: CommencerGridSlot[]
): TailorEvidenceSummary {
  const rawSlots =
    Array.isArray(commencerSlots) && commencerSlots.length > 0
      ? commencerSlots
      : Array.isArray(calibration?.commencerSlots)
      ? calibration.commencerSlots
      : [];
  const activeSlots = rawSlots.filter((s) => Boolean(s && (s.imageUrl || s.visionNote || s.roleTag)));
  const roles = Array.from(
    new Set(activeSlots.map((s) => s.roleTag).filter((r): r is string => isMeaningfulCreatorValue(r)))
  );
  const dominantHexes = Array.from(
    new Set(
      activeSlots
        .map((s) => s.dominantHex)
        .filter((h): h is string => isMeaningfulCreatorValue(h))
    )
  );
  const visionNotes = activeSlots
    .map((s) =>
      typeof s.visionNote === 'string'
        ? s.visionNote.trim()
        : typeof s.justification === 'string'
        ? s.justification.trim()
        : ''
    )
    .filter((n) => isMeaningfulCreatorValue(n));

  const rawIntent = typeof calibration?.editorialIntent === 'string' ? calibration.editorialIntent.trim() : '';
  const hasBrandInEditorialIntent = /APPARATUS DOSSIER|\[MIMI APPARATUS|HOUSE:\s*\S+/i.test(rawIntent);
  const personalIntentExcerpt =
    rawIntent.split(/APPARATUS DOSSIER|--- \[MIMI APPARATUS/i)[0]?.trim() || '';

  return {
    slotCount: activeSlots.length,
    activeSlots,
    roles,
    dominantHexes,
    visionNotes,
    hasBrandInEditorialIntent,
    personalIntentExcerpt,
  };
}

export function detectTailorContradictions(
  calibration: TailorCalibrationInput,
  commencerSlots?: CommencerGridSlot[]
): TailorContradiction[] {
  const contradictions: TailorContradiction[] = [];
  const evidence = extractTailorEvidenceSummary(calibration, commencerSlots);
  const regs = cleanMeaningfulList(calibration.narrativeRegister).map((r) => r.toLowerCase());
  const intentLower = evidence.personalIntentExcerpt.toLowerCase();

  // 1. Quiet / architectural register vs chaotic or playful / corporate registers
  const hasQuietIntent = /quiet|architectural|restraint|unhurried|museum|silence|sovereign/.test(
    intentLower
  );
  const loudRegs = regs.filter((r) =>
    ['acid house', 'playful', 'corporate', 'camp', 'maximalist', 'chaos'].includes(r)
  );
  if ((hasQuietIntent || regs.includes('academic') || regs.includes('minimal')) && loudRegs.length > 0) {
    contradictions.push({
      id: 'contra_register_tension',
      chapter: 'expression',
      title: 'Restraint vs high-energy register mix',
      detail: `Your narrative register includes ${loudRegs.map((r) => r[0].toUpperCase() + r.slice(1)).join(', ')} alongside quiet architectural intent.`,
      evidenceA: evidence.personalIntentExcerpt || 'Academic / Editorial register',
      evidenceB: `Register tags: ${loudRegs.join(', ')}`,
    });
  }

  // 2. Embedded Brand Apparatus pasted inside personal editorialIntent
  if (evidence.hasBrandInEditorialIntent) {
    const brandName = calibration.brandIdentity?.brandName || 'a house identity';
    contradictions.push({
      id: 'contra_brand_personal_blend',
      chapter: 'authorship',
      title: 'House rules are sitting inside Personal Intent',
      detail: `Your personal editorial intent currently contains an Apparatus Dossier block (${brandName}). Separating it keeps Personal Tailor portable across unrelated projects.`,
      evidenceA: 'Personal Editorial Intent field',
      evidenceB: `Embedded Apparatus Dossier (${brandName})`,
    });
  }

  // 3. High contrast + nocturnal vision notes vs bright/warm paper swatches
  const contrast = calibration.chromatics?.contrast ?? 50;
  const warmth = calibration.chromatics?.warmth ?? 50;
  const notesLower = evidence.visionNotes.join(' ').toLowerCase();
  if (contrast >= 75 && warmth >= 58 && /obsidian|nocturn|dark|lunar|shadow/.test(notesLower)) {
    contradictions.push({
      id: 'contra_light_temperature',
      chapter: 'atmosphere',
      title: 'Warm paper luminance vs nocturnal chiaroscuro',
      detail: `Your palette balances warm travertine paper (Warmth ${warmth}/100) with high-contrast nocturnal shadow notes (Contrast ${contrast}/100). Clarifying which leads prevents muddy midtones.`,
      evidenceA: `Chromatic warmth ${warmth}/100 · Contrast ${contrast}/100`,
      evidenceB: 'Shadow/obsidian cues in submitted contact sheet',
    });
  }

  // 4. Celestial symbolic palette bias vs neutral personal swatches (strictly advisory, never merged)
  if (
    calibration.celestialProfile?.enabled &&
    calibration.celestialProfile.symbolicTranslation?.paletteBias?.length &&
    (calibration.chromatics?.saturation ?? 50) <= 38
  ) {
    contradictions.push({
      id: 'contra_celestial_isolation',
      chapter: 'authorship',
      title: 'Symbolic celestial palette stays separate from personal swatches',
      detail: `Your optional Celestial profile suggests atmospheric accents (${calibration.celestialProfile.symbolicTranslation.paletteBias.slice(0, 2).join(', ')}) while your personal palette is low-saturation (${calibration.chromatics?.saturation ?? 32}/100).`,
      evidenceA: `Personal saturation ${calibration.chromatics?.saturation ?? 32}/100`,
      evidenceB: `Celestial symbolic note (${calibration.celestialProfile.sunSign}/${calibration.celestialProfile.risingSign})`,
    });
  }

  // 5. Dense/compressed spacing vs museum-grade omission
  const spacing = (calibration.composition?.spacing || '').toLowerCase();
  const densityVal = Number(calibration.composition?.density ?? 50);
  if (
    (spacing.includes('compress') || (Number.isFinite(densityVal) && densityVal >= 65)) &&
    /negative space|omission|unhurried|gallery|quiet/.test(intentLower)
  ) {
    contradictions.push({
      id: 'contra_spatial_density',
      chapter: 'perception',
      title: 'Compressed rhythm vs spatial omission',
      detail: `Your composition is set to "${calibration.composition?.spacing || 'Compressed'}" while your notes emphasize spatial omission and unhurried quietude.`,
      evidenceA: `Composition spacing: ${calibration.composition?.spacing}`,
      evidenceB: 'Intent mentions spatial omission / quiet authority',
    });
  }

  return contradictions;
}

// =============================================================================
// DYNAMIC 6-CHAPTER INQUIRY GENERATOR
// =============================================================================

function hasDomainStatement(
  ontology: TailorExpressiveOntologyV2,
  domain: ExpressiveDomain,
  requireConfirmed = false
): boolean {
  return (ontology.statements || []).some(
    (s) =>
      s.domain === domain &&
      s.scope === 'personal' &&
      isMeaningfulCreatorValue(s.statement) &&
      (!requireConfirmed || s.creatorConfirmed !== false)
  );
}

function buildJournalInquiryQuestions(
  journalExtraction?: JournalExtractionResult | null
): TailorInquiryQuestion[] {
  if (!journalExtraction || journalExtraction.sources.length === 0) return [];
  const results: TailorInquiryQuestion[] = [];

  const sourceListFor = (ids: string[]) => {
    const idSet = new Set(ids);
    return journalExtraction.sources
      .filter((s) => idSet.has(s.id))
      .slice(0, 3)
      .map((s) => ({ id: s.id, title: s.title, coverImageUrl: s.coverImageUrl }));
  };

  // 1. Attraction: New visual objects / semiotic touchpoints from recent zines
  const newVisuals = [
    ...journalExtraction.byKind.visual_object,
    ...journalExtraction.byKind.treatment,
  ].filter((t) => !t.alreadyInProfile);

  if (newVisuals.length > 0) {
    const top = newVisuals.slice(0, 4);
    const labels = top.map((t) => t.label);
    const zineTitles = Array.from(new Set(top.map((t) => t.sourceZineTitle))).slice(0, 3);
    const sourceZines = sourceListFor(top.map((t) => t.sourceZineId));

    results.push({
      id: 'inq_journal_visual_touchpoints',
      chapter: 'attraction',
      title: 'Aesthetic touchpoints from recent zines',
      observation: `In your recent journal${zineTitles.length === 1 ? '' : 's'} (${zineTitles
        .map((t) => `“${t}”`)
        .join(', ')}), you gravitated toward ${labels.join(', ')}.`,
      evidenceRefs: zineTitles.map((t) => `Zine: ${t}`),
      sourceZines,
      question:
        'Should these recurring zine touchpoints enter your Personal Tailor vocabulary, or stay tied to those specific issues?',
      whyItMatters:
        'Turns living journal obsessions into structured Tailor visual vocabulary and symbolic motifs without losing what was issue-specific.',
      origin: 'journal',
      targetPaths: ['visualVocabulary', 'culturalPositioning.symbolicMotifs', 'aestheticAura.conceptualAssociations'],
      placeholder: 'Name which touchpoints belong in your enduring profile and why...',
      options: [
        {
          id: 'jvis_adopt_vocab',
          label: 'Add to Visual Vocabulary & Motifs',
          summary: `Stage ${labels.slice(0, 3).join(', ')} into your personal visual shelf.`,
          mapping: {
            addVisualVocabulary: labels,
            symbolicMotifs: labels.slice(0, 3),
            conceptualAssociations: journalExtraction.candidateThemes.slice(0, 3),
            statementDomain: 'semioticRepertoire',
            statementText: `Recurring aesthetic touchpoints surfaced from recent zines (${zineTitles.join(', ')}): ${labels.join(', ')}.`,
          },
        },
        {
          id: 'jvis_motifs_only',
          label: 'Keep as loose conceptual motifs',
          summary: 'Capture the underlying thematic energy without pinning exact visual objects.',
          mapping: {
            conceptualAssociations: labels.slice(0, 3),
            addRecurringThemes: journalExtraction.candidateThemes.slice(0, 3),
            statementDomain: 'aestheticAura',
            statementText: `Carry the conceptual atmosphere behind ${labels.slice(0, 2).join(' and ')} from recent journals without literal repetition.`,
          },
        },
        {
          id: 'jvis_experiment_edge',
          label: 'Stage as Exploratory direction',
          summary: 'Track under Creative Evolution → Experiment while testing if it endures.',
          mapping: {
            experiment: labels.slice(0, 3),
            statementDomain: 'creativeEvolution',
            statementText: `Test ${labels.slice(0, 2).join(', ')} as an emerging aesthetic direction from recent journals.`,
          },
        },
      ],
    });
  }

  // 2. Atmosphere: New palettes & emotional moods from recent zines
  const newPalettes = journalExtraction.byKind.palette.filter((t) => !t.alreadyInProfile);
  const newAtmospheres = journalExtraction.byKind.atmosphere.filter((t) => !t.alreadyInProfile);
  if (newPalettes.length > 0 || newAtmospheres.length > 0) {
    const hexes = newPalettes.slice(0, 4).map((t) => t.label);
    const moods = newAtmospheres.slice(0, 3).map((t) => t.label);
    const sourceItems = [...newPalettes.slice(0, 2), ...newAtmospheres.slice(0, 2)];
    const zineTitles = Array.from(new Set(sourceItems.map((t) => t.sourceZineTitle))).slice(0, 3);
    const sourceZines = sourceListFor(sourceItems.map((t) => t.sourceZineId));

    const obsBits: string[] = [];
    if (moods.length > 0) obsBits.push(`atmospheres like ${moods.join(', ')}`);
    if (hexes.length > 0) obsBits.push(`palette tones (${hexes.join(', ')})`);

    results.push({
      id: 'inq_journal_atmosphere_palette',
      chapter: 'atmosphere',
      title: 'Mood & palette emerging in your journals',
      observation: `Across ${zineTitles.map((t) => `“${t}”`).join(', ')}, Mimi noticed ${obsBits.join(' paired with ')}.`,
      evidenceRefs: [...zineTitles.map((t) => `Zine: ${t}`), ...hexes.slice(0, 3)],
      sourceZines,
      question:
        'Does this emotional temperature and color lean belong in your enduring Personal Tailor atmosphere?',
      whyItMatters:
        'Allows recent chromatic and tonal discoveries from your zines to evolve your baseline rather than remaining siloed per issue.',
      origin: 'journal',
      targetPaths: ['aestheticAura.emotionalAtmosphere', 'chromatics.favoriteColors'],
      placeholder: 'Describe how these recent moods or colors should influence future zines...',
      options: [
        {
          id: 'jatm_adopt_both',
          label: 'Fold mood & swatches into Tailor',
          summary: `Stage ${moods[0] || hexes[0] || 'these tones'} into your personal atmosphere & palette.`,
          mapping: {
            ...(moods.length > 0
              ? { emotionalAtmosphere: `Emotional atmosphere echoed across recent journals: ${moods.join(', ')}` }
              : {}),
            ...(hexes.length > 0 ? { addFavoriteColors: hexes } : {}),
            statementDomain: 'aestheticAura',
            statementText: `Adopt journal atmospheric register (${[...moods, ...hexes].slice(0, 4).join(', ')}) into personal baseline.`,
          },
        },
        {
          id: 'jatm_mood_only',
          label: 'Keep the mood, hold back the colors',
          summary: 'Adopt the emotional air while keeping your existing chromatic palette untouched.',
          mapping: {
            ...(moods.length > 0
              ? { emotionalAtmosphere: `Emotional cadence from recent journals: ${moods.join(', ')}` }
              : { conceptualAssociations: zineTitles }),
            statementDomain: 'aestheticAura',
            statementText: `Carry emotional tone from ${zineTitles[0] || 'recent journals'} without altering anchor swatches.`,
          },
        },
        {
          id: 'jatm_seasonal_exp',
          label: 'Log as exploratory phase',
          summary: 'Keep under Experiment so it informs inspiration without overwriting defaults.',
          mapping: {
            experiment: [...moods.slice(0, 2), ...hexes.slice(0, 2)],
            statementDomain: 'creativeEvolution',
            statementText: `Explore ${moods[0] || hexes[0] || 'recent journal mood'} as a provisional phase.`,
          },
        },
      ],
    });
  }

  // 3. Perception: Physical materials surfaced from zine tombstones & plate prompts
  const newMaterials = journalExtraction.byKind.material.filter((t) => !t.alreadyInProfile);
  if (newMaterials.length > 0) {
    const topMats = newMaterials.slice(0, 4);
    const matLabels = topMats.map((t) => t.label);
    const zineTitles = Array.from(new Set(topMats.map((t) => t.sourceZineTitle))).slice(0, 3);
    const sourceZines = sourceListFor(topMats.map((t) => t.sourceZineId));

    results.push({
      id: 'inq_journal_materials',
      chapter: 'perception',
      title: 'Tactile surfaces recurring in recent plates',
      observation: `Your recent zine colophons and plate prompts (${zineTitles
        .map((t) => `“${t}”`)
        .join(', ')}) repeatedly call for ${matLabels.join(', ')}.`,
      evidenceRefs: [...zineTitles.map((t) => `Zine: ${t}`), ...matLabels.slice(0, 3)],
      sourceZines,
      question:
        'Should these tactile substrates join your core Material & Sensory shelf in Tailor?',
      whyItMatters:
        'Grounds future Studio plate prompts in materials you actually reach for when writing journals.',
      origin: 'journal',
      targetPaths: ['materiality', 'sensoryLanguageWriteIn'],
      placeholder: 'Clarify how these materials should appear or be textured...',
      options: [
        {
          id: 'jmat_add_shelf',
          label: 'Add to Materiality & Sensory Language',
          summary: `Stage ${matLabels.slice(0, 3).join(', ')} into your personal materiality list.`,
          mapping: {
            addMateriality: matLabels,
            sensoryLanguageWriteIn: `Tactile substrates drawn from recent journals: ${matLabels.join(', ')}.`,
            statementDomain: 'sensoryLanguage',
            statementText: `Include ${matLabels.join(', ')} as recurring physical textures observed in recent zines.`,
          },
        },
        {
          id: 'jmat_deepen',
          label: 'Mark to Deepen in next issues',
          summary: 'Add materials and emphasize them in Creative Evolution → Deepen.',
          mapping: {
            addMateriality: matLabels.slice(0, 3),
            deepen: matLabels.slice(0, 2),
            statementDomain: 'creativeEvolution',
            statementText: `Deepen tactile presence of ${matLabels.slice(0, 2).join(' and ')} in upcoming editions.`,
          },
        },
      ],
    });
  }

  // 4. Expression: Semiotic lexicon & recurring editorial tones from recent zines
  const newLexicon = journalExtraction.byKind.lexicon.filter((t) => !t.alreadyInProfile);
  const newTones = journalExtraction.byKind.tone.filter((t) => !t.alreadyInProfile);
  if (newLexicon.length > 0 || newTones.length > 0) {
    const terms = newLexicon.slice(0, 3).map((t) => t.label);
    const tones = newTones.slice(0, 3).map((t) => t.label);
    const sourceItems = [...newLexicon.slice(0, 2), ...newTones.slice(0, 2)];
    const zineTitles = Array.from(new Set(sourceItems.map((t) => t.sourceZineTitle))).slice(0, 3);
    const sourceZines = sourceListFor(sourceItems.map((t) => t.sourceZineId));

    const obsPieces: string[] = [];
    if (tones.length > 0) obsPieces.push(`editorial tone “${tones.join(' / ')}”`);
    if (terms.length > 0) obsPieces.push(`semiotic lexicon terms (${terms.join(', ')})`);

    results.push({
      id: 'inq_journal_voice_lexicon',
      chapter: 'expression',
      title: 'Voice & lexicon surfacing from journals',
      observation: `Recent journals (${zineTitles
        .map((t) => `“${t}”`)
        .join(', ')}) lean into ${obsPieces.join(' and ')}.`,
      evidenceRefs: [...zineTitles.map((t) => `Zine: ${t}`), ...terms, ...tones],
      sourceZines,
      question:
        'Should this voice cadence and vocabulary inform how Mimi writes across your future editions?',
      whyItMatters:
        'Aligns your Tailor narrative intelligence with the actual register and language you gravitate toward in practice.',
      origin: 'journal',
      targetPaths: ['narrativeIntelligenceWriteIn', 'narrativeRegister', 'aestheticAura.conceptualAssociations'],
      placeholder: 'Describe what to keep or soften from your recent journal voice...',
      options: [
        {
          id: 'jlex_adopt',
          label: 'Adopt cadence & lexicon signals',
          summary: `Fold ${[...tones, ...terms].slice(0, 3).join(', ')} into Narrative Intelligence.`,
          mapping: {
            ...(tones.length > 0 ? { addNarrativeRegisters: tones } : {}),
            ...(terms.length > 0 ? { conceptualAssociations: terms } : {}),
            narrativeIntelligenceWriteIn: `Voice grounded in recent journal practice${
              tones.length ? ` (${tones.join(', ')} register)` : ''
            }${terms.length ? `, resonating with terms like ${terms.join(', ')}` : ''}.`,
            statementDomain: 'narrativeIntelligence',
            statementText: `Carry journal voice cues (${[...tones, ...terms].slice(0, 3).join(', ')}) into future writing.`,
          },
        },
        {
          id: 'jlex_nuance_only',
          label: 'Keep vocabulary subtle, skip register change',
          summary: 'Record lexicon terms as conceptual inspiration without adding new register tags.',
          mapping: {
            conceptualAssociations: terms.length > 0 ? terms : tones,
            statementDomain: 'narrativeIntelligence',
            statementText: `Hold ${terms.join(', ') || tones.join(', ')} as subtle conceptual undertones rather than overt register labels.`,
          },
        },
      ],
    });
  }

  return results;
}

export function generateTailorInquiryQuestions(params: {
  calibration: TailorCalibrationInput;
  commencerSlots?: CommencerGridSlot[];
  journalExtraction?: JournalExtractionResult | null;
  responses?: Record<string, TailorInquiryResponseRecord>;
  includeResolved?: boolean;
}): TailorInquiryQuestion[] {
  const {
    calibration,
    commencerSlots,
    journalExtraction = null,
    responses = {},
    includeResolved = false,
  } = params;
  const ontology = normalizeExpressiveOntology(calibration.expressiveOntology);
  const aura = ontology.aestheticAura;
  const evidence = extractTailorEvidenceSummary(calibration, commencerSlots);
  const contradictions = detectTailorContradictions(calibration, commencerSlots);

  const refsSample = evidence.activeSlots.slice(0, 3).map(slotLabel);
  const matsSample = cleanMeaningfulList(calibration.materiality).slice(0, 3);
  const vocabSample = cleanMeaningfulList(calibration.visualVocabulary).slice(0, 3);
  const hexSample = formatHexList(
    evidence.dominantHexes.length > 0
      ? evidence.dominantHexes
      : cleanMeaningfulList(calibration.chromatics?.favoriteColors)
  );

  const allQuestions: TailorInquiryQuestion[] = [];

  const maybePush = (q: TailorInquiryQuestion) => {
    const existing = responses[q.id];
    if (!includeResolved && existing && (existing.status === 'answered' || existing.status === 'skipped' || existing.status === 'rejected')) {
      return;
    }
    allQuestions.push(q);
  };

  // Surface journal-derived aesthetic touchpoint questions first when recent zines contain unabsorbed patterns
  for (const jq of buildJournalInquiryQuestions(journalExtraction)) {
    maybePush(jq);
  }

  // --- CHAPTER 1: ATTRACTION ---
  if (!isMeaningfulCreatorValue(aura?.ambientIdentity) && !hasDomainStatement(ontology, 'aestheticAura', true)) {
    const obsParts: string[] = [];
    if (evidence.slotCount > 0) {
      obsParts.push(
        `Across your ${evidence.slotCount} submitted contact-sheet frames${refsSample.length ? ` (${refsSample.join(', ')})` : ''}`
      );
    }
    if (vocabSample.length > 0) {
      obsParts.push(`paired with ${vocabSample.join(', ')}`);
    }
    const observation =
      obsParts.length > 0
        ? `${obsParts.join(' ')}, the eye keeps returning to quiet structural objects rather than spectacle.`
        : 'Your archive points toward curated references where stillness carries more weight than ornament.';

    maybePush({
      id: 'inq_attraction_core',
      chapter: 'attraction',
      title: 'The recurring pull',
      observation,
      evidenceRefs: refsSample.length > 0 ? refsSample : vocabSample,
      question:
        'When a single frame or page stops you cold, what is the underlying force pulling you in?',
      whyItMatters:
        'Defines your medium-independent Aesthetic Aura so Mimi carries your sensibility across essays, photography, and layout rather than copying surface props.',
      origin: evidence.slotCount > 0 ? 'observed' : 'gap',
      targetPaths: ['aestheticAura.ambientIdentity', 'aestheticAura.conceptualAssociations'],
      placeholder: 'Describe in your own words what holds your attention across unrelated works...',
      options: [
        {
          id: 'attr_arch_silence',
          label: 'Precision wrapped in silence',
          summary: 'Measured structure where negative space does the emotional work.',
          mapping: {
            ambientIdentity: 'Quiet architectural precision anchored by disciplined spatial omission',
            conceptualAssociations: ['Exhibition silence', 'Measured proportion', 'Archival weight'],
            statementDomain: 'aestheticAura',
            statementText: 'Attraction centers on quiet architectural precision where omission carries emotional weight.',
          },
        },
        {
          id: 'attr_tactile_memory',
          label: 'Evidence of touch & time',
          summary: 'Patina, cotton paper, silver grain, and objects that bear use.',
          mapping: {
            ambientIdentity: 'Tactile archival intimacy shaped by patina, grain, and lived materiality',
            conceptualAssociations: ['Specimen provenance', 'Silver-halide memory', 'Hand-marked margin'],
            statementDomain: 'aestheticAura',
            statementText: 'Attraction centers on tangible provenance, patina, and physical evidence of time.',
          },
        },
        {
          id: 'attr_held_tension',
          label: 'Calm holding concealed tension',
          summary: 'Cool editorial poise with an unmistakable undercurrent beneath.',
          mapping: {
            ambientIdentity: 'Composed gallery poise charged with quiet psychological tension',
            conceptualAssociations: ['Chiaroscuro subtext', 'Left-bank cinema', 'Restrained drama'],
            statementDomain: 'aestheticAura',
            statementText: 'Attraction centers on composed restraint holding concealed emotional tension.',
          },
        },
      ],
    });
  }

  // --- CHAPTER 2: ATMOSPHERE ---
  const lightContra = contradictions.find((c) => c.chapter === 'atmosphere');
  if (!isMeaningfulCreatorValue(aura?.emotionalAtmosphere) || lightContra) {
    const observation = lightContra
      ? `${lightContra.detail}`
      : hexSample
      ? `Your palette clusters around ${hexSample} with contrast at ${calibration.chromatics?.contrast ?? 50}/100 and warmth at ${calibration.chromatics?.warmth ?? 50}/100.`
      : 'Your emotional atmosphere field is currently blank, leaving lighting temperature open to guesswork.';

    maybePush({
      id: lightContra ? 'inq_atmosphere_tension' : 'inq_atmosphere_temperature',
      chapter: 'atmosphere',
      title: lightContra ? 'Resolving light vs shadow' : 'Emotional temperature',
      observation,
      evidenceRefs: [
        ...(hexSample ? [`Swatches: ${hexSample}`] : []),
        ...(evidence.visionNotes[0] ? [evidence.visionNotes[0].slice(0, 72)] : []),
      ],
      question:
        'Which atmospheric tension should lead when someone steps into one of your editions?',
      whyItMatters:
        'Anchors emotional atmosphere and productive aesthetic tensions so images and prose share one coherent air.',
      origin: lightContra ? 'contradiction' : 'gap',
      targetPaths: ['aestheticAura.emotionalAtmosphere', 'aestheticAura.aestheticTensions'],
      placeholder: 'Name the exact room-feel, hour of day, or emotional temperature...',
      options: [
        {
          id: 'atm_travertine_day',
          label: 'Warm paper & raking shadow',
          summary: 'Daylit limestone grounds incised by crisp architectural darks.',
          mapping: {
            emotionalAtmosphere: 'Unhurried gallery daylight over warm mineral grounds punctuated by disciplined shadow',
            aestheticTensions: ['Warm paper luminosity vs deep charcoal ink', 'Calm surface vs sharp edge'],
            statementDomain: 'aestheticAura',
            statementText: 'Warm travertine daylight leads, disciplined by sharp architectural shadow.',
          },
        },
        {
          id: 'atm_obsidian_nocturne',
          label: 'Chiaroscuro dusk & quiet glow',
          summary: 'Low-key silver-gelatin darkness revealing a single luminous focal plane.',
          mapping: {
            emotionalAtmosphere: 'Intimate nocturnal chiaroscuro where light emerges selectively from deep shadow',
            aestheticTensions: ['Obsidian stillness vs luminous focal subject', 'Clinical index vs private mystery'],
            statementDomain: 'aestheticAura',
            statementText: 'Low-key nocturnal chiaroscuro leads, revealing warm mineral highlights sparingly.',
          },
        },
        {
          id: 'atm_cool_threshold',
          label: 'Overcast clarity & restraint',
          summary: 'Even museum diffusion with zero theatrical spotlighting.',
          mapping: {
            emotionalAtmosphere: 'Crisp overcast museum neutrality tuned for unhurried inspection',
            aestheticTensions: ['Clinical objectivity vs tender material detail'],
            statementDomain: 'aestheticAura',
            statementText: 'Even overcast gallery light preserves material honesty without theatrical drama.',
          },
        },
      ],
    });
  }

  // --- CHAPTER 3: PERCEPTION ---
  const spaceContra = contradictions.find((c) => c.chapter === 'perception');
  if (
    !isMeaningfulCreatorValue(ontology.sensoryLanguageWriteIn) ||
    !isMeaningfulCreatorValue(ontology.perceptualGrammarWriteIn) ||
    spaceContra
  ) {
    const observation = spaceContra
      ? `${spaceContra.detail}`
      : matsSample.length > 0
      ? `Your material shelf names ${matsSample.join(', ')} alongside ${calibration.composition?.layoutPreset || 'editorial'} framing (${calibration.composition?.spacing || 'balanced'} spacing).`
      : 'Your sensory language and perceptual grammar notes are still empty.';

    maybePush({
      id: 'inq_perception_material_space',
      chapter: 'perception',
      title: 'How the eye enters a plate',
      observation,
      evidenceRefs: [...matsSample, `Layout: ${calibration.composition?.layoutPreset || 'editorial'}`],
      question:
        'When translating a subject into a plate, how should material texture and white space behave together?',
      whyItMatters:
        'Populates both Material & Sensory Language and Visual & Perceptual Grammar so framing stays consistent without locking you to one literal camera recipe.',
      origin: spaceContra ? 'contradiction' : 'observed',
      targetPaths: ['sensoryLanguageWriteIn', 'perceptualGrammarWriteIn'],
      placeholder: 'Describe how textures should feel up close and how crowded or spacious pages should breathe...',
      options: [
        {
          id: 'perc_tactile_airy',
          label: 'Tactile close-up, wide margin',
          summary: 'Dense physical grain in the object surrounded by calm open paper.',
          mapping: {
            sensoryLanguageWriteIn: 'Physical micro-texture on stone, cotton rag, glass, and matte emulsion with zero glossy sheen.',
            perceptualGrammarWriteIn: 'Asymmetric Swiss grid framing with generous open margin so each specimen reads like an indexed archive plate.',
            statementDomain: 'sensoryLanguage',
            statementText: 'Physical micro-texture framed inside generous open paper margins.',
          },
        },
        {
          id: 'perc_dossier_tight',
          label: 'Specimen index & crisp rhythm',
          summary: 'Tighter dossier cadence balancing small catalog proofs with sharp rules.',
          mapping: {
            sensoryLanguageWriteIn: 'Uncoated rag paper, silver-gelatin tonal separation, frosted vellum, and restrained brushed metal patina.',
            perceptualGrammarWriteIn: 'Disciplined dossier-broadsheet cadence with crisp hairline rules, intentional crops, and tight vertical tension.',
            statementDomain: 'perceptualGrammar',
            statementText: 'Compact exhibition-dossier rhythm anchored by crisp rules and deliberate cropping.',
          },
        },
        {
          id: 'perc_fragment_collage',
          label: 'Architectural crop & layered vellum',
          summary: 'Partial views, translucent overlays, and tactile juxtaposition.',
          mapping: {
            sensoryLanguageWriteIn: 'Translucent vellum layers, raw linen fiber, stone fragments, and matte archival ink.',
            perceptualGrammarWriteIn: 'Oblique architectural crops paired with overlapping editorial fragments that imply space beyond the frame.',
            statementDomain: 'perceptualGrammar',
            statementText: 'Translucent layering and oblique architectural crops that suggest off-frame space.',
          },
        },
      ],
    });
  }

  // --- CHAPTER 4: EXPRESSION ---
  const voiceContra = contradictions.find((c) => c.chapter === 'expression');
  if (!isMeaningfulCreatorValue(ontology.narrativeIntelligenceWriteIn) || voiceContra) {
    const regs = cleanMeaningfulList(calibration.narrativeRegister);
    const observation = voiceContra
      ? `${voiceContra.detail}`
      : regs.length > 0
      ? `Your register tags currently span ${regs.slice(0, 6).join(', ')}, with voice preset "${calibration.narrativeVoice?.archetypePreset || 'archivist'}".`
      : 'Narrative intelligence has not been articulated yet.';

    maybePush({
      id: voiceContra ? 'inq_expression_register_conflict' : 'inq_expression_voice',
      chapter: 'expression',
      title: voiceContra ? 'Clarifying the voice tension' : 'How your prose holds authority',
      observation,
      evidenceRefs: regs.slice(0, 5),
      question: voiceContra
        ? 'Should the higher-energy tags stay as rare deliberate dissonance, or be pruned from your personal baseline?'
        : 'What should your writing sound like when explaining something you deeply admire?',
      whyItMatters:
        'Prevents Mimi from flattening conflicting voice tags into generic corporate copy or theatrical jargon.',
      origin: voiceContra ? 'contradiction' : 'gap',
      targetPaths: ['narrativeIntelligenceWriteIn', 'narrativeRegister', 'aestheticAura.aestheticTensions'],
      placeholder: 'Describe the exact sentence rhythm, restraint, or wit your voice relies on...',
      options: voiceContra
        ? [
            {
              id: 'expr_prune_loud',
              label: 'Prune outliers; keep calm authority',
              summary: 'Remove Acid House / Playful / Corporate from the personal baseline.',
              mapping: {
                pruneNarrativeRegisters: ['Acid House', 'Playful', 'Corporate'],
                narrativeIntelligenceWriteIn: 'Measured, exacting editorial prose that trusts omission over exclamation; archival specificity with zero sales cadence.',
                statementDomain: 'narrativeIntelligence',
                statementText: 'Personal voice favors measured archival authority over playful or corporate register.',
              },
            },
            {
              id: 'expr_keep_dissonance',
              label: 'Keep as deliberate counter-note',
              summary: 'Primary voice stays quiet; playful or acid flashes appear rarely as tension.',
              mapping: {
                narrativeIntelligenceWriteIn: 'Composed archivist baseline punctuated occasionally by sharp dry wit or unexpected subcultural syntax.',
                aestheticTensions: ['Museum poise punctured by dry subcultural wit'],
                experiment: ['Occasional dry dissonance against formal editorial structure'],
                statementDomain: 'narrativeIntelligence',
                statementText: 'Quiet archivist cadence allowing rare, intentional subcultural dissonance.',
              },
            },
          ]
        : [
            {
              id: 'expr_archivist',
              label: 'Exact & unhurried',
              summary: 'Short declarative sentences, concrete nouns, zero filler.',
              mapping: {
                narrativeIntelligenceWriteIn: 'Measured editorial prose built on concrete nouns, quiet rhythm, and zero unprompted over-explanation.',
                statementDomain: 'narrativeIntelligence',
                statementText: 'Write with concrete precision and leave room for the reader to infer.',
              },
            },
            {
              id: 'expr_lyric_field',
              label: 'Observational & poetic',
              summary: 'Field-note intimacy that notices small gestures and light.',
              mapping: {
                narrativeIntelligenceWriteIn: 'Intimate observational prose blending specimen accuracy with quiet lyrical cadence.',
                statementDomain: 'narrativeIntelligence',
                statementText: 'Blend clinical observation with quiet poetic attention.',
              },
            },
            {
              id: 'expr_dry_critic',
              label: 'Crisp & subtly ironic',
              summary: 'Culturally literate commentary with restrained dry wit.',
              mapping: {
                narrativeIntelligenceWriteIn: 'Discerning, dryly observant critical voice grounded in lineage rather than trend commentary.',
                statementDomain: 'narrativeIntelligence',
                statementText: 'Maintain culturally literate restraint with subtle dry wit.',
              },
            },
          ],
    });
  }

  // --- CHAPTER 5: DISCERNMENT ---
  if (
    cleanMeaningfulList(ontology.nearMisses).length === 0 ||
    cleanMeaningfulList(ontology.aestheticAura?.whatBreaksAura).length === 0
  ) {
    const existingBounds = cleanMeaningfulList(calibration.creativeBoundaries);
    const observation =
      existingBounds.length > 0
        ? `You already reject ${existingBounds.join('; ')} — clear hard boundaries. What is still missing are the subtler "near misses" that look right on paper yet feel wrong.`
        : 'Hard boundaries and subtle near misses have not been separated yet.';

    maybePush({
      id: 'inq_discernment_nearmiss',
      chapter: 'discernment',
      title: 'Naming the near miss',
      observation,
      evidenceRefs: existingBounds.length > 0 ? existingBounds : ['Creative boundaries'],
      question:
        'What commonly gets mistaken for your taste, yet immediately breaks the spell when you see it?',
      whyItMatters:
        'Distinguishing near misses and costume triggers stops generation from slipping into cliché minimalism or moody pastiche.',
      origin: existingBounds.length > 0 ? 'observed' : 'gap',
      targetPaths: ['nearMisses', 'costumeTriggers', 'aestheticAura.whatBreaksAura'],
      placeholder: 'Name a look, phrase, or styling habit that feels almost right—but fake...',
      options: [
        {
          id: 'disc_sterile_beige',
          label: 'Sterile catalog beige',
          summary: 'Flat lifestyle minimalism stripped of shadow, tension, or history.',
          mapping: {
            nearMisses: ['Generic neutral lifestyle minimalism without shadow or provenance'],
            whatBreaksAura: ['Flat shadowless beige rooms', 'Algorithmic wellness clichés'],
            costumeTriggers: ['Faux-luxury serif filler without real point of view'],
            statementDomain: 'creativeBoundaries',
            statementText: 'Avoid sterile lifestyle beige minimalism lacking tactile history or shadow.',
          },
        },
        {
          id: 'disc_tryhard_noir',
          label: 'Over-acted moody pastiche',
          summary: 'Heavy film borders, fake dust, or self-consciously cryptic prose.',
          mapping: {
            nearMisses: ['Performative dark academia or heavy fake-vintage dust filters'],
            whatBreaksAura: ['Artificial distress overlays', 'Overwrought poetic jargon'],
            costumeTriggers: ['Costumed nostalgia instead of quiet contemporary structure'],
            statementDomain: 'creativeBoundaries',
            statementText: 'Reject heavy fake-vintage filters and performative cryptic prose.',
          },
        },
        {
          id: 'disc_corporate_deck',
          label: 'Polished SaaS / agency gloss',
          summary: 'Smooth gradients, bubbly micro-copy, and reassuring marketing slogans.',
          mapping: {
            nearMisses: ['Over-smoothed commercial design-system polish'],
            whatBreaksAura: ['Promotional enthusiasm', 'Decorative icons without editorial purpose'],
            antiLogic: ['Never explain a plate with a pitch-deck tagline'],
            statementDomain: 'creativeBoundaries',
            statementText: 'Reject promotional agency gloss and pitch-deck rhetoric.',
          },
        },
      ],
    });
  }

  // --- CHAPTER 6: AUTHORSHIP ---
  const brandContra = contradictions.find((c) => c.id === 'contra_brand_personal_blend');
  const hasConfirmedLaw = (ontology.creativeLaws || []).some((l) => l.creatorConfirmed);

  if (brandContra || !hasConfirmedLaw) {
    const activePresetMeta =
      INFLUENCE_PRESET_CONFIGS[ontology.influenceCalibration?.preset || 'adaptive'] ||
      INFLUENCE_PRESET_CONFIGS.adaptive;
    const observation = brandContra
      ? `${brandContra.detail}`
      : `Your current influence posture is "${activePresetMeta.label}" with zero confirmed Creative Laws.`;

    maybePush({
      id: brandContra ? 'inq_authorship_separate_layers' : 'inq_authorship_law',
      chapter: 'authorship',
      title: brandContra ? 'Separating Personal vs House identity' : 'Anchoring your first Creative Law',
      observation,
      evidenceRefs: [
        ...(brandContra ? ['Editorial Intent', `Brand: ${calibration.brandIdentity?.brandName || 'House'}`] : []),
        `Posture: ${ontology.influenceCalibration?.preset || 'adaptive'}`,
      ],
      question: brandContra
        ? 'Should Mimi keep your personal sensibility distinct from your House Brand Likeness and opt-in Celestial notes?'
        : 'How tightly should your approved Creative Laws govern new work across different mediums?',
      whyItMatters:
        'Protects identity separation and turns your clearest taste intuition into an explicit, reviewable Creative Law rather than an unspoken guess.',
      origin: brandContra ? 'contradiction' : 'gap',
      proposedLawCandidate: true,
      targetPaths: ['creativeLaws', 'influenceCalibration.preset', 'perceptualIntention'],
      placeholder: 'Write one crisp rule you want honored across your work (stays provisional until approved)...',
      options: [
        {
          id: 'auth_adaptive_law',
          label: 'Adaptive — protect essence, flex form',
          summary: 'Keep Personal Tailor default; opt in to Brand Likeness or Celestial per edition.',
          mapping: {
            influencePreset: 'adaptive',
            perceptualIntention: 'Leave the reader with calm architectural authority and room to think.',
            proposeCreativeLaw: {
              domain: 'aestheticAura',
              interpretation: 'Preserve spatial restraint, honest materiality, and unhurried pacing across every medium; adapt format freely.',
              evidenceRefs: refsSample.length > 0 ? refsSample : ['guided_inquiry'],
              enforcement: 'preference',
              applicability: { mediums: ['all'] },
              scope: 'personal',
              confidence: 0.85,
            },
          },
        },
        {
          id: 'auth_faithful_invariant',
          label: 'Faithful — enforce core invariants',
          summary: 'Protect confirmed material, chromatic, and omission rules closely.',
          mapping: {
            influencePreset: 'faithful',
            perceptualIntention: 'Signal disciplined authorship where every plate reads as a verified specimen.',
            proposeCreativeLaw: {
              domain: 'perceptualGrammar',
              interpretation: 'Every plate stands with generous negative space, tactile matte finish, and zero unprompted decorative clutter.',
              evidenceRefs: refsSample.length > 0 ? refsSample : ['guided_inquiry'],
              enforcement: 'invariant',
              applicability: { mediums: ['all'] },
              scope: 'personal',
              confidence: 0.9,
            },
          },
        },
        {
          id: 'auth_ambient_exp',
          label: 'Experimental — invite productive tension',
          summary: 'Carry your aura lightly so each project discovers fresh visual territory.',
          mapping: {
            influencePreset: 'experimental',
            perceptualIntention: 'Surprise an aesthetically literate reader while staying unmistakably authored.',
            proposeCreativeLaw: {
              domain: 'creativeEvolution',
              interpretation: 'Carry underlying emotional tension while freely challenging expected formats and references.',
              evidenceRefs: refsSample.length > 0 ? refsSample : ['guided_inquiry'],
              enforcement: 'exploratory',
              applicability: { mediums: ['all'] },
              scope: 'personal',
              confidence: 0.8,
            },
          },
        },
      ],
    });
  }

  return allQuestions;
}

// =============================================================================
// APPLYING ANSWERS (PROVISIONAL BY DEFAULT — NEVER SILENTLY APPROVED)
// =============================================================================

function appendUniqueProse(prev: string | undefined, next: string | undefined): string {
  const a = (prev || '').trim();
  const b = (next || '').trim();
  if (!isMeaningfulCreatorValue(b)) return a;
  if (!isMeaningfulCreatorValue(a)) return b;
  if (a.toLowerCase().includes(b.toLowerCase())) return a;
  return `${a}${/[.!?]$/.test(a) ? ' ' : '. '}${b}`;
}

function appendUniqueList(prev: string[] | undefined, next: string[] | undefined): string[] {
  return Array.from(new Set([...cleanMeaningfulList(prev || []), ...cleanMeaningfulList(next || [])]));
}

export function applyInquiryAnswerToCalibration(params: {
  calibration: TailorCalibrationInput;
  question: TailorInquiryQuestion;
  option?: TailorInquiryOption | null;
  freeformText?: string;
  now?: number;
}): TailorCalibrationInput {
  const { calibration, question, option, freeformText, now = Date.now() } = params;
  const ontology = normalizeExpressiveOntology(calibration.expressiveOntology);
  const aura = { ...ontology.aestheticAura! };
  const mapping = option?.mapping || {};
  const trimmedFreeform = (freeformText || '').trim();

  // Map structured multi-field answer
  if (mapping.ambientIdentity) {
    aura.ambientIdentity = appendUniqueProse(aura.ambientIdentity, mapping.ambientIdentity);
  }
  if (mapping.emotionalAtmosphere) {
    aura.emotionalAtmosphere = appendUniqueProse(
      aura.emotionalAtmosphere,
      mapping.emotionalAtmosphere
    );
  }
  if (mapping.perceptualIntention) {
    aura.perceptualIntention = appendUniqueProse(
      aura.perceptualIntention,
      mapping.perceptualIntention
    );
  }
  if (mapping.aestheticTensions) {
    aura.aestheticTensions = appendUniqueList(aura.aestheticTensions, mapping.aestheticTensions);
  }
  if (mapping.conceptualAssociations) {
    aura.conceptualAssociations = appendUniqueList(
      aura.conceptualAssociations,
      mapping.conceptualAssociations
    );
  }
  if (mapping.whatBreaksAura) {
    aura.whatBreaksAura = appendUniqueList(aura.whatBreaksAura, mapping.whatBreaksAura);
  }

  let nextSensory = mapping.sensoryLanguageWriteIn
    ? appendUniqueProse(ontology.sensoryLanguageWriteIn, mapping.sensoryLanguageWriteIn)
    : ontology.sensoryLanguageWriteIn;
  let nextPerceptual = mapping.perceptualGrammarWriteIn
    ? appendUniqueProse(ontology.perceptualGrammarWriteIn, mapping.perceptualGrammarWriteIn)
    : ontology.perceptualGrammarWriteIn;
  let nextNarrative = mapping.narrativeIntelligenceWriteIn
    ? appendUniqueProse(ontology.narrativeIntelligenceWriteIn, mapping.narrativeIntelligenceWriteIn)
    : ontology.narrativeIntelligenceWriteIn;

  // Map freeform text directly to the chapter's canonical domain(s)
  if (isMeaningfulCreatorValue(trimmedFreeform)) {
    if (question.chapter === 'attraction') {
      aura.ambientIdentity = appendUniqueProse(aura.ambientIdentity, trimmedFreeform);
    } else if (question.chapter === 'atmosphere') {
      aura.emotionalAtmosphere = appendUniqueProse(aura.emotionalAtmosphere, trimmedFreeform);
    } else if (question.chapter === 'perception') {
      nextSensory = appendUniqueProse(nextSensory, trimmedFreeform);
    } else if (question.chapter === 'expression') {
      nextNarrative = appendUniqueProse(nextNarrative, trimmedFreeform);
    } else if (question.chapter === 'discernment') {
      ontology.nearMisses = appendUniqueList(ontology.nearMisses, [trimmedFreeform]);
    } else if (question.chapter === 'authorship') {
      aura.perceptualIntention = appendUniqueProse(aura.perceptualIntention, trimmedFreeform);
    }
  }

  const nextNearMisses = appendUniqueList(ontology.nearMisses, mapping.nearMisses);
  const nextCostumeTriggers = appendUniqueList(ontology.costumeTriggers, mapping.costumeTriggers);
  const nextAntiLogic = appendUniqueList(ontology.antiLogic, mapping.antiLogic);

  const nextBoundaries = mapping.creativeBoundaries
    ? appendUniqueList(calibration.creativeBoundaries, mapping.creativeBoundaries)
    : calibration.creativeBoundaries;

  const nextVisualVocabulary = mapping.addVisualVocabulary
    ? appendUniqueList(calibration.visualVocabulary, mapping.addVisualVocabulary)
    : calibration.visualVocabulary;

  const nextMateriality = mapping.addMateriality
    ? appendUniqueList(calibration.materiality, mapping.addMateriality)
    : calibration.materiality;

  const nextFavoriteColors = mapping.addFavoriteColors
    ? appendUniqueList(calibration.chromatics?.favoriteColors, mapping.addFavoriteColors)
    : calibration.chromatics?.favoriteColors;

  let nextNarrativeRegister = calibration.narrativeRegister;
  if (mapping.pruneNarrativeRegisters && mapping.pruneNarrativeRegisters.length > 0) {
    const pruneSet = new Set(mapping.pruneNarrativeRegisters.map((s) => s.toLowerCase()));
    nextNarrativeRegister = (calibration.narrativeRegister || []).filter(
      (r) => !pruneSet.has(String(r).toLowerCase())
    ) as ToneTag[];
  }
  if (mapping.addNarrativeRegisters && mapping.addNarrativeRegisters.length > 0) {
    nextNarrativeRegister = appendUniqueList(
      (nextNarrativeRegister || []).map(String),
      mapping.addNarrativeRegisters
    ) as ToneTag[];
  }

  const nextCulturalPositioning = {
    ...ontology.culturalPositioning,
    ...(mapping.culturalSynthesis ? { culturalSynthesis: mapping.culturalSynthesis } : {}),
    ...(mapping.eraBias ? { eraBias: mapping.eraBias } : {}),
    symbolicMotifs: appendUniqueList(
      ontology.culturalPositioning?.symbolicMotifs,
      mapping.symbolicMotifs
    ),
    recurringThemes: appendUniqueList(
      ontology.culturalPositioning?.recurringThemes,
      mapping.addRecurringThemes
    ),
  };

  let nextInfluence = ontology.influenceCalibration;
  if (mapping.influencePreset) {
    const presetCfg =
      INFLUENCE_PRESET_CONFIGS[mapping.influencePreset] || INFLUENCE_PRESET_CONFIGS.adaptive;
    nextInfluence = {
      ...nextInfluence!,
      preset: mapping.influencePreset,
      conceptualIdentityWeight: presetCfg.conceptualIdentityWeight,
      expressiveConventionsWeight: presetCfg.expressiveConventionsWeight,
      executionFidelityWeight: presetCfg.executionFidelityWeight,
      expansionTolerance: presetCfg.expansionTolerance,
      dissonanceDial: presetCfg.dissonanceDial,
    };
  }

  // Record provisional statement with full provenance — requires explicit creator approval before hardening
  const statements: ExpressiveStatement[] = [...(ontology.statements || [])];
  const stmtText = isMeaningfulCreatorValue(trimmedFreeform)
    ? trimmedFreeform
    : mapping.statementText;
  if (isMeaningfulCreatorValue(stmtText)) {
    const domain = mapping.statementDomain || TAILOR_INQUIRY_CHAPTERS.find((c) => c.id === question.chapter)?.primaryDomains[0] || 'aestheticAura';
    statements.push({
      id: `stmt_inq_${question.id}_${now.toString(36)}`,
      domain,
      statement: stmtText.trim(),
      scope: 'personal',
      evidenceRefs: question.evidenceRefs.length > 0 ? question.evidenceRefs : [`inquiry:${question.chapter}`],
      creatorConfirmed: false, // Provisional until explicitly approved
      updatedAt: now,
    });
  }

  // Propose Creative Law (ALWAYS provisional / creatorConfirmed: false until reviewed & approved!)
  const creativeLaws: TailorCreativeLaw[] = [...(ontology.creativeLaws || [])];
  if (mapping.proposeCreativeLaw) {
    creativeLaws.push({
      ...mapping.proposeCreativeLaw,
      id: `law_inq_${now.toString(36)}`,
      creatorConfirmed: false,
    });
  } else if (question.chapter === 'authorship' && isMeaningfulCreatorValue(trimmedFreeform)) {
    creativeLaws.push({
      id: `law_inq_${now.toString(36)}`,
      domain: 'aestheticAura',
      interpretation: trimmedFreeform,
      evidenceRefs: question.evidenceRefs.length > 0 ? question.evidenceRefs : ['authorship_inquiry'],
      enforcement: 'preference',
      applicability: { mediums: ['all'] },
      scope: 'personal',
      confidence: 0.9,
      creatorConfirmed: false,
    });
  }

  const nextEvolution = {
    deepen: appendUniqueList(ontology.creativeEvolution?.deepen, mapping.deepen),
    reduce: appendUniqueList(ontology.creativeEvolution?.reduce, mapping.reduce),
    experiment: appendUniqueList(ontology.creativeEvolution?.experiment, mapping.experiment),
    refuse: appendUniqueList(ontology.creativeEvolution?.refuse, mapping.refuse),
  };

  return {
    ...calibration,
    visualVocabulary: nextVisualVocabulary,
    materiality: nextMateriality,
    narrativeRegister: nextNarrativeRegister,
    creativeBoundaries: nextBoundaries,
    chromatics: {
      ...calibration.chromatics,
      ...(nextFavoriteColors ? { favoriteColors: nextFavoriteColors } : {}),
    },
    expressiveOntology: {
      ...ontology,
      aestheticAura: aura,
      sensoryLanguageWriteIn: nextSensory,
      perceptualGrammarWriteIn: nextPerceptual,
      narrativeIntelligenceWriteIn: nextNarrative,
      culturalPositioning: nextCulturalPositioning,
      nearMisses: nextNearMisses,
      costumeTriggers: nextCostumeTriggers,
      antiLogic: nextAntiLogic,
      influenceCalibration: nextInfluence,
      creativeEvolution: nextEvolution,
      statements,
      creativeLaws,
    },
  };
}

// =============================================================================
// REFINE YOUR TASTE — ONGOING EVOLUTION INQUIRIES
// =============================================================================

export function generateRefineTasteInquiries(params: {
  calibration: TailorCalibrationInput;
  commencerSlots?: CommencerGridSlot[];
  journalExtraction?: JournalExtractionResult | null;
  rejectedQuestionIds?: string[];
  recentFeedback?: string;
}): TailorInquiryQuestion[] {
  const {
    calibration,
    commencerSlots,
    journalExtraction = null,
    rejectedQuestionIds = [],
    recentFeedback = '',
  } = params;
  const ontology = normalizeExpressiveOntology(calibration.expressiveOntology);
  const contradictions = detectTailorContradictions(calibration, commencerSlots);
  const evidence = extractTailorEvidenceSummary(calibration, commencerSlots);
  const questions: TailorInquiryQuestion[] = [];

  if (isMeaningfulCreatorValue(recentFeedback)) {
    questions.push({
      id: `refine_feedback_${Date.now().toString(36).slice(-4)}`,
      chapter: 'discernment',
      title: 'Calibrating from your latest note',
      observation: `You noted: “${recentFeedback.trim().slice(0, 140)}”.`,
      evidenceRefs: ['Creator feedback'],
      question: 'Should Mimi treat this note as a subtle adjustment, a near miss to avoid, or a permanent Creative Law?',
      whyItMatters: 'Prevents a one-off reaction from accidentally rewriting your enduring taste.',
      origin: 'evolution',
      targetPaths: ['nearMisses', 'creativeLaws', 'creativeEvolution'],
      placeholder: 'Optional nuance on when this feedback applies...',
      options: [
        {
          id: 'ref_fb_nearmiss',
          label: 'Record as Near Miss',
          summary: 'Steer away from this pattern without locking a strict law.',
          mapping: { nearMisses: [recentFeedback.trim()] },
        },
        {
          id: 'ref_fb_reduce',
          label: 'Reduce in future outputs',
          summary: 'Keep available for rare moments, turn down its frequency.',
          mapping: { reduce: [recentFeedback.trim()] },
        },
        {
          id: 'ref_fb_law',
          label: 'Stage as provisional Creative Law',
          summary: 'Promote to review queue before it enters your active contract.',
          mapping: {
            proposeCreativeLaw: {
              domain: 'creativeBoundaries',
              interpretation: recentFeedback.trim(),
              evidenceRefs: ['refine_taste_feedback'],
              enforcement: 'preference',
              applicability: { mediums: ['all'] },
              scope: 'personal',
              confidence: 0.85,
            },
          },
        },
      ],
    });
  }

  // Pull newly discovered aesthetic touchpoints from recent journals into Refine Your Taste
  for (const jq of buildJournalInquiryQuestions(journalExtraction).slice(0, 2)) {
    questions.push({
      ...jq,
      id: `refine_${jq.id}`,
    });
  }

  // Pull unresolved contradictions into Refine Your Taste
  for (const c of contradictions.slice(0, 2)) {
    questions.push({
      id: `refine_${c.id}`,
      chapter: c.chapter,
      title: c.title,
      observation: c.detail,
      evidenceRefs: [c.evidenceA, c.evidenceB],
      question: 'How would you like Mimi to hold this pattern going forward?',
      whyItMatters: 'Surfaces emerging friction so inferred adjustments remain provisional until you decide.',
      origin: 'contradiction',
      targetPaths: ['creativeEvolution', 'aestheticAura.aestheticTensions'],
      placeholder: 'Explain how you personally balance these two pulls...',
      options: [
        {
          id: `ref_keep_${c.id}`,
          label: 'Treat as deliberate tension',
          summary: 'Preserve both qualities as productive aesthetic contrast.',
          mapping: {
            aestheticTensions: [`${c.evidenceA} in dialogue with ${c.evidenceB}`],
            experiment: [c.title],
          },
        },
        {
          id: `ref_reduce_${c.id}`,
          label: 'Trim the weaker pole',
          summary: 'Lean clearly toward your dominant calm baseline.',
          mapping: {
            reduce: [c.evidenceB],
            ...(c.id === 'contra_register_tension'
              ? { pruneNarrativeRegisters: ['Acid House', 'Playful', 'Corporate'] }
              : {}),
          },
        },
      ],
    });
  }

  if (rejectedQuestionIds.length > 0) {
    questions.push({
      id: 'refine_rejected_reframe',
      chapter: 'attraction',
      title: 'Recalibrating rejected reading',
      observation: `You rejected ${rejectedQuestionIds.length} prior interpretation${rejectedQuestionIds.length === 1 ? '' : 's'} — a valuable signal of what your taste is NOT.`,
      evidenceRefs: [`${rejectedQuestionIds.length} rejected reading(s)`],
      question: 'In one sentence, what did Mimi miss about your submitted references?',
      whyItMatters: 'Captures nuance that automated pattern reading cannot guess.',
      origin: 'evolution',
      targetPaths: ['antiLogic', 'aestheticAura.ambientIdentity'],
      placeholder: 'Tell Mimi what actually connects these references...',
      options: [
        {
          id: 'ref_rej_mood',
          label: 'Too literal about surface objects',
          summary: 'Focus on emotional atmosphere instead of naming props.',
          mapping: {
            antiLogic: ['Do not treat reference props as literal subject templates'],
            deepen: ['Medium-independent emotional atmosphere'],
          },
        },
        {
          id: 'ref_rej_voice',
          label: 'Too formal or precious',
          summary: 'Keep the work alive, unpretentious, and grounded.',
          mapping: {
            antiLogic: ['Avoid self-consciously museum-speak or ornate phrasing'],
            experiment: ['Direct contemporary candor'],
          },
        },
      ],
    });
  }

  // Fallback evolution prompt tied to submitted evidence when everything else is clean
  if (questions.length === 0) {
    const sample = evidence.activeSlots.slice(0, 2).map(slotLabel).join(', ') || 'your archive';
    questions.push({
      id: 'refine_deepen_edge',
      chapter: 'authorship',
      title: 'Sharpening the next evolution',
      observation: `Your baseline reads cleanly across ${sample}. Evolution works best when you name one direction to deepen and one edge to test.`,
      evidenceRefs: evidence.activeSlots.slice(0, 2).map(slotLabel),
      question: 'As your taste evolves next, where should Mimi press slightly further?',
      whyItMatters: 'Updates Creative Evolution (Deepen / Experiment) as a provisional proposal.',
      origin: 'evolution',
      targetPaths: ['creativeEvolution.deepen', 'creativeEvolution.experiment'],
      placeholder: 'Name a direction to deepen or explore next...',
      options: [
        {
          id: 'ref_evo_silence',
          label: 'Deepen negative space & restraint',
          summary: 'Strip even more ornament; trust single focal specimens.',
          mapping: {
            deepen: ['Radical negative space and quiet specimen framing'],
            reduce: ['Secondary framing labels and visual density'],
          },
        },
        {
          id: 'ref_evo_tension',
          label: 'Experiment with sharper contrast',
          summary: 'Introduce bolder chromatic or tonal punctuation sparingly.',
          mapping: {
            experiment: ['Single high-contrast focal punctuation against quiet grounds'],
          },
        },
      ],
    });
  }

  return questions;
}

// =============================================================================
// THREE SYNCHRONIZED REPRESENTATIONS COMPILER
// =============================================================================

export function compileTailorThreeRepresentations(params: {
  calibration: TailorCalibrationInput;
  commencerSlots?: CommencerGridSlot[];
  journalExtraction?: JournalExtractionResult | null;
  themes?: CustomChromaticTheme[];
  includeBrandOverlay?: boolean;
  includeCelestialSymbolic?: boolean;
}): TailorThreeRepresentations {
  const {
    calibration,
    commencerSlots,
    journalExtraction = null,
    themes = [],
    includeBrandOverlay = false,
    includeCelestialSymbolic = false,
  } = params;

  const ontology = normalizeExpressiveOntology(calibration.expressiveOntology);
  const evidence = extractTailorEvidenceSummary(calibration, commencerSlots);
  const contradictions = detectTailorContradictions(calibration, commencerSlots);
  const aura = ontology.aestheticAura;

  const personalTheme = themes.find(
    (t) => t.id === calibration.chromatics?.activeThemeRef?.themeId
  );
  const contract = compileAdaptiveTailorContract({
    calibration,
    resolvedPersonalTheme: personalTheme || null,
  });

  // 1. Identity separation status (explicit, never silently blended)
  const brandName = calibration.brandIdentity?.brandName || null;
  const brandKitAssetsEnabled = calibration.brandIdentity?.applyBrandKitAssets !== false;
  const celestialEnabled = Boolean(calibration.celestialProfile?.enabled);
  const celestialSummary = celestialEnabled
    ? [
        calibration.celestialProfile?.sunSign ? `${calibration.celestialProfile.sunSign} Sun` : '',
        calibration.celestialProfile?.moonSign ? `${calibration.celestialProfile.moonSign} Moon` : '',
        calibration.celestialProfile?.risingSign ? `${calibration.celestialProfile.risingSign} Rising` : '',
      ]
        .filter(Boolean)
        .join(' · ') || 'Configured'
    : null;

  const hasConfirmedAura = (ontology.statements || []).some(
    (s) => s.domain === 'aestheticAura' && s.creatorConfirmed !== false
  );
  const auraHasContent = Boolean(
    isMeaningfulCreatorValue(aura?.ambientIdentity) ||
      isMeaningfulCreatorValue(aura?.emotionalAtmosphere) ||
      cleanMeaningfulList(aura?.aestheticTensions).length > 0
  );

  const confirmedLaws = (ontology.creativeLaws || []).filter((l) => l.creatorConfirmed);
  const pendingLaws = (ontology.creativeLaws || []).filter((l) => !l.creatorConfirmed);
  const journalCount = journalExtraction?.sources.length || 0;

  const sections: TailorDossierSection[] = [
    {
      id: 'dos_evidence',
      chapter: 'attraction',
      title: 'Observed Reference Evidence',
      epistemicStatus: 'observed',
      summary: [
        evidence.slotCount > 0
          ? `${evidence.slotCount} contact-sheet frames`
          : 'No Commencer frames yet',
        journalCount > 0
          ? `${journalCount} recent journal${journalCount === 1 ? '' : 's'} scanned (${journalExtraction?.newTouchpoints.length || 0} new touchpoints)`
          : '',
      ]
        .filter(Boolean)
        .join(' · '),
      items: [
        ...(journalExtraction?.sources.slice(0, 3).map(
          (s) => `Journal: “${s.title}” (${s.touchpointCount} touchpoints)`
        ) || []),
        ...evidence.activeSlots.slice(0, 4).map((s) =>
          s.visionNote ? `${slotLabel(s)} — ${s.visionNote}` : slotLabel(s)
        ),
      ],
      evidenceRefs: [
        ...(journalExtraction?.sources.slice(0, 2).map((s) => `Zine: ${s.title}`) || []),
        ...evidence.roles.slice(0, 3),
      ],
      fieldKey: 'commencerSlots',
      canApprove: false,
    },
    {
      id: 'dos_aura',
      chapter: 'atmosphere',
      title: 'Aesthetic Aura & Tension',
      epistemicStatus: hasConfirmedAura ? 'approved' : auraHasContent ? 'inferred' : 'observed',
      summary: isMeaningfulCreatorValue(aura?.ambientIdentity)
        ? aura!.ambientIdentity
        : 'Not yet articulated — complete Attraction & Atmosphere to anchor.',
      items: [
        ...(isMeaningfulCreatorValue(aura?.emotionalAtmosphere)
          ? [`Atmosphere: ${aura!.emotionalAtmosphere}`]
          : []),
        ...cleanMeaningfulList(aura?.aestheticTensions).map((t) => `Tension: ${t}`),
        ...cleanMeaningfulList(aura?.conceptualAssociations).map((a) => `Association: ${a}`),
      ],
      evidenceRefs: evidence.roles.slice(0, 3),
      fieldKey: 'aestheticAura',
      canApprove: auraHasContent && !hasConfirmedAura,
    },
    {
      id: 'dos_perception',
      chapter: 'perception',
      title: 'Sensory Language & Perceptual Grammar',
      epistemicStatus:
        (ontology.statements || []).some(
          (s) =>
            (s.domain === 'sensoryLanguage' || s.domain === 'perceptualGrammar') &&
            s.creatorConfirmed !== false
        )
          ? 'approved'
          : isMeaningfulCreatorValue(ontology.sensoryLanguageWriteIn) ||
            isMeaningfulCreatorValue(ontology.perceptualGrammarWriteIn)
          ? 'inferred'
          : 'observed',
      summary:
        ontology.sensoryLanguageWriteIn ||
        ontology.perceptualGrammarWriteIn ||
        `Derived from ${cleanMeaningfulList(calibration.materiality).slice(0, 3).join(', ') || 'material cues'}.`,
      items: [
        ...(cleanMeaningfulList(calibration.materiality).length > 0
          ? [`Materials: ${cleanMeaningfulList(calibration.materiality).slice(0, 6).join(', ')}`]
          : []),
        ...(isMeaningfulCreatorValue(ontology.perceptualGrammarWriteIn)
          ? [`Framing: ${ontology.perceptualGrammarWriteIn}`]
          : []),
        ...(isMeaningfulCreatorValue(calibration.chromatics?.paletteAssociation)
          ? [`Palette: ${calibration.chromatics!.paletteAssociation}`]
          : []),
      ],
      evidenceRefs: cleanMeaningfulList(calibration.materiality).slice(0, 3),
      fieldKey: 'sensoryAndPerceptual',
      canApprove: Boolean(
        (isMeaningfulCreatorValue(ontology.sensoryLanguageWriteIn) ||
          isMeaningfulCreatorValue(ontology.perceptualGrammarWriteIn)) &&
          !(ontology.statements || []).some(
            (s) =>
              (s.domain === 'sensoryLanguage' || s.domain === 'perceptualGrammar') &&
              s.creatorConfirmed !== false
          )
      ),
    },
    {
      id: 'dos_expression',
      chapter: 'expression',
      title: 'Language & Narrative Intelligence',
      epistemicStatus: (ontology.statements || []).some(
        (s) => s.domain === 'narrativeIntelligence' && s.creatorConfirmed !== false
      )
        ? 'approved'
        : isMeaningfulCreatorValue(ontology.narrativeIntelligenceWriteIn)
        ? 'inferred'
        : 'observed',
      summary:
        ontology.narrativeIntelligenceWriteIn ||
        evidence.personalIntentExcerpt ||
        'Narrative register derived from axis calibration.',
      items: [
        ...(cleanMeaningfulList(calibration.narrativeRegister).length > 0
          ? [`Registers: ${cleanMeaningfulList(calibration.narrativeRegister).join(', ')}`]
          : []),
        ...(cleanMeaningfulList(calibration.culturalLineage).length > 0
          ? [`Lineage: ${cleanMeaningfulList(calibration.culturalLineage).slice(0, 5).join(', ')}`]
          : []),
      ],
      evidenceRefs: cleanMeaningfulList(calibration.culturalLineage).slice(0, 3),
      fieldKey: 'narrativeIntelligence',
      canApprove: Boolean(
        isMeaningfulCreatorValue(ontology.narrativeIntelligenceWriteIn) &&
          !(ontology.statements || []).some(
            (s) => s.domain === 'narrativeIntelligence' && s.creatorConfirmed !== false
          )
      ),
    },
    {
      id: 'dos_discernment',
      chapter: 'discernment',
      title: 'Negative Taste & Near Misses',
      epistemicStatus: (ontology.statements || []).some(
        (s) => s.domain === 'creativeBoundaries' && s.creatorConfirmed !== false
      )
        ? 'approved'
        : cleanMeaningfulList(ontology.nearMisses).length > 0
        ? 'inferred'
        : 'observed',
      summary:
        cleanMeaningfulList(calibration.creativeBoundaries).length > 0
          ? `${cleanMeaningfulList(calibration.creativeBoundaries).length} hard boundary rule(s), ${cleanMeaningfulList(ontology.nearMisses).length} near miss(es).`
          : 'No explicit exclusions captured yet.',
      items: [
        ...cleanMeaningfulList(calibration.creativeBoundaries).map((b) => `Boundary: ${b}`),
        ...cleanMeaningfulList(ontology.nearMisses).map((n) => `Near miss: ${n}`),
        ...cleanMeaningfulList(ontology.costumeTriggers).map((c) => `Costume trigger: ${c}`),
      ],
      evidenceRefs: ['Boundaries'],
      fieldKey: 'negativeTaste',
      canApprove:
        cleanMeaningfulList(ontology.nearMisses).length > 0 &&
        !(ontology.statements || []).some(
          (s) => s.domain === 'creativeBoundaries' && s.creatorConfirmed !== false
        ),
    },
    {
      id: 'dos_laws',
      chapter: 'authorship',
      title: 'Creative Laws & Influence Posture',
      epistemicStatus: confirmedLaws.length > 0 ? 'approved' : pendingLaws.length > 0 ? 'inferred' : 'observed',
      summary: `Posture: ${(INFLUENCE_PRESET_CONFIGS[ontology.influenceCalibration?.preset || 'adaptive'] || INFLUENCE_PRESET_CONFIGS.adaptive).label} · ${confirmedLaws.length} approved law${confirmedLaws.length === 1 ? '' : 's'}${pendingLaws.length > 0 ? ` · ${pendingLaws.length} provisional` : ''}.`,
      items: [
        ...confirmedLaws.map((l) => `[Approved · ${l.enforcement}] ${l.interpretation}`),
        ...pendingLaws.map((l) => `[Provisional · ${l.enforcement}] ${l.interpretation}`),
      ],
      evidenceRefs: ['Creative Laws'],
      fieldKey: 'creativeLaws',
      canApprove: pendingLaws.length > 0,
    },
  ];

  // 2. Condensed, model-agnostic expressive prompt block
  const promptLines: string[] = [];
  if (contract.auraDirective) promptLines.push(contract.auraDirective);
  if (contract.chromaticThemeDirective) {
    promptLines.push(contract.chromaticThemeDirective);
  } else if (contract.chromaticsDirective) {
    promptLines.push(contract.chromaticsDirective);
  }
  if (contract.sensoryLanguageDirective) promptLines.push(contract.sensoryLanguageDirective);
  if (contract.perceptualGrammarDirective) promptLines.push(contract.perceptualGrammarDirective);
  if (contract.narrativeIntelligenceDirective) promptLines.push(contract.narrativeIntelligenceDirective);
  if (contract.creativeLawsDirective) promptLines.push(contract.creativeLawsDirective);
  if (contract.negativeNuanceDirective) promptLines.push(contract.negativeNuanceDirective);
  if (contract.influenceDirective) promptLines.push(contract.influenceDirective);

  // Only append opt-in independent conditioning layers when explicitly elected
  if (includeBrandOverlay && brandName) {
    promptLines.push(
      `[OPT-IN HOUSE LAYER — ${brandName}]: ${calibration.brandIdentity?.brandThesis || 'House likeness overlay'}${
        brandKitAssetsEnabled && calibration.brandIdentity?.typographySystem
          ? ` · Kit Typography: ${calibration.brandIdentity.typographySystem}`
          : ' · Kit Assets Omitted'
      }.`
    );
  }
  if (includeCelestialSymbolic && celestialEnabled && celestialSummary) {
    const motif = cleanMeaningfulList(
      calibration.celestialProfile?.symbolicTranslation?.recurringMotifs
    ).slice(0, 3);
    promptLines.push(
      `[OPT-IN SYMBOLIC LAYER — ${celestialSummary}]: ${motif.length > 0 ? motif.join(', ') : 'Advisory atmospheric accent only'}.`
    );
  }

  const promptBlock = promptLines.join('\n');

  // 3. Full Canonical V2 Machine-Readable Profile with field governance
  const baseCanonical = exportTailorV2CanonicalProfile(calibration, themes);
  const canonicalProfile: Record<string, unknown> = {
    ...baseCanonical,
    fieldGovernance: {
      epistemicCounts: {
        observed: sections.filter((s) => s.epistemicStatus === 'observed').length,
        inferred: sections.filter((s) => s.epistemicStatus === 'inferred').length,
        approved: sections.filter((s) => s.epistemicStatus === 'approved').length,
      },
      identitySeparation: {
        personalDefaultActive: true,
        brandLikenessOptIn: includeBrandOverlay,
        brandKitAssetsEnabled,
        celestialSymbolicOptIn: includeCelestialSymbolic,
        embeddedBrandDetectedInIntent: evidence.hasBrandInEditorialIntent,
      },
      unresolvedContradictions: contradictions.map((c) => ({
        id: c.id,
        chapter: c.chapter,
        title: c.title,
      })),
    },
  };

  return {
    dossier: {
      title: 'Compiled Aesthetic Dossier',
      subtitle:
        'Synchronized personal sensibility separated cleanly from Brand Likeness and Celestial symbolism.',
      sections,
      observedCount: sections.filter((s) => s.epistemicStatus === 'observed').length,
      inferredCount: sections.filter((s) => s.epistemicStatus === 'inferred').length,
      approvedCount: sections.filter((s) => s.epistemicStatus === 'approved').length,
      contradictions,
      identityLayers: {
        personalDefaultActive: true,
        brandLikenessEnabled: includeBrandOverlay,
        brandName,
        brandKitAssetsEnabled,
        brandEmbeddedInIntentDetected: evidence.hasBrandInEditorialIntent,
        celestialEnabled,
        celestialSummary,
      },
    },
    promptBlock,
    canonicalProfile,
  };
}

/**
 * Approves a specific dossier field group (marking its statements/laws as creatorConfirmed).
 */
export function approveDossierSection(
  calibration: TailorCalibrationInput,
  fieldKey: string
): TailorCalibrationInput {
  const ontology = normalizeExpressiveOntology(calibration.expressiveOntology);
  const domainMap: Record<string, ExpressiveDomain[]> = {
    aestheticAura: ['aestheticAura'],
    sensoryAndPerceptual: ['sensoryLanguage', 'perceptualGrammar'],
    narrativeIntelligence: ['narrativeIntelligence'],
    negativeTaste: ['creativeBoundaries'],
  };

  const targetDomains = domainMap[fieldKey];
  const nextStatements = (ontology.statements || []).map((s) =>
    targetDomains && targetDomains.includes(s.domain) && s.scope === 'personal'
      ? { ...s, creatorConfirmed: true, updatedAt: Date.now() }
      : s
  );

  const nextLaws =
    fieldKey === 'creativeLaws'
      ? (ontology.creativeLaws || []).map((l) =>
          !l.scope || l.scope === 'personal' ? { ...l, creatorConfirmed: true } : l
        )
      : ontology.creativeLaws;

  return {
    ...calibration,
    expressiveOntology: {
      ...ontology,
      statements: nextStatements,
      creativeLaws: nextLaws,
    },
  };
}

/**
 * Strips any pasted Apparatus Dossier block out of personal editorialIntent without deleting Brand Identity data.
 */
export function stripEmbeddedBrandApparatusFromIntent(
  calibration: TailorCalibrationInput
): TailorCalibrationInput {
  const raw = (calibration.editorialIntent || '').trim();
  const cleaned = raw.split(/APPARATUS DOSSIER|--- \[MIMI APPARATUS/i)[0]?.trim() || '';
  return {
    ...calibration,
    editorialIntent: cleaned,
  };
}
