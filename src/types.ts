import type { SonicColophonSpec } from './types/sonicSignature';
import type { EditorialPresentation } from './utils/editorialPresentation';
import type { NarrativeVoiceCalibration } from './utils/narrativeVoiceCalibrator';
export type { EditorialPresentation } from './utils/editorialPresentation';
export type { NarrativeVoiceCalibration } from './utils/narrativeVoiceCalibrator';

export interface ZineTombstone {
  title: string;
  temporal_range: string;
  materials: string;
  source: string;
  accession_note: string;
}

export interface ZineAnalysis {
  visualPalette: string[];
  colorTheory?: string;
  emotionalPalette: string[];
  recurringThemes: string[];
  centralMetaphor: string;
  logicTrace?: string;
  vibeIndex: string[];
}

export interface NativeSemioticInstrumentRef {
  chamber: 'darkroom' | 'foundry' | 'doll_passport' | 'wardrobe' | 'studio';
  targetId: string;
  targetUrn?: string;
  badgeLabel: string;
  actionLabel: string;
  secondaryLabel?: string;
  recipeId?: string;
}

export interface SemioticTouchpointObject {
  id?: string;
  name?: string;
  title: string;
  signified?: string;
  category: string;
  provenanceOrPrice?: string;
  description?: string;
  sourceUri?: string;
  sourceLabel?: string;
  imageUrl?: string;
  isSavedToPocket?: boolean;
  primaryObject?: string;
  secondaryObject?: string;
  signifiedRealm?: string;
  materialSubstrate?: string;
  provocationNote?: string;
  nativeInstrument?: NativeSemioticInstrumentRef;
}

export interface SemioticTouchpointLexicon {
    term: string;
    partOfSpeech?: string;
    etymologyOrCadence?: string;
    definition?: string;
    contextualUsage?: string;
    sourceUri?: string;
    sourceLabel?: string;
    termA?: string;
    termB?: string;
    termC?: string;
    termD?: string;
    termE?: string;
    isSavedToLexicon?: boolean;
}
export interface SemioticTouchpointInquiry {
    fieldOrTopic?: string;
    guidingQuestion?: string;
    suggestedScryQuery: string;
    sourceUri?: string;
    sourceLabel?: string;
    searchGroundingSources?: Array<{ title?: string; uri: string }>;
    interrogationQuestion?: string;
    curatorialThesis?: string;
    speculativeDissonance?: string;
    observationNote?: string;
    noveltyKey?: string;
    sourceIds?: string[];
    searchGroundingBenefit?: string;
}
export interface SemioticTouchpointsPlate {
  id?: string;
  subtitle?: string;
  numberCode?: string;
  touchpoints?: SemioticTouchpointObject[];
  object: SemioticTouchpointObject;
  lexicon: SemioticTouchpointLexicon;
  inquiry: SemioticTouchpointInquiry;
  zineId?: string;
  generationRunId?: string;
  noveltyKey?: string;
}

export type SavedSemioticSlipColor = 'yellow' | 'pink' | 'white';
export type SavedSemioticSlipStatus = 'saved' | 'revisited' | 'archived';

export interface SavedSemioticSlip {
  id: string;
  userId: string;
  slipColor: SavedSemioticSlipColor;
  status: SavedSemioticSlipStatus;
  title: string;
  subtitle?: string;
  body: string;
  provenanceOrContext?: string;
  sourceUrl?: string;
  sourceLabel?: string;
  imageUrl?: string;
  suggestedScryQuery?: string;
  zineId?: string;
  zineTitle?: string;
  personalNote?: string;
  tags?: string[];
  savedAt: number;
  updatedAt: number;
  revisitedAt?: number;
}

export interface ChromaticSwatch {
  hex: string;
  name: string;
  astrologicalRationale: string;
}

export interface CelestialInput {
  birthDate?: string;
  birthTime?: string | null;
  utcOffset?: string | number | null;
  utcOffsetMinutes?: number | null;
  birthLocation?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  isUserAuthorized?: boolean;
  includedInPublication?: boolean;
  currentTransitDate?: string;
  activeScryTags?: string[];
  zineTitle?: string;
  zineTheme?: string;
}

export interface AstronomicalEphemerisData {
  julianDayUtc: number;
  exactInstantVerified: boolean;
  solarLongitudeDeg: number;
  solarLongitudeRangeDeg?: [number, number];
  sunSign: string | null;
  sunCuspCandidates?: [string, string];
  lunarLongitudeDeg: number | null;
  lunarLongitudeSpanDeg?: [number, number];
  moonSign: string | null;
  moonCuspCandidates?: [string, string];
  lunarElongationDeg: number | null;
  lunarIlluminationFraction: number | null;
  lunarPhaseLabel: string | null;
  localSiderealTimeDeg: number | null;
  ascendantLongitudeDeg: number | null;
  risingSign: string | null;
  verifiedInputs: {
    birthDate: boolean;
    birthTime: boolean;
    utcOffset: boolean;
    coordinates: boolean;
  };
  omittedMeasurements: string[];
  astronomicalSummary: string;
}

export interface SymbolicCelestialInterpretation {
  rulingPlanet?: string | null;
  archetypalHouse?: string | null;
  dominantElement?: 'Fire' | 'Earth' | 'Air' | 'Water' | null;
  dominantModality?: 'Cardinal' | 'Fixed' | 'Mutable' | null;
  temperamentSummary?: string;
  canonicalSymbolism?: string;
  scryThemeCrossover?: string;
  materialAffinity: string[];
  chromaticCalibration: ChromaticSwatch[];
  symbolicBasis: string[];
  symbolicDisclaimer: string;
}

export type CelestialInputMode =
  | 'birth_chart'
  | 'manual_big_three'
  | 'issue_creation_chart';

export interface CelestialElementalEntry {
  element: 'Fire' | 'Earth' | 'Air' | 'Water';
  count: number;
  placements: string[];
  note: string;
}

export interface CelestialWhyThisReadingEntry {
  placementId: string;
  pointId: string;
  pointLabel: string;
  signId: string;
  signName: string;
  label: string;
  roleQuestion: string;
  promptText: string;
  signTheme: string;
  element: 'fire' | 'earth' | 'air' | 'water';
  modality: 'cardinal' | 'fixed' | 'mutable';
  traditionalRuler: string;
  source: 'user_entry' | 'chart_import' | 'calculation';
}

export interface CelestialWhyThisReading {
  referenceId: string;
  referenceUrl: string;
  referenceVersion: string;
  entries: CelestialWhyThisReadingEntry[];
  sharedSignNotes: string[];
  appliedRules: string[];
  epistemicNote: string;
}

export interface CelestialSolarSeasonNote {
  transitInstantUtc: string;
  transitingSunSign: string;
  transitingSunLongitude?: number;
  zodiac: 'tropical';
  ephemerisSource: string;
  seasonalNote: string;
}

export interface CelestialPersonalSolarTransit {
  transitInstantUtc: string;
  transitingSunLongitude?: number;
  natalTarget: 'asc' | 'sun' | 'moon';
  natalTargetId: string;
  natalTargetLabel: string;
  natalTargetLongitude?: number;
  aspect: string;
  aspectId: string;
  aspectAngleDegrees: number;
  separationDegrees: number;
  orbDegrees: number;
  orbLimitDegrees: number;
  zodiac: 'tropical';
  referenceFrame: 'geocentric';
  ephemerisSource: string;
  summary: string;
  reflectionPrompt: string;
}

export interface CelestialBigThreeSynthesis {
  headline: string;
  sunVoice: string;
  moonVoice: string;
  risingVoice: string;
  interplay: string;
  creativeDirective: string;
  lunarPhaseNote?: string;
  shadowTension: string;
  elementalSummary: string;
  planetaryRulershipNote?: string;
  aspectualTension?: string;
  modalityDynamics?: string;
  elementalBreakdown?: CelestialElementalEntry[];
  missingElementInvitation?: string;
  editorialResonance?: string;
  ritualPrompt?: string;
  situationalReading?: string;
  reflectionQuestion?: string;
  whyThisReading?: CelestialWhyThisReading;
  solarSeason?: CelestialSolarSeasonNote;
  personalSolarTransit?: CelestialPersonalSolarTransit | null;
  referenceVersion?: string;
}

export interface CelestialInputSnapshot {
  birthDate?: string;
  birthTime?: string | null;
  utcOffsetMinutes?: number | null;
  timezone?: string | null;
  birthLocation?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  inputMode?: CelestialInputMode;
}

export interface CelestialCalibrationPlate {
  id?: string;
  title?: string;
  status?: 'unauthorized' | 'authorized';
  sourceKind?: 'personal_natal' | 'personal_manual' | 'issue_creation_chart';
  sourceLabel?: string;
  createdAtIso?: string;
  sunSign: string;
  moonSign?: string | null;
  risingSign?: string | null;
  astrologicalInsight?: string;
  symbolicAlignments?: string[];
  enabled?: boolean;
  isUserAuthorized?: boolean;
  includedInPublication?: boolean;
  dominantElement?: string;
  elementalPaletteBias: string[];
  materialAffinity: string[];
  temperamentSummary?: string;
  narrativeMotif?: string;
  calculatedDataSummary?: string;
  canonicalSymbolism?: string;
  scryThemeCrossover?: string;
  activeScryTags?: string[];
  chromaticCalibration?: ChromaticSwatch[];
  astronomical?: AstronomicalEphemerisData | null;
  symbolic?: SymbolicCelestialInterpretation | null;
  bigThreeSynthesis?: CelestialBigThreeSynthesis | null;
  inputSnapshot?: CelestialInputSnapshot | null;
  userExplicitOverride?: boolean;
}

export type ArtifactSourceCategory =
  | 'source_specimen'
  | 'uploaded_material'
  | 'mimi_interpretation'
  | 'community_contribution';

export interface ZineArtifactBoxItem {
  id: string;
  title: string;
  type: string;
  url?: string;
  imageUrl?: string;
  description?: string;
  metaLabel?: string;
  savedAt?: number;
  isDepositedToPocket?: boolean;
  sourceUri?: string;
  sourceCategory?: ArtifactSourceCategory;
  authorHandle?: string;
  specimenHandle?: string;
}

export interface ScreenwriteDialogueLine {
  character: string;
  parenthetical?: string;
  line: string;
}

export interface ScreenwritePlate {
  id: string;
  sceneHeading: string;
  setting: string;
  action: string;
  sensoryAtmosphere: string;
  dialogue: ScreenwriteDialogueLine[];
  visualPrompt?: string;
  imageUrl?: string;
  references?: PlateReference[];
  translationMode?: TranslationMode;
  promptHistory?: PlatePromptVersion[];
}

export interface ConclusionPlate {
  id: string;
  title: string;
  centralQuestionRevisited: string;
  keyDiscoveries: string[];
  unresolvedTensions: string[];
  finalEditorialObservation: string;
  imagePrompt?: string;
  imageUrl?: string;
}

export interface PlateVoiceComment {
  id: string;
  plateId: string;
  authorId: string;
  authorHandle: string;
  audioUrl: string;
  durationSeconds: number;
  transcript: string;
  promotedToNarrative?: boolean;
  createdAt: string;
}

export interface GenerationProvenance {
  id: string;
  zineId: string;
  plateId?: string;
  modelId: string;
  timestamp: string;
  resolvedReferences: ResolvedReference[];
  activeScryTags: string[];
  groundingSources: { title: string; uri: string }[];
  noveltyScore?: string;
  summaryNote: string;
}

export interface BiosemioticsPlate {
  id?: string;
  mode: 'morphological' | 'systems-analogy' | 'scientific-inquiry';
  title?: string;
  concept: string;
  biologicalDefinition: string;
  creativeApplication: string;
  relationshipType: string;
  morphologicalPrinciple?: string;
  signClassification?: string;
  guardrailsNotice?: string;
  svgDiagramDataUri?: string;
  numberCode?: string;
  imageUrl?: string;
  organismAnalogy?: string;
  editorialTranslation?: string;
  ethicalGuardrailNote?: string;
}

export interface MarketResearchSource {
  id: string;
  title: string;
  url: string;
  publisher?: string;
  publishedDate?: string;
}

export interface MarketResearchFact {
  claim: string;
  category: 'market_size' | 'financials' | 'product' | 'strategy' | 'risk' | 'trend';
  metric?: string;
  sourceIndices: number[];
}

export interface MarketResearchNewsItem {
  headline: string;
  date?: string;
  publisher?: string;
  summary: string;
  impact: string;
  url?: string;
  sourceIndex?: number;
}

export interface MarketResearchCompetitorRow {
  name: string;
  positioning: string;
  pricingOrModel: string;
  keyStrength: string;
  keyVulnerability: string;
  recentMove: string;
  isPrimarySubject?: boolean;
}

export interface MarketResearchBriefPlate {
  id?: string;
  subject: string;
  title: string;
  executiveSummary: string;
  asOfDate: string;
  sector?: string;
  citedFacts: MarketResearchFact[];
  recentNews: MarketResearchNewsItem[];
  comparisonTable: {
    columns: string[];
    rows: MarketResearchCompetitorRow[];
  };
  strategicTakeaways: string[];
  sources: MarketResearchSource[];
  searchQueries?: string[];
  modelUsed?: string;
  includedInPublication?: boolean;
  generatedAtMs?: number;
}

export interface PalimpsestDirectiveProvenance {
  directiveVersionId: string;
  directiveVersion: string;
  editionRoman: string;
  revisionNumber: number;
  directive: string;
  decree: string;
  revisionStatus: 'Original' | 'Revised';
  originalDirectiveVersionId?: string;
  originalDirective?: string;
  originalDecree?: string;
  boundAt: number;
  constitutionalRef: '§2.1';
}

export interface GenerationMetrics {
  textRouting?: { provider: 'groq' | 'vercel-ai-gateway'; model: string; fallback: boolean; reason: 'baseline' | 'paid_gateway_primary' | 'gemini_unavailable'; edition?: 'compact' };
  modelUsed?: string;
  mode: 'lite' | 'standard' | 'deep';
  latencyMs: number;
  timeoutMs?: number;
  attemptedModels?: string[];
  searchGroundingUsed?: boolean;
  searchGroundingCount?: number;
  groundingQueries?: string[];
}

export interface StudioCulturalContextSource {
  title: string;
  uri: string;
  domain?: string;
}

export interface StudioCulturalContextBrief {
  query: string;
  summary: string;
  highlights: string[];
  sources: StudioCulturalContextSource[];
  searchQueries?: string[];
  retrievedAt: string;
  provider: 'google-search' | 'wikipedia-free';
}

export interface GenerationFailureState {
  message: string;
  code: 'AUTH_REQUIRED' | 'TIMEOUT' | 'NOT_CONFIGURED' | 'AI_FAILED' | 'INCOMPLETE_RESPONSE' | 'NETWORK_ERROR';
  mode: 'lite' | 'standard' | 'deep';
  timeoutMs?: number;
  elapsedMs?: number;
  retryable: boolean;
  attemptedModels?: string[];
  source: 'studio' | 'regenerate';
  timestamp: number;
}

export type EditorialTitleStyle = 'masthead' | 'broadsheet' | 'avant-garde' | 'poster';

export interface ZineLinkedEditCard {
  id: string;
  sourceEditId?: string;
  sourceEditTitle?: string;
  cardKind: 'commerce' | 'touchpoint';
  title: string;
  brandOrMaker: string;
  category: string;
  summary?: string;
  materials?: string;
  imageUrl?: string;
  starTag?: string;
  merchantName?: string;
  merchantUrl?: string;
  price?: number;
  currency?: string;
  affiliateDisclosure?: string;
  wearCount?: number;
  costPerWear?: number;
  slipColor?: 'yellow' | 'pink' | 'white';
  verificationStatus?: 'unverified' | 'partially_verified' | 'verified';
  linkedAt: string;
}

export interface ZineReadAloudRecording {
  id: string;
  audioUrl: string;
  voiceName: string;
  voiceLabel: string;
  languageCode: string;
  sectionLabel?: string;
  excerpt?: string;
  fileName?: string;
  mimeType?: string;
  savedAt: number;
  pocketItemId?: string;
}

export interface ZineContent {
  editorialBaton?: import('./utils/editorialBaton').EditorialBatonPacket;
  usedContextReceipt?: import('./utils/editorialBaton').UsedContextReceipt;
  referenceLedger?: {
    id?: string;
    title: string;
    uri: string;
    url?: string;
    domain?: string;
    attribution?: string;
    snippet?: string;
    approvedForPublic?: boolean;
    visibility?: 'public' | 'private';
    isPrivate?: boolean;
  }[];
  generationMode?: 'ai' | 'local-template';
  generationMetrics?: GenerationMetrics;
  fallbackReason?: string;
  title: string;
  editorialTitleStyle?: EditorialTitleStyle;
  tombstone: ZineTombstone;
  oracular_mirror: string;
  expanded_reflection: string;
  archetype_identity?: string;
  culturalContext?: string;
  analysis?: ZineAnalysis;
  pages: ZinePage[];
  voiceoverScript: string;
  ambientDirection: string;
  soundtrackUrl?: string;
  soundtrackLyrics?: string;
  readAloudAudio?: ZineReadAloudRecording[];
  sourceArtifacts?: {
    url: string;
    type: 'image' | 'video' | 'audio';
    name?: string;
    mimeType?: string;
    role?: string;
    targetSection?: string;
    targetPlateNumber?: number;
    analysis?: string;
    style?: Partial<EditorElementStyle>;
    isPrivate?: boolean;
  }[];
  coverMediaUrl?: string;
  coverImagePrompt?: string;
  semioticTouchpoints?: SemioticTouchpointsPlate;
  biosemioticsPlate?: BiosemioticsPlate;
  mirrorSpecimenPlate?: MirrorSpecimenPlate;
  seedPrompt?: string;
  /** Whether the full Source Notes (source prompt + uploaded source media) are visible on share/public links */
  shareSourceNotes?: boolean;
  artifactBox?: ZineArtifactBoxItem[];
  provocation?: string;
  creativeDirectionMode?: CreativeDirectionMode;
  compositionalIntent?: CompositionalIntentInput;
  gatewayPacket?: CompositionalGatewayPacket;
  celestialCalibration?: CelestialCalibrationPlate;
  editorialCalibration?: import('./utils/aestheticCorrespondenceEngine').EditorialCalibrationRecord;
  /** Optional creator Taste Reading added plate (opt-in; prompt block stripped unless includePromptBlock === true). */
  tasteReadingPlate?: TasteReadingProfile | null;
  /** Opt-in branding put forward first when sharing or generating OpenGraph cards */
  shareBrandingMode?: 'cover' | 'calibration';
  /** Optional curated palette identifier selected for share/OpenGraph branding (e.g. 'house_swatches', 'issue_calibration', or custom theme ID). */
  shareBrandingPaletteId?: string | null;
  shareBrandingPaletteLabel?: string | null;
  marketResearchPlate?: MarketResearchBriefPlate;
  structuralConclusion?: string;
  screenwritePlate?: ScreenwritePlate;
  conclusionPlate?: ConclusionPlate;
  voiceComments?: PlateVoiceComment[];
  colophonProvenance?: GenerationProvenance;
  editorialDocument?: EditorialDocument;
  accessionUsage?: AccessionUsage[];
  accessionUsageLedger?: Array<{ accessionId: string; usedIn: string[]; notes?: string }>;
  coverCovenantReceipt?: CoverCovenantReceipt;
  directiveProvenance?: PalimpsestDirectiveProvenance;
  coverComposite?: CoverCompositeMonograph;
  culturalAtlas?: CulturalAtlasData;
  researchIntelligence?: ZineResearchIntelligence;
  editorialBlueprint?: EditorialBlueprint;
  studioConfig?: StudioSessionConfig;
  referenceManifest?: ZineReferenceSnapshot[];
  sessionProvenance?: StudioSessionProvenance;
  activeTreatment?: TreatmentRecipe | null;
  treatmentNegative?: TreatmentNegativeStamp | null;
  treatmentIntensity?: number;
  treatmentExecutionMode?: TreatmentExecutionMode;
  treatmentScope?: TreatmentStudioScope;
  treatmentSelectedPlates?: number[];
  assetProvenance?: ProcessedAssetProvenance[];
  sonicSignature?: SonicColophonSpec | null;
  editorialPresentation?: EditorialPresentation;
  /** Creator-dropped external links (e.g. from Studio Link desk or prompt URLs) featured in the zine */
  externalLinks?: Array<{
    label: string;
    url: string;
    kind?: 'website' | 'video' | 'audio' | 'archive';
    domain?: string;
    description?: string;
    thumbnailUrl?: string;
    source?: 'studio_link' | 'prompt' | 'curated';
    approvedForPublic?: boolean;
    visibility?: 'public' | 'private';
    isPrivate?: boolean;
  }>;
  /** Frozen Wardrobe & Edit material references authorized for this edition */
  materialReferences?: MaterialReference[];
  /** Immutable Material Index attribution ledger ("Objects in this edition") */
  materialIndex?: MaterialIndexEntry[];
  /** Universal Reference Compiler manifest spanning all 9+ Mimi chambers */
  concordanceReferences?: UniversalReference[];
  concordanceManifest?: ConcordanceManifestEntry[];
  /** Structured Editorial Thesis & 7-criterion Relevance Validation Pass */
  editorialThesis?: EditorialThesis;
  editorialValidation?: EditorialValidationReport;
  /** Optional embedded collectible objects (e.g. Darkroom recipes, packs, Edit items) */
  embeddedCollectibleObjects?: EmbeddedCollectibleObject[];
  /** Touchpoint & commerce cards compiled in The Edit and linked directly into this edition */
  linkedEditCards?: ZineLinkedEditCard[];
  /** Optional contextual craft or conceptual lexicon accompanying the edition */
  craftVocabulary?: CraftVocabularyEntry[];
  /** Optional serialized episode or folio code (e.g. "EPISODE 001 · MIMI-IGIN") */
  episodeCode?: string;
  /** Optional editorial register label (e.g. "Intimate · Mythopoetic · Clinical glamour") */
  editorialRegister?: string;
  /** Optional heading for the narrative essay section */
  narrativeHeading?: string;
  /** Optional practical Studio Field Guide bridging editorial fiction to grounded Mimi instruments */
  studioFieldGuide?: StudioFieldGuideBlock;
  /** Optional structured side-by-side comparison table (e.g. Bifocal Exterior vs. Interior plate grammar) */
  bifocalComparisonTable?: EditorialComparisonTable;
  /** Optional broadsheet salon/gossip dispatch ticker ribbon scoped to the edition */
  dispatchRibbon?: EditorialDispatchRibbon;
  /** Optional classic museum accession frontispiece metadata (Vibe Index, Palette Calibration, Logic Trace) */
  archiveFrontispiece?: EditorialArchiveFrontispiece;
  /** Optional speculative fictional gossip / continuum dispatches linking connected zines */
  continuumDispatches?: ContinuumGossipDispatch[];
  /** Optional interactive image plate template pre-referencing a user's Doll Passport entry for Studio casting */
  dollCastingPlate?: DollPassportCastingPlate;
  /** Optional publisher or house imprint header shown at the Monograph Threshold */
  publisherHeader?: string;
  /** Optional serialized issue fraction (e.g. "001 / 003") */
  issueFraction?: string;
  /** Explicit reader staging classification to keep header and threshold badges consistent */
  previewClassification?: 'preview_edition' | 'private_draft' | 'published_edition';
  /** Optional functional Darkroom treatment or publishing imprint emblem displayed at the threshold */
  editorialEmblem?: EditorialEmblemSpec;
  /** Optional House Press / Brand Space colophon configuration */
  brandSpaceColophon?: BrandSpaceColophonSpec;
  /** Optional versioned Monograph Enclosure manifest bundling collectible treatments, casting scenes, wardrobe cues, and permissions */
  enclosure?: MonographEnclosureManifest;
  /** Phase 3: Commercial Brand House / Artist Press governance & sponsorship disclosure manifest */
  brandGovernance?: BrandHouseGovernanceManifest;
  /** Immutable source attribution when composed via Reinterpret or Fork Edition */
  inheritedEnclosureAttribution?: InheritedEnclosureAttribution;
  /** Pre-generation per-plate Studio bindings (Cover + optional named scenes) — private conditioning metadata */
  studioPlateBindings?: StudioPlateBinding[];
  /** Named pre-compose scene directions that did not clearly match a generated passage, preserved for proofing assignment */
  unmatchedPlateDirections?: StudioPlateBinding[];
  /** Verified visual conditioning references bound specifically to the cover plate (private by default) */
  coverConditioningReferences?: PlateReference[];
  coverPromptHistory?: PlatePromptVersion[];
  /** When true, opening a zine with undeveloped plates triggers automatic image rendering. Defaults to false (review prompts first). */
  autoRevealImagesOnOpen?: boolean;
  /** Saved Archivist & Oracle attraction/curiosity synthesis packets feeding The Continuum */
  archivistOracleSyntheses?: AttractionCuriositySynthesis[];
  /** Explicit Bridged Version / Forked Continuum lineage when continued or forked from prior zine(s) */
  continuumBridge?: ContinuumBridgeLineage;
}

export interface ContinuumBridgeParentRef {
  zineId: string;
  title: string;
  userHandle?: string;
  slug?: string;
  issueNumeral?: string;
  tone?: ToneTag;
  coverImageUrl?: string | null;
  excerpt?: string;
}

export interface ContinuumBridgeLineage {
  kind: 'bridged_fork' | 'continuum_bridge';
  parentZineId: string;
  parentTitle: string;
  parentHandle?: string;
  parentSlug?: string;
  parentIssueNumeral?: string;
  bridgedZines: ContinuumBridgeParentRef[];
  bridgeNote?: string;
  generation: number;
  bridgedAtIso: string;
}

export type ArchivistOracleSpeaker = 'archivist' | 'oracle' | 'user';

export interface ArchivistOracleTurn {
  id: string;
  speaker: ArchivistOracleSpeaker;
  text: string;
  referencedMaterials?: string[];
  createdAt: number;
}

export interface AttractionVector {
  label: string;
  dimension: string;
  intensity: number;
  evidence: string;
  trajectory: string;
}

export interface CuriosityPoint {
  question: string;
  referencedMaterial: string;
  continuumSeed: string;
}

export interface AttractionCuriositySynthesis {
  id: string;
  zineId: string;
  zineTitle: string;
  generatedAt: number;
  summary: string;
  aestheticTension: string;
  uniqueContrast: string;
  archivistAnchor: string;
  oracleTrajectory: string;
  attractionVectors: AttractionVector[];
  curiosityPoints: CuriosityPoint[];
  audienceSignal?: {
    culturalArchetype: string;
    consumerResonance: string;
    microtrendAnchor: string;
  };
  suggestedContinuumPrompt: string;
  tags: string[];
}

export interface ArchivistOracleContextSnapshot {
  zineId: string;
  title: string;
  tone: string;
  activeSectionLabel: string;
  seedPrompt?: string;
  oracularMirror?: string;
  structuralConclusion?: string;
  activePlate?: {
    label: string;
    headline: string;
    subhead?: string;
    bodyExcerpt: string;
    imagePrompt?: string;
  };
  plateInventory: Array<{
    label: string;
    headline: string;
    summary: string;
  }>;
  semioticTouchpoints: Array<{
    category: string;
    title: string;
    note: string;
  }>;
  materialCues: string[];
  referenceLinks: string[];
  loadedSummaryChips: string[];
}

export interface PlatePromptVersion {
  id: string;
  prompt: string;
  headline?: string;
  subhead?: string;
  bodyCopy?: string;
  label?: string;
  source: 'initial' | 'tailor_popover' | 'plate_studio' | 'render' | 'rollback';
  createdAt: number;
}

export interface ZinePage {
  id?: string;
  pageNumber: number;
  layoutType:
    | 'cover'
    | 'full-bleed-image'
    | 'editorial-spread'
    | 'minimal-script'
    | 'museum-label'
    | 'brutalist-fragment'
    | 'source-artifact'
    | 'collage'
    | 'two-column-text'
    | 'split-image-text'
    | 'sponsored-spread';
  headline?: string;
  subhead?: string;
  bodyCopy?: string;
  imagePrompt: string;
  audioNotes?: string;
  voiceNoteUrl?: string;
  originalMediaUrl?: string;
  generatedVideoUrl?: string;
  mediaType?: 'audio' | 'video' | 'image';
  groundingSources?: { title: string; uri: string }[];
  references?: PlateReference[];
  textRevisions?: PlateTextRevision[];
  imageCandidates?: PlateImageCandidate[];
  voiceComments?: PlateVoiceComment[];
  carouselRole?: CarouselPlateRole;
  authorshipOrigin?: 'user' | 'ai_assisted' | 'ai_proposed';
  sourceAccessionId?: string;
  touchpointIds?: string[];
  directiveVersionId?: string;
  directiveProvenance?: PalimpsestDirectiveProvenance;
  tactileLedger?: PlateTactileLedger;
  groundingCitations?: PlateGroundingCitation[];
  visualDirection?: PlateVisualDirection;
  informationStackIds?: string[];
  epistemicSummary?: string;
  treatmentOverride?: TreatmentRecipe | null;
  imageTreatmentOverride?: TreatmentRecipe | null;
  treatmentNegative?: TreatmentNegativeStamp | null;
  lastProvenanceId?: string;
  translationMode?: TranslationMode;
  sourceAssetRef?: {
    objectId: string;
    assetId?: string;
    sourceCollection: string;
    sourceRevision?: string | number;
    handle?: string;
    title?: string;
    mediaUrl?: string;
    role?: VisualReferenceRole;
  } | null;
  derivativeLineage?: Record<string, any> | null;
  tailorConditioningEnabled?: boolean;
  brandLikenessConditioningEnabled?: boolean;
  /** Optional pre-generation Studio plate binding carried into generated spreads and Edit Plate */
  studioPlateBinding?: StudioPlateBinding;
  /** Localized prompt & write-up iteration history for quick rollback or comparison */
  promptHistory?: PlatePromptVersion[];
  customLayout?: {
    elements: EditorElement[];
    backgroundColor?: string;
    editTrace?: { timestamp: number; note: string }[];
  };
}

export interface EditorElementStyle {
  top: number;
  left: number;
  width: number;
  height?: number;
  fontSize?: number;
  fontFamily?: 'serif' | 'sans' | 'mono';
  fontWeight?: '400' | '900';
  color?: string;
  backgroundColor?: string;
  zIndex: number;
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  opacity?: number;
  letterSpacing?: string;
  lineHeight?: number;
  fontStyle?: 'normal' | 'italic';
  rotation?: number;
  objectFit?: 'cover' | 'contain' | 'fill';
  aspectRatio?: string;
}

export interface EditorElement {
  id: string;
  type: 'text' | 'image' | 'box';
  content: string;
  style: EditorElementStyle;
  voiceNoteUrl?: string;
}

export enum AppState {
  IDLE = 'IDLE',
  THINKING = 'THINKING',
  REVEALED = 'REVEALED',
  ERROR = 'ERROR',
}

export type CliqueRole = 'Editor' | 'Witness' | 'Ghost';

export interface CelestialProfile {
  enabled: boolean;
  isUserAuthorized?: boolean;
  inputMode?: CelestialInputMode;
  birthDate: string;
  birthTime?: string | null;
  utcOffsetMinutes?: number | null;
  timezone?: string | null;
  birthLocation?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  hideOnShareByDefault?: boolean;
  influenceStrength?: 'Off' | 'Subtle' | 'Expressive';
  sunSign: string;
  moonSign: string | null;
  risingSign: string | null;
  mercurySign?: string;
  venusSign?: string;
  marsSign?: string;
  astronomical?: AstronomicalEphemerisData;
  elementalBalance: {
    dominantElement: string;
    dominantModality: string;
    temperamentSummary: string;
  };
  symbolicTranslation: {
    paletteBias: string[];
    materialityAndTexture: string[];
    recurringMotifs: string[];
  };
  computedAt: number;
}

export interface EditorialFrequencyProfile {
  version: number;
  melancholy: number; // 0-100
  irony: number; // 0-100
  glamour: number; // 0-100
  grit: number; // 0-100
  esotericism: number; // 0-100
  updatedAt: number;
  presetName?: string;
  // Legacy 4-property backward compatibility fields
  restraint?: number;
  granularity?: number;
  chiaroscuro?: number;
  temporalDrift?: number;
}

export interface PublicIdentityManifest {
  schemaVersion: number;
  kind: 'mimi.public_identity';
  handle: string;
  displayName: string;
  avatarUrl?: string;
  isSwan: boolean;
  cliqueRole: CliqueRole;
  joinedDate: string;
  publicInterests: string[];
  sunSign?: string;
  verifiedAt: number;
}

export interface PersonalizationManifest {
  schemaVersion: number;
  kind: 'mimi.personalization';
  frequency: {
    melancholy: number;
    irony: number;
    glamour: number;
    grit: number;
    esotericism: number;
  };
  generation: {
    defaultTreatmentId?: string | null;
    applyFrequencyToText: boolean;
    applyFrequencyToImages: boolean;
    preserveExplicitInstructions: boolean;
  };
  sharing: {
    shareTasteWithFriends: boolean;
    discoverableByHandle: boolean;
  };
  tailorPreferences?: {
    dominantArchetype?: string;
    inspirations?: string;
    keywords?: string;
    palette?: string;
  };
  updatedAt: number;
}

export interface AccountDataExport {
  schemaVersion: number;
  kind: 'mimi.account_archive';
  uid: string;
  handle: string;
  exportedAt: number;
  publicIdentity: PublicIdentityManifest;
  personalization: PersonalizationManifest;
  summary: {
    totalZinesCount: number;
    totalPocketItemsCount: number;
    friendsCount: number;
  };
}

export interface TasteReadingFoundryPreview {
  presetId: string;
  name: string;
  archetype: string;
  typographyStyle: string;
  backgroundHex: string;
  inkHex: string;
  accentHex: string;
  previewSvgDataUri?: string;
}

export interface TasteReadingProfile {
  /** Profile-level opt-in master switch (mirrors Celestial opt-in behavior). */
  enabled: boolean;
  /** Prompt blocks are private by default unless the creator explicitly opts in. */
  includePromptBlock: boolean;
  /** Whether to attach the Taste Reading as an added plate on new/published zines by default. */
  includeAsZinePlateByDefault: boolean;
  /** Whether to include the Taste Reading vertical card on the Profile Handshake share card. */
  showOnHandshakeCard: boolean;
  /** Whether to display the Taste Reading & Handshake profile card on the creator's public Stand (/@handle). Defaults to true when enabled. */
  showOnStand?: boolean;
  /** Issue-level visibility override when attached to a zine. */
  includedInPublication?: boolean;
  /** Concise editorial profile on the creator's taste. */
  tasteSummary?: string;
  /** Optional curated register label (e.g. "Archival · Editorial"). */
  registerLabel?: string;
  /** Public-safe handle / display attribution. */
  curatorHandle?: string;
  displayName?: string;
  /** Curated House Swatches snapshot (row of swatches). */
  houseSwatches: Array<{ hex: string; label?: string }>;
  /** Compiled Tailor prompt block — omitted/stripped unless includePromptBlock === true. */
  tailorPromptBlock?: string;
  /** Snapshot of the creator's active Foundry plate specimen. */
  foundryPlate?: TasteReadingFoundryPreview | null;
  updatedAt?: number;
}

export interface UserProfile {
  cloudRevision?: number;
  activeStyleDna?: StyleDNA;
  aestheticFrequency?: EditorialFrequencyProfile | { restraint: number; granularity: number; chiaroscuro: number; temporalDrift: number };
  frequencyProfile?: EditorialFrequencyProfile;
  uid: string;
  handle: string;
  displayName?: string;
  photoURL?: string;
  avatarUrl?: string;
  avatar?: string;
  processingMode: 'movie' | 'list' | 'fever-dream';
  currentSeason: 'rotting' | 'blooming' | 'frozen' | 'burning';
  coreNeed: 'truth' | 'comfort' | 'chaos' | 'silence';
  createdAt: number;
  syncedUsers?: string[];
  lastActive?: number;
  cliqueRole?: CliqueRole;
  isSwan?: boolean;
  tier?: CharacterTier;
  mimiCharacter?: MimiCharacter;
  discoverableByHandle?: boolean;
  preferredLanguage?: string;
  syncStatus?: 'local' | 'synced' | 'failed';
  lastSyncedAt?: number;
  tasteProfile?: {
    inspirations?: string;
    favoriteMedia?: string;
    keywords?: string;
    primary_palette?: string[];
    dominant_archetypes?: string[];
  };
  celestialProfile?: CelestialProfile | null;
  /** Profile-level opt-in Taste Reading & Handshake share card preferences. */
  tasteReadingProfile?: TasteReadingProfile | null;
  transmissions?: {
    dailyTransmission: boolean;
    marginalia: boolean;
    memos: boolean;
    missives: boolean;
    meows: boolean;
    purrs: boolean;
    doNotDisturb: boolean;
    updatedAt?: number;
  };
}

export type ZineLifecycleState =
  | 'draft'
  | 'composing'
  | 'reviewing'
  | 'review'
  | 'finalized'
  | 'archived'
  | 'published';

export enum PublicationStatus {
  PRIVATE = 'private',
  CLIQUE = 'clique',
  MAISON = 'maison',
  PROSCENIUM = 'proscenium',
  DRAFT = 'draft',
}

export type AudiencePermission = 'private' | 'clique' | 'maison' | 'proscenium';

export type AnnotationType = 'annotation' | 'counterpoint' | 'reference' | 'question' | 'appreciation';

export type StickyNoteColor = 'amber' | 'bone' | 'rose' | 'sage' | 'slate';

export interface ZineAnnotation {
  id: string;
  zineId: string;
  pageIndex?: number;
  targetQuote?: string;
  authorHandle: string;
  authorAvatar?: string;
  type: AnnotationType;
  content: string;
  timestamp: number;
  visibility: 'private' | 'clique' | 'public';
  // Inline & Multimodal extensions:
  targetType?: 'text' | 'media' | 'general';
  mediaAnchorId?: string;
  mediaLabel?: string;
  voiceMemoUrl?: string;
  voiceMemoDuration?: number;
  audioUrl?: string;
  audioTitle?: string;
  audioSourceType?: 'mic' | 'suno' | 'archive';
  attachedImageUrl?: string;
  attachedImageName?: string;
  mediaSourceType?: 'upload' | 'archive';
  mediaOriginTitle?: string;
  stickyColor?: StickyNoteColor;
  positionX?: number;
  positionY?: number;
  // Durable zine metadata & Pocket linkage:
  zineTitle?: string;
  zineCoverImageUrl?: string;
  zineSlug?: string;
  authorUid?: string;
  updatedAt?: number;
  pocketItemId?: string;
}

export type BiosemioticMode = 'morphological' | 'systems-analogy' | 'scientific-inquiry';

export interface BiosemioticAnalysis {
  id: string;
  mode: BiosemioticMode;
  concept: string;
  biologicalDefinition: string;
  creativeApplication: string;
  relationshipType: 'analogy' | 'hypothesis' | 'evidence';
  limitations: string;
  sources: Array<{ title: string; uri?: string; citation?: string }>;
  guardrailsNotice: string;
  createdAt: number;
}

export interface ZineMetadata {
  isPublic?: boolean;
  publicationStatus?: PublicationStatus;
  audiencePermission?: AudiencePermission;
  id: string;
  userId: string;
  userHandle: string;
  userAvatar?: string;
  title: string;
  tone: ToneTag;
  coverImagePrompt?: string;
  coverImageUrl?: string | null;
  timestamp: number;
  likes: number;
  content: ZineContent;
  isDeepThinking?: boolean;
  engagementSlots?: number;
  lifecycleState?: ZineLifecycleState;
  revisionId?: string;
  revisionNumber?: number;
  parentZineId?: string | null;
  branchLabel?: string;
  /** Explicit Bridged Version / Forked Continuum lineage */
  continuumBridge?: ContinuumBridgeLineage;
  tags?: string[];
  visualAnchor?: string;
  slug?: string;
  slugAliases?: string[];
  subtitle?: string;
  edition?: 'foundational' | 'standard' | 'continuum' | 'staple';
  collections?: string[];
  featured?: boolean;
  disciplines?: string[];
  abstract?: string;
  conceptualThesis?: string;
  authorCredit?: string;
  publicationDate?: string;
  visibility?: PublicationVisibility;
  /** Opt-in branding put forward first when sharing or generating OpenGraph cards */
  shareBrandingMode?: 'cover' | 'calibration';
  shareBrandingPaletteId?: string | null;
  shareBrandingPaletteLabel?: string | null;
  relatedPublicationIds?: string[];
  externalLinks?: Array<{
    label: string;
    url: string;
    kind?: 'website' | 'video' | 'audio' | 'archive';
    domain?: string;
    description?: string;
    thumbnailUrl?: string;
    source?: 'studio_link' | 'prompt' | 'curated';
    approvedForPublic?: boolean;
    visibility?: 'public' | 'private';
    isPrivate?: boolean;
  }>;
  mediaBindings?: {
    coverPlateUrl?: string;
    specimenStillUrl?: string;
    trailerOrAudioUrl?: string;
    audioEmbedUrl?: string;
    posterAspectRatio?: string;
    livingCoverEnabled?: boolean;
    cinematicBookmarks?: CinematicFrameSnapshot[];
  };
  editorialPresentation?: EditorialPresentation;
  allowComments?: boolean;
  /** Whether the full Source Notes (source prompt + uploaded source media) are visible on share/public links */
  shareSourceNotes?: boolean;
  /** Optional Phase P2 lineage binding back to the Validated Inquiry that seeded this edition */
  validatedInquiryId?: string;
  /** Optional canonical published URL once circulated */
  publishedUrl?: string;
  /** Snapshot manifest of attached Specimen Cabinet & Semantic Marker (*star-tag) references with visibility flags */
  referenceManifest?: ZineReferenceSnapshot[];
}

export interface CinematicFrameSnapshot {
  id: string;
  capturedAt: number;
  aspectRatio: '16:9' | '9:16' | '1:1';
  sourceMode: 'video' | 'storyboard';
  timecodeSec: number;
  timecodeLabel: string;
  cropToFill: boolean;
  cinemaMatte: boolean;
  showCaptions: boolean;
  showFramingGuides: boolean;
  shotIndex?: number;
  shotLabel?: string;
  sceneBeat?: string;
  cameraNote?: string;
  frameImageUrl?: string;
  storyboardId?: string;
}

export interface Echo {
  id: string;
  userId: string;
  userHandle: string;
  userAvatar?: string;
  type: 'audio' | 'text';
  audioUrl?: string;
  text?: string;
  timestamp: number;
  duration?: number;
}

export interface PocketFolder {
  id: string;
  name: string;
  description?: string;
  createdAt: number;
  ownerId?: string;
  updatedAt?: number;
  schemaVersion?: number;
  source?: string;
  approvalState?: ApprovalState;
  visibility?: PublicationVisibility;
  parentFolderId?: string | null;
  colorAccent?: string;
  coverImageUrl?: string;
}

export type RefractionAnalyticalLens =
  | 'comprehensive'
  | 'material_chromatic'
  | 'semiotic_tension'
  | 'drift_gap';

export interface PocketPlatePreview {
  pageNumber: number;
  headline?: string;
  subhead?: string;
  bodyCopy?: string;
  layoutType?: string;
  imageUrl?: string;
  imagePrompt?: string;
}

export interface PocketItem {
  id: string;
  userId: string;
  folderId?: string;
  anchorIds?: string[];
  source?: string;
  approvalState?: ApprovalState;
  archived?: boolean;
  pinned?: boolean;
  showcaseOrder?: number;
  type:
    | 'image'
    | 'video'
    | 'audio'
    | 'file'
    | 'saved_plate'
    | 'zine_card'
    | 'mirror_reading'
    | 'refraction_report'
    | 'echo'
    | 'palette'
    | 'omen'
    | 'script';
  savedAt: number;
  content: {
    imageUrl?: string;
    coverImageUrl?: string;
    videoUrl?: string;
    posterImageUrl?: string;
    fileUrl?: string;
    fileName?: string;
    mimeType?: string;
    fileSize?: number;
    textExcerpt?: string;
    prompt?: string;
    aspectRatio?: string;
    zineId?: string;
    zineTitle?: string;
    zineArchetype?: string;
    zineTone?: ToneTag;
    plateNumber?: number;
    plateHeadline?: string;
    plateLayout?: string;
    platePreviews?: PocketPlatePreview[];
    mirrorReading?: MirrorReading;
    savedReport?: ClinicalAuditReport;
    userHandle?: string;
    userAvatar?: string;
    audioUrl?: string;
    duration?: number;
    colors?: string[];
    colorTheory?: string;
    emotions?: string[];
    metaphor?: string;
    omenText?: string;
    scriptBody?: string;
    scriptHeadline?: string;
    anchorIds?: string[];
    canonicalObjectId?: string;
    canonicalSourceType?: ConcordanceSourceType;
    sourceChamber?: string;
    editionId?: string;
    editionTitle?: string;
    sourceVersion?: number;
    tags?: string[];
  };
}

export type ToneTag =
  | 'Corporate'
  | 'Chic'
  | 'Unhinged'
  | 'Romantic'
  | 'Cryptic'
  | '2014-Tumblr'
  | 'Academic'
  | 'Calculated'
  | 'Clinical'
  | 'Brutalist'
  | 'Obsessive'
  | 'Melancholic'
  | 'Playful'
  | 'Editorial'
  | 'Nihilist'
  | 'Sovereign'
  | 'Flâneur'
  | 'Acid House'
  | (string & {});

export type AspectRatio =
  | '1:1'
  | '2:3'
  | '3:2'
  | '3:4'
  | '4:3'
  | '9:16'
  | '16:9'
  | '21:9';

export type ImageSize = '1K' | '2K' | '4K';

export interface SeasonReport {
  currentVibe: string;
  topScandal: {
    headline: string;
    summary: string;
    structuralRisk: string;
  };
  cliqueLogic: string;
  timestamp: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: number;
  modelUsed?: string;
  groundingSources?: { title: string; uri: string }[];
}

export type AnchorType =
  | 'theme' | 'person' | 'cultural_reference' | 'place' | 'material' | 'mood' | 'visual_motif' | 'private_tag'
  | 'archetype'
  | 'aesthetic'
  | 'narrative'
  | 'historical'
  | 'specimen'
  | 'spatial'
  | 'textual'
  | 'tonal';

export type ApprovalState =
  | 'draft'
  | 'review'
  | 'approved'
  | 'archived'
  | 'rejected'
  | 'proposed'
  | 'applied';

export type PublicationVisibility = 'private' | 'shared' | 'public' | 'unlisted' | 'clique';

export interface CryptographicLedgerRecord {
  ledgerId: string;
  sha256: string;
  shortHash: string;
  assetHash: string;
  timestampIso: string;
  status: 'VERIFIED_LEDGER' | 'ASSET_BOUND' | 'PROPOSED_UNVERIFIED';
  algorithm: string;
}

export interface Anchor {
  id: string;
  ownerId?: string;
  title?: string;
  type?: AnchorType;
  anchorType: AnchorType;
  label: string;
  starTag?: string;
  description?: string;
  sourceUrl?: string;
  imageUrl?: string;
  assetDataUrl?: string;
  assetName?: string;
  assetMimeType?: string;
  ledger?: CryptographicLedgerRecord;
  approvalState?: ApprovalState;
  visibility?: PublicationVisibility;
  tags?: string[];
  createdAt?: number;
  updatedAt?: number;
  schemaVersion?: number;
  source?: string;
  linkedZineIds?: string[];
  linkedAssetIds?: string[];
  usageCount?: number;
  specimenId?: string;
  markerScope?: 'whole_item' | 'attribute';
  sourceType?: 'wardrobe' | 'edit' | 'cabinet';
  paletteHex?: string[];
  materialDefinition?: string;
  conceptualBrief?: string;
  productUrl?: string;
  affiliateMeta?: SpecimenAffiliateMeta;
  defaultVisibility?: InlineReferenceVisibility;
}

export type LikenessFriendAccessMode = 'private_only' | 'approved_friends';

export interface LikenessUsagePolicy {
  allowProfileAvatar: boolean;
  allowSelfGeneration: boolean;
  allowPublication: boolean;
  friendAccessMode: LikenessFriendAccessMode;
  authorizedFriendHandles?: string[];
}

export interface SpecimenPassport {
  specimenId?: string;
  canonicalTitle?: string;
  description?: string;
  assetType?: string;
  rightsStatus: string;
  creatorAttribution?: string;
  usagePermissions?: {
    allowAnalysis?: boolean;
    allowImageGeneration?: boolean;
    allowPublication?: boolean;
    allowLikenessUse?: boolean;
    allowProfileAvatar?: boolean;
    friendAccessMode?: LikenessFriendAccessMode;
    authorizedFriendHandles?: string[];
  };
  createdAt?: number;
  approvedAttributes?: string[];
}

export interface SpecimenRecord {
  id: string;
  ownerId?: string;
  title: string;
  starTag?: string;
  category: string;
  dataUrl?: string;
  imageUrl?: string;
  previewSvgUrl?: string;
  assetDataUrl?: string;
  assetName?: string;
  mimeType?: string;
  notes?: string;
  description?: string;
  passport?: SpecimenPassport;
  ledger?: CryptographicLedgerRecord;
  approvalState?: ApprovalState;
  visibility?: PublicationVisibility;
  tags?: string[];
  createdAt: number;
  updatedAt?: number;
  schemaVersion?: number;
  source?: string;
  code?: string;
  structuredSpec: Record<string, any>;
  sourceType?: 'wardrobe' | 'edit' | 'cabinet';
  sourceRecordId?: string;
  paletteHex?: string[];
  materialNotes?: string;
  conceptualBrief?: string;
  productUrl?: string;
  affiliateMeta?: SpecimenAffiliateMeta;
  defaultVisibility?: InlineReferenceVisibility;
}

export type DollFinish = 'porcelain' | 'opalescent' | 'resin';
export type DollClothingTone = 'ivory' | 'ballet_blush' | 'taupe';
export type SimulationIntensity = 'subtle' | 'balanced' | 'intense';
export type CharacterTier = 'ghost' | 'swan';

export interface MimiCharacter {
  id: string;
  userId: string;
  displayName: string;
  handle: string;
  baseImageUrl: string;
  codeImageUrl: string;
  profileImageUrl: string;
  userPhotoUrl?: string;
  style: {
    finish: DollFinish;
    clothingTone: DollClothingTone;
    simulationIntensity: SimulationIntensity;
  };
  /** Optional legacy field retained for backwards compatibility with earlier saved dolls. */
  bioFragment?: string;
  likenessUsage?: LikenessUsagePolicy;
  likenessDescription?: string;
  tier: CharacterTier;
  characterVersion: number;
  promptVersion: string;
  createdAt: string;
}

export interface GenerationPassReceipt {
  passId: string;
  mode: 'cloud_ai' | 'local_optical' | 'founder_preset';
  model: string;
  recipeUrn?: string;
  recipeName?: string;
  inputAssetRefs: string[];
  outputAssetRef: string;
  customArtDirection?: string;
  approvalState: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface PassportManifestation {
  id: string;
  label: string;
  role: 'origin_sculpt' | 'biofragment_code' | 'haute_editorial' | 'treated_derivative' | 'custom';
  derivativeAssetUrl: string;
  /** Private conditioning source reference; never exposed publicly by default. */
  sourceAssetRef: string;
  recipeUrn?: string;
  recipeName?: string;
  passReceipts: GenerationPassReceipt[];
  approvalState: 'approved' | 'removed';
  allowPublication?: boolean;
  createdAt: string;
}

export interface PassportStamp {
  /** Idempotent key (e.g., `${dollId}:${manifestationId}`) preventing duplicate stamps on retry. */
  id: string;
  manifestationId: string;
  label: string;
  recipeUrn: string;
  editionSlug?: string;
  collectionId?: string;
  /** Explicit factual framing (creative artifact provenance, never identity or rank certification). */
  provenanceNote: string;
  stampedAt: string;
  revokedAt?: string;
}

export interface DollRecord {
  id: string;
  ownerId?: string;
  createdAt: number;
  updatedAt?: number;
  schemaVersion?: number;
  version?: number;
  source?: string;
  approvalState?: ApprovalState;
  visibility?: PublicationVisibility;
  name: string;
  starTag?: string;
  aliases?: string[];
  canonicalPortraitUrl?: string;
  baseDollUrl?: string;
  characterMeta?: MimiCharacter;
  additionalReferences?: string[];
  appearanceTraits: string[];
  narrativeDossier?: string;
  personalityAndVoiceNotes?: string;
  passport: SpecimenPassport;
  ledger?: CryptographicLedgerRecord;
  identityConsistencyStrength?: number;
  negativeConstraints?: string[];
  /** Multiple approved visual manifestations registered on this subject's Passport. */
  manifestations?: PassportManifestation[];
  /** Factual creative provenance stamps linked to approved manifestations. */
  stamps?: PassportStamp[];
  /** Optional currently selected manifestation for Studio/Darkroom convenience (never alters account avatar). */
  activeManifestationId?: string;
}

export type TreatmentMode = 'photographic' | 'generative' | 'hybrid';

export type TreatmentApplicationScope = 'this_image' | 'this_zine' | 'visual_signature';

export type TreatmentExecutionMode = 'generate_then_treat' | 'art_direction';

export type TreatmentStudioScope = 'all_visuals' | 'new_generations_only' | 'selected_plates_only';

export interface TreatmentHslCalibration {
  hueShift: number; // -180 to 180 (calibrated target)
  saturationShift: number; // 0 to 100
  luminanceShift: number; // 0 to 100
  shadowDepth: number; // 0 to 100
  highlightRollOff: number; // 0 to 100
  shadowTint?: string;
  highlightTint?: string;
}

export interface TreatmentCalibrationParams {
  grain: number; // 0-100
  contrast: number; // 0-100
  brightness: number; // 0-100
  saturation: number; // 0-100
  temperature: number; // 0-100 (cool to warm)
  highlightSoftness: number; // 0-100
  glow?: number; // 0-100
  cyanToning?: number; // 0-100
  halftone?: number; // 0-100
  duotoneTint?: string;
  blendMode?: string;
  hsl?: TreatmentHslCalibration;
}

export type ChromaticSwatchRole =
  | 'shadow'
  | 'ground'
  | 'surface'
  | 'midtone'
  | 'accent'
  | 'highlight';

export interface EditableChromaticSwatch {
  id: string;
  hex: string;
  label: string;
  role: ChromaticSwatchRole;
  percentage: number; // 0-100 proportional weight
}

export interface ChromaticCalibrationProfile {
  swatches: EditableChromaticSwatch[];
  shadowCastHex: string;
  highlightCastHex: string;
  kelvinEstimate: number; // 2400..9500K
  harmonyLabel: string;
  saturationBias?: number; // 0-100 optional override synced with calibration
  isCustomEdited?: boolean;
}

export interface TreatmentArtDirectionSpec {
  artDirectionSummary: string;
  compositionDirection: string;
  materialsAndTexture: string;
  lightingDirection: string;
  cameraAndFraming?: string;
  moodAndAtmosphere?: string;
  analyzedSourceLabel?: string;
  analysisOrigin?: 'optical' | 'ai_vision' | 'manual' | 'brief';
  updatedAt?: number;
}

export interface TreatmentMachineSpec {
  positiveInstructions: string;
  preservationConstraints: string[];
  negativeConstraints: string[];
  compiledPrompt: string;
  targetModel?: 'gemini-nano-banana-2.1' | 'gemini-3.1-flash-lite-image';
  artDirectionSpec?: TreatmentArtDirectionSpec;
  chromaticCalibration?: ChromaticCalibrationProfile;
}

export interface TreatmentRevision {
  version: number;
  createdAt: number;
  note?: string;
  title: string;
  editorialCommentary: string;
  machineEditSpec: TreatmentMachineSpec;
  calibration: TreatmentCalibrationParams;
  artDirectionSpec?: TreatmentArtDirectionSpec;
  chromaticCalibration?: ChromaticCalibrationProfile;
}

export interface ProcessedAssetProvenance {
  id: string;
  originalAssetRef: string;
  outputAssetRef?: string;
  treatmentId: string;
  treatmentTitle: string;
  treatmentVersion: number;
  resolvedSpec: string;
  model: string;
  executionMode: TreatmentExecutionMode | 'batch_edit' | 'test_preview';
  latencyMs?: number;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  approvalState: 'pending' | 'approved' | 'rejected';
  error?: string;
  outlierFlagged?: boolean;
  outlierReason?: string;
  createdAt: number;
  updatedAt: number;
}

export interface TreatmentParameters {
  grain: number; // 0-100
  contrast: number; // 0-100
  glow: number; // 0-100
  cyanToning: number; // 0-100
  brightness?: number; // 0-100
  highlightSoftness?: number; // 0-100
  exposureBias?: number; // -100 to 100
  colorTemperature?: number; // cool to warm
  halftone?: number;
  saturation?: number;
  duotoneTint?: string;
  blendMode?: string;
  hsl?: TreatmentHslCalibration;
}

export interface ExtractedAesthetic {
  sourceAssetId?: string;
  sourceImageUrl?: string;
  editorialCommentary?: string;
  machineEditSpec?: TreatmentMachineSpec;
  calibration?: TreatmentCalibrationParams;
  contrastRatio?: number;
  exposureBias?: number;
  colorTemperature?: number;
  cyanToning?: number;
  atmosphericGlow?: number;
  surfaceTexture?: string;
  compositionalFraming?: string;
  recommendedGenerativeDirective?: string;
  palette?: string[];
  lightingStyle?: string;
  tonalCurve?: string;
  grainAmount?: number;
  preservationDirectives?: {
    protectSubject?: boolean;
    protectComposition?: boolean;
    protectFaceLikeness?: boolean;
  };
  observed?: {
    palette: string[];
    contrast: number;
    grain: number;
    exposureBias: number;
    colorTemperature: number;
    composition: string;
    lighting: string;
    texture: string[];
  };
  inferred?: {
    atmosphere: string[];
    aestheticLineage: string[];
    stylisticHypotheses: string[];
  };
  editableRecipe?: {
    photographicOperations: Array<{
      type: string;
      value: number | string;
      label: string;
    }>;
    editorialCommentary?: string;
    generativeDirective: string;
    negativeDirective: string;
    preservationRules: string[];
    suggestedName?: string;
    suggestedMode?: TreatmentMode;
  };
}

export interface PersonalTreatment {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  mode: TreatmentMode;
  sourceAssetIds: string[];
  previewAssetId?: string;
  previewUrl?: string;
  beforeImageUrl?: string;
  afterImageUrl?: string;
  parameters: TreatmentParameters;
  generativePrompt?: string;
  negativePrompt?: string;
  preserveSubject: boolean;
  preserveComposition: boolean;
  version: number;
  visibility: PublicationVisibility;
  status: 'draft' | 'approved' | 'archived';
  applicationScope?: TreatmentApplicationScope;
  createdAt: string;
  updatedAt: string;
  starTag?: string;
  ledger?: CryptographicLedgerRecord;
  approvalState?: ApprovalState;
}

export interface MediaFile {
  id: string;
  url: string;
  name: string;
  type: string;
  size?: number;
  lastModified?: number;
  mimeType?: string;
  sourceAssetId?: string;
}

export type DarkroomJobStatus =
  | 'queued'
  | 'analyzing'
  | 'previewing'
  | 'awaiting_approval'
  | 'rendering'
  | 'saved'
  | 'failed';

export interface DarkroomJob {
  id: string;
  mediaFile: MediaFile;
  status: DarkroomJobStatus;
  progressPercent: number;
  treatmentId?: string;
  presetName?: string;
  originalUrl: string;
  previewUrl?: string;
  derivativeUrl?: string;
  error?: string;
  metrics?: {
    latencyMs?: number;
    sourceHash?: string;
    recipeVersion?: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface TreatmentRecipe {
  id: string;
  name: string;
  starTag?: string;
  title?: string;
  description: string;
  imageUrl?: string;
  assetDataUrl?: string;
  ledger?: CryptographicLedgerRecord;
  styleParams?: Record<string, any>;
  parameters: Record<string, any>;
  promptPrefix?: string;
  promptSuffix?: string;
  modelTransformPrompt?: string;
  approvalState?: ApprovalState;
  visibility?: PublicationVisibility;
  createdAt: number;
  updatedAt?: number;
  ownerId?: string;
  schemaVersion?: number;
  source?: string;
  mode?: TreatmentMode;
  sourceAssetIds?: string[];
  previewAssetId?: string;
  previewUrl?: string;
  beforeImageUrl?: string;
  afterImageUrl?: string;
  generativePrompt?: string;
  negativePrompt?: string;
  preserveSubject?: boolean;
  preserveComposition?: boolean;
  version?: number;
  status?: 'draft' | 'approved' | 'archived';
  applicationScope?: TreatmentApplicationScope;
  editorialCommentary?: string;
  machineEditSpec?: TreatmentMachineSpec;
  calibration?: TreatmentCalibrationParams;
  artDirectionSpec?: TreatmentArtDirectionSpec;
  chromaticCalibration?: ChromaticCalibrationProfile;
  revisions?: TreatmentRevision[];
  referenceThumbnailUrl?: string;
  palette?: string[];
  generationBehavior?: TreatmentExecutionMode;
  studioScope?: TreatmentStudioScope;
  selectedPlateNumbers?: number[];
  isAccountDefault?: boolean;
  negativeId?: string;
  catalogueCode?: string;
  sourceImageId?: string;
  sourceImageLabel?: string;
  sourceAnalysis?: string;
  editInstructions?: string;
  treatmentVersion?: number;
  /** Optional curated pack or editorial collection provenance (generic, reusable across collections). */
  packId?: string;
  sourceEditionSlug?: string;
  executionKind?: 'optical_only' | 'generative_transform' | 'hybrid';
  supportedSourceKinds?: Array<'portrait' | 'garment' | 'object' | 'architecture' | 'any'>;
  permittedTransformations?: string[];
  originAttribution?: {
    author: string;
    collectionId?: string;
    isFictionalHouse?: boolean;
    forkedFromUrn?: string;
  };
}

export interface TreatmentPackDefinition {
  id: string;
  version: number;
  title: string;
  subtitle?: string;
  premise: string;
  sourceEditionSlug?: string;
  collectionId?: string;
  memberRecipeIds: string[];
  defaultSelectedRecipeId: string;
  attribution: {
    author: string;
    isFictionalHouse?: boolean;
  };
  visibility: PublicationVisibility;
}

export interface EmbeddedCollectibleObject {
  id: string;
  title: string;
  subtitle?: string;
  targetKind: 'treatment_recipe' | 'treatment_pack' | 'foundry_preset' | 'edit_object';
  /** Immutable canonical URN (e.g. urn:mimi:knowledge:treatment_recipe:omni_biopraxis_origin@v1). */
  targetUrn: string;
  targetId: string;
  sourceEditionSlug?: string;
  /** Plain-language disclosure of what the Mimi instrument actually does. */
  capabilityNote: string;
  /** Optional in-world editorial caption (clearly framed separately from capabilityNote). */
  editorialNote?: string;
  previewBeforeUrl?: string;
  previewAfterUrl?: string;
  memberRecipeIds?: string[];
  primaryActionLabel?: string;
  secondaryActionLabel?: string;
}

export interface CraftVocabularyEntry {
  indexCode: string;
  term: string;
  exteriorDefinition: string;
  interiorTerm?: string;
  interiorDefinition?: string;
  mimiInstrument?: string;
}

export type StudioFieldGuideActionKind =
  | 'open_doll_passport'
  | 'open_edit_plates'
  | 'review_edition'
  | 'open_darkroom'
  | 'open_foundry';

export interface StudioFieldGuideBlock {
  code: string;
  title: string;
  subtitle?: string;
  steps: string[];
  note?: string;
  exampleDirectionTitle?: string;
  exampleDirectionBody?: string;
  actionKind?: StudioFieldGuideActionKind;
  actionLabel?: string;
}

export interface EditorialComparisonTable {
  title: string;
  subtitle?: string;
  leftColumnLabel: string;
  rightColumnLabel: string;
  footnote?: string;
  rows: Array<{
    dimension: string;
    leftValue: string;
    rightValue: string;
  }>;
}

export interface EditorialDispatchRibbon {
  stampLabel: string;
  headlines: string[];
}

export interface EditorialArchiveFrontispiece {
  accessionCode: string;
  provenanceLabel?: string;
  sectionKicker?: string;
  vibeIndex?: string[];
  paletteSwatches?: Array<{ hex: string; label: string }>;
  paletteNote?: string;
  internalLogicTrace?: string;
}

export interface ContinuumGossipDispatch {
  id: string;
  slug: string;
  episodeCode: string;
  stamp: string;
  headline: string;
  excerpt: string;
  motifs: string[];
  ctaLabel?: string;
}

export interface DollPassportCastingPlate {
  plateCode: string;
  title: string;
  subtitle: string;
  sceneSetting: string;
  referenceImageUrl: string;
  promptTemplate: string;
  defaultDollPlaceholder: string;
  wardrobeCue?: string;
  lightingCue?: string;
  accountMotifTag?: string;
  recommendedRecipeId?: string;
  castingRepertoireKey?: 'biofragment_merge' | 'supermodel_cult' | 'the_interior';
}

export type EditorialEmblemSymbolKey =
  | 'biopraxis_origin'
  | 'haute_simulation'
  | 'biofragment_merge'
  | 'house_press_aperture'
  | 'custom_brand_mark';

export interface EditorialEmblemSpec {
  id: string;
  title: string;
  code: string;
  version: number;
  symbolKind: 'geometric_seal' | 'brand_asset';
  symbolKey?: EditorialEmblemSymbolKey;
  brandAssetUrl?: string;
  opticalRegister: string;
  materialNote: string;
  attribution: string;
  applicationState: 'applied' | 'recommended';
  collectible: boolean;
  recipeId?: string;
  packId?: string;
  accentHex?: string;
  preservationSummary?: string;
}

export type BrandSpacePermissionTier = 'viewable' | 'collectible' | 'composable';

export type BrandImprintType =
  | 'house_press'
  | 'brand_partner'
  | 'artist_collaboration'
  | 'independent_studio';

export type CommercialSponsorshipStatus =
  | 'editorial_independent'
  | 'house_demonstration'
  | 'sponsored_commission'
  | 'affiliate_curated';

export type GovernedAssetClassKey =
  | 'monograph_plates'
  | 'darkroom_treatments'
  | 'wardrobe_objects'
  | 'casting_scenes'
  | 'foundry_presets'
  | 'brand_emblem';

export type GovernedAssetPermissionTier =
  | 'view_only'
  | 'collectible'
  | 'composable_private'
  | 'forkable_attributed';

export interface GovernedAssetPermissionRule {
  assetClass: GovernedAssetClassKey;
  label: string;
  tier: GovernedAssetPermissionTier;
  attributionRequired: boolean;
  commercialReuseAllowed: boolean;
  notes?: string;
}

export interface BrandHouseDerivativePolicy {
  allowPublicDerivatives: boolean;
  requireSourceAttribution: boolean;
  requireSponsorshipCarryover: boolean;
  emblemRule: 'preserve_colophon_credit' | 'imprint_seal_only' | 'private_draft_only';
}

export interface BrandHouseOutboundPolicy {
  allowVerifiedOutboundLinks: boolean;
  verifiedDomains: string[];
  outboundDisclosureLabel: string;
}

export interface BrandHouseGovernanceManifest {
  version: number;
  houseId: string;
  houseName: string;
  imprintType: BrandImprintType;
  sponsorshipStatus: CommercialSponsorshipStatus;
  sponsorEntity?: string;
  disclosureStatement: string;
  campaignWindow?: string;
  assetPermissions: GovernedAssetPermissionRule[];
  derivativePolicy: BrandHouseDerivativePolicy;
  outboundPolicy: BrandHouseOutboundPolicy;
}

export interface BrandSpaceColophonSpec {
  imprintName: string;
  editionClassification: 'house_press_demo' | 'brand_enclosure' | 'artist_press';
  headline: string;
  statement: string;
  permissions: Array<{
    tier: BrandSpacePermissionTier;
    label: string;
    summary: string;
  }>;
  disclosureNote: string;
  emblemSymbolKey?: EditorialEmblemSymbolKey;
  emblemAssetUrl?: string;
  suiteSlug?: string;
  suiteLabel?: string;
  primaryCtaLabel?: string;
}

export interface MonographEnclosurePermissions {
  viewable: boolean;
  collectible: boolean;
  composable: boolean;
  forkable: boolean;
}

export interface MonographEnclosureWardrobeCue {
  id: string;
  label: string;
  materialNote?: string;
}

export interface MonographEnclosureManifest {
  id: string;
  version: number;
  urn: string;
  title: string;
  imprintName: string;
  sourceEditionSlug?: string;
  suiteSlug?: string;
  permissions: MonographEnclosurePermissions;
  treatmentRecipeIds: string[];
  treatmentPackIds?: string[];
  foundryPresetIds?: string[];
  wardrobeCues?: MonographEnclosureWardrobeCue[];
  castingSceneIds?: string[];
  semioticTouchpointCount?: number;
  attributionNote: string;
  brandGovernance?: BrandHouseGovernanceManifest;
}

export type MonographReaderActionKind =
  | 'collect'
  | 'acquire_instruments'
  | 'reinterpret'
  | 'fork_edition';

export interface MonographReaderActionDescriptor {
  kind: MonographReaderActionKind;
  label: string;
  completedLabel?: string;
  summary: string;
  enabled: boolean;
  isCompleted?: boolean;
  disabledReason?: string;
}

export type StudioInheritanceLayerKey =
  | 'subject'
  | 'treatment'
  | 'wardrobe'
  | 'scene'
  | 'foundry'
  | 'lexicon';

export type StudioPlateSlotKey = 'cover' | 'act_1' | 'act_2' | 'conclusion' | `scene_${string}`;

export interface VerifiedDollConditioningBinding {
  dollId: string;
  dollName: string;
  starTag: string;
  manifestationId?: string;
  manifestationLabel?: string;
  manifestationRecipeName?: string;
  conditioningImageUrl?: string;
  isVerifiedImageBound: boolean;
  allowInImageGeneration: boolean;
  /** Strictly private-by-default: conditioning images never auto-publish into Public Aperture. */
  allowPublication: false;
  verificationStatus: 'verified_image_bound' | 'blocked_by_policy' | 'missing_image_asset';
  reason: string;
}

export interface StudioPlateBinding {
  id?: string;
  slot: StudioPlateSlotKey;
  label: string;
  /** User-authored scene description (e.g. "the orchid auction") carried into Compose & matched at Proofing. */
  sceneLabel?: string;
  includeSubject: boolean;
  /** Multiple Doll Passport subject references bound specifically to this plate. */
  subjectRefs?: VerifiedDollConditioningBinding[];
  subjectDollId?: string;
  subjectManifestationId?: string;
  subjectLabel?: string;
  subjectImageUrl?: string;
  wardrobeCueId?: string;
  wardrobeLabel?: string;
  treatmentRecipeId?: string;
  treatmentLabel?: string;
  /** 'inherit' uses Studio's active Darkroom treatment; 'override' uses treatmentRecipeId; 'none' keeps plate raw. */
  treatmentMode: 'inherit' | 'override' | 'none';
  /** Visual direction or exact prompt for this plate. */
  imagePrompt?: string;
  /** 'oracle_seed' (Guide Mimi, default) weaves with Oracle's passage; 'direct' (Exact prompt) overrides Oracle wording. */
  promptMode?: 'direct' | 'oracle_seed';
  /** Single image assignment on this plate (used directly or as an AI reference depending on imageUsage). */
  referenceImageUrl?: string;
  referenceImageName?: string;
  /** 'direct' = Use photo directly (skips AI generation for this plate); 'reference' = Guide AI render. */
  imageUsage?: 'direct' | 'reference';
  /** Optional linked StudioMediaItem id when assigned from Composer Materials. */
  sourceMediaId?: string;
  /** Legacy framing note (automatically folded into imagePrompt when reopening older drafts). */
  sceneNote?: string;
  /** Passage index matched after Compose (0-based into ZineContent.pages), or null if unmatched. */
  matchedPageIndex?: number | null;
  matchConfidence?: 'exact' | 'matched' | 'unmatched';
}

export interface InheritedEnclosureAttribution {
  mode: 'reinterpret' | 'fork_edition';
  sourceEditionId: string;
  sourceEditionSlug: string;
  sourceEditionTitle: string;
  imprintName: string;
  enclosureUrn: string;
  attributionNote: string;
  inheritedLayers: StudioInheritanceLayerKey[];
  inheritedAtIso: string;
  sponsorshipStatus?: CommercialSponsorshipStatus;
  sponsorshipDisclosure?: string;
  allowPublicDerivatives?: boolean;
}

export interface MonographEnclosureHandoffPayload {
  version: 1;
  mode: 'reinterpret' | 'fork_edition';
  sourceEditionId: string;
  sourceEditionSlug: string;
  sourceEditionTitle: string;
  imprintName: string;
  enclosureUrn: string;
  attributionNote: string;
  createdAtIso: string;
  promptSeed: string;
  treatmentRecipeIds: string[];
  foundryPresetIds: string[];
  wardrobeCues: MonographEnclosureWardrobeCue[];
  castingScenePrompt?: string;
  castingSceneTitle?: string;
  castingSceneImageUrl?: string;
  lexiconCues?: string[];
  preferredDollId?: string;
  preferredManifestationId?: string;
  forkedDraftTitle?: string;
  plateOutline?: Array<{ plateNumber: number; headline: string; caption?: string }>;
  brandGovernance?: BrandHouseGovernanceManifest;
}

export interface StudioInheritedEnclosureState {
  handoff: MonographEnclosureHandoffPayload;
  layers: Record<StudioInheritanceLayerKey, boolean>;
  dollBinding: VerifiedDollConditioningBinding | null;
  plateBindings: StudioPlateBinding[];
}

export interface CuratedCollectionManifest {
  id: string;
  version: number;
  slug: string;
  title: string;
  subtitle: string;
  premise: string;
  /** Draft collections remain strictly unpublished until explicitly approved & published by editorial review. */
  publicationState: 'draft' | 'published';
  previewClassification?: 'preview_edition' | 'private_draft' | 'published_edition';
  isFictionalWorld?: boolean;
  housePersonaLabel?: string;
  emblemSymbolKey?: EditorialEmblemSymbolKey;
  editionIds: string[];
  treatmentPackIds?: string[];
  foundryPresetIds?: string[];
  editorialReviewNote?: string;
  brandSpaceColophon?: BrandSpaceColophonSpec;
  suiteEnclosure?: MonographEnclosureManifest;
  brandGovernance?: BrandHouseGovernanceManifest;
}

export interface TreatmentNegativeStamp {
  negativeId: string;
  catalogueCode: string;
  name?: string;
  title?: string;
  version?: number;
  treatmentVersion?: number;
  sourceImageId?: string;
  intensity?: number;
  appliedAt?: number;
}

export interface TreatmentDerivativeRecord {
  derivativeId: string;
  ownerId: string;
  negativeId: string;
  catalogueCode: string;
  treatmentName: string;
  treatmentVersion: number;
  sourceImageId: string;
  sourceImageLabel?: string;
  sourceImageUrl?: string;
  targetImageId: string;
  targetImageLabel: string;
  targetImageUrl: string;
  outputImageUrl: string;
  compiledEditPrompt: string;
  intensity: number;
  modelUsed: string;
  editionId?: string;
  editionTitle?: string;
  plateNumber?: number;
  createdAt: number;
}

export interface ZineRevision {
  id: string;
  ownerId?: string;
  createdAt: number;
  updatedAt?: number;
  schemaVersion?: number;
  source?: string;
  approvalState?: ApprovalState;
  visibility?: PublicationVisibility;
  projectId: string;
  revisionNumber: number;
  checkpointName?: string;
  summaryNote?: string;
  lifecycleState: ZineLifecycleState;
  contentSnapshot: ZineContent;
}

export interface PublicationEditionManifest {
  schemaVersion: number;
  editionId: string;
  zineId?: string;
  slug?: string;
  shareToken?: string;
  allowComments?: boolean;
  allowDownload?: boolean;
  allowEmbed?: boolean;
  allowSearchIndexing?: boolean;
  revisionId: string;
  revisionNumber: number;
  title: string;
  description: string;
  authorHandle: string;
  tone: ToneTag;
  createdAt: number;
  publishedAt: number;
  visibility: PublicationVisibility;
  publishedUrl: string;
  plates: PublicationPlateItem[];
  provenanceCode: string;
  tombstone?: ZineTombstone;
  subtitle?: string;
  edition?: 'foundational' | 'standard' | 'continuum' | 'staple';
  collections?: string[];
  featured?: boolean;
  disciplines?: string[];
  abstract?: string;
  conceptualThesis?: string;
  authorCredit?: string;
  publicationDate?: string;
  relatedPublicationIds?: string[];
  externalLinks?: Array<{
    label: string;
    url: string;
    kind?: 'website' | 'video' | 'audio' | 'archive';
    domain?: string;
    description?: string;
    thumbnailUrl?: string;
    source?: 'studio_link' | 'prompt' | 'curated';
  }>;
  coverComposite?: CoverCompositeMonograph;
  coverMediaUrl?: string;
  soundtrackUrl?: string;
  sonicSignature?: SonicColophonSpec | null;
  treatmentNegative?: TreatmentNegativeStamp | null;
  culturalAtlas?: CulturalAtlasData;
  researchIntelligence?: ZineResearchIntelligence;
  editorialBlueprint?: EditorialBlueprint;
  editorialPresentation?: EditorialPresentation;
  /** Opt-in branding put forward first when sharing or generating OpenGraph cards */
  shareBrandingMode?: 'cover' | 'calibration';
  validatedInquiryId?: string;
  contextColophon?: EditionContextColophon;
}

export interface PublicationLedgerRecord {
id: string;
  editionId: string;
  revisionNumber: number;
  action: string;
  timestamp: number;
  details: string;
  visibility: PublicationVisibility;
  format?: ExportDistributionFormat;
}

export interface PublicationPlateItem {
  id?: string;
  plateNumber: number;
  plateCode: string;
  headline: string;
  subhead: string;
  bodyCopy: string;
  imagePrompt: string;
  imageUrl: string | null;
  layoutType: string;
  informationStackIds?: string[];
  epistemicSummary?: string;
  groundingCitations?: PlateGroundingCitation[];
  treatmentNegative?: TreatmentNegativeStamp | null;
  customLayout?: { elements: EditorElement[] };
}

export type ExportDistributionFormat = 'pdf' | 'png-zip' | 'html-bundle' | 'print-pdf' | 'link' | 'embed' | 'json' | 'jsonld' | 'manuscript';

export type CompositionMode = 'lite' | 'standard' | 'deep';
export type CreativeDirectionMode = 'editorial' | 'fictional_conceptual';

export type CompositionalDescriptorId =
  | 'editorial'
  | 'fiction'
  | 'concept'
  | 'critical_essay'
  | 'speculative'
  | 'archival'
  | 'manifesto'
  | 'dramatic_scene'
  | 'field_study'
  | 'poetic'
  | string;

export type CompositionalEpistemicPosture =
  | 'adaptive'
  | 'evidentiary'
  | 'interpretive'
  | 'hybrid_explicit'
  | 'fictional_invention';

export type CompositionalStructuralLogic =
  | 'adaptive'
  | 'query_native'
  | 'thesis_evidence_synthesis'
  | 'episodic_narrative'
  | 'dialectical_counterpoint'
  | 'constellation_fragments'
  | 'dramatic_scene_led';

export type CompositionalStructureFreedom =
  | 'query_led'
  | 'balanced'
  | 'structured_arc';

export type CompositionalAxisInfluence =
  | 'off'
  | 'whisper'
  | 'balanced'
  | 'anchored';

export type GatewaySpecificationSource = 'explicit_user' | 'inferred_adaptive';

export interface GatewaySpecificationField<T> {
  value: T;
  source: GatewaySpecificationSource;
  rationale?: string;
}

export interface CompositionalIntentInput {
  /** Verbatim optional write-in directive from the "Intent & Form" field. */
  verbatimDirective: string;
  /** Non-exclusive composable intent descriptors (e.g. ['editorial', 'fiction', 'concept']). */
  descriptors: CompositionalDescriptorId[];
  /** Optional progressive-disclosure epistemic posture override ('adaptive' by default). */
  epistemicPosture?: CompositionalEpistemicPosture;
  /** Optional progressive-disclosure structural logic override ('adaptive' by default). */
  structuralLogic?: CompositionalStructuralLogic;
  /** Controls how freely Acts & Plates follow the user's query/intent vs. classic editorial templates. */
  structureFreedom?: CompositionalStructureFreedom;
  /** Controls how much the Axis / Personal Tailor calibration shapes this edition vs. pure query/intent. */
  axisInfluence?: CompositionalAxisInfluence;
  /** Optional explicit user compositional constraints taking precedence over inferred preferences. */
  explicitConstraints?: string;
  /** Tracks lossless migration when hydrated from legacy binary CreativeDirectionMode. */
  migratedFromLegacyMode?: CreativeDirectionMode | null;
}

export interface GatewayDirectiveConflict {
  id: string;
  severity: 'tension' | 'warning';
  title: string;
  summary: string;
  involvedControls: string[];
}

export interface CompositionalGatewayPacket {
  schemaVersion: '1.0';
  providerIndependent: true;
  /** True when the user left Intent & Form empty and no explicit overrides were chosen. */
  isAdaptive: boolean;
  /** Original Studio inquiry preserved verbatim as the authoritative creative premise. */
  authoritativeInquiry: string;
  /** Original write-in Intent & Form directive preserved verbatim without mutation. */
  verbatimDirective: string;
  /** Descriptors explicitly chosen or migrated from prior user selection. */
  explicitDescriptors: string[];
  /** Descriptors adaptively inferred from the inquiry when not explicitly specified. */
  inferredDescriptors: string[];
  purpose: GatewaySpecificationField<string>;
  narrativeApproach: GatewaySpecificationField<{
    summary: string;
    composableApproaches: string[];
  }>;
  epistemicPosture: GatewaySpecificationField<{
    mode: Exclude<CompositionalEpistemicPosture, 'adaptive'>;
    label: string;
    factualEvidenceRule: string;
    interpretationRule: string;
    fictionalInventionRule: string;
  }>;
  structure: GatewaySpecificationField<{
    mode: Exclude<CompositionalStructuralLogic, 'adaptive'>;
    label: string;
    progressionGuidance: string;
  }>;
  structureFreedom?: GatewaySpecificationField<{
    mode: CompositionalStructureFreedom;
    label: string;
    directive: string;
  }>;
  axisInfluence?: GatewaySpecificationField<{
    mode: CompositionalAxisInfluence;
    label: string;
    directive: string;
  }>;
  tone: {
    selectedTone: ToneTag;
    conditioningRole: 'mood_cadence_and_atmosphere_only';
  };
  treatment: {
    aestheticCalibrationMode: string;
    personalTailorApplied: boolean;
    brandLikenessApplied: boolean;
    brandHouseName: string | null;
    darkroomTreatmentId: string | null;
    darkroomTreatmentName: string | null;
    editorialLayoutSummary: string | null;
    sonicDirectionSummary: string | null;
  };
  constraints: {
    /** Explicit user instructions & constraints (always take precedence over inferred preferences). */
    explicit: string[];
    /** Adaptive/inferred preferences (yield whenever an explicit user constraint disagrees). */
    inferred: string[];
    precedenceRule: 'explicit_overrides_inferred';
  };
  conflicts: GatewayDirectiveConflict[];
}

export type MediaRole =
  | 'plate'
  | 'facade'
  | 'audio_memo'
  | 'reference'
  | 'narrative'
  | 'aesthetic'
  | 'direct_insert';

export type EditorialUsageRole = 'facade' | 'plate' | 'reference' | 'evidence';
export type AccessionCommentaryType = 'evidence' | 'commentary' | 'narration';

export type AudioCaptureOrigin = 'app_media_recorder' | 'os_dictation' | 'uploaded_audio';

export interface ScribeTranscriptProvenance {
  captureOrigin: AudioCaptureOrigin;
  transcriptionMode: 'verbatim' | 'editorial' | 'untranscribed' | 'os_dictation';
  transcriptionStatus: 'verified_model' | 'os_live_dictation' | 'untranscribed' | 'unavailable';
  model?: string;
  rawTranscript?: string;
  editedByCreator: boolean;
  retainAudioAsset: boolean;
  consentToScribe: boolean;
  capturedAt: string;
  translatedToLanguage?: string;
}

export interface StudioMediaItem {
  transcript?: string;
  scribeProvenance?: ScribeTranscriptProvenance;
  id: string;
  accessionCode?: string; // e.g. ACC.001
  name: string;
  type: 'image' | 'video' | 'audio';
  apertureCategory?: 'image' | 'svg' | 'pdf' | 'document' | 'audio' | 'video';
  apertureSource?: 'native_picker' | 'camera' | 'voice_recorder' | 'aperture_modal' | 'url';
  role: MediaRole;
  editorialRoles?: EditorialUsageRole[]; // Allows multi-role e.g. ['facade', 'reference']
  commentaryType?: AccessionCommentaryType; // Separate from mediaType & editorialRoles
  subjectContext?: string; // 02 / SUBJECT & CONTEXT
  userCommentary?: string; // 03 / YOUR COMMENTARY (Authored by user)
  linkedObjectId?: string; // Link to Wardrobe garment or Cabinet specimen
  starTag?: string;
  touchpoint?: {
    id?: string;
    label: string;
    kind: SemioticTouchpointKind;
    pillarTags: SemioticPillarTag[];
    sourceUrl?: string;
    annotation?: string;
    commercialRelationship?:
      | 'independent'
      | 'owned'
      | 'gifted'
      | 'borrowed'
      | 'sponsored'
      | 'affiliate';
    savedToCabinet?: boolean;
  };
  permissions?: {
    analyze: boolean; // Include in Mimi's analysis
    publish: boolean; // Eligible for final zine placement
    transform: boolean; // Allow image treatments
  };
  coverCovenant?: CoverCovenantConfig;
  /** Optional upfront plate mapping target selected in Studio before generation */
  targetSection?: 'cover' | 'act' | 'carousel' | 'semiotic' | 'conclusion';
  /** Optional 1-indexed plate slot (1..4) when targetSection is 'act' or 'carousel' */
  targetPlateNumber?: number;
  data: string;
  mimeType: string;
  url: string;
  duration?: number;
  timestamp?: number;
}

export interface CreativeDirectionBrief {
  userProfile?: UserProfile | null;
  seedPrompt: string;
  collectiveThesis?: string;
  tone: ToneTag;
  driftLevel?: number;
  compositionMode: CompositionMode;
  editorialDepth?: EditorialDepth;
  activeTreatmentId?: string | null;
  linkedContinuumZineIds: string[];
  activeAnchorIds: string[];
  mediaItems: StudioMediaItem[];
  useSearchGrounding?: boolean;
  timestamp: number;
}

export interface WorktableDraft {
  referenceMediaItems?: ReferenceMediaItem[];
  customTopicTags?: string[];
  tasks?: TaskIntelligenceItem[];
  templateId?: string | null;
  protocolPresetId?: string | null;
  id: string;
  ownerId?: string;
  title: string;
  input: string;
  tone?: ToneTag;
  selectedTone?: ToneTag;
  compositionMode?: CompositionMode;
  driftLevel?: number;
  treatmentIntensity?: number;
  mediaFiles: {
    type: 'image' | 'video' | 'audio';
    url: string;
    data?: string;
    mimeType?: string;
    name?: string;
    isFacade?: boolean;
    accessionId?: string;
    accessionCode?: string;
    permissions?: {
      analyze: boolean;
      publish: boolean;
      transform: boolean;
    };
  }[];
  studioMediaItems: StudioMediaItem[];
  facadeFile: {
    type: 'image' | 'video' | 'audio';
    url: string;
    data?: string;
    mimeType?: string;
    name?: string;
    isFacade?: boolean;
    accessionId?: string;
    accessionCode?: string;
  } | null;
  activeAnchorIds: string[];
  selectedContinuumIds: string[];
  activeTreatmentId?: string | null;
  activeReferenceBindings?: ReferenceBinding[];
  rawModeActive?: boolean;
  compositionalIntent?: CompositionalIntentInput;
  creativeMode?: CreativeDirectionMode;
  tailorGuideConfig?: TailorStudioGuideConfig;
  studioConfig?: StudioSessionConfig;
  studioPlateBindings?: StudioPlateBinding[];
  studioSubjectDollId?: string | null;
  studioSubjectManifestationId?: string | null;
  createdAt?: number;
  updatedAt: number;
}

export interface ClinicalAuditReport {
  id: string;
  analyzedAt: number;
  scope: RefractionScope;
  sourceItemIds: string[];
  analyticalLens?: RefractionAnalyticalLens;
  curatorFocusPrompt?: string;
  curatorAnnotation?: string;
  folderId?: string;
  diagnosisTitle: string;
  summaryQuote: string;
  resonanceScore: number;
  stabilityPercent: number;
  chromaticMandate: string;
  materialProvenance: string;
  semioticDensity: string;
  aestheticTrajectory: string;
  structuralRisk: string;
  observedCharacteristics: {
    materialsAndTextures: string[];
    paletteAndLight: string[];
    compositionalForms: string[];
    concreteArtifactsCited: string[];
  };
  interpretiveHypotheses: {
    curatorialIntent: string;
    culturalArchetype: string;
    subconsciousDrive: string;
    criticalTension: string;
  };
}

export interface CollectionAnalysisReport {
folderId: string;
  analyzedAt: number;
  sourceAssetIds: string[];
  insufficientEvidence: boolean;
  insufficientReason?: string;
  recurringVisualMotifs: string[];
  paletteSynthesis: { colors: string[]; rationale: string };
  referenceLineage: string;
  sharedThemes: string[];
  reusableStylePrompt: string;
}

export interface MirrorReading {
  id: string;
  ownerId: string;
  createdAt: number;
  updatedAt: number;
  schemaVersion: number;
  source: string;
  approvalState: ApprovalState;
  visibility: PublicationVisibility;
  dateKey: string;
  personalizationEnabled: boolean;
  todaysMotif: { title: string; summary: string; attributedTo: string };
  recurringCreativeTension: { poles: string[]; description: string; attributedTo: string };
  associatedReference: { title: string; context: string; sourceType: string };
  reflectiveInterpretation: string;
  optionalCreativeExercise: string;
  qualitativeAlignment: string;
  emblemImageUrl?: string;
  chromaticVectors?: Array<{ axis: string; score: number; description: string }>;
  citationTrail?: string[];
  audioFrequencyNote?: string;
}

export interface MirrorSpecimenPlate {
  id?: string;
  title: string;
  motifTitle: string;
  reflectiveInterpretation: string;
  chromaticVectors?: Array<{ axis: string; score: number; description: string }>;
  citationTrail?: string[];
  audioFrequencyNote?: string;
  qualitativeAlignment?: string;
}

export interface RefractionScope {
type: 'all' | 'selected' | 'folder';
  itemIds?: string[];
  folderId?: string;
  folderName?: string;
}

export interface ResearchFinding {
  id: string;
  ownerId?: string;
  createdAt: number;
  updatedAt?: number;
  schemaVersion?: number;
  source?: string;
  approvalState?: ApprovalState;
  visibility?: PublicationVisibility;
  mode: ScryDiscoveryMode;
  query: string;
  title: string;
  creatorOrEra: string;
  category: string;
  retrievedEvidence: string;
  modelInterpretation: string;
  whyItConnects: string;
  sourceTitle: string;
  sourceUri?: string;
  visualPreviewUrl?: string;
  proposedNodes?: { label: string; nodeType: TasteNodeType }[];
  proposedNodeLabel?: string;
  proposedRelation?: TasteEdgeRelation;
  tasteResonanceScore?: number;
  queryAlignmentScore?: number;
  noveltyTensionScore?: number;
  matchedZineKeywords?: string[];
  relevanceSummary?: string;
  sourceChamber?: string;
  grounded?: boolean;
  /** Highlighted Zine excerpt or linked definition captured via Save to Scry */
  savedKind?: 'highlight' | 'linked_definition' | 'finding';
  savedHighlightExcerpt?: string;
  linkedDefinition?: string;
  sourceZineId?: string;
  sourceZineTitle?: string;
  dialecticPole?: ScryDialecticPole;
}

export type ScryDialecticPole = 'exposure' | 'balanced' | 'concealment';

export type ScryTrackedVectorKind =
  | 'Lexicon'
  | 'Object'
  | 'Biosemiotics'
  | 'Mirror'
  | 'Inquiry'
  | 'StarTag'
  | 'Highlight'
  | 'Source';

export interface ScryTrackedDefinitionVector {
  id: string;
  term: string;
  definition: string;
  kind: ScryTrackedVectorKind;
  meta?: string;
  sourceZineIds: string[];
  sourceZineTitles: string[];
  occurrenceCount: number;
  tasteAffinity: number;
  exposureConcealmentScore: number; // -1 (Concealment) to +1 (Exposure)
  dialecticPole: ScryDialecticPole;
  savedToScry: boolean;
  lastSeenAt?: number;
  url?: string;
}

export type ScryResultOrigin =
  | 'live_grounded'
  | 'live_model'
  | 'own_archive'
  | 'shadow_memory'
  | 'local_fallback';

export interface ScryGroundedSource {
  title: string;
  uri: string;
}

export type ScryKeywordCadence = 'rising' | 'core' | 'dormant_shadow';
export type ScryKeywordCategory =
  | 'material'
  | 'architecture'
  | 'optics'
  | 'atmosphere'
  | 'lineage';

export interface ScryKeywordTelemetryItem {
  keyword: string;
  count: number;
  zineCount: number;
  zineTitles: string[];
  pocketCount: number;
  cadence: ScryKeywordCadence;
  category: ScryKeywordCategory;
  tasteAffinity: number; // 0-100 cosine similarity to user's Composite Taste Vector
  counterpointCandidate?: string;
}

export interface ScryEmergentThemeCluster {
  id: string;
  title: string;
  subtitle: string;
  keywords: string[];
  sourceZineTitles: string[];
  pocketCount: number;
  resonanceScore: number; // 0-100
  suggestedSeedPrompt: string;
  dialecticalPair: [string, string];
  linkedDefinitions?: ScryTrackedDefinitionVector[];
  dialecticPole?: ScryDialecticPole;
  exposureConcealmentScore?: number;
}

export interface TasteVectorNodeWeight {
  id: string;
  label: string;
  sourceType:
    | 'anchor'
    | 'zine'
    | 'tailor_dna'
    | 'scry_approved'
    | 'scry_rejected'
    | 'scry_highlight'
    | 'linked_definition'
    | 'pocket'
    | 'taste_decision_approved'
    | 'taste_decision_rejected';
  polarity: 'positive' | 'negative';
  weight: number;
  origin?: 'explicit_user' | 'inferred_archive';
  timestamp?: number;
  recencyMultiplier?: number;
}

export interface TasteDimensionProvenance {
  id: string;
  label: string;
  category: ScryKeywordCategory;
  score: number;
  observationCount: number;
  origin: 'explicit_user' | 'inferred_archive' | 'mixed';
  confirmedByUser: boolean;
  lastObservedAt?: number;
  contributingFragments: string[];
}

export interface CompositeTasteVectorSummary {
  dimensions: number;
  modelId: string;
  embeddingOrigin?: 'gemini_neural' | 'deterministic_local';
  neuralVectorCount?: number;
  positiveCount: number;
  negativeCount: number;
  topAttractors: TasteVectorNodeWeight[];
  topRepulsors: TasteVectorNodeWeight[];
  centroidVector: number[];
  queryVector: number[];
  formulaExpression: string;
  centroidPreview: number[];
  dimensionProvenance?: TasteDimensionProvenance[];
  lineageSignalsCount?: {
    tombstones: number;
    archetypes: number;
    touchpoints: number;
    tasteDecisions: number;
    linkedDefinitions?: number;
    savedHighlights?: number;
  };
  exposureConcealmentBalance?: {
    score: number; // -1 (Concealment) .. +1 (Exposure)
    label: 'Exposure-leaning' | 'Balanced Tension' | 'Concealment-leaning';
    exposureCount: number;
    concealmentCount: number;
    balancedCount: number;
  };
}

export type CommencerSlotRole =
  | 'self_silhouette'
  | 'space_architecture'
  | 'object_texture'
  | 'cinema_reference'
  | 'color_mood'
  | (string & {});

export interface CommencerGridSlot {
  slotIndex: number; // 0 to 8
  id: string;
  imageUrl: string;
  data?: string; // base64 payload for vision API
  mimeType?: string;
  fileName?: string;
  roleTag: CommencerSlotRole;
  dominantHex?: string;
  visionNote?: string;
  justification?: string;
  /** Distinguishes user-uploaded frames from the starter sample 3×3 board. */
  source?: 'user' | 'sample';
}

export interface TailorObservation {
  id: string;
  text: string;
  evidenceFrames: string[];
  source: 'user' | 'sample';
  status: 'pending' | 'kept' | 'dismissed';
}

export interface TailorReferenceNote {
  id: string;
  reference: string;
  borrowNote: string;
}

export interface TailorEditorialHouseStyle {
  pointOfView?: 'editorial-we' | 'first-person' | 'detached-archivist' | 'second-person';
  flexibility?: 'strict' | 'balanced' | 'loose';
  flexibilityNotes?: string;
  /** Optional short prose sample injected ONLY into writing passes, never image passes. */
  proseSample?: string;
  /** Soft editorial turnoffs that yield whenever an issue brief contradicts them. */
  usuallyAvoid?: string[];
  /** Editable reference list phrased as "what to borrow". */
  referenceNotes?: TailorReferenceNote[];
  /** Evidence-backed observations from Step 02 (replaces mandatory standalone Aura Read). */
  observations?: TailorObservation[];
  /** Opt-in default share branding choice when sharing an issue from Studio/Tailor. */
  defaultShareBrandingMode?: 'cover' | 'calibration';
  /** Which curated branding palette leads first when shareBrandingMode === 'calibration'. */
  preferredSharePaletteId?: string | null;
  preferredSharePaletteLabel?: string | null;
}

export interface TailorAestheticDetailing {
  opticalSignature: {
    lensCharacter: '35mm Photojournalistic' | '50mm Standard Planar' | '85mm Portrait Compression' | 'Medium Format 6x7' | 'Anamorphic Wide';
    lightingKey: 'Chiaroscuro Gallery' | 'Overcast North-Light' | 'Direct Flash Contact' | 'Tungsten Nocturne' | 'Golden Hour Rim';
    filmEmulsion: 'Silver Gelatin Tri-X' | 'Portra Warm Halide' | 'Slide Chrome High-DMax' | 'Archival Digital Neutral' | 'Cyanotype / Wet Plate';
    apertureDepth: 'f/1.4 Shallow Isolate' | 'f/4 Balanced Editorial' | 'f/11 Deep Architectural';
  };
  printFinishing: {
    paperStock: '300gsm Uncoated Cotton Rag' | 'Newsprint 55gsm Pulp' | 'Silk-Coated Monograph' | 'Japanese Washi Vellum' | 'Raw Greyboard Folio';
    grainIntensity: number; // 0-100
    borderRule: 'Hairline 0.5pt Rule' | 'Double Archival Ledger' | 'Raw Full-Bleed' | '12mm Museum Shadow Gap' | 'Crop Marks & Registration';
    cornerStyle: 'Razor Sharp 0px' | 'Micro-Chamfer 4px' | 'Soft Folio 12px';
  };
  proseMechanics: {
    sentenceCadence: 'Clipped Staccato' | 'Measured Literary' | 'Labyrinthine Periodic' | 'Apothegmatic / Aphoristic';
    syntaxDensity: number; // 0-100 (Sparse -> Baroque)
    marginaliaStyle: 'Footnotes & Catalog Codes' | 'Poetic Epigraphs' | 'Clinical Timestamps' | 'Whispered Asides' | 'Unannotated Clean';
    citationRegister: 'Curatorial Tombstone' | 'Continental Theory' | 'Field Notebook' | 'Salon Letter';
  };
}

export interface CommencerCompiledAuraSignals {
  chromaticTemperature: string;
  luminanceContrast: string;
  tactileCues: string[];
  compositionalCadence: string;
  emotionalTensions: string[];
  curatorialNotes: string[];
  sourceEvidenceRefs: string[];
}

export interface CommencerAnalysisResult {
  analyzedAt: number;
  slotCount: number;
  collectiveSummary: string;
  slotReadings: {
    slotIndex: number;
    roleTag: CommencerSlotRole;
    suggestedRoleTag?: string;
    observation: string;
    suggestedJustification?: string;
    extractedMotifs: string[];
    dominantHex: string;
  }[];
  proposedCalibration: Partial<TailorCalibrationInput>;
  proposedFrequency: {
    melancholy: number;
    irony: number;
    glamour: number;
    grit: number;
    esotericism: number;
  };
  /** Medium-independent Aesthetic Aura synthesized from the uploaded Commencer frames */
  proposedAestheticAura?: TailorAestheticAura;
  /** Expanded Material, Visual Grammar, and Language write-ins derived from uploaded references */
  proposedExpressiveWriteIns?: {
    sensoryLanguageWriteIn?: string;
    perceptualGrammarWriteIn?: string;
    narrativeIntelligenceWriteIn?: string;
  };
  /** Transparent data signals compiled from uploaded Commencer frames (colors, tags, justifications, notes) */
  compiledAuraSignals?: CommencerCompiledAuraSignals;
}

export type ExpressiveDomain =
  | 'houseThesis'
  | 'aestheticAura'
  | 'sensoryLanguage'
  | 'perceptualGrammar'
  | 'narrativeIntelligence'
  | 'semioticRepertoire'
  | 'brandSignatures'
  | 'perceptionIntent'
  | 'creativeBoundaries'
  | 'creativeEvolution'
  | 'custom';

export interface ExpressiveStatement {
  id: string;
  domain: ExpressiveDomain;
  customDomainLabel?: string;
  statement: string;
  scope: 'personal' | 'house' | 'project';
  evidenceRefs: string[];
  creatorConfirmed?: boolean;
  updatedAt?: number;
}

export type CreativeLawEnforcement =
  | 'invariant'
  | 'preference'
  | 'conditional'
  | 'exploratory'
  | 'refusal';

export interface TailorCreativeLaw {
  id: string;
  domain?: ExpressiveDomain;
  interpretation: string;
  evidenceRefs: string[];
  enforcement: CreativeLawEnforcement;
  applicability: {
    mediums?: string[];
    contexts?: string[];
    exclusions?: string[];
  };
  scope?: 'personal' | 'house';
  confidence?: number;
  creatorConfirmed: boolean;
}

export interface TailorAestheticAura {
  ambientIdentity: string;
  emotionalAtmosphere: string;
  conceptualAssociations: string[];
  perceptualIntention: string;
  aestheticTensions: string[];
  whatBreaksAura: string[];
}

export type TailorInfluencePreset = 'ambient' | 'adaptive' | 'faithful' | 'experimental';

export interface TailorInfluenceCalibration {
  preset: TailorInfluencePreset;
  conceptualIdentityWeight: number; // 0-100
  expressiveConventionsWeight: number; // 0-100
  executionFidelityWeight: number; // 0-100
  expansionTolerance: number; // 0-100
  dissonanceDial: number; // 0-100
  strictAreas: string[];
  flexibleRoom: string[];
  transformReferences: boolean;
}

export interface TailorCreativeEvolution {
  deepen: string[];
  reduce: string[];
  experiment: string[];
  refuse: string[];
}

export interface TailorExpressiveOntologyV2 {
  schemaVersion: 2;
  /** Layer 1: Direct creator expressive statements (personal, house, or custom domains) */
  statements: ExpressiveStatement[];
  /** Medium-independent Aesthetic Aura */
  aestheticAura?: TailorAestheticAura;
  /** Expanded write-ins for the three upgraded semantic domains */
  sensoryLanguageWriteIn?: string;
  perceptualGrammarWriteIn?: string;
  narrativeIntelligenceWriteIn?: string;
  /** Whether technical mechanics (optics, print specs, syntax density) act as active defaults or optional contextual refinements */
  applyTechnicalMechanics?: boolean;
  /** Legacy cultural & semiotic depth preserved without loss */
  culturalPositioning?: {
    culturalSynthesis?: string;
    ideologicalPositioning?: string;
    eraBias?: string;
    symbolicMotifs?: string[];
    recurringThemes?: string[];
  };
  /** Negative taste nuance beyond simple exclusions */
  nearMisses?: string[];
  costumeTriggers?: string[];
  antiLogic?: string[];
  /** Directional evolution controls */
  creativeEvolution?: TailorCreativeEvolution;
  /** Influence calibration & elasticity */
  influenceCalibration?: TailorInfluenceCalibration;
  /** Layer 4: Contextual, classified Creative Laws */
  creativeLaws?: TailorCreativeLaw[];
  /** Unmapped legacy keys preserved verbatim for lossless round-trip projection */
  legacyPassthrough?: Record<string, unknown>;
}

export type ChromaticAdherenceMode = 'strict' | 'interpretive';
export type ChromaticThemeSourceKind = 'manual' | 'visual_reference' | 'tailor_intelligence';

export interface CustomChromaticThemeRoles {
  primary: string;
  secondary: string;
  neutral: string;
  accent: string;
  background: string;
  foreground: string;
}

export interface CustomChromaticTheme {
  id: string;
  canonicalRef: string;
  ownerId: string;
  version: number;
  name: string;
  description?: string;
  adherenceMode: ChromaticAdherenceMode;
  roles: CustomChromaticThemeRoles;
  chromaticRelationships?: string;
  tonalAtmosphere?: string;
  contrastNotes?: string;
  saturationNotes?: string;
  gradientDirection?: string;
  contextualApplication?: string;
  sourceKind: ChromaticThemeSourceKind;
  sourceProvenance?: string;
  creatorReviewed: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ChromaticThemeReference {
  themeId: string;
  canonicalRef?: string;
  version?: number;
  adherenceMode?: ChromaticAdherenceMode;
}

export interface TailorSessionOverrides {
  /** Session-only Aura write-in (never mutates persistent Tailor or Brand Likeness profiles) */
  sessionAura?: string;
  /** Session-only reusable Chromatic Theme reference */
  sessionChromaticThemeRef?: ChromaticThemeReference | null;
  /** Resolved snapshot of the selected session chromatic theme for prompt compilation */
  resolvedSessionTheme?: CustomChromaticTheme | null;
}

export interface TailorStudioGuideConfig {
  enabled: boolean;
  applyToText: boolean;
  applyToSuggestions: boolean;
  applyToImages: boolean;
  /** When true, overlays Tailor Axis 10 Brand Identity / House rules onto Studio generation. Defaults to false (pure personal taste). */
  applyBrandLikeness?: boolean;
  /** Optional independent toggle to include Brand Kit assets (logo, exact swatches, font family) when Brand Likeness is active */
  applyBrandKitAssets?: boolean;
  activeVersionNumber?: number;
  styleDna?: StyleDNA;
  calibration?: TailorCalibrationInput;
  /** Optional resolved personal chromatic theme referenced by calibration.chromatics.activeThemeRef */
  resolvedPersonalChromaticTheme?: CustomChromaticTheme | null;
  /** Optional resolved brand chromatic theme referenced by calibration.brandIdentity.chromaticThemeRef */
  resolvedBrandChromaticTheme?: CustomChromaticTheme | null;
  /** Temporary per-session overrides (Studio / Loom) that never mutate persistent profiles */
  sessionOverrides?: TailorSessionOverrides | null;
  /** Lens-style influence weight (0.1 to 1.0, default 0.5) so Tailor informs without constricting outputs */
  weight?: number;
  /** Controls cultural currency of semiotic touchpoint references */
  semioticCulturalCurrency?: 'contemporary' | 'balanced' | 'archival';
  /** Optional user curatorial cue for culturally current semiotic references (e.g. adjacent living designers/artists) */
  semioticGuidanceCue?: string;
  /** Target generation medium for contextual Creative Law filtering */
  targetMedium?: 'zine' | 'image' | 'prose' | 'campaign' | 'audio' | 'interface';
}

export interface StyleDNA {
  primaryColors?: string[];
  typographyStyle?: string;
  compositionRule?: string;
  summaryStatement: string;
  visualDirection?: string;
  paletteHexes: string[];
  materialDirectives?: string[];
  typographicCadence?: string;
  opticalDirective?: string;
  printFinishingDirective?: string;
  proseVoiceDirective?: string;
  frequencyDirective?: string;
  auraDirective?: string;
  chromaticThemeDirective?: string;
  influencePostureSummary?: string;
  negativeConstraints: string[];
  compiledPromptBlock: string;
  celestialNote?: string;
  narrativeRegister?: string[];
  narrativeVoice?: NarrativeVoiceCalibration;
  narrativeVoiceDirective?: string;
}

export interface TailorBrandLikenessConditioning {
  /** 10.1 House Thesis extensions */
  culturalPositioning?: string;
  authorityPosture?: string;
  /** 10.2 Brand Aesthetic Aura */
  brandAura?: TailorAestheticAura;
  /** 10.3 Material & Sensory Language */
  sensoryLanguage?: string;
  /** 10.4 Visual & Perceptual Grammar */
  perceptualGrammar?: string;
  /** 10.5 Language & Narrative Intelligence */
  narrativeIntelligence?: string;
  /** 10.6 Semiotic Repertoire */
  semioticRepertoire?: {
    motifs?: string[];
    metaphors?: string[];
    symbols?: string[];
    culturalLineages?: string[];
  };
  /** 10.8 Audience & Perception */
  audiencePerceptionIntent?: string;
  desiredImpressions?: string[];
  /** 10.9 Creative Boundaries extensions */
  nearMisses?: string[];
  antiReferences?: string[];
  /** 10.10 Expressive Elasticity */
  elasticity?: {
    preset?: TailorInfluencePreset;
    variationRoom?: string;
    experimentalAllowance?: string;
    evolutionDirection?: string;
  };
  /** Custom brand expressive domains */
  customStatements?: ExpressiveStatement[];
}

export interface TailorCompositionSubject {
  /** Baseline primary subject/type archetypes guiding image generation thematics (up to 3). */
  primaryTypes: string[];
  /** Optional recurring focal subjects or visual motifs to favor. */
  subjectFocus?: string;
  /** Optional thematic exclusions specific to generated imagery. */
  subjectAvoid?: string;
  /** Optional framing baseline (e.g. 'mixed-cadence', 'editorial-wide', 'intimate-close'). */
  framingBias?: string;
}

export interface TailorCalibrationInput {
  tonePreference?: ToneTag;
  visualWeight?: string;
  culturalLineage: string[];
  visualVocabulary: string[];
  materiality: string[];
  narrativeRegister: string[];
  narrativeVoice?: NarrativeVoiceCalibration;
  chromatics: {
    favoriteColors: string[];
    rejectedColors: string[];
    /** Soft color preferences that yield to the active issue brief. */
    usuallyAvoidColors?: string[];
    preferredPalettes?: string[];
    contrast?: number;
    warmth?: number;
    saturation?: number;
    paletteAssociation?: string;
    /** Reference to a reusable, independently addressable CustomChromaticTheme */
    activeThemeRef?: ChromaticThemeReference | null;
  };
  /** Editorial House Style extensions (additive, backward compatible with saved calibrations). */
  editorialStyle?: TailorEditorialHouseStyle;
  creativeBoundaries: string[];
  celestialProfile?: CelestialProfile | null;
  composition: {
    typography: string;
    spacing: string;
    symmetry: number | string;
    density?: number | string;
    imageToTextRatio: number | string;
    imageCadence?: string;
    layoutPreset?: string;
    readingMode?: string;
    /** Baseline subject/type thematics guiding image generations and pre-gen autocomplete. */
    subject?: TailorCompositionSubject;
  };
  editorialPresentation?: EditorialPresentation;
  editorialIntent?: string;
  detailing?: TailorAestheticDetailing;
  editorialFrequency?: {
    melancholy: number;
    irony: number;
    glamour: number;
    grit: number;
    esotericism: number;
  };
  commencerSlots?: CommencerGridSlot[];
  /** V2 Expressive Ontology & Aura layer (preserves 8 canonical layers without parallel schema) */
  expressiveOntology?: TailorExpressiveOntologyV2;
  brandIdentity?: {
    brandName?: string;
    brandThesis?: string;
    houseRules?: string;
    typographySystem?: string;
    primarySwatch?: string;
    accentSwatch?: string;
    logoUrl?: string;
    logoType?: 'upload' | 'monogram';
    monogramText?: string;
    monogramSubtext?: string;
    scryDirectives?: string[];
    /** Reusable CustomChromaticTheme reference for House chromatics */
    chromaticThemeRef?: ChromaticThemeReference | null;
    /** Explicit separation: apply Brand Kit physical assets (logo, exact swatches, font family) vs Brand Likeness expressive conditioning */
    applyBrandKitAssets?: boolean;
    /** Expanded Axis 10 Brand Likeness expressive conditioning (10.1–10.10) */
    likenessConditioning?: TailorBrandLikenessConditioning;
  };
}

export interface BrandDossierResult {
  compiledAt: number;
  houseName: string;
  thesis: string;
  curatorialSummary: string;
  typographicDirectives: string[];
  materialAndSubstrateRules: string[];
  cameraAndOpticalDirectives: string[];
  proseBehaviors: string[];
  brandBehaviors: string[];
  manifestText: string;
}

export type TasteEdgeRelation =
  | 'co-occurs'
  | 'influences'
  | 'antithesis'
  | 'harmonic'
  | 'lineage'
  | 'contrast'
  | 'complement'
  | 'references'
  | 'influenced'
  | 'contrasts'
  | 'echoes'
  | 'derived_from'
  | 'supports'
  | 'rejects'
  | 'resembles'
  | 'appears_in'
  | 'approved_by'
  | string;

export type TasteNodeType =
  | 'motif'
  | 'material'
  | 'lineage'
  | 'palette'
  | 'concept'
  | 'affect'
  | 'technique'
  | 'cultural_reference'
  | 'artist'
  | 'color_material'
  | 'archetype'
  | 'zine'
  | 'plate'
  | 'saved_asset'
  | 'approved_style'
  | 'rejected_characteristic'
  | string;

export interface TasteDecision {
  id: string;
  decision: string;
  timestamp?: number;
  ownerId?: string;
  createdAt?: number;
  updatedAt?: number;
  schemaVersion?: number;
  source?: string;
  approvalState?: ApprovalState;
  visibility?: PublicationVisibility;
  targetType?: string;
  targetId?: string;
  note?: string;
}

export type TasteGesture =
  | 'capture'
  | 'generate'
  | 'calibrate'
  | 'discover'
  | 'evolve';

export type TasteEventPolarity = 'positive' | 'negative' | 'neutral';

export type TasteEventOrigin =
  | 'user_confirmed'
  | 'user_rejected'
  | 'inferred_model'
  | 'archive_derived';

export type TasteEventChamber =
  | 'identity'
  | 'wardrobe'
  | 'zine'
  | 'edit'
  | 'specimen'
  | 'anchor'
  | 'scry'
  | 'darkroom'
  | 'tailor'
  | 'studio'
  | 'dossier'
  | 'idiolect'
  | 'continuum'
  | 'concordance'
  | 'pocket';

export type MimiLedgerKind = 'knowledge' | 'edition';

export type EpistemicOrigin =
  | 'user_declared'
  | 'retrieved_evidence'
  | 'model_generated';

export type EpistemicTier = EpistemicOrigin | 'user_ratified';

export type EpistemicClaimKind =
  | 'aesthetic_preference'
  | 'subjective_interpretation'
  | 'verifiable_evidence'
  | 'factual_claim';

export type SpineAuthorizationScope =
  | 'owner_only'
  | 'studio_context'
  | 'concordance_granted'
  | 'public_aperture';

export type SpineLifecycleState =
  | 'active'
  | 'superseded'
  | 'revoked'
  | 'archived';

export interface TasteEventRecord {
  id: string;
  ownerId: string;
  gesture: TasteGesture;
  polarity: TasteEventPolarity;
  origin: TasteEventOrigin;
  approvalState: 'proposed' | 'approved' | 'rejected' | 'applied' | 'archived';
  targetType: string;
  targetId: string;
  label: string;
  note: string;
  sourceChamber: TasteEventChamber;
  fragmentIds: string[];
  dimensionTags: string[];
  weight: number;
  schemaVersion: 1;
  canonicalRef?: string;
  epistemicOrigin?: EpistemicOrigin;
  claimKind?: EpistemicClaimKind;
  ratificationReceiptId?: string;
  sourceUri?: string;
  sourceDigest?: string;
  createdAt: number;
  updatedAt: number;
}

export type SemanticEmbeddingArtifactType =
  | 'zine'
  | 'pocket'
  | 'anchor'
  | 'decision'
  | 'finding'
  | 'query'
  | 'other';

export interface PersistedSemanticEmbedding {
  id: string;
  ownerId: string;
  textHash: string;
  normalizedText: string;
  artifactType: SemanticEmbeddingArtifactType;
  artifactId: string;
  model: string;
  source: 'gemini_neural';
  dimensions: 64;
  values: number[];
  schemaVersion: 1;
  embeddingSpaceId?: string;
  isDeterministicFallback?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface TasteEdge {
  id: string;
  source?: string;
  target?: string;
  sourceNodeId: string;
  targetNodeId: string;
  sourceRef?: string;
  targetRef?: string;
  sourceVersion?: string;
  targetVersion?: string;
  weight?: number;
  ownerId?: string;
  createdAt?: number;
  updatedAt?: number;
  schemaVersion?: number;
  approvalState?: ApprovalState;
  visibility?: PublicationVisibility;
  epistemicOrigin?: EpistemicOrigin;
  claimKind?: EpistemicClaimKind;
  ratificationReceiptId?: string;
  authorizationScope?: SpineAuthorizationScope;
  lifecycleState?: SpineLifecycleState;
  relation: TasteEdgeRelation;
  rationale?: string;
}

export type TasteSemanticRing = 'core' | 'artifacts' | 'references' | 'boundary';

export type TasteSourceChamber =
  | 'identity'
  | 'wardrobe'
  | 'zine'
  | 'edit'
  | 'specimen'
  | 'anchor'
  | 'scry'
  | 'darkroom'
  | 'tailor'
  | 'dossier'
  | 'idiolect'
  | 'studio'
  | 'continuum'
  | 'concordance'
  | 'pocket';

export interface TasteWeightBreakdown {
  explicitApproval: number; // 0-40
  crossChamberRecurrence: number; // 0-35
  dossierAlignment: number; // 0-25
  total: number; // 0-100
}

export interface TasteNode {
  id: string;
  label: string;
  category?: string;
  ownerId?: string;
  createdAt?: number;
  updatedAt?: number;
  schemaVersion?: number;
  source: string;
  approvalState?: ApprovalState;
  visibility?: PublicationVisibility;
  nodeType: TasteNodeType;
  subtitle?: string;
  description?: string;
  colorHex?: string;
  provenanceNote?: string;
  weight?: number;
  linkedEntityId?: string;
  thumbnailUrl?: string;
  sourceChamber?: TasteSourceChamber;
  accessionCode?: string;
  semanticRing?: TasteSemanticRing;
  weightBreakdown?: TasteWeightBreakdown;
  canonicalRef?: string;
  ledger?: MimiLedgerKind;
  version?: string;
  epistemicOrigin?: EpistemicOrigin;
  claimKind?: EpistemicClaimKind;
  authorizationScope?: SpineAuthorizationScope;
  lifecycleState?: SpineLifecycleState;
}

export type SavePersistenceState =
  | 'unsaved'
  | 'saving'
  | 'saved_local'
  | 'saved_cloud'
  | 'save_error';

export type EditorialProofState = 'draft' | 'anchored' | 'approved';

export interface TasteProfileVersion {
  id: string;
  ownerId: string;
  createdAt: number;
  updatedAt: number;
  schemaVersion: number;
  source: string;
  approvalState: ApprovalState;
  proofState?: EditorialProofState;
  saveState?: SavePersistenceState;
  proofCode?: string;
  anchoredAt?: number;
  approvedAt?: number;
  plateId?: string;
  plateTitle?: string;
  visibility: PublicationVisibility;
  versionNumber: number;
  label: string;
  calibration: TailorCalibrationInput;
  styleDna: StyleDNA;
  manifestationImageUrl: string;
  manifestationPrompt?: string;
  parentVersionId?: string | null;
}

export type DossierBoundaryCategory =
  | 'not_me'
  | 'strict_exclusion'
  | 'project_only'
  | 'core_identity';

export interface DossierBoundaryItem {
  id: string;
  category: DossierBoundaryCategory;
  rule: string;
  rationale?: string;
  createdAt: number;
}

export interface DossierDialecticItem {
  id: string;
  poleA: string;
  poleB: string;
  balance: number; // 0 to 100
  notes: string;
  status: 'active' | 'resolved' | 'emergent';
  idiomaticSynthesis?: string;
  idiomCue?: string;
  evidenceSources?: string[];
  origin?: 'account' | 'user' | 'jsonld';
}

export interface DossierEmergentInference {
  id: string;
  category: 'identity' | 'idiolect' | 'aesthetic' | 'dialectical' | 'behavioral' | 'semantic';
  title: string;
  insight: string;
  inferenceBasis: string;
  grounding: 'declared' | 'corroborated' | 'inferred';
  evidenceSources: string[];
  sourceOrigin: 'account' | 'idiolect' | 'jsonld';
  directiveHint?: string;
}

export interface DossierIdiomaticSynthesis {
  id: string;
  title: string;
  poleA: string;
  poleB: string;
  balance: number; // 0 to 100
  synthesis: string;
  idiomSignature: string;
  evidenceSources: string[];
  grounding: 'declared' | 'corroborated' | 'inferred';
  sourceOrigin: 'account' | 'idiolect' | 'jsonld';
}

export interface DossierJsonLdSource {
  id: string;
  label: string;
  importedAt: number;
  nodeCount: number;
  entityTypes: string[];
  extractedSummary: string;
  rawJson: string;
}

export interface DossierIdentitySummary {
  displayName: string;
  handle: string;
  email?: string;
  processingMode?: string;
  currentSeason?: string;
  coreNeed?: string;
  inspirations?: string;
  keywords: string[];
  archetypes: string[];
  knowsAbout: string[];
  sameAs: string[];
  alternateNames: string[];
  celestialSummary?: string;
  activeZineTitles: string[];
  topMaterials: string[];
}

export interface DossierCulturalLineageItem {
  name: string;
  attribution: string;
  era: string;
  whyItMatters?: string;
}

export interface DossierMotifItem {
  motif: string;
  significance: string;
  count: number;
  status: 'approved' | 'exploring' | 'retired';
}

export interface DossierProvenanceLinkItem {
  sourceId: string;
  title: string;
  type:
    | 'specimen'
    | 'pocket_item'
    | 'zine'
    | 'anchor'
    | 'wardrobe'
    | 'look'
    | 'edit'
    | 'identity'
    | 'scry'
    | 'darkroom';
  intent: 'identity' | 'interest' | 'project' | 'rejection';
  note: string;
  thumbnailUrl?: string;
  accessionCode?: string;
  sourceChamber?: string;
}

export interface DossierReusableDirectiveItem {
  id: string;
  title: string;
  promptBlock: string;
  medium: 'editorial' | 'image' | 'spatial' | 'narrative';
}

export type DossierPortraitSource =
  | 'identity_vault'
  | 'profile_photo'
  | 'latest_zine'
  | 'monogram';

export interface DossierPortraitOption {
  id: string;
  source: DossierPortraitSource;
  label: string;
  url: string;
  provenance: string;
}

export interface DossierDriftAlert {
  id: string;
  title: string;
  detail: string;
  sourceChamber: string;
  suggestedAction: 'promote_to_core' | 'mark_project_only' | 'mark_not_me';
  resolved?: boolean;
}

export interface DossierAccountAudit {
  lastReconciledAt: number;
  totalArtifactsAnalyzed: number;
  chamberCounts: Record<string, number>;
  coverageScore: number;
  proposedCount: number;
  driftAlerts: DossierDriftAlert[];
}

export interface DossierCurrentBuildSnapshot {
  capturedAt: number;
  tailorV2?: {
    auraAmbientIdentity?: string;
    auraAtmosphere?: string;
    auraPerceptualIntention?: string;
    auraTensions?: string[];
    auraConceptualAssociations?: string[];
    whatBreaksAura?: string[];
    sensoryLanguage?: string;
    perceptualGrammar?: string;
    narrativeIntelligence?: string;
    influencePreset?: TailorInfluencePreset;
    creativeLawsCount: number;
    statementsCount: number;
  };
  brandLikeness?: {
    houseName?: string;
    houseThesis?: string;
    culturalPositioning?: string;
    authorityPosture?: string;
    sensoryLanguage?: string;
    perceptualGrammar?: string;
    narrativeIntelligence?: string;
    brandAuraAmbient?: string;
    elasticityPreset?: TailorInfluencePreset;
    conditioningEnabled: boolean;
    applyBrandKitAssets: boolean;
  };
  chromaticThemes: Array<{
    id: string;
    name: string;
    isActive?: boolean;
    adherenceMode?: ChromaticAdherenceMode;
    swatches: string[];
  }>;
  foundry?: {
    presetCount: number;
    customMotifCount: number;
    activePresetId: string;
    activePresetName: string;
    archetype: string;
    surfaceTreatment: string;
    typographyStyle: string;
    houseName?: string;
    publicHandle?: string;
    backgroundHex: string;
    inkHex: string;
    accentHex: string;
    isCustomized: boolean;
    previewSvgUri?: string;
  };
  loom?: {
    doctrineCount: number;
    campaignCount: number;
    deliverableCount: number;
    activeDoctrineName?: string;
    activeDoctrineThesis?: string;
    latestCampaignTitle?: string;
    latestCampaignStatus?: string;
    hasUserAuthoredRecords: boolean;
  };
}

export interface AestheticDossierRecord {
  id: string;
  ownerId: string;
  version: number;
  versionLabel: string;
  updatedAt: number;
  portraitUrl?: string;
  portraitSource?: DossierPortraitSource;
  availablePortraits?: DossierPortraitOption[];
  accountAudit?: DossierAccountAudit;
  statement: string;
  dimensions: {
    formal: {
      palette: { hex: string; name: string; role: string }[];
      textures: string[];
      composition: { rule: string; ratio: string; typography: string };
      contrast: number; // 0-100
      warmth: number; // 0-100
      saturation: number; // 0-100
    };
    atmospheric: {
      temperature: 'arctic' | 'cool' | 'temperate' | 'warm' | 'feverish';
      tension: number; // 0-100
      theatricality: number; // 0-100
      softness: number; // 0-100
      keywords: string[];
    };
    cultural: {
      lineages: DossierCulturalLineageItem[];
      cinemaMusicCitations: string[];
    };
    symbolic: {
      motifs: DossierMotifItem[];
      metaphors: string[];
    };
  };
  dialectics: DossierDialecticItem[];
  boundaries: DossierBoundaryItem[];
  provenanceLinks: DossierProvenanceLinkItem[];
  reusableDirectives: DossierReusableDirectiveItem[];
  notes?: string;
  linguisticSignature?: LinguisticSignatureRecord;
  identitySummary?: DossierIdentitySummary;
  emergentInferences?: DossierEmergentInference[];
  idiomaticSyntheses?: DossierIdiomaticSynthesis[];
  jsonLdSources?: DossierJsonLdSource[];
  currentBuildSnapshot?: DossierCurrentBuildSnapshot;
}

export interface StylometryMetrics {
  totalTokens: number;
  uniqueTokens: number;
  typeTokenRatio: number; // 0.0 - 1.0 (Vocabulary diversity)
  averageSentenceLength: number; // Words per sentence
  sentenceLengthVariance: number; // Cadence volatility
  subordinationIndex: number; // Proportion of dependent clauses / qualifiers
  punctuationCadence: {
    dashesPer1k: number;
    semicolonsPer1k: number;
    parenthesesPer1k: number;
    colonsPer1k: number;
  };
  hedgingDensity: number; // Frequency of epistemic qualifiers ("perhaps", "somewhat", etc.)
  nominalRatio: number; // Noun-to-verb ratio (informational vs narrative stance)
}

export interface IdiolectEvidenceQuote {
  sampleId: string;
  excerpt: string;
  charRange?: [number, number];
  sourceTitle?: string;
  modality?: 'writing' | 'speech';
}

export interface IdiolectObservation {
  id: string;
  category: 'lexical' | 'syntactic' | 'pragmatic' | 'discursive' | 'temporal';
  claim: string;
  explanation: string;
  evidenceQuotes: IdiolectEvidenceQuote[];
  confidence: number; // 0.0 - 1.0
  userApproved?: boolean;
}

export interface LinguisticRefractionAnnotation {
  term: string;
  annotationType: 'qualifier' | 'pivot' | 'metaphor' | 'disfluency' | 'cadence';
  explanation: string;
}

export interface LinguisticRefractionItem {
  id: string;
  sampleId: string;
  originalText: string;
  structuralAnnotations: LinguisticRefractionAnnotation[];
  statedIntent: string;
  refractedTranslation: string;
  intendedAudience: string;
}

export interface LinguisticCorpusSample {
  id: string;
  title: string;
  text: string;
  modality: 'speech' | 'writing';
  source: 'journal' | 'studio' | 'calibration' | 'pasted' | 'memo' | 'zine';
  createdAt: number;
  wordCount: number;
  consented: boolean;
  transcriptionType?: 'verbatim' | 'editorial' | 'none';
  zineId?: string;
  zineTitle?: string;
}

export interface LinguisticSignatureRecord {
  id: string;
  userId: string;
  version: number;
  updatedAt: number;
  status: 'draft' | 'reviewed';
  corpus: {
    sampleCount: number;
    totalTokens: number;
    modalities: ('speech' | 'writing')[];
    sampleIds: string[];
    samples?: LinguisticCorpusSample[];
  };
  metrics: StylometryMetrics;
  semanticClusters: Array<{
    theme: string;
    sampleIds: string[];
    sampleExcerpts: string[];
  }>;
  observations: IdiolectObservation[];
  refractions: LinguisticRefractionItem[];
  approvedDirectives: string[];
}

export interface VisualDirective {
  id?: string;
  directive?: string;
  numberCode: string;
  label?: string;
  title: string;
  category: string;
  directiveQuote: string;
  sourceLabel?: string;
  sourceUri?: string;
  scrySignal?: string;
  isHighlighted?: boolean;
}

export type ScryDiscoveryMode = 'Direct Search' | 'Visual Similarity' | 'Historical Lineage' | 'Contrast Discovery' | 'Shadow Memory' | 'Curiosity Exploration';
export type ReferenceRole = 'identity' | 'insert' | 'generate' | 'narrative' | 'aesthetic' | 'treatment' | 'citation';
export type ReferenceScope = 'zine' | 'plate';
export type ReferenceApplicationTarget = 'image' | 'text' | 'both';

export interface SpecimenAffiliateMeta {
  merchant?: string;
  affiliateUrl?: string;
  disclosure?: string;
  priceDisplay?: string;
  currency?: string;
}

export interface InlineReferenceVisibility {
  showInlineInZine: boolean;
  showOutboundProductLink: boolean;
}

export interface ZineReferenceSnapshot {
  id: string;
  specimenId?: string;
  starTag: string;
  title: string;
  category?: string;
  sourceType: 'wardrobe' | 'edit' | 'cabinet';
  imageUrl?: string;
  paletteHex?: string[];
  materialNotes?: string;
  conceptualBrief?: string;
  applicationTarget: ReferenceApplicationTarget;
  directive?: string;
  ledger?: CryptographicLedgerRecord;
  visibility: InlineReferenceVisibility;
  productUrl?: string;
  affiliateMeta?: SpecimenAffiliateMeta;
}

export interface ReferenceBinding {
  // Set only by explicit Pocket confirmation; attachment alone is not a visual grant.
  pocketSource?: { ownerId: string; savedAt: number; contentDigest: string };
  id: string;
  sourceObjectId: string;
  sourceType: 'doll' | 'specimen' | 'treatment';
  objectName: string;
  previewUrl?: string;
  roles: ReferenceRole[];
  scope: ReferenceScope;
  influenceStrength: number;
  userInstruction: string;
  dollRecord?: DollRecord;
  starTag?: string;
  originSourceType?: 'wardrobe' | 'edit' | 'cabinet';
  applicationTarget?: ReferenceApplicationTarget;
  directive?: string;
  category?: string;
  paletteHex?: string[];
  materialNotes?: string;
  conceptualBrief?: string;
  productUrl?: string;
  affiliateMeta?: SpecimenAffiliateMeta;
  ledger?: CryptographicLedgerRecord;
  visibility?: InlineReferenceVisibility;
}
export interface TaskIntelligenceItem { id: string; label: string; category: string; completed: boolean }
export interface SonicDecouplingResult { transcript: string; tacticalManual: string; sourceName: string; timestamp: number }
export interface ImageReadingReport {
  observedVisualFacts: { subjectMatter: string; compositionAndFraming: string; lightingAndContrast: string; dominantColors: string[]; textureAndMedium: string; typographyOrSymbols: string };
  interpretiveHypotheses: { symbolicReading: string; historicalEchoes: string; curatorialTension: string; confidenceNote: string };
  extractedAesthetic?: ExtractedAesthetic;
}

// ---------------------------------------------------------------------------
// Cognitive Sequence & Semantic Memory Contracts
// ---------------------------------------------------------------------------

export type CognitivePhase = 'create' | 'reflect' | 'refine' | 'signature' | 'observe' | 'system';

export type SystemEra = 'genesis' | 'editorial' | 'ethereal';

export type UserDecisionStatus = 'pending' | 'approved' | 'rejected' | 'edited';

export interface Artifact {
  id: string;
  ownerId: string;
  kind: 'reference' | 'composition' | 'plate' | 'voice_memo' | 'extract' | 'pocket_item';
  sourceRefs: string[];
  storagePath?: string;
  rights: 'owned' | 'curated' | 'public_domain';
  visibility: 'private' | 'shared' | 'published';
  permissions: {
    canAnalyze: boolean;
    canGenerate: boolean;
    canShare: boolean;
    canPublish: boolean;
  };
  metadata: Record<string, unknown>;
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface InterpretationHypothesis {
  id: string;
  motif: string;
  semioticAxis: string;
  confidenceScore: number;
  evidenceArtifactRefs: string[];
  notes: string;
}

export interface Interpretation {
  id: string;
  ownerId: string;
  artifactRefs: string[];
  modelVersion: string;
  promptVersion: string;
  evidenceRefs: string[];
  hypotheses: InterpretationHypothesis[];
  confidenceNotes: string;
  userDecision: UserDecisionStatus;
  editedMotifText?: string;
  createdAt: string;
  updatedAt: string;
}

export interface EmbeddingRecord {
  id: string;
  artifactId: string;
  ownerId: string;
  modality: 'text' | 'image' | 'multimodal';
  modelId: string;
  modelVersion: string;
  dimensions: number;
  vectorIndexRef: string;
  contentHash: string;
  createdAt: string;
  deletedAt?: string;
}

export interface Publication {
  id: string;
  ownerId: string;
  approvedArtifactRefs: string[];
  approvedInterpretationRefs: string[];
  publicPayload: {
    title: string;
    description: string;
    curatorNotes?: string;
    plates: unknown[];
    geoJsonLd?: Record<string, unknown>;
  };
  visibility: 'private' | 'unlisted' | 'public';
  revision: number;
  publishedAt?: string;
}

// ---------------------------------------------------------------------------
// The Edit (Chamber 10) Publishing & Commerce Contracts
// ---------------------------------------------------------------------------

export type EditReportStatus = 'draft' | 'review' | 'approved' | 'published';

export type EditLayoutTemplate =
  | 'field_review'
  | 'capsule_lookbook'
  | 'comparison_matrix'
  | 'citation_slip';

export interface EditReportMotif {
  id: string;
  label: string;
  confidenceBand: 'established' | 'emergent' | 'speculative';
  evidenceArtifactIds: string[];
  editorialCommentary: string;
}

export interface EditRecommendation {
  id: string;
  action: string;
  rationale: string;
  category: 'styling' | 'procurement' | 'content' | 'positioning';
  evidenceArtifactIds: string[];
}

export interface ProductMention {
  productId?: string;
  productTitle: string;
  brandOrMaker: string;
  observedFacts: string[];
  curatorialOpinion: string;
  affiliateDisclosure?: string;
  sourceUrl?: string;
  imageUrl?: string;
  provenancePhotos?: Array<{ role: string; url: string; label?: string }>;
  starTag?: string;
  wearCount?: number;
  purchasePrice?: number;
  costPerWear?: number;
  fiber?: string;
  weight?: string;
  season?: string;
  care?: string;
  silhouette?: string;
  condition?: string;
  category?: string;
  embedArchetype?: string;
  ownershipLabel?: string;
  embedHighlights?: Array<{ label: string; value: string }>;
}

export interface EditReport {
  id: string;
  ownerId: string;
  sourceSnapshotIds: string[];
  title: string;
  subtitle?: string;
  inquiryQuestion: string;
  editorialThesis: string;
  motifs: EditReportMotif[];
  tensions: string[];
  recommendations: EditRecommendation[];
  productMentions: ProductMention[];
  status: EditReportStatus;
  visibility: 'private' | 'unlisted' | 'public';
  layoutTemplate?: EditLayoutTemplate;
  editorialMode?: 'independent_critique' | 'commissioned_editorial' | 'opt_in_research';
  embedToken?: string;
  /** Addressable Studio @handle for this Curatorial Edit */
  alias?: string;
  aestheticTags?: string[];
  /** Canonical Wardrobe item memberships (ID + version + role — never duplicates Wardrobe records) */
  members?: EditCuratorialMember[];
  /** Curatorial relationships linking items inside this Edit (only approved relationships steer Studio generation) */
  relationships?: EditCuratorialRelationship[];
  version: number;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Wardrobe / Personal Fashion Intelligence System (Chamber 05) Contracts
// ---------------------------------------------------------------------------

export type WardrobeCategory =
  | 'Outerwear'
  | 'Tailoring'
  | 'Tops'
  | 'Bottoms'
  | 'Footwear'
  | 'Objects & Accessories';

export type WardrobeOwnershipStatus =
  | 'owned'
  | 'considering'
  | 'borrowed'
  | 'loaned'
  | 'gifted'
  | 'archived'
  | 'wishlist';

export type GarmentCondition =
  | 'Pristine'
  | 'Excellent'
  | 'Good'
  | 'Patina / Worn-In'
  | 'Repaired';

export type ObservationCategory =
  | 'Material'
  | 'Fit'
  | 'Wear'
  | 'Value'
  | 'Critique';

export type ClaimProvenanceState =
  | 'documented'
  | 'personal_observation'
  | 'brand_reported'
  | 'unverified';

export interface GarmentObservation {
  id: string;
  garmentId: string;
  category: ObservationCategory;
  note: string;
  provenance: ClaimProvenanceState;
  createdAt: string;
  context?: string;
}

export interface GarmentWearEvent {
  id: string;
  garmentId: string;
  date: string;
  occasion: string;
  durationHours?: number;
  notes?: string;
}

export interface GarmentClaimRecord {
  id: string;
  signal: string;
  statement: string;
  provenance: ClaimProvenanceState;
  evidenceNote?: string;
}

export type GarmentImageRole =
  | 'front'
  | 'back'
  | 'detail'
  | 'material'
  | 'label'
  | 'on_body'
  | 'main'
  | 'fit'
  | 'editorial';

export interface GarmentImageDossierItem {
  id: string;
  role: GarmentImageRole;
  url: string;
  caption?: string;
  label?: string;
  isFactualSource?: boolean; // false if placeholder / decorative
  isPrimary?: boolean;
  provenanceType?: string | string[];
  fallbackSource?: 'custom' | 'omni_default' | 'user_evidence';
  sourceUrl?: string;
  credit?: string;
  rightsStatus?: string;
  assetRef?: string;
  captureDate?: string;
}

export interface WardrobeItem {
  bookmarked?: boolean;
  id: string;
  specimenCode?: string;
  starTag?: string;
  title: string;
  category: WardrobeCategory;
  brandOrMaker: string;
  status: WardrobeOwnershipStatus;
  condition?: GarmentCondition;
  imageUrl: string;
  images?: GarmentImageDossierItem[];
  assetDataUrl?: string;
  assetName?: string;
  assetMimeType?: string;
  ledger?: CryptographicLedgerRecord;
  materials: string;
  silhouette: string;
  fiber?: string;
  weight?: string;
  care?: string;
  season?: string[] | string;
  color: string;
  purchasePrice?: number;
  wearCount: number;
  repairCount?: number;
  yearsInUse?: number;
  sourceUrl?: string;
  affiliateUrl?: string;
  stylingNotes?: string;
  provenance?: string;
  makerProvenanceNotes?: string;
  provenanceType?: string | string[];
  isDemoRecord?: boolean;
  placeholderStatus?: 'custom' | 'omni_default' | 'user_evidence' | 'pending_photo';
  lookIds?: string[];
  observations?: GarmentObservation[];
  wearEvents?: GarmentWearEvent[];
  claims?: GarmentClaimRecord[];
  sourcingHistory?: {
    consideredAt?: string;
    acquiredAt?: string;
    sourceChannel?: string;
    receiptVerified?: boolean;
  };
  scope?: 'personal' | 'editorial_project' | 'client_brief';
  clientName?: string;
  /** Cross-chamber Material Passport & Addressable Specimen extensions */
  ownerId?: string;
  aliases?: string[];
  materialPassport?: WardrobeMaterialPassport;
  userCommentary?: string;
  aestheticTags?: string[];
  semioticRefs?: string[];
  researchRefs?: string[];
  visibility?: 'private' | 'public';
  generationAuthorized?: boolean;
  publicationAuthorized?: boolean;
  version?: number;
  createdAt: string;
  updatedAt: string;
}

export interface WardrobeLook {
  id: string;
  title: string;
  occasion?: string;
  season?: string;
  itemIds: string[];
  stylingNotes?: string;
  createdAt: string;
  starTag?: string;
}

export interface WardrobeCapsule {
  id: string;
  starTag?: string;
  title: string;
  theme: string;
  purpose?: 'occasion' | 'creative_project' | 'client_brief';
  visibility?: 'private' | 'collaborative' | 'studio_export';
  clientScope?: string;
  scope?: string;
  clientName?: string;
  itemIds: string[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Unified Plate Generation & @ Specimen Reference Contracts (MIMI-PLATE-003)
// ---------------------------------------------------------------------------

export type SpecimenKind =
  | 'character'
  | 'garment'
  | 'object'
  | 'place'
  | 'palette'
  | 'texture'
  | 'concept'
  | 'artwork';

export type SpecimenSourceChamber = 'cabinet' | 'wardrobe' | 'pocket' | 'upload';

export interface Specimen {
  id: string;
  userId: string;
  handle: string;
  displayName: string;
  kind: SpecimenKind;
  sourceChamber: SpecimenSourceChamber;
  summary: string;
  visualDescriptors: string[];
  styleTags: string[];
  palette: string[];
  referenceImages: Array<{
    id: string;
    url: string;
    caption?: string;
    isPrimary: boolean;
  }>;
  visibility: 'private' | 'clique' | 'public';
  allowInGeneration: boolean;
  createdAt: string;
  updatedAt: string;
}

export type VisualImageRole =
  | 'factual_source'
  | 'decorative_fallback'
  | 'specimen_reference'
  | 'lineage_anchor';

export type VisualOperation =
  | 'ingest'
  | 'scry'
  | 'treatment'
  | 'interlude';

export type VisualFidelity =
  | 'verbatim'
  | 'stylized'
  | 'conceptual';

export type VisualPreset =
  | 'the_relic'
  | 'the_institution'
  | 'the_specimen'
  | null;

export interface VisualIntentionContract {
  imageRole?: VisualImageRole;
  operation?: VisualOperation;
  fidelity?: VisualFidelity;
  exclusions?: string[];
  preset?: VisualPreset;
  isFactualSource?: boolean;
  sourceHash?: string;
  promptHash?: string;
  provenanceVerified?: boolean;
}

export interface ImagePerformanceMetrics {
  latencyMs?: number;
  cacheHit?: boolean;
  retryCount?: number;
  errorReason?: string;
  provenanceVerified?: boolean;
  sourceHash?: string;
  promptHash?: string;
}

export type PlateReferenceUsage = 'text' | 'image' | 'style';
export type PlateReferenceStrength = 'subtle' | 'balanced' | 'strong';
export type TranslationMode = 'reproduction' | 'translation' | 'interpretation';
export type VisualReferenceRole =
  | 'character'
  | 'image'
  | 'object'
  | 'garment'
  | 'material'
  | 'brand'
  | 'composition'
  | 'style'
  | 'palette'
  | 'editorial';
export type AscensionReferenceCategory =
  | 'visual'
  | 'material'
  | 'conceptual'
  | 'chromatic'
  | 'compositional'
  | 'identity';

export interface PlateReference {
  specimenId: string;
  handle: string;
  displayName?: string;
  kind?: SpecimenKind;
  sourceChamber?: SpecimenSourceChamber;
  sourceCollection?: string;
  sourceRevision?: string | number;
  assetId?: string;
  thumbnailUrl?: string;
  usage: PlateReferenceUsage[];
  strength: PlateReferenceStrength;
  translationRole?: VisualReferenceRole;
  roleAssignmentOrigin?: 'explicit' | 'suggested';
  referenceCategory?: AscensionReferenceCategory;
  activeForGeneration?: boolean;
  preserveDirectives?: string[];
  excludeDirectives?: string[];
  allowGeneration?: boolean;
  allowPublication?: boolean;
  visibility?: 'private' | 'unlisted' | 'public';
  intention?: VisualIntentionContract;
}

export interface ResolvedReference {
  specimenId: string;
  handle: string;
  displayName: string;
  kind: SpecimenKind;
  sourceChamber: SpecimenSourceChamber;
  sourceCollection?: string;
  usage: PlateReferenceUsage[];
  strength: PlateReferenceStrength;
  translationRole?: VisualReferenceRole;
  referenceCategory?: AscensionReferenceCategory;
  compiledTextDirective: string;
  compiledImageDirective: string;
  compiledStyleDirective: string;
  primaryImageUrl?: string;
  hasRealVisualMedia?: boolean;
  allowGeneration?: boolean;
  allowPublication?: boolean;
  visibility?: 'private' | 'unlisted' | 'public';
  intention?: VisualIntentionContract;
}

export type RegenerationScope = 'plate' | 'insights' | 'references';
export type NoveltyThreshold = 'low' | 'medium' | 'high';

export interface PlateTextRevision {
  id: string;
  plateId: string;
  prompt: string;
  references: PlateReference[];
  scryTags?: string[];
  scope: RegenerationScope;
  novelty: NoveltyThreshold;
  preserveApprovedQuotes: boolean;
  generatedTitle: string;
  generatedSubhead?: string;
  generatedBody: string;
  semioticNotes: string[];
  citations: Array<{
    id: string;
    label: string;
    url?: string;
    sourceType: 'search' | 'specimen' | 'user_upload' | 'editorial';
  }>;
  status: 'candidate' | 'approved' | 'discarded';
  createdAt: string;
}

export interface PlateImageCandidate {
  id: string;
  plateId: string;
  prompt: string;
  references: PlateReference[];
  imageUrl: string;
  aspectRatio: string;
  status: 'candidate' | 'approved' | 'discarded';
  createdAt: string;
  translationMode?: TranslationMode;
  providerTranslationStatus?: string;
  model?: string;
  transmittedVisualRefIds?: string[];
  fallbackDisclosed?: boolean;
  fallbackNotice?: string;
  sourceAssetUrl?: string;
  lineage?: Record<string, any>;
  intention?: VisualIntentionContract;
  metrics?: ImagePerformanceMetrics;
}

export interface ZinePublication {
  id: string;
  zineId: string;
  revisionId?: string;
  slug: string;
  shareToken: string;
  canonicalUrl?: string;
  unlistedShareUrl?: string;
  visibility: PublicationVisibility;
  allowComments: boolean;
  allowDownloadPdf?: boolean;
  allowDownload?: boolean;
  allowEmbed?: boolean;
  allowSearchIndexing?: boolean;
  searchKeywords?: string[];
  publishedAt: string;
}

// ---------------------------------------------------------------------------
// Mimi Studio — Editorial Commentary System & Accession Architecture (V1)
// ---------------------------------------------------------------------------

export type AccessionRole = 'evidence' | 'inspiration' | 'subject' | 'cover_candidate';

export type AccessionSourceKind =
  | 'upload'
  | 'wardrobe'
  | 'thimble'
  | 'cabinet'
  | 'external_url';

export interface Accession {
  id: string;
  accessionCode: string; // e.g. ACC.001
  editorialId: string;
  title: string;
  subtitle?: string;
  sourceKind: AccessionSourceKind;
  assetId?: string;
  objectId?: string;
  starTag?: string;
  sourceUrl?: string;
  mediaUrl?: string;
  mediaData?: string;
  mimeType?: string;
  mediaType?: 'image' | 'video' | 'audio' | 'text' | 'link';
  role: AccessionRole;
  roles?: string[];
  targetPlateNumber?: number;
  targetSection?: 'cover' | 'act' | 'carousel' | 'semiotic' | 'conclusion';
  commentaryIds: string[];
  touchpointIds: string[];
  permissions: {
    analyze: boolean;
    publish: boolean;
    transform: boolean;
  };
  scope?: 'output' | 'project' | 'profile';
  provenance?: 'user-authored' | 'ai-generated';
  order: number;
  createdAt: string;
}

export type AccessionScope = 'output' | 'project' | 'profile';

export interface UnifiedAccession {
  id: string;
  source: {
    kind: 'upload' | 'pocket' | 'wardrobe' | 'link';
    sourceId?: string;
    mediaType: string;
    url?: string;
    dataUrl?: string;
  };
  roles: string[];
  title: string;
  context: string;
  commentary: {
    text: string;
    author: 'user' | 'ai_assisted' | 'ai_proposed';
  };
  touchpointIds: string[];
  anchorIds: string[];
  directives: {
    analysis: boolean;
    publication: boolean;
    treatments: boolean;
    targetPlates: string[];
    coverBehavior?: string;
  };
  scope: AccessionScope;
  provenance: 'user-authored' | 'ai-generated';
}

export interface DirectionBrief {
  thesis: string;
  visualLanguage: string;
  narrativePosition: string;
  materialPriorities: string[];
  proposedPlateRelationships: {
    plateNumber: number;
    role: string;
    directive: string;
  }[];
  unresolvedQuestions: string[];
  alignmentScore: number;
  alignmentReason: string;
  suggestedCorrections: string[];
}

export type SemioticTouchpointKind =
  | 'product'
  | 'brand'
  | 'material'
  | 'cultural'
  | 'symbolic'
  | 'source';

export type SemioticPillarTag = 'Materiality' | 'Desire' | 'Reference';

export interface SemioticTouchpoint {
  id: string;
  ownerId: string;
  subjectObjectId?: string;
  kind: SemioticTouchpointKind;
  categoryLabel?: string; // e.g. OBJECT / FASHION / ACCESSORY
  label: string;
  subtitle?: string;
  annotation?: string;
  pillarTags: SemioticPillarTag[];
  assetIds: string[];
  assetUrl?: string;
  assetDataUrl?: string;
  starTag?: string;
  ledger?: CryptographicLedgerRecord;
  links: {
    url: string;
    relation: 'source' | 'shop' | 'affiliate' | 'reference';
  }[];
  tags: string[];
  attribution?: string;
  commercialRelationship?:
    | 'independent'
    | 'owned'
    | 'gifted'
    | 'borrowed'
    | 'sponsored'
    | 'affiliate';
  commercialDisclosure?: string;
  confidence?: 'verified' | 'inferred' | 'symbolic';
  anchoredAccessionIds?: string[];
  anchoredPlateNumbers?: number[];
  createdAt: string;
}

export type CommentaryAuthorshipOrigin = 'user' | 'ai_assisted' | 'ai_proposed';

export interface CommentaryBlock {
  id: string;
  editorialId: string;
  text: string;
  origin: CommentaryAuthorshipOrigin;
  status: 'draft' | 'approved' | 'rejected';
  sourceAccessionIds: string[];
  sourceTouchpointIds: string[];
  createdAt: string;
}

export type EditorialPerspective =
  | 'personal'
  | 'critical'
  | 'educational'
  | 'promotional'
  | 'experimental';

export type EditorialIntent =
  | 'document'
  | 'critique'
  | 'recommend'
  | 'showcase'
  | 'collaborate';

export type EditorialDepth = 'caption' | 'commentary' | 'essay' | 'deep_think';

export interface EditorialPosition {
  subject: string;
  thesis: string;
  evidenceSummary?: string;
  perspective: EditorialPerspective;
  intent: EditorialIntent;
  editorialDepth: EditorialDepth;
}

export type CarouselPlateRole =
  | '01_threshold'
  | '02_observation'
  | '03_touchpoint'
  | '04_interpretation'
  | '05_conclusion';

export interface EditorialPlate {
  id: string;
  sequenceNumber: number;
  carouselRole: CarouselPlateRole;
  roleTitle: string;
  headline: string;
  bodyCopy: string;
  authorshipOrigin: CommentaryAuthorshipOrigin;
  accessionId?: string;
  touchpointIds: string[];
  imageUrl?: string;
}

export interface AccessionUsage {
  accessionId: string;
  accessionCode: string;
  title: string;
  role: AccessionRole;
  analyzed: boolean;
  placedInPlateIds: string[];
  derivativeAssetIds: string[];
  exclusionReason?: string;
  processingError?: string;
}

export interface DisclosureMetadata {
  relationshipType:
    | 'independent'
    | 'owned_garment'
    | 'gifted'
    | 'borrowed'
    | 'sponsored'
    | 'affiliate';
  disclosureStatement: string;
  requiresVisibleBanner: boolean;
}

export interface EditorialDocument {
  id: string;
  worktableCode: string; // e.g. WORKTABLE / 001
  authorId: string;
  title: string;
  subtitle?: string;
  thesis?: string;
  intent: 'personal' | 'critical' | 'educational' | 'commercial';
  position: EditorialPosition;
  cover?: {
    sourceAccessionId?: string;
    sourceAssetUrl?: string;
    isUserSelectedFacade: boolean;
  };
  accessions: Accession[];
  touchpoints: SemioticTouchpoint[];
  commentary: CommentaryBlock[];
  plates: EditorialPlate[];
  accessionUsage: AccessionUsage[];
  treatmentSetId?: string;
  treatmentIntensity?: number;
  contextSnapshotId?: string;
  disclosure: DisclosureMetadata;
  visibility: 'private' | 'clique' | 'public';
  status: 'draft' | 'review' | 'published';
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Mimi Motif Intelligence Pulse — October 27, 2026
// 01. The Cover Covenant · 02. The Worn Citation · 03. The Triplicate Slip
// ---------------------------------------------------------------------------

export type CoverCovenantMode =
  | 'visual_anchor'
  | 'narrative_premise'
  | 'literal_source'
  | 'presentation_only';

export interface CoverCovenantConfig {
  mode: CoverCovenantMode;
  facadeAssetId: string;
  facadeTitle: string;
  facadeImageUrl?: string;
  targetPlateIndices: number[]; // 0-indexed: [0, 2] => Plate 01, Plate 03
  allowDarkroomTransform?: boolean;
  darkroomTreatmentId?: string;
  authorDirective?: string;
}

export interface CoverCovenantPlateAllocation {
  plateIndex: number;
  plateCode: string;
  inheritsCoverDirection: boolean;
  appliedMode?: CoverCovenantMode;
  authorizedReferenceDirective?: string;
}

export interface CoverCovenantReceipt {
  registrationCode: string;
  mode: CoverCovenantMode;
  facadeAssetId: string;
  facadeTitle: string;
  facadeImageUrl?: string;
  targetPlateIndices: number[];
  outcome: 'influenced_composition' | 'appeared_directly' | 'presentation_only';
  plateAllocations: CoverCovenantPlateAllocation[];
  lifecycle: {
    plant: string;
    echo: string;
    mutate: string;
    reveal: string;
    callback: string;
  };
  verifiedAt: string;
}

export type TriplicateSlipPathway = 'to_lexicon' | 'to_acquire' | 'to_make';

export interface TriplicateSlipState {
  sourceId: string;
  starTag: string;
  title: string;
  activatedPathways: Record<TriplicateSlipPathway, boolean>;
  scryInquiryId?: string;
  scryQuery?: string;
  thimbleCandidateId?: string;
  thimbleStatus?: 'considering';
  studioSeedId?: string;
  studioDirective?: string;
  tailorMutated: boolean;
  signatureMutated: boolean;
  history: Array<{
    pathway: TriplicateSlipPathway;
    department: 'Scry' | 'Thimble' | 'Studio';
    timestamp: string;
    summary: string;
  }>;
}

export type WornCitationState = 'saved' | 'acquired' | 'worn';

export interface WornCitationSlip {
  citationCode: string;
  garmentId: string;
  garmentTitle: string;
  brandOrMaker: string;
  state: WornCitationState;
  wearCount: number;
  firsthandExperienceClaimed: boolean;
  archivalTagText: string;
  editorialClaimStatement: string;
  citedObservations: GarmentObservation[];
  lifecycle: {
    plant: string;
    echo: string;
    mutate: string;
    reveal: string;
    callback: string;
  };
}

export type ReferenceProvenanceKind = 'verified' | 'url_derived' | 'placeholder';

export interface ReferenceMediaItem {
  id: string;
  type: 'url_reference' | 'external_image';
  url: string;
  title: string;
  description?: string;
  thumbnailUrl?: string;
  domain: string;
  dateAdded: string;
  provenanceKind?: ReferenceProvenanceKind;
  metadataStatus?: 'verified_remote' | 'derived_url_slug' | 'extension_inferred' | 'placeholder_fallback' | 'derived_placeholder';
  thumbnailStatus?: 'verified_remote_image' | 'direct_image_url' | 'extension_inferred' | 'none_unverified';
  verifiedRemote?: boolean;
  provenanceNote?: string;
}

// ==========================================
// SHARED INTELLIGENCE & PLATE NARRATIVE TYPES
// ==========================================

export interface CoverAudioEmbed {
  provider: 'lyria' | 'suno' | 'ambient_stream';
  trackTitle: string;
  trackSubtitle?: string;
  streamUrl: string;
  artworkUrl?: string;
  ambientDescription: string;
  durationLabel?: string;
}

export interface CoverSpecimenAnchor {
  registryCode: string;
  specimenTitle: string;
  specimenOrigin: string;
}

export interface CoverTitleHierarchy {
  mainTitle: string;
  subtitle: string;
}

export interface CoverProvenanceTombstone {
  classificationCode: string; // e.g. "F29 / Z30.46 ~ The Case of the ICD-10s"
  caseCitation: string;
  accessionDate: string;
}

export interface CoverEmbedCode {
  iframeHtml: string;
  shareUrl: string;
}

export interface CoverCompositeMonograph {
  aspectRatio: '3:4' | 'US_Poster';
  headerWatermark: string; // e.g. "M I M I : : Y O U"
  coverMediaUrl: string;
  coverImagePrompt?: string;
  editorialTitleStyle?: EditorialTitleStyle;
  audioEmbed: CoverAudioEmbed;
  specimenAnchor: CoverSpecimenAnchor;
  titleHierarchy: CoverTitleHierarchy;
  provenanceTombstone: CoverProvenanceTombstone;
  issueNumeral: string; // e.g. "01"
  footerWatermark: string; // e.g. "M I M I : : Y O U"
  embedCode: CoverEmbedCode;
}

export interface PlateTactileLedger {
  primarySubstrate: string; // e.g. "Uncoated porcelain stock 300gsm"
  hardwareOrFinishes: string; // e.g. "Stepped cast bronze reveal joints"
  sensoryProperties: string[]; // e.g. ["porous travertine texture", "glacial acetic fixer aroma"]
}

export type EpistemicClaimLevel =
  | 'documented_fact'
  | 'analytical_inference'
  | 'speculative_interpretation';

export type SourceConfidenceLevel =
  | 'high'
  | 'moderate'
  | 'preliminary'
  | 'unverified_context';

export type ResearchRetrievalMethod =
  | 'search_grounding'
  | 'maps_grounding'
  | 'user_supplied_accession'
  | 'studio_anchor'
  | 'continuum_issue'
  | 'approved_commentary';

export type SourceRetrievalStatus =
  | 'retrieved'
  | 'user_provided'
  | 'contextual_only';

export type SourceVerificationDetail =
  | 'verified_grounding_uri'
  | 'user_supplied_with_excerpt'
  | 'user_supplied_reference_only'
  | 'contextual_tag_only';

export type ClaimSupportStatus =
  | 'supported'
  | 'inferred_from_sources'
  | 'contextual_unverified'
  | 'unsupported_downgraded'
  | 'exceeds_evidence_flagged';

export type InquiryScopeProfile =
  | 'narrow'
  | 'ambiguous'
  | 'interdisciplinary'
  | 'domain_specific'
  | 'evidence_poor';

export type EvidenceDensityLevel =
  | 'rich'
  | 'moderate'
  | 'sparse'
  | 'evidence_poor';

export interface ResearchSourceProvenance {
  sourceId: string;
  title: string;
  uri?: string;
  domain?: string;
  retrievalMethod: ResearchRetrievalMethod;
  retrievedAt: string;
  retrievalStatus?: SourceRetrievalStatus;
  verificationStatus: 'verified_external' | 'user_supplied' | 'studio_context';
  verificationDetail?: SourceVerificationDetail;
  excerptOrNote?: string;
}

export interface ResearchClaimRecord {
  claimId: string;
  statement: string;
  epistemicLevel: EpistemicClaimLevel;
  citationIds: string[];
  supportStatus?: ClaimSupportStatus;
  exceedsEvidence?: boolean;
  provenanceNote?: string;
}

export interface InformationStack {
  stackId: string;
  title: string;
  clusterId: string;
  claims: ResearchClaimRecord[];
  sources: ResearchSourceProvenance[];
  confidence: SourceConfidenceLevel;
  evidenceLimitations: string;
  relatedClusterIds: string[];
  instrumentApplications: {
    culturalAtlas?: string;
    semiotics?: string;
    editorialActs?: string;
    screenwriter?: string;
    conclusion?: string;
  };
}

export interface ConceptualRelationship {
  fromClusterId: string;
  toClusterId: string;
  relationType: 'reinforces' | 'contradicts' | 'historicizes' | 'refracts' | 'problematizes';
  tensionSummary: string;
  interpretiveOpportunity: string;
}

export interface EditorialBlueprint {
  editorialRegister: string;
  actCount: number;
  activeInstruments: Record<
    string,
    {
      status: 'active' | 'condensed' | 'omitted';
      rationale: string;
    }
  >;
  instrumentBriefs: {
    culturalAtlasFocus: string;
    semioticsFocus: string;
    actsArc: string[];
    screenwriterTension: string;
    conclusionMandate: string;
    carouselDistillationNote: string;
  };
  /** Persisted Universal Reference Compiler manifest for Continuum restoration */
  concordanceManifest?: ConcordanceManifestEntry[];
  /** Pre-generation Editorial Thesis & post-generation Relevance Validation */
  editorialThesis?: EditorialThesis;
  editorialValidation?: EditorialValidationReport;
}

export interface ZineResearchIntelligence {
  schemaVersion: '1.0.0';
  packetId: string;
  generatedAt: string;
  synthesisMode: 'ai_grounded' | 'ai_ungrounded' | 'deterministic_studio';
  inquiryProfile?: InquiryScopeProfile;
  evidenceDensity?: EvidenceDensityLevel;
  inquiryInterpretation: {
    cleanInquiry: string;
    primarySubject: string;
    editorialIntent: string;
    suppliedMaterialSummary: string;
    requestedOutputType: string;
  };
  knowledgeDomains: string[];
  researchPlan: {
    objective: string;
    retrievalQueries: string[];
  };
  sources: ResearchSourceProvenance[];
  axes: {
    yAxis: { high: string; low: string };
    xAxis: { high: string; low: string };
  };
  clusters: CulturalClusterSpec[];
  informationStacks: InformationStack[];
  relationships: ConceptualRelationship[];
  contradictionsAndOpenQuestions: string[];
  temporalDynamics: AestheticClockSpec;
  editorialSynthesis: string;
  blueprint: EditorialBlueprint;
}

export interface PlateGroundingCitation {
  sourceId: string;
  sourceTitle: string;
  citationText: string;
  pageOrUrl?: string;
  relation?: 'supports' | 'qualifies' | 'contextualizes';
  epistemicLevel?: EpistemicClaimLevel;
  verificationStatus?: 'verified_external' | 'user_supplied' | 'studio_context';
}

export interface PlateVisualDirection {
  prompt: string;
  aspectRatio: '3:4' | '1:1' | '16:9';
  lighting: string;
  filmStock: string;
  paletteSwatches?: string[];
}

export interface CulturalClusterSpec {
  clusterId: string;
  name: string;
  subtitle: string;
  definition: string;
  visualCodes: string[];
  beautyCodes: string;
  brandAnchors: string[];
  psychologicalDrivers: string;
  growthTrajectory:
    | 'baseline_armor'
    | 'spike_recurrence'
    | 'stable_cyclical'
    | 'upward_system'
    | 'compounding_resale'
    | 'mature_fragmenting'
    | string;
  citations: string[];
  domainAnchorsLabel?: string;
  formalSignalsLabel?: string;
  structuralDriversLabel?: string;
  epistemicConfidence?: SourceConfidenceLevel;
  evidenceLimitations?: string;
  stackIds?: string[];
}

export interface AestheticClockSpec {
  modelName: string;
  horizonSubtitle?: string;
  legacyLabel?: string;
  legacyBadge?: string;
  contemporaryLabel?: string;
  contemporaryBadge?: string;
  legacyClock: { cadence: string; trendDuration: string; gatekeepers: string; conversion: string };
  streamClock: { cadence: string; trendDuration: string; gatekeepers: string; conversion: string };
  keyShifts: string[];
}

export interface CulturalAtlasData {
  title: string;
  scope: string;
  editionLabel?: string;
  topologySubtitle?: string;
  provenanceMode?: 'ai_grounded' | 'ai_ungrounded' | 'deterministic_studio' | 'legacy';
  knowledgeDomains?: string[];
  signalDesign: string[];
  dimensions: {
    yAxis: { high: string; low: string };
    xAxis: { high: string; low: string };
  };
  clusters: CulturalClusterSpec[];
  aestheticClocks: AestheticClockSpec[];
  informationStacks?: InformationStack[];
  relationships?: ConceptualRelationship[];
  contradictionsAndOpenQuestions?: string[];
}

export interface SharedIntelligenceRecord {
  schema_version: '0.1.0';
  document_id: string;
  identity: {
    subject_id: string;
    handle: string;
    calibration_id: string;
  };
  sources: Array<{
    id: string;
    type: 'uploaded_document' | 'search_grounded' | 'historical_archive' | 'studio_specimen';
    title: string;
    url?: string;
    locator?: { kind: string; page?: number; section?: string };
    verification: 'verified_published' | 'user_supplied_unverified' | 'peer_reviewed';
  }>;
  claims: Array<{
    id: string;
    statement: string;
    kind: 'empirical_metric' | 'source_summary' | 'critical_dialectic' | 'aesthetic_hypothesis';
    evidence: Array<{
      source_id: string;
      locator?: Record<string, any>;
      relation: 'supports' | 'qualifies' | 'contradicts';
      verbatim_quote?: string;
    }>;
    confidence: 'verified_consensus' | 'source_attributed' | 'speculative_theory';
  }>;
  entities: Array<{
    id: string;
    type: 'cultural_cluster' | 'brand_anchor' | 'material_specimen' | 'aesthetic_lineage';
    label: string;
    aliases?: string[];
    attributes?: Record<string, any>;
    claim_ids?: string[];
  }>;
  relations: Array<{
    id: string;
    from: string;
    to: string;
    predicate: string;
    evidence_claim_ids?: string[];
  }>;
  taxonomies: Array<{
    id: string;
    label: string;
    dimensions: Array<{
      key: string;
      type: 'ordinal' | 'continuous' | 'categorical';
      labels: string[];
    }>;
    members: string[];
  }>;
  clocks: Array<{
    id: string;
    label: string;
    granularity: 'day' | 'week' | 'era' | 'season';
    states: string[];
    observations?: any[];
    methodology: string;
  }>;
  assets: Array<{
    id: string;
    type: 'image' | 'audio_score' | 'svg_plate' | 'document';
    role: 'cover' | 'act_still' | 'specimen_pedestal' | 'ambient_tone';
    uri: string | null;
    prompt?: string;
    dimensions?: string;
  }>;
  governance: {
    requires_review: boolean;
    sensitive_source_policy: string;
    third_party_identity_policy: string;
    fiction_separation: boolean;
  };
  lineage: {
    seed_trace: string;
    directive_ids: string[];
    parent_issue_id: string | null;
    derived_from?: string[];
  };
}

export interface FoundationalOverrideRecord {
  editionId: string;
  curatorUid?: string;
  title?: string;
  subtitle?: string;
  abstract?: string;
  conceptualThesis?: string;
  authorCredit?: string;
  oracular_mirror?: string;
  expanded_reflection?: string;
  structuralConclusion?: string;
  coverImageUrl?: string;
  disciplines?: string[];
  featured?: boolean;
  visibility?: PublicationVisibility;
  externalLinks?: Array<{
    label: string;
    url: string;
    kind?: 'website' | 'video' | 'audio' | 'archive';
  }>;
  updatedAt: number;
}

export interface FieldGuidePromotionRecord {
  editionId: string;
  sourceZineId: string;
  sourceOwnerId: string;
  title: string;
  subtitle?: string;
  abstract: string;
  conceptualThesis?: string;
  authorCredit?: string;
  userHandle: string;
  slug: string;
  tone: string;
  oracularMirror?: string;
  coverImageUrl?: string;
  disciplines: string[];
  curatorialNote?: string;
  featured: boolean;
  status: 'active' | 'removed';
  promotedByUid: string;
  promotedByHandle: string;
  promotedAt: number;
  updatedAt: number;
}

export interface StageCurationRecord {
  editionId: string;
  action: 'spotlight' | 'hidden';
  reason?: string;
  curatorUid: string;
  curatorHandle: string;
  updatedAt: number;
}

export interface CuratorTierGrantRecord {
  targetUid: string;
  targetHandle: string;
  tier: 'corps' | 'atelier' | 'patron';
  status: 'active' | 'revoked';
  expiresAt: number | null;
  reason: string;
  grantedByUid: string;
  grantedByHandle: string;
  grantedAt: number;
  updatedAt: number;
}

export interface EditorialDispatchRecord {
  dispatchId: string;
  kind: 'seasonal_reading' | 'curated_suite';
  title: string;
  summary: string;
  mandate: string;
  editionLabel: string;
  status: 'published' | 'archived';
  authorUid: string;
  authorHandle: string;
  publishedAt: number;
  updatedAt: number;
}

export interface CollectionDefinition {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  curatorialStatement: string;
  featuredEditionId?: string;
  editionIds: string[];
  referenceStapleIds: string[];
}

// ==========================================
// STUDIO TOOLBAR & INSTRUMENT DRAWER SCHEMA
// ==========================================

export type StudioEffortMode = 'lite' | 'normal' | 'deep';

export type StudioOutputType =
  | 'zine'
  | 'editorial'
  | 'dossier'
  | 'analysis'
  | 'image'
  | 'treatment'
  | 'scene'
  | 'json';

export type StudioGroundingSource = 'web' | 'cultural_news' | 'library' | 'mimi' | 'combined';

export type StudioResearchDepth = 'quick' | 'focused' | 'comprehensive';

export type StudioPrivacyLevel = 'private' | 'clique' | 'public';

export type StudioWritebackPolicy = 'approval_required' | 'manual_only';

export type StudioLensId =
  | 'taste'
  | 'semiotic'
  | 'biosemiotic'
  | 'obsidian_mirror'
  | 'cultural'
  | 'historical'
  | 'aesthetic'
  | 'shadow_memory'
  | 'editorial';

export interface StudioLensSelection {
  id: StudioLensId;
  weight: number; // 0.0 to 1.0
  mode?: BiosemioticMode;
}

export interface StudioSessionConfig {
  studio: {
    mode: StudioEffortMode;
    grounding: {
      enabled: boolean;
      sources: StudioGroundingSource[];
      researchDepth: StudioResearchDepth;
      requireCitations: boolean;
      useMaps?: boolean;
    };
    references: {
      anchors: string[];
      continuum: string[];
      specimens: string[];
      pocketItems: string[];
      media: string[];
      links: string[];
      addressTags: string[];
      topicTags: string[];
    };
    intelligence: {
      tailorDna: boolean;
      tailorWeight?: number;
      semioticCulturalCurrency?: 'contemporary' | 'balanced' | 'archival';
      semioticGuidanceCue?: string;
      tailorScope?: {
        prose: boolean;
        spark: boolean;
        plates: boolean;
      };
      brandLikeness?: boolean;
      brandHouseName?: string;
      linguisticSignature: boolean;
      tasteGraph: boolean;
      aestheticDossier: boolean;
      lenses: StudioLensSelection[];
      treatments: string[];
      paletteMateriality: boolean;
      visualGrammar: boolean;
    };
    generation: {
      outputType: StudioOutputType;
      protocolPreset: string | null;
      template: string | null;
      tone: ToneTag;
      driftLevel: number;
      creativeMode?: CreativeDirectionMode;
      compositionalIntent?: CompositionalIntentInput;
      gatewayPacket?: CompositionalGatewayPacket;
    };
    governance: {
      privacy: StudioPrivacyLevel;
      memoryWriteback: StudioWritebackPolicy;
      rawMode: boolean;
      publishApprovalRequired: boolean;
    };
  };
}

export interface BrandLikenessOverlayConfig {
  enabled: boolean;
  brandName?: string;
  brandThesis?: string;
  typographySystem?: string;
  primarySwatch?: string;
  accentSwatch?: string;
  houseRules?: string;
  /** Independent Brand Kit asset enforcement (logo, exact swatches, font family) */
  applyBrandKitAssets?: boolean;
  chromaticThemeRef?: ChromaticThemeReference | null;
  resolvedChromaticTheme?: CustomChromaticTheme | null;
  likenessConditioning?: TailorBrandLikenessConditioning;
}

export interface StudioInvocationRecord<TMedia = any> {
  sourceZineId?: string;
  text: string;
  mediaFiles: TMedia[];
  tone: ToneTag;
  brandLikeness: boolean;
  brandLikenessOverlay: BrandLikenessOverlayConfig | null;
  options: Record<string, any>;
}

export type StudioInstrumentCategoryId =
  | '01_reference_memory'
  | '02_aesthetic_intelligence'
  | '03_interpretive_lenses'
  | '04_editorial_generative'
  | '05_research_evidence'
  | '06_output_publication'
  | '07_governance_control';

export type StudioContextPanelKey =
  | 'anchors'
  | 'continuum'
  | 'specimens'
  | 'pocket'
  | 'media'
  | 'dna'
  | 'lens'
  | 'treatments'
  | 'grounding'
  | 'generation'
  | 'intent'
  | 'governance'
  | 'camera'
  | 'receipt'
  | 'approval';

export interface StudioInstrumentDefinition {
  id: string;
  category: StudioInstrumentCategoryId;
  categoryTitle: string;
  title: string;
  purpose: string;
  kind: 'context' | 'behavior' | 'output' | 'governance';
  panelKey: StudioContextPanelKey;
  quickAccess?: boolean;
}

export interface StudioProtocolPreset {
  id: string;
  name: string;
  subtitle: string;
  isBuiltin?: boolean;
  config: StudioSessionConfig['studio'];
  updatedAt: number;
}

export interface StudioPreflightCheck {
  id: string;
  label: string;
  status: 'ok' | 'warning' | 'blocked';
  detail: string;
}

export interface StudioPreflightReport {
  ready: boolean;
  warnings: string[];
  blockers: string[];
  checks: StudioPreflightCheck[];
  activeInstrumentCount: number;
  resolvedAddressTags: Array<{ raw: string; kind: string; id: string; label: string }>;
  resolvedTopicTags: string[];
}

export interface StudioSessionProvenance {
  compiledAt: number;
  effortMode: StudioEffortMode;
  outputType: StudioOutputType;
  privacy: StudioPrivacyLevel;
  groundingEnabled: boolean;
  groundingSources: StudioGroundingSource[];
  researchDepth: StudioResearchDepth;
  activeLenses: StudioLensSelection[];
  boundAnchorLabels: string[];
  boundSpecimenLabels: string[];
  linkedContinuumTitles: string[];
  activeTreatmentName: string | null;
  tailorDnaApplied: boolean;
  brandLikenessApplied?: boolean;
  brandHouseName?: string | null;
  calibrationMode?: 'raw' | 'neither' | 'personal_only' | 'brand_only' | 'dual';
  linguisticSignatureApplied: boolean;
  addressTags: string[];
  topicTags: string[];
  explicitUserTags?: string[];
  inferredSemanticTags?: string[];
  sonicDirectionSummary?: string;
  editorialLayoutSummary?: string;
  compositionalIntent?: CompositionalIntentInput;
  gatewayPacket?: CompositionalGatewayPacket;
  protocolPresetName: string | null;
  warnings: string[];
}

// ---------------------------------------------------------------------------
// Idiomatic Dialectical Synthesis Evolution (D3 Time-Series Model)
// ---------------------------------------------------------------------------

export interface DialecticEvolutionPoint {
  id: string;
  timestamp: number;
  dateLabel: string;
  versionLabel: string;
  balance: number; // 0 (Pole A) .. 50 (Equilibrium) .. 100 (Pole B)
  synthesis: string;
  idiomSignature: string;
  grounding: 'declared' | 'corroborated' | 'inferred';
  sourceLabel: string;
  sourceKind: 'snapshot' | 'jsonld' | 'zine' | 'idiolect' | 'live';
}

export interface DialecticEvolutionSeries {
  id: string;
  title: string;
  poleA: string;
  poleB: string;
  color: string;
  currentBalance: number;
  deltaFromOrigin: number;
  points: DialecticEvolutionPoint[];
}

// ---------------------------------------------------------------------------
// The Unratified Lexicon (Candidate Vocabulary Lifecycle)
// ---------------------------------------------------------------------------

export type LexiconAdoptionState =
  | 'encountered'
  | 'contextualized'
  | 'adopted'
  | 'applied';

export interface LexicalSourceRef {
  label: string;
  chamber: 'Obsidian Mirror' | 'Semiotics' | 'Scry' | 'Continuum' | 'Aesthetic Dossier' | 'External';
  uri?: string;
}

export interface LexicalFirstApprovedUse {
  zineId?: string;
  zineTitle: string;
  approvedAt: number;
  excerpt?: string;
}

export interface LexicalRecord {
  id: string;
  term: string;
  partOfSpeech?: string;
  /** Established encyclopedic / external meaning — never overwritten by personal usage */
  externalDefinition: string;
  /** Creator-developed Mimi studio meaning — coexists alongside externalDefinition */
  studioMeaning: string;
  sourceRefs: LexicalSourceRef[];
  adoptionState: LexiconAdoptionState;
  firstApprovedUse?: LexicalFirstApprovedUse;
  createdAt: number;
  updatedAt: number;
}

// ---------------------------------------------------------------------------
// The Sovereign Manuscript (Portable Creator-Owned Publication Package)
// ---------------------------------------------------------------------------

export type SovereignPresentationProfile =
  | 'archival_folio'
  | 'stark_monograph'
  | 'plaintext_reader';

export interface SovereignManuscriptAssetEntry {
  id: string;
  plateCode: string;
  role: 'cover' | 'plate' | 'specimen';
  uri: string;
  inclusion: 'included_embedded' | 'external_dependency';
  mimeType?: string;
}

export interface SovereignManuscriptExcludedItem {
  field: string;
  reason: string;
}

export interface SovereignManuscriptPrivacyAudit {
  passed: boolean;
  checkedAt: string;
  violations: string[];
  excludedCount: number;
}

export interface SovereignManuscriptPackage {
  schemaVersion: '1.0.0';
  packageFormat: 'mimi.sovereign.manuscript';
  exportedAt: string;
  editionIdentity: {
    editionId: string;
    slug: string;
    revisionNumber: number;
    provenanceCode: string;
    visibility: PublicationVisibility;
  };
  files: {
    'manifest.jsonld': Record<string, unknown>;
    'manuscript.json': {
      title: string;
      subtitle?: string;
      tone: string;
      archetypeIdentity?: string;
      statement?: string;
      plates: Array<{
        plateNumber: number;
        plateCode: string;
        headline: string;
        subhead?: string;
        bodyCopy: string;
        epistemicSummary?: string;
      }>;
      lexiconCallbacks?: Array<{
        term: string;
        studioMeaning: string;
        externalDefinition: string;
      }>;
      materialIndex?: MaterialIndexEntry[];
    };
    'presentation.json': {
      profile: SovereignPresentationProfile;
      typography: {
        displayFace: string;
        bodyFace: string;
        monoFace: string;
      };
      palette: string[];
      plateLayouts: Array<{
        plateCode: string;
        layoutType: string;
      }>;
    };
    'provenance.json': {
      editionId: string;
      provenanceCode: string;
      revisionNumber: number;
      createdAt: string;
      exportedAt: string;
      permittedCitations: string[];
      visibility: PublicationVisibility;
    };
    assets: {
      included: SovereignManuscriptAssetEntry[];
      externalDependencies: SovereignManuscriptAssetEntry[];
      excludedPrivateMaterial: SovereignManuscriptExcludedItem[];
    };
  };
  privacyAudit: SovereignManuscriptPrivacyAudit;
}

// ---------------------------------------------------------------------------
// Cross-Chamber Reference Intelligence: Wardrobe <-> The Edit <-> Studio <-> Zine
// ---------------------------------------------------------------------------

export interface WardrobeMaterialPassport {
  materials: string[];
  colors: string[];
  textures: string[];
  silhouette?: string;
  brand?: string;
  era?: string;
  finish?: string;
  construction?: string;
}

export type EditCuratorialRelationshipType =
  | 'material_rhyme'
  | 'chromatic_rhyme'
  | 'historical_lineage'
  | 'contrast'
  | 'narrative_association'
  | 'personal_significance'
  | 'compositional_role';

export interface EditCuratorialMember {
  itemId: string;
  itemVersion: number;
  role: string;
  commentary?: string;
}

export interface EditCuratorialRelationship {
  id: string;
  sourceItemId: string;
  targetItemId: string;
  relationshipType: EditCuratorialRelationshipType;
  rationale: string;
  approvalState: 'proposed' | 'approved';
}

export type MaterialReferenceIntent =
  | 'feature'
  | 'material'
  | 'chromatic'
  | 'styling'
  | 'semiotic'
  | 'research'
  | 'narrative'
  | 'composition'
  | 'thesis';

export type MaterialReferenceFidelity = 'literal' | 'interpretive' | 'abstract';

export type MaterialReferenceInstrument =
  | 'threshold'
  | 'cover_composer'
  | 'cultural_atlas'
  | 'screenwriter'
  | 'acts'
  | 'semiotic_touchpoints'
  | 'darkroom'
  | 'conclusion'
  | 'continuum'
  | 'export';

export interface MaterialReference {
  referenceId: string;
  sourceType: 'wardrobe_item' | 'edit';
  sourceId: string;
  sourceVersion: number;
  /** Optional display label / @alias cached for Studio UI */
  displayLabel?: string;
  aliasToken?: string;
  intent: MaterialReferenceIntent;
  /** When referencing an Edit, optional subset of canonical Wardrobe item IDs */
  selectedItemIds?: string[];
  targetInstruments?: MaterialReferenceInstrument[];
  fidelity: MaterialReferenceFidelity;
  includeImages: boolean;
  includeMetadata: boolean;
  includeCommentary: boolean;
  publicationPermission: boolean;
}

export type MaterialAttributionState =
  | 'selected'
  | 'included_in_model_request'
  | 'represented_in_output';

export interface MaterialIndexEntry {
  catalogueCode: string;
  referenceId: string;
  sourceType: 'wardrobe_item' | 'edit';
  sourceId: string;
  sourceVersion: number;
  title: string;
  brandOrMaker?: string;
  category?: string;
  intent: MaterialReferenceIntent;
  fidelity: MaterialReferenceFidelity;
  derivedFromEditId?: string;
  derivedFromEditTitle?: string;
  instrumentsInfluenced: MaterialReferenceInstrument[];
  attributionState: MaterialAttributionState;
  publicationPermission: boolean;
  /** Frozen summary at generation time — never mutated by later Wardrobe edits */
  snapshotSummary: string;
  materialPassportSnapshot?: WardrobeMaterialPassport;
  /** Only populated when includeImages && publicationPermission allow it */
  publicSafeImageUrl?: string;
  /** Private user commentary — stripped from public exports */
  privateUserCommentary?: string;
}

export interface ObjectLineageAppearance {
  zineId: string;
  zineTitle: string;
  zineSlug?: string;
  timestamp: number;
  catalogueCode: string;
  intent: MaterialReferenceIntent;
  fidelity: MaterialReferenceFidelity;
  instrumentsInfluenced: MaterialReferenceInstrument[];
  derivedFromEditTitle?: string;
  attributionState: MaterialAttributionState;
}

export interface MissingMaterialReference {
  referenceId: string;
  sourceType: 'wardrobe_item' | 'edit';
  sourceId: string;
  reason: string;
}

export interface ResolvedMaterialReference {
  reference: MaterialReference;
  title: string;
  aliasToken: string;
  userAuthoredFacts: string[];
  observedAttributes: string[];
  researchSignals: string[];
  userCommentary?: string;
  editThesis?: string;
  approvedRelationships: Array<{
    sourceTitle: string;
    targetTitle: string;
    relationshipType: EditCuratorialRelationshipType;
    rationale: string;
  }>;
  unapprovedRelationshipCount: number;
  resolvedItems: Array<{
    id: string;
    version: number;
    title: string;
    brandOrMaker: string;
    category: string;
    role?: string;
    passport: WardrobeMaterialPassport;
    userFacts: string[];
    observedNotes: string[];
    researchRefs: string[];
    userCommentary?: string;
    imageUrl?: string;
    publicationPermission: boolean;
  }>;
  routedInstruments: MaterialReferenceInstrument[];
  directiveSummary: string;
}

export interface CompiledMaterialReferenceContext {
  resolved: ResolvedMaterialReference[];
  missingReferences: MissingMaterialReference[];
  instrumentMap: Record<MaterialReferenceInstrument, string[]>;
  promptBlock: string;
  materialIndex: MaterialIndexEntry[];
  matchedAliasTokens: string[];
}

// ---------------------------------------------------------------------------
// THE CONCORDANCE — Universal Reference Compiler & Cross-Chamber Intelligence
// ---------------------------------------------------------------------------

export type ConcordanceSourceType =
  | 'wardrobe_item'
  | 'edit'
  | 'pocket_item'
  | 'specimen'
  | 'darkroom_treatment'
  | 'scry_finding'
  | 'scribe_sample'
  | 'signature_dimension'
  | 'previous_zine'
  | 'motif'
  | 'doll_subject'
  | 'doll_manifestation';

export type ConcordanceBindingRole =
  | 'subject_anchor'
  | 'manifestation_reference'
  | 'treatment_instruction';

export interface UniversalReference {
  referenceId: string;
  sourceType: ConcordanceSourceType;
  sourceId: string;
  sourceVersion: number;
  displayLabel?: string;
  aliasToken?: string;
  intent: MaterialReferenceIntent;
  fidelity: MaterialReferenceFidelity;
  /** Explicit role separating visual conditioning (no re-treatment) from active treatment execution. */
  bindingRole?: ConcordanceBindingRole;
  /** Optional pinned treatment URN when referencing an already-treated manifestation (enables double-treatment guards). */
  appliedRecipeUrn?: string;
  /** Authorized fields explicitly granted to this generation (never dumps whole chamber) */
  authorizedFields: Array<'metadata' | 'images' | 'commentary' | 'research' | 'directives'>;
  selectedItemIds?: string[];
  targetInstruments?: MaterialReferenceInstrument[];
  publicationPermission: boolean;
  /** Optional strength 0–100 (used for Darkroom treatments & Signature dimensions) */
  strength?: number;
  /** Optional callback mode when referencing a Continuum Motif */
  motifAction?: 'reference' | 'echo' | 'reinterpret' | 'conclude';
}

export interface ConcordanceManifestEntry {
  concordanceCode: string;
  referenceId: string;
  sourceType: ConcordanceSourceType;
  sourceId: string;
  sourceVersion: number;
  chamberLabel: string;
  title: string;
  aliasToken: string;
  intent: MaterialReferenceIntent;
  fidelity: MaterialReferenceFidelity;
  bindingRole?: ConcordanceBindingRole;
  appliedRecipeUrn?: string;
  authorizedFields: UniversalReference['authorizedFields'];
  instrumentsInfluenced: MaterialReferenceInstrument[];
  attributionState: MaterialAttributionState;
  publicationPermission: boolean;
  snapshotSummary: string;
  privateNotes?: string;
  /** Private conditioning source URL; stripped unconditionally by Public Aperture. */
  sourceAssetRef?: string;
}

export interface MissingUniversalReference {
  referenceId: string;
  sourceType: ConcordanceSourceType;
  sourceId: string;
  reason: string;
}

export interface ResolvedUniversalReference {
  reference: UniversalReference;
  chamberLabel: string;
  title: string;
  aliasToken: string;
  sourceVersion: number;
  authorizedFacts: string[];
  directives: string[];
  researchSignals: string[];
  privateCommentary?: string;
  routedInstruments: MaterialReferenceInstrument[];
  snapshotSummary: string;
}

export interface CompiledConcordanceContext {
  resolved: ResolvedUniversalReference[];
  missingReferences: MissingUniversalReference[];
  instrumentMap: Record<MaterialReferenceInstrument, string[]>;
  promptBlock: string;
  manifest: ConcordanceManifestEntry[];
  matchedAliasTokens: string[];
  chamberBreakdown: Partial<Record<ConcordanceSourceType, number>>;
}

// ---------------------------------------------------------------------------
// 02. Editorial Intelligence & Relevance Engine
// ---------------------------------------------------------------------------

export type EditorialDomainSlug =
  | 'architecture'
  | 'botany'
  | 'linguistics'
  | 'fashion'
  | 'fiction'
  | 'archival_research'
  | 'visual_arts'
  | 'cinema_sound'
  | 'urbanism'
  | 'interdisciplinary';

export interface EditorialThesis {
  thesisId: string;
  compiledAt: string;
  subject: string;
  intendedAudience: string;
  primaryDomain: EditorialDomainSlug;
  inquiryDomains: string[];
  conceptualTension: string;
  narrativeDirection: string;
  selectedReferenceCodes: string[];
  desiredOutput: string;
  /** Native vocabulary terms belonging to this inquiry (used to detect foreign leakage) */
  nativeLexicon: string[];
  /** Explicit guardrails instructing each instrument what to avoid */
  antiLeakageGuardrails: string[];
  instrumentDirectives: Record<
    'threshold' | 'cultural_atlas' | 'screenwriter' | 'acts' | 'semiotics' | 'celestial' | 'cover' | 'conclusion' | 'carousel',
    string
  >;
}

export interface EditorialValidationCriterion {
  id:
    | 'inquiry_relevance'
    | 'instrument_differentiation'
    | 'research_depth'
    | 'narrative_visual_continuity'
    | 'reference_fidelity'
    | 'specificity_actionability'
    | 'factual_speculative_distinction';
  label: string;
  score: number; // 0-100
  status: 'pass' | 'watch' | 'fail';
  finding: string;
}

export interface EditorialValidationReport {
  validatedAt: string;
  overallScore: number;
  passed: boolean;
  primaryDomain: EditorialDomainSlug;
  detectedDomainLeakage: string[];
  detectedGenericFiller: string[];
  criteria: EditorialValidationCriterion[];
  recommendedRegenerations: Array<{
    instrument: 'cultural_atlas' | 'acts' | 'semiotics' | 'screenwriter' | 'conclusion';
    reason: string;
  }>;
}

// ---------------------------------------------------------------------------
// 04. Aesthetic Dossier & 6-Dimension Signature Compiler
// ---------------------------------------------------------------------------

export type SignatureDimensionKey =
  | 'visual'
  | 'linguistic'
  | 'curatorial'
  | 'material'
  | 'research'
  | 'editorial';

export type SignatureEvidenceOrigin =
  | 'user_stated'
  | 'observed_selection'
  | 'ai_proposed'
  | 'creator_approved';

export interface SignatureSignalRecord {
  id: string;
  dimension: SignatureDimensionKey;
  label: string;
  statement: string;
  origin: SignatureEvidenceOrigin;
  approvalState: 'proposed' | 'approved' | 'excluded';
  sourceChamber: string;
  sourceIds: string[];
  revision: number;
  updatedAt: string;
}

export interface CompiledSignatureDimension {
  key: SignatureDimensionKey;
  title: string;
  subtitle: string;
  aliasToken: string;
  approvedCount: number;
  proposedCount: number;
  signals: SignatureSignalRecord[];
  directiveSummary: string;
}

export interface CompiledAestheticSignature {
  compiledAt: string;
  version: number;
  dimensions: Record<SignatureDimensionKey, CompiledSignatureDimension>;
  totalApprovedSignals: number;
  totalProposedSignals: number;
  /** Strictly factual provenance note — never psychological diagnosis */
  epistemicBoundaryNote: string;
}

// ---------------------------------------------------------------------------
// 05. Continuum — Motif & Object Lineage
// ---------------------------------------------------------------------------

export type MotifTransformationType =
  | 'introduction'
  | 'mutation'
  | 'structural_rhyme'
  | 'callback'
  | 'conclusion';

export type MotifKind =
  | 'object'
  | 'color'
  | 'phrase'
  | 'concept'
  | 'treatment'
  | 'narrative_device'
  | 'curatorial_relationship';

export interface MotifAppearanceRecord {
  id: string;
  zineId: string;
  zineTitle: string;
  zineSlug?: string;
  timestamp: number;
  instrument: MaterialReferenceInstrument;
  editorialRole: string;
  transformationType: MotifTransformationType;
  referenceVersion: number;
  origin: 'intentional_callback' | 'ai_detected_similarity';
  notes?: string;
}

export interface ConcordanceMotif {
  id: string;
  motifCode: string; // e.g. "MOTIF 001"
  title: string;
  aliasToken: string;
  kind: MotifKind;
  approvalState: 'proposed' | 'approved';
  originalSource?: {
    sourceType: ConcordanceSourceType;
    sourceId: string;
    sourceTitle: string;
  };
  approvedMeaning: string;
  appearances: MotifAppearanceRecord[];
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// 06. Semiotic Action Engine
// ---------------------------------------------------------------------------

export type SemioticActionDestination =
  | 'TO_ACQUIRE'
  | 'TO_LEXICON'
  | 'TO_RESEARCH'
  | 'TO_TREATMENT'
  | 'TO_CURATE'
  | 'TO_MOTIF';

export interface SemioticActionProposal {
  id: string;
  destination: SemioticActionDestination;
  title: string;
  rationale: string;
  sourceContext: string;
  originatingZineId: string;
  originatingZineTitle: string;
  originatingInstrument: 'semiotic_touchpoints';
  approvalState: 'proposed' | 'approved' | 'dismissed';
  payload: Record<string, string | string[] | undefined>;
  createdAt: string;
}

export interface SemioticActionExecutionResult {
  ok: boolean;
  destination: SemioticActionDestination;
  action: 'created' | 'linked_existing' | 'reused_owned' | 'queued';
  targetRecordId: string;
  targetChamber: string;
  summary: string;
  ownedMatchTitle?: string;
}

// ---------------------------------------------------------------------------
// 07. Obsidian Mirror — Semantic Inventory
// ---------------------------------------------------------------------------

export interface SemanticInventoryValidationFinding {
  category:
    | 'syntactic_validity'
    | 'vocabulary_compatibility'
    | 'semantic_consistency'
    | 'privacy_boundary'
    | 'discoverability_boundary';
  status: 'pass' | 'advisory' | 'fail';
  message: string;
}

export interface PublicationSemanticInventory {
  zineId: string;
  zineTitle: string;
  slug: string;
  compiledAt: string;
  visibility: PublicationVisibility;
  authoredDeclarations: Array<{
    entityId: string;
    entityType: string;
    label: string;
    chamber: string;
    version: number;
    publicPermitted: boolean;
  }>;
  extractedRelationships: Array<{
    subject: string;
    predicate: string;
    object: string;
    provenance: 'authored' | 'derived';
  }>;
  generatedInterpretations: Array<{
    instrument: string;
    summary: string;
  }>;
  validationFindings: SemanticInventoryValidationFinding[];
  withheldPrivateCount: number;
  publicJsonLd: Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// SEASONAL INTELLIGENCE ENGINE (SIE) — Proscenium / The Stage & The Almanac
// ---------------------------------------------------------------------------

export type SeasonalScope = 'stage_public' | 'clique_collective' | 'my_current';

export type ObservationWindowKey = '7d' | '30d' | '90d' | '365d' | 'custom';

export type SignalDimension =
  | 'chromatic'
  | 'material'
  | 'formal'
  | 'compositional'
  | 'semiotic'
  | 'linguistic'
  | 'cultural'
  | 'conceptual'
  | 'technical'
  | 'temporal';

export type SignalProvenanceType =
  | 'human_authored'
  | 'human_with_ai_assistance'
  | 'ai_generated_curator_approved'
  | 'ai_generated_unreviewed'
  | 'externally_researched'
  | 'unknown';

export type ClusterTemporalStatus =
  | 'nascent'
  | 'emerging'
  | 'accelerating'
  | 'established'
  | 'persistent'
  | 'saturated'
  | 'declining'
  | 'resurgent'
  | 'insufficient_evidence';

export type SeasonalColdStartState =
  | 'editorial_study'
  | 'preliminary_intelligence'
  | 'evidence_backed_synthesis';

export type SeasonalSynthesisStatus =
  | 'draft'
  | 'approved'
  | 'rejected'
  | 'needs_review'
  | 'archived';

export type SeasonalConfidenceLevel = 'low' | 'moderate' | 'high';

export interface SeasonalScoringWeights {
  motifRecurrence: number; // default 0.25
  recentNormalizedGrowth: number; // default 0.25
  contributorDiversity: number; // default 0.20
  documentedCulturalRelevance: number; // default 0.15
  editorialNovelty: number; // default 0.15
}

export interface AestheticSignal {
  id: string;
  artifactId: string;
  artifactType:
    | 'proscenium_exhibition'
    | 'circulation_object'
    | 'cultural_atlas'
    | 'darkroom_treatment'
    | 'wardrobe_item'
    | 'edit_report'
    | 'pocket_item'
    | 'scry_finding'
    | 'aesthetic_dossier'
    | 'external_research';
  artifactTitle: string;
  originalTerm: string;
  normalizedTerm: string;
  dimension: SignalDimension;
  confidence: number; // 0-1
  authorshipClassification: 'explicit_user' | 'inferred_aesthetic';
  provenanceType: SignalProvenanceType;
  lineageId: string;
  mimiInfluenced?: boolean;
  visibilityScope: SeasonalScope;
  contributorId: string;
  observedAt: number;
  extractionVersion: string;
}

export interface TrendClusterComponentScores {
  motifRecurrence: number; // 0-100
  recentNormalizedGrowth: number; // 0-100
  contributorDiversity: number; // 0-100
  documentedCulturalRelevance: number; // 0-100
  editorialNovelty: number; // 0-100
}

export interface TrendCluster {
  id: string;
  canonicalLabel: string;
  dimension: SignalDimension;
  relatedTerms: string[];
  signalIds: string[];
  artifactIds: string[];
  contributorIds: string[];
  contributorCount: number;
  firstObservedAt: number;
  lastObservedAt: number;
  prevalenceByPeriod: {
    currentWindowRate: number;
    previousWindowRate: number;
    currentArtifactCount: number;
    previousArtifactCount: number;
    normalizedDelta: number;
  };
  componentScores: TrendClusterComponentScores;
  salienceScore: number; // 0-100 (editorial prioritization only, never probability)
  evidenceConfidence: SeasonalConfidenceLevel;
  saturationRisk: number; // 0-100
  editorialRelevance: number; // 0-100
  temporalMomentum: number; // -100 to +100
  confidence: number; // 0-1
  temporalStatus: ClusterTemporalStatus;
  relatedClusterIds: string[];
  opposingClusterIds: string[];
  representativeVisuals: Array<{
    artifactId: string;
    title: string;
    imageUrl?: string;
    artifactType: AestheticSignal['artifactType'];
  }>;
  mimiInfluencedCount: number;
  externalBackedCount: number;
  curatorMergedFrom?: string[];
}

export interface ExternalResearchSource {
  id: string;
  title: string;
  publisher: string;
  author?: string;
  canonicalUrl: string;
  publishedAt?: string;
  retrievedAt: string;
  evidenceExcerpt: string;
  evidenceSummary: string;
  associatedSignalIds: string[];
  verificationStatus: 'verified' | 'unverified' | 'excluded';
  domainCategory?: string;
}

export interface EvidenceReferenceItem {
  artifactId: string;
  artifactType: AestheticSignal['artifactType'];
  title: string;
  contributorId: string;
  observedAt: number;
  provenanceType: SignalProvenanceType;
  lineageId: string;
  visibilityScope: SeasonalScope;
  mimiInfluenced?: boolean;
  excerpt?: string;
  imageUrl?: string;
  sourceUrl?: string;
}

export interface EvidenceManifest {
  id: string;
  eligibleArtifactCount: number;
  distinctContributorCount: number;
  excludedUnreviewedAiCount: number;
  deduplicatedLineageCount: number;
  mimiInfluencedArtifactCount: number;
  sourceDistribution: Record<string, number>;
  internalArtifactCount: number;
  externalSourceCount: number;
  inclusionCriteria: string[];
  exclusionCriteria: string[];
  observationWindow: {
    key: ObservationWindowKey;
    label: string;
    startMs: number;
    endMs: number;
    previousStartMs: number;
    previousEndMs: number;
  };
  inputSnapshotHash: string;
  scoringVersion: string;
  scoringWeights: SeasonalScoringWeights;
  coldStartState: SeasonalColdStartState;
  coldStartRationale: string;
  evidenceReferences: EvidenceReferenceItem[];
  excludedSourceIds: string[];
  withdrawnArtifactIds: string[];
}

export interface SeasonalSemioticTerm {
  id: string;
  term: string;
  canonicalClusterId?: string;
  dimension: SignalDimension;
  originalTerms: string[];
  editorialNote: string;
  supportingArtifactIds: string[];
  origin: 'mimi_internal' | 'external_research' | 'hybrid';
}

export interface SeasonalCulturalLineageItem {
  id: string;
  referenceTitle: string;
  movementOrContext: string;
  relationshipType: 'verified_historical' | 'speculative_comparison';
  explanation: string;
  externalSourceId?: string;
  sourceUrl?: string;
  publishedAt?: string;
  supportingArtifactIds: string[];
}

export interface CuratorInterventionRecord {
  id: string;
  curatorId: string;
  curatorLabel: string;
  timestamp: string;
  action:
    | 'approve_edition'
    | 'reject_edition'
    | 'edit_framing'
    | 'merge_clusters'
    | 'split_cluster'
    | 'exclude_source'
    | 'adjust_weights'
    | 'withdraw_source'
    | 'regenerate';
  summary: string;
}

export interface SeasonalSynthesis {
  id: string;
  edition: string; // e.g. "VOL. 01 / NOVEMBER 2026"
  editionNumber: number;
  scope: SeasonalScope;
  scopeId: string;
  observationPeriod: {
    key: ObservationWindowKey;
    label: string;
    startIso: string;
    endIso: string;
  };
  coldStartState: SeasonalColdStartState;
  activeCurrent: {
    title: string;
    thesis: string;
    supportingMotifs: string[];
    temporalStatus: ClusterTemporalStatus;
    evidenceReferences: string[];
    confidence: SeasonalConfidenceLevel;
    primaryClusterId?: string;
    isMimiInfluenced?: boolean;
  };
  editorialCritique: {
    headline: string;
    summary: string;
    saturationPoint: string;
    saturationRiskScore: number;
    observedGroundings: string[];
    evidenceReferences: string[];
  };
  curatorialMandate: {
    proposition: string;
    rationale: string;
    applications: {
      studio: string;
      darkroom: string;
      zineComposition: string;
      circulation: string;
      culturalAtlas: string;
    };
  };
  countercurrents: Array<{
    id: string;
    title: string;
    thesis: string;
    contrastAxis: string;
    temporalStatus: ClusterTemporalStatus;
    evidenceReferences: string[];
    confidence: SeasonalConfidenceLevel;
  }>;
  countercurrentDisclosure?: string;
  semioticRegister: SeasonalSemioticTerm[];
  culturalLineage: SeasonalCulturalLineageItem[];
  evidenceManifestId: string;
  evidenceManifest: EvidenceManifest;
  clusters: TrendCluster[];
  sourceArtifactIds: string[];
  externalSourceIds: string[];
  externalSources: ExternalResearchSource[];
  status: SeasonalSynthesisStatus;
  generatedAt: string;
  approvedAt?: string;
  approvedBy?: string;
  modelVersion: string;
  promptVersion: string;
  methodologyVersion: string;
  supersedesId?: string;
  curatorInterventions: CuratorInterventionRecord[];
  generationTelemetry?: {
    origin: 'live_gemini' | 'deterministic_evidence_engine';
    latencyMs?: number;
    estimatedTokens?: number;
    validationStrippedIds?: number;
    lastError?: string;
  };
}

export interface SeasonalEditionComparison {
  olderEditionId: string;
  olderEditionLabel: string;
  newerEditionId: string;
  newerEditionLabel: string;
  emerged: string[];
  persisted: string[];
  declined: string[];
  changedMeaning: Array<{ term: string; olderContext: string; newerContext: string }>;
  originatedInMimi: string[];
  originatedFromExternalResearch: string[];
  mandateShiftSummary: string;
}

export interface SeasonalStudioBridgePayload {
  editionId: string;
  editionLabel: string;
  activeCurrentTitle: string;
  mandateProposition: string;
  applicationNote: string;
  semioticTerms: string[];
  supportingArtifactIds: string[];
  sourceScope: SeasonalScope;
}

// ============================================================================
// PHASE P2 — INQUIRY-TO-KNOWLEDGE LIFECYCLE & VALIDATED INQUIRY STORE
// ============================================================================

export type InquiryIntentKind =
  | 'retrieval'
  | 'discovery'
  | 'interpretation'
  | 'editorial_synthesis'
  | 'material_study'
  | 'action';

export type InquiryLifecycleStage =
  | 'original_thought'
  | 'structured_assessment'
  | 'intent_identified'
  | 'context_attached'
  | 'proposal_generated'
  | 'user_review'
  | 'validated_inquiry'
  | 'knowledge_record';

export type InquiryReviewStatus = 'draft' | 'in_review' | 'revised' | 'validated' | 'archived';

export type InquiryContextSourceChamber =
  | 'zine'
  | 'pocket'
  | 'wardrobe'
  | 'anchor'
  | 'taste_graph'
  | 'tailor'
  | 'scry';

export interface InquirySupportingContextItem {
  id: string;
  sourceChamber: InquiryContextSourceChamber;
  sourceId: string;
  title: string;
  snippet: string;
  reason: string;
  relevanceScore: number; // 0..1
  included: boolean;
}

export interface InquiryStructuredAssessment {
  coreThesis: string;
  guidingQuestions: string[];
  aestheticDimensions: string[];
  conceptualTension: string;
  scopeNote: string;
}

export interface InquiryProposalBrief {
  summary: string;
  editorialAngle: string;
  researchDirections: string[];
  suggestedNextAction: 'compose_zine' | 'research_in_scry' | 'curate_wardrobe' | 'refine_tailor';
  generationSource: 'deterministic_archive' | 'gemini_assisted';
}

export interface ValidatedInquiryRecord {
  id: string;
  ownerId: string;
  originalThought: string;
  title: string;
  intent: InquiryIntentKind;
  intentRationale: string;
  stage: InquiryLifecycleStage;
  status: InquiryReviewStatus;
  structuredAssessment: InquiryStructuredAssessment;
  supportingContext: InquirySupportingContextItem[];
  supportingContextIds: string[];
  proposal: InquiryProposalBrief;
  userReviewNotes: string[];
  revisionCount: number;
  linkedZineIds: string[];
  linkedScryQueries: string[];
  tasteEventId?: string;
  origin?: InquiryOrigin;
  queries?: InquiryQueryEntry[];
  receiptIds?: string[];
  schemaVersion: 1;
  createdAt: number;
  updatedAt: number;
  validatedAt?: number;
}

// ============================================================================
// THE INTELLECTUAL LINEAGE — INQUIRY OBJECT · CONTEXT COLOPHON · TWO LEDGERS
// ============================================================================

export type InquiryOrigin = 'scry' | 'studio' | 'query' | 'continuum' | 'manual';

export type InquiryObjectStatus = 'active' | 'validated' | 'archived';

export interface InquiryQueryEntry {
  id: string;
  queryText: string;
  source: 'scry' | 'studio' | 'mimi_query';
  mode?: string;
  executedAt: number;
  resultCount?: number;
}

/**
 * Canonical addressable Inquiry Object projection distinguishing a persistent
 * research question from a temporary MimiQuery execution.
 */
export interface InquiryObject {
  id: string;
  title: string;
  status: InquiryObjectStatus;
  origin: InquiryOrigin;
  queries: InquiryQueryEntry[];
  evidence_ids: string[];
  receipt_ids: string[];
  edition_ids: string[];
  createdAt: number;
  updatedAt: number;
}

export type ColophonRecordKind =
  | 'Inquiry'
  | 'Evidence'
  | 'Tailor'
  | 'Studio'
  | 'Receipt'
  | 'Approval';

export interface ContextColophonRow {
  record: ColophonRecordKind;
  contribution: string;
  referenceCount: number;
  disclosed: boolean;
}

export interface ContextColophonPublicReference {
  id: string;
  title: string;
  kind: 'citation' | 'reference' | 'external_link' | 'edition_predecessor';
  url?: string;
  attribution?: string;
}

export interface ContextColophonPublicLayer {
  editionTitle: string;
  editionLabel: string;
  publicationIdentity: string;
  editionLineage: string;
  publicAccount: string;
  productionRows: ContextColophonRow[];
  approvedReferences: ContextColophonPublicReference[];
  predecessorEditionIds: string[];
  disclosedInquiryTitle?: string;
  compiledAt: string;
}

export interface ContextColophonPrivateLayer {
  inquiryIds: string[];
  queryIds: string[];
  evidenceIds: string[];
  receiptIds: string[];
  withheldPrivateItemsCount: number;
  redactedCategories: string[];
  authorAuthorized: boolean;
  compiledAt: string;
}

export interface EditionContextColophon {
  schemaVersion: 1;
  editionId: string;
  revisionNumber: number;
  visibility: PublicationVisibility;
  publicLayer: ContextColophonPublicLayer;
  /** Author-only workspace provenance — strictly stripped by Public Aperture before external release. */
  privateLayer?: ContextColophonPrivateLayer;
}

export type KnowledgeLedgerKind = 'inquiry' | 'evidence' | 'approval' | 'provenance';

export interface KnowledgeLedgerEntry {
  id: string;
  domain: 'knowledge';
  kind: KnowledgeLedgerKind;
  title: string;
  summary: string;
  origin: string;
  confidenceLabel: string;
  timestamp: number;
  inquiryId?: string;
  linkedEditionIds: string[];
}

export type EditionLedgerKind = 'edition' | 'revision' | 'receipt' | 'export';

export interface EditionLedgerEntry {
  id: string;
  domain: 'edition';
  kind: EditionLedgerKind;
  title: string;
  summary: string;
  statusLabel: string;
  timestamp: number;
  editionId?: string;
  linkedInquiryIds: string[];
  receiptIds: string[];
}

export interface TwoLedgersSnapshot {
  knowledgeLedger: KnowledgeLedgerEntry[];
  editionLedger: EditionLedgerEntry[];
  linkedLineagePairs: Array<{
    inquiryId: string;
    inquiryTitle: string;
    editionId: string;
    editionTitle: string;
  }>;
  compiledAt: string;
}

export type ColophonReferenceBucket =
  | 'referenceLedger'
  | 'researchIntelligence'
  | 'externalLinks'
  | 'inquiryContext';

export interface ColophonCuratedReference {
  id: string;
  bucket: ColophonReferenceBucket;
  index: number;
  title: string;
  url?: string;
  attribution?: string;
  kind: 'reference' | 'citation' | 'external_link';
  originLabel: string;
  includedInPublicColophon: boolean;
}

// ============================================================================
// THE LOOM — CAMPAIGN INTELLIGENCE & PLATFORM ORCHESTRATION (P0–P5)
// ============================================================================

export type LoomOriginMode = 'ideate' | 'comprehend' | 'translate';

export type LoomDistributionMode =
  | 'organic'
  | 'cross_functional_internal'
  | 'editorial_partnership'
  | 'community_launch';

export type LoomAwarenessStage =
  | 'unfamiliar'
  | 'problem_aware'
  | 'product_aware'
  | 'returning';

export type LoomApproachApprovalStatus =
  | 'proposed'
  | 'approved'
  | 'rejected'
  | 'revised';

export type LoomChannelCategory =
  | 'social_platform'
  | 'cross_functional_stakeholder'
  | 'editorial_publication'
  | 'partner_commercial'
  | 'custom_channel';

export type LoomAssetAction =
  | 'acquire'
  | 'create'
  | 'adapt'
  | 'capture'
  | 'write'
  | 'configure';

export type LoomAssetProductionStatus =
  | 'queued'
  | 'in_progress'
  | 'ready'
  | 'approved';

export type LoomChamberDispatchTarget =
  | 'tailor'
  | 'pocket'
  | 'scry'
  | 'studio'
  | 'darkroom'
  | 'lyria'
  | 'scribe'
  | 'proscenium'
  | 'continuum'
  | 'the_edit';

export interface LoomBrandDoctrine {
  id: string;
  ownerId?: string;
  canonicalRef: string;
  brandSlug: string;
  brandName: string;
  version: number;
  versionLabel: string;
  inheritedFromAxis10: boolean;
  personalTailorConditioned: boolean;
  primarySwatch?: string;
  accentSwatch?: string;
  typographySystem?: string;
  dimensions: {
    brandThesis: string;
    accessibleProposition: string;
    visualPromise: string;
    contentPhilosophy: string;
    editorialPhilosophy: string;
    communityPhilosophy: string;
    brandDifferentiation: string;
    brandBoundaries: string;
  };
  tailorConditioningSummary?: string;
  revisionHistory: Array<{
    version: number;
    versionLabel: string;
    savedAt: number;
    note: string;
  }>;
  createdAt: number;
  updatedAt: number;
}

export interface LoomAudienceSegment {
  id: string;
  ownerId?: string;
  name: string;
  attractionVector: string;
  existingFriction: string;
  productEntryPoint: string;
  motivationalLanguage: string;
  awarenessStage: LoomAwarenessStage;
  objection: string;
  proofRequirement: string;
  activationEvent: string;
  /** Testable hypothesis of channels/contexts where this audience engages */
  platformAffinityHypothesis: string[];
  isCustom?: boolean;
  updatedAt: number;
}

export interface LoomChannelProfile {
  id: string;
  name: string;
  subtitle: string;
  category: LoomChannelCategory;
  roleLabel: string;
  nativeFormats: string[];
  narrativeMechanics: string;
  verifiedRequirements: string[];
  experimentalRecommendations: string[];
  defaultEvaluationCriteria: string[];
  defaultAssetBlueprint: Array<{
    label: string;
    action: LoomAssetAction;
    specification: string;
    masterSharedKey?: string;
    dispatchChamber: LoomChamberDispatchTarget;
  }>;
  specVersion: string;
  verifiedAt: string;
  sourceProvenance: string;
  isCustom?: boolean;
}

export interface LoomConcordanceBinding {
  token: string;
  canonicalRef: string;
  chamber: string;
  label: string;
  sourceId: string;
  roleNote: string;
}

export type LoomCompilerStage = 'originate' | 'direction' | 'dossiers' | 'package';

export type LoomCalibrationMode =
  | 'unconditioned'
  | 'personal_tailor'
  | 'brand_likeness'
  | 'dual_calibration';

export type LoomProvenanceSource =
  | 'user'
  | 'brand_doctrine'
  | 'audience_matrix'
  | 'personal_tailor'
  | 'brand_likeness'
  | 'dual_calibration';

export interface LoomFieldProvenance {
  source: LoomProvenanceSource;
  label: string;
}

export interface LoomFoundationSnapshot {
  doctrineId: string;
  doctrineVersion: number;
  doctrineVersionLabel: string;
  doctrineRef: string;
  brandName: string;
  audienceCount: number;
  calibrationMode: LoomCalibrationMode;
  capturedAt: number;
}

export interface LoomStageState {
  currentStage: LoomCompilerStage;
  directionCompiledAt?: number | null;
  dossiersCompiledAt?: number | null;
  packageBuiltAt?: number | null;
  directionStale?: boolean;
  dossiersStale?: boolean;
  packageStale?: boolean;
  staleReason?: string | null;
  foundationSnapshot?: LoomFoundationSnapshot | null;
  contextualSeedingEnabled?: boolean;
  calibrationMode?: LoomCalibrationMode;
  fieldProvenance?: Partial<
    Record<
      | 'name'
      | 'intention'
      | 'objective'
      | 'productEntryPoint'
      | 'visualDirection'
      | 'audiences'
      | 'channels',
      LoomFieldProvenance
    >
  >;
  packageMode?: 'none' | 'draft' | 'approved';
}

export interface LoomSourceCampaign {
  originMode: LoomOriginMode;
  headlineSeed: string;
  intention: string;
  objective: string;
  productEntryPoint: string;
  distributionMode: LoomDistributionMode;
  visualDirection?: string;
  unstructuredBrief: string;
  referenceLinks: string[];
  sourceEditionId?: string | null;
  sourceEditionTitle?: string | null;
  concordanceTokens: string[];
  resolvedConcordanceBindings: LoomConcordanceBinding[];
  selectedChannelIds: string[];
  selectedAudienceIds: string[];
  canonicalThesis: string;
  thesisEditedByUser?: boolean;
  /** Campaign-session-only Aura override (never mutates persistent Tailor or Brand Likeness profiles) */
  sessionAuraOverride?: string;
  /** Campaign-session-only reusable Chromatic Theme reference */
  sessionChromaticThemeRef?: ChromaticThemeReference | null;
}

export interface LoomCreativeApproach {
  id: string;
  code: string;
  title: string;
  leadStrategy: string;
  hook: string;
  suitability: string;
  rationale: string;
  status: LoomApproachApprovalStatus;
  combinedWithIds?: string[];
  userRevisionNote?: string;
}

export interface LoomPlatformAssetRow {
  id: string;
  label: string;
  action: LoomAssetAction;
  specification: string;
  masterSharedKey: string;
  dispatchChamber: LoomChamberDispatchTarget;
}

export interface LoomPlatformDossier {
  id: string;
  channelId: string;
  channelName: string;
  channelSubtitle: string;
  channelCategory: LoomChannelCategory;
  status: 'draft' | 'approved' | 'needs_revision';
  appliedApproachIds: string[];
  creativeApproachSummary: string;
  targetAudienceNames: string[];
  audienceHypothesis: string;
  deliverableFormats: string[];
  narrativeMechanics: string;
  proposedOpeningHook: string;
  bodyCopyDraft: string;
  compositionDirective: string;
  distributionStrategy: string;
  evaluationCriteria: string[];
  verifiedPlatformRequirements: string[];
  experimentalRecommendations: string[];
  specVersion: string;
  specVerifiedAt: string;
  assetSpecifications: LoomPlatformAssetRow[];
  lastGeneratedAt: number;
  regeneratedCount: number;
}

export interface LoomAssetReferenceAttachment {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  kind: 'image' | 'video' | 'audio' | 'document';
  previewDataUrl?: string;
  uploadedAt: number;
  note?: string;
}

export interface LoomAssetManifestItem {
  id: string;
  masterKey: string;
  title: string;
  subtitle: string;
  action: LoomAssetAction;
  status: LoomAssetProductionStatus;
  isSharedMaster: boolean;
  parentMasterId?: string | null;
  derivativeChannelIds: string[];
  destinationChannelNames: string[];
  sourceChamberLabel: string;
  dispatchChamber: LoomChamberDispatchTarget;
  originatingApproachIds: string[];
  targetAudienceNames: string[];
  sourceProvenanceRef: string;
  dependencies: string[];
  references?: LoomAssetReferenceAttachment[];
  specification: {
    composition: string;
    subject: string;
    visualHierarchy: string;
    dimensionsOrFormat: string;
    duration?: string;
    typography: string;
    palette: string;
    motion: string;
    sonicDirection: string;
    accessibilityRequirements: string;
  };
}

export interface LoomPerformanceObservation {
  id: string;
  recordedAt: number;
  channelId: string;
  channelName: string;
  approachId?: string;
  audienceName?: string;
  recordKind: 'measured_observation' | 'generated_recommendation';
  metricSummary: string;
  qualitativeFinding: string;
  approvedForFuturePlanning: boolean;
}

export interface LoomCampaignRevision {
  revisionNumber: number;
  savedAt: number;
  label: string;
  approvedViaLift: boolean;
  liftScopeToken?: string;
  thesisSnapshot: string;
  approvedApproachCount: number;
  channelCount: number;
  manifestProgressPct: number;
  attachedReferenceCount?: number;
  attachedReferenceSummary?: string[];
}

export interface LoomCampaignRecord {
  id: string;
  ownerId: string;
  canonicalRef: string;
  name: string;
  brandDoctrineId: string;
  brandDoctrineRef: string;
  applyPersonalTailor: boolean;
  sourceCampaign: LoomSourceCampaign;
  customChannels: LoomChannelProfile[];
  creativeApproaches: LoomCreativeApproach[];
  platformDossiers: LoomPlatformDossier[];
  assetManifest: LoomAssetManifestItem[];
  evaluationFramework: {
    primarySuccessSignals: string[];
    organicNonGoalsEnforced: boolean;
    crossChamberLineageNote: string;
  };
  observations: LoomPerformanceObservation[];
  revision: number;
  revisionHistory: LoomCampaignRevision[];
  status: 'draft' | 'approved' | 'in_production' | 'active';
  lastLiftApprovedAt?: number | null;
  isReferenceCampaign?: boolean;
  stageState?: LoomStageState;
  createdAt: number;
  updatedAt: number;
}

export interface LoomCampaignJsonLd {
  '@context': {
    mimi: string;
    schema: string;
  };
  '@type': 'mimi:Campaign';
  '@id': string;
  name: string;
  brandDoctrineRef: string;
  sourceCampaign: {
    originMode: LoomOriginMode;
    intention: string;
    thesis: string;
    objective: string;
    productEntryPoint: string;
    distributionMode: LoomDistributionMode;
    concordanceRefs: string[];
  };
  audienceSegments: Array<{
    name: string;
    attractionVector: string;
    existingFriction: string;
    entryPoint: string;
    awarenessStage: LoomAwarenessStage;
    activationEvent: string;
    platformAffinityHypothesis: string[];
  }>;
  creativeApproaches: Array<{
    code: string;
    title: string;
    hook: string;
    status: LoomApproachApprovalStatus;
  }>;
  platformDossiers: Array<{
    channelId: string;
    channelName: string;
    category: LoomChannelCategory;
    status: string;
    deliverableFormats: string[];
    openingHook: string;
    evaluationCriteria: string[];
  }>;
  assetManifest: Array<{
    id: string;
    title: string;
    action: LoomAssetAction;
    status: LoomAssetProductionStatus;
    isSharedMaster: boolean;
    destinationChannels: string[];
    dispatchChamber: LoomChamberDispatchTarget;
  }>;
  evaluationFramework: {
    primarySuccessSignals: string[];
    measuredObservationsCount: number;
    generatedRecommendationsCount: number;
  };
  revision: number;
  status: string;
}

